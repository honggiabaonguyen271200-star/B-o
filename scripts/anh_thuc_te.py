#!/usr/bin/env python3
"""Ảnh thực tế THAM KHẢO (ảnh người khác chụp, lấy từ Dewu — không phải đôi của shop) → images/thuc-te/.

    python scripts/anh_thuc_te.py <thư mục ảnh đã soát>    # mỗi mẫu một thư mục con đặt tên theo MÃ, trong đó là ảnh (thứ tự theo tên file)
    python scripts/anh_thuc_te.py                          # chỉ ghi lại danh sách ảnh + danh sách mẫu còn thiếu

Ảnh được thu về cạnh dài 900px, WebP, bỏ thông tin máy ảnh / vị trí; tối đa MAX_REAL ảnh mỗi mẫu, và cả bộ ảnh của mẫu
(ảnh hãng + ảnh tham khảo) không quá 12. Mẫu đã có ảnh tham khảo thì ảnh mới nối tiếp phía sau; ảnh giống ảnh đã có thì bỏ.
Ghi images/thuc-te/danh-sach.js (trang mẫu đọc file này) và docs/anh-thuc-te-con-thieu.csv.
Trước khi chạy PHẢI soát bằng mắt: đúng mã, đúng màu, rõ giày, không lộ mặt người, không chữ quảng cáo / logo chèn,
không ảnh ghép, chữ trên giày không bị ngược. Đừng tin tên file: đặt từng ảnh cạnh ảnh hãng của mã đó VÀ của các mã ở cột
"Mã dễ nhầm" rồi mới nhận (lỗi 29/12: ảnh MR530KA nằm trong thư mục MR530SG). Không chắc thì bỏ. Cần Pillow.
"""
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "images" / "thuc-te"
MISSING = ROOT / "docs" / "anh-thuc-te-con-thieu.csv"
FIRST, FIRST_N = ROOT / "docs" / "anh-thuc-te-300-mau.csv", 300  # đợt chủ shop chọn làm trước (29/12)
MAX_REAL, MAX_SHOTS, SIDE, QUALITY, WANT = 8, 12, 900, 70, 8
LIMIT_MB, WARN_MB = 1000, 800  # GitHub Pages: trang web khoảng 1 GB
EXT = {".jpg", ".jpeg", ".png", ".webp"}


def read_js(path):
    return json.loads(re.search(r"=\s*([\[{].*[\]}])\s*;?\s*$", path.read_text(encoding="utf-8"), re.S).group(1))


def shots_of(code):
    return sorted((p for p in OUT.glob(code + "-*.webp") if re.fullmatch(re.escape(code) + r"-\d+", p.stem)), key=lambda p: int(p.stem.rsplit("-", 1)[1]))


def dhash(im):
    from PIL import Image
    g = list(im.convert("L").resize((9, 8), Image.LANCZOS).tobytes())
    return sum((g[r * 9 + c] > g[r * 9 + c + 1]) << (r * 8 + c) for r in range(8) for c in range(8))


def add(folder, products, brand):
    from PIL import Image, ImageOps
    OUT.mkdir(parents=True, exist_ok=True)
    codes, added = {p["code"].upper(): p["code"] for p in products}, 0
    for d in sorted(x for x in Path(folder).iterdir() if x.is_dir()):
        code = codes.get(d.name.upper())
        if not code:
            print("Bỏ qua, không có mã này trên web:", d.name)
            continue
        have = shots_of(code)
        own = [ROOT / "images" / "products" / f for f in brand.get(code, [])]
        seen, n = [dhash(Image.open(p)) for p in have + own if p.exists()], len(have)
        room = min(MAX_REAL, MAX_SHOTS - len(brand.get(code, [])))
        for f in sorted(p for p in d.iterdir() if p.suffix.lower() in EXT):
            if n >= room:
                break
            im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
            h = dhash(im)
            if min(im.size) < 560 or any(bin(h ^ s).count("1") <= 6 for s in seen):
                continue
            im.thumbnail((SIDE, SIDE), Image.LANCZOS)
            n += 1
            im.save(OUT / f"{code}-{n}.webp", quality=QUALITY, method=6)
            seen.append(h)
            added += 1
    return added


