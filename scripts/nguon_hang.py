#!/usr/bin/env python3
"""Kiểm hàng sẵn từ bảng của các nhà cung cấp (NCC) → data/products.js (thay cho bảng hàng chính gom tay).

Cách dùng:
    python3 scripts/nguon_hang.py <thư mục .xlsx> [--bao-cao bao-cao.md] [--thu]

Trong thư mục có các file .xlsx tải từ Google Sheet của NCC, tên file cho biết kiểu bảng:
    ctv*.xlsx    mỗi dòng một mã, cột "CODE", "GIÁ CTV", các cột size ghi 1 (còn) / 0 (hết)
    hana*.xlsx   nhiều khối cạnh nhau: tên (có mã) → các dòng SIZE / GIÁ / GHI CHÚ (HP, HN… = còn; "đang về" = bỏ)
    trung*.xlsx  dòng "Tên" + dòng cột size + cột "GIÁ", ô size có 1 là còn (giống bảng hàng chính cũ)
    thang*.xlsx  khối "TÊN MẪU-CODE / SIZE / GIÁ / TÌNH TRẠNG", chỉ lấy "SẴN …"
    ncc5*.xlsx   trang "CÓ SẴN": cột A tên mẫu (dòng tiêu đề nhóm: GIẦY…, QUẦN ÁO…), cột "Mã SP" ghi
                 mã-size ("WRS339620U-225 (EU 36 2/3)", "JX7761-XL"), "Giá CTV", "CÒN LẠI" > 0 là còn
    ncc6*.xlsx   (thêm 14/12) mỗi trang một nhóm hãng: cột "TÊN" ghi "Tên / MÃ", các cột size ghi 1 là còn.
                 **Bảng không ghi giá** (chủ shop dặn 14/12): size của mẫu web đang có lấy giá hiện tại của mẫu
                 (size gần nhất); mẫu từng có trên web lấy giá cũ; mẫu mới lấy giá đặt riêng trong data/gia-rieng.csv
                 (giá bán tham khảo Poizon do chủ shop gửi) — chưa có giá thì chưa lên web, liệt kê ở mục "Chờ giá"
    ncc7*.xlsx   (thêm 27/12) khối cạnh nhau "tên / mã / Giá / HN / HCM / Đang về / Ghi chú"; số ở cột HN, HCM là còn, cột
                 "Đang về" bỏ. Chỉ đọc trang đang hiện (trang ẩn là bản cũ); bỏ: khối không ghi mã, size không có giá / ghi "ib",
                 size ghi ố / lỗi, mã Nike gắn nhầm vào mẫu adidas. Khối Jordan chép lại ở cuối các trang khác là bản cũ
    ncc8*.xlsx   (thêm 30/12) khối cạnh nhau: tiêu đề "Ảnh / Size / Sẵn / Đang về / Giá / Ghi chú", các dòng size, tên + mã ở dòng CUỐI
                 khối (cạnh ô "Tổng SL"). Lấy size có số ở cột "Sẵn"; bỏ "Đang về", ghi chú lỗi
Link các bảng NCC không ghi trong kho mã (kho công khai): nằm trong lịch tự động kiểm hàng.

**Trang / dòng / cột bị NCC ẩn = mẫu không còn bán, không lấy** (chủ shop dặn 29/12; trước đó web lấy nhầm dòng ẩn của bảng Trung).

Lấy giày và quần áo đang sẵn (bỏ hàng đang về, phụ kiện: tất, túi, mũ, Labubu…). Quần áo ghi "cat": "ao"
trong data/products.js, size chữ (S, M, L, XL…; "S Âu" / "S Á" khi bảng ghi form Âu / Á; quần jean W30xL32). Cùng mã ở nhiều NCC: gộp size, mỗi size lấy giá
CTV thấp nhất. Giá bán = giá CTV + PHI (dưới NGUONG) hoặc × (1 + TY_LE) làm tròn lên 10.000đ (chủ shop chốt 24/10).
Tên: data/ten-mau.csv > tên đang có trên web > tên trong bảng NCC > tên tạm theo dòng giày (báo trong báo cáo).
--thu: chỉ in báo cáo, không ghi data/products.js.
"""
import json
import math
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_products as bp  # noqa: E402
import static_pages  # noqa: E402

NGUONG = 3000   # nghìn đồng
PHI = 300       # cộng thêm khi giá CTV dưới ngưỡng
TY_LE = 0.10    # từ ngưỡng trở lên: cộng 10%

SKIP_TABS = re.compile(r"cách làm việc|quy định|^note$|^phụ kiện|labubu|pop mart|trang tính", re.I)
CLOTHES_TAB = re.compile(r"quần áo|áo\s*quần|áoquần", re.I)
# Quần áo (chủ shop bán thêm từ 27/10) và phụ kiện (không bán)
CLOTHES = re.compile(r"\b(áo|quần|set|tracksuits?|track suit|track top|jacket|jersey|tee|t-shirt|shirt|hoodie|sweatshirt|"
                     r"sweater|pants|shorts|polo|bomber|windbreaker|cardigan|legging|jogger|longsleeve|long sleeve|váy|skirt|dress)\b", re.I)
ACCESSORY = re.compile(r"\b(tất|vớ|socks?|túi|tote|bag|balo|backpack|mũ|nón|cap|beanie|hat|ví|wallet|đồng hồ|watch|kính|"
                       r"labubu|pop mart|móc|keychain|dây giày|lót giày|bình|bóng|vợt|racket|headband|wristband|grip|xịt|"
                       r"vệ sinh|phụ kiện|khăn|găng)\b", re.I)
SHOES_WORD = re.compile(r"\b(giày|giầy|dép|sneakers?|shoes?|slides?|mules?|boots?)\b", re.I)
LETTER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"]
TAB_HINTS = [  # tên tạm theo trang (bảng CTV chỉ ghi mã)
    (r"jd1 low", "Jordan", "Air Jordan 1 Low"), (r"jd1|jordan", "Jordan", "Air Jordan"),
    (r"dunk", "Nike", "Nike Dunk"), (r"af1", "Nike", "Nike Air Force 1"),
    (r"airmax|air max|v2k", "Nike", "Nike"), (r"court|cortez|killshot", "Nike", "Nike"),
    (r"new balance", "New Balance", "New Balance"), (r"asics", "Asics", "Asics"),
    (r"adidas|samba|yeezy|adifom", "Adidas", "Adidas"), (r"puma", "Puma", "Puma"),
]


def gia_ban(ctv):
    """Giày và quần áo cùng một cách tính (chủ shop chốt 27/10: "giá quần áo cũng y như giày")."""
    if ctv < NGUONG:
        return ctv + PHI
    return int(math.ceil(round(ctv * (1 + TY_LE) / 10.0, 6)) * 10)  # round: 3100 × 1,1 ra 3410,0000000000005 → dư 10k (sửa 29/12)


