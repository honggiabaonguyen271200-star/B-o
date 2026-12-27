#!/usr/bin/env python3
"""Mẫu order: bảng chép từ app Dewu (data/order-dewu.csv) → data/order.js cho web.

Cách dùng:
    python3 scripts/order.py [file.csv] [--thu]
    python3 scripts/order.py --ty-gia <số> --phi <số> --nguong <số> --cong <số> --lai <số>   (đặt / đổi số tính giá)

Giá bán tính theo bảng tính giá của chủ shop (dòng dịch vụ "THƯỜNG", ô "GIÁ BÁN KHÁCH"; chủ shop chốt 27/12):
    vốn = giá tệ × tỷ giá + phí vận chuyển
    bán = vốn + phần cộng khi vốn dưới ngưỡng; từ ngưỡng trở lên: vốn / (1 − phần trăm lãi); làm tròn lên 10.000đ.
Năm con số (tỷ giá, phí, ngưỡng, phần cộng, phần trăm lãi) là số nội bộ của shop và đổi theo thời gian nên
KHÔNG ghi trong repo (repo công khai): chép từ bảng tính giá, đưa vào một lần bằng các tham số ở trên, script
nhớ lại ở data/order-gia.json (chỉ giữ trên máy). Thiếu số nào thì mẫu không có cột "Giá bán" ghi "Nhắn shop báo giá".

Bảng (UTF-8, có dòng tiêu đề): Mã, Hãng, Tên, Giá tệ, Size và giá, Ngày tra, Ghi chú
    Size và giá: "36:569;36.5:589;37:569" (size EU : giá tệ). Để trống cũng được.
    Thêm cột "Giá bán" (nghìn đồng) nếu chủ shop muốn tự đặt giá cho một mẫu: cột này thắng công thức.

Bảng ghi giá gốc bằng tệ nên KHÔNG đưa lên GitHub (repo công khai; file nằm trong .gitignore).
data/order.js chỉ có giá bán tiền Việt (nghìn đồng) hoặc không có giá → web ghi "Nhắn shop báo giá".

Bỏ qua: dòng thiếu mã / hãng, mẫu web đang có sẵn (web hiện mẫu đó là hàng sẵn), dòng thiếu tên mà web
chưa từng có mẫu đó (in ở mục "Chờ tên"). --thu: chỉ in báo cáo, không ghi file.
"""
import argparse
import csv
import json
import math
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "order-dewu.csv"
OUT = ROOT / "data" / "order.js"
PRODUCTS = ROOT / "data" / "products.js"
GIA = ROOT / "data" / "order-gia.json"   # số tính giá của shop; không đưa lên GitHub
KEYS = ("ty_gia", "phi", "nguong", "cong", "lai")   # đồng / tệ, đồng, đồng, đồng, phần trăm (0–1)
RATE = {}       # số đang dùng (main() nạp)


def gia_ban(te):
    """Giá bán (nghìn đồng) từ giá tệ trên Dewu, theo bảng tính giá của chủ shop.

    Chưa đủ số tính giá (RATE): trả None, web ghi "Nhắn shop báo giá".
    """
    if not te or any(RATE.get(k) is None for k in KEYS):
        return None
    von = te * RATE["ty_gia"] + RATE["phi"]
    ban = von + RATE["cong"] if von < RATE["nguong"] else von / (1 - RATE["lai"])
    return int(math.ceil(round(ban / 1000.0, 3) / 10.0) * 10)


def so(v):
    """Số ghi kiểu Việt: bỏ dấu chấm / phẩy ngăn nghìn ('1.250.000' → 1250000), '12,5%' → 0.125."""
    v = str(v).strip().replace(" ", "")
    if v.endswith("%"):
        return float(v[:-1].replace(",", ".")) / 100
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", v):
        v = re.sub(r"[.,]", "", v)
    return float(v.replace(",", "."))


def load_rate(given, save):
    """Nạp số tính giá: từ file đã nhớ, rồi từ dòng lệnh (ghi nhớ lại vào data/order-gia.json)."""
    if GIA.exists():
        try:
            RATE.update(json.loads(GIA.read_text(encoding="utf-8")))
        except ValueError:
            pass
    new = {k: so(v) for k, v in given.items() if v}
    if new.get("lai", 0) >= 1:
        new["lai"] /= 100      # ghi số nguyên thì hiểu là phần trăm
    RATE.update(new)
    if new and save:
        GIA.write_text(json.dumps({k: RATE[k] for k in KEYS if k in RATE}, ensure_ascii=False) + "\n", encoding="utf-8")


def slugify(text):
    """Giống build_products.slugify: id của mẫu = mã viết thường, bỏ dấu, nối bằng gạch."""
    text = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def compact(text):
    return re.sub(r"[^a-z0-9]", "", slugify(text))


def number(v):
    m = re.search(r"\d+(?:[.,]\d+)?", str(v or "").replace(" ", ""))
    return float(m.group(0).replace(",", ".")) if m else None


FRAC = {"1/3": "", "2/3": ",5", "1/2": ",5"}


def eu_size(v):
    """'36.5' → '36,5', '36 2/3' → '36,5', '37 1/3' → '37' (như nguon_hang.eu_size). Size chữ giữ nguyên."""
    v = str(v or "").strip()
    m = re.fullmatch(r"(?:EU\s*)?(\d{2})(?:\s*[.,](\d)\d*|\s+([12]/[23]))?", v, re.I)
    if not m:
        return v.upper() if re.fullmatch(r"[A-Za-z0-9]{1,4}", v) else None
    if m.group(3):
        return m.group(1) + FRAC[m.group(3)]
    d = m.group(2)
    return m.group(1) + (",5" if d and 5 <= int(d) <= 7 else "")