def look_alikes(products):
    """Mã → tối đa 4 mã cùng hãng có ảnh bìa giống nhất (theo dấu vân tay của Tìm bằng hình ảnh)."""
    try:
        import numpy as np
        book = json.loads((ROOT / "data" / "tim-anh.json").read_text(encoding="utf-8"))
        rows = np.fromfile(ROOT / "data" / "tim-anh.bin", np.int8).reshape(-1, book["dim"]).astype(float)
    except (ImportError, OSError, ValueError):
        return {}
    first = np.cumsum([0] + book["n"][:-1])
    vec = rows[first] / np.linalg.norm(rows[first], axis=1, keepdims=True)
    maker = {p["code"]: p["brand"] for p in products}
    who = np.array([maker.get(c, "?") for c in book["codes"]])
    out = {}
    for i, c in enumerate(book["codes"]):
        sim = np.where(who == who[i], vec @ vec[i], -1)
        sim[i] = -1
        out[c] = [book["codes"][j] for j in np.argsort(-sim)[:4] if sim[j] >= .6]
    return out


def write(products, brand):
    count, near = {}, look_alikes(products)
    for p in products:
        n = len(shots_of(p["code"]))
        if n:
            count[p["code"]] = n
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "danh-sach.js").write_text(
        "// Tự sinh bởi scripts/anh_thuc_te.py: số ảnh thực tế tham khảo của từng mã (images/thuc-te/<MÃ>-1.webp…)\nwindow.REAL_PHOTOS = "
        + json.dumps(dict(sorted(count.items())), separators=(",", ":")) + ";\n", encoding="utf-8")
    rows = []
    for p in products:
        if not p.get("sizes"):
            continue
        have, own = count.get(p["code"], 0), len(brand.get(p["code"], []))
        lack = min(WANT, MAX_SHOTS - own) - have
        if lack > 0:
            rows.append([p["code"], p["brand"], p["name"], len(p["sizes"]), p.get("price") or "", own, have, lack, " ".join(near.get(p["code"], []))])
    # Làm trước: từ 5 triệu trở xuống, nhiều size, ít ảnh
    rows.sort(key=lambda r: ((r[4] or 99999) > 5000, -r[3], r[5] + r[6]))
    for path, part in ((MISSING, rows), (FIRST, rows[:FIRST_N])):
        with path.open("w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f)
            w.writerow(["Thứ tự", "Mã", "Hãng", "Tên", "Số size còn", "Giá từ (nghìn đồng)", "Ảnh hãng", "Ảnh tham khảo đã có", "Còn thiếu", "Mã dễ nhầm"])
            w.writerows([i] + r for i, r in enumerate(part, 1))
    return count, rows


def site_mb():
    skip = {".git", "goc", "tai-ve"}
    return sum(f.stat().st_size for f in ROOT.rglob("*") if f.is_file() and not skip & set(f.relative_to(ROOT).parts)) / 1e6


def main():
    products = read_js(ROOT / "data" / "products.js")
    brand = read_js(ROOT / "images" / "products" / "danh-sach.js")
    if len(sys.argv) > 1:
        print("Thêm", add(sys.argv[1], products, brand), "ảnh.")
    count, rows = write(products, brand)
    mb = site_mb()
    print(f"{len(count)} mẫu có ảnh tham khảo, {sum(count.values())} ảnh. Còn thiếu: {len(rows)} mẫu, {sum(r[7] for r in rows)} ảnh ({MISSING.name}).")
    print(f"Web nặng {mb:.0f} MB / khoảng {LIMIT_MB} MB." + (" SẮP CHẠM GIỚI HẠN — báo chủ shop trước khi thêm ảnh." if mb > WARN_MB else ""))


if __name__ == "__main__":
    main()
