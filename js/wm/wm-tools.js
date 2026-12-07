/* wm-tools.js — bộ công cụ chỉnh sửa Worldmap (không phụ thuộc DOM, thao tác qua WMC.World).
   Mượn bố cục từ Unity Tile Palette (Pencil / Line / Box / Flood fill / Picker / Erase), Godot TileMap (select + copy/paste pattern),
   Unreal Foliage (scatter có mật độ, Shift = xoá) và Unreal Landscape (Smooth).
   Mỗi tool: down/move/up(ctx, cell, ev) + preview(ctx, cell). Một lần kéo = 1 transaction (1 bước Undo). */
(function (g) {
  'use strict';
  var WMT = g.WMT = {}, WM = g.WM;

  /* ---------- tiện ích ---------- */
  function brushIdx(w, cx, cy, size, shape) {
    var r = Math.floor(size / 2), a = [];
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (shape === 'circle' && dx * dx + dy * dy > r * r + r) continue;
      if (shape === 'diamond' && Math.abs(dx) + Math.abs(dy) > r) continue;
      var x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < w.w && y < w.h) a.push(y * w.w + x);
    }
    return a;
  }
  WMT.brushIdx = brushIdx;
  function lineCells(x0, y0, x1, y1) {
    var a = [], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx - dy, n = 0;
    for (;;) { a.push([x0, y0]); if ((x0 === x1 && y0 === y1) || ++n > 4000) break; var e2 = 2 * e; if (e2 > -dy) { e -= dy; x0 += sx; } if (e2 < dx) { e += dx; y0 += sy; } }
    return a;
  }
  WMT.lineCells = lineCells;
  function locked(ctx, layer) { if (ctx.layers && ctx.layers[layer] && ctx.layers[layer].locked) { ctx.toast('Layer đang khoá 🔒'); return true; } return false; }
  /* Tự động theo địa hình: ưu tiên deco có ảnh asset (núi lớn trong assets/worldmap/kit), icon code chỉ là phần đệm.
     Lặp lại một mục = tăng xác suất. SMALL = deco nhỏ thay thế khi chỗ đó không đủ khoảng cách cho núi lớn. */
  var AUTO = { forest: ['grove', 'grove', 'grove', 'pinegrove', 'orchard', 'meadow'], rock: ['mount', 'mount', 'mount', 'mount', 'mount', 'mount_warm', 'mount_fire', 'boulder'], snow: ['mount_snow', 'mount_snow', 'mount_snow', 'pine', 'pine'], swamp: ['reed', 'reed', 'reed', 'lily', 'lily', 'mossrock', 'mossrock', 'deadtree', 'deadtree', 'mangrove', 'willow', 'glowlog', 'bones', 'pillar', 'grave', 'spiritpond'], herb: ['spring'], grass: ['tree', 'bush', 'fern', 'flowers', 'flowers', 'sakura', 'boulder', 'crystal'], ruin: ['ruinpil', 'ruinarch', 'vinestone', 'ruinpil'], sand: ['mount_warm', 'boulder', 'boulder'] };
  var SMALL = { rock: 'boulder', snow: 'pine', sand: 'boulder' };
  WMT.autoDeco = function (w, i, R) { var t = WM.TERRAIN[w.tiles[i]]; var a = t && AUTO[t.k]; return a ? a[Math.floor(R() * a.length)] : null; };
  WMT.autoSmall = function (w, i) { var t = WM.TERRAIN[w.tiles[i]]; return t && SMALL[t.k] || null; };
  /* Nâng cấp icon 'Đỉnh núi' (peak, vẽ bằng code) cũ thành Núi lớn dùng ảnh asset. Chỗ chật (<3 ô tới núi lớn khác) -> thành tảng đá. 1 bước Undo. */
  WMT.upgradePeaks = function (w) {
    var isBig = function (t) { return !!(g.WMR && g.WMR.isBigDeco(t)); }, list = [], big = {}, nb = 0, ns = 0;
    w.decos.forEach(function (d) { if (d.t === 'peak') list.push(d); else if (isBig(d.t)) big[d.y * w.w + d.x] = 1; });
    list.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    var near = function (x, y) { for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) if (big[(y + dy) * w.w + x + dx] && w.inb(x + dx, y + dy)) return true; return false; };
    w.begin('Nâng cấp ' + list.length + ' đỉnh núi → núi lớn');
    list.forEach(function (d) {
      var x = d.x, y = d.y, k = (WM.TERRAIN[w.tiles[y * w.w + x]] || {}).k, h = (Math.imul(x + 3, 73856093) ^ Math.imul(y + 5, 19349663)) >>> 0, r = (h >>> 6) % 100, t;
      if (near(x, y)) { w.removeDeco(d); if (w.addDeco('boulder', x, y)) ns++; return; }
      t = k === 'snow' ? 'mount_snow' : k === 'sand' ? 'mount_warm' : k === 'rock' ? (r < 68 ? 'mount' : r < 88 ? 'mount_warm' : 'mount_fire') : 'mount';
      w.removeDeco(d); if (w.addDeco(t, x, y)) { big[y * w.w + x] = 1; nb++; }
    });
    w.commit(); return { big: nb, small: ns };
  };
  /* Biome đầm lầy: tô vùng (elip lệch bởi nhiễu cho viền tự nhiên) = đầm lầy + vũng nước, rồi rải lau sậy / lá sen / cây khô / cây đước.
     Không đụng tường thành, địa điểm, ô xuất phát. 1 bước Undo. rect = {x0,y0,x1,y1}. */
  WMT.makeSwamp = function (w, rect, seed) {
    var T = g.WM.tIndex, W = w.w, rs = (seed || (Date.now() & 0xffff)) >>> 0, R = function () { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296; };
    var ox = R() * 1000, oy = R() * 1000, cx = (rect.x0 + rect.x1) / 2, cy = (rect.y0 + rect.y1) / 2, rx = (rect.x1 - rect.x0 + 1) / 2, ry = (rect.y1 - rect.y0 + 1) / 2;
    function h(a, b) { var q = (Math.imul(a + 3, 73856093) ^ Math.imul(b + 5, 19349663)) >>> 0; q ^= q >>> 13; q = Math.imul(q, 1274126177) >>> 0; return (q & 65535) / 65535; }
    function vn(x, y) { var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return (h(xi, yi) * (1 - fx) + h(xi + 1, yi) * fx) * (1 - fy) + (h(xi, yi + 1) * (1 - fx) + h(xi + 1, yi + 1) * fx) * fy; }
    var locked = {}; w.places.forEach(function (p) { locked[p.y * W + p.x] = 1; }); locked[w.spawn.y * W + w.spawn.x] = 1;
    var cells = [], nW = 0, nS = 0, pool = {};
    w.begin('Tạo biome đầm lầy');
    for (var y = Math.max(0, rect.y0); y <= Math.min(w.h - 1, rect.y1); y++) for (var x = Math.max(0, rect.x0); x <= Math.min(w.w - 1, rect.x1); x++) {
      var i = y * W + x, dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry, e = Math.sqrt(dx * dx + dy * dy) + (vn(x / 6 + ox, y / 6 + oy) - .5) * .5 + (vn(x / 2.3 + oy, y / 2.3 + ox) - .5) * .12;
      if (e > 1 || locked[i] || w.tiles[i] === T.wall) continue;
      var isPool = e < .8 && vn(x / 4.2 + oy, y / 4.2 + ox) < .34 - e * .12;
      w.setTile(x, y, isPool ? T.water : T.swamp); if (isPool) { pool[i] = 1; nW++; } else { nS++; cells.push(i); }
      var d = w.decoAt(x, y); if (d && !(d.t === 'gate_x' || d.t === 'gate_y' || d.t === 'tower')) w.removeDeco(d);
    }
    var near = function (i) { return pool[i - 1] || pool[i + 1] || pool[i - W] || pool[i + W] || pool[i - W - 1] || pool[i + W + 1]; }, nd = 0;
    cells.forEach(function (i) {
      var x = i % W, y = (i / W) | 0, r = R(), nr = near(i), t = null;
      if (w.decoAt(x, y)) return;
      if (nr) t = r < .36 ? 'reed' : r < .58 ? 'lily' : r < .62 ? 'spiritpond' : null;
      else t = r < .06 ? 'reed' : r < .085 ? 'lily' : r < .11 ? 'deadtree' : r < .13 ? 'mangrove' : r < .15 ? 'willow' : r < .17 ? 'mossrock' : r < .178 ? 'glowlog' : r < .185 ? 'bones' : r < .19 ? 'pillar' : r < .194 ? 'grave' : null;
      var TREE = { deadtree: 1, mangrove: 1, willow: 1 };   /* cây lớn cách nhau ≥3 ô; đá/cột/bia cách nhau ≥2 ô */
      if (t && (TREE[t] || t === 'mossrock' || t === 'pillar' || t === 'grave' || t === 'glowlog')) { var rr = TREE[t] ? 2 : 1; for (var k = -rr; k <= rr && t; k++) for (var m = -rr; m <= rr; m++) { var q = w.decoAt(x + m, y + k); if (q && q.t !== 'reed' && q.t !== 'lily' && (TREE[t] ? TREE[q.t] : !TREE[q.t])) { t = null; break; } } }
      if (t && w.addDeco(t, x, y)) nd++;
    });
    w.commit(); return { swamp: nS, water: nW, decos: nd };
  };
  function spawnIdx(w) { return w.spawn.y * w.w + w.spawn.x; }
  function canTerrain(ctx, i, code) { var w = ctx.world; if (ctx.opt.protect && WM.isBlocked(code) && (w.placeMap.has(i) || i === spawnIdx(w))) return false; return true; }
  function setTerrain(ctx, i, code) {
    var w = ctx.world; if (!canTerrain(ctx, i, code)) return false;
    var WL = WM.tIndex.wall, was = w.tiles[i] === WL, ch = w.setTileI(i, code);
    /* độ cao tường theo ô: vẽ tường = ghi độ cao đang chọn (0 = mặc định chung); vẽ chồng lên tường cũ = đổi độ cao; phủ loại khác lên tường = xoá độ cao */
    if (code === WL) { if (w.setWallHI(i, ctx.opt.wallH || 0)) ch = true; } else if (was && w.wallH[i]) w.setWallHI(i, 0);
    if (ch && ctx.opt.cleanDecos) { var d = w.decoMap.get(i); if (d && ((code === WM.tIndex.wall) || (code === WM.tIndex.water && d.t !== 'lotus' && d.t !== 'spring'))) w.removeDeco(d); }
    return ch;
  }
  function setOwner(ctx, i, id) { var w = ctx.world; if (ctx.opt.landOnly && id && w.tiles[i] === WM.tIndex.water) return false; return w.setOwnerI(i, id); }
  function applyIdx(ctx, idxs) {
    var o = ctx.opt, n = 0, code = WM.tIndex[o.terrain], i;
    if (o.layer === 'owner') { for (i = 0; i < idxs.length; i++) if (setOwner(ctx, idxs[i], o.country)) n++; }
    else for (i = 0; i < idxs.length; i++) if (setTerrain(ctx, idxs[i], code)) n++;
    return n;
  }
  function layerName(ctx) { var o = ctx.opt; return o.layer === 'owner' ? 'quốc gia ' + (o.country ? (WM.COUNTRIES[o.country - 1] || {}).name : 'vô chủ') : (WM.TERRAIN[WM.tIndex[o.terrain]] || {}).name; }
  function layerKey(ctx) { return ctx.opt.layer === 'owner' ? 'owner' : 'terrain'; }
  function cellOK(w, c) { return c && w.inb(c.x, c.y); }
  /* ô đích của địa điểm bị chặn (nước/núi/tường) → mở thành đường, bỏ độ cao tường */
  WMT.openCell = function (w, x, y) { var i = y * w.w + x; if (!WM.isBlocked(w.tiles[i])) return false; w.setTileI(i, WM.tIndex.road); if (w.wallH && w.wallH[i] && w.setWallHI) w.setWallHI(i, 0); return true; };

  /* địa điểm phụ thuộc (parent = id) của các địa điểm đang kéo, khi bật 'dời kèm' */
  function kidsOf(ctx, items) {
    if (!ctx.opt.moveKids) return []; var w = ctx.world, ids = {}, out = [];
    items.forEach(function (it) { if (it.t === 'place' && it.o.kind !== 'capital') ids[it.o.id] = 1; }); /* dời Kinh đô: KHÔNG kéo thành/trấn/làng theo */
    w.places.forEach(function (p) { if (p.parent && ids[p.parent] && !items.some(function (z) { return z.o === p; })) out.push(p); });
    return out;
  }
  /* ---------- Hit-test & chọn ---------- */
  WMT.hit = function (w, c, L) {
    if (!cellOK(w, c)) return null; L = L || {};
    var pl = L.places || {}, dc = L.decos || {};
    var p = w.placeAt(c.x, c.y) || (g.WMR && g.WMR.placeCover ? g.WMR.placeCover(w.places, c.x, c.y) : null); if (p && pl.visible !== false && !pl.locked) return { t: 'place', o: p };
    var d = w.decoAt(c.x, c.y); if (d && dc.visible !== false && !dc.locked) return { t: 'deco', o: d }; return null;
  };
  WMT.isSel = function (sel, it) { return sel.items.some(function (s) { return s.o === it.o; }); };

  var TOOLS = {};
  WMT.TOOLS = TOOLS;
  WMT.ORDER = ['select', 'region', 'brush', 'line', 'rect', 'fill', 'smooth', 'picker', 'wallh', 'place', 'sub', 'deco', 'erase'];

  /* ===== Chọn & dời (V) ===== */
  TOOLS.select = {
    name: 'Chọn & Dời', key: 'V', icon: '⬚', hint: 'Bấm lên ảnh thành/trấn/làng để chọn · kéo để dời tự do (kể cả lên nước/núi) · kéo vùng trống để quét chọn · Shift = cộng dồn · Del = xoá',
    down: function (ctx, c, ev) {
      var w = ctx.world, s = ctx.sel; this.st = { start: c, last: c, moved: false, mode: null, shift: ev.shiftKey };
      if (!cellOK(w, c)) return;
      var h = WMT.hit(w, c, ctx.layers);
      if ((!h || h.t !== 'place') && ctx.artHit && ev && ev.px != null) { var ap = ctx.artHit(ev.px, ev.py); if (ap) h = { t: 'place', o: ap }; }
      if (h && WMT.isSel(s, h) && s.items.length) { this.st.mode = 'move'; w.begin('Dời ' + (s.items.length > 1 ? s.items.length + ' đối tượng' : (h.t === 'place' ? h.o.name : 'icon'))); return; }
      if (h) { if (!ev.shiftKey) s.items = []; if (!WMT.isSel(s, h)) s.items.push(h); s.tile = null; this.st.mode = 'move'; w.begin('Dời ' + (h.t === 'place' ? h.o.name : 'icon')); ctx.selChanged(); return; }
      this.st.mode = 'marquee';
    },
    move: function (ctx, c, ev) {
      var st = this.st, w = ctx.world; if (!st || !cellOK(w, c)) return;
      if (c.x === st.last.x && c.y === st.last.y) return;
      if (st.mode === 'move') {
        var dx = c.x - st.last.x, dy = c.y - st.last.y, items = ctx.sel.items, ok = true, i;
        for (i = 0; i < items.length && ok; i++) { var it = items[i], nx = it.o.x + dx, ny = it.o.y + dy; if (!w.inb(nx, ny)) { ok = false; break; }
          if (it.t === 'place') { var q = w.placeAt(nx, ny); if (q && q !== it.o && !items.some(function (z) { return z.o === q; }) && !kidsOf(ctx, items).some(function (z) { return z === q; })) ok = false; }
          else { var d2 = w.decoAt(nx, ny); if (d2 && d2 !== it.o && !items.some(function (z) { return z.o === d2; })) ok = false; } }
        if (!ok) return;
        /* dời theo thứ tự tránh va chạm ô tạm thời */
        var order = items.slice().sort(function (a, b) { return (dx + dy > 0 ? -1 : 1) * ((a.o.x + a.o.y) - (b.o.x + b.o.y)); });
        var kids = kidsOf(ctx, items), kok = kids.every(function (k) { var kx = k.x + dx, ky = k.y + dy; if (!w.inb(kx, ky)) return false; var kq = w.placeAt(kx, ky); return !kq || kq === k || kids.indexOf(kq) >= 0 || items.some(function (z) { return z.o === kq; }); });
        if (!kok) return;
        order = order.concat(kids.map(function (k) { return { t: 'place', o: k }; })).sort(function (a, b) { return (dx + dy > 0 ? -1 : 1) * ((a.o.x + a.o.y) - (b.o.x + b.o.y)); });
        order.forEach(function (it2) { if (it2.t === 'place') w.editPlace(it2.o, { x: it2.o.x + dx, y: it2.o.y + dy }); else w.moveDeco(it2.o, it2.o.x + dx, it2.o.y + dy); });
        st.moved = true; st.last = c; ctx.selChanged(true);
      } else if (st.mode === 'marquee') { st.moved = true; st.last = c; ctx.marquee = { x0: Math.min(st.start.x, c.x), y0: Math.min(st.start.y, c.y), x1: Math.max(st.start.x, c.x), y1: Math.max(st.start.y, c.y) }; }
    },
    up: function (ctx, c, ev) {
      var st = this.st, w = ctx.world, s = ctx.sel; this.st = null; if (!st) return;
      if (st.mode === 'move') { if (st.moved) { var opened = 0; ctx.sel.items.concat(kidsOf(ctx, ctx.sel.items).map(function (k) { return { t: 'place', o: k }; })).forEach(function (it) { if (it.t === 'place' && WMT.openCell(w, it.o.x, it.o.y)) opened++; }); w.commit(); if (opened) ctx.toast('Đã mở đường dưới ' + opened + ' địa điểm (ô cũ là nước/núi/tường)'); } else w.cancel(); ctx.selChanged(); return; }
      var m = ctx.marquee; ctx.marquee = null;
      if (st.mode === 'marquee' && st.moved && m) {
        if (!st.shift) s.items = []; s.tile = null;
        w.queryPlaces(m.x0, m.y0, m.x1, m.y1, function (p) { if (!WMT.isSel(s, { o: p })) s.items.push({ t: 'place', o: p }); });
        if (ctx.layers.decos.visible && !ctx.layers.decos.locked) w.queryDecos(m.x0, m.y0, m.x1, m.y1, function (d) { if (!WMT.isSel(s, { o: d })) s.items.push({ t: 'deco', o: d }); });
        ctx.selChanged(); return;
      }
      if (cellOK(w, c)) { if (!st.shift) s.items = []; s.tile = { x: c.x, y: c.y }; ctx.selChanged(); }
    },
    cancel: function (ctx) { if (this.st && this.st.mode === 'move') ctx.world.cancel(); this.st = null; ctx.marquee = null; },
    preview: function () { return null; }
  };

  /* ===== Vùng chọn chữ nhật (M) — để copy/paste ===== */
  TOOLS.region = {
    name: 'Chọn vùng', key: 'M', icon: '▭', hint: 'Kéo chữ nhật · Ctrl+C sao chép · Ctrl+V dán (Shift+R xoay, Shift+F lật) · Del xoá icon trong vùng',
    down: function (ctx, c) { if (!cellOK(ctx.world, c)) return; this.st = { s: c }; ctx.sel.region = { x0: c.x, y0: c.y, x1: c.x, y1: c.y }; ctx.selChanged(true); },
    move: function (ctx, c) { if (!this.st || !cellOK(ctx.world, c)) return; var s = this.st.s; ctx.sel.region = { x0: Math.min(s.x, c.x), y0: Math.min(s.y, c.y), x1: Math.max(s.x, c.x), y1: Math.max(s.y, c.y) }; ctx.selChanged(true); },
    up: function (ctx) { this.st = null; ctx.selChanged(); }, cancel: function () { this.st = null; }, preview: function () { return null; }
  };

  /* ===== Cọ vẽ (B) ===== */
  function strokeTool(name, key, icon, hint, stepFn, label) {
    return {
      name: name, key: key, icon: icon, hint: hint,
      down: function (ctx, c, ev) { if (!cellOK(ctx.world, c) || locked(ctx, layerKey(ctx))) { this.st = null; return; } this.st = { last: c, ev: ev, any: 0 }; ctx.world.begin(label(ctx, ev)); this.st.any += stepFn(ctx, c, c, ev); },
      move: function (ctx, c, ev) { var st = this.st; if (!st || !cellOK(ctx.world, c) || (c.x === st.last.x && c.y === st.last.y)) return; st.any += stepFn(ctx, st.last, c, ev); st.last = c; },
      up: function (ctx) { var st = this.st; this.st = null; if (!st) return; ctx.world.commit(); },
      cancel: function (ctx) { if (this.st) ctx.world.cancel(); this.st = null; },
      preview: function (ctx, c) { return cellOK(ctx.world, c) ? { cells: brushIdx(ctx.world, c.x, c.y, ctx.opt.size, ctx.opt.shape) } : null; }
    };
  }
  TOOLS.brush = strokeTool('Cọ', 'B', '🖌', 'Kéo để vẽ lớp đang chọn · [ ] đổi cỡ · Alt = hút mẫu', function (ctx, a, b) {
    var n = 0, pts = lineCells(a.x, a.y, b.x, b.y), w = ctx.world;
    for (var i = 0; i < pts.length; i++) n += applyIdx(ctx, brushIdx(w, pts[i][0], pts[i][1], ctx.opt.size, ctx.opt.shape)); return n;
  }, function (ctx) { return 'Vẽ ' + layerName(ctx); });

  /* ===== Làm mịn (S) — majority filter (Unreal Landscape Smooth) ===== */
  TOOLS.smooth = strokeTool('Làm mịn', 'S', '≈', 'Kéo để bo tròn mép loang lổ (chỉ lớp Địa hình): ô lẻ loi bị thay bằng loại chiếm đa số quanh nó', function (ctx, a, b) {
    var w = ctx.world, n = 0, pts = lineCells(a.x, a.y, b.x, b.y), seen = {}, i, j, k;
    if (ctx.opt.layer === 'owner') { var arr = w.owner; }
    for (j = 0; j < pts.length; j++) {
      var idxs = brushIdx(w, pts[j][0], pts[j][1], ctx.opt.size, ctx.opt.shape);
      for (i = 0; i < idxs.length; i++) {
        var id = idxs[i]; if (seen[id]) continue; seen[id] = 1;
        var x = id % w.w, y = (id / w.w) | 0, cnt = {}, best = -1, bc = 0, src = ctx.opt.layer === 'owner' ? w.owner : w.tiles;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; var xx = x + dx, yy = y + dy; if (!w.inb(xx, yy)) continue; var v = src[yy * w.w + xx]; cnt[v] = (cnt[v] || 0) + 1; if (cnt[v] > bc) { bc = cnt[v]; best = v; } }
        if (best >= 0 && best !== src[id] && bc >= 5) { if (ctx.opt.layer === 'owner') { if (setOwner(ctx, id, best)) n++; } else if (setTerrain(ctx, id, best)) n++; }
      }
    }
    return n;
  }, function () { return 'Làm mịn'; });

  /* ===== Đường thẳng (L) ===== */
  TOOLS.line = {
    name: 'Đường thẳng', key: 'L', icon: '╱', hint: 'Kéo từ điểm đầu tới điểm cuối rồi thả · dùng đúng cỡ cọ',
    down: function (ctx, c) { if (!cellOK(ctx.world, c) || locked(ctx, layerKey(ctx))) { this.st = null; return; } this.st = { a: c, b: c }; },
    move: function (ctx, c) { if (this.st && cellOK(ctx.world, c)) this.st.b = c; },
    up: function (ctx) { var st = this.st; this.st = null; if (!st) return; var w = ctx.world; w.begin('Đường ' + layerName(ctx)); var pts = lineCells(st.a.x, st.a.y, st.b.x, st.b.y); pts.forEach(function (p) { applyIdx(ctx, brushIdx(w, p[0], p[1], ctx.opt.size, ctx.opt.shape)); });
      if (ctx.opt.layer !== 'owner' && ctx.opt.terrain === 'wall' && ctx.opt.wallRamp) rampWall(ctx, pts); w.commit(); },
    cancel: function () { this.st = null; },
    preview: function (ctx, c) { var w = ctx.world, st = this.st; if (!st) return cellOK(w, c) ? { cells: brushIdx(w, c.x, c.y, ctx.opt.size, ctx.opt.shape) } : null; var m = {}, out = []; lineCells(st.a.x, st.a.y, st.b.x, st.b.y).forEach(function (p) { brushIdx(w, p[0], p[1], ctx.opt.size, ctx.opt.shape).forEach(function (i) { if (!m[i]) { m[i] = 1; out.push(i); } }); }); return { cells: out }; }
  };

  /* ----- Độ cao tường theo ô: Dốc (cao dần dọc đường) + công cụ Độ cao tường (H) ----- */
  function rampWall(ctx, pts) {
    var w = ctx.world, o = ctx.opt, h0 = o.wallH || 1, h1 = o.wallH2 || 1, n = pts.length, WL = WM.tIndex.wall;
    pts.forEach(function (p, k) { var h = h0 + (h1 - h0) * (n > 1 ? k / (n - 1) : 0); brushIdx(w, p[0], p[1], o.size, o.shape).forEach(function (i) { if (w.tiles[i] === WL) w.setWallHI(i, h); }); });
  }
  function paintWallH(ctx, pt, reset) {
    var w = ctx.world, WL = WM.tIndex.wall, n = 0, hv = reset ? 0 : (ctx.opt.wallH || 0);
    brushIdx(w, pt[0], pt[1], ctx.opt.size, ctx.opt.shape).forEach(function (i) { if (w.tiles[i] === WL && w.setWallHI(i, hv)) n++; }); return n;
  }
  TOOLS.wallh = {
    name: 'Độ cao tường', key: 'H', icon: '🧱', hint: 'Kéo lên ô tường để đặt độ cao riêng (thanh trượt ở bảng Palette) · bật "Dốc" = kéo 1 đường, cao dần từ đầu tới cuối · Shift = về cao mặc định · Alt+bấm = hút độ cao',
    down: function (ctx, c, ev) {
      var w = ctx.world; if (!cellOK(w, c) || locked(ctx, 'terrain')) { this.st = null; return; }
      if (ev.altKey) { var v = w.wallH[c.y * w.w + c.x]; if (w.tiles[c.y * w.w + c.x] === WM.tIndex.wall) { ctx.opt.wallH = v / 10; ctx.toast(v ? 'Hút độ cao tường: ×' + (v / 10).toFixed(1) : 'Ô này dùng cao mặc định chung'); ctx.paletteChanged(); } this.st = null; return; }
      this.st = { a: c, b: c, last: c, ramp: !!ctx.opt.wallRamp && !ev.shiftKey, reset: ev.shiftKey };
      if (!this.st.ramp) { w.begin(ev.shiftKey ? 'Tường: về cao mặc định' : 'Chỉnh độ cao tường'); paintWallH(ctx, [c.x, c.y], this.st.reset); }
    },
    move: function (ctx, c) {
      var st = this.st; if (!st || !cellOK(ctx.world, c)) return; if (st.ramp) { st.b = c; return; }
      if (c.x === st.last.x && c.y === st.last.y) return; lineCells(st.last.x, st.last.y, c.x, c.y).forEach(function (p) { paintWallH(ctx, p, st.reset); }); st.last = c;
    },
    up: function (ctx) {
      var st = this.st; this.st = null; if (!st) return;
      if (st.ramp) { var w = ctx.world; w.begin('Tường: dốc độ cao'); rampWall(ctx, lineCells(st.a.x, st.a.y, st.b.x, st.b.y)); w.commit(); } else ctx.world.commit();
    },
    cancel: function (ctx) { if (this.st && !this.st.ramp) ctx.world.cancel(); this.st = null; },
    preview: function (ctx, c) {
      var w = ctx.world, st = this.st; if (!st || !st.ramp) return cellOK(w, c) ? { cells: brushIdx(w, c.x, c.y, ctx.opt.size, ctx.opt.shape) } : null;
      var m = {}, out = []; lineCells(st.a.x, st.a.y, st.b.x, st.b.y).forEach(function (p) { brushIdx(w, p[0], p[1], ctx.opt.size, ctx.opt.shape).forEach(function (i) { if (!m[i]) { m[i] = 1; out.push(i); } }); }); return { cells: out };
    }
  };

  /* ===== Chữ nhật (R) ===== */
  TOOLS.rect = {
    name: 'Chữ nhật', key: 'R', icon: '▢', hint: 'Kéo góc đối góc · Tuỳ chọn Đặc/Viền ở bảng Palette',
    down: function (ctx, c) { if (!cellOK(ctx.world, c) || locked(ctx, layerKey(ctx))) { this.st = null; return; } this.st = { a: c, b: c }; },
    move: function (ctx, c) { if (this.st && cellOK(ctx.world, c)) this.st.b = c; },
    rectIdx: function (ctx, st) { var w = ctx.world, x0 = Math.min(st.a.x, st.b.x), x1 = Math.max(st.a.x, st.b.x), y0 = Math.min(st.a.y, st.b.y), y1 = Math.max(st.a.y, st.b.y), a = [], fill = ctx.opt.rectFill; for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (fill || x === x0 || x === x1 || y === y0 || y === y1) a.push(y * w.w + x); return a; },
    up: function (ctx) { var st = this.st; this.st = null; if (!st) return; var w = ctx.world; w.begin('Chữ nhật ' + layerName(ctx)); applyIdx(ctx, this.rectIdx(ctx, st)); w.commit(); },
    cancel: function () { this.st = null; },
    preview: function (ctx, c) { var st = this.st; if (!st) return cellOK(ctx.world, c) ? { cells: [c.y * ctx.world.w + c.x] } : null; var x0 = Math.min(st.a.x, st.b.x), x1 = Math.max(st.a.x, st.b.x), y0 = Math.min(st.a.y, st.b.y), y1 = Math.max(st.a.y, st.b.y); return { rect: { x0: x0, y0: y0, x1: x1, y1: y1 }, count: (x1 - x0 + 1) * (y1 - y0 + 1) }; }
  };

  /* ===== Đổ đầy (G) ===== */
  TOOLS.fill = {
    name: 'Đổ đầy', key: 'G', icon: '🪣', hint: 'Bấm để đổ vùng liền kề cùng loại · Shift = thay MỌI ô cùng loại trên cả map',
    down: function (ctx, c, ev) {
      var w = ctx.world, o = ctx.opt; if (!cellOK(w, c) || locked(ctx, layerKey(ctx))) return;
      var own = o.layer === 'owner', src = own ? w.owner : w.tiles, nv = own ? o.country : WM.tIndex[o.terrain], from = src[c.y * w.w + c.x];
      if (from === nv) { ctx.toast('Ô này đã đúng loại rồi'); return; }
      var N = w.w * w.h, hit = [], i;
      if (ev.shiftKey) { for (i = 0; i < N; i++) if (src[i] === from) hit.push(i); }
      else {
        var seen = new Uint8Array(N), q = [c.y * w.w + c.x], W = w.w, water = WM.tIndex.water; seen[q[0]] = 1;
        for (var h = 0; h < q.length; h++) {
          var cur = q[h]; hit.push(cur); var x = cur % W, y = (cur / W) | 0, nb = [x > 0 ? cur - 1 : -1, x < W - 1 ? cur + 1 : -1, y > 0 ? cur - W : -1, y < w.h - 1 ? cur + W : -1];
          for (var k = 0; k < 4; k++) { var j = nb[k]; if (j < 0 || seen[j] || src[j] !== from) continue; if (own && o.landOnly && nv && w.tiles[j] === water) continue; seen[j] = 1; q.push(j); }
          if (q.length > 400000) break;
        }
      }
      w.begin('Đổ ' + layerName(ctx)); var n = applyIdx(ctx, hit); w.commit(); ctx.toast('Đã đổ ' + n + ' ô');
    },
    move: function () { }, up: function () { }, cancel: function () { },
    preview: function (ctx, c) { return cellOK(ctx.world, c) ? { cells: [c.y * ctx.world.w + c.x] } : null; }
  };

  /* ===== Hút mẫu (I) ===== */
  WMT.pick = function (ctx, c, ev) {
    var w = ctx.world, o = ctx.opt; if (!cellOK(w, c)) return;
    var d = w.decoAt(c.x, c.y);
    if ((ev && ev.ctrlKey) || (d && o.layer === 'deco')) { if (d) { o.deco = d.t; ctx.toast('Hút icon: ' + d.t); ctx.paletteChanged(); } return; }
    if (o.layer === 'owner') { o.country = w.owner[c.y * w.w + c.x]; ctx.toast('Hút quốc gia: ' + (o.country ? WM.COUNTRIES[o.country - 1].name : 'Vô chủ')); }
    else { o.terrain = WM.TERRAIN[w.tiles[c.y * w.w + c.x]].k; ctx.toast('Hút địa hình: ' + WM.TERRAIN[w.tiles[c.y * w.w + c.x]].name); }
    ctx.paletteChanged();
  };
  TOOLS.picker = { name: 'Hút mẫu', key: 'I', icon: '💧', hint: 'Bấm để lấy loại đất/quốc gia tại ô (Ctrl = lấy icon) · Alt+bấm hoạt động ở mọi tool', down: function (ctx, c, ev) { WMT.pick(ctx, c, ev); }, move: function () { }, up: function () { }, cancel: function () { }, preview: function (ctx, c) { return cellOK(ctx.world, c) ? { cells: [c.y * ctx.world.w + c.x] } : null; } };

  /* ===== Đặt địa điểm (P) ===== */
  /* cỡ mới (wm-compound.js): footprint w×h, vành tường 50/50 — chỉ áp cho loại có trong bảng cỡ */
  WMT.compoundFields = function (ctx, kind) {
    var R = g.WMR, o = ctx.opt; if (R && R.cellModel) return null;   /* patch-6: map model:"cell" — mọi địa điểm = 1 ô, không footprint/vành tường */
    var d = R && R.defaultDim ? R.defaultDim(kind, o.citySize || 'L') : null; if (!d || o.compound === false) return null;
    var f = { w: d[0], h: d[1] }; if (kind === 'city') f.size = o.citySize || 'L'; if ((o.ring == null ? R.defaultRing(kind, o.citySize || 'L') : o.ring) && R.RING_KINDS[kind] && d[0] >= 3 && d[1] >= 3) { f.ring = 1; f.gate = o.gate || 'sw'; } return f;
  };
  WMT.footprintFree = function (w, p) {
    var R = g.WMR, f = R.footprint(p); if (!f) return w.inb(p.x, p.y) ? '' : 'Ngoài bản đồ';
    if (!w.inb(f.x0, f.y0) || !w.inb(f.x1, f.y1)) return 'Cỡ ' + f.w + '×' + f.h + ' tràn ra ngoài bản đồ';
    for (var i = 0; i < w.places.length; i++) { var q = w.places[i]; if (q === p) continue; var g2 = R.footprint(q); if (g2 ? !(g2.x1 < f.x0 || g2.x0 > f.x1 || g2.y1 < f.y0 || g2.y0 > f.y1) : R.inFootprint(p, q.x, q.y)) return 'Đè lên ' + q.name; }
    return '';
  };
  TOOLS.place = {
    name: 'Đặt địa điểm', key: 'P', icon: '📍', hint: 'Bấm để đặt địa điểm đúng loại đang chọn · Kinh đô/Thành trì/Thị trấn/Làng có cỡ ô riêng (tâm = ô bấm)',
    down: function (ctx, c) {
      var w = ctx.world, o = ctx.opt; if (!cellOK(w, c) || locked(ctx, 'places')) return;
      var ex = w.placeAt(c.x, c.y) || (g.WMR && g.WMR.placeCover ? g.WMR.placeCover(w.places, c.x, c.y) : null); if (ex) { ctx.sel.items = [{ t: 'place', o: ex }]; ctx.sel.tile = null; ctx.selChanged(); ctx.setTool('select'); return; }
      var tc = WM.TERRAIN[w.tiles[c.y * w.w + c.x]]; if (tc.block) { ctx.toast('Ô ' + tc.name + ' không đặt được địa điểm'); return; }
      var kind = WM.KINDS.filter(function (k) { return k.k === o.kind; })[0] || WM.KINDS[0];
      var p = { id: 'pl_' + Date.now().toString(36) + Math.floor(Math.random() * 999), name: (o.placeName || '').trim() || kind.name + ' mới', kind: o.kind, x: c.x, y: c.y, country: w.owner[c.y * w.w + c.x], parent: '', desc: '' };
      var cf = WMT.compoundFields(ctx, o.kind); if (cf) Object.keys(cf).forEach(function (k) { p[k] = cf[k]; });
      var bad = WMT.footprintFree(w, p); if (bad) { ctx.toast('Không đặt được: ' + bad); return; }
      if (o.kind === 'realm' && o.realmCfg) Object.keys(o.realmCfg).forEach(function (k) { p[k] = JSON.parse(JSON.stringify(o.realmCfg[k])); });
      w.begin('Đặt ' + p.name); w.addPlace(p); var zn = g.WMR && g.WMR.cellModel && g.WMR.zoneN ? g.WMR.zoneN(p.kind) : 0; if (zn) { var zc = g.WMR.zoneFill(w, p, zn); w.editPlace(p, { cells: zc }); if (zc.length < zn) ctx.toast('Chỉ tìm được ' + zc.length + '/' + zn + ' ô sở hữu quanh đây (hết đất đi được cùng quốc gia)'); } w.commit(); ctx.sel.items = [{ t: 'place', o: p }]; ctx.sel.tile = null; ctx.selChanged(); ctx.toast('Đã đặt ' + p.name); ctx.setTool('select');
    },
    move: function () { }, up: function () { }, cancel: function () { },
    preview: function (ctx, c) {
      if (!cellOK(ctx.world, c)) return null; var cf = WMT.compoundFields(ctx, ctx.opt.kind), R = g.WMR;
      if (!cf) return { cells: [c.y * ctx.world.w + c.x] };
      var f = R.footprint({ x: c.x, y: c.y, w: cf.w, h: cf.h }); return { rect: { x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1 }, count: cf.w * cf.h };
    }
  };

  /* ===== Quốc gia 20×20 (K): bấm = đặt điểm mốc (góc trên), vùng đổ xuống/phải, nghiêng theo hàng ===== */
  WMT.countryIdx = function (w, cn, anchor, shape) {
    var out = []; g.WMR.countryCells(anchor, shape).forEach(function (q) { if (w.inb(q.x, q.y)) out.push(q.y * w.w + q.x); }); return out;
  };
  WMT.countryShapeOpt = function (o) { var h = o.cH || 20; return { w: o.cW || 20, h: h, skew: h > 1 ? (o.cSkew || 0) / (h - 1) : 0 }; };
  /* ===== Ô nhỏ nội thành (B): đặt chức năng cho từng ô nhỏ 2×2 trong ô worldmap của thành ===== */
  function subApply(ctx, ev, key) {
    var w = ctx.world, q = ctx.s2g && ev && ev.px != null ? ctx.s2g(ev.px, ev.py) : null; if (!q) return;
    var gx = q.gx, gy = q.gy, p = g.WMR.placeCover(w.places, Math.floor(gx), Math.floor(gy)), CB = g.WMR.CB && g.WMR.CB.ready ? g.WMR.CB : null, o = ctx.opt, mode = o.subMode || 'b';
    if (!p || !g.WMR.hasInterior(p)) { if (key == null) ctx.toast('Bấm vào ô trong Kinh đô / Thành trì / Thị trấn / Làng'); return; }
    var I = g.WMR.interior(p), c = g.WMR.subAt(p, gx, gy); if (!c) return;
    if (c.part && I.map[c.part]) c = I.map[c.part];                                   /* bấm vào phần phủ của nhà lớn = bấm vào ô neo */
    var k = g.WMR.subKey(c.a, c.b), tag = p.id + '|' + k + (mode === 'x' ? '|' + Math.round(((gx - I.f.x0) * 2 - c.a) * 4) + Math.round(((gy - I.f.y0) * 2 - c.b) * 4) : '');
    if (key === tag) return; this.st.key = tag;
    if (c.fn === 'keep' || (c.fn === 'road' && mode !== 'x')) { if (key == null) ctx.toast(c.fn === 'road' ? 'Ô đường — không xây công trình được (trang trí thì được)' : 'Lõi cung điện/thành chủ — không đổi được'); return; }
    var sub = JSON.parse(JSON.stringify(p.sub || {})), cur = sub[k] || null;
    if (mode === 'x') {                                                                 /* ===== trang trí nhỏ đặt tay ===== */
      var fx = Math.max(.12, Math.min(.88, (gx - I.f.x0) * 2 - c.a)), fy = Math.max(.12, Math.min(.88, (gy - I.f.y0) * 2 - c.b));
      var list = cur && cur.deco ? cur.deco.slice() : (c.decoAuto ? c.decoAuto.slice() : []);
      if (ev.alt) { var bi = -1, bd = 9, i; list.forEach(function (d, i2) { var dd = Math.hypot(d.x - fx, d.y - fy); if (dd < bd) { bd = dd; bi = i2; } }); if (bi >= 0) { o.subDeco = list[bi].i; ctx.paletteChanged(); ctx.toast('Hút trang trí: ' + ((CB && CB.dby[o.subDeco] || {}).name || o.subDeco)); } return; }
      if (ev.shift) { if (list.length) { var ri = 0, rd = 9; list.forEach(function (d, i2) { var dd = Math.hypot(d.x - fx, d.y - fy); if (dd < rd) { rd = dd; ri = i2; } }); list.splice(ri, 1); } }
      else { if (list.length >= 4) { if (key == null) ctx.toast('Mỗi ô nhỏ tối đa 4 trang trí (Shift+bấm để xoá bớt)'); return; } if (!o.subDeco || !(CB && CB.dby[o.subDeco])) { ctx.toast('Chọn 1 trang trí ở bảng bên'); return; } list.push({ i: o.subDeco, x: +fx.toFixed(2), y: +fy.toFixed(2) }); }
      sub[k] = Object.assign({}, cur || {}, { deco: list });
      if (!sub[k].fn && !list.length) { delete sub[k].deco; sub[k].deco = []; }                  /* danh sách rỗng = cố ý không có trang trí (tắt tự rải ô này) */
    } else {                                                                            /* ===== công trình ===== */
      if (ev.alt) { o.subFn = c.fn; o.subLock = !!c.lock; if (c.bid) o.subB = c.bid; o.subDir = cur && cur.dir || 'auto'; ctx.paletteChanged(); ctx.toast('Hút: ' + ((CB && c.bid && CB.by[c.bid] ? CB.by[c.bid].name : g.WMR.SUB_NAME[c.fn]) || c.fn) + (c.lock ? ' 🔒' : '')); return; }
      if (ev.shift) { var keepDeco = cur && cur.deco; if (cur) { delete sub[k]; if (keepDeco) sub[k] = { deco: keepDeco }; } }
      else {
        var B = CB && o.subB ? CB.by[o.subB] : null, fn = B ? B.fn : (o.subFn || 'house'), ent = { fn: fn }, big = B && CB.isBig(B.id) ? B.size : null;
        if (B) ent.b = B.id; if (o.subLock || (B && B.lock)) ent.lock = 1; if (o.subDir && o.subDir !== 'auto') ent.dir = o.subDir; if (cur && cur.deco) ent.deco = cur.deco;
        if (big) {                                                                      /* nhà lớn: ô bấm = góc trên-trái, phủ big[0]×big[1] ô nhỏ */
          var i, j, bad = null; for (j = 0; j < big[1] && !bad; j++) for (i = 0; i < big[0] && !bad; i++) { var cc = I.map[(c.a + i) + ',' + (c.b + j)]; if (!cc || cc.fn === 'road' || cc.fn === 'keep') bad = 'Không đủ chỗ ' + big[0] + '×' + big[1] + ' ô đất thường ở đây (vướng đường/lõi/tường)'; else if ((i || j) && (cc.big || cc.part)) bad = 'Đè lên nhà lớn khác'; else if (!i && !j && cc.part) bad = 'Đè lên nhà lớn khác'; }
          if (bad) { if (key == null) ctx.toast(bad); return; }
          for (j = 0; j < big[1]; j++) for (i = 0; i < big[0]; i++) if (i || j) delete sub[(c.a + i) + ',' + (c.b + j)];
        }
        sub[k] = ent;
      }
    }
    var any = false, kk; for (kk in sub) { any = true; break; }
    w.editPlace(p, { sub: any ? sub : undefined }); ctx.selChanged(true);
  }
  TOOLS.sub = {
    name: 'Ô nhỏ nội thành', key: 'J', icon: '🏘️', hint: 'Chọn công trình hoặc trang trí ở bảng bên rồi bấm/kéo lên ô nhỏ (zoom gần) · Shift = trả về tự sinh / xoá bớt trang trí · Alt = hút · nhà lớn 2×2: bấm vào ô góc trên-trái',
    down: function (ctx, c, ev) { this.st = { key: null }; ctx.world.begin('Sửa ô nhỏ nội thành'); subApply.call(this, ctx, ev, null); },
    move: function (ctx, c, ev) { if (this.st) subApply.call(this, ctx, ev, this.st.key || 'x'); },
    up: function (ctx) { if (this.st) { ctx.world.commit(); } this.st = null; },
    cancel: function (ctx) { if (this.st) ctx.world.cancel(); this.st = null; },
    preview: function () { return null; }
  };
  TOOLS.country = {
    name: 'Quốc gia (vùng 20×20)', key: 'K', icon: '🏴', hint: 'Bấm = đặt điểm mốc quốc gia đang chọn (góc trên của vùng 20×20 = 400 ô) · vùng nghiêng trái/phải chỉnh ở bảng bên · đặt lại sẽ dời vùng',
    down: function (ctx, c) {
      var w = ctx.world, o = ctx.opt; if (!cellOK(w, c) || locked(ctx, 'owner')) return;
      var cn = w.countries.filter(function (q) { return q.id === o.country; })[0]; if (!cn) { ctx.toast('Chọn 1 quốc gia ở bảng bên trước'); return; }
      var shape = WMT.countryShapeOpt(o), anchor = { x: c.x, y: c.y }, idx = WMT.countryIdx(w, cn, anchor, shape), n = 0, oldIdx = [];
      if (cn.anchor) oldIdx = WMT.countryIdx(w, cn, cn.anchor, g.WMR.countryShape(cn));
      w.begin('Đặt quốc gia ' + cn.name + ' ' + shape.w + '×' + shape.h);
      oldIdx.forEach(function (i) { if (w.owner[i] === cn.id) w.setOwnerI(i, 0); });
      idx.forEach(function (i) { if (setOwner(ctx, i, cn.id)) n++; });
      w.editCountry(cn.id, { anchor: anchor, shape: { w: shape.w, h: shape.h, skew: Math.round(shape.skew * 1000) / 1000 } });
      w.commit(); ctx.toast(cn.name + ': ' + idx.length + ' ô vùng (' + shape.w + '×' + shape.h + ')' + (idx.length < shape.w * shape.h ? ' — một phần ra ngoài bản đồ' : '')); if (ctx.selChanged) ctx.selChanged();
    },
    move: function () { }, up: function () { }, cancel: function () { },
    preview: function (ctx, c) {
      var w = ctx.world; if (!cellOK(w, c)) return null; var shape = WMT.countryShapeOpt(ctx.opt), idx = WMT.countryIdx(w, null, { x: c.x, y: c.y }, shape); return { cells: idx, count: idx.length };
    }
  };

  /* ===== Rải icon (D) — kiểu Unreal Foliage ===== */
  function scatterStep(ctx, a, b, ev) {
    var w = ctx.world, o = ctx.opt, erase = ev.shiftKey, n = 0, pts = lineCells(a.x, a.y, b.x, b.y), R = ctx.rng || Math.random, seen = {}, isBig = function (t) { return !!(g.WMR && g.WMR.isBigDeco(t)); };
    pts.forEach(function (p) { brushIdx(w, p[0], p[1], o.size, 'circle').forEach(function (i) {
      if (seen[i]) return; seen[i] = 1; var x = i % w.w, y = (i / w.w) | 0, d = w.decoMap.get(i);
      if (erase) { if (d && w.removeDeco(d)) n++; return; }
      var big0 = !o.decoAuto && isBig(o.deco);                      // núi lớn được phép thay icon nhỏ ở ô tâm
      if ((d && !(big0 && !isBig(d.t))) || w.placeMap.has(i) || i === spawnIdx(w)) return;
      if (R() > o.density) return;
      var tc = WM.TERRAIN[w.tiles[i]]; if (tc.k === 'wall') return;
      var t = o.decoAuto ? WMT.autoDeco(w, i, R) : o.deco; if (!t) return;
      if (tc.k === 'water' && t !== 'lotus' && t !== 'spring') return;
      var big = isBig(t), spc = big ? Math.max(o.spacing, 3) : o.spacing;
      var clashAt = function (spc, big) { if (spc <= 1) return false; var r = spc - 1, nd, dy, dx; for (dy = -r; dy <= r; dy++) for (dx = -r; dx <= r; dx++) { if (!(dx || dy) || !w.inb(x + dx, y + dy)) continue; nd = w.decoMap.get(i + dy * w.w + dx); if (nd && (!big || isBig(nd.t))) return true; } return false; };
      if (clashAt(spc, big)) {
        var sm = o.decoAuto && big ? WMT.autoSmall(w, i) : null;      // chỗ chật cho núi lớn -> đệm bằng deco nhỏ thay vì bỏ trống
        if (!sm || clashAt(o.spacing, false)) return; t = sm; big = false;
      }
      if (d) w.removeDeco(d);
      if (w.addDeco(t, x, y)) { n++;
        if (big && o.mountRock) {                         // chân núi 3×3: tô Núi đá (chặn đường), dọn icon nhỏ; không đụng nước/tường/địa điểm/xuất phát
          var RK = WM.tIndex.rock, WT = WM.tIndex.water, WL = WM.tIndex.wall, fx, fy, fi, fd;
          for (fy = y - 1; fy <= y + 1; fy++) for (fx = x - 1; fx <= x + 1; fx++) { if (!w.inb(fx, fy)) continue; fi = fy * w.w + fx;
            if (w.placeMap.has(fi) || fi === spawnIdx(w)) continue; if (fi !== i) { fd = w.decoMap.get(fi); if (fd && !isBig(fd.t)) w.removeDeco(fd); }
            if (w.tiles[fi] !== WT && w.tiles[fi] !== WL && w.tiles[fi] !== RK) w.setTileI(fi, RK); }
        } }
    }); });
    return n;
  }
  TOOLS.deco = strokeTool('Rải icon', 'D', '🌲', 'Kéo để rải icon theo mật độ · Shift+kéo = xoá icon · chọn "Tự động theo địa hình" để cây/đá hợp đất', scatterStep, function (ctx, ev) { return ev && ev.shiftKey ? 'Xoá icon' : 'Rải icon'; });
  TOOLS.deco.preview = function (ctx, c) { return cellOK(ctx.world, c) ? { cells: brushIdx(ctx.world, c.x, c.y, ctx.opt.size, 'circle') } : null; };

  /* ===== Xoá (E) ===== */
  TOOLS.erase = strokeTool('Xoá', 'E', '🧽', 'Kéo để xoá icon · bấm vào địa điểm để xoá (có hỏi)', function (ctx, a, b) {
    var w = ctx.world, n = 0, pts = lineCells(a.x, a.y, b.x, b.y);
    pts.forEach(function (p) { brushIdx(w, p[0], p[1], ctx.opt.size, 'circle').forEach(function (i) { var d = w.decoMap.get(i); if (d && w.removeDeco(d)) n++; }); });
    if (a === b || (a.x === b.x && a.y === b.y)) { var pl = w.placeAt(b.x, b.y); if (pl && !n && ctx.opt.size <= 1) { ctx.confirm('Xoá địa điểm <b>' + pl.name + '</b>?', function () { w.transact('Xoá ' + pl.name, function () { w.removePlace(pl); }); ctx.sel.items = ctx.sel.items.filter(function (s) { return s.o !== pl; }); ctx.selChanged(); }); } }
    return n;
  }, function () { return 'Xoá icon'; });

  /* ---------- Copy / Paste vùng ---------- */
  WMT.copyRegion = function (w, r) {
    var cw = r.x1 - r.x0 + 1, chh = r.y1 - r.y0 + 1, c = { w: cw, h: chh, tiles: new Uint8Array(cw * chh), owner: new Uint8Array(cw * chh), wh: new Uint8Array(cw * chh), decos: [] };
    for (var y = 0; y < chh; y++) for (var x = 0; x < cw; x++) { var i = (r.y0 + y) * w.w + r.x0 + x; c.tiles[y * cw + x] = w.tiles[i]; c.owner[y * cw + x] = w.owner[i]; c.wh[y * cw + x] = w.wallH[i]; var d = w.decoMap.get(i); if (d) c.decos.push({ t: d.t, x: x, y: y }); }
    return c;
  };
  WMT.transformClip = function (c, how) {
    var nw = how === 'rot' ? c.h : c.w, nh = how === 'rot' ? c.w : c.h, t = new Uint8Array(nw * nh), o = new Uint8Array(nw * nh), q = new Uint8Array(nw * nh), map;
    if (how === 'rot') map = function (x, y) { return [c.h - 1 - y, x]; }; else if (how === 'flipx') map = function (x, y) { return [c.w - 1 - x, y]; }; else map = function (x, y) { return [x, c.h - 1 - y]; };
    for (var y = 0; y < c.h; y++) for (var x = 0; x < c.w; x++) { var m = map(x, y); t[m[1] * nw + m[0]] = c.tiles[y * c.w + x]; o[m[1] * nw + m[0]] = c.owner[y * c.w + x]; q[m[1] * nw + m[0]] = c.wh ? c.wh[y * c.w + x] : 0; }
    return { w: nw, h: nh, tiles: t, owner: o, wh: q, decos: c.decos.map(function (d) { var m = map(d.x, d.y); return { t: d.t, x: m[0], y: m[1] }; }) };
  };
  WMT.paste = function (ctx, clip, ox, oy) {
    var w = ctx.world; w.begin('Dán vùng ' + clip.w + '×' + clip.h);
    for (var y = 0; y < clip.h; y++) for (var x = 0; x < clip.w; x++) {
      var gx = ox + x, gy = oy + y; if (!w.inb(gx, gy)) continue; var i = gy * w.w + gx;
      if (!ctx.layers.terrain.locked) { var o0 = ctx.opt.wallH; ctx.opt.wallH = clip.wh ? clip.wh[y * clip.w + x] / 10 : 0; setTerrain(ctx, i, clip.tiles[y * clip.w + x]); ctx.opt.wallH = o0; }
      if (!ctx.layers.owner.locked) w.setOwnerI(i, clip.owner[y * clip.w + x]);
      if (!ctx.layers.decos.locked) { var d = w.decoMap.get(i); if (d) w.removeDeco(d); }
    }
    if (!ctx.layers.decos.locked) clip.decos.forEach(function (d) { var gx = ox + d.x, gy = oy + d.y; if (w.inb(gx, gy) && !w.placeMap.has(gy * w.w + gx)) w.addDeco(d.t, gx, gy); });
    w.commit();
  };
  TOOLS.paste = {
    name: 'Dán', key: '', icon: '📋', hint: 'Bấm để dán · Shift+R xoay · Shift+F lật · Esc huỷ', internal: true,
    down: function (ctx, c) { if (cellOK(ctx.world, c) && ctx.clip) WMT.paste(ctx, ctx.clip, c.x - (ctx.clip.w >> 1), c.y - (ctx.clip.h >> 1)); },
    move: function () { }, up: function () { }, cancel: function () { },
    preview: function (ctx, c) { if (!ctx.clip || !cellOK(ctx.world, c)) return null; var x0 = c.x - (ctx.clip.w >> 1), y0 = c.y - (ctx.clip.h >> 1); return { rect: { x0: x0, y0: y0, x1: x0 + ctx.clip.w - 1, y1: y0 + ctx.clip.h - 1 }, count: ctx.clip.w * ctx.clip.h }; }
  };

  /* xoá toàn bộ đối tượng đang chọn (Del) */
  WMT.deleteSelection = function (ctx) {
    var w = ctx.world, s = ctx.sel, n = 0;
    if (s.items.length) { var items = s.items.slice(); w.begin('Xoá ' + items.length + ' đối tượng'); items.forEach(function (it) { if (it.t === 'place') { if (!ctx.layers.places.locked && w.removePlace(it.o)) n++; } else if (!ctx.layers.decos.locked && w.removeDeco(it.o)) n++; }); w.commit(); s.items = []; ctx.selChanged(); return n; }
    if (s.region && !ctx.layers.decos.locked) { var r = s.region, arr = []; w.queryDecos(r.x0, r.y0, r.x1, r.y1, function (d) { arr.push(d); }); if (arr.length) { w.begin('Xoá ' + arr.length + ' icon trong vùng'); arr.forEach(function (d) { w.removeDeco(d); }); w.commit(); } return arr.length; }
    return 0;
  };
})(typeof window != 'undefined' ? window : globalThis);
