/* wm-panels.js — các bảng của Studio: Palette · Outliner · Details · Content Browser · Undo History · Map Check · Log. */
(function (g) {
  'use strict';
  var S = g.WMS, st = S.st, $ = S.$, $$ = S.$$, esc = S.esc, WM = g.WM, WMT = g.WMT, WMK = g.WMK, WMR = g.WMR, VG = g.VG || {}, P = S.panels;
  var hms = function (t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); };
  var KGLYPH = {}; WM.KINDS.forEach(function (k) { KGLYPH[k.k] = k.glyph; });
  var thumbCache = {};

  /* ---------- thumbnail ---------- */
  function terrThumb(c, key) {
    var x = c.getContext('2d'), src = st.ground && st.ground.layerCanvas(key);
    if (!src) { var k = 'p:' + key; src = thumbCache[k] || (thumbCache[k] = (g.WMR.hasProc(key.split('@')[0]) ? g.WMR.procTexture(key, 64) : null)); }
    x.clearRect(0, 0, c.width, c.height);
    if (src) { x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); } else { x.fillStyle = (g.WMR.PALETTE[key] || ['#000', '#777'])[1]; x.fillRect(0, 0, c.width, c.height); }
  }
  function spriteThumb(c, kind, key) {
    var x = c.getContext('2d'), A = VG.art; x.clearRect(0, 0, c.width, c.height); var a = st.assets[kind + '_' + key] || g.WMR.kitAsset(kind + '_' + key), im = a && a.src ? S.getImg(a.src) : null;
    if (im) { var s = Math.min(c.width / im.naturalWidth, c.height / im.naturalHeight); x.drawImage(im, (c.width - im.naturalWidth * s) / 2, c.height - im.naturalHeight * s, im.naturalWidth * s, im.naturalHeight * s); return true; }
    if (kind === 'd' && A && A.DRAW[key]) { A.DRAW[key](x, c.width / 2, c.height - 6, .85 * c.height / 48); return false; }
    if (kind === 'k' && A && A.KDRAW[key]) { A.KDRAW[key](x, c.width / 2, c.height - 6, .42 * c.height / 48); return false; }
    return false;
  }
  function seamScore(cv) {
    try { var N = cv.width, d = cv.getContext('2d').getImageData(0, 0, N, N).data, e = 0, ni = 0, i, c, y, x; for (y = 0; y < N; y++) { var a = (y * N) * 4, b = (y * N + N - 1) * 4; for (c = 0; c < 3; c++) e += Math.abs(d[a + c] - d[b + c]); } for (x = 0; x < N; x++) { var a2 = x * 4, b2 = ((N - 1) * N + x) * 4; for (c = 0; c < 3; c++) e += Math.abs(d[a2 + c] - d[b2 + c]); } e /= (2 * N * 3);
      for (y = 0; y < N; y += 2) for (x = 0; x < N - 1; x += 2) { var q = (y * N + x) * 4; for (c = 0; c < 3; c++) ni += Math.abs(d[q + c] - d[q + 4 + c]); } ni /= ((N / 2) * (N / 2 - .5) * 3); return e / Math.max(.5, ni); } catch (er) { return null; }
  }

  /* ================= PALETTE ================= */
  P.palette = function () {
    var el = $('#pPalette'), o = st.opt, w = st.world, h = '', L = o.layer;
    var seg = [['terrain', 'Địa hình'], ['owner', 'Quốc gia'], ['deco', 'Icon'], ['place', 'Địa điểm']];
    h += '<div class="seg">' + seg.map(function (s) { return '<button data-seg="' + s[0] + '" class="' + (L === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (L === 'terrain') {
      h += '<div class="grid">' + WM.TERRAIN.map(function (t, i) { return '<div class="card' + (o.terrain === t.k ? ' on' : '') + '" data-terr="' + t.k + '" title="' + esc(t.name + (t.block ? ' — chặn đường' : '') + ' · phím ' + ((i + 1) % 10)) + '"><canvas width="64" height="44" data-tk="' + t.k + '"></canvas><span>' + esc(t.name) + (t.block ? ' ⛔' : '') + '</span></div>'; }).join('') + '</div>';
      h += '<div class="hint">⛔ = ô chặn đường (nước/núi/tường). Phím <kbd>1</kbd>–<kbd>0</kbd> chọn nhanh · Alt+bấm để hút mẫu.</div>';
    } else if (L === 'owner') {
      h += '<div class="chips">' + w.countries.map(function (c) { return '<div class="chip' + (o.country === c.id ? ' on' : '') + '" data-own="' + c.id + '"><i class="sw" style="background:' + c.color + '"></i>' + esc(c.name) + '</div>'; }).join('') + '<div class="chip' + (o.country === 0 ? ' on' : '') + '" data-own="0"><i class="sw" style="background:#555"></i>Vô chủ (xoá)</div></div>';
      if (st.tool === 'country') {
        var cn0 = w.countries.filter(function (q) { return q.id === o.country; })[0], sh0 = cn0 ? WMR.countryShape(cn0) : null;
        h += '<div class="sec">🏴 Vùng quốc gia</div><div class="row2"><div><label class="f">Rộng</label><input type="number" min="4" max="60" id="cW" value="' + (o.cW || 20) + '"></div><div><label class="f">Sâu</label><input type="number" min="4" max="60" id="cH" value="' + (o.cH || 20) + '"></div></div>';
        h += '<label class="f">Nghiêng: <b id="cSkv">' + (o.cSkew > 0 ? 'phải +' + o.cSkew : o.cSkew < 0 ? 'trái ' + o.cSkew : 'thẳng') + '</b> ô (toàn vùng)</label><input type="range" id="cSk" min="-12" max="12" value="' + (o.cSkew || 0) + '"><div class="hint">' + ((o.cW || 20) * (o.cH || 20)) + ' ô · bấm lên bản đồ = điểm mốc (góc trên). ' + (cn0 && cn0.anchor ? 'Hiện: mốc (' + cn0.anchor.x + ',' + cn0.anchor.y + ') · ' + sh0.w + '×' + sh0.h : 'Quốc gia này chưa có vùng.') + '</div>';
      }
      h += '<label class="f"><input type="checkbox" id="oLand"' + (o.landOnly ? ' checked' : '') + '> Chỉ tô đất liền (bỏ qua nước)</label><div class="hint">Viền quốc gia tự vẽ theo màu. Bật “Phủ màu quốc gia” ở menu Hiển thị nếu muốn tô nền.</div>';
    } else if (L === 'deco') {
      var DK = WM.DECOS;
      h += '<label class="f"><input type="checkbox" id="dAuto"' + (o.decoAuto ? ' checked' : '') + '> Tự động theo địa hình (rừng→cây/tùng, núi→đỉnh/đá…)</label><div class="grid" style="' + (o.decoAuto ? 'opacity:.4;pointer-events:none' : '') + '">' + DK.map(function (d) { return '<div class="card' + (o.deco === d.k ? ' on' : '') + '" data-deco="' + d.k + '"><canvas width="64" height="48" data-dk="' + d.k + '"></canvas><span>' + esc(d.name) + '</span></div>'; }).join('') + '</div>';
      h += '<label class="f">Mật độ: <b>' + Math.round(o.density * 100) + '%</b></label><input type="range" id="dDen" min="2" max="100" value="' + Math.round(o.density * 100) + '"><label class="f">Khoảng cách tối thiểu giữa icon: <b>' + o.spacing + ' ô</b></label><input type="range" id="dSp" min="1" max="5" value="' + o.spacing + '"><div class="hint">Kéo = rải · <kbd>Shift</kbd>+kéo = xoá icon (kiểu Unreal Foliage).</div>' + (!o.decoAuto && g.WMR.isBigDeco(o.deco) ? '<label class="f"><input type="checkbox" id="dMR"' + (o.mountRock ? ' checked' : '') + '> Tự tô 3×3 ô Núi đá + dọn icon nhỏ dưới chân núi (để núi chặn đường)</label><div class="hint">Núi lớn rộng 3 ô: tự giãn cách tối thiểu 3 ô. Dãy núi: chọn Núi lớn, mật độ 30–50%, kéo dọc theo sống núi; mỗi ngọn tự chọn dáng + cỡ khác nhau.</div>' : '');
    } else if (st.tool === 'sub') {
      var CB = WMR.CB;
      h += '<div class="sec">🏘️ Ô nhỏ nội thành</div><div class="hint">Mỗi ô worldmap của Kinh đô/Thành trì/Thị trấn/Làng chia 2×2 ô nhỏ. Chọn rồi bấm (hoặc kéo) lên ô nhỏ trong nội thành. Shift = trả về tự sinh · Alt = hút. Đường và lõi cung điện không đổi được.</div>';
      if (CB && CB.ready) {
        var sm = o.subMode || 'b';
        h += '<div class="seg">' + [['b', '🏠 Công trình'], ['x', '🏮 Trang trí']].map(function (m) { return '<button data-submode="' + m[0] + '" class="' + (sm === m[0] ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') + '</div>';
        if (sm === 'b') {
          var g0 = o.subG || CB.bGroups[0].id;
          h += '<div class="chips">' + CB.bGroups.map(function (q) { return '<div class="chip' + (g0 === q.id ? ' on' : '') + '" data-subg="' + q.id + '">' + esc(q.name) + '</div>'; }).join('') + '</div>';
          h += '<div class="grid">' + CB.buildings.filter(function (q) { return q.group === g0; }).map(function (q) { return '<div class="card' + (o.subB === q.id ? ' on' : '') + '" data-subb="' + q.id + '" title="' + esc((q.desc || q.name) + ' · cần: ' + q.needRole) + '"><canvas width="64" height="56" data-sb="' + q.id + '"></canvas><span>' + esc(q.name) + (q.lock ? ' 🔒' : '') + (q.size[0] > 1 ? ' · ' + q.size[0] + '×' + q.size[1] : '') + '</span></div>'; }).join('') + '</div>';
          h += '<div class="sec">Hướng cửa</div><div class="chips">' + [['auto', 'Tự động (quay ra đường)'], ['se', '↘ ĐN'], ['sw', '↙ TN'], ['nw', '↖ TB'], ['ne', '↗ ĐB']].map(function (q) { return '<div class="chip' + ((o.subDir || 'auto') === q[0] ? ' on' : '') + '" data-subdir="' + q[0] + '">' + q[1] + '</div>'; }).join('') + '</div>';
          h += '<label class="f"><input type="checkbox" id="subLock"' + (o.subLock ? ' checked' : '') + '> 🔒 Công trình đặc thù (khoá — clan không xây/đổi được)</label>';
        } else {
          var xg = o.subXG || CB.dGroups[0].id;
          h += '<div class="chips">' + CB.dGroups.map(function (q) { return '<div class="chip' + (xg === q.id ? ' on' : '') + '" data-subxg="' + q.id + '">' + esc(q.name) + '</div>'; }).join('') + '</div>';
          h += '<div class="grid">' + CB.decos.filter(function (q) { return q.group === xg; }).map(function (q) { return '<div class="card' + (o.subDeco === q.id ? ' on' : '') + '" data-subx="' + q.id + '" title="' + esc(q.name + ' · ' + (q.h || 8) + 'px') + '"><canvas width="64" height="56" data-sx="' + q.id + '"></canvas><span>' + esc(q.name) + '</span></div>'; }).join('') + '</div>';
          h += '<div class="hint">Bấm đúng chỗ muốn đặt trong ô nhỏ (tối đa 4/ô). Shift+bấm = xoá cái gần nhất · Alt+bấm = hút. Ô không đặt tay thì tự rải theo seed.</div>';
        }
      } else {
        h += '<div class="chips">' + WMR.SUB_FN.map(function (q) { return '<div class="chip' + ((o.subFn || 'house') === q[0] ? ' on' : '') + '" data-subfn="' + q[0] + '">' + esc(q[1]) + '</div>'; }).join('') + '</div>';
        h += '<label class="f"><input type="checkbox" id="subLock"' + (o.subLock ? ' checked' : '') + '> 🔒 Công trình đặc thù (khoá — clan không xây/đổi được)</label>';
      }
    } else {
      h += '<div class="chips">' + WM.KINDS.map(function (k) { return '<div class="chip' + (o.kind === k.k ? ' on' : '') + '" data-kind="' + k.k + '">' + k.glyph + ' ' + esc(k.name) + '</div>'; }).join('') + '</div>';
      var cdim = WMR.defaultDim(o.kind, o.citySize || 'L');
      if (cdim) {
        h += '<div class="sec">🧱 Cỡ ô đất</div>';
        if (o.kind === 'city') h += '<div class="chips">' + ['L', 'M', 'S'].map(function (k) { return '<div class="chip' + ((o.citySize || 'L') === k ? ' on' : '') + '" data-csize="' + k + '">' + WMR.CITY_SIZE_NAME[k] + '</div>'; }).join('') + '</div>';
        h += '<div class="hint">Cỡ ' + cdim[0] + '×' + cdim[1] + ' = ' + (cdim[0] * cdim[1]) + ' ô — ô bấm là tâm.</div>';
        if (WMR.RING_KINDS[o.kind]) h += '<label class="f"><input type="checkbox" id="pRingOpt"' + ((o.ring == null ? WMR.defaultRing(o.kind, o.citySize || 'L') : o.ring) ? ' checked' : '') + '> Có vành tường 50/50</label><label class="f">Hướng cổng</label><select id="pGateOpt">' + Object.keys(WMR.GATE_SIDES).map(function (k) { return '<option value="' + k + '"' + ((o.gate || 'sw') === k ? ' selected' : '') + '>' + WMR.GATE_SIDES[k] + '</option>'; }).join('') + '</select>';
      }
      h += '<label class="f">Tên hiển thị (nổi trên bản đồ)</label><input type="text" id="pName" value="' + esc(o.placeName) + '" placeholder="VD: Thanh Lam Thành"><div class="hint">Nhập tên rồi bấm đúng ô cần đặt. Không đặt được trên nước/núi/tường.</div>' + (o.kind === 'realm' ? realmForm(o.realmCfg) : '');
    }
    if ((L === 'terrain' && o.terrain === 'wall') || st.tool === 'wallh') {
      var hv = function (v) { return v ? '×' + v.toFixed(1) : 'mặc định chung'; };
      h += '<div class="sec">🧱 Độ cao tường (theo từng đường vẽ)</div><label class="f">' + (o.wallRamp ? 'Đầu đường' : 'Độ cao') + ': <b id="wHv">' + hv(o.wallH) + '</b></label><input type="range" id="wH" min="5" max="60" value="' + Math.round((o.wallH || 1) * 10) + '">';
      if (o.wallRamp) h += '<label class="f">Cuối đường: <b id="wH2v">' + hv(o.wallH2) + '</b></label><input type="range" id="wH2" min="5" max="60" value="' + Math.round((o.wallH2 || 1) * 10) + '">';
      h += '<div class="chips">' + [[0, 'Mặc định'], [.5, 'Thấp ×0.5'], [1, '×1'], [2, 'Cao ×2'], [3, 'Vạn Lý ×3'], [4.5, 'Rất cao ×4.5']].map(function (s) { return '<div class="chip' + ((o.wallH || 0) === s[0] ? ' on' : '') + '" data-wh="' + s[0] + '">' + s[1] + '</div>'; }).join('') + '</div>';
      h += '<label class="f"><input type="checkbox" id="wRamp"' + (o.wallRamp ? ' checked' : '') + '> Dốc: cao dần từ đầu đến cuối đường kéo (dùng với Đường thẳng <kbd>L</kbd> hoặc công cụ Độ cao tường <kbd>H</kbd>)</label>';
      h += '<div class="hint">Vẽ tường bằng Cọ/Đường/Chữ nhật → tường mới có đúng độ cao đang chọn. Muốn sửa tường đã vẽ: công cụ <kbd>H</kbd> (🧱) rồi kéo lên tường. <kbd>Shift</kbd>+kéo = về cao mặc định · <kbd>Alt</kbd>+bấm = hút độ cao. Cao mặc định chung chỉnh ở Xem → Tường thành.</div>';
    }
    if (L === 'terrain' || L === 'owner' || L === 'deco' || st.tool === 'wallh') {
      h += '<div class="sec">Cọ</div><div class="chips">' + [1, 3, 5, 9, 15, 25].map(function (n) { return '<div class="chip' + (o.size === n ? ' on' : '') + '" data-size="' + n + '">' + n + '×' + n + '</div>'; }).join('') + '</div>';
      if (L !== 'deco') h += '<div class="seg">' + [['circle', '● Tròn'], ['square', '■ Vuông'], ['diamond', '◆ Thoi']].map(function (s) { return '<button data-shape="' + s[0] + '" class="' + (o.shape === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div><div class="seg"><button data-fill="1" class="' + (o.rectFill ? 'on' : '') + '">▢ Chữ nhật đặc</button><button data-fill="0" class="' + (!o.rectFill ? 'on' : '') + '">▭ Chỉ viền</button></div>';
      if (L === 'terrain') h += '<label class="f"><input type="checkbox" id="oProt"' + (o.protect ? ' checked' : '') + '> Bảo vệ ô có địa điểm / điểm xuất phát (không phủ nước/núi/tường)</label><label class="f"><input type="checkbox" id="oClean"' + (o.cleanDecos ? ' checked' : '') + '> Tự xoá icon bị chôn khi vẽ nước/tường</label>';
    }
    h += '<div class="sec">Layers</div>' + Object.keys(st.layers).map(function (k) { var Ly = st.layers[k]; return '<div class="tr" data-lay="' + k + '"><span data-eye="' + k + '" style="width:20px;text-align:center" title="Hiện/ẩn">' + (Ly.visible ? '👁' : '🚫') + '</span><span data-lock="' + k + '" style="width:20px;text-align:center" title="Khoá/mở">' + (Ly.locked ? '🔒' : '🔓') + '</span><span>' + esc(Ly.name) + '</span></div>'; }).join('');
    el.innerHTML = h;
    $$('canvas[data-tk]', el).forEach(function (c) { terrThumb(c, c.dataset.tk); }); $$('canvas[data-dk]', el).forEach(function (c) { spriteThumb(c, 'd', c.dataset.dk); }); $$('canvas[data-sb]', el).forEach(function (c) { cbThumb(c, 'b', c.dataset.sb); }); $$('canvas[data-sx]', el).forEach(function (c) { cbThumb(c, 'x', c.dataset.sx); });
    if (L === 'place' && o.kind === 'realm') bindRealm(el, o.realmCfg, function (fn) { fn(); });
    var n = $('#pName', el); if (n) n.oninput = function () { o.placeName = n.value; };
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('#pPalette'); if (!el) return; var o = st.opt, t = e.target, q;
    if ((q = t.closest('[data-seg]'))) { S.setLayer(q.dataset.seg); return; }
    if ((q = t.closest('[data-terr]'))) { o.terrain = q.dataset.terr; o.layer = 'terrain'; if (['brush', 'line', 'rect', 'fill', 'smooth'].indexOf(st.tool) < 0) S.setTool('brush'); P.palette(); return; }
    if ((q = t.closest('[data-own]'))) { o.country = +q.dataset.own; o.layer = 'owner'; if (['brush', 'line', 'rect', 'fill', 'smooth', 'country'].indexOf(st.tool) < 0) S.setTool('brush'); P.palette(); return; }
    if ((q = t.closest('[data-subfn]'))) { o.subFn = q.dataset.subfn; P.palette(); return; }
    if ((q = t.closest('[data-submode]'))) { o.subMode = q.dataset.submode; P.palette(); return; }
    if ((q = t.closest('[data-subg]'))) { o.subG = q.dataset.subg; P.palette(); return; }
    if ((q = t.closest('[data-subxg]'))) { o.subXG = q.dataset.subxg; P.palette(); return; }
    if ((q = t.closest('[data-subdir]'))) { o.subDir = q.dataset.subdir; P.palette(); return; }
    if ((q = t.closest('[data-subb]'))) { var bb = g.WMR.CB.by[q.dataset.subb]; o.subB = bb.id; o.subFn = bb.fn; o.subMode = 'b'; o.subLock = !!bb.lock; P.palette(); return; }
    if ((q = t.closest('[data-subx]'))) { o.subDeco = q.dataset.subx; o.subMode = 'x'; P.palette(); return; }
    if (t.id === 'subLock') { o.subLock = t.checked; return; }
    if ((q = t.closest('[data-deco]'))) { o.deco = q.dataset.deco; S.setTool('deco'); P.palette(); return; }
    if ((q = t.closest('[data-kind]'))) { var n = $('#pName', el); if (n) o.placeName = n.value; o.kind = q.dataset.kind; S.setTool('place'); P.palette(); return; }
    if ((q = t.closest('[data-csize]'))) { o.citySize = q.dataset.csize; P.palette(); S.redraw(); return; }
    if ((q = t.closest('[data-size]'))) { o.size = +q.dataset.size; P.palette(); S.redraw(); return; }
    if ((q = t.closest('[data-shape]'))) { o.shape = q.dataset.shape; P.palette(); S.redraw(); return; }
    if ((q = t.closest('[data-wh]'))) { o.wallH = +q.dataset.wh; P.palette(); return; }
    if ((q = t.closest('[data-fill]'))) { o.rectFill = q.dataset.fill === '1'; P.palette(); return; }
    if ((q = t.closest('[data-eye]'))) { var L = st.layers[q.dataset.eye]; L.visible = !L.visible; S.redraw(); P.palette(); return; }
    if ((q = t.closest('[data-lock]'))) { var L2 = st.layers[q.dataset.lock]; L2.locked = !L2.locked; P.palette(); return; }
  });
  document.addEventListener('change', function (e) {
    var t = e.target, o = st.opt; if (!t.closest('#pPalette')) return;
    if (t.id === 'pRingOpt') { o.ring = t.checked; return; } if (t.id === 'pGateOpt') { o.gate = t.value; return; } if (t.id === 'cW' || t.id === 'cH') { o[t.id] = Math.max(4, Math.min(60, +t.value || 20)); P.palette(); S.redraw(); return; }
    if (t.id === 'dMR') o.mountRock = t.checked; else if (t.id === 'oLand') o.landOnly = t.checked; else if (t.id === 'dAuto') { o.decoAuto = t.checked; P.palette(); } else if (t.id === 'oProt') o.protect = t.checked; else if (t.id === 'oClean') o.cleanDecos = t.checked; else if (t.id === 'wRamp') { o.wallRamp = t.checked; if (t.checked && !o.wallH) o.wallH = 1; P.palette(); }
  });
  document.addEventListener('input', function (e) { var t = e.target, o = st.opt; if (t.id === 'cSk') { o.cSkew = +t.value; var b = document.getElementById('cSkv'); if (b) b.textContent = o.cSkew > 0 ? 'phải +' + o.cSkew : o.cSkew < 0 ? 'trái ' + o.cSkew : 'thẳng'; S.redraw(); return; } if (t.id === 'dDen') { o.density = +t.value / 100; t.previousElementSibling.querySelector('b').textContent = t.value + '%'; } else if (t.id === 'dSp') { o.spacing = +t.value; t.previousElementSibling.querySelector('b').textContent = t.value + ' ô'; } else if (t.id === 'wH') { o.wallH = +t.value / 10; t.previousElementSibling.querySelector('b').textContent = '×' + o.wallH.toFixed(1); t.parentNode.querySelectorAll('.chip[data-wh]').forEach(function (c) { c.classList.remove('on'); }); } else if (t.id === 'wH2') { o.wallH2 = +t.value / 10; t.previousElementSibling.querySelector('b').textContent = '×' + o.wallH2.toFixed(1); } });

  /* ---- Cấu hình bí cảnh (giữ nguyên chức năng bản cũ: danger / biome / rewards.stones) ---- */
  var RSTK = [['thuong', 'Linh thạch thường (sơ cấp)'], ['trung', 'Linh thạch trung cấp'], ['cao', 'Linh thạch cao (thượng phẩm)'], ['sieu', 'Linh thạch siêu cấp']];
  function realmForm(o) {
    var s = (o.rewards && o.rewards.stones) || {};
    return '<div class="hint" style="margin-top:8px"><b>🌀 Cấu hình bí cảnh</b> — để trống / “Theo database” thì lấy từ editSecretReam.html</div><div class="row2"><div><label class="f">Độ khó</label><select data-rf="danger"><option value="0">Theo database</option>' + [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (+o.danger === i ? ' selected' : '') + '>Độ khó ' + i + '</option>'; }).join('') + '</select></div><div><label class="f">Địa hình ngẫu nhiên</label><select data-rf="biome"><option value="">Theo database</option>' + WM.BIOMES.map(function (b) { return '<option value="' + b.k + '"' + (o.biome === b.k ? ' selected' : '') + '>' + b.name + '</option>'; }).join('') + '</select></div></div><label class="f">Thưởng linh thạch khi thắng (tối thiểu – tối đa)</label>' +
      RSTK.map(function (k) { var a = s[k[0]] || ['', '']; return '<div class="row2" style="align-items:center"><div style="font-size:12px">' + k[1] + '</div><div style="display:flex;gap:4px"><input type="number" min="0" placeholder="min" data-rf="st" data-k="' + k[0] + '" data-i="0" value="' + a[0] + '"><input type="number" min="0" placeholder="max" data-rf="st" data-k="' + k[0] + '" data-i="1" value="' + a[1] + '"></div></div>'; }).join('');
  }
  function realmApply(o, el, box) {
    var f = el.dataset.rf;
    if (f === 'danger') { if (+el.value >= 1) o.danger = +el.value; else delete o.danger; } else if (f === 'biome') { if (el.value) o.biome = el.value; else delete o.biome; }
    else if (f === 'st') { var k = el.dataset.k, ins = box.querySelectorAll('[data-rf="st"][data-k="' + k + '"]'), lo = ins[0].value, hi = ins[1].value; o.rewards = o.rewards || {}; var Sx = o.rewards.stones = o.rewards.stones || {}; if (lo === '' && hi === '') delete Sx[k]; else { var a = Math.max(0, Math.round(+lo) || 0), b = Math.max(a, Math.round(+hi) || 0); Sx[k] = [a, b]; } if (!Object.keys(Sx).length) delete o.rewards; }
  }
  function bindRealm(box, o, cb) { $$('[data-rf]', box).forEach(function (e) { e.onchange = function () { cb(function () { realmApply(o, e, box); }); }; }); }

  /* ================= OUTLINER ================= */
  P.outliner = function () {
    var el = $('#pOutliner'), w = st.world, q = ($('#oSearch').value || '').trim().toLowerCase(), h = '';
    var bad = new Set(); if (st.check) st.check.issues.forEach(function (i) { if (i.ref && i.sev !== 'info') bad.add(i.ref); });
    var sel = new Set(st.sel.items.map(function (s) { return s.o; }));
    h += '<div class="tr" data-spawn="1"><span>⚑</span><span>Điểm xuất phát</span><span class="c">' + w.spawn.x + ', ' + w.spawn.y + '</span></div>';
    var cs = w.countries.concat([{ id: 0, name: 'Vô chủ / Tự do', color: '#8da0a8' }]), kinds = WM.KINDS, total = 0;
    cs.forEach(function (c) {
      var list = w.places.filter(function (p) { return (p.country || 0) === c.id && (!q || p.name.toLowerCase().indexOf(q) >= 0 || p.kind.indexOf(q) >= 0 || (p.x + ',' + p.y).indexOf(q) >= 0); }); if (!list.length) return; total += list.length;
      h += '<div class="tr grp"><i class="sw" style="background:' + c.color + '"></i><span>' + esc(c.name) + '</span><span class="c">' + list.length + '</span></div>';
      kinds.forEach(function (k) { var ls = list.filter(function (p) { return p.kind === k.k; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }); if (!ls.length) return;
        if (!q) h += '<div class="tr in1" style="color:var(--mut)"><span>' + k.glyph + '</span><span>' + esc(k.name) + '</span><span class="c">' + ls.length + '</span></div>';
        ls.forEach(function (p) { h += '<div class="tr in2' + (sel.has(p) ? ' on' : '') + '" data-pid="' + esc(p.id) + '" title="' + esc(p.desc || '') + '"><span>' + k.glyph + '</span><span style="overflow:hidden;text-overflow:ellipsis">' + esc(p.name) + '</span>' + (bad.has(p) ? '<i class="dot" title="Có lỗi Map Check"></i>' : '') + '<span class="c">' + p.x + ',' + p.y + '</span></div>'; }); });
    });
    var dc = {}; w.decos.forEach(function (d) { dc[d.t] = (dc[d.t] || 0) + 1; });
    if (!q) { h += '<div class="tr grp"><span>🌲</span><span>Icon trang trí</span><span class="c">' + w.decos.length + '</span></div>' + WM.DECOS.filter(function (d) { return dc[d.k]; }).map(function (d) { return '<div class="tr in1" data-dtype="' + d.k + '" title="Bấm để chọn mọi icon loại này"><span></span><span>' + esc(d.name) + '</span><span class="c">' + dc[d.k] + '</span></div>'; }).join(''); }
    if (q && !total) h += '<div class="hint">Không có kết quả.</div>';
    var sc = el.scrollTop; el.innerHTML = '<div class="tree">' + h + '</div>'; el.scrollTop = sc;
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('#pOutliner'); if (!el) return; var r = e.target.closest('[data-pid]'), w = st.world;
    if (r) { var p = w.places.filter(function (x) { return x.id === r.dataset.pid; })[0]; if (!p) return; if (e.shiftKey || e.ctrlKey) { var ex = st.sel.items.filter(function (s) { return s.o === p; })[0]; if (ex) st.sel.items.splice(st.sel.items.indexOf(ex), 1); else st.sel.items.push({ t: 'place', o: p }); } else st.sel.items = [{ t: 'place', o: p }]; st.sel.tile = null; if (!e.shiftKey && !e.ctrlKey) S.focus(p.x, p.y); S.selChangedAll(); return; }
    var d = e.target.closest('[data-dtype]'); if (d) { st.sel.items = w.decos.filter(function (x) { return x.t === d.dataset.dtype; }).map(function (x) { return { t: 'deco', o: x }; }); st.sel.tile = null; S.selChangedAll(); return; }
    if (e.target.closest('[data-spawn]')) S.focus(w.spawn.x, w.spawn.y);
  });

  /* ================= DETAILS ================= */
  function countryOpts(sel) { return '<option value="0">Vô chủ</option>' + st.world.countries.map(function (c) { return '<option value="' + c.id + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join(''); }
  /* ---- Ô đất: cỡ footprint, vành tường 50/50, cổng ---- */
  function plotForm(p) {
    var R = WMR, f = R.footprint(p), std = R.defaultDim(p.kind, p.size || 'L'), h = '<div class="sec">🧱 Ô đất (footprint)</div>';
    if (!f && !std) return h + '<div class="hint">Loại này là điểm 1 ô, chưa có cỡ riêng.</div>';
    if (!f) return h + '<div class="hint">Địa điểm cũ — chưa có cỡ. Cỡ chuẩn: ' + std[0] + '×' + std[1] + ' ô.</div><div class="chips"><button data-pa="stdsize">Áp cỡ chuẩn ' + std[0] + '×' + std[1] + '</button></div>';
    if (p.kind === 'city') h += '<label class="f">Cỡ thành trì</label><select data-pf="size">' + ['L', 'M', 'S'].map(function (k) { return '<option value="' + k + '"' + ((p.size || 'L') === k ? ' selected' : '') + '>' + R.CITY_SIZE_NAME[k] + '</option>'; }).join('') + '</select>';
    h += '<div class="row2"><div><label class="f">Rộng (ô)</label><input type="number" min="1" max="16" data-pf="w" value="' + f.w + '"></div><div><label class="f">Sâu (ô)</label><input type="number" min="1" max="16" data-pf="h" value="' + f.h + '"></div></div>';
    h += '<div class="hint">' + f.w + '×' + f.h + ' = <b>' + (f.w * f.h) + ' ô</b> · từ (' + f.x0 + ',' + f.y0 + ') đến (' + f.x1 + ',' + f.y1 + ')' + (std && (std[0] !== f.w || std[1] !== f.h) ? ' · cỡ chuẩn là ' + std[0] + '×' + std[1] : '') + '</div>';
    if (f.w >= 3 && f.h >= 3) {
      h += '<label class="chk" style="display:flex;gap:6px;align-items:center;margin:4px 0"><input type="checkbox" data-pf="ring"' + (p.ring ? ' checked' : '') + '> Vành tường (ô ngoài cùng: nửa ngoài tường · nửa trong đất ở)</label>';
      if (p.ring) {
        var rc = R.ringCells(p), nG = rc.filter(function (c) { return c.gate; }).length;
        h += '<label class="f">Hướng cổng</label><select data-pf="gate">' + Object.keys(R.GATE_SIDES).map(function (k) { return '<option value="' + k + '"' + ((p.gate || 'sw') === k ? ' selected' : '') + '>' + R.GATE_SIDES[k] + '</option>'; }).join('') + '</select><div class="hint">Vành: ' + rc.length + ' ô (' + nG + ' ô cổng) · lõi ' + (f.w - 2) + '×' + (f.h - 2) + ' = ' + ((f.w - 2) * (f.h - 2)) + ' ô</div>';
      }
    }
    h += '<div class="hint">Thuê theo <b>cả ô</b>' + (p.kind === 'capital' || p.kind === 'city' ? ' · thành trì chỉ thủ lĩnh / phó thủ lĩnh clan thuê, clan thuê cả thành' : '') + '. Dữ liệu thuê sẽ nối backend sau.</div>';
    return h;
  }
  P.details = function () {
    var el = $('#pDetails'), w = st.world, s = st.sel, h = '';
    var focus = document.activeElement; if (focus && el.contains(focus) && (focus.tagName === 'TEXTAREA' || (focus.tagName === 'INPUT' && focus.type === 'text')) && el._busy) return;
    var pl = s.items.filter(function (i) { return i.t === 'place'; }), dc = s.items.filter(function (i) { return i.t === 'deco'; });
    if (s.items.length === 1 && pl.length === 1) {
      var p = pl[0].o, par = w.places.filter(function (q) { return q !== p && (q.kind === 'capital' || q.kind === 'city') && (!p.country || q.country === p.country); }), tc = WM.TERRAIN[w.tiles[p.y * w.w + p.x]];
      h = '<div class="sec">' + (KGLYPH[p.kind] || '📍') + ' Địa điểm · ' + esc(p.id) + '</div><label class="f">Tên</label><input type="text" data-pf="name" value="' + esc(p.name) + '">' +
        '<div class="row2"><div><label class="f">Loại</label><select data-pf="kind">' + WM.KINDS.map(function (k) { return '<option value="' + k.k + '"' + (k.k === p.kind ? ' selected' : '') + '>' + k.name + '</option>'; }).join('') + '</select></div><div><label class="f">Quốc gia</label><select data-pf="country">' + countryOpts(p.country) + '</select></div></div>' +
        '<div class="row2"><div><label class="f">X</label><input type="number" data-pf="x" value="' + p.x + '"></div><div><label class="f">Y</label><input type="number" data-pf="y" value="' + p.y + '"></div></div><label class="chk" style="display:flex;gap:6px;align-items:center;margin:4px 0"><input type="checkbox" id="pMoveKids"' + (st.opt.moveKids ? ' checked' : '') + '> Dời kèm địa điểm phụ thuộc (' + w.places.filter(function (q) { return q.parent === p.id; }).length + ')</label><div class="hint">Kéo thẳng trên ảnh để dời · chuột phải ô khác → “Dời tới ô này” · ô nước/núi/tường sẽ tự mở thành đường.</div><div class="hint">Ô ' + esc(tc.name) + (tc.block ? ' <b class="bad">⛔ chặn đường</b>' : '') + ' · chủ ô: ' + (w.owner[p.y * w.w + p.x] ? esc(w.countries[w.owner[p.y * w.w + p.x] - 1].name) : 'vô chủ') + '</div>' +
        '<label class="f">Phụ thuộc (thành chủ)</label><select data-pf="parent"><option value="">— Không —</option>' + par.map(function (q) { return '<option value="' + esc(q.id) + '"' + (q.id === p.parent ? ' selected' : '') + '>' + esc(q.name) + '</option>'; }).join('') + '</select>' +
        plotForm(p) +
        '<label class="f">Mô tả</label><textarea data-pf="desc">' + esc(p.desc || '') + '</textarea>' + (p.kind === 'realm' ? realmForm(p) : '') +
        '<div class="sec">Hình riêng</div><div class="row2" style="align-items:center"><div class="hint" style="margin:0">' + (p.img ? (p.img.indexOf('data:') === 0 ? 'Ảnh tải lên (chưa lưu)' : esc(p.img)) : 'Đang dùng hình theo loại') + '</div></div><div class="chips"><button data-pa="img">🖼 Chọn ảnh…</button>' + (p.img ? '<button data-pa="imgx">Gỡ ảnh</button>' : '') + '</div><input type="file" id="fPlaceImg" accept="image/png,image/webp,image/jpeg" style="display:none">' +
        '<div class="chips" style="margin-top:8px"><button data-pa="focus">🎯 Tới</button><button data-pa="spawn">⚑ Xuất phát</button><button class="dng" data-pa="del">Xoá</button></div>';
    } else if (s.items.length > 1) {
      h = '<div class="sec">Đã chọn ' + s.items.length + ' đối tượng</div><div class="hint">' + pl.length + ' địa điểm · ' + dc.length + ' icon</div>';
      if (pl.length) h += '<label class="f">Đổi quốc gia cho ' + pl.length + ' địa điểm</label><select data-mf="country"><option value="">— giữ nguyên —</option>' + countryOpts(-1) + '</select>';
      if (dc.length) h += '<label class="f">Đổi loại cho ' + dc.length + ' icon</label><select data-mf="dtype"><option value="">— giữ nguyên —</option>' + WM.DECOS.map(function (d) { return '<option value="' + d.k + '">' + d.name + '</option>'; }).join('') + '</select>';
      h += '<div class="chips" style="margin-top:8px"><button data-pa="focus">🎯 Tới</button><button class="dng" data-pa="del">Xoá ' + s.items.length + '</button></div><div class="hint">Kéo bằng công cụ Chọn để dời cả nhóm · <kbd>Alt</kbd>+mũi tên dịch từng ô.</div>';
    } else if (s.items.length === 1 && dc.length === 1) {
      var d = dc[0].o; h = '<div class="sec">🌲 Icon trang trí</div><div class="row2"><div><label class="f">Loại</label><select data-df="t">' + WM.DECOS.map(function (k) { return '<option value="' + k.k + '"' + (k.k === d.t ? ' selected' : '') + '>' + k.name + '</option>'; }).join('') + '</select></div><div><label class="f">Ô</label><input type="text" value="' + d.x + ', ' + d.y + '" disabled></div></div><div class="chips" style="margin-top:8px"><button data-pa="focus">🎯 Tới</button><button class="dng" data-pa="del">Xoá</button></div>';
    } else if (s.tile) {
      var t = s.tile, i = t.y * w.w + t.x, tt = WM.TERRAIN[w.tiles[i]], dd = w.decoAt(t.x, t.y), pp = w.placeAt(t.x, t.y);
      h = '<div class="sec">Ô ' + t.x + ', ' + t.y + '</div><label class="f">Địa hình</label><select data-tf="terrain">' + WM.TERRAIN.map(function (k, ix) { return '<option value="' + ix + '"' + (ix === w.tiles[i] ? ' selected' : '') + '>' + k.name + (k.block ? ' ⛔' : '') + '</option>'; }).join('') + '</select><label class="f">Quốc gia</label><select data-tf="owner">' + countryOpts(w.owner[i]) + '</select><div class="hint">Chunk ' + ((t.x / 16) | 0) + ', ' + ((t.y / 16) | 0) + (dd ? ' · icon: ' + esc(dd.t) : '') + (pp ? ' · địa điểm: ' + esc(pp.name) : '') + '</div><div class="chips" style="margin-top:8px"><button data-pa="spawn">⚑ Đặt xuất phát</button><button data-pa="focus">🎯 Tới</button></div>';
    } else if (s.region) {
      var r = s.region, cw = r.x1 - r.x0 + 1, chh = r.y1 - r.y0 + 1, cnt = 0; w.queryDecos(r.x0, r.y0, r.x1, r.y1, function () { cnt++; });
      h = '<div class="sec">Vùng ' + cw + '×' + chh + '</div><div class="hint">(' + r.x0 + ',' + r.y0 + ') → (' + r.x1 + ',' + r.y1 + ') · ' + cw * chh + ' ô · ' + cnt + ' icon</div><div class="chips"><button data-pa="copy">📋 Sao chép (Ctrl+C)</button><button data-pa="paste">Dán (Ctrl+V)</button><button class="dng" data-pa="del">Xoá icon trong vùng</button></div>';
    } else {
      var cnts = {}; for (var k = 0; k < w.tiles.length; k++) cnts[w.tiles[k]] = (cnts[w.tiles[k]] || 0) + 1; var tot = w.tiles.length;
      h = '<div class="sec">Bản đồ</div><div class="hint">' + w.w + '×' + w.h + ' = ' + tot.toLocaleString('vi-VN') + ' ô · seed ' + (w.seed || '—') + '</div><div class="hint">' + w.places.length + ' địa điểm · ' + w.decos.length + ' icon · xuất phát (' + w.spawn.x + ', ' + w.spawn.y + ')</div><div class="sec">Phân bố địa hình</div>' +
        WM.TERRAIN.map(function (t, ix) { var n = cnts[ix] || 0; return n ? '<div class="row"><i class="sw" style="background:' + g.WMR.PALETTE[t.k][1] + '"></i><div class="m">' + esc(t.name) + '</div><div style="width:90px;height:6px;background:#0b1015;border-radius:3px;overflow:hidden"><div style="height:100%;width:' + Math.max(1, n / tot * 100) + '%;background:' + g.WMR.PALETTE[t.k][2] + '"></div></div><small style="width:48px;text-align:right">' + (n / tot * 100).toFixed(1) + '%</small></div>' : ''; }).join('') + '<div class="hint" style="margin-top:8px">Bấm một ô/địa điểm/icon để xem chi tiết.</div>';
    }
    var sc = el.scrollTop; el.innerHTML = h; el.scrollTop = sc;
    var pp2 = pl.length === 1 && s.items.length === 1 ? pl[0].o : null; if (pp2 && pp2.kind === 'realm') bindRealm(el, pp2, function (fn) { var tmp = JSON.parse(JSON.stringify({ danger: pp2.danger, biome: pp2.biome, rewards: pp2.rewards })); var holder = tmp; var el2 = null; fn.call(null); });
    if (pp2 && pp2.kind === 'realm') $$('[data-rf]', el).forEach(function (e) { e.onchange = function () { var tmp = { danger: pp2.danger, biome: pp2.biome, rewards: pp2.rewards ? JSON.parse(JSON.stringify(pp2.rewards)) : undefined }; realmApply(tmp, e, el); w.editPlace(pp2, { danger: tmp.danger, biome: tmp.biome, rewards: tmp.rewards }); }; });
  };
  document.addEventListener('change', function (e) {
    var t = e.target, w = st.world; if (!t.closest('#pDetails')) return;
    if (t.id === 'pMoveKids') { st.opt.moveKids = t.checked; return; }
    var it = st.sel.items.length === 1 ? st.sel.items[0] : null;
    if (t.dataset.pf && it && it.t === 'place') {
      var p = it.o, f = t.dataset.pf, v = t.value, patch = {};
      if (f === 'x' || f === 'y') { var nx = f === 'x' ? +v : p.x, ny = f === 'y' ? +v : p.y; if (!S.movePlaceTo(p, nx, ny)) P.details(); else S.selChangedAll(); return; }
      else if (f === 'country') { patch.country = +v; patch.parent = ''; } else if (f === 'name') patch.name = v.trim() || p.name;
      else if (f === 'w' || f === 'h') { patch[f] = Math.max(1, Math.min(16, Math.round(+v) || 1)); if (patch.w == null && patch.h == null) return; var tp = Object.assign({}, p, patch), bad = WMT.footprintFree(w, tp); if (bad) { S.toast('Không đổi được: ' + bad); P.details(); return; } if (WMR.hasRing(tp) === false && p.ring && (tp.w < 3 || tp.h < 3)) patch.ring = undefined; }
      else if (f === 'ring') { patch.ring = t.checked ? 1 : undefined; if (t.checked) patch.gate = p.gate || 'sw'; }
      else if (f === 'size') { var dd = WMR.defaultDim('city', v); patch.size = v; patch.w = dd[0]; patch.h = dd[1]; var tq = Object.assign({}, p, patch), bd = WMT.footprintFree(w, tq); if (bd) { S.toast('Không đổi được: ' + bd); P.details(); return; } }
      else if (f === 'kind') { patch.kind = v; var nd = WMR.defaultDim(v, p.size || 'L'); if (nd) { patch.w = nd[0]; patch.h = nd[1]; if (WMR.defaultRing(v, p.size || 'L') && nd[0] >= 3) { patch.ring = 1; patch.gate = p.gate || 'sw'; } else patch.ring = undefined; var tk = Object.assign({}, p, patch), bk = WMT.footprintFree(w, tk); if (bk) { S.toast('Đổi loại bị đè: ' + bk + ' — giữ nguyên cỡ cũ'); delete patch.w; delete patch.h; delete patch.ring; delete patch.gate; } } else if (p.w) { patch.w = undefined; patch.h = undefined; patch.ring = undefined; patch.gate = undefined; } }
      else patch[f] = v;
      w.begin('Sửa ' + p.name); w.editPlace(p, patch); w.commit(); S.selChangedAll(); return;
    }
    if (t.dataset.df && it && it.t === 'deco') { var d = it.o; var nn = { t: t.value }; w.begin('Đổi loại icon'); /* đổi loại = xoá + thêm tại cùng ô */ w.removeDeco(d); var nd = w.addDeco(t.value, d.x, d.y); w.commit(); st.sel.items = nd ? [{ t: 'deco', o: nd }] : []; S.selChangedAll(); return; }
    if (t.dataset.tf) { var tl = st.sel.tile, i = tl.y * w.w + tl.x; if (t.dataset.tf === 'terrain') { var code = +t.value; if (WM.isBlocked(code) && (w.placeMap.has(i) || (w.spawn.y * w.w + w.spawn.x) === i)) { S.toast('Ô có địa điểm/xuất phát không đổi sang địa hình chặn được'); P.details(); return; } w.transact('Đổi địa hình ô', function () { w.setTileI(i, code); }); } else w.transact('Đổi quốc gia ô', function () { w.setOwnerI(i, +t.value); }); S.selChangedAll(); return; }
    if (t.dataset.mf) {
      if (t.dataset.mf === 'country' && t.value !== '') { var cid = +t.value; w.begin('Đổi quốc gia hàng loạt'); st.sel.items.filter(function (x) { return x.t === 'place'; }).forEach(function (x) { w.editPlace(x.o, { country: cid, parent: '' }); }); w.commit(); }
      if (t.dataset.mf === 'dtype' && t.value) { var ty = t.value, ni = []; w.begin('Đổi loại icon hàng loạt'); st.sel.items.filter(function (x) { return x.t === 'deco'; }).forEach(function (x) { var o = x.o; w.removeDeco(o); var nd2 = w.addDeco(ty, o.x, o.y); if (nd2) ni.push({ t: 'deco', o: nd2 }); }); w.commit(); st.sel.items = st.sel.items.filter(function (x) { return x.t === 'place'; }).concat(ni); }
      S.selChangedAll(); return;
    }
    if (t.id === 'fPlaceImg' && it && it.t === 'place') { var f2 = t.files[0]; if (!f2) return; S.dataURL(f2).then(function (url) { it.o.img = url; it.o._imgFile = null; w.begin('Gắn ảnh riêng'); w.editPlace(it.o, { img: url }); w.commit(); st.placeImgFiles = st.placeImgFiles || {}; st.placeImgFiles[it.o.id] = f2; S.selChangedAll(); S.toast('Đã gắn ảnh — nhớ Lưu để upload'); }); }
  });
  document.addEventListener('input', function (e) { var t = e.target; if (t.closest('#pDetails') && t.dataset.pf && (t.tagName === 'TEXTAREA' || t.type === 'text')) { $('#pDetails')._busy = true; clearTimeout(S._busy); S._busy = setTimeout(function () { $('#pDetails')._busy = false; }, 800); } });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-pa]'); if (!a || !a.closest('#pDetails')) return; var w = st.world, it = st.sel.items[0], act = a.dataset.pa;
    if (act === 'focus') { var o = it ? it.o : st.sel.tile; if (o) S.focus(o.x, o.y); else if (st.sel.region) { var r = st.sel.region; S.focus((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2); } }
    else if (act === 'spawn') { var o2 = it ? it.o : st.sel.tile; if (o2) S.setSpawn(o2.x, o2.y); }
    else if (act === 'del') { if (st.sel.items.length === 1 && it.t === 'place') S.confirm('Xoá địa điểm <b>' + esc(it.o.name) + '</b>?', function () { S.runCmd('edit.delete'); }, 'Xoá'); else S.runCmd('edit.delete'); }
    else if (act === 'img') $('#fPlaceImg').click(); else if (act === 'imgx') { w.begin('Gỡ ảnh riêng'); w.editPlace(it.o, { img: undefined }); w.commit(); S.selChangedAll(); }
    else if (act === 'stdsize') { var dp = it.o, sd = WMR.defaultDim(dp.kind, dp.size || 'L'); if (sd) { var pt = { w: sd[0], h: sd[1] }; if (WMR.defaultRing(dp.kind, dp.size || 'L') && sd[0] >= 3) { pt.ring = 1; pt.gate = dp.gate || 'sw'; } var bd2 = WMT.footprintFree(w, Object.assign({}, dp, pt)); if (bd2) { S.toast('Không áp được: ' + bd2); return; } w.begin('Áp cỡ chuẩn ' + dp.name); w.editPlace(dp, pt); w.commit(); S.selChangedAll(); } }
    else if (act === 'copy') S.runCmd('edit.copy'); else if (act === 'paste') S.runCmd('edit.paste');
  });

  /* ================= TABS / bottom ================= */
  var TABS = [['content', '🗂 Content Browser'], ['history', '↺ Undo History'], ['check', '⚠ Map Check'], ['log', '☰ Log'], ['cell', '🌱 Địa hình sống'], ['lot', '🏠 Ô đất']];
  P.renderTabs = function () {
    var chk = st.check, bd = chk ? (chk.errors ? '<span class="badge">' + chk.errors + '</span>' : chk.warns ? '<span class="badge w">' + chk.warns + '</span>' : '') : '';
    $('#btabs').innerHTML = TABS.filter(function (t) { return (t[0] !== 'cell' && t[0] !== 'lot') || (st.world && st.world.model === 'cell'); }).map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (st.btab === t[0] ? 'on' : '') + '">' + t[1] + (t[0] === 'check' ? bd : '') + '</button>'; }).join('') + '<span class="grow"></span><button class="x" data-tab="_close" title="Đóng khay">▾</button>';
    P[st.btab] && P[st.btab]();
  };
  document.addEventListener('click', function (e) { var b = e.target.closest('#btabs [data-tab]'); if (!b) return; if (b.dataset.tab === '_close') { S.runCmd('ui.bottom'); $('#bottom').classList.remove('open'); return; } st.btab = b.dataset.tab; P.renderTabs(); });
  st.btab = 'content';
  var origHist = null;

  /* ================= HISTORY ================= */
  P.history = function () {
    P.renderTabsBadgeOnly && 0; if (st.btab !== 'history') return; var w = st.world, el = $('#bbody'), h = '';
    h += '<div class="row"><button data-h="undo"' + (w.canUndo() ? '' : ' disabled') + '>↩ Undo</button><button data-h="redo"' + (w.canRedo() ? '' : ' disabled') + '>↪ Redo</button><span class="grow"></span><small>' + w.hist.length + ' bước · bộ nhớ ~' + Math.round(w.histCost / 1024) + ' KB</small><button data-h="clear" class="dng">Xoá lịch sử</button></div>';
    for (var i = w.hist.length - 1; i >= 0; i--) { var tx = w.hist[i], cur = i === w.hcur - 1, und = i >= w.hcur; h += '<div class="row' + (cur ? ' cur' : '') + (und ? ' undone' : '') + '" data-hi="' + i + '"><small style="width:22px;text-align:right">' + (i + 1) + '</small><div class="m">' + esc(tx.name) + '</div><small>' + tx.ops.length + ' op</small><small>' + hms(tx.t) + '</small></div>'; }
    h += '<div class="row' + (w.hcur === 0 ? ' cur' : '') + '" data-hi="-1"><small style="width:22px"></small><div class="m"><i>Trạng thái ban đầu</i></div></div>';
    el.innerHTML = h;
  };
  document.addEventListener('click', function (e) {
    var w = st.world; var r = e.target.closest('#bbody [data-hi]'); if (r) { w.jumpTo(+r.dataset.hi + 1); S.selChangedAll(); P.history(); return; }
    var b = e.target.closest('#bbody [data-h]'); if (!b) return; if (b.dataset.h === 'undo') S.runCmd('edit.undo'); else if (b.dataset.h === 'redo') S.runCmd('edit.redo'); else if (b.dataset.h === 'clear') S.confirm('Xoá toàn bộ lịch sử Undo/Redo? (dữ liệu bản đồ giữ nguyên)', function () { w.clearHistory(); }, 'Xoá');
  });

  /* ================= MAP CHECK ================= */
  P.check = function () {
    P.renderTabs && updateBadge(); if (st.btab !== 'check') return; var el = $('#bbody'), c = st.check, h = '';
    h += '<div class="row"><button class="pri" data-ck="run">▶ Quét lại</button>' + (c ? '<span class="ico-e">✖ ' + c.errors + ' lỗi</span><span class="ico-w">⚠ ' + c.warns + ' cảnh báo</span><small>' + c.ms + ' ms</small>' : '<small>Chưa quét</small>') + '<span class="grow"></span><small>Lỗi nặng = chặn lưu GitHub (hỏi lại)</small></div>';
    if (c) {
      var codes = {}; c.issues.forEach(function (i) { if (i.fix) codes[i.code] = (codes[i.code] || 0) + 1; });
      var fx = Object.keys(codes).filter(function (k) { return codes[k] > 1; }); if (fx.length) h += '<div class="row">' + fx.map(function (k) { return '<button data-ck="fixall" data-code="' + k + '">🔧 Sửa tất cả “' + k + '” (' + codes[k] + ')</button>'; }).join(' ') + '</div>';
      var order = { error: 0, warn: 1, info: 2 }; c.issues.slice().sort(function (a, b) { return order[a.sev] - order[b.sev]; }).forEach(function (it, i) {
        var ix = c.issues.indexOf(it); h += '<div class="row"><span class="ico-' + it.sev[0] + '">' + (it.sev === 'error' ? '✖' : it.sev === 'warn' ? '⚠' : 'ℹ') + '</span><div class="m">' + esc(it.msg) + (it.x != null ? ' <small>(' + it.x + ', ' + it.y + ')</small>' : '') + '</div>' + (it.x != null ? '<button data-ck="go" data-i="' + ix + '">Tới</button>' : '') + (it.fix ? '<button data-ck="fix" data-i="' + ix + '" class="pri">Sửa nhanh</button>' : '') + '</div>'; });
      if (!c.issues.length) h += '<div class="row ok">✔ Không phát hiện vấn đề nào.</div>';
    }
    el.innerHTML = h;
  };
  function updateBadge() { var chk = st.check, bd = chk ? (chk.errors ? '<span class="badge">' + chk.errors + '</span>' : chk.warns ? '<span class="badge w">' + chk.warns + '</span>' : '') : '', b = $('#btabs [data-tab="check"]'); if (b) b.innerHTML = '⚠ Map Check' + bd; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#bbody [data-ck]'); if (!b) return; var w = st.world, a = b.dataset.ck, c = st.check;
    if (a === 'run') S.runCheck(); else if (a === 'go') { var it = c.issues[+b.dataset.i]; S.focus(it.x, it.y, Math.max(st.view.zoom, 1)); st.sel.items = []; st.sel.tile = { x: it.x, y: it.y }; if (it.ref) st.sel.items = [{ t: it.ref.t !== undefined && it.ref.name === undefined ? 'deco' : 'place', o: it.ref }]; S.selChangedAll(); }
    else if (a === 'fix') { var it2 = c.issues[+b.dataset.i]; if (WMK.fixes[it2.fix](w, it2)) { S.toast('Đã sửa'); S.runCheck(); S.selChangedAll(); } else S.toast('Không sửa được tự động'); }
    else if (a === 'fixall') { var n = WMK.fixAll(w, c.issues, b.dataset.code); S.toast('Đã sửa ' + n + ' mục'); S.runCheck(); S.selChangedAll(); }
  });

  /* ================= LOG ================= */
  P.log = function () { if (st.btab !== 'log') return; var el = $('#bbody'), h = '<div class="row"><button data-lg="clear">Xoá log</button><span class="grow"></span><small>' + st.logs.length + ' dòng</small></div>'; for (var i = st.logs.length - 1; i >= 0 && i > st.logs.length - 200; i--) { var l = st.logs[i]; h += '<div class="row"><small>' + hms(l.t) + '</small><div class="m ' + (l.sev === 'e' ? 'bad' : l.sev === 'w' ? 'warn' : '') + '">' + esc(l.m) + '</div></div>'; } el.innerHTML = h; };
  document.addEventListener('click', function (e) { if (e.target.closest('[data-lg="clear"]')) { st.logs = []; P.log(); } });

  /* ================= CONTENT BROWSER ================= */
  var cb = { cat: 'all', q: '', dir: 'se' };
  function slots() {
    var a = [], T = WM.TERRAIN;
    T.forEach(function (t) { a.push({ key: 't_' + t.k, cat: 'terrain', name: t.name, kind: 't', k: t.k, hint: 'Texture đất tileable 512×512 (phủ 8×8 ô)' }); });
    WMR_VARIANTS().forEach(function (v) { a.push({ key: 't_' + v, cat: 'terrain', name: T[WM.tIndex[v.split('@')[0]]].name + ' · QG ' + v.split('@')[1], kind: 't', k: v, variant: 1, hint: 'Biến thể theo quốc gia (tuỳ chọn): nếu thiếu sẽ dùng ảnh gốc' }); });
    for (var m = 0; m < 16; m++) [0, 1].forEach(function (b) { var D = ['ĐB', 'ĐN', 'TN', 'TB'], dn = D.filter(function (_, i) { return m & (1 << i); }).join('+') || 'trụ đơn', k = (m < 10 ? '0' : '') + m + (b ? '_b' : ''); a.push({ key: 'w_' + k, cat: 'wall', name: 'Tường ' + m + ' · ' + dn + (b ? ' (biến thể)' : ''), kind: 'w', k: k, hint: 'Mảnh tường 64×96, đáy ảnh trùng đỉnh dưới ô. Nối: ĐB=ô y-1, ĐN=ô x+1, TN=ô y+1, TB=ô x-1' }); });
    [['vach_da', 'Vách đá'], ['vach_thac', 'Vách thác nước'], ['vach_goc', 'Vách góc (chưa dùng)']].forEach(function (c) { a.push({ key: 'c_' + c[0], cat: 'cliff', name: c[1], kind: 'c', k: c[0], hint: 'Dải vách 512×384 tileable ngang, treo dưới rìa map' }); });
    var PS = g.WMR.PLACE_S || {};
    WM.KINDS.forEach(function (k) {
      a.push({ key: 'k_' + k.k, cat: 'build', name: k.name + (PS[k.k] ? ' · ' + PS[k.k] + ' ô' : ''), kind: 'k', k: k.k, hint: 'Công trình nền trong suốt, đáy ảnh = đỉnh dưới hình thoi chân' + (PS[k.k] ? ' · Cỡ khuyến nghị ' + PS[k.k] + ' ô' : '') });
      if (k.k === 'capital' || k.k === 'city') (st.world ? st.world.countries : []).forEach(function (c) { a.push({ key: 'k_' + k.k + '_c' + c.id, cat: 'build', name: k.name + ' · ' + c.name, kind: 'k', k: k.k + '_c' + c.id, hint: 'Ảnh riêng cho ' + k.name + ' của quốc gia này (ưu tiên hơn ảnh chung)' }); });
    });
    if (g.WMR.CB && g.WMR.CB.ready) {
      g.WMR.CB.buildings.forEach(function (b) { if (b.group === 'nature') return; a.push({ key: 'b_' + b.id, cat: 'cbuild', name: b.name + (b.lock ? ' 🔒' : ''), kind: 'cb', k: b.id, hint: 'Công trình nhỏ trong nội thành · chân ' + b.size[0] + '×' + b.size[1] + ' ô nhỏ (hình thoi 32×16 px mỗi ô) · ảnh nền trong suốt, đáy ảnh = đỉnh dưới hình thoi chân · 4 hướng: gắn từng hướng bằng ô chọn hướng ở trên' }); });
      g.WMR.CB.decos.forEach(function (d) { a.push({ key: 'x_' + d.id, cat: 'cdeco', name: d.name, kind: 'cx', k: d.id, hint: 'Trang trí rất nhỏ (~' + (d.w || 6) + '×' + (d.h || 8) + ' px ở zoom 100%) · nền trong suốt, đáy ảnh = điểm đặt' }); });
    }
    WM.DECOS.forEach(function (d) { a.push({ key: 'd_' + d.k, cat: 'deco', name: d.name, kind: 'd', k: d.k, hint: 'Icon nền trong suốt, đáy ảnh trùng tâm ô' }); });
    return a;
  }
  function WMR_VARIANTS() { var r = []; g.WMR.VARIANT_BASES.forEach(function (b) { for (var o = 1; o <= 3; o++) r.push(b + '@' + o); }); return r; }
  /* hình thu nhỏ công trình / trang trí: dùng đúng hàm vẽ của nội thành (có ảnh thì hiện ảnh) */
  function cbThumb(cv, kind, id) {
    var x = cv.getContext('2d'), W = cv.width, H = cv.height; x.clearRect(0, 0, W, H); x.fillStyle = '#0b1015'; x.fillRect(0, 0, W, H);
    if (kind === 'x') { g.WMR.drawDecoThumb(x, id, W / 2, H - 12, Math.min(2.6, 38 / Math.max(10, (g.WMR.CB.dby[id] || {}).h || 10))); }
    else { var bd = g.WMR.CB.by[id], sz = bd ? bd.size : [1, 1]; g.WMR.drawBuildingThumb(x, id, W / 2, H - 6, sz[0] > 1 ? 1.15 : 1.9, 'se'); }
  }
  P.content = function () {
    if (st.btab !== 'content') return; var el = $('#bbody'), list = slots().filter(function (s) { return (cb.cat === 'all' || cb.cat === s.cat) && (!cb.q || (s.name + s.key).toLowerCase().indexOf(cb.q) >= 0); }), h = '';
    h += '<div class="row" style="position:sticky;top:-7px;background:var(--p1);z-index:2"><div class="seg" style="margin:0;flex:none">' + [['all', 'Tất cả'], ['terrain', 'Địa hình'], ['cliff', 'Vách đá'], ['wall', 'Tường thành'], ['build', 'Công trình'], ['deco', 'Icon'], ['cbuild', 'Công trình trong thành'], ['cdeco', 'Trang trí thành']].map(function (c) { return '<button data-cc="' + c[0] + '" class="' + (cb.cat === c[0] ? 'on' : '') + '">' + c[1] + '</button>'; }).join('') + '</div><input type="search" id="cbq" placeholder="Lọc…" value="' + esc(cb.q) + '" style="max-width:180px"><span class="grow"></span>' + (cb.cat === 'cbuild' || cb.cat === 'all' ? '<label class="f" style="margin:0">Thả ảnh cho hướng <select id="cbDir" style="width:auto">' + [['se', '↘ Đông Nam'], ['sw', '↙ Tây Nam'], ['nw', '↖ Tây Bắc'], ['ne', '↗ Đông Bắc'], ['any', 'Mọi hướng']].map(function (q) { return '<option value="' + q[0] + '"' + (cb.dir === q[0] ? ' selected' : '') + '>' + q[1] + '</option>'; }).join('') + '</select></label>' : '') + '<small>Kéo-thả ảnh vào ô để gắn · ' + Object.keys(st.assets).length + ' ảnh đã gắn</small></div>';
    var bad = S.badImgs().filter(function (u) { return !/^(data|blob):/.test(u); });
    if (bad.length || location.protocol === 'file:') {
      h += '<div class="row" style="background:#3a2a12;border:1px solid #8a6a2a;border-radius:6px;padding:6px 8px;margin-top:6px;display:block;font-size:11.5px;line-height:1.5">';
      if (bad.length) { var full = ''; try { full = new URL(bad[0], location.href).href; } catch (e) { full = bad[0]; } h += '<b>⚠ ' + bad.length + ' ảnh không tải được.</b> Thử mở thẳng link này trên tab mới: <a href="' + esc(full) + '" target="_blank" style="color:#ffd27a">' + esc(full) + '</a><br>Nếu tab đó báo 404 → thư mục <code>assets/worldmap/wall/</code> chưa nằm cạnh file html (chưa giải nén / chưa push). Nếu mở được → bấm Thử lại. <button data-ca="retry" style="padding:0 8px;min-height:20px">Thử lại</button><br>'; }
      if (location.protocol === 'file:') h += '<b>⚠ Đang mở bằng file://.</b> Lưu/tải map, GitHub API và texture đất sẽ lỗi. Nên chạy <code>python -m http.server 8000</code> trong thư mục repo rồi mở <code>http://localhost:8000/worldmap-editor.html</code>.';
      h += '</div>';
    }
    h += '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(112px,1fr));margin-top:6px">' + list.map(function (s) {
      if (s.kind === 'cb' || s.kind === 'cx') {
        var ds = g.WMR.CB.hasArt(s.k, s.kind === 'cx' ? 'x' : 'b'), bg2 = '<span class="bd' + (ds.length ? ' art' : '') + '">' + (ds.length ? (s.kind === 'cb' ? ds.length + ' hướng' : 'ảnh') : 'vẽ code') + '</span>', akey = s.key + (s.kind === 'cb' && ds.length && ds[0] !== 'any' ? '@' + ds[0] : '');
        return '<div class="card" data-slot="' + s.key + '" title="' + esc(s.key + ' — ' + s.hint) + '">' + bg2 + '<canvas width="112" height="64" data-ck2="' + s.key + '" style="height:64px"></canvas><span>' + esc(s.name) + '</span><span style="color:var(--mut);font-size:9.5px">' + esc(s.key) + '</span><div class="chips" style="justify-content:center;margin:3px 0 0"><button data-ca="up" data-key="' + s.key + '" style="padding:0 5px;min-height:20px;font-size:10.5px">Ảnh…</button>' + (st.assets[akey] ? '<button data-ca="adj" data-key="' + akey + '" style="padding:0 5px;min-height:20px;font-size:10.5px">Cỡ</button>' : '') + (Object.keys(st.assets).some(function (k) { return k === s.key || k.indexOf(s.key + '@') === 0; }) ? '<button data-ca="rmall" data-key="' + s.key + '" class="dng" style="padding:0 5px;min-height:20px;font-size:10.5px">✖</button>' : '') + '</div></div>';
      }
      var a = st.assets[s.key], art = !!(a && a.src), pend = a && a.pending, badge = art ? (pend ? '<span class="bd bad">chưa lưu</span>' : '<span class="bd art">ảnh</span>') : (function () { var ka = !art && g.WMR.kitAsset(s.key); if (ka && S.imgBad(ka.src)) return '<span class="bd bad">thiếu file</span>'; return '<span class="bd">' + (s.kind === 't' ? (s.variant ? 'dự phòng' : 'procedural') : (s.kind === 'w' || ka) ? 'bộ mẫu' : 'vẽ code') + '</span>'; })();
      return '<div class="card" data-slot="' + s.key + '" title="' + esc(s.key + ' — ' + s.hint) + '">' + badge + '<canvas width="112" height="64" data-ck2="' + s.key + '" style="height:64px"></canvas><span>' + esc(s.name) + '</span><span style="color:var(--mut);font-size:9.5px">' + esc(s.key) + '</span><div class="chips" style="justify-content:center;margin:3px 0 0"><button data-ca="up" data-key="' + s.key + '" style="padding:0 5px;min-height:20px;font-size:10.5px">Ảnh…</button>' + ((art || (s.kind === 'd' && g.WMR.kitAsset(s.key) && !g.WMR.KIT_VAR[s.key])) && s.kind !== 't' && s.kind !== 'c' ? '<button data-ca="adj" data-key="' + s.key + '" style="padding:0 5px;min-height:20px;font-size:10.5px">Cỡ</button>' : '') + (art ? '<button data-ca="rm" data-key="' + s.key + '" class="dng" style="padding:0 5px;min-height:20px;font-size:10.5px">✖</button>' : '') + '</div><div data-seam="' + s.key + '" style="font-size:9.5px;min-height:12px"></div></div>';
    }).join('') + '</div><input type="file" id="cbFile" accept="image/png,image/webp,image/jpeg" style="display:none">';
    var sc = el.scrollTop; el.innerHTML = h; el.scrollTop = sc;
    $$('canvas[data-ck2]', el).forEach(function (c) {
      var s = list.filter(function (x) { return x.key === c.dataset.ck2; })[0], x = c.getContext('2d');
      if (s.kind === 't') { terrThumb(c, s.k); var a = st.assets[s.key]; if (a && a.src) { var cvs = st.ground.layerCanvas(s.k); var sc2 = cvs && !a.pending ? seamScore(cvs) : (cvs ? seamScore(cvs) : null); var d = el.querySelector('[data-seam="' + s.key + '"]'); if (d && sc2 != null) d.innerHTML = '<span class="' + (sc2 <= 1.6 ? 'ok' : 'bad') + '">Seam ' + sc2.toFixed(2) + (sc2 <= 1.6 ? ' ✓' : ' ✖ lộ đường nối') + '</span>'; } }
      else if (s.kind === 'c') { var ca = st.assets[s.key] || g.WMR.kitAsset(s.key), im = ca && ca.src ? S.getImg(ca.src) : null; x.fillStyle = '#0b1015'; x.fillRect(0, 0, c.width, c.height); if (im) { x.drawImage(im, 0, 0, c.width, c.height); } else { x.fillStyle = s.k === 'vach_thac' ? '#79A3A8' : '#5e5346'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#ffffff22'; x.fillRect(0, 0, c.width, 5); } }
      else if (s.kind === 'cb') { x.fillStyle = '#0b1015'; x.fillRect(0, 0, c.width, c.height); var bz = g.WMR.CB.by[s.k]; g.WMR.drawBuildingThumb(x, s.k, c.width / 2, c.height - 8, bz && bz.size[0] > 1 ? 1.2 : 2.1, 'se'); }
      else if (s.kind === 'cx') { x.fillStyle = '#0b1015'; x.fillRect(0, 0, c.width, c.height); g.WMR.drawDecoThumb(x, s.k, c.width / 2, c.height - 14, Math.min(3, 44 / Math.max(10, (g.WMR.CB.dby[s.k] || {}).h || 10))); }
      else spriteThumb(c, s.kind, s.k);
    });
    if (!el._bound) { el._bound = 1;
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cc]'); if (b) { cb.cat = b.dataset.cc; P.content(); return; } var a = e.target.closest('[data-ca]'); if (!a) return; var key = a.dataset.key, act = a.dataset.ca;
        if (act === 'retry') { var n = S.retryImgs(); S.toast('Thử tải lại ' + n + ' ảnh'); return; } if (act === 'up') { el._key = key; $('#cbFile').value = ''; $('#cbFile').click(); } else if (act === 'rm') { S.setAsset(key, null); } else if (act === 'rmall') { Object.keys(st.assets).filter(function (k) { return k === key || k.indexOf(key + '@') === 0; }).forEach(function (k) { S.setAsset(k, null); }); } else if (act === 'adj') adjustModal(key);
      });
      el.addEventListener('input', function (e) { if (e.target.id === 'cbq') { cb.q = e.target.value.trim().toLowerCase(); P.content(); var q = $('#cbq'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } } });
      el.addEventListener('change', function (e) { if (e.target.id === 'cbDir') { cb.dir = e.target.value; return; } if (e.target.id === 'cbFile' && e.target.files[0]) S.importAsset(cbKey(el._key), e.target.files[0]); });
      el.addEventListener('dragover', function (e) { var c = e.target.closest('[data-slot]'); if (c) { e.preventDefault(); c.classList.add('drop'); } });
      el.addEventListener('dragleave', function (e) { var c = e.target.closest('[data-slot]'); if (c) c.classList.remove('drop'); });
      el.addEventListener('drop', function (e) { var c = e.target.closest('[data-slot]'); if (!c) return; e.preventDefault(); c.classList.remove('drop'); if (e.dataTransfer.files[0]) S.importAsset(cbKey(c.dataset.slot), e.dataTransfer.files[0]); });
    }
  };
  function cbKey(key) { return /^b_/.test(key) && cb.dir && cb.dir !== 'any' ? key + '@' + cb.dir : key; }
  function adjustModal(key) {
    var a = st.assets[key]; if (!a) { var ka = g.WMR.kitAsset(key); if (!ka) return; S.setAsset(key, { src: ka.src, s: ka.s, dy: ka.dy }); a = st.assets[key]; } var foot = g.WMR.isBigDeco(key.slice(2)) || key === 'd_boulder';
    var b = S.modal('Điều chỉnh ' + key, '<img class="thumb" src="' + esc(a.src) + '"><label class="f">Cỡ (số ô chiều ngang): <b id="vS">' + (a.s || 1) + '</b>×</label><input type="range" id="aS" min="0.3" max="8" step="0.05" value="' + (a.s || 1) + '"><label class="f">Dịch dọc: <b id="vD">' + (a.dy || 0) + '</b> px</label><input type="range" id="aD" min="-200" max="200" step="1" value="' + (a.dy || 0) + '"><label class="f"><input type="checkbox" id="aF"' + (foot ? ' checked' : '') + '> Neo chân: tự tính Dịch dọc = 16×Cỡ − 8 (cho núi/đồi có chân hình thoi)</label><div class="hint">Đáy ảnh trùng tâm ô. Thay đổi thấy ngay trên bản đồ.</div>', [{ t: 'Xong', c: 'pri', f: function () { S.noteChange('adjust'); } }]);
    function sync() { $('#vS', b).textContent = a.s; $('#vD', b).textContent = a.dy; $('#aD', b).value = a.dy; S.redraw(); }
    $('#aS', b).oninput = function () { a.s = +this.value; if ($('#aF', b).checked) a.dy = Math.round(16 * a.s - 8); sync(); };
    $('#aD', b).oninput = function () { a.dy = +this.value; $('#aF', b).checked = false; sync(); };
  }

  /* hook: lịch sử → cập nhật tab header badge */
  var _rt = P.renderTabs; P.renderTabs = function () { _rt(); };
  S.panels.palette && 0;
  window.addEventListener('load', function () { P.renderTabs(); });
})(typeof window != 'undefined' ? window : globalThis);
