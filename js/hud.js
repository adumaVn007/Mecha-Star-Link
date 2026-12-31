/* HUD helper: vòng HP/LL quanh chân dung + số biến động Linh Thạch ở header.
   Không đụng logic game: chỉ đọc DOM (#bHp, #bLl, #cur) và window.__vg.ST. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };

  /* ----- vòng HP (ngoài) / LL (trong): lấy % từ width của thanh ngang cũ ----- */
  function pct(el) { var w = el && el.style && el.style.width; var n = parseFloat(w); return isNaN(n) ? 100 : Math.max(0, Math.min(100, n)); }
  function ring() {
    var r = $('#ring'); if (!r) return;
    r.style.setProperty('--hp', pct($('#bHp')));
    r.style.setProperty('--ll', pct($('#bLl')));
  }

  /* ----- số biến động Linh Thạch (+/−), tự mờ sau 9 giây ----- */
  var KEYS = ['thuong', 'trung', 'cao', 'sieu'], TTL = 9000, prev = null, dl = {};
  function stones() { try { return window.__vg && window.__vg.ST && window.__vg.ST.stones || null; } catch (e) { return null; } }
  function nf(n) { return n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : String(n); }
  function paint() {
    var cur = $('#cur'); if (!cur) return;
    Array.prototype.forEach.call(cur.children, function (d, i) {
      var old = d.querySelector('.dl'); if (old) old.remove();
      var x = dl[KEYS[i]];
      if (x && x.v && Date.now() - x.t < TTL) {
        var e = document.createElement('i');
        e.className = 'dl ' + (x.v > 0 ? 'up' : 'dn');
        e.textContent = (x.v > 0 ? '+' : '−') + nf(Math.abs(x.v));
        d.appendChild(e);
      }
    });
  }
  function diff() {
    var s = stones();
    if (s) {
      if (prev) KEYS.forEach(function (k) {
        var d = (s[k] | 0) - (prev[k] | 0);
        if (d) { var o = dl[k], fresh = o && Date.now() - o.t < TTL; dl[k] = { v: (fresh ? o.v : 0) + d, t: Date.now() }; setTimeout(paint, TTL + 80); }
      });
      prev = {}; KEYS.forEach(function (k) { prev[k] = s[k] | 0; });
    }
    paint();
  }

  /* số ngày trong orb rồng: lấy từ pill ngày (đã có sẵn) */
  function orb() {
    var p = $('#pDay'), n = $('#orbN'); if (!p || !n) return;
    var m = /(\d+)/.exec(p.textContent || ''); n.textContent = m ? m[1] : '';
    var o = $('#orb'); if (o) o.setAttribute('title', p.textContent || '');
  }


  /* ----- Bình linh khí (orb giữa thanh dưới): nước dâng theo % KN, đủ 100% thì hiện xoáy.
     Đọc % từ #bXp (thanh KN có sẵn). Lớp ảnh: assets/ui/hud/orb/{glass,water,highlight,frame,vortex}.webp
     Gọi HUD.orbLevel(50) để ép mức nước (test); HUD.orbLevel() để trả về đọc từ KN. ----- */
  var ORB = { bw: 404, bh: 349, cx: 199, cy: 176, rc: 143, ri: 139, x0: 55, w0: 288, hw: 346, ysS: 16.5,
    Y: [[0, 323], [10, 253.5], [20, 227.8], [30, 201.4], [40, 178.6], [50, 162.5]] };
  function orbSurf(p) {
    var Y = ORB.Y, i;
    if (p >= 50) return 162.5 + (ORB.cy - ORB.ri * 0.93 - 162.5) * (Math.min(p, 99) - 50) / 49;
    for (i = 1; i < Y.length; i++) if (p <= Y[i][0]) return Y[i - 1][1] + (Y[i][1] - Y[i - 1][1]) * (p - Y[i - 1][0]) / (Y[i][0] - Y[i - 1][0]);
    return Y[Y.length - 1][1];
  }
  function orbInit() {
    var host = $('#orb'), cv = $('#orbCv'); if (!host || !cv || !cv.getContext) return;
    var base = 'assets/ui/hud/orb/', names = ['glass', 'water', 'highlight', 'frame', 'vortex'], im = {}, left = names.length, ctx = cv.getContext('2d');
    var mk = function () { var c = document.createElement('canvas'); c.width = ORB.bw; c.height = ORB.bh; return c; };
    var WC = mk(), wc = WC.getContext('2d'), VC = mk(), vc = VC.getContext('2d');
    var lvl = 0, vA = 0, force = null, last = 0, S = 6, nS = Math.ceil(ORB.w0 / S), T0 = Date.now();
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    var sm = function (f) { return f * f * (3 - 2 * f); };
    /* nước = 2 khung sóng trộn mượt (cộng premult, không bị trong suốt) + sóng sin dịch từng dải dọc 6px => chạy mượt như video
       (cầu chỉ hiện rộng 90–150px nên 6px ở ảnh gốc ≈ 2px trên màn hình; dải 3px trông y hệt mà tốn gấp đôi lượt vẽ) */
    function strips(fi, alpha, op, top, t) {
      wc.globalAlpha = alpha; wc.globalCompositeOperation = op;
      for (var k = 0; k < nS; k++) {
        var sx = k * S, w = Math.min(S, ORB.w0 - sx), x = ORB.x0 + sx;
        var dy = 3.2 * Math.sin(6.2832 * (x / 190 - t / 3.4)) + 1.7 * Math.sin(6.2832 * (x / 97 + t / 2.2)) + 1.2 * Math.sin(t * 2.4);
        wc.drawImage(im.water, fi * ORB.w0 + sx, 0, w, ORB.hw, x, top + dy, w, ORB.hw);
      }
    }
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden || now - last < 22 || (window.__vg && window.__vg.covered)) return; last = now;   /* có bảng che → cầu linh khí nghỉ theo bản đồ */
      var t = calm ? 0 : (Date.now() - T0) / 1000, tgt = force != null ? force : pct($('#bXp'));
      var d = tgt - lvl; if (Math.abs(d) > 0.02) lvl += calm ? d : d * 0.06 + Math.sign(d) * 0.02; else lvl = tgt;
      var vt = tgt >= 99.95 ? 1 : 0; vA += (vt - vA) * 0.07; if (Math.abs(vt - vA) < 0.01) vA = vt;
      ctx.clearRect(0, 0, ORB.bw, ORB.bh); ctx.drawImage(im.glass, 0, 0);
      if (lvl > 0.4 && vA < 0.99) {
        var u = t / 1.15, i = Math.floor(u), s = sm(u - i), top = orbSurf(lvl) - ORB.ysS;
        wc.setTransform(1, 0, 0, 1, 0, 0); wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1; wc.clearRect(0, 0, ORB.bw, ORB.bh);
        strips(i % 4, 1 - s, 'source-over', top, t); strips((i + 1) % 4, s, 'lighter', top, t);
        wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1;
        ctx.save(); ctx.globalAlpha = 1 - vA; ctx.beginPath(); ctx.arc(ORB.cx, ORB.cy, ORB.rc, 0, 6.2832); ctx.clip(); ctx.drawImage(WC, 0, 0); ctx.restore();
      }
      if (vA > 0.01) {
        var uv = t / 0.9, iv = Math.floor(uv), sv = sm(uv - iv);
        vc.setTransform(1, 0, 0, 1, 0, 0); vc.globalCompositeOperation = 'source-over'; vc.globalAlpha = 1; vc.clearRect(0, 0, ORB.bw, ORB.bh);
        vc.translate(ORB.cx, ORB.cy); vc.rotate(t * 0.24); vc.translate(-ORB.cx, -ORB.cy);
        vc.globalAlpha = 1 - sv; vc.drawImage(im.vortex, (iv % 4) * ORB.bw, 0, ORB.bw, ORB.bh, 0, 0, ORB.bw, ORB.bh);
        vc.globalCompositeOperation = 'lighter'; vc.globalAlpha = sv; vc.drawImage(im.vortex, ((iv + 1) % 4) * ORB.bw, 0, ORB.bw, ORB.bh, 0, 0, ORB.bw, ORB.bh);
        vc.setTransform(1, 0, 0, 1, 0, 0); vc.globalCompositeOperation = 'source-over'; vc.globalAlpha = 1;
        ctx.save(); ctx.globalAlpha = vA; ctx.beginPath(); ctx.arc(ORB.cx, ORB.cy, ORB.rc, 0, 6.2832); ctx.clip(); ctx.drawImage(VC, 0, 0); ctx.restore();
      }
      ctx.drawImage(im.highlight, 0, 0); ctx.drawImage(im.frame, 0, 0);
      var p = $('#pDay'), tt = (p && p.textContent || '') + ' · Linh khí ' + Math.round(tgt) + '%';
      if (host.getAttribute('title') !== tt) host.setAttribute('title', tt);
    }
    names.forEach(function (n) {
      var i = new Image(); i.onload = function () { im[n] = i; if (--left === 0) { host.classList.add('ready'); requestAnimationFrame(frame); } };
      i.src = base + n + '.webp';
    });
    window.HUD.orbLevel = function (v) { force = (v == null) ? null : Math.max(0, Math.min(100, +v)); };
  }

  /* ô tròn khu vực: tên khu vực + ngày/mùa (lấy từ #pZone / #pDay có sẵn của game, hai pill này được ẩn khỏi header).
     Muốn tên khu vực theo vị trí người chơi: gán window.HUD.area = () => 'tên khu vực'. */
  window.HUD = window.HUD || {};
  /* mặc định: đứng trong thành -> tên thành; không thì tên quốc gia của ô; không thuộc quốc gia -> "Vân Giáp" (index.html cung cấp __vg.area) */
  /* Đổi màu linh thạch bằng code: HUD.stoneFilter('cao', 'hue-rotate(170deg) saturate(2)'); không truyền giá trị = về mặc định (trong hud.css) */
  window.HUD.stoneFilter = function (k, f) {
    var v = '--lt-' + k, r = document.documentElement.style;
    if (f == null || f === '') r.removeProperty(v); else r.setProperty(v, f);
  };
  /* Linh thạch rớt sau khi hạ quái: bật ra, xoay 6 frame, rồi bay lên ô tiền tệ tương ứng.
     HUD.drop({thuong:5, trung:1, cao:0}); từ trang khác có thể đẩy vào window.HUD_Q để chạy khi trang nạp xong. */
  window.HUD.drop = function (st) {
    if (!st) return;
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    var vw = innerWidth, vh = innerHeight, ox = vw / 2, oy = vh * 0.56, delay = 0;
    ['thuong', 'trung', 'cao', 'sieu'].forEach(function (k) {
      var n = +st[k] | 0; if (n <= 0) return;
      var slot = document.querySelector('#cur [data-k="' + k + '"]'), tgt = slot && slot.querySelector('.lt');
      var cnt = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(n) / 2)));
      var land = function () { if (!slot) return; slot.classList.add('got'); var ic = slot.querySelector('.lt'); if (ic) ic.classList.add('spin');
        setTimeout(function () { slot.classList.remove('got'); if (ic) ic.classList.remove('spin'); }, 700); };
      if (calm || !tgt || !tgt.animate) { setTimeout(land, delay); delay += 120; return; }
      for (var i = 0; i < cnt; i++) (function (i, d0) {
        setTimeout(function () {
          var e = document.createElement('i'); e.className = 'ltd'; e.dataset.k = k; e.style.setProperty('--sh', '30px');
          document.body.appendChild(e);
          var w = e.getBoundingClientRect().width || 18, t = tgt.getBoundingClientRect();
          var ang = -Math.PI / 2 + (Math.random() - .5) * 2.2, dist = 40 + Math.random() * 55;
          var px = ox + Math.cos(ang) * dist - w / 2, py = oy + Math.sin(ang) * dist * .8 - 15, gy = py + 38 + Math.random() * 14;
          var tx = t.left + t.width / 2 - w / 2, ty = t.top + t.height / 2 - 15;
          var a1 = e.animate([
            { transform: 'translate(' + (ox - w / 2) + 'px,' + (oy - 15) + 'px) scale(.4)', opacity: 0 },
            { transform: 'translate(' + px + 'px,' + py + 'px) scale(1.15)', opacity: 1, offset: .45 },
            { transform: 'translate(' + px + 'px,' + gy + 'px) scale(1)', opacity: 1 }
          ], { duration: 560, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
          a1.onfinish = function () {
            setTimeout(function () {
              var a2 = e.animate([
                { transform: 'translate(' + px + 'px,' + gy + 'px) scale(1)', opacity: 1 },
                { transform: 'translate(' + tx + 'px,' + ty + 'px) scale(.55)', opacity: .9 }
              ], { duration: 520 + i * 40, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
              a2.onfinish = function () { e.remove(); if (i === cnt - 1) land(); };
            }, 280 + i * 60);
          };
        }, d0);
      })(i, delay + i * 90);
      delay += 220;
    });
  };
  if (typeof window.HUD.area !== 'function') window.HUD.area = function () { return window.__vg && window.__vg.area ? window.__vg.area() : ''; };
  function labels() {
    var d = $('#pDay'), z = $('#pZone'), md = $('#mmDay'), ma = $('#mmArea');
    if (d && md) {
      var t = (d.textContent || '').trim();
      if (md.getAttribute('data-t') !== t) {
        md.setAttribute('data-t', t);
        md.innerHTML = '<span class="f"></span><span class="s"></span>';
        md.firstChild.textContent = t;
        md.lastChild.textContent = t.replace('Mùa ', '');
      }
      md.style.display = t ? '' : 'none';
    }
    if (z && ma) {
      var n = ''; try { n = typeof window.HUD.area === 'function' ? window.HUD.area() : ''; } catch (e) {}
      n = (n || (z.textContent || '')).replace(/^Thế giới\s+/i, '').trim();
      if (ma.textContent !== n) { ma.textContent = n; var m = $('#mm'); if (m) m.setAttribute('title', n + (d ? ' · ' + d.textContent : '')); }
    }
  }

  function init() {
    var cur = $('#cur');
    if (cur) new MutationObserver(diff).observe(cur, { childList: true });
    ['#bHp', '#bLl'].forEach(function (id) {
      var el = $(id); if (el) new MutationObserver(ring).observe(el, { attributes: true, attributeFilter: ['style'] });
    });
    var pd = $('#pDay'); if (pd) new MutationObserver(function () { orb(); labels(); }).observe(pd, { childList: true, characterData: true, subtree: true });
    var pz = $('#pZone'); if (pz) new MutationObserver(labels).observe(pz, { childList: true, characterData: true, subtree: true });
    ring(); diff(); orb(); labels(); setInterval(labels, 1000); orbInit();
    if (window.HUD_Q) { var q = window.HUD_Q.splice(0); setTimeout(function () { q.forEach(window.HUD.drop); }, 700); }
    window.HUD_Q = { push: window.HUD.drop };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
