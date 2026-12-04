/* vg-transport.js — Phi thuyền (tuyến giữa các thành) + Truyền tống trận (Capital/City cùng quốc gia) cho Vân Giáp.
   Dữ liệu: database/transport.json (ships, routes, gate, msgs). Giá tính theo khoảng cách |dx|+|dy| giữa 2 thành (LT Thường);
   trả bằng Linh thạch hoặc tiền quốc gia của thành xuất phát (VG.wallet). Không tốn thể lực. Đến nơi: nhân vật chuyển tới ô thành đích.
   Cần ctx (VG.transport.bind): {ST, places, countryName, persist, renderHUD, toast, say, openModal, closeModal, relocate(place), enter()} */
(function (g) {
  var VG = g.VG = g.VG || {}, T = VG.transport = { D: null }, X = null, V = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  T.bind = function (c) { X = c; };
  T.load = function () {
    var p = 'database/transport.json';
    return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; })
      .then(function (j) { T.D = j && Array.isArray(j.routes) ? j : null; }).catch(function () { T.D = null; });
  };
  var place = function (id) { return X.places().filter(function (p) { return p.id === id; })[0]; };
  var dist = function (a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); };
  var isGate = function (p) { return !!p && (p.kind === 'capital' || p.kind === 'city') && +p.country > 0; };
  var ship = function (id) { return ((T.D && T.D.ships) || []).filter(function (s) { return s.id === id; })[0] || { id: id, name: 'Phi thuyền', icon: '🚀', pricePerTile: 1 }; };
  var gate = function () { var q = (T.D && T.D.gate) || {}; return { base: +q.base >= 0 ? +q.base : 100, perTile: +q.perTile >= 0 ? +q.perTile : 1.5 }; };
  /* điểm đến khả dụng từ thành `from` theo chế độ; mỗi mục {p, d, units, ship?} */
  T.dests = function (from, mode) {
    var out = [];
    if (!T.D || !from) return out;
    if (mode === 'gate') {
      if (!isGate(from)) return out; var q = gate();
      X.places().forEach(function (p) { if (p.id !== from.id && isGate(p) && +p.country === +from.country) { var d = dist(from, p); out.push({ p: p, d: d, units: Math.ceil(q.base + q.perTile * d) }); } });
    } else T.D.routes.forEach(function (r) {
      var oid = r.from === from.id ? r.to : r.to === from.id ? r.from : null, o = oid && place(oid); if (!o) return;
      var s = ship(r.ship), d = dist(from, o); out.push({ p: o, d: d, units: Math.ceil(d * (+s.pricePerTile || 1)), ship: s, danger: r.danger });
    });
    return out.sort(function (a, b) { return a.d - b.d; });
  };
  T.entry = function (cfg) {
    if (!X || !T.D || !cfg || !cfg.placeId) return ''; var from = place(cfg.placeId), h = '';
    if (!from || (from.kind !== 'capital' && from.kind !== 'city')) return '';
    if (T.dests(from, 'gate').length) h += '<button class="cu-b" data-a="tpx" data-v="gate"><b>🌀 Truyền tống trận</b><small>Đi tức thời giữa Kinh thành / Thành phố cùng quốc gia. Trả linh thạch hoặc tiền quốc gia.</small></button>';
    if (T.dests(from, 'ship').length) h += '<button class="cu-b" data-a="tpx" data-v="ship"><b>🚀 Bến phi thuyền</b><small>Bay theo tuyến nối các thành, kể cả khác quốc gia. Không tốn thể lực.</small></button>';
    return h;
  };
  T.open = function (cfg, mode) {
    var from = place(cfg.placeId); if (!from) return X.toast('Không xác định được thành xuất phát.');
    V = { from: from.id, mode: mode === 'ship' ? 'ship' : 'gate', to: null, pay: 'cur', done: null }; T.render();
  };
  /* tiền quốc gia dùng để trả = tiền của thành xuất phát; thành vô chủ (country 0) chỉ trả linh thạch */
  function quote(dst, from) {
    var W = VG.wallet, ST = X.ST(), rate = W.cfg().rate, cid = +from.country, cur = cid > 0 ? dst.units * rate : 0;
    return { stone: dst.units, cur: cur, cid: cid, haveStone: W.wealth(ST), haveCur: cid > 0 ? W.have(ST, cid) : 0, cname: cid > 0 ? W.name(cid) : '' };
  }
  T.render = function () {
    var W = VG.wallet, ST = X.ST(), from = place(V.from), gateM = V.mode === 'gate', h = '', title = gateM ? '🌀 Truyền tống trận' : '🚀 Bến phi thuyền';
    if (V.done) { return X.openModal('✔ ' + (gateM ? 'Truyền tống thành công' : 'Đã đến nơi'), '<p style="text-align:center;font-size:1.1em;color:var(--gold)">' + esc(V.done) + '</p><button class="btn pri" data-a="tp:enter">Vào thành</button><button class="btn" data-a="close">Ở lại bản đồ</button>'); }
    var ds = T.dests(from, V.mode), dst = V.to && ds.filter(function (x) { return x.p.id === V.to; })[0];
    if (!dst) {
      h = '<p>Xuất phát: <b style="color:var(--gold)">' + esc(from.name) + '</b>' + (gateM ? ' · chỉ truyền tống trong ' + esc(X.countryName(from.country)) : '') + '</p>' +
        ds.map(function (x) { var q = quote(x, from); return '<button class="btn" data-a="tp:to:' + esc(x.p.id) + '">' + (x.ship ? x.ship.icon + ' ' : '') + esc(x.p.name) + '<small>' + x.d + ' ô · ' + fmt(q.stone) + ' LT Thường' + (q.cid ? ' hoặc ' + fmt(q.cur) + ' ' + esc(q.cname) : '') + (x.ship ? ' · ' + esc(x.ship.name) + ' · nguy hiểm ' + x.danger + '/5' : '') + '</small></button>'; }).join('') +
        '<button class="btn" data-a="close">Đóng</button>';
      return X.openModal(title, h || '<p>Không có điểm đến.</p>');
    }
    var q = quote(dst, from), okS = q.haveStone >= q.stone, okC = q.cid > 0 && q.haveCur >= q.cur;
    if (V.pay === 'cur' && !q.cid) V.pay = 'stone';
    var okP = V.pay === 'cur' ? okC : okS;
    h = '<div class="row"><span>Từ</span><span>' + esc(from.name) + '</span></div><div class="row"><span>Đến</span><span>' + esc(dst.p.name) + ' (' + dst.p.x + ', ' + dst.p.y + ')</span></div><div class="row"><span>Khoảng cách</span><span>' + dst.d + ' ô</span></div>' +
      (dst.ship ? '<div class="row"><span>Phương tiện</span><span>' + dst.ship.icon + ' ' + esc(dst.ship.name) + '</span></div>' : '') +
      '<p style="margin-top:8px">Chọn cách thanh toán:</p>' +
      '<button class="btn' + (V.pay === 'stone' ? ' pri' : '') + '" data-a="tp:pay:stone">💎 Linh thạch: ' + fmt(q.stone) + ' LT Thường<small>Đang có (quy đổi) ' + fmt(q.haveStone) + ' LT Thường' + (okS ? '' : ' — không đủ') + '</small></button>' +
      (q.cid ? '<button class="btn' + (V.pay === 'cur' ? ' pri' : '') + '" data-a="tp:pay:cur">🪙 ' + esc(q.cname) + ': ' + fmt(q.cur) + '<small>Đang có ' + fmt(q.haveCur) + (okC ? '' : ' — không đủ (đổi linh thạch trong Túi đồ)') + '</small></button>' : '<div class="note">Thành này không thuộc quốc gia nào nên chỉ trả bằng linh thạch.</div>') +
      '<button class="btn pri" data-a="tp:go"' + (okP ? '' : ' disabled') + '>✔ Xác nhận ' + (gateM ? 'truyền tống' : 'khởi hành') + (okP ? '' : ' (không đủ ' + (V.pay === 'cur' ? esc(q.cname) : 'linh thạch') + ')') + '</button>' +
      '<button class="btn" data-a="tp:back">← Chọn điểm đến khác</button>';
    X.openModal('Xác nhận ' + (gateM ? 'truyền tống' : 'chuyến bay'), h);
  };
  T.act = function (a) {
    var p = a.split(':'), W = VG.wallet, ST = X.ST();
    if (!V && p[1] !== 'enter') return;
    if (p[1] === 'to') { V.to = p.slice(2).join(':'); }
    else if (p[1] === 'back') { V.to = null; }
    else if (p[1] === 'pay') { V.pay = p[2] === 'cur' ? 'cur' : 'stone'; }
    else if (p[1] === 'enter') { return X.enter(); }
    else if (p[1] === 'go') {
      var from = place(V.from), dst = T.dests(from, V.mode).filter(function (x) { return x.p.id === V.to; })[0];
      if (!dst) { V.to = null; return T.render(); }
      if (V.mode === 'gate' && !(isGate(from) && isGate(dst.p) && +from.country === +dst.p.country)) { X.toast('Truyền tống chỉ giữa Kinh thành / Thành phố cùng quốc gia.'); V.to = null; return T.render(); }
      var q = quote(dst, from), paid = false;
      if (V.pay === 'cur') { if (q.cid > 0) paid = W.pay(ST, q.cid, q.cur); if (!paid) { X.toast('Không đủ ' + (q.cname || 'tiền quốc gia') + '.'); return T.render(); } }
      else { paid = W.payStones(ST, q.stone); if (!paid) { X.toast('Không đủ linh thạch.'); return T.render(); } }
      var L = (T.D.msgs && T.D.msgs[V.mode]) || [], m = L.length ? L[Math.floor(Math.random() * L.length)] : 'Đã đến nơi!';
      V.done = m.replace(/\{to\}/g, dst.p.name);
      X.relocate(dst.p); X.say((V.mode === 'gate' ? 'Truyền tống' : 'Phi thuyền') + ' tới ' + dst.p.name + ' (−' + (V.pay === 'cur' ? fmt(q.cur) + ' ' + q.cname : fmt(q.stone) + ' LT Thường') + ').');
      X.persist(); X.renderHUD && X.renderHUD(); VG.wallet.hud && VG.wallet.hud(ST);
    }
    T.render();
  };
})(typeof window != 'undefined' ? window : globalThis);