def txt(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return bp.clean(v)


def size_label(v):
    """'405' / '40.5' / '40,5' / '9uk-43' / '36.5-4UK' / '41 (rep box)' → '40,5' / '43' / '36,5' / '41'; không phải size → None."""
    s = txt(v).lower().replace(" ", "")
    if not s:
        return None
    for num, unit in re.findall(r"(\d{2,3}(?:[.,]5)?)(uk|us|y)?", s):
        if unit in ("uk", "us"):
            continue
        n = num.replace(".", ",")
        if re.fullmatch(r"\d{3}", n) and n.endswith("5"):  # 405 → 40,5
            n = n[:2] + ",5"
        if re.fullmatch(r"\d{2}(,5)?", n) and 16 <= int(n[:2]) <= 50:
            return n + ("Y" if unit == "y" else "")
    return None


def letter_size(v):
    """Size quần áo: 'S' / 'xs âu' / 'M á' / '2XL' / 'W30xL32' / 'free size' → 'S' / 'XS Âu' / 'M Á' / 'XXL' / 'W30xL32' / 'Free size'."""
    s = txt(v).strip()
    m = re.fullmatch(r"(?i)(xxs|2xs|xs|s|m|l|xl|xxl|2xl|xxxl|3xl|4xl)\s*(âu|au|eu|á|a|asia)?", s)
    if m:
        lab = m.group(1).upper().replace("2XS", "XXS").replace("XXXL", "3XL")
        lab = "XXL" if lab == "2XL" else lab
        reg = (m.group(2) or "").lower()
        return lab + (" Âu" if reg in ("âu", "au", "eu") else " Á" if reg in ("á", "a", "asia") else "")
    m = re.fullmatch(r"(?i)w\s*(\d{2})\s*x?\s*l\s*(\d{2})", s)
    if m:
        return f"W{m.group(1)}xL{m.group(2)}"
    if re.fullmatch(r"(?i)free\s*size", s):
        return "Free size"
    return None


def size_sort(s):
    """Thứ tự size: số (giày) trước, rồi size chữ theo S < M < L…, quần jean theo số."""
    s = str(s)
    try:
        return (0, float(s.rstrip("Y").replace(",", ".")) - (0.01 if s.endswith("Y") else 0), s)
    except ValueError:
        pass
    base = s.split()[0]
    if base in LETTER:
        return (1, LETTER.index(base), s)
    m = re.match(r"W(\d+)xL(\d+)", s)
    return (2, int(m.group(1)) * 100 + int(m.group(2)), s) if m else (3, 0, s)


def kind_of(tab, raw):
    """'pk' phụ kiện (bỏ), 'ao' quần áo, 'giay' giày."""
    raw = raw or ""
    if ACCESSORY.search(raw) and not SHOES_WORD.search(raw):
        return "pk"
    if CLOTHES_TAB.search(tab) or (CLOTHES.search(raw) and not SHOES_WORD.search(raw)):
        return "ao"
    return "giay"


def price_k(v):
    """Giá theo nghìn đồng: 2500 / '2.150.000 đ' / 2150000.0 / '2.290' → 2500 / 2150 / 2150 / 2290."""
    if isinstance(v, (int, float)):
        n = float(v)
        n = n / 1000 if n >= 100000 else n
        return int(n) if n >= 100 else None
    s = txt(v).lower().replace("đ", "").replace("vnd", "").strip()
    m = re.match(r"^(\d{1,3}(?:[.,]\d{3})+|\d+)", s)
    if not m:
        return None
    n = int(re.sub(r"[.,]", "", m.group(1)))
    n = n // 1000 if n >= 100000 else n
    return n if n >= 100 else None


def norm_code(raw):
    s = txt(raw).upper()
    s = re.sub(r"\b([A-Z]{2}\d{4})[ _]+(\d{3})\b", r"\1-\2", s)  # IB0018 101
    s = re.sub(r"\b(\d{6}C?)[_ ]([A-Z]{3,4})\b", r"\1-\2", s)
    s = re.sub(r"\b([A-Z0-9]{5,9})_([A-Z0-9]{2,4})\b", r"\1-\2", s)  # 401698_01
    return s


def code_of(text, only_code=False):
    """Mã trong tên; only_code: ô chỉ ghi mã ('1201A019 107', 'FD9763 101' → nối bằng '-')."""
    s = norm_code(text)
    if only_code:
        s = re.sub(r"^([A-Z0-9]{5,9})\s+(\d{2,3})$", r"\1-\2", s.strip())
    code = bp.find_code(s)
    if not code:
        m = re.search(r"\bP[A-Z0-9]{9,12}\b", s)  # Jeep P740W14555SX
        code = m.group(0) if m else ""
    return code


class Row(list):
    """Một dòng của bảng; .an = NCC đã ẩn dòng này."""
    an = False


def hidden_parts(path):
    """Tên trang → (số thứ tự các dòng ẩn, các cột ẩn tính từ 0), đọc thẳng trong file .xlsx (openpyxl đọc nhanh không cho biết)."""
    import html
    import zipfile
    out = {}
    with zipfile.ZipFile(path) as z:
        attrs = lambda tag: dict(re.findall(r'([\w:]+)="([^"]*)"', tag))  # noqa: E731
        rels = {t["Id"]: t["Target"] for t in map(attrs, re.findall(r"<Relationship [^>]*>", z.read("xl/_rels/workbook.xml.rels").decode("utf-8")))}
        for tag in re.findall(r"<sheet [^>]*>", z.read("xl/workbook.xml").decode("utf-8")):
            s = attrs(tag)
            target = rels[s["r:id"]].lstrip("/")
            xml = z.read(target if target.startswith("xl/") else "xl/" + target).decode("utf-8")
            off = lambda t: t.get("hidden") in ("1", "true") or t.get("ht") in ("0", "0.0")  # noqa: E731
            rows = {int(t["r"]) for t in map(attrs, re.findall(r"<row [^>]*>", xml)) if off(t)}
            cols = {n for t in map(attrs, re.findall(r"<col [^>]*>", xml)) if t.get("hidden") in ("1", "true")
                    for n in range(int(t["min"]) - 1, min(int(t["max"]), 200))}
            out[html.unescape(s["name"])] = (rows, cols)
    return out


def read_book(path):
    """Các trang ĐANG HIỆN của bảng. NCC ẩn trang / dòng / cột nào thì mẫu ở đó không còn bán (chủ shop dặn 29/12):
    trang ẩn bỏ hẳn, cột ẩn xoá trắng, dòng ẩn gắn .an để từng kiểu bảng bỏ qua."""
    import openpyxl
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    hidden = hidden_parts(path)
    for ws in wb.worksheets:
        if ws.sheet_state != "visible" or SKIP_TABS.search(ws.title):
            continue
        off_rows, off_cols = hidden[ws.title]
        rows = []
        for n, r in enumerate(ws.iter_rows(min_row=1, values_only=True), 1):
            row = Row(None if k in off_cols else v for k, v in enumerate(r)) if off_cols else Row(r)
            row.an = n in off_rows
            rows.append(row)
        yield ws.title.strip(), rows


CODE_BRANDS = [  # nhận hãng theo dạng mã khi tên không ghi hãng
    (r"^WRS", "Wilson"), (r"^VN0", "Vans"), (r"^3[A-Z]{2}\d{8}$", "On"), (r"^\d[A-Z0-9]{7,9}-\d{4}$", "Babolat"),
    (r"^\d{6}C?-[A-Z]{3,4}$", "Skechers"), (r"^1\d{3}[A-Z]\d{3}-\d{3}$", "Asics"), (r"^\d{6}-\d{2}$", "Puma"),
    (r"^[A-Z]{2}\d{4}-\d{3}$", "Nike"), (r"^[A-Z]{2}\d{4}$", "Adidas"),
]


def code_brand(code):
    for pat, brand in CODE_BRANDS:
        if re.search(pat, code):
            return brand
    return None


def tab_hint(tab):
    for pat, brand, model in TAB_HINTS:
        if re.search(pat, tab, re.I):
            return brand, model
    return None, None


def item(src, tab, raw, code, sizes, note=None, kind=None):
    return {"src": src, "tab": tab, "raw": raw, "code": code, "sizes": sizes, "note": note, "kind": kind}


# ---------- 4 kiểu bảng ----------

def parse_ctv(path):
    for tab, rows in read_book(path):
        head = None
        for r in rows:
            cells = [txt(c) for c in r]
            if "CODE" in [c.upper() for c in cells]:
                head = cells
                ci = [c.upper() for c in cells].index("CODE")
                pi = next((i for i, c in enumerate(cells) if c.upper().startswith("GIÁ")), ci + 1)
                scols = {i: size_label(c) for i, c in enumerate(cells) if i > pi and size_label(c)}
                continue
            if r.an or not head or ci >= len(cells) or not cells[ci]:
                continue
            code = code_of(cells[ci], only_code=True)
            base = price_k(r[pi]) if pi < len(r) else None
            sizes = {}
            for i, s in scols.items():
                v = txt(r[i]) if i < len(r) else ""
                if re.fullmatch(r"[1-9]\d?", v) and base:  # số đôi còn; 0 / trống / "ĐANG VỀ" = không có
                    sizes[s] = base
            if code:
                yield item("ctv", tab, "", code, sizes)


def parse_hana(path):
    for tab, rows in read_book(path):
        blocks = []
        for r in rows[:5]:
            cells = [txt(c).upper() for c in r]
            if "SIZE" in cells:
                blocks = [j for j, c in enumerate(cells) if c == "SIZE" and j > 0]
                break
        for j in blocks:  # tên: cột ngay trước SIZE; giá: SIZE+1; ghi chú: SIZE+2
            cur = None
            for r in rows:
                get = lambda k: txt(r[k]) if k < len(r) else ""  # noqa: E731
                name, size, price, note = get(j - 1), r[j] if j < len(r) else None, r[j + 1] if j + 1 < len(r) else None, get(j + 2)
                if name and name.upper() not in ("ẢNH", "TÊN SẢN PHẨM", "MÃ SP"):
                    if cur:
                        yield cur
                    cur = item("hana", tab, name, code_of(name), {})
                    shown = not r.an  # dòng tên bị ẩn: cả khối không còn bán
                s = size_label(size) or letter_size(size)
                if cur and s and shown and not r.an and "đang về" not in note.lower() and "đang vè" not in note.lower():
                    p = price_k(price)
                    if p:
                        cur["sizes"][s] = min(p, cur["sizes"].get(s, p))
            if cur:
                yield cur


def parse_trung(path):
    for tab, rows in read_book(path):
        scols, pi, i = {}, None, 0
        while i < len(rows):
            cells = [txt(c) for c in rows[i]]
            if cells and cells[0] == "Tên":
                # cột size có thể nằm cùng dòng "Tên" hoặc dòng ngay dưới
                for k in (i, i + 1):
                    if k < len(rows):
                        hc = [txt(c) for c in rows[k]]
                        sc = {n: size_label(c) for n, c in enumerate(hc) if n > 0 and re.fullmatch(r"\d{2}([.,]5)?Y?", c)}
                        if sc:
                            scols = sc
                            pi = next((n for n, c in enumerate(hc) if c.upper().startswith("GIÁ")), None)
                            i = k
                            # trang quần áo: dòng dưới ghi size chữ (2XS, XS, S…) cho cùng các cột
                            if CLOTHES_TAB.search(tab) and k + 1 < len(rows):
                                lc = {n: letter_size(c) for n, c in enumerate(rows[k + 1]) if n > 0 and letter_size(c)}
                                if len(lc) >= 3:
                                    scols, i = lc, k + 1
                            break
                i += 1
                continue
            if scols and pi is not None and cells and cells[0] and not rows[i].an:
                raw = cells[0]
                base = price_k(rows[i][pi]) if pi < len(rows[i]) else None
                sizes = {}
                for n, s in scols.items():
                    info = bp.parse_size_cell(rows[i][n] if n < len(rows[i]) else "")
                    v = txt(rows[i][n]) if n < len(rows[i]) else ""
                    if info is not None and re.match(r"^1\b", v):
                        p = info.get("price") or base
                        if letter_size(s) and p and p < 100:  # "1 size 28": số đo, không phải giá
                            p = base
                        if p:
                            sizes[s] = p
                extra = " ".join(c for c in cells[pi + 1:] if c and not re.match(r"(?i)^update", c))
                yield item("trung", tab, raw, code_of(raw), sizes, extra or None)
            i += 1


def parse_thang(path):
    for tab, rows in read_book(path):
        names = []
        for r in rows[:6]:
            cells = [txt(c).upper() for c in r]
            if any(c.startswith("TÊN MẪU") for c in cells):
                names = [j for j, c in enumerate(cells) if c.startswith("TÊN MẪU")]
                break
        for j in names:  # tên j, size j+1, giá j+2, tình trạng j+3
            cur = None
            for r in rows:
                get = lambda k: txt(r[k]) if k < len(r) else ""  # noqa: E731
                name = re.sub(r"\b(\d{6})\s+(\d{2,3})\s*$", r"\1-\2", get(j))  # mã + đuôi màu viết rời (dép Nike, Puma)
                if name and not name.upper().startswith(("TÊN MẪU", "KÉO XUỐNG")):
                    if cur:
                        yield cur
                    cur = item("thang", tab, name, code_of(name), {})
                    shown = not r.an
                    block_ok = "SẴN" in get(j + 3).upper()  # trang quần áo: tình trạng ghi một lần ở dòng tên
                st = get(j + 3).upper()
                s = size_label(r[j + 1] if j + 1 < len(r) else None) or letter_size(r[j + 1] if j + 1 < len(r) else None)
                if cur and s and shown and not r.an and ("SẴN" in st if st else block_ok):
                    p = price_k(r[j + 2] if j + 2 < len(r) else None)
                    if p:
                        cur["sizes"][s] = min(p, cur["sizes"].get(s, p))
            if cur:
                yield cur


EU_FRAC = {"1/3": "", "2/3": ",5", "1/2": ",5"}


def eu_size(v):
    """'EU 36 2/3' → '36,5' (2/3 coi như nửa size), 'EU37 1/3' → '37', 'EU42.5' → '42,5'."""
    m = re.search(r"(\d{2})(?:\s*([.,]5)|\s+([12]/[23]))?", txt(v))
    if not m:
        return None
    return size_label(m.group(1) + (m.group(2) or EU_FRAC.get(m.group(3) or "", "")).replace(".", ","))


NCC5_NOTES = re.compile(r"(?i)(hàng\s+)?xả\s+kho.*$|\bhàng\s+trung\b|không\s+thử.*$|mẫu\s+mới\s+(nhất\s+)?(năm\s+)?20\d\d|"
                        r"mã\s+(mới|cũ)\s+20\d\d|phom\s+bé.*$|\(\s*code\s+(nam|nữ|kid)\s*\)|\bcode\s+(nam|nữ|kid)\b|"
                        r"\s-\s*túi.*$|túi\s+(áo|k).*$|\(?form\s+suông.*$|size\s+us\b|\ball\s*court\b|\ballcourt\b|\bomni\b")


def ncc5_name(raw):
    s = re.sub(r"\s+", " ", unicodedata.normalize("NFC", raw).replace("\n", " ")).strip(" \"'")
    s = re.sub(r"(?i)\bwil\.son\b", "Wilson", s)
    s = re.sub(r"(?i)\s+bản\b", "", s)
    s = NCC5_NOTES.sub(" ", s)
    s = re.sub(r"(?i)^(giày|giầy)\s+((thể thao\s+)?chạy bộ( nam| nữ)?|thể thao|thời trang|bóng chuyền|slip on)?\s*", "", s)
    s = re.sub(r"(?i)^(tennis|pickleball)(\s*/\s*(tennis|pickleball))?\s+", "", s)
    s = re.sub(r"(?i)\s+(dành\s+)?cho\s+(cả\s+)?(nam\s+nữ|nam|nữ)\b", " ", s)
    s = re.sub(r"(?i)\b(nam|nữ)\b(?=\s*$)", "", s)
    s = re.sub(r"\s+", " ", s).strip(" -–/,.")
    return s


def parse_ncc5(path):
    for tab, rows in read_book(path):
        ci = pi = qi = None
        for r in rows[:5]:
            cells = [txt(c).upper() for c in r]
            if "MÃ SP" in cells:
                ci = cells.index("MÃ SP")
                pi = next((n for n, c in enumerate(cells) if c.startswith("GIÁ CTV")), ci + 1)
                qi = next((n for n, c in enumerate(cells) if c.startswith("CÒN LẠI")), None)
                break
        if ci is None or qi is None:
            continue
        section, name, raw, got = "", "", "", {}
        for r in rows:
            get = lambda k: txt(r[k]) if k < len(r) else ""  # noqa: E731
            a, cell = get(0), get(ci)
            if a and not cell and (a.isupper() or re.match(r"(?i)^gi[aà]y tennis/ pickleball\s*$", a)) and len(a) < 40:
                section = a  # dòng tiêu đề nhóm: GIẦY CHẠY NAM NỮ, QUẦN ÁO MÙA ĐÔNG…
                continue
            if a:
                if re.match(r"(?i)^màu\s", a) and len(a.split()) <= 4 and name:
                    name2 = name + " " + a.lower()  # dòng ghi màu riêng dưới tên
                    raw, name = raw + " " + a, name2
                elif " " not in a.strip():
                    name, raw = "", a  # ô ghi lạc một mã: không lấy làm tên
                else:
                    name, raw = ncc5_name(a), a
            if not cell or cell.upper().startswith("MÃ SP"):
                continue
            c = norm_code(cell).strip()
            m = re.match(r"^(.+?)-(\d{2,3}(?:[.,]\d{1,2})?)\s*\(\s*EU\s*([^)]*)\)", c)
            if m:
                code, size = m.group(1), eu_size(m.group(3))
                tail = re.search(r"-(\d{2})$", code)  # 'IO8294-300-41-26 (EU41)': NCC ghi thêm size EU vào giữa mã và số cm
                if tail and size and tail.group(1) == size.split(",")[0]:
                    code = code[:tail.start()]
            else:
                m = re.match(r"^(.+?)-([^-]+)$", re.sub(r"\s*\(.*$", "", c))
                code, size = (m.group(1), letter_size(m.group(2))) if m else (c, None)
            seg = re.search(r"-([^-]*[^\x00-\x7f][^-]*)$", code)  # 78JA522-MÀU ĐEN → 78JA522, màu ghi vào tên
            if seg:
                code = code[:seg.start()]
                if name and seg.group(1).lower() not in name.lower():
                    name = name + " " + seg.group(1).lower()
            code = code.replace("/", "-").strip(" -")
            left = get(qi)
            try:
                left = float(left.replace(",", "."))
            except ValueError:
                left = 0
            price = price_k(r[pi]) if pi < len(r) else None
            rec = got.setdefault(code, {"raw": raw, "name": name, "section": section, "sizes": {}})
            if size and left > 0 and price and not r.an:
                rec["sizes"][size] = min(price, rec["sizes"].get(size, price))
        for code, rec in got.items():
            kind = kind_of(rec["section"] if CLOTHES_TAB.search(rec["section"]) else "", rec["raw"])
            yield item("ncc5", tab, rec["name"] or rec["raw"], code, rec["sizes"], kind=kind,
                       note=None) | {"gender_raw": rec["raw"]}


# Bảng thứ 6 (14/12): không ghi giá. Size ghi None; merge() tự tìm giá (xem đầu file).
ADIDAS_UK = {"4": "36,5", "5": "38", "6": "39", "7": "40,5", "8": "42", "9": "43", "10": "44,5", "11": "46", "12": "47"}  # bảng size adidas, làm tròn như các bảng NCC khác
NCC6_BRAND = [(r"adidas|samba", "Adidas"), (r"onitsuka", "Onitsuka Tiger"), (r"puma", "Puma"), (r"nike|jordan", "Nike"),
              (r"jeep", "Jeep")]
NCC6_SHORT = [(r"^NB\b", "New Balance"), (r"^AF1\b", "Nike Air Force 1"), (r"^Onitsuka\b(?!\s+Tiger)", "Onitsuka Tiger"),
              (r"^SB\b", "Nike SB"), (r"^V2K\b", "Nike V2K"), (r"^Dunk\b", "Nike Dunk"), (r"^Air Max\b", "Nike Air Max"),
              (r"^Jordan\b", "Air Jordan")]


# Dép YS-01 (hãng Yeezy / YZY tự làm, không phải adidas): không có mã hãng, đặt mã theo màu (chủ shop duyệt 30/12). Size các bảng ghi là UK.
# "Nâu" / "Brown" = Fudge (đã so ảnh). Xám của Subway nhạt hơn xám bảng 8 nên không gộp; Chocolate, Flax, Onyx, Bone chưa đưa lên.
YS01 = {"fudge": "FUDGE", "nâu": "FUDGE", "brown": "FUDGE", "black": "BLACK", "cream": "CREAM"}
YS01_NCC8 = YS01 | {"grey": "GREY", "vanilla": "VANILLA"}


def ys01(raw, colors=YS01):
    """'Slide YS-01 / Fudge' / 'Dép YS-01 Nâu' / 'YZY YS-01 Brown' → 'YS-01-FUDGE'; không phải YS-01 hoặc màu khác → ''."""
    m = re.search(r"(?i)YS-01\s*(?:/|\s)\s*(\w+)\s*$", raw)
    color = colors.get(m.group(1).lower()) if m else None
    return f"YS-01-{color}" if color else ""


def parse_ncc6(path):
    for tab, rows in read_book(path):
        hi = next((i for i, r in enumerate(rows) if len(r) > 1 and txt(r[1]).upper() == "TÊN"), None)
        if hi is None:
            continue
        head = rows[hi]
        eu = {n: size_label(c) for n, c in enumerate(head) if n >= 3 and size_label(c)}
        letters, uk = {n: letter_size(c) for n, c in enumerate(head) if n >= 3 and letter_size(c)}, {}
        uk.update({n: m.group(1) for n, c in enumerate(head) if n >= 3 for m in [re.fullmatch(r"(?i)(\d{1,2})\s*uk", txt(c))] if m})
        start = hi + 1
        # dòng phụ ngay dưới tiêu đề: cùng các cột đó là size chữ (áo) hoặc size UK (dép Yeezy)
        while start < len(rows) and not txt(rows[start][0]) and not txt(rows[start][1] if len(rows[start]) > 1 else ""):
            for n, c in enumerate(rows[start]):
                m = re.fullmatch(r"(?i)(\d{1,2})\s*uk", txt(c))
                if m:
                    uk[n] = m.group(1)
                elif letter_size(c):
                    letters[n] = letter_size(c)
            start += 1
        brand = next((b for pat, b in NCC6_BRAND if re.search(pat, tab, re.I)), None)
        for r in rows[start:]:
            cell = txt(r[1]) if len(r) > 1 else ""
            if r.an or not cell or not txt(r[0]) or "/" not in cell:
                continue
            name, code = [x.strip() for x in cell.rsplit("/", 1)]
            slide = ys01(code)
            code = re.sub(r"\s+", "", code.upper()) if re.fullmatch(r"[A-Za-z0-9]{4,}(\s*-\s*[A-Za-z0-9]{1,4})?", code.strip()) and re.search(r"\d", code) else slide
            for pat, full in NCC6_SHORT:
                name = re.sub(pat, full, name, flags=re.I)
            is_ao = bool(CLOTHES.search(name)) and not SHOES_WORD.search(name)
            if brand and not is_ao and not re.match(r"(?i)(adidas|nike|air jordan|puma|onitsuka|jeep|champion|new balance|asics)\b", name):
                name = f"{brand} {name}"
            on = [n for n, c in enumerate(r) if n >= 3 and re.fullmatch(r"[1-9]\d*", txt(c))]
            if is_ao:
                cols = letters
            elif slide or re.search(r"(?i)yeezy\s+(foam|slide)", name):  # dép Yeezy: các cột đó là size UK (dòng phụ "4uk…12uk")
                cols = {n: ADIDAS_UK.get(u) for n, u in uk.items()}
            else:
                cols = dict(eu)
                cols.update({n: ADIDAS_UK.get(u) for n, u in uk.items() if n not in eu})
            sizes = {cols[n]: None for n in on if cols.get(n)}
            yield item("ncc6", tab, name, code, sizes, None, "ao" if is_ao else None)


NCC7_NAMES = [(r"^AF1\b\s*(Shadow|Fontanka)?\s*-?\s*", r"Nike Air Force 1 \1 "), (r"^Super Star\b", "Adidas Superstar"),
              (r"^Super Court\b", "Adidas Supercourt"), (r"^(Evo SL|Samba|Stan Smith|Ultra Boost|Adilet)", r"Adidas \1"),
              (r"^(Blazer|Legacy|Dunk)", r"Nike \1")]


def ncc7_code(cell):
    """'DD8959-100 (W)' / 'CT2302 100 (M)' / '553558605' / 'IX50041-21' (gạch sai chỗ) / 'bq6472 110' → mã chuẩn; không có mã → ''."""
    s = re.sub(r"\s+", " ", txt(cell).upper())
    s = re.sub(r"\b([A-Z]{2}\d{4})(\d)-(\d{2})\b", r"\1-\2\3", s)
    s = re.sub(r"\b(\d{6})[ -]?(\d{3})\b", r"\1-\2", s)
    m = re.search(r"\b([A-Z]{2}\d{4})[ -](\d{3})\b|\b\d{6}-\d{3}\b|\b[A-Z]{1,2}\d{4,5}\b", s)
    return m.group(0).replace(" ", "-") if m else ""


def ncc7_qty(v):
    return bool(re.fullmatch(r"[1-9]\d*", txt(v)))


def parse_ncc7(path):
    book = list(read_book(path))
    titles = {txt(rows[0][0]) for _, rows in book if rows and rows[0] and txt(rows[0][0])}
    for tab, rows in book:
        # khối của trang khác chép lại ở cuối trang (số cũ hơn): dừng ở dòng tiêu đề của trang đó
        end = next((i for i, r in enumerate(rows) if i and r and txt(r[0]) in titles), len(rows))
        rows = rows[:end]
        flat = next((r for r in rows[:2] if "Mã giày" in [txt(c) for c in r]), None)
        if flat:  # trang Jordan Mid / High: mỗi dòng một mẫu, cột size ghi số đôi
            ci = [txt(c) for c in flat].index("Mã giày")
            size_row = rows[rows.index(flat) + 1]
            cols = {n: size_label(c) for n, c in enumerate(size_row) if n > ci + 1 and re.fullmatch(r"\d{2}([.,]5)?", txt(c))}
            last = max(cols, default=0)
            if last and txt(size_row[last]) and last - 1 in cols and size_sort(cols[last])[1] < size_sort(cols[last - 1])[1]:
                cols.pop(last)  # cột "Tổng"
            kind = name = ""
            for r in rows[rows.index(flat) + 2:]:
                get = lambda k: txt(r[k]) if 0 <= k < len(r) else ""  # noqa: E731
                if get(ci - 2):
                    kind, name = (get(ci - 3) if ci >= 3 else ""), get(ci - 2)
                price = price_k(r[ci + 1]) if ci + 1 < len(r) else None
                on = {s: price for n, s in cols.items() if n < len(r) and ncc7_qty(r[n])}
                if not on or r.an:
                    continue
                raw = f"Air Jordan 1 {kind.capitalize()} {name}" if kind else name
                yield item("ncc7", tab, re.sub(r"\s+", " ", raw), ncc7_code(get(ci)), on if price else {})
            continue
        for hi, head in enumerate(rows):
            if head.an:
                continue
            for j, c in enumerate(head):
                if txt(c).lower() != "giá" or j < 1:
                    continue
                heads = {n: txt(head[n]).upper() for n in range(j + 1, min(j + 6, len(head)))}
                stock = [n for n, h in heads.items() if h in ("HN", "HCM")]
                note_col = next((n for n, h in heads.items() if h == "GHI CHÚ"), None)
                name, tag = txt(head[j - 2]) if j > 1 else "", txt(head[j - 1])
                up = hi
                while not name and up and j > 1 and hi - up < 14:  # khối Women / GS nằm dưới khối Men cùng mẫu
                    up -= 1
                    name = txt(rows[up][j - 2]) if j - 2 < len(rows[up]) else ""
                code, by_code = ncc7_code(tag) or ys01(name), {}
                uk = code.startswith("YS-01")
                for r in rows[hi + 1:]:
                    if j < len(r) and txt(r[j]).lower() == "giá":
                        break
                    if r.an:
                        continue
                    get = lambda k: r[k] if k is not None and k < len(r) else None  # noqa: E731
                    if not any(ncc7_qty(get(n)) for n in stock) or not (uk or re.fullmatch(r"\d{2}([.,]5)?", txt(get(j - 1)))):
                        continue
                    note, p = txt(get(note_col)), price_k(get(j))
                    if not p or re.search(r"(?i)(?<!\w)ố(?!\w)|flaw|lỗi", note):
                        continue
                    s = ADIDAS_UK.get(txt(get(j - 1))) if uk else size_label(get(j - 1))
                    if s:  # dép ghi size UK (4, 5…) và không có mã: bỏ
                        by_code.setdefault(code or ncc7_code(note), {})[s] = p
                full = name
                for pat, new in NCC7_NAMES:
                    full = re.sub(pat, new, full, flags=re.I)
                if re.search(r"(?i)jordan", tab) and not re.search(r"(?i)dunk|all white", name):
                    full = "Air Jordan 1 Low " + full
                full = re.sub(r"\s+", " ", re.sub(r"\s+-\s+|tem vàng", " ", full)).strip()
                sex = re.search(r"\((W|GS)\)|^(Women|GS)$", tag)
                for code2, sizes in by_code.items():
                    if re.search(r"(?i)adidas|adilet", full) and re.search(r"-\d{3}$", code2):
                        full, code2 = full + f" (mã ghi nhầm {code2})", ""
                    yield item("ncc7", tab, full, code2, sizes) | {"gender_raw": full + (" (GS)" if sex and "GS" in sex.group(0) else " (W)" if sex else "")}


def parse_ncc8(path):
    for tab, rows in read_book(path):
        cols = sorted({j for r in rows for j, c in enumerate(r) if txt(c) == "Size" and j + 1 < len(r) and txt(r[j + 1]) == "Sẵn"})
        for j in cols:  # tên j-1 (dòng CUỐI khối, cạnh ô "Tổng SL"), size j, sẵn j+1, đang về j+2, giá j+3, ghi chú j+4
            block = []
            for r in rows:
                get = lambda k: r[k] if k < len(r) else None  # noqa: E731
                if txt(get(j)) == "Size":
                    block = []
                elif txt(get(j)).startswith("Tổng SL"):
                    name, by_code, last = re.sub(r"\b([A-Z]{1,2}\d{4,5}) / [A-Z]{2}\d{4}\b", r"\1", txt(r[j - 1])), {}, None  # 'B75806 / IG9030': cùng một đôi, lấy mã đầu
                    if name and not r.an and txt(get(j + 1)) != "0":  # "Tổng SL" ghi 0: coi như hết
                        main = ys01(name, YS01_NCC8) or code_of(name)
                        for b in block:
                            cell = lambda k: b[k] if k < len(b) else None  # noqa: E731
                            s, note = size_label(cell(j)) or letter_size(cell(j)), txt(cell(j + 4))
                            if main.startswith("YS-01"):
                                s = ADIDAS_UK.get(txt(cell(j)))
                            price = price_k(cell(j + 3)) or price_k(cell(j + 2))  # giá gõ lạc sang cột "Đang về" (số ≥ 100 là giá)
                            code = bp.find_code(norm_code(note)) or ""  # ghi chú có mã khác: size đó thuộc mã trong ghi chú
                            if code and last and code[:-1] == last[1][:-1] and int(code[-1]) == int(last[1][-1]) + 1:
                                code, last = last[0], (last[0], code)  # kéo ô trong bảng tính: KI8482, KI8483, KI8484 → vẫn là KI8482
                            elif code:
                                last = (code, code)
                            if s and price and not b.an and ncc7_qty(cell(j + 1)) and not re.search(r"(?i)(?<!\w)ố(?!\w)|flaw|lỗi", note):
                                by_code.setdefault(code, {})[s] = price
                        yield item("ncc8", tab, name, main, by_code.pop("", {}))
                        for code, sizes in by_code.items():
                            yield item("ncc8", tab, name.replace(main, code) if main else name, code, sizes)
                    block = []
                else:
                    block.append(r)


PARSERS = {"ncc8": parse_ncc8, "ncc7": parse_ncc7, "ctv": parse_ctv, "hana": parse_hana, "trung": parse_trung, "thang": parse_thang, "ncc5": parse_ncc5, "ncc6": parse_ncc6}
PRICES = Path(__file__).resolve().parent.parent / "data" / "gia-rieng.csv"  # giá bán đặt riêng theo mã (nghìn đồng)


def custom_prices():
    import csv
    if not PRICES.exists():
        return {}
    out = {}
    with PRICES.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.reader(f):
            if len(r) > 1 and r[0].strip() and r[0].strip() != "Mã" and price_k(r[1]):
                out[r[0].strip().upper()] = price_k(r[1])
    return out


def nearest_price(known, size):
    """Giá của size gần nhất đã có giá (bằng nhau thì lấy giá cao hơn); size chữ: giá thấp nhất."""
    a = size_sort(size)
    if a[0] != 0:
        return min(known.values())
    num = [(abs(size_sort(s)[1] - a[1]), -p) for s, p in known.items() if size_sort(s)[0] == 0]
    return -min(num)[1] if num else min(known.values())


# ---------- gộp + ghi ----------

def current_products():
    text = bp.OUT.read_text(encoding="utf-8")
    return json.loads(re.search(r"window\.PRODUCTS\s*=\s*(.*);\s*$", text, re.S).group(1))


def clean_name(raw, code):
    name = bp.display_name(re.sub(r"\s+", " ", raw), code) if raw else ""
    name = re.sub(r"(?i)\s*\bsẵn\s+(sg|hn|hcm)\s*$", "", name)
    name = re.sub(r"^\(?(gs|w)\)?\s+", "", name, flags=re.I)
    name = re.sub(r"\s+(sz|size)\s+khác.*$|\s+có\s+order.*$|\s+-\s*\d{2}(,5)?\s*$", "", name, flags=re.I)  # ghi chú của NCC
    return name.strip(" -/")


SMALL_WORDS = {"GEL", "CAT", "AND", "LOW", "MID", "RED", "AIR", "MAX", "RUN", "PRO", "THE", "OF", "FF", "X"}
KEEP_UPPER = {"JDI", "OG", "GS", "NYC", "SE", "II", "III", "IV", "USA", "UNC", "QS", "SB", "GT", "FTR", "BB", "HC", "AC", "GTX", "LX", "PRM", "SP", "TR", "W"}


def tidy_name(name):
    """Tên bảng NCC viết HOA cả câu ('PUMA COOL CAT OLIVE CAMO') → 'Puma Cool Cat Olive Camo'. Tên viết thường giữ nguyên."""
    letters = [c for c in name if c.isalpha()]
    if len(name) <= 12 or not letters or sum(c.isupper() for c in letters) <= 0.6 * len(letters):
        return name
    out = []
    for w in name.split():
        core = w.strip("'\"()/")
        if core.isalpha() and core.isupper() and core not in KEEP_UPPER and (len(core) > 3 or core in SMALL_WORDS):
            w = w.replace(core, "and" if core == "AND" else core.capitalize())
        out.append(w)
    return " ".join(out)


def clean_note(note):
    """Ghi chú của NCC dành cho CTV ('Giá xả không giảm thêm') không hiện cho khách; lỗi ngoại quan thì giữ, viết lại cho rõ."""
    parts = []
    for part in re.split(r"\s*[/;]\s*", note or ""):
        if not part or re.search(r"giá xả|không giảm|ko giảm|k giảm", part, re.I):
            continue
        if re.search(r"flaw", part, re.I):
            part = "Hàng có lỗi nhỏ về ngoại quan (flaw nhẹ) — nhắn shop để xem ảnh chi tiết trước khi mua"
        parts.append(part[0].upper() + part[1:])
    return "; ".join(parts)


def custom_names():
    import csv
    if not bp.NAMES.exists():
        return set()
    with bp.NAMES.open(encoding="utf-8-sig", newline="") as f:
        return {r[0].strip().upper() for r in csv.reader(f) if r and r[0].strip() and r[0] != "Mã"}


def sibling_model(code, old_by):
    """Tên dòng giày của các mẫu cùng mã gốc (FZ2158-600 ← FZ2158-102 'Nike Zoom Vapor Pro 3'): phần chữ đầu giống nhau."""
    base = re.split(r"[-_ ]", code)[0]
    if len(base) < 5:
        return ""
    names = [p["name"] for c, p in old_by.items() if c != code and re.split(r"[-_ ]", c)[0] == base and p.get("name")]
    if not names:
        return ""
    words = [re.sub(r"['\"“”‘’]", "", n).split() for n in names]
    common = []
    for ws in zip(*words):
        if len({w.lower() for w in ws}) != 1:
            break
        common.append(ws[0])
    if len(common) < 2:  # tên khác nhau: lấy tên ngắn nhất, bỏ phần màu sau dấu nháy
        common = min((re.split(r"['\"“‘]", n)[0].split() for n in names), key=len)
    return " ".join(common) if len(common) >= 2 else ""


def code_only(name, brand):
    """Tên chỉ có hãng + mã (+ "Set"): 'Nike DC7486-010', 'Set Nike Fz0686-100'."""
    words = [w for w in name.split() if w.lower() not in brand.lower().split() + ["set"]]
    return all(re.search(r"\d", w) and len(w) >= 5 for w in words)


def merge(items, old):
    by = {}
    errs = []
    for it in items:
        code = it["code"]
        if not code:
            if it["sizes"] and it["raw"]:
                errs.append(f"{it['src']} / {it['tab']}: không thấy mã trong \"{it['raw'][:60]}\"")
            continue
        kind = it.get("kind") or kind_of(it["tab"], it["raw"])
        if kind == "pk":
            continue
        # giày: bỏ size chữ (ô ghi lạc); quần áo: giữ cả size chữ lẫn size số (quần jean, đồ trẻ em)
        sizes = {s: p for s, p in it["sizes"].items() if kind == "ao" or not letter_size(s.split()[0])}
        it = dict(it, sizes=sizes)
        rec = by.setdefault(code, {"code": code, "names": [], "tabs": set(), "sizes": {}, "srcs": {}, "notes": set(), "raw": "", "kinds": set(), "free": {}})
        rec["kinds"].add(kind)
        if it["raw"]:
            rec["names"].append((it["src"], it["raw"]))
            rec["raw"] += " " + (it.get("gender_raw") or it["raw"])
        rec["tabs"].add(it["tab"])
        if it.get("note"):
            rec["notes"].add(it["note"])
        for s, p in it["sizes"].items():
            if p is None:  # bảng không ghi giá: giá tìm ở bước sau
                rec["free"].setdefault(s, it["src"])
                continue
            if s not in rec["sizes"] or p < rec["sizes"][s]:
                rec["sizes"][s] = p
                rec["srcs"][s] = it["src"]
    old_by = {p["code"]: p for p in old if p.get("code")}
    out, need_name = [], []
    for code, rec in by.items():
        prev = old_by.get(code)
        brand, model = None, None
        for t in rec["tabs"]:
            brand, model = tab_hint(t)
            if brand:
                break
        name = prev["name"] if prev else ""
        if not name:
            for pref in ("ncc5", "trung", "thang", "hana", "ctv", "ncc6", "ncc7", "ncc8"):
                cand = [clean_name(r, code) for s, r in rec["names"] if s == pref]
                cand = [c for c in cand if len(c) > 3]
                if cand:
                    name = cand[0]
                    break
        if not name:
            name = sibling_model(code, old_by)
        if not name:
            name = f"{model or brand or ''} {code}".strip()
            if rec["sizes"] and code not in custom_names():
                need_name.append(code)
        name = re.sub(r"\s+(sz|size)\s+khác.*$|\s+có\s+order.*$|\s+-\s*\d{2}(,5)?\s*$", "", name, flags=re.I).strip()
        if len(name.split()) > 2:  # tên dòng giày + mã (lượt trước): bỏ mã, mã đã hiện riêng trên thẻ
            name = re.sub(r"\s+" + re.escape(code) + r"$", "", name, flags=re.I)
        detected = bp.detect(bp.BRAND_RULES, name + " " + rec["raw"], None)
        old_brand = (prev or {}).get("brand")
        brand = (old_brand if old_brand != "Khác" else None) or detected or code_brand(code) or brand or "Khác"
        if code.startswith("YS-01-"):
            brand = "Yeezy"
        first = brand.split()[0]
        name = re.sub(r"^Khác\s+", "", name)  # lượt trước ghép chữ "Khác" vào đầu tên
        if brand != "Khác" and not re.search(r"\b" + re.escape(first) + r"\b", name, re.I):
            name = f"{brand} {name}"
        name = tidy_name(name)
        gender = (prev or {}).get("gender") or bp.detect(bp.GENDER_RULES, rec["raw"], "unisex")
        sizes = sorted(rec["sizes"].items(), key=lambda kv: size_sort(kv[0]))
        letters = any(size_sort(s)[0] != 0 for s, _ in sizes)
        # quần áo: có ghi ở trang / tên quần áo và có size chữ (chỉ có size giày là giày đọc nhầm, VD DH6933-100)
        is_ao = ("ao" in rec["kinds"] and (letters or not sizes)) or (not sizes and (prev or {}).get("cat") == "ao")
        if is_ao and code not in custom_names() and code_only(name, brand):
            # quần áo bảng chỉ ghi mã: chưa lên web (không tên, không ảnh) cho tới khi có tên trong data/ten-mau.csv
            if rec["sizes"]:
                need_name.append(code)
            sizes = []
        retail = {s: gia_ban(p) for s, p in sizes}
        # Size chỉ có ở bảng không ghi giá: giá hiện tại của mẫu (size gần nhất) > giá đặt riêng > giá cũ trên web; chưa có thì chờ
        wait, how = [], None
        free = [s for s in rec["free"] if s not in retail and (is_ao or not letter_size(s.split()[0]))]
        if free and not (is_ao and code not in custom_names() and code_only(name, brand)):  # quần áo chỉ ghi mã: chờ có tên
            prev_p = {x["s"]: x.get("p", prev.get("price")) for x in (prev or {}).get("sizes") or [] if x.get("p", prev.get("price"))}
            base = dict(retail) or ({} if code in custom_prices() else prev_p)
            how = "mẫu đang có" if base else "giá đặt riêng" if code in custom_prices() else "GIÁ CŨ trên web"
            for s in free:
                pr = nearest_price(base, s) if base else custom_prices().get(code) or (prev or {}).get("price")
                if pr:
                    retail[s] = pr
                    rec["srcs"][s] = rec["free"][s]
                else:
                    wait.append(s)
        all_sizes = sorted(retail, key=size_sort)
        price = min(retail.values()) if retail else (prev or {}).get("price")
        p = {"id": bp.slugify(code), "code": code, "name": name, "brand": brand, "gender": gender, "price": price,
             "sizes": [dict({"s": s}, **({"p": retail[s]} if retail[s] != price else {})) for s in all_sizes]}
        if wait:
            p["_wait"] = sorted(wait, key=size_sort)
        if how:
            p["_how"] = how
        if is_ao:
            p["cat"] = "ao"
            # quần áo có cả size chữ lẫn size số: size số đọc từ trang giày của cùng bảng (cột size giày) → bỏ
            if any(size_sort(s["s"])[0] == 1 for s in p["sizes"]):
                p["sizes"] = [s for s in p["sizes"] if size_sort(s["s"])[0] != 0]
                if p["sizes"]:
                    p["price"] = min(s.get("p", price) for s in p["sizes"])
                    p["sizes"] = [dict({"s": s["s"]}, **({"p": s.get("p", price)} if s.get("p", price) != p["price"] else {})) for s in p["sizes"]]
        notes = sorted({n for n in (clean_note(x) for x in rec["notes"]) if n})
        if notes:
            p["note"] = "; ".join(notes)
        p["_srcs"] = rec["srcs"]
        p["_ctv"] = {s: v for s, v in sizes if s in {x["s"] for x in p["sizes"]}}
        p["_free"] = sorted((s for s in p["_srcs"] if p["_srcs"][s] == "ncc6" and s in retail), key=size_sort)
        out.append(p)
    return out, sorted(set(need_name)), errs


def report(new, old, need_name, errs, counts):
    old_by = {p["code"]: p for p in old}
    new_by = {p["code"]: p for p in new}
    stock = lambda p: {s["s"] for s in p.get("sizes") or []}  # noqa: E731
    came = [c for c, p in new_by.items() if stock(p) and not stock(old_by.get(c, {}))]
    gone = [c for c, p in old_by.items() if stock(p) and not stock(new_by.get(c, {}))]
    changed = [c for c, p in new_by.items() if c in old_by and stock(p) and stock(old_by[c]) and stock(p) != stock(old_by[c])]
    price = [c for c, p in new_by.items() if c in old_by and stock(p) and stock(old_by[c]) and p.get("price") != old_by[c].get("price")]
    L = ["# Báo cáo kiểm hàng", "", "Đọc từ bảng NCC: " + ", ".join(f"{k} {v} mẫu" for k, v in counts.items()), "",
         f"- Còn hàng: {sum(1 for p in new if stock(p))} mẫu (trước {sum(1 for p in old if stock(p))})",
         f"- Mới về / có lại: {len(came)}", f"- Hết hàng (ẩn khỏi web): {len(gone)}",
         f"- Đổi size: {len(changed)}", f"- Đổi giá: {len(price)}", ""]
    def lst(title, codes, fmt):
        if codes:
            L.append(f"## {title} ({len(codes)})")
            L.extend(fmt(c) for c in sorted(codes))
            L.append("")
    lst("Mới về / có lại", came, lambda c: f"- {c} {new_by[c]['name']} · {new_by[c]['price']}k · size {', '.join(sorted(stock(new_by[c])))}")
    lst("Hết hàng", gone, lambda c: f"- {c} {old_by[c]['name']}")
    lst("Đổi giá", price, lambda c: f"- {c} {new_by[c]['name']}: {old_by[c].get('price')}k → {new_by[c]['price']}k")
    lst("Cần đặt tên (bảng chỉ ghi mã)", need_name, lambda c: f"- {c} (đang để: {new_by[c]['name']})")
    free = [c for c, p in new_by.items() if p.get("_free")]
    lst("Size lấy từ bảng không ghi giá (giá theo mẫu đang có / giá cũ / giá đặt riêng)", free,
        lambda c: f"- {c} {new_by[c]['name']} · {new_by[c]['price']}k · size {', '.join(new_by[c]['_free'])}"
                  + ("" if new_by[c].get("_how") == "mẫu đang có" else " · " + str(new_by[c].get("_how"))))
    lst("Chờ giá (mẫu chỉ có ở bảng không ghi giá, chưa lên web)", [c for c, p in new_by.items() if p.get("_wait")],
        lambda c: f"- {c} {new_by[c]['name']} · size {', '.join(new_by[c]['_wait'])}")
    lst("Dòng không đọc được mã", errs, lambda e: f"- {e}")
    return "\n".join(L) + "\n"


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith("-"):
        sys.exit(__doc__)
    folder = Path(args[0])
    out_report = Path(args[args.index("--bao-cao") + 1]) if "--bao-cao" in args else None
    items, counts = [], {}
    for f in sorted(folder.glob("*.xlsx")):
        kind = next((k for k in PARSERS if f.name.lower().startswith(k)), None)
        if not kind:
            continue
        got = list(PARSERS[kind](f))
        counts[kind] = sum(1 for g in got if g["sizes"])
        items += got
    old = current_products()
    new, need_name, errs = merge(items, old)
    # mẫu cũ không còn trong bảng NCC nào: giữ trên danh sách nhưng hết size (web tự ẩn)
    have = {p["code"] for p in new}
    for p in old:
        if p.get("code") and p["code"] not in have:
            q = {k: v for k, v in p.items() if k not in ("sizes", "since", "order")}
            q["sizes"] = []
            new.append(q)
    order = {p["code"]: p.get("order", 10 ** 6) for p in old}
    new.sort(key=lambda p: (order.get(p["code"], 10 ** 6), p["brand"], p["name"]))
    text = report(new, old, need_name, errs, counts)
    if out_report:
        out_report.write_text(text, encoding="utf-8")
    print(text)
    if "--thu" in args:
        return
    for i, p in enumerate(new):
        p["order"] = i
        p.pop("_srcs", None)
        p.pop("_ctv", None)
        p.pop("_free", None)
        p.pop("_wait", None)
        p.pop("_how", None)
        img = bp.find_image(p["code"])
        if img:
            p["image"] = img
        else:
            p.pop("image", None)
    bp.apply_names(new)
    bp.fix_sizes(new)
    bp.mark_arrivals(new)
    bp.write_products(new)
    static_pages.main()


if __name__ == "__main__":
    main()
