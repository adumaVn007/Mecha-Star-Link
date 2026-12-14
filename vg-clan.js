/* vg-clan.js — giao diện Tông môn (nguyên là Clan; API máy chủ vẫn là /clan) + Mỏ + nhiệm vụ tông môn. Bố cục kiểu cửa sổ Corporation. */
(function (g) {
  var VG = g.VG = g.VG || {}, K = VG.clan = {}, C, D = null, tab = 'home';
  var T = ['thuong', 'trung', 'cao', 'sieu'], TN = ['Sơ', 'Trung', 'Cao', 'Siêu'], Y = [100, 50, 10, 1];
  var RK = ['', 'Hoàng', 'Huyền', 'Địa', 'Thiên', 'Thánh', 'Thần'], MEM = [0, 15, 20, 25, 30, 35, 45];
  var NEED = [0, 0, 10000, 30000, 75000, 180000, 400000], COST = ['', '', '100.000 Sơ', '300.000 Sơ', '50.000 Trung', '100.000 Trung', '20.000 Cao'];
  var ROLE = ['Thành viên', 'Phó tông chủ', 'Tông chủ'];
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var n = function (v) { return Math.floor(v || 0).toLocaleString('vi-VN'); };
  var btn = function (a, t, pri) { return '<button class="btn' + (pri ? ' pri' : '') + '" data-a="cl:' + a + '">' + t + '</button>'; };
  var row = function (a, b) { return '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>'; };
  var input = function (id, ph, type) { return '<input id="' + id + '" type="' + (type || 'text') + '" placeholder="' + ph + '" style="width:100%;min-height:44px;font-size:16px;margin-top:7px;padding:0 8px;background:#14242d;color:var(--txt);border:1px solid #8d754b;border-radius:8px;user-select:text;-webkit-user-select:text">'; };
  function home() {
    var c = D.clan, boss = D.role > 0, h = row('Bậc', RK[c.rank]) + row('Sĩ số', D.members.length + ' / ' + MEM[c.rank]) +
      row('Cống hiến tông môn', n(c.exp) + (c.rank < 6 ? ' / ' + n(NEED[c.rank + 1]) : ' (tối đa)')) + row('EXP đóng góp hôm nay', n(D.donated) + ' / 2.000') +
      row('Quỹ tông môn', T.map(function (k, i) { return n(c.t[k]) + ' ' + TN[i]; }).join(', '));
    h += D.checked ? '<div class="note">Đã điểm danh hôm nay.</div>' : btn('checkin', 'Điểm danh (+20 EXP)', 1);
    h += '<select id="clT" class="btn">' + T.map(function (k, i) { return '<option value="' + k + '">' + TN[i] + ' cấp linh thạch</option>'; }).join('') + '</select>' + input('clN', 'Số lượng lấy từ Kho của bạn', 'number') + btn('donate', 'Đóng góp vào quỹ');
    if (boss && c.rank < 6) h += btn('upgrade', 'Thăng bậc ' + RK[c.rank + 1] + '<small>Cần ' + n(NEED[c.rank + 1]) + ' EXP và ' + COST[c.rank + 1] + ' từ quỹ</small>');
    return h + btn('leave', 'Rời tông môn');
  }
  function members() {
    return D.members.map(function (m) {
      var k = encodeURIComponent(m.k), can = m.k !== D.me && m.role < D.role;
      return row(esc(m.name) + ' (' + ROLE[m.role] + ')', '') + (can ? '<div class="g2">' + (D.role === 2 ? btn((m.role ? 'member:' : 'vice:') + k, m.role ? 'Bãi chức Phó' : 'Phong Phó') + btn('lead:' + k, 'Nhường vị') : '') + btn('kick:' + k, 'Mời ra') + '</div>' : '');
    }).join('');
  }
  function mines() {
    var held = D.mines.filter(function (m) { return m.c === D.clan.id; }).length, boss = D.role > 0, now = D.now + (Date.now() - D.at);
    var h = '<div class="note">Đang giữ ' + held + ' / ' + D.clan.rank + ' mỏ. Mỗi slot tích lũy tối đa 7 ngày.</div>';
    return h + D.mines.map(function (m) {
      var own = m.c === D.clan.id, days = 0;
      m.s.forEach(function (t) { if (m.c && t) days += Math.min(now - t, 6048e5) / 864e5; });
      var s = '<div class="tile" style="margin-top:8px"><b>Mỏ số ' + m.id + ': ' + (m.c ? esc(m.owner) : 'vô chủ') + '</b>' + m.s.length + '/6 slot' + (m.c ? ', lực thủ ' + n(m.def) + '<br>Chờ thu: ' + Y.map(function (y, i) { return n(days * y) + ' ' + TN[i]; }).join(', ') : '');
      if (boss) s += own ? '<div class="g2">' + btn('harvest:' + m.id, 'Thu hoạch', 1) + (m.s.length < 6 ? btn('slot:' + m.id, 'Mở slot') : '') + btn('def:' + m.id, 'Cập nhật đội thủ') + '</div>' : btn('take:' + m.id, m.c ? 'Tấn công' : 'Chiếm mỏ', 1);
      return s + '</div>';
    }).join('');
  }
  var CSS = '.box:has(#clRoot){max-width:760px;height:100%;border-radius:2px;padding:0;overflow:hidden}.box:has(#clRoot)>header{margin:0;padding:4px 4px 4px 12px;background:#0d1b22;border-bottom:1px solid var(--bronze)}.box:has(#clRoot) h2{font-size:14px}.box:has(#clRoot)>.bd{flex:1}' +
    '#clRoot{display:flex;flex-direction:column;min-height:100%;font:13px/1.4 system-ui,sans-serif}#clRoot .hd{display:flex;gap:10px;align-items:center;padding:8px 10px;background:linear-gradient(90deg,#263e47,#14242d);border-bottom:1px solid #98794b66}#clRoot .em{width:40px;height:40px;display:grid;place-items:center;border:1px solid var(--gold);font:20px Georgia;color:var(--gold);background:#0d1b22}#clRoot .hd b{display:block;color:var(--gold);font-size:15px}#clRoot .hd small{color:var(--mut)}' +
    '#clRoot .nv{display:flex;background:#0d1b22;border-bottom:1px solid #98794b66}#clRoot .nv button{flex:1;min-height:44px;background:none;border:0;border-bottom:2px solid transparent;color:var(--mut);font:inherit;cursor:pointer}#clRoot .nv button.on{color:var(--gold);border-bottom-color:var(--gold);background:#e4c27b1a}#clRoot .main{flex:1;min-width:0;padding:8px}' +
    '#clRoot .row{margin:0;padding:6px 8px;border:0;border-bottom:1px solid #98794b44}#clRoot .row:nth-child(even){background:#ffffff08}#clRoot .btn{border-radius:1px;margin-top:4px;padding:8px 10px;font:13px system-ui;background:#1a2d36;border:1px solid #98794b88}#clRoot .btn.pri{background:linear-gradient(#b78f50,#77552d)}#clRoot .tile{border-radius:1px;background:#14242d;border-color:#98794b88}#clRoot .note{border:0;border-left:3px solid var(--gold);border-radius:0;background:#e4c27b12;margin:0 0 6px}#clRoot h2{border-bottom:1px solid #98794b66;padding-bottom:3px}' +
    '@media(orientation:landscape){#clRoot .wrap{display:flex;flex:1}#clRoot .nv{flex-direction:column;width:128px;flex:none;border:0;border-right:1px solid #98794b66}#clRoot .nv button{flex:none;text-align:left;padding:0 10px;border-bottom:0;border-left:2px solid transparent}#clRoot .nv button.on{border-left-color:var(--gold)}}';
  /* Cờ 'sect' trong save: nhiệm vụ tông môn (req.flag) chỉ mở khi đang ở trong tông môn */
  function flag() {
    var Q = VG.quest; if (!D || !Q || !Q.C) return;
    var q = Q.ensure(Q.C.ST()), v = D.clan ? 1 : 0;
    if ((q.flags.sect | 0) !== v) { q.flags.sect = v; Q.C.persist(); Q.refresh(); }
  }
  function quests() {
    var Q = VG.quest, g0 = Q.fg; Q.fg = 0; var h = Q.list('sect'); Q.fg = g0;
    var st = Q.ensure(Q.C.ST());
    return (st.flags.sect ? '' : '<div class="note">Gia nhập tông môn để nhận nhiệm vụ.</div>') + h;
  }
  K.panel = function (msg) {
    var on = VG.acct.on(), c = D && D.clan;
    var tabs = [['home', 'Tổng quan'], ['quest', 'Nhiệm vụ'], ['mem', 'Thành viên'], ['mine', 'Mỏ']];
    var body;
    if (tab === 'quest') body = quests();
    else if (!on) body = '<div class="note">Cần đăng nhập tài khoản (Cấu hình → Tài khoản) để lập hoặc gia nhập tông môn.</div>';
    else if (!D) body = (busy ? '<p>Đang tải…</p>' : btn('reload', 'Tải lại'));
    else if (!c) body = input('clName', 'Tên tông môn mới (3–20 ký tự)') + btn('create', 'Lập tông môn', 1) + (D.list.map(function (x) { return btn('join:' + x.id, 'Gia nhập ' + esc(x.name) + '<small>Bậc ' + RK[x.rank] + ', ' + x.n + '/' + MEM[x.rank] + ' người</small>'); }).join('') || '<p>Chưa có tông môn nào.</p>');
    else body = tab === 'mem' ? members() : tab === 'mine' ? mines() : home();
    var head = '<div class="hd"><span class="em">宗</span><div><b>' + (c ? esc(c.name) : 'Chưa gia nhập tông môn') + '</b><small>' + (c ? 'Bậc ' + RK[c.rank] + ' · ' + D.members.length + '/' + MEM[c.rank] + ' đệ tử · ' + ROLE[D.role] : 'Tán tu') + '</small></div></div>';
    var nav = '<nav class="nv">' + tabs.map(function (t) { return '<button data-a="cl:tab:' + t[0] + '"' + (tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav>';
    return ['Tông môn', '<style>' + CSS + '</style><div id="clRoot">' + head + '<div class="wrap">' + nav + '<div class="main">' + (msg ? '<div class="note">' + esc(msg).replace(/Clan/g, 'Tông môn') + '</div>' : '') + body + '</div></div></div>'];
  };
  function view(msg) { var p = K.panel(msg); C.openModal(p[0], p[1]); }
  var busy = false;
  function call(body) {
    if (busy) return; busy = true;
    /* gửi bản save mới nhất trước khi lấy đội hình chiến đấu */
    var pre = body && (body.act === 'take' || body.act === 'def') ? VG.acct.upload(false) : Promise.resolve({ ok: 1 });
    pre.then(function (u) {
      if (!u.ok) return { err: u.err || 'Chưa lưu được tiến trình.' };
      return VG.acct.api('/clan', body ? 'POST' : 'GET', body);
    }).then(function (r) {
      busy = false;
      if (r.ok) { D = r; D.at = Date.now(); flag(); }
      if (document.getElementById('clRoot')) view(r.ok ? '' : r.err || 'Máy chủ chưa hỗ trợ Tông môn.');
    });
  }
  K.open = function () {
    var on = VG.acct.on(); if (!on) D = null;
    view(); if (on) { call(); view(); }
  };
  K.act = function (a) {
    var q = a.split(':'), act = q[1], v = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    if (act === 'tab') { tab = q[2]; return view(); }
    if (act === 'reload') return call();
    if ((act === 'leave' || act === 'kick' || act === 'lead') && !confirm('Bạn chắc chắn chứ?')) return;
    call({ act: act, id: +q[2] || 0, k: q[2] ? decodeURIComponent(q[2]) : '', name: v('clName'), type: v('clT'), n: +v('clN') });
  };
  K.init = function (ctx) { C = ctx; K.ready = true; };
})(window);
