/* Hiệu ứng khí quyển dùng chung cho game (index.html) và Worldmap Studio:
   - Mây: gắn vào núi lớn (mount*), trôi lơ lửng ở lưng chừng núi.
   - Chim: đàn ngỗng bay qua lại ở tầng trời (screen-space), flipbook 11 khung, quay đầu khi đổi hướng.
   Ảnh: assets/worldmap/fx/atlas.js (sinh bởi tools/make_fx_atlas.py). Thiếu ảnh -> tự bỏ qua, không lỗi. */
(function (g) {
  var WMR = g.WMR = g.WMR || {}, FX = WMR.FX = WMR.FX || {};
  FX.on = true; FX.clouds = true; FX.birds = true;
  FX.birdLevel = 1;   /* 0 = tắt, 1 = Ít (1 đàn nhỏ), 2 = Nhiều (3 đàn) */ FX.onload = null;
  var items = [], MAXC = 40;
  function hash(x, y) { var h = (Math.imul((x | 0) + 11, 73856093) ^ Math.imul((y | 0) + 7, 19349663)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return h >>> 0; }
  function atlas(k) {
    var A = WMR.FX_ATLAS; if (!A || !A[k]) return null;
    var im = WMR.img(A[k].src, function () { if (FX.onload) FX.onload(); });
    return im && im.ok ? { im: im.el, a: A[k] } : null;
  }
  FX.begin = function () { items.length = 0; if (FX.on) { atlas('clouds'); atlas('birds'); } };
  /* gọi ngay sau khi vẽ một núi lớn: (ô x,y, hộp ảnh núi trên màn hình) */
  FX.add = function (gx, gy, bx, by, bw, bh) {
    if (!FX.on || !FX.clouds || items.length >= MAXC) return;
    var h = hash(gx, gy); if (h % 100 >= 38) return;
    items.push({ bx: bx, by: by, bw: bw, bh: bh, h: h });
  };
  FX.drawClouds = function (c, z, now) {
    if (!FX.on || !FX.clouds || !items.length || z < .3) return;
    var S = atlas('clouds'); if (!S) return; var t = now / 1000, R = S.a.rects, n = R.length;
    c.save();
    for (var i = 0; i < items.length; i++) {
      var o = items[i], h = o.h, r = R[(h >>> 8) % n], ph = (h & 1023) / 1023 * 6.2832,
        drift = Math.sin(t * .11 + ph) * .6 + Math.sin(t * .047 + ph * 2.3) * .4,   /* -1..1, chu kỳ ~1 phút */
        cw = o.bw * (.75 + ((h >>> 14) & 15) / 15 * .55), ch = cw * r[3] / r[2],
        cx = o.bx + o.bw / 2 + drift * o.bw * .5,
        cy = o.by + o.bh * (.36 + ((h >>> 18) & 15) / 15 * .22) + Math.sin(t * .35 + ph) * 3 * z,  /* lưng chừng núi */
        a = (.72 + .2 * Math.sin(t * .17 + ph * 1.7)) * (1 - Math.pow(Math.abs(drift), 3) * .8);
      c.globalAlpha = Math.max(0, a); c.drawImage(S.im, r[0], r[1], r[2], r[3], cx - cw / 2, cy - ch / 2, cw, ch);
    }
    c.restore();
  };
  /* đàn chim: [rộng cơ sở px (ở zoom 1), tung độ 0..1, chu kỳ đi-về (s), pha, tốc độ vỗ cánh khung/s]
     Kích thước theo zoom bản đồ để giữ tỉ lệ với núi (núi lớn rộng ~190 px ở zoom 1; đàn 7 con chỉ ~45 px). */
  var FLOCKS = [[46, .16, 52, 0, 9], [32, .28, 71, .37, 8], [24, .2, 93, .71, 10]];
  FX.drawBirds = function (c, cw, ch, z, now) {
    var lv = FX.birdLevel | 0; if (!FX.on || !FX.birds || lv < 1) return; var S = atlas('birds'); if (!S) return;
    var t = now / 1000, F = S.a.frames, fw = S.a.fw, fh = S.a.fh, k = Math.max(.55, Math.min(1.6, z)), n = lv >= 2 ? FLOCKS.length : 1;
    c.save();
    for (var i = 0; i < n; i++) {
      var f = FLOCKS[i], w = f[0] * k, h = w * fh / fw, u = ((t / f[2]) + f[3]) % 1, right = u < .5, p = right ? u * 2 : 2 - u * 2,
        x = -w * .6 + (cw + w * 1.2) * p, y = ch * f[1] + Math.sin(t * .6 + i * 2) * 6 + Math.sin(t * .23 + i) * 9,
        fr = F[Math.floor(t * f[4] + i * 3) % F.length];
      c.globalAlpha = .9; c.translate(x, y); if (right) c.scale(-1, 1);   /* ảnh gốc bay sang trái */
      c.drawImage(S.im, fr[0], fr[1], fr[2], fr[3], -w / 2, -h / 2, w, h);
      if (right) c.scale(-1, 1); c.translate(-x, -y);
    }
    c.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
