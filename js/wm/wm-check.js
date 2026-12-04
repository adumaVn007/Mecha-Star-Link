/* wm-check.js — "Map Check" kiểu Unreal: quét lỗi dữ liệu Worldmap, có nút Sửa nhanh cho lỗi sửa được.
   Mức độ: error (hỏng logic game) · warn (nên sửa) · info (thông tin). Không phụ thuộc DOM. */
(function (g) {
  'use strict';
  var WMK = g.WMK = {}, WM = g.WM;
  var N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function open(w, i) { return !WM.isBlocked(w.tiles[i]); }

  /* BFS từ spawn trên ô đi được (4 hướng) → Uint8Array */
  WMK.reach = function (w) {
    var W = w.w, H = w.h, seen = new Uint8Array(W * H), q = [], s = w.spawn.y * W + w.spawn.x;
    if (!w.inb(w.spawn.x, w.spawn.y) || !open(w, s)) return seen;
    seen[s] = 1; q.push(s);
    for (var h = 0; h < q.length; h++) { var c = q[h], x = c % W, y = (c / W) | 0; for (var k = 0; k < 4; k++) { var nx = x + N4[k][0], ny = y + N4[k][1]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; var n = ny * W + nx; if (!seen[n] && open(w, n)) { seen[n] = 1; q.push(n); } } }
    return seen;
  };
  function nearestOpen(w, x, y) { for (var r = 0; r < 40; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; var xx = x + dx, yy = y + dy; if (w.inb(xx, yy) && open(w, yy * w.w + xx)) return { x: xx, y: yy }; } return null; }

  WMK.run = function (w, assets) {
    var out = [], W = w.w, T = WM.TERRAIN, kinds = {}, i, t0 = Date.now();
    function add(sev, code, msg, x, y, fix, ref) { out.push({ sev: sev, code: code, msg: msg, x: x, y: y, fix: fix || null, ref: ref || null }); }
    var seen = WMK.reach(w);
    /* spawn */
    if (!w.inb(w.spawn.x, w.spawn.y)) add('error', 'spawn-oob', 'Điểm xuất phát nằm ngoài bản đồ', w.spawn.x, w.spawn.y, 'spawn');
    else if (!open(w, w.spawn.y * W + w.spawn.x)) add('error', 'spawn-blocked', 'Điểm xuất phát nằm trên ô ' + T[w.tiles[w.spawn.y * W + w.spawn.x]].name + ' (không đi được)', w.spawn.x, w.spawn.y, 'spawn');
    /* địa điểm */
    var ids = {}, pos = {};
    w.places.forEach(function (p) {
      kinds[p.kind] = (kinds[p.kind] || 0) + 1;
      if (!w.inb(p.x, p.y)) { add('error', 'place-oob', '“' + p.name + '” nằm ngoài bản đồ', p.x, p.y, null, p); return; }
      var i = p.y * W + p.x, tc = T[w.tiles[i]];
      if (tc.block) add('error', 'place-blocked', '“' + p.name + '” (' + p.kind + ') đặt trên ô ' + tc.name + ' — người chơi không tới được', p.x, p.y, 'passable', p);
      else if (w.inb(w.spawn.x, w.spawn.y) && open(w, w.spawn.y * W + w.spawn.x) && !seen[i]) add('error', 'place-unreachable', '“' + p.name + '” không nối được với điểm xuất phát (bị nước/núi/tường chắn)', p.x, p.y, null, p);
      if (ids[p.id]) add('error', 'place-dupid', 'Trùng id “' + p.id + '” (' + ids[p.id].name + ' và ' + p.name + ')', p.x, p.y, null, p); else ids[p.id] = p;
      var k = p.x + ',' + p.y; if (pos[k]) add('error', 'place-dup', '“' + p.name + '” và “' + pos[k].name + '” cùng nằm 1 ô', p.x, p.y, null, p); else pos[k] = p;
      if (p.parent && !w.places.some(function (q) { return q.id === p.parent; })) add('warn', 'place-parent', '“' + p.name + '” thuộc thành chủ không còn tồn tại (' + p.parent + ')', p.x, p.y, 'parent', p);
      var ow = w.owner[i]; if (p.country && ow !== p.country) add('warn', 'place-country', '“' + p.name + '” khai báo quốc gia ' + p.country + ' nhưng ô nằm ở ' + (ow ? 'quốc gia ' + ow : 'vô chủ'), p.x, p.y, 'country', p);
    });
    /* icon */
    var dpos = {}, nd = 0;
    w.decos.forEach(function (d) {
      if (!w.inb(d.x, d.y)) { add('error', 'deco-oob', 'Icon “' + d.t + '” nằm ngoài bản đồ', d.x, d.y, 'deco', d); return; }
      var k = d.x + ',' + d.y; if (dpos[k]) { nd++; add('warn', 'deco-dup', 'Hai icon trùng ô (' + d.t + ' / ' + dpos[k].t + ')', d.x, d.y, 'deco', d); } else dpos[k] = d;
      var tc = T[w.tiles[d.y * W + d.x]]; if (tc.k === 'wall') add('warn', 'deco-wall', 'Icon “' + d.t + '” nằm trên tường thành', d.x, d.y, 'deco', d); else if (tc.k === 'water' && d.t !== 'lotus' && d.t !== 'spring') add('warn', 'deco-water', 'Icon “' + d.t + '” nằm giữa nước', d.x, d.y, 'deco', d);
      if (w.placeMap.has(d.y * W + d.x)) add('info', 'deco-place', 'Icon “' + d.t + '” đè lên địa điểm', d.x, d.y, 'deco', d);
    });
    /* vùng đất liền bị cô lập */
    if (w.inb(w.spawn.x, w.spawn.y) && open(w, w.spawn.y * W + w.spawn.x)) {
      var vis = new Uint8Array(w.w * w.h), regions = [];
      for (i = 0; i < W * w.h; i++) { if (seen[i] || vis[i] || !open(w, i)) continue; var q = [i], cnt = 0; vis[i] = 1; for (var h = 0; h < q.length; h++) { var c = q[h]; cnt++; var x = c % W, y = (c / W) | 0; for (var k = 0; k < 4; k++) { var nx = x + N4[k][0], ny = y + N4[k][1]; if (nx < 0 || ny < 0 || nx >= W || ny >= w.h) continue; var n = ny * W + nx; if (!vis[n] && !seen[n] && open(w, n)) { vis[n] = 1; q.push(n); } } } regions.push({ x: i % W, y: (i / W) | 0, n: cnt }); }
      regions.filter(function (r) { return r.n >= 40; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 12).forEach(function (r) { add('warn', 'island', 'Khu đất ' + r.n + ' ô không nối với điểm xuất phát (đảo/vùng kín)', r.x, r.y); });
      var lone = regions.filter(function (r) { return r.n < 40; }); if (lone.length) add('info', 'pocket', lone.length + ' mảnh đất nhỏ (<40 ô) bị cô lập — thường là ô lẻ giữa nước/núi', lone[0].x, lone[0].y);
    }
    /* quốc gia */
    var ownCnt = [0, 0, 0, 0]; for (i = 0; i < W * w.h; i++) ownCnt[Math.min(3, w.owner[i])]++;
    (w.countries || []).forEach(function (c) { if (!ownCnt[c.id]) add('warn', 'country-empty', 'Quốc gia “' + c.name + '” không có ô lãnh thổ nào'); if (!w.places.some(function (p) { return p.country === c.id && p.kind === 'capital'; })) add('warn', 'country-nocap', 'Quốc gia “' + c.name + '” chưa có kinh thành'); });
    /* asset */
    var used = {}; for (i = 0; i < W * w.h; i++) used[w.tiles[i]] = 1;
    var miss = Object.keys(used).map(function (c) { return T[c] && T[c].k; }).filter(function (k) { return k && !(assets && assets['t_' + k] && assets['t_' + k].src); });
    if (miss.length) add('info', 'asset-proc', miss.length + ' loại đất đang dùng texture procedural (chưa có ảnh thật): ' + miss.join(', '));
    var errs = out.filter(function (o) { return o.sev === 'error'; }).length, warns = out.filter(function (o) { return o.sev === 'warn'; }).length;
    return { issues: out, errors: errs, warns: warns, ms: Date.now() - t0, kinds: kinds };
  };

  /* ---------- Sửa nhanh ---------- */
  WMK.fixes = {
    passable: function (w, it) { var p = it.ref; w.transact('Sửa: mở đường cho ' + p.name, function () { w.setTile(p.x, p.y, WM.tIndex.road); var d = w.decoAt(p.x, p.y); if (d) w.removeDeco(d); }); return true; },
    spawn: function (w, it) { var n = nearestOpen(w, Math.max(0, Math.min(w.w - 1, w.spawn.x)), Math.max(0, Math.min(w.h - 1, w.spawn.y))); if (!n) return false; w.transact('Sửa: dời điểm xuất phát', function () { w.setSpawn(n.x, n.y); }); return true; },
    deco: function (w, it) { var d = it.ref; if (w.decos.indexOf(d) < 0) return false; w.transact('Sửa: xoá icon lỗi', function () { w.removeDeco(d); }); return true; },
    parent: function (w, it) { w.transact('Sửa: bỏ thành chủ không tồn tại', function () { w.editPlace(it.ref, { parent: '' }); }); return true; },
    country: function (w, it) { var p = it.ref; w.transact('Sửa: khớp quốc gia ' + p.name, function () { w.editPlace(p, { country: w.owner[p.y * w.w + p.x] }); }); return true; }
  };
  /* sửa hàng loạt cùng loại lỗi */
  WMK.fixAll = function (w, issues, code) {
    var n = 0, list = issues.filter(function (i) { return i.code === code && i.fix; });
    if (!list.length) return 0;
    w.begin('Sửa hàng loạt: ' + code); list.forEach(function (it) { if (WMK.fixes[it.fix](w, it)) n++; }); w.commit(); return n;
  };
})(typeof window != 'undefined' ? window : globalThis);
