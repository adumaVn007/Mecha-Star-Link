/* wm-compound.js — "Ô đất": footprint chữ nhật w×h, vành tường 50/50 NẰM TRONG ô, cổng, tháp góc, nhà ven tường, rừng nhiều cây nhỏ.
   Dùng chung game (index.html) + Studio. Phần vẽ là hình vẽ bằng code (tạm), sau này thay bằng bộ ảnh tường mỏng.
   Quy ước (sếp chốt 2026-12-05): Kinh đô 8×8, Thành trì lớn 4×4 / vừa 3×4 / nhỏ 3×3, Thị trấn 2×2, Làng 1×1.
   Ô ngoài cùng của footprint = ô tường: nửa NGOÀI ô là thân tường, nửa TRONG là đất ở (nhà kế tường). */
(function (g) {
  'use strict';
  var WMR = g.WMR = g.WMR || {};
  WMR.PLACE_DIM = { capital: [8, 8], fortress: [2, 2], village: [2, 2] };
  WMR.CITY_DIM = { L: [4, 4], M: [3, 4], S: [3, 3] };
  WMR.CITY_SIZE_NAME = { L: 'Lớn 4×4 (16 ô)', M: 'Vừa 3×4 (12 ô)', S: 'Nhỏ 3×3 (9 ô)' };
  WMR.GATE_SIDES = { ne: 'Đông Bắc (trên-phải)', se: 'Đông Nam (dưới-phải)', sw: 'Tây Nam (dưới-trái)', nw: 'Tây Bắc (trên-trái)' };
  /* loại có vành tường mặc định khi đặt mới */
  WMR.RING_KINDS = { capital: 1, city: 1 };
  /* tường thành chỉ bao Kinh đô và Thành Lớn; Thành Vừa/Nhỏ, Thị trấn, Làng là lưới ô nhỏ không tường */
  WMR.defaultRing = function (kind, size) { return kind === 'capital' || (kind === 'city' && (size || 'L') === 'L'); };

  WMR.defaultDim = function (kind, size) {
    if (kind === 'city') return (WMR.CITY_DIM[size] || WMR.CITY_DIM.L).slice();
    return WMR.PLACE_DIM[kind] ? WMR.PLACE_DIM[kind].slice() : null;
  };
  WMR.placeDim = function (p) { return p && p.w > 0 && p.h > 0 ? [p.w | 0, p.h | 0] : null; };
  /* footprint theo ô: ô neo (p.x,p.y) nằm giữa (lệch về phía nhỏ với cỡ chẵn) */
  WMR.footprint = function (p) {
    var d = WMR.placeDim(p); if (!d) return null;
    var x0 = p.x - ((d[0] - 1) >> 1), y0 = p.y - ((d[1] - 1) >> 1);
    return { x0: x0, y0: y0, x1: x0 + d[0] - 1, y1: y0 + d[1] - 1, w: d[0], h: d[1], cx: x0 + d[0] / 2, cy: y0 + d[1] / 2 };
  };
  /* tâm vẽ (toạ độ lưới): tâm footprint, hoặc tâm ô neo nếu địa điểm cũ không có cỡ */
  WMR.placeCenter = function (p) { var f = WMR.footprint(p); return f ? [f.cx, f.cy] : [p.x + .5, p.y + .5]; };
  WMR.hasRing = function (p) { var d = WMR.placeDim(p); return !!(p && p.ring && d && d[0] >= 3 && d[1] >= 3); };
  /* cỡ ảnh vẽ nguyên khối: có vành thì thu vào lõi (trừ 1 ô mỗi phía; nửa trong ô tường chừa cho nhà ở), không thì đúng footprint */
  WMR.artDim = function (p) { var d = WMR.placeDim(p); if (!d) return null; return WMR.hasRing(p) ? [d[0] - 2, d[1] - 2] : d; };
  WMR.inFootprint = function (p, x, y) { var f = WMR.footprint(p); return !!f && x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1; };
  /* địa điểm có footprint che ô (x,y) — duyệt danh sách (map nhỏ) */
  WMR.placeCover = function (places, x, y) {
    for (var i = 0; i < places.length; i++) { var p = places[i]; if (p.x === x && p.y === y) return p; }
    for (i = 0; i < places.length; i++) if (WMR.inFootprint(places[i], x, y)) return places[i];
    return null;
  };

  /* các ô vành: {x,y,ne,se,sw,nw (cạnh ngoài), gate, corner}. Cạnh: y==y0 → ne, x==x1 → se, y==y1 → sw, x==x0 → nw */
  WMR.ringCells = function (p) {
    var f = WMR.footprint(p); if (!f || !WMR.hasRing(p)) return [];
    var gs = p.gate || 'sw', out = [], x, y;
    function gateIdx(n) { var gw = n >= 6 ? 2 : 1, s = Math.floor((n - gw) / 2); return [s, s + gw - 1]; }
    for (y = f.y0; y <= f.y1; y++) for (x = f.x0; x <= f.x1; x++) {
      var ne = y === f.y0, se = x === f.x1, sw = y === f.y1, nw = x === f.x0;
      if (!(ne || se || sw || nw)) continue;
      var c = { x: x, y: y, ne: ne, se: se, sw: sw, nw: nw, gate: false, corner: (ne || sw) && (se || nw) };
      if (!c.corner) {
        var n, i2, gi;
        if (gs === 'sw' && sw) { n = f.w; i2 = x - f.x0; } else if (gs === 'ne' && ne) { n = f.w; i2 = x - f.x0; }
        else if (gs === 'se' && se) { n = f.h; i2 = y - f.y0; } else if (gs === 'nw' && nw) { n = f.h; i2 = y - f.y0; }
        if (n) { gi = gateIdx(n); if (i2 >= gi[0] && i2 <= gi[1]) c.gate = true; }
      }
      out.push(c);
    }
    return out;
  };
  /* ô cửa ngay ngoài cổng (để nối đường) */
  WMR.doorCell = function (p) {
    var f = WMR.footprint(p), cs = WMR.ringCells(p).filter(function (c) { return c.gate; }); if (!f || !cs.length) return null;
    var m = cs[cs.length >> 1], gs = p.gate || 'sw';
    return gs === 'sw' ? { x: m.x, y: f.y1 + 1 } : gs === 'ne' ? { x: m.x, y: f.y0 - 1 } : gs === 'se' ? { x: f.x1 + 1, y: m.y } : { x: f.x0 - 1, y: m.y };
  };
  /* vai trò 1 ô trong địa điểm (cho panel ô đất): wall | gate | core | plain | null */
  WMR.cellRole = function (p, x, y) {
    var f = WMR.footprint(p); if (!f || !WMR.inFootprint(p, x, y)) return null;
    if (!WMR.hasRing(p)) return 'plain';
    var cs = WMR.ringCells(p); for (var i = 0; i < cs.length; i++) if (cs[i].x === x && cs[i].y === y) return cs[i].gate ? 'gate' : 'wall';
    return 'core';
  };
  WMR.ROLE_NAME = { wall: 'Ô tường (nửa ngoài tường · nửa trong đất ở)', gate: 'Cổng', core: 'Ô lõi', plain: 'Ô trong địa điểm' };

  /* ---------- vẽ ---------- */
  var COL = { top: '#bdb6a6', sw: '#968f80', se: '#746e62', line: 'rgba(30,26,20,.28)', dirt: '#a5916a', road: '#b99f6d' };
  function hx(n) { return parseInt(n.slice(1), 16); }
  function shade(col, k) {
    var r, gg, b, m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(col);
    if (m) { r = +m[1]; gg = +m[2]; b = +m[3]; } else { var n = hx(col); r = n >> 16; gg = (n >> 8) & 255; b = n & 255; }
    var f = function (q) { return Math.max(0, Math.min(255, Math.round(q * k))); }; return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')';
  }
  function H(x, y, k) { var h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(k | 0, 83492791)) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967295; }
  WMR.hash3 = H;
  /* ---- mùa phủ lên công trình/tường/đất: đổi tông + tuyết đọng trên mặt trên (w = mức hứng tuyết của mặt: đỉnh 1, mái dốc ~.7, tường đứng 0) ---- */
  var SEAS = null, SEAS_T = [[130, 210, 120, .06], [255, 214, 90, .07], [220, 130, 50, .16], [200, 220, 245, .14]], GRC = {};
  WMR.setSeason = function (idx, snow) { SEAS = idx == null ? null : { idx: idx, t: SEAS_T[idx], snow: snow == null ? (idx === 3 ? 1 : 0) : snow }; GRC = {}; };
  WMR.season = function () { return SEAS; };
  function grade(fill, w) {
    var key = fill + '|' + w, o = GRC[key]; if (o) return o;
    var r, gg, b, m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(fill);
    if (m) { r = +m[1]; gg = +m[2]; b = +m[3]; } else if (fill.charAt(0) === '#') { var n = hx(fill); r = n >> 16; gg = (n >> 8) & 255; b = n & 255; } else return fill;
    var t = SEAS.t, a = t[3]; r += (t[0] - r) * a; gg += (t[1] - gg) * a; b += (t[2] - b) * a;
    var sn = SEAS.snow * (w || 0) * .9; if (sn > 0) { r += (238 - r) * sn; gg += (245 - gg) * sn; b += (252 - b) * sn; }
    return (GRC[key] = 'rgb(' + Math.round(r) + ',' + Math.round(gg) + ',' + Math.round(b) + ')');
  }
  function poly(c, pts, fill, w) { if (SEAS) fill = grade(fill, w); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); }
  /* khối hộp trục: nền [ax0,ay0]-[ax1,ay1] (toạ độ lưới), từ cao h0 tới h1 (px ở zoom 1) */
  function prism(c, proj, z, ax0, ay0, ax1, ay1, h0, h1, cols, courses) {
    var a = proj(ax0, ay1), b = proj(ax1, ay1), d = proj(ax1, ay0), p0 = proj(ax0, ay0), z0 = h0 * z, z1 = h1 * z;
    poly(c, [[a[0], a[1] - z0], [b[0], b[1] - z0], [b[0], b[1] - z1], [a[0], a[1] - z1]], cols.sw);
    poly(c, [[b[0], b[1] - z0], [d[0], d[1] - z0], [d[0], d[1] - z1], [b[0], b[1] - z1]], cols.se);
    poly(c, [[p0[0], p0[1] - z1], [d[0], d[1] - z1], [b[0], b[1] - z1], [a[0], a[1] - z1]], cols.top, 1);
    if (courses && z >= .45) {
      c.strokeStyle = COL.line; c.lineWidth = Math.max(.6, z * .8); c.beginPath();
      for (var k = 1; k <= courses; k++) { var t = h0 + (h1 - h0) * k / (courses + 1), q = t * z; c.moveTo(a[0], a[1] - q); c.lineTo(b[0], b[1] - q); c.lineTo(d[0], d[1] - q); }
      c.stroke();
    }
  }
  function pyramid(c, proj, z, ax0, ay0, ax1, ay1, h0, rh, col) {
    var a = proj(ax0, ay1), b = proj(ax1, ay1), d = proj(ax1, ay0), m = proj((ax0 + ax1) / 2, (ay0 + ay1) / 2), z0 = h0 * z, ap = [m[0], m[1] - (h0 + rh) * z];
    poly(c, [[a[0], a[1] - z0], [b[0], b[1] - z0], ap], shade(col, .82), .7); poly(c, [[b[0], b[1] - z0], [d[0], d[1] - z0], ap], shade(col, .6), .5);
    var p0 = proj(ax0, ay0); poly(c, [[p0[0], p0[1] - z0], [d[0], d[1] - z0], ap], shade(col, .98), .85);
  }
  var STONE = { top: COL.top, sw: COL.sw, se: COL.se };
  var WALL_H = 26, TOWER_H = 54;
  function stripRect(side, x, y) { return side === 'ne' ? [x, y, x + 1, y + .5] : side === 'se' ? [x + .5, y, x + 1, y + 1] : side === 'sw' ? [x, y + .5, x + 1, y + 1] : [x, y, x + .5, y + 1]; }
  function cellPoly(c, proj, x, y, fill, w) { var a = proj(x, y), b = proj(x + 1, y), d = proj(x + 1, y + 1), e = proj(x, y + 1); poly(c, [a, b, d, e], fill, w == null ? .55 : w); }

  /* lớp đất phẳng của các ô vành: đất ở (nửa trong) + đường qua cổng. Gọi TRƯỚC khi vẽ vật đứng. */
  WMR.drawRingGround = function (c, proj, z, p) {
    WMR.ringCells(p).forEach(function (r) {
      var A = c.globalAlpha; c.globalAlpha = A * (r.gate ? .9 : .62); cellPoly(c, proj, r.x, r.y, r.gate ? COL.road : COL.dirt); c.globalAlpha = A;
    });
  };
  /* 1 ô vành: thân tường nửa ngoài, tháp góc, trụ cổng + nhà nửa trong. col = màu quốc gia (mái). */
  WMR.drawRingCell = function (c, proj, z, p, r, col) {
    col = col || '#9a8a6a'; var x = r.x, y = r.y, i, s, q, sides = ['nw', 'ne', 'sw', 'se'];
    if (r.gate) {
      var gs = p.gate || 'sw', run = gs === 'sw' || gs === 'ne', sr = stripRect(gs, x, y);
      var r0 = run ? [sr[0], sr[1], sr[0] + .2, sr[3]] : [sr[0], sr[1], sr[2], sr[1] + .2], r1 = run ? [sr[2] - .2, sr[1], sr[2], sr[3]] : [sr[0], sr[3] - .2, sr[2], sr[3]];
      prism(c, proj, z, r0[0], r0[1], r0[2], r0[3], 0, 40, STONE, 3);
      prism(c, proj, z, sr[0], sr[1], sr[2], sr[3], 31, 41, { top: '#a89c86', sw: '#7f7565', se: '#625a4d' }, 0);
      prism(c, proj, z, r1[0], r1[1], r1[2], r1[3], 0, 40, STONE, 3);
      pyramid(c, proj, z, sr[0] - .04, sr[1] - .04, sr[2] + .04, sr[3] + .04, 41, 10, col);
      return;
    }
    /* thân tường theo từng cạnh ngoài: cạnh phía sau trước, phía trước sau */
    for (i = 0; i < sides.length; i++) {
      s = sides[i]; if (!r[s]) continue; q = stripRect(s, x, y); prism(c, proj, z, q[0], q[1], q[2], q[3], 0, WALL_H, STONE, 2);
      /* răng cưa */
      var run2 = s === 'ne' || s === 'sw', k;
      for (k = 0; k < 2; k++) {
        var t = k ? .62 : .12, m;
        if (s === 'ne') m = [x + t, y, x + t + .22, y + .18]; else if (s === 'sw') m = [x + t, y + .82, x + t + .22, y + 1];
        else if (s === 'se') m = [x + .82, y + t, x + 1, y + t + .22]; else m = [x, y + t, x + .18, y + t + .22];
        if (!r.corner || (k === 0) === (run2 ? true : true)) prism(c, proj, z, m[0], m[1], m[2], m[3], WALL_H, WALL_H + 6, { top: '#cfc8b6', sw: '#a29a89', se: '#7f786b' }, 0);
      }
    }
    if (r.corner) {
      var tq = r.nw && r.ne ? [x, y, x + .72, y + .72] : r.ne && r.se ? [x + .28, y, x + 1, y + .72] : r.se && r.sw ? [x + .28, y + .28, x + 1, y + 1] : [x, y + .28, x + .72, y + 1];
      prism(c, proj, z, tq[0], tq[1], tq[2], tq[3], 0, TOWER_H, { top: '#c8c0ae', sw: '#9d9585', se: '#7a7367' }, 4);
      pyramid(c, proj, z, tq[0] - .07, tq[1] - .07, tq[2] + .07, tq[3] + .07, TOWER_H, 24, col);
    }
    /* nhà ở nửa trong (tạm bằng hình hộp): lệch vào phía trong theo cạnh ngoài của ô */
    var IAh = WMR.interiorAlpha(z);
    if (z >= .3 && IAh < .98) {
      var Ah = c.globalAlpha; c.globalAlpha = Ah * (1 - IAh);
      var hx0 = x + .5 + (r.nw ? .2 : 0) - (r.se ? .2 : 0), hy0 = y + .5 + (r.ne ? .2 : 0) - (r.sw ? .2 : 0), hv = H(x, y, 7), hh = 9 + hv * 5, bodies = ['#d9cdb0', '#cdbf9f', '#e2d6bb'];
      prism(c, proj, z, hx0 - .17, hy0 - .17, hx0 + .17, hy0 + .17, 0, hh, { top: '#e8dfc8', sw: bodies[(hv * 3) | 0] || bodies[0], se: shade(bodies[(hv * 3) | 0] || bodies[0], .78) }, 0);
      pyramid(c, proj, z, hx0 - .22, hy0 - .22, hx0 + .22, hy0 + .22, hh, 9, col);
      c.globalAlpha = Ah;
    }
  };

  /* ---------- nội thành (LOD): zoom gần thì ảnh nguyên khối mờ đi, hiện từng ô lõi có đường + nhà + cung điện ---------- */
  WMR.LOD_Z = [.4, .64];
  /* zoom xa hết cỡ: thành/trấn thu thành icon (huy hiệu + tên) */
  WMR.ICON_Z = [.4, .58];
  WMR.iconAlpha = function (z) { var t = Math.max(0, Math.min(1, (WMR.ICON_Z[1] - z) / (WMR.ICON_Z[1] - WMR.ICON_Z[0]))); return t * t * (3 - 2 * t); };
  WMR.iconRadius = function (p) { return p.kind === 'capital' ? 19 : p.kind === 'city' ? (p.size === 'L' ? 15 : p.size === 'M' ? 13 : 11.5) : p.kind === 'village' ? 8 : 9.5; };
  WMR.hasIcon = function (p) { return p && (p.kind === 'capital' || p.kind === 'city' || p.kind === 'fortress' || (p.kind === 'village' && WMR.hasInterior(p))); };
  WMR.drawPlaceIcon = function (g, x, y, p, col, a) {
    var r = WMR.iconRadius(p), cy = y - r - 4;
    g.save(); g.globalAlpha *= a;
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, y - 1, r * .9, r * .35, 0, 0, 7); g.fill();
    g.fillStyle = col || '#77c5a6'; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill();
    g.lineWidth = p.kind === 'capital' ? 3 : 2; g.strokeStyle = '#e4c27b'; g.stroke();
    g.fillStyle = '#10181e'; g.beginPath(); g.arc(x, cy, r - 3.5, 0, 7); g.fill();
    var k = r / 15; g.fillStyle = '#f2e2b0';
    function roof(w, h, oy) { g.beginPath(); g.moveTo(x - w * k, cy + oy * k); g.lineTo(x, cy + (oy - h) * k); g.lineTo(x + w * k, cy + oy * k); g.closePath(); g.fill(); }
    if (p.kind === 'fortress' || p.kind === 'village') { g.fillRect(x - 5 * k, cy - 3 * k, 10 * k, 8 * k); g.fillStyle = '#10181e'; g.fillRect(x - 1.8 * k, cy + 1 * k, 3.6 * k, 4 * k); g.fillStyle = '#f2e2b0'; roof(7, 5, -3); }
    else { g.fillRect(x - 4 * k, cy - 1 * k, 8 * k, 7 * k); roof(8, 5, -1); roof(5.5, 4, -5); if (p.kind === 'capital') { g.fillStyle = '#e4c27b'; roof(3.5, 3, -9); } }
    g.restore();
  };
  WMR.interiorAlpha = function (z) { var t = Math.max(0, Math.min(1, (z - WMR.LOD_Z[0]) / (WMR.LOD_Z[1] - WMR.LOD_Z[0]))); return t * t * (3 - 2 * t); };
  /* Nội thành = lưới ô nhỏ: mỗi ô worldmap của thành chia 2×2 ô nhỏ (Kinh đô 8×8 → 16×16).
     Vòng ngoài cùng của lưới nhỏ là TƯỜNG (đã vẽ bởi drawRingCell), bên trong là ô đất: mỗi ô nhỏ có 1 chức năng (đất trống, nhà, cửa hàng, lò…).
     Dữ liệu lưu theo địa điểm: p.sub = { "a,b": { fn, lock } } (a,b = chỉ số ô nhỏ TRONG địa điểm → dời địa điểm thì nội thành dời theo).
     Ô không có trong p.sub = bố cục tự sinh (seed theo id địa điểm). lock = công trình đặc thù, clan không đổi được. */
  var SUBS = [
    ['empty', 'Đất trống'], ['house', 'Nhà ở'], ['shop', 'Cửa hàng'], ['garden', 'Vườn cây'], ['storage', 'Kho hàng'], ['forge', 'Lò rèn / luyện khí'],
    ['alchemy', 'Lò luyện đan'], ['tavern', 'Tửu lâu'], ['school', 'Học đường'], ['barracks', 'Doanh trại'], ['temple', 'Miếu thờ'],
    ['market', 'Phường thị'], ['auction', 'Đại hội đấu giá'], ['vanbao', 'Phân hội Vạn Bảo'],
    ['post', 'Trạm dịch'], ['tower', 'Tháp canh nhỏ'], ['well', 'Giếng'], ['dojo', 'Võ đường'], ['official', 'Phủ quan'], ['guild', 'Nhà hội thương'], ['pavilion', 'Đình']
  ];
  WMR.SUB_FN = SUBS; WMR.SUB_NAME = {}; SUBS.forEach(function (q) { WMR.SUB_NAME[q[0]] = q[1]; });
  var SUB_STYLE = {
    house: { h: 7, hw: .14 }, shop: { h: 11, hw: .17, roof: '#c9553d' }, storage: { h: 9, hw: .18, body: '#a8977a', roof: '#6f6454' }, forge: { h: 12, hw: .17, body: '#8c8c92', roof: '#4a4a52' },
    alchemy: { h: 13, hw: .16, body: '#cfd8cf', roof: '#3f8f6f' }, tavern: { h: 12, hw: .18, body: '#d9b98a', roof: '#a8472f' }, school: { h: 11, hw: .18, body: '#e2d6bb', roof: '#3d6f9c' },
    barracks: { h: 9, hw: .19, body: '#9c8a7a', roof: '#7a3434' }, temple: { h: 15, hw: .15, body: '#e8dfc8', roof: '#c9a23d' }, market: { h: 11, hw: .19, body: '#e0c88a', roof: '#c9553d' },
    auction: { h: 13, hw: .19, body: '#d8cdb0', roof: '#8f5fb0' }, vanbao: { h: 15, hw: .19, body: '#e8dfc8', roof: '#c9a23d' }
  };
  function strHash(t) { var h = 2166136261; t = String(t || ''); for (var i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; }
  WMR.hasInterior = function (p) { if (!p) return false; if (WMR.hasRing(p)) return true; if (p.kind !== 'fortress' && p.kind !== 'city' && p.kind !== 'village') return false; var d = WMR.placeDim(p); return !!d && d[0] >= 2 && d[1] >= 2 && !!WMR.footprint(p); };
  /* công trình đặc thù đặt sẵn (khóa) theo loại địa điểm — thứ tự = ưu tiên chọn ô; chỉnh ở đây hoặc đè tay bằng tool J */
  var AUTO_SPECIAL = {
    capital: ['market', 'auction', 'vanbao', 'school', 'barracks', 'temple', 'tavern'],
    cityL: ['market', 'auction', 'barracks', 'temple'], cityM: ['market', 'barracks', 'temple'], cityS: ['market', 'temple'],
    fortress: ['market', 'barracks'], village: ['market']
  };
  WMR.AUTO_SPECIAL = AUTO_SPECIAL;
  WMR.KEEP_NAME = function (p) { return p && p.kind === 'capital' ? 'Cung điện' : p && p.kind === 'city' ? 'Thành Phủ Chủ' : 'Nhà Trung Tâm'; };
  var ICACHE = {}, ICOUNT = 0;
  WMR.interior = function (p) {
    if (!WMR.hasInterior(p)) return null;
    var f = WMR.footprint(p), ring = WMR.hasRing(p), sub = (WMR.live && WMR.live.sub[p.id]) || p.sub || null, ck = [p.id, p.kind, p.size || '', f.x0, f.y0, f.w, f.h, ring ? 1 : 0, sub ? JSON.stringify(sub) : '', WMR.CB ? WMR.CB.ver : 0].join('|'); if (ICACHE[ck]) return ICACHE[ck];
    var n = f.w * 2, m = f.h * 2, cap = p.kind === 'capital', fort = !ring, kw = cap ? 4 : 2, ka = (n - kw) >> 1, kb = (m - kw) >> 1, sid = strHash(p.id || (p.kind + p.x + ',' + p.y));
    var ax0 = (n >> 1) - 1, bx0 = (m >> 1) - 1, cells = [], items = [], map = {}, lo = ring ? 1 : 0, a, b;
    function isRoad(a, b) {
      if (a >= ka && a < ka + kw && b >= kb && b < kb + kw) return false;
      if (fort && n <= 4) return false;                                  /* lưới 4×4 (Trấn/Làng): vòng ô đất quanh nhà trung tâm, không đường */
      if (a >= ka && a < ka + kw && b >= kb && b < kb + kw) return false;
      if ((a === ax0 || a === ax0 + 1) || (b === bx0 || b === bx0 + 1)) return true;
      if (cap) {
        if (a === 2 || a === n - 3 || b === 2 || b === m - 3) return true;
        if (a >= ka - 1 && a <= ka + kw && b >= kb - 1 && b <= kb + kw) return true;
      }
      return false;
    }
    var CB = WMR.CB && WMR.CB.ready ? WMR.CB : null, cover = {}, bigOK = {};
    function inKeep(a, b) { return kw && a >= ka && a < ka + kw && b >= kb && b < kb + kw; }
    function plain(a, b) { return a >= lo && a <= n - 1 - lo && b >= lo && b <= m - 1 - lo && !inKeep(a, b) && !isRoad(a, b); }
    if (CB && sub) Object.keys(sub).forEach(function (sk) {          /* nhà lớn (2×2 ô nhỏ): ô neo = góc trên-trái; hợp lệ khi mọi ô phủ đều là ô đất thường và không đè nhà lớn khác */
      var o = sub[sk]; if (!o || !o.b || !CB.isBig(o.b)) return; var sz = CB.sizeOf(o.b), pa = sk.split(','), a0 = +pa[0], b0 = +pa[1], i, j, ok = true;
      for (j = 0; j < sz[1] && ok; j++) for (i = 0; i < sz[0] && ok; i++) { var kk = (a0 + i) + ',' + (b0 + j); if (!plain(a0 + i, b0 + j) || (cover[kk] && (i || j))) ok = false; }
      if (!ok) return; bigOK[sk] = sz; for (j = 0; j < sz[1]; j++) for (i = 0; i < sz[0]; i++) if (i || j) cover[(a0 + i) + ',' + (b0 + j)] = sk;
    });
    function dirFor(a, b, r) {
      var ds = [], q; if (CB) CB.DIRS.forEach(function (d) { var v = CB.DIR_VEC[d], na = a + v[0], nb = b + v[1], ov2 = sub && sub[na + ',' + nb]; if (inKeep(na, nb) || (isRoad(na, nb) && !(ov2 && ov2.fn) && na >= lo && nb >= lo && na <= n - 1 - lo && nb <= m - 1 - lo)) ds.push(d); });
      if (ds.length) return ds[(r * ds.length) | 0];
      var dx = n / 2 - a - .5, dy = m / 2 - b - .5; return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'se' : 'nw') : (dy > 0 ? 'sw' : 'ne');
    }
    var DK = { house: 'house', shop: 'shop', tavern: 'shop', alchemy: 'shop', forge: 'shop', garden: 'garden', empty: 'empty' }, DPROB = { road: .16, house: .5, shop: .5, public: .35, garden: .45, empty: .35 };
    function autoDeco(c, fn, road, wx, wy) {
      if (!CB || !CB.decos.length) return; var tag = road ? 'road' : (DK[fn] || 'public'), pool = [], tot = 0, a = c.a, b = c.b;
      if (H(sid & 0xffffff, a * 64 + b, 200) > (DPROB[tag] || 0)) return;
      CB.decos.forEach(function (d) { if (d.auto && d.auto.on && d.auto.on.indexOf(tag) >= 0) { pool.push(d); tot += d.auto.weight || 1; } }); if (!pool.length) return;
      var t = H(sid & 0xffffff, a * 64 + b, 201) * tot, d0 = pool[pool.length - 1], i; for (i = 0; i < pool.length; i++) { t -= pool[i].auto.weight || 1; if (t < 0) { d0 = pool[i]; break; } }
      var fx = .22 + .56 * H(sid & 0xffffff, a * 64 + b, 202), fy = .22 + .56 * H(sid & 0xffffff, a * 64 + b, 203);
      c.decoAuto = [{ i: d0.id, x: fx, y: fy }];
    }
    /* công trình ĐẶC THÙ khóa (clan không xoá được): chọn ô theo thứ hạng băm cố định → bố cục ổn định, dời địa điểm thì đi theo */
    var spf = AUTO_SPECIAL[cap ? 'capital' : p.kind === 'city' ? 'city' + (p.size || 'L') : p.kind] || [], spAssign = {};
    if (spf.length) {
      var rk = [], aa, bb; for (bb = lo; bb <= m - 1 - lo; bb++) for (aa = lo; aa <= n - 1 - lo; aa++) { var k0 = aa + ',' + bb, ov0 = sub && sub[k0]; if (isRoad(aa, bb) || cover[k0] || (aa >= ka && aa < ka + kw && bb >= kb && bb < kb + kw) || (ov0 && ov0.fn)) continue; rk.push({ k: k0, h: H(sid & 0xffffff, aa * 64 + bb, 77) }); }
      rk.sort(function (u, v) { return u.h - v.h; }); spf.forEach(function (fn, i) { if (rk[i]) spAssign[rk[i].k] = fn; });
    }
    var EMP = cap ? [.40, .52, .64] : [.46, .66, .84];                       /* ngưỡng nhà / cửa hàng / vườn; phần còn lại = đất trống (Kinh đô nhiều ô trống hơn) */
    for (b = lo; b <= m - 1 - lo; b++) for (a = lo; a <= n - 1 - lo; a++) {
      var wx = f.x0 + a / 2, wy = f.y0 + b / 2, c = { a: a, b: b, x: wx, y: wy, t: 'road', fn: 'road' }, key = a + ',' + b;
      if (kw && a >= ka && a < ka + kw && b >= kb && b < kb + kw) { c.t = 'keep'; c.fn = 'keep'; c.lock = 1; cells.push(c); map[key] = c; continue; }
      if (cover[key]) { var an = sub[cover[key]]; c.t = 'part'; c.fn = an.fn; c.lock = an.lock ? 1 : 0; c.part = cover[key]; cells.push(c); map[key] = c; continue; }
      var ov = sub && sub[key], road = isRoad(a, b) && !(ov && ov.fn);
      if (!road) {
        var r = H(sid & 0xffffff, a * 64 + b, 41), sp = !(ov && ov.fn) && spAssign[key], fn = ov && ov.fn ? ov.fn : sp ? sp : (r < EMP[0] ? 'house' : r < EMP[1] ? 'shop' : r < EMP[2] ? 'garden' : 'empty');
        c.t = fn; c.fn = fn; c.lock = ov && ov.fn ? (ov.lock ? 1 : 0) : sp ? 1 : 0; c.auto = ov ? 0 : 1; if (sp) c.special = 1;
        var bg = bigOK[key] || null, bd = null;
        if (CB) { bd = ov && ov.b && CB.by[ov.b] ? CB.by[ov.b] : (fn === 'garden' || fn === 'empty' ? null : CB.pick(fn, H(sid & 0xffffff, a * 64 + b, 55), c.lock)); if (bd) { c.bid = bd.id; if (bg) c.big = bg; } }
        c.dir = ov && ov.dir && CB && CB.DIR_VEC[ov.dir] ? ov.dir : (CB && fn !== 'garden' && fn !== 'empty' ? dirFor(a, b, H(sid & 0xffffff, a * 64 + b, 56)) : null);
        items.push({ t: fn, x: wx, y: wy, a: a, b: b, k: wx + wy + .5 + (bg ? .5 * (bg[0] + bg[1] - 2) : 0), r: r, lock: c.lock, bid: c.bid || null, dir: c.dir, sz: bg || null });
      }
      if (CB) {
        var dl = ov && ov.deco ? ov.deco : null; if (dl) c.deco = dl; else if (!(bigOK[key])) { autoDeco(c, c.fn, road, wx, wy); dl = c.decoAuto; }
        if (dl) dl.forEach(function (q, qi) { if (CB.dby[q.i]) items.push({ t: 'deco', id: q.i, x: wx + q.x * .5, y: wy + q.y * .5, a: a, b: b, k: wx + wy + .5 * (q.x + q.y) + .001 * qi, own: c.deco ? 1 : 0 }); });
      }
      cells.push(c); map[key] = c;
    }
    if (kw) items.push({ t: cap ? 'palace' : 'keep', x: f.x0 + ka / 2, y: f.y0 + kb / 2, w: kw / 2, h: kw / 2, k: f.x0 + ka / 2 + f.y0 + kb / 2 + kw / 2 + .2 });
    var I = { cells: cells, items: items, map: map, n: n, m: m, f: f }; if (++ICOUNT > 600) { ICACHE = {}; ICOUNT = 0; } ICACHE[ck] = I; return I;
  };
  /* ô nhỏ chứa điểm (gx,gy) toạ độ lưới worldmap (thực): {a,b,x,y,fn,lock,auto,t} | null */
  WMR.subAt = function (p, gx, gy) {
    var I = WMR.interior(p); if (!I) return null; var a = Math.floor((gx - I.f.x0) * 2), b = Math.floor((gy - I.f.y0) * 2);
    return I.map[a + ',' + b] || null;
  };
  WMR.subKey = function (a, b) { return a + ',' + b; };
  WMR.drawInteriorGround = function (c, proj, z, p, ia) {
    var I = WMR.interior(p); if (!I || ia <= .02) return; var A = c.globalAlpha, i, q = .5, S = { road: '#b8a272', house: '#a39a72', garden: '#7f9a5c', empty: '#8fa56a', keep: '#b8a272' };
    c.globalAlpha = A * ia * .95;
    for (i = 0; i < I.cells.length; i++) { var d = I.cells[i]; subPoly(c, proj, d.x, d.y, q, S[d.t] || '#a89a6a', d.t === 'road' || d.t === 'keep' ? .3 : .6); }
    if (z >= .6) {
      c.strokeStyle = 'rgba(30,26,20,.22)'; c.lineWidth = Math.max(.6, z * .8); c.beginPath();
      for (i = 0; i < I.cells.length; i++) { var e = I.cells[i], a0 = proj(e.x, e.y), a1 = proj(e.x + q, e.y), a2 = proj(e.x + q, e.y + q), a3 = proj(e.x, e.y + q); c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); c.lineTo(a2[0], a2[1]); c.lineTo(a3[0], a3[1]); c.closePath(); }
      c.stroke();
    }
    c.globalAlpha = A;
  };
  function subPoly(c, proj, x, y, q, fill, w) { var a = proj(x, y), b = proj(x + q, y), d = proj(x + q, y + q), e = proj(x, y + q); poly(c, [a, b, d, e], fill, w); }
  /* hình thu nhỏ cho Kho tài nguyên / bảng chọn: vẽ đúng như trong nội thành */
  WMR.SUB_STYLE = SUB_STYLE;
  WMR.drawDecoThumb = function (g2, id, cx, cy, z) { drawDeco(g2, function (wx, wy) { return [cx + (wx - wy) * 32 * z, cy + (wx + wy) * 16 * z]; }, z, { t: 'deco', id: id, x: 0, y: 0 }); };
  WMR.drawBuildingThumb = function (g2, id, cx, cy, z, dir) {
    var bd = WMR.CB && WMR.CB.get(id); if (!bd) return; var sz = bd.size, it = { t: bd.fn, x: -.25 * sz[0], y: -.25 * sz[1], a: 0, b: 0, r: .5, lock: 0, bid: id, dir: dir || 'se', sz: sz[0] > 1 || sz[1] > 1 ? sz : null }, oy = (sz[0] + sz[1]) * 4 * z;
    g2.save(); g2.globalAlpha = 1; drawInteriorItem0(g2, function (wx, wy) { return [cx + (wx - wy) * 32 * z, cy - oy + (wx + wy) * 16 * z]; }, z, null, it, '#4f6f86', 1); g2.restore();
  };
  /* ---- Nội thành SỐNG (xem thử): WMR.live = { sub:{placeId:{"a,b":{fn,lock}}}, plots:{placeId:{"a,b":plot}} } do Studio/demo gắn vào. Không ghi dữ liệu. ---- */
  WMR.live = null;
  function liveScaffold(c, proj, z, it) { var cx = it.x + .25, cy = it.y + .25, pts = [[-.15, -.15], [.15, -.15], [.15, .15], [-.15, .15]].map(function (q) { return proj(cx + q[0], cy + q[1]); });
    c.strokeStyle = '#8a6a40'; c.lineWidth = Math.max(1.2, z * 1.3); pts.forEach(function (q) { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0], q[1] - 16 * z); c.stroke(); });
    [9, 16].forEach(function (h) { c.beginPath(); pts.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](q[0], q[1] - h * z); }); c.closePath(); c.stroke(); }); }
  function liveMerchant(c, proj, z, it) { var q = proj(it.x + .25, it.y + .32), k = z * .8; c.fillStyle = '#7a5a38'; c.fillRect(q[0] - 9 * k, q[1] - 9 * k, 16 * k, 8 * k); c.fillStyle = '#b89560'; c.fillRect(q[0] - 9 * k, q[1] - 12 * k, 16 * k, 3 * k);
    c.fillStyle = '#222'; c.beginPath(); c.arc(q[0] - 6 * k, q[1] - k, 2.5 * k, 0, 7); c.arc(q[0] + 4 * k, q[1] - k, 2.5 * k, 0, 7); c.fill(); c.fillStyle = '#3d5a8a'; c.fillRect(q[0] + 9 * k, q[1] - 12 * k, 3 * k, 9 * k); c.fillStyle = '#e8c9a0'; c.beginPath(); c.arc(q[0] + 10.5 * k, q[1] - 14 * k, 2.3 * k, 0, 7); c.fill(); }
  function liveLantern(c, proj, z, it, t) { var q = proj(it.x + .25, it.y + .25), k = z * .9, i; c.strokeStyle = '#6b4f32'; c.lineWidth = 1; c.beginPath(); c.moveTo(q[0] - 14 * k, q[1] - 26 * k); c.lineTo(q[0] + 14 * k, q[1] - 26 * k); c.stroke();
    for (i = 0; i < 3; i++) { var x = q[0] + (i - 1) * 12 * k, y = q[1] - 24 * k + Math.sin(t / 400 + i) * 1.2; c.fillStyle = 'rgba(255,170,60,' + (.18 + .1 * Math.sin(t / 300 + i)).toFixed(2) + ')'; c.beginPath(); c.arc(x, y + 4 * k, 8 * k, 0, 7); c.fill(); c.fillStyle = ['#d9352a', '#e8a02a', '#d9352a'][i]; c.beginPath(); c.ellipse(x, y + 3 * k, 3.2 * k, 4 * k, 0, 0, 7); c.fill(); } }
  function liveFire(c, proj, z, it, t) { var q = proj(it.x + .25, it.y + .25), k = z * .9, i; for (i = 0; i < 4; i++) { var fx = q[0] + (i - 1.5) * 5 * k, fh = (14 + 8 * Math.abs(Math.sin(t / 110 + i * 1.7))) * k; c.fillStyle = '#e8561e'; c.beginPath(); c.moveTo(fx - 4 * k, q[1] - 2 * k); c.quadraticCurveTo(fx, q[1] - fh, fx + 4 * k, q[1] - 2 * k); c.fill(); c.fillStyle = '#ffb43c'; c.beginPath(); c.moveTo(fx - 2 * k, q[1] - 2 * k); c.quadraticCurveTo(fx, q[1] - fh * .6, fx + 2 * k, q[1] - 2 * k); c.fill(); } }
  function liveRuin(c, proj, z, it) { var a = proj(it.x, it.y), b = proj(it.x + .5, it.y), d = proj(it.x + .5, it.y + .5), e = proj(it.x, it.y + .5); c.fillStyle = 'rgba(28,22,20,.78)'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
    c.fillStyle = '#2b2420'; for (var i = 0; i < 4; i++) { var q = proj(it.x + .1 + .3 * H(it.a, it.b, i * 3 + 1), it.y + .1 + .3 * H(it.a, it.b, i * 3 + 2)), h = (3 + H(it.a, it.b, i * 3 + 3) * 5) * z; c.fillRect(q[0] - 1.2 * z, q[1] - h, 2.4 * z, h); } }
  /* ---- trang trí nhỏ trong nội thành (đèn lồng, chậu hoa, lu nước…): ảnh thật nếu có, không thì hình vẽ tạm theo `shape` ---- */
  function drawDeco(c, proj, z, it) {
    var d = WMR.CB && WMR.CB.dby[it.id]; if (!d) return; var p0 = proj(it.x, it.y), x = p0[0], y = p0[1], h = (d.h || 8) * z, w = (d.w || 6) * z, col = d.color || '#9a8a6a', c2 = d.color2 || col, sh = d.shape;
    var art = WMR.CB.decoArt(d.id);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, y, w * .5, w * .22, 0, 0, 7); c.fill();
    if (art) { var aw = w * (art.s || 1), ah = aw * art.el.naturalHeight / art.el.naturalWidth; c.drawImage(art.el, x - aw / 2, y + (art.dy || 0) * z - ah, aw, ah); return; }
    var lw = Math.max(1, 1.2 * z), si = SEAS ? SEAS.idx : 1, u = (d.w || 6) / 128;
    c.lineWidth = lw; c.strokeStyle = col; c.fillStyle = col;
    if (sh === 'pole' || sh === 'flag' || sh === 'sign') {
      c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
      if (sh === 'pole') { c.fillStyle = 'rgba(255,210,120,.28)'; c.beginPath(); c.arc(x, y - h + w * .1, w * .85, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(x, y - h + w * .15, w * .3, w * .4, 0, 0, 7); c.fill(); c.fillStyle = c2; c.beginPath(); c.arc(x, y - h + w * .15, w * .13, 0, 7); c.fill(); }
      else if (sh === 'flag') { c.fillStyle = c2; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w * .9, y - h + h * .16); c.lineTo(x, y - h + h * .34); c.closePath(); c.fill(); }
      else { c.fillStyle = c2; c.fillRect(x - w * .45, y - h, w * .9, h * .38); c.strokeStyle = col; c.strokeRect(x - w * .45, y - h, w * .9, h * .38); }
    } else if (sh === 'round') {
      c.beginPath(); c.ellipse(x, y - h * .5, w * .5, h * .5, 0, 0, 7); c.fill(); c.fillStyle = c2; c.beginPath(); c.ellipse(x, y - h * .85, w * .32, h * .16, 0, 0, 7); c.fill();
    } else if (sh === 'pot') {
      c.beginPath(); c.moveTo(x - w * .4, y - h * .55); c.lineTo(x + w * .4, y - h * .55); c.lineTo(x + w * .28, y); c.lineTo(x - w * .28, y); c.closePath(); c.fill();
      c.fillStyle = '#5f9a56'; c.beginPath(); c.arc(x, y - h * .7, w * .42, 0, 7); c.fill(); c.fillStyle = c2; c.beginPath(); c.arc(x - w * .15, y - h * .85, w * .14, 0, 7); c.arc(x + w * .2, y - h * .72, w * .12, 0, 7); c.fill();
    } else if (sh === 'tree') {
      c.strokeStyle = c2; c.lineWidth = Math.max(1.2, w * .14); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h * .5); c.stroke();
      if (si !== 3) { var cc = si === 2 ? '#c9792c' : col; c.fillStyle = cc; c.beginPath(); c.ellipse(x, y - h * .68, w * .5, h * .34, 0, 0, 7); c.fill(); c.fillStyle = shade(cc, 1.18); c.beginPath(); c.ellipse(x - w * .12, y - h * .76, w * .26, h * .2, 0, 0, 7); c.fill(); }
      else { c.strokeStyle = c2; c.lineWidth = Math.max(1, z); c.beginPath(); c.moveTo(x, y - h * .45); c.lineTo(x - w * .3, y - h * .8); c.moveTo(x, y - h * .45); c.lineTo(x + w * .3, y - h * .8); c.stroke(); }
    } else if (sh === 'bush') {
      c.fillStyle = si === 2 ? '#a8742c' : si === 3 ? '#8a9a8a' : col; c.beginPath(); c.ellipse(x - w * .2, y - h * .4, w * .38, h * .4, 0, 0, 7); c.ellipse(x + w * .2, y - h * .45, w * .38, h * .45, 0, 0, 7); c.fill();
      if (si !== 3) { c.fillStyle = c2; c.beginPath(); c.arc(x - w * .2, y - h * .6, w * .08, 0, 7); c.arc(x + w * .2, y - h * .7, w * .08, 0, 7); c.arc(x, y - h * .45, w * .08, 0, 7); c.fill(); }
    } else if (sh === 'rack') {
      c.beginPath(); c.moveTo(x - w * .45, y); c.lineTo(x - w * .45, y - h); c.moveTo(x + w * .45, y); c.lineTo(x + w * .45, y - h); c.moveTo(x - w * .45, y - h); c.lineTo(x + w * .45, y - h); c.stroke(); c.fillStyle = c2; c.fillRect(x - w * .35, y - h, w * .3, h * .5); c.fillRect(x + w * .05, y - h, w * .28, h * .4);
    } else if (sh === 'fence') {
      c.beginPath(); c.moveTo(x - w * .5, y - h * .55); c.lineTo(x + w * .5, y - h * .55); c.stroke(); c.strokeStyle = c2; c.beginPath(); for (var i = 0; i < 5; i++) { var fx = x - w * .5 + w * i / 4; c.moveTo(fx, y); c.lineTo(fx, y - h); } c.stroke();
    } else if (sh === 'arch') {
      c.beginPath(); c.moveTo(x - w * .4, y); c.lineTo(x - w * .4, y - h * .8); c.moveTo(x + w * .4, y); c.lineTo(x + w * .4, y - h * .8); c.stroke(); c.strokeStyle = c2; c.lineWidth = lw * 1.4; c.beginPath(); c.arc(x, y - h * .8, w * .4, Math.PI, 0); c.stroke();
    } else if (sh === 'stele') {
      prism(c, proj, z, it.x - u * .6, it.y - u * .6, it.x + u * .6, it.y + u * .6, 0, d.h || 11, { top: shade(col, 1.2), sw: col, se: shade(col, .78) }, 0);
    } else {                                              /* box: hòm, thùng, sạp, xe, ghế đá, bậc đá… */
      prism(c, proj, z, it.x - u, it.y - u, it.x + u, it.y + u, 0, d.h || 6, { top: d.color2 && (d.id === 'veg_stall' || d.id === 'planter' || d.id === 'cart') ? c2 : shade(col, 1.2), sw: col, se: shade(col, .78) }, 0);
    }
  }
  var drawInteriorItem0 = null;
  WMR.drawInteriorItem = function (c, proj, z, p, it, col, ia) {
    var L = WMR.live, pl = L && L.plots[p.id] && L.plots[p.id][it.a + ',' + it.b];
    if (!pl || ia <= .02) return drawInteriorItem0(c, proj, z, p, it, col, ia);
    var A = c.globalAlpha, t = performance.now(); c.globalAlpha = A * ia;
    if (pl.ruined) { liveRuin(c, proj, z, it); if (pl.obj && pl.obj.type === 'fire') liveFire(c, proj, z, it, t); c.globalAlpha = A; return; }
    c.globalAlpha = A; drawInteriorItem0(c, proj, z, p, it, col, ia); c.globalAlpha = A * ia;
    if (pl.obj) { var o = pl.obj.type; if (o === 'scaffold') liveScaffold(c, proj, z, it); else if (o === 'merchant') liveMerchant(c, proj, z, it); else if (o === 'lantern') liveLantern(c, proj, z, it, t); else if (o === 'fire') liveFire(c, proj, z, it, t); }
    c.globalAlpha = A;
  };
  drawInteriorItem0 = function (c, proj, z, p, it, col, ia) {
    if (ia <= .02) return; col = col || '#9a8a6a'; var A = c.globalAlpha; c.globalAlpha = A * ia;
    var x = it.x, y = it.y, r = it.r;
    if (it.t === 'palace') {
      prism(c, proj, z, x + .06, y + .06, x + it.w - .06, y + it.h - .06, 0, 14, { top: '#cdc5b2', sw: '#a39b8a', se: '#7d776a' }, 2);
      prism(c, proj, z, x + .3 * it.w / 2, y + .3 * it.h / 2, x + it.w - .3 * it.w / 2, y + it.h - .3 * it.h / 2, 14, 38, { top: '#d8d0bd', sw: '#b7ae9b', se: '#8a8374' }, 3);
      prism(c, proj, z, x + .55 * it.w / 2, y + .55 * it.h / 2, x + it.w - .55 * it.w / 2, y + it.h - .55 * it.h / 2, 38, 58, { top: '#e0d8c5', sw: '#c2b8a3', se: '#948c7b' }, 2);
      pyramid(c, proj, z, x + .2 * it.w / 2, y + .2 * it.h / 2, x + it.w - .2 * it.w / 2, y + it.h - .2 * it.h / 2, 58, 30, col);
    } else if (it.t === 'keep') {
      prism(c, proj, z, x + .08, y + .08, x + it.w - .08, y + it.h - .08, 0, 22, { top: '#d3cbb8', sw: '#aea592', se: '#827b6c' }, 2);
      pyramid(c, proj, z, x + .02, y + .02, x + it.w - .02, y + it.h - .02, 22, 16, col);
    } else if (it.t === 'deco') {
      drawDeco(c, proj, z, it);
    } else if (it.t !== 'garden' && it.t !== 'tree' && it.t !== 'empty' && (SUB_STYLE[it.t] || (it.bid && WMR.CB && WMR.CB.get(it.bid)))) {
      var bd = it.bid && WMR.CB ? WMR.CB.get(it.bid) : null, ST = Object.assign({ h: 9, hw: .17 }, SUB_STYLE[it.t] || {}, bd ? bd.style : {}), sz = it.sz || [1, 1];
      var cx = x + .25 * sz[0], cy = y + .25 * sz[1], hw = ST.hw, hh = ST.h + (sz[0] > 1 ? r * 3 : r * 5), bc = ST.body || ['#d9cdb0', '#cdbf9f', '#e2d6bb', '#c9b895'][(H(it.a, it.b, 7) * 4) | 0], dr = it.dir || 'se';
      var art = bd ? WMR.CB.art(bd.id, dr) : null;
      if (art) {                                          /* ảnh thật: đáy ảnh = đỉnh dưới hình thoi chân; rộng = bề ngang chân × art.s (mặc định 1.25) */
        var ap = proj(x + .5 * sz[0], y + .5 * sz[1]), aw = (sz[0] + sz[1]) * 16 * z * (art.s || 1.25), ah = aw * art.el.naturalHeight / art.el.naturalWidth;
        c.drawImage(art.el, ap[0] - aw / 2, ap[1] + (art.dy || 0) * z - ah, aw, ah); hh = Math.max(hh, ah / z);
      } else {
        prism(c, proj, z, cx - hw, cy - hw, cx + hw, cy + hw, 0, hh, { top: '#e8dfc8', sw: bc, se: shade(bc, .78) }, 0);
        pyramid(c, proj, z, cx - hw - .03, cy - hw - .03, cx + hw + .03, cy + hw + .03, hh, 5 + r * 3, ST.roof || col);
        if (z >= .5 && (dr === 'se' || dr === 'sw')) {    /* cửa nhỏ trên mặt nhìn thấy để biết hướng nhà */
          var dg = dr === 'se' ? [proj(cx + hw, cy - .035), proj(cx + hw, cy + .035)] : [proj(cx - .035, cy + hw), proj(cx + .035, cy + hw)], dh = Math.min(6, hh * .5) * z;
          c.fillStyle = 'rgba(40,28,18,.8)'; c.beginPath(); c.moveTo(dg[0][0], dg[0][1]); c.lineTo(dg[1][0], dg[1][1]); c.lineTo(dg[1][0], dg[1][1] - dh); c.lineTo(dg[0][0], dg[0][1] - dh); c.closePath(); c.fill();
        }
      }
      if (it.lock) { var fq = proj(cx, cy); c.strokeStyle = '#e4c27b'; c.lineWidth = Math.max(1, 1.3 * z); c.beginPath(); c.moveTo(fq[0], fq[1] - (hh + 9) * z); c.lineTo(fq[0], fq[1] - (hh + 22) * z); c.stroke(); c.fillStyle = '#e4c27b'; c.beginPath(); c.moveTo(fq[0], fq[1] - (hh + 22) * z); c.lineTo(fq[0] + 7 * z, fq[1] - (hh + 19) * z); c.lineTo(fq[0], fq[1] - (hh + 16) * z); c.closePath(); c.fill(); }
    } else if (it.t === 'garden' || it.t === 'tree') {
      var q = proj(x + .25, y + .25), si = SEAS ? SEAS.idx : 1, CC = [['#6ea860', '#88c377'], ['#4f8a54', '#62a068'], ['#c9792c', '#e0a040'], null][si]; c.fillStyle = '#6b4f32'; c.fillRect(q[0] - 1.2 * z, q[1] - 5 * z, 2.4 * z, 5 * z);
      if (CC) { c.fillStyle = CC[0]; c.beginPath(); c.arc(q[0], q[1] - 9 * z, 6 * z, 0, 7); c.fill(); c.fillStyle = CC[1]; c.beginPath(); c.arc(q[0] - 1.5 * z, q[1] - 11 * z, 3 * z, 0, 7); c.fill(); }
      else { c.strokeStyle = '#4a3a2c'; c.lineWidth = Math.max(1, 1.2 * z); c.beginPath(); c.moveTo(q[0], q[1] - 6 * z); c.lineTo(q[0] - 4 * z, q[1] - 12 * z); c.moveTo(q[0], q[1] - 6 * z); c.lineTo(q[0] + 4 * z, q[1] - 12 * z); c.stroke(); c.fillStyle = 'rgba(245,250,255,.9)'; c.beginPath(); c.ellipse(q[0], q[1] - 6 * z, 4 * z, 1.6 * z, 0, 0, 7); c.fill(); }
    } else if (it.t === 'empty') { /* đất trống cho thuê: cọc cắm cờ */
      var s = proj(x + .25, y + .25); c.strokeStyle = '#6b4f32'; c.lineWidth = Math.max(1, 1.4 * z); c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[0], s[1] - 12 * z); c.stroke();
      c.fillStyle = '#e4c27b'; c.beginPath(); c.moveTo(s[0], s[1] - 12 * z); c.lineTo(s[0] + 6 * z, s[1] - 10 * z); c.lineTo(s[0], s[1] - 8 * z); c.closePath(); c.fill();
    }
    c.globalAlpha = A;
  };

  /* ---------- rừng nhiều cây nhỏ trong 1 ô ---------- */
  var GROVES = {
    grove: { keys: ['d_tree', 'd_tree', 'd_pine', 'd_bush', 'd_fern'], n: 5, s: [.36, .5] },
    pinegrove: { keys: ['d_pine', 'd_pine', 'd_pine', 'd_tree', 'd_fern'], n: 5, s: [.36, .5] },
    orchard: { keys: ['d_sakura', 'd_sakura', 'd_sakura', 'd_bush'], n: 4, s: [.36, .48] },
    meadow: { keys: ['d_bush', 'd_flowers', 'd_fern', 'd_flowers', 'd_flowers'], n: 6, s: [.5, .75] }
  };
  WMR.isGrove = function (t) { return !!GROVES[t]; };
  WMR.GROVE_NAMES = { grove: 'Rừng cây nhỏ', pinegrove: 'Rừng thông nhỏ', orchard: 'Vườn anh đào', meadow: 'Bãi hoa cỏ' };
  /* danh sách cây trong ô: gx,gy = vị trí trong ô (0..1), s = hệ số cỡ, đã sắp theo độ sâu */
  WMR.groveSpec = function (t, x, y) {
    var G = GROVES[t]; if (!G) return [];
    var out = [], i; for (i = 0; i < G.n; i++) {
      var gx = .16 + .68 * H(x, y, 11 + i * 3), gy = .16 + .68 * H(x, y, 12 + i * 3), s = G.s[0] + (G.s[1] - G.s[0]) * H(x, y, 13 + i * 3);
      out.push({ key: G.keys[(H(x, y, 100 + i) * G.keys.length) | 0], gx: gx, gy: gy, s: s, i: i });
    }
    out.sort(function (a, b) { return (a.gx + a.gy) - (b.gx + b.gy); }); return out;
  };

  /* vẽ cả cụm cây nhỏ của 1 ô: (cx,cy) = tâm ô trên màn hình; drawFn(key,x,y,zz,gx,gy) vẽ ảnh, trả true nếu có ảnh */
  WMR.drawGrove = function (c, d, cx, cy, z, drawFn) {
    var sp = WMR.groveSpec(d.t, d.x, d.y), i;
    for (i = 0; i < sp.length; i++) {
      var q = sp[i], px = cx + ((q.gx - .5) - (q.gy - .5)) * 32 * z, py = cy + ((q.gx - .5) + (q.gy - .5)) * 16 * z, zz = z * q.s, a = WMR.kitAsset ? WMR.kitAsset(q.key) : null, by = py - (8 + (a && a.dy || 0)) * zz;
      if (!(a && drawFn(q.key, px, by, zz, d.x * 31 + q.i * 7, d.y * 17 + q.i * 5))) { c.fillStyle = q.key === 'd_pine' ? '#2d6150' : '#3f8a56'; c.beginPath(); c.arc(px, py - 7 * zz * 2, 6 * zz * 2, 0, 7); c.fill(); }
    }
  };
  /* hình dự phòng trong bảng chọn icon (ô vuông nhỏ) khi chưa có ảnh */
  function regGroveDraw() { var A = g.VG && g.VG.art; if (!A || !A.DRAW || A.DRAW.grove) return; Object.keys(GROVES).forEach(function (k) { A.DRAW[k] = function (c, x, y, z) { WMR.drawGrove(c, { t: k, x: 3, y: 5 }, x, y - 8 * z, z, function () { return false; }); }; }); }
  regGroveDraw(); if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', regGroveDraw);

  /* ---------- quốc gia: vùng 20×20 từ điểm mốc, nghiêng (shear) theo hàng ---------- */
  WMR.countryShape = function (cn) { var s = cn && cn.shape || {}; return { w: s.w || 20, h: s.h || 20, skew: +s.skew || 0 }; };
  WMR.countryRowShift = function (skew, v) { return Math.floor(skew * v + .5); };
  /* danh sách ô {x,y} của vùng: hàng v (0..h-1) lệch x thêm round(skew·v) */
  WMR.countryCells = function (anchor, shape) {
    var out = [], u, v; for (v = 0; v < shape.h; v++) { var sh = WMR.countryRowShift(shape.skew, v); for (u = 0; u < shape.w; u++) out.push({ x: anchor.x + u + sh, y: anchor.y + v }); }
    return out;
  };
})(typeof window != 'undefined' ? window : globalThis);
