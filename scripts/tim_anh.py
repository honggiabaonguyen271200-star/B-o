#!/usr/bin/env python3
"""Tạo "dấu vân tay" của ảnh sản phẩm cho nút "Tìm bằng hình ảnh" (assets/js/tim-anh.js).

Tự chạy cuối scripts/static_pages.py; chỉ làm ảnh mới hoặc vừa thay, ảnh cũ giữ nguyên.
Cần: python -m pip install numpy onnxruntime pillow. Thiếu thì bỏ qua: tìm bằng ảnh vẫn
chạy với danh sách cũ, chỉ chưa biết mẫu mới.

Ghi: data/tim-anh.bin (mỗi ảnh 256 số), data/tim-anh.json (mã + số ảnh từng mã, cho web),
scripts/tim-anh-so.json (sổ ảnh đã làm). `--lam-lai`: làm lại toàn bộ (khoảng 7 phút).
Cách chuẩn bị ảnh phải giống assets/js/tim-anh.js.
"""
import hashlib
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "images" / "products"
LIB = ROOT / "assets" / "tim-anh"
BIN, INFO, BOOK = ROOT / "data" / "tim-anh.bin", ROOT / "data" / "tim-anh.json", ROOT / "scripts" / "tim-anh-so.json"
SIZE, RAW, DIM = 224, 768, 256
SCALE = 400  # số thực (~0,06) → số nguyên -127…127
_ses = None


def read_js(path):
    text = path.read_text(encoding="utf-8")
    text = text[text.index("=") + 1:].strip().rstrip(";")
    return json.loads(text)


COLORS = set("black white grey gray silver red blue green pink navy brown beige cream sail triple vintage core cloud off light dark leather next se".split())


def families(products):
    """Mã → tên dòng, để web xếp mẫu cùng dòng lên trước. Dùng dòng khai trong data/shop.js (LINES);
    mẫu ngoài danh sách đó thì lấy phần đầu tên dùng chung cho nhiều mẫu ("New Balance 9060"). "" = không rõ dòng."""
    import static_pages
    lines, seen, words, out = static_pages.read_lines(), Counter(), {}, {}
    shown = {}
    for p in products:
        name = re.sub("^" + re.escape(p["brand"]) + r"\s*", "", p["name"], flags=re.I)
        shown[p.get("code") or p["id"]] = re.findall(r"[\w.+-]+", name)
        w = [re.sub(r"^(\d{3,4})r$", r"\1", x) for x in re.findall(r"[\w.+-]+", name.lower())]
        words[p.get("code") or p["id"]] = w
        for k in (1, 2, 3):
            if len(w) >= k:
                seen[(p["brand"], p.get("cat"), tuple(w[:k]))] += 1
    for p in products:
        code, brand = p.get("code") or p["id"], p["brand"]
        w, line = words[code], static_pages.line_of(p, lines)
        many = lambda k, n: len(w) >= k and seen[(brand, None, tuple(w[:k]))] >= n
        if p.get("cat") == "ao":
            out[code] = "Quần áo" + ("" if brand == "Khác" else " " + brand)
        elif line:
            out[code] = line + " " + brand if line.startswith("Giày") else line if line.startswith(brand) else brand + " " + line
        elif w and re.fullmatch(r"[a-z]{0,2}\d{3,4}(v\d)?", w[0]) and many(1, 3):  # New Balance: dòng là con số đầu tên
            same = [x[0] for x in lines.get(brand, []) if re.sub(r"\D", "", x[0]) == w[0]]
            out[code] = brand + " " + (same[0] if same else w[0])
        else:
            stop = next((i for i, x in enumerate(w) if i and x in COLORS), len(w))
            k = next((k for k in (3, 2, 1) if k <= stop and many(k, 4)), 0)
            out[code] = brand + " " + " ".join(shown[code][:k]) if k else ""
    same = {}  # "Yeezy Boost" / "YEEZY BOOST" là một dòng: dùng cách viết gặp trước
    return {c: same.setdefault(v.lower(), v) for c, v in out.items()}


def digest(*paths):
    h = hashlib.md5()
    for p in paths:
        h.update(p.read_bytes())
    return h.hexdigest()[:10]


def know_parts():
    """nhan-dien.onnx (54 MB) được cắt thành .1 .2 .3 vì nơi chứa web chỉ nhận file tối đa 25 MB; ghép lại đúng thứ tự."""
    return sorted(LIB.glob("nhan-dien.onnx.*"), key=lambda p: int(p.suffix[1:]))


def session():
    global _ses
    if _ses is None:
        import numpy as np
        import onnxruntime as ort
        so = ort.SessionOptions()
        so.intra_op_num_threads = 1
        cal = np.fromfile(LIB / "can-chinh.bin", "<f4")
        _ses = (ort.InferenceSession(b"".join(p.read_bytes() for p in know_parts()), so, providers=["CPUExecutionProvider"]),
                cal[:RAW], cal[RAW:2 * RAW], cal[2 * RAW:2 * RAW + RAW * DIM].reshape(RAW, DIM))
    return _ses


