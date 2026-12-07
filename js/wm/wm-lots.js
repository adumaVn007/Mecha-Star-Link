/* wm-lots.js — "Ô ĐẤT" = 1 ô là 1 tiểu cảnh nhỏ (patch-6, map model:"cell"). Dùng chung Studio + game, không dính DOM.
   Mỗi ô có tối đa 1 công trình chiếm 1 phần ô (mức chiếm `o` KHÔNG cố định — người thiết kế chọn trong Studio, 0.05..1), phần còn lại là cây cối / vật trang trí.
   Dữ liệu 1 ô (trong map JSON: `lots:[…]`):
     { x, y, b:'lo_ren', v:0, o:0.62, p:'sau', s:0, d:[['d_tree',0.7,0.8,1],…] }
       b = id công trình (WMR.LOT_CAT) · v = hướng/cấp (chỉ số ảnh) · o = mức chiếm · p = vị trí bệ trong ô (giua|sau|truoc|trai|phai)
       s = hạt giống rải trang trí tự động · d = trang trí đặt tay [khoá ảnh, u, v, hệ số cỡ] (u,v 0..1 trong ô; u chạy theo x, v theo y). Không có d → tự rải theo (x,y,s).
   Bệ đất công trình là hình vuông cạnh √o (đơn vị ô) → chiếm đúng o diện tích; bề rộng bệ trên màn = 64·√o px ở zoom 1. */
