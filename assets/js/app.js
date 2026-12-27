/* S&LIFE Sneakers — front-end (HTML/CSS/JS thuần, chạy trực tiếp trên GitHub Pages). */
(function () {
  "use strict";

  // Trang tĩnh trong sp/ có <base href="../"> để dùng chung mọi đường dẫn. Ghi lại địa chỉ gốc đầy đủ ngay từ đầu:
  // sau này trang đổi địa chỉ trên thanh (lọc danh mục) thì đường dẫn ảnh, link không bị lệch theo.
  (function () { var b = document.querySelector("base[href]"); if (b) b.href = b.href; })();

  var SHOP = window.SHOP;
  var FIT_NOTES = window.FIT_NOTES || [];
  var LINES = window.LINES || {};
  var RAW = window.PRODUCTS || [];
  var PAGE_SIZE = 24;
  var OTHER_LINE = "Các dòng khác";
  var IMG_DIR = "images/products/";
  var IMG_EXT = ["webp", "jpg", "png", "jpeg", "JPG"]; // công cụ của shop lưu WebP (nhẹ), vẫn nhận JPG/PNG
  var MAX_SHOTS = 12; // tối đa ảnh mỗi mẫu: MÃ, MÃ-2 … MÃ-12
  var MAX_QTY = 1; // mỗi size 1 đôi; mua nhiều đôi trao đổi thêm trong tin nhắn
  // Danh sách ảnh đang có (images/products/danh-sach.js, do công cụ nhập ảnh ghi). Thiếu thì tự dò như cũ.
  var MANIFEST = window.PRODUCT_IMAGES || null;
  // Khi đã có danh sách, mẫu ngoài danh sách chỉ dò 2 đuôi phổ biến để bớt tải lỗi
  var EXTS = MANIFEST ? ["webp", "jpg"] : IMG_EXT;
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HOVER = !window.matchMedia || matchMedia("(hover: hover) and (pointer: fine)").matches;
  // Mở từ biểu tượng trên màn hình điện thoại ("Thêm vào MH chính"): không có thanh địa chỉ, nút quay lại của trình duyệt
  var APP = navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches);

  // Chạm 1 lần là mở (điện thoại). Safari và trình duyệt trong app (Zalo, Facebook…) trên iPhone có lúc coi lần chạm đầu
  // là "rê chuột": ô chỉ đổi màu, phải chạm lần hai mới mở (lỗi chủ shop quay video 10/10). Ở đây: chạm nhanh, không kéo,
  // không phải lúc trang đang trôi, vào một link mở cùng tab → bỏ bước "rê chuột" của máy và mở link ngay.
  (function oneTap() {
    var start = null, lastScroll = 0;
    window.addEventListener("scroll", function () { lastScroll = Date.now(); }, { passive: true });
    document.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { start = null; return; }
      var t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, t: Date.now(), coasting: Date.now() - lastScroll < 150 };
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!start) return;
      var t = e.touches[0];
      if (Math.abs(t.clientX - start.x) > 10 || Math.abs(t.clientY - start.y) > 10) start = null;
    }, { passive: true });
    document.addEventListener("touchcancel", function () { start = null; }, { passive: true });
    document.addEventListener("touchend", function (e) {
      var st = start; start = null;
      if (!st || st.coasting || Date.now() - st.t > 600 || e.defaultPrevented) return; // kéo, đang trôi, hoặc giữ lâu (menu của máy)
      var el = e.target.nodeType === 1 ? e.target : e.target.parentElement;
      var a = el && el.closest("a[href]");
      if (!a || el.closest("button, input, select, textarea, label, summary, [contenteditable]")) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download") || a.hasAttribute("data-fb")) return;
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || /^[a-z][a-z0-9+.-]*:/i.test(href) && !/^https?:/i.test(href)) return;
      e.preventDefault(); // không để máy giả lập "rê chuột" trước
      a.click();          // chạy đúng các xử lý bấm của web, rồi mở link
    }, { passive: false });
  })();
  var WISH = !!(SHOP.features && SHOP.features.wishlist); // nút Yêu thích: tắt/bật trong data/shop.js
  var ALIASES = SHOP.aliases || {};
  var SIZE_CHARTS = window.SIZE_CHARTS || {};

  var GENDER_LABEL = { nam: "Nam", nu: "Nữ", gs: "GS", kid: "Kid", unisex: "Unisex" };
  var BRAND_ORDER = ["New Balance", "Asics", "Onitsuka Tiger", "Jordan", "Nike", "Adidas", "Puma", "Salomon", "On", "Jeep", "Babolat", "Wilson", "Skechers", "DC Shoes", "Vans", "Converse"];
  var PRICE_QUICK = [
    { label: "Dưới 2 triệu", min: 0, max: 1999 },
    { label: "2 – 3 triệu", min: 2000, max: 2999 },
    { label: "3 – 4 triệu", min: 3000, max: 3999 },
    { label: "Từ 4 triệu", min: 4000, max: 0 },
  ];
  // Bộ lọc màu: đoán từ tên màu trong tên giày
  var COLOR_FILTERS = [
    { id: "den", label: "Đen", hex: "#1f1f1f", re: /black|phantom|stealth|noir|obsidian|panda/ },
    { id: "trang", label: "Trắng", hex: "#ffffff", re: /white|summit|triple white/ },
    { id: "kem", label: "Kem / Be", hex: "#e8dcc4", re: /beige|cream|sail|linen|turtledove|birch|sea salt|oatmeal|ivory|sand|tan|coconut|arid|stone|timberwolf|mushroom|cannoli|greige|oat|putty|bone/ },
    { id: "xam", label: "Xám", hex: "#9d9e9a", re: /grey|gray|cloud|smoke|lunar|castlerock|graphite|cement|rain|magnet|harbor|oyster|shadow|titanium|wolf/ },
    { id: "bac", label: "Bạc / Ánh kim", hex: "#c3c6ca", re: /silver|metallic|chrome|aluminum|aluminium/ },
    { id: "nau", label: "Nâu", hex: "#7a5236", re: /brown|mocha|chocolate|oak|pecan|desert|relic|coffee|pumpernickel|espresso|hemp|clay|earth/ },
    { id: "navy", label: "Xanh navy", hex: "#26324f", re: /navy|indigo|midnight|peacoat|dark teal|eclipse/ },
    { id: "xanhduong", label: "Xanh dương", hex: "#4071b3", re: /blue|denim|royal|sky|chambray|paisley|unc/ },
    { id: "xanhla", label: "Xanh lá", hex: "#5d7a4c", re: /olive|khaki|sage|grass|malachite|green|spruce|mint|teal|cactus|pine/ },
    { id: "hong", label: "Hồng", hex: "#e3a3b2", re: /pink|rose|mauve|ballet|dragon fruit|lily|taffy|quartz/ },
    { id: "do", label: "Đỏ", hex: "#b3261e", re: /red|cardinal|scarlet|bordeaux|maroon|chicago|siren|bred/ },
    { id: "vang", label: "Vàng / Cam", hex: "#e0b43a", re: /yellow|sulfur|volt|ochre|curry|gold|orange|rust|ginger|peach/ },
    { id: "tim", label: "Tím", hex: "#6f4c8f", re: /purple|plum|grape|lilac|concord|violet/ },
  ];
  var PROVINCES = ["Hà Nội", "TP. Hồ Chí Minh", "Hải Phòng", "Đà Nẵng", "Cần Thơ", "Huế", "An Giang", "Bắc Ninh", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Điện Biên", "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Tĩnh", "Hưng Yên", "Khánh Hòa", "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình", "Phú Thọ", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sơn La", "Tây Ninh", "Thái Nguyên", "Thanh Hóa", "Tuyên Quang", "Vĩnh Long"];

  /* ---------- Helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  }
  function compact(s) { return norm(s).replace(/[^a-z0-9]/g, ""); }
  function slug(s) { return norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  // Giá trong dữ liệu tính theo nghìn đồng: 2600 -> 2.600.000₫
  function money(k) { return k == null ? "Liên hệ" : (k * 1000).toLocaleString("vi-VN") + "₫"; }
  function million(k) { return (k / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tr"; }
  // Size quần áo (chữ) xếp sau size giày theo XXS < XS < S < M < L…; quần jean W30xL32 theo số
  var LETTER_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
  function sizeNum(s) {
    var n = parseFloat(String(s).replace(",", "."));
    if (!isNaN(n)) return n + (/y$/i.test(s) ? -0.01 : 0);
    var k = LETTER_SIZES.indexOf(String(s).split(" ")[0]);
    if (k >= 0) return 100 + k + (/ Á$/.test(s) ? 0.1 : / Âu$/.test(s) ? 0.2 : 0);
    var w = String(s).match(/^W(\d+)xL(\d+)/);
    return w ? 200 + +w[1] + w[2] / 100 : 300;
  }
  // Trang tĩnh (sp/<mã>.html, sp/loc/<hãng>[--<dòng>].html — scripts/static_pages.py dựng sẵn nội dung cho Google):
  // tham số của trang ghi ở <body data-q="id=…">, cộng với tham số trên link (size, utm…)
  function params() {
    var u = new URLSearchParams(location.search), q = document.body && document.body.dataset.q;
    if (q) new URLSearchParams(q).forEach(function (v, k) { u.set(k, v); });
    return u;
  }
  function storage(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key) || "null");
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
  }
  // Quần áo (bán thêm từ 27/10): "cat": "ao" trong data/products.js — tên không thêm chữ "Giày"
  function isAo(p) { return p.cat === "ao"; }
  var AO_URL = "shop.html?loai=quan-ao";
  function fullName(p) { return (isAo(p) ? "" : "Giày ") + p.name + (p.code ? " " + p.code : ""); }
  // size: vào từ danh sách đang lọc một size thì trang mẫu chọn sẵn size đó
  // Mẫu còn hàng có trang tĩnh sp/<mã>.html (cũng là link chia sẻ); mẫu hết hàng mở product.html?id=
  function productUrl(p, size) {
    var s = size ? "size=" + encodeURIComponent(String(size).replace(",", ".")) : "";
    return p.inStock ? "sp/" + encodeURIComponent(p.id) + ".html" + (s ? "?" + s : "") : "product.html?id=" + encodeURIComponent(p.id) + (s ? "&" + s : "");
  }
  // "Từ" khi các size của mẫu khác giá nhau
  function fromPrice(p) { return (p.maxPrice > p.minPrice ? "<small>Từ</small>" : "") + money(p.minPrice); }
  var CARD_SIZE = null; // danh mục đang lọc đúng một size: thẻ hiện giá của size đó
  // Hãng / dòng đang có giày: trang tĩnh sp/loc/<hãng>[--<dòng>].html; còn lại mở shop.html có tham số
  var LOC_PAGES = null;
  function locPage(b, l) {
    if (!LOC_PAGES) {
      LOC_PAGES = {};
      IN_STOCK.forEach(function (p) {
        if (!p.brand) return;
        LOC_PAGES[slug(p.brand)] = 1;
        if (p.line !== OTHER_LINE) LOC_PAGES[slug(p.brand) + "--" + slug(p.line)] = 1;
      });
    }
    var key = slug(b) + (l ? "--" + slug(l) : "");
    return LOC_PAGES[key] ? "sp/loc/" + key + ".html" : "";
  }
  function brandUrl(b) { return locPage(b) || "shop.html?brand=" + slug(b); }
  // Logo hãng (images/brands/<hãng>.png, nền trong suốt, tô màu bằng CSS mask). Hãng chưa có logo: hiện tên in hoa.
  var BRAND_LOGOS = ["new-balance", "asics", "onitsuka-tiger", "jordan", "nike", "adidas", "puma", "salomon", "on"];
  function brandLogo(name, cls, wordCls) {
    var s = slug(name);
    if (BRAND_LOGOS.indexOf(s) < 0) return wordCls ? '<span class="' + wordCls + '" aria-hidden="true">' + esc(name.toUpperCase()) + "</span>" : "";
    var u = "url(images/brands/" + s + ".png)"; // ghi thẳng vào thẻ để đường dẫn tính từ trang, không từ file CSS
    return '<span class="' + cls + '" style="-webkit-mask-image:' + u + ";mask-image:" + u + '" role="img" aria-label="Logo ' + esc(name) + '"></span>';
  }
  function lineUrl(b, l) { return (b && locPage(b, l)) || (b ? "shop.html?brand=" + slug(b) + "&line=" : "shop.html?line=") + slug(l); }
  function absUrl(path) { return new URL(path, SHOP.siteUrl || document.baseURI).href; }
  // SEO: link chuẩn của trang (Google gộp các link lọc / link chia sẻ về một địa chỉ) và dữ liệu có cấu trúc schema.org
  function setCanonical(path) {
    var l = $('link[rel="canonical"]');
    if (!l) { l = document.createElement("link"); l.rel = "canonical"; document.head.appendChild(l); }
    l.href = absUrl(path);
  }
  function setDesc(text) { var m = $('meta[name="description"]'); if (m) m.content = text; }
  function jsonLd(data) {
    // Trang tĩnh đã có sẵn khối cùng loại: thay bằng khối mới, không để hai khối
    var old = $('script[data-ld="' + data["@type"] + '"]');
    if (old) old.remove();
    var el = document.createElement("script");
    el.type = "application/ld+json";
    el.setAttribute("data-ld", data["@type"]);
    el.textContent = JSON.stringify(data);
    document.head.appendChild(el);
  }
  // Link gửi đi (Facebook): trang chia sẻ sp/<mã>.html có ảnh xem trước, tự mở trang sản phẩm
  function shareUrl(p) { return absUrl(productUrl(p)); }
  // Link lọc (hãng / dòng / size) gửi đi: trang sp/loc/<hãng>--<dòng>--size-<size>.html có tiêu đề + mô tả + ảnh
  // (scripts/static_pages.py tạo cho mọi bộ lọc đang có hàng; giống loc_key() trong đó)
  function locKey(b, l, s) {
    return [b ? slug(b) : "", b && l ? slug(l) : "", s ? "size-" + slug(s) : ""].filter(Boolean).join("--");
  }
  // Size trong link viết 37.5 (dấu phẩy dùng để nối nhiều size); link cũ size=37,5 vẫn hiểu đúng
  function sizesParam(v) {
    var out = [];
    String(v || "").split(",").forEach(function (t) {
      t = t.trim().replace(".", ",");
      if (!t) return;
      if (/^5$/.test(t) && out.length && /^\d+$/.test(out[out.length - 1])) out[out.length - 1] += ",5";
      else out.push(t);
    });
    return out;
  }
  // Nút "Chia sẻ" ở đầu trang (và trang sản phẩm): trang nào có link riêng thì gán vào PAGE_SHARE
  var PAGE_SHARE = null;
  function sharePage() {
    var s = PAGE_SHARE || { title: document.title, text: "", url: location.href };
    var url = s.url, text = s.text || s.title;
    track("share", { url: url });
    if (navigator.share) {
      navigator.share({ title: s.title, text: text, url: url }).catch(function () {});
      return;
    }
    copyText(text + "\n" + url).then(function () { toast("Đã chép link — dán vào tin nhắn gửi khách"); });
  }
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-share-page]")) { e.preventDefault(); sharePage(); } });
  // Link "Bỏ qua, tới nội dung chính": tự cuộn tới nội dung (trang tĩnh có <base> nên link "#main" sẽ mở trang chủ)
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a.skip"), m = a && $("#main");
    if (!m) return;
    e.preventDefault();
    m.setAttribute("tabindex", "-1");
    m.focus();
    m.scrollIntoView();
  });
  function initials(b) {
    var w = b.split(/\s+/);
    return w.length > 1 ? (w[0][0] + w[1][0]).toUpperCase() : b[0].toUpperCase();
  }
  function handle(url) { var m = String(url || "").match(/(?:instagram\.com|tiktok\.com)\/(@?[^/?#]+)/); return m ? (m[1][0] === "@" ? m[1] : "@" + m[1]) : ""; }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }

  /* ---------- Data ---------- */
  function lineOf(p) {
    var list = LINES[p.brand] || [];
    for (var i = 0; i < list.length; i++) if (list[i][1].test(p.name)) return list[i][0];
    return OTHER_LINE;
  }
  // Mẫu order (data/order.js, tạo bằng scripts/order.py từ bảng chủ shop chép ở app Dewu): mẫu web không có sẵn nhưng shop
  // nhận đặt về. Không có size để thêm giỏ: khách xem mẫu rồi hỏi qua Facebook. od = { price, sizes, date }; giá là giá tham
  // khảo (có thể không có → "Nhắn shop báo giá"). Mẫu đang có sẵn thì vẫn là hàng sẵn, bỏ qua dòng order.
  var OD = {};
  (window.ORDER || []).forEach(function (o, i) { if (o.code) OD[compact(o.code)] = Object.assign({ at: i }, o); });
  var RAW_CODES = {};
  RAW.forEach(function (p) { if (p.code) RAW_CODES[compact(p.code)] = 1; });
  var ORDER_ONLY = Object.keys(OD).filter(function (k) { return !RAW_CODES[k]; }).map(function (k) {
    var o = OD[k];
    return { id: o.id || slug(o.code), code: o.code, name: o.name, brand: o.brand, gender: o.gender || "unisex", sizes: [], order: 1e6 + o.at };
  });
  var PRODUCTS = RAW.concat(ORDER_ONLY).map(function (p) {
    var sizes = (p.sizes || []).slice().sort(function (a, b) { return sizeNum(a.s) - sizeNum(b.s); });
    var od = !sizes.length && p.code && OD[compact(p.code)] || null;
    if (od) {
      od = { price: od.price || null, date: od.date || "", sizes: (od.sizes || []).slice().sort(function (a, b) { return sizeNum(a.s) - sizeNum(b.s); }) };
      p = Object.assign({}, p, { price: od.price }); // giá cũ lúc còn hàng không dùng cho hàng order
    }
    var prices = (od ? od.sizes : sizes).map(function (s) { return s.p || p.price; }).filter(Boolean);
    var n = norm(p.name);
    return Object.assign({}, p, {
      sizes: sizes,
      inStock: sizes.length > 0,
      od: od,
      isOrder: !!od,
      minPrice: prices.length ? Math.min.apply(null, prices) : p.price,
      maxPrice: prices.length ? Math.max.apply(null, prices) : p.price,
      line: lineOf(p),
      colors: COLOR_FILTERS.filter(function (c) { return c.re.test(n); }).map(function (c) { return c.id; }),
      search: norm([p.name, p.code, p.brand, GENDER_LABEL[p.gender]].join(" ")),
      compact: compact([p.brand, p.name, p.code].join(" ")),
    });
  });
  var BY_ID = {}, BY_CODE = {};
  PRODUCTS.forEach(function (p) { BY_ID[p.id] = p; if (p.code) BY_CODE[compact(p.code)] = p; });
  // ?id= nhận cả chữ hoa/thường và cả mã sản phẩm
  function findProduct(id) {
    if (!id) return null;
    return BY_ID[id] || BY_ID[String(id).toLowerCase()] || BY_CODE[compact(id)] || null;
  }
  // IN_STOCK: giày còn hàng (các khối giày trên web); CLOTHES: quần áo còn hàng; ALL_STOCK: cả hai (tìm kiếm, yêu thích)
  var ALL_STOCK = PRODUCTS.filter(function (p) { return p.inStock; });
  var IN_STOCK = ALL_STOCK.filter(function (p) { return !isAo(p); });
  var CLOTHES = ALL_STOCK.filter(isAo);
  // Mẫu shop nhận order (không có sẵn): trang riêng shop.html?loai=order, nhãn "Order" trên thẻ; tìm kiếm cũng ra
  var ORDER_LIST = PRODUCTS.filter(function (p) { return p.isOrder; });
  var ORDER_URL = "shop.html?loai=order";
  var ORDER_DAYS = SHOP.orderDays || "7–10";
  // Size để lọc / hiện: hàng sẵn là size đang còn, hàng order là size chép được lúc tra giá
  function sizesOf(p) { return p.isOrder ? p.od.sizes : p.sizes; }
  function orderPrice(p) { return p.minPrice ? (p.maxPrice > p.minPrice ? "<small>Từ</small>" : "") + money(p.minPrice) : ""; }
  // Hàng mới về: mẫu lên web trong NEW_DAYS ngày qua (ngày ghi trong data/ngay-ve.json khi cập nhật bảng hàng)
  var NEW_DAYS = 14;
  function isNew(p) {
    if (!p.since || !p.inStock) return false;
    var d = (Date.now() - Date.parse(p.since + "T00:00:00+07:00")) / 864e5;
    return d >= 0 && d < NEW_DAYS;
  }
  function byNewest(a, b) { return (b.since || "").localeCompare(a.since || "") || (a.order - b.order); }
  var NEW_LIST = IN_STOCK.filter(isNew).sort(byNewest);

  // Thứ tự hãng: theo BRAND_ORDER; hãng ngoài danh sách xếp sau, hãng nhiều mẫu trước (02/12: bộ lọc từng xếp hãng 1 mẫu lên đầu)
  function brandSort(counts) {
    return function (a, b) {
      var ia = BRAND_ORDER.indexOf(a), ib = BRAND_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (counts[b] || 0) - (counts[a] || 0) || a.localeCompare(b);
    };
  }
  function brandList() {
    var counts = {};
    IN_STOCK.forEach(function (p) { counts[p.brand] = (counts[p.brand] || 0) + 1; });
    return Object.keys(counts).sort(brandSort(counts)).map(function (b) { return { name: b, count: counts[b] }; });
  }
  // Các dòng của một hãng còn hàng, theo thứ tự khai báo trong data/shop.js
  function lineList(brand) {
    var order = (LINES[brand] || []).map(function (l) { return l[0]; }).concat([OTHER_LINE]);
    var counts = {};
    IN_STOCK.forEach(function (p) { if (p.brand === brand) counts[p.line] = (counts[p.line] || 0) + 1; });
    return order.filter(function (l, i) { return counts[l] && order.indexOf(l) === i; })
      .map(function (l) { return { name: l, count: counts[l] }; });
  }
  function lineTitle(brand, line) {
    if (!brand) return line;
    if (line === OTHER_LINE) return brand + " — các dòng khác";
    if (/^Giày /.test(line)) return line + " " + brand;
    return line.indexOf(brand.split(" ")[0]) === 0 ? line : brand + " " + line;
  }
  // Mẫu đẹp nhất để làm ảnh đại diện: có ảnh thật, còn nhiều size
  function rank(a, b) { return (hasPhoto(b) - hasPhoto(a)) || (b.sizes.length - a.sizes.length) || (a.order - b.order); }
  function bestOf(list) { return list.slice().sort(rank)[0]; }
  function fromSlug(list, s) { return list.filter(function (x) { return slug(x.name) === s; })[0]; }
  function fitNote(p) {
    if (isAo(p)) return null;
    for (var i = 0; i < FIT_NOTES.length; i++) if (FIT_NOTES[i].match.test(p.name)) return FIT_NOTES[i];
    return null;
  }
  // Tìm theo tên, hãng, mã (mã viết liền/có gạch đều được) và biệt danh trong data/shop.js (aliases)
  function matcher(q) {
    var nq = norm(q).trim(), alts = [];
    Object.keys(ALIASES).forEach(function (k) {
      var nk = norm(k);
      if (nq === nk || (" " + nq + " ").indexOf(" " + nk + " ") >= 0) {
        ALIASES[k].forEach(function (a) { alts.push(baseMatcher((" " + nq + " ").replace(" " + nk + " ", " " + a + " "))); });
      }
    });
    var base = baseMatcher(q);
    if (!alts.length) return base;
    return function (p) { return base(p) || alts.some(function (m) { return m(p); }); };
  }
  function baseMatcher(q) {
    var words = norm(q).split(/\s+/).filter(Boolean), cq = compact(q);
    return function (p) {
      if (!words.length) return true;
      if (cq.length >= 4 && p.compact.indexOf(cq) >= 0) return true;
      for (var i = 0; i < words.length; i++) {
        if (p.search.indexOf(words[i]) < 0 && p.compact.indexOf(compact(words[i])) < 0) return false;
      }
      return true;
    };
  }
  function searchProducts(q) {
    var m = matcher(q), cq = compact(q);
    return ALL_STOCK.concat(ORDER_LIST).filter(m).sort(function (a, b) {
      var ca = a.code && compact(a.code).indexOf(cq) === 0 ? 1 : 0, cb = b.code && compact(b.code).indexOf(cq) === 0 ? 1 : 0;
      return (b.inStock - a.inStock) || (cb - ca) || rank(a, b);
    });
  }

  /* ---------- Ảnh ----------
     Ảnh sản phẩm: images/products/<MÃ>.webp, ảnh phụ <MÃ>-2.webp… Có danh sách images/products/danh-sach.js thì
     chỉ hiện ảnh trong danh sách (không dò tên file nên không có lỗi 404); danh sách tự cập nhật khi mở xem-web.bat,
     dùng anh.html hoặc các công cụ nhập ảnh. Thiếu danh sách thì dò như cũ.
     Banner, ảnh khách: danh sách images/anh-khac.js (tự sinh), thiếu thì dò như cũ.
     Banner trang chủ: images/banners/banner-1.jpg … (thêm vào hero)
     Banner hãng: images/banners/<tên-hãng>.jpg (VD new-balance.jpg, onitsuka-tiger.jpg)
     Ảnh khách hàng: images/khach-hang/1.jpg … 24.jpg */
  function stemOf(p) { return p.code || p.id; }
  function imgBase(p) { return IMG_DIR + stemOf(p); }
  function shotsOf(p) {
    var list = MANIFEST && MANIFEST[stemOf(p)];
    return list && list.length ? list.map(function (f) { return IMG_DIR + f; }) : null;
  }
  function hasPhoto(p) { return shotsOf(p) ? 1 : 0; }
  window.__slifeOk = function (img) { img.classList.add("ok"); if (img.parentNode) img.parentNode.classList.add("has-photo"); };
  window.__slifeImg = function (img) {
    var i = +img.dataset.i + 1;
    if (i >= EXTS.length) { img.remove(); return; }
    img.dataset.i = i;
    img.src = img.dataset.base + "." + EXTS[i];
  };
  function probe(url) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { resolve(url); };
      im.onerror = function () { resolve(null); };
      im.src = url;
    });
  }
  function findImage(base, exts) {
    var i = 0;
    exts = exts || IMG_EXT;
    function next() {
      if (i >= exts.length) return Promise.resolve(null);
      return probe(base + "." + exts[i++]).then(function (u) { return u || next(); });
    }
    return next();
  }
  // Banner / ảnh khách trong images/anh-khac.js: trả về đường dẫn các file khớp mẫu tên, theo số thứ tự
  var SITE_IMAGES = window.SITE_IMAGES || null;
  function listedImages(folder, re) {
    return (SITE_IMAGES[folder] || []).filter(function (f) { return re.test(f); })
      .sort(function (a, b) { return (parseInt(a.replace(/\D+/g, ""), 10) || 0) - (parseInt(b.replace(/\D+/g, ""), 10) || 0); })
      .map(function (f) { return "images/" + folder + "/" + f; });
  }
  // Dò ảnh đánh số base1, base2… cho đến khi thiếu
  function findSeries(base, from, max, exts) {
    var found = [], n = from;
    return new Promise(function (resolve) {
      (function next() {
        if (n > max) return resolve(found);
        findImage(base + n++, exts).then(function (u) { if (u) { found.push(u); next(); } else resolve(found); });
      })();
    });
  }
  // Bộ ảnh của một mẫu: MÃ, MÃ-2 … MÃ-12. Có danh sách thì dùng ngay, không thì dò dần.
  function loadShots(p, onShot) {
    var known = shotsOf(p);
    if (known) { known.forEach(onShot); return; }
    if (MANIFEST) return; // có danh sách mà không có mẫu này: chưa có ảnh
    var base = imgBase(p);
    findImage(base, EXTS).then(function (first) {
      if (!first) return;
      onShot(first);
      var n = 2;
      (function next() {
        if (n > MAX_SHOTS) return;
        findImage(base + "-" + n++, EXTS).then(function (u) { if (u) { onShot(u); next(); } });
      })();
    });
  }
  // Ảnh thật nếu có; chưa có thì ô trung tính "Ảnh đang cập nhật" (không vẽ giày giả)
  function media(p, o) {
    o = o || {};
    var shots = shotsOf(p), base = imgBase(p);
    var probeImg = !shots && !MANIFEST; // có danh sách mà mẫu chưa có ảnh: chỉ hiện ô "Ảnh đang cập nhật"
    return '<div class="media">' +
      '<div class="media__ph" aria-hidden="true"><img src="images/brand/slife-mark-gradient.svg" alt="" width="60" height="61"><span>Ảnh đang cập nhật</span></div>' +
      // Ảnh banner đầu trang (đã tải trước) hiện ngay, không mờ dần — ảnh hiện sớm hơn
      (shots || probeImg ? '<img class="media__img' + (o.eager && shots ? " ok" : "") + '" alt="' + esc(fullName(p)) + '" src="' + esc(shots ? shots[0] : base + "." + EXTS[0]) + '" data-base="' + esc(base) + '" data-i="' + (shots ? -1 : 0) + '"' +
      (o.eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async" onload="__slifeOk(this)" onerror="__slifeImg(this)">' : "") +
      (o.alt && shots && shots[1] ? '<img class="media__alt" alt="" data-src="' + esc(shots[1]) + '" onload="this.classList.add(\'ok\')">' : "") +
      "</div>";
  }

  /* ---------- Icons ---------- */
  function svg(d, o) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + ((o && o.w) || 1.7) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  var I = {
    bag: svg('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/>'),
    bagPlus: svg('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2M12 11.5v5M9.5 14h5"/>'),
    heart: svg('<path d="M12 20s-7.5-4.6-9.2-9.2C1.6 7.4 3.9 4 7.3 4c2 0 3.4 1.1 4.7 2.8C13.3 5.1 14.7 4 16.7 4c3.4 0 5.7 3.4 4.5 6.8C19.5 15.4 12 20 12 20z"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h10"/>', { w: 1.9 }),
    grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><path d="M14 15h6M14 19h4"/>', { w: 1.9 }),
    home: svg('<path d="M4 11l8-7 8 7v8.5a.5.5 0 01-.5.5H14v-5.5h-4V20H4.5a.5.5 0 01-.5-.5z"/>', { w: 1.8 }),
    spark: svg('<path d="M12 3.5l2.1 5.9 5.9 2.1-5.9 2.1L12 19.5l-2.1-5.9L4 11.5l5.9-2.1z"/><path d="M19 17v4M17 19h4"/>', { w: 1.8 }),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>', { w: 1.9 }),
    chev: svg('<path d="M9 6l6 6-6 6"/>', { w: 2 }),
    down: svg('<path d="M6 9l6 6 6-6"/>', { w: 2 }),
    left: svg('<path d="M15 6l-6 6 6 6"/>', { w: 2 }),
    right: svg('<path d="M9 6l6 6-6 6"/>', { w: 2 }),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', { w: 1.9 }),
    check: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff"/></svg>',
    chat: svg('<path d="M20 12c0 4.4-3.6 8-8 8-1.4 0-2.7-.3-3.8-1L4 20l1-3.9C4.4 14.9 4 13.5 4 12c0-4.4 3.6-8 8-8s8 3.6 8 8z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>', { w: 2 }),
    phone: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1l-2.2 2.23z"/></svg>',
    ms: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.4 2 2 6.1 2 11.7c0 2.9 1.2 5.5 3.2 7.2V22l3-1.6c1.2.3 2.5.5 3.8.5 5.6 0 10-4.1 10-9.7S17.6 2 12 2zm1 12.9l-2.6-2.7-4.9 2.7 5.4-5.7 2.6 2.7 4.8-2.7-5.3 5.7z"/></svg>',
    fb: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21z"/></svg>',
    fbc: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 00-1.56 19.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0012 2z"/></svg>',
    ig: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>', { w: 1.8 }),
    tt: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 3c.3 2.3 1.7 3.8 4 4v3.1c-1.4.1-2.7-.3-4-1.1v6.1c0 4-3.5 6.3-6.9 5.4-4.3-1.2-5-6.9-1.3-9 1-.6 2.2-.8 3.4-.7v3.2c-.4-.1-.8-.1-1.2 0-1.5.3-2.3 1.9-1.6 3.2.9 1.6 3.6 1.4 3.9-.8V3z"/></svg>',
    link: svg('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>', { w: 1.8 }),
    share: svg('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>'),
    copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>'),
    zoom: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5M11 8v6M8 11h6"/>', { w: 1.9 }),
    ruler: svg('<path d="M3 16.5L16.5 3 21 7.5 7.5 21z"/><path d="M7 12.5l1.5 1.5M9.5 10l2 2M12 7.5l1.5 1.5M14.5 5l2 2"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', { w: 1.9 }),
    pause: svg('<path d="M9 6v12M15 6v12"/>', { w: 2.2 }),
    play: svg('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>', { w: 1.5 }),
    shield: svg('<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
    box: svg('<path d="M3 7l9-4 9 4v10l-9 4-9-4V7z"/><path d="M3 7l9 4 9-4M12 11v10"/>'),
    swap: svg('<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'),
    truck: svg('<path d="M2 6h12v10H2zM14 10h4l4 4v2h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'),
    camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  };

  /* ---------- Giỏ hàng, yêu thích, đã xem ---------- */
  var CART_KEY = "slife_cart_v1";
  var memCart = [];
  function getCart() {
    var c = storage(CART_KEY);
    return (Array.isArray(c) ? c : memCart).filter(function (it) { return BY_ID[it.id]; })
      .map(function (it) { return { id: it.id, size: it.size, qty: Math.max(1, Math.min(MAX_QTY, +it.qty || 1)) }; });
  }
  function setCart(list) { memCart = list; storage(CART_KEY, list); updateBadges(); }
  function addToCart(id, size, qty) {
    var list = getCart();
    var it = list.filter(function (x) { return x.id === id && x.size === size; })[0];
    if (it) it.qty = Math.min(MAX_QTY, it.qty + (qty || 1));
    else list.push({ id: id, size: size, qty: qty || 1 });
    setCart(list);
    var b = $all("[data-cart-count]");
    b.forEach(function (el) { el.classList.remove("is-pop"); void el.offsetWidth; el.classList.add("is-pop"); });
  }
  function itemPrice(p, size) {
    var s = p.sizes.filter(function (x) { return x.s === size; })[0];
    return (s && s.p) || p.price;
  }
  function cartCount(cart) { return cart.reduce(function (t, it) { return t + it.qty; }, 0); }
  function cartTotal(cart) {
    return cart.reduce(function (t, it) { return t + (itemPrice(BY_ID[it.id], it.size) || 0) * it.qty; }, 0);
  }
  var WISH_KEY = "slife_wish_v1";
  function wishes() { return (storage(WISH_KEY) || []).filter(function (id) { return BY_ID[id]; }); }
  function isWished(id) { return wishes().indexOf(id) >= 0; }
  function toggleWish(id) {
    var list = wishes(), i = list.indexOf(id), on = i < 0;
    if (on) list.unshift(id); else list.splice(i, 1);
    storage(WISH_KEY, list);
    $all('[data-wish="' + id + '"]').forEach(function (b) { b.setAttribute("aria-pressed", on); });
    updateBadges();
    toast(on ? "Đã lưu vào Yêu thích" : "Đã bỏ khỏi Yêu thích");
  }
  function wishBtn(p) {
    if (!WISH) return "";
    var on = isWished(p.id);
    return '<button type="button" class="wish" data-wish="' + esc(p.id) + '" aria-pressed="' + on + '" aria-label="Yêu thích ' + esc(p.name) + '">' + I.heart + "</button>";
  }
  function updateBadges() {
    var n = cartCount(getCart()), w = wishes().length;
    $all("[data-cart-count]").forEach(function (el) { el.textContent = n; el.hidden = !n; });
    $all("[data-wish-count]").forEach(function (el) { el.textContent = w; el.hidden = !w; });
  }
  var SEEN_KEY = "slife_seen_v1";
  function markSeen(id) {
    var list = (storage(SEEN_KEY) || []).filter(function (x) { return x !== id && BY_ID[x]; });
    list.unshift(id);
    storage(SEEN_KEY, list.slice(0, 12));
  }
  function seenProducts(exceptId) {
    return (storage(SEEN_KEY) || []).filter(function (x) { return x !== exceptId && BY_ID[x]; }).map(function (x) { return BY_ID[x]; });
  }

  /* ---------- UI bits ---------- */
  var toastTimer;
  function toast(msg) {
    var t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-show"); }, 2600);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { legacyCopy(text); });
    }
    legacyCopy(text);
    return Promise.resolve();
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) { /* bỏ qua */ }
    ta.remove();
  }
  // Giữ phím Tab trong hộp thoại, trả lại vị trí cũ khi đóng
  function trapFocus(box) {
    function onKey(e) {
      if (e.key !== "Tab") return;
      var f = $all('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', box).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    box.addEventListener("keydown", onKey);
    return function () { box.removeEventListener("keydown", onKey); };
  }
  function modal(html, cls) {
    var opener = document.activeElement;
    var wrap = document.createElement("div");
    wrap.className = "modal";
    wrap.innerHTML = '<div class="modal__box ' + (cls || "") + '" role="dialog" aria-modal="true">' +
      '<button type="button" class="icon-btn modal__x" data-close aria-label="Đóng">' + I.close + "</button>" + html + "</div>";
    var box = wrap.firstChild, untrap = trapFocus(box);
    var h = $("h3", box);
    if (h) { h.id = "m-" + Date.now(); box.setAttribute("aria-labelledby", h.id); }
    function close() {
      wrap.remove(); untrap(); document.removeEventListener("keydown", onKey); document.body.style.overflow = "";
      if (opener && opener.focus) opener.focus();
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    wrap.addEventListener("click", function (e) { if (e.target === wrap || e.target.closest("[data-close]")) close(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(wrap);
    document.body.style.overflow = "hidden";
    var first = $("[data-autofocus]", box) || $(".modal__x", box);
    if (first) first.focus();
    return { el: wrap, close: close };
  }
  // Đo hành trình mua: mọi sự kiện đi qua một hàm. Chỉ gửi đi khi đã điền mã trong data/shop.js
  // (ga4Id: Google Analytics, metaPixelId: Meta Pixel). Link có ?utm_source=… thì Analytics tự tách khách theo kênh.
  window.slifeEvents = window.slifeEvents || [];
  var PIXEL_EVENTS = { view_item: "ViewContent", add_to_cart: "AddToCart", open_facebook: "Contact", request_sent: "Lead", search: "Search" };
  function track(name, data) {
    var ev = Object.assign({ event: name, page: document.body.dataset.page, time: Date.now() }, data || {});
    window.slifeEvents.push(ev);
    if (typeof window.gtag === "function") window.gtag("event", name, data || {});
    if (typeof window.fbq === "function" && PIXEL_EVENTS[name]) {
      var d = data || {}, px = { currency: "VND" };
      if (d.code) { px.content_ids = [d.code]; px.content_type = "product"; }
      if (d.price) px.value = d.price;
      if (d.q) px.search_string = d.q;
      window.fbq("track", PIXEL_EVENTS[name], px);
    }
  }
  function addScript(src) {
    var s = document.createElement("script");
    s.async = true; s.src = src;
    document.head.appendChild(s);
  }
  function loadAnalytics() {
    if (SHOP.ga4Id && /^G-[A-Z0-9]+$/.test(SHOP.ga4Id)) {
      addScript("https://www.googletagmanager.com/gtag/js?id=" + SHOP.ga4Id);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", SHOP.ga4Id);
    }
    // Microsoft Clarity: bản đồ nhiệt, xem khách bấm và cuộn ra sao (ô khách điền được che: data-clarity-mask)
    if (SHOP.clarityId && /^[a-z0-9]{6,20}$/i.test(SHOP.clarityId)) {
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      addScript("https://www.clarity.ms/tag/" + SHOP.clarityId);
    }
    // Meta Pixel: để sau này quảng cáo lại người đã xem web. Tắt tự dò nút / ô nhập, chỉ gửi các sự kiện ở PIXEL_EVENTS.
    if (SHOP.metaPixelId && /^\d{8,20}$/.test(SHOP.metaPixelId)) {
      var f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      if (!window._fbq) window._fbq = f;
      f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
      addScript("https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("set", "autoConfig", false, SHOP.metaPixelId);
      window.fbq("init", SHOP.metaPixelId);
      window.fbq("track", "PageView");
    }
  }
  /* ---------- Facebook: kênh tư vấn và chốt đơn chính ----------
     Bấm nút là mở Facebook của shop (SHOP.facebookChat) ở nơi khách đã đăng nhập Facebook:
     - điện thoại: mở thẳng app Facebook (Android: intent tới app; iPhone: fb://). Không bao giờ tự chuyển trang web sang
       facebook.com: trong Zalo, TikTok… app hỏi "Bạn sẽ thoát Zalo…" khá lâu, nếu trang tự chuyển thì khách quay lại chỉ còn
       trang Facebook trắng/hồng, mất trang web. Chưa mở được app sau vài giây thì hiện hộp chọn, trang web vẫn nguyên;
     - đang ở trong app Facebook / Messenger: mở ngay tại đó;
     - máy tính dùng Chrome: mở tab mới. Máy tính dùng trình duyệt khác (Edge, Cốc Cốc…): trang web không tự bật được
       Chrome, nên hiện hộp chọn "Sao chép link để mở bằng Chrome" hoặc "Mở luôn bằng trình duyệt này".
     Trên trang sản phẩm, thông tin mẫu (tên, mã, size, giá, link) được chép sẵn để khách dán vào tin nhắn. */
  function fbLink(label, cls, extra) {
    return '<a class="btn btn--fb ' + (cls || "") + '" href="' + esc(SHOP.facebookChat) + '" target="_blank" rel="noopener" data-fb' + (extra || "") + ">" + I.fbc + (label || "Nhắn Facebook cho shop") + "</a>";
  }
  var fbContext = null; // trang sản phẩm gán hàm soạn tin nhắn cho mẫu đang xem
  var fbPending = "";   // tin nhắn vừa chép, để chép lại trong hộp chọn trình duyệt
  function consultMsg(p, size) {
    if (p.isOrder) {
      var sp = size && p.od.sizes.filter(function (x) { return x.s === size; })[0];
      var ref = (sp && sp.p) || (size ? p.price : 0) || p.minPrice;
      return "Chào shop, mình muốn hỏi order " + (isAo(p) ? "mẫu" : "đôi") + " này:\n" + fullName(p) + "\n" +
        "Mã: " + (p.code || p.name) + " / Size: " + (size || "…") + "\n" +
        (ref ? "Giá tham khảo trên web: " + (!size && p.maxPrice > p.minPrice ? "từ " : "") + money(ref) + "\n" : "") +
        (isAo(p) ? "Mình cao … cm, nặng … kg\n" : "Chân mình dài: … cm\n") +
        "Link: " + shareUrl(p);
    }
    return "Chào shop, mình cần tư vấn " + (isAo(p) ? "mẫu" : "đôi") + " này:\n" + fullName(p) + "\n" +
      "Mã: " + (p.code || p.name) + " / Size: " + (size || "…") + "\n" +
      (p.inStock ? "Giá: " + (size ? money(itemPrice(p, size)) : (p.maxPrice > p.minPrice ? "từ " : "") + money(p.minPrice)) + "\n" : "") +
      (isAo(p) ? "Mình cao … cm, nặng … kg\n" : "Chân mình dài: … cm\n") +
      "Link: " + shareUrl(p);
  }
  function device() {
    var ua = navigator.userAgent, brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
    var android = /Android/i.test(ua), ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    return {
      android: android, ios: ios, mobile: android || ios || /Mobi/i.test(ua),
      fbApp: /FBAN|FBAV|FB_IAB|FBIOS|MessengerForiOS/i.test(ua),
      // trình duyệt nằm trong app khác (TikTok, Instagram, Zalo…): lệnh mở app Facebook hay bị chặn hoặc hỏi lâu
      inApp: /Instagram|musical_ly|TikTok|BytedanceWebview|Bytedance|Zalo|Threads|Line\//i.test(ua),
      chrome: brands.length ? brands.some(function (b) { return b.brand === "Google Chrome"; }) : /Chrome\/\d/.test(ua) && !/Edg\/|OPR\/|coc_coc|YaBrowser|Vivaldi/i.test(ua),
      name: /Edg\//.test(ua) ? "Edge" : /coc_coc/i.test(ua) ? "Cốc Cốc" : /Firefox\//.test(ua) ? "Firefox" : /OPR\//.test(ua) ? "Opera" : /Safari\//.test(ua) && !/Chrome\//.test(ua) ? "Safari" : "trình duyệt này",
    };
  }
  function openFacebook(e) {
    var url = SHOP.facebookChat, d = device();
    if (!url || d.fbApp) return; // trong app Facebook: link mở ngay trong app
    if (d.mobile) {
      if (SHOP.openFacebookApp === false) return;
      var target = fbTarget(d, messengerOn());
      if (!target) return;
      e.preventDefault();
      tryFacebookApp(target, url, d.inApp);
      return;
    }
    if (d.chrome || SHOP.desktopAskChrome === false || storage("slife_fb_here")) return;
    e.preventDefault();
    chooseBrowser(url, d.name);
  }
  // Mở thẳng khung chat Messenger với chủ shop (cần SHOP.facebookId; tắt bằng SHOP.openMessenger = false → mở trang cá nhân trong app Facebook)
  function messengerOn() { return SHOP.openMessenger !== false && /^\d{6,20}$/.test(String(SHOP.facebookId || "")); }
  function fbTarget(d, messenger) {
    var url = SHOP.facebookChat;
    if (messenger) {
      return d.android ? "intent://user/" + SHOP.facebookId + "/#Intent;scheme=fb-messenger;package=com.facebook.orca;end"
        : d.ios ? "fb-messenger://user-thread/" + SHOP.facebookId : null;
    }
    return d.android
      ? "intent://" + url.replace(/^https?:\/\//, "") + "#Intent;scheme=https;package=com.facebook.katana;end"
      : d.ios ? (SHOP.facebookId ? "fb://profile/" + SHOP.facebookId : "fb://facewebmodal/f?href=" + encodeURIComponent(url)) : null;
  }
  // Gọi app Facebook. Trang rời màn hình (app đã mở) thì thôi; sau 2,5 giây trang vẫn ở đây thì hiện hộp chọn
  // (không tự chuyển trang). Khách quay lại web sau khi mở Facebook: hộp tự đóng, trang web dùng tiếp bình thường.
  var fbSheet = null;
  function tryFacebookApp(target, url, quick) {
    var left = false;
    function onHide() { if (document.visibilityState === "hidden") left = true; }
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    if (fbSheet) fbSheet.close();
    setTimeout(function () {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      if (!left && document.visibilityState !== "hidden") fbFallback(target, url);
    }, quick ? 400 : 2500); // trong app TikTok / Instagram / Zalo: hiện hộp chọn gần như ngay, không để khách chờ
    location.href = target;
  }
  function fbFallback(target, url) {
    var ms = messengerOn(), d = device(), profile = fbTarget(d, false);
    var web = ms && SHOP.messengerUser ? "https://m.me/" + SHOP.messengerUser : url;
    var m = fbSheet = modal(
      "<h3>" + (ms ? "Nhắn tin cho shop" : "Mở Facebook của shop") + "</h3>" +
      '<p class="muted" style="font-size:14.5px;margin:8px 0 0">Nếu máy đang hỏi <b>mở ứng dụng ' + (ms ? "Messenger" : "Facebook") + "</b>, bấm <b>Tiếp tục</b> / <b>Mở</b>. Chưa mở được thì chọn một cách dưới đây — trang web vẫn giữ nguyên.</p>" +
      '<div class="fb-alt">' +
      '<button type="button" class="btn btn--fb" data-fba-app data-autofocus>' + I.fbc + (ms ? "Mở Messenger" : "Mở lại bằng app Facebook") + "</button>" +
      (ms && profile ? '<button type="button" class="btn btn--ghost" data-fba-profile>' + I.fbc + "Mở trang Facebook của shop (app Facebook)</button>" : "") +
      (fbPending ? '<button type="button" class="btn btn--ghost" data-fba-msg>' + I.copy + "Sao chép tin nhắn</button>" : "") +
      '<button type="button" class="btn btn--ghost" data-fba-link>' + I.copy + "Sao chép link Facebook shop</button>" +
      '<a class="btn btn--ghost" href="' + esc(web) + '" target="_blank" rel="noopener" data-fba-web>' + (ms && SHOP.messengerUser ? "Mở Messenger bằng trình duyệt (tab mới)" : "Mở trang Facebook (tab mới)") + "</a></div>"
    );
    m.el.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-fba-app]")) { m.close(); tryFacebookApp(target, url); }
      if (ev.target.closest("[data-fba-profile]")) { m.close(); track("open_facebook", { source: "ho_so" }); tryFacebookApp(profile, url); }
      if (ev.target.closest("[data-fba-link]")) { copyText(url); toast("Đã chép link — mở app Facebook hoặc trình duyệt, dán vào ô tìm kiếm"); track("copy_fb_link", {}); }
      if (ev.target.closest("[data-fba-msg]")) { copyText(fbPending); toast("Đã chép tin nhắn — dán vào khung chat Facebook"); }
      if (ev.target.closest("[data-fba-web]")) setTimeout(m.close, 0);
    });
  }
  // Khách rời web (sang app Facebook) rồi quay lại, hoặc trình duyệt khôi phục trang từ bộ nhớ: đóng hộp chọn còn mở
  function closeFbSheet() { if (fbSheet && fbSheet.el.isConnected) fbSheet.close(); fbSheet = null; }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") closeFbSheet(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { closeFbSheet(); document.body.style.overflow = ""; } });

  function chooseBrowser(url, name) {
    var m = modal(
      "<h3>Mở Facebook của shop</h3>" +
      '<p class="muted" style="font-size:14.5px;margin:8px 0 0">Bạn đang xem web bằng <b>' + esc(name) + "</b>. Trang web không tự mở được Chrome. Nếu Facebook của bạn đăng nhập trên <b>Chrome</b>:</p>" +
      '<ol class="steps-mini fb-steps"><li><button type="button" class="btn btn--fb btn--sm" data-fbc-link data-autofocus>' + I.fbc + "Sao chép link Facebook shop</button><br>rồi mở Chrome, dán vào thanh địa chỉ (Ctrl + V), Enter.</li>" +
      (fbPending ? '<li>Ở trang Facebook của shop, bấm <b>Nhắn tin</b>. Quay lại đây bấm <button type="button" class="btn btn--ghost btn--sm" data-fbc-msg>Sao chép tin nhắn</button> rồi dán vào khung chat.</li>' : "") + "</ol>" +
      '<div class="modal__actions"><a class="btn btn--ghost" href="' + esc(url) + '" target="_blank" rel="noopener" data-fbc-here>Mở luôn bằng ' + esc(name) + "</a></div>" +
      '<label class="check" style="margin-top:10px"><input type="checkbox" data-fbc-remember> Lần sau mở luôn bằng ' + esc(name) + ", không hỏi lại</label>"
    );
    m.el.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-fbc-link]")) { copyText(url); toast("Đã chép link — mở Chrome, dán vào thanh địa chỉ"); track("copy_fb_link", {}); }
      if (ev.target.closest("[data-fbc-msg]")) { copyText(fbPending); toast("Đã chép tin nhắn — dán vào khung chat Facebook"); }
      if (ev.target.closest("[data-fbc-here]")) {
        if ($("[data-fbc-remember]", m.el).checked) storage("slife_fb_here", 1);
        if (fbPending) copyText(fbPending);
        setTimeout(m.close, 0);
      }
    });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-fb]");
    if (!a) return;
    if (fbContext && (a.hasAttribute("data-fb-copy") || document.body.dataset.page === "product")) {
      fbPending = fbContext(a.dataset.fbSize || null);
      copyText(fbPending);
      toast("Đã chép sẵn thông tin mẫu — dán vào tin nhắn cho shop");
      track("copy_message", { source: "san_pham" });
    }
    track("open_facebook", { source: a.dataset.fbSource || document.body.dataset.page });
    openFacebook(e);
  });

  // Chọn size nhanh từ thẻ sản phẩm
  function quickAdd(p) {
    var sel = p.sizes.length === 1 ? p.sizes[0].s : null;
    var m = modal(
      "<h3>Chọn size</h3>" +
      '<div class="quick"><div class="quick__img">' + media(p) + "</div><div><b>" + esc(fullName(p)) + '</b><span data-q-price>' + fromPrice(p) + "</span></div></div>" +
      '<div class="pd__sizehead"><span>Size (EU): <b data-q-label>' + esc(sel || "chưa chọn") + '</b></span><a class="pd__guide" href="size-guide.html">Hướng dẫn chọn size</a></div>' +
      '<div class="sizes" role="group" aria-label="Chọn size">' + p.sizes.map(function (s) {
        return '<button type="button" data-qs="' + esc(s.s) + '"' + (s.s === sel ? ' class="is-active" aria-pressed="true"' : ' aria-pressed="false"') + ">" + esc(s.s) + "</button>";
      }).join("") + "</div>" +
      (fitNote(p) ? '<div class="fit" style="margin:14px 0 0">' + I.info + "<div><b>Lưu ý form:</b> " + esc(fitNote(p).advice) + "</div></div>" : "") +
      '<div class="modal__actions"><a class="btn btn--ghost" href="' + productUrl(p) + '">Xem chi tiết</a><button class="btn btn--grad" data-q-add>' + I.bagPlus + "Thêm vào giỏ</button></div>"
    );
    m.el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-qs]");
      if (b) {
        sel = b.dataset.qs;
        $all("[data-qs]", m.el).forEach(function (x) { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b); });
        $("[data-q-label]", m.el).textContent = sel;
        $("[data-q-price]", m.el).textContent = money(itemPrice(p, sel));
      }
      if (e.target.closest("[data-q-add]")) {
        if (!sel) { toast("Bạn chọn size trước nhé"); var g = $(".sizes", m.el); g.classList.remove("is-shake"); void g.offsetWidth; g.classList.add("is-shake"); return; }
        addToCart(p.id, sel, 1);
        m.close();
        openMini(p.id + "|" + sel);
      }
    });
  }

  function pill(kind, text, sm) { return '<span class="pill pill--' + kind + (sm ? " pill--sm" : "") + '">' + esc(text) + "</span>"; }
  function card(p) {
    var tags = [];
    if (isNew(p)) tags.push(pill("new", "Mới về", 1));
    if (p.inStock && p.sizes.length === 1) tags.push(pill("info", "Còn 1 size", 1));
    if (p.isOrder) tags.push(pill("order", "Order", 1));
    if (p.sale) tags.push(pill("out", "Xả kho", 1));
    if (p.gender === "nu") tags.push(pill("g", "Code nữ", 1));
    if (p.gender === "gs" || p.gender === "kid") tags.push(pill("g", GENDER_LABEL[p.gender], 1));
    var one = CARD_SIZE && p.sizes.some(function (s) { return s.s === CARD_SIZE; }) ? CARD_SIZE : null;
    var url = productUrl(p, one);
    var sizes = p.sizes.map(function (s) { return s.s; });
    return (
      '<article class="card' + (p.inStock ? "" : p.isOrder ? " is-order" : " is-out") + '">' +
      '<div class="card__img"><a class="card__imglink" href="' + url + '" tabindex="-1" aria-hidden="true">' + media(p, { alt: true }) + "</a>" +
      '<div class="card__badges">' + tags.join("") + "</div>" + wishBtn(p) +
      (p.inStock ? '<button type="button" class="card__quick" data-quick="' + esc(p.id) + '" aria-label="Thêm nhanh ' + esc(p.name) + ' vào giỏ">' + I.bagPlus + "<span>Thêm nhanh</span></button>" : "") +
      "</div>" +
      '<div class="card__body">' +
      '<h3 class="card__name"><a href="' + url + '">' + esc(p.name) + "</a></h3>" +
      (p.code ? '<div class="card__code">' + esc(p.code) + "</div>" : "") +
      (p.inStock ? '<div class="card__sizes">Size ' + esc(sizes.join(" · ")) + "</div>" : p.isOrder ? '<div class="card__sizes">Về sau ' + esc(ORDER_DAYS) + " ngày</div>" : "") +
      (p.isOrder ? '<div class="card__price' + (p.minPrice ? "" : " is-ask") + '">' + (orderPrice(p) || "Nhắn shop báo giá") + "</div>" : p.inStock
        ? '<div class="card__price">' + (one ? money(itemPrice(p, one)) + (p.maxPrice > p.minPrice ? '<small class="card__for">size ' + esc(one) + "</small>" : "") : fromPrice(p)) + "</div>"
        : '<div class="card__price is-out">Tạm hết size</div>') +
      "</div></article>"
    );
  }
  function crumbs(list) {
    return '<nav class="breadcrumb" aria-label="Breadcrumb">' + list.map(function (c, i) {
      return (i ? '<span aria-hidden="true">/</span>' : "") + (c[1] ? '<a href="' + c[1] + '">' + esc(c[0]) + "</a>" : '<b style="font-weight:500">' + esc(c[0]) + "</b>");
    }).join("") + "</nav>";
  }
  function railBody(list) {
    return '<div class="rail-wrap"><button type="button" class="rail-nav rail-nav--prev" data-rail="-1" aria-label="Xem mẫu trước">' + I.left + "</button>" +
      '<div class="rail" data-rail-track>' + list.map(card).join("") + "</div>" +
      '<button type="button" class="rail-nav rail-nav--next" data-rail="1" aria-label="Xem thêm mẫu">' + I.right + "</button></div>";
  }
  // Khối sản phẩm có tiêu đề; vuốt ngang trên điện thoại, nút ‹ › trên máy tính
  function rail(title, list, moreHref, moreText, sub) {
    if (!list.length) return "";
    return '<section class="sec"><div class="sec__head"><h2 class="sec__title">' + esc(title) + "</h2>" + (sub ? '<p class="sec__sub">' + esc(sub) + "</p>" : "") + "</div>" +
      railBody(list) +
      (moreHref ? '<div class="sec__foot"><a class="sec__link" href="' + moreHref + '">' + esc(moreText || "Xem tất cả") + I.arrow + "</a></div>" : "") + "</section>";
  }
  function bindRails(root) {
    $all("[data-rail-track]", root).forEach(function (track) {
      if (track.dataset.bound) return;
      track.dataset.bound = 1;
      var wrap = track.parentNode, prev = $(".rail-nav--prev", wrap), next = $(".rail-nav--next", wrap);
      function sync() {
        prev.disabled = track.scrollLeft < 8;
        next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
      }
      track.addEventListener("scroll", debounce(sync, 60), { passive: true });
      wrap.addEventListener("click", function (e) {
        var b = e.target.closest("[data-rail]");
        if (b) track.scrollBy({ left: +b.dataset.rail * track.clientWidth * 0.9, behavior: REDUCED ? "auto" : "smooth" });
      });
      sync();
    });
  }

  /* ---------- Giỏ trượt từ phải ---------- */
  var layerOpener = null, layerUntrap = null;
  function openLayer(el, open) {
    if (!el) return;
    el.classList.toggle("is-open", open);
    el.setAttribute("aria-hidden", open ? "false" : "true");
    document.body.style.overflow = open ? "hidden" : "";
    if (open) {
      layerOpener = document.activeElement;
      layerUntrap = trapFocus(el);
      var f = $("[data-autofocus]", el) || $(".drawer__head button", el) || $(".filters__head button", el);
      if (f) setTimeout(function () { f.focus(); }, 60);
    } else {
      if (layerUntrap) layerUntrap();
      if (layerOpener && layerOpener.focus && document.contains(layerOpener)) layerOpener.focus();
    }
  }
  function openMini(newKey) {
    var el = $("#mini");
    if (!el) { location.href = "cart.html"; return; }
    var cart = getCart();
    $("[data-mini-body]", el).innerHTML =
      (newKey ? '<div class="mini__ok" role="status">' + I.check + "Đã thêm vào giỏ hàng</div>" : "") +
      (cart.length
        ? '<div class="mini__list">' + cart.map(function (it) {
          var p = BY_ID[it.id];
          return '<div class="mini__item' + (newKey === it.id + "|" + it.size ? " mini__new" : "") + '"><a class="mini__img" href="' + productUrl(p) + '">' + media(p) + "</a>" +
            '<div><a class="mini__name" href="' + productUrl(p) + '">' + esc(fullName(p)) + '</a><div class="mini__meta">Size ' + esc(it.size) + "</div></div>" +
            '<div class="mini__price">' + money(itemPrice(p, it.size)) + "</div></div>";
        }).join("") + "</div>" +
          '<div class="mini__foot"><div class="mini__sum"><span>Tạm tính (' + cartCount(cart) + ' đôi)</span><b>' + money(cartTotal(cart)) + "</b></div>" +
          '<p class="muted" style="font-size:13px;margin:0">Shop xác nhận size, phí ship và tiền cọc qua Facebook.</p>' +
          '<div class="row2"><a class="btn btn--ghost" href="cart.html">Xem giỏ hàng</a><a class="btn btn--grad" href="dat-hang.html" data-autofocus>Gửi yêu cầu</a></div>' +
          '<button type="button" class="link" data-mini-close style="justify-self:center">Tiếp tục mua sắm</button></div>'
        : '<div class="mini__empty"><p>Giỏ hàng đang trống.</p><a class="btn btn--grad" href="shop.html">Xem hàng sẵn</a></div>');
    openLayer(el, true);
  }

  /* ---------- Header / Menu / Footer ---------- */
  function needsList() {
    function count(f) { return IN_STOCK.filter(f).length; }
    var tennis = count(function (p) { return p.line === "Giày tennis"; });
    function price(a, b) { return count(function (p) { return p.minPrice >= a && (!b || p.minPrice <= b); }); }
    return [
      { tone: "cobalt", label: "Giày nam", sub: "Mẫu nam và unisex", href: "shop.html?gender=nam,unisex", n: count(function (p) { return p.gender === "nam" || p.gender === "unisex"; }) },
      { tone: "berry", label: "Giày nữ", sub: "Mẫu code nữ", href: "shop.html?gender=nu", n: count(function (p) { return p.gender === "nu"; }) },
      { tone: "red", label: "Giày tennis", sub: "Asics, Nike", href: lineUrl(null, "Giày tennis"), n: tennis },
      { tone: "t-cobalt", label: "Dưới 2 triệu", sub: "Giá tốt để bắt đầu", href: "shop.html?max=1999", n: price(0, 1999) },
      { tone: "t-red", label: "2 – 2,5 triệu", sub: "Tầm giá dễ mua", href: "shop.html?min=2000&max=2499", n: price(2000, 2499) },
      { tone: "t-berry", label: "2,5 – 3 triệu", sub: "Tầm giá phổ biến", href: "shop.html?min=2500&max=2999", n: price(2500, 2999) },
      { tone: "t-ink", label: "3 – 4 triệu", sub: "Dòng cao cấp hơn", href: "shop.html?min=3000&max=3999", n: price(3000, 3999) },
      { tone: "ink", label: "Từ 4 triệu", sub: "Bản đặc biệt", href: "shop.html?min=4000", n: price(4000, 0) },
    ].filter(function (x) { return x.n > 0; });
  }
  /* ---------- Dẫn khách xem thêm (27/12, chủ shop cần: khách mở một mẫu được gửi thì dễ xem mẫu / dòng / hãng khác) ----------
     Menu có ảnh (menuHtml), thanh dưới màn hình điện thoại (tabbarHtml), dải hãng đầu trang mẫu (exploreStrip), khối "Xem thêm mẫu khác" (moreBlock) */
  function thumb(p, eager) {
    var shots = p && shotsOf(p);
    return shots ? '<img src="' + esc(shots[0]) + '" alt="" decoding="async"' + (eager ? "" : ' loading="lazy"') + ">" : "";
  }
  function sizeUrl(s) { return "shop.html?size=" + encodeURIComponent(String(s).replace(",", ".")); }
  // Ô dòng giày có ảnh: mẫu đẹp nhất của dòng làm ảnh đại diện
  function lineTiles(brand, skip) {
    return lineList(brand).filter(function (l) { return l.name !== skip; }).map(function (l) {
      var best = bestOf(IN_STOCK.filter(function (p) { return p.brand === brand && p.line === l.name; }));
      return '<a class="ltile" href="' + lineUrl(brand, l.name) + '"><span class="ltile__img">' + thumb(best) + "</span><b>" + esc(l.name) + "</b></a>";
    }).join("");
  }
  // Lần lượt mỗi hãng một mẫu, trong hãng lấy mẫu có ảnh, nhiều size trước
  function takeTurns(list, n) {
    var by = {}, keys = [], out = [];
    list.slice().sort(rank).forEach(function (p) { if (!by[p.brand]) { by[p.brand] = []; keys.push(p.brand); } by[p.brand].push(p); });
    keys.sort(brandSort({}));
    for (var r = 0; out.length < n && keys.some(function (k) { return by[k][r]; }); r++)
      keys.forEach(function (k) { if (by[k][r] && out.length < n) out.push(by[k][r]); });
    return out;
  }
  // Hãng của trang đang xem (trang mẫu, trang hãng / dòng): menu mở sẵn hãng này
  function pageBrand() {
    var page = document.body.dataset.page;
    if (page === "product") { var p = findProduct(params().get("id")); return p && !isAo(p) ? p.brand : null; }
    if (page === "shop") { var b = fromSlug(brandList(), params().get("brand") || ""); return b ? b.name : null; }
    return null;
  }
  function menuHtml() {
    var brands = brandList(), here = pageBrand(), needs = needsList();
    var main = brands.filter(function (b) { return BRAND_LOGOS.indexOf(slug(b.name)) >= 0; });
    var small = brands.filter(function (b) { return main.indexOf(b) < 0; });
    if (here) main.sort(function (a, b) { return (b.name === here) - (a.name === here); });
    var seen = {};
    IN_STOCK.forEach(function (p) { p.sizes.forEach(function (s) { if (/^\d+(,5)?$/.test(s.s) && sizeNum(s.s) >= 35.5) seen[s.s] = 1; }); });
    var sizes = Object.keys(seen).sort(function (a, b) { return sizeNum(a) - sizeNum(b); });
    var isPrice = function (x) { return /triệu/.test(x.label); };
    var chips = function (list) { return '<div class="mn-chips">' + list.map(function (x) { return '<a href="' + x.href + '">' + esc(x.label) + "</a>"; }).join("") + "</div>"; };
    var newest = NEW_LIST.filter(hasPhoto)[0], any = takeTurns(IN_STOCK, 3)[1], ao = CLOTHES.length ? bestOf(CLOTHES) : null;
    return '<div class="mn-top">' +
      (NEW_LIST.length ? '<a class="mn-hero mn-hero--new" href="shop.html?moi=1"><b>Hàng mới về</b>' + thumb(newest) + "</a>" : "") +
      '<a class="mn-hero" href="shop.html"><b>Tất cả giày</b>' + thumb(any) + "</a>" +
      (ao ? '<a class="mn-hero" href="' + AO_URL + '"><b>Quần áo</b>' + thumb(ao) + "</a>" : "") + "</div>" +
      (ORDER_LIST.length ? '<a class="mn-order" href="' + ORDER_URL + '"><span><b>Hàng order</b><small>Mẫu shop đặt về, sau khoảng ' + esc(ORDER_DAYS) + " ngày</small></span>" + I.arrow + "</a>" : "") +
      '<h2 class="mn-h">Bạn đi size mấy?</h2><div class="mn-sizes">' +
      sizes.map(function (s) { return '<a href="' + sizeUrl(s) + '" aria-label="Giày còn size ' + esc(s) + '">' + esc(s) + "</a>"; }).join("") + "</div>" +
      '<h2 class="mn-h">Chọn hãng</h2><div class="mn-brands">' +
      main.map(function (b) {
        var many = lineList(b.name).length > 1, open = many && b.name === here;
        var inner = '<span class="mn-brand__logo">' + brandLogo(b.name, "mn-brand__mark") + "</span>" + thumb(bestOf(IN_STOCK.filter(function (p) { return p.brand === b.name; }))) + '<span class="mn-brand__name">' + esc(b.name) + (many ? I.down : "") + "</span>";
        return many
          ? '<button type="button" class="mn-brand" data-menu-brand aria-expanded="' + open + '">' + inner + "</button>" +
            '<div class="mn-lines"' + (open ? "" : " hidden") + ' data-brand="' + esc(b.name) + '">' + (open ? menuLines(b.name) : "") + "</div>"
          : '<a class="mn-brand" href="' + brandUrl(b.name) + '">' + inner + "</a>";
      }).join("") + "</div>" +
      (small.length ? '<div class="mn-chips mn-chips--brands">' + small.filter(function (b) { return b.name !== "Khác"; }).map(function (b) { return '<a href="' + brandUrl(b.name) + '">' + esc(b.name) + "</a>"; }).join("") + "</div>" : "") +
      '<h2 class="mn-h">Tầm giá</h2>' + chips(needs.filter(isPrice)) +
      '<h2 class="mn-h">Dành cho</h2>' + chips(needs.filter(function (x) { return !isPrice(x); })) +
      '<h2 class="mn-h">Cần giúp?</h2><div class="m-links">' +
      '<a href="size-guide.html">Hướng dẫn chọn size</a><a href="policy.html">Mua hàng, giao hàng &amp; đổi size</a><a href="gioi-thieu.html">Giới thiệu</a><a href="lien-he.html">Liên hệ</a></div>' +
      '<div class="m-contact"><p style="margin:0 0 10px">Tư vấn size và chốt đơn qua Facebook (' + esc(SHOP.openHours) + ").</p>" + fbLink("Nhắn Facebook cho shop", "btn--block") + "</div>";
  }
  function menuLines(brand) {
    return '<div class="ltiles">' + lineTiles(brand) + '</div><a class="mn-all" href="' + brandUrl(brand) + '">Xem tất cả giày ' + esc(brand) + I.arrow + "</a>";
  }
  function tabbarHtml(file) {
    function tab(href, icon, text, extra) { return '<a class="tab" href="' + href + '"' + (href === file ? ' aria-current="page"' : "") + ">" + icon + (extra || "") + "<span>" + text + "</span></a>"; }
    return '<nav class="tabbar" aria-label="Thanh điều hướng">' +
      tab("index.html", I.home, "Trang chủ") +
      (NEW_LIST.length ? tab("shop.html?moi=1", I.spark, "Mới về") : tab("shop.html", I.spark, "Hàng sẵn")) +
      '<button type="button" class="tab tab--menu" data-menu-open="thanh_day" aria-controls="menu" aria-expanded="false"><i>' + I.grid + "</i><span>Menu</span></button>" +
      '<a class="tab" href="' + esc(SHOP.facebookChat) + '" target="_blank" rel="noopener" data-fb data-fb-source="thanh_dieu_huong">' + I.fbc + "<span>Nhắn shop</span></a>" +
      tab("cart.html", I.bag, "Giỏ hàng", '<em class="badge" data-cart-count hidden>0</em>') + "</nav>";
  }
  // Dải ngang đầu trang mẫu (điện thoại): dòng này, hãng này, rồi các hãng khác
  function exploreStrip(p) {
    var ao = isAo(p), out = [];
    if (ao) out.push('<a class="xs xs--on" href="' + AO_URL + '">Quần áo khác</a>');
    else {
      if (p.line !== OTHER_LINE && locPage(p.brand, p.line)) out.push('<a class="xs xs--on" href="' + lineUrl(p.brand, p.line) + '">' + esc(lineTitle(p.brand, p.line)) + "</a>");
      out.push('<a class="xs" href="' + brandUrl(p.brand) + '">Tất cả ' + esc(p.brand) + "</a>");
    }
    brandList().forEach(function (b) {
      if (BRAND_LOGOS.indexOf(slug(b.name)) >= 0 && (ao || b.name !== p.brand)) out.push('<a class="xs xs--logo" href="' + brandUrl(b.name) + '">' + brandLogo(b.name, "xs__mark") + "</a>");
    });
    return '<nav class="xstrip" aria-label="Xem dòng và hãng khác">' + out.join("") + "</nav>";
  }
  // Khối "Xem thêm mẫu khác" ngay sau nút mua: cùng dòng / còn size khách vừa chọn / cùng tầm giá
  function moreBlock(p, box) {
    var ao = isAo(p), kind = (ao ? CLOTHES : IN_STOCK).filter(function (x) { return x.id !== p.id; });
    var ref = p.minPrice || p.price || 0, cur = null, size = null, MAX = 10;
    var hasLine = !ao && (LINES[p.brand] || []).length > 0 && p.line !== OTHER_LINE;
    var line = kind.filter(function (x) { return x.brand === p.brand && (!hasLine || x.line === p.line); }).sort(rank);
    var price = kind.filter(function (x) { return x.minPrice && Math.abs(x.minPrice - ref) <= ref * 0.15 && line.indexOf(x) < 0; });
    function has(x) { return x.sizes.some(function (s) { return s.s === size; }); }
    function tabs() {
      var bySize = size ? kind.filter(has) : [];
      return [
        { id: "line", label: hasLine ? "Cùng dòng" : "Cùng hãng", list: line.slice(0, MAX), href: hasLine ? lineUrl(p.brand, p.line) : ao ? AO_URL : brandUrl(p.brand), all: hasLine ? lineTitle(p.brand, p.line) : ao ? "quần áo" : p.brand },
        // Mẫu cùng dòng còn size này trước, rồi lần lượt các hãng
        { id: "size", label: "Còn size " + size, list: line.filter(has).slice(0, 3).concat(takeTurns(bySize.filter(function (x) { return line.indexOf(x) < 0; }), MAX)).slice(0, MAX), href: ao ? AO_URL + "&size=" + encodeURIComponent(size) : size && sizeUrl(size), all: "mẫu size " + size, size: size },
        { id: "price", label: "Cùng tầm giá", list: takeTurns(price, MAX), href: "shop.html?" + (ao ? "loai=quan-ao&" : "") + "min=" + Math.floor(ref * 0.85) + "&max=" + Math.ceil(ref * 1.15), all: "mẫu cùng tầm giá" },
      ].filter(function (x) { return x.list.length; });
    }
    function draw(keep) {
      var list = tabs();
      if (!list.length) { box.hidden = true; return; }
      var on = list.filter(function (x) { return x.id === cur; })[0] || list[0], old = $(".more__row", box), left = keep && old ? old.scrollLeft : 0;
      box.innerHTML = '<h2 class="more__h">Xem thêm mẫu khác</h2><div class="more__tabs" role="group" aria-label="Lọc mẫu gợi ý">' +
        list.map(function (x) { return '<button type="button" data-more-tab="' + x.id + '" aria-pressed="' + (x === on) + '">' + esc(x.label) + "</button>"; }).join("") + "</div>" +
        '<div class="more__row">' + on.list.map(function (x) {
          return '<a class="mcard" href="' + productUrl(x, on.size) + '">' + media(x) + "<b>" + esc(x.name) + "</b><span>" + (on.size ? money(itemPrice(x, on.size)) : fromPrice(x)) + "</span></a>";
        }).join("") + '<a class="mcard mcard--all" href="' + on.href + '">' + I.arrow + "<b>Xem hết " + esc(on.all) + "</b></a></div>";
      if (left) $(".more__row", box).scrollLeft = left;
    }
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-more-tab]");
      if (b) { cur = b.dataset.moreTab; draw(); var n = $('[data-more-tab="' + cur + '"]', box); if (n) n.focus({ preventScroll: true }); track("explore", { tab: cur }); }
      else if (e.target.closest(".mcard")) track("explore_click", { id: p.id });
    });
    draw();
    return function (s) { if (s === size) return; size = s; if (cur === "size" || !cur) draw(cur !== "size"); else draw(true); };
  }

  function renderChrome() {
    var brands = brandList();
    var q = params().get("q") || "";
    var file = location.pathname.split("/").pop() || "index.html";
    var needs = needsList();
    var headerEl = $("#site-header");
    if (headerEl) {
      // Dòng chữ đầu trang: đứng yên (không chạy chữ). Máy tính hiện cả 3 câu, điện thoại hiện câu đầu.
      var msgs = (SHOP.announcements && SHOP.announcements.length ? SHOP.announcements : [SHOP.announcement]).filter(Boolean);
      function navLink(href, text) { return '<div class="nav__item"><a class="nav__link" href="' + href + '"' + (file === href ? ' aria-current="page"' : "") + ">" + text + "</a></div>"; }
      headerEl.outerHTML =
        '<a class="skip" href="#main">Bỏ qua, tới nội dung chính</a>' +
        // Dòng chữ chạy liên tục, nối vòng không đứt: mỗi nửa dải lặp lại các câu đủ dài hơn màn hình rộng nhất (~3.000px),
        // nửa sau giống hệt nửa trước nên khi chạy hết một nửa thì quay về đầu không thấy chỗ nối. Máy "giảm chuyển động" thì đứng yên.
        (msgs.length ? '<div class="announce" role="region" aria-label="Thông tin shop"><div class="announce__in">' +
          '<div class="announce__track" style="animation-duration:' + 38 * annReps(msgs) + 's">' + [0, 1].map(function (k) {
            var reps = annReps(msgs);
            var once = msgs.map(function (m) { return "<span>" + esc(m) + '</span><i aria-hidden="true">✦</i>'; }).join("");
            var rest = msgs.map(function (m) { return '<span aria-hidden="true">' + esc(m) + '</span><i aria-hidden="true">✦</i>'; }).join("");
            return '<div class="announce__set"' + (k ? ' aria-hidden="true"' : "") + ' style="--reps:' + reps + '">' + once + new Array(reps).join(rest) + "</div>";
          }).join("") + "</div>" +
          "</div></div>" : "") +
        '<header class="hd"><div class="container hd__row">' +
        // Chế độ app: thêm nút quay lại cạnh nút menu (trang chủ không cần)
        (APP && file !== "index.html" ? '<div class="hd__left"><button type="button" class="icon-btn hd__back" data-app-back aria-label="Quay lại">' + I.left + "</button>" : "") +
        '<button type="button" class="hd__menu" data-menu-open="dau_trang" aria-controls="menu" aria-expanded="false">' + I.menu + "<span>Menu</span></button>" +
        (APP && file !== "index.html" ? "</div>" : "") +
        '<a class="logo" href="index.html" aria-label="' + esc(SHOP.name) + ' — Trang chủ"><span class="logo__img" role="img" aria-label="S&amp;LIFE Since 2021"></span></a>' +
        '<form class="search" action="shop.html" role="search" data-search>' + '<svg class="search__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '<input type="search" name="q" value="' + esc(q) + '" placeholder="Tìm tên, mã hoặc biệt danh, VD: 204L, AF1" aria-label="Tìm giày theo tên, mã hoặc biệt danh" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="search-pop">' +
        '<button type="button" class="search__cam" data-image-search aria-label="Tìm bằng hình ảnh" title="Tìm bằng hình ảnh">' + I.camera + "</button>" +
        '<button type="submit" class="search__go">Tìm</button><div class="search__pop" id="search-pop" role="listbox" aria-label="Gợi ý tìm kiếm" hidden></div></form>' +
        '<nav class="nav" aria-label="Menu chính">' +
        navLink("shop.html", "Hàng sẵn") +
        (CLOTHES.length ? navLink(AO_URL, "Quần áo") : "") +
        (NEW_LIST.length ? navLink("shop.html?moi=1", "Mới về") : "") +
        (ORDER_LIST.length ? navLink(ORDER_URL, "Hàng order") : "") +
        '<div class="nav__item" data-mega-item><button type="button" class="nav__link" aria-expanded="false" aria-controls="mega-brands">Thương hiệu' + I.down + "</button>" +
        '<div class="mega" id="mega-brands"><div class="container mega__in">' +
        brands.map(function (b) {
          var lines = lineList(b.name).filter(function (l) { return l.name !== OTHER_LINE; });
          return '<div class="mega__col"><h4><a href="' + brandUrl(b.name) + '">' + esc(b.name) + "</a></h4>" +
            (lines.length ? "<ul>" + lines.map(function (l) { return '<li><a href="' + lineUrl(b.name, l.name) + '">' + esc(l.name) + "</a></li>"; }).join("") + "</ul>" : "") +
            "</div>";
        }).join("") + "</div></div></div>" +
        '<div class="nav__item" data-mega-item><button type="button" class="nav__link" aria-expanded="false" aria-controls="mega-needs">Theo nhu cầu' + I.down + "</button>" +
        '<div class="mega" id="mega-needs"><div class="container mega__in mega__in--needs">' +
        needs.map(function (x) { return '<a class="need" href="' + x.href + '"><b>' + esc(x.label) + "</b><span>" + esc(x.sub) + "</span></a>"; }).join("") +
        "</div></div></div>" +
        "</nav>" +
        '<div class="hd__icons">' +
        // Nút chia sẻ trang đang xem (app không có thanh địa chỉ): danh mục gửi link có tiêu đề + ảnh, VD "Giày Puma size 37,5"
        (["cart.html", "dat-hang.html", "anh.html"].indexOf(file) < 0 ? '<button type="button" class="icon-btn hd__share" data-share-page aria-label="Chia sẻ trang này">' + I.share + "</button>" : "") +
        '<a class="icon-btn hd__fb" href="' + esc(SHOP.facebookChat) + '" target="_blank" rel="noopener" aria-label="Nhắn Facebook cho shop" data-fb>' + I.fbc + "</a>" +
        (WISH ? '<a class="icon-btn" href="shop.html?wish=1" aria-label="Yêu thích">' + I.heart + '<span class="badge" data-wish-count hidden>0</span></a>' : "") +
        '<a class="icon-btn" href="cart.html" aria-label="Giỏ hàng">' + I.bag + '<span class="badge" data-cart-count hidden>0</span></a>' +
        "</div></div></header>" +
        // Ngăn kéo menu điện thoại
        '<div class="drawer" id="menu" aria-hidden="true"><div class="drawer__backdrop" data-menu-close></div>' +
        '<div class="drawer__panel" role="dialog" aria-modal="true" aria-label="Menu">' +
        '<div class="drawer__head"><b>Gian hàng S&amp;LIFE</b><button type="button" class="x-btn" data-menu-close aria-label="Đóng menu">' + I.close + "<span>Đóng</span></button></div>" +
        '<div class="drawer__body" data-menu-body></div>' +
        // Điện thoại: nút Đóng nằm đúng chỗ nút Menu vừa bấm (27/12, chủ shop quay video: mở menu không thấy đường ra)
        '<div class="mn-foot"><button type="button" class="tab tab--menu" data-menu-close aria-label="Đóng menu"><i>' + I.close + "</i><span>Đóng</span></button></div></div></div>" + // nội dung dựng khi mở lần đầu (menuHtml): không tải ảnh menu khi chưa cần
        (file === "anh.html" ? "" : tabbarHtml(/[?&]moi=1/.test(location.search) ? "shop.html?moi=1" : file)) +
        // Giỏ trượt
        '<div class="drawer drawer--right" id="mini" aria-hidden="true"><div class="drawer__backdrop" data-mini-close></div>' +
        '<div class="drawer__panel" role="dialog" aria-modal="true" aria-label="Giỏ hàng">' +
        '<div class="drawer__head"><b>Giỏ hàng</b><button type="button" class="x-btn" data-mini-close aria-label="Đóng giỏ hàng">' + I.close + "<span>Đóng</span></button></div>" +
        '<div data-mini-body style="display:flex;flex-direction:column;flex:1;min-height:0"></div></div></div>';
    }

    var footerEl = $("#site-footer");
    if (footerEl) {
      var social = [
        [SHOP.facebookChat, I.fbc, "Facebook " + (SHOP.facebookChatName || "")],
        SHOP.facebookOwner ? [SHOP.facebookOwner, I.fb, "Facebook " + (SHOP.facebookName || "chủ shop")] : null,
        SHOP.instagram ? [SHOP.instagram, I.ig, "Instagram S&LIFE Sneaker"] : null,
        SHOP.tiktok ? [SHOP.tiktok, I.tt, "TikTok S&LIFE"] : null,
      ].filter(Boolean);
      footerEl.outerHTML =
        '<footer class="ft"><div class="container">' +
        '<div class="ft__trust">' +
        "<div>" + I.shield + '<p style="margin:0"><b>Chính hãng</b><span>Mã sản phẩm khớp tem hộp</span></p></div>' +
        "<div>" + I.ruler + '<p style="margin:0"><b>Tư vấn size</b><span>Theo form từng dòng giày</span></p></div>' +
        "<div>" + I.camera + '<p style="margin:0"><b>Ảnh thật</b><span>Shop gửi ảnh đôi giày trước khi giao</span></p></div>' +
        "<div>" + I.swap + '<p style="margin:0"><b>Đổi size ' + SHOP.returnDays + " ngày</b><span>Còn nguyên hộp, tem</span></p></div></div>" +
        '<div class="ft__grid">' +
        '<div><a href="index.html" aria-label="' + esc(SHOP.name) + '"><img class="ft__logo" src="images/brand/slife-full-white.svg" alt="S&amp;LIFE Since 2021" width="96" height="143" loading="lazy"></a>' +
        '<ul class="ft__info">' +
        "<li>" + esc(SHOP.name) + " — giày chính hãng, hàng sẵn. Bán online, giao toàn quốc.</li>" +
        (SHOP.legalName ? "<li>" + esc(SHOP.legalName) + "</li>" : "") +
        (SHOP.address ? "<li>Địa chỉ: " + esc(SHOP.address) + "</li>" : "") +
        (SHOP.email ? '<li>Email: <a href="mailto:' + esc(SHOP.email) + '">' + esc(SHOP.email) + "</a></li>" : "") +
        (SHOP.taxCode ? "<li>MST / GPKD: " + esc(SHOP.taxCode) + "</li>" : "") +
        "<li>Tư vấn qua Facebook: " + esc(SHOP.openHours) + "</li></ul>" +
        '<div class="ft__social">' + social.map(function (s) {
          return '<a href="' + esc(s[0]) + '" target="_blank" rel="noopener" aria-label="' + esc(s[2]) + '" title="' + esc(s[2]) + '">' + s[1] + "</a>";
        }).join("") + "</div></div>" +
        "<div><h4>Cửa hàng</h4><ul>" +
        '<li><a href="shop.html">Tất cả hàng sẵn</a></li>' +
        brands.slice(0, 7).map(function (b) { return '<li><a href="' + brandUrl(b.name) + '">Giày ' + esc(b.name) + "</a></li>"; }).join("") +
        "</ul></div>" +
        '<div><h4>Hỗ trợ</h4><ul><li><a href="gioi-thieu.html">Giới thiệu</a></li><li><a href="policy.html#dat-hang">Cách mua hàng</a></li><li><a href="size-guide.html">Hướng dẫn chọn size</a></li><li><a href="policy.html#doi-tra">Đổi size, đổi trả</a></li><li><a href="policy.html#ship">Giao hàng, đặt cọc</a></li><li><a href="policy.html#khieu-nai">Giải quyết khiếu nại</a></li><li><a href="chinh-sach-bao-mat.html">Chính sách bảo mật</a></li><li><a href="lien-he.html">Liên hệ</a></li></ul></div>' +
        "<div><h4>Mua hàng</h4>" +
        '<ol class="ft__steps"><li>Chọn mẫu và size còn sẵn</li><li>Gửi yêu cầu cho shop qua Facebook</li><li>Shop xác nhận size, phí ship và tiền cọc</li></ol>' +
        '<p class="ft__note">Website không thu tiền. Số tài khoản và mức cọc shop gửi riêng trong tin nhắn.</p>' +
        fbLink("Nhắn Facebook", "btn--sm ft__fb") +
        (SHOP.bctUrl ? '<a class="ft__bct" href="' + esc(SHOP.bctUrl) + '" target="_blank" rel="noopener">✓ Đã thông báo Bộ Công Thương</a>' : "") +
        "</div></div>" +
        '<div class="ft__bottom"><span>© ' + new Date().getFullYear() + " " + esc(SHOP.name) + ' · Since 2021</span><button type="button" data-top>Lên đầu trang ↑</button></div>' +
        "</div></footer>";
    }

    var hd = $(".hd");
    // Chiều cao header thật (để thanh lọc, cột ảnh dính đúng chỗ)
    function syncHd() { if (hd) document.documentElement.style.setProperty("--hd-h", hd.offsetHeight + "px"); }
    syncHd();
    window.addEventListener("resize", debounce(syncHd, 100));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncHd);
    window.addEventListener("scroll", function () { if (hd) hd.classList.toggle("is-scrolled", window.scrollY > 4); }, { passive: true });

    var menu = $("#menu");
    function toggleMenu(open, source) {
      var body = $("[data-menu-body]", menu);
      if (open && !body.innerHTML) body.innerHTML = menuHtml();
      openLayer(menu, open);
      $all("[data-menu-open]").forEach(function (b) { b.setAttribute("aria-expanded", open); });
      if (open) track("menu_open", { source: source || "" });
    }
    // Vuốt ngang sang trái để đóng menu (trừ lúc đang vuốt hàng size)
    (function () {
      var x = null, y = null;
      menu && menu.addEventListener("touchstart", function (e) { var ok = e.touches.length === 1 && !e.target.closest(".mn-sizes"); x = ok ? e.touches[0].clientX : null; y = ok ? e.touches[0].clientY : null; }, { passive: true });
      menu && menu.addEventListener("touchend", function (e) {
        if (x === null) return;
        var dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; x = null;
        if (dx < -70 && Math.abs(dy) < 50) toggleMenu(false);
      }, { passive: true });
    })();
    // Đang gõ chữ trên điện thoại: ẩn thanh dưới để bàn phím không đẩy thanh lên che ô nhập
    document.addEventListener("focusin", function (e) { document.body.classList.toggle("is-typing", !!e.target.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea, select")); });
    document.addEventListener("focusout", function () { document.body.classList.remove("is-typing"); });
    function closeMegas(except) { $all("[data-mega-item].is-open").forEach(function (it) { if (it !== except) { it.classList.remove("is-open"); $(".nav__link", it).setAttribute("aria-expanded", "false"); } }); }
    document.addEventListener("click", function (e) {
      var t = e.target;
      var mo = t.closest("[data-menu-open]");
      if (mo) toggleMenu(true, mo.dataset.menuOpen);
      if (t.closest("[data-menu-close]")) toggleMenu(false);
      if (t.closest("[data-mini-close]")) openLayer($("#mini"), false);
      if (t.closest("[data-app-back]")) {
        // Có trang trước trong app thì lùi lại; mở thẳng (link chia sẻ…) thì về trang chủ
        var ref = document.referrer;
        if (ref && ref.indexOf(location.origin + "/") === 0 && history.length > 1) history.back(); else location.href = "index.html";
      }
      var mb = t.closest("[data-menu-brand]");
      if (mb) { // mở các dòng của hãng ngay dưới hàng, đóng hãng đang mở
        var show = mb.getAttribute("aria-expanded") !== "true";
        $all("[data-menu-brand]", menu).forEach(function (x) { var on = x === mb && show, box = x.nextElementSibling; x.setAttribute("aria-expanded", on); box.hidden = !on; if (on && !box.innerHTML) box.innerHTML = menuLines(box.dataset.brand); });
        if (show) mb.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
      }
      var megaBtn = t.closest("[data-mega-item] > .nav__link");
      if (megaBtn) {
        var item = megaBtn.parentNode, open = !item.classList.contains("is-open");
        closeMegas(item);
        item.classList.toggle("is-open", open);
        megaBtn.setAttribute("aria-expanded", open);
      } else if (!t.closest(".mega")) closeMegas();
      if (t.closest("[data-top]")) window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
      var w = t.closest("[data-wish]");
      if (w) { e.preventDefault(); toggleWish(w.dataset.wish); }
      var qa = t.closest("[data-quick]");
      if (qa) { e.preventDefault(); quickAdd(BY_ID[qa.dataset.quick]); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (menu && menu.classList.contains("is-open")) toggleMenu(false);
      var mini = $("#mini");
      if (mini && mini.classList.contains("is-open")) openLayer(mini, false);
      closeMegas();
    });
    // Ảnh thứ hai khi rê chuột lên thẻ (chỉ tải khi cần; chỉ máy có chuột — trên điện thoại không đổi gì khi chạm)
    document.addEventListener("mouseover", function (e) {
      if (!HOVER) return;
      var c = e.target.closest && e.target.closest(".card");
      if (!c) return;
      var a = $(".media__alt[data-src]", c);
      if (a) { a.src = a.dataset.src; a.removeAttribute("data-src"); }
    });
    $all("[data-search]").forEach(initSearch);
    updateBadges();
  }

  /* ---------- Ô tìm kiếm: gợi ý tức thì ---------- */
  function initSearch(form) {
    var input = $("input", form), pop = $(".search__pop", form), active = -1, lastQ = null;
    var popular = [];
    brandList().forEach(function (b) {
      lineList(b.name).forEach(function (l) { if (l.name !== OTHER_LINE && l.count >= 8) popular.push({ t: lineTitle(b.name, l.name), href: lineUrl(b.name, l.name), n: l.count }); });
    });
    popular.sort(function (a, b) { return b.n - a.n; });
    function items() { return $all("[data-sug]", pop); }
    function setActive(i) {
      var list = items();
      active = list.length ? (i + list.length) % list.length : -1;
      list.forEach(function (x, j) { x.classList.toggle("is-active", j === active); x.setAttribute("aria-selected", j === active); });
      if (active >= 0) { input.setAttribute("aria-activedescendant", list[active].id); list[active].scrollIntoView({ block: "nearest" }); }
      else input.removeAttribute("aria-activedescendant");
    }
    function show(open) { pop.hidden = !open; input.setAttribute("aria-expanded", open); if (!open) active = -1; }
    function render() {
      var q = input.value.trim();
      if (q === lastQ && !pop.hidden) return;
      lastQ = q;
      active = -1;
      if (!q) {
        pop.innerHTML = '<div class="sug-head">Dòng giày được tìm nhiều</div><div class="sug-chips">' +
          popular.slice(0, 8).map(function (x, i) { return '<a href="' + x.href + '" id="sg-p' + i + '" role="option" data-sug>' + esc(x.t) + "</a>"; }).join("") + "</div>";
        show(true);
        return;
      }
      var res = searchProducts(q);
      pop.innerHTML = res.length
        ? res.slice(0, 6).map(function (p, i) {
          return '<a class="sug" href="' + productUrl(p) + '" id="sg-' + i + '" role="option" data-sug><span class="sug__img">' + media(p) + "</span>" +
            '<span><span class="sug__name">' + esc(p.name) + '</span><span class="sug__code">' + esc(p.code || p.brand) + (p.inStock ? "" : p.isOrder ? " · order" : " · hết size") + "</span></span>" +
            '<span class="sug__price">' + (p.inStock ? money(p.minPrice) : "") + "</span></a>";
        }).join("") + '<a class="sug-all" href="shop.html?q=' + encodeURIComponent(q) + '" id="sg-all" role="option" data-sug>Xem tất cả ' + res.length + " kết quả" + I.arrow.replace("<svg", '<svg width="18" height="18"') + "</a>"
        : '<div class="sug-empty">Chưa thấy mẫu “' + esc(q) + '”. Thử gõ mã in trên tem hộp, hoặc <a href="' + esc(SHOP.facebookChat) + '" target="_blank" rel="noopener" data-fb>nhắn Facebook</a> để shop tìm giúp.</div>';
      show(true);
    }
    input.addEventListener("input", debounce(render, 90));
    input.addEventListener("focus", render);
    input.addEventListener("keydown", function (e) {
      if (pop.hidden && e.key !== "Escape") return;
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
      if (e.key === "Enter" && active >= 0) { e.preventDefault(); items()[active].click(); }
      if (e.key === "Escape") { show(false); lastQ = null; }
    });
    document.addEventListener("click", function (e) { if (!form.contains(e.target)) { show(false); lastQ = null; } });
    form.addEventListener("submit", function (e) {
      var q = input.value.trim();
      if (!q) { e.preventDefault(); input.focus(); return; }
      track("search", { q: q });
      // Gõ đúng mã sản phẩm: vào thẳng trang sản phẩm
      var exact = BY_CODE[compact(q)];
      if (exact) { e.preventDefault(); location.href = productUrl(exact); }
    });
  }

  /* ---------- Trang chủ ---------- */
  // Hero: tự chuyển mỗi 6 giây (slide mới mở vòng tròn từ hình của nó). Dừng khi rê chuột, chạm, dùng bàn phím trong banner,
  // banner khuất màn hình, hoặc khách bấm nút tạm dừng. Máy bật "giảm chuyển động": không tự chuyển.
  // Khách vẫn bấm chấm / mũi tên hoặc vuốt để chuyển; slide mới mở theo vòng tròn từ chỗ bấm.
  var HERO_DELAY = 6000;
  function hero(root, slides) {
    var track = $("[data-hero-track]", root), dots = $("[data-hero-dots]", root), cur = 0;
    var auto = !REDUCED, stopped = false, hold = {}, timer = 0, left = HERO_DELAY, t0 = 0;
    function all() { return $all(".hero__slide", track); }
    function paint() {
      var list = all();
      dots.innerHTML = list.length > 1 ? list.map(function (s, i) { return '<button type="button" data-dot="' + i + '" aria-label="Xem slide ' + (i + 1) + '"></button>'; }).join("") : "";
      $all(".hero__nav", root).forEach(function (n) { n.hidden = list.length < 2; });
      go(cur);
    }
    // Đồng hồ tự chuyển: nhớ thời gian còn lại khi tạm dừng để vạch chạy trên chấm và slide khớp nhau
    function tick() {
      clearTimeout(timer);
      if (t0) { left = Math.max(0, left - (Date.now() - t0)); t0 = 0; }
      var off = !auto || stopped || all().length < 2 || Object.keys(hold).some(function (k) { return hold[k]; });
      root.classList.toggle("is-paused", off);
      track.setAttribute("aria-live", auto && !stopped ? "off" : "polite");
      if (off) return;
      t0 = Date.now();
      timer = setTimeout(function () { t0 = 0; go(cur + 1, autoAt()); }, left);
    }
    function setHold(k, v) { if (!!hold[k] !== v) { hold[k] = v; tick(); } }
    // Tự chuyển: vòng tròn mở ra từ giữa hình của slide kế tiếp
    function autoAt() {
      var list = all(), s = list[(cur + 1) % list.length], a = s && $(".hero__art", s), r = root.getBoundingClientRect();
      if (!a || !a.offsetHeight) return [r.width * 0.8, r.height * 0.45];
      var b = a.getBoundingClientRect();
      return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2];
    }
    // Chuyển slide: slide mới mở ra theo vòng tròn (slide cũ nằm dưới cho tới khi mở xong)
    function go(i, at) {
      var list = all();
      if (!list.length) return;
      var next = (i + list.length) % list.length, changed = next !== cur, prev = list[cur];
      cur = next;
      var slide = list[cur];
      if (at) { slide.style.setProperty("--ox", at[0] + "px"); slide.style.setProperty("--oy", at[1] + "px"); }
      list.forEach(function (s, j) {
        s.classList.toggle("is-active", j === cur);
        s.classList.toggle("is-prev", changed && s === prev);
        s.setAttribute("aria-hidden", j !== cur); s.inert = j !== cur;
      });
      root.classList.toggle("is-light", slide.classList.contains("hero__slide--light"));
      if (changed) slide.dispatchEvent(new CustomEvent("hero:show", { bubbles: true }));
      if (changed && !REDUCED) {
        slide.classList.remove("is-reveal"); void slide.offsetWidth; slide.classList.add("is-reveal");
        clearTimeout(go.t);
        go.t = setTimeout(function () { $all(".is-prev", track).forEach(function (s) { s.classList.remove("is-prev"); }); }, 1000);
      } else if (prev) prev.classList.remove("is-prev");
      $all("[data-dot]", dots).forEach(function (d, j) { d.classList.toggle("is-active", j === cur); d.setAttribute("aria-current", j === cur); });
      t0 = 0; left = HERO_DELAY; tick();
    }
    track.innerHTML = slides.join("");
    if (auto) {
      root.style.setProperty("--hero-delay", HERO_DELAY + "ms");
      $(".hero__nav", root).insertAdjacentHTML("afterbegin", '<button type="button" class="hero__btn hero__play" data-hero-play aria-label="Tạm dừng banner tự chuyển">' +
        svg('<path d="M9 6v12M15 6v12"/>', { w: 2.4 }).replace("<svg ", '<svg class="hero__ic-pause" ') + svg('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>', { w: 1.6 }).replace("<svg ", '<svg class="hero__ic-play" ') + "</button>");
      root.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") setHold("hover", true); });
      root.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") setHold("hover", false); });
      root.addEventListener("focusin", function (e) { var kb = true; try { kb = e.target.matches(":focus-visible"); } catch (x) {} if (kb) setHold("focus", true); });
      root.addEventListener("focusout", function (e) { if (!root.contains(e.relatedTarget)) setHold("focus", false); });
      root.addEventListener("touchstart", function () { setHold("touch", true); }, { passive: true });
      root.addEventListener("touchend", function () { setHold("touch", false); });
      root.addEventListener("touchcancel", function () { setHold("touch", false); });
      document.addEventListener("visibilitychange", function () { setHold("tab", document.hidden); });
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { setHold("view", es[0].intersectionRatio < 0.35); }, { threshold: [0, 0.35] }).observe(root);
    }
    root.addEventListener("click", function (e) {
      var d = e.target.closest("[data-dot]"), n = e.target.closest("[data-hero-go]"), pb = e.target.closest("[data-hero-play]");
      var r = root.getBoundingClientRect(), at = [e.clientX - r.left, e.clientY - r.top];
      if (pb) {
        stopped = !stopped;
        root.classList.toggle("is-stopped", stopped);
        pb.setAttribute("aria-label", stopped ? "Cho banner tự chuyển tiếp" : "Tạm dừng banner tự chuyển");
        tick();
      }
      if (d) go(+d.dataset.dot, at);
      if (n) go(cur + (+n.dataset.heroGo), at);
    });
    var x0 = null, y0 = null;
    track.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    track.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      var r = root.getBoundingClientRect();
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1), [e.changedTouches[0].clientX - r.left, e.changedTouches[0].clientY - r.top]);
      x0 = null;
    });
    paint();
    return { add: function (html) { track.insertAdjacentHTML("beforeend", html); paint(); } };
  }

  // Chữ lớn của một dòng: bỏ tên hãng lặp lại, VD "Jordan 1 Low" -> "1 Low", "Giày tennis" giữ nguyên
  function lineWord(brand, line) { return line.replace(new RegExp("^" + brand + "\\s+", "i"), ""); }
  // Mỗi hãng: dòng có tên riêng (không tính "Giày tennis", "các dòng khác") có nhiều mẫu sẵn nhất; xếp hãng nhiều mẫu trước
  function topLines(brands) {
    return brands.map(function (b) {
      var l = lineList(b.name).filter(function (x) { return x.name !== OTHER_LINE && !/^Giày /.test(x.name); })
        .sort(function (a, c) { return c.count - a.count; })[0];
      if (!l) return null;
      var list = IN_STOCK.filter(function (p) { return p.brand === b.name && p.line === l.name; });
      return { brand: b.name, line: l.name, count: l.count, best: bestOf(list),
        from: Math.min.apply(null, list.map(function (p) { return p.minPrice || 1e9; })) };
    }).filter(Boolean).sort(function (a, c) { return c.count - a.count; });
  }
  // Mẫu cho chùm banner đầu: chủ shop tự chọn bằng SHOP.heroPicks (mã sản phẩm) trong data/shop.js;
  // để trống thì giữa là mẫu có ảnh thật đẹp nhất, xung quanh là mẫu tiêu biểu của 4 hãng khác.
  function heroPicks(photos, tops) {
    var own = (SHOP.heroPicks || []).map(findProduct).filter(function (p) { return p && p.inStock; });
    if (own.length) return own.slice(0, 5);
    var center = photos[0] || (tops[0] && tops[0].best);
    if (!center) return [];
    return [center].concat(tops.filter(function (t) { return t.brand !== center.brand; }).slice(0, 4).map(function (t) { return t.best; }));
  }
  function heroCard(p, i) {
    var body;
    if (hasPhoto(p)) {
      body = media(p, { eager: i === 0 });
    } else {
      // Mẫu chưa có ảnh: thẻ chữ, không giả ảnh
      var word = p.line !== OTHER_LINE ? lineWord(p.brand, p.line) : p.name.replace(new RegExp("^" + p.brand + "\\s+", "i"), "");
      body = '<span class="hero__type">' + brandLogo(p.brand, "hero__type-logo", "hero__type-word") +
        '<b class="' + (word.length > 7 ? "is-long" : "") + '">' + esc(word) + "</b>" +
        "<small>" + esc(p.name) + "</small></span>";
    }
    return '<a class="hero__card hero__card--' + i + (hasPhoto(p) ? "" : " hero__card--type") + '" href="' + productUrl(p) + '" aria-label="' + esc(fullName(p)) + '">' + body + "</a>";
  }

  // Trộn đều các hãng: lần lượt mỗi hãng một mẫu (hãng nhiều mẫu trước), trong hãng lấy mẫu nhiều size nhất,
  // mỗi lượt khác dòng giày — không ưu tiên mẫu đã có ảnh (chủ shop sẽ bổ sung ảnh sau)
  function mixBrands(brands, n) {
    var queues = brands.slice().sort(function (a, b) { return b.count - a.count; }).map(function (b) {
      var list = IN_STOCK.filter(function (p) { return p.brand === b.name; })
        .sort(function (x, y) { return (y.sizes.length - x.sizes.length) || (x.order - y.order); });
      var seen = {}, first = [], rest = []; // mẫu đầu tiên của mỗi dòng trước, để không lặp một dòng
      list.forEach(function (p) { (seen[p.line] ? rest : first).push(p); seen[p.line] = 1; });
      return first.concat(rest);
    });
    var out = [];
    for (var r = 0; out.length < n && queues.some(function (q) { return q[r]; }); r++)
      queues.forEach(function (q) { if (q[r] && out.length < n) out.push(q[r]); });
    return out;
  }

  // Nhóm dòng giày có từ 3 mẫu có ảnh trở lên, xếp dòng nhiều mẫu trước và xen kẽ hãng (không 2 nhóm cùng hãng liền nhau)
  function photoLines(photos) {
    var by = {};
    photos.forEach(function (p) { if (p.line !== OTHER_LINE) { var k = p.brand + "|" + p.line; (by[k] = by[k] || []).push(p); } });
    var list = Object.keys(by).filter(function (k) { return by[k].length >= 3; }).sort(function (a, b) { return by[b].length - by[a].length; })
      .map(function (k) { return { brand: k.split("|")[0], line: k.split("|")[1], items: by[k] }; }).slice(0, 10);
    var out = [];
    while (list.length) {
      var i = 0;
      while (i < list.length && out.length && list[i].brand === out[out.length - 1].brand) i++;
      out.push(list.splice(i < list.length ? i : 0, 1)[0]);
    }
    return out;
  }
  function lineSlideInner(g) {
    var inLine = IN_STOCK.filter(function (p) { return p.brand === g.brand && p.line === g.line; });
    var sz = {};
    inLine.forEach(function (p) { p.sizes.forEach(function (s) { sz[s.s] = 1; }); });
    var szs = Object.keys(sz).sort(function (a, b) { return sizeNum(a) - sizeNum(b); });
    var word = lineWord(g.brand, g.line);
    return "<div>" +
      '<h2 class="hero__title"><span>' + esc(g.brand) + "</span><span>" + esc(word) + "</span></h2>" +
      '<p class="hero__lead">' + esc(lineTitle(g.brand, g.line)) + " đang có sẵn tại shop" + (szs.length > 1 ? ", size từ " + esc(szs[0]) + " đến " + esc(szs[szs.length - 1]) : "") + ". Nhắn shop để được tư vấn size theo form.</p>" +
      '<div class="hero__cta"><a class="btn btn--light" href="' + lineUrl(g.brand, g.line) + '">Xem dòng ' + esc(word) + '</a><a class="btn btn--line-light" href="' + brandUrl(g.brand) + '">Tất cả ' + esc(g.brand) + "</a></div></div>" +
      '<div class="hero__art"><div class="hero__stack">' + g.items.slice(0, 3).map(function (p) { return '<a href="' + productUrl(p) + '" aria-label="' + esc(fullName(p)) + '">' + media(p) + "</a>"; }).join("") + "</div></div>";
  }
  // Chùm mẫu ở banner đầu: cứ 2,6 giây các thẻ đổi chỗ theo vòng (giữa → phải → dưới → trái → giữa),
  // thẻ sắp vào giữa được thay bằng mẫu khác (lần lượt các hãng). Dừng khi banner tạm dừng / không xem slide này.
  function fanMotion(fan, pool) {
    if (REDUCED || !fan) return;
    var cards = $all(".hero__card", fan);
    if (cards.length < 3) return;
    var cycle = [0, 2, 4, 3, 1].filter(function (n) { return n < cards.length; });
    var pos = cards.map(function (c, i) { return i; });
    var shown = {}, k = 0;
    cards.forEach(function (c) { shown[c.getAttribute("href")] = 1; });
    pool = pool.filter(function (p) { return !shown[productUrl(p)]; });
    function swap(card) {
      if (!pool.length) return;
      var p = pool[k++ % pool.length];
      card.classList.add("is-swap");
      setTimeout(function () {
        card.setAttribute("href", productUrl(p)); card.setAttribute("aria-label", fullName(p));
        card.classList.remove("hero__card--type");
        card.innerHTML = media(p, { eager: true });
        card.classList.remove("is-swap");
      }, 450);
    }
    setInterval(function () {
      var slide = fan.closest(".hero__slide"), root = fan.closest(".hero");
      if (!slide.classList.contains("is-active") || root.classList.contains("is-paused") || document.hidden) return;
      cards.forEach(function (c, i) {
        var np = cycle[(cycle.indexOf(pos[i]) + 1) % cycle.length];
        c.classList.remove("hero__card--" + pos[i]); c.classList.add("hero__card--" + np);
        if (np === cycle[cycle.length - 1]) swap(c); // thẻ vào vị trí chờ (sắp vào giữa) đổi mẫu mới
        pos[i] = np;
      });
    }, 2600);
  }

  // "Hàng sẵn, mua ngay": mỗi ô cứ 3 giây đổi sang một mẫu khác cùng hãng (chủ shop yêu cầu 17/10), các ô đổi lần lượt
  // trái → phải. Đứng yên khi rê chuột / chạm / dùng bàn phím trong khối, khi vừa vuốt dãy thẻ, khi khối khuất màn hình,
  // khi máy bật "giảm chuyển động". Ảnh mẫu mới tải xong mới đổi, không hiện ô trống.
  function picksMotion(sec) {
    var track = sec && $("[data-rail-track]", sec);
    if (REDUCED || !track) return;
    var cards = $all(".card", track);
    if (!cards.length) return;
    var hold = { hover: false, focus: false, until: 0, off: false };
    function held() { return hold.hover || hold.focus || hold.off || document.hidden || Date.now() < hold.until; }
    function wait(ms) { hold.until = Math.max(hold.until, Date.now() + ms); }
    sec.addEventListener("mouseenter", function () { hold.hover = true; });
    sec.addEventListener("mouseleave", function () { hold.hover = false; });
    sec.addEventListener("focusin", function () { hold.focus = true; });
    sec.addEventListener("focusout", function (e) { if (!sec.contains(e.relatedTarget)) hold.focus = false; });
    sec.addEventListener("touchstart", function () { wait(6000); }, { passive: true });
    track.addEventListener("scroll", function () { wait(3000); }, { passive: true });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { hold.off = !es[0].isIntersecting; }).observe(sec);

    var idOf = function (c) { var a = $(".card__name a", c); return a ? a.getAttribute("href") : ""; };
    var pools = {}, next = {};
    function pool(brand) {
      if (!pools[brand]) {
        var all = IN_STOCK.filter(function (p) { return p.brand === brand; });
        var ph = all.filter(hasPhoto);
        pools[brand] = (ph.length > 1 ? ph : all).slice().sort(function () { return Math.random() - 0.5; });
        next[brand] = 0;
      }
      return pools[brand];
    }
    var brandOf = cards.map(function (c) { var p = BY_ID[decodeURIComponent((idOf(c).split("id=")[1] || ""))]; return p ? p.brand : ""; });
    function pick(brand) {
      var list = pool(brand), shown = {};
      $all(".card", track).forEach(function (c) { shown[idOf(c)] = 1; });
      for (var t = 0; t < list.length; t++) {
        var p = list[next[brand]++ % list.length];
        if (!shown[productUrl(p)]) return p;
      }
      return null;
    }
    function visible(c) {
      var r = c.getBoundingClientRect(), tr = track.getBoundingClientRect();
      return r.right > tr.left + 4 && r.left < tr.right - 4;
    }
    function swap(i) {
      var old = cards[i], p = brandOf[i] && pick(brandOf[i]);
      if (!p || held() || !visible(old)) return;
      var src = (shotsOf(p) || [])[0];
      var go = function () {
        if (held()) return;
        old.classList.add("is-swap");
        setTimeout(function () {
          var box = document.createElement("div");
          box.innerHTML = card(p);
          var neu = box.firstChild;
          neu.classList.add("is-swap");
          old.replaceWith(neu);
          cards[i] = neu;
          requestAnimationFrame(function () { requestAnimationFrame(function () { neu.classList.remove("is-swap"); }); });
        }, 280);
      };
      if (!src) return go();
      var im = new Image();
      im.onload = go;
      im.src = src;
    }
    setInterval(function () {
      if (held()) return;
      cards.forEach(function (c, i) { setTimeout(function () { swap(i); }, i * 140); });
    }, 3000);
  }

  // Dòng nhỏ dưới tên hãng: số mẫu làm tròn xuống, không ghi số lẻ (338 -> "Hơn 300 mẫu có sẵn", 58 -> "Hơn 50", 16 -> "Hơn 10")
  function stockLine(n) {
    var st = n >= 100 ? 100 : n >= 50 ? 50 : 10;
    if (n < 10) return "Có sẵn vài mẫu";
    var r = Math.floor(n / st) * st;
    return (r === n ? "" : "Hơn ") + r + " mẫu có sẵn";
  }
  function annReps(msgs) { return Math.max(2, Math.ceil(3000 / (msgs.join("").length * 7.5 + msgs.length * 70))); }

  function initHome() {
    var brands = brandList();
    // Google: thông tin cửa hàng + ô tìm kiếm của web
    var phone = String(SHOP.phone || "").replace(/\D/g, "");
    var store = {
      "@context": "https://schema.org", "@type": "OnlineStore", name: SHOP.name, url: absUrl("./"),
      logo: absUrl("images/brand/slife-logo-square-1200.jpg"),
      sameAs: [SHOP.facebook, SHOP.instagramSneaker || SHOP.instagram, SHOP.tiktok].filter(Boolean),
    };
    if (phone) store.telephone = "+84" + phone.replace(/^0/, "");
    if (SHOP.email) store.email = SHOP.email;
    jsonLd(store);
    jsonLd({ "@context": "https://schema.org", "@type": "WebSite", name: SHOP.name, url: absUrl("./"),
      potentialAction: { "@type": "SearchAction", target: absUrl("shop.html") + "?q={search_term_string}", "query-input": "required name=search_term_string" } });
    var photos = IN_STOCK.filter(hasPhoto).sort(rank);

    // Hero: 5 slide — chùm mẫu nổi bật nhiều hãng · tường logo các hãng · top dòng giày · dòng có nhiều ảnh thật · hỏi size
    var heroEl = $("[data-hero]");
    if (heroEl) {
      var tops = topLines(brands);
      var slides = [
        '<div class="hero__slide hero__slide--grad"><div class="container hero__in"><div>' +
        '<div class="hero__kicker hero__kicker--logo"><img src="images/brand/slife-full-white.svg" alt="S&amp;LIFE Since 2021" width="43" height="64"><span>S&amp;LIFE Sneaker<br>Giày chính hãng · Since 2021</span></div>' +
        '<h2 class="hero__title"><span>Only</span><span>Authentic</span></h2>' +
        '<p class="hero__lead">Giày chính hãng, có sẵn size. Mỗi đôi có mã sản phẩm khớp tem hộp — tra trên trang chủ của hãng ra đúng mẫu, đúng màu.</p>' +
        '<div class="hero__cta"><a class="btn btn--light btn--run" href="shop.html"><span>Khám phá giày sẵn size</span></a><a class="btn btn--line-light" href="size-guide.html">Hướng dẫn chọn size</a></div></div>' +
        // Chùm mẫu nổi bật của nhiều hãng: mẫu có ảnh thật hiện ảnh, mẫu chưa có ảnh hiện thẻ chữ (logo hãng, tên dòng, giá) — không vẽ giày giả
        '<div class="hero__art"><div class="hero__fan">' + heroPicks(photos, tops).map(heroCard).join("") + "</div></div></div></div>",

        // Tường logo: mỗi hãng một ô màu, ô lớn cho hãng nhiều mẫu nhất
        '<div class="hero__slide hero__slide--bento hero__slide--light"><div class="container hero__in"><div>' +
        '<div class="hero__kicker">Chính hãng · ' + brands.length + ' thương hiệu</div>' +
        '<h2 class="hero__title"><span>Chọn hãng</span><span>bạn thích</span></h2>' +
        '<p class="hero__lead">Giày sẵn size từ ' + esc(brands.slice().sort(function (a, b) { return b.count - a.count; }).slice(0, 4).map(function (b) { return b.name; }).join(", ")) + "… Bấm logo để xem đúng hãng.</p>" +
        '<div class="hero__cta"><a class="btn btn--grad" href="shop.html">Xem tất cả hàng sẵn</a></div></div>' +
        '<div class="hero__art"><div class="bento">' + brands.slice().sort(function (a, b) { return b.count - a.count; }).map(function (b, i) {
          return '<a class="bento__tile bento__tile--' + i + '" href="' + brandUrl(b.name) + '" aria-label="' + esc(b.name) + '">' + brandLogo(b.name, "bento__logo", "bento__word") +
            (i ? "" : '<small><span class="bento__name">' + esc(b.name) + "</span></small>") + "</a>";
        }).join("") + "</div></div></div></div>",
      ];
      // Bảng xếp hạng: 5 dòng có nhiều mẫu sẵn nhất, mỗi hãng một dòng (đếm từ bảng hàng, không bịa "bán chạy")
      if (tops.length >= 3) {
        slides.push(
          '<div class="hero__slide hero__slide--index"><div class="container hero__in"><div>' +
          '<div class="hero__kicker">Xếp theo số mẫu đang sẵn size</div>' +
          '<h2 class="hero__title"><span>Top ' + Math.min(5, tops.length) + "</span><span>dòng giày</span></h2>" +
          '<p class="hero__lead">Mỗi hãng một dòng có nhiều mẫu nhất tại shop lúc này. Bấm để xem đủ màu, đủ size.</p>' +
          '<div class="hero__cta"><a class="btn btn--light" href="shop.html">Xem hàng sẵn</a></div></div>' +
          '<div class="hero__art"><ol class="lineup">' + tops.slice(0, 5).map(function (t, i) {
            return '<li><a href="' + lineUrl(t.brand, t.line) + '"><span class="lineup__n">0' + (i + 1) + "</span>" + brandLogo(t.brand, "lineup__logo", "lineup__word") +
              '<span class="lineup__name"><b>' + esc(lineWord(t.brand, t.line)) + "</b><small>" + esc(t.brand) + "</small></span>" + I.arrow + "</a></li>";
          }).join("") + "</ol></div></div></div>"
        );
      }
      // Dòng giày có ảnh: mỗi lần slide hiện ra là một nhóm (dòng giày) khác, xen kẽ các hãng
      var lineGroups = photoLines(photos);
      if (lineGroups.length) {
        slides.push('<div class="hero__slide hero__slide--ink" data-line-slide><div class="container hero__in">' + lineSlideInner(lineGroups[0]) + "</div></div>");
      }
      slides.push(
        '<div class="hero__slide hero__slide--ink hero__slide--ask"><div class="container hero__in"><div>' +
        '<div class="hero__kicker">Tư vấn trước khi chốt</div>' +
        '<h2 class="hero__title"><span>Hỏi size</span><span>trước khi mua</span></h2>' +
        '<p class="hero__lead">Nhắn Facebook số cm chân và đôi bạn đang đi vừa nhất — shop tư vấn theo form từng dòng, gửi ảnh chụp thật trước khi giao.</p>' +
        '<div class="hero__cta">' + fbLink("Nhắn Facebook cho shop", "btn--light") + '<a class="btn btn--line-light" href="policy.html#dat-hang">Cách mua hàng</a></div></div>' +
        '<div class="hero__art"><img class="hero__mark" src="images/brand/slife-full-white.svg" alt="S&amp;LIFE Since 2021" width="340" height="507"></div>' +
        "</div></div>"
      );
      var h = hero(heroEl, slides);
      var lineIdx = 0;
      heroEl.addEventListener("hero:show", function (e) {
        if (!e.target.hasAttribute("data-line-slide") || lineGroups.length < 2) return;
        lineIdx = (lineIdx + 1) % lineGroups.length;
        $(".hero__in", e.target).innerHTML = lineSlideInner(lineGroups[lineIdx]);
      });
      fanMotion($(".hero__fan", heroEl), (SHOP.heroPicks || []).length ? [] : mixBrands(brands, 60).filter(hasPhoto));
      // Banner ảnh shop tự tải lên: images/banners/banner-1.jpg … thêm vào cuối hero
      (SITE_IMAGES ? Promise.resolve(listedImages("banners", /^banner-\d+\.(jpe?g|png|webp)$/i).slice(0, 6)) : findSeries("images/banners/banner-", 1, 6, ["jpg", "webp"])).then(function (urls) {
        urls.forEach(function (u, i) {
          h.add('<div class="hero__slide hero__slide--img"><img src="' + esc(u) + '" alt="Banner S&amp;LIFE ' + (i + 1) + '" loading="lazy"><div class="container hero__in"><div><div class="hero__cta"><a class="btn btn--light" href="shop.html">Xem hàng sẵn</a></div></div></div></div>');
        });
      });
    }

    // Dải logo các hãng chạy liên tục dưới banner (rê chuột / dùng bàn phím thì dừng). Mỗi nửa dải lặp đủ dài để nối liền.
    var runEl = $("[data-logo-run]");
    if (runEl && brands.length) {
      var runItem = function (b, hide) {
        return '<a class="logo-run__item" href="' + brandUrl(b.name) + '"' + (hide ? ' tabindex="-1" aria-hidden="true"' : ' aria-label="' + esc(b.name) + '"') + ">" +
          brandLogo(b.name, "logo-run__logo", "logo-run__word") + "</a>";
      };
      var reps = Math.max(1, Math.ceil(16 / brands.length)), half = [];
      for (var k = 0; k < reps; k++) brands.forEach(function (b) { half.push([b, k > 0]); });
      runEl.innerHTML = '<div class="logo-run__track">' + [0, 1].map(function (copy) {
        return '<div class="logo-run__set"' + (copy ? ' aria-hidden="true"' : "") + ">" + half.map(function (x) { return runItem(x[0], copy || x[1]); }).join("") + "</div>";
      }).join("") + "</div>";
    }

    // Hàng sẵn, mua ngay — ngay sau hero
    var picks = $("[data-picks]");
    if (picks) {
      picks.innerHTML = rail("Hàng sẵn, mua ngay", mixBrands(brands, 12), "shop.html", "Xem tất cả giày sẵn size", "Còn size tại shop · mẫu tiêu biểu của từng hãng");
      picksMotion(picks);
      // Hàng mới về (từ 4 mẫu): ngay dưới "Hàng sẵn, mua ngay" để khách quay lại thấy mẫu mới
      if (NEW_LIST.length >= 4) {
        var fresh = document.createElement("div");
        fresh.setAttribute("data-fresh", "");
        fresh.innerHTML = rail("Hàng mới về", NEW_LIST.slice(0, 12), "shop.html?moi=1", "Xem tất cả hàng mới về", "Mẫu lên web trong " + NEW_DAYS + " ngày qua");
        picks.parentNode.insertBefore(fresh, picks.nextSibling);
      }
      // Quần áo (bán thêm từ 27/10): một dãy riêng dưới các khối giày đầu trang
      if (CLOTHES.length >= 4) {
        var ao = document.createElement("div");
        ao.setAttribute("data-ao", "");
        ao.innerHTML = rail("Quần áo có sẵn", CLOTHES.slice().sort(rank).slice(0, 12), AO_URL, "Xem tất cả quần áo", "Áo khoác, áo thun, polo, set tracksuit chính hãng");
        var after = $("[data-fresh]") || picks;
        after.parentNode.insertBefore(ao, after.nextSibling);
      }
      // Hàng order: một dãy riêng, sau các khối hàng sẵn đầu trang
      if (ORDER_LIST.length >= 4) {
        var od = document.createElement("div");
        od.setAttribute("data-order-rail", "");
        od.innerHTML = rail("Mẫu shop nhận order", ORDER_LIST.slice().sort(rank).slice(0, 12), ORDER_URL, "Xem tất cả mẫu order", "Về sau khoảng " + ORDER_DAYS + " ngày, shop báo giá qua Facebook");
        var prev = $("[data-ao]") || $("[data-fresh]") || picks;
        prev.parentNode.insertBefore(od, prev.nextSibling);
      }
    }

    var perksEl = $("[data-perks]");
    if (perksEl) {
      perksEl.innerHTML = [
        [I.shield, "Chính hãng", "Mã sản phẩm khớp tem hộp, tra được trên trang chủ hãng"],
        [I.ruler, "Tư vấn size", "Theo form từng dòng, trước khi chốt đơn"],
        [I.camera, "Ảnh thật", "Shop gửi ảnh chụp đôi giày trước khi giao"],
        [I.swap, "Đổi size " + SHOP.returnDays + " ngày", "Còn nguyên hộp, tem, chưa đi ngoài trời"],
      ].map(function (x) { return '<div class="perk"><span class="perk__ic">' + x[0] + "</span><b>" + x[1] + "</b><span>" + x[2] + "</span></div>"; }).join("");
    }

    var brandEl = $("[data-brands]");
    if (brandEl) {
      // Hãng có logo hoặc từ 10 mẫu hiện sẵn; hãng chỉ vài mẫu gom sau nút "Xem thêm hãng khác"
      // (02/12, soát impeccable: 25 ô hãng xếp dài gần 3 màn hình điện thoại, hơn nửa là hãng "có sẵn vài mẫu")
      var isMain = function (b) { return b.count >= 10 || BRAND_LOGOS.indexOf(slug(b.name)) >= 0; };
      var extra = brands.filter(function (b) { return !isMain(b); });
      if (extra.length < 3) extra = [];
      brandEl.innerHTML = brands.filter(function (b) { return extra.indexOf(b) < 0; }).concat(extra).map(function (b) {
        var long = b.name.length > 11 ? " brand-tile__word--long" : ""; // tên dài (Maison Mihara Yasuhiro) từng tràn khỏi ô
        return '<a class="brand-tile" href="' + brandUrl(b.name) + '"' + (extra.indexOf(b) >= 0 ? " hidden data-brand-extra" : "") + ">" + brandLogo(b.name, "brand-tile__logo", "brand-tile__word" + long) +
          '<span class="brand-tile__meta"><b>' + esc(b.name) + "</b><small>" + stockLine(b.count) + "</small></span></a>";
      }).join("") +
        '<a class="brand-tile brand-tile--all" href="shop.html"><span class="brand-tile__word" aria-hidden="true">TẤT CẢ</span><span class="brand-tile__meta"><b>Mọi đôi đang chờ bạn</b><small>Xem hết giày sẵn size</small></span></a>';
      if (extra.length) {
        brandEl.insertAdjacentHTML("afterend", '<div class="sec__foot"><button type="button" class="sec__link" data-brands-more aria-expanded="false">Xem thêm hãng khác' + I.down + "</button></div>");
        var moreBtn = brandEl.parentNode.querySelector("[data-brands-more]");
        moreBtn.addEventListener("click", function () {
          var first = null;
          $all("[data-brand-extra]", brandEl).forEach(function (el) { el.hidden = false; first = first || el; });
          moreBtn.parentNode.remove();
          if (first) first.focus(); // bàn phím / trình đọc màn hình đi tiếp từ hãng vừa hiện
        });
      }
    }
    var needsEl = $("[data-needs]");
    if (needsEl) needsEl.innerHTML = needsList().map(function (x) { return '<a class="need need--' + x.tone + '" href="' + x.href + '"><b>' + esc(x.label) + "</b><span>" + esc(x.sub) + "</span></a>"; }).join("");

    // Dòng giày nổi bật: ô lớn
    var linesEl = $("[data-lines]");
    if (linesEl) {
      var all = [];
      brands.forEach(function (b) {
        lineList(b.name).forEach(function (l) {
          if (l.name === OTHER_LINE || l.count < 3) return;
          var list = IN_STOCK.filter(function (y) { return y.brand === b.name && y.line === l.name; });
          all.push({ brand: b.name, line: l.name, count: l.count, list: list, photos: list.filter(hasPhoto).length });
        });
      });
      all.sort(function (a, b) { return (b.photos > 0) - (a.photos > 0) || b.count - a.count; });
      linesEl.innerHTML = all.slice(0, 5).map(function (x) {
        var p = bestOf(x.list), title = lineTitle(x.brand, x.line);
        // Chữ lớn trong ô: bỏ tên hãng lặp lại, VD "Jordan 1 Low" -> "1 Low"
        var word = x.line.replace(/^Giày /, "").replace(new RegExp("^" + x.brand + "\\s+", "i"), "");
        if (hasPhoto(p)) {
          return '<a class="line-card" href="' + lineUrl(x.brand, x.line) + '">' + media(p) +
            '<span class="line-card__txt"><b>' + esc(title) + "</b></span></a>";
        }
        // Chưa có ảnh thật: chỉ ghi tên dòng một lần (tên hãng nhỏ phía trên), không lặp nhãn ở đáy
        return '<a class="line-card line-card--text" href="' + lineUrl(x.brand, x.line) + '" aria-label="' + esc(title) + '">' +
          '<span class="line-card__plain"><small>' + esc(x.brand) + '</small><b class="' + (word.length > 9 ? "is-long" : word.length > 5 ? "is-mid" : "") + '">' + esc(word) + "</b></span></a>";
      }).join("");
    }

    // Khối tư vấn size: trả lời nỗi lo lớn nhất của khách (size, form)
    var consult = $("[data-consult]");
    if (consult) {
      consult.innerHTML = '<div class="consult__text"><h2>Chưa chắc size?</h2>' +
        "<p>Mỗi dòng giày có form khác nhau: Mexico 66 hẹp và ngắn, Samba thân hẹp, 204L thoải mái. Trên từng mẫu đã có lưu ý form và bảng size; cần chắc hơn, nhắn shop.</p>" +
        '<ol class="consult__steps"><li><b>Đo chân</b>Đứng trên tờ A4, đo từ gót tới ngón dài nhất (cm).</li><li><b>Nhắn shop</b>Gửi số cm và tên đôi bạn đang đi vừa nhất.</li><li><b>Chốt size</b>Shop tư vấn size theo form của mẫu bạn chọn.</li></ol>' +
        '<div class="consult__cta">' + fbLink("Hỏi size qua Facebook", "btn--grad") + '<a class="btn btn--ghost" href="size-guide.html">Hướng dẫn chọn size</a></div></div>' +
        '<div class="consult__notes"><h3>Lưu ý form thường gặp</h3><ul>' +
        FIT_NOTES.slice(0, 6).map(function (f) { return "<li><b>" + esc(f.line) + "</b><span>" + esc(f.advice) + "</span></li>"; }).join("") + "</ul></div>";
    }

    // Theo thương hiệu: tab chọn hãng + băng sản phẩm
    var byBrand = $("[data-by-brand]");
    if (byBrand) {
      var tabBrands = brands.filter(function (b) { return b.count >= 4; });
      var tabs = $(".tabs-row", byBrand), body = $("[data-by-brand-body]", byBrand);
      tabs.innerHTML = tabBrands.map(function (b, i) {
        return '<button type="button" class="chip' + (i ? "" : " is-active") + '" role="tab" aria-selected="' + !i + '" data-tab-brand="' + esc(b.name) + '">' + esc(b.name) + "</button>";
      }).join("");
      function showBrand(name) {
        var list = IN_STOCK.filter(function (p) { return p.brand === name; }).sort(rank).slice(0, 12);
        body.innerHTML = railBody(list) + '<div class="sec__foot"><a class="sec__link" href="' + brandUrl(name) + '">Xem tất cả giày ' + esc(name) + I.arrow + "</a></div>";
        bindRails(body);
      }
      tabs.addEventListener("click", function (e) {
        var b = e.target.closest("[data-tab-brand]");
        if (!b) return;
        $all("[data-tab-brand]", tabs).forEach(function (x) { x.classList.toggle("is-active", x === b); x.setAttribute("aria-selected", x === b); });
        showBrand(b.dataset.tabBrand);
      });
      if (tabBrands.length) showBrand(tabBrands[0].name);
    }

    // Ảnh khách thật: images/khach-hang/1.jpg, 2.jpg…
    var moments = $("[data-moments]");
    if (moments) {
      (SITE_IMAGES ? Promise.resolve(listedImages("khach-hang", /^\d+\.(jpe?g|png|webp)$/i).slice(0, 24)) : findSeries("images/khach-hang/", 1, 24, ["jpg", "webp"])).then(function (urls) {
        if (!urls.length) return;
        moments.hidden = false;
        $(".moments", moments).innerHTML = urls.map(function (u) {
          return '<figure class="polaroid"><img src="' + esc(u) + '" alt="Khách hàng của ' + esc(SHOP.name) + '" loading="lazy"></figure>';
        }).join("");
      });
    }

    var faq = $("[data-faq]");
    if (faq) faq.innerHTML = (SHOP.faq || []).map(function (x) {
      return "<details><summary>" + esc(x[0]) + '<i aria-hidden="true"></i></summary><div class="faq__a">' + esc(x[1]) + "</div></details>";
    }).join("");

    var follow = $("[data-follow]");
    if (follow) {
      var links = [
        [SHOP.facebookChat, I.fbc, "Facebook", "Tư vấn và chốt đơn"],
        SHOP.facebookOwner && SHOP.facebookOwner !== SHOP.facebookChat ? [SHOP.facebookOwner, I.fb, "Facebook", SHOP.facebookName || "Chủ shop"] : null,
        SHOP.instagram ? [SHOP.instagram, I.ig, "Instagram", handle(SHOP.instagram)] : null,
        SHOP.tiktok ? [SHOP.tiktok, I.tt, "TikTok", handle(SHOP.tiktok)] : null,
      ].filter(Boolean);
      follow.innerHTML = '<div class="container follow__in"><div><h2>Theo dõi S&amp;LIFE</h2>' +
        "<p>Hàng mới về và mẹo chọn size — shop đăng trên các kênh dưới đây.</p></div>" +
        '<div class="follow__links">' + links.map(function (l) {
          return '<a href="' + esc(l[0]) + '" target="_blank" rel="noopener"' + (l[0] === SHOP.facebookChat ? " data-fb" : "") + ">" + l[1] + "<span><b>" + l[2] + "</b><small>" + esc(l[3]) + "</small></span></a>";
        }).join("") + "</div></div>";
    }
    bindRails(document);
  }

  /* ---------- Trang danh mục: tất cả / hãng / dòng / tìm kiếm / yêu thích ---------- */
  function initShop() {
    var p = params();
    var brands = brandList();
    var brand = fromSlug(brands, p.get("brand") || "");
    brand = brand ? brand.name : null;
    var lines = brand ? lineList(brand) : [];
    var line = null;
    if (p.get("line")) {
      if (brand) { line = fromSlug(lines, p.get("line")); line = line ? line.name : null; }
      else {
        // Dòng chung nhiều hãng, VD giày tennis
        var ln = PRODUCTS.filter(function (x) { return slug(x.line) === p.get("line"); })[0];
        line = ln ? ln.line : null;
      }
    }
    var wishMode = WISH && p.get("wish") === "1";
    var newMode = !wishMode && p.get("moi") === "1";
    var aoMode = !wishMode && !newMode && p.get("loai") === "quan-ao"; // trang Quần áo
    var orderMode = !wishMode && !newMode && p.get("loai") === "order"; // trang Hàng order (mẫu shop nhận đặt về)
    if (aoMode || orderMode) { brand = null; line = null; }

    var state = {
      q: p.get("q") || "",
      brands: (p.get("brands") || "").split(",").filter(Boolean),
      sizes: sizesParam(p.get("size")),
      colors: (p.get("color") || "").split(",").filter(Boolean),
      genders: (p.get("gender") || "").split(",").filter(Boolean),
      min: +p.get("min") || 0,
      max: +p.get("max") || 0,
      sort: p.get("sort") || "default",
      lines: (p.get("lines") || "").split(",").filter(Boolean),
      showOut: false, // website chỉ hiện hàng sẵn
      page: Math.max(1, +p.get("page") || 1),
    };

    var title = wishMode ? "Yêu thích" : newMode ? "Hàng mới về" : aoMode ? "Quần áo chính hãng" : orderMode ? "Hàng order" : line ? lineTitle(brand, line) : brand ? "Giày " + brand : state.q ? "Kết quả cho “" + state.q + "”" : "Giày chính hãng";
    var titleEl = $("[data-title]");
    titleEl.innerHTML = brand && !line ? 'Giày <span class="grad-text">' + esc(brand) + "</span>" : esc(title);
    if (brand && !line) titleEl.insertAdjacentHTML("beforebegin", brandLogo(brand, "coll__brandlogo").replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"'));
    document.title = title + (brand || line ? " chính hãng, có sẵn" : orderMode ? " chính hãng" : "") + " — " + SHOP.name;
    if (orderMode) {
      titleEl.insertAdjacentHTML("afterend", '<p class="coll__sub">Mẫu shop đặt về theo yêu cầu, về sau khoảng ' + esc(ORDER_DAYS) + " ngày. Xem mẫu ở đây, rồi nhắn Facebook để shop báo giá, size đang có và mức cọc. " +
        '<a class="link" href="policy.html#order">Quy định hàng order</a></p>');
      setDesc("Giày chính hãng " + SHOP.name + " nhận order, về sau khoảng " + ORDER_DAYS + " ngày. Xem mẫu, rồi nhắn Facebook để shop báo giá và size.");
    }
    if (brand || line) {
      var tops = lineList(brand).filter(function (l) { return l.name !== OTHER_LINE; }).slice(0, 4).map(function (l) { return l.name; });
      setDesc(title + " chính hãng, có sẵn size tại " + SHOP.name + (tops.length && !line ? ": " + tops.join(", ") : "") + ". Xem size còn, giá và hỏi size qua Facebook.");
    }
    if (aoMode) setDesc("Quần áo chính hãng có sẵn size tại " + SHOP.name + ": áo khoác, áo thun, polo, set tracksuit… Xem size còn, giá và hỏi size qua Facebook.");
    if (newMode) setDesc("Giày chính hãng mới lên web tại " + SHOP.name + " trong " + NEW_DAYS + " ngày qua. Xem size còn, giá và hỏi size qua Facebook.");
    if (!wishMode && !state.q) setCanonical(aoMode ? AO_URL : orderMode ? ORDER_URL : newMode ? "shop.html?moi=1" : line ? lineUrl(brand, line) : brand ? brandUrl(brand) : "shop.html");
    var trail = [["Trang chủ", "index.html"], ["Hàng sẵn", brand || line || state.q || wishMode || newMode || aoMode || orderMode ? "shop.html" : ""]];
    if (orderMode) trail[1] = ["Hàng order", ""];
    if (newMode) trail.push(["Hàng mới về", ""]);
    if (aoMode) trail.push(["Quần áo", ""]);
    if (brand) trail.push(["Giày " + brand, line ? brandUrl(brand) : ""]);
    if (line) trail.push([line, ""]);
    if (state.q && !brand) trail.push(["Tìm kiếm", ""]);
    if (wishMode) trail.push(["Yêu thích", ""]);
    $("[data-crumbs]").innerHTML = crumbs(trail);

    // Banner hãng / dòng nếu shop có tải ảnh: images/banners/<hãng>.jpg hoặc <hãng>-<dòng>.jpg
    var bannerEl = $("[data-collection-banner]");
    if (bannerEl && brand) {
      var tries = line ? ["images/banners/" + slug(brand) + "-" + slug(line), "images/banners/" + slug(brand)] : ["images/banners/" + slug(brand)];
      (function next(i) {
        if (i >= tries.length) return;
        var name = tries[i].replace("images/banners/", "");
        (SITE_IMAGES ? Promise.resolve(listedImages("banners", new RegExp("^" + name + "\\.(jpe?g|png|webp)$", "i"))[0] || null) : findImage(tries[i], ["jpg", "webp"])).then(function (u) {
          if (!u) return next(i + 1);
          bannerEl.innerHTML = '<img src="' + esc(u) + '" alt="' + esc(title) + '">';
          bannerEl.hidden = false;
        });
      })(0);
    }

    // Hàng chip điều hướng: các hãng (trang tất cả) hoặc các dòng (trang hãng)
    var tilesEl = $("[data-tiles]");
    if (brand && lines.length > 1) {
      tilesEl.innerHTML = '<a class="chip' + (line ? "" : " is-active") + '" href="' + brandUrl(brand) + '">Tất cả</a>' +
        lines.map(function (l) { return '<a class="chip' + (l.name === line ? " is-active" : "") + '" href="' + lineUrl(brand, l.name) + '">' + esc(l.name) + "</a>"; }).join("");
    } else if (!brand && !line && !wishMode && !newMode && !aoMode && !orderMode) {
      tilesEl.innerHTML = '<a class="chip is-active" href="shop.html">Tất cả</a>' +
        brands.map(function (b) { return '<a class="chip" href="' + brandUrl(b.name) + '">' + esc(b.name) + "</a>"; }).join("");
    } else {
      tilesEl.hidden = true;
    }

    // Tập sản phẩm của trang
    var wishIds = wishes();
    // Trang chung / hãng / dòng: giày; Quần áo: quần áo; tìm kiếm, yêu thích, hàng mới về: cả hai
    // Hàng order: chỉ ở trang riêng, trong tìm kiếm và yêu thích; các trang hàng sẵn không trộn mẫu order
    var base = aoMode ? CLOTHES : orderMode ? ORDER_LIST : wishMode || (state.q && !brand) ? ALL_STOCK.concat(ORDER_LIST) : newMode ? ALL_STOCK : IN_STOCK;
    var pool = base.filter(function (x) {
      if (wishMode) return wishIds.indexOf(x.id) >= 0;
      if (newMode && !isNew(x)) return false;
      return (!brand || x.brand === brand) && (!line || x.line === line);
    });
    var sizeSet = {}, colorCount = {}, brandCount = {}, prices = [];
    pool.forEach(function (x) {
      sizesOf(x).forEach(function (s) { sizeSet[s.s] = 1; });
      if (x.inStock || x.isOrder) {
        x.colors.forEach(function (c) { colorCount[c] = (colorCount[c] || 0) + 1; });
        brandCount[x.brand] = (brandCount[x.brand] || 0) + 1;
        if (x.minPrice) prices.push(x.minPrice);
      }
    });
    var pMin = prices.length ? Math.floor(Math.min.apply(null, prices) / 100) * 100 : 0;
    var pMax = prices.length ? Math.ceil(Math.max.apply(null, prices) / 100) * 100 : 0;
    var sizeKeys = Object.keys(sizeSet).sort(function (a, b) { return sizeNum(a) - sizeNum(b); });
    var fEl = $("[data-filters]");
    function section(titleText, html, open) {
      return '<details class="filter"' + (open ? " open" : "") + "><summary>" + titleText + I.down + '</summary><div class="filter__body">' + html + "</div></details>";
    }
    var brandKeys = Object.keys(brandCount).sort(brandSort(brandCount));
    $(".filters__body", fEl).innerHTML =
      (!brand && brandKeys.length > 1 ? section("Thương hiệu", brandKeys.map(function (b) {
        return '<label class="check"><input type="checkbox" name="brand" value="' + esc(b) + '"> ' + esc(b) + " <small>" + brandCount[b] + "</small></label>";
      }).join(""), true) : "") +
      '<div data-lines-filter></div>' +
      (sizeKeys.length ? section(aoMode ? "Size" : "Size (EU)", '<div class="size-grid">' +
        sizeKeys.map(function (s) { return '<button type="button" class="size-btn" data-size="' + esc(s) + '" aria-pressed="false">' + esc(s) + "</button>"; }).join("") +
        '</div><p class="filter__note">' + (aoMode ? "Âu / Á: form size Âu hoặc châu Á (size Á nhỏ hơn khoảng một size). " : "40Y: size 40 bản GS. ") + "Chọn nhiều size được.</p>", true) : "") +
      (pMax > pMin ? section("Khoảng giá", '<div class="range" data-range><div class="range__track"></div><div class="range__fill" data-range-fill></div>' +
        '<input type="range" min="' + pMin + '" max="' + pMax + '" step="100" data-range-min aria-label="Giá thấp nhất">' +
        '<input type="range" min="' + pMin + '" max="' + pMax + '" step="100" data-range-max aria-label="Giá cao nhất"></div>' +
        '<div class="price-inputs"><label><input type="number" inputmode="numeric" step="100" min="0" data-price-min aria-label="Giá từ (nghìn đồng)"><span>k</span></label><span class="muted">–</span>' +
        '<label><input type="number" inputmode="numeric" step="100" min="0" data-price-max aria-label="Giá đến (nghìn đồng)"><span>k</span></label></div>' +
        '<div class="price-quick">' + PRICE_QUICK.map(function (r, i) { return '<button type="button" data-price-quick="' + i + '">' + r.label + "</button>"; }).join("") + "</div>", true) : "") +
      section("Dành cho", ["nam", "nu", "gs", "kid"].map(function (g) { return '<label class="check"><input type="checkbox" name="gender" value="' + g + '"> Code ' + GENDER_LABEL[g] + "</label>"; }).join("") +
        '<p class="filter__note">Mẫu không ghi code là unisex / size nam.</p>', false);

    // Lọc theo dòng giày: trong trang hãng, hoặc khi đã chọn 1–3 hãng
    var linesBox = $("[data-lines-filter]", fEl), linesKey = null;
    function lineOptions() {
      var bs = brand ? [brand] : state.brands.length && state.brands.length <= 3 ? state.brands : [];
      if (line) return [];
      var out = [];
      bs.forEach(function (b) {
        var ls = lineList(b);
        if (ls.length > 1) ls.forEach(function (l) { out.push({ key: b + "|" + l.name, label: (bs.length > 1 ? b + " · " : "") + l.name, n: l.count }); });
      });
      return out;
    }
    function renderLines() {
      var opts = lineOptions(), key = opts.map(function (o) { return o.key; }).join(",");
      // Bỏ các dòng không còn thuộc hãng đang chọn
      state.lines = state.lines.filter(function (k) { return key.split(",").indexOf(k) >= 0; });
      if (key === linesKey) return;
      linesKey = key;
      linesBox.innerHTML = opts.length ? section("Dòng giày", opts.map(function (o) {
        return '<label class="check"><input type="checkbox" name="line" value="' + esc(o.key) + '"' + (state.lines.indexOf(o.key) >= 0 ? " checked" : "") + "> " + esc(o.label) + " <small>" + o.n + "</small></label>";
      }).join(""), true) : "";
    }

    var rMin = $("[data-range-min]", fEl), rMax = $("[data-range-max]", fEl), iMin = $("[data-price-min]", fEl), iMax = $("[data-price-max]", fEl), fill = $("[data-range-fill]", fEl);
    function syncRange() {
      if (!rMin) return;
      var lo = state.min || pMin, hi = state.max || pMax;
      rMin.value = lo; rMax.value = hi; iMin.value = lo; iMax.value = hi;
      var span = pMax - pMin || 1;
      fill.style.left = ((lo - pMin) / span * 100) + "%";
      fill.style.right = ((pMax - hi) / span * 100) + "%";
    }
    function syncInputs() {
      $all('input[name="brand"]', fEl).forEach(function (i) { i.checked = state.brands.indexOf(i.value) >= 0; });
      $all('input[name="gender"]', fEl).forEach(function (i) { i.checked = state.genders.indexOf(i.value) >= 0; });
      $all('input[name="line"]', fEl).forEach(function (i) { i.checked = state.lines.indexOf(i.value) >= 0; });
      $all("[data-size]", fEl).forEach(function (b) { var on = state.sizes.indexOf(b.dataset.size) >= 0; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on); });
      syncRange();
    }
    function writeUrl() {
      var u = new URLSearchParams();
      if (wishMode) u.set("wish", "1");
      if (newMode) u.set("moi", "1");
      if (aoMode) u.set("loai", "quan-ao");
      if (orderMode) u.set("loai", "order");
      if (brand) u.set("brand", slug(brand));
      if (line) u.set("line", slug(line));
      if (state.q) u.set("q", state.q);
      if (state.brands.length) u.set("brands", state.brands.join(","));
      if (state.sizes.length) u.set("size", state.sizes.map(function (s) { return s.replace(",", "."); }).join(","));
      if (state.lines.length) u.set("lines", state.lines.join(","));
      if (state.genders.length) u.set("gender", state.genders.join(","));
      if (state.min) u.set("min", state.min);
      if (state.max) u.set("max", state.max);
      if (state.sort !== "default") u.set("sort", state.sort);
      if (state.page > 1) u.set("page", state.page);
      // Chỉ lọc theo hãng / dòng: giữ địa chỉ trang tĩnh của hãng / dòng đó
      var keys = []; u.forEach(function (v, k) { keys.push(k); });
      // (chỉ khi đang ở trang tĩnh — trang có <base>; shop.html?brand=… đổi sang thư mục khác sẽ lệch đường dẫn ảnh)
      var only = brand && $("base") && keys.every(function (k) { return k === "brand" || k === "line"; });
      var own = only ? (line ? lineUrl(brand, line) : brandUrl(brand)) : "";
      history.replaceState(null, "", new URL(own && own.indexOf("sp/loc/") === 0 ? own : "shop.html" + (u.toString() ? "?" + u : ""), document.baseURI).href);
    }
    function filtered() {
      var m = matcher(state.q);
      var list = pool.filter(function (x) {
        if (!state.showOut && !x.inStock && !x.isOrder) return false;
        if (state.brands.length && state.brands.indexOf(x.brand) < 0) return false;
        if (state.genders.length && state.genders.indexOf(x.gender) < 0) return false;
        if (state.lines.length && state.lines.indexOf(x.brand + "|" + x.line) < 0) return false;
        if (state.sizes.length && !sizesOf(x).some(function (s) { return state.sizes.indexOf(s.s) >= 0; })) return false;
        if (state.min && !(x.minPrice >= state.min)) return false;
        if (state.max && !(x.minPrice <= state.max)) return false;
        return m(x);
      });
      var cmp = {
        "name-asc": function (a, b) { return a.name.localeCompare(b.name); },
        "price-asc": function (a, b) { return (a.minPrice || 1e9) - (b.minPrice || 1e9); },
        "price-desc": function (a, b) { return (b.minPrice || 0) - (a.minPrice || 0); },
        "sizes": function (a, b) { return b.sizes.length - a.sizes.length; },
      }[state.sort];
      return list.sort(function (a, b) {
        if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
        return cmp ? cmp(a, b) : newMode ? byNewest(a, b) : rank(a, b);
      });
    }

    var gridEl = $("[data-grid]"), pagerEl = $("[data-pager]"), countEl = $("[data-count]"), chipsEl = $("[data-chips]"), sortEl = $("[data-sort]");
    sortEl.value = state.sort;
    if (sortEl.value !== state.sort) { state.sort = "default"; sortEl.value = "default"; }

    function pagesHtml(total) {
      var pages = Math.ceil(total / PAGE_SIZE);
      if (pages <= 1) return "";
      var cur = state.page, out = [], shown = {};
      [1, 2, cur - 1, cur, cur + 1, pages - 1, pages].forEach(function (n) { if (n >= 1 && n <= pages) shown[n] = 1; });
      var last = 0;
      if (cur > 1) out.push('<button data-page="' + (cur - 1) + '" aria-label="Trang trước">‹</button>');
      Object.keys(shown).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
        if (n - last > 1) out.push("<span>…</span>");
        out.push('<button data-page="' + n + '"' + (n === cur ? ' class="is-current" aria-current="page"' : "") + ' aria-label="Trang ' + n + '">' + n + "</button>");
        last = n;
      });
      if (cur < pages) out.push('<button data-page="' + (cur + 1) + '" aria-label="Trang sau">›</button>');
      return out.join("");
    }
    function activeChips() {
      var chips = [];
      state.brands.forEach(function (b) { chips.push(["brand", b, b]); });
      state.sizes.forEach(function (s) { chips.push(["size", s, "Size " + s]); });
      if (state.min || state.max) chips.push(["price", "", (state.min ? million(state.min) : "0") + " – " + (state.max ? million(state.max) : "…")]);
      state.lines.forEach(function (k) { chips.push(["line", k, k.split("|")[1] + (brand ? "" : " (" + k.split("|")[0] + ")")]); });
      state.genders.forEach(function (g) { chips.push(["gender", g, "Code " + GENDER_LABEL[g]]); });
      if (state.q && (brand || wishMode)) chips.push(["q", "", "“" + state.q + "”"]);
      return chips;
    }
    function chipHtml(c) { return '<button type="button" data-remove="' + c[0] + '" data-value="' + esc(c[1]) + '" aria-label="Bỏ lọc ' + esc(c[2]) + '">' + esc(c[2]) + I.close + "</button>"; }

    // Link + lời giới thiệu khi bấm "Chia sẻ": lọc theo hãng / dòng / một size thì dùng trang sp/loc/… (hiện tiêu đề, ảnh khi gửi);
    // lọc khác (nhiều size, giá, tìm kiếm…) dùng link đang xem, lời giới thiệu vẫn ghi rõ đang lọc gì
    function shareInfo(list) {
      var b = brand || (state.brands.length === 1 ? state.brands[0] : null), qBrand = null;
      if (!b && !state.brands.length && state.q) {
        qBrand = brands.filter(function (x) { return slug(x.name) === slug(state.q); })[0];
        if (qBrand) b = qBrand.name;
      }
      var l = line || (state.lines.length === 1 && state.lines[0].split("|")[0] === b ? state.lines[0].split("|")[1] : null);
      var what = wishMode ? "Giày yêu thích" : newMode ? "Hàng mới về" : aoMode ? "Quần áo" : orderMode ? "Giày nhận order" : l ? "Giày " + lineTitle(b, l) : b ? "Giày " + b : state.q ? "Giày “" + state.q + "”" : "Giày chính hãng";
      var bits = [what + (state.sizes.length ? " size " + state.sizes.join(" / ") : "")];
      if (state.genders.length) bits.push(state.genders.map(function (g) { return GENDER_LABEL[g]; }).join(", "));
      if (state.min || state.max) bits.push("giá " + (state.min ? million(state.min) : "0") + " – " + (state.max ? million(state.max) : "…"));
      var title = bits.join(" · ") + (orderMode ? "" : " có sẵn");
      var simple = !wishMode && !newMode && !aoMode && !orderMode && !state.genders.length && !state.min && !state.max && state.brands.length <= 1 &&
        state.lines.length <= (l ? 1 : 0) && state.sizes.length <= 1 && (!state.q || qBrand) && (!line || b) && l !== OTHER_LINE && list.length;
      var key = simple ? locKey(b, l, state.sizes[0]) : "";
      var cur = params();
      cur.delete("page");
      return { title: title, text: title + " tại " + SHOP.name + (orderMode ? " — bấm để xem mẫu:" : " — bấm để xem mẫu và chọn size:"), url: absUrl(key ? "sp/loc/" + key + ".html" : "shop.html" + (cur.toString() ? "?" + cur : "")) };
    }

    function render() {
      renderLines();
      var list = filtered();
      var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      if (state.page > pages) state.page = pages;
      var start = (state.page - 1) * PAGE_SIZE;
      var chips = activeChips();
      var nOrder = orderMode ? 0 : list.filter(function (x) { return x.isOrder; }).length; // tìm kiếm: mẫu order nằm sau mẫu có sẵn
      countEl.innerHTML = (list.length - nOrder) + ' mẫu<span class="count-line__more">' + (orderMode ? " nhận order" : " có sẵn" + (nOrder ? ", thêm " + nOrder + " mẫu order" : "")) + "</span>";
      if (list.length) {
        CARD_SIZE = state.sizes.length === 1 ? state.sizes[0] : null;
        gridEl.innerHTML = list.slice(start, start + PAGE_SIZE).map(card).join("");
        CARD_SIZE = null;
      } else if (newMode && !chips.length) {
        gridEl.innerHTML = '<div class="empty"><h2>Chưa có mẫu mới trong ' + NEW_DAYS + ' ngày qua</h2><p class="muted">Mẫu mới lên web sẽ hiện ở đây. Xem toàn bộ hàng đang có sẵn trong lúc chờ nhé.</p><div class="empty__actions"><a class="btn btn--grad" href="shop.html">Xem hàng sẵn</a></div></div>';
      } else if (orderMode && !chips.length) {
        gridEl.innerHTML = '<div class="empty"><h2>Danh sách mẫu order đang cập nhật</h2><p class="muted">Cần order mẫu nào, bạn gửi mã hoặc ảnh qua Facebook để shop báo giá và thời gian về.</p><div class="empty__actions">' + fbLink("Nhắn Facebook cho shop") + '<a class="btn btn--ghost" href="shop.html">Xem hàng sẵn</a></div></div>';
      } else if (wishMode && !chips.length) {
        gridEl.innerHTML = '<div class="empty"><h2>Chưa có mẫu yêu thích</h2><p class="muted">Bấm biểu tượng trái tim trên mẫu giày để lưu lại, xem lại sau ở đây (lưu trên trình duyệt này).</p><div class="empty__actions"><a class="btn btn--grad" href="shop.html">Xem hàng sẵn</a></div></div>';
      } else {
        gridEl.innerHTML = '<div class="empty"><h2>Chưa có mẫu phù hợp</h2>' +
          '<p class="muted">' + (chips.length ? "Thử bỏ bớt bộ lọc bên dưới." : "Thử gõ mã in trên tem hộp, hoặc tên ngắn hơn (VD: 204L, Samba).") + (orderMode ? "" : " Chưa thấy mẫu bạn cần ở hàng sẵn" + (ORDER_LIST.length ? ' hay <a class="link" href="' + ORDER_URL + '">hàng order</a>' : "") + "? Nhắn Facebook để shop tư vấn.") + "</p>" +
          (chips.length ? '<div class="empty__chips chips">' + chips.map(chipHtml).join("") + "</div>" : "") +
          '<div class="empty__actions">' + (chips.length ? '<button type="button" class="btn btn--ghost" data-clear>Xoá tất cả bộ lọc</button>' : "") +
          fbLink("Nhắn Facebook cho shop") + "</div></div>" +
          '<div style="grid-column:1/-1">' + rail("Gợi ý cho bạn", IN_STOCK.slice().sort(rank).slice(0, 10)) + "</div>";
        bindRails(gridEl);
      }
      pagerEl.innerHTML = pagesHtml(list.length);
      chipsEl.innerHTML = chips.map(chipHtml).join("") + (chips.length > 1 ? '<button type="button" class="chips__clear" data-clear>Xoá tất cả</button>' : "");
      chipsEl.hidden = !chips.length;
      var n = state.brands.length + state.lines.length + state.sizes.length + state.genders.length + (state.min || state.max ? 1 : 0);
      $("[data-filter-count]").innerHTML = n ? "<b>" + n + "</b>" : "";
      $("[data-apply]").textContent = "Xem " + list.length + " mẫu";
      writeUrl();
      PAGE_SHARE = shareInfo(list);
    }
    function toggle(arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
    function openFilters(open) { openLayer(fEl, open); }
    function clearAll() { state.brands = []; state.lines = []; state.sizes = []; state.genders = []; state.min = 0; state.max = 0; if (brand || wishMode) state.q = ""; state.page = 1; syncInputs(); render(); }

    function trackFilter() { track("filter", { brands: state.brands.join(","), lines: state.lines.join(","), sizes: state.sizes.join(","), min: state.min, max: state.max }); }
    fEl.addEventListener("change", function (e) {
      var t = e.target;
      setTimeout(trackFilter, 0);
      if (t.name === "brand") toggle(state.brands, t.value);
      if (t.name === "gender") toggle(state.genders, t.value);
      if (t.name === "line") toggle(state.lines, t.value);
      if (t.matches("[data-price-min], [data-price-max]")) {
        var lo = Math.max(pMin, Math.min(+iMin.value || pMin, pMax)), hi = Math.max(pMin, Math.min(+iMax.value || pMax, pMax));
        if (lo > hi) { var tmp = lo; lo = hi; hi = tmp; }
        state.min = lo > pMin ? lo : 0; state.max = hi < pMax ? hi : 0;
        syncRange();
      }
      if (t.matches("[data-range-min], [data-range-max]")) {
        state.min = +rMin.value > pMin ? +rMin.value : 0;
        state.max = +rMax.value < pMax ? +rMax.value : 0;
      }
      state.page = 1; render();
    });
    fEl.addEventListener("input", function (e) {
      if (!e.target.matches("[data-range-min], [data-range-max]")) return;
      var lo = +rMin.value, hi = +rMax.value;
      if (lo > hi - 100) { if (e.target === rMin) rMin.value = lo = hi - 100; else rMax.value = hi = lo + 100; }
      state.min = lo > pMin ? lo : 0; state.max = hi < pMax ? hi : 0;
      syncRange();
    });
    fEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-size]");
      if (b) { toggle(state.sizes, b.dataset.size); state.page = 1; syncInputs(); render(); trackFilter(); }
      var pq = e.target.closest("[data-price-quick]");
      if (pq) { var r = PRICE_QUICK[+pq.dataset.priceQuick]; state.min = r.min > pMin ? r.min : 0; state.max = r.max && r.max < pMax ? r.max : 0; state.page = 1; syncRange(); render(); }
      if (e.target.closest("[data-filters-close]")) openFilters(false);
      if (e.target.closest("[data-clear]")) clearAll();
    });
    $("[data-filters-open]").addEventListener("click", function () { openFilters(true); });
    sortEl.addEventListener("change", function () { state.sort = sortEl.value; state.page = 1; render(); });
    pagerEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-page]");
      if (!b) return;
      state.page = +b.dataset.page; render();
      $(".coll__head").scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    });
    function onChip(e) {
      if (e.target.closest("[data-clear]")) { clearAll(); return; }
      var b = e.target.closest("[data-remove]");
      if (!b) return;
      var k = b.dataset.remove, v = b.dataset.value;
      if (k === "brand") toggle(state.brands, v);
      if (k === "size") toggle(state.sizes, v);
      if (k === "line") toggle(state.lines, v);
      if (k === "gender") toggle(state.genders, v);
      if (k === "price") { state.min = 0; state.max = 0; }
      if (k === "q") state.q = "";
      state.page = 1; syncInputs(); render();
    }
    chipsEl.addEventListener("click", onChip);
    gridEl.addEventListener("click", onChip);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && fEl.classList.contains("is-open")) openFilters(false); });

    // Đoạn giới thiệu cuối trang ("Đọc thêm")
    var about = $("[data-about]");
    if (about && brand) {
      about.hidden = false;
      $("h2", about).textContent = (line ? title : "Giày " + brand) + " chính hãng tại " + SHOP.name;
      $(".about__body", about).innerHTML =
        "<p>" + esc(SHOP.name) + " đang có sẵn " + esc(line ? title : "giày " + brand) +
        " chính hãng. Mỗi đôi có mã sản phẩm khớp với tem hộp — bạn tra mã trên trang chủ của " + esc(brand) + " sẽ ra đúng mẫu, đúng màu. Giao đủ hộp, giấy gói, tem và phụ kiện đi kèm.</p>" +
        "<p>Trên mỗi mẫu, website chỉ hiện những size đang còn tại shop. Tồn kho thay đổi trong ngày, bạn nhắn shop xác nhận size trước khi chuyển khoản. Còn phân vân size, gửi shop số cm chân kèm tên đôi giày đang đi vừa nhất để được tư vấn.</p>" +
        "<p>Đổi size trong " + SHOP.returnDays + " ngày nếu giày còn nguyên hộp, tem và chưa đi ngoài trời. Ship toàn quốc, nội thành Hà Nội và TP.HCM có ship nhanh.</p>";
      $("button", about).addEventListener("click", function () {
        about.classList.toggle("is-open");
        this.textContent = about.classList.contains("is-open") ? "Thu gọn" : "Đọc thêm";
        this.setAttribute("aria-expanded", about.classList.contains("is-open"));
      });
    }

    var seenEl = $("[data-seen]");
    if (seenEl) { seenEl.innerHTML = rail("Đã xem gần đây", seenProducts().slice(0, 10)); bindRails(seenEl); }

    syncInputs();
    render();
  }

  /* ---------- Trang sản phẩm ---------- */
  // Bảng size tham khảo theo hãng (data/shop.js SIZE_CHARTS); tô đậm size mẫu đang có
  // Bảng size theo hãng (data/shop.js): mở sẵn bảng hợp với mẫu (code nữ → Nữ, GS/Kid → Trẻ em), tô size shop đang có
  var MEASURE_STEPS = "<li>Mang loại tất bạn thường mang khi đi đôi giày này.</li>" +
    "<li>Đứng thẳng trên mặt phẳng, gót chân chạm tường; nhờ người khác đo giúp nếu cần.</li>" +
    "<li>Đo từ điểm sau cùng của gót chân tới đầu ngón chân dài nhất (cm).</li>" +
    "<li>Đo cả hai chân, lấy số của bàn chân dài hơn.</li>" +
    "<li>Số đo nằm giữa hai cỡ: muốn ôm chân thì chọn nhỏ hơn một cỡ, muốn rộng rãi thì chọn lớn hơn một cỡ.</li>";
  var chartSeq = 0;
  function sizeVal(s) {
    var m = String(s).replace(",", ".").match(/^(\d+(?:\.\d+)?)(?:\s+(\d)\/(\d))?$/);
    return m ? +m[1] + (m[2] ? m[2] / m[3] : 0) : NaN;
  }
  function sizeChartHtml(p) {
    var chart = SIZE_CHARTS[p.brand];
    if (!chart || !chart.tables) {
      return '<p class="chart__none">Bảng size ' + esc(p.brand) + " shop đang cập nhật. Nhắn Facebook số cm chân và đôi bạn đang đi vừa nhất, shop tư vấn size cho mẫu này.</p>";
    }
    var own = (p.sizes || []).map(function (s) { return sizeVal(s.s); }).filter(isFinite);
    // Bảng mở sẵn: ưu tiên bảng hợp giới tính (code nữ → Nữ, GS/Kid → Trẻ em) nhưng phải chứa size shop đang có
    var want = p.gender === "nu" ? "women" : p.gender === "gs" || p.gender === "kid" ? "kids" : "";
    function hits(tb) { return tb.rows.some(function (r) { var eu = sizeVal(r[0]); return own.some(function (x) { return Math.abs(x - eu) < 0.2; }); }); }
    var order = chart.tables.map(function (tb, i) { return i; }).sort(function (a, b) { return (want && chart.tables[b][want] ? 1 : 0) - (want && chart.tables[a][want] ? 1 : 0) || a - b; });
    var pick = order.filter(function (i) { return hits(chart.tables[i]); })[0];
    if (pick === undefined) pick = order[0];
    var id = "chart" + (++chartSeq);
    var tabs = chart.tables.length > 1 ? '<div class="chart__tabs" role="tablist" aria-label="Chọn bảng size">' + chart.tables.map(function (tb, i) {
      return '<button type="button" role="tab" id="' + id + "-t" + i + '" aria-controls="' + id + "-p" + i + '" aria-selected="' + (i === pick) + '" data-chart-tab="' + i + '">' + esc(tb.name) + "</button>";
    }).join("") + "</div>" : "";
    var panels = chart.tables.map(function (tb, i) {
      return '<div class="table-wrap chart__table" id="' + id + "-p" + i + '" data-chart-panel="' + i + '"' + (chart.tables.length > 1 ? ' role="tabpanel" aria-labelledby="' + id + "-t" + i + '"' : "") + (i === pick ? "" : " hidden") + ">" +
        "<table><thead><tr>" + tb.cols.map(function (c) { return '<th scope="col">' + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        tb.rows.map(function (r) {
          var eu = sizeVal(r[0]);
          var has = isFinite(eu) && own.some(function (x) { return Math.abs(x - eu) < 0.2; });
          return "<tr" + (has ? ' class="is-own"' : "") + ">" + r.map(function (c, j) {
            return "<td>" + esc(c) + (j === 0 && has ? ' <span class="chart__tag">còn</span>' : "") + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>";
    }).join("");
    return '<div class="chart__body" data-chart>' + tabs + panels +
      '<p class="chart__note">Theo bảng size chính thức của ' + esc(p.brand === "Jordan" ? "Nike / Jordan" : p.brand) + " (" + esc(chart.source) + "), để tham khảo. " +
      "Mỗi dòng giày có form khác nhau — shop xác nhận lại size theo số cm chân của bạn.</p></div>";
  }
  document.addEventListener("click", function (e) {
    var tab = e.target.closest("[data-chart-tab]");
    if (!tab) return;
    var box = tab.closest("[data-chart]"), i = tab.dataset.chartTab;
    $all("[data-chart-tab]", box).forEach(function (b) { b.setAttribute("aria-selected", b.dataset.chartTab === i); });
    $all("[data-chart-panel]", box).forEach(function (pn) { pn.hidden = pn.dataset.chartPanel !== i; });
  });
  function sizeGuideModal(p) {
    var fit = fitNote(p);
    modal(
      "<h3>Hướng dẫn chọn size</h3>" +
      (fit ? '<div class="fit">' + I.info + "<div><b>Form " + esc(fit.line) + ":</b> " + esc(fit.advice) + "</div></div>" : "") +
      '<p style="margin:0 0 8px"><b>Cách đo chiều dài bàn chân</b></p><ol style="margin:0 0 14px;padding-left:20px;color:var(--ink-2);font-size:14.5px">' + MEASURE_STEPS + "</ol>" +
      '<p style="margin:0 0 8px"><b>Bảng size ' + esc(p.brand) + "</b></p>" + sizeChartHtml(p) +
      '<p class="muted" style="font-size:14px;margin:12px 0 0">Còn phân vân giữa hai size: nhắn shop số cm chân kèm tên đôi giày đang đi vừa nhất.</p>' +
      '<div class="modal__actions"><a class="btn btn--ghost" href="size-guide.html">Xem đầy đủ</a>' + fbLink("Hỏi size qua Facebook", "", " data-fb-copy") + "</div>",
      "modal__box--wide"
    );
  }
  function lightbox(shots, start, alt) {
    var cur = start;
    var m = modal(
      '<div class="lightbox"><div class="lightbox__top"><span data-lb-count></span><button type="button" class="icon-btn" data-close aria-label="Đóng">' + I.close + "</button></div>" +
      '<div class="lightbox__stage"><img data-lb-img alt="' + esc(alt) + '">' +
      (shots.length > 1 ? '<button type="button" class="gallery__nav gallery__nav--prev" data-lb="-1" aria-label="Ảnh trước">' + I.left + '</button><button type="button" class="gallery__nav gallery__nav--next" data-lb="1" aria-label="Ảnh sau">' + I.left + "</button>" : "") +
      "</div>" +
      (shots.length > 1 ? '<div class="lightbox__thumbs">' + shots.map(function (u, i) { return '<button type="button" data-lbi="' + i + '" aria-label="Ảnh ' + (i + 1) + '"><img src="' + esc(u) + '" alt="" loading="lazy"></button>'; }).join("") + "</div>" : "") +
      "</div>", "lb-box");
    var box = $(".modal__box", m.el);
    box.style.cssText = "max-width:none;width:100%;height:100%;max-height:none;padding:0;border-radius:0;background:transparent;box-shadow:none";
    m.el.style.padding = "0";
    $(".modal__x", box).remove();
    function show(i) {
      cur = (i + shots.length) % shots.length;
      $("[data-lb-img]", box).src = shots[cur];
      $("[data-lb-count]", box).textContent = (cur + 1) + " / " + shots.length;
      $all("[data-lbi]", box).forEach(function (b, j) { b.classList.toggle("is-active", j === cur); });
    }
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lb]"), t = e.target.closest("[data-lbi]");
      if (b) show(cur + (+b.dataset.lb));
      if (t) show(+t.dataset.lbi);
    });
    function key(e) { if (e.key === "ArrowRight") show(cur + 1); if (e.key === "ArrowLeft") show(cur - 1); }
    document.addEventListener("keydown", key);
    new MutationObserver(function (_, obs) { if (!document.contains(m.el)) { document.removeEventListener("keydown", key); obs.disconnect(); } }).observe(document.body, { childList: true });
    var stage = $(".lightbox__stage", box), x0 = null;
    stage.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    $("[data-close]", box).focus();
    show(cur);
  }

  function initProduct() {
    var root = $("[data-product]");
    var p = findProduct(params().get("id"));
    if (!p) {
      var q = params().get("id") || "";
      root.innerHTML = '<div class="empty" style="margin:40px 0"><h2>Không tìm thấy sản phẩm</h2><p class="muted">Mẫu này có thể vừa được cập nhật. Tìm lại theo mã hoặc xem các mẫu đang có sẵn.</p><div class="empty__actions">' +
        (q ? '<a class="btn btn--ghost" href="shop.html?q=' + encodeURIComponent(q) + '">Tìm “' + esc(q) + "”</a>" : "") + '<a class="btn btn--grad" href="shop.html">Xem hàng sẵn</a></div></div>';
      return;
    }
    var name = fullName(p);
    // Tiêu đề, mô tả theo cách khách gõ tìm: tên mẫu + mã + màu + "chính hãng, có sẵn" + tên shop
    var stockWords = p.inStock ? " chính hãng, có sẵn" : p.isOrder ? " chính hãng, nhận order" : " chính hãng";
    document.title = name + stockWords + " — " + SHOP.name;
    var priceList = sizesOf(p).map(function (s) { return s.p || p.price; }).filter(Boolean);
    var lowP = priceList.length ? Math.min.apply(null, priceList) : p.price, highP = priceList.length ? Math.max.apply(null, priceList) : p.price;
    var desc = name + stockWords + " tại " + SHOP.name + ". " +
      (p.inStock ? (lowP ? "Giá " + (highP > lowP ? "từ " : "") + money(lowP) + ". " : "") + "Size còn: " + p.sizes.map(function (s) { return s.s; }).join(", ") + ". " : "") +
      (p.isOrder ? "Về sau khoảng " + ORDER_DAYS + " ngày" + (lowP ? ", giá tham khảo " + (highP > lowP ? "từ " : "") + money(lowP) : "") + ". Nhắn Facebook để shop báo giá và size."
        : "Tư vấn size theo form, đổi size " + SHOP.returnDays + " ngày.");
    setDesc(desc);
    setCanonical(productUrl(p));
    // Dữ liệu có cấu trúc cho Google (giá, tình trạng còn hàng) — chỉ dữ liệu thật
    var ld = {
      "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.code || p.id,
      brand: { "@type": "Brand", name: p.brand }, description: desc, url: absUrl(productUrl(p)),
    };
    if (p.code) ld.mpn = p.code;
    var ldImgs = (shotsOf(p) || []).slice(0, 6).map(absUrl);
    if (ldImgs.length) ld.image = ldImgs;
    if (lowP) {
      var avail = "https://schema.org/" + (p.inStock ? "InStock" : p.isOrder ? "BackOrder" : "OutOfStock");
      ld.offers = highP > lowP
        ? { "@type": "AggregateOffer", priceCurrency: "VND", lowPrice: lowP * 1000, highPrice: highP * 1000, offerCount: sizesOf(p).length, availability: avail, url: ld.url }
        : { "@type": "Offer", priceCurrency: "VND", price: lowP * 1000, availability: avail, itemCondition: "https://schema.org/NewCondition", url: ld.url, seller: { "@type": "Organization", name: SHOP.name } };
    }
    jsonLd(ld);
    var fit = fitNote(p);
    var selected = p.sizes.length === 1 ? p.sizes[0].s : null;
    var wantSize = sizesParam(params().get("size"))[0]; // link có size (từ danh mục đang lọc một size): chọn sẵn
    if (wantSize && p.sizes.some(function (s) { return s.s === wantSize; })) selected = wantSize;
    fbContext = function (size) { return consultMsg(p, size || selected); }; // nút Facebook: chép sẵn mẫu + size đang chọn
    track("view_item", { id: p.id, code: p.code, brand: p.brand, price: p.minPrice * 1000 });
    var sizeText = p.sizes.map(function (s) { return s.s; }).join(", ");
    var hasLines = (LINES[p.brand] || []).length > 0;
    var linkUrl = shareUrl(p);
    PAGE_SHARE = { title: name, text: name + (p.code && name.indexOf(p.code) < 0 ? " (" + p.code + ")" : "") + (p.inStock ? " · " + (p.sizes.some(function (s) { return (s.p || p.price) !== p.minPrice; }) ? "từ " : "") + money(p.minPrice) + " · size còn: " + sizeText : p.isOrder ? " · nhận order, về sau khoảng " + ORDER_DAYS + " ngày" : "") + " — " + SHOP.name + ":", url: linkUrl };
    var ao = isAo(p), homeUrl = ao ? AO_URL : brandUrl(p.brand);
    var trail = [["Trang chủ", "index.html"], p.isOrder ? ["Hàng order", ORDER_URL] : ao ? ["Quần áo", AO_URL] : [p.brand, brandUrl(p.brand)]];
    if (!ao && !p.isOrder && hasLines && p.line !== OTHER_LINE) trail.push([p.line, lineUrl(p.brand, p.line)]);
    var odDate = p.isOrder && /^\d{4}-\d{2}-\d{2}$/.test(p.od.date) ? p.od.date.slice(8) + "/" + p.od.date.slice(5, 7) : "";
    var odNote = "giá tham khảo" + (odDate ? " ngày " + odDate : "") + ", shop báo lại khi bạn đặt";
    trail.push([p.name, ""]);
    var known = shotsOf(p);


    // Dải size theo hãng: size đang có đậm, size đã hết làm mờ (bấm để nhắn shop tư vấn)
    var range = [];
    if (ao) range = p.sizes.map(function (s) { return s.s; }); // quần áo: chỉ hiện size đang còn
    else if (p.inStock) {
      var kid = p.gender === "gs" || p.gender === "kid", seen = {};
      PRODUCTS.forEach(function (x) {
        if (x.brand !== p.brand || ((x.gender === "gs" || x.gender === "kid") !== kid)) return;
        x.sizes.forEach(function (s) { seen[s.s] = 1; });
      });
      var own = p.sizes.map(function (s) { return s.s; });
      var lo = sizeNum(own[0]) - 1.5, hi = sizeNum(own[own.length - 1]) + 1.5;
      range = Object.keys(seen).filter(function (s) { return own.indexOf(s) >= 0 || (sizeNum(s) >= lo && sizeNum(s) <= hi && !/y$/i.test(s)); })
        .sort(function (a, b) { return sizeNum(a) - sizeNum(b); });
    }
    var status = p.inStock
      ? pill("ok", "Có sẵn · " + p.sizes.length + " size")
      : p.isOrder ? pill("order", "Order · về sau " + ORDER_DAYS + " ngày")
      : pill("out", "Tạm hết size");
    var genderPill = p.gender !== "unisex" ? pill("g", p.gender === "nam" ? "Code nam" : p.gender === "nu" ? "Code nữ" : GENDER_LABEL[p.gender]) : "";

    root.innerHTML =
      '<div class="pd-top">' + exploreStrip(p) + crumbs(trail) + "</div>" +
      '<div class="pd">' +
      '<div class="gallery"><div class="gallery__main" data-main>' + media(p, { eager: true }) +
      '<span class="gallery__hint" hidden>' + I.zoom + "Rê chuột để phóng to · bấm để xem lớn</span></div>" +
      '<div class="thumbs" data-thumbs></div></div>' +
      '<div class="pd__info">' +
      '<div class="pd__brand"><a href="' + homeUrl + '">' + esc(p.brand) + "</a>" +
      (p.code ? '<button type="button" class="pd__code" data-copy-code title="Sao chép mã">Mã ' + esc(p.code) + I.copy + "</button>" : "") + "</div>" +
      "<h1>" + esc(p.name) + "</h1>" +
      '<div class="pd__pills">' + status + genderPill + "</div>" +
      (p.isOrder
        ? '<div class="pd__price' + (p.minPrice ? "" : " pd__price--ask") + '" data-price>' + (p.minPrice ? orderPrice(p) + "<small>" + odNote + "</small>" : "Nhắn shop báo giá") + "</div>"
        : '<div class="pd__price" data-price>' + fromPrice(p) + "</div>") +
      (p.note ? '<div class="pd__note"><b>Ghi chú của shop:</b> ' + esc(p.note) + "</div>" : "") +
      (p.inStock
        ? '<div class="pd__sizehead" id="chon-size"><span>Chọn size' + (ao ? "" : " (EU)") + ': <b data-size-label>' + esc(selected || "chưa chọn") + "</b></span>" +
          (ao ? "" : '<button type="button" class="pd__guide" data-guide>' + I.ruler + "Hướng dẫn chọn size</button>") + "</div>" +
          '<div class="sizes" data-sizes role="group" aria-label="Chọn size">' +
          range.map(function (s) {
            var own = p.sizes.filter(function (x) { return x.s === s; })[0];
            if (!own) return '<button type="button" class="is-off" data-off="' + esc(s) + '" aria-label="Size ' + esc(s) + ' đã hết">' + esc(s) + "</button>";
            var extra = own.p && own.p !== p.price ? money(own.p).replace(".000₫", "k") : own.n ? "Lưu ý" : "";
            return '<button type="button" data-size="' + esc(s) + '" aria-pressed="false" title="' + esc(own.n || "") + '">' + esc(s) + (extra ? "<small>" + esc(extra) + "</small>" : "") + "</button>";
          }).join("") + "</div>" +
          '<p class="pd__hint" data-size-note>' + (range.length > p.sizes.length ? "Size mờ đã hết tại shop — cần size khác, nhắn Facebook để shop tư vấn." : "Chỉ hiện size đang còn tại shop.") + "</p>" +
          // Tư vấn form và bảng size: đặt TRƯỚC nút mua
          (ao ? '<p class="pd__hint">Nhắn shop chiều cao, cân nặng để được tư vấn size' + (p.sizes.some(function (s) { return / (Âu|Á)$/.test(s.s); }) ? " (Âu / Á: form size Âu hoặc châu Á, size Á nhỏ hơn khoảng một size)" : "") + ".</p>" :
          '<div class="fitbox">' +
          (fit ? '<div class="fit">' + I.info + "<div><b>Lưu ý form " + esc(fit.line) + ":</b> " + esc(fit.advice) + "</div></div>" : "") +
          '<details class="chart"><summary>' + I.ruler + "Bảng size " + esc(p.brand) + I.down.replace("<svg", '<svg class="chev"') + "</summary>" + sizeChartHtml(p) + "</details></div>") +
          '<div class="pd__buy" data-buy-block><button type="button" class="btn btn--grad" data-add>' + I.bagPlus + "Thêm vào giỏ</button>" +
          fbLink("Tư vấn qua Facebook", "", " data-fb-copy") + "</div>" +
          (WISH ? '<div class="pd__buy2">' + wishBtn(p) + "</div>" : "") +
          '<p class="pd__fbnote">Bấm <b>Tư vấn qua Facebook</b>: thông tin mẫu và size bạn chọn được chép sẵn, khung chat với shop mở ra, bạn dán vào và gửi.</p>'
        : p.isOrder
        ? '<div class="pd__order"><b>Hàng order, về sau khoảng ' + esc(ORDER_DAYS) + " ngày</b><p>Shop đặt mẫu này về theo yêu cầu. Bạn nhắn Facebook, shop báo giá hôm nay, size đang có và mức cọc.</p></div>" +
          (p.od.sizes.length
            ? '<div class="pd__sizehead" id="chon-size"><span>Size cần hỏi' + (ao ? "" : " (EU)") + ': <b data-size-label>chưa chọn</b></span>' +
              (ao ? "" : '<button type="button" class="pd__guide" data-guide>' + I.ruler + "Hướng dẫn chọn size</button>") + "</div>" +
              '<div class="sizes" data-sizes role="group" aria-label="Chọn size cần hỏi order">' +
              p.od.sizes.map(function (x) {
                var extra = x.p && x.p !== p.price ? money(x.p).replace(".000₫", "k") : "";
                return '<button type="button" data-osize="' + esc(x.s) + '" aria-pressed="false">' + esc(x.s) + (extra ? "<small>" + esc(extra) + "</small>" : "") + "</button>";
              }).join("") + "</div>" +
              '<p class="pd__hint" data-size-note>Size ghi theo lần shop tra gần nhất' + (odDate ? " (" + odDate + ")" : "") + ". Cần size khác, bạn ghi trong tin nhắn.</p>"
            : '<p class="pd__hint">Bạn ghi size cần order trong tin nhắn, shop kiểm tra và báo lại.</p>') +
          (ao ? "" : '<div class="fitbox">' +
          (fit ? '<div class="fit">' + I.info + "<div><b>Lưu ý form " + esc(fit.line) + ":</b> " + esc(fit.advice) + "</div></div>" : "") +
          '<details class="chart"><summary>' + I.ruler + "Bảng size " + esc(p.brand) + I.down.replace("<svg", '<svg class="chev"') + "</summary>" + sizeChartHtml(p) + "</details></div>") +
          '<div class="pd__buy2" data-buy-block>' + fbLink("Hỏi order qua Facebook", "btn--grad", ' data-fb-copy data-order-ask data-fb-source="order"') + wishBtn(p) + "</div>" +
          '<p class="pd__fbnote">Bấm <b>Hỏi order qua Facebook</b>: thông tin mẫu và size bạn chọn được chép sẵn, khung chat với shop mở ra, bạn dán vào và gửi.</p>'
        : '<div class="pd__out"><b>Tạm hết size</b><p>Mẫu này vừa hết size tại shop. Nhắn Facebook để shop tư vấn mẫu tương tự đang có sẵn.</p></div>' +
          (fit ? '<div class="fit">' + I.info + "<div><b>Lưu ý form " + esc(fit.line) + ":</b> " + esc(fit.advice) + "</div></div>" : "") +
          '<div class="pd__buy2" data-buy-block>' + fbLink("Nhắn Facebook cho shop", "btn--grad", " data-fb-copy") + wishBtn(p) + "</div>") +
      '<p class="pd__call">' + (p.isOrder ? "Shop báo giá, thời gian về và tiền cọc qua Facebook. Website không thu tiền." : "Shop xác nhận size, phí ship và tiền cọc qua Facebook. Website không thu tiền.") + "</p>" +
      '<div class="more" data-more></div>' +
      '<div class="acc">' +
      "<details open><summary>" + I.shield + "Cam kết của S&amp;LIFE" + I.down.replace("<svg", '<svg class="chev"') + '</summary><div class="acc__body"><ul>' +
      (SHOP.perks || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div></details>" +
      "<details><summary>" + I.truck + "Giao hàng &amp; đặt cọc" + I.down.replace("<svg", '<svg class="chev"') + '</summary><div class="acc__body"><ul>' +
      "<li>Giao qua SPX Express hoặc Viettel Post. Phí ship do đơn vị vận chuyển tính, shop báo khi xác nhận đơn.</li>" +
      (p.isOrder ? "<li>Hàng order về sau khoảng " + esc(ORDER_DAYS) + " ngày. Shop báo ngày dự kiến khi bạn đặt.</li>" +
        "<li>Sau khi chốt giá và size, shop gửi số tài khoản và mức cọc qua Facebook.</li>"
        : "<li>Hà Nội và TP.HCM có thể giao trong ngày.</li>" +
        "<li>Sau khi xác nhận còn size, shop gửi số tài khoản và mức cọc qua Facebook.</li>") +
      "<li>Đồng kiểm tuỳ đơn vị vận chuyển — shop xác nhận riêng khi chốt đơn.</li>" +
      '</ul><p style="margin:8px 0 0"><a class="link" href="policy.html#ship">Chi tiết giao hàng</a></p></div></details>' +
      "<details><summary>" + I.swap + "Đổi size &amp; đổi trả" + I.down.replace("<svg", '<svg class="chev"') + '</summary><div class="acc__body"><ul>' +
      (p.isOrder
        ? "<li>Đặt theo size shop tư vấn mà không vừa: shop đổi size và chịu phí ship.</li>" +
          "<li>Bạn tự chọn size: hàng order không đổi; shop đăng pass giúp, không tính phí.</li>" +
          "<li>Giao sai mẫu, sai size hoặc hàng lỗi đã được xác nhận: shop đổi lại hoặc hoàn tiền và chịu phí ship.</li>" +
          '</ul><p style="margin:8px 0 0"><a class="link" href="policy.html#order">Quy định hàng order</a></p></div></details>'
        : "<li>Đổi size trong " + SHOP.returnDays + " ngày kể từ khi nhận hàng: " + (ao ? "sản phẩm còn nguyên tem mác, chưa giặt, chưa mặc ra ngoài." : "giày còn nguyên hộp, tem, chưa đi ngoài trời.") + "</li>" +
      "<li>Đổi theo nhu cầu: bạn chịu phí ship hai chiều.</li>" +
      "<li>Giao sai mẫu, sai size hoặc hàng lỗi đã được xác nhận: shop đổi lại hoặc hoàn tiền và chịu phí ship.</li>" +
      '</ul><p style="margin:8px 0 0"><a class="link" href="policy.html#doi-tra">Xem đầy đủ chính sách</a></p></div></details>') +
      "</div>" +
      '<div class="share"><span>Chia sẻ</span>' +
      '<a href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(linkUrl) + '" target="_blank" rel="noopener">' + I.fb + "Facebook</a>" +
      '<button type="button" data-copy-link>' + I.link + "Sao chép link</button>" +
      (navigator.share ? '<button type="button" data-native-share>' + I.share + "Chia sẻ…</button>" : "") + "</div>" +
      "</div></div>" +

      '<section class="pd-sec"><div class="pd-desc"><div><h2>Mô tả sản phẩm</h2><div class="pd-desc__text">' +
      "<p><b>" + esc(name) + "</b> là hàng chính hãng" + (p.inStock ? " đang có sẵn" : p.isOrder ? " shop nhận order" : "") + " tại " + esc(SHOP.name) + "." +
      (p.code ? " Mã sản phẩm <b>" + esc(p.code) + "</b> khớp với tem " + (ao ? "mác" : "hộp") + " — bạn tra mã này trên trang chủ của " + esc(p.brand) + " sẽ ra đúng mẫu, đúng màu." : "") + "</p>" +
      (p.inStock ? "<p>Size còn tại shop: <b>" + esc(sizeText) + "</b>. Tồn kho thay đổi trong ngày; shop xác nhận lại size khi bạn gửi yêu cầu.</p>"
        : p.isOrder ? "<p>Mẫu này shop đặt về theo yêu cầu, về sau khoảng " + esc(ORDER_DAYS) + " ngày. Giá và size thay đổi theo ngày; shop báo lại trước khi nhận cọc.</p>"
        : "<p>Mẫu này tạm hết size tại shop. Nhắn Facebook để shop tư vấn mẫu tương tự đang có sẵn.</p>") +
      (fit ? "<p>Về form: " + esc(fit.advice) + " Còn phân vân, nhắn shop số cm chân kèm tên đôi giày đang đi vừa nhất để được tư vấn.</p>" : "") +
      (ao ? "<p><b>Bảo quản:</b> giặt theo hướng dẫn trên tem mác, lộn trái khi giặt, không dùng chất tẩy mạnh.</p><p>Shop gửi ảnh chụp thật sản phẩm trước khi giao.</p>"
        : "<p><b>Bảo quản:</b> tránh ngâm nước, không giặt máy, không dùng chất tẩy mạnh, không phơi trực tiếp dưới nắng gắt.</p><p>Shop gửi ảnh chụp thật đôi giày trước khi giao.</p>") +
      "</div>" +
      '<div class="about-shop"><img src="images/brand/icon-192.png" alt="" width="64" height="64" loading="lazy"><div><b>Về ' + esc(SHOP.name) + "</b>" +
      "<p>Giày chính hãng, hàng sẵn, bán online từ 2021. Shop tư vấn size theo form từng dòng và nói rõ nguồn hàng, tình trạng từng đôi trước khi chốt.</p>" +
      '<div class="about-shop__links">' +
      '<a href="' + esc(SHOP.facebookChat) + '" target="_blank" rel="noopener" aria-label="Facebook" data-fb>' + I.fbc + "</a>" +
      (SHOP.facebookOwner && SHOP.facebookOwner !== SHOP.facebookChat ? '<a href="' + esc(SHOP.facebookOwner) + '" target="_blank" rel="noopener" aria-label="Facebook">' + I.fb + "</a>" : "") +
      (SHOP.instagram ? '<a href="' + esc(SHOP.instagram) + '" target="_blank" rel="noopener" aria-label="Instagram">' + I.ig + "</a>" : "") +
      (SHOP.tiktok ? '<a href="' + esc(SHOP.tiktok) + '" target="_blank" rel="noopener" aria-label="TikTok">' + I.tt + "</a>" : "") +
      "</div></div></div></div>" +
      '<div><h2>Thông tin sản phẩm</h2><table class="spec"><tbody>' +
      "<tr><th>Thương hiệu</th><td>" + esc(p.brand) + "</td></tr>" +
      (hasLines ? "<tr><th>Dòng giày</th><td>" + esc(p.line) + "</td></tr>" : "") +
      (p.code ? "<tr><th>Mã sản phẩm</th><td>" + esc(p.code) + "</td></tr>" : "") +
      "<tr><th>Dành cho</th><td>" + (p.gender === "unisex" ? "Unisex / size nam" : "Code " + GENDER_LABEL[p.gender]) + "</td></tr>" +
      (p.isOrder ? "<tr><th>Tình trạng</th><td>Order, về sau khoảng " + esc(ORDER_DAYS) + " ngày</td></tr>"
        : "<tr><th>Size còn</th><td>" + (p.inStock ? esc(sizeText) : "Tạm hết size") + "</td></tr>") +
      (fit ? "<tr><th>Form</th><td>" + esc(fit.advice) + "</td></tr>" : "") +
      "</tbody></table></div></div></section>";

    // Bộ ảnh: dùng danh sách có sẵn, hoặc dò dần MÃ, MÃ-2 … MÃ-12
    var shots = [], cur = 0;
    var thumbs = $("[data-thumbs]", root), mainBox = $("[data-main]", root), hint = $(".gallery__hint", mainBox);
    var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    function mainImg() { return $(".media__img", mainBox); }
    function show(i) {
      if (!shots.length) return;
      cur = (i + shots.length) % shots.length;
      var img = mainImg();
      if (img) { img.src = shots[cur]; img.classList.add("ok"); }
      $all("button", thumbs).forEach(function (x, j) { x.classList.toggle("is-active", j === cur); x.setAttribute("aria-current", j === cur); });
      var active = thumbs.children[cur];
      if (active) thumbs.scrollTo({ left: active.offsetLeft - thumbs.clientWidth / 2 + active.clientWidth / 2, behavior: REDUCED ? "auto" : "smooth" });
      var counter = $("[data-counter]", mainBox);
      if (counter) counter.textContent = (cur + 1) + " / " + shots.length;
    }
    function addShot(u) {
      shots.push(u);
      mainBox.classList.remove("is-empty");
      var cta = $(".gallery__ph-cta", mainBox);
      if (cta) cta.remove();
      if (fine) hint.hidden = false;
      if (shots.length < 2) return;
      if (shots.length === 2) {
        thumbs.innerHTML = '<button type="button" data-shot="0" class="is-active" aria-label="Ảnh 1"><img src="' + esc(shots[0]) + '" alt=""></button>';
        mainBox.insertAdjacentHTML("beforeend",
          '<button type="button" class="gallery__nav gallery__nav--prev" data-nav="-1" aria-label="Ảnh trước">' + I.left + "</button>" +
          '<button type="button" class="gallery__nav gallery__nav--next" data-nav="1" aria-label="Ảnh sau">' + I.left + "</button>" +
          '<span class="gallery__count" data-counter></span>');
      }
      thumbs.insertAdjacentHTML("beforeend", '<button type="button" data-shot="' + (shots.length - 1) + '" aria-label="Ảnh ' + shots.length + '"><img src="' + esc(u) + '" alt="" loading="lazy"></button>');
      var counter = $("[data-counter]", mainBox);
      if (counter) counter.textContent = (cur + 1) + " / " + shots.length;
    }
    if (!known) {
      mainBox.classList.add("is-empty");
      mainBox.insertAdjacentHTML("beforeend", '<a class="btn btn--fb btn--sm gallery__ph-cta" href="' + esc(SHOP.facebookChat) + '" target="_blank" rel="noopener" data-fb data-fb-copy>' + I.camera + "Nhắn Facebook xin ảnh thật</a>");
    }
    loadShots(p, addShot);
    thumbs.addEventListener("click", function (e) {
      var b = e.target.closest("[data-shot]");
      if (b) show(+b.dataset.shot);
    });
    mainBox.addEventListener("click", function (e) {
      var b = e.target.closest("[data-nav]");
      if (b) { show(cur + (+b.dataset.nav)); return; }
      if (e.target.closest("a")) return;
      if (shots.length) { mainBox.classList.remove("is-zoom"); lightbox(shots, cur, name); }
    });
    // Phóng to khi rê chuột (máy tính)
    if (fine) {
      mainBox.addEventListener("mousemove", function (e) {
        if (!shots.length || e.target.closest("button")) { mainBox.classList.remove("is-zoom"); return; }
        var r = mainBox.getBoundingClientRect(), img = mainImg();
        mainBox.classList.add("is-zoom");
        if (img) img.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + "% " + ((e.clientY - r.top) / r.height * 100) + "%";
      });
      mainBox.addEventListener("mouseleave", function () { mainBox.classList.remove("is-zoom"); });
    }
    var x0 = null, y0 = null;
    mainBox.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    mainBox.addEventListener("touchend", function (e) {
      if (x0 === null || shots.length < 2) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); show(cur + (dx < 0 ? 1 : -1)); }
      x0 = null;
    });

    var priceEl = $("[data-price]", root), noteEl = $("[data-size-note]", root), sizesEl = $("[data-sizes]", root);
    var moreSize = moreBlock(p, $("[data-more]", root));
    function markSize() {
      if (moreSize && selected) moreSize(selected);
      $all("[data-size]", root).forEach(function (b) { var on = b.dataset.size === selected; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on); });
      var s = p.sizes.filter(function (x) { return x.s === selected; })[0];
      if (!p.isOrder) priceEl.innerHTML = (s ? money(s.p || p.price) : fromPrice(p)) + (s && s.p && s.p !== p.price ? "<small>giá riêng size " + esc(s.s) + "</small>" : "");
      var label = $("[data-size-label]", root);
      if (label) label.textContent = selected || "chưa chọn";
      if (noteEl && s) { noteEl.classList.remove("is-warn"); noteEl.textContent = s.n ? "Size " + s.s + ": " + s.n : "Size " + s.s + " còn hàng tại shop."; }
      updateBar();
    }
    function needSize() {
      toast("Bạn chọn size trước nhé");
      if (!sizesEl) return;
      sizesEl.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "center" });
      sizesEl.classList.remove("is-shake"); void sizesEl.offsetWidth; sizesEl.classList.add("is-shake");
      if (noteEl) { noteEl.textContent = "Chọn một size ở trên để tiếp tục."; noteEl.classList.add("is-warn"); }
    }
    function add() {
      if (!selected) { needSize(); return false; }
      addToCart(p.id, selected, 1);
      track("add_to_cart", { id: p.id, code: p.code, size: selected, price: itemPrice(p, selected) * 1000 });
      return true;
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-size]");
      if (b) { selected = b.dataset.size; markSize(); }
      var os = e.target.closest("[data-osize]");
      if (os) {
        selected = selected === os.dataset.osize ? null : os.dataset.osize;
        $all("[data-osize]", root).forEach(function (x) { var on = x.dataset.osize === selected; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on); });
        var ol = $("[data-size-label]", root), sp = p.od.sizes.filter(function (x) { return x.s === selected; })[0];
        if (ol) ol.textContent = selected || "chưa chọn";
        if (p.minPrice) priceEl.innerHTML = (sp ? money(sp.p || p.price) : orderPrice(p)) + "<small>" + odNote + "</small>";
      }
      if (e.target.closest("[data-order-ask]")) track("order_ask", { id: p.id, code: p.code, size: selected || "" });
      var off = e.target.closest("[data-off]");
      if (off && noteEl) { noteEl.innerHTML = "Size " + esc(off.dataset.off) + ' đã hết tại shop. <a class="link" href="' + esc(SHOP.facebookChat) + '" target="_blank" rel="noopener" data-fb data-fb-copy data-fb-size="' + esc(off.dataset.off) + '">Nhắn Facebook để shop tư vấn</a>'; noteEl.classList.add("is-warn"); }
      if (e.target.closest("[data-guide]")) sizeGuideModal(p);
      if (e.target.closest("[data-copy-code]")) copyText(p.code).then(function () { toast("Đã sao chép mã " + p.code); });
      if (e.target.closest("[data-copy-link]")) copyText(linkUrl).then(function () { toast("Đã sao chép link sản phẩm"); });
      if (e.target.closest("[data-native-share]")) sharePage();
      if (e.target.closest("[data-add]")) { if (add()) openMini(p.id + "|" + selected); }
    });

    // Thanh mua dính đáy màn hình trên điện thoại
    var bar = document.createElement("div");
    bar.className = "buybar";
    bar.innerHTML = '<button type="button" class="tab tab--menu" data-menu-open="thanh_mua" aria-controls="menu" aria-expanded="false"><i>' + I.grid + "</i><span>Menu</span></button>" +
      (p.inStock ? fbLink("Nhắn shop", "buybar__fb", ' data-fb-copy data-fb-source="thanh_day"') +
        '<button type="button" class="btn btn--grad buybar__add" data-bar-add >' + I.bagPlus + '<span>Thêm giỏ<small data-bar-sub></small></span></button>'
        : p.isOrder ? fbLink("Hỏi order", "btn--grad", ' data-fb-copy data-order-ask data-fb-source="order"') : fbLink("Nhắn shop", "btn--grad", " data-fb-copy"));
    document.body.appendChild(bar);
    function updateBar() {
      var s = p.sizes.filter(function (x) { return x.s === selected; })[0];
      var sub = $("[data-bar-sub]", bar);
      if (sub) sub.innerHTML = s ? "Size " + esc(s.s) + " · " + money(s.p || p.price) : fromPrice(p);
    }
    bar.addEventListener("click", function (e) {
      if (e.target.closest("[data-bar-add]")) { if (add()) openMini(p.id + "|" + selected); }
      if (e.target.closest("[data-order-ask]")) track("order_ask", { id: p.id, code: p.code, size: selected || "" });
    });
    var block = $("[data-buy-block]", root), footer = $(".ft"), ticking = false;
    // Hiện ngay từ đầu trang; ẩn khi khối nút mua đang nằm trên màn hình và khi tới footer
    function syncBar() {
      ticking = false;
      if (!block) return;
      var r = block.getBoundingClientRect();
      var on = (r.bottom < 0 || r.top > window.innerHeight) && (!footer || footer.getBoundingClientRect().top > window.innerHeight);
      bar.classList.toggle("is-show", on);
      document.body.classList.toggle("has-buybar", on);
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(syncBar); } }, { passive: true });
    syncBar();
    markSize();

    // Cuối trang: dòng khác của hãng (có ảnh), hãng khác, mẫu đã xem (mẫu cùng dòng / tầm giá nằm ở khối "Xem thêm mẫu khác")
    var tiles = ao ? "" : lineTiles(p.brand, p.line);
    var others = takeTurns(IN_STOCK.filter(function (x) { return x.brand !== p.brand && hasPhoto(x); }), 12);
    var rel = $("[data-related]");
    rel.innerHTML =
      (tiles ? '<section class="sec"><div class="sec__head"><h2 class="sec__title">Dòng khác của ' + esc(p.brand) + '</h2></div><div class="ltiles ltiles--page">' + tiles + '</div><div class="sec__foot"><a class="sec__link" href="' + brandUrl(p.brand) + '">Xem tất cả ' + esc(p.brand) + I.arrow + "</a></div></section>" : "") +
      rail(ao ? "Giày đang có sẵn" : "Hãng khác tại shop", others, "shop.html", "Xem tất cả giày") +
      rail("Đã xem gần đây", seenProducts(p.id).slice(0, 10));
    bindRails(rel);
    markSeen(p.id);
  }

  /* ---------- Giỏ hàng ---------- */
  function initCart() {
    var listEl = $("[data-cart-list]"), sumEl = $("[data-cart-summary]"), noteEl = $("[data-cart-note]");
    noteEl.value = storage("slife_note") || "";
    noteEl.addEventListener("input", function () { storage("slife_note", noteEl.value); });

    function render() {
      var cart = getCart();
      $("[data-cart-heading]").textContent = "Giỏ hàng (" + cart.length + ")";
      if (!cart.length) {
        listEl.innerHTML = '<div class="empty"><h2>Giỏ hàng đang trống</h2><p class="muted">Chọn mẫu và size ưng ý, rồi quay lại đây để gửi yêu cầu cho shop.</p><div class="empty__actions"><a class="btn btn--grad" href="shop.html">Xem hàng sẵn</a></div></div>';
        sumEl.hidden = true;
      } else {
        sumEl.hidden = false;
        listEl.innerHTML = cart.map(function (it, i) {
          var p = BY_ID[it.id], price = itemPrice(p, it.size);
          var still = p.sizes.some(function (s) { return s.s === it.size; });
          return '<div class="cart-item">' +
            '<a class="cart-item__img" href="' + productUrl(p) + '">' + media(p) + "</a>" +
            '<div><a class="cart-item__name" href="' + productUrl(p) + '">' + esc(fullName(p)) + "</a>" +
            '<div class="cart-item__meta">Size ' + esc(it.size) + "</div>" +
            (still ? '<div class="cart-item__price">' + money(price) + "</div>" : '<div class="cart-item__warn">Size này vừa hết trong bảng hàng — bỏ khỏi giỏ hoặc nhắn shop tư vấn.</div>') +
            "</div>" +
            '<button class="cart-item__x" data-remove="' + i + '" aria-label="Xoá ' + esc(p.name) + ' size ' + esc(it.size) + ' khỏi giỏ">' + I.close + "</button></div>";
        }).join("");
        $("[data-total]", sumEl).textContent = money(cartTotal(cart));
      }
      // Gợi ý: cùng hãng với món trong giỏ
      var inCart = {}, brandsIn = {};
      cart.forEach(function (it) { inCart[it.id] = 1; brandsIn[BY_ID[it.id].brand] = 1; });
      var sug = IN_STOCK.filter(function (x) { return !inCart[x.id] && (!cart.length || brandsIn[x.brand]); }).sort(rank).slice(0, 10);
      $("[data-suggest]").innerHTML = rail("Có thể bạn sẽ thích", sug);
      bindRails($("[data-suggest]"));
    }
    listEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-remove]");
      if (!b) return;
      var cart = getCart();
      cart.splice(+b.dataset.remove, 1);
      setCart(cart);
      render();
    });
    render();
  }

  /* ---------- Gửi yêu cầu cho shop (thay cho đặt hàng / thanh toán) ----------
     Không có máy chủ, không thu tiền. Web soạn sẵn tin nhắn → khách sao chép và gửi qua Facebook.
     Giỏ KHÔNG tự xoá: chỉ xoá khi khách bấm "Tôi đã gửi cho shop". */
  function reqCode() {
    var d = new Date();
    return "SL" + String(d.getFullYear()).slice(2) + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + "-" +
      (Math.random().toString(36) + "0000").slice(2, 6).toUpperCase();
  }
  function b64encode(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj)), s = "";
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64decode(str) {
    var s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
    var bytes = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  // Link tóm tắt yêu cầu: dữ liệu nằm trong đường link, không cần máy chủ. Không phải trạng thái đơn.
  function requestLink(req) {
    return absUrl("yeu-cau.html?r=" + b64encode({ c: req.code, i: req.items.map(function (it) { return [it.id, it.size]; }), n: req.name || undefined, p: req.province || undefined, f: req.foot || undefined, t: req.note || undefined }));
  }
  // Ghi sổ yêu cầu vào Google Sheet của shop (nếu đã cài orderEndpoint). Dùng JSONP để biết chắc đã ghi hay chưa.
  function sendToSheet(payload) {
    return new Promise(function (resolve, reject) {
      if (!SHOP.orderEndpoint) return reject(new Error("no-endpoint"));
      var cb = "slifeCb" + Date.now(), s = document.createElement("script"), done = false;
      var timer = setTimeout(function () { finish(new Error("timeout")); }, 10000);
      function finish(err, res) {
        if (done) return;
        done = true; clearTimeout(timer);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        s.remove();
        if (err) reject(err); else resolve(res);
      }
      window[cb] = function (res) { finish(res && res.ok ? null : new Error((res && res.error) || "sheet"), res); };
      s.onerror = function () { finish(new Error("network")); };
      s.src = SHOP.orderEndpoint + (SHOP.orderEndpoint.indexOf("?") < 0 ? "?" : "&") + "callback=" + cb + "&data=" + encodeURIComponent(JSON.stringify(payload));
      document.head.appendChild(s);
    });
  }
  // Hộp "Tin nhắn soạn sẵn" thu gọn (02/12: link tóm tắt rất dài làm bước chép – dán trông rối); tin nhắn chép đi vẫn đầy đủ
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-req-more]");
    if (!b) return;
    var open = b.closest("[data-req-box]").classList.toggle("is-open");
    b.setAttribute("aria-expanded", open);
    b.textContent = open ? "Thu gọn tin nhắn" : "Xem đầy đủ tin nhắn";
  });
  function initCheckout() {
    var root = $("[data-checkout]");
    var cart = getCart();
    if (!cart.length) {
      root.innerHTML = '<div class="empty" style="margin:30px 0;grid-column:1/-1"><h2>Giỏ hàng đang trống</h2><p class="muted">Chọn mẫu và size trước, rồi quay lại gửi yêu cầu cho shop.</p><div class="empty__actions"><a class="btn btn--grad" href="shop.html">Xem hàng sẵn</a>' + fbLink("Nhắn Facebook cho shop", "btn--ghost") + "</div></div>";
      return;
    }
    var form = $("[data-req-form]"), msgEl = $("[data-req-msg]"), linkEl = $("[data-req-link]"), statusEl = $("[data-req-status]");
    var saved = storage("slife_customer") || {};
    ["name", "province", "foot"].forEach(function (k) { if (saved[k] && form[k]) form[k].value = saved[k]; });
    form.note.value = storage("slife_note") || "";
    form.province.innerHTML = '<option value="">Chọn tỉnh / thành (không bắt buộc)</option>' + PROVINCES.map(function (x) { return "<option>" + x + "</option>"; }).join("");
    if (saved.province) form.province.value = saved.province;

    // Mã yêu cầu giữ nguyên khi giỏ không đổi — bấm nhiều lần không tạo yêu cầu trùng
    var sig = cart.map(function (it) { return it.id + "|" + it.size; }).join(",");
    var pending = storage("slife_req") || {};
    if (pending.sig !== sig) pending = { sig: sig, code: reqCode(), logged: false };
    storage("slife_req", pending);

    function current() {
      return {
        code: pending.code, items: cart,
        name: form.name.value.trim(), province: form.province.value, foot: form.foot.value.trim().replace(/\s*cm$/i, ""), note: form.note.value.trim(),
      };
    }
    function message(req) {
      var lines = req.items.map(function (it, i) {
        var p = BY_ID[it.id];
        return (i + 1) + ") " + p.name + "\n   Mã: " + (p.code || "—") + " · Size: " + it.size + " · " + money(itemPrice(p, it.size)) + "\n   " + shareUrl(p);
      });
      return "Chào shop, mình muốn mua (yêu cầu " + req.code + "):\n" + lines.join("\n") +
        "\nTạm tính: " + money(cartTotal(req.items)) +
        (req.foot ? "\nChân dài: " + req.foot + " cm" : "") +
        (req.name ? "\nTên: " + req.name : "") +
        (req.province ? "\nNhận hàng tại: " + req.province : "") +
        (req.note ? "\nGhi chú: " + req.note : "") +
        "\nNhờ shop xác nhận size, phí ship và tiền cọc giúp mình." +
        "\nXem tóm tắt: " + requestLink(req);
    }
    function refresh() {
      var req = current();
      msgEl.textContent = message(req);
      linkEl.href = requestLink(req);
      storage("slife_customer", { name: req.name, province: req.province, foot: req.foot });
      storage("slife_note", req.note);
    }
    function status(text, kind) { statusEl.hidden = !text; statusEl.className = "req__status" + (kind ? " is-" + kind : ""); statusEl.textContent = text || ""; }
    // Ghi sổ một lần cho mỗi mã yêu cầu (chống trùng ở cả web và Apps Script)
    function logOnce() {
      if (!SHOP.orderEndpoint || pending.logged) return;
      var req = current();
      status("Đang ghi yêu cầu " + req.code + " vào sổ của shop…");
      sendToSheet({
        code: req.code, time: new Date().toISOString(), name: req.name, province: req.province, foot: req.foot, note: req.note,
        total: cartTotal(req.items) * 1000, link: requestLink(req),
        items: req.items.map(function (it) { var p = BY_ID[it.id]; return { code: p.code || p.id, name: p.name, size: it.size, price: (itemPrice(p, it.size) || 0) * 1000 }; }),
      }).then(function () {
        pending.logged = true; storage("slife_req", pending);
        status("Đã ghi yêu cầu " + req.code + " vào sổ của shop. Đây chưa phải đơn đã xác nhận — shop xác nhận trong tin nhắn Facebook.", "ok");
      }, function () {
        status("Chưa ghi được vào sổ yêu cầu (mạng chậm hoặc lỗi). Không sao: bạn vẫn gửi tin nhắn qua Facebook bình thường, giỏ hàng vẫn được giữ.", "warn");
      });
    }

    $("[data-summary]").innerHTML = "<h2>Mẫu bạn chọn</h2>" +
      cart.map(function (it) {
        var p = BY_ID[it.id];
        return '<div class="co-item"><div class="co-item__img">' + media(p) + "</div><div>" + esc(fullName(p)) +
          '<br><small class="muted">Size ' + esc(it.size) + "</small></div><b>" + money(itemPrice(p, it.size)) + "</b></div>";
      }).join("") +
      '<div class="summary__row summary__total"><span>Tạm tính</span><span>' + money(cartTotal(cart)) + "</span></div>" +
      '<p class="muted" style="font-size:13.5px;margin:8px 0 0">Phí ship và tiền cọc: shop báo qua Facebook sau khi xác nhận size. Mua thêm đôi hoặc thêm size, bạn trao đổi trong tin nhắn.</p>' +
      '<a class="link" href="cart.html" style="display:inline-block;margin-top:10px">Sửa giỏ hàng</a>';

    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    $("[data-req-copy]").addEventListener("click", function () {
      refresh();
      copyText(msgEl.textContent).then(function () { toast("Đã sao chép — mở Facebook shop rồi dán vào tin nhắn"); });
      $("[data-req-copy]").classList.add("is-done");
      track("copy_message", { source: "gui_yeu_cau", code: pending.code, items: cart.length });
      logOnce();
    });
    $("[data-req-open]").href = SHOP.facebookChat;
    $("[data-req-open]").insertAdjacentHTML("afterbegin", I.fbc);
    $("[data-req-open]").addEventListener("click", function () {
      refresh();
      fbPending = msgEl.textContent;
      copyText(fbPending);
      toast("Đã chép tin nhắn — dán vào khung chat Facebook của shop");
      logOnce();
    });
    $("[data-req-sent]").addEventListener("click", function () {
      if (!confirm("Bạn đã dán và gửi tin nhắn cho shop trên Facebook chưa? Bấm OK để xoá giỏ hàng.")) return;
      var link = linkEl.href, code = pending.code;
      track("request_sent", { code: code, items: cart.length });
      setCart([]); storage("slife_note", ""); storage("slife_req", null);
      root.innerHTML = '<div class="req-done"><h2>Cảm ơn bạn</h2><p>Shop sẽ trả lời trong tin nhắn Facebook để xác nhận size, phí ship và tiền cọc cho yêu cầu <b>' + esc(code) + "</b>.</p>" +
        '<p class="muted">Đây là yêu cầu mua, chưa phải đơn đã xác nhận. Lưu link tóm tắt nếu cần xem lại: <a class="link" href="' + esc(link) + '">xem tóm tắt yêu cầu</a>.</p>' +
        '<div class="empty__actions">' + fbLink("Mở lại Facebook") + '<a class="btn btn--ghost" href="shop.html">Xem thêm giày</a></div></div>';
    });
    if (navigator.onLine === false) status("Thiết bị đang mất mạng. Giỏ hàng vẫn được giữ — khi có mạng, bấm Mở Facebook để gửi.", "warn");
    window.addEventListener("offline", function () { status("Mất kết nối mạng. Giỏ hàng vẫn được giữ — khi có mạng, bấm Mở Facebook để gửi.", "warn"); });
    refresh();
    track("begin_request", { items: cart.length, total: cartTotal(cart) * 1000 });
  }

  /* ---------- Trang tóm tắt yêu cầu (link riêng gửi kèm tin nhắn) ---------- */
  function initRequest() {
    var root = $("[data-request]"), data = null;
    try { data = b64decode(params().get("r") || ""); } catch (e) { data = null; }
    var items = data && Array.isArray(data.i) ? data.i.map(function (x) { return { p: findProduct(x[0]), size: String(x[1] || "") }; }).filter(function (x) { return x.p; }) : [];
    if (!items.length) {
      root.innerHTML = '<div class="empty" style="margin:30px 0"><h2>Không đọc được yêu cầu</h2><p class="muted">Link có thể bị cắt ngắn khi sao chép. Nhắn Facebook cho shop để được hỗ trợ.</p><div class="empty__actions">' + fbLink("Nhắn Facebook cho shop") + '<a class="btn btn--ghost" href="shop.html">Xem hàng sẵn</a></div></div>';
      return;
    }
    root.innerHTML = '<div class="req-view"><p class="req-view__note">' + I.info + "Đây là tóm tắt yêu cầu mua, <b>không phải trạng thái đơn</b>. Shop xác nhận size, phí ship và tiền cọc trong tin nhắn Facebook.</p>" +
      "<h1>Yêu cầu " + esc(data.c || "") + "</h1>" +
      items.map(function (x) {
        var p = x.p, still = p.sizes.some(function (s) { return s.s === x.size; });
        return '<div class="cart-item"><a class="cart-item__img" href="' + productUrl(p) + '">' + media(p) + "</a>" +
          '<div><a class="cart-item__name" href="' + productUrl(p) + '">' + esc(fullName(p)) + "</a>" +
          '<div class="cart-item__meta">Size ' + esc(x.size) + (still ? " · " + money(itemPrice(p, x.size)) + " (giá trên web lúc xem)" : "") + "</div>" +
          (still ? "" : '<div class="cart-item__warn">Size này hiện không còn trên web — shop sẽ tư vấn lựa chọn khác.</div>') + "</div></div>";
      }).join("") +
      '<dl class="req-view__info">' +
      (data.n ? "<dt>Tên</dt><dd>" + esc(data.n) + "</dd>" : "") +
      (data.p ? "<dt>Nhận hàng tại</dt><dd>" + esc(data.p) + "</dd>" : "") +
      (data.f ? "<dt>Chân dài</dt><dd>" + esc(data.f) + " cm</dd>" : "") +
      (data.t ? "<dt>Ghi chú</dt><dd>" + esc(data.t) + "</dd>" : "") + "</dl>" +
      '<div class="empty__actions" style="justify-content:flex-start">' + fbLink("Nhắn Facebook cho shop") + '<button type="button" class="btn btn--ghost" data-req-restore>Thêm các mẫu này vào giỏ</button></div></div>';
    $("[data-req-restore]", root).addEventListener("click", function () {
      items.forEach(function (x) { if (x.p.sizes.some(function (s) { return s.s === x.size; })) addToCart(x.p.id, x.size, 1); });
      openMini();
    });
  }

  /* ---------- Trang hướng dẫn size: lưu ý form + bảng size từ data/shop.js ---------- */
  function initGuide() {
    var steps = $("[data-measure-steps]");
    if (steps) steps.innerHTML = MEASURE_STEPS;
    var rows = $("[data-fit-rows]");
    if (rows) rows.innerHTML = FIT_NOTES.map(function (f) { return "<tr><td>" + esc(f.line) + "</td><td>" + esc(f.advice) + "</td></tr>"; }).join("");
    var box = $("[data-size-charts]");
    if (box) box.innerHTML = Object.keys(SIZE_CHARTS).filter(function (b) { return b !== "Jordan"; }).map(function (b) {
      return '<details class="chart"' + '><summary>' + I.ruler + "Bảng size " + esc(b) + (b === "Nike" ? " / Jordan" : "") + I.down.replace("<svg", '<svg class="chev"') + "</summary>" +
        sizeChartHtml({ brand: b, sizes: [] }) + "</details>";
    }).join("") || '<p class="muted">Shop đang cập nhật bảng size theo hãng.</p>';
  }

  /* ---------- Trang thông tin: điền thông tin shop vào chỗ [data-shop] ---------- */
  function fillShopInfo() {
    $all("[data-shop]").forEach(function (el) {
      var v = SHOP[el.dataset.shop];
      var row = el.closest("[data-shop-row]");
      if (!v) { if (row) row.hidden = true; return; }
      if (el.tagName === "A" && el.dataset.prefix) el.href = el.dataset.prefix + v;
      el.textContent = v;
    });
    $all("[data-shop-href]").forEach(function (el) {
      var v = SHOP[el.dataset.shopHref];
      var row = el.closest("[data-shop-row]");
      if (!v) { if (row) row.hidden = true; return; }
      el.href = v;
    });
  }

  // Dùng chung cho công cụ ảnh nội bộ (assets/js/anh.js, chỉ tải ở anh.html)
  window.SLIFE = { "$": $, "$all": $all, BY_ID: BY_ID, IMG_EXT: IMG_EXT, MAX_SHOTS: MAX_SHOTS, PRODUCTS: PRODUCTS, copyText: copyText, esc: esc, findImage: findImage, fullName: fullName, imgBase: imgBase, media: media, norm: norm, productUrl: productUrl, shotsOf: shotsOf, toast: toast,
    fromPrice: fromPrice, modal: modal, track: track, I: I };

  // Nút máy ảnh ở ô tìm kiếm: tìm mẫu bằng hình ảnh (assets/js/tim-anh.js, chỉ tải khi bấm)
  var imgSearch = null;
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest("[data-image-search]")) return;
    if (window.SLIFE.openImageSearch) { window.SLIFE.openImageSearch(); return; }
    if (imgSearch) return;
    imgSearch = document.createElement("script");
    imgSearch.src = "assets/js/tim-anh.js";
    imgSearch.onload = function () { window.SLIFE.openImageSearch(); };
    imgSearch.onerror = function () { imgSearch = null; toast("Chưa mở được, bạn kiểm tra mạng rồi thử lại"); };
    document.head.appendChild(imgSearch);
  });

  /* ---------- Hiệu ứng khi cuộn (chủ shop chọn): nền ba đốm màu shop trôi theo trang, khối nội dung hiện dần ----------
     Máy bật "giảm chuyển động" hoặc trình duyệt cũ: bỏ qua, nội dung hiện bình thường. */
  function scrollEffects() {
    if (REDUCED || !("IntersectionObserver" in window)) return;
    var ticking = false;
    function onScroll() {
      ticking = false;
      var max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      document.documentElement.style.setProperty("--sy", (scrollY / max).toFixed(4));
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    document.body.classList.add("has-aura");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    function watch() {
      $all(".sec__head, .brand-tile, .needs .need, .line-card, .perk, .grid .card, .consult, .faq details, .follow__in").forEach(function (el) {
        if (el.classList.contains("rv")) return;
        var sib = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
        el.style.setProperty("--i", Math.min(sib, 8));
        el.classList.add("rv");
        io.observe(el);
      });
    }
    watch();
    // Thẻ sản phẩm vẽ thêm khi lọc / sang trang: theo dõi tiếp
    new MutationObserver(function () { clearTimeout(watch.t); watch.t = setTimeout(watch, 60); }).observe(document.body, { childList: true, subtree: true });
  }

  // Chế độ app: mở lại sau hơn 30 phút thì tải lại trang cho thấy hàng mới nhất (app không có nút tải lại)
  if (APP) {
    var awayAt = 0;
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) awayAt = Date.now();
      else if (awayAt && Date.now() - awayAt > 30 * 60 * 1000) location.reload();
    });
  }

  /* ---------- Tự nhận bản web mới (27/12) ----------
     GitHub Pages cho máy giữ file cũ 10 phút, app trên iPhone lại không có nút tải lại: vừa sửa web xong, chủ shop mở app vẫn thấy bản cũ.
     Mỗi lần mở trang / quay lại app: hỏi máy chủ ngày đăng bản mới nhất (HEAD, vài trăm byte). Có bản mới thì tải mới các file dùng chung,
     file nào đổi thật thì tải lại trang một lần — chỉ khi khách chưa bắt đầu xem (chưa cuộn, chưa mở menu / hộp, không đang gõ). */
  function freshCheck() {
    if (!/^https?:$/.test(location.protocol) || !window.fetch) return;
    function mem(store, k, v) { try { if (v === undefined) return store.getItem(k); store.setItem(k, v); } catch (e) { return null; } }
    if (Date.now() - (+mem(sessionStorage, "slife_hoi") || 0) < 60000) return;
    mem(sessionStorage, "slife_hoi", Date.now());
    var t0 = Date.now(), here = location.href.split("#")[0];
    var files = $all('script[src], link[rel="stylesheet"]').map(function (el) { return el.src || el.href; })
      .filter(function (u) { return u.indexOf(location.origin + "/") === 0; });
    var main = files.filter(function (u) { return /app\.js$/.test(u); })[0];
    if (!main) return;
    function tag(r) { return r && r.ok ? (r.headers.get("etag") || r.headers.get("last-modified") || "").replace(/^W\//, "") : ""; }
    fetch(main, { method: "HEAD", cache: "no-store" }).then(function (r) {
      var day = r.ok && r.headers.get("last-modified");
      if (!day || day === mem(localStorage, "slife_ban")) return;
      return Promise.all(files.concat(here).map(function (u) {
        return fetch(u, { cache: "force-cache" }).then(function (old) {
          return fetch(u, { cache: "no-cache" }).then(function (now) { return Promise.all([old.text(), now.text()]).then(function (x) { return now.ok && tag(old) !== tag(now) && x[0] !== x[1]; }); });
        });
      })).then(function (diff) {
        mem(localStorage, "slife_ban", day);
        var busy = window.scrollY > 300 || Date.now() - t0 > 8000 || document.body.style.overflow === "hidden" || $(".modal, .lightbox") ||
          /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "") || /^(checkout|request)$/.test(document.body.dataset.page || "");
        if (diff.some(Boolean) && !busy && mem(sessionStorage, "slife_tai") !== day) { mem(sessionStorage, "slife_tai", day); location.reload(); }
      });
    }).catch(function () {}); // mất mạng: bỏ qua, web chạy như thường
  }
  window.addEventListener("load", function () { setTimeout(freshCheck, 400); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) freshCheck(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) freshCheck(); });

  /* ---------- Khởi động ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    $all("[data-static]").forEach(function (el) { el.remove(); }); // nội dung dựng sẵn cho máy đọc không chạy JavaScript
    loadAnalytics();
    renderChrome();
    fillShopInfo();
    var page = document.body.dataset.page;
    if (page === "home") initHome();
    if (page === "shop") initShop();
    if (page === "product") initProduct();
    if (page === "cart") initCart();
    if (page === "checkout") initCheckout();
    if (page === "request") initRequest();
    if (page === "guide") initGuide();
    scrollEffects();
  });
})();
