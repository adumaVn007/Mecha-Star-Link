/* vg-levelup.js — phần NHÌN THẤY của hệ thống thăng cấp. Luật (EXP, bình cảnh, Tiên Đan, điểm tiềm năng) vẫn nằm ở
   vg-core.js / vg-quest.js / vg-pill.js / vg-stats.js; file này chỉ hiện ra cho người chơi biết và gọi lại đúng các hàm đó.
     VG.lvl.up(từ, tới)            dải chữ "Lên cấp" trên bản đồ
     VG.lvl.gate(lv)               dải chữ "Bình cảnh"
                                   (hai dải này tự hiện: file bọc quanh quest.grant / quest.levelUp / pill.use, xem cuối file)
     VG.lvl.battle(từ, tới, save)  khối chữ trong bảng Chiến thắng (battle.html)
     VG.lvl.card(save)             nút Đột phá trong bảng Nhân vật
     VG.lvl.hud(save)              chấm báo ở nút Nhân vật khi đủ điều kiện đột phá
     VG.lvl.open({get, persist, after, onClose, beep})   màn Đột phá */
(function (g) {
  var VG = g.VG = g.VG || {}, L = VG.lvl = {}, D = g.document;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var GM = function () { return VG.game; }, PPR = function () { return (VG.stats && VG.stats.CFG && +VG.stats.CFG.pointsPerRank) || 0; };
  var ROAD = [['hoang', 'Hoàng'], ['huyen', 'Huyền'], ['dia', 'Địa'], ['thien', 'Thiên'], ['thanh', 'Thánh'], ['than', 'Thần']];
  /* 0 Hoàng … 3 Thiên, 4 Thánh, 5 Thần. Màu lấy từ bảng phẩm chất chung (vg-grade.js). */
  L.realm = function (lv) { return lv >= GM().MAXR ? 5 : lv >= 12 ? 4 : Math.max(0, Math.floor(lv / 3)); };
  L.color = function (lv) { return VG.grade ? VG.grade.color(L.realm(lv) + 1) : '#e4c27b'; };
  var pill = function (id) { return (VG.pill && VG.pill.by && VG.pill.by[id]) || null; };
  var pname = function (id) { return (pill(id) || {}).name || 'Tiên Đan'; };
  var have = function (S, id) { return ((S.inv || {})[id] | 0) + ((S.petBag || {})[id] | 0); };
  /* Tình trạng đột phá của nhân vật. lv = mốc bình cảnh gần nhất (có thể là cảnh giới đang ở). */
  L.state = function (S) {
    var G = GM(), p = S.p, max = p.lv >= G.MAXR, lv = p.lv;
    while (!max && lv < G.MAXR && !G.gate(lv)) lv++;
    var id = max ? '' : G.gate(lv), here = !max && lv === p.lv, need = G.need(p.lv), full = p.xp >= need, n = id ? have(S, id) : 0;
    return { max: max, lv: lv, here: here, id: id, need: need, full: full, have: n, ready: here && full && n > 0 };
  };

  /* ---------- Dải chữ trên bản đồ ---------- */
  var q = [], busy = 0;
  function banner(o) {
    if (!D || !D.body) return; css(); q.push(o); if (!busy) next();
  }
  function next() {
    var o = q.shift(); if (!o) { busy = 0; return; } busy = 1;
    var e = D.createElement('div'); e.className = 'vlup' + (o.gate ? ' gate' : ''); e.setAttribute('role', 'status'); e.style.setProperty('--c', o.color);
    e.innerHTML = '<b>' + esc(o.t) + '</b><strong>' + esc(o.n) + '</strong><span>' + esc(o.s) + '</span>'; D.body.appendChild(e);
    setTimeout(function () { e.classList.add('out'); setTimeout(function () { e.remove(); next(); }, 320); }, o.gate ? 4200 : 3200);
  }
  L.up = function (a, b) {
    if (!(b > a) || quiet) return; var n = PPR() * (b - a);
    banner({ t: 'Lên cấp', n: GM().rankName(b), s: n ? '+' + n + ' điểm tiềm năng, mở Nhân vật để cộng' : '', color: L.color(b) });
  };
  L.gate = function (lv) {
    var id = quiet ? '' : GM().gate(lv); if (!id) return;
    banner({ gate: 1, t: 'Bình cảnh', n: GM().rankName(lv), s: 'Cần ' + pname(id) + '. Mở Nhân vật, bấm Đột phá', color: L.color(lv + 1) });
  };
  var quiet = false;

  /* ---------- Bảng Chiến thắng trong trận ---------- */
  L.battle = function (a, b, S) {
    var G = GM(), h = '', p = S.p; if (!G) return ''; css();
    if (b > a) { var n = PPR() * (b - a); h += '<div class="vlb" style="--c:' + L.color(b) + '"><b>Lên cấp</b> ' + esc(G.rankName(b)) + (n ? '<small>+' + n + ' điểm tiềm năng, mở Nhân vật để cộng</small>' : '') + '</div>'; }
    if (G.atGate && G.atGate(p)) { var id = G.gate(p.lv), k = have(S, id);
      h += '<div class="vlb gate" style="--c:' + L.color(p.lv + 1) + '"><b>Bình cảnh</b> kinh nghiệm đã đầy' + '<small>' + (k ? 'Đã có ' + esc(pname(id)) + '. Về bản đồ, mở Nhân vật, bấm Đột phá' : 'Cần ' + esc(pname(id)) + ' để lên ' + esc(G.rankName(p.lv + 1))) + '</small></div>'; }
    return h;
  };

  /* ---------- Nút trong bảng Nhân vật + chấm báo trên thanh dưới ---------- */
  L.card = function (S) {
    css(); var s = L.state(S), G = GM(), t;
    if (s.max) t = 'Đã đạt cảnh giới tối cao.';
    else if (s.ready) t = 'Đủ điều kiện lên ' + G.rankName(s.lv + 1) + '.';
    else if (s.here) t = (s.full ? 'Bình cảnh: còn thiếu ' : 'Đầy kinh nghiệm sẽ gặp bình cảnh, cần ') + pname(s.id) + (s.full ? '.' : ' (đang có ' + s.have + ').');
    else t = 'Bình cảnh kế ở ' + G.rankName(s.lv) + ', cần ' + pname(s.id) + ' (đang có ' + s.have + ').';
    return '<button class="btn vlcard' + (s.ready ? ' ready' : '') + '" data-a="brk" style="--c:' + L.color(s.max ? G.MAXR : s.lv + 1) + '">Đột phá<small>' + esc(t) + '</small></button>';
  };
  L.hud = function (S) {
    var b = D.querySelector('button[data-f="char"]'); if (!b) return; css();
    var r = L.state(S).ready; b.classList.toggle('vlready', r); b.title = r ? 'Nhân vật: đủ điều kiện đột phá' : 'Nhân vật';
  };

  /* ---------- Màn Đột phá ---------- */
  var X = null, box = null, raf = 0, pow = 0;
  var RING = (function () {
    var s = '', i, a; for (i = 0; i < 24; i++) { a = i * 15; s += '<path transform="rotate(' + a + ')" d="' + (i % 3 ? 'M0-86V-80' : 'M0-88V-76M-4-82H4') + '"/>'; }
    var tri = function (r) { return 'M0-' + r + 'L' + (r * .866).toFixed(1) + ' ' + r / 2 + 'L-' + (r * .866).toFixed(1) + ' ' + r / 2 + 'Z'; };
    return '<svg viewBox="-100 -100 200 200" aria-hidden="true"><g class="r1"><circle r="96"/><circle r="72"/>' + s + '</g><g class="r2"><path d="' + tri(70) + '"/><path transform="rotate(180)" d="' + tri(70) + '"/><circle r="35"/></g></svg>';
  })();
  /* Nền: trăng + ba lớp núi vẽ bằng SVG, ăn theo màu cảnh giới */
  var HILL = '<svg class="vl-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle class="m" cx="460" cy="330" r="250"/>' +
    '<path class="h1" d="M0 640L120 520L190 570L330 380L430 500L520 430L700 610L820 500L930 560L1090 360L1210 520L1300 450L1450 590L1600 500V900H0Z"/>' +
    '<path class="h2" d="M0 720L160 610L290 690L420 600L610 730L760 640L900 720L1060 590L1230 710L1390 630L1600 740V900H0Z"/>' +
    '<path class="h3" d="M0 800Q200 730 420 780T860 770T1260 790T1600 760V900H0Z"/></svg>';
  function road(s) {
    var G = GM(), at = s.max ? 6 : L.realm(s.lv), h = '';
    ROAD.forEach(function (r, i) {
      var st = i < at || s.max ? 'done' : i === at ? 'now' : '';
      h += '<li class="' + st + '" style="--c:' + (VG.grade ? VG.grade.color(i + 1) : '#e4c27b') + '"><i></i><span>' + r[1] + '</span></li>';
    });
    return '<ol class="vl-road" aria-label="Đường cảnh giới">' + h + '</ol>';
  }
  function cond(ok, name, val, more) { return '<li class="' + (ok ? 'ok' : 'no') + '"><i aria-hidden="true">' + (ok ? '✓' : '') + '</i><span>' + name + '</span><b>' + val + '</b>' + (more || '') + '</li>'; }
  function info() {
    var S = X.get(), G = GM(), p = S.p, s = L.state(S), h = '';
    box.style.setProperty('--c', L.color(s.max ? G.MAXR : s.lv + 1));
    if (s.max) return '<p class="vl-k">Cảnh giới tối cao</p><h2>' + esc(G.rankName(G.MAXR)) + '</h2>' + road(s) + '<p class="vl-t">Bạn đã đi hết con đường tu luyện.</p>';
    h += '<p class="vl-k">' + (s.here ? 'Đột phá bình cảnh' : 'Bình cảnh kế tiếp') + '</p><p class="vl-from">' + esc(G.rankName(s.lv)) + '</p><h2>' + esc(G.rankName(s.lv + 1)) + '</h2>' + road(s);
    h += '<ul class="vl-c">';
    if (!s.here) h += cond(false, 'Cảnh giới', esc(G.rankShort(p.lv)));
    h += cond(s.here && s.full, 'Kinh nghiệm', G.fmt(Math.min(p.xp, s.need)) + ' / ' + G.fmt(s.need), '<u style="--w:' + Math.min(100, p.xp / s.need * 100).toFixed(1) + '%"></u>');
    h += cond(s.have > 0, esc(pname(s.id)), 'có ' + s.have + ', cần 1') + '</ul>';
    if (!s.have) h += '<p class="vl-t"><b>Tìm ' + esc(pname(s.id)) + ':</b> hạ quái khi đang ở bình cảnh (boss dễ rơi hơn), hoặc luyện ở Lò luyện đan. Bản vẽ bán ở Phường thị, mục Đan Dược.</p>';
    else if (!s.here) h += '<p class="vl-t">Từ giờ tới ' + esc(G.rankName(s.lv)) + ', cảnh giới tự lên khi đủ kinh nghiệm.</p>';
    else if (!s.full) h += '<p class="vl-t">Đánh thêm quái hoặc làm nhiệm vụ cho đầy kinh nghiệm.</p>';
    var pt = PPR(); h += '<button class="vl-go" data-v="go"' + (s.ready ? '' : ' disabled') + '>' + (s.ready ? 'Đột phá' : s.here ? 'Chưa đủ điều kiện' : 'Chưa tới bình cảnh') + '</button>';
    if (s.ready) h += '<p class="vl-t c">Dùng 1 ' + esc(pname(s.id)) + '. Nhận ' + (pt ? '+' + pt + ' điểm tiềm năng, ' : '') + 'hồi đầy HP và năng lượng.</p>';
    return h;
  }
  function paint() { box.querySelector('.vl-in').innerHTML = info(); }
  function go() {
    var S = X.get(), s = L.state(S); if (!s.ready || box.classList.contains('run')) return;
    var a = S.p.lv, d = pill(s.id), r; quiet = true;
    try { r = VG.pill.use(S, d, 1); } finally { quiet = false; }
    if (!r || !r.ok) { box.querySelector('.vl-in').insertAdjacentHTML('beforeend', '<p class="vl-t bad">' + esc((r && r.msg) || 'Chưa đột phá được, thử lại sau.') + '</p>'); return; }
    var m = (S.inv && (S.inv[s.id] | 0) > 0) ? S.inv : S.petBag; m[s.id] -= r.used || 1; if (m[s.id] <= 0) delete m[s.id];
    X.persist(); if (X.after) X.after();   /* lưu trước, hiệu ứng sau: tắt trang giữa chừng cũng không mất cảnh giới */
    var b = S.p.lv, n = PPR() * (b - a), end = false, still = g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.classList.add('run'); box.style.setProperty('--c', L.color(b)); box.querySelector('.vl-in').innerHTML = '<p class="vl-k">Đang đột phá</p><h2>' + esc(G2(b)) + '</h2>';
    pow = 1;
    var fin = function () {
      if (end || !box) return; end = true; pow = .35; box.classList.remove('run'); box.classList.add('won'); if (X.beep) X.beep();
      box.querySelector('.vl-in').innerHTML = '<p class="vl-k">Đột phá thành công</p><h2>' + esc(G2(b)) + '</h2>' + road(L.state(S)) + '<ul class="vl-c">' +
        (n ? cond(true, 'Điểm tiềm năng', '+' + n) : '') + cond(true, 'HP và năng lượng', 'Hồi đầy') + '</ul>' +
        '<button class="vl-go" data-v="char">' + (n ? 'Cộng điểm' : 'Xem nhân vật') + '</button><button class="vl-go sub" data-v="x">Đóng</button>';
      var f = box.querySelector('[data-v="char"]'); if (f) f.focus({ preventScroll: true });
    };
    box._fin = fin; if (still) fin(); else setTimeout(fin, 1900);
  }
  function G2(lv) { return GM().rankName(lv); }
  /* Linh khí tụ về trận pháp. Chỉ chạy khi màn này đang mở. */
  function motes() {
    var c = box.querySelector('canvas'), x = c.getContext('2d'), P = [], W = 0, H = 0, i;
    var born = function (p, far) { p.a = Math.random() * 6.283; p.r = far ? .25 + Math.random() * .75 : .9 + Math.random() * .2; p.v = .16 + Math.random() * .22; p.s = Math.random() < .2 ? 2 : 1; return p; };
    for (i = 0; i < 70; i++) P.push(born({}, 1));
    var col = '', t0 = 0; (function f(t) {
      if (!box) return; raf = g.requestAnimationFrame(f); if (t - t0 < 30) return; var dt = Math.min(.06, (t - t0) / 1000 || .03); t0 = t;
      var w = c.clientWidth >> 1, h = c.clientHeight >> 1; if (w !== W || h !== H) { c.width = W = w; c.height = H = h; }
      x.clearRect(0, 0, W, H); x.fillStyle = col = g.getComputedStyle(box).getPropertyValue('--c').trim() || '#e4c27b';
      var k = 1 + pow * 5, won = box.classList.contains('won');
      for (i = 0; i < P.length; i++) { var p = P[i]; p.r += (won ? 1 : -1) * p.v * k * dt; p.a += dt * (.35 + pow); if (p.r < .1 || p.r > 1.15) { born(p); if (won) p.r = .12; }
        x.globalAlpha = Math.min(1, Math.max(0, (1.15 - p.r) * 1.2)) * .85; x.fillRect(W / 2 + Math.cos(p.a) * p.r * W * .55, H * .56 + Math.sin(p.a) * p.r * H * .5, p.s, p.s * (1 + pow * 3)); }
      x.globalAlpha = 1;
    })(0);
  }
  function key(e) {
    if (!box) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (box.classList.contains('run')) box._fin(); else L.close(); }
    else if (e.key === 'Tab') { var b = [].slice.call(box.querySelectorAll('button:not([disabled])')), i = b.indexOf(D.activeElement); if (!b.length) return; e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1) + b.length) % b.length].focus(); }
    else if (e.key !== 'Enter' && e.key !== ' ') e.stopPropagation();   /* không để phím di chuyển lọt xuống bản đồ */
  }
  L.isOpen = function () { return !!box; };
  L.open = function (ctx) {
    if (box) return; css(); X = ctx; pow = 0; q.length = 0; [].forEach.call(D.querySelectorAll('.vlup'), function (e) { e.remove(); });   /* dải chữ cũ không đè lên màn này */
    var S = X.get(), art = VG.char && S.char ? VG.char.art(S.char) : null;
    box = D.createElement('div'); box.id = 'vlvl'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Đột phá cảnh giới');
    box.innerHTML = HILL + '<canvas aria-hidden="true"></canvas><div class="vl-st"><div class="vl-ring">' + RING + '</div><i class="vl-pil"></i>' + (art ? '<div class="vl-me"><img src="' + esc(art.img) + '" alt=""></div>' : '') + '</div><div class="vl-in"></div><i class="vl-fl"></i><button class="vl-x" data-v="x" aria-label="Đóng">✕</button>';
    box.addEventListener('click', function (e) {
      if (box.classList.contains('run')) return box._fin();
      var b = e.target.closest('[data-v]'); if (!b || b.disabled) return; var v = b.dataset.v; if (v === 'go') go(); else L.close(v === 'char');
    });
    D.body.appendChild(box); paint(); motes(); g.addEventListener('keydown', key, true);
    var f = box.querySelector('.vl-go:not([disabled])') || box.querySelector('.vl-x'); f.focus({ preventScroll: true });
  };
  L.close = function (toChar) {
    if (!box) return; g.cancelAnimationFrame(raf); g.removeEventListener('keydown', key, true); box.remove(); box = null; var c = X; X = null; if (c && c.onClose) c.onClose(!!toChar);
  };

  function css() {
    if (!D || D.getElementById('vlvlCss')) return; var s = D.createElement('style'); s.id = 'vlvlCss';
    s.textContent = [
      /* dải chữ */
      '.vlup{position:fixed;left:50%;top:15%;z-index:90;transform:translateX(-50%);width:min(560px,94vw);padding:12px 40px 13px;text-align:center;pointer-events:none;color:#f3e7c9;text-shadow:0 1px 3px #000;',
      'background:linear-gradient(90deg,#0a111700,#0a1117e6 22%,#0a1117f2 50%,#0a1117e6 78%,#0a111700);animation:vlin .34s cubic-bezier(.2,.9,.3,1) both}',
      '.vlup::before,.vlup::after{content:"";position:absolute;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,var(--c) 30%,#fff3cf 50%,var(--c) 70%,transparent)}.vlup::before{top:0}.vlup::after{bottom:0}',
      '.vlup b{display:block;font-size:15px;color:#e4c27b}.vlup strong{display:block;font-size:25px;line-height:1.25}.vlup span{display:block;font-size:14px;color:#cfd8d4;margin-top:2px}',
      '.vlup.out{opacity:0;transition:opacity .3s}@keyframes vlin{from{opacity:0;clip-path:inset(0 50%)}to{opacity:1;clip-path:inset(0 0)}}',
      /* bảng Chiến thắng (khung 640×360 của trận) */
      '#modal .vlb{margin:1px 0 5px;padding:4px 7px;border-left:3px solid var(--c);background:linear-gradient(90deg,color-mix(in srgb,var(--c) 34%,#0a1117),#0a111700);color:#f3e7c9;font-size:10.5px;line-height:1.3}',
      '#modal .vlb b{color:#ffd98a}#modal .vlb small{display:block;font-size:8.5px;color:#cfd8d4}',
      /* nút trong bảng Nhân vật, chấm báo */
      '.btn.vlcard{border-left:4px solid var(--c)}.btn.vlcard.ready{background:linear-gradient(90deg,color-mix(in srgb,var(--c) 48%,#14242d),#14242d);border-color:#e4c27b}',
      'button.vlready{position:relative}button.vlready::after{content:"!";position:absolute;top:2%;right:10%;width:17px;height:17px;border-radius:50%;background:#c93434;border:1px solid #ffd9a0;color:#fff;font:bold 12px/16px system-ui,sans-serif;text-align:center}',
      /* màn đột phá */
      '#vlvl{position:fixed;inset:0;z-index:72;overflow:hidden;color:#f3e7c9;background:radial-gradient(60% 70% at 32% 60%,color-mix(in srgb,var(--c) 36%,#0b141b),#0a1118 82%);display:grid;grid-template-columns:minmax(0,1.15fr) minmax(300px,.85fr);align-items:center;animation:vlf .22s both;transition:--c .4s}',
      '@keyframes vlf{from{opacity:0}}#vlvl canvas{position:absolute;left:0;top:0;width:64%;height:100%;image-rendering:pixelated;pointer-events:none}',
      '.vl-bg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.vl-bg .m{fill:color-mix(in srgb,var(--c) 26%,#f3e7c9);opacity:.13}.vl-bg .h1{fill:color-mix(in srgb,var(--c) 22%,#111d25);opacity:.75}.vl-bg .h2{fill:color-mix(in srgb,var(--c) 13%,#0d171e)}.vl-bg .h3{fill:color-mix(in srgb,var(--c) 7%,#090f15)}',
      '.vl-st::after{content:"";position:absolute;left:50%;bottom:7%;width:56%;height:15%;transform:translateX(-50%);background:radial-gradient(50% 50%,color-mix(in srgb,var(--c) 55%,#fff8e2),color-mix(in srgb,var(--c) 40%,transparent) 45%,transparent);opacity:.55}',
      '.vl-st{position:relative;height:100%;min-height:0}.vl-me{position:absolute;left:50%;bottom:13%;height:70%;width:88%;transform:translateX(-50%);filter:drop-shadow(0 0 18px color-mix(in srgb,var(--c) 70%,transparent))}.vl-me img{display:block;width:100%;height:100%;object-fit:contain;object-position:50% 100%;-webkit-mask:linear-gradient(#000 76%,transparent 97%);mask:linear-gradient(#000 76%,transparent 97%)}',
      '.vl-ring{position:absolute;left:50%;bottom:0;width:min(78%,82vh);aspect-ratio:1;transform:translate(-50%,33%) scaleY(.36)}.vl-ring svg{width:100%;height:100%;overflow:visible;fill:none;stroke:color-mix(in srgb,var(--c) 72%,#fff);stroke-width:1.5}',
      '.vl-ring g{transform-origin:0 0;animation:vlr 46s linear infinite}.vl-ring .r2{animation-duration:30s;animation-direction:reverse}@keyframes vlr{to{transform:rotate(360deg)}}',
      '.vl-pil{position:absolute;left:50%;bottom:12%;top:-10%;width:34%;transform:translateX(-50%) scaleX(0);background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--c) 60%,transparent) 25%,#fff8e2 50%,color-mix(in srgb,var(--c) 60%,transparent) 75%,transparent);opacity:0}',
      '.vl-in{position:relative;margin:0 clamp(14px,4vw,56px) 0 0;padding:14px 16px 16px;border:16px solid transparent;border-image:url(assets/ui/battle/panel.webp) 62 fill/16px stretch;max-height:94vh;overflow:auto}',
      '.vl-in p{margin:0}.vl-k{font-size:15px;color:#e4c27b}.vl-from{margin-top:6px!important;font-size:16px;color:#aab8b7}.vl-from::after{content:" ↓";color:color-mix(in srgb,var(--c) 55%,#fff)}.vl-in h2{margin:0 0 12px;font-size:clamp(23px,2.7vw,34px);line-height:1.2;color:#fff3d6;text-wrap:balance}',
      '.vl-road{list-style:none;display:flex;margin:0 0 12px;padding:0}.vl-road li{flex:1;position:relative;text-align:center;font-size:13px;color:#8b9a9a}.vl-road li i{display:block;width:12px;height:12px;margin:2px auto 5px;transform:rotate(45deg);background:#1b2a33;border:2px solid #52646b;position:relative;z-index:1}',
      '.vl-road li+li::before{content:"";position:absolute;top:9px;right:50%;width:100%;height:2px;background:#3c4c53}.vl-road .done{color:#cfd8d4}.vl-road .done i{background:var(--c);border-color:#e4c27b}.vl-road .done+li::before{background:#e4c27b}.vl-road .now{color:#fff3d6;font-weight:bold}.vl-road .now i{border-color:#fff3d6;box-shadow:0 0 9px 1px var(--c)}',
      '.vl-c{list-style:none;margin:0 0 10px;padding:0}.vl-c li{display:grid;grid-template-columns:24px 1fr auto;gap:2px 8px;align-items:center;padding:8px 2px;border-bottom:1px solid #98794b55;font-size:15px}.vl-c li>i{width:20px;height:20px;border-radius:50%;border:2px solid #6d7d82;display:grid;place-items:center;font:bold 12px/1 system-ui,sans-serif}',
      '.vl-c .ok>i{background:#2e8a5c;border-color:#77c5a6;color:#fff}.vl-c b{font-variant-numeric:tabular-nums}.vl-c .no b{color:#ffb09c}.vl-c .ok b{color:#9fe0c2}.vl-c u{grid-column:2/4;height:5px;background:#0a1117;text-decoration:none}.vl-c u::before{content:"";display:block;height:100%;width:var(--w);background:var(--c)}',
      '.vl-t{font-size:14px;line-height:1.45;color:#c3cecb}.vl-t b{color:#f3e7c9}.vl-t.c{text-align:center;margin-top:7px!important;font-size:13px;text-wrap:balance}.vl-t.bad{color:#ffb09c;margin-top:8px!important}',
      '.vl-go{display:block;width:100%;min-height:48px;margin-top:12px;border:1px solid #ffd98a;background:linear-gradient(#b8323a,#6e1a20);color:#fff;font-family:inherit;font-size:19px;font-weight:bold;line-height:1.2;cursor:pointer}.vl-go:hover:not(:disabled){filter:brightness(1.18)}.vl-go:disabled{background:#1b2a33;border-color:#52646b;color:#93a2a2;cursor:default;font-size:16px}.vl-go.sub{margin-top:8px;min-height:42px;background:#1b2a33;border-color:#98794b;font-size:16px}',
      '#vlvl button:focus-visible{outline:2px solid #fff3d6;outline-offset:2px}.vl-x{position:absolute;right:calc(12px + env(safe-area-inset-right,0px));top:12px;width:42px;height:42px;border:1px solid #98794b;background:#14242d;color:#f3e7c9;font-size:18px;cursor:pointer}.vl-fl{position:absolute;inset:0;background:#fffbea;opacity:0;pointer-events:none}',
      '#vlvl.run{cursor:pointer}#vlvl.run .vl-ring g{animation-duration:2.6s}#vlvl.run .vl-ring svg{stroke-width:2.4}#vlvl.run .vl-me{animation:vls 1.9s ease-in both}#vlvl.run .vl-pil{animation:vlp 1.9s ease-in both}#vlvl.run .vl-fl{animation:vlw 1.9s linear both}#vlvl.run .vl-x{visibility:hidden}',
      '@keyframes vls{0%{transform:translateX(-50%)}80%{transform:translateX(-50%) translateY(-5%);filter:brightness(1.35) drop-shadow(0 0 30px var(--c))}100%{transform:translateX(-50%) translateY(-6%);filter:brightness(2.4) drop-shadow(0 0 44px var(--c))}}',
      '@keyframes vlp{0%,45%{opacity:0;transform:translateX(-50%) scaleX(.04)}60%{opacity:.75;transform:translateX(-50%) scaleX(.12)}100%{opacity:.95;transform:translateX(-50%) scaleX(1.25)}}@keyframes vlw{0%,82%{opacity:0}100%{opacity:.92}}',
      '#vlvl.won .vl-fl{animation:vlo .7s ease-out both}@keyframes vlo{from{opacity:.92}to{opacity:0}}#vlvl.won .vl-pil{animation:vlq .9s ease-out both}@keyframes vlq{from{opacity:.95;transform:translateX(-50%) scaleX(1.25)}to{opacity:.32;transform:translateX(-50%) scaleX(.8)}}#vlvl.won .vl-ring g{animation-duration:18s}',
      /* điện thoại xoay ngang (game chỉ chơi ngang, dọc đã có js/rotate-lock.js) */
      '@media (max-height:480px){button.vlready::after{width:13px;height:13px;font-size:9px;line-height:12px;top:0;right:4%}.vl-x{top:6px}#vlvl{grid-template-columns:minmax(0,1fr) minmax(290px,.9fr)}.vl-in{margin-right:clamp(6px,3vw,30px)}.vl-in{padding:2px 8px 4px;border-width:12px;max-height:99vh}.vl-in h2{font-size:21px;margin-bottom:5px}.vl-k{font-size:13px}.vl-from{margin-top:1px!important;font-size:14px}.vl-road{margin-bottom:3px}.vl-road li{font-size:12px}.vl-c{margin-bottom:4px}.vl-c li{padding:4px 2px;font-size:14px}.vl-t{font-size:13px;line-height:1.35}.vl-go{min-height:44px;margin-top:6px}.vl-go.sub{margin-top:5px;min-height:40px}.vlup{top:12%;padding:7px 36px 8px}.vlup strong{font-size:20px}.vlup b,.vlup span{font-size:13px}}',
      '@media (prefers-reduced-motion:reduce){#vlvl,#vlvl *,.vlup{animation:none!important}}'
    ].join('\n'); D.head.appendChild(s);
  }

  /* ---------- Tự biết khi cảnh giới đổi ----------
     Mọi EXP ngoài trận đi qua 3 hàm này. Bọc ở đây để không phải sửa vg-quest.js / vg-pill.js; hàm gọi lồng nhau chỉ báo 1 lần. */
  var deep = 0;
  function watch(o, k, who) {
    var f = o && o[k]; if (typeof f !== 'function') return;
    o[k] = function () {
      var S = who(arguments), p = S && S.p, lv = p ? p.lv : 0, xp = p ? +p.xp : 0, r; deep++;
      try { r = f.apply(this, arguments); } finally { deep--; }
      if (p && !deep) try { L.up(lv, p.lv); if (GM().atGate(p) && (p.lv !== lv || xp < GM().need(lv))) L.gate(p.lv); } catch (e) { console.warn('[levelup]', e); }
      return r;
    };
  }
  if (VG.quest) {
    watch(VG.quest, 'grant', function () { return VG.quest.C && VG.quest.C.ST(); });
    watch(VG.quest, 'levelUp', function (a) { return a[0]; });
    watch(VG.pill, 'use', function (a) { return a[0]; });
  }
})(typeof window !== 'undefined' ? window : globalThis);
