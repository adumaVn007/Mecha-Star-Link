/* wm-livelayers.js — VẼ 5 TẦNG của ô sống (patch-6). Port từ demo-living-terrain.html (không sửa demo), tham số hoá để dùng chung Studio + game:
     Tầng 1 Đất nền · Tầng 2 Độ phì · Tầng 3 Thảm thực vật · Tầng 4 Vật thể / sự kiện · Tầng 5 Màu theo mùa.
   (Trong viewport, Tầng 1 + Tầng 5 do shader WebGL của wm-ground vẽ; module này vẽ Tầng 2/3/4 và vẽ đủ 5 tầng cho khung "Xem tách tầng".)
   pr(x,y) → [sx,sy] chiếu toạ độ ô (số thực) ra màn hình; pr.k = hệ số cỡ (1 ≈ ô rộng 80px). env = { D: WML.date(ngày), time: ms, tex(key)→canvas|null, sprite(key,x,y,zz,gx,gy)→bool|undefined }.
   Hình thành (kinh đô/thành/trấn/làng) cũng ở Tầng 4 nhưng do Studio/game tự vẽ bằng ảnh địa điểm (sắp theo độ sâu cùng cây cối). Quyền sở hữu là DỮ LIỆU (place.cells), không phải tầng hình ảnh. */
