/* Tìm mẫu bằng hình ảnh (chủ shop yêu cầu 26/12). Chỉ tải khi bấm nút máy ảnh ở ô tìm kiếm.
   Ảnh được so ngay trên máy của người dùng, không gửi đi đâu:
   - assets/tim-anh/khoanh.onnx     khoanh từng đôi trong ảnh: DINOv2-small (Meta, Apache 2.0, 15 MB)
   - assets/tim-anh/nhan-dien.onnx.1 … .3  nhận mẫu: Marqo FashionSigLIP (Apache 2.0, 54 MB, cắt 3 phần)
   - assets/tim-anh/can-chinh.bin   phép căn chỉnh theo ảnh của shop (bỏ qua nền, ánh sáng, góc chụp)
   - assets/tim-anh/ort*         onnxruntime-web (Microsoft, giấy phép MIT) để chạy máy nhận diện trong trình duyệt
   - data/tim-anh.json + .bin    "dấu vân tay" của mọi ảnh sản phẩm, do scripts/tim_anh.py tạo
   Cách chuẩn bị ảnh ở đây (vuông, nền trắng, SIZE px) phải giống scripts/tim_anh.py. */
(function () {
  "use strict";
  var S = window.SLIFE, $ = S.$, $all = S.$all, esc = S.esc;
  var DIR = "assets/tim-anh/", SIZE = 224, RAW = 768, SHOW = 24;
  var ready = null, progress = function () {};
  function url(p) { return new URL(p, document.baseURI).href; }

  // Tải file lớn có báo phần trăm; giữ lại trong máy (Cache Storage) để lần sau mở nhanh
  // cuts: file được cắt thành mấy phần (<file>.1, .2…) vì nơi chứa web chỉ nhận file tối đa 25 MB; ở đây ghép lại
  function getBig(path, version, onPart, size, cuts) { // size: cỡ file thật (máy chủ gửi bản nén nên content-length nhỏ hơn)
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
    function joined() {
      var got = [], urls = [];
      for (var i = 0; i < cuts; i++) { got.push(0); urls.push(url(path + "." + (i + 1)) + "?v=" + version); }
      return Promise.all(urls.map(function (x, i) {
        return fetch(x).then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          if (!res.body || !res.body.getReader) return res.arrayBuffer().then(function (b) { return [new Uint8Array(b)]; });
          var rd = res.body.getReader(), parts = [];
          return rd.read().then(function step(r) {
            if (r.done) return parts;
            parts.push(r.value); got[i] += r.value.length;
            onPart(Math.min(1, got.reduce(function (a, n) { return a + n; }, 0) / size));
            return rd.read().then(step);
          });
        });
      })).then(function (all) {
        var out = new Uint8Array(size), o = 0;
        all.forEach(function (ps) { ps.forEach(function (p) { out.set(p, o); o += p.length; }); });
        if (o !== size) throw new Error("size");
        return out.buffer;
      });
    }
    function net() { return cuts ? joined() : fetch(u).then(read); }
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
  // Máy đã dùng bản trước: xoá bộ nhận diện cũ khỏi bộ nhớ
  function clean() {
    if (window.caches) caches.open("slife-tim-anh").then(function (c) {
      c.keys().then(function (ks) { ks.forEach(function (k) { if (/tim-anh\/model\.onnx/.test(k.url)) c.delete(k); }); });
    }).catch(function () { /* không sao */ });
  }
  function load() {
    if (ready) return ready;
    clean();
    ready = Promise.all([
      fetch(url("data/tim-anh.json"), { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("index"); return r.json(); }),
      window.ort ? 0 : script(url(DIR + "ort.wasm.min.js")),
    ]).then(function (a) {
      var info = a[0];
      window.ort.env.wasm.numThreads = 1;
      window.ort.env.wasm.wasmPaths = url(DIR);
      var done = [0, 0], all = info.size[0] + info.size[1];
      function part(i) { return function (x) { done[i] = x * info.size[i]; progress((done[0] + done[1]) / all); }; }
      return Promise.all([
        getBig("data/tim-anh.bin", info.v, function () {}),
        getBig(DIR + "khoanh.onnx", "1", part(0), info.size[0]),
        getBig(DIR + "nhan-dien.onnx", info.model, part(1), info.size[1], info.cuts),
        getBig(DIR + "can-chinh.bin", info.model, function () {}),
      ]).then(function (b) {
        var rows = info.n.reduce(function (a, x) { return a + x; }, 0);
        if (b[0].byteLength !== rows * info.dim) throw new Error("index size");
        progress(1);
        var opt = { executionProviders: ["wasm"] };
        return window.ort.InferenceSession.create(b[1], opt).then(function (find) {
          return window.ort.InferenceSession.create(b[2], opt).then(function (know) { return [find, know]; });
        }).then(function (s) {
          return { find: s[0], know: s[1], vec: new Int8Array(b[0]), cal: new Float32Array(b[3]), dim: info.dim, codes: info.codes, n: info.n, line: info.line, lines: info.lines };
        });
      });
    });
    ready.catch(function () { ready = null; });
    return ready;
  }

  // Phần ảnh đã chọn → ô vuông nền trắng SIZE px → dãy số cho máy nhận diện
  function tensor(img, box, know) { // know: cách đổi màu của bộ nhận mẫu (−1…1)
    var k = Math.max(box.w, box.h), c = document.createElement("canvas");
    // thu nhỏ từng nửa một để ảnh lớn không bị rỗ
    var cur = Math.max(SIZE, Math.min(k, SIZE * 8));
    c.width = c.height = cur;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, cur, cur);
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
    var mean = know ? [.5, .5, .5] : [.485, .456, .406], std = know ? [.5, .5, .5] : [.229, .224, .225];
    for (var i = 0; i < n; i++) for (var ch = 0; ch < 3; ch++) out[ch * n + i] = (px[4 * i + ch] / 255 - mean[ch]) / std[ch];
    return new window.ort.Tensor("float32", out, [1, 3, SIZE, SIZE]);
  }
  // tokens: 384 số cho cả ảnh, rồi 384 số cho từng ô trong lưới 16 × 16 (để khoanh); embed: 256 số của một mẫu (để so)
  function call(ses, t) {
    var f = {}; f[ses.inputNames[0]] = t;
    return ses.run(f).then(function (o) { return o[ses.outputNames[0]].data; });
  }
  function tokens(m, t) { return call(m.find, t); }
  function embed(m, t) {
    return call(m.know, t).then(function (raw) {
      var out = new Float32Array(m.dim), i, j, size = 0;
      for (i = 0; i < RAW; i++) size += raw[i] * raw[i];
      size = Math.sqrt(size) || 1;
      for (i = 0; i < RAW; i++) {
        var d = raw[i] / size - m.cal[RAW + i];
        for (j = 0; j < m.dim; j++) out[j] += d * m.cal[2 * RAW + i * m.dim + j];
      }
      var len = 0;
      for (j = 0; j < m.dim; j++) len += out[j] * out[j];
      len = Math.sqrt(len) || 1;
      for (j = 0; j < m.dim; j++) out[j] /= len;
      return out;
    });
  }

  /* ----- Tách từng đôi trong ảnh (ảnh ghép nhiều mẫu, ảnh chụp màn hình) -----
     Mỗi ô nhỏ được chấm "có phải sản phẩm không" (385 số cuối của can-chinh.bin), ghép thành bản đồ rồi khoanh từng mảng. */
  function starts(n, k) {
    var c = n <= k * 1.05 ? 1 : Math.ceil((n - k * .15) / (k * .85)), out = [];
    for (var i = 0; i < c; i++) out.push(c === 1 ? 0 : Math.round(i * (n - k) / (c - 1)));
    return out;
  }
  function blobs(P, W, H, th, only) {
    var seen = new Uint8Array(W * H), out = [];
    function ok(i) { return P[i] > th && !seen[i] && (!only || only[i]); }
    for (var s = 0; s < W * H; s++) if (ok(s)) {
      var st = [s], pts = []; seen[s] = 1;
      while (st.length) {
        var c = st.pop(), x = c % W; pts.push(c);
        [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W].forEach(function (d) { if (d >= 0 && d < W * H && ok(d)) { seen[d] = 1; st.push(d); } });
      }
      out.push(pts);
    }
    return out;
  }
  function detect(m, img) {
    var IW = img.naturalWidth, IH = img.naturalHeight, s = Math.min(IW, IH), G = 32 / s;
    if (Math.max(IW, IH) > s * 6) return Promise.resolve([]);
    var W = Math.max(1, Math.round(IW * G)), H = Math.max(1, Math.round(IH * G)), sum = new Float32Array(W * H), cnt = new Float32Array(W * H);
    var w = m.cal.subarray(2 * RAW + RAW * m.dim), h = 384;
    function pass(k) {
      var jobs = [];
      starts(IH, k).forEach(function (y) { starts(IW, k).forEach(function (x) { jobs.push([x, y]); }); });
      return jobs.reduce(function (p, j) {
        return p.then(function () { return tokens(m, tensor(img, { x: j[0], y: j[1], w: k, h: k })); }).then(function (v) {
          var z = new Float32Array(256);
          for (var c = 0; c < 256; c++) { var a = w[h]; for (var i = 0; i < h; i++) a += v[(c + 1) * h + i] * w[i]; z[c] = 1 / (1 + Math.exp(-a)); }
          var x0 = Math.round(j[0] * G), y0 = Math.round(j[1] * G), n = Math.round(k * G);
          for (var y = 0; y < n && y0 + y < H; y++) for (var x = 0; x < n && x0 + x < W; x++) { // phóng lưới 16 × 16 (nội suy)
            var u = Math.min(15, Math.max(0, (x + .5) * 16 / n - .5)), q = Math.min(15, Math.max(0, (y + .5) * 16 / n - .5));
            var ux = Math.floor(u), qy = Math.floor(q), u2 = Math.min(15, ux + 1), q2 = Math.min(15, qy + 1), fx = u - ux, fy = q - qy, at = (y0 + y) * W + x0 + x;
            sum[at] += (z[qy * 16 + ux] * (1 - fx) + z[qy * 16 + u2] * fx) * (1 - fy) + (z[q2 * 16 + ux] * (1 - fx) + z[q2 * 16 + u2] * fx) * fy;
            cnt[at]++;
          }
        });
      }, Promise.resolve());
    }
    function boxes() {
      var P = sum.map(function (v, i) { return cnt[i] ? v / cnt[i] : 0; }), all = [];
      blobs(P, W, H, .5).forEach(function (c) { // hai đôi sát nhau: siết ngưỡng để tách
        var only = new Uint8Array(W * H), parts = null; c.forEach(function (i) { only[i] = 1; });
        [.7, .85, .93].forEach(function (th) {
          if (parts) return;
          var d = blobs(P, W, H, th, only).filter(function (x) { return x.length > .22 * c.length; });
          if (d.length > 1) parts = d;
        });
        all = all.concat(parts || [c]);
      });
      var big = Math.max.apply(null, all.map(function (c) { return c.length; }).concat(0));
      return all.filter(function (c) { return c.length >= Math.max(6, .25 * big); }).map(function (c) {
        var x1 = W, y1 = H, x2 = 0, y2 = 0;
        c.forEach(function (i) { var x = i % W, y = (i - x) / W; x1 = Math.min(x1, x); x2 = Math.max(x2, x + 1); y1 = Math.min(y1, y); y2 = Math.max(y2, y + 1); });
        var px = .5 + (x2 - x1) * .03, py = .5 + (y2 - y1) * .05;
        x1 = Math.max(0, x1 - px) / W; y1 = Math.max(0, y1 - py) / H; x2 = Math.min(W, x2 + px) / W; y2 = Math.min(H, y2 + py) / H;
        return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
      });
    }
    return pass(s).then(function () {
      var b = boxes();
      // một đôi lớn giữa ảnh: đủ rõ; nhiều đôi hoặc đôi nhỏ: soi thêm lượt gần hơn
      if (b.length === 1 && Math.max(b[0].w * IW, b[0].h * IH) > .45 * s) return b;
      return pass(Math.floor(s * .6)).then(boxes);
    }).then(function (b) { // xếp theo thứ tự đọc: trên xuống, trái sang
      return b.sort(function (p, q) {
        var same = Math.abs(p.y + p.h / 2 - q.y - q.h / 2) < Math.min(p.h, q.h) * .5;
        return same ? p.x - q.x : p.y + p.h / 2 - q.y - q.h / 2;
      }).slice(0, 24);
    });
  }

  // Xếp hạng: điểm giống của từng mẫu + điểm của cả dòng. main: cùng dòng với mẫu đứng đầu hoặc giống gần bằng; more: còn lại
  function rank(m, q) {
    var row = 0, by = {}, lines = {}, list = [];
    S.PRODUCTS.forEach(function (p) { by[p.code || p.id] = p; });
    m.codes.forEach(function (c, i) {
      var best = -9;
      for (var k = 0; k < m.n[i]; k++, row++) {
        var s = 0, o = row * m.dim;
        for (var d = 0; d < m.dim; d++) s += q[d] * m.vec[o + d];
        if (s > best) best = s;
      }
      if (!by[c]) return;
      var l = m.line[i] < 0 ? "?" + i : m.line[i];
      list.push({ p: by[c], s: best / 400, l: l }); // 400: SCALE trong scripts/tim_anh.py
      (lines[l] = lines[l] || []).push(best / 400);
    });
    Object.keys(lines).forEach(function (l) {
      var v = lines[l].sort(function (a, b) { return b - a; }).slice(0, 3), s = v.reduce(function (a, b) { return a + b; }, 0);
      lines[l] = (s + (3 - v.length) * v[v.length - 1] * .6) / 3;
    });
    list.forEach(function (x) { x.t = x.s + .3 * lines[x.l]; });
    list.sort(function (a, b) { return b.t - a.t; });
    var top = list[0], max = Math.max.apply(null, list.map(function (x) { return x.s; })), main = [], near = [], more = [];
    list.forEach(function (x) {
      if (x.l === top.l && x.s > max * .35) main.push(x.p);
      else if (x.s === max) near.unshift(x.p);
      else (x.s >= max - .07 ? near : more).push(x.p);
    });
    // mẫu khác dòng mà giống nhất từng tấm ảnh: đứng thứ 2 (chỉ khi ảnh đủ rõ); các mẫu khác dòng còn lại xếp sau mẫu cùng dòng
    if (max >= .45 && near.length && list.some(function (x) { return x.p === near[0] && x.s === max; })) main.splice(1, 0, near.shift());
    more = near.concat(more);
    return { main: main.slice(0, SHOW), more: more.slice(0, SHOW), line: typeof top.l === "number" ? m.lines[top.l] : "", best: max };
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
      '<div data-ta-many hidden><p class="ta-many">Ảnh có nhiều mẫu. Chọn mẫu cần tìm:</p><div class="ta-pick" data-ta-pick></div></div><p class="ta-tip">Khung chưa đúng? Kéo khung sát vào một đôi rồi bấm “Tìm trong khung”.</p>' +
      '<div class="ta-act"><button type="button" class="btn btn--grad" data-ta-go>Tìm trong khung</button><button type="button" class="btn btn--ghost" data-ta-other>Ảnh khác</button></div></div>' +
      '<p class="ta-status" role="status" aria-live="polite" data-ta-status></p><ul class="ta-list" data-ta-list></ul>' +
      '<div data-ta-more hidden><button type="button" class="btn btn--ghost ta-rest" data-ta-rest>Xem thêm mẫu dòng khác gần giống</button><ul class="ta-list" data-ta-list2 hidden></ul><p class="ta-more">Không thấy đúng mẫu thì có thể web chưa có mẫu đó. Bạn nhắn ảnh cho shop để hỏi thêm nhé.</p></div></div>', "modal__box--wide");
    var root = m.el, inp = $("[data-ta-file]", root), img = $("[data-ta-img]", root), boxEl = $("[data-ta-box]", root);
    var status = $("[data-ta-status]", root), list = $("[data-ta-list]", root), more = $("[data-ta-more]", root), drop = $(".ta-drop", root), work = $(".ta-work", root);
    var many = $("[data-ta-many]", root), pick = $("[data-ta-pick]", root), list2 = $("[data-ta-list2]", root), rest = $("[data-ta-rest]", root), found = [];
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
        drop.hidden = true; work.hidden = false; box = tight(img); found = []; many.hidden = true; paint(); search(true);
      };
      img.onerror = function () { say("Trình duyệt không mở được ảnh này. Bạn chụp màn hình tấm ảnh rồi chọn ảnh chụp đó nhé."); };
      img.src = src;
    }
    function wait() { return new Promise(function (ok) { setTimeout(ok, 30); }); } // nhường màn hình vẽ chữ trước khi tính
    function choose(i) {
      var f = found[i]; box = { x: f.x, y: f.y, w: f.w, h: f.h }; paint();
      $all("button", pick).forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); });
    }
    function thumbs() {
      pick.innerHTML = ""; many.hidden = found.length < 2;
      if (found.length > 1) found.forEach(function (f, i) {
        var b = document.createElement("button"), c = document.createElement("canvas"), g = c.getContext("2d");
        var w = f.w * img.naturalWidth, h = f.h * img.naturalHeight, r = 176 / Math.max(w, h);
        c.width = c.height = 176; g.fillStyle = "#fff"; g.fillRect(0, 0, 176, 176); g.imageSmoothingQuality = "high";
        g.drawImage(img, f.x * img.naturalWidth, f.y * img.naturalHeight, w, h, (176 - w * r) / 2, (176 - h * r) / 2, w * r, h * r);
        b.type = "button"; b.setAttribute("aria-label", "Mẫu " + (i + 1) + " trong ảnh"); b.appendChild(c);
        b.addEventListener("click", function () { choose(i); search(); });
        pick.appendChild(b);
      });
    }
    // auto: ảnh vừa chọn, tự khoanh từng đôi trước; không auto: tìm đúng phần trong khung
    function search(auto) {
      var id = ++job, stop = {};
      function live() { if (id !== job) throw stop; }
      list.innerHTML = list2.innerHTML = ""; more.hidden = true;
      say(!ready ? "Đang tải bộ nhận diện (chỉ lần đầu, khoảng 70 MB)…" : "Đang tìm…");
      progress = function (x) { if (id === job) say(x < 1 ? "Đang tải bộ nhận diện (chỉ lần đầu, khoảng 70 MB): " + Math.round(x * 100) + "%" : "Đang tìm…"); };
      load().then(function (eng) {
        live(); say(auto ? "Đang khoanh mẫu trong ảnh…" : "Đang tìm…");
        return wait().then(function () { return auto ? detect(eng, img) : null; }).then(function (b) {
          live();
          if (b && b.length) {
            found = b; thumbs();
            var area = b.map(function (x) { return x.w * x.h; }), big = Math.max.apply(null, area);
            choose(area.findIndex(function (x) { return x > big / 1.5; }));
          }
          say("Đang tìm…");
          return wait();
        }).then(function () {
          var r = { x: box.x * img.naturalWidth, y: box.y * img.naturalHeight, w: box.w * img.naturalWidth, h: box.h * img.naturalHeight };
          return embed(eng, tensor(img, r, true)); // so thêm ảnh lật ngược chỉ đúng hơn ~2% mà chậm gấp đôi
        }).then(function (q) {
          live();
          var got = rank(eng, q);
          list.innerHTML = got.main.map(card).join(""); list2.innerHTML = got.more.map(card).join("");
          list2.hidden = true; rest.hidden = false; more.hidden = false;
          say(got.best < .4 ? "Ảnh chưa rõ hoặc web chưa có đúng mẫu này. Gần nhất" + (got.line ? " là dòng " + got.line : "") + ":" : got.line ? "Giống nhất là dòng " + got.line + ":" : "Các mẫu giống nhất:");
          // điện thoại: cuộn tới hàng chọn mẫu + kết quả, khỏi phải kéo xuống tìm
          var from = many.hidden ? status : many;
          if (status.getBoundingClientRect().bottom > innerHeight * .75) from.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
          S.track("image_search", { top: got.main[0] && got.main[0].code });
        });
      }).catch(function (e) {
        if (e === stop || id !== job) return;
        progress = function () {}; // file khác còn đang tải thì không ghi đè câu báo lỗi
        if (window.console) console.warn("tim-anh", e);
        say(/^file:/.test(location.protocol) ? "Tính năng này chạy trên web thật hoặc khi mở bằng xem-web.bat." : "Chưa tải được bộ nhận diện. Bạn kiểm tra mạng rồi bấm “Tìm trong khung” để thử lại.");
      });
    }
    inp.addEventListener("change", function () { use(inp.files[0]); inp.value = ""; });
    root.addEventListener("click", function (e) {
      var c = e.target.closest("[data-ta-copy]");
      if (c) S.copyText(c.dataset.taCopy).then(function () { S.toast("Đã chép mã " + c.dataset.taCopy); });
      if (e.target.closest("[data-ta-go]")) {
        // khung trùm nhiều đôi thì máy bị trộn hai mẫu: tìm đôi đầu tiên trong khung, các đôi khác bấm ở hàng ảnh nhỏ
        var inside = found.map(function (f, i) { return i; }).filter(function (i) {
          var cx = found[i].x + found[i].w / 2, cy = found[i].y + found[i].h / 2;
          return cx > box.x && cx < box.x + box.w && cy > box.y && cy < box.y + box.h;
        });
        if (inside.length > 1) choose(inside[0]);
        else $all("button", pick).forEach(function (b, k) { b.setAttribute("aria-pressed", k === inside[0] ? "true" : "false"); });
        search();
      }
      if (e.target.closest("[data-ta-rest]")) { list2.hidden = false; rest.hidden = true; }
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
