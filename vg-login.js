/* vg-login.js — Màn hình đăng nhập toàn trang cho máy chủ (đăng ký, đăng nhập, đổi mật khẩu).
   Dùng VG.acct (vg-account.js) — không tự lưu mật khẩu, không tạo dữ liệu giả. Hình nền: assets/ui/login-bg.svg.
   "Chơi offline" vẫn giữ nguyên cách chơi cũ (không cần tài khoản). */
(function (g) {
  var VG = g.VG = g.VG || {}, L = VG.login = {}, C = null, root = null, st = null, SKIP = 'vg_login_skip';
  var A = function () { return VG.acct; };
  var USER_RE = /^[A-Za-z0-9_.\-]{3,20}$/;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var CSS = '#vgl{position:fixed;inset:0;z-index:100;overflow-y:auto;-webkit-overflow-scrolling:touch;color:#f3e7c9;font:14px/1.45 Georgia,"Noto Serif","Times New Roman",serif;background:#0a1117 url(assets/ui/login-bg.svg) center/cover no-repeat;user-select:text;-webkit-user-select:text}' +
    '#vgl::before{content:"";position:fixed;inset:0;background:radial-gradient(ellipse at 50% 45%,#0a111700 0,#0a1117b0 100%);pointer-events:none}' +
    '#vgl .w{position:relative;min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:calc(18px + env(safe-area-inset-top,0px)) calc(16px + env(safe-area-inset-right,0px)) calc(18px + env(safe-area-inset-bottom,0px)) calc(16px + env(safe-area-inset-left,0px))}' +
    '#vgl .hero{text-align:center}#vgl h1{margin:0;font:italic bold clamp(40px,11vw,68px)/1 Georgia,serif;letter-spacing:.04em;color:#f6dc9a;text-shadow:0 0 24px #e4c27b88,0 2px 0 #4a3a28}' +
    '#vgl .sub{margin:6px 0 0;font-size:12px;letter-spacing:.42em;color:#9fe6c8;text-indent:.42em}' +
    '#vgl .srv{display:inline-flex;align-items:center;gap:8px;margin-top:12px;padding:5px 14px;border-radius:20px;background:#101d22cc;border:1px solid #98794b;font-size:12px;color:#aab8b7}' +
    '#vgl .srv i{width:8px;height:8px;border-radius:50%;background:#777;display:inline-block}#vgl .srv.ok i{background:#77c5a6;box-shadow:0 0 8px #77c5a6}#vgl .srv.full i{background:#e0794a}#vgl .srv.bad i{background:#c0584f}' +
    '#vgl .card{position:relative;width:100%;max-width:400px;padding:16px 16px 14px;background:linear-gradient(145deg,#263e47f2,#101d25f2);border:1px solid #98794b;border-radius:12px;box-shadow:0 10px 40px #000c,inset 0 0 0 1px #e4c27b33;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
    '#vgl .card::before,#vgl .card::after{content:"";position:absolute;width:12px;height:12px;border:1px solid #e4c27b;opacity:.8;pointer-events:none}#vgl .card::before{left:5px;top:5px;border-right:0;border-bottom:0}#vgl .card::after{right:5px;bottom:5px;border-left:0;border-top:0}' +
    '#vgl .tabs{display:flex;gap:6px;margin-bottom:12px}#vgl .tabs button{flex:1;min-height:44px;border-radius:8px;border:1px solid #8d754b;background:#1a2d36;color:#f3e7c9;font:inherit;font-size:14px;cursor:pointer}#vgl .tabs button[aria-selected=true]{background:linear-gradient(#b68d4d,#75542c);font-weight:bold}' +
    '#vgl h2{margin:0 0 10px;font-size:16px;color:#e4c27b}#vgl label{display:block;margin:10px 0 4px;font-size:12px;color:#aab8b7;letter-spacing:.03em}' +
    '#vgl .f{position:relative}#vgl input[type=text],#vgl input[type=password]{width:100%;min-height:48px;padding:10px 12px;border-radius:8px;border:1px solid #8d754b;background:#0d1b22;color:#f3e7c9;font:inherit;font-size:16px}#vgl .f input{padding-right:52px}' +
    '#vgl input:focus-visible,#vgl button:focus-visible{outline:2px solid #e4c27b;outline-offset:2px}' +
    '#vgl .eye{position:absolute;right:2px;top:2px;width:46px;height:44px;border:0;background:none;color:#aab8b7;font-size:18px;cursor:pointer}' +
    '#vgl .hint{margin:4px 0 0;font-size:11px;color:#8a9a99}' +
    '#vgl .msg{margin:10px 0 0;min-height:18px;font-size:13px;color:#ff9b8a}#vgl .msg.ok{color:#9fe6c8}' +
    '#vgl .go{display:block;width:100%;min-height:50px;margin-top:10px;border-radius:8px;border:1px solid #c9a25e;background:linear-gradient(#b78f50,#77552d);color:#fff;font:bold 16px Georgia,serif;cursor:pointer}#vgl .go:disabled{opacity:.5;cursor:default}' +
    '#vgl .lk{display:block;width:100%;min-height:44px;margin-top:6px;border:0;background:none;color:#e4c27b;font:inherit;font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}' +
    '#vgl .alt{display:flex;gap:8px;margin-top:4px;border-top:1px dotted #776644;padding-top:4px}#vgl .alt .lk{flex:1;margin-top:0;font-size:13px}#vgl .alt .lk[data-act=offline]{color:#aab8b7}#vgl .msg:empty{display:none}' +
    '#vgl .row{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px dotted #776644;font-size:13px}#vgl .row span:first-child{color:#aab8b7}' +
    '#vgl p.t{margin:0 0 8px;color:#aab8b7;font-size:13px}' +
    '@media(min-width:760px) and (orientation:landscape){#vgl .w{flex-direction:row;gap:56px}#vgl .hero{text-align:left}}' +
    '@media(max-height:480px){#vgl .card{padding:12px 14px 8px}#vgl .tabs{margin-bottom:6px}#vgl .tabs button{min-height:40px}#vgl label{margin:6px 0 3px}#vgl input[type=text],#vgl input[type=password]{min-height:44px}#vgl .eye{height:40px}#vgl .go{min-height:46px;margin-top:8px}#vgl .hint{display:none}#vgl .msg{margin-top:6px}#vgl .w{flex-direction:row;gap:28px;justify-content:space-around}#vgl .hero{text-align:left}#vgl h1{font-size:40px}#vgl .card{max-width:360px}}' +
    '@media(prefers-reduced-motion:no-preference){#vgl .card{animation:vglin .5s ease both}@keyframes vglin{from{opacity:0;transform:translateY(10px)}}}';

  L.init = function (ctx) { C = ctx; };
  L.skipped = function () { try { return sessionStorage.getItem(SKIP) === '1'; } catch (e) { return false; } };
  L.close = function () { if (root) { root.remove(); root = null; var s = document.getElementById('vgl-css'); if (s) s.remove(); } if (C && C.onClose) C.onClose(); };

  function set(patch) { Object.keys(patch).forEach(function (k) { st[k] = patch[k]; }); draw(); }
  function fld(id, label, type, extra) {
    var pw = type === 'password';
    return '<label for="' + id + '">' + label + '</label><div class="f"><input id="' + id + '" type="' + (pw ? 'password' : 'text') + '" ' + (extra || '') + '>' + (pw ? '<button type="button" class="eye" data-eye="' + id + '" aria-label="Hiện / ẩn mật khẩu">👁</button>' : '') + '</div>';
  }
  function status() {
    var el = root && root.querySelector('.srv'); if (!el) return;
    A().health().then(function (h) {
      if (!root) return; el = root.querySelector('.srv'); if (!el) return;
      if (!h || typeof h.online !== 'number') { el.className = 'srv bad'; el.lastChild.textContent = 'Không kết nối được máy chủ'; return; }
      var full = h.online >= (h.max || 50); el.className = 'srv ' + (full ? 'full' : 'ok');
      el.lastChild.textContent = 'Máy chủ · ' + h.online + '/' + (h.max || 50) + ' người' + (full ? ' · đã đầy' : ' đang trực tuyến');
    });
  }
  function draw() {
    var m = st.mode, h = '';
    if (m === 'choose') {
      var c = st.cloud, ST = C.ST(), mine = (ST && ST.char && ST.char.name) || 'Chưa tạo nhân vật';
      h = '<h2>☁ Chọn bản tiến trình</h2><p class="t">Tài khoản này đã có tiến trình trên máy chủ.</p><div class="row"><span>Máy chủ (v' + (c.ver | 0) + ')</span><span>' + esc(c.name || '?') + ' · ' + esc(C.rank(c.lv | 0)) + '</span></div><div class="row"><span>Máy này</span><span>' + esc(mine) + (ST && ST.p ? ' · ' + esc(C.rank(ST.p.lv)) : '') + '</span></div>' +
        '<button class="go" data-act="cloud">Dùng bản máy chủ</button><button class="lk" data-act="local">Giữ bản trên máy này (ghi đè máy chủ)</button><div class="msg" role="status">' + esc(st.msg) + '</div>';
    } else {
      var tabs = '<div class="tabs" role="tablist"><button type="button" role="tab" data-mode="login" aria-selected="' + (m === 'login') + '">Đăng nhập</button><button type="button" role="tab" data-mode="reg" aria-selected="' + (m === 'reg') + '">Đăng ký</button></div>';
      if (m === 'pw') {
        h = '<h2>🔑 Đổi mật khẩu</h2>' + fld('lU', 'Tên đăng nhập', 'text', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(st.user) + '"') + fld('lO', 'Mật khẩu hiện tại', 'password', 'maxlength="100" autocomplete="current-password"') + fld('lP', 'Mật khẩu mới (từ 8 ký tự)', 'password', 'maxlength="100" autocomplete="new-password"') + fld('lP2', 'Nhập lại mật khẩu mới', 'password', 'maxlength="100" autocomplete="new-password"') +
          '<div class="msg' + (st.ok ? ' ok' : '') + '" role="status">' + esc(st.msg) + '</div><button class="go" data-act="submit"' + (st.busy ? ' disabled' : '') + '>Đổi mật khẩu</button><button class="lk" data-mode="login">← Quay lại đăng nhập</button>';
      } else {
        var reg = m === 'reg';
        h = tabs + fld('lU', 'Tên đăng nhập', 'text', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(st.user) + '"') + fld('lP', 'Mật khẩu', 'password', 'maxlength="100" autocomplete="' + (reg ? 'new-password' : 'current-password') + '"') +
          (reg ? fld('lP2', 'Nhập lại mật khẩu', 'password', 'maxlength="100" autocomplete="new-password"') + '<p class="hint">Tên 3–20 ký tự: chữ, số, _ . - · Mật khẩu từ 8 ký tự. Chưa có khôi phục qua email: quên mật khẩu sẽ mất bản lưu trên máy chủ.</p>' : '') +
          '<div class="msg' + (st.ok ? ' ok' : '') + '" role="status">' + esc(st.msg) + '</div><button class="go" data-act="submit"' + (st.busy ? ' disabled' : '') + '>' + (reg ? 'Tạo tài khoản' : 'Vào game') + '</button>' + '<div class="alt">' + (reg ? '' : '<button class="lk" data-mode="pw">Đổi mật khẩu</button>') + '<button class="lk" data-act="offline">Chơi offline</button></div>';
      }
      if (m === 'pw') h += '<div class="alt"><button class="lk" data-act="offline">Chơi offline</button></div>';
    }
    var keep = {}; ['lU', 'lP', 'lP2', 'lO'].forEach(function (i) { var e = root.querySelector('#' + i); if (e) keep[i] = e.value; });
    root.querySelector('.card').innerHTML = h;
    ['lU', 'lP', 'lP2', 'lO'].forEach(function (i) { var e = root.querySelector('#' + i); if (e && keep[i] != null) e.value = keep[i]; });
    var f = root.querySelector('#lU'); if (f && !f.value) f.focus();
  }
  function val(id) { var e = root.querySelector('#' + id); return e ? e.value : ''; }
  function fail(msg) { st.busy = false; st.ok = false; st.msg = msg; draw(); }

  function submit() {
    if (st.busy) return; var m = st.mode, u = val('lU').trim(), pw = val('lP');
    st.user = u;
    if (!USER_RE.test(u)) return fail('Tên đăng nhập 3–20 ký tự: chữ, số, _ . -');
    if (m === 'pw') {
      var o = val('lO'), p2 = val('lP2');
      if (!o) return fail('Hãy nhập mật khẩu hiện tại.');
      if (pw.length < 8) return fail('Mật khẩu mới phải từ 8 ký tự.');
      if (pw !== p2) return fail('Hai mật khẩu mới không khớp.');
      if (pw === o) return fail('Mật khẩu mới phải khác mật khẩu cũ.');
      st.busy = true; st.msg = 'Đang xử lý…'; st.ok = true; draw();
      return A().changePassword(u, o, pw).then(function (j) {
        if (j && j.ok) { st.busy = false; st.mode = 'login'; st.ok = true; st.msg = 'Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.'; draw(); }
        else fail(j && j._s === 404 ? 'Máy chủ chưa hỗ trợ đổi mật khẩu (thiếu /api/password).' : ((j && j.err) || 'Đổi mật khẩu thất bại.'));
      });
    }
    var reg = m === 'reg';
    if (pw.length < 8) return fail('Mật khẩu phải từ 8 ký tự.');
    if (reg && pw !== val('lP2')) return fail('Hai mật khẩu không khớp.');
    st.busy = true; st.msg = 'Đang xử lý…'; st.ok = true; draw();
    (reg ? A().register(u, pw) : A().login(u, pw)).then(function (j) {
      if (!j || !j.token) return fail((j && j.err) || 'Thất bại.');
      if (C.toast) C.toast((reg ? 'Đã tạo tài khoản ' : 'Đã đăng nhập ') + j.user);
      if (C.net) C.net();
      A().me().then(function (me) {
        if (!me || !me.ok) { L.close(); return; }
        if (me.ver > 0) { st.busy = false; st.mode = 'choose'; st.cloud = me; st.msg = ''; draw(); }
        else A().upload(true).then(function () { L.close(); });
      });
    });
  }
  function choose(cloud) {
    if (st.busy) return; st.busy = true; st.msg = 'Đang xử lý…'; draw();
    if (!cloud) return A().upload(true).then(function (j) { if (j && j.ok) L.close(); else { st.busy = false; st.msg = (j && j.err) || 'Lưu thất bại.'; draw(); } });
    A().download().then(function (j) {
      if (!j || !j.ok || !j.save) { st.busy = false; st.msg = (j && j.err) || 'Không tải được bản lưu.'; return draw(); }
      A().adopt(j); VG.game.setSave(j.save); location.reload();
    });
  }
  function onClick(e) {
    var b = e.target.closest('button'); if (!b) return; e.preventDefault();
    if (b.dataset.mode) { set({ mode: b.dataset.mode, msg: '', ok: false }); }
    else if (b.dataset.eye) { var i = root.querySelector('#' + b.dataset.eye); if (i) i.type = i.type === 'password' ? 'text' : 'password'; }
    else if (b.dataset.act === 'offline') { try { sessionStorage.setItem(SKIP, '1'); } catch (x) {} L.close(); }
    else if (b.dataset.act === 'cloud') choose(true);
    else if (b.dataset.act === 'local') choose(false);
    else if (b.dataset.act === 'submit') submit();
  }
  /* mở màn hình đăng nhập (mode: 'login' | 'reg' | 'pw') */
  L.open = function (mode) {
    if (root) return; if (!C || !A()) return;
    st = { mode: mode || 'login', user: '', msg: '', ok: false, busy: false, cloud: null };
    var s = document.createElement('style'); s.id = 'vgl-css'; s.textContent = CSS; document.head.appendChild(s);
    root = document.createElement('div'); root.id = 'vgl'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Đăng nhập Vân Giáp');
    root.innerHTML = '<div class="w"><div class="hero"><h1>Vân Giáp</h1><p class="sub">MECHA STAR LINK</p><div class="srv" aria-live="polite"><i></i><span>Đang kiểm tra máy chủ…</span></div></div><form class="card" novalidate></form></div>';
    document.body.appendChild(root);
    root.addEventListener('click', onClick);
    root.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); if (st.mode !== 'choose') submit(); });
    draw(); status();
  };
  /* gọi 1 lần khi game đã nạp xong save: chưa đăng nhập (và chưa chọn chơi offline) → hiện màn hình; đang đăng nhập → kiểm tra phiên */
  L.gate = function () {
    if (!A()) return;
    if (A().on()) { A().me().then(function (m) { if (m && m._s === 401 && !A().on()) L.open('login'); }); return; }
    if (!L.skipped()) L.open('login');
  };
})(typeof window != 'undefined' ? window : globalThis);
