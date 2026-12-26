/* vg-net.js — Thế giới chung (giai đoạn 1): thấy người chơi khác trên bản đồ + chat thế giới.
   Kết nối WebSocket tới Cloudflare Worker. Không đọc/ghi save, không gửi linh thạch/vật phẩm.
   Server tắt hoặc mất mạng -> game offline chạy như cũ (tự thử kết nối lại, không báo lỗi). */
(function (g) {
  var VG = g.VG = g.VG || {}, N = VG.net = {};
  var WS = 'wss://msl.maninlove0056.workers.dev/ws', K_ON = 'vg_net_on', K_PID = 'vg_net_pid';
  var C = null, ws = null, tmr = 0, hbT = 0, tries = 0, lastPong = 0, started = false, stopped = false;
  var sent = { x: -1, y: -1, t: 0 }, lastTick = 0, me = '';
  var mir = {}, pend = [], hostId = null, evOK = false;
  N.bossDown = {}; N.BOSS_MS = 600000; /* boss dùng chung: mỗi "ngày hồi sinh" = 10 phút thực */
  N.peers = {}; N.chat = []; N.state = 'off'; N.online = 0; N.max = 50;
  try { N.on = localStorage.getItem(K_ON) !== '0'; } catch (e) { N.on = true; }
  function pid() {
    var p = ''; try { p = localStorage.getItem(K_PID) || ''; } catch (e) {}
    if (!p) { p = (Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 32); try { localStorage.setItem(K_PID, p); } catch (e) {} }
    return p;
  }
  function st(s) { N.state = s; if (C && C.onState) try { C.onState(s); } catch (e) {} }
  function send(o) { try { if (ws && ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) {} }
  function addPeer(p) { N.peers[p.id] = { id: p.id, name: p.name, c: p.c | 0, x: p.x, y: p.y, rx: p.x, ry: p.y }; }
  function count() { return Object.keys(N.peers).length + (N.state === 'on' ? 1 : 0); }
  /* ===== Quái / boss dùng chung ===== */
  function inR() { return !!(C && C.inRealm && C.inRealm()); }
  function hook(f, a) { try { if (C && C[f]) C[f](a); } catch (e) {} }
  function slim(e) { var o = { uid: e.uid, id: e.id, mon: e.mon, x: e.x, y: e.y }; if (e.boss) o.boss = 1; if (e.home) o.home = e.home; return o; }
  function notPend(e) { return pend.indexOf(e.uid) < 0; }
  function snapshot(list) {
    mir = {}; list = (list || []).filter(notPend); list.forEach(function (e) { mir[e.uid] = { x: e.x, y: e.y }; });
    evOK = true; hook('setEvents', list);
  }
  function seed() {
    var L = (C && C.getEvents && C.getEvents()) || []; mir = {};
    L.forEach(function (e) { mir[e.uid] = { x: e.x, y: e.y }; });
    send({ t: 'evseed', events: L.map(slim) }); evOK = true;
  }
  function evWelcome(m) {
    hostId = m.host || null; N.bossDown = m.bd || {}; evOK = false; mir = {};
    pend.forEach(function (u) { send({ t: 'evdel', uid: u }); });
    if (inR()) return; /* đang ở bí cảnh: đồng bộ lại khi thoát (N.resync) */
    var evs = m.evs || [];
    if (evs.length) snapshot(evs); else if (hostId === me) seed();
  }
  N.isHost = function () { return !!me && hostId === me; };
  N.shared = function () { return N.state === 'on' && evOK && !inR(); };
  N.resync = function () { evOK = false; send({ t: 'evreq' }); };
  /* báo server xóa quái vừa hạ; chưa kết nối thì xếp hàng gửi khi vào thế giới */
  N.del = function (uid, mon) {
    if (!uid) return;
    if (N.state === 'on' && evOK) { delete mir[uid]; send({ t: 'evdel', uid: uid }); }
    else { if (pend.indexOf(uid) < 0) pend.push(uid); if (pend.length > 60) pend.shift(); }
  };
  /* đẩy thay đổi quái lên server: thêm mới (chỉ host) + di chuyển */
  N.push = function (list, canAdd) {
    if (!N.shared()) return; var mv = [], n = 0;
    (list || []).forEach(function (e) {
      var m = mir[e.uid];
      if (!m) { if (canAdd && n < 60) { n++; mir[e.uid] = { x: e.x, y: e.y }; send({ t: 'evadd', e: slim(e) }); } }
      else if (m.x !== e.x || m.y !== e.y) { m.x = e.x; m.y = e.y; mv.push([e.uid, e.x, e.y]); }
    });
    for (var i = 0; i < mv.length; i += 300) send({ t: 'evmv', m: mv.slice(i, i + 300) });
  };
  function onMsg(ev) {
    if (ev.data === 'pong') { lastPong = Date.now(); return; }
    var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (!m) return;
    if (m.t === 'pm' || m.t === 'pwait' || m.t === 'pmv' || m.t === 'pleft') { if (N.onPvp) N.onPvp(m); return; }
    if (m.t === 'notice') { if (VG.notice) VG.notice.push(m); return; }
    if (m.t === 'welcome') {
      if (VG.notice) VG.notice.sync();
      me = m.id; N.peers = {}; (m.players || []).forEach(addPeer); N.max = m.max || 50; tries = 0; lastPong = Date.now(); st('on'); sent.t = 0; sent.x = -1; evWelcome(m);
    } else if (m.t === 'join' && m.p) { if (m.p.id !== me) addPeer(m.p); st(N.state); }
    else if (m.t === 'leave') { delete N.peers[m.id]; st(N.state); }
    else if (m.t === 'mv') { var p = N.peers[m.id]; if (p) { p.x = m.x; p.y = m.y; } }
    else if (m.t === 'info') { var q = N.peers[m.id]; if (q) { q.name = m.name; q.c = m.c | 0; } }
    else if (m.t === 'chat') {
      var e = { id: m.id, name: m.name, c: m.c | 0, text: m.text, ts: m.ts, me: m.id === me };
      N.chat.push(e); if (N.chat.length > 40) N.chat.shift(); if (C && C.onChat) try { C.onChat(e); } catch (x) {}
    } else if (m.t === 'host') { var was = N.isHost(); hostId = m.id || null; if (!was && N.isHost()) { hook('onHost'); if (!evOK && !inR()) N.resync(); } }
    else if (m.t === 'evs') { if (m.bd) N.bossDown = m.bd; if (inR()) return; if (!(m.evs || []).length && N.isHost()) seed(); else snapshot(m.evs); }
    else if (m.t === 'evadd' && m.e) { mir[m.e.uid] = { x: m.e.x, y: m.e.y }; if (m.e.boss || String(m.e.uid).indexOf('boss_') === 0) delete N.bossDown[m.e.mon]; if (!inR()) hook('evAdd', m.e); }
    else if (m.t === 'evmv' && m.m) { m.m.forEach(function (t) { var q = mir[t[0]]; if (q) { q.x = t[1]; q.y = t[2]; } }); if (!inR()) hook('evMoves', m.m); }
    else if (m.t === 'evdel') { delete mir[m.uid]; if (m.bd) N.bossDown = m.bd; if (!inR()) hook('evDel', m.uid); }
    else if (m.t === 'err' && C && C.toast) C.toast(m.msg);
  }
  function open() {
    if (!N.on || stopped || ws || !C) return;
    var S = C.ST(); if (!S || !S.char) return;
    st('connecting');
    try { ws = new WebSocket(WS); } catch (e) { ws = null; return again(); }
    var w = ws;
    w.onopen = function () {
      var S2 = C.ST(), pos = S2.pos || { x: 0, y: 0 };
      send({ t: 'hi', pid: pid(), tok: (C.token && C.token()) || '', name: S2.char.name, c: S2.char.country | 0, x: pos.x, y: pos.y });
    };
    w.onmessage = onMsg;
    w.onclose = function (e) {
      if (ws === w) ws = null; clearInterval(hbT); N.peers = {}; evOK = false; mir = {}; hostId = null;
      if (e && e.code === 4000) { stopped = true; st('off'); if (C.toast) C.toast('Tài khoản đang đăng nhập ở nơi khác — đã ngắt thế giới chung.'); return; }
      st('off'); again();
    };
    w.onerror = function () { try { w.close(); } catch (e) {} };
    clearInterval(hbT); hbT = setInterval(function () {
      if (!ws || ws.readyState !== 1) return;
      if (lastPong && Date.now() - lastPong > 75000) { try { ws.close(); } catch (e) {} return; }
      send('ping');
    }, 25000);
  }
  function again() {
    clearTimeout(tmr); if (!N.on || stopped) return;
    tmr = setTimeout(open, Math.min(60000, 3000 * Math.pow(2, Math.min(tries++, 5))));
  }
  /* ctx: {ST:()=>ST, inRealm:()=>bool, toast:fn, onChat:fn, onState:fn} */
  N.send = send;
  N.init = function (ctx) { C = ctx; };
  N.start = function () { if (started) return; started = true; open(); };
  N.setOn = function (b) {
    N.on = !!b; try { localStorage.setItem(K_ON, N.on ? '1' : '0'); } catch (e) {}
    if (!N.on) { clearTimeout(tmr); stopped = false; var w = ws; ws = null; N.peers = {}; try { w && w.close(); } catch (e) {} st('off'); }
    else { stopped = false; tries = 0; open(); }
  };
  N.say = function (t) {
    t = String(t || '').trim(); if (!t || N.state !== 'on') return false;
    send({ t: 'chat', text: t.slice(0, 120) }); return true;
  };
  /* đăng nhập / đăng xuất / hết hạn phiên: đóng kết nối cũ và mở lại (gửi token mới) */
  N.reconnect = function () {
    clearTimeout(tmr); stopped = false; tries = 0; var w = ws; ws = null; N.peers = {};
    try { w && w.close(); } catch (e) {}
    if (started && N.on) open();
  };
  N.count = count;
  N.tries = function () { return tries; };
  /* gọi mỗi khung hình: gửi vị trí (chỉ khi ở bản đồ chính) + làm mượt vị trí người khác */
  N.tick = function (now) {
    var dt = Math.min(.1, (now - (lastTick || now)) / 1000); lastTick = now;
    if (N.state !== 'on' || !C) return;
    var S = C.ST(), inR = C.inRealm && C.inRealm();
    if (S && S.pos && !inR && (S.pos.x !== sent.x || S.pos.y !== sent.y) && now - sent.t >= 120) { sent.x = S.pos.x; sent.y = S.pos.y; sent.t = now; send({ t: 'mv', x: S.pos.x, y: S.pos.y }); }
    var k = Math.min(1, dt * 9);
    for (var id in N.peers) { var p = N.peers[id]; if (Math.abs(p.x - p.rx) > 6 || Math.abs(p.y - p.ry) > 6) { p.rx = p.x; p.ry = p.y; } else { p.rx += (p.x - p.rx) * k; p.ry += (p.y - p.ry) * k; } }
  };
  /* người chơi hiển thị trên bản đồ (ẩn khi đang trong bí cảnh) */
  N.myId = function () { return me || ''; };
  N.list = function () {
    if (N.state !== 'on' || (C && C.inRealm && C.inRealm())) return [];
    return Object.keys(N.peers).map(function (k) { return N.peers[k]; });
  };
})(typeof window != 'undefined' ? window : globalThis);
