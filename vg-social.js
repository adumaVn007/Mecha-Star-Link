/* vg-social.js — Giao hữu: bạn bè, đạo lữ, nhân mạch, kẻ thù, tin nhắn, thông báo (cần tài khoản) */
(function (g) {
  var VG = g.VG = g.VG || {}, S = VG.social = {}, C, D = null, tab = 'ban', chat = null, err = '';
  var TABS = [['ban', 'Bạn bè'], ['dl', 'Đạo lữ'], ['mach', 'Nhân mạch'], ['thu', 'Kẻ thù'], ['tb', 'Thông báo']];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var btn = function (a, t, on) { return '<button class="btn' + (on ? ' pri' : '') + '" style="width:auto;margin:0;padding:6px 10px" data-a="sc:' + a + '">' + t + '</button>'; };
  var inp = function (id, ph) { return '<input id="' + id + '" maxlength="200" placeholder="' + ph + '" style="flex:1;min-width:0;min-height:40px;font-size:16px;padding:0 8px;background:#14242d;color:var(--txt);border:1px solid #8d754b;border-radius:8px;user-select:text;-webkit-user-select:text">'; };
  var line = function (t, b) { return '<div class="row" style="flex-wrap:wrap;align-items:center"><span style="color:var(--txt)">' + t + '</span><span style="display:flex;gap:5px;flex-wrap:wrap">' + b + '</span></div>'; };
  var shown = function () { return !!document.getElementById('scRoot') && document.getElementById('ov').classList.contains('show'); };
  var unread = function () { return D ? D.msgs.filter(function (m) { return m.id > D.seen && m.f !== D.me; }).length + D.asks.filter(function (a) { return !D.mine || D.mine.k !== a.k; }).length : 0; };
  function badge() { var e = document.querySelector('[data-f="friend"] small'); if (e) e.textContent = 'Giao hữu' + (unread() ? ' (' + unread() + ')' : ''); }
  function view() {
    var h = '<div id="scRoot"><div class="tabs" style="flex-wrap:wrap">' + TABS.map(function (t) { return '<button data-a="sc:tab:' + t[0] + '"' + (tab === t[0] && !chat ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>';
    if (err) h += '<div class="note">' + esc(err) + '</div>';
    var u = function (k) { return encodeURIComponent(k); }, rows = '';
    if (chat) {
      D.msgs.forEach(function (m) { if ((m.f === chat.k && m.t === D.me) || (m.t === chat.k && m.f === D.me)) rows += '<p><b>' + (m.f === D.me ? 'Bạn' : esc(chat.name)) + ':</b> ' + esc(m.x) + '</p>'; });
      h += '<p>Trò chuyện với ' + esc(chat.name) + '</p><div id="scLog" style="max-height:36vh;overflow:auto">' + (rows || '<p>Chưa có tin nhắn.</p>') + '</div><div style="display:flex;gap:6px">' + inp('scMsg', 'Tin nhắn') + btn('send', 'Gửi', 1) + '</div>';
    } else if (tab === 'tb') {
      D.asks.forEach(function (a) { if (!D.mine || D.mine.k !== a.k) rows += line(esc(a.name) + ' muốn kết đạo lữ', btn('rel:dl:' + u(a.k), 'Đồng ý', 1)); });
      D.msgs.slice().reverse().forEach(function (m) { if (m.t === D.me) rows += m.f ? line(esc(m.name) + ': ' + esc(m.x), btn('chat:' + u(m.f), 'Trả lời')) : line(esc(m.x), ''); });
      h += rows || '<p>Chưa có thông báo.</p>';
    } else {
      var list = D.rel.filter(function (r) { return r.t === tab; });
      if (tab === 'dl') list = D.mine ? [D.mine] : [];
      list.forEach(function (r) {
        var both = tab === 'dl' && D.asks.some(function (a) { return a.k === r.k; });
        rows += line(esc(r.name) + (tab === 'dl' ? (both ? ' (đã kết duyên)' : ' (đang chờ đồng ý)') : ''),
          btn('chat:' + u(r.k), 'Nhắn') + (tab === 'ban' ? btn('rel:dl:' + u(r.k), 'Cầu đạo lữ') : '') + btn('rel:' + (tab === 'dl' ? 'huydl' : 'xoa') + ':' + u(r.k), 'Xóa'));
      });
      h += rows || '<p>Chưa có ai.</p>';
      if (tab !== 'dl') h += '<div style="display:flex;gap:6px;margin-top:8px">' + inp('scName', 'Tên tài khoản người chơi') + btn('add', 'Thêm', 1) + '</div>';
    }
    C.openModal('🤝 Giao hữu', h + '</div>');
    var lg = document.getElementById('scLog'); if (lg) lg.scrollTop = lg.scrollHeight;
  }
  S.load = function () {
    if (!VG.acct.on()) { D = null; badge(); return Promise.resolve(); }
    return VG.acct.api('/social').then(function (r) { if (r.ok) { D = r; badge(); } else err = r.err || 'Máy chủ chưa hỗ trợ Giao hữu.'; return r; });
  };
  function refresh() { return S.load().then(function () { if (!shown()) return; if (!D) return C.toast(err || 'Không tải được.'); view(); }); }
  function seen() { var last = D.msgs.length ? D.msgs[D.msgs.length - 1].id : 0; if (last > D.seen) { D.seen = last; badge(); VG.acct.api('/social/seen', 'POST', { id: last }); } }
  function post(path, body) { return VG.acct.api(path, 'POST', body).then(function (r) { err = r.ok ? '' : r.err || 'Không thực hiện được.'; return refresh(); }); }
  S.open = function () {
    if (!VG.acct.on()) return C.toast('Cần đăng nhập tài khoản (Cấu hình → Tài khoản).');
    err = ''; chat = null; C.openModal('🤝 Giao hữu', '<div id="scRoot"><p>Đang tải…</p></div>'); refresh();
  };
  S.act = function (a) {
    var q = a.split(':'), v = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    if (!D) return;
    if (q[1] === 'tab') { tab = q[2]; chat = null; err = ''; view(); if (tab === 'tb') seen(); }
    else if (q[1] === 'chat') { var k = decodeURIComponent(q[2]); chat = { k: k, name: (D.rel.concat(D.msgs.map(function (m) { return { k: m.f === D.me ? m.t : m.f, name: m.name }; }), D.mine || []).filter(function (x) { return x.k === k; })[0] || {}).name || k }; view(); seen(); }
    else if (q[1] === 'send' && v('scMsg')) post('/social/msg', { user: chat.k, text: v('scMsg') });
    else if (q[1] === 'add' && v('scName')) post('/social/rel', { user: v('scName'), t: tab });
    else if (q[1] === 'rel') post('/social/rel', { user: decodeURIComponent(q[3]), t: q[2] });
  };
  S.init = function (ctx) {
    C = ctx; S.load();
    /* kiểm tra tin mới mỗi 30 giây; không vẽ lại khi đang gõ */
    setInterval(function () { S.load().then(function () { if (D && shown() && !/INPUT/.test(document.activeElement.tagName)) view(); }); }, 30000);
  };
})(window);
