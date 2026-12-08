/* wm-studio.js — lõi "MSL Worldmap Studio": viewport, nhập liệu, lệnh, menu, dock, dữ liệu/GitHub.
   Bố cục & thao tác mượn từ Unity (Scene view, Tile Palette, Hierarchy/Inspector), Unreal (Viewport Show flags/View modes, Outliner/Details,
   Content Browser, Map Check, Undo History, Command search) và Godot (TileMap tools, layer lock). Panel nằm trong wm-panels.js. */
(function (g) {
  'use strict';
  var WM = g.WM, WMC = g.WMC, WMR = g.WMR, WMT = g.WMT, WMK = g.WMK, VG = g.VG = g.VG || {};
  VG.cfg = VG.cfg || { writable: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  /* ?map=v2 → mở bản đồ ô đất mới (database/worldmap-v2.json), bản nháp riêng; không có tham số = bản cũ */
  var MAPQ = (function () { try { return (new URLSearchParams(location.search).get('map') || '').replace(/[^a-z0-9_-]/gi, ''); } catch (e) { return ''; } })();
  var PATHS = { map: MAPQ ? 'database/worldmap-' + MAPQ + '.json' : 'database/worldmap.json', assets: 'database/worldmap-assets.json' }, DRAFT = MAPQ ? 'vg_wm_draft_' + MAPQ : 'vg_wm_draft_v1', ASSET_DIR = 'assets/worldmap/', LAYOUT = 'wm_studio_layout_v1';
  if (VG.cfg.writable) VG.cfg.writable.push(PATHS.map, PATHS.assets);

  var S = g.WMS = { PATHS: PATHS, ASSET_DIR: ASSET_DIR, esc: esc, $: $, $$: $$, panels: {} };
  var st = S.st = {
    world: null, ground: null, assets: {}, style: { wallH: 1, wallRough: 0 }, view: { cw: 0, ch: 0, dpr: 1, zoom: .6, camx: 0, camy: 0, time: 0 },
    opt: { moveKids: true, subFn: 'house', subLock: false, layer: 'terrain', terrain: 'grass', country: 1, landOnly: true, protect: true, cleanDecos: true, size: 3, shape: 'circle', rectFill: true, wallH: 0, wallH2: 3, wallRamp: false, density: .35, spacing: 2, mountRock: true, deco: 'tree', decoAuto: false, kind: 'city', placeName: '', realmCfg: {}, citySize: 'L', ring: true, gate: 'sw', compound: true, cW: 20, cH: 20, cSkew: 0 },
    tool: 'select', sel: { items: [], tile: null, region: null },
    layers: { terrain: { visible: true, locked: false, name: 'Địa hình' }, owner: { visible: true, locked: false, name: 'Quốc gia' }, decos: { visible: true, locked: false, name: 'Icon' }, places: { visible: true, locked: false, name: 'Địa điểm' } },
    flags: { tile: true, grid: false, chunks: false, tint: false, borders: true, objects: true, labels: true, cliffs: true, minimap: true, stats: true, anim: false, fx: false, birds: 1, issues: true },
    mode: 0, clip: null, hover: null, check: null, logs: [], bookmarks: {}, space: false
  };
  var MODES = ['Lit', 'Flat (palette)', 'Ownership', 'Collision', 'Layer ID'];
  S.MODES = MODES;
  var ctx = S.ctx = { opt: st.opt, sel: st.sel, layers: st.layers, marquee: null, clip: null, rng: Math.random,
    toast: function (m) { S.toast(m); }, confirm: function (m, y) { S.confirm(m, y); },
    selChanged: function (soft) { S.redraw(); S.refresh(soft ? ['details', 'cell'] : ['details', 'outliner', 'cell']); }, paletteChanged: function () { S.refresh(['palette']); },
    setTool: function (t) { S.setTool(t); } };
  ctx.artHit = function (px, py) { return S.artHit(px, py); };
  ctx.s2g = function (px, py) { return S.s2g(px, py); };
  Object.defineProperty(ctx, 'world', { get: function () { return st.world; } });

  /* ---------------- Toast / Log / Modal ---------------- */
  var tt = 0;
  S.toast = function (m, sev) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 2200); S.log(m, sev || 'i', true); };
  S.log = function (m, sev, quiet) { st.logs.push({ t: Date.now(), m: String(m), sev: sev || 'i' }); if (st.logs.length > 400) st.logs.shift(); if (!quiet) S.refresh(['log']); else S.refresh(['log']); };
  S.modal = function (title, html, btns) {
    var b = $('#box'); b.innerHTML = '<h2>' + esc(title) + '</h2>' + html + '<div class="acts" id="macts"></div>'; var a = $('#macts');
    (btns || [{ t: 'Đóng' }]).forEach(function (x) { var e = document.createElement('button'); e.textContent = x.t; if (x.c) e.className = x.c; e.onclick = function () { if (x.keep !== true) S.closeModal(); if (x.f) x.f(); }; a.appendChild(e); });
    $('#ovl').classList.add('show'); return b;
  };
  S.closeModal = function () { $('#ovl').classList.remove('show'); };
  S.confirm = function (msg, yes, label) { S.modal('Xác nhận', '<p>' + msg + '</p>', [{ t: 'Hủy' }, { t: label || 'Đồng ý', c: 'pri', f: yes }]); };
  S.notice = function (ok, title, msg) { S.modal((ok ? '✔ ' : '✖ ') + title, '<p class="' + (ok ? 'ok' : 'bad') + '">' + msg + '</p>'); };

  /* ---------------- Ảnh (sprite/icon) ---------------- */
  var imgs = {};
  S.getImg = function (src) { var i = imgs[src]; if (i) return i.ok ? i.el : null; var el = new Image(); if (WMR.needCors(src)) el.crossOrigin = 'anonymous'; imgs[src] = { el: el, ok: false }; el.onload = function () { imgs[src].ok = true; S.redraw(); S.refresh(['content']); }; el.onerror = function () { imgs[src].bad = true; clearTimeout(S._bt); S._bt = setTimeout(function () { var b = S.badImgs(); if (b.length) S.log('Không tải được ' + b.length + ' ảnh, ví dụ: ' + b[0].slice(0, 90), 'w'); S.refresh(['content']); }, 150); }; el.src = src; return null; };
  S.imgBad = function (src) { var i = imgs[src]; return !!(i && i.bad); };
  S.badImgs = function () { var r = []; for (var k in imgs) if (imgs[k].bad) r.push(k); return r; };
  S.retryImgs = function () { var n = 0; for (var k in imgs) if (imgs[k].bad) { delete imgs[k]; n++; } S.redraw(); S.refresh(['content']); return n; };
  /* ảnh công trình của địa điểm (xem WMR.placeKeys): riêng theo quốc gia rồi chung; trả về true nếu đã vẽ/đang tải */
  S.drawPlaceArt = function (c, p, x, y, z) {
    var ov = WMR.cellModel && !p.w && !p.h && WMR.CELL_S && WMR.CELL_S[p.kind] ? { s: WMR.CELL_S[p.kind], dy: WMR.CELL_DY } : null;   /* patch-6: thành = 1 ô → cỡ CELL_S, đáy ảnh chạm đỉnh dưới ô */
    if (p.img) return S.drawAsset(c, 'k_' + p.kind, x, y, z, p.img, null, null, ov); var ks = WMR.placeKeys(p);
    for (var i = 0; i < ks.length; i++) if (S.drawAsset(c, ks[i], x, y, z, null, null, null, ov)) { S.drawPlaceFlags(c, p, x, y, z); return true; }
    return false; };
  /* lớp cờ bay của công trình (ảnh riêng, vẽ đè lên ảnh chính) */
  S.drawPlaceFlags = function (c, p, x, y, z) {
    var pa = WMR.placeAsset(p, st.assets); if (!pa || !pa.a.kit || !WMR.PLACE_FLAGS) return; var pf = WMR.PLACE_FLAGS[pa.key]; if (!pf) return;
    var im = S.getImg(pa.a.src), fl = S.getImg(pf.fl); if (!im || !fl) return; var w = 64 * (pa.a.s || 1) * z, h = w * im.naturalHeight / im.naturalWidth;
    WMR.FX.drawPlaceFlags(c, pf, fl, x - w / 2, y - h + 8 * z + (pa.a.dy || 0) * z, w, performance.now(), !!(st.flags.anim || st.flags.fx)); };
  /* nhãn nổi cao thêm bao nhiêu px để nằm trên mái ảnh lớn */
  S.placeLift = function (p, z) { if (p.img) return 0; var pa = WMR.placeAsset(p, st.assets); if (!pa || !(pa.a.s >= (WMR.cellModel ? .5 : 2))) return 0; var im = S.getImg(pa.a.src); if (!im) return 0; var w = 64 * pa.a.s * z, h = w * im.naturalHeight / im.naturalWidth; return Math.max(0, h - (pa.a.dy + 8) * z + 4); };
  /* ---- bấm trúng ảnh công trình (không chỉ ô neo): hộp ảnh + kiểm alpha ---- */
  var alphaCache = {};
  function alphaMask(im) { var k = im.src, m = alphaCache[k]; if (m) return m; var W = 96, H = Math.max(1, Math.round(W * im.naturalHeight / im.naturalWidth)), cvm = document.createElement('canvas'); cvm.width = W; cvm.height = H; var cc = cvm.getContext('2d', { willReadFrequently: true }); cc.drawImage(im, 0, 0, W, H); var d; try { d = cc.getImageData(0, 0, W, H).data; } catch (e) { return alphaCache[k] = { W: W, H: H, none: 1 }; } var a = new Uint8Array(W * H); for (var i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 40 ? 1 : 0; return alphaCache[k] = { W: W, H: H, a: a }; }
  /* hộp ảnh (toạ độ màn hình) của địa điểm p; null nếu không có ảnh lớn */
  S.placeBox = function (p, z) {
    if (p.img) return null; var pa = WMR.placeAsset(p, st.assets); if (!pa || !pa.a || !pa.a.src) return null; var im = S.getImg(pa.a.src); if (!im) return null; var zz = Math.max(z, .28), pcn = WMR.placeCenter(p), q = g2s(pcn[0], pcn[1]), w = 64 * (pa.a.s || 1) * zz, h = w * im.naturalHeight / im.naturalWidth;
    return { x: q[0] - w / 2, y: q[1] - h + 8 * zz + (pa.a.dy || 0) * zz, w: w, h: h, im: im, flip: !!pa.a.flip, s: pa.a.s || 1 };
  };
  /* địa điểm có ảnh nằm dưới điểm màn hình (px,py); trong số trùng thì lấy cái phía trước (x+y lớn nhất) */
  S.artHit = function (px, py) {
    var w = st.world, z = v.zoom, best = null, bk = -1e9; if (!st.layers.places.visible || st.layers.places.locked) return null;
    var r = visRect(); w.queryPlaces(r.x0 - 8, r.y0 - 8, r.x1 + 14, r.y1 + 14, function (p) {
      var b = S.placeBox(p, z); if (!b || b.s < (WMR.cellModel ? .5 : 1.5)) return; if (px < b.x || px > b.x + b.w || py < b.y || py > b.y + b.h) return;
      var m = alphaMask(b.im); if (!m.none) { var u = (px - b.x) / b.w; if (b.flip) u = 1 - u; var ix = Math.min(m.W - 1, Math.max(0, (u * m.W) | 0)), iy = Math.min(m.H - 1, Math.max(0, (((py - b.y) / b.h) * m.H) | 0)); if (!m.a[iy * m.W + ix]) return; }
      var k = p.x + p.y; if (k > bk) { bk = k; best = p; } });
    return best;
  };
  S.drawAsset = function (c, key, x, y, z, override, cx, cy, ov) {
    var a = override ? { src: override, s: 1, dy: 0 } : (st.assets[key] || WMR.kitVar(key, cx, cy) || WMR.kitAsset(key)); if (!a || !a.src) return false; if (ov) a = Object.assign({}, a, ov); var im = S.getImg(a.src); if (!im) return !S.imgBad(a.src);
    var sE = a.s || 1, dE = a.dy || 0, th = a.kit && WMR.SZ ? WMR.SZ.th(key) : 0;   /* patch-6: chuẩn kích thước (map Ô) — cao theo bảng WMR.SZ, giữ biến thể ±12% */
    if (th) { sE = th * (WMR.KIT_S[key] ? sE / WMR.KIT_S[key] : 1) * im.naturalWidth / im.naturalHeight / 64; dE = 16 * sE - 8; }
    var w = 64 * sE * z, h = w * im.naturalHeight / im.naturalWidth; var by = y - h + 8 * z + dE * z; if (a.flip) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(im, -w / 2, by, w, h); c.restore(); } else c.drawImage(im, x - w / 2, by, w, h); if (cx != null && key.indexOf('d_mount') === 0 && WMR.FX && WMR.FX.add) WMR.FX.add(cx, cy, x - w / 2, by, w, h); return true;
  };

  /* ---------------- Toạ độ viewport ---------------- */
  var v = st.view, cv, g2, glc, mm, mg;
  var sx = function (X) { return v.cw / 2 + (X - v.camx) * v.zoom; }, sy = function (Y) { return v.ch / 2 + (Y - v.camy) * v.zoom; };
  function g2s(gx, gy) { return [sx((gx - gy) * 32), sy((gx + gy) * 16)]; }
  function s2g(px, py) { var X = (px - v.cw / 2) / v.zoom + v.camx, Y = (py - v.ch / 2) / v.zoom + v.camy; return { gx: (X / 32 + Y / 16) / 2, gy: (Y / 16 - X / 32) / 2 }; }
  function cellAt(px, py) { var q = s2g(px, py), x = Math.floor(q.gx), y = Math.floor(q.gy); return st.world && st.world.inb(x, y) ? { x: x, y: y } : null; }
  S.cellAt = cellAt; S.g2s = g2s; S.s2g = s2g;
  function visRect() { var cs = [[0, 0], [v.cw, 0], [0, v.ch], [v.cw, v.ch]].map(function (p) { return s2g(p[0], p[1]); }), w = st.world; return { x0: Math.max(0, Math.floor(Math.min.apply(0, cs.map(function (c) { return c.gx; })) - 2)), x1: Math.min(w.w - 1, Math.ceil(Math.max.apply(0, cs.map(function (c) { return c.gx; })) + 2)), y0: Math.max(0, Math.floor(Math.min.apply(0, cs.map(function (c) { return c.gy; })) - 2)), y1: Math.min(w.h - 1, Math.ceil(Math.max.apply(0, cs.map(function (c) { return c.gy; })) + 3)) }; }
  S.focus = function (x, y, z) { v.camx = (x - y) * 32; v.camy = (x + y) * 16 + 16; if (z) v.zoom = Math.max(.1, Math.min(4, z)); S.redraw(); };
  function zoomAt(px, py, f) { var ax = (px - v.cw / 2) / v.zoom + v.camx, ay = (py - v.ch / 2) / v.zoom + v.camy; v.zoom = Math.max(.1, Math.min(4, v.zoom * f)); v.camx = ax - (px - v.cw / 2) / v.zoom; v.camy = ay - (py - v.ch / 2) / v.zoom; S.redraw(); }

  /* ---------------- Vẽ ---------------- */
  var dirty = true, lastT = 0, frames = 0, fpsT = 0, fps = 0, frameMs = 0;
  S.redraw = function () { dirty = true; };
  function dia(c, px, py, w, h) { c.moveTo(px, py); c.lineTo(px + w, py + h); c.lineTo(px, py + 2 * h); c.lineTo(px - w, py + h); c.closePath(); }
  function cellPath(c, x, y) { var p = g2s(x, y), q = g2s(x + 1, y), r = g2s(x + 1, y + 1), s = g2s(x, y + 1); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(r[0], r[1]); c.lineTo(s[0], s[1]); c.closePath(); }
  function rectPath(c, x0, y0, x1, y1) { var p = g2s(x0, y0), q = g2s(x1 + 1, y0), r = g2s(x1 + 1, y1 + 1), s = g2s(x0, y1 + 1); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(r[0], r[1]); c.lineTo(s[0], s[1]); c.closePath(); }
  var shade = function (hex, k) { var n = parseInt(hex.slice(1), 16), f = function (q) { return Math.max(0, Math.min(255, Math.round(q * k))); }; return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; };
  function wallBlock(c, px, py, z, x, y) { st.ground.drawWall(c, px, py, z, x, y); }
  function drawLabelsAndObjects() {
    var w = st.world, z = v.zoom, r = visRect(), objs = [], A = VG.art, i, x, y, c = g2, sh = 16 * z;
    if (st.layers.decos.visible && z >= .3) w.queryDecos(r.x0, r.y0, r.x1 + 9, r.y1 + 9, function (d) { objs.push({ k: d.x + d.y, d: d }); });
    if (z >= .12) { var WL = WM.tIndex.wall, nwl = 0; for (y = r.y0; y <= Math.min(w.h - 1, r.y1 + 10) && nwl < 12000; y++) for (x = r.x0; x <= Math.min(w.w - 1, r.x1 + 10); x++) if (w.tiles[y * w.w + x] === WL) { objs.push({ k: x + y - .05, wl: 1, x: x, y: y }); nwl++; } }   /* zoom xa vẫn vẽ tường 3D (trước đây <0.4 chỉ còn mảng xám phẳng) */
    if (S.cellGround) S.cellGround(c, r, z);   /* patch-6: tầng 2 độ phì (chỉ bản đồ model:cell) */
    if (S.cellObjs) S.cellObjs(objs, r, z);   /* patch-6: tầng 3 cây / tầng 4 vật thể */
    if (st.layers.places.visible) w.queryPlaces(r.x0 - 5, r.y0 - 5, r.x1 + 12, r.y1 + 12, function (p) {
      var cc = WMR.placeCenter(p); objs.push({ k: cc[0] + cc[1] + .2, p: p });
      if (WMR.hasInterior(p) && z >= .12) { objs.push({ k: -1e6, gnd: 1, p: p }); var rg = WMR.hasRing(p) ? WMR.ringCells(p) : [], ri; for (ri = 0; ri < rg.length; ri++) objs.push({ k: rg[ri].x + rg[ri].y + 1, rc: rg[ri], p: p });
        if (WMR.interiorAlpha(z) > .02) { if (S.liveFor) S.liveFor(p); var II = WMR.interior(p); if (II) II.items.forEach(function (it) { objs.push({ k: it.k, ii: it, p: p }); }); } }
    });
    if (w.inb(w.spawn.x, w.spawn.y)) objs.push({ k: w.spawn.x + w.spawn.y + .1, sp: 1 });
    objs.sort(function (a, b) { return a.k - b.k; });
    var labels = [], selSet = new Set(st.sel.items.map(function (s) { return s.o; })), seenRing = new Set();
    var IA = WMR.interiorAlpha(z), ICA0 = WMR.iconAlpha(z); objs.forEach(function (o) { if ((o.rc || o.gnd) && !seenRing.has(o.p)) { seenRing.add(o.p); WMR.drawRingGround(c, g2s, z, o.p); WMR.drawInteriorGround(c, g2s, z, o.p, IA); } });
    objs.forEach(function (o) {
      if (o.gnd) return;
      if (o.lc) { S.cellDraw(c, o, z); return; }
      if (o.ii) { var pc1 = o.p.country ? (st.world.countries.filter(function (cc) { return cc.id === o.p.country; })[0] || {}).color : null; WMR.drawInteriorItem(c, g2s, z, o.p, o.ii, pc1 ? shade(pc1, .85) : null, IA); return; }
      if (o.rc) { var pc0 = o.p.country ? (st.world.countries.filter(function (cc) { return cc.id === o.p.country; })[0] || {}).color : null, ga0 = c.globalAlpha; c.globalAlpha = ga0 * (1 - ICA0); if (ICA0 < .98) WMR.drawRingCell(c, g2s, z, o.p, o.rc, pc0 ? shade(pc0, .85) : null); c.globalAlpha = ga0; return; }
      if (o.wl) { var q = g2s(o.x, o.y); wallBlock(c, q[0], q[1], z, o.x, o.y); return; }
      if (o.d && WMR.isGrove(o.d.t)) { var dg = o.d, qg = g2s(dg.x + .5, dg.y + .5); if (qg[0] < -60 || qg[0] > v.cw + 60 || qg[1] < -40 || qg[1] > v.ch + 90) return; WMR.drawGrove(c, dg, qg[0], qg[1], z, function (k, x, y, zz, gx, gy) { return S.drawAsset(c, k, x, y, zz, null, gx, gy); }); return; }
      if (o.d) { var d = o.d, q2 = g2s(d.x + .5, d.y + .5), bg = WMR.isBigDeco(d.t), px2 = bg ? 130 * z : 0, pb = bg ? 260 * z : 0; if (q2[0] < -60 - px2 || q2[0] > v.cw + 60 + px2 || q2[1] < -40 || q2[1] > v.ch + 90 + pb) return; if (!S.drawAsset(c, 'd_' + d.t, q2[0], q2[1], z, null, d.x, d.y) && A && A.DRAW[d.t]) A.DRAW[d.t](c, q2[0], q2[1], z); return; }
      if (o.p) { var p = o.p, pcn = WMR.placeCenter(p), q3 = g2s(pcn[0], pcn[1]); var bigP = p.kind === 'capital' ? 1 : p.kind === 'city' ? .7 : 0; if (p.w) bigP = Math.max(bigP, p.w / 6); if (q3[0] < -90 - 230 * z * bigP || q3[0] > v.cw + 90 + 230 * z * bigP || q3[1] < -50 || q3[1] > v.ch + 130 + 460 * z * bigP) return;
        var col = p.country ? (st.world.countries.filter(function (cc) { return cc.id === p.country; })[0] || { color: '#77c5a6' }).color : '#77c5a6', zz = Math.max(z, .28);
        var sa = WMR.hasInterior(p) ? 0 : 1, ga = c.globalAlpha; c.globalAlpha = ga * sa;
        if (sa < .02) { } else if (!S.drawPlaceArt(c, p, q3[0], q3[1], zz) && A && A.KDRAW[p.kind]) A.KDRAW[p.kind](c, q3[0], q3[1], zz, p.country ? shade(col, .85) : null);
        c.globalAlpha = ga;
        labels.push({ p: p, px: q3[0], py: q3[1] - Math.max((p.kind === 'capital' ? 56 : p.kind === 'realm' ? 40 : p.kind === 'village' ? 16 : 34) * zz, S.placeLift(p, zz) * sa, WMR.hasInterior(p) ? (p.kind === 'capital' ? 100 : p.kind === 'fortress' ? 30 : 72) * zz * IA : 0), col: col }); return; }
      if (o.sp) { var q4 = g2s(w.spawn.x + .5, w.spawn.y + .5), zz2 = Math.max(z, .5); c.fillStyle = '#8fe3cf'; c.beginPath(); c.moveTo(q4[0], q4[1] - 22 * zz2); c.lineTo(q4[0] + 7 * zz2, q4[1] - 18 * zz2); c.lineTo(q4[0] - 7 * zz2, q4[1] - 18 * zz2); c.fill(); c.strokeStyle = '#8fe3cf'; c.lineWidth = 2; c.beginPath(); c.ellipse(q4[0], q4[1], 10 * zz2, 5 * zz2, 0, 0, 7); c.stroke(); }
    });
    if (ICA0 > .02) {   /* zoom xa: thành/trấn/làng thu thành icon huy hiệu + tên (không dùng sprite thành trên map) */
      var ics = []; w.places.forEach(function (p) { if (!WMR.hasIcon(p)) return; var pcn = WMR.placeCenter(p), q = g2s(pcn[0], pcn[1]); if (q[0] < -60 || q[0] > v.cw + 60 || q[1] < -20 || q[1] > v.ch + 80) return; ics.push({ p: p, q: q }); });
      ics.sort(function (a, b) { return a.q[1] - b.q[1]; }); var tk = [];
      ics.forEach(function (o) { var col = o.p.country ? (w.countries.filter(function (cc) { return cc.id === o.p.country; })[0] || { color: '#77c5a6' }).color : '#77c5a6'; WMR.drawPlaceIcon(c, o.q[0], o.q[1], o.p, col, ICA0);
        if (ICA0 > .5 && o.p.kind !== 'fortress' && o.p.kind !== 'village') { c.save(); c.globalAlpha *= ICA0; c.font = 'bold 12px Georgia'; c.textAlign = 'center'; var tw = c.measureText(o.p.name).width, rr = [o.q[0] - tw / 2, o.q[1] + 3, tw, 13]; if (!tk.some(function (q) { return rr[0] < q[0] + q[2] && rr[0] + rr[2] > q[0] && rr[1] < q[1] + q[3] && rr[1] + rr[3] > q[1]; })) { tk.push(rr); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#0a1117'; c.strokeText(o.p.name, o.q[0], o.q[1] + 14); c.fillStyle = '#e4c27b'; c.fillText(o.p.name, o.q[0], o.q[1] + 14); } c.restore(); } });
    }
    WMR.FX.drawSwamp(c, { w: w, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, z: z, proj: g2s }, performance.now());
    WMR.FX.drawClouds(c, z, performance.now());
    if (st.flags.labels && A) {
      var pr = { capital: 0, city: 1, fortress: 2, sect: 3, realm: 4, cave: 5, village: 6, farm: 6, other: 7 }, minZ = { capital: .12, city: .2, fortress: .28, sect: .22, realm: .22, cave: .28, village: .5, farm: .5, other: .5 }, taken = [], s = Math.max(.75, Math.min(1.25, z + .3));
      labels.sort(function (a, b) { return (selSet.has(b.p) ? 1 : 0) - (selSet.has(a.p) ? 1 : 0) || (pr[a.p.kind] || 7) - (pr[b.p.kind] || 7); });
      labels.forEach(function (L) { var on = selSet.has(L.p); if (!on && z < (minZ[L.p.kind] || .5)) return; if (!on && ICA0 > .02 && WMR.hasIcon(L.p)) return; c.font = 'bold ' + (12 * s) + 'px Georgia'; var tw = c.measureText(L.p.name).width + 14 * s, rr = [L.px - tw / 2, L.py - 22 * s, tw, 22 * s];
        if (!on && taken.some(function (q) { return rr[0] < q[0] + q[2] && rr[0] + rr[2] > q[0] && rr[1] < q[1] + q[3] && rr[1] + rr[3] > q[1]; })) return; taken.push(rr); A.banner(c, L.px, L.py, L.p.name, L.col, s, on);
        var fi = L.p.country && WMR.FLAG_ICONS && WMR.FLAG_ICONS[L.p.country] ? S.getImg(WMR.FLAG_ICONS[L.p.country]) : null; if (fi) { var fh = 30 * s, fw = fh * fi.naturalWidth / fi.naturalHeight; WMR.FX.drawIconFlag(c, fi, L.px - tw / 2 - fw - 2 * s, L.py - fh, fw, fh, performance.now(), !!(st.flags.anim || st.flags.fx)); } });
    }
  }
  function drawOverlays() {
    var c = g2, w = st.world, z = v.zoom, i;
    /* marker lỗi Map Check */
    if (st.flags.issues && st.check && z >= .2) { var n = 0; st.check.issues.forEach(function (it) { if (it.sev === 'info' || it.x == null || n > 400) return; n++; var q = g2s(it.x + .5, it.y + .5); if (q[0] < -20 || q[0] > v.cw + 20 || q[1] < -20 || q[1] > v.ch + 40) return; c.fillStyle = it.sev === 'error' ? '#ff5a4a' : '#f0c15a'; c.strokeStyle = '#000a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q[0], q[1] - 30 * Math.max(z, .5) - 8); c.lineTo(q[0] + 6, q[1] - 30 * Math.max(z, .5) + 4); c.lineTo(q[0] - 6, q[1] - 30 * Math.max(z, .5) + 4); c.closePath(); c.fill(); c.stroke(); }); }
    /* nhãn chunk */
    if (st.flags.chunks && z >= .3) { c.font = 'bold 11px Segoe UI,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffa6e6'; for (var cy = 0; cy * 16 < w.h; cy++) for (var cx = 0; cx * 16 < w.w; cx++) { var q = g2s(cx * 16 + 8, cy * 16 + 8); if (q[0] < -30 || q[0] > v.cw + 30 || q[1] < -10 || q[1] > v.ch + 10) continue; c.fillText(cx + ',' + cy, q[0], q[1]); } }
    /* vùng chọn */
    c.lineJoin = 'round';
    if (S.cellOverlay) S.cellOverlay(c, z);   /* patch-6: viền vùng sở hữu */
    st.sel.items.forEach(function (s) { var o = s.o; if (o.x < 0) return; c.beginPath(); cellPath(c, o.x, o.y); c.strokeStyle = '#ffe08b'; c.lineWidth = 2.2; c.stroke(); if (s.t === 'place') { c.fillStyle = '#ffe08b22'; c.fill();
      var fpr = s.t === 'place' ? WMR.footprint(o) : null; if (fpr) { var q1 = g2s(fpr.x0, fpr.y0), q2 = g2s(fpr.x1 + 1, fpr.y0), q3b = g2s(fpr.x1 + 1, fpr.y1 + 1), q4b = g2s(fpr.x0, fpr.y1 + 1); c.save(); c.beginPath(); c.moveTo(q1[0], q1[1]); c.lineTo(q2[0], q2[1]); c.lineTo(q3b[0], q3b[1]); c.lineTo(q4b[0], q4b[1]); c.closePath(); c.fillStyle = '#ffe08b18'; c.fill(); c.strokeStyle = '#ffe08b'; c.lineWidth = 2; c.stroke(); c.restore(); }
      var pa = WMR.placeAsset(o, st.assets), fs = pa && pa.a && !fpr ? (pa.a.s || 1) : 0; if (fs >= 1.5) { var h2 = fs / 2, A1 = g2s(o.x + .5 - h2, o.y + .5 - h2), B1 = g2s(o.x + .5 + h2, o.y + .5 - h2), C1 = g2s(o.x + .5 + h2, o.y + .5 + h2), D1 = g2s(o.x + .5 - h2, o.y + .5 + h2), bl = WM.isBlocked(w.tiles[o.y * w.w + o.x]); c.save(); c.setLineDash([7, 5]); c.beginPath(); c.moveTo(A1[0], A1[1]); c.lineTo(B1[0], B1[1]); c.lineTo(C1[0], C1[1]); c.lineTo(D1[0], D1[1]); c.closePath(); c.strokeStyle = bl ? '#ff8a7a' : '#ffe08b'; c.lineWidth = 1.6; c.stroke(); c.restore(); } } });
    if (st.sel.tile) { c.beginPath(); cellPath(c, st.sel.tile.x, st.sel.tile.y); c.strokeStyle = '#ffe08b'; c.lineWidth = 2.2; c.stroke(); }
    c.setLineDash([6, 4]);
    if (st.sel.region) { var R = st.sel.region; c.beginPath(); rectPath(c, R.x0, R.y0, R.x1, R.y1); c.fillStyle = '#6fa8dc22'; c.fill(); c.strokeStyle = '#8fc4ff'; c.lineWidth = 2; c.stroke(); }
    if (ctx.marquee) { var M = ctx.marquee; c.beginPath(); rectPath(c, M.x0, M.y0, M.x1, M.y1); c.fillStyle = '#ffffff15'; c.fill(); c.strokeStyle = '#ffffffcc'; c.lineWidth = 1.5; c.stroke(); }
    c.setLineDash([]);
    /* preview của tool */
    var T = WMT.TOOLS[st.tool], pv = T && st.hover ? T.preview(ctx, st.hover) : null, pasteMode = st.tool === 'paste';
    if (pv) {
      if (pv.cells) { if (pv.cells.length > 6000) { /* quá nhiều ô: chỉ vẽ ô đầu */ } else { c.beginPath(); for (i = 0; i < pv.cells.length; i++) cellPath(c, pv.cells[i] % w.w, (pv.cells[i] / w.w) | 0); c.fillStyle = (st.opt.layer === 'owner' && st.tool !== 'deco' ? (st.opt.country ? w.countries[st.opt.country - 1].color : '#999') + '33' : '#ffffff1c'); c.fill(); c.strokeStyle = '#ffffffcc'; c.lineWidth = 1.4; c.stroke(); } }
      if (pv.rect) { c.beginPath(); rectPath(c, pv.rect.x0, pv.rect.y0, pv.rect.x1, pv.rect.y1); c.fillStyle = pasteMode ? '#77c5a622' : '#ffffff18'; c.fill(); c.strokeStyle = pasteMode ? '#77c5a6' : '#ffffffdd'; c.lineWidth = 2; c.stroke(); if (pv.count) { var q5 = g2s(pv.rect.x1 + 1, pv.rect.y0); c.fillStyle = '#fff'; c.font = '11px Segoe UI,sans-serif'; c.textAlign = 'left'; c.fillText(pv.count + ' ô', q5[0] + 6, q5[1] - 4); } }
    } else if (st.hover && (st.tool === 'select' || st.tool === 'picker')) { c.beginPath(); cellPath(c, st.hover.x, st.hover.y); c.strokeStyle = '#ffffffaa'; c.lineWidth = 1.6; c.stroke(); }
  }
  function drawMinimap() {
    if (!st.flags.minimap || !st.ground) { mm.style.display = 'none'; return; } mm.style.display = 'block';
    var W = mm.width, H = mm.height, w = st.world, c = mg; c.clearRect(0, 0, W, H); st.ground.drawOverview(c, 0, 0, W, H);
    c.fillStyle = '#fff'; w.places.forEach(function (p) { if (p.kind === 'capital' || p.kind === 'city') c.fillRect(p.x / w.w * W - 1, p.y / w.h * H - 1, 2, 2); });
    var cs = [[0, 0], [v.cw, 0], [v.cw, v.ch], [0, v.ch]].map(function (p) { var q = s2g(p[0], p[1]); return [q.gx / w.w * W, q.gy / w.h * H]; });
    c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.beginPath(); cs.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.stroke();
  }
  function draw(now) {
    var t0 = performance.now(), w = st.world; if (!w || !v.cw) return; v.time = now / 1000;
    var f = st.flags, gr = st.ground, lv = S.liveBegin ? S.liveBegin(now) : null;
    gr.set({ seaT: lv ? lv.seaT : null, snow: lv ? lv.snow : 0, tile: f.tile, wallH: st.style.wallH, wallRough: st.style.wallRough, mode: st.mode, grid: f.grid && v.zoom >= .35, chunks: f.chunks, tint: f.tint, borders: f.borders, anim: f.anim, cliffs: f.cliffs });
    gr.render(v);
    g2.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); g2.clearRect(0, 0, v.cw, v.ch);
    if (f.cliffs) gr.drawCliffs(g2, v);
    g2.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    WMR.FX.on = !!f.fx; WMR.FX.birdLevel = f.birds == null ? 1 : f.birds; WMR.FX.onload = S.redraw; WMR.FX.begin();
    if (f.objects) drawLabelsAndObjects();
    if (f.fx) WMR.FX.drawBirds(g2, { cw: v.cw, ch: v.ch, z: v.zoom, camx: v.camx, camy: v.camy }, now);
    drawOverlays(); drawMinimap();
    frameMs = performance.now() - t0; updateHud();
  }
  var hudT = 0;
  function updateHud() {
    var n = performance.now(); if (n - hudT < 150) return; hudT = n; var w = st.world, h = st.hover, el = $('#hud');
    el.style.display = st.flags.stats ? 'block' : 'none';
    el.innerHTML = 'Zoom ' + Math.round(v.zoom * 100) + '% · ' + st.ground.stats.backend + (st.ground.stats.art ? ' · ' + st.ground.stats.art + ' ảnh thật' : ' · procedural') + ' · ' + frameMs.toFixed(1) + 'ms CPU' + (fps ? ' · ' + fps + 'fps' : '');
    $('#status').innerHTML = '<span><b>' + MODES[st.mode] + '</b></span><span>' + (h ? 'Ô <b>' + h.x + ', ' + h.y + '</b> · ' + WM.TERRAIN[w.tiles[h.y * w.w + h.x]].name + ' · ' + (w.owner[h.y * w.w + h.x] ? w.countries[w.owner[h.y * w.w + h.x] - 1].name : 'Vô chủ') + ' · chunk ' + ((h.x / 16) | 0) + ',' + ((h.y / 16) | 0) + (S.cellTag ? S.cellTag(h) : '') : '—') + '</span><span class="opt">' + w.w + '×' + w.h + ' · ' + w.places.length + ' địa điểm · ' + w.decos.length + ' icon</span><span class="opt">Undo ' + w.hcur + '/' + w.hist.length + '</span><span class="grow"></span><span>' + (w.isDirty() ? '<b style="color:var(--warn)">● chưa lưu</b>' : 'đã lưu') + '</span>';
    $('#dirtyTag').textContent = w.isDirty() ? '● Chưa lưu' : '';
    document.title = (w.isDirty() ? '* ' : '') + 'MSL · Worldmap Studio';
  }
  function loop(now) {
    frames++; if (now - fpsT > 1000) { fps = frames; frames = 0; fpsT = now; }
    if (dirty || ((st.flags.anim || st.flags.fx || (S.live && S.live.on)) && st.ground)) { dirty = false; try { draw(now); } catch (e) { console.error(e); S.log('Lỗi vẽ: ' + e.message, 'e'); } }
    requestAnimationFrame(loop);
  }
  function resize() {
    var r = $('#vp').getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2); v.cw = Math.max(1, Math.floor(r.width)); v.ch = Math.max(1, Math.floor(r.height)); v.dpr = dpr;
    cv.width = Math.round(v.cw * dpr); cv.height = Math.round(v.ch * dpr); cv.style.width = v.cw + 'px'; cv.style.height = v.ch + 'px';
    mm.width = 96 * 2; mm.height = 192 * 2; S.redraw();
  }

  /* ---------------- Công cụ & Layer ---------------- */
  S.setTool = function (id) {
    var cur = WMT.TOOLS[st.tool]; if (cur && cur.cancel) cur.cancel(ctx);
    if (!WMT.TOOLS[id]) return; if (id !== 'paste') st.prevTool = id; st.tool = id;
    if (id === 'brush' || id === 'line' || id === 'rect' || id === 'fill' || id === 'smooth') { if (st.opt.layer !== 'owner') st.opt.layer = 'terrain'; }
    if (id === 'deco') st.opt.layer = 'deco'; if (id === 'place' || id === 'sub') st.opt.layer = 'place'; if (id === 'country') st.opt.layer = 'owner';
    $$('#toolbar button[data-t]').forEach(function (b) { b.classList.toggle('on', b.dataset.t === id); });
    $('#hint').textContent = WMT.TOOLS[id].name + ' — ' + WMT.TOOLS[id].hint; S.refresh(['palette']); S.redraw();
  };
  S.setLayer = function (l) { st.opt.layer = l; if (l === 'terrain' || l === 'owner') { if (['brush', 'line', 'rect', 'fill', 'smooth'].concat(l === 'owner' ? ['country'] : []).indexOf(st.tool) < 0) S.setTool('brush'); } else if (l === 'deco') S.setTool('deco'); else if (l === 'place') S.setTool('place'); S.refresh(['palette']); };
  function buildToolbar() {
    var h = '', T = WMT.TOOLS, groups = [['select', 'region'], ['brush', 'line', 'rect', 'fill', 'smooth', 'picker', 'wallh'], ['place', 'country', 'zone', 'sub', 'deco', 'erase']];
    groups.forEach(function (gp, i) { if (i) h += '<hr>'; gp.forEach(function (id) { if (!T[id]) return; h += '<button data-t="' + id + '" title="' + esc(T[id].name + ' (' + T[id].key + ')\n' + T[id].hint) + '"><em>' + T[id].icon + '</em><small>' + T[id].key + '</small></button>'; }); });
    h += '<hr><button data-a="undo" title="Hoàn tác (Ctrl+Z)"><em>↩</em><small>Undo</small></button><button data-a="redo" title="Làm lại (Ctrl+Y)"><em>↪</em><small>Redo</small></button>';
    $('#toolbar').innerHTML = h;
    $$('#toolbar button').forEach(function (b) { b.onclick = function () { if (b.dataset.t) S.setTool(b.dataset.t); else runCmd(b.dataset.a); }; });
  }

  /* ---------------- Lệnh (command registry) ---------------- */
  var CMD = S.cmd = [], CBY = {};
  function reg(id, title, keys, run, o) { var c = { id: id, title: title, keys: keys ? (Array.isArray(keys) ? keys : [keys]) : [], run: run, o: o || {} }; CMD.push(c); CBY[id] = c; return c; }
  function runCmd(id) { var c = CBY[id]; if (c) c.run(); }
  S.runCmd = runCmd;
  /* dời 1 địa điểm tới ô (x,y) tự do: ô chặn (nước/núi/tường) thì mở thành đường; kèm địa điểm phụ thuộc nếu bật */
  S.movePlaceTo = function (p, x, y) {
    var w = st.world; if (!w.inb(x, y)) { S.toast('Ô ngoài bản đồ'); return false; } var q = w.placeAt(x, y); if (q && q !== p) { S.toast('Ô đó đã có địa điểm “' + q.name + '”'); return false; }
    var dx = x - p.x, dy = y - p.y, kids = st.opt.moveKids && p.kind !== 'capital' ? w.places.filter(function (k) { return k.parent === p.id && k !== p; }) : [];
    for (var i = 0; i < kids.length; i++) { var kx = kids[i].x + dx, ky = kids[i].y + dy; if (!w.inb(kx, ky)) { S.toast('“' + kids[i].name + '” (phụ thuộc) sẽ rơi ra ngoài bản đồ — tắt “Dời kèm địa điểm phụ thuộc” nếu muốn dời riêng'); return false; } var kq = w.placeAt(kx, ky); if (kq && kq !== kids[i] && kq !== p && kids.indexOf(kq) < 0) { S.toast('Chỗ mới của “' + kids[i].name + '” (phụ thuộc) đã có “' + kq.name + '” — tắt “Dời kèm…” để dời riêng'); return false; } }
    w.begin('Dời ' + p.name); var all = [p].concat(kids); all.sort(function (a, b) { return (dx + dy > 0 ? -1 : 1) * ((a.x + a.y) - (b.x + b.y)); });
    all.forEach(function (o) { var nx = o.x + dx, ny = o.y + dy; w.editPlace(o, { x: nx, y: ny }); WMT.openCell(w, nx, ny); }); w.commit(); S.refresh(['details', 'outliner']); S.redraw(); return true;
  };
  function undo() { var w = st.world, n = w.undo(); if (n) { S.toast('Hoàn tác: ' + n); } else S.toast('Không còn gì để hoàn tác'); st.sel.items = st.sel.items.filter(function (s) { return s.t === 'place' ? w.places.indexOf(s.o) >= 0 : w.decos.indexOf(s.o) >= 0; }); S.refresh(['details', 'outliner']); S.redraw(); }
  function redo() { var w = st.world, n = w.redo(); S.toast(n ? 'Làm lại: ' + n : 'Không còn gì để làm lại'); st.sel.items = st.sel.items.filter(function (s) { return s.t === 'place' ? w.places.indexOf(s.o) >= 0 : w.decos.indexOf(s.o) >= 0; }); S.refresh(['details', 'outliner']); S.redraw(); }
  function copyRegion() { if (!st.sel.region) { S.toast('Chọn vùng trước (công cụ M)'); return; } st.clip = ctx.clip = WMT.copyRegion(st.world, st.sel.region); S.toast('Đã sao chép ' + st.clip.w + '×' + st.clip.h + ' ô (' + st.clip.decos.length + ' icon)'); }
  function pasteStart() { if (!st.clip) { S.toast('Chưa có gì để dán'); return; } S.setTool('paste'); }
  Object.keys(WMT.TOOLS).forEach(function (id) { var t = WMT.TOOLS[id]; if (t.internal) return; reg('tool.' + id, 'Công cụ: ' + t.name, t.key, function () { S.setTool(id); }, { cat: 'Công cụ' }); });
  reg('edit.undo', 'Hoàn tác', ['Ctrl+Z'], undo, { cat: 'Sửa' }); reg('edit.redo', 'Làm lại', ['Ctrl+Y', 'Ctrl+Shift+Z'], redo, { cat: 'Sửa' });
  reg('edit.copy', 'Sao chép vùng chọn', 'Ctrl+C', copyRegion, { cat: 'Sửa' }); reg('edit.paste', 'Dán vùng', 'Ctrl+V', pasteStart, { cat: 'Sửa' });
  reg('edit.rot', 'Xoay mẫu dán 90°', 'Shift+R', function () { if (st.clip) { st.clip = ctx.clip = WMT.transformClip(st.clip, 'rot'); S.redraw(); } }, { cat: 'Sửa' });
  reg('edit.flip', 'Lật mẫu dán ngang', 'Shift+F', function () { if (st.clip) { st.clip = ctx.clip = WMT.transformClip(st.clip, 'flipx'); S.redraw(); } }, { cat: 'Sửa' });
  reg('edit.delete', 'Xoá đối tượng đang chọn', ['Delete', 'Backspace'], function () { var n = WMT.deleteSelection(ctx); S.toast(n ? 'Đã xoá ' + n : 'Không có gì để xoá'); S.refresh(['details', 'outliner']); S.redraw(); }, { cat: 'Sửa' });
  reg('edit.deselect', 'Bỏ chọn / huỷ thao tác', 'Escape', function () { var T = WMT.TOOLS[st.tool]; if (T.cancel) T.cancel(ctx); if (st.tool === 'paste') S.setTool(st.prevTool || 'select'); st.sel.items = []; st.sel.tile = null; st.sel.region = null; S.refresh(['details', 'outliner']); S.redraw(); }, { cat: 'Sửa' });
  reg('edit.nudge', '', null, function () { });
  ['ArrowLeft:-1:0', 'ArrowRight:1:0', 'ArrowUp:0:-1', 'ArrowDown:0:1'].forEach(function (s) { var a = s.split(':'); reg('nudge.' + a[0], 'Dịch chuyển đối tượng chọn (Alt+mũi tên)', 'Alt+' + a[0], function () { nudge(+a[1], +a[2]); }, { hide: 1 }); });
  function nudge(dx, dy) { var w = st.world, items = st.sel.items; if (!items.length) return; var ok = items.every(function (it) { var nx = it.o.x + dx, ny = it.o.y + dy; if (!w.inb(nx, ny)) return false; if (it.t === 'place') { var q = w.placeAt(nx, ny); return !q || items.some(function (z) { return z.o === q; }); } var d = w.decoAt(nx, ny); return !d || items.some(function (z) { return z.o === d; }); }); if (!ok) { S.toast('Không dịch được'); return; }
    var ord = items.slice().sort(function (a, b) { return (dx + dy > 0 ? -1 : 1) * ((a.o.x + a.o.y) - (b.o.x + b.o.y)); }); w.begin('Dịch ' + items.length + ' đối tượng'); ord.forEach(function (it) { if (it.t === 'place') { w.editPlace(it.o, { x: it.o.x + dx, y: it.o.y + dy }); WMT.openCell(w, it.o.x, it.o.y); } else w.moveDeco(it.o, it.o.x + dx, it.o.y + dy); }); w.commit(); S.refresh(['details']); S.redraw(); }
  reg('view.focus', 'Tới đối tượng đang chọn', 'F', function () { var it = st.sel.items[0] && st.sel.items[0].o, t = st.sel.tile; if (it) S.focus(it.x, it.y); else if (t) S.focus(t.x, t.y); else if (st.sel.region) { var r = st.sel.region; S.focus((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2); } }, { cat: 'Xem' });
  reg('nav.spawn', 'Về điểm xuất phát', 'Home', function () { S.focus(st.world.spawn.x, st.world.spawn.y); }, { cat: 'Xem' });
  reg('nav.goto', 'Tới toạ độ…', 'Ctrl+G', gotoModal, { cat: 'Xem' });
  reg('view.grid', 'Bật/tắt lưới ô', 'Shift+G', function () { toggleFlag('grid'); }, { cat: 'Xem' });
  reg('view.chunks', 'Bật/tắt đường chunk 16×16', null, function () { toggleFlag('chunks'); }, { cat: 'Xem' });
  reg('view.tint', 'Bật/tắt phủ màu quốc gia', null, function () { toggleFlag('tint'); }, { cat: 'Xem' });
  reg('view.borders', 'Bật/tắt viền quốc gia', null, function () { toggleFlag('borders'); }, { cat: 'Xem' });
  reg('view.labels', 'Bật/tắt nhãn tên', null, function () { toggleFlag('labels'); }, { cat: 'Xem' });
  reg('view.objects', 'Bật/tắt công trình & icon', null, function () { toggleFlag('objects'); }, { cat: 'Xem' });
  reg('view.cliffs', 'Bật/tắt vách đá rìa map', null, function () { toggleFlag('cliffs'); }, { cat: 'Xem' });
  reg('view.minimap', 'Bật/tắt minimap', 'Shift+M', function () { toggleFlag('minimap'); }, { cat: 'Xem' });
  reg('view.stats', 'Bật/tắt thống kê', null, function () { toggleFlag('stats'); }, { cat: 'Xem' });
  reg('view.anim', 'Bật/tắt nước chuyển động', null, function () { toggleFlag('anim'); }, { cat: 'Xem' });
  reg('view.fx', 'Bật/tắt mây & đàn chim', null, function () { toggleFlag('fx'); }, { cat: 'Xem' });
  reg('view.birds', 'Đàn chim: Tắt → Ít → Nhiều', null, function () { st.flags.birds = ((st.flags.birds == null ? 1 : st.flags.birds) + 1) % 3; S.toast('Đàn chim: ' + ['Tắt', 'Ít (1 đàn)', 'Nhiều (3 đàn)'][st.flags.birds]); S.redraw(); }, { cat: 'Xem' });
  reg('view.walls', 'Tường thành: độ cao & gập ghềnh…', null, function () {
    var b = S.modal('🧱 Tường thành', '<div class="hint">Chỉnh chiều cao toàn bộ tường (ảnh tường xếp chồng thêm thân) và độ gập ghềnh để tường lượn lên xuống như Vạn Lý Trường Thành. Lưu cùng khi bấm Lưu GitHub (database/worldmap-assets.json).</div>' +
      '<div class="row"><label>Độ cao <b id="whv"></b></label><input type="range" id="wh" min="0.5" max="4" step="0.1"></div>' +
      '<div class="row"><label>Gập ghềnh <b id="wrv"></b></label><input type="range" id="wr" min="0" max="0.6" step="0.05"></div>' +
      '<div class="row"><button id="wpre1">Thấp (0.6)</button> <button id="wpre2">Mặc định (1)</button> <button id="wpre3">Vạn Lý Trường Thành</button></div>', [{ t: 'Xong', c: 'pri' }]);
    function sync() { b.querySelector('#wh').value = st.style.wallH; b.querySelector('#wr').value = st.style.wallRough; b.querySelector('#whv').textContent = '×' + (+st.style.wallH).toFixed(1); b.querySelector('#wrv').textContent = Math.round(st.style.wallRough * 100) + '%'; }
    function set(h, r) { st.style.wallH = h; st.style.wallRough = r; st.assetsDirty = true; sync(); S.redraw(); }
    b.querySelector('#wh').oninput = function () { set(+this.value, st.style.wallRough); }; b.querySelector('#wr').oninput = function () { set(st.style.wallH, +this.value); };
    b.querySelector('#wpre1').onclick = function () { set(.6, 0); }; b.querySelector('#wpre2').onclick = function () { set(1, 0); }; b.querySelector('#wpre3').onclick = function () { set(2.6, .3); };
    sync();
  }, { cat: 'Xem' });
  reg('view.issues', 'Bật/tắt marker lỗi Map Check', null, function () { toggleFlag('issues'); }, { cat: 'Xem' });
  MODES.forEach(function (m, i) { reg('mode.' + i, 'Chế độ xem: ' + m, null, function () { setMode(i); }, { cat: 'Xem' }); });
  reg('ui.left', 'Ẩn/hiện bảng Palette', null, function () { togglePanel('left'); }, { cat: 'Giao diện' }); reg('ui.right', 'Ẩn/hiện Outliner/Details', null, function () { togglePanel('right'); }, { cat: 'Giao diện' }); reg('ui.bottom', 'Ẩn/hiện khay dưới', null, function () { togglePanel('bottom'); }, { cat: 'Giao diện' });
  reg('ui.all', 'Ẩn/hiện mọi bảng (toàn viewport)', 'Tab', function () { var a = $('#app'); var any = !a.classList.contains('hide-left') || !a.classList.contains('hide-right') || !a.classList.contains('hide-bottom'); ['left', 'right', 'bottom'].forEach(function (p) { a.classList.toggle('hide-' + p, any); }); setTimeout(resize, 30); }, { cat: 'Giao diện' });
  reg('ui.reset', 'Đặt lại bố cục', null, function () { try { localStorage.removeItem(LAYOUT); } catch (e) { } document.documentElement.style.cssText = ''; ['left', 'right', 'bottom'].forEach(function (p) { $('#app').classList.remove('hide-' + p); }); setTimeout(resize, 30); }, { cat: 'Giao diện' });
  ['content', 'history', 'check', 'log'].forEach(function (t) { reg('tab.' + t, 'Mở tab: ' + { content: 'Content Browser', history: 'Undo History', check: 'Map Check', log: 'Log' }[t], null, function () { openTab(t); }, { cat: 'Giao diện' }); });
  reg('file.save', 'Lưu (nháp + GitHub)', 'Ctrl+S', function () { saveAll(); }, { cat: 'Tệp' });
  reg('file.github', 'Dữ liệu / GitHub…', null, dataModal, { cat: 'Tệp' });
  reg('file.export', 'Xuất file worldmap.json', null, exportFile, { cat: 'Tệp' }); reg('file.import', 'Nhập file worldmap.json…', null, function () { $('#fiImp').click(); }, { cat: 'Tệp' });
  reg('file.reload', 'Lấy bản đồ từ GitHub (bỏ thay đổi)', null, function () { S.confirm('Lấy bản đồ từ GitHub? Thay đổi hiện tại sẽ bị thay thế (có thể hoàn tác).', function () { loadRemote(true); }, 'Lấy về'); }, { cat: 'Tệp' });
  reg('tools.random', 'Tạo ngẫu nhiên…', null, randomModal, { cat: 'Công cụ' });
  reg('tools.check', 'Chạy Map Check', 'Ctrl+Shift+K', function () { S.runCheck(true); }, { cat: 'Công cụ' });
  reg('tools.fixplaces', 'Sửa nhanh: mở đường cho mọi địa điểm kẹt', null, function () { S.runCheck(); var n = WMK.fixAll(st.world, st.check.issues, 'place-blocked'); S.toast('Đã sửa ' + n + ' địa điểm'); S.runCheck(); }, { cat: 'Công cụ' });
  reg('tools.upgradepeaks', 'Nâng cấp icon Đỉnh núi cũ → Núi lớn (asset)', null, function () { var r = WMT.upgradePeaks(st.world); S.toast('Đã đổi ' + r.big + ' núi lớn, ' + r.small + ' tảng đá (chỗ chật). Ctrl+Z để hoàn tác'); S.redraw(); }, { cat: 'Công cụ' });
  reg('tools.makeswamp', '🌿 Tạo biome đầm lầy (vùng chọn / quanh màn hình)', null, function () {
    var r = st.sel.region, q, w = st.world;
    if (!r) { q = S.s2g(v.cw / 2, v.ch / 2); var cx = Math.floor(q.gx), cy = Math.floor(q.gy); r = { x0: cx - 26, y0: cy - 17, x1: cx + 26, y1: cy + 17 }; }
    var n = WMT.makeSwamp(w, r); S.toast('Đầm lầy: ' + n.swamp + ' ô lầy, ' + n.water + ' ô vũng nước, ' + n.decos + ' icon. Ctrl+Z để hoàn tác' + (st.sel.region ? '' : ' (không chọn vùng → làm quanh giữa màn hình)')); S.redraw();
  }, { cat: 'Công cụ' });
  reg('tools.clearplaces', '🏯 Dọn chỗ cho thành/kinh đô (xoá icon trong khung chân ảnh)', null, function () {
    var w = st.world, n = 0, np = 0; w.begin('Dọn chỗ cho công trình lớn');
    w.places.forEach(function (p) {
      var pa = WMR.placeAsset(p, st.assets); if (!pa || !(pa.a.s >= 2)) return; var r = Math.ceil(pa.a.s / 2), list = [];
      w.queryDecos(p.x - r, p.y - r, p.x + r, p.y + r, function (d) { list.push(d); }); list.forEach(function (d) { if (w.removeDeco(d)) n++; }); np++;
    });
    w.commit(); S.toast('Đã dọn ' + n + ' icon quanh ' + np + ' công trình lớn (Kinh thành 6 ô, Thành 4 ô…). Ctrl+Z hoàn tác.'); S.redraw();
  }, { cat: 'Công cụ' });
  reg('tools.spawnhere', 'Đặt điểm xuất phát tại ô đang chọn', null, function () { var t = st.sel.tile || (st.sel.items[0] && st.sel.items[0].o); if (!t) { S.toast('Chọn 1 ô trước'); return; } S.setSpawn(t.x, t.y); }, { cat: 'Công cụ' });
  reg('help.keys', 'Phím tắt', 'F1', keysModal, { cat: 'Trợ giúp' }); reg('cmd.palette', 'Tìm lệnh', ['Ctrl+K'], openCmdk, { cat: 'Trợ giúp' });
  for (var bi = 1; bi <= 5; bi++) (function (n) { reg('bm.go' + n, 'Tới bookmark camera ' + n, 'Alt+' + n, function () { var b = st.bookmarks[n]; if (!b) { S.toast('Chưa có bookmark ' + n + ' (Ctrl+Alt+' + n + ' để lưu)'); return; } v.camx = b.x; v.camy = b.y; v.zoom = b.z; S.redraw(); }, { hide: 1 }); reg('bm.set' + n, 'Lưu bookmark camera ' + n, 'Ctrl+Alt+' + n, function () { st.bookmarks[n] = { x: v.camx, y: v.camy, z: v.zoom }; S.toast('Đã lưu bookmark ' + n); }, { hide: 1 }); })(bi);
  for (var ti = 0; ti < 10; ti++) (function (n) { reg('terr.' + n, '', String((n + 1) % 10), function () { var T = WM.TERRAIN[n]; if (!T) return; st.opt.terrain = T.k; st.opt.layer = 'terrain'; if (['brush', 'line', 'rect', 'fill', 'smooth'].indexOf(st.tool) < 0) S.setTool('brush'); S.toast('Địa hình: ' + T.name); S.refresh(['palette']); }, { hide: 1 }); })(ti);
  reg('brush.up', 'Tăng cỡ cọ', ']', function () { stepBrush(1); }, { cat: 'Công cụ' }); reg('brush.dn', 'Giảm cỡ cọ', '[', function () { stepBrush(-1); }, { cat: 'Công cụ' });
  function stepBrush(d) { var L = [1, 3, 5, 9, 15, 25], i = Math.max(0, L.indexOf(st.opt.size)); i = Math.max(0, Math.min(L.length - 1, i + d)); st.opt.size = L[i]; S.toast('Cỡ cọ ' + L[i] + '×' + L[i]); S.refresh(['palette']); S.redraw(); }
  S.setSpawn = function (x, y) { var w = st.world; if (WM.isBlocked(w.tiles[y * w.w + x])) { S.toast('Ô ' + WM.TERRAIN[w.tiles[y * w.w + x]].name + ' không đặt được điểm xuất phát'); return; } w.transact('Đặt điểm xuất phát', function () { w.setSpawn(x, y); }); S.toast('Đã đặt điểm xuất phát (' + x + ', ' + y + ')'); S.refresh(['details']); S.redraw(); };
  function toggleFlag(k) { st.flags[k] = !st.flags[k]; S.redraw(); }
  function setMode(i) { st.mode = i; $('#bMode').textContent = MODES[i] + ' ▾'; S.redraw(); }
  S.toggleFlag = toggleFlag; S.setMode = setMode;
  function togglePanel(p) { $('#app').classList.toggle('hide-' + p); if (window.innerWidth < 900) { var e = $('#' + p); e.classList.toggle('open'); } setTimeout(resize, 30); }
  function openTab(t) { st.btab = t; $('#app').classList.remove('hide-bottom'); if (window.innerWidth < 900) $('#bottom').classList.add('open'); S.panels.renderTabs && S.panels.renderTabs(); setTimeout(resize, 30); }
  S.openTab = openTab;

  /* phím tắt */
  function keyStr(e) { var k = e.key; if (k.length === 1) k = k.toUpperCase(); if (k === ' ') k = 'Space'; var s = (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey && !(k.length === 1 && !/[A-Z0-9]/.test(k) && k !== k.toLowerCase()) ? 'Shift+' : '') + k; return s; }
  var KMAP = null;
  function buildKeys() { KMAP = {}; CMD.forEach(function (c) { c.keys.forEach(function (k) { if (k) KMAP[k.toUpperCase()] = c; }); }); }
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    var tgt = e.target, typing = tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT');
    if (e.key === ' ' && !typing) { st.space = true; e.preventDefault(); return; }
    if ($('#cmdk').classList.contains('show')) return;
    if ($('#ovl').classList.contains('show')) { if (e.key === 'Escape') S.closeModal(); return; }
    var k = keyStr(e); if (!KMAP) buildKeys();
    var c = KMAP[k.toUpperCase()]; if (!c) { if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { c = KMAP[e.key.toUpperCase()]; } }
    if (!c) return; if (typing && !(e.ctrlKey || e.metaKey) && e.key !== 'Escape') return; if (typing && (e.key === 'z' || e.key === 'y' || e.key === 'c' || e.key === 'v') && (e.ctrlKey || e.metaKey)) return;
    if (typing && (e.key === 'Delete' || e.key === 'Backspace')) return;
    e.preventDefault(); c.run();
  });
  window.addEventListener('keyup', function (e) { if (e.key === ' ') st.space = false; });
  /* camera bằng mũi tên */
  var arrow = {};
  window.addEventListener('keydown', function (e) { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) >= 0 && !e.altKey && !e.ctrlKey) { var t = e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return; var d = (e.shiftKey ? 240 : 90) / v.zoom; if (e.key === 'ArrowLeft') v.camx -= d; if (e.key === 'ArrowRight') v.camx += d; if (e.key === 'ArrowUp') v.camy -= d / 2; if (e.key === 'ArrowDown') v.camy += d / 2; S.redraw(); e.preventDefault(); } });

  /* ---------------- Nhập liệu chuột/cảm ứng ---------------- */
  var ptrs = {}, pan = null, pinch = null, gesture = null, longT = 0;
  function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function evi(e) { var q = pos(e); return { alt: e.altKey, shift: e.shiftKey, ctrlKey: e.ctrlKey || e.metaKey, button: e.button, pointerType: e.pointerType, px: q.x, py: q.y }; }
  function cancelGesture() { if (gesture) { var T = WMT.TOOLS[gesture.tool]; if (T.cancel) T.cancel(ctx); gesture = null; } }
  function bindInput() {
    cv.addEventListener('pointerdown', function (e) {
      cv.setPointerCapture(e.pointerId); var p = pos(e); ptrs[e.pointerId] = p; var n = Object.keys(ptrs).length; closePop();
      if (n >= 2) { cancelGesture(); pan = null; var k = Object.keys(ptrs), a = ptrs[k[0]], b = ptrs[k[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return; }
      var c = cellAt(p.x, p.y), btn = e.button;
      if (btn === 1 || btn === 2 || (st.space && btn === 0)) { pan = { sx: p.x, sy: p.y, cx: v.camx, cy: v.camy, btn: btn, moved: false, cell: c }; return; }
      if (e.altKey && btn === 0) { WMT.pick(ctx, c, evi(e)); return; }
      var tool = WMT.TOOLS[st.tool];
      if (e.pointerType === 'touch' && st.tool === 'select' && !((c && WMT.hit(st.world, c, st.layers)) || S.artHit(p.x, p.y))) { pan = { sx: p.x, sy: p.y, cx: v.camx, cy: v.camy, btn: 0, moved: false, cell: c, tap: true }; return; }
      gesture = { tool: st.tool }; tool.down(ctx, c, evi(e)); st.hover = c; S.redraw();
    });
    cv.addEventListener('pointermove', function (e) {
      var p = pos(e), c = cellAt(p.x, p.y); if (e.pointerType === 'mouse' || gesture) st.hover = c;
      if (!ptrs[e.pointerId]) { S.redraw(); return; } ptrs[e.pointerId] = p;
      if (pinch && Object.keys(ptrs).length >= 2) { var k = Object.keys(ptrs), a = ptrs[k[0]], b = ptrs[k[1]], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; v.camx -= (mx - pinch.mx) / v.zoom; v.camy -= (my - pinch.my) / v.zoom; zoomAt(mx, my, d / pinch.d); pinch.d = d; pinch.mx = mx; pinch.my = my; return; }
      if (pan) { var dx = p.x - pan.sx, dy = p.y - pan.sy; if (Math.abs(dx) + Math.abs(dy) > 4) pan.moved = true; if (pan.moved) { v.camx = pan.cx - dx / v.zoom; v.camy = pan.cy - dy / v.zoom; } S.redraw(); return; }
      if (gesture) { WMT.TOOLS[gesture.tool].move(ctx, c, evi(e)); }
      S.redraw();
    });
    function up(e) {
      var p = ptrs[e.pointerId]; delete ptrs[e.pointerId]; if (Object.keys(ptrs).length < 2) pinch = null;
      if (pan) { var pp = pan; if (Object.keys(ptrs).length === 0) { pan = null; if (!pp.moved) { if (pp.btn === 2) showContext(e.clientX, e.clientY, pp.cell); else if (pp.tap && pp.cell) { gesture = { tool: 'select' }; var T = WMT.TOOLS.select; T.down(ctx, pp.cell, evi(e)); T.up(ctx, pp.cell, evi(e)); gesture = null; } } } return; }
      if (gesture) { var G = gesture; gesture = null; var c = p ? cellAt(p.x, p.y) : null; WMT.TOOLS[G.tool].up(ctx, c, evi(e)); S.refresh(['details', 'outliner']); }
      S.redraw();
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; pinch = null; pan = null; cancelGesture(); S.redraw(); });
    cv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { st.hover = null; S.redraw(); } });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); var p = pos(e); zoomAt(p.x, p.y, e.deltaY < 0 ? 1.14 : 1 / 1.14); }, { passive: false });
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('dblclick', function (e) { var p = pos(e), c = cellAt(p.x, p.y); if (c && st.tool === 'select') { var h = WMT.hit(st.world, c, st.layers); var ap = !h || h.t !== 'place' ? S.artHit(p.x, p.y) : null; if (ap) h = { t: 'place', o: ap }; if (h) S.focus(h.o.x, h.o.y, Math.max(v.zoom, 1)); } });
    /* minimap */
    var mmDrag = false; function mmGo(e) { var r = mm.getBoundingClientRect(), w = st.world; S.focus(Math.max(0, Math.min(w.w - 1, (e.clientX - r.left) / r.width * w.w)), Math.max(0, Math.min(w.h - 1, (e.clientY - r.top) / r.height * w.h))); }
    mm.addEventListener('pointerdown', function (e) { mm.setPointerCapture(e.pointerId); mmDrag = true; mmGo(e); e.stopPropagation(); }); mm.addEventListener('pointermove', function (e) { if (mmDrag) mmGo(e); }); mm.addEventListener('pointerup', function () { mmDrag = false; });
  }

  /* ---------------- Menu nổi / context ---------------- */
  var pop = null; function closePop() { if (pop) { pop.remove(); pop = null; } $$('#menus button.on').forEach(function (b) { b.classList.remove('on'); }); }
  S.closePop = closePop;
  function showPop(x, y, items) {
    closePop(); var d = document.createElement('div'); d.className = 'pop';
    d.innerHTML = items.map(function (it, i) { if (it === '-') return '<hr>'; var ck = it.check ? (it.check() ? '✓' : '') : '', key = it.cmd && CBY[it.cmd] && CBY[it.cmd].keys[0] ? CBY[it.cmd].keys[0] : (it.key || ''); return '<div class="it' + (it.dis && it.dis() ? ' dis' : '') + '" data-i="' + i + '"><span class="ck">' + ck + '</span><span>' + esc(it.t || (CBY[it.cmd] && CBY[it.cmd].title) || '') + '</span><span class="k">' + esc(key) + '</span></div>'; }).join('');
    document.body.appendChild(d); pop = d; var r = d.getBoundingClientRect(); d.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px'; d.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
    d.onclick = function (e) { var it = e.target.closest('.it'); if (!it) return; var o = items[+it.dataset.i]; closePop(); if (o.cmd) runCmd(o.cmd); else if (o.f) o.f(); };
  }
  S.showPop = showPop;
  document.addEventListener('pointerdown', function (e) { if (pop && !e.target.closest('.pop') && !e.target.closest('#menus') && !e.target.closest('#vpbar')) closePop(); }, true);
  function menuDefs() {
    var f = function (k) { return { t: '', check: function () { return st.flags[k]; } }; };
    function flag(k, t, cmd) { return { t: t, cmd: cmd, check: function () { return st.flags[k]; } }; }
    return {
      'Tệp': [{ cmd: 'file.save' }, { cmd: 'file.github', t: 'Dữ liệu / GitHub…' }, '-', { cmd: 'file.reload' }, { cmd: 'file.export' }, { cmd: 'file.import' }],
      'Sửa': [{ cmd: 'edit.undo', dis: function () { return !st.world.canUndo(); } }, { cmd: 'edit.redo', dis: function () { return !st.world.canRedo(); } }, '-', { cmd: 'edit.copy' }, { cmd: 'edit.paste' }, { cmd: 'edit.rot' }, { cmd: 'edit.flip' }, '-', { cmd: 'edit.delete' }, { cmd: 'edit.deselect' }],
      'Xem': [{ t: 'Tới điểm xuất phát', cmd: 'nav.spawn' }, { cmd: 'nav.goto' }, { cmd: 'view.focus' }, '-', flag('grid', 'Lưới ô', 'view.grid'), flag('chunks', 'Đường chunk 16×16', 'view.chunks'), flag('tint', 'Phủ màu quốc gia', 'view.tint'), flag('borders', 'Viền quốc gia', 'view.borders'), flag('cliffs', 'Vách đá rìa map', 'view.cliffs'), flag('objects', 'Công trình & icon', 'view.objects'), flag('labels', 'Nhãn tên', 'view.labels'), flag('anim', 'Nước chuyển động', 'view.anim'), flag('fx', 'Mây & chim', 'view.fx'), { cmd: 'view.birds' }, { cmd: 'view.walls' }, flag('issues', 'Marker lỗi', 'view.issues'), flag('minimap', 'Minimap', 'view.minimap'), flag('stats', 'Thống kê', 'view.stats'), '-', { cmd: 'ui.left', t: 'Bảng Palette' }, { cmd: 'ui.right', t: 'Bảng Outliner/Details' }, { cmd: 'ui.bottom', t: 'Khay dưới' }, { cmd: 'ui.all' }, { cmd: 'ui.reset' }],
      'Công cụ': [{ cmd: 'tools.random' }, '-', { cmd: 'tools.check' }, { cmd: 'tools.fixplaces' }, { cmd: 'tools.upgradepeaks' }, { cmd: 'tools.makeswamp' }, { cmd: 'tools.clearplaces' }, { cmd: 'tools.spawnhere' }, '-', { cmd: 'tab.content' }, { cmd: 'tab.history' }, { cmd: 'tab.check' }, { cmd: 'tab.log' }],
      'Trợ giúp': [{ cmd: 'help.keys' }, { cmd: 'cmd.palette' }]
    };
  }
  function buildMenus() {
    var defs = menuDefs(), nav = $('#menus'); nav.innerHTML = Object.keys(defs).map(function (k) { return '<button data-m="' + k + '">' + k + '</button>'; }).join('');
    $$('#menus button').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); if (b.classList.contains('on')) { closePop(); return; } var r = b.getBoundingClientRect(); showPop(r.left, r.bottom + 2, menuDefs()[b.dataset.m]); b.classList.add('on'); }; b.onmouseenter = function () { if ($('#menus button.on') && !b.classList.contains('on')) b.onclick({ stopPropagation: function () { } }); }; });
  }
  function showContext(cx, cy, cell) {
    var w = st.world, items = [];
    if (cell) { var h = WMT.hit(w, cell, st.layers), t = w.tiles[cell.y * w.w + cell.x]; items.push({ t: 'Ô ' + cell.x + ', ' + cell.y + ' · ' + WM.TERRAIN[t].name, f: function () { }, dis: function () { return true; } }, '-');
      if (h) items.push({ t: 'Chọn ' + (h.t === 'place' ? h.o.name : 'icon ' + h.o.t), f: function () { st.sel.items = [h]; st.sel.tile = null; S.selChangedAll(); } });
      items.push({ t: 'Chọn ô này', f: function () { st.sel.items = []; st.sel.tile = { x: cell.x, y: cell.y }; S.selChangedAll(); } }, { t: 'Hút mẫu địa hình', f: function () { WMT.pick(ctx, cell, {}); } }, { t: 'Đặt điểm xuất phát tại đây', f: function () { S.setSpawn(cell.x, cell.y); } }, { t: 'Đặt địa điểm ' + (WM.KINDS.filter(function (k) { return k.k === st.opt.kind; })[0] || {}).name + ' tại đây', f: function () { WMT.TOOLS.place.down(ctx, cell, {}); } });
      var selP = st.sel.items.length === 1 && st.sel.items[0].t === 'place' ? st.sel.items[0].o : null; if (selP && !(selP.x === cell.x && selP.y === cell.y)) items.push({ t: 'Dời “' + selP.name + '” tới ô này', f: function () { var ok = S.movePlaceTo(selP, cell.x, cell.y); if (ok) S.toast('Đã dời ' + selP.name + ' tới ' + cell.x + ', ' + cell.y); } });
      if (h && h.t === 'place') items.push({ t: 'Xoá “' + h.o.name + '”', f: function () { S.confirm('Xoá địa điểm <b>' + esc(h.o.name) + '</b>?', function () { w.transact('Xoá ' + h.o.name, function () { w.removePlace(h.o); }); st.sel.items = []; S.selChangedAll(); }, 'Xoá'); } });
      items.push('-', { t: 'Sao chép toạ độ', f: function () { try { navigator.clipboard.writeText(cell.x + ',' + cell.y); S.toast('Đã chép ' + cell.x + ',' + cell.y); } catch (e) { } } });
    }
    items.push({ cmd: 'edit.undo' }, { cmd: 'edit.redo' }, '-', { cmd: 'nav.spawn' }, { cmd: 'tools.check' });
    showPop(cx, cy, items);
  }
  S.selChangedAll = function () { S.refresh(['details', 'outliner']); S.redraw(); };
  /* viewport bar buttons */
  function bindVpBar() {
    $('#bMode').onclick = function (e) { var r = e.currentTarget.getBoundingClientRect(); showPop(r.left, r.bottom + 2, MODES.map(function (m, i) { return { t: m, check: function () { return st.mode === i; }, f: function () { setMode(i); } }; })); };
    $('#bFlags').onclick = function (e) { var r = e.currentTarget.getBoundingClientRect(), K = [['tile', 'Ô rời (kiểu Thái Ngô)'], ['grid', 'Lưới ô'], ['chunks', 'Đường chunk'], ['tint', 'Phủ màu quốc gia'], ['borders', 'Viền quốc gia'], ['cliffs', 'Vách đá rìa map'], ['objects', 'Công trình & icon'], ['labels', 'Nhãn tên'], ['anim', 'Nước chuyển động'], ['fx', 'Mây & chim'], ['issues', 'Marker lỗi'], ['minimap', 'Minimap'], ['stats', 'Thống kê']]; showPop(r.left, r.bottom + 2, K.map(function (k) { return { t: k[1], check: function () { return st.flags[k[0]]; }, f: function () { toggleFlag(k[0]); setTimeout(function () { $('#bFlags').click(); }, 0); } }; })); };
    $('#bLayers').onclick = function (e) { var r = e.currentTarget.getBoundingClientRect(), items = []; Object.keys(st.layers).forEach(function (k) { var L = st.layers[k]; items.push({ t: (L.visible ? '👁 ' : '🚫 ') + L.name, f: function () { L.visible = !L.visible; S.redraw(); S.refresh(['palette']); setTimeout(function () { $('#bLayers').click(); }, 0); } }, { t: '     ' + (L.locked ? '🔒 Khoá' : '🔓 Mở') + ' — ' + L.name, f: function () { L.locked = !L.locked; S.refresh(['palette']); setTimeout(function () { $('#bLayers').click(); }, 0); } }); }); showPop(r.left, r.bottom + 2, items); };
    $('#bGoto').onclick = gotoModal; $('#bCmd').onclick = openCmdk; $('#bSave').onclick = function () { saveAll(); };
    $('#bPanels').onclick = function (e) { var r = e.currentTarget.getBoundingClientRect(); showPop(r.left - 100, r.bottom + 2, [{ t: 'Palette', f: function () { $('#left').classList.toggle('open'); $('#right').classList.remove('open'); $('#bottom').classList.remove('open'); } }, { t: 'Outliner / Details', f: function () { $('#right').classList.toggle('open'); $('#left').classList.remove('open'); $('#bottom').classList.remove('open'); } }, { t: 'Content / History / Check', f: function () { $('#bottom').classList.toggle('open'); $('#left').classList.remove('open'); $('#right').classList.remove('open'); S.panels.renderTabs && S.panels.renderTabs(); } }]); };
  }
  function gotoModal() { var b = S.modal('Tới toạ độ', '<div class="row2"><div><label class="f">X (0–' + (st.world.w - 1) + ')</label><input type="number" id="gx" value="' + (st.hover ? st.hover.x : st.world.spawn.x) + '"></div><div><label class="f">Y (0–' + (st.world.h - 1) + ')</label><input type="number" id="gy" value="' + (st.hover ? st.hover.y : st.world.spawn.y) + '"></div></div>', [{ t: 'Hủy' }, { t: 'Tới', c: 'pri', f: function () { S.focus(+$('#gx').value || 0, +$('#gy').value || 0, Math.max(v.zoom, .8)); } }]); setTimeout(function () { var e = $('#gx'); if (e) { e.focus(); e.select(); } }, 30); b.onkeydown = function (e) { if (e.key === 'Enter') { S.closeModal(); S.focus(+$('#gx').value || 0, +$('#gy').value || 0, Math.max(v.zoom, .8)); } }; }
  function keysModal() {
    var rows = CMD.filter(function (c) { return c.keys.length && !c.o.hide && c.title; }).map(function (c) { return '<div class="row"><div class="m">' + esc(c.title) + '</div>' + c.keys.map(function (k) { return '<kbd>' + esc(k) + '</kbd>'; }).join(' ') + '</div>'; }).join('');
    S.modal('Phím tắt', '<div style="max-height:62vh;overflow:auto">' + rows + '<div class="row"><div class="m">Kéo bản đồ</div><kbd>Chuột giữa</kbd> <kbd>Chuột phải</kbd> <kbd>Space + kéo</kbd></div><div class="row"><div class="m">Hút mẫu ở mọi công cụ</div><kbd>Alt + bấm</kbd></div><div class="row"><div class="m">Chọn địa hình nhanh</div><kbd>1</kbd>…<kbd>0</kbd></div><div class="row"><div class="m">Dịch camera</div><kbd>← ↑ → ↓</kbd></div><div class="row"><div class="m">Dời đối tượng chọn 1 ô</div><kbd>Alt + ← ↑ → ↓</kbd></div></div>');
  }

  /* ---------------- Command palette ---------------- */
  var cmdItems = [], cmdSel = 0;
  function openCmdk() { $('#cmdk').classList.add('show'); var i = $('#cmdIn'); i.value = ''; renderCmdk(); setTimeout(function () { i.focus(); }, 10); }
  function closeCmdk() { $('#cmdk').classList.remove('show'); }
  function renderCmdk() {
    var q = $('#cmdIn').value.trim().toLowerCase(), items = [];
    CMD.forEach(function (c) { if (!c.title || c.o.hide) return; if (!q || c.title.toLowerCase().indexOf(q) >= 0) items.push({ t: c.title, k: c.keys[0] || '', run: c.run, cat: c.o.cat }); });
    if (q.length >= 1 && st.world) st.world.places.forEach(function (p) { if (p.name.toLowerCase().indexOf(q) >= 0 || (q.indexOf(',') > 0 && (p.x + ',' + p.y) === q)) items.push({ t: '⌖ ' + p.name, k: p.kind + ' ' + p.x + ',' + p.y, run: function () { st.sel.items = [{ t: 'place', o: p }]; S.focus(p.x, p.y, Math.max(v.zoom, 1)); S.selChangedAll(); } }); });
    var m = q.match(/^(\d+)\s*[, ]\s*(\d+)$/); if (m) items.unshift({ t: '⌖ Tới ô ' + m[1] + ', ' + m[2], k: '', run: function () { S.focus(+m[1], +m[2], Math.max(v.zoom, .8)); } });
    cmdItems = items.slice(0, 40); cmdSel = 0; paintCmdk();
  }
  function paintCmdk() { $('#cmdList').innerHTML = cmdItems.map(function (it, i) { return '<div class="ci' + (i === cmdSel ? ' on' : '') + '" data-i="' + i + '"><span>' + esc(it.t) + '</span><small>' + esc((it.cat ? it.cat + ' · ' : '') + it.k) + '</small></div>'; }).join('') || '<div class="ci"><span class="hint">Không có kết quả</span></div>'; var on = $('#cmdList .ci.on'); if (on) on.scrollIntoView({ block: 'nearest' }); }
  function bindCmdk() {
    var i = $('#cmdIn'); i.oninput = renderCmdk;
    i.onkeydown = function (e) { if (e.key === 'Escape') closeCmdk(); else if (e.key === 'ArrowDown') { cmdSel = Math.min(cmdItems.length - 1, cmdSel + 1); paintCmdk(); e.preventDefault(); } else if (e.key === 'ArrowUp') { cmdSel = Math.max(0, cmdSel - 1); paintCmdk(); e.preventDefault(); } else if (e.key === 'Enter') { var it = cmdItems[cmdSel]; closeCmdk(); if (it) it.run(); } };
    $('#cmdList').onclick = function (e) { var c = e.target.closest('.ci'); if (!c) return; var it = cmdItems[+c.dataset.i]; closeCmdk(); if (it) it.run(); };
    $('#cmdk').onclick = function (e) { if (e.target === $('#cmdk')) closeCmdk(); };
  }

  /* ---------------- Dock splitters ---------------- */
  function bindSplit(id, varName, axis, min, max, rev) {
    var el = $(id); el.addEventListener('pointerdown', function (e) {
      el.setPointerCapture(e.pointerId); el.classList.add('drag'); var start = axis === 'x' ? e.clientX : e.clientY, cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(varName)) || (axis === 'x' ? (rev ? 300 : 236) : 230);
      function mv(ev) { var d = (axis === 'x' ? ev.clientX : ev.clientY) - start; var nv = Math.max(min, Math.min(max, cur + (rev ? -d : d))); document.documentElement.style.setProperty(varName, nv + 'px'); resize(); }
      function upp() { el.classList.remove('drag'); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', upp); saveLayout(); }
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', upp);
    });
  }
  function saveLayout() { try { var cs = getComputedStyle(document.documentElement); localStorage.setItem(LAYOUT, JSON.stringify({ lw: cs.getPropertyValue('--lw'), rw: cs.getPropertyValue('--rw'), bh: cs.getPropertyValue('--bh') })); } catch (e) { } }
  function loadLayout() { try { var l = JSON.parse(localStorage.getItem(LAYOUT) || 'null'); if (l) { ['lw', 'rw', 'bh'].forEach(function (k) { if (l[k] && /px/.test(l[k])) document.documentElement.style.setProperty('--' + k, l[k].trim()); }); } } catch (e) { } }

  /* ---------------- Map Check ---------------- */
  S.runCheck = function (open) {
    if (!st.world) return null; st.check = WMK.run(st.world, st.assets); S.refresh(['check']); S.redraw();
    if (open) { openTab('check'); S.toast('Map Check: ' + st.check.errors + ' lỗi · ' + st.check.warns + ' cảnh báo'); } return st.check;
  };

  /* ---------------- Tài nguyên (asset) ---------------- */
  /* danh mục công trình/trang trí trong thành: nạp 1 lần, ảnh lấy từ tài nguyên đang gắn trong map */
  if (WMR.CB) { WMR.CB.assetSrc = function (key) { return st.assets[key] || null; }; WMR.CB.onImg = function () { S.redraw(); }; WMR.CB.onChange = function () { S.redraw(); S.refresh(['content', 'palette']); }; WMR.CB.load('database/city-buildings.json'); }
  S.setAsset = function (key, obj) { if (obj) st.assets[key] = obj; else delete st.assets[key]; st.ground.setAssets(st.assets); S.noteChange('Tài nguyên ' + key); S.redraw(); S.refresh(['content', 'palette']); };
  S.noteChange = function (why) { st.assetsDirty = true; scheduleDraft(); };
  function b64FromBlob(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  function dataURL(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  S.dataURL = dataURL;
  function ghApi(path) { var c = VG.cfg; return 'https://api.github.com/repos/' + c.owner + '/' + c.repo + '/contents/' + path; }
  function ghPutFile(path, b64, msg) {
    var tk = VG.getToken && VG.getToken(); if (!tk) return Promise.reject(new Error('Chưa có token GitHub')); var c = VG.cfg, h = { Authorization: 'Bearer ' + tk, Accept: 'application/vnd.github+json' };
    return fetch(ghApi(path) + '?ref=' + encodeURIComponent(c.branch), { headers: h }).then(function (r) { if (r.status === 404) return null; if (!r.ok) throw new Error('Đọc sha lỗi ' + r.status); return r.json(); }).then(function (cur) {
      var body = { message: msg || ('Cập nhật ' + path), content: b64, branch: c.branch }; if (cur && cur.sha) body.sha = cur.sha;
      return fetch(ghApi(path), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: JSON.stringify(body) });
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.message) || ('Ghi lỗi ' + r.status)); return j; }); });
  }
  S.ghPutFile = ghPutFile;
  /* nhập ảnh cho 1 slot: lưu file gốc (KHÔNG co nhỏ, KHÔNG nhúng base64 vào JSON) → upload vào assets/worldmap/ khi Lưu */
  S.importAsset = function (key, file) {
    if (!/^image\/(png|webp|jpeg)$/.test(file.type)) { S.toast('Chỉ nhận PNG / WebP / JPG'); return Promise.resolve(); }
    return dataURL(file).then(function (url) {
      var im = new Image(); return new Promise(function (res) { im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = url; }).then(function (img) {
        if (!img) { S.toast('Không đọc được ảnh'); return; } var isT = /^t_/.test(key), warn = '';
        if (isT && (img.naturalWidth !== img.naturalHeight)) warn = 'Texture đất nên VUÔNG 512×512 (ảnh này ' + img.naturalWidth + '×' + img.naturalHeight + ', sẽ bị kéo méo).';
        else if (isT && img.naturalWidth !== 512) warn = 'Texture đất chuẩn 512×512 (ảnh này ' + img.naturalWidth + '×' + img.naturalHeight + ').';
        var ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg', cur = st.assets[key] || {};
        var pk = /^k_(capital|city|fortress|village)/.exec(key), ps = pk ? WMR.PLACE_S[pk[1]] : 0;   /* công trình: mặc định đúng Cỡ khuyến nghị (6/4/2/1 ô) và đáy ảnh = đỉnh dưới hình thoi chân */
        S.setAsset(key, { src: url, s: cur.s || ps || (/^b_/.test(key) ? 1.25 : 1), dy: cur.dy != null && cur.s ? cur.dy : (ps ? 16 * ps - 8 : 0), pending: { name: key.replace(/[^a-z0-9_]+/gi, '-') + '.' + ext, file: file } });
        S.toast(warn || ('Đã gắn ảnh cho ' + key + ' — nhớ Lưu để upload lên GitHub'), warn ? 'w' : 'i'); S.log('Gắn ' + key + ' ← ' + file.name + ' (' + img.naturalWidth + '×' + img.naturalHeight + ', ' + Math.round(file.size / 1024) + ' KB)' + (warn ? ' ⚠ ' + warn : ''));
      });
    });
  };
  function uploadPending() {
    var keys = Object.keys(st.assets).filter(function (k) { return st.assets[k].pending; }); if (!keys.length) return Promise.resolve(0);
    var n = 0; return keys.reduce(function (p, k) { return p.then(function () { var a = st.assets[k], path = ASSET_DIR + a.pending.name; return b64FromBlob(a.pending.file).then(function (b) { return ghPutFile(path, b, 'Worldmap asset ' + k); }).then(function () { a.src = path + '?v=' + Date.now().toString(36); a.rawPath = path; delete a.pending; n++; S.log('Đã upload ' + path); }); }); }, Promise.resolve()).then(function () { st.ground.setAssets(st.assets); S.refresh(['content']); return n; });
  }
  function assetsForSave() { var o = {}; Object.keys(st.assets).forEach(function (k) { var a = st.assets[k]; if (a.pending) return; o[k] = { src: (a.rawPath && a.src.indexOf('?') > 0 ? a.rawPath : a.src.replace(/\?v=[a-z0-9]+$/, '')), s: a.s || 1, dy: a.dy || 0 }; }); return o; }

  /* ---------------- Dữ liệu / lưu ---------------- */
  var draftT = 0;
  function scheduleDraft() { clearTimeout(draftT); draftT = setTimeout(function () { try { var a = {}; Object.keys(st.assets).forEach(function (k) { if (!st.assets[k].pending) a[k] = st.assets[k]; }); localStorage.setItem(DRAFT, JSON.stringify({ t: Date.now(), map: st.world.toJSON(), assets: a })); } catch (e) { } }, 2500); }
  function exportFile() { var b = new Blob([JSON.stringify(st.world.toJSON())], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'worldmap.json'; a.click(); S.log('Xuất worldmap.json'); }
  function saveAll() {
    var w = st.world; if (!VG.getToken || !VG.getToken()) { scheduleDraft(); S.toast('Đã lưu nháp trong trình duyệt. Muốn lên GitHub: nhập token ở Tệp → Dữ liệu / GitHub'); dataModal(); return; }
    var chk = WMK.run(w, st.assets); if (chk.errors) { S.confirm('Map Check còn <b>' + chk.errors + ' lỗi nặng</b> (địa điểm kẹt trong nước/núi…). Vẫn lưu lên GitHub?', doSave, 'Vẫn lưu'); S.runCheck(true); return; } doSave();
    function doSave() { S.toast('Đang lưu lên GitHub…'); uploadPending().then(function (n) { return VG.save(PATHS.map, w.toJSON(), 'Cập nhật bản đồ thế giới (Worldmap Studio)').then(function () { var A = assetsForSave(); var sty = (st.style.wallH !== 1 || st.style.wallRough) ? { wallH: st.style.wallH, wallRough: st.style.wallRough } : null; return (Object.keys(A).length || st.assetsDirty || sty) ? VG.save(PATHS.assets, sty ? { v: 1, assets: A, style: sty } : { v: 1, assets: A }, 'Cập nhật đồ họa bản đồ') : null; }); }).then(function () { w.markSaved(); st.assetsDirty = false; try { localStorage.removeItem(DRAFT); } catch (e) { } S.toast('✔ Đã lưu lên GitHub'); S.log('Lưu GitHub OK: ' + PATHS.map); }).catch(function (e) { S.notice(false, 'Lưu thất bại', esc(e.message)); S.log('Lưu thất bại: ' + e.message, 'e'); }); }
  }
  function dataModal() {
    var tk = VG.getToken ? VG.getToken() : '';
    var b = S.modal('💾 Dữ liệu bản đồ', '<div class="hint">Bản đồ ' + st.world.w + '×' + st.world.h + ' · ' + st.world.places.length + ' địa điểm · ' + st.world.decos.length + ' icon.</div><div class="sec">GitHub</div><label class="f">Token GitHub (Contents: Read &amp; write) — chỉ giữ trong phiên này, không ghi vào code</label><input type="text" id="tk" value="' + esc(tk) + '" placeholder="ghp_… / github_pat_…" autocomplete="off"><div class="hint">Ghi vào <b>' + PATHS.map + '</b>, <b>' + PATHS.assets + '</b> và ảnh vào <b>' + ASSET_DIR + '</b>.</div>',
      [{ t: 'Đóng' }, { t: '⬇ Lấy từ GitHub', f: function () { runCmd('file.reload'); } }, { t: '⬆ Lưu lên GitHub', c: 'pri', f: function () { setTimeout(saveAll, 20); } }]);
    $('#tk', b).oninput = function () { VG.setToken && VG.setToken(this.value.trim()); };
  }
  function fetchJ(p) { return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return VG.fetchJSON ? VG.fetchJSON(p) : null; }); }
  S.setWorld = function (w, keepHist) {
    var old = st.world; if (old) { old._h = {}; }
    st.world = w; st.sel.items = []; st.sel.tile = null; st.sel.region = null; ctx.marquee = null;
    w.on('change', function (k) { S.redraw(); clearTimeout(S._rt); S._rt = setTimeout(function () { S.refresh(['details', 'outliner', 'history']); }, 90); scheduleDraft(); });
    w.on('history', function () { S.refresh(['history']); S.redraw(); });
    w.on('reset', function () { st.sel.items = []; st.sel.tile = null; S.refresh(['details', 'outliner']); });
    if (!st.ground) { st.ground = new WMR.Ground(glc, { world: w, assets: st.assets, force2d: /[?&]gl=0/.test(location.search) }); st.ground.onRedraw(S.redraw); } else st.ground.setWorld(w);
    /* cổng/tháp là icon nhưng nối liền với tường */
    st.ground.wallLink = function (x, y) { var d = st.world && st.world.decoAt(x, y); return !!d && (d.t === 'gate_x' || d.t === 'gate_y' || d.t === 'tower'); };
    S.redraw(); S.refresh(['palette', 'details', 'outliner', 'history', 'check', 'content']);
  };
  function loadRemote(replace) {
    return fetchJ(PATHS.map).then(function (j) {
      if (!j || !j.tiles) throw new Error('Không tìm thấy ' + PATHS.map);
      return fetchJ(PATHS.assets).then(function (a) { return [j, a]; }, function () { return [j, null]; });
    }).then(function (r) {
      var j = r[0], a = r[1], nw = WMC.World.fromJSON(j);
      if (replace && st.world) { st.world.replaceAll(nw, 'Lấy từ GitHub'); st.world.legacyZone = nw.legacyZone; st.world.markSaved(); }
      else S.setWorld(nw);
      st.assets = (a && a.assets) || {}; st.style = { wallH: +(a && a.style && a.style.wallH) || 1, wallRough: +(a && a.style && a.style.wallRough) || 0 }; st.ground.setAssets(st.assets); S.focus(st.world.spawn.x, st.world.spawn.y, .6); S.log('Đã tải ' + PATHS.map + ' (' + st.world.places.length + ' địa điểm)'); S.runCheck(); if (replace) S.toast('Đã lấy từ GitHub');
    });
  }
  function randomModal() {
    var b = S.modal('🎲 Tạo ngẫu nhiên', '<label class="f">Seed (cùng seed ra cùng bản đồ)</label><input type="text" id="seed" value="' + Math.floor(Math.random() * 1e8) + '"><div class="hint">Mọi thao tác là 1 bước Undo. Hai lựa chọn đầu giữ nguyên địa điểm, điểm xuất phát và mở đường cho địa điểm bị kẹt. Map Ô (v3): không tạo tường thành, giữ vùng sở hữu + Ô đất.</div><div class="chips"><button id="r1" class="pri">Địa hình + lãnh thổ</button><button id="r2">Chỉ rải lại icon</button><button id="r3" class="dng">Toàn bộ (địa điểm sinh lại)</button></div>', [{ t: 'Đóng' }]);
    var sd = function () { return (parseInt($('#seed', b).value, 10) || 1) >>> 0; }, w = st.world;
    /* Map Ô (model:"cell"): bộ sinh cũ tạo TƯỜNG THÀNH quanh lãnh thổ + không biết vùng sở hữu/Ô đất → làm sai mô hình 1 ô.
       Ở map Ô: bỏ tường (thành đất cỏ), giữ model + vùng sở hữu + Ô đất, và đảm bảo ô thành / ô sở hữu / Ô đất đi được. */
    var isCellW = function () { return w.model === 'cell'; };
    var noWall = function (n) { var T = WM.tIndex; for (var i = 0; i < n.tiles.length; i++) if (n.tiles[i] === T.wall) n.tiles[i] = T.grass; if (n.wallH) n.wallH = new Uint8Array(n.tiles.length); };
    var openCell = function (n, x, y) { if (x < 0 || y < 0 || x >= n.w || y >= n.h) return; var i = y * n.w + x; if (WM.isBlocked(n.tiles[i])) n.tiles[i] = WM.tIndex.grass; };
    $('#r1', b).onclick = function () { var s = sd(); S.closeModal(); var n = WM.generate(s); n.places = w.places.map(function (p) { return JSON.parse(JSON.stringify(p)); }); n.spawn = { x: w.spawn.x, y: w.spawn.y };
      if (isCellW()) { noWall(n); n.model = 'cell'; n.owner = w.owner; n.lots = w.lotList ? w.lotList() : []; n.places.forEach(function (p) { (p.cells || []).forEach(function (c) { openCell(n, c[0], c[1]); }); }); n.lots.forEach(function (l) { openCell(n, l.x, l.y); }); }
      n.places.forEach(function (p) { var i = p.y * n.w + p.x; if (WM.isBlocked(n.tiles[i])) n.tiles[i] = WM.tIndex.road; }); if (WM.isBlocked(n.tiles[n.spawn.y * n.w + n.spawn.x])) n.tiles[n.spawn.y * n.w + n.spawn.x] = WM.tIndex.road;
      var R = WM.rng(s + 5); n.decos = []; WM.scatterDecos(n, R, s); n.decos = n.decos.filter(function (d) { return !n.places.some(function (p) { return p.x === d.x && p.y === d.y; }) && !(n.lots || []).some(function (l) { return l.x === d.x && l.y === d.y; }); });
      w.replaceAll(n, 'Random địa hình' + (isCellW() ? '' : ' + lãnh thổ') + ' (seed ' + s + ')'); w.seed = s; S.toast('Đã random địa hình + lãnh thổ'); S.runCheck(); };
    $('#r2', b).onclick = function () { var s = sd(); S.closeModal(); var n = { w: w.w, h: w.h, tiles: w.tiles, owner: w.owner, places: w.places, decos: [], spawn: w.spawn, countries: w.countries }; WM.scatterDecos(n, WM.rng(s), s); w.begin('Rải lại icon (seed ' + s + ')'); w.decos.slice().forEach(function (d) { w.removeDeco(d); }); n.decos.forEach(function (d) { w.addDeco(d.t, d.x, d.y); }); w.commit(); S.toast('Đã rải lại icon'); };
    $('#r3', b).onclick = function () { var s = sd(); S.confirm('Thay toàn bộ bản đồ (kể cả địa điểm) bằng bản random mới? Có thể hoàn tác.', function () { var n = WM.generate(s); var cellW = isCellW(); if (cellW) { noWall(n); n.model = 'cell'; n.lots = []; }
      if (cellW) w.begin('Random toàn bộ (seed ' + s + ')');
      w.replaceAll(n, 'Random toàn bộ (seed ' + s + ')'); w.seed = s;
      if (cellW) { var short = 0; w.places.slice().forEach(function (p) { var N = WMR.zoneN ? WMR.zoneN(p.kind) : 0; if (N) { var zc = WMR.zoneFill(w, p, N); w.editPlace(p, { cells: zc }); if (zc.length < N) short++; } }); w.commit(); if (short) S.toast(short + ' địa điểm chưa đủ ô sở hữu (hết đất đi được) — xem Map Check, tô thêm bằng tool Sở hữu (O)'); }
      S.focus(w.spawn.x, w.spawn.y); S.runCheck(); }, 'Thay thế'); };
  }

  /* ---------------- Refresh panels ---------------- */
  var pend = {}, pt = 0;
  S.refresh = function (names) { names.forEach(function (n) { pend[n] = 1; }); if (pt) return; pt = setTimeout(function () { pt = 0; var p = pend; pend = {}; Object.keys(p).forEach(function (n) { var f = S.panels[n]; if (f) { try { f(); } catch (e) { console.error('panel ' + n, e); } } }); }, 30); };

  /* ---------------- Boot ---------------- */
  S.boot = function () {
    cv = $('#map'); g2 = cv.getContext('2d'); glc = $('#gl'); mm = $('#mm'); mg = mm.getContext('2d');
    loadLayout(); buildToolbar(); buildMenus(); bindInput(); bindVpBar(); bindCmdk(); buildKeys();
    bindSplit('#splitL', '--lw', 'x', 160, 460, false); bindSplit('#splitR', '--rw', 'x', 220, 560, true); bindSplit('#splitB', '--bh', 'y', 90, 600, true);
    var inp = document.createElement('input'); inp.type = 'file'; inp.id = 'fiImp'; inp.accept = '.json,application/json'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = function () { var f = inp.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { try { var j = JSON.parse(r.result); S.confirm('Thay bản đồ hiện tại bằng file <b>' + esc(f.name) + '</b>? (hoàn tác được)', function () { var m = WM.fromJSON(j); st.world.replaceAll(m, 'Nhập ' + f.name); S.runCheck(); S.notice(true, 'Đã nhập', 'Đã đọc ' + esc(f.name) + '.'); }, 'Thay thế'); } catch (e) { S.notice(false, 'Nhập thất bại', esc(e.message)); } inp.value = ''; }; r.readAsText(f); };
    window.addEventListener('resize', resize); window.addEventListener('beforeunload', function (e) { if (st.world && st.world.isDirty()) { e.preventDefault(); e.returnValue = ''; } });
    $('#oSearch').oninput = function () { S.refresh(['outliner']); };
    resize(); S.setTool('select'); setMode(0); requestAnimationFrame(loop);
    var boot = function () {
      /* test hook cho kiểm thử tự động */
      g.__WMS = S;
      var d = null; try { d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { }
      loadRemote(false).catch(function () { var w = new WMC.World(WM.generate(20261124)); S.setWorld(w); w.markSaved(); S.toast('Chưa có worldmap.json — đã tạo bản random mới'); }).then(function () {
        if (!st.world) return; st.world.markSaved(); S.focus(st.world.spawn.x, st.world.spawn.y, .6); S.setTool('select');
        if (d && d.map && d.map.tiles) S.confirm('Có <b>bản nháp chưa lưu lên GitHub</b> (' + new Date(d.t).toLocaleString('vi-VN') + '). Khôi phục bản nháp?', function () { st.world.replaceAll(WMC.World.fromJSON(d.map), 'Khôi phục bản nháp'); if (d.assets) { st.assets = d.assets; st.ground.setAssets(st.assets); } S.focus(st.world.spawn.x, st.world.spawn.y); S.runCheck(); }, 'Khôi phục');
        else S.log('Sẵn sàng.');
        g.__WMS_READY = true;
      });
    };
    boot();
  };
})(typeof window != 'undefined' ? window : globalThis);
