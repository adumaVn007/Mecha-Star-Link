/* vg-account.js — Tài khoản + lưu tiến trình lên máy chủ (Cloudflare Worker).
   Không ghi đè save trên máy khi chưa được người chơi xác nhận. Không có tài khoản vẫn chơi bình thường.
   Cloud chỉ giữ 3 phiên bản gần nhất. Lưu ý: quên mật khẩu = mất bản đám mây (chưa có khôi phục qua email). */
(function (g) {
  var VG = g.VG = g.VG || {}, A = VG.acct = {};
  var API = 'https://msl.maninlove0056.workers.dev/api', K = 'vg_acct_v1', C = null, S = null, lastUp = '', busy = false, conflict = false, started = false;
  try { S = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { S = null; }
  if (S && !S.tok) S = null;
  function store() { try { S ? localStorage.setItem(K, JSON.stringify(S)) : localStorage.removeItem(K); } catch (e) {} }
  A.on = function () { return !!(S && S.tok); };
  A.user = function () { return S ? S.user : ''; };
  A.token = function () { return S ? S.tok : ''; };
  A.ver = function () { return S ? S.ver | 0 : 0; };
  A.synced = function () { return !!(S && S.sync); };
  A.markSynced = function () { if (S) { S.sync = 1; store(); } };
  A.init = function (ctx) { C = ctx; };
  function call(path, method, body, auth) {
    var ac = typeof AbortController != 'undefined' ? new AbortController() : null, t = ac && setTimeout(function () { ac.abort(); }, 15000), h = { 'Content-Type': 'application/json' };
    if (auth && S && S.tok) h.Authorization = 'Bearer ' + S.tok;
    return fetch(API + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined, signal: ac ? ac.signal : undefined })
      .then(function (r) { return r.text().then(function (tx) { var j; try { j = JSON.parse(tx); } catch (e) { j = {}; } j._s = r.status; return j; }); })
      .catch(function () { return { err: 'Không kết nối được máy chủ.', _s: 0 }; })
      .then(function (j) { if (t) clearTimeout(t); if (auth && j._s === 401) A.expire(); return j; });
  }
  A.expire = function () { if (!S) return; S = null; store(); conflict = false; if (C && C.onExpire) try { C.onExpire(); } catch (e) {} };
  function got(j) { if (j && j.token) { S = { user: j.user, tok: j.token, ver: 0, sync: 0 }; store(); conflict = false; lastUp = ''; } return j; }
  A.register = function (u, p) { return call('/register', 'POST', { user: u, pass: p }).then(got); };
  A.login = function (u, p) { return call('/login', 'POST', { user: u, pass: p }).then(got); };
  A.logout = function () { var p = A.on() ? call('/logout', 'POST', null, true) : Promise.resolve(); return p.then(function () { S = null; store(); conflict = false; }); };
  /* đổi mật khẩu: cần máy chủ có POST /api/password {user, old, pass} */
  A.changePassword = function (u, oldp, newp) { return call('/password', 'POST', { user: u, old: oldp, pass: newp }, true); };
  A.health = function () {
    var ac = typeof AbortController != 'undefined' ? new AbortController() : null, t = ac && setTimeout(function () { ac.abort(); }, 8000);
    return fetch(API.replace(/\/api$/, '') + '/health', { signal: ac ? ac.signal : undefined }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (t) clearTimeout(t); return j; });
  };
  A.me = function () { return call('/me', 'GET', null, true); };
  /* bản chụp tiến trình để gửi lên: bỏ danh sách quái (thế giới chung tự đồng bộ lại) */
  function snap() { C.persist(); var o = Object.assign({}, C.ST()); delete o.events; return o; }
  A.upload = function (force) {
    if (!A.on()) return Promise.resolve({ err: 'Chưa đăng nhập.' }); if (busy) return Promise.resolve({ err: 'Đang đồng bộ.' });
    busy = true; var sv = snap(), sig = JSON.stringify(sv);
    return call('/save', 'PUT', { base: S.ver | 0, force: force ? 1 : 0, save: sv }, true).then(function (j) {
      busy = false;
      if (j.ok) { S.ver = j.ver; S.sync = 1; store(); conflict = false; lastUp = sig; }
      else if (j._s === 409) conflict = true;
      return j;
    });
  };
  A.download = function (ver) { return call('/save' + (ver ? '?ver=' + ver : ''), 'GET', null, true); };
  /* gọi sau khi người chơi xác nhận dùng bản đám mây */
  A.adopt = function (j) { if (S && j && j.ver) { S.ver = j.ver; S.sync = 1; store(); } };
  /* ===== Báo nguồn gốc tài sản cho máy chủ (hạ quái / nhiệm vụ / thành tựu) → cộng "hạn mức" được gửi vào Kho & Chợ.
     Hàng đợi lưu trong máy, gửi lần lượt; chưa đăng nhập thì không báo (tài sản đó không đủ điều kiện vào chợ). ===== */
  var QK = 'vg_econ_q', flushing = false, nextFlush = 0;
  function qload() { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch (e) { return []; } }
  function qsave(q) { try { localStorage.setItem(QK, JSON.stringify(q.slice(-100))); } catch (e) {} }
  A.api = function (path, method, body) { return call(path, method || 'GET', body, true); };
  A.report = function (kind, payload) {
    if (!A.on()) return; var q = qload(); q.push({ u: S.user, k: kind, p: payload, t: Date.now() }); qsave(q); A.flush();
  };
  A.pending = function () { var u = A.user(); return qload().filter(function (x) { return x.u === u; }).length; };
  A.flush = function () {
    if (flushing || !A.on() || Date.now() < nextFlush) return;
    var q = qload(), it = null; for (var i = 0; i < q.length; i++) if (q[i].u === S.user) { it = q[i]; break; } if (!it) return;
    var path = { kill: '/econ/kill', quest: '/econ/quest', ach: '/econ/ach' }[it.k]; if (!path) return;
    flushing = true;
    call(path, 'POST', it.p, true).then(function (j) {
      flushing = false;
      var retry = j._s === 0 || j._s >= 500 || j._s === 401 || j._s === 429; /* mạng lỗi / máy chủ bận / đang giãn nhịp: giữ lại */
      if (j._s === 429) nextFlush = Date.now() + 13000; else if (retry) nextFlush = Date.now() + 30000;
      if (!retry) { var q2 = qload(), k = -1; q2.forEach(function (x, n) { if (k < 0 && x.t === it.t && x.k === it.k && x.u === it.u) k = n; }); if (k >= 0) q2.splice(k, 1); qsave(q2); if (j.ok && C && C.onCredit) try { C.onCredit(j); } catch (e) {} A.flush(); }
    });
  };
  setInterval(function () { A.flush(); }, 15000);
  /* tự đồng bộ: chỉ sau khi người chơi đã chọn bản nào được dùng (sync=1) và không có xung đột */
  A.autoStart = function () {
    if (started) return; started = true;
    function tick() {
      if (!A.on() || !S.sync || conflict || busy || !C) return;
      var s; try { s = JSON.stringify(snap()); } catch (e) { return; } if (s === lastUp) return;
      A.upload(false).then(function (j) { if (j && j._s === 409 && C.onConflict) C.onConflict(j); });
    }
    setInterval(tick, 120000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) tick(); });
  };
})(typeof window != 'undefined' ? window : globalThis);
