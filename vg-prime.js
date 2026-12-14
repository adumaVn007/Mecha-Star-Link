/* vg-prime.js — Prime Hangar: trang bị 12 bộ phận × 6 bậc của 10 Prime Mecha (Solomon) theo mẫu giao diện đã duyệt 13/12.
   Mở: VG.prime.open(ctx) — Túi đồ có nút "🛡 Prime Hangar" (tự nạp file này, index.html không cần thẻ <script>).
   - Bộ phận = trang bị "sol_<mẫu>_<slot>[_t<bậc>]" do vg-solomon.js trộn vào thư viện trang bị: 12 ô × 6 bậc (Hoàng → Thần = 1 → 6 ô khảm Skill). Mặc/tháo theo đúng luật Túi đồ
     (Cánh/Drone/Pet cần Ba lô; túi đầy thì không tháo được).
   - Mỗi bậc chế riêng từ bản vẽ "bp_" + id bộ phận (database/blueprints.json, 720 bản vẽ): giống bảng Nghề trong game —
     cần đã học Luyện khí đủ cấp, có bản vẽ trong túi (không mất bản vẽ), đủ linh thạch + nguyên liệu yêu thú.
   - Cộng hưởng Prime (mặc nhiều bộ phận cùng mẫu) tính trong vg-solomon.js → VG.bag.calc, nên trận đấu cũng được cộng.
   - Ảnh lớn: assets/prime/<mẫu>.webp; thiếu thì dùng icon trong database/solomon-images.json. */