(function (g) {
  'use strict';
  var WMR = g.WMR = g.WMR || {}, WML = g.WML, LL = WMR.LL = {};
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var R = function (a, b, c, d) { return WML.rand(a, b, c, d); };

  function diamond(c, pr, x, y) { var a = pr(x, y), b = pr(x + 1, y), d = pr(x + 1, y + 1), e = pr(x, y + 1); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); }
  LL.diamond = diamond;
  function tint(c, pr, q, col) { c.fillStyle = col; diamond(c, pr, q.x, q.y); c.fill(); }
  /* texture top-down tileable → ô iso (biến đổi affine, không cần clip). TC = số px của 1 ô trong texture 256px phủ 8×8 ô */
  var TC = 32;
  function drawTex(c, pr, img, q, alpha) {
    if (!img) return; var tx = (q.x % 8) * TC, ty = (q.y % 8) * TC, o = pr(q.x, q.y), p1 = pr(q.x + 1, q.y), p2 = pr(q.x, q.y + 1);
    var a = (p1[0] - o[0]) / TC, b = (p1[1] - o[1]) / TC, cc = (p2[0] - o[0]) / TC, d = (p2[1] - o[1]) / TC, ga = c.globalAlpha;
    c.save(); c.globalAlpha = ga * (alpha == null ? 1 : alpha); c.transform(a, b, cc, d, o[0] - (a * tx + cc * ty), o[1] - (b * tx + d * ty));   /* transform (không phải set) → giữ nguyên tỉ lệ dpr của canvas */
    c.drawImage(img, tx - .4, ty - .4, TC + .8, TC + .8, tx - .4, ty - .4, TC + .8, TC + .8); c.restore();
  }
  LL.drawTex = drawTex;

  /* ---------- Tầng 1: Đất nền (chỉ khung tách tầng; trong viewport là WebGL) ---------- */
  LL.base = function (c, pr, q, env) { var T = env.tex && env.tex(q.terrain); if (T) drawTex(c, pr, T, q); else { c.fillStyle = '#4d6b54'; diamond(c, pr, q.x, q.y); c.fill(); } };

  /* ---------- Tầng 2: Độ phì ---------- */
  LL.fert = function (c, pr, q, env) {
    var lv = WML.level(q), T = WML.TERRAIN[q.terrain] || {};
    if (T.fixed || (q.terrain === 'rock' && lv !== 'ruined')) return;
    if (lv === 'ruined') {
      drawTex(c, pr, env.tex && env.tex('ruin'), q, .9); tint(c, pr, q, 'rgba(25,20,18,.55)'); c.fillStyle = 'rgba(60,55,50,.8)';
      for (var i = 0; i < 8; i++) { var u = .15 + .7 * R(q.seed, i, 1, 2), v = .15 + .7 * R(q.seed, i, 3, 4), p = pr(q.x + u, q.y + v); c.fillRect(p[0] - 1, p[1] - 1, 2, 1.5); }
      return;
    }
    var dry = clamp((50 - q.fertility) / 50, 0, 1);
    if (dry > .03) drawTex(c, pr, env.tex && env.tex('sand'), q, dry * .85);
    if (lv === 'barren') {
      c.strokeStyle = 'rgba(60,40,24,.55)'; c.lineWidth = 1;
      for (var j = 0; j < 3; j++) { var u0 = .2 + .6 * R(q.seed, j, 5, 6), v0 = .2 + .6 * R(q.seed, j, 7, 8), a = pr(q.x + u0, q.y + v0), b = pr(q.x + u0 + .18 * (R(q.seed, j, 9, 1) - .5) * 2, q.y + v0 + .18 * (R(q.seed, j, 2, 3) - .5) * 2); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    }
    var lush = clamp((q.fertility - 60) / 40, 0, 1); if (lush > 0) tint(c, pr, q, 'rgba(86,170,72,' + (lush * .22).toFixed(3) + ')');
  };

  /* ---------- Tầng 5: Màu theo mùa (chỉ khung tách tầng; trong viewport là shader) ---------- */
  var SEASON_TINT = ['rgba(130,210,120,.07)', 'rgba(255,214,90,.10)', 'rgba(220,120,40,.22)', 'rgba(205,225,245,.18)'];
  LL.season = function (c, pr, q, env) {
    var D = env.D, s = D.season; tint(c, pr, q, SEASON_TINT[s]);
    if (s === 3 && q.state !== 'ruined' && !(WML.TERRAIN[q.terrain] || {}).fixed) { var a = q.terrain === 'swamp' ? .7 : .5; drawTex(c, pr, env.tex && env.tex('snow'), q, a * (.6 + .4 * R(q.seed, D.month, 1, 1))); }
  };
  LL.flood = function (c, pr, q) { if (q.obj && q.obj.type === 'flood') tint(c, pr, q, 'rgba(60,120,170,.45)'); };

  /* ---------- Tầng 3: Thảm thực vật (dùng bộ sprite kit đã có; thiếu ảnh thì vẽ hình dự phòng như demo) ---------- */
  function tree(c, x, y, s, season, lv, seed, k) {
    var dead = lv === 'barren' || lv === 'ruined';
    c.fillStyle = dead ? '#4a3b2d' : '#5b4330'; c.fillRect(x - 1.6 * s, y - 14 * s, 3.2 * s, 14 * s);
    if (dead || season === 3) { c.strokeStyle = dead ? '#3d3126' : '#4a3a2c'; c.lineWidth = 1.3 * s; for (var i = 0; i < 4; i++) { var an = -1.2 + i * .8 + R(seed, k, i, 1) * .3; c.beginPath(); c.moveTo(x, y - 9 * s); c.lineTo(x + Math.cos(an) * 7 * s, y - 9 * s + Math.sin(an) * 7 * s - 3 * s); c.stroke(); }
      if (season === 3 && !dead) { c.fillStyle = 'rgba(245,250,255,.9)'; c.beginPath(); c.ellipse(x, y - 14 * s, 5 * s, 2 * s, 0, 0, 7); c.fill(); } return; }
    var cols = [['#6ea860', '#88c377'], ['#3c7a44', '#5a9c5a'], ['#c9792c', '#e0a040'], ['#555', '#666']][season], hi = lv === 'lush' ? 1.1 : 1;
    c.fillStyle = cols[0]; c.beginPath(); c.arc(x, y - 17 * s, 8.5 * s * hi, 0, 7); c.fill(); c.fillStyle = cols[1]; c.beginPath(); c.arc(x - 2.5 * s, y - 19.5 * s, 5 * s * hi, 0, 7); c.fill();
  }
  function bush(c, x, y, s, season, lv, seed, k) {
    if (lv === 'barren' || lv === 'ruined') { c.strokeStyle = lv === 'ruined' ? '#2f2a26' : '#8a7650'; c.lineWidth = 1; for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (i - 1.5) * 2.2 * s, y - 5 * s - R(seed, k, i, 2) * 3 * s); c.stroke(); } return; }
    var cols = [['#74b55e', '#9ad07c'], ['#4d8a49', '#6ba663'], ['#b99a42', '#d7bd5a'], ['#9aa6a0', '#e6eef0']][season];
    c.fillStyle = cols[0]; c.beginPath(); c.ellipse(x, y - 3 * s, 5 * s, 3.6 * s, 0, 0, 7); c.fill(); c.fillStyle = cols[1]; c.beginPath(); c.ellipse(x - 1 * s, y - 4.4 * s, 3 * s, 2 * s, 0, 0, 7); c.fill();
  }
  function reeds(c, x, y, s, season) { c.strokeStyle = season === 3 ? '#b9b49a' : season === 2 ? '#b39b50' : '#5f8f58'; c.lineWidth = 1.3; for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x + (i - 2) * 1.6 * s, y); c.lineTo(x + (i - 2) * 2.2 * s, y - (7 + (i % 3) * 2) * s); c.stroke(); } }
  function crops(c, q, pr, season, lv) {
    for (var r = 0; r < 4; r++) {
      var p0 = pr(q.x + .18, q.y + .2 + r * .2), p1 = pr(q.x + .82, q.y + .2 + r * .2);
      for (var i = 0; i < 7; i++) {
        var t = i / 6, x = p0[0] + (p1[0] - p0[0]) * t, y = p0[1] + (p1[1] - p0[1]) * t, h = [3, 8, 9, 2][season] * (lv === 'lush' ? 1.2 : lv === 'barren' ? .45 : 1) * (pr.k || 1); if (lv === 'ruined') h = 1;
        c.strokeStyle = lv === 'barren' || lv === 'ruined' ? '#8a7650' : ['#86c06a', '#4f9a48', '#d6b24a', '#8d7a56'][season]; c.lineWidth = 1.6 * Math.min(1, pr.k || 1); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
        if (season === 2 && lv !== 'barren') { c.fillStyle = '#e7c45a'; c.fillRect(x - 1, y - h - 2, 2, 3); }
      }
    }
  }
  /* số sprite theo loại đất + mức độ phì + vùng bán kính cỡ (s = hệ số cỡ ngẫu nhiên trong khoảng) */
  var VEG = {
    forest: { keys: ['d_tree', 'd_tree', 'd_pine', 'd_bush', 'd_fern'], n: { lush: 5, normal: 4, barren: 2, ruined: 0 }, s: [.36, .5], fb: 'tree' },
    grass: { keys: ['d_bush', 'd_flowers', 'd_fern', 'd_flowers'], n: { lush: 3, normal: 2, barren: 1, ruined: 0 }, s: [.5, .72], fb: 'bush' },
    herb: { keys: ['d_flowers', 'd_bush', 'd_flowers', 'd_fern'], n: { lush: 3, normal: 2, barren: 1, ruined: 0 }, s: [.5, .72], fb: 'bush' },
    swamp: { keys: ['d_reed', 'd_lily', 'd_reed'], n: { lush: 4, normal: 3, barren: 1, ruined: 1 }, s: [.5, .72], fb: 'reed' }
  };
  LL.hasVeg = function (q) { var T = WML.TERRAIN[q.terrain]; return !!(T && (T.veg === 'crop' || VEG[q.terrain])); };
  LL.veg = function (c, pr, q, env) {
    var T = WML.TERRAIN[q.terrain]; if (!T) return; var lv = WML.level(q), s = env.D.season, k = pr.k || 1;
    if (T.veg === 'crop') { crops(c, q, pr, s, lv); return; }
    var V = VEG[q.terrain]; if (!V) return; var n = V.n[lv] | 0, i, items = [];
    for (i = 0; i < n; i++) items.push({ u: .16 + .68 * R(q.seed, i, 11, 1), v: .16 + .68 * R(q.seed, i, 12, 2), i: i });
    items.sort(function (a, b) { return a.u + a.v - b.u - b.v; });
    items.forEach(function (it) {
      var key = V.keys[(R(q.seed, it.i, 14, 4) * V.keys.length) | 0], sc = V.s[0] + (V.s[1] - V.s[0]) * R(q.seed, it.i, 13, 3), done = false;
      if (env.sprite) {
        var p1 = pr(q.x + it.u, q.y + it.v);   /* sprite neo ĐÁY ảnh tại điểm gốc cây (env.sprite tự tính cỡ/đáy) */
        done = env.sprite(key, p1[0], p1[1], (pr.z || k) * (WMR.SZ && WMR.SZ.th(key) ? .88 + .24 * R(q.seed, it.i, 13, 3) : sc), q.x * 31 + it.i * 7, q.y * 17 + it.i * 5);   /* patch-6: map Ô → cỡ theo WMR.SZ, chỉ còn biến thiên ±12% */
      }
      if (!done) { var p = pr(q.x + it.u, q.y + it.v), s2 = (.8 + .5 * R(q.seed, it.i, 13, 3)) * k; if (V.fb === 'tree') tree(c, p[0], p[1], s2, s, lv, q.seed, it.i); else if (V.fb === 'reed') reeds(c, p[0], p[1], s2, s); else bush(c, p[0], p[1], s2, s, lv, q.seed, it.i); }
    });
  };

  /* ---------- Tầng 4: Vật thể / sự kiện của ô sống ---------- */
  LL.obj = function (c, pr, q, env) {
    if (!q.obj) return; var o = q.obj.type, p = pr(q.x + .5, q.y + .5), k = pr.k || 1, t = (env.time || 0) / 1000, i;
    if (o === 'flood') return;
    if (o === 'ore') { var cs = ['#6a8dff', '#8f6bff', '#58d0ff']; for (i = 0; i < 3; i++) { var dx = (i - 1) * 8 * k, h = (12 + i % 2 * 5) * k; c.fillStyle = cs[i]; c.beginPath(); c.moveTo(p[0] + dx - 3 * k, p[1]); c.lineTo(p[0] + dx, p[1] - h); c.lineTo(p[0] + dx + 3 * k, p[1]); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(p[0] + dx - .6 * k, p[1] - h + 2 * k, 1.2 * k, h * .45); }
      c.fillStyle = 'rgba(120,160,255,' + (.15 + .1 * Math.sin(t * 3)).toFixed(2) + ')'; c.beginPath(); c.ellipse(p[0], p[1], 16 * k, 7 * k, 0, 0, 7); c.fill(); }
    else if (o === 'herb') { c.strokeStyle = '#4ea86a'; c.lineWidth = 1.6 * k; for (i = 0; i < 5; i++) { c.beginPath(); c.moveTo(p[0] + (i - 2) * 2.5 * k, p[1]); c.lineTo(p[0] + (i - 2) * 4 * k, p[1] - (10 + i % 2 * 4) * k); c.stroke(); c.fillStyle = ['#ffe27a', '#ff9ac0'][i % 2]; c.beginPath(); c.arc(p[0] + (i - 2) * 4 * k, p[1] - (10 + i % 2 * 4) * k, 2.2 * k, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(150,255,190,' + (.5 + .4 * Math.sin(t * 4)).toFixed(2) + ')'; c.fillRect(p[0] + 8 * k * Math.sin(t * 2), p[1] - 18 * k, 1.8 * k, 1.8 * k); }
    else if (o === 'merchant') { c.fillStyle = '#7a5a38'; c.fillRect(p[0] - 9 * k, p[1] - 9 * k, 16 * k, 8 * k); c.fillStyle = '#b89560'; c.fillRect(p[0] - 9 * k, p[1] - 12 * k, 16 * k, 3 * k); c.fillStyle = '#222'; c.beginPath(); c.arc(p[0] - 6 * k, p[1] - 1 * k, 2.5 * k, 0, 7); c.arc(p[0] + 4 * k, p[1] - 1 * k, 2.5 * k, 0, 7); c.fill();
      c.fillStyle = '#3d5a8a'; c.fillRect(p[0] + 9 * k, p[1] - 12 * k, 3 * k, 9 * k); c.fillStyle = '#e8c9a0'; c.beginPath(); c.arc(p[0] + 10.5 * k, p[1] - 14 * k, 2.3 * k, 0, 7); c.fill();
      c.strokeStyle = '#6b4f32'; c.lineWidth = Math.max(1, k); c.beginPath(); c.moveTo(p[0] - 9 * k, p[1] - 12 * k); c.lineTo(p[0] - 9 * k, p[1] - 24 * k); c.stroke(); c.fillStyle = '#e4c27b'; c.fillRect(p[0] - 9 * k, p[1] - 24 * k, 7 * k, 4 * k); }
    else if (o === 'relic') { c.fillStyle = '#8c8f90'; c.fillRect(p[0] - 5 * k, p[1] - 20 * k, 10 * k, 20 * k); c.fillStyle = '#a9acad'; c.fillRect(p[0] - 5 * k, p[1] - 20 * k, 10 * k, 3 * k);
      c.fillStyle = 'rgba(120,230,230,' + (.55 + .4 * Math.sin(t * 3)).toFixed(2) + ')'; c.fillRect(p[0] - 2.5 * k, p[1] - 15 * k, 5 * k, 1.5 * k); c.fillRect(p[0] - 2.5 * k, p[1] - 11 * k, 5 * k, 1.5 * k); c.fillRect(p[0] - 1 * k, p[1] - 8 * k, 2 * k, 5 * k); }
    else if (o === 'locust') { c.fillStyle = '#2f2a1c'; for (i = 0; i < 14; i++) { var a = t * 2 + i * 1.7; c.fillRect(p[0] + Math.cos(a) * (10 + i % 4 * 3) * k, p[1] - 8 * k + Math.sin(a * 1.3) * (7 + i % 3 * 2) * k, 2 * k, 1.4 * k); } }
    else if (o === 'fire') { for (i = 0; i < 5; i++) { var fx = p[0] + (i - 2) * 6 * k, fh = (12 + 6 * Math.abs(Math.sin(t * 6 + i))) * k; c.fillStyle = '#e8561e'; c.beginPath(); c.moveTo(fx - 4 * k, p[1]); c.quadraticCurveTo(fx, p[1] - fh, fx + 4 * k, p[1]); c.fill(); c.fillStyle = '#ffb43c'; c.beginPath(); c.moveTo(fx - 2 * k, p[1]); c.quadraticCurveTo(fx, p[1] - fh * .6, fx + 2 * k, p[1]); c.fill(); } }
    else if (o === 'sheaf') { for (i = 0; i < 3; i++) { var sx = p[0] + (i - 1) * 9 * k; c.fillStyle = '#d9b648'; c.beginPath(); c.moveTo(sx - 3 * k, p[1]); c.lineTo(sx, p[1] - 11 * k); c.lineTo(sx + 3 * k, p[1]); c.closePath(); c.fill(); c.fillStyle = '#8a6a28'; c.fillRect(sx - 3 * k, p[1] - 4 * k, 6 * k, 1.3 * k); } }
  };
  LL.OBJ_NAME = { ore: 'Mỏ quặng lộ thiên', herb: 'Linh thảo', merchant: 'Thương nhân', relic: 'Di tích', locust: 'Châu chấu', fire: 'Đám cháy', sheaf: 'Lúa gặt', flood: 'Nước lũ' };
  LL.hasObj = function (q) { return !!(q.obj && q.obj.type !== 'flood'); };
})(typeof window !== 'undefined' ? window : globalThis);
