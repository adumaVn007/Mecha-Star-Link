/* Hiệu ứng khí quyển dùng chung cho game (index.html) và Worldmap Studio:
   - Mây: gắn vào núi lớn (mount*), trôi lơ lửng ở lưng chừng núi.
   - Chim: đàn ngỗng bay trên đường bay riêng trong TOẠ ĐỘ THẾ GIỚI (kéo camera không kéo chim theo), flipbook 11 khung, quay đầu khi đổi hướng.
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
  /* Mây dùng bản "đã làm mờ viền": mỗi ảnh mây được nướng 1 lần ra canvas phụ — viền mờ dần (mặt nạ elip), pha nhẹ tông xanh lạnh
     cho ăn với màu núi. Ưu tiên các ảnh dạng "sương/khói cuộn" (WISP) cho cảm giác mây quấn núi, ít dùng cụm mây hoạt hình. */
  var WISP = [1, 2, 7, 12, 13, 16, 17, 11, 15], baked = null, shadowCv = null;
  function bake(S) {
    if (baked) return baked; baked = [];
    S.a.rects.forEach(function (r) {
      var cv = document.createElement('canvas'); cv.width = r[2]; cv.height = r[3]; var x = cv.getContext('2d');
      x.drawImage(S.im, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
      x.globalCompositeOperation = 'destination-in'; x.save(); x.translate(r[2] / 2, r[3] / 2); x.scale(1, r[3] / r[2]);
      var gr = x.createRadialGradient(0, 0, 0, 0, 0, r[2] / 2); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.5, 'rgba(0,0,0,.9)'); gr.addColorStop(.82, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(-r[2] / 2, -r[2] / 2, r[2], r[2]); x.restore();
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(190,206,222,.30)'; x.fillRect(0, 0, r[2], r[3]);
      baked.push(cv);
    });
    shadowCv = document.createElement('canvas'); shadowCv.width = 128; shadowCv.height = 64; var q = shadowCv.getContext('2d'), g2 = q.createRadialGradient(64, 32, 0, 64, 32, 62);
    g2.addColorStop(0, 'rgba(18,30,28,.55)'); g2.addColorStop(1, 'rgba(18,30,28,0)'); q.save(); q.translate(0, 0); q.fillStyle = g2; q.fillRect(0, 0, 128, 64); q.restore();
    return baked;
  }
  FX.cloudScale = 1;   /* nhân thêm cỡ mây (1 = mặc định) */
  /* gọi ngay sau khi vẽ một núi lớn: (ô x,y, hộp ảnh núi trên màn hình) */
  FX.add = function (gx, gy, bx, by, bw, bh) {
    if (!FX.on || !FX.clouds || items.length >= MAXC) return;
    var h = hash(gx, gy); if (h % 100 >= 34) return;
    items.push({ bx: bx, by: by, bw: bw, bh: bh, h: h });
  };
  FX.drawClouds = function (c, z, now) {
    if (!FX.on || !FX.clouds || !items.length || z < .3) return;
    var S = atlas('clouds'); if (!S) return; var B = bake(S), t = now / 1000, R = S.a.rects, n = R.length, W = [];
    WISP.forEach(function (i) { if (i < n) W.push(i); }); if (!W.length) for (var q = 0; q < n; q++) W.push(q);
    c.save();
    for (var i = 0; i < items.length; i++) {
      var o = items[i], h = o.h;
      for (var L = 0; L < 2; L++) {   /* lớp 0: mây chính; lớp 1: dải sương nhỏ hơn, trôi ngược chiều, thấp hơn — tạo chiều sâu */
        var hh = L ? Math.imul(h, 2654435761) >>> 0 : h, k = W[(hh >>> 8) % W.length], r = R[k], ph = (hh & 1023) / 1023 * 6.2832,
          drift = (Math.sin(t * (.09 + L * .04) + ph) * .6 + Math.sin(t * .041 + ph * 2.3) * .4) * (L ? -1 : 1),
          cw = o.bw * (L ? .26 + ((hh >>> 14) & 15) / 15 * .14 : .36 + ((hh >>> 14) & 15) / 15 * .24) * FX.cloudScale, ch = cw * r[3] / r[2],
          cx = o.bx + o.bw / 2 + drift * o.bw * .24 + (L ? o.bw * .1 : 0),
          cy = o.by + o.bh * ((L ? .56 : .42) + ((hh >>> 18) & 15) / 15 * .16) + Math.sin(t * .3 + ph) * 2 * z,
          a = ((L ? .32 : .46) + .08 * Math.sin(t * .17 + ph * 1.7)) * (1 - Math.pow(Math.abs(drift), 3) * .85);
        if (a <= .01) continue;
        c.globalAlpha = a * .5; c.drawImage(shadowCv, cx - cw * .42, cy + ch * .22, cw * .84, ch * .5);   /* bóng mờ đổ xuống sườn núi */
        c.globalAlpha = a; c.drawImage(B[k], cx - cw / 2, cy - ch / 2, cw, ch);
      }
    }
    c.restore();
  };
  /* Sương & đom đóm trên vùng đầm lầy. v = { w: world(tiles,w), x0,y0,x1,y1: ô nhìn thấy, proj(x,y)->[px,py đỉnh trên ô], z } */
  FX.swamp = true; var SWI = -1;
  FX.drawSwamp = function (c, v, now) {
    if (!FX.on || !FX.swamp || !v.w || v.z < .28) return;
    if (SWI < 0) SWI = g.WM && g.WM.tIndex ? g.WM.tIndex.swamp : -1; if (SWI < 0) return;
    var w = v.w, W = w.w, T = w.tiles, z = v.z, t = now / 1000, puffs = 0, flies = 0, step = z < .45 ? 4 : 3;
    var x0 = Math.max(0, v.x0 - 2), y0 = Math.max(0, v.y0 - 2), x1 = Math.min(W - 1, v.x1 + 2), y1 = Math.min(w.h - 1, v.y1 + 2);
    c.save();
    for (var y = y0 - (y0 % step); y <= y1 && puffs < 90; y += step) for (var x = x0 - (x0 % step); x <= x1 && puffs < 90; x += step) {
      var h = hash(x, y), gx = x + (h & 3) % step, gy = y + ((h >>> 2) & 3) % step; if (gx > x1 || gy > y1 || T[gy * W + gx] !== SWI) continue;
      var n = 0; if (gx > 1 && T[gy * W + gx - 2] === SWI) n++; if (gx < W - 2 && T[gy * W + gx + 2] === SWI) n++; if (gy > 1 && T[(gy - 2) * W + gx] === SWI) n++; if (gy < w.h - 2 && T[(gy + 2) * W + gx] === SWI) n++;
      if (n < 2) continue;
      var p = v.proj(gx, gy), ph = (h >>> 8 & 1023) / 1023 * 6.2832, dx = Math.sin(t * .09 + ph) * 26 * z, dy = Math.sin(t * .13 + ph * 1.7) * 5 * z,
        cx = p[0] + dx, cy = p[1] + 16 * z + dy - (6 + (h >>> 20 & 7)) * z, rw = (110 + (h >>> 12 & 63)) * z, rh = rw * .3,
        a = (.16 + .07 * Math.sin(t * .21 + ph * 2)) * Math.min(1, (z - .28) * 5);
      var gr = c.createRadialGradient(cx, cy, 0, cx, cy, rw); gr.addColorStop(0, 'rgba(196,222,206,' + a + ')'); gr.addColorStop(.55, 'rgba(176,206,192,' + a * .5 + ')'); gr.addColorStop(1, 'rgba(176,206,192,0)');
      c.save(); c.translate(cx, cy); c.scale(1, .3); c.translate(-cx, -cy); c.fillStyle = gr; c.fillRect(cx - rw, cy - rw, rw * 2, rw * 2); c.restore(); puffs++;
    }
    if (z >= .5) {   /* đom đóm: nhấp nháy, cộng sáng */
      c.globalCompositeOperation = 'lighter';
      for (y = y0 - (y0 % 4); y <= y1 && flies < 70; y += 4) for (x = x0 - (x0 % 4); x <= x1 && flies < 70; x += 4) {
        h = hash(x + 5, y + 9); if (h % 100 > 34) continue; gx = x + (h & 3); gy = y + ((h >>> 2) & 3); if (gx > x1 || gy > y1 || T[gy * W + gx] !== SWI) continue;
        p = v.proj(gx, gy); ph = (h >>> 8 & 1023) / 1023 * 6.2832;
        for (var k = 0; k < 2; k++) {
          var fx = p[0] + Math.sin(t * (.4 + k * .17) + ph + k * 2) * 30 * z, fy = p[1] + 4 * z - (14 + 12 * Math.sin(t * (.31 + k * .1) + ph * 1.3)) * z, bl = Math.pow(Math.max(0, Math.sin(t * 1.5 + ph * (k + 1))), 3), r = (1.5 + 3 * bl) * z;
          if (bl < .03) continue; var fg = c.createRadialGradient(fx, fy, 0, fx, fy, r * 2.2); fg.addColorStop(0, 'rgba(220,255,150,' + (.85 * bl) + ')'); fg.addColorStop(1, 'rgba(160,230,90,0)'); c.fillStyle = fg; c.fillRect(fx - r * 2.2, fy - r * 2.2, r * 4.4, r * 4.4); flies++;
        }
      }
    }
    c.restore();
  };
  /* đàn chim: [rộng cơ sở (px thế giới, = px màn hình ở zoom 1), tung độ lệch so với tâm màn hình lúc xuất hiện (nửa chiều cao nhìn), tốc độ px thế giới/s, tốc độ vỗ cánh khung/s]
     Mỗi đàn có "đường bay" riêng cố định trong toạ độ thế giới: sinh ra ngoài mép màn hình lúc xuất hiện, bay thẳng sang phía đối diện, quay về rồi biến mất;
     sau một quãng nghỉ thì xuất hiện lại ở đường bay mới quanh chỗ người chơi đang nhìn. Kéo/phóng to camera chỉ đổi góc nhìn, KHÔNG kéo chim theo. */
  var FLOCKS = [[48, -.34, 44, 9], [34, -.1, 58, 8], [26, -.46, 70, 10]], fl = [];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spawn(f, i, v, t) {
    var vw = v.cw / v.z, vh = v.ch / v.z, dir = Math.random() < .5 ? 1 : -1, ang = rnd(-.28, .28) , half = vw * .5 + 220, F = FLOCKS[i],
      cx = v.camx + rnd(-.18, .18) * vw, cy = v.camy + F[1] * vh + rnd(-.08, .08) * vh, dx = Math.cos(ang) * dir, dy = Math.sin(ang) * dir;
    f.ax = cx - dx * half; f.ay = cy - dy * half; f.bx = cx + dx * half; f.by = cy + dy * half; f.len = half * 2; f.spd = F[2] * rnd(.85, 1.15);
    f.t0 = t; f.legs = 2; f.ph = rnd(0, 6.28); f.live = true; f.vw = vw;
  }
  FX.resetBirds = function () { fl.length = 0; };

  /* ===== Cờ bay trên công trình =====
     Ảnh công trình đã được tách cờ ra lớp riêng (<key>_fl.webp, cùng toạ độ ảnh chính; vị trí/loại cờ ở WMR.PLACE_FLAGS, wm-flags-data.js).
     Cờ đuôi nheo ('pen', cột bên trái): cắt thành dải đứng, dải càng xa cột càng lượn lên-xuống.
     Cờ treo ('ban', treo từ xà ngang): cắt thành dải ngang, dải càng thấp càng đung đưa sang hai bên. Biên độ nhỏ cho "bay nhẹ nhẹ". */
  FX.flagsOn = true; FX.flagSpeed = 1;
  FX.drawPlaceFlags = function (c, pf, im, x0, y0, w, now, anim) {
    if (!pf || !im || !FX.flagsOn) return; var k = w / pf.w, f = pf.f, i, j, n, sp = FX.flagSpeed;
    if (!anim) { c.drawImage(im, x0, y0, im.naturalWidth * k, im.naturalHeight * k); return; }
    var t = (now || 0) * .001 * sp;
    for (i = 0; i < f.length; i++) {
      var b = f[i], ph = b.x * .013 + b.y * .007, pad;
      if (b.t === 'pen') {
        pad = b.h * .35; n = Math.max(6, Math.min(26, Math.round(b.w * k / 3)));
        for (j = 0; j < n; j++) {
          var u = (j + .5) / n, sw = b.w / n, sx = b.x + sw * j, amp = b.h * .15 * (.2 + .8 * u), ph2 = t * 5.2 - u * 4.4 + ph;
          var dy = amp * Math.sin(ph2), dx = -b.w * .06 * u * (.5 + .5 * Math.sin(ph2 + 1.3));
          c.drawImage(im, sx, b.y - pad, sw + .6, b.h + pad * 2, x0 + (sx + dx) * k, y0 + (b.y - pad + dy) * k, (sw + .6) * k + .6, (b.h + pad * 2) * k);
        }
      } else {
        pad = b.w * .4; n = Math.max(6, Math.min(34, Math.round(b.h * k / 3)));
        for (j = 0; j < n; j++) {
          var v = (j + .5) / n, sh = b.h / n, sy = b.y + sh * j, ph3 = t * 2.9 - v * 2.6 + ph, dx2 = b.w * .12 * v * (.35 + .65 * v) * Math.sin(ph3), dy2 = -b.h * .012 * v * (1 + Math.sin(ph3 * 2));
          c.drawImage(im, b.x - pad, sy, b.w + pad * 2, sh + .6, x0 + (b.x - pad + dx2) * k, y0 + (sy + dy2) * k, (b.w + pad * 2) * k, sh * k + .6);
        }
      }
    }
  };
  /* Cờ quốc gia (icon riêng từng nước, assets/worldmap/kit/flag_c<id>.webp): treo cạnh nhãn địa điểm, đung đưa nhẹ.
     (x,y) = góc trên-trái, (w,h) = cỡ vẽ; anim=false thì vẽ tĩnh. */
  FX.drawIconFlag = function (c, im, x, y, w, h, now, anim) {
    if (!im) return; if (!anim || !FX.flagsOn) { c.drawImage(im, x, y, w, h); return; }
    var n = Math.max(6, Math.min(24, Math.round(h / 2.5))), t = (now || 0) * .001 * FX.flagSpeed, j, ph = x * .013 + y * .007;
    for (j = 0; j < n; j++) { var v = (j + .5) / n, sh = im.naturalHeight / n, dx = w * .13 * v * (.35 + .65 * v) * Math.sin(t * 2.9 - v * 2.6 + ph); c.drawImage(im, 0, sh * j, im.naturalWidth, sh + .5, x + dx, y + h / n * j, w, h / n + .6); }
  };
  FX.drawBirds = function (c, v, now) {
    var lv = FX.birdLevel | 0; if (!FX.on || !FX.birds || lv < 1 || v.z < .25) return; var S = atlas('birds'); if (!S) return;
    var t = now / 1000, F = S.a.frames, fw = S.a.fw, fh = S.a.fh, z = v.z, n = lv >= 2 ? FLOCKS.length : 1, cw = v.cw, ch = v.ch;
    c.save();
    for (var i = 0; i < n; i++) {
      var f = fl[i] || (fl[i] = { live: false, next: t + 1.2 + i * 4 });
      if (!f.live) { if (t < f.next) continue; spawn(f, i, v, t); }
      var dur = f.len / f.spd, u = (t - f.t0) / dur;
      if (u >= f.legs) { f.live = false; f.next = t + rnd(6, 16); continue; }
      var leg = Math.floor(u), p = u - leg, fwd = !(leg & 1); if (!fwd) p = 1 - p;
      var wob = Math.sin(t * .6 + f.ph) * 7 + Math.sin(t * .23 + f.ph * 2) * 12,       /* lắc nhẹ theo phương vuông góc đường bay (px thế giới) */
        ux = (f.bx - f.ax) / f.len, uy = (f.by - f.ay) / f.len, X = f.ax + (f.bx - f.ax) * p - uy * wob, Y = f.ay + (f.by - f.ay) * p + ux * wob,
        sx = cw / 2 + (X - v.camx) * z, sy = ch / 2 + (Y - v.camy) * z, w = FLOCKS[i][0] * z, h = w * fh / fw;
      /* lạc quá xa tầm nhìn (người chơi dịch chuyển/kéo đi chỗ khác) -> thu hồi, lát sau sinh lại gần chỗ đang nhìn */
      if (Math.abs(sx - cw / 2) > cw * 2.2 + 600 || Math.abs(sy - ch / 2) > ch * 2.2 + 600) { f.live = false; f.next = t + 1.5; continue; }
      if (sx < -w || sx > cw + w || sy < -h || sy > ch + h) continue;
      var right = (fwd ? f.bx - f.ax : f.ax - f.bx) > 0, al = Math.min(1, p / .05, (1 - p) / .05) * .9, fr = F[Math.floor(t * FLOCKS[i][3] + i * 3) % F.length];
      c.globalAlpha = Math.max(0, al); c.translate(sx, sy); if (right) c.scale(-1, 1);   /* ảnh gốc bay sang trái */
      c.drawImage(S.im, fr[0], fr[1], fr[2], fr[3], -w / 2, -h / 2, w, h);
      if (right) c.scale(-1, 1); c.translate(-sx, -sy);
    }
    c.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
