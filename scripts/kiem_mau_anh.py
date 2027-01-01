"""Kiểm màu ảnh bìa: mẫu nào ảnh hãng có thể nhạt hơn giày thật (chủ shop báo 01/01, mẫu MR530VS).

New Balance chụp trong phòng quá sáng: giày bạc, xám, kem gần thành trắng. Ảnh StockX (tên kết thúc "-Product")
chụp sát màu thật hơn. Script liệt kê mẫu còn hàng, ảnh bìa lấy từ kho New Balance, giày sáng màu hoặc tên có
bạc / ánh kim, mà chưa được soát. Kết quả: docs/anh-mau-can-xem.csv. Không tự sửa ảnh.

Soát xong một mẫu (so với ảnh thật của đúng mã) mà giữ ảnh hãng: thêm mã vào scripts/anh-mau-da-soat.txt.
Chạy: python scripts/kiem_mau_anh.py
"""
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "anh-mau-can-xem.csv"
SEEN = ROOT / "scripts" / "anh-mau-da-soat.txt"
LIGHT = 195  # độ sáng giữa của phần giày, từ mức này trở lên là giày sáng màu
SILVER = re.compile(r"silver|metal|chrome|bạc|platinum|reflect|alumin|aluminium", re.I)


def read_js(path):
    return json.loads(re.search(r"=\s*([\[{].*[\]}])\s*;?\s*$", path.read_text(encoding="utf-8"), re.S).group(1))


def shoe_light(path):
    from PIL import Image
    with Image.open(path) as im:
        px = sorted(v for v in im.convert("L").resize((200, 200)).tobytes() if v < 246)
    return px[len(px) // 2] if px else 255


def run():
    shots = read_js(ROOT / "images" / "products" / "danh-sach.js")
    real = read_js(ROOT / "images" / "thuc-te" / "danh-sach.js")
    log = json.loads((ROOT / "scripts" / "anh-tai-ve.json").read_text(encoding="utf-8"))
    seen = {ln.split("#")[0].strip().upper() for ln in SEEN.read_text(encoding="utf-8").splitlines()} if SEEN.exists() else set()
    rows = []
    for p in read_js(ROOT / "data" / "products.js"):
        code = p.get("code") or ""
        entry = log.get(code.upper()) or {}
        if not p.get("sizes") or not shots.get(code) or code.upper() in seen or entry.get("chinh_mau"):
            continue
        if "nb.scene7" not in (entry.get("url") or ""):
            continue
        light = shoe_light(ROOT / "images" / "products" / shots[code][0])
        silver = bool(SILVER.search(p["name"]))
        if light >= (150 if silver else LIGHT):
            rows.append((not silver, -light, code, p["name"], light, "có" if real.get(code) else "chưa"))
    rows.sort()
    with OUT.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Mã", "Tên", "Độ sáng ảnh bìa (0-255)", "Ảnh thực tế trên web"])
        w.writerows(r[2:] for r in rows)
    print(f"Ảnh bìa cần soát màu: {len(rows)} mẫu (docs/{OUT.name}).")
    return rows


if __name__ == "__main__":
    run()
