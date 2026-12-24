/* vg-notice.js — Thông báo game từ máy chủ: băng thông báo + hộp thư 🔔.
   Nhận ngay qua WebSocket (vg-net.js gọi VG.notice.push), đồng thời hỏi máy chủ định kỳ để không sót.
   Không đọc/ghi save; chỉ lưu "đã đọc tới đâu" trong localStorage. */
(function (g) {
  var VG = g.VG = g.VG || {}, N = VG.notice = {}, d = g.document;
  var URL_ = g.VG_NOTICE_URL || 'https://msl.maninlove0056.workers.dev/api/notice';
  var list = [], queue = [], cur = null, timer = 0, last = 0, seq = 0, btn = null;
  function num(k) { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var read = num('vg_notice_read'), shown = num('vg_notice_shown'), session = {};
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function live() { var t = Date.now(); return list.filter(function (n) { return n.exp > t; }); }
  function badge() {
    if (!btn) return;
    var c = live().filter(function (n) { return n.id > read; }).length;
    var dot = btn.lastChild; dot.textContent = c; dot.style.display = c ? 'block' : 'none';
    btn.setAttribute('aria-label', c ? c + ' thông báo chưa đọc' : 'Thông báo');
  }
  function hide() { clearTimeout(timer); var b = d.getElementById('vgnBan'); if (b) b.remove(); cur = null; }
  function next() {
    if (cur || d.getElementById('vgnBox')) return;
    var n = queue.shift(); if (!n) return;
    cur = n; session[n.id] = 1; if (n.id > shown) { shown = n.id; set('vg_notice_shown', shown); }
    var b = el('div', n.level === 'quan' ? 'q' : ''); b.id = 'vgnBan'; b.setAttribute('role', n.level === 'quan' ? 'alert' : 'status');
    var body = el('button', 'm'); body.type = 'button'; body.appendChild(el('b', '', n.title)); body.appendChild(el('span', '', n.text));
    body.onclick = N.open;
    var x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Đóng thông báo');
    x.onclick = function () { hide(); next(); };
    b.appendChild(body); b.appendChild(x); d.body.appendChild(b);
    if (n.level !== 'quan') timer = setTimeout(function () { hide(); next(); }, 8000);
  }
  function enqueue(n) {
    if (session[n.id] || (cur && cur.id === n.id) || queue.some(function (q) { return q.id === n.id; })) return;
    if (n.level === 'quan') queue.unshift(n); else queue.push(n);
  }
  function apply(l) {
    list = l.slice().sort(function (a, b) { return b.id - a.id; });
    var ids = {}; live().forEach(function (n) { ids[n.id] = 1; });
    queue = queue.filter(function (n) { return ids[n.id]; });
    if (cur && !ids[cur.id]) hide();
    /* thường: hiện 1 lần; quan trọng: hiện lại mỗi lần vào game tới khi đọc */
    var fresh = live().filter(function (n) { return n.id > read && (n.level === 'quan' || n.id > shown); });
    var quan = fresh.filter(function (n) { return n.level === 'quan'; }), thuong = fresh.filter(function (n) { return n.level !== 'quan'; });
    quan.concat(thuong.slice(0, 1)).reverse().forEach(enqueue);
    badge(); next();
  }
  N.sync = function () {
    last = Date.now(); var s = ++seq;
    return fetch(URL_, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.list && s === seq) apply(j.list); }).catch(function () {});
  };
  N.push = function (m) {
    seq++; /* bỏ kết quả hỏi cũ đang bay, tránh ghi đè tin mới */
    if (m.del) return apply(list.filter(function (n) { return n.id !== m.del; }));
    if (m.n && m.n.id) { apply([m.n].concat(list.filter(function (n) { return n.id !== m.n.id; }))); enqueue(m.n); next(); }
  };
  N.close = function () { var b = d.getElementById('vgnBox'); if (b) b.remove(); next(); };
  N.open = function () {
    hide(); queue = []; var old = d.getElementById('vgnBox'); if (old) old.remove();
    var o = el('div'); o.id = 'vgnBox';
    var box = el('div', 'bx'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Thông báo');
    var h = el('header'); h.appendChild(el('h2', '', 'Thông báo'));
    var x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Đóng'); x.onclick = N.close; h.appendChild(x);
    var bd = el('div', 'bd'), L = live();
    L.forEach(function (n) {
      var a = el('article', (n.level === 'quan' ? 'q' : '') + (n.id > read ? ' new' : ''));
      a.appendChild(el('b', '', n.title)); a.appendChild(el('p', '', n.text));
      a.appendChild(el('small', '', new Date(n.ts).toLocaleString('vi-VN'))); bd.appendChild(a);
    });
    if (!L.length) bd.appendChild(el('p', '', 'Chưa có thông báo nào.'));
    box.appendChild(h); box.appendChild(bd); o.appendChild(box); d.body.appendChild(o);
    o.onclick = function (e) { if (e.target === o) N.close(); };
    x.focus();
    if (L.length) { read = L[0].id; set('vg_notice_read', read); badge(); }
  };
  function start() {
    var s = el('style');
    s.textContent = '#vgnBan{position:fixed;z-index:200;left:50%;transform:translateX(-50%);top:calc(46px + env(safe-area-inset-top,0px));width:min(440px,calc(100% - 16px));display:flex;align-items:stretch;background:#101d22f5;color:#f3e7c9;border:1px solid #e4c27b;border-radius:10px;box-shadow:0 6px 20px #000b;font:13px/1.4 Georgia,"Noto Serif",serif}' +
      '#vgnBan.q{border:2px solid #e0463c;background:#2a1416f7}#vgnBan .m{flex:1;min-width:0;text-align:left;background:none;border:0;color:inherit;font:inherit;padding:8px 12px;cursor:pointer}' +
      '#vgnBan b,#vgnBox b{display:block;color:#e4c27b;font-size:14px}#vgnBan span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line;overflow-wrap:anywhere}' +
      '#vgnBan .x{width:44px;flex:none;background:none;border:0;color:#f3e7c9;font-size:16px;cursor:pointer}' +
      '#vgnBox{position:fixed;inset:0;z-index:201;background:#000b;display:flex;align-items:center;justify-content:center;padding:calc(10px + env(safe-area-inset-top,0px)) 10px calc(10px + env(safe-area-inset-bottom,0px));font:14px/1.45 Georgia,"Noto Serif",serif;color:#f3e7c9}' +
      '#vgnBox .bx{width:100%;max-width:520px;max-height:100%;display:flex;flex-direction:column;background:linear-gradient(145deg,#263e47,#101d25);border:1px solid #e4c27b;border-radius:12px;padding:10px 12px}' +
      '#vgnBox header{display:flex;justify-content:space-between;align-items:center}#vgnBox h2{margin:0;font-size:16px;color:#e4c27b}' +
      '#vgnBox .x{width:44px;height:44px;border-radius:8px;border:1px solid #e4c27b;background:#65492e;color:#fff;cursor:pointer}' +
      '#vgnBox .bd{overflow:auto;min-height:0;margin-top:8px}#vgnBox article{padding:8px 10px;margin-bottom:7px;border:1px solid #806b48;border-radius:8px;background:#213842;-webkit-user-select:text;user-select:text}' +
      '#vgnBox article.q{border-color:#e0463c}#vgnBox article.new{border-left-width:5px}#vgnBox p{margin:3px 0;white-space:pre-line;overflow-wrap:anywhere}#vgnBox small{color:#aab8b7}';
    d.head.appendChild(s);
    var chat = d.getElementById('bNet'); /* nút 🔔 đứng cạnh nút chat 💬 trên thanh đầu */
    if (chat) {
      btn = el('button'); btn.id = 'bNotice'; btn.type = 'button'; btn.title = 'Thông báo'; btn.style.position = 'relative';
      btn.appendChild(el('em', '', '🔔'));
      var dot = el('b'); dot.style.cssText = 'position:absolute;right:-3px;bottom:-3px;min-width:14px;padding:0 3px;border-radius:8px;background:#c0392b;color:#fff;font:bold 9px/14px system-ui;display:none';
      btn.appendChild(dot); btn.onclick = N.open; chat.parentNode.insertBefore(btn, chat);
    }
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') N.close(); });
    d.addEventListener('visibilitychange', function () { if (!d.hidden && Date.now() - last > 30000) N.sync(); });
    /* có WebSocket thì hỏi thưa (5 phút), không có thì 1 phút */
    setInterval(function () { if (d.hidden) return; var on = VG.net && VG.net.state === 'on'; if (Date.now() - last >= (on ? 300000 : 60000) - 1000) N.sync(); }, 60000);
    N.sync();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})(typeof window != 'undefined' ? window : globalThis);
