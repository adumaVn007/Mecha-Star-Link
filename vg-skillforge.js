/* vg-skillforge.js — Luyện Kỹ Đài: luyện Skill Item từ bản vẽ (mẫu giao diện đã duyệt 13/12).
   Mở: VG.skillforge.open(ctx) — Túi đồ có nút "⚒ Luyện Kỹ Đài" (tự nạp file này, index.html không cần thẻ <script>).
   Dữ liệu: database/skill-items.json (bản vẽ nằm trong từng skill: stones + cores + monmats), city-items.json (tên nguyên liệu).
   Chế tạo thật do VG.skillmarket.craft(bid) làm (kiểm tra nghề Luyện khí, bản vẽ, linh thạch, nguyên liệu; trừ đồ; cộng EXP nghề). */
(function (g) {
  var VG = g.VG = g.VG || {}, F = VG.forge, SF = VG.skillforge = {};
  var esc = F.esc, num = F.num;
  var S = null, C = null, O = null;
  var CSS = '' +
    '#vgsf .f-fb{grid-template-columns:minmax(210px,26%) 1fr minmax(230px,27%)}' +
    '#vgsf .f-tabs{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin-bottom:7px}' +
    '#vgsf .f-tabs button{height:30px;border:1px solid #2b4450;border-radius:8px;background:#14242d;font-size:14px;padding:0}' +
    '#vgsf .f-tabs button.f-on{border-color:#e4c27b;background:rgba(228,194,123,.15)}' +
    '#vgsf .f-srch{display:flex;gap:6px;margin-bottom:7px}#vgsf .f-srch input{flex:1;min-width:0;border:1px solid #2b4450;background:#0e1a20;border-radius:8px;padding:6px 9px;color:#f3e7c9;font:inherit;font-size:13px}' +
    '#vgsf .f-tog{font-size:12px;color:#77c5a6;background:none;border:1px solid #2b4450;border-radius:8px;padding:0 8px;white-space:nowrap}' +
    '#vgsf .f-row{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;padding:5px 7px;border:1px solid transparent;border-radius:9px;background:rgba(10,17,23,.45);width:100%;text-align:left;margin-bottom:4px}' +
    '#vgsf .f-row .f-ic{width:34px;height:34px;border-radius:8px;display:grid;place-items:center;font-size:18px;background:#0e1a20;border:1px solid #2b4450}' +
    '#vgsf .f-row b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#vgsf .f-row small{color:#aab8b7;font-size:11px}' +
    '#vgsf .f-row .f-bd{font-size:11px;border-radius:5px;padding:1px 6px;background:rgba(119,197,166,.15);color:#77c5a6;border:1px solid rgba(119,197,166,.35)}' +
    '#vgsf .f-row.f-on{border-color:#e4c27b;background:rgba(228,194,123,.10)}#vgsf .f-row.f-lock{opacity:.55}#vgsf .f-row.f-lock .f-bd{background:none;color:#aab8b7;border-color:#2b4450}' +
    '#vgsf .f-row .f-rd{width:8px;height:8px;border-radius:50%;background:#8fd19e;display:inline-block;margin-left:4px;vertical-align:middle}' +
    '#vgsf .f-empty{color:#aab8b7;font-size:13px;padding:10px 4px}' +
    '#vgsf .f-mid{position:relative;display:flex;flex-direction:column;align-items:center;min-height:0;min-width:0}' +
    '#vgsf .f-altar{position:relative;width:var(--A);height:var(--A);flex:none;margin:4px 0}' +
    '#vgsf .f-ring{position:absolute;inset:0;border-radius:50%}' +
    '#vgsf .f-r1{border:1px solid rgba(228,194,123,.35)}#vgsf .f-r2{inset:11%;border:2px dashed rgba(228,194,123,.22)}' +
    '#vgsf .f-r3{inset:24%;border:1px solid rgba(119,197,166,.35);background:radial-gradient(circle,rgba(119,197,166,.18),rgba(10,17,23,0) 70%)}' +
    '#vgsf .f-ticks{position:absolute;inset:0;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(228,194,123,.45) 0 1deg,transparent 1deg 15deg);' +
    '-webkit-mask:radial-gradient(circle,transparent 48%,#000 48.5%,#000 50%,transparent 50.5%);mask:radial-gradient(circle,transparent 48%,#000 48.5%,#000 50%,transparent 50.5%)}' +
    '#vgsf.f-spin .f-r2{animation:vgsfspin 1.1s linear}@keyframes vgsfspin{to{transform:rotate(360deg)}}' +
    '#vgsf .f-core{position:absolute;left:50%;top:50%;width:34%;height:34%;transform:translate(-50%,-50%);border-radius:50%;display:grid;place-items:center;font-size:calc(var(--A) * .15);' +
    'background:radial-gradient(circle,#24404b 0%,#132229 70%);border:2px solid #e4c27b;box-shadow:0 0 50px rgba(228,194,123,.35),0 0 0 8px rgba(228,194,123,.08)}' +
    '#vgsf .f-core.f-ok{animation:vgfpulse .9s ease-out}' +
    '#vgsf .f-core small{position:absolute;bottom:-1.7em;font-size:11px;color:#e4c27b;letter-spacing:2px;white-space:nowrap}' +
    '#vgsf .f-mat{position:absolute;width:92px;margin-left:-46px;margin-top:-34px;text-align:center;line-height:1.2}' +
    '#vgsf .f-mat .f-m{width:50px;height:50px;margin:0 auto 3px;border-radius:11px;display:grid;place-items:center;font-size:22px;background:#0e1a20;border:2px solid #2b4450;position:relative}' +
    '#vgsf .f-mat .f-m i{position:absolute;right:-6px;bottom:-6px;font-style:normal;font-size:10px;font-weight:800;background:#0a1117;border:1px solid #2b4450;border-radius:6px;padding:0 4px}' +
    '#vgsf .f-mat b{font-size:11.5px;display:block;font-weight:600;text-shadow:0 1px 2px #000}#vgsf .f-mat span{font-size:11.5px;font-weight:700}' +
    '#vgsf .f-sk{text-align:center;width:100%}#vgsf .f-sk h3{margin:0;font-size:clamp(17px,2.4vw,25px);color:#e4c27b}' +
    '#vgsf .f-miss{font-size:12.5px;color:#aab8b7;margin-top:5px}' +
    '#vgsf .f-eff{background:rgba(10,17,23,.5);border:1px solid #2b4450;border-radius:9px;padding:7px 9px;font-size:13px;margin-bottom:8px}#vgsf .f-eff b{color:#77c5a6}' +
    '#vgsf .f-bar{height:7px;border-radius:5px;background:#0e1a20;border:1px solid #2b4450;overflow:hidden;margin-top:6px}#vgsf .f-bar i{display:block;height:100%;background:linear-gradient(90deg,#77c5a6,#e4c27b)}' +
    '#vgsf .f-res{display:flex;gap:9px;align-items:center;font-size:12.5px;color:#aab8b7;margin:8px 0}#vgsf .f-res .f-ic{width:38px;height:38px;border-radius:9px;border:2px solid #a89f8d;display:grid;place-items:center;font-size:19px;background:#0e1a20;flex:none}' +
    '#vgsf .f-act{display:flex;flex-direction:column;gap:7px;margin-top:auto;padding-top:8px}' +
    '#vgsf .f-warn{font-size:12.5px;color:#ffb3a8;background:rgba(224,70,60,.12);border:1px solid rgba(224,70,60,.4);border-radius:8px;padding:6px 8px}' +
    '#vgsf .f-mid.f-cmp{overflow:auto;justify-content:flex-start}#vgsf .f-cmp .f-altar{width:100%;height:auto;display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:8px 4px;margin:2px 0 6px}' +
    '#vgsf .f-cmp .f-ring,#vgsf .f-cmp .f-ticks,#vgsf .f-cmp .f-core small{display:none}' +
    '#vgsf .f-cmp .f-core{position:relative;left:auto;top:auto;transform:none;width:58px;height:58px;font-size:28px;flex:none;margin:0 6px}' +
    '#vgsf .f-cmp .f-mat{position:static;margin:0;width:74px}#vgsf .f-cmp .f-mat b{display:block;font-size:10.5px}#vgsf .f-cmp .f-mat .f-m{width:42px;height:42px;font-size:19px}' +
    '@media (max-width:760px){#vgsf .f-fb{grid-template-columns:minmax(170px,32%) 1fr;grid-template-rows:1fr auto;overflow:auto}#vgsf .f-rt{grid-column:1/3}}' +
    '@media (max-height:520px){#vgsf .f-fh .f-sub{display:none}#vgsf .f-mat b{display:none}}';

  function ST() { return C.get(); }
  function SKI() { return VG.skillitem; }
  function owned(st, bid) { return F.have(st, bid); }
  function list() {
    var st = ST(), q = (S.q || '').trim().toLowerCase();
    return SKI().list.filter(function (d) {
      if (!d.blueprint || !d.blueprint.id) return false;
      if (S.br && d.branch !== S.br) return false;
      if (S.mine && !owned(st, d.blueprint.id)) return false;
      if (q && (d.name || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return (owned(st, b.blueprint.id) > 0) - (owned(st, a.blueprint.id) > 0) || (a.name || '').localeCompare(b.name || '', 'vi'); });
  }
  function ready(st, d) { var n = F.needs(st, d.blueprint); return owned(st, d.blueprint.id) > 0 && n.every(function (x) { return x.ok; }); }
  function effHtml(d) {
    var SK = SKI(), parts = [];
    if (d.desc) parts.push(esc(d.desc));
    if (d.dmgText && !/Không gây damage/i.test(d.dmgText)) parts.push('Sát thương: <b>' + esc(d.dmgText) + '</b>');
    var ops = SK.opTexts ? SK.opTexts(d) : []; if (!ops.length && d.effText) ops = [esc(d.effText)];
    if (ops.length) parts.push('Hiệu ứng: <b>' + ops.join(', ') + '</b>');
    return parts.join('<br>');
  }
  function render() {
    if (!O) return;
    var st = ST(), SK = SKI(), L = list(), sel = S.sel && SK.D[S.sel] ? SK.D[S.sel] : (L[0] || null);
    if (sel) S.sel = sel.id;
    var stones = st.stones || {}, jb = F.jobInfo(st, 'luyenkhi');
    var BR = SK.BR, brs = [['', '✦', 'Tất cả']].concat(Object.keys(BR).map(function (k) { var x = SK.list.filter(function (d) { return d.branch === k; })[0]; return [k, x ? SK.icon(x) : '•', BR[k][0]]; }));
    var mineN = SK.list.filter(function (d) { return d.blueprint && owned(st, d.blueprint.id) > 0; }).length;
    var h = '<div class="f-fh"><h2>⚒ Luyện Kỹ Đài</h2><span class="f-sub">Dùng bản vẽ + nguyên liệu yêu thú để luyện Skill Item, rồi gắn vào ô kỹ năng của trang bị</span>' +
      '<span class="f-pill">💎 Hạ <b>' + F.fmt(stones.thuong) + '</b></span><span class="f-pill">🔷 Trung <b>' + F.fmt(stones.trung) + '</b></span>' +
      '<span class="f-pill">🔨 ' + esc(jb.name) + ' ' + (jb.learned ? 'Lv <b>' + jb.lv + '</b>' + (jb.next ? ' <span class="f-mut">' + jb.xp + '/' + jb.next + '</span>' : '') : '<span class="f-no">chưa học</span>') + '</span>' +
      '<button class="f-xb" data-a="close" aria-label="Đóng">✕</button></div><div class="f-fb">';
    /* trái */
    h += '<section class="f-pn"><div class="f-ph">Bản vẽ kỹ năng</div><div class="f-tabs">' + brs.map(function (b) { return '<button data-a="br" data-v="' + b[0] + '" title="' + esc(b[2]) + '" class="' + (S.br === b[0] ? 'f-on' : '') + '">' + b[1] + '</button>'; }).join('') + '</div>' +
      '<div class="f-srch"><input data-a="q" type="search" placeholder="🔍 Tìm bản vẽ…" value="' + esc(S.q || '') + '"><button class="f-tog" data-a="mine">' + (S.mine ? '☑ Đang có (' + mineN + ')' : '☐ Tất cả') + '</button></div><div class="f-sc">';
    if (!L.length) h += '<div class="f-empty">' + (S.mine ? 'Chưa có bản vẽ nào' + (S.br || S.q ? ' khớp bộ lọc' : '') + '.<br><br>Hạ yêu thú có <b>20%</b> rơi bản vẽ Skill, hoặc mua ở Chợ Skill (Phường thị). Bấm "☐ Tất cả" để xem trước nguyên liệu.' : 'Không có bản vẽ khớp.') + '</div>';
    L.slice(0, 160).forEach(function (d) {
      var n = owned(st, d.blueprint.id), br = BR[d.branch] || ['', ''];
      h += '<button class="f-row' + (sel && d.id === sel.id ? ' f-on' : '') + (n ? '' : ' f-lock') + '" data-a="pick" data-v="' + esc(d.id) + '"><span class="f-ic">' + esc(SK.icon(d)) + '</span><span><b>' + esc(d.name) + '</b><small>' + esc(br[0]) + (n && ready(st, d) ? '<span class="f-rd" title="Đủ nguyên liệu"></span>' : '') + '</small></span><span class="f-bd">' + (n ? '×' + n : 'chưa có') + '</span></button>';
    });
    if (L.length > 160) h += '<div class="f-empty">… còn ' + (L.length - 160) + ' bản vẽ, gõ tên để tìm.</div>';
    h += '</div></section>';
    /* giữa */
    h += '<section class="f-mid">';
    if (sel) {
      var need = F.needs(st, sel.blueprint), okN = need.filter(function (x) { return x.ok; }).length, n = need.length;
      h += '<div class="f-altar"><div class="f-ring f-r1"></div><div class="f-ticks"></div><div class="f-ring f-r2"></div><div class="f-ring f-r3"></div><div class="f-core" id="vgsf-core">' + esc(SK.icon(sel)) + '<small>' + esc(F.gname(1)).toUpperCase() + '</small></div>';
      need.forEach(function (x, i) {
        var ang = (-90 + (360 / n) * i + (n === 4 ? 45 : 0)) * Math.PI / 180, cx = 50 + 41 * Math.cos(ang), cy = 50 + 41 * Math.sin(ang);
        h += '<div class="f-mat" style="left:' + cx.toFixed(1) + '%;top:' + cy.toFixed(1) + '%" title="' + esc(x.name) + '"><div class="f-m" style="border-color:' + F.color(x.r) + '">' + F.icon(x.id) + '<i class="' + (x.ok ? 'ok' : 'no') + '">' + (x.ok ? '✓' : '✗') + '</i></div><b>' + esc(x.name) + '</b><span class="' + (x.ok ? 'ok' : 'no') + '">' + F.fmt(x.have) + ' / ' + F.fmt(x.need) + '</span></div>';
      });
      h += '</div><div class="f-sk"><h3>' + esc(sel.name) + '</h3><div>' +
        '<span class="f-chip" style="color:' + SK.color(sel) + ';border-color:' + SK.color(sel) + '">' + esc((BR[sel.branch] || [''])[0]) + '</span>' +
        '<span class="f-chip">' + esc(SK.typeText(sel)) + '</span><span class="f-chip">Gắn vào: ' + esc(SK.slotText(sel) || '—') + '</span></div>';
      var miss = need.filter(function (x) { return !x.ok && !x.stone; });
      if (miss.length) h += '<div class="f-miss">Thiếu ' + miss.map(function (x) { return '<b class="f-no">' + esc(x.name) + ' ×' + (x.need - x.have) + '</b>'; }).join(', ') + ' — <a href="bach-khoa-yeu-thu.html#' + esc(miss[0].id) + '" data-a="bk">xem yêu thú nào rơi ›</a></div>';
      h += '</div>';
    } else h += '<div class="f-empty" style="margin:auto">Chọn một bản vẽ ở bên trái.</div>';
    h += '</section>';
    /* phải */
    h += '<section class="f-pn f-rt"><div class="f-sc">';
    if (sel) {
      var have = owned(st, sel.blueprint.id), need2 = F.needs(st, sel.blueprint), okc = need2.filter(function (x) { return x.ok; }).length, can = have > 0 && okc === need2.length && jb.learned;
      h += '<div class="f-ph">Hiệu quả kỹ năng</div><div class="f-eff">' + effHtml(sel) + '</div>' +
        '<dl class="f-kv"><dt>Tiêu hao</dt><dd>' + (sel.cost && (num(sel.cost.en) || num(sel.cost.so)) ? '⚡ ' + num(sel.cost.en) + ' EN · 🔥 ' + num(sel.cost.so) + ' SO' : 'Không') + '</dd>' +
        '<dt>Hồi chiêu</dt><dd>' + num(sel.cd) + ' lượt</dd></dl>' +
        '<div class="f-ph" style="margin-top:10px">Luyện chế</div><dl class="f-kv"><dt>Bản vẽ trong túi</dt><dd class="' + (have ? 'f-ok' : 'f-no') + '">' + have + '</dd>' +
        '<dt>Kinh nghiệm ' + esc(jb.name) + '</dt><dd class="f-ok">+' + num(sel.blueprint.exp) + '</dd><dt>Tỉ lệ thành công</dt><dd>100%</dd></dl>' +
        '<div class="f-bar"><i style="width:' + Math.round(100 * okc / Math.max(1, need2.length)) + '%"></i></div><div class="f-mut" style="font-size:11.5px;margin-top:3px">Đủ ' + okc + '/' + need2.length + ' nguyên liệu · mỗi lần luyện dùng 1 bản vẽ</div>' +
        '<div class="f-res"><span class="f-ic">' + esc(SK.icon(sel)) + '</span><span>Nhận được<br><b style="color:#f3e7c9">1× ' + esc(sel.name) + '</b> (Skill Item)</span></div>';
      h += '<div class="f-act">';
      if (!jb.learned) h += '<div class="f-warn">Cần học nghề <b>' + esc(jb.name) + '</b> trước (tìm NPC dạy nghề trong thành).</div>';
      else if (!have) h += '<div class="f-warn">Chưa có bản vẽ này trong túi.</div>';
      h += '<button class="f-btn" data-a="craft"' + (can ? '' : ' disabled') + '>LUYỆN CHẾ</button></div>';
    }
    h += '</div></section></div>';
    var box = O.box, scs = [].map.call(box.querySelectorAll('.f-sc'), function (e) { return e.scrollTop; }), foc = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.a : '';
    box.innerHTML = h;
    [].forEach.call(box.querySelectorAll('.f-sc'), function (e, i) { e.scrollTop = scs[i] || 0; });
    if (foc === 'q') { var inp = box.querySelector('input[data-a="q"]'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }
    size();
  }
  function size() {
    var mid = O && O.box.querySelector('.f-mid'); if (!mid) return;
    mid.classList.remove('f-cmp');
    var sk = mid.querySelector('.f-sk'), A = Math.min(mid.clientWidth - 100, mid.clientHeight - (sk ? sk.offsetHeight : 60) - 40, 440);
    if (A < 250) { mid.classList.add('f-cmp'); A = 250; }
    O.root.style.setProperty('--A', Math.max(150, A) + 'px');
  }
  function onClick(e) {
    var b = e.target.closest('[data-a]'); if (!b || !O.box.contains(b)) return;
    var a = b.dataset.a;
    if (a === 'close') return O.close();
    if (a === 'br') { S.br = b.dataset.v; render(); return; }
    if (a === 'mine') { S.mine = !S.mine; render(); return; }
    if (a === 'pick') { S.sel = b.dataset.v; render(); return; }
    if (a === 'bk') { C.persist(); return; }
    if (a === 'craft') {
      var d = SKI().D[S.sel]; if (!d) return;
      var r = VG.skillmarket && VG.skillmarket.craft ? VG.skillmarket.craft(d.blueprint.id) : { ok: false, msg: 'Chưa nạp hệ thống chế tạo.' };
      if (r.ok) { C.persist(); O.root.classList.add('f-spin'); setTimeout(function () { if (O) O.root.classList.remove('f-spin'); }, 1200); }
      C.toast(r.msg); render();
      if (r.ok) { var c = O.box.querySelector('#vgsf-core'); if (c) c.classList.add('f-ok'); }
    }
  }
  SF.open = function (ctx) {
    C = F.ctx(ctx); S = S || { br: '', q: '', mine: true, sel: '' };
    O = F.overlay('vgsf', function () { O = null; window.removeEventListener('resize', size); C.onClose(); });
    if (!document.getElementById('vgsf-css')) { var s = document.createElement('style'); s.id = 'vgsf-css'; s.textContent = CSS; document.head.appendChild(s); }
    O.box.innerHTML = '<div class="f-fh"><h2>⚒ Luyện Kỹ Đài</h2><span class="f-sub">Đang tải dữ liệu…</span><button class="f-xb" data-a="close">✕</button></div>';
    O.box.addEventListener('click', onClick);
    O.box.addEventListener('input', function (e) { if (e.target.dataset.a === 'q') { S.q = e.target.value; render(); } });
    window.addEventListener('resize', size);
    var SK = SKI();
    return Promise.all([SK && SK.load ? SK.load() : 0, VG.skillmarket && VG.skillmarket.load ? VG.skillmarket.load().catch(function () { return 0; }) : 0, F.loadMats(), F.loadJobs()])
      .then(function () { if (!SKI() || !SKI().ready) throw new Error('Chưa đọc được database/skill-items.json'); render(); })
      .catch(function (err) { if (O) O.box.innerHTML = '<div class="f-fh"><h2>⚒ Luyện Kỹ Đài</h2><span class="f-sub f-no">' + esc(err.message) + '</span><button class="f-xb" data-a="close">✕</button></div>'; });
  };
})(typeof window != 'undefined' ? window : globalThis);
