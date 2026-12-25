/* vg-trade.js — giao dịch trực tiếp giữa 2 người chơi đứng gần nhau (cách tối đa 2 ô). */
(function (g) {
  var VG = g.VG = g.VG || {}, C, T = null, S = null, open = false, busy = false, msg = '', btn, box, last = 0, RANGE = 2;
  var TN = { thuong: 'LT Thường', trung: 'LT Trung', cao: 'LT Cao', sieu: 'LT Siêu' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var label = function (k, i) { return k === 'st' ? TN[i] : (VG.bag.nameOf(i) || i); };
  function near() {
    var p = C.ST() && C.ST().pos; if (!p) return [];
    return VG.net.list().filter(function (q) { return Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) <= RANGE; });
  }
  function call(op, extra) {
    if (busy && op === 'poll') return; busy = true;
    VG.acct.api('/econ/trade', 'POST', Object.assign({ op: op, me: VG.net.myId() }, extra)).then(function (j) {
      busy = false;
      if (!j || !j.ok) { msg = (j && j.err) || 'Lỗi kết nối.'; return draw(); }
      var old = JSON.stringify([T, S]); T = j.t; S = j.s; if (j.msg) msg = j.msg;
      if (T && T.invited && !open) C.toast('Có người muốn giao dịch với bạn.');
      if (op !== 'poll' || j.msg || old !== JSON.stringify([T, S])) draw();
    }).catch(function () { busy = false; });
  }
  function list(o) { var a = []; ['st', 'it'].forEach(function (k) { Object.keys(o[k]).forEach(function (i) { a.push('<li>' + o[k][i] + '× ' + esc(label(k, i)) + '</li>'); }); }); return '<ul>' + (a.join('') || '<li>(trống)</li>') + '</ul>'; }
  function b(a, t, off) { return '<button data-t="' + a + '"' + (off ? ' disabled' : '') + ' style="min-height:44px;padding:8px 14px;margin:4px">' + t + '</button>'; }
  function draw() {
    box.style.display = open ? 'block' : 'none'; if (!open) return;
    var h = '<h3>🤝 Giao dịch</h3>' + (msg ? '<p>' + esc(msg) + '</p>' : '');
    if (!T) h += near().map(function (q) { return b('inv:' + q.id, 'Mời ' + esc(q.name)); }).join('') || '<p>Không có người chơi nào trong 2 ô.</p>';
    else if (T.invited) h += '<p><b>' + esc(T.name) + '</b> mời bạn giao dịch.</p>' + b('accept', 'Đồng ý') + b('cancel', 'Từ chối');
    else if (T.waiting) h += '<p>Đang chờ đối phương đồng ý…</p>' + b('cancel', 'Hủy');
    else if (T.done) h += '<p>✅ Giao dịch thành công. Đồ nhận được nằm trong Kho (Chợ → Kho).</p>' + b('cancel', 'Đóng phiên');
    else {
      h += '<p>Đối tác (tài khoản): <b>' + esc(T.name) + '</b></p><b>Bạn đưa' + (T.lock[0] ? ' 🔒' : '') + '</b>';
      ['st', 'it'].forEach(function (k) { Object.keys(S[k]).forEach(function (i) { if (S[k][i] > 0) h += '<label style="display:flex;justify-content:space-between;margin:4px 0">' + esc(label(k, i)) + ' (' + S[k][i] + ')<input type="number" min="0" max="' + S[k][i] + '" data-k="' + k + '" data-i="' + esc(i) + '" value="' + (T.mine[k][i] || 0) + '" style="width:80px;min-height:36px"></label>'; }); });
      h += b('offer', 'Cập nhật đề nghị') + list(T.mine) + '<b>Đối phương đưa' + (T.lock[1] ? ' 🔒' : '') + '</b>' + list(T.theirs) +
        b('lock', 'Khóa', T.lock[0]) + b('confirm', T.ok[0] ? 'Đã xác nhận, chờ đối phương' : 'Xác nhận đổi', !(T.lock[0] && T.lock[1]) || T.ok[0]) + b('cancel', 'Hủy') +
        '<p><small>Chỉ đồ đã gửi vào Kho mới đổi được (Chợ → Gửi).</small></p>';
    }
    box.innerHTML = h + b('close', 'Thu nhỏ');
  }
  function click(e) {
    var t = e.target.closest('[data-t]'); if (!t) return; var a = t.getAttribute('data-t'); msg = '';
    if (a === 'close') { open = false; return draw(); }
    if (a.indexOf('inv:') === 0) return call('invite', { to: a.slice(4) });
    if (a === 'offer') { var o = { st: {}, it: {} }; box.querySelectorAll('input').forEach(function (n) { var v = Math.floor(+n.value); if (v > 0) o[n.dataset.k][n.dataset.i] = v; }); return call('offer', { g: o }); }
    call(a, { rev: T && T.rev });
  }
  function tick() {
    var on = VG.acct.on() && VG.net.state === 'on', n = on ? near() : [];
    btn.style.display = on && (n.length || T) ? 'block' : 'none';
    if (!on) { T = null; open = false; return draw(); }
    if (T && !T.done && !T.invited && T.peer && !n.some(function (q) { return q.id === T.peer; })) { msg = 'Hai người đã đứng xa nhau.'; return call('cancel'); }
    if ((n.length || T) && Date.now() - last >= (open ? 2000 : 4000)) { last = Date.now(); call('poll'); }
  }
  VG.trade = { init: function (ctx) {
    C = ctx;
    btn = document.createElement('button'); btn.textContent = '🤝 Giao dịch';
    btn.style.cssText = 'display:none;position:fixed;z-index:8;right:8px;bottom:calc(70px + env(safe-area-inset-bottom,0px));min-height:46px;padding:0 14px;border-radius:10px;border:1px solid #e4c27b;background:#263e47;color:#f3e7c9;font:bold 14px system-ui';
    box = document.createElement('div');
    box.style.cssText = 'display:none;position:fixed;z-index:30;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,94vw);max-height:86dvh;overflow:auto;padding:12px;border-radius:12px;border:1px solid #e4c27b;background:#14242d;color:#f3e7c9;font:14px system-ui';
    btn.onclick = function () { open = true; msg = ''; draw(); }; box.onclick = click;
    document.body.appendChild(btn); document.body.appendChild(box); setInterval(tick, 1000);
  } };
})(window);