def square(im):
    from PIL import Image
    w, h = im.size
    k = max(w, h)
    out = Image.new("RGB", (k, k), "white")
    out.paste(im, ((k - w) // 2, (k - h) // 2))
    return out.resize((SIZE, SIZE), Image.BICUBIC)


def embed(im, customer=False):
    """Ảnh PIL → 256 số. customer=True: ảnh khách gửi (dùng để thử trên máy)."""
    import numpy as np
    ses, mean_shop, mean_cust, mat = session()
    x = np.asarray(square(im.convert("RGB")), np.float32) / 127.5 - 1
    v = ses.run(None, {ses.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]
    v = v / np.linalg.norm(v)
    v = (v - (mean_cust if customer else mean_shop)) @ mat
    return v / np.linalg.norm(v)


def lifestyle(name):
    """Ảnh chụp ngoài đời (nền phòng, sàn, tay cầm…)? Nhìn viền ảnh: nhiều màu và ít chỗ trắng."""
    import numpy as np
    from PIL import Image
    a = np.asarray(Image.open(IMG / name).convert("RGB").resize((64, 64)), float)
    edge = np.concatenate([a[:3].reshape(-1, 3), a[:, :3].reshape(-1, 3), a[:, -3:].reshape(-1, 3)])
    return edge.std(0).mean() > 14 and (edge.min(1) > 225).mean() < .5


def one(name):
    """Dấu vân tay của một ảnh shop: cắt sát giày trên nền trắng rồi nhúng."""
    import numpy as np
    from PIL import Image
    im = Image.open(IMG / name).convert("RGB")
    box = im.convert("L").point(lambda v: 255 if v < 242 else 0).getbbox()
    return np.clip(np.rint(embed(im.crop(box) if box else im) * SCALE), -127, 127).astype(np.int8)


def run(redo=False):
    try:
        import numpy as np
        import onnxruntime  # noqa: F401
        from PIL import Image  # noqa: F401
    except ImportError:
        print("Tìm bằng hình ảnh: chưa cài numpy / onnxruntime nên mẫu mới chưa được thêm (python -m pip install numpy onnxruntime).")
        return
    photos, products = read_js(IMG / "danh-sach.js"), read_js(ROOT / "data" / "products.js")
    codes = [c for c in dict.fromkeys(p.get("code") or p["id"] for p in products) if photos.get(c)]
    fam = families(products)
    names = sorted({fam[c] for c in codes} - {""})
    model = digest(*know_parts(), LIB / "can-chinh.bin")
    old, real = {}, {}  # real: ảnh nào chụp ngoài đời (đã xem lần trước thì không xem lại)
    if BOOK.exists() and BIN.exists() and not redo:
        book = json.loads(BOOK.read_text(encoding="utf-8"))
        rows = np.fromfile(BIN, np.int8)
        if book["model"] == model and rows.size == len(book["files"]) * DIM:
            old = {tuple(f): r for f, r in zip(book["files"], rows.reshape(-1, DIM))}
            real = {**{f: False for f in old}, **{tuple(f): True for f in book.get("real", [])}}
    worn_file = Path(__file__).with_name("anh-mang-chan.txt")  # ảnh mang chân của hãng: luôn coi là ảnh ngoài đời
    worn = {x.strip() for x in worn_file.read_text(encoding="utf-8").splitlines() if x[:1] != "#"} if worn_file.exists() else set()
    # Bỏ ảnh chụp ngoài đời: chỉ vài mẫu có, nên ảnh khách chụp tay luôn bị kéo về các mẫu đó (lỗi chủ shop báo 26/12)
    use = {}
    for c in codes:
        shots = [(f, digest(IMG / f)) for f in photos[c]]
        for s in shots:
            if s[0] in worn:
                real[s] = True
            elif s not in real:
                real[s] = bool(lifestyle(s[0]))
        use[c] = [s for s in shots if not real[s]] or shots
    files = [s for c in codes for s in use[c]]
    shown = {f for c in codes for f in photos[c]}
    skipped = sorted(s for s, r in real.items() if r and s[0] in shown)
    todo = [f for f in files if f not in old]
    if todo:
        if len(todo) > 40:
            from concurrent.futures import ProcessPoolExecutor
            with ProcessPoolExecutor(os.cpu_count()) as ex:
                new = list(ex.map(one, [f for f, _ in todo], chunksize=16))
        else:
            new = [one(f) for f, _ in todo]
        old.update(zip(todo, new))
    data = np.stack([old[f] for f in files]).tobytes()
    info = {"v": hashlib.md5(data).hexdigest()[:10], "model": model, "size": [(LIB / "khoanh.onnx").stat().st_size, sum(p.stat().st_size for p in know_parts())], "cuts": len(know_parts()), "dim": DIM, "codes": codes, "n": [len(use[c]) for c in codes],
            "lines": names, "line": [names.index(fam[c]) if fam[c] else -1 for c in codes]}
    for path, blob in ((BIN, data), (INFO, json.dumps(info, ensure_ascii=False, separators=(",", ":")).encode()),
                       (BOOK, json.dumps({"model": model, "files": files, "real": skipped}, separators=(",", ":")).encode())):
        if not path.exists() or path.read_bytes() != blob:
            path.write_bytes(blob)
    print(f"Tìm bằng hình ảnh: {len(codes)} mẫu, {len(files)} ảnh ({len(todo)} ảnh mới làm).")


if __name__ == "__main__":
    run("--lam-lai" in sys.argv)
