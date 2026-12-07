/* wm-gamelive.js — "Địa hình sống" trong GAME (index.html) cho bản đồ model:"cell" (patch-6). Bản gọn của wm-cellview.js (Studio):
   mùa theo GIỜ THẬT (UTC+7) → shader nền + màu cây; vẽ Tầng 2 (độ phì), Tầng 3 (thảm thực vật), Tầng 4 (vật thể/sự kiện ngày) của từng ô nhìn thấy.
   Chỉ XEM: không ghi dữ liệu, không đụng ST (HUD "Ngày N" của game vẫn do người chơi qua ngày — chưa nối giờ thật, chờ Travis quyết).
   Map không có model:"cell" → host.on() = false → module không làm gì. */
(function (g) {
  'use strict';
  var WMR = g.WMR, WML = g.WML; if (!WMR || !WML || !WML.MapSim || !WMR.LL) return;
  var LL = WMR.LL, G = g.WMG = {}, host = null, sim = null, simFor = null, D = null, gx = null;
  var SEA = [[.51, .82, .47, .09], [1, .84, .35, .1], [.86, .5, .2, .22], [.78, .86, .96, .16]];
  function snowAmt(d) { return d.season === 3 ? (d.month === 10 ? .55 : d.month === 11 ? .9 : .75) : 0; }
  var texC = {};
  function tex(k) { if (!k) return null; if (texC[k] !== undefined) return texC[k]; try { return (texC[k] = WMR.procTexture(k, 256)); } catch (e) { return (texC[k] = null); } }
  function sprite(key, x, y, zz, cx, cy) {
    var a = (host.assets && host.assets[key]) || WMR.kitVar(key, cx, cy) || WMR.kitAsset(key); if (!a || !a.src) return false;
    var im = host.getImg(a.src); if (!im) return true; var th = WMR.SZ ? WMR.SZ.th(key) : 0, w = th ? th * zz * im.naturalWidth / im.naturalHeight : 64 * (a.s || 1) * zz, h = th ? th * zz : w * im.naturalHeight / im.naturalWidth;   /* patch-6: cao theo bảng chuẩn WMR.SZ */
    if (a.flip) { gx.save(); gx.translate(x, 0); gx.scale(-1, 1); gx.drawImage(im, -w / 2, y - h, w, h); gx.restore(); } else gx.drawImage(im, x - w / 2, y - h, w, h);
    return true;
  }
  var ENV = { D: null, time: 0, tex: tex, sprite: sprite, img: function (src) { return host.getImg(src); } }, PR = function (x, y) { return host.proj(x, y); };
  /* host = { on():bool, wmap():{ter,...}, w, h, proj(x,y), getImg(src), assets, placeAt(x,y), nearCastle(x,y) } */
  G.init = function (h) { host = h; };
  G.active = function () { return !!host && host.on(); };
  /* gọi TRƯỚC khi vẽ nền: cập nhật ngày thật + trả tham số mùa cho shader (hoặc {} nếu map không phải model:cell) */
  G.season = function () {
    if (!G.active()) return { seaT: [0, 0, 0, 0], snow: 0 };
    WML.useRealCalendar(true); var day = WML.realDay(); D = WML.date(day); var sn = snowAmt(D); WMR.setSeason(D.season, sn); wasOn = true;
    var wm = host.wmap(), key = wm; if (simFor !== key) { simFor = key; sim = new WML.MapSim({ seed: 777, w: host.w(), h: host.h(), keyAt: function (x, y) { var t = wm.ter[y * host.w() + x]; return t ? WML.simKey(t) : null; } }); }
    sim.setDay(day); return { seaT: SEA[D.season], snow: sn };
  };
  var wasOn = false; G.off = function () { if (wasOn) { wasOn = false; WMR.setSeason(null); } };
  /* vẽ Tầng 2 ngay (sát mặt đất) + đẩy ô có cây/vật thể vào danh sách sắp theo độ sâu */
  G.frame = function (o) {
    if (!G.active() || !sim || o.z < .4) return; gx = o.g; ENV.D = D; ENV.time = performance.now(); sim.budget = 320;
    var m0 = 40 * o.z + 30;
    /* Ô đất (công trình + trang trí): độc lập với mô phỏng sống — vẽ cả ô nước/núi nếu dữ liệu có */
    if (o.z >= .3 && host.lots && WMR.LOT) host.lots().forEach(function (l) { if (l.x < o.x0 || l.x > o.x1 + 1 || l.y < o.y0 || l.y > o.y1 + 1) return; var p = host.proj(l.x + .5, l.y + .5); if (p[0] < -m0 || p[0] > o.cw + m0 || p[1] < -m0 || p[1] > o.ch + m0 * 2) return; o.objs.push({ k: l.x + l.y + 1.05, lc: 1, lot: l }); });
    var pr = PR, m = 40 * o.z + 30, n = 0, x, y, q, p, hv, ho; pr.k = o.z; pr.z = o.z;
    for (y = o.y0; y <= o.y1; y++) for (x = o.x0; x <= o.x1; x++) {
      p = host.proj(x + .5, y + .5); if (p[0] < -m || p[0] > o.cw + m || p[1] < -m || p[1] > o.ch + m * 2) continue; if (++n > 9000) return;
      q = sim.get(x, y, true); if (!q) { if (sim.budget <= 0 && sim.keyAt(x, y) && o.again) o.again(); continue; }
      if (host.placeAt(x, y)) continue;
      LL.fert(gx, pr, q, ENV); LL.flood(gx, pr, q);
      if (o.z < .5) continue; var lt = host.lotAt && host.lotAt(x, y); hv = LL.hasVeg(q) && !lt && !host.nearCastle(x, y); ho = LL.hasObj(q);
      if (hv || ho) o.objs.push({ k: x + y + 1, lc: q, v: hv, o: ho });
    }
  };
  G.draw = function (g2, o, z) { gx = g2; ENV.D = D; ENV.time = performance.now(); var pr = PR; pr.k = z; pr.z = z; if (o.lot) { WMR.LOT.draw(g2, pr, o.lot, ENV); return; } if (o.v) LL.veg(g2, pr, o.lc, ENV); if (o.o) LL.obj(g2, pr, o.lc, ENV); };
})(typeof window !== 'undefined' ? window : globalThis);
