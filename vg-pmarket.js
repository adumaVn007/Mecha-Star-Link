/* vg-pmarket.js — Kho máy chủ + Chợ giữa người chơi (cần tài khoản).
   Chỉ tài sản có "hạn mức" do máy chủ xác nhận (hạ quái / nhiệm vụ / thành tựu) mới gửi vào kho và bán được.
   Mọi thay đổi kho/giá/mua bán do MÁY CHỦ quyết định; client chỉ trừ/cộng bản local sau khi máy chủ đã đồng ý. */
(function (g) {
  var VG = g.VG = g.VG || {}, M = VG.pmarket = {}, C = null, V = { tab: 'market', eco: null, list: null, msg: '' };
  var TN = [['thuong', 'Thường'], ['trung', 'Trung'], ['cao', 'Cao'], ['sieu', 'Siêu']];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nm = function (id) { return (VG.bag && VG.bag.nameOf && VG.bag.nameOf(id)) || id; };
  var num = function (v) { v = Math.floor(+v); return isFinite(v) && v > 0 ? v : 0; };
  var ST = function () { return C.ST(); };
  M.init = function (ctx) { C = ctx; };
  function have(id) { var S = ST(); return (S.inv && S.inv[id] | 0) + (S.petBag && S.petBag[id] | 0) + (S.items && S.items[id] | 0); }
  function take(id, n) { var S = ST(), t = n; ['inv', 'petBag', 'items'].forEach(function (k) { if (t > 0 && S[k] && S[k][id]) { var d = Math.min(t, S[k][id]); S[k][id] -= d; t -= d; if (S[k][id] <= 0 && k !== 'items') delete S[k][id]; } }); }
  function priceTxt(p) { return TN.filter(function (t) { return p[t[0]]; }).map(function (t) { return p[t[0]] + ' ' + t[1]; }).join(' + ') || '—'; }
  function goodsTxt(gd) { var a = []; TN.forEach(function (t) { if (gd.st && gd.st[t[0]]) a.push(gd.st[t[0]] + ' LT ' + t[1]); }); Object.keys(gd.it || {}).forEach(function (id) { a.push(gd.it[id] + '× ' + nm(id)); }); return a.join(', '); }
  function commit() { C.persist(); if (C.renderHUD) C.renderHUD(); }
  /* vật phẩm rút ra mà túi đầy: giữ trong ST.econMail, tự nhận lại lần sau */
  function mailPull() {
    var S = ST(), L = S.econMail; if (!Array.isArray(L) || !L.length) return;
    S.econMail = L.filter(function (m) { var r = VG.bag.add(S, m.id, m.n); return !(r && r.ok); }); commit();
  }

  /* ===== Giao diện: dùng chung khung + CSS của Marketplace Phường thị (mk-*, css/marketplace*.css) ===== */
  var CAT = { all: ['✦', 'Tất cả'], linh: ['◆', 'Linh Thạch'], thao: ['🌿', 'Linh Thảo'], dan: ['💊', 'Đan Dược'], khi: ['⚔️', 'Pháp Khí'], phu: ['📜', 'Phù Chú'], khoang: ['💎', 'Khoáng Liệu'], khac: ['📦', 'Khác'] };
  var TABS = [['market', 'Chợ', 'Hàng người chơi đang bán'], ['stash', 'Kho', 'Kho máy chủ'], ['dep', 'Gửi', 'Gửi vào kho'], ['mine', 'Tin tôi', 'Tin của tôi']];
  var RAR = ['', 'Hoàng Giai', 'Huyền Giai', 'Địa Giai', 'Thiên Giai', 'Thánh Giai', 'Thần Giai'];
  var U = null; /* phiên giao diện đang mở */
  var fmt = function (n) { return (+n || 0).toLocaleString('vi-VN'); };
  var fold = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase(); };
  var stName = function (k) { return (TN.filter(function (t) { return t[0] === k; })[0] || ['', k])[1]; };
  var worth = function (p) { return (p.thuong || 0) + (p.trung || 0) * 100 + (p.cao || 0) * 1e4 + (p.sieu || 0) * 1e6; };
  function info(kind, id) {
    if (kind === 'st') return { name: 'Linh thạch ' + stName(id), type: 'linh', tier: Math.max(1, TN.map(function (t) { return t[0]; }).indexOf(id) + 1), ic: '◆', desc: 'Tiền tệ giao dịch trong thế giới Vân Giáp.' };
    var d = ((g.CityUI && g.CityUI.items) || []).filter(function (i) { return i.id === id; })[0];
    if (d) return d;
    return { name: nm(id), type: 'khac', tier: 0, desc: '' };
  }
  function art(i) { return i.img && /^assets\/items\/\w+\.png$/.test(i.img) ? '<img class="px" alt="" src="' + i.img + '">' : i.ic || (CAT[i.type] || CAT.khac)[0]; }
  function entry(key, kind, gid, qty, extra) {
    var i = info(kind, gid), o = { key: key, kind: kind, gid: gid, qty: qty, name: i.name, type: CAT[i.type] ? i.type : 'khac', tier: i.tier || 0, desc: i.desc, he: i.he, img: i.img, ic: i.ic };
    for (var k in extra || {}) o[k] = extra[k];
    return o;
  }
  /* danh sách thẻ của tab hiện tại */
  function source() {
    var e = V.eco, S = ST(), out = [];
    if (!e) return out;
    if (V.tab === 'market' || V.tab === 'mine') {
      (V.list || []).forEach(function (l) {
        if (!!l.mine !== (V.tab === 'mine')) return;
        var parts = [];
        ['st', 'it'].forEach(function (kind) { Object.keys((l.g && l.g[kind]) || {}).forEach(function (id) { parts.push([kind, id, l.g[kind][id]]); }); });
        if (!parts.length) return;
        var x = entry(l.id, parts[0][0], parts[0][1], parts[0][2], { l: l });
        if (parts.length > 1) x.name = goodsTxt({ st: l.g.st || {}, it: l.g.it || {} });
        out.push(x);
      });
      return out;
    }
    var dep = V.tab === 'dep';
    TN.forEach(function (t) {
      var k = t[0], mx = dep ? Math.min(e.c.st[k] || 0, S.stones[k] | 0) : (e.s.st[k] || 0);
      if (mx > 0) out.push(entry('st:' + k, 'st', k, mx));
    });
    Object.keys(dep ? e.c.it : e.s.it).forEach(function (id) {
      var mx = dep ? Math.min(e.c.it[id] || 0, have(id)) : (e.s.it[id] || 0);
      if (mx > 0) out.push(entry('it:' + id, 'it', id, mx));
    });
    return out;
  }
  function visible() {
    var q = fold(U.search);
    var a = source().filter(function (i) { return (U.cat === 'all' || i.type === U.cat) && (!q || fold(i.name).indexOf(q) >= 0) && (U.rarity === '0' || i.tier === +U.rarity); });
    a.sort(function (a, b) {
      if ((U.sort === 'priceup' || U.sort === 'pricedown') && a.l && b.l) return (worth(a.l.p) - worth(b.l.p)) * (U.sort === 'priceup' ? 1 : -1);
      if (U.sort === 'rarity' && a.tier !== b.tier) return b.tier - a.tier;
      return a.name.localeCompare(b.name, 'vi');
    });
    return a;
  }
  function wallet() {
    var st = (V.eco && V.eco.s.st) || {};
    return '<div class="mk-wallet">' + [['thuong', 'Hạ'], ['trung', 'Trung'], ['cao', 'Cao'], ['sieu', 'Siêu']].map(function (a, i) {
      return '<div class="mk-coin coin-' + i + '" title="LT ' + a[1] + ' trong Kho máy chủ"><i>◆</i><span><b>' + fmt(st[a[0]]) + '</b><small>LT ' + a[1] + '</small></span></div>';
    }).join('') + '</div><div class="mk-capacity">Số dư trong <b>Kho máy chủ</b></div>';
  }
  function cats(list) {
    return Object.keys(CAT).map(function (k) {
      return '<button type="button" class="mk-cat ' + (U.cat === k ? 'is-on' : '') + '" data-pm="cat" data-v="' + k + '"><span>' + CAT[k][0] + '</span>' + CAT[k][1] + '<small>' + list.filter(function (i) { return k === 'all' || i.type === k; }).length + '</small></button>';
    }).join('');
  }
  var EMPTY = { market: 'Chưa có người chơi nào đăng bán.', stash: 'Kho trống. Vào tab Gửi để đưa tài sản vào kho.', dep: 'Chưa có tài sản đủ điều kiện để gửi. Chỉ đồ và linh thạch máy chủ đã xác nhận (hạ quái, nhiệm vụ, thành tựu khi đăng nhập) mới gửi được.', mine: 'Bạn chưa đăng tin nào. Vào tab Kho, chọn món rồi bấm Đăng bán.' };
  function cardBottom(i) {
    if (i.l) return '<strong>◆ ' + esc(priceTxt(i.l.p)) + '</strong><small>×' + fmt(i.qty) + '</small>';
    return '<strong>×' + fmt(i.qty) + '</strong><small>' + (V.tab === 'dep' ? 'Gửi được' : 'Trong kho') + '</small>';
  }
  function current() { return visible().filter(function (i) { return i.key === U.sel; })[0]; }
  function facts(rows) { return '<dl class="mk-facts">' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd' + (r[2] ? ' class="' + r[2] + '"' : '') + '>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>'; }
  function btn(act, text, cls, off) { return '<button type="button" class="' + (cls || 'mk-primary') + '" data-pm="' + act + '"' + (off || U.busy ? ' disabled' : '') + '>' + text + '</button>'; }
  function qtyBox(max) {
    return '<label class="mk-qty-label" for="pm-qty">Số lượng <span>Tối đa ' + fmt(max) + '</span></label><div class="mk-qty"><button type="button" data-pm="minus" aria-label="Giảm số lượng">−</button><input id="pm-qty" type="number" inputmode="numeric" min="1" max="' + max + '" value="' + (U.qty == null ? max : U.qty) + '"><button type="button" data-pm="plus" aria-label="Tăng số lượng">+</button></div><div class="mk-presets"><button type="button" data-pm="q1">×1</button><button type="button" data-pm="qmax">Tối đa</button></div>';
  }
  function drawDetail() {
    var el = U.root.querySelector('.mk-inspector'), i = current();
    U.root.querySelector('.mk-app').classList.toggle('is-detail', U.detail && !!i);
    if (!i) { el.innerHTML = '<div class="mk-empty"><span>✦</span><h3>Chọn một vật phẩm</h3><p>Chi tiết và thao tác sẽ hiện tại đây.</p></div>'; return; }
    var rows = [['Số lượng', fmt(i.qty)]], form = '';
    if (i.he) rows.unshift(['Thuộc tính', i.he]);
    if (V.tab === 'market') {
      var bal = V.eco.s.st, lack = TN.filter(function (t) { return (i.l.p[t[0]] || 0) > (bal[t[0]] || 0); });
      rows.push(['Người bán', i.l.n], ['Giá', priceTxt(i.l.p), 'mk-gold']);
      form = U.confirm ? '<div class="mk-confirm"><h3>Mua ' + esc(goodsTxt(i.l.g)) + '?</h3><p>Trừ ' + esc(priceTxt(i.l.p)) + ' từ Kho máy chủ.</p>' + btn('buy', 'Xác nhận mua') + btn('back1', 'Quay lại', 'mk-secondary') + '</div>'
        : (lack.length ? '<p class="mk-warning">Kho không đủ LT ' + lack.map(function (t) { return t[1]; }).join(', ') + '. Gửi thêm ở tab Gửi.</p>' : '') + btn('ask', 'Mua vật phẩm', '', lack.length);
    } else if (V.tab === 'mine') {
      rows.push(['Giá rao', priceTxt(i.l.p), 'mk-gold']);
      form = btn('cancel', 'Hủy tin, lấy lại vào kho', 'mk-secondary');
    } else if (V.tab === 'dep') {
      form = qtyBox(i.qty) + btn('dep', 'Gửi vào kho') + '<p class="mk-secure">Chỉ tài sản máy chủ xác nhận mới gửi và bán được. Hồ sơ chờ gửi: ' + VG.acct.pending() + '.</p>';
    } else if (U.selling) {
      form = qtyBox(i.qty) + TN.filter(function (t) { return !(i.kind === 'st' && t[0] === i.gid); }).map(function (t) {
        return '<label class="mk-qty-label">Giá (LT ' + t[1] + ')</label><div class="mk-qty" style="margin-bottom:8px"><input type="number" inputmode="numeric" min="0" data-price="' + t[0] + '" value="' + esc(U.price[t[0]] || '') + '" placeholder="0" style="min-height:40px" aria-label="Giá LT ' + t[1] + '"></div>';
      }).join('') + btn('sellgo', 'Đăng bán') + btn('back1', 'Quay lại', 'mk-secondary');
    } else form = qtyBox(i.qty) + btn('wd', 'Lấy vào túi') + btn('sell', 'Đăng bán', 'mk-secondary');
    el.innerHTML = '<button type="button" class="mk-detail-back" data-pm="list">← Danh sách vật phẩm</button><div class="mk-detail-content"><div class="mk-detail-kicker">' + CAT[i.type][1] + '<span class="mk-rarity rarity-' + i.tier + '">' + (RAR[i.tier] || '') + '</span></div><div class="mk-detail-art rarity-' + i.tier + '">' + art(i) + '</div><h2>' + esc(i.name) + '</h2>' + (i.desc ? '<p class="mk-description">' + esc(i.desc) + '</p>' : '') + facts(rows) + '<div class="mk-checkout">' + form + '</div></div>';
  }
  function render() {
    if (!U) return;
    var r = U.root, all = source(), list = visible(), mail = ST().econMail || [];
    if (!list.some(function (i) { return i.key === U.sel; })) { U.sel = list[0] ? list[0].key : null; U.qty = null; U.price = {}; U.selling = U.confirm = U.detail = false; }
    r.querySelector('.mk-wallet-area').innerHTML = wallet();
    r.querySelectorAll('[data-pm="tab"]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.v === V.tab); });
    r.querySelector('.mk-mobile-categories').innerHTML = cats(all);
    r.querySelector('.pm-cats').innerHTML = cats(all);
    r.querySelector('.mk-results-heading h2').textContent = TABS.filter(function (t) { return t[0] === V.tab; })[0][2];
    r.querySelector('.mk-count').textContent = list.length + ' mục';
    var n = r.querySelector('.mk-notice'), msg = V.msg || (mail.length ? 'Có ' + mail.length + ' mục đã lấy ra nhưng túi đầy. Dọn túi rồi mở lại chợ để nhận.' : '');
    n.hidden = !msg; n.textContent = msg; n.className = 'mk-notice ' + (V.bad ? 'is-error' : '');
    var grid = r.querySelector('.mk-grid'), top = grid.scrollTop;
    grid.innerHTML = !V.eco ? '<div class="mk-loading" role="status"><span>✦</span><h2>Đang mở Phường thị</h2><p>Tải dữ liệu từ máy chủ…</p></div>'
      : list.length ? list.map(function (i) {
        return '<button type="button" class="mk-product rarity-' + i.tier + (U.sel === i.key ? ' is-selected' : '') + '" data-pm="sel" data-v="' + esc(i.key) + '" aria-pressed="' + (U.sel === i.key) + '"><span class="mk-product-top"><small>' + CAT[i.type][1] + '</small><i>' + (U.sel === i.key ? '✓' : '') + '</i></span><span class="mk-art">' + art(i) + '</span><b>' + esc(i.name) + '</b><span class="mk-rarity"><i></i>' + (RAR[i.tier] || '') + '</span><span class="mk-card-bottom">' + cardBottom(i) + '</span></button>';
      }).join('') : '<div class="mk-empty"><span>⌕</span><h3>Không có vật phẩm</h3><p>' + (all.length ? 'Thử tên khác hoặc bỏ bớt bộ lọc.' : EMPTY[V.tab]) + '</p></div>';
    grid.scrollTop = top;
    drawDetail();
  }
  function frame() {
    var sel = function (name, label, opts) { return '<label' + (name === 'sort' ? ' class="mk-sort"' : '') + '>' + label + ' <select data-in="' + name + '" aria-label="' + label + '">' + opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>'; };
    return '<section class="mk-app"><header class="mk-masthead"><div class="mk-identity"><div class="mk-emblem">🏮</div><div><p class="mk-overline">PHƯỜNG THỊ NGƯỜI CHƠI</p><h1>Marketplace</h1></div></div><div class="mk-wallet-area"></div></header>' +
      '<div class="mk-controls"><div class="mk-control-top"><div class="mk-side-tabs" role="group" aria-label="Chợ, kho, gửi, tin của tôi">' + TABS.map(function (t) { return '<button type="button" data-pm="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><label class="mk-search"><span>⌕</span><input type="search" data-in="search" placeholder="Tìm vật phẩm…" aria-label="Tìm vật phẩm"></label></div>' +
      '<div class="mk-control-bottom">' + sel('rarity', 'Phẩm cấp', [['0', 'Tất cả phẩm cấp']].concat([1, 2, 3, 4, 5, 6].map(function (n) { return [n, RAR[n]]; }))) + sel('sort', 'Sắp xếp', [['name', 'Tên A–Z'], ['priceup', 'Giá tăng dần'], ['pricedown', 'Giá giảm dần'], ['rarity', 'Phẩm cấp cao trước']]) + '<button type="button" class="pm-ref" data-pm="refresh" aria-label="Làm mới" style="min-width:36px;min-height:32px;background:none;border:1px solid #56726450;border-radius:5px">↻</button></div></div>' +
      '<div class="mk-notice" role="status" aria-live="polite" hidden></div><div class="mk-mobile-categories"></div><div class="mk-workspace"><aside class="mk-nav"><p class="mk-section-label">DANH MỤC</p><div class="pm-cats" style="display:contents"></div><div class="mk-policy"><span>◇</span><b>Giá do người bán đặt</b><p>Thanh toán bằng linh thạch trong Kho máy chủ</p><small>Tối đa 20 tin đăng</small></div></aside>' +
      '<section class="mk-browse"><div class="mk-results-heading"><h2></h2><span class="mk-count"></span></div><div class="mk-grid"></div></section><aside class="mk-inspector" aria-label="Chi tiết vật phẩm"></aside></div><footer class="mk-footer"><span><i>●</i> Giao dịch giữa người chơi, máy chủ xác nhận</span></footer></section>';
  }
  function close() {
    if (!U) return;
    U.root.remove(); U = null; if (C.lock) C.lock(false);
  }
  M.close = close;
  function pick(key, open) { U.sel = key; U.qty = null; U.price = {}; U.selling = U.confirm = false; U.detail = open; V.msg = ''; V.bad = false; render(); }
  function onClick(ev) {
    var b = ev.target.closest('[data-pm]'); if (!b || b.disabled || !U) return;
    var a = b.dataset.pm, v = b.dataset.v, i;
    if (a === 'close') return close();
    if (U.busy) return;
    if (a === 'tab') { V.tab = v; U.cat = 'all'; return pick(null, false); }
    if (a === 'cat') { U.cat = v; U.detail = false; return render(); }
    if (a === 'sel') return pick(v, true);
    if (a === 'list') { U.detail = U.selling = U.confirm = false; return render(); }
    if (a === 'refresh') { V.msg = ''; V.bad = false; return M.reload(); }
    i = current(); if (!i) return;
    if (a === 'minus' || a === 'plus' || a === 'q1' || a === 'qmax') {
      var q = U.qty == null ? i.qty : num(U.qty);
      U.qty = a === 'q1' ? 1 : a === 'qmax' ? i.qty : Math.max(1, Math.min(i.qty, q + (a === 'plus' ? 1 : -1)));
      return drawDetail();
    }
    if (a === 'sell') { U.selling = true; U.price = {}; return drawDetail(); }
    if (a === 'ask') { U.confirm = true; return drawDetail(); }
    if (a === 'back1') { U.selling = U.confirm = false; return drawDetail(); }
    var qty = num(U.qty == null ? i.qty : U.qty);
    if (a === 'dep') return run(deposit(i, qty));
    if (a === 'wd') return run(withdraw(i, qty));
    if (a === 'sellgo') return run(sellGo(i, qty));
    if (a === 'buy') return run(buy(i.l));
    if (a === 'cancel') return run(cancel(i.l));
  }
  /* khóa nút trong lúc chờ máy chủ để không gửi trùng giao dịch */
  function run(job) {
    if (!job) return;
    var u = U; u.busy = true; u.confirm = false; drawDetail();
    job.catch(function () { fail(null, 'Mất kết nối máy chủ, hãy bấm ↻ để kiểm tra lại.'); }).then(function () { u.busy = false; if (U === u) render(); });
  }
  function done(msg) { V.msg = msg; V.bad = false; if (U) { U.qty = null; U.selling = U.confirm = false; } render(); }
  function setBags(j) { if (j && j.s) V.eco.s = j.s; if (j && j.c) V.eco.c = j.c; }
  function fail(j, d) { V.msg = (j && j.err) || d || 'Thất bại.'; V.bad = true; render(); }
  function deposit(i, n) {
    var S = ST(), kd = i.kind, key = i.gid;
    if (!n || n > i.qty) return fail(null, 'Số lượng không hợp lệ.');
    if (kd === 'st' ? (S.stones[key] | 0) < n : have(key) < n) return fail(null, 'Bạn không có đủ trong túi.');
    var body = kd === 'st' ? { st: {} } : { it: {} }; body[kd][key] = n;
    return VG.acct.api('/econ/deposit', 'POST', body).then(function (j) {
      if (!j.ok) return fail(j);
      if (kd === 'st') S.stones[key] = (S.stones[key] | 0) - n; else take(key, n);
      commit(); setBags(j); done('Đã gửi vào kho máy chủ.');
    });
  }
  function withdraw(i, q) {
    var S = ST(), kw = i.kind, kk = i.gid;
    if (!q || q > i.qty) return fail(null, 'Số lượng không hợp lệ.');
    if (kw === 'it' && !have(kk) && VG.bag.used(S) >= VG.bag.CAP && !(S.eq && S.eq.pet && S.eq.backpack)) return fail(null, 'Túi đầy, hãy dọn túi trước khi lấy ra.');
    var bw = kw === 'st' ? { st: {} } : { it: {} }; bw[kw][kk] = q;
    return VG.acct.api('/econ/withdraw', 'POST', bw).then(function (j) {
      if (!j.ok) return fail(j);
      var msg = 'Đã lấy ra khỏi kho.';
      if (kw === 'st') S.stones[kk] = (S.stones[kk] | 0) + q;
      else { var r = VG.bag.add(S, kk, q); if (!r || !r.ok) { S.econMail = (S.econMail || []).concat([{ id: kk, n: q }]); msg = 'Túi đầy: vật phẩm được giữ ở thư chờ nhận.'; } }
      commit(); setBags(j); done(msg);
    });
  }
  function sellGo(i, qty) {
    if (!qty || qty > i.qty) return fail(null, 'Số lượng không hợp lệ.');
    var pr = {}; TN.forEach(function (t) { var v = num(U.price[t[0]]); if (v && !(i.kind === 'st' && t[0] === i.gid)) pr[t[0]] = v; });
    if (!Object.keys(pr).length) return fail(null, 'Hãy đặt giá.');
    var g2 = i.kind === 'st' ? { st: {} } : { it: {} }; g2[i.kind][i.gid] = qty;
    return VG.acct.api('/market/list', 'POST', { g: g2, p: pr }).then(function (j) {
      if (!j.ok) return fail(j);
      V.tab = 'mine'; V.msg = 'Đã đăng bán.'; V.bad = false; return M.reload();
    });
  }
  function buy(l) {
    return VG.acct.api('/market/buy', 'POST', { id: l.id }).then(function (j) {
      if (!j.ok) return M.reload().then(function () { fail(j, 'Mua thất bại.'); });
      V.tab = 'stash'; V.msg = 'Đã mua. Hàng nằm trong Kho, bấm "Lấy vào túi" để mang đi.'; V.bad = false; return M.reload();
    });
  }
  function cancel(l) {
    return VG.acct.api('/market/cancel', 'POST', { id: l.id }).then(function (j) {
      if (!j.ok) return fail(j);
      V.msg = 'Đã hủy tin, hàng về Kho máy chủ.'; V.bad = false; return M.reload();
    });
  }
  function onInput(ev) {
    var t = ev.target; if (!U) return;
    if (t.id === 'pm-qty') U.qty = t.value;
    else if (t.dataset.price) U.price[t.dataset.price] = t.value;
    else if (t.dataset.in) { U[t.dataset.in] = t.value; U.detail = false; render(); }
  }
  M.act = function (a) { if (a === 'mk:open') return M.open('market'); };
  M.open = function (tab) {
    if (!VG.acct.on()) return C.toast('Cần đăng nhập tài khoản (Cấu hình → Tài khoản).');
    if (!g.CityUI || !g.CityUI.css) return C.toast('Chưa tải được giao diện Phường thị. Hãy tải lại trang.');
    if (C.ensureLib) C.ensureLib(); mailPull();
    close(); if (C.closeModal) C.closeModal(); if (C.lock) C.lock(true);
    V.tab = tab || 'market'; V.msg = ''; V.bad = false; V.eco = V.list = null;
    g.CityUI.css();
    var root = document.createElement('div'); root.className = 'cu-ov'; root.id = 'pmk';
    root.innerHTML = '<div class="cu-box cu-market"><div class="cu-hd"><h2>Phường thị người chơi</h2><button type="button" class="cu-x" data-pm="close" aria-label="Đóng">✕</button></div><div class="cu-bd"><div class="mk-root">' + frame() + '</div></div></div>';
    U = { root: root, cat: 'all', search: '', rarity: '0', sort: 'name', sel: null, qty: null, price: {}, selling: false, confirm: false, detail: false, busy: false };
    root.addEventListener('click', onClick); root.addEventListener('input', onInput);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    document.body.appendChild(root);
    render();
    var ready = C.loadItems ? C.loadItems().catch(function () {}).then(render) : null;
    M.reload(); return ready;
  };
  M.reload = function () {
    var bad = function () { V.eco = V.eco || { s: { st: {}, it: {} }, c: { st: {}, it: {} } }; V.list = V.list || []; };
    return Promise.all([VG.acct.api('/econ'), VG.acct.api('/market')]).then(function (r) {
      if (!r[0].ok || !r[1].ok) { V.msg = r[0].err || r[1].err || 'Không tải được dữ liệu máy chủ.'; V.bad = true; bad(); }
      else { V.eco = r[0]; V.list = r[1].list || []; }
      render();
    }, function () { V.msg = 'Mất kết nối máy chủ, hãy bấm ↻ để thử lại.'; V.bad = true; bad(); render(); });
  };
})(typeof window != 'undefined' ? window : globalThis);
