/* vg-pmarket.js — Kho máy chủ + Chợ giữa người chơi (cần tài khoản).
   Chỉ tài sản có "hạn mức" do máy chủ xác nhận (hạ quái / nhiệm vụ / thành tựu) mới gửi vào kho và bán được.
   Mọi thay đổi kho/giá/mua bán do MÁY CHỦ quyết định; client chỉ trừ/cộng bản local sau khi máy chủ đã đồng ý. */
(function (g) {
  var VG = g.VG = g.VG || {}, M = VG.pmarket = {}, C = null, V = { tab: 'stash', eco: null, list: null, sell: null, msg: '' };
  var TN = [['thuong', 'Thường'], ['trung', 'Trung'], ['cao', 'Cao'], ['sieu', 'Siêu']];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var INP = 'min-height:40px;padding:0 8px;border-radius:8px;border:1px solid #8d754b;background:#14242d;color:var(--txt);font-size:16px;-webkit-user-select:text;user-select:text;width:84px';
  var nm = function (id) { return (VG.bag && VG.bag.nameOf && VG.bag.nameOf(id)) || id; };
  var num = function (v) { v = Math.floor(+v); return isFinite(v) && v > 0 ? v : 0; };
  var ST = function () { return C.ST(); };
  M.init = function (ctx) { C = ctx; };
  function have(id) { var S = ST(); return (S.inv && S.inv[id] | 0) + (S.petBag && S.petBag[id] | 0) + (S.items && S.items[id] | 0); }
  function take(id, n) { var S = ST(), t = n; ['inv', 'petBag', 'items'].forEach(function (k) { if (t > 0 && S[k] && S[k][id]) { var d = Math.min(t, S[k][id]); S[k][id] -= d; t -= d; if (S[k][id] <= 0 && k !== 'items') delete S[k][id]; } }); }
  function priceTxt(p) { return TN.filter(function (t) { return p[t[0]]; }).map(function (t) { return p[t[0]] + ' ' + t[1]; }).join(' + ') || '—'; }
  function goodsTxt(gd) { var a = []; TN.forEach(function (t) { if (gd.st && gd.st[t[0]]) a.push(gd.st[t[0]] + ' LT ' + t[1]); }); Object.keys(gd.it || {}).forEach(function (id) { a.push(gd.it[id] + '× ' + nm(id)); }); return a.join(', '); }
  function val(id) { var e = document.getElementById(id); return e ? e.value : ''; }
  function commit() { C.persist(); if (C.renderHUD) C.renderHUD(); }
  /* vật phẩm rút ra mà túi đầy: giữ trong ST.econMail, tự nhận lại lần sau */
  function mailPull() {
    var S = ST(), L = S.econMail; if (!Array.isArray(L) || !L.length) return;
    S.econMail = L.filter(function (m) { var r = VG.bag.add(S, m.id, m.n); return !(r && r.ok); }); commit();
  }
  M.open = function (tab) {
    if (!VG.acct.on()) return C.toast('Cần đăng nhập tài khoản (Cấu hình → Tài khoản).');
    if (C.ensureLib) C.ensureLib(); mailPull();
    if (tab) V.tab = tab; V.sell = null; V.msg = '';
    C.openModal('🏪 Chợ & Kho máy chủ', '<p>Đang tải…</p>');
    M.reload();
  };
  M.reload = function () {
    return Promise.all([VG.acct.api('/econ'), VG.acct.api('/market')]).then(function (r) {
      if (!r[0].ok || !r[1].ok) { V.msg = r[0].err || r[1].err || 'Không tải được dữ liệu máy chủ.'; V.eco = V.eco || { s: { st: {}, it: {} }, c: { st: {}, it: {} } }; V.list = V.list || []; }
      else { V.eco = r[0]; V.list = r[1].list || []; }
      render();
    });
  };
  function bagRows(bag, cr, mode) { /* mode 'dep': gửi vào kho (theo hạn mức & số đang có), 'wd': lấy ra */
    var h = '', S = ST();
    TN.forEach(function (t) {
      var k = t[0], mx = mode === 'dep' ? Math.min(cr.st[k] || 0, S.stones[k] | 0) : (bag.st[k] || 0); if (mx <= 0) return;
      h += rowHtml('st', k, 'Linh thạch ' + t[1], mx, mode);
    });
    var ids = Object.keys(mode === 'dep' ? cr.it : bag.it);
    ids.forEach(function (id) { var mx = mode === 'dep' ? Math.min(cr.it[id] || 0, have(id)) : (bag.it[id] || 0); if (mx > 0) h += rowHtml('it', id, nm(id), mx, mode); });
    return h;
  }
  function rowHtml(kind, key, label, mx, mode) {
    var id = 'mkq_' + kind + '_' + key, act = mode === 'dep' ? 'mk:dep:' : 'mk:wd:';
    return '<div class="row" style="align-items:center;flex-wrap:wrap"><span style="color:var(--txt)">' + esc(label) + ' <small style="color:var(--mut)">(tối đa ' + mx + ')</small></span><span style="display:flex;gap:6px;align-items:center">' +
      '<input id="' + id + '" type="number" min="1" max="' + mx + '" value="' + mx + '" inputmode="numeric" style="' + INP + '">' +
      '<button class="btn" style="width:auto;margin:0;padding:6px 12px;min-height:40px" data-a="' + act + kind + ':' + esc(key) + '">' + (mode === 'dep' ? 'Gửi' : 'Lấy') + '</button>' +
      (mode === 'wd' ? '<button class="btn" style="width:auto;margin:0;padding:6px 12px;min-height:40px" data-a="mk:sell:' + kind + ':' + esc(key) + '">Bán</button>' : '') + '</span></div>';
  }
  function render() {
    var e = V.eco, tabs = [['stash', 'Kho'], ['market', 'Chợ'], ['mine', 'Tin của tôi']], h = '';
    h += '<div class="tabs">' + tabs.map(function (t) { return '<button data-a="mk:tab:' + t[0] + '"' + (V.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>';
    if (V.msg) h += '<div class="note" style="margin:0 0 8px;color:var(--gold)">' + esc(V.msg) + '</div>';
    var mail = ST().econMail || [];
    if (mail.length) h += '<div class="note">Có ' + mail.length + ' mục đã lấy ra nhưng túi đầy — dọn túi rồi mở lại chợ để nhận.</div>';
    if (V.sell) h += sellForm();
    else if (V.tab === 'stash') {
      var dep = bagRows(null || { st: {}, it: {} }, e.c, 'dep'), wd = bagRows(e.s, e.c, 'wd');
      h += '<h2 style="font-size:13px;margin:6px 0 2px;color:var(--gold)">Kho máy chủ</h2>' + (wd || '<p>Kho trống.</p>');
      h += '<h2 style="font-size:13px;margin:12px 0 2px;color:var(--gold)">Gửi vào kho</h2>' + (dep || '<p>Chưa có tài sản đủ điều kiện để gửi.</p>') +
        '<div class="note">Chỉ tài sản có nguồn gốc được máy chủ xác nhận (hạ quái, hoàn thành nhiệm vụ/thành tựu khi đã đăng nhập) mới gửi và bán được. Hồ sơ chờ gửi lên máy chủ: ' + VG.acct.pending() + '.</div>';
    } else if (V.tab === 'market') {
      var L = V.list.filter(function (l) { return !l.mine; });
      h += (L.map(function (l) { return listingHtml(l, false); }).join('') || '<p>Chưa có tin đăng nào.</p>');
    } else {
      var Mi = V.list.filter(function (l) { return l.mine; });
      h += (Mi.map(function (l) { return listingHtml(l, true); }).join('') || '<p>Bạn chưa đăng tin nào. Vào tab Kho → "Bán".</p>');
    }
    h += '<button class="btn" data-a="mk:refresh">↻ Làm mới</button><button class="btn" data-a="cfg:tab:gen">← Quay lại Cấu hình</button>';
    C.openModal('🏪 Chợ & Kho máy chủ', h);
  }
  function listingHtml(l, mine) {
    return '<div class="jr" style="padding:8px 0;border-bottom:1px dotted #776644"><b style="color:var(--gold)">' + esc(goodsTxt(l.g)) + '</b><small style="display:block;color:var(--mut)">Giá: ' + esc(priceTxt(l.p)) + ' · ' + esc(l.n) + '</small>' +
      '<button class="btn' + (mine ? '' : ' pri') + '" style="margin-top:4px" data-a="' + (mine ? 'mk:cancel:' : 'mk:buy:') + esc(l.id) + '">' + (mine ? 'Hủy tin (lấy lại vào kho)' : 'Mua') + '</button></div>';
  }
  function sellForm() {
    var s = V.sell, label = s.kind === 'st' ? 'Linh thạch ' + (TN.filter(function (t) { return t[0] === s.key; })[0] || ['', s.key])[1] : nm(s.key);
    return '<h2 style="font-size:13px;margin:6px 0 4px;color:var(--gold)">Đăng bán: ' + esc(label) + '</h2>' +
      '<div class="row"><span>Số lượng (tối đa ' + s.max + ')</span><input id="mkSq" type="number" min="1" max="' + s.max + '" value="' + s.max + '" inputmode="numeric" style="' + INP + '"></div>' +
      TN.map(function (t) { return t[0] === (s.kind === 'st' ? s.key : '') ? '' : '<div class="row"><span>Giá (LT ' + t[1] + ')</span><input id="mkP_' + t[0] + '" type="number" min="0" value="0" inputmode="numeric" style="' + INP + '"></div>'; }).join('') +
      '<button class="btn pri" data-a="mk:sellgo">Đăng bán</button><button class="btn" data-a="mk:tab:stash">Hủy</button>';
  }
  function setBags(j) { if (j && j.s) V.eco.s = j.s; if (j && j.c) V.eco.c = j.c; }
  function fail(j, d) { V.msg = (j && j.err) || d || 'Thất bại.'; render(); }
  M.act = function (a) {
    var p = a.split(':'), S = ST(), k = p[1];
    if (k === 'open') return M.open('stash');
    if (!V.eco) return;
    V.msg = '';
    if (k === 'tab') { V.tab = p[2]; V.sell = null; return render(); }
    if (k === 'refresh') { V.sell = null; return M.reload(); }
    if (k === 'dep') {
      var kd = p[2], key = p[3], n = num(val('mkq_' + kd + '_' + key)); if (!n) return fail(null, 'Số lượng không hợp lệ.');
      if (kd === 'st' ? (S.stones[key] | 0) < n : have(key) < n) return fail(null, 'Bạn không có đủ trong túi.');
      var body = kd === 'st' ? { st: {} } : { it: {} }; body[kd][key] = n;
      return VG.acct.api('/econ/deposit', 'POST', body).then(function (j) {
        if (!j.ok) return fail(j);
        if (kd === 'st') S.stones[key] = (S.stones[key] | 0) - n; else take(key, n);
        commit(); setBags(j); V.msg = 'Đã gửi vào kho máy chủ.'; render();
      });
    }
    if (k === 'wd') {
      var kw = p[2], kk = p[3], q = num(val('mkq_' + kw + '_' + kk)); if (!q) return fail(null, 'Số lượng không hợp lệ.');
      if (kw === 'it' && !have(kk) && VG.bag.used(S) >= VG.bag.CAP && !(S.eq && S.eq.pet && S.eq.backpack)) return fail(null, 'Túi đầy, hãy dọn túi trước khi lấy ra.');
      var bw = kw === 'st' ? { st: {} } : { it: {} }; bw[kw][kk] = q;
      return VG.acct.api('/econ/withdraw', 'POST', bw).then(function (j) {
        if (!j.ok) return fail(j);
        if (kw === 'st') S.stones[kk] = (S.stones[kk] | 0) + q;
        else { var r = VG.bag.add(S, kk, q); if (!r || !r.ok) { S.econMail = (S.econMail || []).concat([{ id: kk, n: q }]); V.msg = 'Túi đầy: vật phẩm được giữ ở thư chờ nhận.'; } }
        commit(); setBags(j); if (!V.msg) V.msg = 'Đã lấy ra khỏi kho.'; render();
      });
    }
    if (k === 'sell') { var kind = p[2], key2 = p[3], mx = kind === 'st' ? (V.eco.s.st[key2] || 0) : (V.eco.s.it[key2] || 0); if (!mx) return; V.sell = { kind: kind, key: key2, max: mx }; return render(); }
    if (k === 'sellgo') {
      var sl = V.sell; if (!sl) return; var qty = num(val('mkSq')); if (!qty || qty > sl.max) return fail(null, 'Số lượng không hợp lệ.');
      var pr = {}; TN.forEach(function (t) { var v = num(val('mkP_' + t[0])); if (v) pr[t[0]] = v; });
      if (!Object.keys(pr).length) return fail(null, 'Hãy đặt giá.');
      var g2 = sl.kind === 'st' ? { st: {} } : { it: {} }; g2[sl.kind][sl.key] = qty;
      return VG.acct.api('/market/list', 'POST', { g: g2, p: pr }).then(function (j) { if (!j.ok) return fail(j); V.sell = null; V.tab = 'mine'; V.msg = 'Đã đăng bán.'; M.reload(); });
    }
    if (k === 'buy') {
      var l = V.list.filter(function (x) { return x.id === p[2]; })[0]; if (!l) return;
      if (!confirm('Mua ' + goodsTxt(l.g) + ' với giá ' + priceTxt(l.p) + ' (trừ từ Kho máy chủ)?')) return;
      return VG.acct.api('/market/buy', 'POST', { id: l.id }).then(function (j) { if (!j.ok) { M.reload().then(function () { V.msg = j.err || 'Mua thất bại.'; render(); }); return; } V.tab = 'stash'; V.msg = 'Đã mua: hàng nằm trong Kho máy chủ, bấm "Lấy" để mang vào túi.'; M.reload(); });
    }
    if (k === 'cancel') return VG.acct.api('/market/cancel', 'POST', { id: p[2] }).then(function (j) { if (!j.ok) return fail(j); V.msg = 'Đã hủy tin, hàng về Kho máy chủ.'; M.reload(); });
  };
})(typeof window != 'undefined' ? window : globalThis);
