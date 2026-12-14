/* vg-clan.js — giao diện Clan + Mỏ linh thạch (cần tài khoản). Dùng khung .tabs/.row/.btn có sẵn. */
(function (g) {
  var VG = g.VG = g.VG || {}, K = VG.clan = {}, C, D = null, tab = 'home';
  var T = ['thuong', 'trung', 'cao', 'sieu'], TN = ['Sơ', 'Trung', 'Cao', 'Siêu'], Y = [100, 50, 10, 1];
  var RK = ['', 'Hoàng', 'Huyền', 'Địa', 'Thiên', 'Thánh', 'Thần'], MEM = [0, 15, 20, 25, 30, 35, 45];
  var NEED = [0, 0, 10000, 30000, 75000, 180000, 400000], COST = ['', '', '100.000 Sơ', '300.000 Sơ', '50.000 Trung', '100.000 Trung', '20.000 Cao'];
  var ROLE = ['Thành viên', 'Phó Clan', 'Chủ Clan'];
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var n = function (v) { return Math.floor(v || 0).toLocaleString('vi-VN'); };
  var btn = function (a, t, pri) { return '<button class="btn' + (pri ? ' pri' : '') + '" data-a="cl:' + a + '">' + t + '</button>'; };
  var row = function (a, b) { return '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>'; };
  var input = function (id, ph, type) { return '<input id="' + id + '" type="' + (type || 'text') + '" placeholder="' + ph + '" style="width:100%;min-height:44px;font-size:16px;margin-top:7px;padding:0 8px;background:#14242d;color:var(--txt);border:1px solid #8d754b;border-radius:8px;user-select:text;-webkit-user-select:text">'; };
  function home() {
    var c = D.clan, boss = D.role > 0, h = row('Bậc', RK[c.rank]) + row('Sĩ số', D.members.length + ' / ' + MEM[c.rank]) +
      row('Clan EXP', n(c.exp) + (c.rank < 6 ? ' / ' + n(NEED[c.rank + 1]) : ' (tối đa)')) + row('EXP đóng góp hôm nay', n(D.donated) + ' / 2.000') +
      row('Quỹ Clan', T.map(function (k, i) { return n(c.t[k]) + ' ' + TN[i]; }).join(', '));
    h += D.checked ? '<div class="note">Đã điểm danh hôm nay.</div>' : btn('checkin', 'Điểm danh (+20 EXP)', 1);
    h += '<select id="clT" class="btn">' + T.map(function (k, i) { return '<option value="' + k + '">' + TN[i] + ' cấp linh thạch</option>'; }).join('') + '</select>' + input('clN', 'Số lượng lấy từ Kho của bạn', 'number') + btn('donate', 'Đóng góp vào quỹ');
    if (boss && c.rank < 6) h += btn('upgrade', 'Thăng bậc ' + RK[c.rank + 1] + '<small>Cần ' + n(NEED[c.rank + 1]) + ' EXP và ' + COST[c.rank + 1] + ' từ quỹ</small>');
    return h + btn('leave', 'Rời Clan');
  }
  function members() {
    return D.members.map(function (m) {
      var k = encodeURIComponent(m.k), can = m.k !== D.me && m.role < D.role;
      return row(esc(m.name) + ' (' + ROLE[m.role] + ')', '') + (can ? '<div class="g2">' + (D.role === 2 ? btn((m.role ? 'member:' : 'vice:') + k, m.role ? 'Bãi chức Phó' : 'Phong Phó') + btn('lead:' + k, 'Nhường Chủ') : '') + btn('kick:' + k, 'Mời ra') + '</div>' : '');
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
  function view(msg) {
    var h = '<div id="clRoot">' + (msg ? '<div class="note">' + esc(msg) + '</div>' : '');
    if (!D) h += btn('reload', 'Tải lại');
    else if (!D.clan) h += input('clName', 'Tên Clan mới (3–20 ký tự)') + btn('create', 'Lập Clan', 1) + (D.list.map(function (c) { return btn('join:' + c.id, 'Gia nhập ' + esc(c.name) + '<small>' + RK[c.rank] + ', ' + c.n + '/' + MEM[c.rank] + ' người</small>'); }).join('') || '<p>Chưa có Clan nào.</p>');
    else h += '<div class="tabs">' + [['home', 'Tổng quan'], ['mem', 'Thành viên'], ['mine', 'Mỏ']].map(function (t) { return '<button data-a="cl:tab:' + t[0] + '"' + (tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>' + (tab === 'mem' ? members() : tab === 'mine' ? mines() : home());
    C.openModal(D && D.clan ? 'Clan ' + D.clan.name : 'Clan', h + '</div>');
  }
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
      if (r.ok) { D = r; D.at = Date.now(); }
      if (document.getElementById('clRoot')) view(r.ok ? '' : r.err || 'Máy chủ chưa hỗ trợ Clan.');
    });
  }
  K.open = function () {
    if (!VG.acct.on()) return C.toast('Cần đăng nhập tài khoản (Cấu hình → Tài khoản).');
    C.openModal('Clan', '<div id="clRoot"><p>Đang tải…</p></div>'); call();
  };
  K.act = function (a) {
    var q = a.split(':'), act = q[1], v = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    if (act === 'tab') { tab = q[2]; return view(); }
    if (act === 'reload') return call();
    if ((act === 'leave' || act === 'kick' || act === 'lead') && !confirm('Bạn chắc chắn chứ?')) return;
    call({ act: act, id: +q[2] || 0, k: q[2] ? decodeURIComponent(q[2]) : '', name: v('clName'), type: v('clT'), n: +v('clN') });
  };
  K.init = function (ctx) { C = ctx; };
})(window);