(function (g) {
  var VG = g.VG = g.VG || {}, F = VG.forge, PR = VG.prime = {};
  var esc = F.esc, num = F.num;
  var LEFT = ['head', 'shoulder', 'arm', 'glove', 'weapon', 'drone'], RIGHT = ['body', 'backpack', 'wing', 'leg', 'boot', 'pet'], TN = [1, 2, 3, 4, 5, 6];
  var NEEDBP = { wing: 1, pet: 1, drone: 1 };
  var TYPE = { stealth: 'Tàng hình', support: 'Hỗ trợ', assault: 'Đột kích', heavy: 'Hạng nặng', recon: 'Trinh sát', guardian: 'Hộ vệ', summoner: 'Triệu hồi', skirmish: 'Ám kích', swarm: 'Bầy drone', control: 'Khống chế' };
  var CAT = null, BPS = {}, S = null, C = null, O = null;
  var CSS = '' +
    '#vgpr .f-fb{grid-template-columns:minmax(190px,20%) 1fr minmax(250px,24%)}' +
    '#vgpr .p-card{display:grid;grid-template-columns:42px 1fr auto;gap:8px;align-items:center;width:100%;text-align:left;padding:4px 7px;border:1px solid transparent;border-radius:9px;background:rgba(10,17,23,.45);margin-bottom:4px}' +
    '#vgpr .p-card img{width:42px;height:42px;object-fit:contain}#vgpr .p-card b{display:block;font-size:13px;line-height:1.2}#vgpr .p-card small{color:#aab8b7;font-size:11px;display:block;line-height:1.25}' +
    '#vgpr .p-card .p-n{font-size:11px;font-weight:700;color:#aab8b7}#vgpr .p-card.f-on{border-color:#e4c27b;background:rgba(228,194,123,.12)}#vgpr .p-card.p-zero img{filter:grayscale(1) brightness(.6)}#vgpr .p-card.p-zero b{color:#9aa6a6}' +
    '#vgpr .p-card .p-n.p-go{color:#77c5a6}' +
    '#vgpr .p-mid{position:relative;min-height:0;min-width:0;display:grid;grid-template-columns:minmax(150px,1fr) minmax(120px,1.25fr) minmax(150px,1fr);gap:8px;align-items:start}' +
    '#vgpr .p-col{display:flex;flex-direction:column;gap:6px;min-width:0;overflow:auto;max-height:100%;scrollbar-width:none}' +
    '#vgpr .p-stage{position:relative;align-self:stretch;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:0}' +
    '#vgpr .p-stage img{max-width:100%;max-height:calc(100% - 60px);object-fit:contain;filter:drop-shadow(0 0 30px rgba(228,194,123,.18));position:relative;z-index:1}' +
    '#vgpr .p-glow{position:absolute;left:50%;bottom:58px;width:110%;height:70px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(ellipse,rgba(119,197,166,.35),rgba(119,197,166,0) 70%);border:1px solid rgba(119,197,166,.35)}' +
    '#vgpr .p-name{text-align:center;position:relative;z-index:1}#vgpr .p-name h3{margin:0;font-size:clamp(17px,2.3vw,25px);color:#e4c27b;letter-spacing:1px}#vgpr .p-name div{color:#aab8b7;font-size:12px}' +
    '#vgpr .p-slot{display:flex;gap:7px;align-items:center;width:100%;padding:4px 6px;border-radius:10px;background:rgba(10,17,23,.62);border:1px solid #2b4450;text-align:left}' +
    '#vgpr .p-r .p-slot{flex-direction:row-reverse;text-align:right}' +
    '#vgpr .p-slot.p-no{border-style:dashed;opacity:.85}#vgpr .p-slot.f-on{border-color:#e4c27b;box-shadow:0 0 0 1px #e4c27b inset}' +
    '#vgpr .p-si{width:40px;height:40px;flex:none;border-radius:9px;border:2px solid #2b4450;display:grid;place-items:center;background:#0e1a20;overflow:hidden;font-size:18px;color:#6d8384}' +
    '#vgpr .p-si img{width:36px;height:36px;object-fit:contain}' +
    '#vgpr .p-st{min-width:0;flex:1}#vgpr .p-st b{display:block;font-size:12.5px;line-height:1.2}#vgpr .p-st small{display:block;font-size:10.5px;line-height:1.25;color:#aab8b7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgpr .p-sk{display:block;font-size:11px;letter-spacing:1px;color:#56707a;line-height:1.2}#vgpr .p-sk i{font-style:normal}#vgpr .p-sk .p-f{color:#e4c27b}' +
    '#vgpr .p-hd{display:flex;gap:9px;align-items:center;margin-bottom:6px}#vgpr .p-hd img{width:50px;height:50px;object-fit:contain;border:1px solid #98794b;border-radius:10px;background:#0e1a20}' +
    '#vgpr .p-hd b{font-size:16px;color:#e4c27b;display:block}#vgpr .p-hd small{color:#aab8b7;font-size:12px}' +
    '#vgpr .p-stat{display:grid;grid-template-columns:60px 1fr auto;gap:7px;align-items:center;font-size:12.5px;margin:3px 0}' +
    '#vgpr .p-stat .p-b{height:7px;border-radius:4px;background:#0e1a20;border:1px solid #2b4450;overflow:hidden}#vgpr .p-stat .p-b i{display:block;height:100%;background:linear-gradient(90deg,#77c5a6,#e4c27b)}' +
    '#vgpr .p-stat em{font-style:normal;text-align:right;font-variant-numeric:tabular-nums}#vgpr .p-stat em i{font-style:normal;color:#77c5a6;font-size:11px;margin-left:3px}' +
    '#vgpr .p-set div{display:flex;gap:7px;align-items:center;font-size:12.5px;margin:3px 0}#vgpr .p-set .p-k{flex:none;width:52px;border-radius:5px;text-align:center;font-weight:700;font-size:11px;border:1px solid #2b4450;white-space:nowrap}' +
    '#vgpr .p-set .f-on .p-k{background:rgba(228,194,123,.18);border-color:#e4c27b;color:#e4c27b}#vgpr .p-set .p-off{color:#6f8283}' +
    '#vgpr .p-need{display:flex;align-items:center;gap:7px;font-size:12.5px;padding:3px 0;border-bottom:1px dashed rgba(43,68,80,.7)}#vgpr .p-need .p-ic{width:26px;height:26px;border-radius:7px;border:2px solid #2b4450;display:grid;place-items:center;background:#0e1a20;font-size:14px;flex:none}' +
    '#vgpr .p-need span{flex:1;min-width:0}#vgpr .p-need em{font-style:normal;font-weight:700;white-space:nowrap}' +
    '#vgpr .p-act{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:8px}#vgpr .p-act .f-btn{grid-column:1/3}' +
    '#vgpr .p-warn{font-size:12px;color:#ffb3a8;background:rgba(224,70,60,.12);border:1px solid rgba(224,70,60,.4);border-radius:8px;padding:5px 8px;margin-top:6px}' +
    '#vgpr .p-back{background:none;border:0;color:#e4c27b;padding:0;margin-bottom:6px;font-size:12.5px}' +
    '#vgpr .p-si{position:relative}#vgpr .p-tb{position:absolute;right:-1px;bottom:-1px;font-style:normal;font-size:10px;font-weight:800;color:#0a1117;border-radius:5px 0 7px 0;padding:0 4px;line-height:14px}' +
    '#vgpr .p-tiers{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin:4px 0 6px}#vgpr .p-tiers button{border:1px solid #2b4450;border-top:3px solid var(--c);background:#0e1a20;border-radius:7px;padding:3px 0;line-height:1.1}' +
    '#vgpr .p-tiers button b{display:block;font-size:14px;color:var(--c)}#vgpr .p-tiers button small{font-size:11px;color:#aab8b7}#vgpr .p-tiers button.f-on{background:rgba(228,194,123,.15);border-color:#e4c27b;border-top-color:var(--c)}' +
    '@media (max-width:1000px){#vgpr .f-fb{grid-template-columns:150px minmax(0,1fr);grid-auto-rows:minmax(min-content,100%);overflow:auto}#vgpr .f-rt{grid-column:1/3;overflow:visible}#vgpr .f-rt .f-sc{overflow:visible}#vgpr .p-mid{grid-template-columns:minmax(0,1fr) 90px minmax(0,1fr)}#vgpr .p-card small{display:none}#vgpr .p-card{grid-template-columns:28px minmax(0,1fr) auto;gap:5px;padding:3px 5px}#vgpr .p-card img{width:28px;height:28px}#vgpr .p-card b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#vgpr .p-card .p-n{font-size:10px}#vgpr .p-stage{justify-content:flex-start}#vgpr .p-stage img{max-height:220px}}' +
    '@media (max-height:520px){#vgpr .f-fh .f-sub{display:none}#vgpr .p-slot{padding:2px 5px}#vgpr .p-si{width:32px;height:32px}#vgpr .p-si img{width:28px;height:28px}#vgpr .p-st small{display:none}}';

  function ST() { return C.get(); }
  function item(id) { return VG.bag && VG.bag.findItem ? VG.bag.findItem(id) : null; }
  function partId(m, sl, t) { return VG.solomon.equipId(m, sl, t || 1); }
  function tname(t) { return (VG.solomon.TIER && VG.solomon.TIER[t]) || ('Bậc ' + t); }
  function icon(m) { return (CAT && CAT._icons && CAT._icons[m]) || ''; }
  function big(m) { return 'assets/prime/' + m + '.webp'; }
  function model() { return CAT.models.filter(function (x) { return x.id === S.m; })[0] || CAT.models[0]; }
  function slots(m) { var all = LEFT.concat(RIGHT); return all.filter(function (sl) { return !!item(partId(m.id, sl, 1)); }); }
  /* trạng thái 1 ô (mọi bậc): wt = bậc đang mặc (0 = không), bag = [bậc có trong túi], bp = [bậc có bản vẽ], cur = id đồ KHÁC đang mặc ở ô này */
  function slotState(st, m, sl) {
    var cur = st.eq && st.eq[sl], o = { it1: item(partId(m.id, sl, 1)), wt: 0, bag: [], bp: [], cur: '' };
    TN.forEach(function (t) { var id = partId(m.id, sl, t); if (cur === id) o.wt = t; if (F.have(st, id) > 0) o.bag.push(t); if (F.have(st, 'bp_' + id) > 0) o.bp.push(t); });
    if (cur && !o.wt) o.cur = cur;
    o.best = o.bag.length ? o.bag[o.bag.length - 1] : 0;
    return o;
  }
  function tierState(st, m, sl, t) {
    var id = partId(m.id, sl, t), cur = st.eq && st.eq[sl];
    return { id: id, it: item(id), t: t, worn: cur === id, bag: F.have(st, id) > 0, cur: cur && cur !== id ? cur : '', bp: 'bp_' + id };
  }
  function owned(st, m) { return LEFT.concat(RIGHT).filter(function (sl) { var x = slotState(st, m, sl); return x.it1 && (x.wt || x.bag.length); }).length; }
  function wornN(st, m) { return LEFT.concat(RIGHT).filter(function (sl) { return slotState(st, m, sl).wt; }).length; }
  function sockHtml(st, it) {
    var SK = VG.skillitem; if (!SK || !SK.socketsOf || !it) return '';
    var so = SK.socketsOf(st, it.d);
    return '<span class="p-sk" title="Ô kỹ năng">' + so.list.map(function (x) { return x === 'locked' ? '<i>·</i>' : x ? '<i class="p-f">◆</i>' : '<i>◇</i>'; }).join('') + '</span>';
  }
  function slotHtml(st, m, sl) {
    var x = slotState(st, m, sl), lab = (VG.solomon.LABEL[sl] || sl), on = S.sl === sl ? ' f-on' : '';
    if (!x.it1) return '';
    if (x.wt) {
      var it = item(partId(m.id, sl, x.wt)), up = x.best > x.wt ? ' · <span class="f-ok">có bậc ' + x.best + '</span>' : '';
      return '<button class="p-slot' + on + '" data-a="slot" data-v="' + sl + '"><span class="p-si" style="border-color:' + F.color(x.wt) + '">' + (icon(m.id) ? '<img src="' + icon(m.id) + '" alt="">' : '⚙') + '<em class="p-tb" style="background:' + F.color(x.wt) + '">' + x.wt + '</em></span><span class="p-st"><b>' + esc(lab) + '</b><small style="color:' + F.color(x.wt) + '">' + esc(tname(x.wt)) + up + '</small>' + sockHtml(st, it) + '</span></button>';
    }
    var sub = x.best ? '<span class="f-ok">Có ' + esc(tname(x.best)) + ' · bấm để mặc</span>' : (x.bp.length ? 'Có bản vẽ bậc ' + x.bp.join(', ') : 'Chưa có');
    if (x.cur) sub += ' · đang mặc đồ khác';
    return '<button class="p-slot p-no' + on + '" data-a="slot" data-v="' + sl + '"><span class="p-si"' + (x.best ? ' style="border-color:' + F.color(x.best) + ';border-style:solid"' : '') + '>' + (x.best && icon(m.id) ? '<img src="' + icon(m.id) + '" alt="" style="opacity:.6"><em class="p-tb" style="background:' + F.color(x.best) + '">' + x.best + '</em>' : '＋') + '</span><span class="p-st"><b>' + esc(lab) + '</b><small>' + sub + '</small></span></button>';
  }
  function statsHtml(st, m) {
    var sum = { max: 0, atk: 0, spd: 0, sh: 0 }, n = 0;
    LEFT.concat(RIGHT).forEach(function (sl) { var x = slotState(st, m, sl), it = x.wt && item(partId(m.id, sl, x.wt)); if (it) { n++; sum.max += num(it.d.hp); sum.atk += num(it.d.atk); sum.spd += num(it.d.spd); sum.sh += num(it.d.shield); } });
    var sb = VG.solomon.setBonus(n, sum), mx = Math.max(1, sum.max + sb.add.max, 300);
    var row = function (lab, k, cap) { var v = sum[k], a = sb.add[k]; return '<div class="p-stat">' + lab + '<span class="p-b"><i style="width:' + Math.min(100, Math.round(100 * (v + a) / cap)) + '%"></i></span><em>' + F.fmt(v + a) + (a ? '<i>+' + F.fmt(a) + '</i>' : '') + '</em></div>'; };
    var h = '<div class="f-ph" style="margin-top:8px">Chỉ số từ bộ phận đang mặc</div>' + row('HP', 'max', mx) + row('Công', 'atk', Math.max(50, sum.atk * 1.5)) + row('Tốc', 'spd', Math.max(50, sum.spd * 1.5)) + row('Lá chắn', 'sh', Math.max(100, sum.sh * 1.5));
    h += '<div class="f-ph" style="margin-top:10px">Cộng hưởng Prime · ' + n + '/' + slots(m).length + '</div><div class="p-set">' + VG.solomon.SET.map(function (t) { return '<div class="' + (n >= t.n ? 'f-on' : 'p-off') + '"><span class="p-k">' + t.n + ' món</span>' + esc(t.txt) + '</div>'; }).join('') + '</div>';
    return h;
  }
  function needsHtml(st, bp) {
    return F.needs(st, bp).map(function (x) { return '<div class="p-need"><span class="p-ic" style="border-color:' + F.color(x.r) + '">' + F.icon(x.id) + '</span><span>' + esc(x.name) + '</span><em class="' + (x.ok ? 'f-ok' : 'f-no') + '">' + F.fmt(x.have) + '/' + F.fmt(x.need) + '</em></div>'; }).join('');
  }
  function canCraft(st, x) {
    var bp = BPS[x.bp]; if (!bp) return { ok: false, msg: 'Chưa có bản vẽ trong database.' };
    var jb = F.jobInfo(st, bp.job), req = num(bp.reqLv) || 1;
    if (!jb.learned) return { ok: false, msg: 'Cần học nghề ' + jb.name + ' (tìm NPC dạy nghề trong thành).' };
    if (jb.lv < req) return { ok: false, msg: 'Cần ' + jb.name + ' cấp ' + req + ' (hiện cấp ' + jb.lv + ').' };
    if (F.have(st, bp.id) < 1) return { ok: false, msg: 'Chưa có "' + (bp.name || bp.id) + '" trong túi.' };
    if (num(bp.craftLimit) > 0 && ((st.bpUse && st.bpUse[bp.id]) | 0) >= num(bp.craftLimit)) return { ok: false, msg: 'Bản vẽ này đã hết lượt chế tạo.' };
    var lack = F.needs(st, bp).filter(function (n) { return !n.ok; });
    if (lack.length) return { ok: false, msg: 'Thiếu ' + lack.map(function (n) { return n.name + ' ×' + (n.need - n.have); }).join(', ') + '.' };
    return { ok: true };
  }
  function detailHtml(st, m) {
    var sl = S.sl, ss = slotState(st, m, sl), lab = VG.solomon.LABEL[sl] || sl;
    if (!S.t) S.t = ss.wt || ss.best || (ss.bp.length ? ss.bp[ss.bp.length - 1] : 1);
    var x = tierState(st, m, sl, S.t), h = '<button class="p-back" data-a="slot" data-v="">‹ Thông tin Prime</button>';
    h += '<div class="p-hd">' + (icon(m.id) ? '<img src="' + icon(m.id) + '" alt="">' : '') + '<div><b>' + esc(m.name + ' – ' + lab) + '</b><small>6 bậc · bậc càng cao càng nhiều ô khảm Skill</small></div></div>';
    h += '<div class="p-tiers">' + TN.map(function (t) {
      var mark = ss.wt === t ? '⚔' : ss.bag.indexOf(t) >= 0 ? '✓' : ss.bp.indexOf(t) >= 0 ? '📜' : '';
      return '<button data-a="tier" data-v="' + t + '" class="' + (t === S.t ? 'f-on' : '') + '" style="--c:' + F.color(t) + '" title="' + esc(tname(t)) + '"><b>' + t + '</b><small>' + (mark || '·') + '</small></button>';
    }).join('') + '</div>';
    h += '<div style="font-size:13px;margin:2px 0 6px"><b style="color:' + F.color(S.t) + '">' + esc(tname(S.t)) + '</b> <span class="f-mut">· ' + S.t + ' ô khảm Skill</span></div>';
    if (x.it) {
      var d = x.it.d, st4 = [['HP', d.hp], ['Công', d.atk], ['Tốc', d.spd], ['Lá chắn', d.shield]].filter(function (a) { return num(a[1]); });
      h += '<dl class="f-kv">' + st4.map(function (a) { return '<dt>' + a[0] + '</dt><dd>+' + F.fmt(a[1]) + '</dd>'; }).join('') + '</dl>';
      if ((d.skills || []).length) h += '<div class="f-mut" style="font-size:12px;margin-top:5px">' + d.skills.map(function (k) { return esc((k.ic || '') + ' ' + k.name); }).join(' · ') + '</div>';
    }
    if (x.cur) h += '<div class="f-mut" style="font-size:12px;margin-top:6px">Đang mặc ở ô này: <b>' + esc(F.name(x.cur)) + '</b></div>';
    else if (ss.wt && ss.wt !== S.t) h += '<div class="f-mut" style="font-size:12px;margin-top:6px">Đang mặc bậc ' + ss.wt + ' (' + esc(tname(ss.wt)) + ').</div>';
    h += '<div class="p-act">';
    if (x.worn) h += '<button class="f-btn2" data-a="unequip">Tháo ra</button><button class="f-btn2" data-a="sock">Gắn kỹ năng</button>';
    else if (x.bag) h += '<button class="f-btn" data-a="equip">' + (x.cur || ss.wt ? 'HOÁN ĐỔI' : 'MẶC VÀO') + '</button>';
    h += '</div>';
    if (NEEDBP[sl] && !(st.eq && st.eq.backpack) && !x.worn) h += '<div class="p-warn">Cần mặc Ba lô trước khi gắn ' + esc(lab) + '.</div>';
    var bp = BPS[x.bp];
    h += '<div class="f-ph" style="margin-top:10px">Chế tạo ' + esc(lab) + ' · ' + esc(tname(S.t)) + '</div>';
    if (bp) {
      var jb = F.jobInfo(st, bp.job), cc = canCraft(st, x);
      h += '<dl class="f-kv"><dt>Bản vẽ</dt><dd class="' + (F.have(st, bp.id) ? 'f-ok' : 'f-no') + '">' + (F.have(st, bp.id) ? 'Có' : 'Chưa có') + '</dd><dt>Nghề</dt><dd>' + esc(jb.name) + ' cấp ' + (num(bp.reqLv) || 1) + '</dd><dt>EXP nghề</dt><dd class="f-ok">+' + num(bp.exp) + '</dd></dl>' +
        '<div style="margin-top:6px">' + needsHtml(st, bp) + '</div>';
      var miss = F.needs(st, bp).filter(function (n) { return !n.ok && !n.stone; })[0];
      if (miss) h += '<div style="font-size:12px;margin-top:5px"><a href="bach-khoa-yeu-thu.html#' + esc(miss.id) + '" data-a="bk">Xem yêu thú nào rơi ' + esc(miss.name) + ' ›</a></div>';
      if (!cc.ok) h += '<div class="p-warn">' + esc(cc.msg) + '</div>';
      h += '<div class="p-act"><button class="f-btn" data-a="craft"' + (cc.ok ? '' : ' disabled') + '>CHẾ TẠO</button></div>';
    } else h += '<div class="p-warn">Không tìm thấy bản vẽ ' + esc(x.bp) + ' trong database/blueprints.json.</div>';
    return h;
  }
  function infoHtml(st, m) {
    var n = owned(st, m), w = wornN(st, m), tot = slots(m).length, up = LEFT.concat(RIGHT).filter(function (sl) { var x = slotState(st, m, sl); return x.best > x.wt; }).length;
    var h = '<div class="p-hd">' + (icon(m.id) ? '<img src="' + icon(m.id) + '" alt="">' : '') + '<div><b>' + esc(m.name) + (m.title_vi ? ' · ' + esc(m.title_vi) : '') + '</b><small>' + esc(m.role || '') + '</small></div></div>' +
      '<div><span class="f-chip">Kiểu: ' + esc(TYPE[m.type] || m.type || '—') + '</span><span class="f-chip">Có ' + n + '/' + tot + ' ô</span><span class="f-chip">' + tot * 6 + ' món (6 bậc)</span><span class="f-chip">Đang mặc ' + w + '</span></div>';
    h += statsHtml(st, m);
    h += '<div class="p-act"><button class="f-btn2" data-a="sock">Gắn kỹ năng</button><button class="f-btn2" data-a="bag">Túi đồ</button>' +
      '<button class="f-btn" data-a="sortie"' + (up ? '' : ' disabled') + '>XUẤT KÍCH' + (up ? ' (mặc ' + up + ' món)' : '') + '</button></div>' +
      '<div class="f-mut" style="font-size:11.5px;margin-top:6px">Xuất kích = mặc bậc cao nhất của mọi bộ phận ' + esc(m.name) + ' đang có trong túi. Chạm một ô để chọn bậc, mặc, tháo hoặc chế tạo.</div>';
    return h;
  }
  function render() {
    if (!O) return;
    var st = ST(), m = model(); S.m = m.id;
    var eqM = (function () { var w = VG.solomon.worn(st, item), best = '', bn = 0; Object.keys(w).forEach(function (k) { if (w[k].n > bn) { bn = w[k].n; best = k; } }); return best ? (CAT.models.filter(function (x) { return x.id === best; })[0] || {}).name + ' ' + bn + '/12' : 'chưa có'; })();
    var e = VG.bag.eff ? VG.bag.eff(st) : null;
    var h = '<div class="f-fh"><h2>🛡 Prime Hangar</h2><span class="f-sub">12 bộ phận × 6 bậc cho mỗi Prime — bậc 1→6 = 1→6 ô khảm Skill</span>' +
      '<span class="f-pill">Đang mặc: <b style="color:#e4c27b">' + esc(eqM) + '</b></span>' + (e ? '<span class="f-pill">HP <b>' + F.fmt(e.max) + '</b> · Công <b>' + F.fmt(e.atk) + '</b></span>' : '') +
      '<button class="f-xb" data-a="close" aria-label="Đóng">✕</button></div><div class="f-fb">';
    h += '<section class="f-pn"><div class="f-ph">10 Prime đầu tiên</div><div class="f-sc">' + CAT.models.map(function (x) {
      var n = owned(st, x), w = wornN(st, x);
      return '<button class="p-card' + (x.id === m.id ? ' f-on' : '') + (n ? '' : ' p-zero') + '" data-a="model" data-v="' + esc(x.id) + '">' + (icon(x.id) ? '<img src="' + icon(x.id) + '" alt="">' : '<span></span>') +
        '<span><b>' + esc(x.name) + '</b><small>#' + (x.goetia_number || '?') + ' · ' + esc(TYPE[x.type] || x.type || '') + '</small></span><span class="p-n' + (w ? ' p-go' : '') + '">' + (w ? '⚔ ' : '') + n + '/' + slots(x).length + '</span></button>';
    }).join('') + '</div></section>';
    h += '<section class="p-mid"><div class="p-col p-l">' + LEFT.map(function (sl) { return slotHtml(st, m, sl); }).join('') + '</div>' +
      '<div class="p-stage"><div class="p-glow"></div><img src="' + big(m.id) + '" alt="' + esc(m.name) + '" onerror="this.onerror=null;this.src=\'' + (icon(m.id) || '') + '\'"><div class="p-name"><h3>' + esc((m.name || '').toUpperCase()) + '</h3><div>Goetia #' + (m.goetia_number || '?') + (m.title_vi ? ' · ' + esc(m.title_vi) : '') + (m.markers ? ' · ' + esc(m.markers) : '') + '</div></div></div>' +
      '<div class="p-col p-r">' + RIGHT.map(function (sl) { return slotHtml(st, m, sl); }).join('') + '</div></section>';
    h += '<section class="f-pn f-rt"><div class="f-sc">' + (S.sl ? detailHtml(st, m) : infoHtml(st, m)) + '</div></section></div>';
    var sc = [].map.call(O.box.querySelectorAll('.f-sc'), function (x) { return x.scrollTop; });
    O.box.innerHTML = h;
    [].forEach.call(O.box.querySelectorAll('.f-sc'), function (x, i) { x.scrollTop = sc[i] || 0; });
  }
  function after(msg) { var st = ST(); if (VG.bag.calc) { st.eqB = VG.bag.calc(st); var e = VG.bag.eff(st); if (st.p && st.p.hp > e.max) st.p.hp = e.max; } C.persist(); if (msg) C.toast(msg); render(); }
  function equip(sl, t, quiet) {
    var st = ST(), m = model(), x = tierState(st, m, sl, t);
    if (!x.it || !x.bag) return quiet ? false : C.toast('Chưa có bộ phận này trong túi.');
    if (NEEDBP[sl] && !(st.eq && st.eq.backpack)) return quiet ? false : C.toast('Cần mặc Ba lô trước khi gắn ' + (VG.solomon.LABEL[sl] || sl) + '.');
    var old = st.eq[sl];
    ['inv', 'petBag'].some(function (k) { if (num(st[k] && st[k][x.id]) > 0) { st[k][x.id] = num(st[k][x.id]) - 1; if (st[k][x.id] <= 0) delete st[k][x.id]; return true; } });
    if (old) { var r = VG.bag.add(st, old, 1, { noPet: true }); if (!r.ok) { st.inv[x.id] = num(st.inv[x.id]) + 1; return quiet ? false : C.toast('Túi đầy, không thể hoán đổi.'); } }
    st.eq[sl] = x.id;
    if (!quiet) after((old ? 'Đã hoán đổi: ' : 'Đã mặc: ') + x.it.d.name);
    return true;
  }
  function unequip(sl) {
    var st = ST(), id = st.eq[sl]; if (!id) return;
    if (sl === 'backpack' && ['wing', 'pet', 'drone'].some(function (k) { return !!st.eq[k]; })) return C.toast('Tháo Cánh, Pet và Drone trước rồi mới tháo Ba lô (hoặc tháo trong Túi đồ).');
    if (sl === 'pet' && Object.keys(st.petBag || {}).some(function (k) { return num(st.petBag[k]) > 0; })) return C.toast('Túi Pet còn vật phẩm: chuyển về túi chính trước khi tháo Pet.');
    if (VG.bag.used(st) >= VG.bag.CAP) return C.toast('Túi đã đầy, không thể tháo.');
    var r = VG.bag.add(st, id, 1, { noPet: true }); if (!r.ok) return C.toast('Túi đầy, không thể tháo.');
    delete st.eq[sl]; after('Đã tháo: ' + F.name(id));
  }
  function craft(sl) {
    var st = ST(), m = model(), x = tierState(st, m, sl, S.t), bp = BPS[x.bp], cc = canCraft(st, x);
    if (!cc.ok) return C.toast(cc.msg);
    var snap = JSON.stringify({ inv: st.inv, petBag: st.petBag, stones: st.stones, jobs: st.jobs, bpUse: st.bpUse || null });
    var stn = bp.stones || {}; Object.keys(F.STN).forEach(function (k) { if (num(stn[k]) > 0) st.stones[k] = num(st.stones[k]) - Math.floor(num(stn[k])); });
    F.needs(st, bp).forEach(function (n) { if (n.stone) return; var left = n.need; ['inv', 'petBag'].forEach(function (k) { if (left > 0 && num(st[k] && st[k][n.id]) > 0) { var d = Math.min(left, num(st[k][n.id])); st[k][n.id] -= d; left -= d; if (st[k][n.id] <= 0) delete st[k][n.id]; } }); });
    var r = VG.bag.add(st, x.id, 1);
    if (!r.ok) { var o = JSON.parse(snap); st.inv = o.inv; st.petBag = o.petBag; st.stones = o.stones; st.jobs = o.jobs; if (o.bpUse) st.bpUse = o.bpUse; return C.toast('Chế tạo thất bại, không mất nguyên liệu: ' + (r.msg || 'túi đầy.')); }
    if (num(bp.craftLimit) > 0) { st.bpUse = st.bpUse || {}; st.bpUse[bp.id] = (st.bpUse[bp.id] | 0) + 1; }
    var job = F.job(bp.job), pr = st.jobs[bp.job], lvs = (job && job.levels) || [], lv0 = pr.lv | 0 || 1;
    pr.lv = lv0; pr.xp = (pr.xp | 0) + num(bp.exp);
    while (pr.lv < lvs.length && num(lvs[pr.lv - 1].exp) > 0 && pr.xp >= num(lvs[pr.lv - 1].exp)) { pr.xp -= num(lvs[pr.lv - 1].exp); pr.lv++; }
    if (lvs.length && pr.lv >= lvs.length) pr.xp = 0;
    after('Chế tạo thành công: ' + x.it.d.name + ' · +' + num(bp.exp) + ' EXP ' + (job ? job.name : '') + (pr.lv > lv0 ? ' · Lên cấp nghề ' + pr.lv + '!' : ''));
  }
  function onClick(e) {
    var b = e.target.closest('[data-a]'); if (!b || !O.box.contains(b)) return;
    var a = b.dataset.a;
    if (a === 'close' || a === 'sock' || a === 'bag') { if (a !== 'close') C.toast('Chọn bộ phận trong Túi đồ để gắn Skill Item vào ô kỹ năng.'); return O.close(); }
    if (a === 'model') { S.m = b.dataset.v; S.sl = ''; S.t = 0; render(); return; }
    if (a === 'slot') { S.sl = S.sl === b.dataset.v ? '' : b.dataset.v; S.t = 0; render(); return; }
    if (a === 'tier') { S.t = +b.dataset.v; render(); return; }
    if (a === 'bk') { C.persist(); return; }
    if (a === 'equip') return equip(S.sl, S.t);
    if (a === 'unequip') return unequip(S.sl);
    if (a === 'craft') return craft(S.sl);
    if (a === 'sortie') {
      var m = model(), st = ST(), n = 0, skip = [];
      ['backpack'].concat(LEFT.concat(RIGHT).filter(function (s) { return s !== 'backpack'; })).forEach(function (sl) { var x = slotState(st, m, sl); if (x.best > x.wt) { if (equip(sl, x.best, true)) n++; else skip.push(VG.solomon.LABEL[sl] || sl); } });
      after(n ? 'Xuất kích ' + m.name + ': đã mặc ' + n + ' bộ phận' + (skip.length ? ' (chưa mặc được: ' + skip.join(', ') + ')' : '') + '.' : 'Không mặc thêm được bộ phận nào' + (skip.length ? ': ' + skip.join(', ') : '') + '.');
    }
  }
  PR.open = function (ctx) {
    C = F.ctx(ctx); S = S || { m: '', sl: '', t: 0 };
    O = F.overlay('vgpr', function () { O = null; C.onClose(); });
    if (!document.getElementById('vgpr-css')) { var s = document.createElement('style'); s.id = 'vgpr-css'; s.textContent = CSS; document.head.appendChild(s); }
    O.box.innerHTML = '<div class="f-fh"><h2>🛡 Prime Hangar</h2><span class="f-sub">Đang tải dữ liệu…</span><button class="f-xb" data-a="close">✕</button></div>';
    O.box.addEventListener('click', onClick);
    var bpP = fetch('database/blueprints.json?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON('database/blueprints.json') : null; })
      .then(function (j) { ((j && j.blueprints) || []).forEach(function (b) { if (b && /^bp_sol_/.test(b.id)) BPS[b.id] = b; }); }).catch(function () {});
    return Promise.all([VG.solomon && VG.solomon.load ? VG.solomon.load() : null, F.loadMats(), F.loadJobs(), bpP, VG.skillitem && VG.skillitem.load ? VG.skillitem.load().catch(function () {}) : 0])
      .then(function (a) {
        CAT = a[0]; if (!CAT || !CAT.models || !CAT.models.length) throw new Error('Chưa đọc được database/solomon-mecha.json');
        if (!item(partId(CAT.models[0].id, 'head', 1))) throw new Error('Thư viện trang bị chưa có bộ phận Prime (mở Túi đồ một lần rồi thử lại).');
        if (!S.m) { var st = ST(), w = VG.solomon.worn(st, item), best = ''; Object.keys(w).forEach(function (k) { if (!best || w[k].n > w[best].n) best = k; }); S.m = best || (CAT.models.filter(function (x) { return owned(st, x); })[0] || CAT.models[0]).id; }
        render();
      })
      .catch(function (err) { if (O) O.box.innerHTML = '<div class="f-fh"><h2>🛡 Prime Hangar</h2><span class="f-sub f-no">' + esc(err.message) + '</span><button class="f-xb" data-a="close">✕</button></div>'; });
  };
})(typeof window != 'undefined' ? window : globalThis);
