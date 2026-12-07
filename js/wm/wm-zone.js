/* wm-zone.js — MÔ HÌNH Ô (patch-6, ý sếp Ẩn 07/12): mỗi Kinh đô / Thành / Trấn / Làng chỉ chiếm ĐÚNG 1 ô (đặt hình thành ở Tầng 4).
   Các ô xung quanh là ô thường (thuê đất, xây dựng) và THUỘC QUYỀN SỞ HỮU của nơi đó: Kinh đô 16 ô, Thành 8 ô, Làng 4 ô (Trấn: chờ sếp chốt — tạm 6).
   Dữ liệu vùng sở hữu = mảng place.cells = [[x,y],…] (KHÔNG gồm ô đặt thành). Không dính DOM → dùng chung Studio, game, test Node, sinh map.
   Map không có model:"cell" (v1, v2) chạy y như cũ — các hàm footprint/ring/nội thành cũ vẫn nguyên, chỉ là không được gọi với địa điểm không có w/h. */
(function (g) {
  'use strict';
  var WMR = g.WMR = g.WMR || {};

  /* số ô sở hữu quanh địa điểm (không gồm ô đặt thành). fortress = ĐỀ XUẤT TẠM, chưa sếp nào nói số */
  WMR.ZONE_N = { capital: 16, city: 8, fortress: 6, village: 4 };
  WMR.zoneN = function (kind) { return WMR.ZONE_N[kind] || 0; };
  /* cỡ ảnh thành trên MỘT ô (bề ngang theo số ô; ảnh cao phình lên trên như tòa nhà, chân đặt đúng đỉnh dưới hình thoi ô → dy luôn = 8) */
  WMR.CELL_S = { capital: 1.15, city: 1.05, fortress: 1.0, village: 0.9 };
  WMR.CELL_DY = 8;
  /* công tắc toàn cục: Studio/game bật khi nạp map model:"cell" (placeAsset dùng để đổi cỡ ảnh) */
  WMR.cellModel = false;
  WMR.setCellModel = function (on) { WMR.cellModel = !!on; };
  WMR.isCellWorld = function (w) { return !!w && w.model === 'cell'; };

  function hash(x, y, s) { var h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  WMR.zoneHash = hash;
  var N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  /* tập ô đã bị chiếm bởi nơi khác: ô đặt địa điểm + ô vùng sở hữu của địa điểm khác (bỏ qua `self`) */
  WMR.zoneTaken = function (w, self) {
    var W = w.w, t = new Set();
    w.places.forEach(function (q) { t.add(q.y * W + q.x); if (q !== self && q.cells) q.cells.forEach(function (c) { t.add(c[1] * W + c[0]); }); });
    return t;
  };
  /* ô có thể thuộc vùng sở hữu của p? (đi được, không phải ô địa điểm, cùng quốc gia) */
  WMR.zoneOK = function (w, p, x, y, taken) {
    if (!w.inb(x, y)) return false; var i = y * w.w + x;
    if (w.isBlockedCode(w.tiles[i]) || (taken && taken.has(i))) return false;
    var cn = p.country || 0; if (cn && w.owner[i] !== cn) return false;
    return true;
  };
  /* tự điền n ô liền khối quanh ô (p.x,p.y): luôn lấy ô gần nhất trong "mép" đang lớn → ra khối tròn tự nhiên, tất định theo (x,y,seed).
     keep = mảng [[x,y]] muốn giữ nguyên (đã tô tay). Trả về mảng [[x,y]] (có thể < n nếu hết chỗ). */
  WMR.zoneFill = function (w, p, n, keep) {
    var W = w.w, taken = WMR.zoneTaken(w, p), got = [], inSet = new Set(), front = new Map(), seed = (w.seed | 0) ^ 0x5bd1e995, k;
    function addFront(x, y) { var i = y * W + x; if (inSet.has(i) || front.has(i) || !WMR.zoneOK(w, p, x, y, taken)) return; var dx = x - p.x, dy = y - p.y; front.set(i, { x: x, y: y, s: dx * dx + dy * dy + hash(x, y, seed) * .7 }); }
    function take(x, y) { var i = y * W + x; inSet.add(i); front.delete(i); got.push([x, y]); for (var d = 0; d < 4; d++) addFront(x + N4[d][0], y + N4[d][1]); }
    for (k = 0; k < N4.length; k++) addFront(p.x + N4[k][0], p.y + N4[k][1]);
    if (keep) keep.forEach(function (c) { var i = c[1] * W + c[0]; if (!inSet.has(i) && WMR.zoneOK(w, p, c[0], c[1], taken) && got.length < n) { got.push([c[0], c[1]]); inSet.add(i); front.delete(i); } });
    if (keep) keep.forEach(function (c) { for (var d = 0; d < 4; d++) addFront(c[0] + N4[d][0], c[1] + N4[d][1]); });
    while (got.length < n && front.size) {
      var best = null; front.forEach(function (f) { if (!best || f.s < best.s || (f.s === best.s && (f.y < best.y || (f.y === best.y && f.x < best.x)))) best = f; });
      take(best.x, best.y);
    }
    got.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; }); return got;
  };

  /* tập ô (chỉ số) của địa điểm: ô thành + vùng sở hữu */
  WMR.zoneSet = function (w, p) { var W = w.w, s = new Set(); s.add(p.y * W + p.x); (p.cells || []).forEach(function (c) { s.add(c[1] * W + c[0]); }); return s; };
  /* các ô vùng có liền khối (4 hướng) với ô thành không */
  WMR.zoneConnected = function (w, p) {
    var set = WMR.zoneSet(w, p), W = w.w, seen = new Set(), q = [p.y * W + p.x]; seen.add(q[0]);
    for (var h = 0; h < q.length; h++) { var c = q[h], x = c % W, y = (c / W) | 0; for (var d = 0; d < 4; d++) { var nx = x + N4[d][0], ny = y + N4[d][1], j = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < w.h && set.has(j) && !seen.has(j)) { seen.add(j); q.push(j); } } }
    return seen.size === set.size;
  };
  /* các đoạn viền ngoài của 1 tập ô (toạ độ lưới): [[x0,y0,x1,y1]] — để vẽ đường bao vùng sở hữu */
  WMR.zoneEdges = function (set, W) {
    var out = [];
    set.forEach(function (i) {
      var x = i % W, y = (i / W) | 0;
      if (!set.has(i - W) || y === 0) out.push([x, y, x + 1, y]);
      if (!set.has(i + W)) out.push([x, y + 1, x + 1, y + 1]);
      if (x === 0 || !set.has(i - 1)) out.push([x, y, x, y + 1]);
      if (x === W - 1 || !set.has(i + 1)) out.push([x + 1, y, x + 1, y + 1]);
    });
    return out;
  };
  /* địa điểm nào sở hữu ô (x,y): chính ô thành, hoặc ô nằm trong vùng. Dùng world.zoneAt khi có. */
  WMR.zoneOwnerOf = function (w, x, y) { return w.zoneAt ? w.zoneAt(x, y) : null; };
  /* quét lỗi vùng sở hữu cho Map Check: trả mảng {sev,code,msg,x,y,ref} */
  WMR.zoneIssues = function (w) {
    var out = [], W = w.w, N = WMR.ZONE_N, owners = new Map();
    function add(sev, code, msg, p) { out.push({ sev: sev, code: code, msg: msg, x: p.x, y: p.y, ref: p }); }
    w.places.forEach(function (p) {
      var want = N[p.kind]; if (!want) return;
      var cells = p.cells || [], bad = 0, foreign = 0, blocked = 0, dup = 0, seen = new Set();
      cells.forEach(function (c) {
        var x = c[0], y = c[1]; if (!w.inb(x, y)) { bad++; return; } var i = y * W + x;
        if (seen.has(i)) { dup++; return; } seen.add(i);
        if (i === p.y * W + p.x) { bad++; return; }
        if (w.isBlockedCode(w.tiles[i])) blocked++;
        if (p.country && w.owner[i] !== p.country) foreign++;
        var o = owners.get(i); if (o && o !== p) add('error', 'zone-overlap', '“' + p.name + '” và “' + o.name + '” cùng sở hữu ô ' + x + ',' + y, p); else owners.set(i, p);
      });
      if (bad) add('error', 'zone-bad', '“' + p.name + '” có ' + bad + ' ô vùng sở hữu nằm ngoài bản đồ hoặc trùng ô thành', p);
      if (dup) add('warn', 'zone-dup', '“' + p.name + '” có ' + dup + ' ô vùng sở hữu bị khai báo trùng', p);
      if (!cells.length) add('warn', 'zone-empty', '“' + p.name + '” chưa có ô sở hữu nào (chuẩn ' + want + ' ô) — dùng công cụ Sở hữu để tự điền', p);
      else if (cells.length !== want) add('warn', 'zone-count', '“' + p.name + '” sở hữu ' + cells.length + ' ô, chuẩn là ' + want, p);
      if (blocked) add('warn', 'zone-blocked', '“' + p.name + '” có ' + blocked + ' ô sở hữu là nước/núi/tường (đất thuê phải đi được)', p);
      if (foreign) add('warn', 'zone-country', '“' + p.name + '” có ' + foreign + ' ô sở hữu nằm ngoài quốc gia ' + p.country, p);
      if (cells.length && !WMR.zoneConnected(w, p)) add('warn', 'zone-split', '“' + p.name + '” có vùng sở hữu bị đứt khúc (không liền khối với ô thành)', p);
    });
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
