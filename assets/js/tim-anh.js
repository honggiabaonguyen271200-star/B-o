/* Tìm mẫu bằng hình ảnh (chủ shop yêu cầu 26/12). Chỉ tải khi bấm nút máy ảnh ở ô tìm kiếm.
   Ảnh được so ngay trên máy của người dùng, không gửi đi đâu:
   - assets/tim-anh/model.onnx   máy nhận diện DINOv2-small (Meta, giấy phép Apache 2.0, bản nén 13 MB)
   - assets/tim-anh/can-chinh.bin  phép căn chỉnh theo ảnh của shop (bỏ qua nền, ánh sáng, góc chụp)
   - assets/tim-anh/ort*         onnxruntime-web (Microsoft, giấy phép MIT) để chạy máy nhận diện trong trình duyệt
   - data/tim-anh.json + .bin    "dấu vân tay" của mọi ảnh sản phẩm, do scripts/tim_anh.py tạo
   Cách chuẩn bị ảnh ở đây (vuông, nền trắng, SIZE px) phải giống scripts/tim_anh.py. */
(function () {
  "use strict";
  var S = window.SLIFE, $ = S.$, esc = S.esc;
  var DIR = "assets/tim-anh/", SIZE = 224, RAW = 768, SHOW = 24;
  var ready = null, progress = function () {};
  function url(p) { return new URL(p, document.baseURI).href; }

  // Tải file lớn có báo phần trăm; giữ lại trong máy (Cache Storage) để lần sau mở nhanh
  function getBig(path, version, onPart, size) { // size: cỡ file thật (máy chủ gửi bản nén nên content-length nhỏ hơn)
    var u = url(path) + "?v=" + version;
    function read(res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      var total = size || 0;
      if (!res.body || !res.body.getReader || !total) return res.arrayBuffer();
      var rd = res.body.getReader(), got = 0, parts = [];
      return rd.read().then(function step(r) {
        if (r.done) {
          var out = new Uint8Array(got), o = 0;
          parts.forEach(function (p) { out.set(p, o); o += p.length; });
          return out.buffer;
        }
        parts.push(r.value); got += r.value.length; onPart(Math.min(1, got / total));
        return rd.read().then(step);
      });
    }
    function net() { return fetch(u).then(read); }
    if (!window.caches) return net();
    return caches.open("slife-tim-anh").then(function (c) {
      return c.match(u).then(function (hit) {
        if (hit) return hit.arrayBuffer();
        return net().then(function (buf) {
          c.keys().then(function (ks) { ks.forEach(function (k) { if (k.url.split("?")[0] === u.split("?")[0] && k.url !== u) c.delete(k); }); });
          c.put(u, new Response(buf)).catch(function () { /* máy hết chỗ: bỏ qua */ });
          return buf;
        });
      });
    }, net);
  }
  function script(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = function () { no(new Error("script")); };
      document.head.appendChild(s);
    });
  }
  function load() {
    if (ready) return ready;
    ready = Promise.all([
      fetch(url("data/tim-anh.json"), { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("index"); return r.json(); }),
      window.ort ? 0 : script(url(DIR + "ort.wasm.min.js")),
    ]).then(function (a) {
      var info = a[0];
      window.ort.env.wasm.numThreads = 1;
      window.ort.env.wasm.wasmPaths = url(DIR);
      return Promise.all([
        getBig("data/tim-anh.bin", info.v, function () {}),
        getBig(DIR + "model.onnx", info.model, function (x) { progress(x); }, info.size),
        getBig(DIR + "can-chinh.bin", info.model, function () {}),
      ]).then(function (b) {
        var rows = info.n.reduce(function (a, x) { return a + x; }, 0);
        if (b[0].byteLength !== rows * info.dim) throw new Error("index size");
        progress(1);
        return window.ort.InferenceSession.create(b[1], { executionProviders: ["wasm"] }).then(function (ses) {
          return { ses: ses, vec: new Int8Array(b[0]), cal: new Float32Array(b[2]), dim: info.dim, codes: info.codes, n: info.n };
        });
      });
    });
    ready.catch(function () { ready = null; });
    return ready;
  }

  // Phần ảnh đã chọn → ô vuông nền trắng SIZE px → dãy số cho máy nhận diện
  function tensor(img, box, flip) {
    var k = Math.max(box.w, box.h), c = document.createElement("canvas");
    // thu nhỏ từng nửa một để ảnh lớn không bị rỗ
    var cur = Math.max(SIZE, Math.min(k, SIZE * 8));
    c.width = c.height = cur;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, cur, cur);
    if (flip) { g.translate(cur, 0); g.scale(-1, 1); }
    var r = cur / k;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, box.x, box.y, box.w, box.h, (k - box.w) / 2 * r, (k - box.h) / 2 * r, box.w * r, box.h * r);
    while (cur > SIZE) {
      var nx = Math.max(SIZE, Math.round(cur / 2)), d = document.createElement("canvas");
      d.width = d.height = nx;
      var h = d.getContext("2d"); h.imageSmoothingQuality = "high";
      h.drawImage(c, 0, 0, nx, nx); c = d; cur = nx;
    }
    var px = c.getContext("2d").getImageData(0, 0, SIZE, SIZE).data, n = SIZE * SIZE, out = new Float32Array(3 * n);
    var mean = [.485, .456, .406], std = [.229, .224, .225];
    for (var i = 0; i < n; i++) for (var ch = 0; ch < 3; ch++) out[ch * n + i] = (px[4 * i + ch] / 255 - mean[ch]) / std[ch];
    return new window.ort.Tensor("float32", out, [1, 3, SIZE, SIZE]);
  }
  function embed(m, t) {
    var f = {}; f[m.ses.inputNames[0]] = t;
    return m.ses.run(f).then(function (o) {
      var h = RAW / 2, v = o[m.ses.outputNames[0]].data, cells = v.length / h, raw = new Float32Array(RAW), out = new Float32Array(m.dim), i, j;
      // nửa đầu: cả ảnh; nửa sau: trung bình các ô nhỏ — mỗi nửa đưa về cùng độ dài
      for (i = 0; i < h; i++) {
        raw[i] = v[i];
        for (j = 1; j < cells; j++) raw[h + i] += v[j * h + i];
      }
      [0, h].forEach(function (from) {
        var s = 0;
        for (i = 0; i < h; i++) s += raw[from + i] * raw[from + i];
        s = Math.sqrt(2 * s) || 1;
        for (i = 0; i < h; i++) raw[from + i] /= s;
      });
      for (i = 0; i < RAW; i++) {
        var d = raw[i] - m.cal[RAW + i];
        for (j = 0; j < m.dim; j++) out[j] += d * m.cal[2 * RAW + i * m.dim + j];
      }
      var len = 0;
      for (j = 0; j < m.dim; j++) len += out[j] * out[j];
      len = Math.sqrt(len) || 1;
      for (j = 0; j < m.dim; j++) out[j] /= len;
      return out;
    });
  }
  function rank(m, qs) {
    var best = {}, row = 0;
    m.codes.forEach(function (c, i) {
      for (var k = 0; k < m.n[i]; k++, row++) {
        for (var q = 0; q < qs.length; q++) {
          var s = 0, o = row * m.dim, v = qs[q];
          for (var d = 0; d < m.dim; d++) s += v[d] * m.vec[o + d];
          if (!(best[c] >= s)) best[c] = s;
        }
      }
    });
    var by = {};
    S.PRODUCTS.forEach(function (p) { by[p.code || p.id] = p; });
    return Object.keys(best).filter(function (c) { return by[c]; })
      .sort(function (a, b) { return best[b] - best[a]; }).map(function (c) { return by[c]; });
  }

  // Ảnh có viền một màu (ảnh nền trắng, ảnh chụp màn hình có dải đen) → khung ban đầu ôm sát phần có hình
  function tight(img) {
    var all = { x: 0, y: 0, w: 1, h: 1 }, k = 200 / Math.max(img.naturalWidth, img.naturalHeight);
    var W = Math.max(1, Math.round(img.naturalWidth * k)), H = Math.max(1, Math.round(img.naturalHeight * k));
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H);
    var px = g.getImageData(0, 0, W, H).data;
    function far(i, r) { return Math.max(Math.abs(px[i] - r[0]), Math.abs(px[i + 1] - r[1]), Math.abs(px[i + 2] - r[2])) > 26; }
    var bg = [px[0], px[1], px[2]], x1 = W, y1 = H, x2 = -1, y2 = -1;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (far(4 * (y * W + x), bg)) {
      if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y;
    }
    if ((x2 - x1) * (y2 - y1) < W * H * .04) return all;
    x1 = Math.max(0, x1 - 3) / W; y1 = Math.max(0, y1 - 3) / H; x2 = Math.min(W, x2 + 4) / W; y2 = Math.min(H, y2 + 4) / H;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }

  function card(p) {
    var sizes = p.sizes.map(function (s) { return s.s; }).join(" · ");
    return '<li class="ta-item"><a href="' + S.productUrl(p) + '"><span class="ta-item__img">' + S.media(p) + "</span>" +
      '<b class="ta-item__name">' + esc(p.name) + "</b></a>" +
      '<button type="button" class="ta-item__code" data-ta-copy="' + esc(p.code || "") + '" title="Sao chép mã">' + esc(p.code || "") + "</button>" +
      (p.inStock ? '<span class="ta-item__size">Size ' + esc(sizes) + '</span><span class="ta-item__price">' + S.fromPrice(p) + "</span>"
        : '<span class="ta-item__size">Tạm hết size</span>') + "</li>";
  }

  function open(file) {
    var m = S.modal('<h3>Tìm bằng hình ảnh</h3>' +
      '<div class="ta" data-ta><label class="ta-drop"><input type="file" accept="image/*" data-ta-file class="sr-only">' + S.I.camera +
      "<b>Chọn ảnh hoặc chụp ảnh</b><span>Ảnh chụp màn hình cũng được. Trên máy tính có thể kéo thả hoặc dán ảnh (Ctrl + V). Ảnh chỉ xử lý trên máy của bạn, không gửi đi đâu.</span></label>" +
      '<div class="ta-work" hidden><div class="ta-stage"><img alt="Ảnh bạn chọn" data-ta-img draggable="false">' +
      '<div class="ta-box" data-ta-box tabindex="0" role="group" aria-label="Khung chọn mẫu, kéo để di chuyển, kéo góc để đổi cỡ"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div>' +
      '<p class="ta-tip">Kéo khung sát vào đôi giày hoặc món đồ cần tìm để kết quả đúng hơn.</p>' +
      '<div class="ta-act"><button type="button" class="btn btn--grad" data-ta-go>Tìm trong khung</button><button type="button" class="btn btn--ghost" data-ta-other>Ảnh khác</button></div></div>' +
      '<p class="ta-status" role="status" aria-live="polite" data-ta-status></p><ul class="ta-list" data-ta-list></ul>' +
      '<p class="ta-more" data-ta-more hidden>Không thấy đúng mẫu? Kéo khung sát hơn rồi tìm lại, hoặc nhắn ảnh cho shop.</p></div>', "modal__box--wide");
    var root = m.el, inp = $("[data-ta-file]", root), img = $("[data-ta-img]", root), boxEl = $("[data-ta-box]", root);
    var status = $("[data-ta-status]", root), list = $("[data-ta-list]", root), more = $("[data-ta-more]", root), drop = $(".ta-drop", root), work = $(".ta-work", root);
    var box = { x: 0, y: 0, w: 1, h: 1 }, job = 0, src = null; // box: tỉ lệ 0–1 theo ảnh
    function say(t) { status.textContent = t; }
    function paint() {
      boxEl.style.left = box.x * 100 + "%"; boxEl.style.top = box.y * 100 + "%";
      boxEl.style.width = box.w * 100 + "%"; boxEl.style.height = box.h * 100 + "%";
    }
    function use(f) {
      if (!f) return;
      if (f.type && f.type.indexOf("image/") !== 0) { say("File này không phải ảnh. Bạn chọn ảnh JPG, PNG hoặc ảnh chụp màn hình nhé."); return; }
      job++;
      if (src) URL.revokeObjectURL(src);
      src = URL.createObjectURL(f);
      img.onload = function () {
        drop.hidden = true; work.hidden = false; box = tight(img); paint(); search();
      };
      img.onerror = function () { say("Trình duyệt không mở được ảnh này. Bạn chụp màn hình tấm ảnh rồi chọn ảnh chụp đó nhé."); };
      img.src = src;
    }
    function search() {
      var id = ++job, first = !ready;
      list.innerHTML = ""; more.hidden = true;
      say(first ? "Đang tải bộ nhận diện (chỉ lần đầu)…" : "Đang tìm…");
      progress = function (x) { if (id === job) say(x < 1 ? "Đang tải bộ nhận diện (chỉ lần đầu): " + Math.round(x * 100) + "%" : "Đang tìm…"); };
      load().then(function (eng) {
        if (id !== job) return;
        say("Đang tìm…");
        var b = { x: box.x * img.naturalWidth, y: box.y * img.naturalHeight, w: box.w * img.naturalWidth, h: box.h * img.naturalHeight };
        return new Promise(function (ok) { setTimeout(ok, 30); }).then(function () { return embed(eng, tensor(img, b, false)); }).then(function (a) {
          return embed(eng, tensor(img, b, true)).then(function (c) {
            if (id !== job) return;
            var got = rank(eng, [a, c]).slice(0, SHOW);
            list.innerHTML = got.map(card).join("");
            say("Các mẫu giống nhất, xếp từ giống nhiều đến giống ít:");
            more.hidden = false;
            S.track("image_search", { top: got[0] && got[0].code });
          });
        });
      }).catch(function (e) {
        if (id !== job) return;
        if (window.console) console.warn("tim-anh", e);
        say(/^file:/.test(location.protocol) ? "Tính năng này chạy trên web thật hoặc khi mở bằng xem-web.bat." : "Chưa tải được bộ nhận diện. Bạn kiểm tra mạng rồi bấm “Tìm trong khung” để thử lại.");
      });
    }
    inp.addEventListener("change", function () { use(inp.files[0]); inp.value = ""; });
    root.addEventListener("click", function (e) {
      var c = e.target.closest("[data-ta-copy]");
      if (c) S.copyText(c.dataset.taCopy).then(function () { S.toast("Đã chép mã " + c.dataset.taCopy); });
      if (e.target.closest("[data-ta-go]")) search();
      if (e.target.closest("[data-ta-other]")) inp.click();
      if (e.target.closest(".ta-item a")) m.close();
    });
    // Kéo khung / kéo góc (chuột và cảm ứng)
    var drag = null, MIN = 0.08;
    boxEl.addEventListener("pointerdown", function (e) {
      e.preventDefault(); boxEl.setPointerCapture(e.pointerId);
      drag = { h: e.target.dataset.h || "", x: e.clientX, y: e.clientY, b: { x: box.x, y: box.y, w: box.w, h: box.h }, r: img.getBoundingClientRect() };
    });
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    boxEl.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = (e.clientX - drag.x) / drag.r.width, dy = (e.clientY - drag.y) / drag.r.height, b = drag.b, h = drag.h;
      var x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
      if (!h) { x1 = clamp(b.x + dx, 0, 1 - b.w); y1 = clamp(b.y + dy, 0, 1 - b.h); x2 = x1 + b.w; y2 = y1 + b.h; }
      if (h && h.indexOf("w") >= 0) x1 = clamp(x1 + dx, 0, x2 - MIN);
      if (h && h.indexOf("e") >= 0) x2 = clamp(x2 + dx, x1 + MIN, 1);
      if (h && h.charAt(0) === "n") y1 = clamp(y1 + dy, 0, y2 - MIN);
      if (h && h.charAt(0) === "s") y2 = clamp(y2 + dy, y1 + MIN, 1);
      box = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; paint();
    });
    function drop1() { drag = null; }
    boxEl.addEventListener("pointerup", drop1); boxEl.addEventListener("pointercancel", drop1);
    boxEl.addEventListener("keydown", function (e) { // bàn phím: mũi tên di chuyển, Shift + mũi tên đổi cỡ
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      if (e.shiftKey) { box.w = clamp(box.w + d[0] * .04, MIN, 1 - box.x); box.h = clamp(box.h + d[1] * .04, MIN, 1 - box.y); }
      else { box.x = clamp(box.x + d[0] * .04, 0, 1 - box.w); box.y = clamp(box.y + d[1] * .04, 0, 1 - box.h); }
      paint();
    });
    root.addEventListener("dragover", function (e) { e.preventDefault(); });
    root.addEventListener("drop", function (e) { e.preventDefault(); use(e.dataTransfer.files[0]); });
    document.addEventListener("paste", function paste(e) {
      if (!document.contains(root)) { document.removeEventListener("paste", paste); return; }
      var f = [].filter.call((e.clipboardData && e.clipboardData.files) || [], function (x) { return x.type.indexOf("image/") === 0; })[0];
      if (f) { e.preventDefault(); use(f); }
    });
    if (file) use(file);
  }
  S.openImageSearch = open;
})();