(function (g) {
  'use strict';
  var WMR = g.WMR; if (!WMR || !WMR.LOT_CAT) return;
  var CAT = WMR.LOT_CAT, BY = {}; CAT.buildings.forEach(function (b) { BY[b.id] = b; });
  var LOT = WMR.LOT = { cat: CAT, by: BY, O_MIN: .05 };
  LOT.ANCHORS = { sau: 'Phía sau', giua: 'Giữa ô', truoc: 'Phía trước', trai: 'Bên trái', phai: 'Bên phải' };
  LOT.DECOR = [['d_tree', 'Cây'], ['d_pine', 'Thông'], ['d_sakura', 'Anh đào'], ['d_willow', 'Liễu'], ['d_bush', 'Bụi cây'], ['d_fern', 'Dương xỉ'], ['d_flowers', 'Hoa'], ['d_reed', 'Sậy'], ['d_boulder', 'Tảng đá'], ['d_mossrock', 'Đá rêu'], ['d_well', 'Giếng'], ['d_signpost', 'Biển chỉ đường'], ['d_shrine', 'Miếu nhỏ'], ['d_pillar', 'Cột đá'], ['d_gotable', 'Bàn cờ đá']];

  LOT.clampO = function (o) { o = +o; return isFinite(o) ? Math.max(LOT.O_MIN, Math.min(1, o)) : .5; };
  LOT.hasB = function (l) { return !!BY[l.b]; };
  /* Travis 07/12: nhà dân nên >= 40% ô (cây 47×49 mới cân); ô có công trình tối đa 3 cây (ô chỉ trang trí không giới hạn) */
  LOT.DEF_O = { house: .5, shop: .5, lau: .5, luyen_dan: .6, lo_ren: .6, chuong: .5, linh_dien: .98, mo_khoang: .85 };
  LOT.MIN_O = { house: .4 };
  LOT.MAX_TREES = 3;
  LOT.TREES = ['d_tree', 'd_pine', 'd_sakura', 'd_willow', 'd_mangrove', 'd_deadtree'];
  LOT.treeCount = function (l) { return LOT.decor(l).filter(function (q) { return LOT.TREES.indexOf(q[0]) >= 0; }).length; };
  LOT.side = function (l) { return LOT.hasB(l) ? Math.sqrt(LOT.clampO(l.o)) : 0; };   /* ô chỉ có trang trí: không có bệ */
  /* bệ công trình trong ô: [u0,v0]–[u1,v1] (đơn vị ô), tâm (cu,cv) */
  LOT.footprint = function (l) {
    var a = LOT.side(l), f = 1 - a, u0 = 0, v0 = 0;
    switch (l.p) { case 'giua': u0 = f / 2; v0 = f / 2; break; case 'truoc': u0 = f; v0 = f; break; case 'trai': u0 = 0; v0 = f; break; case 'phai': u0 = f; v0 = 0; break; default: u0 = 0; v0 = 0; }
    return { u0: u0, v0: v0, u1: u0 + a, v1: v0 + a, cu: u0 + a / 2, cv: v0 + a / 2, a: a };
  };
  LOT.art = function (l) {
    var b = BY[l.b]; if (!b || !b.art || !b.art.length) return null; var n = b.art.length, i = (((l.v | 0) % n) + n) % n; return b.art[i];
  };
  LOT.variants = function (b) { return b ? (b.art && b.art.length ? b.art.length : (b.variants || 1)) : 1; };
  LOT.label = function (l) { var b = BY[l.b]; return b ? b.name + ' · chiếm ' + Math.round(LOT.clampO(l.o) * 100) + '% ô' : 'Chỉ trang trí (' + LOT.decor(l).length + ')'; };
  LOT.clone = function (l) { return JSON.parse(JSON.stringify(l)); };
  LOT.make = function (x, y, t) { return { x: x, y: y, b: t.b, v: t.v | 0, o: Math.round(LOT.clampO(t.o) * 100) / 100, p: t.p || 'sau', s: t.s | 0 }; };

  /* ---- trang trí tự rải: tất định theo (x,y,s,b,o,p) ---- */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var memo = {};
  LOT.autoDecor = function (l) {
    var key = [l.x, l.y, l.s | 0, l.b, l.o, l.p].join(','); if (memo[key]) return memo[key];
    var fp = LOT.footprint(l), free = 1 - fp.a * fp.a, R = rng((l.x * 73856093) ^ (l.y * 19349663) ^ ((l.s | 0) * 83492791) ^ 0x51ed27), out = [];
    var trees = ['d_tree', 'd_tree', 'd_pine'], smalls = ['d_bush', 'd_fern', 'd_flowers', 'd_flowers', 'd_boulder', 'd_mossrock', 'd_bush'];
    if (l.b === 'mo_khoang') { trees = []; smalls = ['d_boulder', 'd_mossrock', 'd_boulder', 'd_bush']; } else if (l.b === 'linh_dien') { trees = []; smalls = ['d_bush', 'd_flowers', 'd_fern']; }
    var n = free < .06 ? 0 : Math.min(9, Math.round(free * 9)), nt = 0, tries = 0, M = .05;
    while (out.length < n && tries++ < 80) {
      var u = .06 + R() * .88, v = .06 + R() * .88;
      if (u > fp.u0 - M && u < fp.u1 + M && v > fp.v0 - M && v < fp.v1 + M) continue;
      if (out.some(function (d) { return Math.hypot(d[1] - u, d[2] - v) < .17; })) continue;
      var hb = LOT.hasB(l), tree = trees.length && free > .22 && nt < (hb ? 2 : 5) && R() < (hb ? .34 : .5) && (!hb || u + v < 1.2); if (tree) nt++;   /* có công trình: cây chỉ ở sau / hai bên, không che mặt trước nhà */
      var pool = tree ? trees : smalls; out.push([pool[(R() * pool.length) | 0], Math.round(u * 100) / 100, Math.round(v * 100) / 100, Math.round((.9 + R() * .22) * 100) / 100]);
    }
    memo[key] = out; return out;
  };
  LOT.decor = function (l) { return Array.isArray(l.d) ? l.d : LOT.autoDecor(l); };
  /* trang trí gần (u,v) nhất trong bán kính r (đơn vị ô); -1 nếu không có */
  LOT.nearDecor = function (l, u, v, r) { var d = LOT.decor(l), best = -1, bd = r || .14; d.forEach(function (q, i) { var h = Math.hypot(q[1] - u, q[2] - v); if (h < bd) { bd = h; best = i; } }); return best; };

  /* ---- kiểm tra (cho Map Check) ---- */
  LOT.issues = function (l) {
    var out = [], b = BY[l.b]; if (!b && l.b) out.push(['warn', 'lot-bad', 'Công trình “' + l.b + '” không có trong danh mục']);
    if (b && LOT.MIN_O[l.b] && l.o < LOT.MIN_O[l.b] - 1e-6) out.push(['warn', 'lot-small', b.name + ' chiếm ' + Math.round(l.o * 100) + '% — nên từ ' + Math.round(LOT.MIN_O[l.b] * 100) + '% trở lên để cân với cây']);
    if (b && LOT.treeCount(l) > LOT.MAX_TREES) out.push(['warn', 'lot-trees', 'Ô có công trình nhưng ' + LOT.treeCount(l) + ' cây (tối đa ' + LOT.MAX_TREES + ') — cây che công trình']);
    if (b && !(l.o >= LOT.O_MIN && l.o <= 1)) out.push(['warn', 'lot-bad', 'Mức chiếm ô ' + l.o + ' ngoài khoảng 5%–100%']);
    var fp = LOT.footprint(l); LOT.decor(l).forEach(function (d) {
      if (d[1] < 0 || d[1] > 1 || d[2] < 0 || d[2] > 1) out.push(['warn', 'lot-bad', 'Trang trí “' + d[0] + '” nằm ngoài ô']);
      else if (d[1] > fp.u0 + .03 && d[1] < fp.u1 - .03 && d[2] > fp.v0 + .03 && d[2] < fp.v1 - .03) out.push(['info', 'lot-overlap', 'Trang trí “' + d[0] + '” nằm chồng lên bệ công trình']);
    });
    return out;
  };

  /* ---- vẽ ---- */
  function mine(c, P, a, z, v, t) {
    var w = 32 * a * z * 2, h = w / 2, i, n = 2 + (v | 0);
    c.save(); c.fillStyle = '#5b5348'; c.beginPath(); c.moveTo(P[0], P[1] - h / 2); c.lineTo(P[0] + w / 2, P[1]); c.lineTo(P[0], P[1] + h / 2); c.lineTo(P[0] - w / 2, P[1]); c.closePath(); c.fill();
    c.fillStyle = '#7a7164'; c.beginPath(); c.ellipse(P[0], P[1] - h * .12, w * .34, h * .3, 0, 0, 7); c.fill();
    var cs = ['#6a8dff', '#8f6bff', '#58d0ff', '#a98bff', '#4fc3f7', '#7aa0ff'];
    for (i = 0; i < n; i++) { var dx = (i - (n - 1) / 2) * w * .13, hh = (w * .16 + (i % 2) * w * .07), x = P[0] + dx, y = P[1] - h * .05 + (i % 2) * h * .06; c.fillStyle = cs[i % cs.length]; c.beginPath(); c.moveTo(x - w * .04, y); c.lineTo(x, y - hh); c.lineTo(x + w * .04, y); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x - w * .01, y); c.lineTo(x, y - hh); c.lineTo(x + w * .015, y); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(120,160,255,' + (.12 + .08 * Math.sin((t || 0) * 3)).toFixed(2) + ')'; c.beginPath(); c.ellipse(P[0], P[1], w * .3, h * .26, 0, 0, 7); c.fill(); c.restore();
  }
  /* pr(x,y): chiếu toạ độ lưới (góc ô) → màn hình; pr.z = zoom. env: { sprite(key,x,y,zz,gx,gy), img(src), time } */
  LOT.draw = function (c, pr, l, env) {
    var fp = LOT.footprint(l), z = pr.z || pr.k || 1, items = [], b = BY[l.b], i, d = LOT.decor(l), gx = l.x, gy = l.y;
    if (b) items.push({ k: fp.cu + fp.cv, bld: 1 });
    for (i = 0; i < d.length; i++) items.push({ k: d[i][1] + d[i][2] + .0001 * i, d: d[i], i: i });
    items.sort(function (p, q) { return p.k - q.k; });
    items.forEach(function (it) {
      if (it.bld) {
        var P = pr(gx + fp.cu, gy + fp.cv);
        if (b.draw === 'mine') { mine(c, P, fp.a, z, l.v, env && env.time ? env.time / 1000 : 0); return; }
        var A = LOT.art(l); if (!A) return; var im = env.img(A.src); if (!im) return; var k = 64 * fp.a * z / A.pw;
        c.drawImage(im, P[0] - A.cx * k, P[1] + A.cb * k - A.h * k, A.w * k, A.h * k);
      } else {
        var q = it.d, p1 = pr(gx + q[1], gy + q[2]); env.sprite(q[0], p1[0], p1[1], z * (q[3] || 1), gx * 31 + it.i * 7, gy * 17 + it.i * 5);
      }
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
