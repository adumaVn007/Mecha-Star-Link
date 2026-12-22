/* vg-minigame.js — Du Hí Quán: minigame trong thành trì (Giai đoạn 1: Giám Bảo · Gõ Nhịp Luyện Khí · Đố Vui Tiên Giới).
   Cấu hình cân bằng: database/minigames.json. Tiến độ/lượt chơi: ST.mini (trong vg_save_v1, KHÔNG ghi lên GitHub).
   Phần thưởng/phí đi qua các hàm đã có của game (ctx bên dưới) — module không tự sửa kho, linh thạch hay nghề.
   ctx (M.bind): { ST, persist, renderHUD, toast, lock(bool), enter(), wealth(), pay(n), earn(n), bagFree(), bagAdd(id,q)->{ok,msg},
                   items()->[{id,name,type,tier,price}], jobInfo(id)->{name,learned,lv}|null, jobExp(id,n)->{lv,up,name}|null, quiz()->{places,countries,mons,jobs} } */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {}, M = VG.mini = { cfg: null }, X = null, R = null, V = null, raf = 0, T0 = 0, openedAt = 0, MOTE = null;
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var GC = function (t) { return (VG.grade && VG.grade.C[t]) || '#a89f8d'; };
  var GNM = function (t) { return (VG.grade && VG.grade.N[t]) || ('Phẩm ' + t); };
  var ICO = { thao: '🌿', dan: '💊', khi: '⚔️', phu: '📜', khoang: '💎', yeuthu: '🦴', yeuhach: '🔮' };
  var GAMES = { gb: 'Giám Bảo', gn: 'Gõ Nhịp Luyện Khí', dv: 'Đố Vui Tiên Giới' };
  M.games = []; /* game mở rộng (Giai đoạn 2, vg-minigame2.js) đăng ký qua M.reg */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(0, i), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, n) { return shuffle(a).slice(0, n); }
  function rgba(hex, a) { var n = parseInt(String(hex).slice(1), 16) || 0; return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + clamp(a, 0, 1) + ')'; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  var ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /* ===== Cấu hình & lưu ===== */
  function okCfg(j) { return !!(j && j.daily && j.gb && j.gn && j.dv && j.gb.weights && +j.gb.fee > 0 && +j.gn.strikes > 0 && Array.isArray(j.gn.speed) && j.gn.speed.length && j.gn.zones && +j.dv.questions > 0); }
  M.load = function () {
    return fetch('database/minigames.json?t=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON('database/minigames.json') : null; })
      .then(function (j) { M.cfg = okCfg(j) ? j : null; return M.cfg; }).catch(function () { M.cfg = null; return null; });
  };
  M.bind = function (ctx) { X = ctx; };
  function gOn(g) { return !!(M.cfg && M.cfg[g.k] && (!g.ok || g.ok())); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  /* Lượt tính theo ngày THẬT (nghỉ ngơi trong game không làm mới lượt, tránh cày vô hạn). */
  function st() {
    var s = X.ST(), m = s.mini = (s.mini && typeof s.mini === 'object') ? s.mini : {};
    m.n = m.n || {}; m.best = m.best || {}; m.tot = m.tot || {}; m.pity = m.pity | 0;
    if (m.d !== today()) { m.d = today(); m.n = {}; }
    return m;
  }
  function left(k) { return Math.max(0, (+M.cfg.daily[k] || 0) - (st().n[k] | 0)); }
  function use(k) { var m = st(); m.n[k] = (m.n[k] | 0) + 1; m.tot[k] = (m.tot[k] | 0) + 1; X.persist(); }
  M.entry = function (cfg) {
    if (!X || !M.cfg || !cfg || cfg.type === 'village' || !X.ST()) return '';
    var n = left('gb') + left('gn') + left('dv'), c = 3; M.games.forEach(function (g) { if (gOn(g)) { n += left(g.k); c++; } });
    return '<button class="cu-b" data-a="minix"><b>🎴 Du Hí Quán</b><small>' + c + ' minigame · còn ' + n + ' lượt hôm nay</small></button>';
  };

  /* ===== Khung giao diện ===== */
  var CSS = [
    '#vgmg{position:fixed;inset:0;z-index:10050;display:flex;justify-content:center;background:#070d12;color:#f3e7c9;font:14px/1.4 Georgia,"Noto Serif",serif;-webkit-user-select:none;user-select:none;touch-action:manipulation}',
    '#vgmg .fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
    '#vgmg .bx{position:relative;width:100%;max-width:560px;height:100%;display:flex;flex-direction:column;background:linear-gradient(180deg,rgba(24,50,60,.92),rgba(10,19,26,.94));border-left:1px solid #98794b55;border-right:1px solid #98794b55;box-shadow:0 0 40px #000c}',
    '#vgmg .hd{display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 6px}',
    '#vgmg .hd h2{flex:1;margin:0;text-align:center;font-size:18px;letter-spacing:.06em;color:#e4c27b;text-shadow:0 0 14px #e4c27b66}',
    '#vgmg .ib{width:44px;height:44px;border-radius:12px;border:1px solid #c9a24d;background:linear-gradient(#6f4d2c,#44301c);color:#fff;font-size:18px;cursor:pointer}',
    '#vgmg .ib:active{transform:scale(.94)}#vgmg .ib[hidden]{visibility:hidden;display:block}',
    '#vgmg .wl{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;padding:0 12px 6px}',
    '#vgmg .wl span{padding:2px 10px;border-radius:12px;background:#0b171ecc;border:1px solid #98794b88;font-size:12px;white-space:nowrap}',
    '#vgmg .bd{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:4px 12px calc(14px + env(safe-area-inset-bottom,0px))}',
    '#vgmg .lead{margin:2px 0 10px;text-align:center;color:#aab8b7;font-size:12.5px}',
    '#vgmg .cd{border:1px solid #98794b;background:linear-gradient(135deg,#1d3640,#0c161d 70%)}',
    '#vgmg .cd{position:relative;display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:0 0 12px;padding:12px;min-height:92px;border-radius:16px;border:1px solid color-mix(in srgb,var(--c) 70%,#000);background:linear-gradient(135deg,color-mix(in srgb,var(--c) 22%,#14242d),#0c161d 70%);color:inherit;font:inherit;cursor:pointer;overflow:hidden;box-shadow:0 4px 16px #0008,inset 0 0 0 1px #ffffff10}',
    '#vgmg .cd::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,#ffffff18,transparent);transform:skewX(-18deg);animation:mgsh 4.5s ease-in-out infinite}',
    '@keyframes mgsh{0%,55%{left:-60%}100%{left:140%}}',
    '#vgmg .cd:active{transform:scale(.985)}#vgmg .cd.off{opacity:.5;filter:grayscale(.6)}',
    '#vgmg .art{background:#0a1117;border:1px solid #98794b}',
    '#vgmg .art{flex:none;width:68px;height:68px;border-radius:14px;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--c) 45%,#0000),#0a1117);border:1px solid color-mix(in srgb,var(--c) 60%,#000)}',
    '#vgmg .art svg{width:54px;height:54px;filter:drop-shadow(0 2px 6px #000a)}',
    '#vgmg .ct{flex:1;min-width:0}#vgmg .ct b{display:block;font-size:16px;color:#f6e3ad}#vgmg .ct em{display:block;font-style:normal;font-size:12px;color:#c7d2d0;margin:2px 0}#vgmg .ct i{display:block;font-style:normal;font-size:11.5px;color:var(--c)}',
    '#vgmg .lf{flex:none;padding:3px 9px;border-radius:12px;background:#0a1117cc;border:1px solid color-mix(in srgb,var(--c) 70%,#000);font-size:11.5px;white-space:nowrap}',
    '#vgmg .play{display:flex;flex-direction:column;gap:10px;align-items:stretch}',
    '#vgmg .st{width:min(100%,calc(50vh*.9))}',
    '#vgmg .st{position:relative;width:min(100%,calc(50dvh*.9));aspect-ratio:9/10;margin:0 auto;border-radius:16px;overflow:hidden;border:1px solid #98794bcc;box-shadow:0 6px 22px #000b,inset 0 0 30px #0008;background:#0a1117;touch-action:manipulation}',
    '#vgmg .st canvas{position:absolute;inset:0;width:100%;height:100%;display:block}',
    '#vgmg .pn{flex:1;min-width:0}',
    '#vgmg .big{display:block;width:100%;min-height:52px;margin:6px 0 0;border-radius:14px;border:1px solid #f0d28b;background:linear-gradient(#d7ae62,#8a622b);color:#2a1a06;font:bold 16px Georgia,serif;cursor:pointer;box-shadow:0 3px 12px #0009,inset 0 1px 0 #fff5}',
    '#vgmg .big:active{transform:scale(.98)}#vgmg .big:disabled{opacity:.45;cursor:default}#vgmg .big.alt{background:linear-gradient(#34535b,#1b2f37);color:#f3e7c9;border-color:#8d754b}',
    '#vgmg .tx{margin:6px 0;font-size:12.5px;color:#c7d2d0;text-align:center}#vgmg .tx b{color:#e4c27b}',
    '#vgmg table.od{width:100%;border-collapse:collapse;font-size:12px;margin:4px 0}#vgmg .od td{padding:3px 6px;border-bottom:1px dotted #77664466}#vgmg .od td:last-child{text-align:right}',
    '#vgmg .res{border:1px solid #98794b;background:#0b171e}',
    '#vgmg .res{margin:6px 0;padding:12px;border-radius:14px;text-align:center;border:1px solid var(--c);background:radial-gradient(ellipse at 50% 0,color-mix(in srgb,var(--c) 30%,#0000),#0b171e 75%);box-shadow:0 0 22px color-mix(in srgb,var(--c) 40%,#0000)}',
    '#vgmg .res .rn{font-size:12px;letter-spacing:.2em;color:var(--c);text-transform:uppercase}#vgmg .res .ri{font-size:19px;margin:4px 0;color:#fff}#vgmg .res .rp{font-size:12.5px;color:#c7d2d0}',
    '#vgmg .up{color:#7fe3a0}#vgmg .dn{color:#ff9a8f}',
    '#vgmg .qh{display:flex;align-items:center;gap:10px;margin:2px 0 8px}',
    '#vgmg .ring{flex:none;width:58px;height:58px;position:relative}#vgmg .ring svg{width:58px;height:58px;transform:rotate(-90deg)}#vgmg .ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:18px;color:#f6e3ad}',
    '#vgmg .dots{flex:1;display:flex;gap:6px;justify-content:center}#vgmg .dots i{width:12px;height:12px;border-radius:50%;background:#1b2f37;border:1px solid #98794b}#vgmg .dots i.ok{background:#4fc47e;border-color:#9ff0bd;box-shadow:0 0 8px #4fc47e}#vgmg .dots i.no{background:#d4584c;border-color:#ffb1a8}#vgmg .dots i.cur{border-color:#f0d28b;box-shadow:0 0 8px #e4c27b;animation:mgpl 1s infinite}',
    '@keyframes mgpl{50%{transform:scale(1.25)}}',
    '#vgmg .scroll{position:relative;padding:16px 14px;margin-bottom:10px;border-radius:12px;background:linear-gradient(#efe3c3,#d9c796);color:#3a2d18;font-size:16.5px;line-height:1.45;text-align:center;box-shadow:0 5px 16px #000a,inset 0 0 0 2px #8a6a3c55;border-top:6px solid #7a2c24;border-bottom:6px solid #7a2c24}',
    '#vgmg .op{display:flex;align-items:center;gap:10px;width:100%;min-height:50px;margin:0 0 8px;padding:8px 12px;text-align:left;border-radius:12px;border:1px solid #8d754b;background:linear-gradient(#2c4a52,#172a32);color:#f3e7c9;font:15px Georgia,serif;cursor:pointer;transition:transform .12s}',
    '#vgmg .op:active{transform:scale(.985)}#vgmg .op u{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;text-decoration:none;font:bold 13px Georgia;background:#e4c27b;color:#2a1a06}',
    '#vgmg .op.ok{background:linear-gradient(#2f8a58,#17583a);border-color:#9ff0bd;box-shadow:0 0 14px #4fc47e88}#vgmg .op.no{background:linear-gradient(#9a3a32,#5c1f1a);border-color:#ffb1a8;animation:mgsk .35s}#vgmg .op.dim{opacity:.55}',
    '@keyframes mgsk{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}',
    '@media (orientation:landscape) and (max-height:560px){#vgmg .play{flex-direction:row;align-items:flex-start}#vgmg .st{width:min(46%,calc(62dvh*.9));flex:none;margin:0}#vgmg .hd h2{font-size:15px}#vgmg .ib{width:40px;height:40px}#vgmg .bx{max-width:900px}#vgmg .cd{min-height:76px;padding:8px 10px}}'
  ].join('\n');
  var SVG = {
    gb: '<svg viewBox="0 0 64 64"><defs><linearGradient id="mgA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9783a"/><stop offset="1" stop-color="#5a3216"/></linearGradient><radialGradient id="mgB"><stop offset="0" stop-color="#fff2b0"/><stop offset="1" stop-color="#e4c27b00"/></radialGradient></defs><circle cx="32" cy="22" r="20" fill="url(#mgB)"/><path d="M8 28h48v24a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" fill="url(#mgA)" stroke="#2a1608" stroke-width="2"/><path d="M8 28c0-10 8-16 24-16s24 6 24 16z" fill="#8a5528" stroke="#2a1608" stroke-width="2"/><rect x="14" y="28" width="5" height="28" fill="#e4c27b"/><rect x="45" y="28" width="5" height="28" fill="#e4c27b"/><rect x="26" y="30" width="12" height="12" rx="2" fill="#f2d28b" stroke="#2a1608" stroke-width="1.5"/><circle cx="32" cy="36" r="2.2" fill="#2a1608"/></svg>',
    gn: '<svg viewBox="0 0 64 64"><defs><linearGradient id="mgC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8c97a0"/><stop offset="1" stop-color="#3b434a"/></linearGradient><radialGradient id="mgD"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#e0463c00"/></radialGradient></defs><circle cx="32" cy="30" r="16" fill="url(#mgD)"/><path d="M10 38h44l-6 8H36l4 10H24l4-10H16z" fill="url(#mgC)" stroke="#161a1e" stroke-width="2"/><rect x="22" y="30" width="22" height="8" rx="2" fill="#ff9a4a" stroke="#7a2c10" stroke-width="1.5"/><g transform="rotate(-35 46 14)"><rect x="44" y="4" width="4" height="26" rx="1.5" fill="#8a5a2c"/><rect x="38" y="4" width="16" height="9" rx="2" fill="#aab3ba" stroke="#161a1e" stroke-width="1.5"/></g><path d="M20 24l-3-5m6 3l1-6m5 4l3-5" stroke="#ffe08b" stroke-width="2" stroke-linecap="round"/></svg>',
    dv: '<svg viewBox="0 0 64 64"><defs><linearGradient id="mgE" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e7c4"/><stop offset="1" stop-color="#cdb882"/></linearGradient><radialGradient id="mgF"><stop offset="0" stop-color="#9fe6c8"/><stop offset="1" stop-color="#77c5a600"/></radialGradient></defs><circle cx="32" cy="32" r="26" fill="url(#mgF)"/><rect x="12" y="12" width="40" height="40" rx="4" fill="url(#mgE)" stroke="#6a4a22" stroke-width="2"/><rect x="8" y="9" width="48" height="7" rx="3.5" fill="#8a2c24" stroke="#3a1008" stroke-width="1.5"/><rect x="8" y="48" width="48" height="7" rx="3.5" fill="#8a2c24" stroke="#3a1008" stroke-width="1.5"/><text x="32" y="42" text-anchor="middle" font-size="26" font-weight="bold" fill="#8a2c24" font-family="Georgia,serif">?</text></svg>'
  };
  function injectCss() { if (document.getElementById('mg-css')) return; var s = document.createElement('style'); s.id = 'mg-css'; s.textContent = CSS; document.head.appendChild(s); }
  var $ = function (s) { return R && R.querySelector(s); };

  M.open = function (cfg) {
    if (!X) return;
    if (!M.cfg || !X.ST()) { X.toast('Chưa đọc được database/minigames.json, Du Hí Quán tạm đóng.'); return X.enter && X.enter(); }
    if (R) R.remove(); injectCss(); X.lock(true);
    R = document.createElement('div'); R.id = 'vgmg'; openedAt = Date.now();
    R.innerHTML = '<canvas class="fx"></canvas><div class="bx"><div class="hd"><button class="ib" data-m="back" aria-label="Quay lại" hidden>‹</button><h2></h2><button class="ib" data-m="exit" aria-label="Rời Du Hí Quán">✕</button></div><div class="wl"></div><div class="bd"></div></div>';
    R.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(R);
    MOTE = null; V = { v: 'lobby' }; render(); T0 = performance.now(); raf = requestAnimationFrame(loop);
  };
  function close() {
    cancelAnimationFrame(raf); raf = 0; document.removeEventListener('keydown', onKey);
    if (R) { R.remove(); R = null; } V = null;
    X.lock(false); if (X.renderHUD) X.renderHUD(); if (X.enter) X.enter();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); return V && V.v !== 'lobby' ? lobby() : close(); }
    if ((e.key === ' ' || e.key === 'Enter') && V && V.v === 'gn' && V.ph === 'play') { e.preventDefault(); gnStrike(); }
  }
  function lobby() { V = { v: 'lobby' }; render(); }
  function head(title, back) {
    $('h2').textContent = title; var b = $('[data-m=back]'); if (b) b.hidden = !back;
    var w = X.ST().stones || {}; $('.wl').innerHTML = [['thuong', 'Hạ'], ['trung', 'Trung'], ['cao', 'Cao'], ['sieu', 'Siêu']].map(function (s) { return '<span>💎 ' + s[1] + ' ' + fmt(w[s[0]] | 0) + '</span>'; }).join('');
  }
  function render() {
    if (!R || !V) return;
    if (V.v === 'lobby') return lobbyHtml();
    if (V.v === 'gb') return gbPanel();
    if (V.v === 'gn') return gnPanel();
    if (V.v === 'dv') return dvPanel();
    if (V.panel) return V.panel();
  }
  function onClick(e) {
    if (Date.now() - openedAt < 450) { e.preventDefault(); return; }
    var b = e.target.closest('[data-m]'); if (!b || b.disabled) return; var a = b.dataset.m, v = b.dataset.v;
    if (a === 'exit') return close();
    if (a === 'back') return lobby();
    if (a === 'play') { var G2 = M.games.filter(function (q) { return q.k === v; })[0]; if (G2) return G2.enter(); }
    for (var gi = 0; gi < M.games.length; gi++) if (M.games[gi].act && M.games[gi].act(a, v, b)) return;
    if (a === 'play') return v === 'gb' ? gbEnter() : v === 'gn' ? gnEnter() : dvEnter();
    if (a === 'gbgo') return gbGo();
    if (a === 'gbagain') return gbEnter();
    if (a === 'gnstart') return gnStart();
    if (a === 'gnstrike') return gnStrike();
    if (a === 'dvstart') return dvStart();
    if (a === 'dvans') return dvAnswer(+v);
  }
  function lobbyHtml() {
    head('Du Hí Quán', false); var c = M.cfg, bd = $('.bd');
    var card = function (k, col, desc, meta) {
      var l = left(k);
      return '<button class="cd' + (l || !c.daily[k] ? '' : ' off') + '" style="--c:' + col + '" data-m="play" data-v="' + k + '"><span class="art">' + SVG[k] + '</span><span class="ct"><b>' + GAMES[k] + '</b><em>' + desc + '</em><i>' + meta + '</i></span><span class="lf">' + (c.daily[k] ? 'Còn ' + l + '/' + +c.daily[k] : 'Tự do') + '</span></button>';
    };
    var jn = X.jobInfo(c.gn.job);
    bd.innerHTML = '<p class="lead">Nơi tu sĩ giải trí giữa hai lần xuất hành. Lượt chơi làm mới mỗi ngày thật.</p>' +
      card('gb', '#e4c27b', 'Bỏ linh thạch mở hộp bí bảo, hên xui nhận nguyên liệu.', 'Phí ' + fmt(c.gb.fee) + ' Hạ / lượt · phẩm chất ra theo vận may') +
      card('gn', '#ff9a4a', 'Gõ búa đúng nhịp để rèn phôi sắt trên đe.', 'Nhận EXP nghề ' + esc(jn ? jn.name : 'Luyện khí') + ' + Hạ · ' + (jn && jn.learned ? 'đã học nghề' : 'cần học nghề để có EXP') + (st().best.gn ? ' · kỷ lục ' + st().best.gn + '/' + c.gn.strikes : '')) +
      card('dv', '#77c5a6', 'Trả lời câu hỏi về cảnh giới, vật phẩm, quốc gia, dị thú.', 'Thưởng ' + c.dv.perCorrect + ' Hạ / câu đúng' + (st().best.dv != null ? ' · kỷ lục ' + st().best.dv + '/' + c.dv.questions : '')) +
      M.games.filter(gOn).map(function (g) { return card(g.k, g.col, g.desc, g.meta ? g.meta() : ''); }).join('');
  }

  /* ===== Nền hạt linh quang dùng chung ===== */
  function fitFx() { var c = $('.fx'); if (!c) return null; var w = c.clientWidth, h = c.clientHeight, d = Math.min(g.devicePixelRatio || 1, 2); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } var x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return { x: x, w: w, h: h }; }
  function bg(dt, t) {
    var f = fitFx(); if (!f) return; var x = f.x; x.clearRect(0, 0, f.w, f.h);
    if (!MOTE) MOTE = []; while (MOTE.length < 46) MOTE.push({ x: Math.random(), y: Math.random(), s: .6 + Math.random() * 1.8, v: .01 + Math.random() * .03, p: Math.random() * 6.3, c: Math.random() < .6 ? '#e4c27b' : '#8fe3cf' });
    var gr = x.createRadialGradient(f.w * .5, f.h * .2, 10, f.w * .5, f.h * .2, f.h * .8); gr.addColorStop(0, 'rgba(60,110,120,.35)'); gr.addColorStop(1, 'rgba(7,13,18,0)'); x.fillStyle = gr; x.fillRect(0, 0, f.w, f.h);
    MOTE.forEach(function (m) { m.y -= m.v * dt; if (m.y < -.02) { m.y = 1.02; m.x = Math.random(); } var px = (m.x + Math.sin(t / 1800 + m.p) * .015) * f.w, py = m.y * f.h; x.globalAlpha = .25 + .35 * Math.abs(Math.sin(t / 900 + m.p)); x.fillStyle = m.c; x.beginPath(); x.arc(px, py, m.s, 0, 7); x.fill(); });
    x.globalAlpha = 1;
  }
  function loop(t) {
    raf = requestAnimationFrame(loop); if (!R) return; var dt = Math.min(.05, (t - T0) / 1000 || 0); T0 = t;
    bg(dt, t); if (V && V.tick) V.tick(dt, t / 1000);
  }
  /* Canvas cảnh game: toạ độ logic 360×400 */
  function scene() {
    var c = $('.st canvas'); if (!c) return null; var w = c.clientWidth, h = c.clientHeight, d = Math.min(g.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    var x = c.getContext('2d'); x.setTransform(c.width / 360, 0, 0, c.height / 400, 0, 0); return { x: x, c: c };
  }
  function toLogic(e) { var c = $('.st canvas'), r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 360, y: (e.clientY - r.top) / r.height * 400 }; }
  function parts(P, dt, x) {
    for (var i = P.length - 1; i >= 0; i--) { var p = P[i]; p.l -= dt; if (p.l <= 0) { P.splice(i, 1); continue; } p.vy += (p.gy == null ? 220 : p.gy) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      x.globalAlpha = clamp(p.l / p.t, 0, 1); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s * (.5 + .5 * p.l / p.t), 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
  function burst(P, x, y, col, n, sp, up) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, v = sp * (.3 + Math.random() * .9); P.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (up || 0), l: .5 + Math.random() * .8, t: 1.3, s: 1.6 + Math.random() * 2.6, c: Math.random() < .3 ? '#fff6c8' : col }); } }
  function stageHtml(extra) { return '<div class="play"><div class="st"><canvas></canvas>' + (extra || '') + '</div><div class="pn"></div></div>'; }

  /* ================= GIÁM BẢO ================= */
  function gbPool() { return X.items().filter(function (i) { return i && i.id && +i.price > 0; }); }
  function gbRollTier(usePity) {
    var c = M.cfg.gb, w = c.weights, ks = Object.keys(w).map(Number).sort(function (a, b) { return a - b; }), tot = 0, i;
    ks.forEach(function (k) { tot += +w[k] || 0; }); var r = Math.random() * tot, t = 0;
    for (i = 0; i < ks.length; i++) { r -= +w[ks[i]] || 0; if (r < 0) { t = ks[i]; break; } }
    if (usePity && t === 0 && c.pity > 0 && (st().pity | 0) >= c.pity) t = 1;
    return t;
  }
  function gbItem(tier) { if (!tier) return { tier: 0, item: null }; var pool = gbPool(); for (var t = tier; t >= 1; t--) { var L = pool.filter(function (i) { return i.tier === t; }); if (L.length) return { tier: t, item: L[rnd(0, L.length - 1)] }; } return null; }
  M.reg = function (g) { GAMES[g.k] = g.name; SVG[g.k] = g.svg; M.games.push(g); };
  M._t = { gbRollTier: gbRollTier, gbItem: gbItem, quiz: function (n) { return dvBuild(n); } };
  function gbEnter() {
    if (!gbPool().length) { X.toast('Chưa có dữ liệu vật phẩm để giám bảo.'); return lobby(); }
    V = { v: 'gb', ph: 'ready', P: [], ch: [{}, {}, {}], age: 0, bob: 0, sel: -1 }; V.tick = gbTick; $('.bd').innerHTML = stageHtml(); $('.st canvas').addEventListener('pointerdown', gbTap); gbPanel();
  }
  function gbPanel() {
    if (!V || V.v !== 'gb') return; head('Giám Bảo', true); var c = M.cfg.gb, p = $('.pn'), l = left('gb'), h = '';
    if (V.ph === 'ready') {
      var w = c.weights, ks = Object.keys(w).map(Number).sort(function (a, b) { return a - b; });
      h = '<p class="tx">Trả <b>' + fmt(c.fee) + ' Hạ</b> để nhận 3 hộp bí bảo, chọn 1 hộp để mở. Còn <b>' + l + '</b> lượt hôm nay.</p>' +
        '<table class="od">' + ks.map(function (k) { return '<tr><td style="color:' + (k ? GC(k) : '#a8a8a8') + '">' + (k ? '◆ ' + GNM(k) : '◇ Hộp rỗng') + '</td><td>' + (Math.round((+w[k] || 0) * 10000) / 100) + '%</td></tr>'; }).join('') + '</table>' +
        '<p class="tx">Rỗng ' + c.pity + ' lần liên tiếp: lần sau chắc chắn có vật phẩm.' + ((st().pity | 0) ? ' (hiện ' + (st().pity | 0) + ')' : '') + '</p>' +
        '<button class="big" data-m="gbgo"' + (l ? '' : ' disabled') + '>🔍 Giám bảo · ' + fmt(c.fee) + ' Hạ</button>';
    } else if (V.ph === 'pick') h = '<p class="tx"><b>Đã trả phí.</b> Chạm vào một chiếc hộp để mở!</p>';
    else if (V.ph === 'open') h = '<p class="tx">Đang mở hộp…</p>';
    else if (V.ph === 'result') {
      var o = V.out, col = o.tier ? GC(o.tier) : '#9aa3a1', net = o.item ? Math.round(+o.item.price - c.fee) : -c.fee;
      h = '<div class="res" style="--c:' + col + '"><div class="rn">' + (o.tier ? GNM(o.tier) : 'Hộp rỗng') + '</div><div class="ri">' + (o.item ? (ICO[o.item.type] || '📦') + ' ' + esc(o.item.name) : '💨 Chỉ còn tro bụi linh khí') + '</div><div class="rp">' + (o.item ? 'Giá trị ≈ ' + fmt(o.item.price) + ' Hạ · ' : 'Mất phí · ') + '<span class="' + (net >= 0 ? 'up' : 'dn') + '">' + (net >= 0 ? 'Lãi +' : 'Lỗ −') + fmt(Math.abs(net)) + ' Hạ</span></div></div>' +
        (o.item ? '<p class="tx">Đã cất vào túi đồ.</p>' : '<p class="tx">' + (st().pity >= c.pity ? 'Lần sau <b>chắc chắn</b> có vật phẩm.' : 'Còn ' + Math.max(0, c.pity - (st().pity | 0)) + ' lần rỗng nữa là được bảo đảm.') + '</p>') +
        '<button class="big" data-m="gbagain"' + (l ? '' : ' disabled') + '>Giám bảo tiếp · ' + fmt(c.fee) + ' Hạ (còn ' + l + ')</button><button class="big alt" data-m="back">Về sảnh</button>';
    }
    p.innerHTML = h;
  }
  function gbGo() {
    if (!V || V.ph !== 'ready') return; var c = M.cfg.gb;
    if (left('gb') < 1) { X.toast('Hôm nay đã hết lượt Giám Bảo.'); return gbPanel(); }
    if (X.bagFree() < 1) { X.toast('Túi đã đầy, hãy cất bớt đồ rồi quay lại. Chưa bị trừ linh thạch.'); return; }
    var out = gbItem(gbRollTier(true)); if (!out) { X.toast('Chưa có dữ liệu vật phẩm.'); return; }
    if (!X.pay(c.fee)) { X.toast('Không đủ linh thạch: cần ' + fmt(c.fee) + ' Hạ. Chưa bị trừ gì.'); return; }
    if (out.item) { var r = X.bagAdd(out.item.id, 1); if (!r || !r.ok) { X.earn(c.fee); X.toast((r && r.msg) || 'Túi đầy, đã hoàn phí.'); return; } }
    var m = st(); m.pity = out.tier ? 0 : (m.pity | 0) + 1; use('gb'); if (X.renderHUD) X.renderHUD();
    V.out = out; V.ph = 'pick'; V.age = 0;
    V.ch = [0, 1, 2].map(function () { var d = gbItem(gbRollTier(false)) || { tier: 0, item: null }; return { o: 0, res: d }; });
    V.sel = -1; head('Giám Bảo', true); gbPanel();
  }
  var CX = [72, 180, 288], CY = 292, CW = 86;
  function gbTap(e) {
    if (!V || V.v !== 'gb' || V.ph !== 'pick') return; var p = toLogic(e), i;
    for (i = 0; i < 3; i++) if (Math.abs(p.x - CX[i]) < CW * .62 && p.y > CY - CW * 1.05 && p.y < CY + 18) break;
    if (i > 2) return; V.sel = i; V.ch[i].res = V.out; V.ph = 'open'; V.age = 0; V.ch[i].go = 0; gbPanel();
  }
  function gbTick(dt, t) {
    var S = scene(); if (!S || !V || V.v !== 'gb') return; var x = S.x, i, ch = V.ch; V.age += dt; V.bob = t;
    var gr = x.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#0b1a22'); gr.addColorStop(.6, '#15120f'); gr.addColorStop(1, '#241a10'); x.fillStyle = gr; x.fillRect(0, 0, 360, 400);
    [60, 300].forEach(function (lx, k) { var fl = .75 + .25 * Math.sin(t * 5 + k * 2) * Math.sin(t * 3.1 + k), g1 = x.createRadialGradient(lx, 46, 2, lx, 46, 110); g1.addColorStop(0, 'rgba(255,200,110,' + (.5 * fl) + ')'); g1.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = g1; x.fillRect(lx - 120, 0, 240, 190);
      x.strokeStyle = '#4a3a28'; x.lineWidth = 2; x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, 26); x.stroke(); rr(x, lx - 9, 26, 18, 24, 5); x.fillStyle = '#c9a24d'; x.fill(); x.fillStyle = '#fff0b0'; x.beginPath(); x.ellipse(lx, 40, 4, 7 * fl, 0, 0, 7); x.fill(); });
    var fg = x.createRadialGradient(180, 330, 10, 180, 330, 230); fg.addColorStop(0, '#4a3a28'); fg.addColorStop(1, 'rgba(36,26,16,0)'); x.fillStyle = fg; x.beginPath(); x.ellipse(180, 330, 230, 70, 0, 0, 7); x.fill();
    x.strokeStyle = '#ffffff10'; x.lineWidth = 1; for (i = 0; i < 6; i++) { x.beginPath(); x.moveTo(180, 300); x.lineTo(i * 72 - 36, 400); x.stroke(); }
    for (i = 0; i < 3; i++) {
      var c = ch[i], o = c.o || 0, tgt = 0, col = '#e4c27b', dim = false;
      if (V.ph === 'open' || V.ph === 'result') {
        var isSel = i === V.sel, delay = isSel ? 0 : .95 + (i === 0 ? 0 : .12); tgt = clamp((V.age - delay) / (isSel ? .7 : .8), 0, 1);
        if (isSel && V.age > .12 && !c.fired) { c.fired = 1; var rc = c.res.tier ? GC(c.res.tier) : '#b0b0b0'; burst(V.P, CX[i], CY - 56, rc, c.res.tier ? 46 : 16, 150, 90); }
        if (!isSel && tgt > .1 && !c.fired) { c.fired = 1; burst(V.P, CX[i], CY - 56, c.res.tier ? GC(c.res.tier) : '#909090', 10, 70, 40); }
        o = ease(tgt); c.o = o; col = c.res.tier ? GC(c.res.tier) : '#9a9a9a'; dim = !isSel;
      } else if (V.ph === 'pick') col = '#ffd96a';
      var bob = (V.ph === 'pick' ? Math.sin(t * 3 + i * 1.7) * 3.5 : 0);
      if (V.ph === 'pick') { var ag = x.createRadialGradient(CX[i], CY - 30, 4, CX[i], CY - 30, 70); ag.addColorStop(0, 'rgba(255,217,106,' + (.18 + .12 * Math.sin(t * 4 + i) ) + ')'); ag.addColorStop(1, 'rgba(255,217,106,0)'); x.fillStyle = ag; x.fillRect(CX[i] - 80, CY - 110, 160, 140); }
      if (V.ph === 'ready') { x.globalAlpha = .55; }
      chest(x, CX[i], CY + bob, CW, o, col, t, dim);
      x.globalAlpha = 1;
      if (o > .55 && c.res) { var k2 = ease((o - .55) / .45), ey = CY - CW * .62 - 24 - 50 * k2, rc2 = c.res.tier ? GC(c.res.tier) : '#9a9a9a'; x.globalAlpha = (dim ? .6 : 1) * k2; x.font = '30px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(c.res.item ? (ICO[c.res.item.type] || '📦') : '💨', CX[i], ey);
        x.font = 'bold 12px Georgia'; x.lineWidth = 3; x.strokeStyle = '#0a1117'; x.strokeText(c.res.tier ? GNM(c.res.tier) : 'Rỗng', CX[i], ey + 24); x.fillStyle = rc2 === '#9a9a9a' ? '#cfcfcf' : rc2; x.fillText(c.res.tier ? GNM(c.res.tier) : 'Rỗng', CX[i], ey + 24); x.globalAlpha = 1; }
    }
    if (V.ph === 'ready') { x.font = 'bold 15px Georgia'; x.textAlign = 'center'; x.fillStyle = '#e4c27b'; x.fillText('Trả phí để nhận 3 hộp bí bảo', 180, 360); }
    if (V.ph === 'pick') { x.font = 'bold 15px Georgia'; x.textAlign = 'center'; x.fillStyle = '#ffe08b'; x.globalAlpha = .6 + .4 * Math.sin(t * 5); x.fillText('Chọn một chiếc hộp', 180, 362); x.globalAlpha = 1; }
    parts(V.P, dt, x);
    if (V.ph === 'open' && V.age > 1.95) { V.ph = 'result'; V.age = 2; gbPanel(); }
  }
  function chest(c, cx, by, w, o, col, t, dim) {
    var h = w * .62, x = cx - w / 2, top = by - h, lh = h * .46, i;
    c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(cx, by + 3, w * .62, w * .13, 0, 0, 7); c.fill();
    if (o > .02) {
      c.save(); c.globalCompositeOperation = 'lighter';
      var g1 = c.createRadialGradient(cx, top, 2, cx, top, w * 1.25); g1.addColorStop(0, rgba(col, (dim ? .45 : .8) * o)); g1.addColorStop(1, rgba(col, 0)); c.fillStyle = g1; c.fillRect(cx - w * 1.4, top - w * 1.5, w * 2.8, w * 2.1);
      for (i = 0; i < 7; i++) { var a = -Math.PI / 2 + (i - 3) * .21 + Math.sin(t * .9 + i) * .05; c.beginPath(); c.moveTo(cx, top); c.lineTo(cx + Math.cos(a - .05) * w * 1.7, top + Math.sin(a - .05) * w * 1.7); c.lineTo(cx + Math.cos(a + .05) * w * 1.7, top + Math.sin(a + .05) * w * 1.7); c.closePath(); c.fillStyle = rgba(col, (dim ? .1 : .2) * o); c.fill(); }
      c.restore();
      var ly = top - lh * 1.15 * o, lw = w * .94; rr(c, cx - lw / 2, ly, lw, lh * 1.25, 9); var lg0 = c.createLinearGradient(0, ly, 0, ly + lh * 1.25); lg0.addColorStop(0, '#6b3d1a'); lg0.addColorStop(1, '#2d180b'); c.fillStyle = lg0; c.fill(); c.strokeStyle = '#25130a'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#c9a24d'; c.fillRect(cx - lw / 2 + 2, ly + 3, lw - 4, 4); rr(c, cx - lw / 2 + 7, ly + 11, lw - 14, lh * 1.25 - 16, 6); c.fillStyle = rgba(col, .18 * o); c.fill();
    }
    var bg2 = c.createLinearGradient(0, top, 0, by); bg2.addColorStop(0, '#8a5628'); bg2.addColorStop(1, '#4a2a12');
    rr(c, x, top + h * .26, w, h * .74, 6); c.fillStyle = bg2; c.fill(); c.strokeStyle = '#25130a'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; for (i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + 2, top + h * .26 + i * h * .185); c.lineTo(x + w - 2, top + h * .26 + i * h * .185); c.stroke(); }
    c.fillStyle = '#e4c27b'; c.fillRect(x + w * .12, top + h * .26, w * .1, h * .74); c.fillRect(x + w * .78, top + h * .26, w * .1, h * .74);
    if (o > .02) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(col, (dim ? .5 : .85) * o); c.beginPath(); c.ellipse(cx, top + h * .27, w * .42, h * .09, 0, 0, 7); c.fill(); c.restore(); }
    var oo = ease(o), lo = top + lh * .1 * oo, lhh = lh * (1 - oo * .92);
    var lg = c.createLinearGradient(0, lo, 0, lo + lhh); lg.addColorStop(0, '#b27640'); lg.addColorStop(1, '#6b3d1a');
    c.beginPath(); c.moveTo(x - 2, lo + lhh); c.lineTo(x - 2, lo + lhh * .45); c.quadraticCurveTo(cx, lo - lhh * .5, x + w + 2, lo + lhh * .45); c.lineTo(x + w + 2, lo + lhh); c.closePath(); c.fillStyle = lg; c.fill(); c.strokeStyle = '#25130a'; c.lineWidth = 2; c.stroke();
    if (lhh > 4) { c.fillStyle = '#e4c27b'; c.fillRect(x + w * .12, lo + lhh * .35, w * .1, lhh * .65); c.fillRect(x + w * .78, lo + lhh * .35, w * .1, lhh * .65); }
    c.strokeStyle = 'rgba(255,240,200,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 6, lo + lhh * .5); c.quadraticCurveTo(cx, lo - lhh * .1, x + w - 6, lo + lhh * .5); c.stroke();
    if (o < .5) { rr(c, cx - 7, top + h * .2, 14, 16, 3); c.fillStyle = '#f2d28b'; c.fill(); c.strokeStyle = '#25130a'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#25130a'; c.beginPath(); c.arc(cx, top + h * .2 + 7, 2.2, 0, 7); c.fill(); }
  }

  /* ================= GÕ NHỊP LUYỆN KHÍ ================= */
  var GZ = [{ k: 'perfect', n: 'HOÀN HẢO', pt: 1, c: '#fff0a0' }, { k: 'good', n: 'TỐT', pt: .6, c: '#ffc85a' }, { k: 'ok', n: 'KHÁ', pt: .3, c: '#ff9a4a' }, { k: 'miss', n: 'TRƯỢT', pt: 0, c: '#9aa3a1' }];
  function gnEnter() {
    V = { v: 'gn', ph: 'ready', P: [], age: 0, i: 0, pts: 0, res: [], tx: [], ph0: 0, zc: 0, pos: 0, swing: -1, sp: 1 }; V.tick = gnTick; $('.bd').innerHTML = stageHtml(); $('.st canvas').addEventListener('pointerdown', function (e) { e.preventDefault(); gnStrike(); }); gnPanel();
  }
  function gnPanel() {
    if (!V || V.v !== 'gn') return; head('Gõ Nhịp Luyện Khí', true); var c = M.cfg.gn, p = $('.pn'), l = left('gn'), jn = X.jobInfo(c.job), h = '';
    if (V.ph === 'ready') h = '<p class="tx">Gõ búa <b>' + c.strikes + ' lần</b>: bấm đúng lúc kim đi vào <b>vùng sáng</b>. Vùng sáng đổi chỗ và kim nhanh dần.</p><p class="tx">Thưởng: <b>' + c.tipPerPoint + ' Hạ</b>/điểm' + (jn && jn.learned ? ' · EXP nghề <b>' + esc(jn.name) + '</b> tối đa <b>' + c.maxExp + '</b>' : ' · <b>chưa học nghề ' + esc(jn ? jn.name : 'Luyện khí') + '</b> nên chưa có EXP nghề') + '. Còn <b>' + l + '</b> lượt.</p><button class="big" data-m="gnstart"' + (l ? '' : ' disabled') + '>🔨 Bắt đầu rèn</button>';
    else if (V.ph === 'play') h = '<p class="tx">Nhát <b>' + Math.min(V.i + 1, c.strikes) + '/' + c.strikes + '</b> · điểm <b>' + (Math.round(V.pts * 10) / 10) + '</b></p><button class="big" data-m="gnstrike">🔨 ĐÁNH!</button>';
    else if (V.ph === 'done') {
      var r = V.sum; h = '<div class="res" style="--c:' + r.col + '"><div class="rn">Phôi sắt hoàn thành</div><div class="ri">Hạng ' + r.grade + ' · ' + (Math.round(V.pts * 10) / 10) + '/' + c.strikes + ' điểm</div><div class="rp">+' + fmt(r.tip) + ' Hạ' + (r.exp != null ? ' · +' + r.exp + ' EXP ' + esc(r.jobName) + (r.up ? ' · <b class="up">Lên cấp nghề ' + r.lv + '!</b>' : '') : ' · chưa học nghề nên không có EXP') + '</div></div>' +
        '<button class="big" data-m="gnstart"' + (l ? '' : ' disabled') + '>Rèn tiếp (còn ' + l + ')</button><button class="big alt" data-m="back">Về sảnh</button>';
    }
    p.innerHTML = h;
  }
  function gnStart() {
    var c = M.cfg.gn; if (left('gn') < 1) { X.toast('Hôm nay đã hết lượt Gõ Nhịp.'); return gnPanel(); }
    use('gn'); V = { v: 'gn', ph: 'play', P: [], age: 0, i: 0, pts: 0, res: [], ph0: 0, swing: -1, tick: gnTick, lock: 0, shake: 0, tx: [] };
    gnNew(); gnPanel();
  }
  function gnNew() { var c = M.cfg.gn; V.zc = (Math.random() * 1.1 - .55); V.pos = 0; V.sp = +c.speed[Math.min(V.i, c.speed.length - 1)] || 1; V.lock = 0; V.hit = null; }
  function gnStrike() {
    if (!V || V.v !== 'gn' || V.ph !== 'play' || V.lock) return; var c = M.cfg.gn, z = c.zones, d = Math.abs(V.pos - V.zc), k = d <= +z.perfect ? 0 : d <= +z.good ? 1 : d <= +z.ok ? 2 : 3, G = GZ[k];
    V.lock = 1; V.hit = k; V.swing = 0; V.pts += G.pt; V.res.push(k); V.tx.push({ t: G.n, c: G.c, a: 0 }); V.fire = 0;
    gnPanel();
  }
  function gnFinish() {
    var c = M.cfg.gn, n = c.strikes, sc = V.pts, ratio = sc / n, grade = ratio >= .9 ? 'S' : ratio >= .7 ? 'A' : ratio >= .45 ? 'B' : 'C', col = { S: '#ffe08b', A: '#7fe3a0', B: '#8fd0ff', C: '#c0c6c4' }[grade];
    var tip = Math.round((+c.tipPerPoint || 0) * sc), exp = Math.round((+c.maxExp || 0) * ratio), jn = X.jobInfo(c.job), sum = { grade: grade, col: col, tip: tip, exp: null, jobName: jn ? jn.name : '' };
    if (tip > 0) X.earn(tip);
    if (jn && jn.learned) { var r = exp > 0 ? X.jobExp(c.job, exp) : null; sum.exp = exp; sum.up = !!(r && r.up); sum.lv = r ? r.lv : jn.lv; }
    var m = st(); if (sc > (m.best.gn || 0)) m.best.gn = Math.round(sc * 10) / 10; X.persist(); if (X.renderHUD) X.renderHUD();
    V.sum = sum; V.ph = 'done'; head('Gõ Nhịp Luyện Khí', true); gnPanel();
    burst(V.P, 180, 292, col, 40, 160, 120);
  }
  function gnTick(dt, t) {
    var S = scene(); if (!S || !V || V.v !== 'gn') return; var x = S.x, c = M.cfg.gn, i, sh = V.shake || 0;
    V.age += dt; if (V.ph === 'play' && !V.lock) { V.ph0 += dt * 1.55 * V.sp; V.pos = Math.sin(V.ph0); }
    if (sh > 0) { V.shake = Math.max(0, sh - dt * 30); x.save(); x.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh); }
    var gr = x.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#120c0a'); gr.addColorStop(.7, '#2a140c'); gr.addColorStop(1, '#3a1c0e'); x.fillStyle = gr; x.fillRect(-10, -10, 380, 420);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (i = 0; i < 8; i++) for (var j = 0; j < 6; j++) x.fillRect(i * 48 + (j % 2) * 24 - 24, j * 30, 46, 28);
    var fl = .8 + .2 * Math.sin(t * 7) * Math.sin(t * 4.3), fg = x.createRadialGradient(40, 360, 5, 40, 360, 220); fg.addColorStop(0, 'rgba(255,120,40,' + (.55 * fl) + ')'); fg.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = fg; x.fillRect(0, 120, 360, 280);
    var heat = clamp((V.pts || 0) / c.strikes + (V.ph === 'done' ? .2 : 0), 0, 1) * .6 + .3 + (V.hit != null && V.swing >= 0 && V.swing < .5 ? .1 : 0);
    /* thang đo */
    var cx = 180, cy = 188, Rr = 118, A0 = -Math.PI / 2, SP = Math.PI / 3, zc = V.zc || 0, active = V.ph === 'play';
    x.lineCap = 'butt'; x.lineWidth = 24; x.strokeStyle = '#0b0807'; x.beginPath(); x.arc(cx, cy, Rr, A0 - SP * 1.05, A0 + SP * 1.05); x.stroke();
    x.lineWidth = 20; x.strokeStyle = '#2a2018'; x.beginPath(); x.arc(cx, cy, Rr, A0 - SP, A0 + SP); x.stroke();
    if (active || V.ph === 'done') { [['ok', '#ff9a4a'], ['good', '#ffc85a'], ['perfect', '#fff6c0']].forEach(function (q) { var w = +c.zones[q[0]], a1 = A0 + clamp(zc - w, -1, 1) * SP, a2 = A0 + clamp(zc + w, -1, 1) * SP; x.strokeStyle = q[1]; x.globalAlpha = .9; x.lineWidth = 20; x.beginPath(); x.arc(cx, cy, Rr, a1, a2); x.stroke(); }); x.globalAlpha = 1;
      x.save(); x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,240,170,' + (.2 + .15 * Math.sin(t * 6)) + ')'; x.lineWidth = 30; x.beginPath(); x.arc(cx, cy, Rr, A0 + (zc - +c.zones.perfect) * SP, A0 + (zc + +c.zones.perfect) * SP); x.stroke(); x.restore(); }
    for (i = -4; i <= 4; i++) { var a = A0 + i / 4 * SP; x.strokeStyle = '#98794b'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * (Rr + 14), cy + Math.sin(a) * (Rr + 14)); x.lineTo(cx + Math.cos(a) * (Rr + 20), cy + Math.sin(a) * (Rr + 20)); x.stroke(); }
    var na = A0 + clamp(V.pos || 0, -1, 1) * SP;     var nx = cx + Math.cos(na) * (Rr + 4), ny = cy + Math.sin(na) * (Rr + 4);
    x.strokeStyle = '#f6e3ad'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(cx, cy); x.lineTo(nx, ny); x.stroke(); x.fillStyle = '#e4c27b'; x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.fill(); x.fillStyle = '#7a5a22'; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill();
    x.save(); x.globalCompositeOperation = 'lighter'; var ng = x.createRadialGradient(nx, ny, 1, nx, ny, 14); ng.addColorStop(0, 'rgba(255,240,170,.9)'); ng.addColorStop(1, 'rgba(255,240,170,0)'); x.fillStyle = ng; x.fillRect(nx - 16, ny - 16, 32, 32); x.restore();
    /* chấm tiến độ */
    for (i = 0; i < c.strikes; i++) { var rx = 180 + (i - (c.strikes - 1) / 2) * 22, rs = V.res && V.res[i]; x.fillStyle = rs == null ? '#1b1410' : GZ[rs].c; x.strokeStyle = i === (V.i || 0) && V.ph === 'play' ? '#fff0a0' : '#98794b'; x.lineWidth = 2; x.beginPath(); x.arc(rx, 28, 7, 0, 7); x.fill(); x.stroke(); }
    /* đe + phôi */
    var ax = 180, ay = 318; x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.ellipse(ax, ay + 62, 100, 12, 0, 0, 7); x.fill();
    var ag = x.createLinearGradient(0, ay, 0, ay + 60); ag.addColorStop(0, '#9aa5ad'); ag.addColorStop(1, '#3a434a'); x.fillStyle = ag; x.strokeStyle = '#12161a'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(ax - 92, ay); x.lineTo(ax + 78, ay); x.quadraticCurveTo(ax + 118, ay + 4, ax + 104, ay + 20); x.lineTo(ax + 58, ay + 22); x.lineTo(ax + 40, ay + 36); x.lineTo(ax + 56, ay + 60); x.lineTo(ax - 56, ay + 60); x.lineTo(ax - 40, ay + 36); x.lineTo(ax - 58, ay + 22); x.lineTo(ax - 92, ay + 16); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(ax - 88, ay + 2, 160, 3);
    var ig = x.createLinearGradient(0, ay - 20, 0, ay); var hc = [Math.round(120 + 135 * heat), Math.round(40 + 175 * heat * heat), Math.round(20 + 90 * heat * heat * heat)]; ig.addColorStop(0, 'rgb(' + hc[0] + ',' + hc[1] + ',' + hc[2] + ')'); ig.addColorStop(1, 'rgb(' + Math.round(hc[0] * .6) + ',' + Math.round(hc[1] * .45) + ',' + Math.round(hc[2] * .3) + ')');
    x.save(); x.globalCompositeOperation = 'lighter'; var hg = x.createRadialGradient(ax, ay - 8, 4, ax, ay - 8, 70); hg.addColorStop(0, 'rgba(255,150,60,' + (.45 * heat) + ')'); hg.addColorStop(1, 'rgba(255,100,20,0)'); x.fillStyle = hg; x.fillRect(ax - 80, ay - 80, 160, 100); x.restore();
    var q = V.i > 0 || V.ph === 'done' ? 1 : 0, wI = 70 + (V.i || 0) * 4 + (V.ph === 'done' ? 6 : 0); x.fillStyle = ig; rr(x, ax - wI / 2, ay - 18, wI, 18, 4); x.fill(); x.strokeStyle = 'rgba(80,20,5,.8)'; x.lineWidth = 1.5; x.stroke();
    for (i = 0; i < (V.res ? V.res.length : 0); i++) { x.strokeStyle = 'rgba(60,15,5,.55)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(ax - wI / 2 + 10 + i * (wI - 20) / 5, ay - 15); x.lineTo(ax - wI / 2 + 14 + i * (wI - 20) / 5, ay - 4); x.stroke(); }
    /* búa */
    var sw = V.swing, hx = 250, hy = 215, ang;
    if (sw >= 0 && V.hit != null) { V.swing += dt * 4.2; sw = V.swing; if (sw < .5) ang = -2.3 + ease(sw / .5) * 3.04; else { ang = .74 - ease((sw - .5) / .55) * 3.04; } if (sw >= .5 && !V.fire) { V.fire = 1; var G = GZ[V.hit]; V.shake = V.hit === 3 ? 3 : V.hit === 2 ? 6 : 10; burst(V.P, ax, ay - 14, V.hit === 0 ? '#fff0a0' : V.hit === 1 ? '#ffc85a' : V.hit === 2 ? '#ff9a4a' : '#8a8a8a', V.hit === 3 ? 6 : V.hit === 2 ? 16 : V.hit === 1 ? 26 : 44, 190, 110); }
      if (sw >= 1.1) { V.swing = -1; if (V.i + 1 >= c.strikes) { V.i++; gnFinish(); } else { V.i++; gnNew(); gnPanel(); } } } else ang = -2.3;
    if (V.ph !== 'done' || V.swing >= 0) { x.save(); x.translate(hx, hy); x.rotate(ang); x.fillStyle = '#7a4c24'; x.strokeStyle = '#25130a'; x.lineWidth = 2; rr(x, -4, -4, 8, 96, 3); x.fill(); x.stroke(); var hg2 = x.createLinearGradient(-26, 0, 26, 0); hg2.addColorStop(0, '#6c7780'); hg2.addColorStop(.5, '#c4ccd2'); hg2.addColorStop(1, '#5a646c'); x.fillStyle = hg2; rr(x, -30, 84, 60, 26, 5); x.fill(); x.stroke(); x.restore(); }
    V.tx.forEach(function (T) { T.a += dt; if (T.a < 1.2) { var k = T.a / 1.2; x.globalAlpha = 1 - k * k; x.font = 'bold ' + (20 + 6 * (1 - k)) + 'px Georgia'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#120c0a'; x.strokeText(T.t, 180, 250 - k * 40); x.fillStyle = T.c; x.fillText(T.t, 180, 250 - k * 40); x.globalAlpha = 1; } });
    parts(V.P, dt, x); if (sh > 0) x.restore();
    if (V.ph === 'ready') { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 360, 400); x.font = 'bold 16px Georgia'; x.textAlign = 'center'; x.fillStyle = '#ffd9a0'; x.fillText('Chuẩn bị gõ nhịp', 180, 190); }
  }

  /* ================= ĐỐ VUI TIÊN GIỚI ================= */
  function mk(q, correct, wrongs) { var o = shuffle([correct].concat(wrongs)); return { q: q, o: o, a: o.indexOf(correct) }; }
  var GEN = [
    function (D) { var RK = D.ranks; if (RK.length < 8) return null; var idx = pick(RK.map(function (_, i) { return i; }), 4), b = Math.max.apply(null, idx); return mk('Trong các cảnh giới sau, cảnh giới nào CAO nhất?', RK[b], idx.filter(function (i) { return i !== b; }).map(function (i) { return RK[i]; })); },
    function (D) { if (!VG.grade || !D.items.length) return null; var it = D.items[rnd(0, D.items.length - 1)], ns = []; for (var t = 1; t < VG.grade.N.length; t++) if (t !== it.tier) ns.push(VG.grade.N[t]); return mk('Vật phẩm «' + it.name + '» thuộc phẩm chất nào?', GNM(it.tier), pick(ns, 3)); },
    function (D) { var pr = D.items.filter(function (i) { return +i.price > 0; }); if (pr.length < 4) return null; for (var k = 0; k < 12; k++) { var s = pick(pr, 4), m = Math.max.apply(null, s.map(function (i) { return +i.price; })); if (s.filter(function (i) { return +i.price === m; }).length === 1) { var w = s.filter(function (i) { return +i.price !== m; }); return mk('Vật phẩm nào có giá trị CAO nhất?', s.filter(function (i) { return +i.price === m; })[0].name, w.map(function (i) { return i.name; })); } } return null; },
    function (D) { var cs = D.countries; if (cs.length < 2) return null; var pl = D.places.filter(function (p) { return p.country > 0 && p.name; }); if (!pl.length) return null; var p = pl[rnd(0, pl.length - 1)], own = cs.filter(function (c) { return c.id === p.country; })[0]; if (!own) return null; var ws = cs.filter(function (c) { return c.id !== p.country; }).map(function (c) { return c.name; }); ws.push('Không thuộc quốc gia nào'); return mk('«' + p.name + '» thuộc quốc gia nào?', own.name, pick(ws, 3)); },
    function (D) { var cs = D.countries, caps = D.places.filter(function (p) { return p.kind === 'capital' && p.country > 0; }); if (caps.length < 3) return null; var c = caps[rnd(0, caps.length - 1)], cn = cs.filter(function (x) { return x.id === c.country; })[0]; if (!cn) return null; return mk('Kinh thành của ' + cn.name + ' tên là gì?', c.name, pick(caps.filter(function (x) { return x !== c; }).map(function (x) { return x.name; }), 3)); },
    function (D) { var ms = D.mons.filter(function (m) { return m && m.name; }); if (ms.length < 1 || !VG.game) return null; var m = ms[rnd(0, ms.length - 1)], r = VG.game.monRank(m), cor = VG.game.rankName(r), ws = []; for (var k = 0; k < 40 && ws.length < 3; k++) { var q = clamp(r + rnd(-7, 7), 0, VG.game.MAXR), nm = VG.game.rankName(q); if (q !== r && ws.indexOf(nm) < 0) ws.push(nm); } return ws.length < 3 ? null : mk('Dị thú «' + m.name + '» ở cảnh giới nào?', cor, ws); },
    function (D) { var js = D.jobs.filter(function (j) { return j && j.name && (j.levels || []).length; }); if (!js.length) return null; var j = js[rnd(0, js.length - 1)], n = j.levels.length, ws = []; for (var k = 0; k < 40 && ws.length < 3; k++) { var q = n + rnd(-4, 4); if (q > 0 && q !== n && ws.indexOf(String(q)) < 0) ws.push(String(q)); } return ws.length < 3 ? null : mk('Nghề «' + j.name + '» có tất cả bao nhiêu cấp?', String(n), ws); }
  ];
  function dvBuild(n) {
    var q = X.quiz() || {}, GM = VG.game || {}, ranks = (GM.RK || []).slice(), D = { ranks: ranks, items: X.items().filter(function (i) { return i && i.name && i.tier >= 1; }), places: q.places || [], countries: q.countries || [], mons: q.mons || [], jobs: q.jobs || [] };
    var out = [], seen = {}, tries = 0; while (out.length < n && tries++ < 80) { var f = GEN[rnd(0, GEN.length - 1)], r = null; try { r = f(D); } catch (e) { r = null; } if (r && !seen[r.q]) { seen[r.q] = 1; out.push(r); } }
    return out;
  }
  function dvEnter() { V = { v: 'dv', ph: 'ready' }; dvPanel(); }
  function dvPanel() {
    if (!V || V.v !== 'dv') return; head('Đố Vui Tiên Giới', true); var c = M.cfg.dv, bd = $('.bd'), l = left('dv');
    if (V.ph === 'ready') { V.tick = null; bd.innerHTML = '<div class="scroll">📜 Thử tài hiểu biết về Vân Giáp.<br><small style="font-size:13px">' + c.questions + ' câu · ' + c.seconds + ' giây mỗi câu · ' + c.perCorrect + ' Hạ mỗi câu đúng · trả lời đúng tất cả thưởng thêm ' + c.perfectBonus + ' Hạ</small></div><p class="tx">Câu hỏi lấy từ dữ liệu thật của game (cảnh giới, vật phẩm, quốc gia, dị thú, nghề). Còn <b>' + l + '</b> lượt hôm nay.' + (st().best.dv != null ? ' Kỷ lục: <b>' + st().best.dv + '/' + c.questions + '</b>.' : '') + '</p><button class="big" data-m="dvstart"' + (l ? '' : ' disabled') + '>📜 Bắt đầu</button>'; }
    else if (V.ph === 'q') dvQ();
    else if (V.ph === 'done') { var s = V.sum; bd.innerHTML = '<div class="res" style="--c:' + s.col + '"><div class="rn">Kết quả</div><div class="ri">' + V.ok + '/' + V.qs.length + ' câu đúng</div><div class="rp">+' + fmt(s.total) + ' Hạ' + (s.bonus ? ' (gồm thưởng toàn đúng ' + s.bonus + ')' : '') + '</div></div><div class="dots" style="margin:8px 0">' + V.qs.map(function (q) { return '<i class="' + (q.r ? 'ok' : 'no') + '"></i>'; }).join('') + '</div><button class="big" data-m="dvstart"' + (l ? '' : ' disabled') + '>Chơi tiếp (còn ' + l + ')</button><button class="big alt" data-m="back">Về sảnh</button>'; }
  }
  function dvStart() {
    var c = M.cfg.dv; if (left('dv') < 1) { X.toast('Hôm nay đã hết lượt Đố Vui.'); return dvPanel(); }
    var qs = dvBuild(+c.questions); if (qs.length < Math.min(3, +c.questions)) { X.toast('Chưa đủ dữ liệu game để ra đề. Chưa mất lượt.'); return; }
    use('dv'); V = { v: 'dv', ph: 'q', qs: qs, i: 0, ok: 0, t: +c.seconds, lock: 0 }; V.tick = dvTick; dvPanel();
  }
  function dvQ() {
    var c = M.cfg.dv, q = V.qs[V.i], bd = $('.bd'); V.t = +c.seconds; V.lock = 0; V.pick = -1;
    bd.innerHTML = '<div class="qh"><div class="ring"><svg viewBox="0 0 58 58"><circle cx="29" cy="29" r="25" fill="#0b171e" stroke="#1b2f37" stroke-width="6"/><circle id="mgr" cx="29" cy="29" r="25" fill="none" stroke="#77c5a6" stroke-width="6" stroke-linecap="round" stroke-dasharray="157" stroke-dashoffset="0"/></svg><b id="mgt">' + c.seconds + '</b></div><div class="dots">' + V.qs.map(function (x, k) { return '<i class="' + (k < V.i ? (x.r ? 'ok' : 'no') : k === V.i ? 'cur' : '') + '"></i>'; }).join('') + '</div></div>' +
      '<div class="scroll">' + esc(q.q) + '</div>' + q.o.map(function (o, k) { return '<button class="op" data-m="dvans" data-v="' + k + '"><u>' + 'ABCD'[k] + '</u><span>' + esc(o) + '</span></button>'; }).join('');
    bd.scrollTop = 0;
  }
  function dvTick(dt) {
    if (!V || V.v !== 'dv' || V.ph !== 'q' || V.lock) return; var c = M.cfg.dv; V.t -= dt; var r = $('#mgr'), t = $('#mgt');
    if (r) { r.setAttribute('stroke-dashoffset', String(157 * (1 - clamp(V.t / c.seconds, 0, 1)))); r.setAttribute('stroke', V.t < 5 ? '#e0605a' : V.t < 9 ? '#e4c27b' : '#77c5a6'); } if (t) t.textContent = Math.max(0, Math.ceil(V.t));
    if (V.t <= 0) dvAnswer(-1);
  }
  function dvAnswer(k) {
    if (!V || V.v !== 'dv' || V.ph !== 'q' || V.lock) return; V.lock = 1; var q = V.qs[V.i], right = k === q.a; q.r = right; if (right) V.ok++;
    var ops = R.querySelectorAll('.op'); ops.forEach(function (b, i) { if (i === q.a) b.classList.add('ok'); else if (i === k) b.classList.add('no'); else b.classList.add('dim'); });
    var dots = R.querySelectorAll('.dots i'); if (dots[V.i]) dots[V.i].className = right ? 'ok' : 'no';
    var my = V, i0 = V.i; setTimeout(function () { if (V !== my || !R) return; if (i0 + 1 >= V.qs.length) dvFinish(); else { V.i++; dvQ(); } }, right ? 850 : 1500);
  }
  function dvFinish() {
    var c = M.cfg.dv, n = V.qs.length, base = V.ok * (+c.perCorrect || 0), bonus = V.ok === n ? (+c.perfectBonus || 0) : 0, total = base + bonus, ratio = V.ok / n;
    if (total > 0) X.earn(total); var m = st(); if (V.ok > (m.best.dv == null ? -1 : m.best.dv)) m.best.dv = V.ok; X.persist(); if (X.renderHUD) X.renderHUD();
    V.sum = { total: total, bonus: bonus, col: ratio >= 1 ? '#ffe08b' : ratio >= .6 ? '#7fe3a0' : '#c0c6c4' }; V.ph = 'done'; V.tick = null; dvPanel();
  }
  M.U = { X: function () { return X; }, V: function (v) { if (arguments.length) V = v; return V; }, $: $, st: st, left: left, use: use, head: head, lobby: lobby, scene: scene, toLogic: toLogic, parts: parts, burst: burst, stageHtml: stageHtml,
    fmt: fmt, rnd: rnd, esc: esc, clamp: clamp, ease: ease, rr: rr, rgba: rgba, shuffle: shuffle, pick: pick, GC: GC, GNM: GNM, ICO: ICO, gbItemPool: gbPool };
})(typeof window != 'undefined' ? window : globalThis);
