#!/usr/bin/env python3
"""Tìm bài ảnh người mua trên trang công khai của Shihuo (识货) cho mẫu đang bán (31/12, chủ shop cho dùng).

    python scripts/anh_shihuo.py <thư mục tạm> --hang "Adidas" --ten "adidas.*(Samba|Gazelle)" --bai 5663123,5571002 --giay 300

Mỗi bài gắn với một màu giày (styleId), trang của màu đó ghi 货号 = mã hãng, nên ghép đúng mã. Bắt đầu từ vài bài tìm bằng
tìm kiếm web ("识货社区笔记分享 <tên mẫu> 实拍", chỉ tên miền shihuo.cn), rồi đi theo màu / mẫu / bài liên quan.
Chạy lại cùng thư mục thì quét tiếp (so.json). Ghi <thư mục>/bai.json: {mã: [[id bài, tiêu đề, [link ảnh]]]}, chỉ bài gắn đúng MỘT mẫu.
Chỉ đọc trang công khai, tốc độ nhẹ; không đăng nhập, không gọi API của app. Tải ảnh thêm ?imageView2/2/w/1100.
SAU ĐÓ PHẢI SOÁT BẰNG MẮT như anh_thuc_te.py ghi, loại thêm: ảnh đóng dấu 识货, dòng "all rights reserved", tên người chụp,
ảnh ghép, ảnh lật gương, ảnh cầm tay nền xám kiểu người bán hàng nhái. Ghi bài gốc vào docs/anh-thuc-te-nguon-shihuo.csv.
"""
import argparse
import json
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def norm(c):
    return re.sub(r"[^A-Z0-9]", "", str(c).upper())


def page(kind, a, b=""):
    url = "https://m.shihuo.cn/page/findCommunityDetail?id=" + a if kind == "n" else f"https://www.shihuo.cn/page/pcGoodsDetail?goodsId={a}&styleId={b}"
    for _ in range(2):
        try:
            text = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read().decode("utf-8", "replace")
            m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', text, re.S)
            return json.loads(m.group(1))["props"]["pageProps"] if m else None
        except (OSError, ValueError, KeyError):
            time.sleep(1.5)
    return None


def dig(x, *keys):
    for k in keys:
        x = x.get(k) if isinstance(x, dict) else None
    return x


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("thu_muc")
    ap.add_argument("--hang", required=True)
    ap.add_argument("--ten", required=True, help="regex tên mẫu trên Shihuo được đi theo")
    ap.add_argument("--bai", default="", help="id bài bắt đầu, cách nhau dấu phẩy")
    ap.add_argument("--giay", type=int, default=300)
    o = ap.parse_args()
    out = Path(o.thu_muc)
    out.mkdir(parents=True, exist_ok=True)
    name = re.compile(o.ten, re.I)
    raw = (ROOT / "data" / "products.js").read_text(encoding="utf-8")
    products = json.loads(re.search(r"window\.PRODUCTS\s*=\s*(.*);\s*$", raw, re.S).group(1))
    ours = {norm(p["code"]): p["code"] for p in products if p["brand"] == o.hang and p["sizes"]}
    book = out / "so.json"
    d = json.loads(book.read_text(encoding="utf-8")) if book.exists() else {"mau": {}, "bai": {}, "cho_mau": [], "cho_bai": []}
    seen_s, seen_n = set(d["mau"]) | {x[1] for x in d["cho_mau"]}, set(d["bai"]) | set(d["cho_bai"])

    def add_style(g, s, title):
        if s not in seen_s and name.search(title or ""):
            seen_s.add(s)
            d["cho_mau"].append([g, s])

    def add_note(i):
        if i and i not in seen_n:
            seen_n.add(i)
            d["cho_bai"].append(i)

    for i in reversed([x for x in o.bai.split(",") if x]):
        if i not in seen_n:
            seen_n.add(i)
            d["cho_bai"].insert(0, i)
    end = time.time() + o.giay
    with ThreadPoolExecutor(5) as ex:
        while (d["cho_mau"] or d["cho_bai"]) and time.time() < end:
            batch = [["s"] + x for x in d["cho_mau"][:10]] + [["n", x] for x in d["cho_bai"][:10]]
            d["cho_mau"], d["cho_bai"] = d["cho_mau"][10:], d["cho_bai"][10:]
            for a, p in zip(batch, ex.map(lambda x: page(*x), batch)):
                if not p:
                    continue
                if a[0] == "s":
                    title = dig(p, "styleBaseData", "data", "title") or ""
                    d["mau"][a[2]] = [v for x in dig(p, "skuBaseData", "data", "goods_attr") or [] if x["name"] == "货号" for v in x["value"]]
                    if not name.search(title):
                        continue
                    for x in dig(p, "styleBaseData", "data", "note") or []:
                        if not x["is_video"]:
                            add_note(x["id"])
                    for x in dig(p, "styleListData", "data", "list", "list") or []:
                        add_style(a[1], str(x["style_id"]), title)
                    for x in dig(p, "relatedData", "data", "list") or []:
                        add_style(str(x["goods_id"]), str(x["style_id"]), x["name"])
                else:
                    note = dig(p, "data", "data", "list", "data") or {}
                    goods = [[str(x["goods_id"]), str(x["style_id"]), x["name"]] for x in note.get("goods") or []]
                    d["bai"][a[1]] = {"t": note.get("title"), "g": goods, "a": [x["url"] for x in note.get("imgs") or []]}
                    for g in goods:
                        add_style(*g)
                    if any(name.search(g[2]) for g in goods):
                        for x in dig(p, "recommendData", "data", "list") or []:
                            add_note(dig(x, "data", "id"))
    book.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    code_of = {s: ours[norm(c)] for s, codes in d["mau"].items() for c in codes if norm(c) in ours}
    found = {}
    for i, n in d["bai"].items():
        if len(n["g"]) == 1 and n["g"][0][1] in code_of and n["a"]:
            found.setdefault(code_of[n["g"][0][1]], []).append([i, n["t"], n["a"]])
    (out / "bai.json").write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(d['mau'])} màu, {len(d['bai'])} bài; còn chờ {len(d['cho_mau'])} màu, {len(d['cho_bai'])} bài. "
          f"Khớp {len(set(code_of.values()))} mã đang bán, {len(found)} mã có bài ảnh → {out / 'bai.json'}")


if __name__ == "__main__":
    main()
