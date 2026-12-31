/* wm-textures.js — bảng màu Art Bible + texture procedural dự phòng (khi chưa có ảnh thật).
   Mỗi texture là 512×512 TILEABLE, phủ đúng 8×8 ô (WMR.TEX_CELLS) theo toạ độ thế giới (top-down).
   Bảng 4 tông / địa hình: [bóng, nền, sáng, nhấn] — lấy từ Art Bible "MSL — Art Bible Worldmap". */
(function (g) {
  'use strict';
  var WMR = g.WMR = g.WMR || {};
  WMR.TEX_CELLS = 8; WMR.TEX_SIZE = 512;

  WMR.PALETTE = {
    grass: ['#3F5E45', '#6A8A5C', '#A3B581', '#D9C97A'], forest: ['#24382E', '#3E5A44', '#6E8A62', '#9DB07A'],
    water: ['#1F3A4A', '#3D6878', '#79A3A8', '#CFE3DE'], rock: ['#3E4042', '#6E6E68', '#A8A59A', '#D8D2C0'],
    sand: ['#7A6644', '#B49B6C', '#DCC9A0', '#F0E4C4'], snow: ['#8FA3B0', '#C9D6DC', '#EEF2F2', '#FFFFFF'],
    swamp: ['#2D3A30', '#4F5E46', '#7C8660', '#A8A070'], road: ['#5E4E38', '#8E7A58', '#BCA77E', '#DCCBA2'],
    ruin: ['#4A4238', '#7E7262', '#B0A48A', '#8A9A6A'], herb: ['#2F5048', '#4E806A', '#88C4A8', '#E8D27A'],
    wall: ['#2E3440', '#56606E', '#8A94A0', '#B07A5A'],
    'grass@1': ['#3E5650', '#5E7E74', '#93AFA6', '#C9D6DC'], 'rock@1': ['#3E4650', '#6C7A86', '#A3B0BA', '#D8E0E6'],
    'grass@2': ['#5C5A38', '#8A8A5A', '#BDB984', '#E0CC7A'], 'rock@2': ['#6A5A40', '#A08A62', '#CDB990', '#EADBB4'],
    'grass@3': ['#54442E', '#7E6A4A', '#AE9670', '#C8805A'], 'rock@3': ['#4A2C24', '#7A4A3A', '#A8705A', '#D89A6A']
  };
  /* ưu tiên khi hai địa hình giáp nhau: số lớn thắng (đá, tường lấn ra; nước lùi vào) */
  WMR.BIAS = { water: -.10, swamp: -.04, sand: -.02, grass: 0, herb: .02, forest: .04, snow: .05, ruin: .06, road: .08, rock: .10, wall: .10 };
  /* biến thể theo quốc gia */
  WMR.VARIANT_BASES = ['grass', 'rock'];

  function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  WMR.hex = hex;
  function h2(x, y, s) { var h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  function pnoise(x, y, P, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var x0 = ((xi % P) + P) % P, x1 = (x0 + 1) % P, y0 = ((yi % P) + P) % P, y1 = (y0 + 1) % P;
    var a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(u, v, P, oct, s) { var t = 0, a = .5, f = 1, n = 0; for (var o = 0; o < oct; o++) { t += a * pnoise(u * P * f, v * P * f, P * f, s + o * 17); n += a; a *= .5; f *= 2; } return t / n; }
  /* Worley tuần hoàn: trả [F1, F2, id] */
  function worley(u, v, K, s) {
    var x = u * K, y = v * K, xi = Math.floor(x), yi = Math.floor(y), f1 = 9, f2 = 9, id = 0;
    for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) {
      var cx = xi + i, cy = yi + j, wx = ((cx % K) + K) % K, wy = ((cy % K) + K) % K;
      var px = cx + h2(wx, wy, s) * .8 + .1, py = cy + h2(wx, wy, s + 5) * .8 + .1, d = Math.hypot(x - px, y - py);
      if (d < f1) { f2 = f1; f1 = d; id = h2(wx, wy, s + 9); } else if (d < f2) f2 = d;
    }
    return [f1, f2, id];
  }
  var sm = function (a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  var mix = function (a, b, t) { return a + (b - a) * t; };

  /* "Cọ vẽ": mỗi địa hình = hàm trả [t∈0..1 (bóng→sáng), accent∈0..1] tại (u,v) ∈ [0,1) */
  var SPEC = {
    grass: function (u, v, s) { var t = fbm(u, v, 6, 4, s) * .75 + fbm(u, v * 4, 3, 2, s + 40) * .25; return [t, sm(.78, .9, fbm(u, v, 14, 2, s + 90)) * .8]; },
    forest: function (u, v, s) { var w = worley(u, v, 7, s), t = .45 * fbm(u, v, 5, 3, s) + .55 * (1 - Math.min(1, w[0] * 1.15)); return [t * .85, sm(.82, .95, fbm(u, v, 10, 2, s + 90)) * .6]; },
    water: function (u, v, s) { var q = fbm(u * 1, v * 1, 4, 3, s), r = Math.abs(Math.sin((u * 5 + q * 1.4) * Math.PI * 2)) * .5 + fbm(u, v * 3, 5, 2, s + 9) * .5; return [r * .8 + q * .2, sm(.88, .97, r) ]; },
    rock: function (u, v, s) { var n = fbm(u, v, 5, 4, s), r = 1 - Math.abs(2 * fbm(u, v, 6, 3, s + 7) - 1), t = n * .55 + r * .5; return [t, sm(.8, .95, r) * .5]; },
    sand: function (u, v, s) { var n = fbm(u, v, 4, 3, s), rp = Math.sin((u + v + n * .35) * Math.PI * 2 * 5) * .5 + .5; return [n * .7 + rp * .22, sm(.8, .95, fbm(u, v, 12, 2, s + 9)) * .5]; },
    snow: function (u, v, s) { var n = fbm(u, v, 4, 3, s); return [.55 + n * .4, sm(.8, .92, fbm(u, v, 10, 2, s + 5)) * .9]; },
    swamp: function (u, v, s) { var n = fbm(u, v, 5, 4, s), pool = sm(.5, .36, n); return [n * .7 - pool * .35 + .12, sm(.72, .85, fbm(u, v, 9, 2, s + 3)) * .7]; },
    road: function (u, v, s) { var w = worley(u, v, 9, s), mor = sm(.0, .09, w[1] - w[0]), t = .35 + w[2] * .45; return [t * mor + .08 * (1 - mor), sm(.9, .98, w[2]) * .5]; },
    ruin: function (u, v, s) { var row = Math.floor(v * 5), off = (row % 2) * .5, uu = (u * 4 + off) % 1, vv = (v * 5) % 1, ed = Math.min(uu, 1 - uu, vv, 1 - vv), mor = sm(.0, .06, ed), id = h2(Math.floor(u * 4 + off) & 3, row, s), cr = 1 - Math.abs(2 * fbm(u, v, 7, 3, s + 7) - 1); return [(.3 + id * .5 + cr * .15) * mor + .05, sm(.7, .85, fbm(u, v, 9, 3, s + 5)) * .8]; },
    herb: function (u, v, s) { var t = fbm(u, v, 6, 4, s) * .8 + .1, w = worley(u, v, 11, s + 3); return [t, sm(.16, .1, w[0]) * .95]; },
    wall: function (u, v, s) { var row = Math.floor(v * 8), off = (row % 2) * .5, uu = (u * 5 + off) % 1, vv = (v * 8) % 1, ed = Math.min(uu, 1 - uu, vv, 1 - vv), mor = sm(.0, .07, ed), id = h2(Math.floor(u * 5 + off) % 5, row, s); return [(.35 + id * .4 + fbm(u, v, 8, 2, s + 1) * .15) * mor + .04, sm(.9, .98, id) * .5]; }
  };

  /* Họa tiết luôn ra y hệt nhau, mà mỗi lần về bản đồ phải tính lại 13 tấm (máy yếu khựng gần 1 giây) → nhớ trong phiên chơi (sessionStorage, ~1,4 MB).
     Khóa nhớ gồm mã của hàm vẽ + bảng màu: sửa công thức hay màu là tự tính lại. Bộ nhớ đầy hoặc bị chặn → tính như cũ. */
  var TK = 'vg_tex:';
  function codeOf(str) { var h = 5381; for (var i = 0; i < str.length; i++) h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); }
  function recall(k, d) {
    try { var s = g.sessionStorage.getItem(k); if (!s || s.length !== d.length / 4 * 3) return false; for (var i = 0, j = 0; i < d.length; i += 4) { d[i] = s.charCodeAt(j++); d[i + 1] = s.charCodeAt(j++); d[i + 2] = s.charCodeAt(j++); d[i + 3] = 255; } return true; } catch (e) { return false; }
  }
  function remember(k, d) {
    try { var a = [], b = new Uint8Array(3072), n = 0; for (var i = 0; i < d.length; i += 4) { b[n++] = d[i]; b[n++] = d[i + 1]; b[n++] = d[i + 2]; if (n === 3072) { a.push(String.fromCharCode.apply(null, b)); n = 0; } } if (n) a.push(String.fromCharCode.apply(null, b.subarray(0, n))); g.sessionStorage.setItem(k, a.join('')); } catch (e) {}
  }

  /* sinh canvas size×size tileable từ bảng màu; key kiểu 'grass' hoặc 'grass@1' */
  WMR.procTexture = function (key, size) {
    size = size || 256;
    var base = key.split('@')[0], spec = SPEC[base] || SPEC.grass, pal = (WMR.PALETTE[key] || WMR.PALETTE[base]).map(hex), seed = 1000 + (Object.keys(SPEC).indexOf(base) + 1) * 131;
    var cv = document.createElement('canvas'); cv.width = cv.height = size; var cx = cv.getContext('2d'), im = cx.createImageData(size, size), d = im.data, x, y, i = 0;
    var mk = TK + key + ':' + size + ':' + codeOf([spec, fbm, pnoise, worley, h2, sm, mix, WMR.procTexture, pal, seed].join('|'));
    if (recall(mk, d)) { cx.putImageData(im, 0, 0); return cv; }
    for (y = 0; y < size; y++) for (x = 0; x < size; x++, i += 4) {
      var u = x / size, v = y / size, r = spec(u, v, seed), t = Math.max(0, Math.min(1, r[0]));
      /* tô theo 3 tông có hơi "bệt" như gouache: nội suy mềm giữa bóng-nền-sáng, rồi ép nhẹ về bậc */
      var q = t < .5 ? sm(0, .5, t) : 1 + sm(.5, 1, t), qb = Math.round(q * 2) / 2 * 1, qq = mix(q, Math.round(q * 3) / 3 * 1.0, .35);
      var a, b, k; if (qq < 1) { a = pal[0]; b = pal[1]; k = qq; } else { a = pal[1]; b = pal[2]; k = qq - 1; }
      var gr = (h2(x, y, seed + 3) - .5) * 8, ac = r[1] * .75;
      for (var c = 0; c < 3; c++) { var col = mix(a[c], b[c], k); col = mix(col, pal[3][c], ac); d[i + c] = Math.max(0, Math.min(255, col + gr)); }
      d[i + 3] = 255;
    }
    remember(mk, d);
    cx.putImageData(im, 0, 0); return cv;
  };
  WMR.hasProc = function (base) { return !!SPEC[base]; };
})(typeof window != 'undefined' ? window : globalThis);
