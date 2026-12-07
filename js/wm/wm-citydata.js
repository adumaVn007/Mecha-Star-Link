/* wm-citydata.js — danh mục công trình + trang trí trong nội thành (database/city-buildings.json). Dùng chung Studio + game.
   Không có file / chưa tải xong thì mọi thứ chạy như cũ (vẽ theo chức năng `fn`). Ảnh: art[dir] trong JSON, hoặc ảnh gắn trong map (assets 'b_<id>@<dir>', 'x_<id>'). */
(function (g) {
  'use strict';
  var WMR = g.WMR; if (!WMR) return;
  var CB = WMR.CB = { ready: false, ver: 0, buildings: [], decos: [], bGroups: [], dGroups: [], by: {}, dby: {}, byFn: {}, assetSrc: null, onImg: null };
  CB.DIRS = ['se', 'sw', 'nw', 'ne'];
  CB.DIR_NAME = { se: 'Đông Nam ↘', sw: 'Tây Nam ↙', nw: 'Tây Bắc ↖', ne: 'Đông Bắc ↗' };
  /* hướng cửa: +a = ↘ (se), +b = ↙ (sw), -a = ↖ (nw), -b = ↗ (ne) */
  CB.DIR_VEC = { se: [1, 0], sw: [0, 1], nw: [-1, 0], ne: [0, -1] };
  CB.set = function (j) {
    if (!j || !Array.isArray(j.buildings)) return false;
    CB.buildings = j.buildings.filter(function (b) { return b && b.id && b.fn; }); CB.decos = (j.decos || []).filter(function (d) { return d && d.id; });
    CB.bGroups = j.buildingGroups || []; CB.dGroups = j.decoGroups || [];
    CB.by = {}; CB.dby = {}; CB.byFn = {};
    CB.buildings.forEach(function (b) { b.size = b.size && b.size.length === 2 ? b.size : [1, 1]; b.style = b.style || {}; b.art = b.art || {}; CB.by[b.id] = b; (CB.byFn[b.fn] = CB.byFn[b.fn] || []).push(b); });
    CB.decos.forEach(function (d) { d.art = d.art || {}; CB.dby[d.id] = d; });
    CB.ready = true; CB.ver++; if (CB.onChange) CB.onChange(); return true;
  };
  CB.load = function (url, done) {
    if (typeof fetch !== 'function') { if (done) done(false); return; }
    fetch(url || 'database/city-buildings.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); })
      .then(function (j) { var ok = CB.set(j); if (done) done(ok); }).catch(function () { if (done) done(false); });
  };
  CB.get = function (id) { return id ? CB.by[id] || null : null; };
  CB.sizeOf = function (id) { var b = CB.by[id]; return b ? b.size : [1, 1]; };
  CB.isBig = function (id) { var s = CB.sizeOf(id); return s[0] > 1 || s[1] > 1; };
  /* chọn kiểu dáng tự động cho ô nhỏ chức năng fn: theo trọng số, r = số ngẫu nhiên 0..1 (tất định) */
  CB.pick = function (fn, r, lock) {
    var L = (CB.byFn[fn] || []).filter(function (b) { return b.size[0] === 1 && b.size[1] === 1 && b.auto !== false && !!b.special === !!lock; });
    if (!L.length) L = (CB.byFn[fn] || []).filter(function (b) { return b.size[0] === 1 && b.size[1] === 1 && b.auto !== false; });
    if (!L.length) return null; var tot = 0; L.forEach(function (b) { tot += b.weight || 1; }); var t = r * tot, i;
    for (i = 0; i < L.length; i++) { t -= L[i].weight || 1; if (t < 0) return L[i]; } return L[L.length - 1];
  };
  /* ảnh: thứ tự thử — ảnh gắn trong map (b_<id>@<hướng>, b_<id>) rồi đường dẫn trong JSON (art[hướng], art.any). Trả {el,s,dy} khi ảnh đã tải xong, ngược lại null (vẽ tạm bằng code). */
  function resolve(keys, art) {
    var i, a, src;
    for (i = 0; i < keys.length; i++) { a = CB.assetSrc ? CB.assetSrc(keys[i]) : null; if (a && a.src) { src = a; break; } }
    if (!src && art) { for (i = 0; i < art.k.length; i++) { if (art.o[art.k[i]]) { src = { src: art.o[art.k[i]], s: art.o.s, dy: art.o.dy }; break; } } }
    if (!src) return null; var im = WMR.img(src.src, CB.onImg); if (!im.ok) return null;
    return { el: im.el, s: src.s || (art && art.o.s) || 0, dy: src.dy != null ? src.dy : (art && art.o.dy) || 0 };
  }
  CB.art = function (id, dir) { var b = CB.by[id]; if (!b) return null; return resolve(['b_' + id + '@' + dir, 'b_' + id], { o: b.art, k: [dir, 'any'] }); };
  CB.decoArt = function (id) { var d = CB.dby[id]; if (!d) return null; return resolve(['x_' + id], { o: d.art, k: ['any'] }); };
  /* có ảnh nào cho công trình/trang trí này chưa (để hiện huy hiệu "ảnh" trong Kho) */
  CB.hasArt = function (id, kind) {
    var o = kind === 'x' ? CB.dby[id] : CB.by[id], keys = kind === 'x' ? ['x_' + id] : [], r = [], i; if (!o) return r;
    if (kind !== 'x') { keys = ['b_' + id].concat(CB.DIRS.map(function (d) { return 'b_' + id + '@' + d; })); }
    keys.forEach(function (k) { var a = CB.assetSrc ? CB.assetSrc(k) : null; if (a && a.src) r.push(k.indexOf('@') > 0 ? k.split('@')[1] : 'any'); });
    Object.keys(o.art || {}).forEach(function (k) { if (o.art[k] && k !== 's' && k !== 'dy' && r.indexOf(k) < 0) r.push(k); });
    return r;
  };
})(typeof window != 'undefined' ? window : globalThis);
