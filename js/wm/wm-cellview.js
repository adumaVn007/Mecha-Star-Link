/* wm-cellview.js — Worldmap Studio · "Địa hình sống" cho bản đồ mô hình Ô (model:"cell", patch-6).
   Gắn 5 tầng vào Studio mà KHÔNG viết lại renderer: tầng 1 (đất) + tầng 5 (mùa) = shader WebGL sẵn có; tầng 2/3/4 vẽ ở lớp canvas phủ (wm-livelayers.js).
   Bản đồ cũ (không có model:"cell") → mọi hàm ở đây thoát ngay, Studio chạy y như trước. Không ghi gì vào dữ liệu bản đồ (chỉ XEM THỬ). */
(function (g) {
  'use strict';
  var S = g.WMS, WMR = g.WMR, WML = g.WML, WM = g.WM;
  if (!S || !WMR || !WML || !WMR.LL || !S.live || !WML.MapSim) return;
  var $ = S.$, st = S.st, L = S.live, LL = WMR.LL, esc = S.esc, P = S.panels;
  var CV = S.cv = { layers: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, sim: null, world: null, auto: false, D: null, pending: false, drawn: 0, vegMax: 2600 };
  var NAMES = { 1: 'Đất nền', 2: 'Độ phì', 3: 'Thảm thực vật', 4: 'Vật thể / sự kiện', 5: 'Màu theo mùa', 6: 'Ô đất (công trình + trang trí)' };
  CV.NAMES = NAMES;
  function isCell() { return !!(st.world && st.world.model === 'cell'); }
  CV.isCell = isCell;
  CV.active = function () { return isCell() && L.on && !!CV.sim; };

  /* ---- ô sống theo bản đồ hiện tại ---- */
  function ensure() {
    var w = st.world; if (!w) return;
    if (CV.world !== w || !CV.sim || CV.sim.w !== w.w || CV.sim.h !== w.h) {
      CV.world = w; CV.auto = false;
      CV.sim = new WML.MapSim({ seed: L.seed, w: w.w, h: w.h, keyAt: function (x, y) { var t = WM.TERRAIN[w.tiles[y * w.w + x]]; return t ? WML.simKey(t.k) : null; } });
    }
    WMR.setCellModel(isCell());
    if (CV.sim.seed !== (L.seed | 0)) CV.sim.setSeed(L.seed);
    if (isCell() && !CV.auto) {   /* bản đồ Ô: tự bật "Thời gian & Sống" (giờ thật) */
      CV.auto = true;
      setTimeout(function () { var b = $('#bTime'); if (b && !L.on) b.click(); S.refresh(['cell']); if (P.renderTabs) P.renderTabs(); }, 0);
    }
  }
  var origBegin = S.liveBegin;
  S.liveBegin = function (now) {
    ensure(); var r = origBegin ? origBegin(now) : null;
    if (CV.active()) { CV.sim.setDay(L.day); CV.D = WML.date(L.day); if (!CV.layers[5] && r) r = { seaT: [0, 0, 0, 0], snow: 0 }; }
    var gl = $('#gl'), hide = isCell() && !CV.layers[1]; if (gl && (gl.style.visibility === 'hidden') !== hide) gl.style.visibility = hide ? 'hidden' : '';
    return r;
  };

  /* ---- vẽ ---- */
  var texC = {};
  function tex(k) { if (!k) return null; if (texC[k] !== undefined) return texC[k]; try { return (texC[k] = WMR.procTexture(k, 256)); } catch (e) { return (texC[k] = null); } }
  var gctx = null;
  function sprite(key, x, y, zz, gx, gy) {
    var a = st.assets[key] || WMR.kitVar(key, gx, gy) || WMR.kitAsset(key); if (!a || !a.src) return false;
    var im = S.getImg(a.src); if (!im) return !S.imgBad(a.src); var c = gctx, th = WMR.SZ ? WMR.SZ.th(key) : 0, w = th ? th * zz * im.naturalWidth / im.naturalHeight : 64 * (a.s || 1) * zz, h = th ? th * zz : w * im.naturalHeight / im.naturalWidth;   /* patch-6: cao theo bảng chuẩn WMR.SZ */
    if (a.flip) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(im, -w / 2, y - h, w, h); c.restore(); } else c.drawImage(im, x - w / 2, y - h, w, h);
    return true;
  }
  var ENV = { D: null, time: 0, tex: tex, sprite: sprite, img: function (src) { return S.getImg(src); } };
  var PR = function (x, y) { return S.g2s(x, y); };
  function prFor(z) { PR.k = z; PR.z = z; return PR; }
  function onScreen(x, y, v, m) { var p = S.g2s(x + .5, y + .5); return p[0] > -m && p[0] < v.cw + m && p[1] > -m && p[1] < v.ch + m * 2; }
  function nearCastle(w, x, y) {   /* quanh kinh đô/thành chừa trống tầng cây để không che ảnh thành */
    var dx, dy, p; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { p = w.placeAt(x + dx, y + dy); if (p && (dx === 0 && dy === 0 || p.kind === 'capital' || p.kind === 'city')) return true; } return false;
  }

  /* gọi đầu drawLabelsAndObjects: tầng 2 (độ phì) + nước lũ phủ sát mặt đất, trước mọi vật thể */
  S.cellGround = function (c, r, z) {
    if (!CV.active() || z < .4) return; var w = st.world, sim = CV.sim, v = st.view, x, y, q; gctx = c; ENV.D = CV.D; ENV.time = performance.now(); CV.pending = false; sim.budget = 320;
    var pr = prFor(z), n = 0, m = 40 * z + 30;
    for (y = r.y0; y <= r.y1; y++) for (x = r.x0; x <= r.x1; x++) {
      if (!onScreen(x, y, v, m)) continue; if (++n > 9000) return;
      q = sim.get(x, y, true); if (!q) { if (sim.budget <= 0 && sim.keyAt(x, y)) CV.pending = true; continue; }
      if (w.placeAt(x, y)) continue;
      if (CV.layers[2]) LL.fert(c, pr, q, ENV);
      if (CV.layers[4]) LL.flood(c, pr, q);
    }
    CV.drawn = n; if (CV.pending) S.redraw();
  };
  /* thêm ô có cây / vật thể vào danh sách sắp theo độ sâu */
  S.cellObjs = function (objs, r, z) {
    var w0 = st.world; if (isCell() && z >= .3 && CV.layers[6] && w0.lots && w0.lots.size) {   /* Ô đất: công trình + trang trí (không cần bật "Thời gian & Sống") */
      var v0 = st.view, m0 = 40 * z + 30; w0.lots.forEach(function (l) { if (l.x < r.x0 || l.x > r.x1 + 1 || l.y < r.y0 || l.y > r.y1 + 1 || !onScreen(l.x, l.y, v0, m0)) return; objs.push({ k: l.x + l.y + 1.05, lc: 1, lot: l }); });
    }
    if (!CV.active() || z < .5) return; var w = st.world, sim = CV.sim, v = st.view, x, y, q, n = 0, k = 0, m = 40 * z + 30;
    if (!CV.layers[3] && !CV.layers[4]) return;
    for (y = r.y0; y <= r.y1; y++) for (x = r.x0; x <= r.x1; x++) {
      if (!onScreen(x, y, v, m)) continue; q = sim.get(x, y, false); if (!q || w.placeAt(x, y)) continue; var lotHere = CV.layers[6] && w.lots && w.lots.has(y * w.w + x);
      var hv = CV.layers[3] && !lotHere && LL.hasVeg(q) && !nearCastle(w, x, y), ho = CV.layers[4] && LL.hasObj(q);
      if ((hv || ho) && ++k < CV.vegMax) objs.push({ k: x + y + 1, lc: q, v: hv, o: ho });
    }
  };
  S.cellDraw = function (c, o, z) {
    gctx = c; ENV.D = CV.D; ENV.time = performance.now(); var pr = prFor(z); if (o.lot) { WMR.LOT.draw(c, pr, o.lot, ENV); return; } if (o.v) LL.veg(c, pr, o.lc, ENV); if (o.o) LL.obj(c, pr, o.lc, ENV);
  };

  /* ---- hit-test ô sống (dùng cho panel "Ô đang chọn") ---- */
  CV.cellAt = function (x, y) { return CV.sim ? CV.sim.get(x, y, true) : null; };
  CV.selCell = function () { var t = st.sel && st.sel.tile; if (!t || !CV.sim) return null; CV.sim.budget = 5; return CV.sim.get(t.x, t.y, true); };

  /* ---- panel đáy: 🌱 Địa hình sống ---- */
  var STATE_NAME = { normal: 'Bình thường', ruined: 'Hoang tàn' }, LV_NAME = { lush: 'Tươi tốt', normal: 'Vừa', barren: 'Cằn cỗi', ruined: 'Hoang tàn' };
  function cellEvents() { return (WML.EVENTS || []).filter(function (e) { return e.terrain; }); }
  function exploded(el, q) {
    var D = WML.date(L.day), env = { D: D, time: performance.now(), tex: tex, sprite: null }, names = [['1', 'base'], ['2', 'fert'], ['3', 'veg'], ['4', 'obj'], ['5', 'season']];
    names.forEach(function (n) {
      var cv = el.querySelector('canvas[data-l="' + n[0] + '"]'); if (!cv) return; var c = cv.getContext('2d'), W = cv.width, H = cv.height; c.clearRect(0, 0, W, H);
      var k = W / 150, pr = function (x, y) { return [W / 2 + ((x - q.x) - (y - q.y)) * 32 * k * .9, H / 2 + ((x - q.x) + (y - q.y) - 1) * 16 * k * .9]; }; pr.k = k * .9; pr.z = k * .9;
      var cells = [], dx, dy; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { var cc = dx || dy ? CV.sim.get(q.x + dx, q.y + dy, true) : q; if (cc) cells.push(cc); }
      cells.sort(function (a, b) { return a.x + a.y - b.x - b.y; });
      gctx = c; env.sprite = sprite;
      cells.forEach(function (cc) { if (n[1] === 'base') LL.base(c, pr, cc, env); else if (n[1] === 'fert') { LL.base(c, pr, cc, { tex: tex, D: D }); c.globalAlpha = 1; LL.fert(c, pr, cc, env); } else if (n[1] === 'veg') LL.veg(c, pr, cc, env); else if (n[1] === 'obj') { LL.obj(c, pr, cc, env); LL.flood(c, pr, cc); } else if (n[1] === 'season') LL.season(c, pr, cc, env); });
    });
  }
  P.cell = function () {
    if (st.btab !== 'cell') return; var el = $('#bbody'), w = st.world; if (!w) return;
    if (!isCell()) { el.innerHTML = '<div class="row"><div class="m"><i>Bản đồ này chưa dùng mô hình Ô — mở <b>?map=v3</b> để xem “Địa hình sống”.</i></div></div>'; return; }
    var h = '<div class="row"><b>Tầng của ô</b>' + [1, 2, 3, 4, 5, 6].map(function (i) { return '<label title="' + NAMES[i] + '"><input type="checkbox" data-cl="' + i + '"' + (CV.layers[i] ? ' checked' : '') + '> ' + i + ' ' + NAMES[i] + '</label>'; }).join(' ') + '</div>';
    var zp = (function () { var it = st.sel.items.filter(function (x) { return x.t === 'place' && WMR.zoneN(x.o.kind); }); return it.length === 1 ? it[0].o : null; })();
    h += '<div class="row"><b>Lớp sở hữu</b><label><input type="checkbox" data-cz="show"' + (CV.showZones ? ' checked' : '') + '> Hiện viền vùng</label>' + (zp ? '<span>“' + esc(zp.name) + '”: <b>' + (zp.cells || []).length + '/' + WMR.zoneN(zp.kind) + '</b> ô</span><button data-cz="auto" title="Tự điền đủ ô, giữ ô đã tô">🧲 Tự điền</button><button data-cz="redo" title="Điền lại từ đầu">♻ Điền lại</button><button data-cz="clear">🧹 Xoá vùng</button><button data-cz="paint">🟩 Tô tay (O)</button>' : '<small>Chọn 1 địa điểm để xem / tô vùng sở hữu của nó.</small>') + '</div>';
    var q = CV.selCell(), t = st.sel.tile;
    if (!t) h += '<div class="row"><small>Bấm một ô trên bản đồ (công cụ Chọn) để xem dữ liệu sống của ô đó.</small></div>';
    else if (!q) h += '<div class="row"><small>Ô (' + t.x + ', ' + t.y + ') không mô phỏng (nước / tường).</small></div>';
    else {
      var own = w.zoneAt ? w.zoneAt(t.x, t.y) : null, T = WML.TERRAIN[q.terrain] || {}, lv = WML.level(q), pl = w.placeAt(t.x, t.y);
      h += '<div class="row"><div class="m"><b>Ô (' + q.x + ', ' + q.y + ')</b> · ' + esc(T.name || q.terrain) + (pl ? ' · 🏰 <b>' + esc(pl.name) + '</b>' : '') + (own ? ' · <span title="Ô thuộc địa điểm này">Thuộc <b>' + esc(own.name) + '</b></span>' : '') + '</div></div>';
      h += '<div class="row"><div class="m">Độ phì <b>' + Math.round(q.fertility) + '</b> (' + LV_NAME[lv] + ') · ' + (STATE_NAME[q.state] || q.state) + ' · tài nguyên ' + (q.res && q.res.type ? esc(q.res.type) + ' ' + Math.round(q.res.amount) + '/' + q.res.max : '—') + ' · vật thể ' + (q.obj ? esc(LL.OBJ_NAME[q.obj.type] || q.obj.type) : '—') + '</div></div>';
      h += '<div class="row"><b>Xem tách tầng</b><small>3×3 ô quanh ô đang chọn</small></div><div class="row" style="gap:6px;flex-wrap:wrap">' + [1, 2, 3, 4, 5].map(function (i) { return '<div style="text-align:center"><canvas data-l="' + i + '" width="150" height="110" style="background:#0d1519;border:1px solid #2f3f4a;border-radius:4px"></canvas><br><small>' + i + ' ' + NAMES[i] + '</small></div>'; }).join('') + '</div>';
      h += '<div class="row"><b>Ép sự kiện</b><select id="cvEv">' + cellEvents().map(function (e) { return '<option value="' + e.id + '">' + esc(e.name) + '</option>'; }).join('') + '</select><button data-cv="force">⚡ Ép lên ô này</button><button data-cv="clearf">✖ Bỏ mọi sự kiện ép</button><small>👁 chỉ xem thử — không lưu</small></div>';
      var evs = CV.sim.events.filter(function (e) { return e.x === q.x && e.y === q.y; }).slice(-6).reverse(), lg = (q.log || []).slice(-4).reverse();
      h += '<div class="row"><b>Nhật ký</b><div class="m">' + (evs.length || lg.length ? evs.map(function (e) { return 'Ngày ' + e.day + ' · ' + esc(e.name); }).concat(lg.map(function (l) { return typeof l === 'string' ? esc(l) : esc((l.day != null ? 'Ngày ' + l.day + ' · ' : '') + (l.text || '')); })).join('<br>') : '<small>Chưa có sự kiện gần đây.</small>') + '</div></div>';
    }
    h += '<div class="row"><b>Kiểm tra tất định</b><button data-cv="det">▶ Chạy kiểm tra</button><span id="cvDet"><small>So sánh bản mô phỏng đang chạy với một bản dựng lại từ đầu (cùng seed + ngày).</small></span></div>';
    el.innerHTML = h; if (q) exploded(el, q);
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#bbody [data-cz]'); if (!b) return; var a = b.dataset.cz, it = st.sel.items.filter(function (x) { return x.t === 'place' && WMR.zoneN(x.o.kind); }), p = it.length === 1 ? it[0].o : null;
    if (a === 'show') return; if (!p) return; if (a === 'auto') CV.zoneAuto(p, true); else if (a === 'redo') CV.zoneAuto(p, false); else if (a === 'clear') CV.zoneClear(p); else if (a === 'paint') S.setTool('zone');
  });
  document.addEventListener('change', function (e) { var z = e.target.closest && e.target.closest('#bbody [data-cz="show"]'); if (z) { CV.showZones = z.checked; S.redraw(); } });
  document.addEventListener('change', function (e) { var t = e.target.closest && e.target.closest('#bbody [data-cl]'); if (!t) return; CV.layers[+t.dataset.cl] = t.checked ? 1 : 0; S.redraw(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#bbody [data-cv]'); if (!b || !CV.sim) return; var a = b.dataset.cv, t = st.sel.tile;
    if (a === 'force' && t) { var id = $('#cvEv').value; CV.sim.force(t.x, t.y, id); S.toast('Đã ép sự kiện lên ô (' + t.x + ', ' + t.y + ') — chỉ xem thử'); S.redraw(); P.cell(); }
    else if (a === 'clearf') { CV.sim.clearForced(); S.redraw(); P.cell(); }
    else if (a === 'det') { var r = CV.determinism(); $('#cvDet').innerHTML = r.ok ? '<span class="ico-ok">✔ Khớp</span> <small>' + r.n + ' ô · chữ ký ' + r.sig + ' · ' + r.ms + ' ms</small>' : '<span class="ico-e">✖ LỆCH</span> <small>' + esc(r.msg) + '</small>'; }
  });
  /* dựng lại cùng vùng ô bằng 1 MapSim mới (cùng seed, ngày, sự kiện ép) và so chữ ký với bản đang chạy */
  CV.determinism = function () {
    var w = st.world, s = CV.sim, t = st.sel.tile || st.world.spawn, x0 = Math.max(0, t.x - 12), y0 = Math.max(0, t.y - 12), x1 = Math.min(w.w - 1, t.x + 12), y1 = Math.min(w.h - 1, t.y + 12), t0 = performance.now();
    var fresh = new WML.MapSim({ seed: s.seed, w: s.w, h: s.h, keyAt: s.keyAt }); s.forced.forEach(function (a, i) { fresh.forced.set(i, a.slice()); }); fresh.setDay(s.day);
    var a = s.signature(x0, y0, x1, y1), b = fresh.signature(x0, y0, x1, y1);
    return { ok: a === b, sig: a, n: (x1 - x0 + 1) * (y1 - y0 + 1), ms: Math.round(performance.now() - t0), msg: 'đang chạy ' + a + ' ≠ dựng lại ' + b };
  };

  /* ================= Công cụ "Sở hữu" (O): tô / xoá ô thuộc về 1 địa điểm ================= */
  var WMT = g.WMT;
  function zoneCell(a, c) { return a[0] === c.x && a[1] === c.y; }
  function placeSel(ctx) { var it = ctx.sel.items.filter(function (q) { return q.t === 'place' && WMR.zoneN(q.o.kind); }); return it.length === 1 ? it[0].o : null; }
  function why(w, p, c, taken) {
    var i = c.y * w.w + c.x; if (w.isBlockedCode(w.tiles[i])) return 'ô nước / núi / tường không thuê được';
    if (taken.has(i)) return 'ô đã thuộc địa điểm khác (hoặc có địa điểm)'; if (p.country && w.owner[i] !== p.country) return 'ô nằm ngoài quốc gia của địa điểm'; return 'ô không hợp lệ';
  }
  if (WMT && WMT.TOOLS) {
    WMT.TOOLS.zone = {
      name: 'Sở hữu (ô thuộc địa điểm)', key: 'O', icon: '🟩',
      hint: 'Chọn 1 Kinh đô/Thành/Trấn/Làng → bấm/kéo để tô ô thuộc về nó · bấm ô đã tô hoặc giữ Alt = xoá · “Tự điền” ở tab 🌱 Địa hình sống · chỉ dùng cho bản đồ Ô (?map=v3)',
      down: function (ctx, c, ev) {
        var w = ctx.world; this.st = null; if (!c || !w.inb(c.x, c.y)) return;
        if (!WMR.cellModel) { ctx.toast('Công cụ Sở hữu chỉ dùng cho bản đồ mô hình Ô (mở ?map=v3)'); return; }
        var p = placeSel(ctx), at = w.placeAt(c.x, c.y), ow = at || w.zoneAt(c.x, c.y);
        if ((!p || (at && at !== p)) && ow && WMR.zoneN(ow.kind)) { ctx.sel.items = [{ t: 'place', o: ow }]; ctx.sel.tile = null; ctx.selChanged(); ctx.toast('Đang chọn “' + ow.name + '” (' + (ow.cells || []).length + '/' + WMR.zoneN(ow.kind) + ' ô) — kéo để tô ô thuộc nó'); return; }
        if (!p) { ctx.toast('Chọn 1 địa điểm (Kinh đô / Thành / Trấn / Làng) trước'); return; }
        var cur = (p.cells || []).map(function (a) { return [a[0], a[1]]; }), has = cur.some(function (a) { return zoneCell(a, c); });
        this.st = { p: p, cells: cur, mode: has || ev.altKey ? 'del' : 'add', taken: WMR.zoneTaken(w, p), last: null, changed: 0, warned: false };
        this.apply(ctx, c);
      },
      apply: function (ctx, c) {
        var t = this.st, w = ctx.world, p = t.p, N = WMR.zoneN(p.kind); if (!w.inb(c.x, c.y) || (c.x === p.x && c.y === p.y)) return;
        var k = -1, j; for (j = 0; j < t.cells.length; j++) if (zoneCell(t.cells[j], c)) { k = j; break; }
        if (t.mode === 'del') { if (k >= 0) { t.cells.splice(k, 1); t.changed++; } }
        else {
          if (k >= 0) return;
          if (!WMR.zoneOK(w, p, c.x, c.y, t.taken)) { if (!t.warned) { t.warned = true; ctx.toast('Không tô được: ' + why(w, p, c, t.taken)); } return; }
          if (t.cells.length >= N) { if (!t.warned) { t.warned = true; ctx.toast('Đủ ' + N + ' ô rồi — xoá bớt ô rồi tô tiếp'); } return; }
          t.cells.push([c.x, c.y]); t.changed++;
        }
        CV.zonePrev = { p: p, cells: t.cells }; S.redraw();
      },
      move: function (ctx, c) {
        var t = this.st; if (!t || !c) return; var l = t.last || c, n = Math.max(Math.abs(c.x - l.x), Math.abs(c.y - l.y)), i;
        for (i = 1; i <= n; i++) this.apply(ctx, { x: Math.round(l.x + (c.x - l.x) * i / n), y: Math.round(l.y + (c.y - l.y) * i / n) });
        t.last = { x: c.x, y: c.y };
      },
      up: function (ctx) {
        var t = this.st; this.st = null; CV.zonePrev = null; if (!t) return; var w = ctx.world, N = WMR.zoneN(t.p.kind);
        if (t.changed) { t.cells.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; }); w.begin('Tô vùng sở hữu ' + t.p.name); w.editPlace(t.p, { cells: t.cells }); w.commit(); ctx.toast(t.p.name + ': đã tô ' + t.cells.length + '/' + N + ' ô'); }
        ctx.selChanged(true); S.redraw();
      },
      cancel: function () { this.st = null; CV.zonePrev = null; S.redraw(); },
      preview: function (ctx, c) { return c && ctx.world.inb(c.x, c.y) ? { cells: [c.y * ctx.world.w + c.x] } : null; }
    };
    if (WMT.ORDER && WMT.ORDER.indexOf('zone') < 0) WMT.ORDER.push('zone');
    if (S.cmd && !S.cmd.some(function (c) { return c.id === 'tool.zone'; })) S.cmd.push({ id: 'tool.zone', title: 'Công cụ: ' + WMT.TOOLS.zone.name, keys: ['O'], run: function () { S.setTool('zone'); }, o: { cat: 'Công cụ' } });   /* đăng ký lệnh + phím tắt O (CMD đã dựng trước khi file này nạp) */
  }
  /* tự điền / xoá vùng của địa điểm đang chọn (1 bước Undo) */
  CV.zoneAuto = function (p, keep) {
    var w = st.world, N = WMR.zoneN(p.kind); if (!N) return; var cells = WMR.zoneFill(w, p, N, keep ? (p.cells || []) : null);
    w.begin('Tự điền vùng sở hữu ' + p.name); w.editPlace(p, { cells: cells }); w.commit(); S.toast(p.name + ': ' + cells.length + '/' + N + ' ô' + (cells.length < N ? ' (hết đất đi được cùng quốc gia)' : '')); S.selChangedAll();
  };
  CV.zoneClear = function (p) { var w = st.world; w.begin('Xoá vùng sở hữu ' + p.name); w.editPlace(p, { cells: undefined }); w.commit(); S.selChangedAll(); };

  /* ---- viền vùng sở hữu + tooltip "Thuộc <tên>" ---- */
  CV.showZones = true; var zcache = {};
  function zoneEdgesOf(w, p, cells) { var sig = p.id + ':' + p.x + ',' + p.y + ':' + cells.length + ':' + cells.join(';'), e = zcache[p.id]; if (e && e.sig === sig) return e; var set = new Set(); set.add(p.y * w.w + p.x); cells.forEach(function (a) { set.add(a[1] * w.w + a[0]); }); return (zcache[p.id] = { sig: sig, set: set, edges: WMR.zoneEdges(set, w.w) }); }
  S.cellOverlay = function (c, z) {
    var w = st.world, v = st.view; if (!isCell() || z < .2 || !CV.showZones) return; var selP = placeSel({ sel: st.sel }), pv = CV.zonePrev;
    w.places.forEach(function (p) {
      if (!WMR.zoneN(p.kind)) return; var cells = pv && pv.p === p ? pv.cells : (p.cells || []); if (!cells.length) return;
      var q0 = S.g2s(p.x + .5, p.y + .5); if (q0[0] < -400 || q0[0] > v.cw + 400 || q0[1] < -300 || q0[1] > v.ch + 300) return;
      var e = zoneEdgesOf(w, p, cells), sel = p === selP, col = sel ? '#ffe08b' : ((w.countries[(p.country || 0) - 1] || {}).color || '#9ad'), W = w.w;
      c.save(); c.globalAlpha = sel ? .2 : .1; c.fillStyle = col; c.beginPath(); e.set.forEach(function (i) { var x = i % W, y = (i / W) | 0, a = S.g2s(x, y), b = S.g2s(x + 1, y), d = S.g2s(x + 1, y + 1), f = S.g2s(x, y + 1); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(f[0], f[1]); c.closePath(); }); c.fill();
      c.globalAlpha = sel ? 1 : .85; c.strokeStyle = col; c.lineWidth = sel ? 2.6 : 1.6; c.beginPath(); e.edges.forEach(function (s) { var a = S.g2s(s[0], s[1]), b = S.g2s(s[2], s[3]); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }); c.stroke(); c.restore();
    });
  };
  S.cellTag = function (h) {
    if (!isCell() || !h) return ''; var w = st.world, pl = w.placeAt(h.x, h.y), ow = w.zoneAt(h.x, h.y);
    return pl ? ' · 🏰 <b>' + esc(pl.name) + '</b>' : ow ? ' · Thuộc <b>' + esc(ow.name) + '</b>' : '';
  };
  (function tip() {
    var el = null, cvs = null;
    function hide() { if (el) el.style.display = 'none'; }
    document.addEventListener('mousemove', function (e) {
      if (!isCell()) { hide(); return; } cvs = cvs || document.getElementById('map'); if (!cvs || e.target !== cvs) { hide(); return; }
      var r = cvs.getBoundingClientRect(), c = S.cellAt(e.clientX - r.left, e.clientY - r.top), w = st.world, txt = c ? S.cellTag(c).replace(/^ · /, '').replace(/<[^>]+>/g, '') : '';
      if (!txt) { hide(); return; }
      if (!el) { el = document.createElement('div'); el.id = 'cvTip'; el.style.cssText = 'position:fixed;z-index:30;pointer-events:none;background:#101c23f2;border:1px solid #ffe08b;color:#ffe9a8;border-radius:5px;padding:2px 8px;font-size:12px'; document.body.appendChild(el); }
      el.textContent = txt; el.style.left = (e.clientX + 14) + 'px'; el.style.top = (e.clientY + 12) + 'px'; el.style.display = 'block';
    });
  })();
  /* bản đồ Ô: ẩn công cụ "Ô nhỏ nội thành" (J) — nội thành cũ không dùng ở mô hình Ô (code vẫn còn, không xoá) */
  (function hideLegacy() { var css = document.createElement('style'); css.textContent = 'body.cellmap #toolbar [data-t="sub"]{display:none}'; document.head.appendChild(css); setInterval(function () { document.body.classList.toggle('cellmap', isCell()); }, 400); })();


  /* ================= Ô ĐẤT: công cụ "Ô đất" (T) + tab 🏠 Ô đất =================
     Mỗi ô có tối đa 1 công trình chiếm `o` (5%–100%, tự do) + cây cối / trang trí ở phần còn lại. Dữ liệu: world.lots (wm-lots.js). */
  var LOT = WMR.LOT, LT = CV.lt = { b: 'house', v: 0, o: .5, p: 'sau', mode: 'place', dkey: 'd_tree', dsc: 1 };
  CV.lotSel = null;
  function lotSelObj() { var s = CV.lotSel, w = st.world; return s && w && w.lots ? w.lotAt(s.x, s.y) : null; }
  function lotPatch(patch, name) {   /* áp thay đổi lên Ô đất đang chọn (1 bước Undo) */
    var l = lotSelObj(); if (!l) return; var w = st.world; w.begin(name || 'Sửa Ô đất'); w.editLot(l.x, l.y, patch); w.commit(); S.redraw(); P.lot();
  }
  function loadTpl(l) { LT.b = l.b || ''; LT.v = l.v | 0; LT.o = l.o != null ? l.o : .5; LT.p = l.p || 'sau'; }
  function canLot(w, c) {
    if (!w.inb(c.x, c.y)) return 'ô ngoài bản đồ'; if (w.isBlockedCode(w.tiles[c.y * w.w + c.x])) return 'ô nước / núi / tường không đặt được Ô đất'; if (w.placeAt(c.x, c.y)) return 'ô này là ô của Kinh đô / Thành / Trấn / Làng'; return '';
  }
  var WMT2 = g.WMT;
  if (WMT2 && WMT2.TOOLS) {
    WMT2.TOOLS.lot = {
      name: 'Ô đất (công trình + trang trí)', key: 'T', icon: '🏠',
      hint: 'Chế độ ở tab 🏠 Ô đất · Đặt: bấm ô = đặt công trình (mức chiếm tự chọn) · Trang trí: bấm trong ô = thêm cây/đồ đúng chỗ, Shift+bấm = xoá cái gần nhất · Xoá: bấm ô · chỉ dùng cho bản đồ Ô (?map=v3)',
      down: function (ctx, c, ev) {
        var w = ctx.world; if (!c || !w.inb(c.x, c.y)) return;
        if (!WMR.cellModel) { ctx.toast('Công cụ Ô đất chỉ dùng cho bản đồ mô hình Ô (mở ?map=v3)'); return; }
        var q = S.s2g(ev.px, ev.py), u = Math.max(0, Math.min(1, q.gx - c.x)), v = Math.max(0, Math.min(1, q.gy - c.y)), cur = w.lotAt(c.x, c.y), why, n;
        CV.lotSel = { x: c.x, y: c.y };
        if (LT.mode === 'erase') { if (cur) { w.begin('Xoá Ô đất'); w.setLot(c.x, c.y, null); w.commit(); ctx.toast('Đã xoá Ô đất (' + c.x + ', ' + c.y + ')'); } CV.lotSel = null; }
        else if (LT.mode === 'decor') {
          if ((why = canLot(w, c))) { ctx.toast(why); return; }
          var l = cur ? LOT.clone(cur) : { x: c.x, y: c.y, b: '', v: 0, o: .5, p: 'sau', s: 0 }, d = LOT.decor(l).map(function (q2) { return q2.slice(); });
          if (ev.shift) { n = LOT.nearDecor(l, u, v, .16); if (n < 0) { ctx.toast('Không có trang trí nào gần chỗ bấm'); return; } d.splice(n, 1); }
          else d.push([LT.dkey, Math.round(u * 100) / 100, Math.round(v * 100) / 100, LT.dsc]);
          l.d = d; w.begin(ev.shift ? 'Xoá trang trí' : 'Thêm trang trí'); if (!l.b && !d.length) w.setLot(c.x, c.y, null); else w.setLot(c.x, c.y, l); w.commit();
        } else {
          if ((why = canLot(w, c))) { ctx.toast(why); return; }
          if (cur && !ev.shift) { loadTpl(cur); ctx.toast('Đang chọn Ô đất (' + c.x + ', ' + c.y + ') — chỉnh ở tab 🏠 Ô đất · Shift+bấm = đè bằng mẫu hiện tại'); }
          else { var nl = LOT.make(c.x, c.y, LT); if (cur && Array.isArray(cur.d)) nl.d = cur.d; if (cur) nl.s = cur.s | 0; w.begin('Đặt Ô đất ' + (LOT.by[LT.b] || { name: '' }).name); w.setLot(c.x, c.y, nl); w.commit(); }
        }
        S.redraw(); if (st.btab === 'lot') P.lot();
      },
      move: function () { }, up: function () { }, cancel: function () { },
      preview: function (ctx, c) { return c && ctx.world.inb(c.x, c.y) ? { cells: [c.y * ctx.world.w + c.x] } : null; }
    };
    if (WMT2.ORDER && WMT2.ORDER.indexOf('lot') < 0) WMT2.ORDER.push('lot');
    if (S.cmd && !S.cmd.some(function (c) { return c.id === 'tool.lot'; })) S.cmd.push({ id: 'tool.lot', title: 'Công cụ: ' + WMT2.TOOLS.lot.name, keys: ['T'], run: function () { S.setTool('lot'); st.btab = 'lot'; if (P.renderTabs) P.renderTabs(); }, o: { cat: 'Công cụ' } });
  }

  P.lot = function () {
    if (st.btab !== 'lot') return; var el = $('#bbody'), w = st.world; if (!w) return;
    if (!isCell()) { el.innerHTML = '<div class="row"><div class="m"><i>Bản đồ này chưa dùng mô hình Ô — mở <b>?map=v3</b> để thiết kế Ô đất.</i></div></div>'; return; }
    var sel = lotSelObj(), b = LOT.by[LT.b], nv = LOT.variants(b), h = '';
    var modes = [['place', '🏠 Đặt công trình'], ['decor', '🌳 Trang trí'], ['erase', '🧹 Xoá Ô đất']];
    h += '<div class="row"><b>Chế độ (phím T)</b>' + modes.map(function (m) { return '<button data-lt="mode" data-v="' + m[0] + '"' + (LT.mode === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>'; }).join('') + '<small>' + (sel ? 'Đang chọn ô (' + sel.x + ', ' + sel.y + '): <b>' + esc(LOT.label(sel)) + '</b> — chỉnh bên dưới là sửa luôn ô này' : 'Chưa chọn Ô đất — chỉnh bên dưới là đổi mẫu cho lần đặt tiếp theo') + '</small></div>';
    var grp = { nha: 'Nhà ở / quán', congnang: 'Công trình công năng' }, opts = '<option value=""' + (!LT.b ? ' selected' : '') + '>— Không công trình (chỉ trang trí) —</option>';
    Object.keys(grp).forEach(function (gk) { opts += '<optgroup label="' + grp[gk] + '">' + LOT.cat.buildings.filter(function (q) { return q.group === gk; }).map(function (q) { return '<option value="' + q.id + '"' + (LT.b === q.id ? ' selected' : '') + '>' + esc(q.name) + '</option>'; }).join('') + '</optgroup>'; });
    h += '<div class="row"><b>Công trình</b><select data-lt="b">' + opts + '</select>' + (b ? '<b>' + esc(b.variantName || 'Kiểu') + '</b>' + Array.apply(null, Array(nv)).map(function (_, i) { return '<button data-lt="v" data-v="' + i + '"' + ((LT.v | 0) % nv === i ? ' class="on"' : '') + '>' + (i + 1) + '</button>'; }).join('') + '<small>' + esc(b.hint || '') + '</small>' : '') + '</div>';
    if (b) {
      var pc = Math.round(LOT.clampO(LT.o) * 100);
      h += '<div class="row"><b>Mức chiếm ô</b><input type="range" min="5" max="100" step="1" value="' + pc + '" data-lt="o" style="width:220px"><input type="number" min="5" max="100" step="1" value="' + pc + '" data-lt="on" style="width:58px">%' + [25, 50, 75, 98].map(function (q) { return '<button data-lt="oq" data-v="' + q + '">' + q + '%</button>'; }).join('') + '<small>tự do 5–100%, không cố định · còn lại là cây / trang trí</small></div>';
      h += '<div class="row"><b>Vị trí bệ</b><select data-lt="p">' + Object.keys(LOT.ANCHORS).map(function (k) { return '<option value="' + k + '"' + ((LT.p || 'sau') === k ? ' selected' : '') + '>' + LOT.ANCHORS[k] + '</option>'; }).join('') + '</select></div>';
    }
    h += '<div class="row"><b>Trang trí</b><select data-lt="dkey">' + LOT.DECOR.map(function (q) { return '<option value="' + q[0] + '"' + (LT.dkey === q[0] ? ' selected' : '') + '>' + esc(q[1]) + '</option>'; }).join('') + '</select>cỡ ×<input type="number" min=".5" max="2" step=".05" value="' + LT.dsc + '" data-lt="dsc" style="width:58px">' +
      '<button data-lt="reroll" title="Rải lại cây cối ngẫu nhiên (xoá phần đặt tay)">🎲 Rải lại tự động</button><button data-lt="manual" title="Chuyển trang trí tự rải thành đặt tay để sửa từng cái">✋ Chuyển đặt tay</button><button data-lt="cleard">🧹 Xoá hết trang trí</button><button data-lt="del">🗑 Xoá Ô đất</button></div>';
    var cnt = w.lots ? w.lots.size : 0; h += '<div class="row"><small>Bản đồ có <b>' + cnt + '</b> Ô đất. Bệ công trình = hình vuông cạnh √mức chiếm. Tầng “6 Ô đất” bật/tắt ở tab 🌱.</small></div>';
    el.innerHTML = h;
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#bbody [data-lt]'); if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return; var a = b.dataset.lt, v = b.dataset.v, sel = lotSelObj(), w = st.world;
    if (a === 'mode') { LT.mode = v; S.setTool('lot'); P.lot(); }
    else if (a === 'v') { LT.v = +v; if (sel) lotPatch({ v: +v }, 'Đổi hướng/cấp'); else P.lot(); }
    else if (a === 'oq') { LT.o = +v / 100; if (sel) lotPatch({ o: LT.o }, 'Đổi mức chiếm ô'); else P.lot(); }
    else if (a === 'reroll') { if (!sel) return S.toast('Chọn 1 Ô đất trước'); lotPatch({ s: ((sel.s | 0) + 1) % 1000, d: undefined }, 'Rải lại trang trí'); }
    else if (a === 'manual') { if (!sel) return S.toast('Chọn 1 Ô đất trước'); lotPatch({ d: LOT.decor(sel).map(function (q) { return q.slice(); }) }, 'Chuyển trang trí sang đặt tay'); }
    else if (a === 'cleard') { if (!sel) return S.toast('Chọn 1 Ô đất trước'); lotPatch({ d: [] }, 'Xoá hết trang trí'); }
    else if (a === 'del') { if (!sel) return S.toast('Chọn 1 Ô đất trước'); w.begin('Xoá Ô đất'); w.setLot(sel.x, sel.y, null); w.commit(); CV.lotSel = null; S.redraw(); P.lot(); }
  });
  document.addEventListener('input', function (e) { var r = e.target.closest && e.target.closest('#bbody [data-lt="o"]'); if (r) { var n = document.querySelector('#bbody [data-lt="on"]'); if (n) n.value = r.value; } });
  document.addEventListener('change', function (e) {
    var t = e.target.closest && e.target.closest('#bbody [data-lt]'); if (!t || (t.tagName !== 'SELECT' && t.tagName !== 'INPUT')) return; var a = t.dataset.lt, sel = lotSelObj();
    if (a === 'b') { LT.b = t.value; LT.v = 0; if (!sel && LOT.DEF_O[LT.b]) LT.o = LOT.DEF_O[LT.b]; if (sel) lotPatch({ b: LT.b, v: 0 }, 'Đổi công trình'); else P.lot(); }
    else if (a === 'o' || a === 'on') { var q = Math.max(5, Math.min(100, +t.value || 50)) / 100; LT.o = q; if (sel) lotPatch({ o: q }, 'Đổi mức chiếm ô'); else P.lot(); }
    else if (a === 'p') { LT.p = t.value; if (sel) lotPatch({ p: t.value }, 'Đổi vị trí bệ'); else P.lot(); }
    else if (a === 'dkey') LT.dkey = t.value; else if (a === 'dsc') LT.dsc = Math.max(.5, Math.min(2, +t.value || 1));
  });
  /* viền Ô đất đang chọn + bệ công trình + chấm trang trí */
  var origOverlay = S.cellOverlay;
  S.cellOverlay = function (c, z) {
    if (origOverlay) origOverlay(c, z); var l = lotSelObj(); if (!isCell() || !l || st.tool !== 'lot') return;
    var fp = LOT.footprint(l), pt = function (u, v) { return S.g2s(l.x + u, l.y + v); }, a = pt(0, 0), b = pt(1, 0), d = pt(1, 1), f = pt(0, 1);
    c.save(); c.strokeStyle = '#7fe0ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(f[0], f[1]); c.closePath(); c.stroke();
    if (LOT.hasB(l)) { var q = [pt(fp.u0, fp.v0), pt(fp.u1, fp.v0), pt(fp.u1, fp.v1), pt(fp.u0, fp.v1)]; c.setLineDash([5, 4]); c.strokeStyle = '#ffe08b'; c.fillStyle = 'rgba(255,224,139,.14)'; c.beginPath(); q.forEach(function (p2, i) { i ? c.lineTo(p2[0], p2[1]) : c.moveTo(p2[0], p2[1]); }); c.closePath(); c.fill(); c.stroke(); c.setLineDash([]); }
    if (LT.mode === 'decor') LOT.decor(l).forEach(function (q2) { var p3 = pt(q2[1], q2[2]); c.fillStyle = '#ff7a7a'; c.beginPath(); c.arc(p3[0], p3[1], 3, 0, 7); c.fill(); });
    c.restore();
  };
  /* tên ô đất khi rê chuột + panel Ô đang chọn */
  var origTag = S.cellTag; S.cellTag = function (h) { var t = origTag ? origTag(h) : ''; if (!isCell() || !h) return t; var l = st.world.lotAt && st.world.lotAt(h.x, h.y); return l ? t + ' · 🏠 <b>' + esc(LOT.label(l)) + '</b>' : t; };

  /* cập nhật panel khi đổi ô chọn */
  var origSel = S.selChangedAll; if (origSel) S.selChangedAll = function () { origSel(); if (isCell() && st.btab === 'cell') S.refresh(['cell']); };
})(typeof window !== 'undefined' ? window : globalThis);
