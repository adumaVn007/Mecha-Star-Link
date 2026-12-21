/* vg-minigame2.js — Du Hí Quán, Giai đoạn 2: Câu Cá Linh Hồ · Ghép Linh Thảo · Đấu Trường Giả Lập · Cờ Trận (Tứ Tử Liên Châu).
   Mở rộng vg-minigame.js qua M.reg; cấu hình ở database/minigames.json (mục cf, gl, dt, co). Phần thưởng đi qua ctx của vg-minigame.js. */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {}, M = VG.mini; if (!M || !M.U) return; var U = M.U;
  var $ = U.$, rnd = U.rnd, esc = U.esc, fmt = U.fmt, clamp = U.clamp, ease = U.ease, rr = U.rr, rgba = U.rgba, GC = U.GC, GNM = U.GNM;
  var X = function () { return U.X(); }, V = function () { return U.V(); }, C = function (k) { return M.cfg[k]; };
  var COLS = ['#a89f8d', '#4fa86a', '#3d7fd6', '#8c52d6', '#d9a21b'];
  function poolItems(maxTier, type) { return U.gbItemPool().filter(function (i) { return i.tier <= maxTier && (!type || i.type === type); }); }
  function giveItem(maxTier, type) { var L = poolItems(maxTier, type); if (!L.length || X().bagFree() < 1) return null; var it = L[rnd(0, L.length - 1)], r = X().bagAdd(it.id, 1); return r && r.ok ? it : null; }
  function wpick(L) { var t = 0, i; L.forEach(function (f) { t += +f.w || 0; }); var r = Math.random() * t; for (i = 0; i < L.length; i++) { r -= +L[i].w || 0; if (r < 0) return L[i]; } return L[L.length - 1]; }
  function refresh() { var x = X(); if (x.renderHUD) x.renderHUD(); }
  (function css() {
    var s = document.createElement('style'); s.id = 'mg-css2';
    s.textContent = [
      '#vgmg .gl-hd{display:flex;align-items:center;gap:10px;margin:2px 0 8px}#vgmg .gl-bar{flex:1;height:10px;border-radius:6px;background:#0b171e;border:1px solid #98794b;overflow:hidden}#vgmg .gl-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#4fc47e,#e4c27b)}#vgmg .gl-mv{font-size:13px;color:#e4c27b;white-space:nowrap}',
      '#vgmg .gl-g{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;perspective:900px}',
      '#vgmg .gl-c{position:relative;aspect-ratio:3/4;padding:0;border:0;background:none;cursor:pointer;font:inherit;color:inherit}',
      '#vgmg .gl-c .in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .42s cubic-bezier(.3,1.4,.5,1)}#vgmg .gl-c.open .in,#vgmg .gl-c.done .in{transform:rotateY(180deg)}',
      '#vgmg .gl-c .ft,#vgmg .gl-c .bk{position:absolute;inset:0;border-radius:12px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;border:2px solid #98794b;box-shadow:0 3px 10px #0009}',
      '#vgmg .gl-c .ft{background:radial-gradient(circle at 50% 45%,#2f6a5a 0,#17383a 55%,#0d1d24);}#vgmg .gl-c .ft::after{content:"✿";font-size:30px;color:#e4c27b88}',
      '#vgmg .gl-c .bk{transform:rotateY(180deg);background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--c) 40%,#f3e7c4),#efe3c3 70%);border-color:var(--c);color:#3a2d18;text-align:center;padding:2px}',
      '#vgmg .gl-c .bk em{font-style:normal;font-size:30px;line-height:1.1}#vgmg .gl-c .bk small{font-size:10.5px;line-height:1.1;margin-top:2px;font-weight:bold}',
      '#vgmg .gl-c.done .bk{box-shadow:0 0 14px var(--c),0 3px 10px #0009;animation:glp .6s}@keyframes glp{50%{filter:brightness(1.4)}}',
      '#vgmg .pick{display:flex;gap:8px;margin:6px 0}#vgmg .pick button{flex:1;min-height:46px;border-radius:10px;border:1px solid #8d754b;background:#1a2d36;color:#f3e7c9;font:bold 13px Georgia;cursor:pointer}#vgmg .pick button.on{background:linear-gradient(#d7ae62,#8a622b);color:#2a1a06}',
      '#vgmg .op.mo small{display:block;color:#aab8b7;font-size:11.5px}#vgmg .op.mo{flex-wrap:wrap}#vgmg .tg{margin-left:auto;font-size:11.5px;padding:2px 8px;border-radius:10px;border:1px solid currentColor}'
    ].join('\n'); document.head.appendChild(s);
  })();

  /* ================= CÂU CÁ LINH HỒ ================= */
  var SEASON = ['Xuân', 'Hạ', 'Thu', 'Đông'];
  function seasonIdx() { return Math.floor(((X().ST().day | 0 || 1) - 1) / 30) % 4; }
  function cfFish() { var c = C('cf'), s = c.seasons && c.seasons[seasonIdx()]; return s ? s.fish : []; }
  function cfEnter() { U.V({ v: 'cf', ph: 'ready', P: [], age: 0, w: 0, b: 0, p: 0, tl: 0, rip: [] }); V().tick = cfTick; V().panel = cfPanel; $('.bd').innerHTML = U.stageHtml(); $('.st canvas').addEventListener('pointerdown', function (e) { e.preventDefault(); cfHook(); }); cfPanel(); }
  function cfPanel() {
    var v = V(); if (!v || v.v !== 'cf') return; U.head('Câu Cá Linh Hồ', true); var c = C('cf'), l = U.left('cf'), p = $('.pn'), h = '', sn = c.seasons && c.seasons[seasonIdx()];
    if (v.ph === 'ready') h = '<p class="tx">Mùa <b>' + SEASON[seasonIdx()] + '</b>: ' + (sn ? sn.fish.map(function (f, i) { return '<span style="color:' + COLS[i] + '">' + esc(f.n) + '</span>'; }).join(' · ') : '') + '.</p><p class="tx">Thả câu, đợi cá cắn rồi <b>chạm ngay</b>. Sau đó chạm liên tục để kéo cá lên trước khi dây tuột. Còn <b>' + l + '</b> lượt.</p><button class="big" data-m="cfcast"' + (l ? '' : ' disabled') + '>🎣 Thả câu</button>';
    else if (v.ph === 'wait') h = '<p class="tx">Đang đợi cá cắn… <b>đừng giật sớm</b>.</p><button class="big alt" data-m="cfhook">Giật cần</button>';
    else if (v.ph === 'bite') h = '<p class="tx"><b style="color:#ffe08b">CÁ CẮN CÂU!</b> Chạm ngay!</p><button class="big" data-m="cfhook">🎣 GIẬT!</button>';
    else if (v.ph === 'reel') h = '<p class="tx">Chạm liên tục để kéo cá lên!</p><button class="big" data-m="cfhook">🌀 KÉO!</button>';
    else if (v.ph === 'done') { var r = v.res; h = r.ok ? '<div class="res" style="--c:' + COLS[r.tier] + '"><div class="rn">Câu được cá</div><div class="ri">🐟 ' + esc(r.fish.n) + '</div><div class="rp">+' + fmt(r.fish.v) + ' Hạ' + (r.item ? ' · tìm thấy thêm ' + esc(r.item.name) + ' trong bụng cá' : '') + '</div></div>' : '<div class="res" style="--c:#9aa3a1"><div class="rn">Hụt rồi</div><div class="ri">' + esc(r.why) + '</div></div>'; h += '<button class="big" data-m="cfcast"' + (l ? '' : ' disabled') + '>Thả câu tiếp (còn ' + l + ')</button><button class="big alt" data-m="back">Về sảnh</button>'; }
    p.innerHTML = h;
  }
  function cfCast() { var v = V(); if (U.left('cf') < 1) { X().toast('Hôm nay đã hết lượt câu cá.'); return cfPanel(); } U.use('cf'); v.ph = 'wait'; v.age = 0; v.w = C('cf').wait[0] + Math.random() * (C('cf').wait[1] - C('cf').wait[0]); v.dip = 0; v.res = null; cfPanel(); }
  function cfEnd(ok, why) {
    var v = V(), r = { ok: ok, why: why }; if (ok) { var f = cfFish(), fish = wpick(f), tier = f.indexOf(fish); r.fish = fish; r.tier = tier; X().earn(fish.v); if (Math.random() < +C('cf').itemChance) r.item = giveItem(+C('cf').itemMaxTier || 2); refresh(); U.burst(v.P, 180, 235, COLS[tier], 30, 140, 120); } else U.burst(v.P, 180, 235, '#9ab', 8, 60, 20);
    X().persist(); v.res = r; v.ph = 'done'; cfPanel();
  }
  function cfHook() {
    var v = V(); if (!v || v.v !== 'cf') return; var c = C('cf');
    if (v.ph === 'wait') return cfEnd(false, 'Giật sớm, cá giật mình bỏ đi.');
    if (v.ph === 'bite') { v.ph = 'reel'; v.p = 32; v.tl = +c.reel.time; v.age = 0; cfPanel(); }
    else if (v.ph === 'reel') { v.p += +c.reel.tap; U.burst(v.P, 180 + Math.random() * 30 - 15, 236, '#bfe8ff', 5, 70, 40); }
  }
  function cfTick(dt, t) {
    var S = U.scene(), v = V(); if (!S || !v || v.v !== 'cf') return; var x = S.x, i, c = C('cf'); v.age += dt;
    if (v.ph === 'wait') { v.w -= dt; if (v.w <= 0) { v.ph = 'bite'; v.b = +c.bite; v.age = 0; U.burst(v.P, 180, 236, '#ffffff', 14, 90, 30); cfPanel(); } }
    else if (v.ph === 'bite') { v.b -= dt; if (v.b <= 0) cfEnd(false, 'Cá nhả mồi và bơi mất.'); }
    else if (v.ph === 'reel') { v.tl -= dt; v.p -= (+c.reel.drain) * dt * (1 + .6 * Math.pow(Math.sin(v.age * 3.1), 2)); if (v.p >= +c.reel.need) cfEnd(true); else if (v.p <= 0) cfEnd(false, 'Dây tuột, cá thoát mất.'); else if (v.tl <= 0) cfEnd(false, 'Cá quá khỏe, hết sức kéo.'); }
    var sky = x.createLinearGradient(0, 0, 0, 170); sky.addColorStop(0, '#0d1c33'); sky.addColorStop(1, '#3a5a6a'); x.fillStyle = sky; x.fillRect(0, 0, 360, 400);
    x.fillStyle = '#e9f1d8'; x.beginPath(); x.arc(270, 58, 24, 0, 7); x.fill(); x.fillStyle = '#0d1c33'; x.beginPath(); x.arc(262, 52, 22, 0, 7); x.fill();
    var mg = x.createRadialGradient(270, 58, 10, 270, 58, 90); mg.addColorStop(0, 'rgba(233,241,216,.35)'); mg.addColorStop(1, 'rgba(233,241,216,0)'); x.fillStyle = mg; x.fillRect(180, 0, 180, 170);
    [['#1a2f3c', 150, [[0, 150], [60, 90], [110, 130], [170, 70], [230, 128], [300, 85], [360, 140]]], ['#122430', 170, [[0, 170], [80, 125], [150, 160], [220, 118], [290, 158], [360, 130]]]].forEach(function (m) { x.fillStyle = m[0]; x.beginPath(); x.moveTo(0, m[1] + 20); m[2].forEach(function (p) { x.lineTo(p[0], p[1]); }); x.lineTo(360, m[1] + 20); x.closePath(); x.fill(); });
    var wg = x.createLinearGradient(0, 165, 0, 400); wg.addColorStop(0, '#2a6a7a'); wg.addColorStop(1, '#0a2230'); x.fillStyle = wg; x.fillRect(0, 165, 360, 235);
    x.strokeStyle = 'rgba(190,240,255,.22)'; x.lineWidth = 1.5; for (i = 0; i < 14; i++) { var wy = 182 + i * 16, amp = 1.5 + i * .25; x.beginPath(); for (var k = 0; k <= 360; k += 8) { var yy = wy + Math.sin(k / 28 + t * 1.3 + i) * amp; if (k) x.lineTo(k, yy); else x.moveTo(k, yy); } x.stroke(); }
    x.fillStyle = 'rgba(233,241,216,.14)'; x.fillRect(262, 170, 16, 230);
    [[60, 330, 34], [300, 350, 40], [250, 300, 26], [110, 375, 30]].forEach(function (p, j) { x.fillStyle = '#2f7a55'; x.beginPath(); x.ellipse(p[0], p[1] + Math.sin(t + j) * 1.2, p[2], p[2] * .34, 0, 0, 7); x.fill(); x.fillStyle = '#e8a6c0'; x.beginPath(); x.ellipse(p[0] - 4, p[1] - 5, 6, 4, 0, 0, 7); x.fill(); });
    [10, 30, 330, 348].forEach(function (rx, j) { x.strokeStyle = '#26503a'; x.lineWidth = 3; x.beginPath(); x.moveTo(rx, 400); x.quadraticCurveTo(rx + Math.sin(t + j) * 5, 330, rx + (j < 2 ? 14 : -14), 290 + j * 8); x.stroke(); });
    var bx = 180, by = 236 + (v.ph === 'bite' ? 7 + Math.sin(t * 25) * 3 : Math.sin(t * 2) * 1.5), p = v.ph === 'reel' ? clamp(v.p / +c.reel.need, 0, 1) : 0;
    if (v.ph === 'reel') { bx = 180 + Math.sin(v.age * 9) * 34 * (1 - p); by = 238 + Math.cos(v.age * 7) * 6; }
    if (v.ph === 'reel' || v.ph === 'bite') { x.save(); x.fillStyle = 'rgba(10,30,44,.7)'; x.translate(bx, by + 12); x.rotate(Math.sin(v.age * 12) * .5); x.beginPath(); x.ellipse(0, 0, 22, 8, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(-18, 0); x.lineTo(-34, -9 + Math.sin(v.age * 18) * 5); x.lineTo(-34, 9); x.closePath(); x.fill(); x.restore(); }
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.2; for (i = 1; i <= 2; i++) { var rp = ((t * .5 + i * .5) % 1); x.globalAlpha = (1 - rp) * (v.ph === 'ready' ? .15 : .5); x.beginPath(); x.ellipse(bx, by + 6, 8 + rp * 28, 3 + rp * 9, 0, 0, 7); x.stroke(); } x.globalAlpha = 1;
    x.strokeStyle = '#7a4c24'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(360, 150); x.lineTo(268, 52); x.stroke();
    x.strokeStyle = 'rgba(245,245,245,.85)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(268, 52); x.quadraticCurveTo((268 + bx) / 2 + 10, (52 + by) / 2 + 40 * (1 - p), bx, by); x.stroke();
    x.fillStyle = '#e0453a'; x.beginPath(); x.arc(bx, by, 6, Math.PI, 0); x.fill(); x.fillStyle = '#f6f6f6'; x.beginPath(); x.arc(bx, by, 6, 0, Math.PI); x.fill();
    if (v.ph === 'bite') { x.font = 'bold 44px Georgia'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = '#0a1117'; x.strokeText('!', bx, by - 34 - Math.sin(t * 20) * 4); x.fillStyle = '#ffe08b'; x.fillText('!', bx, by - 34 - Math.sin(t * 20) * 4); }
    if (v.ph === 'reel') { x.fillStyle = '#0a1117cc'; rr(x, 330, 110, 18, 220, 8); x.fill(); x.strokeStyle = '#98794b'; x.lineWidth = 2; x.stroke(); x.fillStyle = p < .25 ? '#e0605a' : p < .6 ? '#e4c27b' : '#4fc47e'; rr(x, 333, 113 + 214 * (1 - p), 12, 214 * p, 5); x.fill(); x.fillStyle = '#0a1117cc'; x.fillRect(20, 14, 200, 8); x.fillStyle = '#8fd0ff'; x.fillRect(20, 14, 200 * clamp(v.tl / +c.reel.time, 0, 1), 8); }
    if (v.ph === 'ready') { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 360, 400); x.font = 'bold 16px Georgia'; x.textAlign = 'center'; x.fillStyle = '#e9f1d8'; x.fillText('Mùa ' + SEASON[seasonIdx()] + ' · Linh Hồ yên ả', 180, 120); }
    for (i = 0; i < 12; i++) { var fx = (i * 83 + t * 8) % 360, fy = 120 + ((i * 47) % 150) + Math.sin(t + i) * 12; x.globalAlpha = .4 + .4 * Math.sin(t * 2 + i); x.fillStyle = '#d8ff8a'; x.beginPath(); x.arc(fx, fy, 1.8, 0, 7); x.fill(); } x.globalAlpha = 1;
    U.parts(v.P, dt, x);
  }

  /* ================= GHÉP LINH THẢO ================= */
  var HG = ['🍃', '🌸', '🍄', '🌺', '🌾', '🌼', '🌿', '🍀'];
  function glHerbs() { return U.gbItemPool().filter(function (i) { return i.type === 'thao'; }); }
  function glEnter() { U.V({ v: 'gl', ph: 'ready' }); V().panel = glPanel; glPanel(); }
  function glPanel() {
    var v = V(); if (!v || v.v !== 'gl') return; U.head('Ghép Linh Thảo', true); var c = C('gl'), l = U.left('gl'), bd = $('.bd');
    if (v.ph === 'ready') { v.tick = null; bd.innerHTML = '<div class="scroll">🌿 Lật thẻ, ghép các cặp linh thảo giống nhau.<br><small style="font-size:13px">' + c.pairs + ' cặp · ' + c.seconds + ' giây · ' + c.perPair + ' Hạ/cặp + thưởng thời gian còn lại · xong trong ' + c.perfectMoves + ' lượt lật thưởng thêm ' + c.perfectBonus + ' Hạ</small></div><p class="tx">Hoàn thành có cơ hội nhặt thêm một linh thảo thật vào túi. Còn <b>' + l + '</b> lượt hôm nay.' + (glHerbs().length < c.pairs ? ' <b>Chưa đủ dữ liệu linh thảo.</b>' : '') + '</p><button class="big" data-m="glstart"' + (l && glHerbs().length >= c.pairs ? '' : ' disabled') + '>🌿 Bắt đầu</button>'; }
    else if (v.ph === 'done') { var r = v.res; bd.innerHTML = '<div class="res" style="--c:' + (r.win ? '#ffe08b' : '#c0c6c4') + '"><div class="rn">' + (r.win ? 'Hoàn thành!' : 'Hết giờ') + '</div><div class="ri">' + r.pairs + '/' + c.pairs + ' cặp · ' + v.moves + ' lượt lật</div><div class="rp">+' + fmt(r.total) + ' Hạ' + (r.bonus ? ' (có thưởng thần tốc)' : '') + (r.item ? ' · nhặt được ' + esc(r.item.name) : '') + '</div></div><button class="big" data-m="glstart"' + (l ? '' : ' disabled') + '>Chơi tiếp (còn ' + l + ')</button><button class="big alt" data-m="back">Về sảnh</button>'; }
  }
  function glStart() {
    var c = C('gl'); if (U.left('gl') < 1) { X().toast('Hôm nay đã hết lượt.'); return glPanel(); } var H = glHerbs(); if (H.length < c.pairs) return;
    use2('gl'); var hs = U.pick(H, +c.pairs), ic = U.shuffle(HG), cards = U.shuffle(hs.concat(hs).map(function (h, i) { return { h: h, e: ic[hs.indexOf(h)] }; }));
    var v = { v: 'gl', ph: 'play', cards: cards, first: -1, lock: 0, moves: 0, found: 0, t: +c.seconds, panel: glPanel }; U.V(v);
    $('.bd').innerHTML = '<div class="gl-hd"><span class="gl-mv" id="glm">Lượt lật: 0</span><div class="gl-bar"><i id="glb"></i></div><span class="gl-mv" id="glt">' + c.seconds + 's</span></div><div class="gl-g">' + cards.map(function (k, i) { return '<button class="gl-c" data-m="glc" data-v="' + i + '" style="--c:' + COLS[Math.min(4, k.h.tier - 1)] + '"><span class="in"><span class="ft"></span><span class="bk"><em>' + k.e + '</em><small>' + esc(k.h.name) + '</small></span></span></button>'; }).join('') + '</div>';
    v.tick = function (dt) { if (v.ph !== 'play') return; v.t -= dt; var b = $('#glb'), t = $('#glt'); if (b) b.style.width = clamp(v.t / c.seconds * 100, 0, 100) + '%'; if (t) t.textContent = Math.max(0, Math.ceil(v.t)) + 's'; if (v.t <= 0) glEnd(false); };
  }
  function use2(k) { U.use(k); }
  function glFlip(i) {
    var v = V(), el = $('.gl-c[data-v="' + i + '"]'), cd = v.cards[i]; if (!v || v.ph !== 'play' || v.lock || !el || cd.open || cd.done) return;
    cd.open = true; el.classList.add('open');
    if (v.first < 0) { v.first = i; return; }
    v.moves++; $('#glm').textContent = 'Lượt lật: ' + v.moves; var a = v.first, b = i; v.first = -1;
    if (v.cards[a].h.id === cd.h.id) { v.cards[a].done = cd.done = true; $('.gl-c[data-v="' + a + '"]').classList.add('done'); el.classList.add('done'); v.found++; if (v.found >= v.cards.length / 2) setTimeout(function () { if (V() === v) glEnd(true); }, 700); }
    else { v.lock = 1; setTimeout(function () { if (V() !== v) return; v.cards[a].open = cd.open = false; var ea = $('.gl-c[data-v="' + a + '"]'); if (ea) ea.classList.remove('open'); el.classList.remove('open'); v.lock = 0; }, 750); }
  }
  function glEnd(win) {
    var v = V(), c = C('gl'); if (v.ph !== 'play') return; v.ph = 'done'; v.tick = null;
    var total = win ? v.found * c.perPair + Math.floor(Math.max(0, v.t) * (+c.timeBonusPerSec || 0)) : Math.floor(v.found * c.perPair / 2), bonus = win && v.moves <= +c.perfectMoves;
    if (bonus) total += +c.perfectBonus; var item = null; if (win && Math.random() < +c.itemChance) { var h = v.cards[rnd(0, v.cards.length - 1)].h; if (X().bagFree() > 0) { var r = X().bagAdd(h.id, 1); if (r && r.ok) item = h; } }
    if (total > 0) X().earn(total); X().persist(); refresh(); var best = U.st().best; if (win && (!best.gl || v.moves < best.gl)) best.gl = v.moves;
    v.res = { win: win, total: total, bonus: bonus, item: item, pairs: v.found }; glPanel();
  }

  /* ================= ĐẤU TRƯỜNG GIẢ LẬP ================= */
  var STN = { atk: 'Công', bal: 'Cân bằng', def: 'Thủ' };
  function dtMons() { var q = X().quiz ? X().quiz() : null; return ((q && q.mons) || []).filter(function (m) { return m && +m.hp > 0 && +m.atk > 0 && +m.spd > 0 && !m.boss; }); }
  function dtOk() { return !!(X().power && dtMons().length); }
  function dtEnter() { U.V({ v: 'dt', ph: 'pick', stance: 'bal', P: [], age: 0, tx: [], lunge: { p: 0, m: 0 }, shown: { p: 0, m: 0 }, q: [], round: 0, cd: 0 }); var v = V(); v.panel = dtPanel; v.tick = dtTick; v.ops = U.pick(dtMons(), 3); $('.bd').innerHTML = U.stageHtml(); dtPanel(); }
  function rankOf(m) { return VG.game ? VG.game.monRank(m) : (m.rank | 0); }
  function dtPanel() {
    var v = V(); if (!v || v.v !== 'dt') return; U.head('Đấu Trường Giả Lập', true); var c = C('dt'), l = U.left('dt'), p = $('.pn'), h = '', pw = X().power();
    if (v.ph === 'pick') {
      h = '<p class="tx">Chiến đấu giả lập: <b>không mất HP thật</b>. Thắng nhận Hạ. Còn <b>' + l + '</b> lượt. Chỉ số của bạn: ❤ ' + fmt(pw.hp) + ' · ⚔ ' + fmt(pw.atk) + '.</p><div class="pick">' + ['atk', 'bal', 'def'].map(function (k) { return '<button data-m="dtst" data-v="' + k + '" class="' + (v.stance === k ? 'on' : '') + '">' + STN[k] + '</button>'; }).join('') + '</div>' +
        v.ops.map(function (m, i) { var rt = (pw.hp * pw.atk) / (m.hp * m.atk), tag = rt >= 1.6 ? ['Dễ', '#7fe3a0'] : rt >= .9 ? ['Cân bằng', '#ffd96a'] : ['Khó', '#ff9a8f']; return '<button class="op mo" data-m="dtgo" data-v="' + i + '"' + (l ? '' : ' disabled') + '><u>⚔</u><span>' + esc(m.name) + '<small>' + esc(VG.game ? VG.game.rankName(rankOf(m)) : '') + ' · ❤ ' + fmt(m.hp + (+m.sh || 0)) + ' · ⚔ ' + fmt(m.atk) + ' · thưởng ' + (+c.base + +c.perRank * rankOf(m)) + ' Hạ</small></span><span class="tg" style="color:' + tag[1] + '">' + tag[0] + '</span></button>'; }).join('');
    } else if (v.ph === 'fight') h = '<p class="tx">Thế đấu: <b>' + STN[v.stance] + '</b> · Vòng <b>' + v.round + '</b></p><button class="big' + (v.ult ? '' : ' alt') + '" data-m="dtult"' + (v.cd > 0 ? ' disabled' : '') + '>✦ Tuyệt kỹ ×' + c.ultMult + (v.cd > 0 ? ' (hồi ' + v.cd + ' vòng)' : v.ult ? ' · SẴN SÀNG' : '') + '</button>';
    else if (v.ph === 'done') { var r = v.res; h = '<div class="res" style="--c:' + (r.win ? '#ffe08b' : '#9aa3a1') + '"><div class="rn">' + (r.win ? 'Chiến thắng' : 'Thất bại') + '</div><div class="ri">' + esc(v.mo.name) + '</div><div class="rp">' + (r.win ? '+' + fmt(r.reward) + ' Hạ' : 'Không có thưởng · không mất gì') + ' · ' + v.round + ' vòng</div></div><button class="big" data-m="dtagain"' + (l ? '' : ' disabled') + '>Đấu tiếp (còn ' + l + ')</button><button class="big alt" data-m="back">Về sảnh</button>'; }
    p.innerHTML = h;
  }
  var imgs = {}; function img(s) { var i = imgs[s]; if (i) return i.ok ? i.el : null; var el = new Image(); imgs[s] = i = { el: el, ok: false }; el.onload = function () { i.ok = true; }; el.src = s; return null; }
  function dtGo(i) {
    var v = V(), c = C('dt'); if (U.left('dt') < 1) return; var m = v.ops[i], pw = X().power(); if (!m) return; U.use('dt');
    v.ph = 'fight'; v.pl = { hp: pw.hp, max: pw.hp, atk: pw.atk, spd: pw.spd }; v.mo = { hp: m.hp + (+m.sh || 0), max: m.hp + (+m.sh || 0), atk: m.atk, spd: m.spd, name: m.name, img: m.img, def: m }; v.m = m; v.round = 0; v.q = []; v.wait = .6; v.cd = 0; v.ult = false; v.lunge = { p: 0, m: 0 }; v.shown = { p: v.pl.hp, m: v.mo.hp }; dtPanel();
  }
  function dtAtk(who) {
    var v = V(), c = C('dt'), me = who === 'p' ? v.pl : v.mo, ot = who === 'p' ? v.mo : v.pl, st = c.stance[v.stance] || [1, 1], mult = who === 'p' ? st[0] : st[1], crit = Math.random() < +c.crit, ult = who === 'p' && v.ult;
    var d = Math.max(1, Math.round(me.atk * (.85 + Math.random() * .3) * mult * (crit ? 1.6 : 1) * (ult ? +c.ultMult : 1))); ot.hp = Math.max(0, ot.hp - d); v.lunge[who] = 1;
    var tx = who === 'p' ? 270 : 92; v.tx.push({ t: (ult ? '✦ ' : crit ? '★ ' : '') + '-' + d, x: tx, y: 200, a: 0, c: ult ? '#ffe08b' : crit ? '#ffb15a' : who === 'p' ? '#fff' : '#ff9a8f' }); U.burst(v.P, tx, 215, ult ? '#ffe08b' : who === 'p' ? '#8fe3cf' : '#ff6a5a', ult ? 36 : crit ? 22 : 12, 150, 70);
    if (ult) { v.ult = false; v.cd = +c.ultCd; }
    if (ot.hp <= 0) dtEnd(who === 'p');
  }
  function dtEnd(win) { var v = V(), c = C('dt'); if (v.ph !== 'fight') return; v.ph = 'done'; var reward = win ? Math.round(+c.base + +c.perRank * rankOf(v.m)) : 0; if (reward > 0) X().earn(reward); X().persist(); refresh(); v.res = { win: win, reward: reward }; U.burst(v.P, win ? 270 : 92, 200, win ? '#ffe08b' : '#667', 50, 180, 120); setTimeout(function () { if (V() === v) dtPanel(); }, 900); }
  function dtTick(dt, t) {
    var S = U.scene(), v = V(); if (!S || !v || v.v !== 'dt') return; var x = S.x, c = C('dt'); v.age += dt;
    if (v.ph === 'fight') {
      v.wait -= dt; if (v.q.length) { v.q.forEach(function (e) { e.t -= dt; }); while (v.q.length && v.q[0].t <= 0 && v.ph === 'fight') { var e = v.q.shift(); dtAtk(e.who); } if (!v.q.length && v.ph === 'fight') v.wait = .45; }
      else if (v.wait <= 0) { v.round++; if (v.cd > 0) v.cd--; var f = v.pl.spd >= v.mo.spd ? 'p' : 'm'; v.q = [{ t: 0, who: f }, { t: .6, who: f === 'p' ? 'm' : 'p' }]; dtPanel(); }
    }
    var gr = x.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#1a1428'); gr.addColorStop(.6, '#2a1c2e'); gr.addColorStop(1, '#3a2a22'); x.fillStyle = gr; x.fillRect(0, 0, 360, 400);
    for (var i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(i * 44, 60, 22, 150); x.fillStyle = 'rgba(228,194,123,.12)'; x.fillRect(i * 44 + 22, 60, 22, 150); }
    var lg = x.createRadialGradient(180, 330, 10, 180, 330, 230); lg.addColorStop(0, '#5a4a36'); lg.addColorStop(1, 'rgba(58,42,34,0)'); x.fillStyle = lg; x.beginPath(); x.ellipse(180, 320, 240, 60, 0, 0, 7); x.fill();
    x.strokeStyle = '#98794b88'; x.lineWidth = 2; x.beginPath(); x.ellipse(180, 292, 170, 28, 0, 0, 7); x.stroke(); x.strokeStyle = '#98794b44'; x.beginPath(); x.ellipse(180, 292, 120, 18, 0, 0, 7); x.stroke();
    v.lunge.p = Math.max(0, v.lunge.p - dt * 3.2); v.lunge.m = Math.max(0, v.lunge.m - dt * 3.2);
    if (v.mo) { v.shown.p += (v.pl.hp - v.shown.p) * Math.min(1, dt * 7); v.shown.m += (v.mo.hp - v.shown.m) * Math.min(1, dt * 7); }
    var px = 92 + Math.sin(v.lunge.p * Math.PI) * 60, mx = 268 - Math.sin(v.lunge.m * Math.PI) * 60, bob = Math.sin(t * 3) * 3;
    function shadow(sx, w) { x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(sx, 292, w, w * .26, 0, 0, 7); x.fill(); }
    shadow(px, 38); shadow(mx, 44);
    /* mecha người chơi */
    x.save(); x.translate(px, 288 + bob * .4); x.fillStyle = '#3a4a54'; x.strokeStyle = '#0b1217'; x.lineWidth = 2; rr(x, -18, -22, 14, 24, 4); x.fill(); x.stroke(); rr(x, 4, -22, 14, 24, 4); x.fill(); x.stroke();
    var bg = x.createLinearGradient(0, -86, 0, -22); bg.addColorStop(0, '#5f7f8c'); bg.addColorStop(1, '#2d4350'); x.fillStyle = bg; rr(x, -26, -82, 52, 62, 8); x.fill(); x.stroke();
    x.fillStyle = '#e4c27b'; rr(x, -34, -84, 16, 18, 5); x.fill(); x.stroke(); rr(x, 18, -84, 16, 18, 5); x.fill(); x.stroke();
    x.fillStyle = '#4a5f6c'; rr(x, -16, -110, 32, 26, 8); x.fill(); x.stroke(); x.save(); x.shadowColor = '#7fe8ff'; x.shadowBlur = 10; x.fillStyle = '#9ff4ff'; rr(x, -11, -102, 22, 7, 3); x.fill(); x.restore();
    x.fillStyle = '#2d4350'; rr(x, 22, -70, 30, 12, 5); x.fill(); x.stroke(); x.fillStyle = '#7fe8ff'; x.beginPath(); x.arc(52, -64, 5 + v.lunge.p * 5, 0, 7); x.fill(); x.fillStyle = '#7fe8ff'; x.beginPath(); x.arc(0, -52, 6, 0, 7); x.fill(); x.restore();
    /* dị thú */
    var mi = v.mo && v.mo.img ? img(v.mo.img) : null; x.save(); x.translate(mx, 288 + bob);
    if (mi) { var w = 120, h = w * mi.naturalHeight / mi.naturalWidth; x.drawImage(mi, -w / 2, -h, w, h); }
    else { var bg2 = x.createRadialGradient(0, -50, 4, 0, -40, 56); bg2.addColorStop(0, '#9a4a3a'); bg2.addColorStop(1, '#3a1612'); x.fillStyle = bg2; x.beginPath(); x.ellipse(0, -40, 46, 40, 0, 0, 7); x.fill(); x.strokeStyle = '#1a0806'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#5a2218'; x.beginPath(); x.moveTo(-30, -68); x.lineTo(-22, -96); x.lineTo(-10, -72); x.closePath(); x.fill(); x.beginPath(); x.moveTo(30, -68); x.lineTo(22, -96); x.lineTo(10, -72); x.closePath(); x.fill(); x.save(); x.shadowColor = '#ff5a3a'; x.shadowBlur = 12; x.fillStyle = '#ffcc66'; x.beginPath(); x.ellipse(-16, -48, 7, 5, .3, 0, 7); x.fill(); x.beginPath(); x.ellipse(16, -48, 7, 5, -.3, 0, 7); x.fill(); x.restore(); x.fillStyle = '#fff'; [-14, -5, 5, 14].forEach(function (fx) { x.beginPath(); x.moveTo(fx - 3, -24); x.lineTo(fx, -14); x.lineTo(fx + 3, -24); x.fill(); }); }
    x.restore();
    if (v.mo) { [[px, v.shown.p, v.pl.max, '#4fc47e', 'Bạn'], [mx, v.shown.m, v.mo.max, '#e0605a', v.mo.name]].forEach(function (b) { var w = 110; x.fillStyle = '#0a1117cc'; rr(x, b[0] - w / 2, 330, w, 12, 6); x.fill(); x.fillStyle = b[3]; rr(x, b[0] - w / 2 + 1.5, 331.5, Math.max(0, (w - 3) * clamp(b[1] / b[2], 0, 1)), 9, 4.5); x.fill(); x.font = 'bold 11px Georgia'; x.textAlign = 'center'; x.fillStyle = '#f3e7c9'; var nm = String(b[4]); x.fillText(nm.length > 18 ? nm.slice(0, 17) + '…' : nm, b[0], 358); x.fillText(fmt(Math.max(0, b[1])) + '/' + fmt(b[2]), b[0], 374); }); }
    v.tx.forEach(function (T) { T.a += dt; if (T.a < 1) { x.globalAlpha = 1 - T.a; x.font = 'bold ' + (20 + 6 * (1 - T.a)) + 'px Georgia'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#120c0a'; x.strokeText(T.t, T.x, T.y - T.a * 50); x.fillStyle = T.c; x.fillText(T.t, T.x, T.y - T.a * 50); x.globalAlpha = 1; } });
    U.parts(v.P, dt, x);
    if (v.ph === 'pick') { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 0, 360, 400); x.font = 'bold 16px Georgia'; x.textAlign = 'center'; x.fillStyle = '#ffd9a0'; x.fillText('Chọn thế đấu và đối thủ', 180, 190); }
    if (v.ph === 'done' && v.res) { x.font = 'bold 34px Georgia'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#120c0a'; x.strokeText(v.res.win ? 'THẮNG!' : 'THUA', 180, 130); x.fillStyle = v.res.win ? '#ffe08b' : '#c0c6c4'; x.fillText(v.res.win ? 'THẮNG!' : 'THUA', 180, 130); }
  }

  /* ================= CỜ TRẬN — TỨ TỬ LIÊN CHÂU (7×6) ================= */
  var CW = 7, CH = 6, CELL = 47, BX = (360 - CW * CELL) / 2, BY = 92;
  function coNew() { var b = []; for (var c = 0; c < CW; c++) { b.push([0, 0, 0, 0, 0, 0]); } return b; }
  function coDrop(b, c, w) { for (var r = 0; r < CH; r++) if (!b[c][r]) { b[c][r] = w; return r; } return -1; }
  function coLegal(b) { return [3, 2, 4, 1, 5, 0, 6].filter(function (c) { return !b[c][CH - 1]; }); }
  var DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function coLine(b, w) { for (var c = 0; c < CW; c++) for (var r = 0; r < CH; r++) { if (b[c][r] !== w) continue; for (var d = 0; d < 4; d++) { var dx = DIRS[d][0], dy = DIRS[d][1], k, cells = [[c, r]]; for (k = 1; k < 4; k++) { var xx = c + dx * k, yy = r + dy * k; if (xx < 0 || xx >= CW || yy < 0 || yy >= CH || b[xx][yy] !== w) break; cells.push([xx, yy]); } if (cells.length === 4) return cells; } } return null; }
  function coScore(b, w) {
    var s = 0, o = 3 - w, c, r, d, k; for (r = 0; r < CH; r++) if (b[3][r] === w) s += 3;
    for (c = 0; c < CW; c++) for (r = 0; r < CH; r++) for (d = 0; d < 4; d++) { var n1 = 0, n2 = 0, ok = true; for (k = 0; k < 4; k++) { var xx = c + DIRS[d][0] * k, yy = r + DIRS[d][1] * k; if (xx < 0 || xx >= CW || yy < 0 || yy >= CH) { ok = false; break; } if (b[xx][yy] === w) n1++; else if (b[xx][yy] === o) n2++; } if (!ok) continue; if (n2 === 0) s += n1 === 3 ? 6 : n1 === 2 ? 2 : 0; if (n1 === 0) s -= n2 === 3 ? 8 : n2 === 2 ? 2 : 0; }
    return s;
  }
  function coMM(b, d, al, be, mx, ai) {
    if (coLine(b, ai)) return 100000 + d; if (coLine(b, 3 - ai)) return -100000 - d; var L = coLegal(b); if (!L.length) return 0; if (!d) return coScore(b, ai);
    var best = mx ? -1e9 : 1e9, i, w = mx ? ai : 3 - ai;
    for (i = 0; i < L.length; i++) { var r = coDrop(b, L[i], w), v = coMM(b, d - 1, al, be, !mx, ai); b[L[i]][r] = 0; if (mx) { if (v > best) best = v; if (best > al) al = best; } else { if (v < best) best = v; if (best < be) be = best; } if (al >= be) break; }
    return best;
  }
  function coAI(b, lv) {
    var L = coLegal(b), cfg = C('co').levels[lv], i; if (Math.random() < (+cfg.rand || 0)) return L[rnd(0, L.length - 1)];
    var best = -1e9, bm = L[0]; for (i = 0; i < L.length; i++) { var r = coDrop(b, L[i], 2), v = coMM(b, (+cfg.depth || 1) - 1, -1e9, 1e9, false, 2); b[L[i]][r] = 0; if (v > best || (v === best && Math.random() < .3)) { best = v; bm = L[i]; } } return bm;
  }
  M._t.co = { coNew: coNew, coAI: coAI, coDrop: coDrop, coLine: coLine };
  var LVN = { easy: 'Sơ nhập', normal: 'Thành thạo', hard: 'Cao thủ' };
  function coEnter() { U.V({ v: 'co', ph: 'ready', P: [], age: 0 }); var v = V(); v.panel = coPanel; v.tick = coTick; $('.bd').innerHTML = U.stageHtml(); $('.st canvas').addEventListener('pointerdown', coTap); $('.st canvas').addEventListener('pointermove', function (e) { var vv = V(); if (vv && vv.v === 'co') vv.hc = Math.floor((U.toLogic(e).x - BX) / CELL); }); coPanel(); }
  function coPanel() {
    var v = V(); if (!v || v.v !== 'co') return; U.head('Cờ Trận', true); var c = C('co'), l = U.left('co'), p = $('.pn'), h = '';
    if (v.ph === 'ready') h = '<p class="tx">Xếp <b>4 quân liền nhau</b> (ngang, dọc, chéo) trước đối thủ. Chạm vào cột để thả quân. Còn <b>' + l + '</b> lượt.</p>' + ['easy', 'normal', 'hard'].map(function (k) { return '<button class="big' + (k === 'easy' ? '' : k === 'normal' ? '' : '') + '" data-m="colv" data-v="' + k + '"' + (l ? '' : ' disabled') + '>' + LVN[k] + ' · thắng +' + (c.win * c.levels[k].mult) + ' Hạ</button>'; }).join('');
    else if (v.ph === 'play') h = '<p class="tx">' + (v.turn === 1 ? '<b style="color:#8fe3cf">Lượt của bạn</b> — chạm một cột.' : 'Đối thủ đang nghĩ…') + ' · ' + LVN[v.lv] + '</p>';
    else if (v.ph === 'done') { var r = v.res; h = '<div class="res" style="--c:' + (r.k === 'win' ? '#ffe08b' : r.k === 'draw' ? '#8fd0ff' : '#9aa3a1') + '"><div class="rn">' + (r.k === 'win' ? 'Chiến thắng' : r.k === 'draw' ? 'Hòa cờ' : 'Thua cờ') + '</div><div class="ri">' + LVN[v.lv] + '</div><div class="rp">' + (r.reward ? '+' + fmt(r.reward) + ' Hạ' : 'Không có thưởng') + '</div></div><button class="big" data-m="coagain"' + (l ? '' : ' disabled') + '>Ván mới (còn ' + l + ')</button><button class="big alt" data-m="back">Về sảnh</button>'; }
    p.innerHTML = h;
  }
  function coStart(lv) { var v = V(); if (U.left('co') < 1) { X().toast('Hôm nay đã hết lượt Cờ Trận.'); return coPanel(); } U.use('co'); v.ph = 'play'; v.lv = lv; v.b = coNew(); v.turn = 1; v.drop = null; v.win = null; v.hc = -1; coPanel(); }
  function coTap(e) { var v = V(); if (!v || v.v !== 'co' || v.ph !== 'play' || v.turn !== 1 || v.drop) return; var c = Math.floor((U.toLogic(e).x - BX) / CELL); if (c < 0 || c >= CW || v.b[c][CH - 1]) return; coPlace(c, 1); }
  function coPlace(c, who) { var v = V(), r = coDrop(v.b, c, who); v.b[c][r] = 0; v.drop = { c: c, r: r, who: who, y: 40, vy: 0 }; }
  function coAfter() {
    var v = V(), c = C('co'), d = v.drop, w = coLine(v.b, d.who); v.drop = null;
    if (w) { v.win = w; v.ph = 'done'; var k = d.who === 1 ? 'win' : 'lose', rw = k === 'win' ? Math.round(+c.win * +c.levels[v.lv].mult) : 0; if (rw) X().earn(rw); X().persist(); refresh(); v.res = { k: k, reward: rw }; U.burst(v.P, 180, 200, d.who === 1 ? '#ffe08b' : '#e0605a', 50, 180, 100); setTimeout(function () { if (V() === v) coPanel(); }, 1100); return; }
    if (!coLegal(v.b).length) { v.ph = 'done'; var rw2 = Math.round(+c.draw || 0); if (rw2) X().earn(rw2); X().persist(); refresh(); v.res = { k: 'draw', reward: rw2 }; coPanel(); return; }
    v.turn = d.who === 1 ? 2 : 1; coPanel(); if (v.turn === 2) setTimeout(function () { if (V() === v && v.ph === 'play') { var m = coAI(v.b, v.lv); coPlace(m, 2); } }, 450);
  }
  function coTick(dt, t) {
    var S = U.scene(), v = V(); if (!S || !v || v.v !== 'co') return; var x = S.x, c, r; v.age += dt;
    var gr = x.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#0f1c26'); gr.addColorStop(1, '#2a1f18'); x.fillStyle = gr; x.fillRect(0, 0, 360, 400);
    var gl = x.createRadialGradient(180, 220, 10, 180, 220, 220); gl.addColorStop(0, 'rgba(228,194,123,.2)'); gl.addColorStop(1, 'rgba(228,194,123,0)'); x.fillStyle = gl; x.fillRect(0, 0, 360, 400);
    if (v.drop) { var d = v.drop, ty = BY + (CH - 1 - d.r) * CELL + CELL / 2; d.vy += 1700 * dt; d.y += d.vy * dt; if (d.y >= ty) { d.y = ty; if (d.vy > 220 && !d.bounced) { d.bounced = 1; d.vy = -d.vy * .28; } else { v.b[d.c][d.r] = d.who; coAfter(); } } }
    var bw = CW * CELL + 16, bh = CH * CELL + 16, bg = x.createLinearGradient(0, BY - 8, 0, BY + bh); bg.addColorStop(0, '#8a5a2c'); bg.addColorStop(1, '#4a2c14');
    if (v.ph === 'play' && v.turn === 1 && !v.drop && v.hc >= 0 && v.hc < CW && !(v.b[v.hc] && v.b[v.hc][CH - 1])) { x.fillStyle = 'rgba(143,227,207,.16)'; x.fillRect(BX + v.hc * CELL, BY, CELL, CH * CELL); x.fillStyle = 'rgba(143,227,207,.8)'; x.beginPath(); x.arc(BX + v.hc * CELL + CELL / 2, BY - 22 + Math.sin(t * 6) * 3, 11, 0, 7); x.fill(); }
    if (v.b) for (c = 0; c < CW; c++) for (r = 0; r < CH; r++) { var w = v.b[c][r]; if (w) piece(x, BX + c * CELL + CELL / 2, BY + (CH - 1 - r) * CELL + CELL / 2, w, v.win && v.win.some(function (q) { return q[0] === c && q[1] === r; }), t); }
    if (v.drop) piece(x, BX + v.drop.c * CELL + CELL / 2, v.drop.y, v.drop.who, false, t);
    /* khung bàn cờ có lỗ (vẽ đè quân để tạo cảm giác quân nằm sau mặt bàn) */
    x.save(); x.beginPath(); x.rect(BX - 8, BY - 8, bw, bh); for (c = 0; c < CW; c++) for (r = 0; r < CH; r++) { x.moveTo(BX + c * CELL + CELL / 2 + 18, BY + r * CELL + CELL / 2); x.arc(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, 18, 0, 7, true); } x.clip('evenodd'); x.fillStyle = bg; x.fillRect(BX - 8, BY - 8, bw, bh); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1; for (var q = 0; q < 22; q++) { x.beginPath(); x.moveTo(BX - 8, BY + q * 13); x.lineTo(BX + bw, BY + q * 13 + Math.sin(q) * 3); x.stroke(); } x.restore();
    x.strokeStyle = '#25130a'; x.lineWidth = 3; rr(x, BX - 8, BY - 8, bw, bh, 10); x.stroke(); x.strokeStyle = '#e4c27b'; x.lineWidth = 2; rr(x, BX - 5, BY - 5, bw - 6, bh - 6, 8); x.stroke();
    for (c = 0; c < CW; c++) for (r = 0; r < CH; r++) { x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.beginPath(); x.arc(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, 18, 0, 7); x.stroke(); }
    x.fillStyle = '#25130a'; x.fillRect(BX - 2, BY + bh - 8, 16, 26); x.fillRect(BX + CW * CELL - 14, BY + bh - 8, 16, 26);
    if (v.ph === 'ready') { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, 360, 400); x.font = 'bold 17px Georgia'; x.textAlign = 'center'; x.fillStyle = '#ffd9a0'; x.fillText('Tứ Tử Liên Châu', 180, 190); x.font = '13px Georgia'; x.fillStyle = '#c7d2d0'; x.fillText('Chọn độ khó để bắt đầu', 180, 214); }
    U.parts(v.P, dt, x);
  }
  function piece(x, px, py, who, hot, t) {
    var col = who === 1 ? ['#9ff0d4', '#2f9a7c', '#145a48'] : ['#ffb48a', '#e0463c', '#7a1c14'], gr = x.createRadialGradient(px - 6, py - 7, 2, px, py, 20); gr.addColorStop(0, col[0]); gr.addColorStop(.55, col[1]); gr.addColorStop(1, col[2]);
    if (hot) { x.save(); x.shadowColor = col[0]; x.shadowBlur = 14 + 8 * Math.sin(t * 8); } x.fillStyle = gr; x.beginPath(); x.arc(px, py, 18, 0, 7); x.fill(); if (hot) x.restore();
    x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 1.5; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 12, Math.PI * 1.1, Math.PI * 1.7); x.stroke(); x.fillStyle = 'rgba(0,0,0,.28)'; x.font = 'bold 14px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(who === 1 ? '道' : '魔', px, py + 1); x.textBaseline = 'alphabetic';
  }

  /* ===== Đăng ký ===== */
  var SV = {
    cf: '<svg viewBox="0 0 64 64"><defs><linearGradient id="mgG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a7a8a"/><stop offset="1" stop-color="#0e2c3a"/></linearGradient></defs><circle cx="46" cy="14" r="7" fill="#e9f1d8"/><rect x="6" y="30" width="52" height="28" rx="6" fill="url(#mgG)"/><path d="M10 40q6-4 12 0t12 0 12 0M10 48q6-4 12 0t12 0 12 0" stroke="#bff0ff88" stroke-width="2" fill="none"/><path d="M52 4L26 30" stroke="#7a4c24" stroke-width="3" stroke-linecap="round"/><path d="M26 30v14" stroke="#fff" stroke-width="1.4"/><circle cx="26" cy="46" r="4" fill="#e0453a"/><ellipse cx="42" cy="50" rx="8" ry="3.5" fill="#f0c070"/><path d="M50 50l6-4v8z" fill="#f0c070"/></svg>',
    gl: '<svg viewBox="0 0 64 64"><rect x="6" y="10" width="22" height="30" rx="4" fill="#17383a" stroke="#e4c27b" stroke-width="2"/><rect x="34" y="18" width="22" height="30" rx="4" fill="#efe3c3" stroke="#4fa86a" stroke-width="2" transform="rotate(8 45 33)"/><text x="45" y="40" font-size="20" text-anchor="middle" transform="rotate(8 45 33)">🌿</text><text x="17" y="31" font-size="18" text-anchor="middle" fill="#e4c27b88">✿</text></svg>',
    dt: '<svg viewBox="0 0 64 64"><defs><linearGradient id="mgH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aab3ba"/><stop offset="1" stop-color="#4a545c"/></linearGradient></defs><path d="M12 12l28 28M52 12L24 40" stroke="url(#mgH)" stroke-width="5" stroke-linecap="round"/><path d="M8 8l8 4-4 4zM56 8l-8 4 4 4z" fill="#e4c27b"/><ellipse cx="32" cy="54" rx="24" ry="6" fill="#98794b66" stroke="#98794b" stroke-width="2"/><circle cx="32" cy="34" r="6" fill="#ff7a5a" opacity=".8"/></svg>',
    co: '<svg viewBox="0 0 64 64"><rect x="6" y="10" width="52" height="46" rx="6" fill="#8a5a2c" stroke="#25130a" stroke-width="2"/><g fill="#2a1608"><circle cx="18" cy="22" r="5"/><circle cx="32" cy="22" r="5"/><circle cx="46" cy="22" r="5"/><circle cx="18" cy="36" r="5"/><circle cx="32" cy="36" r="5"/><circle cx="46" cy="36" r="5"/></g><circle cx="18" cy="48" r="5" fill="#2f9a7c"/><circle cx="32" cy="48" r="5" fill="#e0463c"/><circle cx="46" cy="48" r="5" fill="#2f9a7c"/><circle cx="32" cy="36" r="5" fill="#2f9a7c"/><circle cx="46" cy="36" r="5" fill="#e0463c"/></svg>'
  };
  M.reg({ k: 'cf', name: 'Câu Cá Linh Hồ', col: '#5fb7d6', svg: SV.cf, desc: 'Thả câu bên hồ, canh đúng lúc cá cắn rồi kéo lên.', meta: function () { return 'Cá đổi theo mùa · thưởng Hạ'; }, enter: cfEnter,
    act: function (a) { if (a === 'cfcast') { cfCast(); return true; } if (a === 'cfhook') { cfHook(); return true; } return false; } });
  M.reg({ k: 'gl', name: 'Ghép Linh Thảo', col: '#7fd68a', svg: SV.gl, desc: 'Lật thẻ ghép các cặp linh thảo giống nhau trước khi hết giờ.', meta: function () { return 'Thưởng Hạ + cơ hội nhặt linh thảo thật' + (U.st().best.gl ? ' · kỷ lục ' + U.st().best.gl + ' lượt' : ''); }, enter: glEnter,
    act: function (a, v) { if (a === 'glstart') { glStart(); return true; } if (a === 'glc') { glFlip(+v); return true; } return false; } });
  M.reg({ k: 'dt', name: 'Đấu Trường Giả Lập', col: '#e0605a', svg: SV.dt, desc: 'Giao đấu với dị thú trong đấu trường ảo, không mất HP thật.', meta: function () { return 'Chọn thế đấu · tuyệt kỹ · thưởng theo cảnh giới đối thủ'; }, ok: dtOk, enter: dtEnter,
    act: function (a, v) { var s = V(); if (a === 'dtst') { s.stance = v; dtPanel(); return true; } if (a === 'dtgo') { dtGo(+v); return true; } if (a === 'dtagain') { dtEnter(); return true; } if (a === 'dtult') { if (s.cd <= 0 && s.ph === 'fight') { s.ult = !s.ult; dtPanel(); } return true; } return false; } });
  M.reg({ k: 'co', name: 'Cờ Trận', col: '#d9a21b', svg: SV.co, desc: 'Tứ Tử Liên Châu: xếp 4 quân liền nhau trước đối thủ.', meta: function () { return '3 độ khó · thắng nhận Hạ'; }, enter: coEnter,
    act: function (a, v) { if (a === 'colv') { coStart(v); return true; } if (a === 'coagain') { var s = V(); s.ph = 'ready'; coPanel(); return true; } return false; } });
})(typeof window != 'undefined' ? window : globalThis);