def size_key(s):
    m = re.match(r"\d+(?:,\d)?", s)
    return (0, float(m.group(0).replace(",", "."))) if m else (1, 0)


def gender_of(*texts):
    t = " ".join(texts).lower()
    if re.search(r"\(gs\)|\bgs\b|trẻ em|tre em|kid", t):
        return "gs"
    if re.search(r"\(w\)|bản nữ|ban nu|code nữ|women|wmns", t):
        return "nu"
    return "unisex"


def read_products():
    """{mã gọn: mẫu} của web hiện tại."""
    if not PRODUCTS.exists():
        return {}
    s = PRODUCTS.read_text(encoding="utf-8")
    items = json.loads(s[s.index("["):s.rindex("]") + 1])
    return {compact(p["code"]): p for p in items if p.get("code")}


def build(rows, known):
    out, skipped, waiting, seen = [], [], [], {}
    for n, row in enumerate(rows, 2):
        row = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()}
        code, brand, name = row.get("mã", ""), row.get("hãng", ""), row.get("tên", "")
        if not code or not brand:
            if any(row.values()):
                skipped.append(f"dòng {n}: thiếu mã hoặc hãng")
            continue
        key = compact(code)
        if key in seen:
            skipped.append(f"dòng {n}: mã {code} lặp lại (đã có ở dòng {seen[key]})")
            continue
        seen[key] = n
        old = known.get(key)
        if old and old.get("sizes"):
            skipped.append(f"dòng {n}: {code} web đang có sẵn")
            continue
        if not name and old:
            name = old["name"]
        if not name:
            waiting.append(f"{code} ({brand})" + (f": {row.get('ghi chú')}" if row.get("ghi chú") else ""))
            continue
        own = number(row.get("giá bán"))
        base = number(row.get("giá tệ"))
        price = int(own) if own else (gia_ban(base) if base else None)
        sizes = []
        for part in re.split(r"[;\n]+", row.get("size và giá", "")):
            if not part.strip():
                continue
            s, _, te = part.partition(":")
            s = eu_size(s)
            if not s or any(x["s"] == s for x in sizes):
                continue
            item = {"s": s}
            p = None if own else (gia_ban(number(te)) if number(te) else None)
            if p and p != price:
                item["p"] = p
            sizes.append(item)
        sizes.sort(key=lambda x: size_key(x["s"]))
        item = {"id": (old or {}).get("id") or slugify(code), "code": (old or {}).get("code") or code,
                "name": name, "brand": (old or {}).get("brand") or brand,
                "gender": (old or {}).get("gender") or gender_of(name, row.get("ghi chú", ""))}
        if price:
            item["price"] = price
        if sizes:
            item["sizes"] = sizes
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", row.get("ngày tra", "")):
            item["date"] = row["ngày tra"]
        out.append(item)
    return out, skipped, waiting


def write(items):
    body = "[" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in items) + "]"
    OUT.write_text("// File tự sinh bởi scripts/order.py — không sửa tay. Mẫu shop nhận order (không có giá gốc).\n"
                   "window.ORDER = " + body + ";\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file", nargs="?")
    ap.add_argument("--thu", action="store_true", help="chỉ in báo cáo, không ghi file")
    ap.add_argument("--ty-gia", help="tỷ giá tính cho khách, đồng / tệ")
    ap.add_argument("--phi", help="phí vận chuyển, bao bì một đôi, đồng")
    ap.add_argument("--nguong", help="mức vốn (đồng) đổi cách cộng lãi")
    ap.add_argument("--cong", help="phần cộng thêm (đồng) khi vốn dưới ngưỡng")
    ap.add_argument("--lai", help="phần trăm lãi khi vốn từ ngưỡng trở lên")
    args = ap.parse_args()
    load_rate({"ty_gia": args.ty_gia, "phi": args.phi, "nguong": args.nguong, "cong": args.cong, "lai": args.lai},
              not args.thu)
    src = Path(args.file) if args.file else SRC
    if not src.exists():
        sys.exit(f"Chưa có bảng mẫu order: {src}\nChép từ app Dewu theo các cột ghi ở đầu file scripts/order.py.")
    with src.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    items, skipped, waiting = build(rows, read_products())
    priced = sum(1 for x in items if x.get("price"))
    print(f"Mẫu order lên web: {len(items)} (có giá: {priced}, ghi \"Nhắn shop báo giá\": {len(items) - priced})")
    if gia_ban(100) is None:
        thieu = ", ".join("--" + k.replace("_", "-") for k in KEYS if RATE.get(k) is None)
        print(f"Chưa đủ số tính giá (thiếu {thieu}): chép từ bảng tính giá của chủ shop rồi chạy lại. "
              "Chưa có thì mẫu không có cột \"Giá bán\" sẽ không hiện giá.")
    else:
        print("Giá tính theo số trong data/order-gia.json (bảng tính giá của chủ shop).")
    for title, lines in (("Bỏ qua", skipped), ("Chờ tên (chưa lên web)", waiting)):
        if lines:
            print(f"\n{title}: {len(lines)}")
            for line in lines:
                print("  - " + line)
    if args.thu:
        print("\n--thu: không ghi file.")
        return
    write(items)
    print(f"\nĐã ghi {OUT.relative_to(ROOT)}. Mở web kiểm tra mục Hàng order rồi mới commit.")


if __name__ == "__main__":
    main()
