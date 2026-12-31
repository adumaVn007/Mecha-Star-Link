/* vg-skillitem.js — Skill Item (item_type SKILL) + phẩm cấp trang bị 6 bậc + tooltip kiểu TFT cho Vân Giáp.
   Định nghĩa: database/skill-items.json (120 skill). Dữ liệu người chơi (trong save vg_save_v1):
     ST.skI = { "sk:<uid>": { sid:"CMB_001", lv:1 } }   mỗi Skill Item là 1 bản thể riêng, có Level riêng.
     ST.inv["sk:<uid>"] = 1                               bản thể nằm trong túi như vật phẩm thường (chiếm 1 ô, vào túi Pet khi đầy).
   Đợt 2: nhận/xem/giữ Skill Item. Khảm/tháo/chiến đấu là đợt 3 (chưa nối). Mọi skill dùng được ở mọi cảnh giới (minRank 0).
   Phụ thuộc mềm: VG.stats (ước tính sát thương trong tooltip). Không đụng VG.skill (skill cũ). */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {}, SK = VG.skillitem = {};
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var r1 = function (v) { return String(Math.round(num(v) * 10) / 10); };

  /* ===== Cấu hình cân bằng (chủ dự án chỉnh ở đây; mọi số là BẢN NHÁP) ===== */
  /* Cấu hình mặc định — bị ghi đè bởi database/skill-items.json › meta.level (chỉnh trong EditSkillItem.html). Mọi số là BẢN NHÁP. */
  SK.CFG = { maxUp: 5, pct: 5, passiveScales: false, defaultTier: 1, upgradeItem: 'sk_essence', upgradeCost: [1, 2, 3, 4, 5], removeItem: 'sk_remover', removeCost: 1, maxLv: 6 };
  SK.lvMax = function (def) { var o = def && def.level; return 1 + Math.max(0, Math.round(num(o && o.maxUp != null ? o.maxUp : SK.CFG.maxUp))); };
  SK.TIERS = ['', 'Hoàng Giai', 'Huyền Giai', 'Địa Giai', 'Thiên Giai', 'Thánh Giai', 'Thần Giai'];   /* số Socket tối đa = số bậc (1–6) */
  SK.BR = {
    COMBAT: ['Chiến đấu', '#e0674f'], ELEMENTAL: ['Nguyên tố', '#4fb3e0'], WEAPON: ['Vũ khí', '#d9a21b'], MECHA: ['Cơ giáp', '#4fd0bd'],
    SUPPORT: ['Hỗ trợ', '#5fcf80'], SPECIAL: ['Tuyệt kỹ', '#b46aff'], PASSIVE: ['Nội tại', '#a89f8d']
  };
  var BRR = { COMBAT: 2, ELEMENTAL: 3, WEAPON: 3, MECHA: 3, SUPPORT: 3, PASSIVE: 2, SPECIAL: 4 };   /* màu viền ô theo phẩm chất túi đồ */
  var SN = {
    str: 'Sức mạnh', agi: 'Nhanh nhẹn', int: 'Trí tuệ', hp: 'HP tối đa', pAtk: 'P.ATK', pDef: 'P.DEF', speed: 'Tốc độ', acc: 'Chính xác', eva: 'Né tránh',
    mp: 'MP tối đa', mAtk: 'M.ATK', mDef: 'M.DEF', physPen: 'Xuyên giáp vật lý', armorPenRate: 'Tỷ lệ xuyên giáp', meleeAcc: 'Chính xác cận chiến',
    statusRes: 'Kháng trạng thái', physCritRate: 'Tỷ lệ chí mạng vật lý', physCritDmg: 'Sát thương chí mạng vật lý', comboDmg: 'Sát thương combo',
    overheatLoad: 'Tải nhiệt', hpRegen: 'Hồi HP', mpRegen: 'Hồi MP', physDmgRed: 'Giảm sát thương vật lý', magDmgRed: 'Giảm sát thương phép',
    shieldCap: 'Lá chắn tối đa', debuffRes: 'Kháng suy yếu', magAcc: 'Chính xác phép', magCritRate: 'Tỷ lệ chí mạng phép', magCritDmg: 'Sát thương chí mạng phép',
    projAcc: 'Chính xác đạn', energyCtl: 'Điều khiển năng lượng', critRes: 'Kháng chí mạng', statusChance: 'Tỷ lệ gây trạng thái',
    droneCtl: 'Điều khiển Drone', droneHangar: 'Sức chứa Drone', ohCap: 'Giới hạn quá nhiệt', ohThr: 'Ngưỡng quá nhiệt', bagCap: 'Tải trọng', radar: 'Radar'
  };
  var SLN = { head: 'Giáp đầu', body: 'Giáp thân', shoulder: 'Giáp vai', arm: 'Giáp tay', glove: 'Găng tay', leg: 'Giáp chân', boot: 'Giày', weapon: 'Vũ khí', backpack: 'Ba lô', wing: 'Cánh', pet: 'Pet', drone: 'Drone' };
  var WKN = { sword: 'Kiếm', bow: 'Cung', hammer: 'Búa', claw: 'Trảo' };
  var WHO = { self: 'bản thân', enemy: 'mục tiêu', enemies: 'toàn bộ địch', team: 'toàn đội', ally: 'đồng minh' };
  var STAT_KIND = { pAtk: 'p', pDef: 'p', physPen: 'p', physCritRate: 'p', physCritDmg: 'p', physDmgRed: 'p', armorPenRate: 'p', meleeAcc: 'p', mAtk: 'm', mDef: 'm', magAcc: 'm', magCritRate: 'm', magCritDmg: 'm', magDmgRed: 'm' };
  var COND = { armorBroken: 'mục tiêu hết lá chắn hoặc đang bị giảm P.DEF', actsBeforeTarget: 'bạn hành động trước mục tiêu', targetHpBelow30: 'HP mục tiêu dưới 30%', 'distinctElements>=3': 'bạn mặc đồ có từ 3 hệ nguyên tố trở lên' };

  SK.D = {}; SK.list = []; SK.BP = {}; SK.meta = { statMode: {}, mechanics: {} }; SK.EL = {}; SK.ready = false;
  var loading = null;

  /* ===== Nạp dữ liệu ===== */
  function getJSON(p) {
    if (g.__VG_DATA && g.__VG_DATA[p]) return Promise.resolve(g.__VG_DATA[p]);
    return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; });
  }
  SK.setData = function (j, el) {
    SK.D = {}; SK.list = []; SK.BP = {};
    if (j && Array.isArray(j.skills)) {
      SK.meta = Object.assign({ statMode: {}, mechanics: {}, items: {} }, j.meta || {});
      var L = SK.meta.level || {};
      SK.CFG.maxUp = Math.max(0, Math.round(num(L.maxUpgrades != null ? L.maxUpgrades : 5)));
      SK.CFG.pct = num(L.pctPerUpgrade != null ? L.pctPerUpgrade : 5);
      SK.CFG.passiveScales = !!L.passiveScales;
      SK.CFG.upgradeItem = L.upgradeItem || 'sk_essence';
      SK.CFG.upgradeCost = Array.isArray(L.upgradeCost) && L.upgradeCost.length ? L.upgradeCost.map(function (v) { return Math.max(0, Math.round(num(v))); }) : [1, 2, 3, 4, 5];
      SK.CFG.removeItem = L.removeItem || 'sk_remover'; SK.CFG.removeCost = Math.max(1, Math.round(num(L.removeCost || 1)));
      SK.CFG.defaultTier = Math.max(1, Math.min(6, Math.round(num(L.defaultTier || 1))));
      SK.CFG.maxLv = 1 + SK.CFG.maxUp;
      j.skills.forEach(function (s) { if (s && s.id) { SK.D[s.id] = s; SK.list.push(s); if (s.blueprint && s.blueprint.id) SK.BP[s.blueprint.id] = { bp: s.blueprint, sid: s.id }; } });
    }
    if (el && Array.isArray(el.elements)) { SK.EL = {}; el.elements.forEach(function (e) { if (e && e.id) SK.EL[e.id] = e; }); }
    SK.ready = SK.list.length > 0;
    return SK.ready;
  };
  SK.load = function () {
    if (loading) return loading;
    loading = Promise.all([getJSON('database/skill-items.json'), getJSON('database/elements.json'), getJSON(SK.IMG_DIR + 'manifest.json')]).then(function (a) {
      SK.setData(a[0], a[1]); SK.setImgs(a[2]); loading = null; return SK.ready;
    }).catch(function () { loading = null; return false; });
    return loading;
  };
  SK.def = function (id) { return SK.D[id] || null; };
  SK.isInst = function (id) { return typeof id === 'string' && id.indexOf('sk:') === 0; };

  /* ===== Bản thể (instance) — mỗi Skill Item có Level riêng ===== */
  var seq = 0;
  SK.newInst = function (ST, sid, lv) {
    if (!ST.skI || typeof ST.skI !== 'object' || Array.isArray(ST.skI)) ST.skI = {};
    var id; do { id = 'sk:' + Date.now().toString(36) + (++seq).toString(36) + Math.floor(Math.random() * 1296).toString(36); } while (ST.skI[id]);
    ST.skI[id] = { sid: sid, lv: Math.max(1, Math.min(SK.lvMax(SK.def(sid)), Math.round(num(lv)) || 1)) };
    return id;
  };
  SK.dropInst = function (ST, id) { if (ST && ST.skI) delete ST.skI[id]; };
  SK.inst = function (ST, id) { return ST && ST.skI && ST.skI[id] || null; };
  /* Dọn bản thể mồ côi (không còn trong túi / túi Pet). Đợt 3 sẽ thêm cả Skill đang khảm. */
  SK.gc = function (ST) {
    if (!ST || !ST.skI) return 0; var n = 0;
    Object.keys(ST.skI).forEach(function (id) {
      if (!(num(ST.inv && ST.inv[id]) > 0) && !(num(ST.petBag && ST.petBag[id]) > 0) && !SK.installedSet(ST)[id]) { delete ST.skI[id]; n++; }
    });
    return n;
  };
  /* Giải mã id → đối tượng cho túi đồ: 'sk:..' = bản thể; id skill gốc = chỉ để lấy tên (đích bản vẽ). */
  SK.rarity = function (def) { return BRR[def && def.branch] || 2; };
  SK.resolve = function (id, ST) {
    if (SK.isInst(id)) {
      var ins = SK.inst(ST, id), df = ins && SK.def(ins.sid);
      if (!df) return null;
      return { id: id, k: 's', r: SK.rarity(df), d: { id: id, sid: df.id, name: df.name, desc: df.desc, rarity: SK.rarity(df), lv: ins.lv, skill: df, itemType: 'SKILL' } };
    }
    /* Bản vẽ Skill (id = skills[].blueprint.id): vật phẩm xếp chồng trong túi, dùng ở Chợ Skill › Chế tạo */
    var bpx = SK.BP[id];
    if (bpx) { var bd = SK.def(bpx.sid), br = Math.max(1, Math.min(6, Math.round(num(bpx.bp.rarity)) || 1));
      return { id: id, k: 'm', r: br, d: { id: id, name: bpx.bp.name || ('Bản vẽ ' + (bd ? bd.name : id)), desc: 'Dùng để chế tạo Skill ' + (bd ? bd.name : '') + '. Cần nghề ' + (bpx.bp.job || '—') + ' cấp ' + (+bpx.bp.reqLv || 1) + '.', rarity: br, branch: 'skill', itemType: 'SKILLBP' } }; }
    var it = SK.meta.items && SK.meta.items[id];
    if (it) return { id: id, k: 'm', r: Math.max(1, Math.min(6, Math.round(num(it.rarity)) || 2)), d: { id: id, name: it.name, desc: it.desc, rarity: Math.max(1, Math.min(6, Math.round(num(it.rarity)) || 2)), branch: 'skill', itemType: 'SKILLMAT' } };
    var d = SK.def(id);
    return d ? { id: id, k: 'sd', r: SK.rarity(d), d: { id: id, name: d.name, desc: d.desc, rarity: SK.rarity(d), skill: d, itemType: 'SKILL' } } : null;
  };
  SK.icon = function (def) { return def && def.ic || '✨'; };
  /* ===== Icon ảnh: assets/skills/<ID>.webp — chỉ dùng khi ID có trong assets/skills/manifest.json,
     còn lại (hoặc ảnh lỗi) hiện emoji def.ic như cũ. Thêm icon = bỏ file ảnh vào thư mục + thêm ID vào manifest. ===== */
  SK.IMG_DIR = 'assets/skills/'; SK.IMG = {}; SK.IMG_V = '';
  /* Bản nhỏ 128×128 ở assets/skills/s/ cho danh sách, túi đồ, ô khảm (tạo bằng tools/make_skill_thumbs.py). Bật bằng "thumb": true trong manifest.json; thiếu ảnh nhỏ nào thì tự dùng ảnh gốc. */
  SK.THUMB = false; var seen = {};
  /* Khung theo nhánh do game tự vẽ (ảnh icon không có khung). Tắt: "frame": false trong manifest.json */
  SK.FRAME = true;
  SK.setImgs = function (m) {
    SK.IMG = {}; SK.IMG_V = m && m.v ? String(m.v).replace(/[^\w.-]/g, '') : '';
    SK.FRAME = !(m && m.frame === false); SK.THUMB = !!(m && m.thumb);
    (m && Array.isArray(m.ids) ? m.ids : []).forEach(function (id) { if (/^[A-Z]{3}(_[A-Z]{3})?_\d{3}$/.test(id)) SK.IMG[id] = 1; });
    return Object.keys(SK.IMG).length;
  };
  SK.imgSrc = function (def, small) {
    if (!def || !SK.IMG[def.id]) return '';
    SK.injectCSS();
    return SK.IMG_DIR + (small && SK.THUMB ? 's/' : '') + def.id + '.webp' + (SK.IMG_V ? '?v=' + SK.IMG_V : '');
  };
  /* ảnh nhỏ lỗi → thử ảnh gốc; ảnh gốc cũng lỗi → emoji (nằm trong alt) */
  SK.icoErr = function (im) {
    var f = im.getAttribute('data-full'); if (f) { im.removeAttribute('data-full'); im.src = f; return; }
    var p = im.parentNode; (p && p.classList.contains('sk-fr') ? p : im).replaceWith(im.alt);
  };
  SK.icoOk = function (im) { seen[im.getAttribute('src')] = 1; };
  /* HTML đã escape: <img> nếu có ảnh, không thì emoji. big = true: ảnh gốc 256×256 (bảng chi tiết, Luyện Kỹ Đài); mặc định ảnh nhỏ.
     Lần đầu chỉ tải khi cuộn tới (loading=lazy: danh sách 400 skill khỏi tải hết một lượt); ảnh đã hiện rồi thì lần sau vẽ ngay, không nháy. */
  SK.iconHtml = function (def, big) {
    var src = SK.imgSrc(def, !big), em = esc(SK.icon(def)); if (!src) return em;
    var full = SK.imgSrc(def), img = '<img class="sk-ico" alt="' + em + '" draggable="false"' + (seen[src] || big ? '' : ' loading="lazy"') + (full !== src ? ' data-full="' + esc(full) + '"' : '') +
      ' src="' + esc(src) + '" onload="VG.skillitem.icoOk(this)" onerror="VG.skillitem.icoErr(this)">';
    return SK.FRAME && def.branch ? '<span class="sk-fr" data-br="' + esc(def.branch) + '">' + img + '</span>' : img;
  };
  SK.color = function (def) { return (SK.BR[def && def.branch] || SK.BR.PASSIVE)[1]; };

  /* ===== 6 phẩm cấp trang bị (Hoàng → Thần) — số Socket tối đa = bậc ===== */
  SK.tierOf = function (d) {
    var t = Math.round(num(d && d.tier)), auto = false;
    if (!(t >= 1 && t <= 6)) { t = SK.CFG.defaultTier; auto = true; }   /* chưa gán bậc → mặc định Hoàng Giai (1 Socket); gán bậc thật trong admin.html */
    return { t: t, name: SK.TIERS[t], sockets: t, auto: auto };
  };
  SK.tierText = function (d) { var x = SK.tierOf(d); return x.name + ' · ' + x.sockets + ' Socket' + (x.auto ? ' (chưa gán bậc)' : ''); };

  /* ===== Tính số ===== */
  /* +pct% tổng hiệu ứng mỗi lần nâng cấp (Lv1 = gốc). Nội tại (passive) không tăng trừ khi bật passiveScales. */
  SK.lvMul = function (lv, def) {
    if (def && def.passive && !SK.CFG.passiveScales) return 1;
    var p = def && def.level && def.level.pct != null ? num(def.level.pct) : SK.CFG.pct;
    return 1 + p / 100 * (Math.min(SK.lvMax(def), Math.max(1, Math.round(num(lv)))) - 1);
  };
  SK.statsOf = function (ST) {
    try { if (VG.stats && VG.stats.fromState && ST && ST.p) { var s = VG.stats.fromState(ST); return s && (s.all || Object.assign({}, s.core, s.comb)) || null; } } catch (e) {}
    return null;
  };
  /* Sát thương ước tính (chưa tính phòng thủ/chí mạng/khắc chế — những phần đó do VG.stats.attack() xử lý lúc đánh) */
  SK.estimate = function (def, lv, stats) {
    var d = def && def.dmg; if (!d || !stats) return null;
    var atk = d.kind === 'mixed' ? (num(stats.pAtk) + num(stats.mAtk)) / 2 : num(stats[d.kind]);
    (d.scale || []).forEach(function (x) { atk += num(stats[x.stat]) * num(x.pct) / 100; });
    return Math.round(atk * d.mul * SK.lvMul(lv, def)) * d.hits;
  };
  var fmtN = function (n) { return Math.round(n).toLocaleString('en-US'); };

  /* ===== Diễn giải hiệu ứng (tiếng Việt, có số liệu) ===== */
  function elName(id) { var e = SK.EL[id]; return e ? (e.icon ? e.icon + ' ' : '') + e.name : String(id); }
  function sname(k) { return SN[k] || k; }
  function sc(k, inner) { var c = STAT_KIND[k]; return '<span class="' + (c === 'p' ? 'n-p' : c === 'm' ? 'n-m' : 'n-o') + '">' + inner + '</span>'; }
  function kw(t) { return '<b class="kw">' + esc(t) + '</b>'; }
  function turnsTx(t, passive) { return passive ? ' (luôn có khi đang dùng)' : (t > 0 ? ' trong ' + t + ' lượt' : ' (cho đòn này)'); }
  function modText(p, passive) {
    var mode = SK.meta.statMode[p.stat] || 'pct', v = num(p.v), sg = v >= 0 ? '+' : '−', a = Math.abs(v), unit = mode === 'flat' ? '' : '%';
    return sc(p.stat, sg + r1(a) + unit + ' ' + esc(sname(p.stat))) + ' cho ' + (WHO[p.who] || p.who) + turnsTx(num(p.turns), passive);
  }
  function opText(p, passive) {
    var m = SK.meta.mechanics || {}, n = function (id) { return m[id] ? m[id].n : id; };
    switch (p.op) {
      case 'mod': return modText(p, passive);
      case 'pierce': return 'Bỏ qua ' + sc(p.stat, r1(p.v) + '% ' + esc(sname(p.stat))) + ' của mục tiêu';
      case 'status': return 'Gây ' + kw(n(p.id)) + ' ' + p.turns + ' lượt lên ' + (WHO[p.who] || p.who) + (p.chanceBonus ? ' (+' + p.chanceBonus + '% xác suất)' : '');
      case 'heal': {
        var a = []; if (p.pctMax) a.push('<span class="n-h">' + r1(p.pctMax) + '% HP tối đa</span>');
        if (p.ofStat) a.push(sc(p.ofStat.stat, r1(p.ofStat.pct) + '% ' + esc(sname(p.ofStat.stat))));
        return 'Hồi ' + a.join(' + ') + ' cho ' + (WHO[p.who] || p.who);
      }
      case 'hot': return 'Hồi <span class="n-h">' + r1(p.pctMax) + '% HP tối đa</span> mỗi lượt cho ' + (WHO[p.who] || p.who) + ' trong ' + p.turns + ' lượt' + (p.scaleStat ? ' (theo ' + esc(sname(p.scaleStat)) + ')' : '');
      case 'restore': return 'Hồi <span class="n-o">' + r1(p.pctMax) + '% ' + (p.res === 'mp' ? 'MP' : esc(p.res)) + ' tối đa</span> cho ' + (WHO[p.who] || p.who);
      case 'drain': return 'Hút <span class="n-o">' + r1(p.pctCurrent) + '% ' + (p.res === 'mp' ? 'MP' : esc(p.res)) + ' hiện tại</span> của mục tiêu';
      case 'lifesteal': return 'Hồi HP bằng <span class="n-h">' + r1(p.v) + '%</span> sát thương gây ra';
      case 'shield': return 'Tạo lá chắn = ' + (p.ofStat || []).map(function (x) { return sc(x.stat, r1(x.pct) + '% ' + esc(sname(x.stat))); }).join(' + ') + ' cho ' + (WHO[p.who] || p.who) + ' (' + p.turns + ' lượt)';
      case 'cond': return 'Nếu ' + esc(COND[p['if']] || p['if']) + ': ' + (p.then || []).map(function (x) { return opText(x, passive); }).join('; ');
      case 'heat': return p.mode === 'set' ? 'Xả sạch <span class="n-o">Tải nhiệt</span>' : p.mode === 'flat' ? (p.v >= 0 ? 'Tăng ' : 'Giảm ') + '<span class="n-o">' + r1(Math.abs(p.v)) + ' Tải nhiệt</span>' : (p.v >= 0 ? 'Tăng ' : 'Giảm ') + '<span class="n-o">' + r1(Math.abs(p.v)) + '% Tải nhiệt' + (p.mode === 'pctCurrent' ? ' hiện tại' : '') + '</span>';
      case 'heatConvert': return 'Đổi <span class="n-o">' + p.heat + ' Tải nhiệt</span> thành <span class="n-o">' + p.toMpPctMax + '% MP tối đa</span>';
      case 'heatPerTurn': return (p.v >= 0 ? 'Tăng ' : 'Giảm ') + '<span class="n-o">' + Math.abs(p.v) + ' Tải nhiệt</span> mỗi lượt';
      case 'cleanse': return kw(n('cleanse')) + ' tối đa ' + p.n + ' Debuff của ' + (WHO[p.who] || p.who);
      case 'dispel': return kw(n('dispel')) + ' tối đa ' + p.n + ' Buff của mục tiêu';
      case 'taunt': return kw(n('taunt')) + ': địch buộc phải nhắm vào bạn trong ' + p.turns + ' lượt';
      case 'shareDamage': return kw(n('shareDamage')) + ': chịu thay <span class="n-h">' + p.pct + '%</span> sát thương cho đồng minh trong ' + p.turns + ' lượt';
      case 'revive': return kw(n('revive')) + ' với <span class="n-h">' + p.hpPct + '% HP</span> khi bị hạ gục' + (p.clearHeat ? ', xả sạch Tải nhiệt' : '') + (p.oncePerBattle ? ' (1 lần / trận)' : '');
      case 'antiHeal': return kw(n('antiHeal')) + ' lên mục tiêu trong ' + p.turns + ' lượt';
      case 'cdReduce': return kw(n('cdReduce')) + ' ' + p.n + ' lượt cho Skill đang hồi của đồng minh';
      case 'elemCopy': return kw(n('elemCopy')) + ': Vũ khí mang hệ của Giáp thân trong ' + p.turns + ' lượt';
      case 'elemPick': return kw(n('elemPick')) + ': ngẫu nhiên ' + p.n + ' hệ từ đồ đang mặc';
      case 'elemRes': return '<span class="n-o">+' + p.v + '% kháng</span> hệ của Giáp thân trong ' + p.turns + ' lượt';
      case 'elemEffBonus': return '<span class="n-o">+' + p.v + '%</span> hiệu lực khắc chế hệ của Vũ khí';
      case 'mark': return kw(n('mark')) + ' mục tiêu ' + p.turns + ' lượt: ' + (p.mods || []).map(function (x) { return sc(x.stat, '+' + r1(x.v) + '% ' + esc(sname(x.stat))); }).join(', ') + ' khi nhận sát thương';
      case 'extraTurn': return kw(n('extraTurn')) + ': hành động ngay thêm ' + p.n + ' lượt';
      case 'comboFinale': return kw(n('comboFinale')) + ': +' + (p.mulPerHit * 100) + '% hệ số mỗi hit combo trong lượt; nhân ' + p.comboDmgMul + ' hiệu lực <span class="n-o">Sát thương combo</span>';
      case 'droneSacrifice': return kw(n('droneSacrifice')) + ' ' + p.n + ' Drone';
      case 'lockDrone': return kw(n('lockDrone')) + ' Skill Drone trong ' + p.turns + ' lượt';
      case 'dmgBonus': return '<span class="n-h">+' + p.v + '%</span> sát thương';
      case 'dmgPerStatDiff': return '+' + p.pctPer + '% sát thương mỗi điểm ' + esc(sname(p.stat)) + ' chênh lệch (tối đa ' + p.cap + '%)';
      case 'dmgPerUnit': return '+' + p.pct + '% sát thương mỗi Drone mang theo';
      case 'perHitStack': return 'Mỗi hit cộng dồn ' + sc(p.stat, '+' + p.v + '% ' + esc(sname(p.stat))) + ' trong đòn';
      case 'nextAttack': return 'Đòn đánh kế tiếp: ' + (p.mods || []).map(function (x) { return sc(x.stat, '+' + r1(x.v) + '% ' + esc(sname(x.stat))); }).join(', ');
      case 'hpCost': return 'Tiêu hao <span class="n-d">' + p.pctCurrent + '% HP hiện tại</span>';
      case 'startShield': return 'Vào trận với <span class="n-o">' + p.pctOfCap + '% ' + esc(sname('shieldCap')) + '</span>';
      case 'costReduce': return 'Giảm <span class="n-o">' + p.pct + '%</span> tiêu hao ' + (p.res === 'mp' ? 'MP' : esc(p.res)) + ' của mọi Skill';
      case 'addStat': return '<span class="n-o">+' + p.v + ' ' + esc(sname(p.stat)) + '</span>';
      case 'includeDrones': return 'Tính cả sát thương từ toàn bộ Drone đang mang';
      case 'strip': return 'Xóa toàn bộ ' + (p.what === 'shield' ? 'lá chắn' : 'Buff') + ' của mục tiêu';
      default: return esc(p.op);
    }
  }
  SK.opTexts = function (def) { if (def.passive && def.newMechanic && def.effText) return [esc(def.effText)]; return (def.ops || []).map(function (p) { return opText(p, def.passive); }); };
  SK.reqText = function (def) {
    var r = def.req || [], a = [];
    if (r.element) a.push('trang bị hệ ' + elName(r.element));
    if (r.equip) a.push('mặc ' + (SLN[r.equip] || r.equip));
    if (r.heatPct) a.push('Tải nhiệt ≥ ' + r.heatPct + '%');
    return a.join(', ');
  };
  SK.slotText = function (def) {
    var s = (def.equip || []).map(function (x) { return SLN[x] || x; });
    if (def.weaponKind && (def.equip || []).indexOf('weapon') >= 0) s = s.map(function (x) { return x === 'Vũ khí' ? 'Vũ khí (' + (WKN[def.weaponKind] || def.weaponKind) + ')' : x; });
    return s.join(', ');
  };
  SK.typeText = function (def) { return def.passive ? 'Nội tại' : (def.dmg ? 'Chủ động · Tấn công' : 'Chủ động · Hỗ trợ'); };


  /* ===== Bản sao skill đã nhân hiệu ứng theo Level (dùng cho tooltip và chiến đấu) ===== */
  var r2 = function (v) { return Math.round(num(v) * 100) / 100; };
  function scaleOp(p, f) {
    var q = JSON.parse(JSON.stringify(p)), m = function (o, k) { if (o && o[k] != null && isFinite(+o[k])) o[k] = r2(o[k] * f); };
    switch (q.op) {
      case 'mod': case 'pierce': case 'dmgBonus': case 'lifesteal': case 'perHitStack': case 'elemRes': case 'elemEffBonus': m(q, 'v'); break;
      case 'status': m(q, 'chanceBonus'); break;
      case 'heal': m(q, 'pctMax'); if (q.ofStat) m(q.ofStat, 'pct'); break;
      case 'hot': case 'restore': m(q, 'pctMax'); break;
      case 'drain': m(q, 'pctCurrent'); break;
      case 'shield': (q.ofStat || []).forEach(function (x) { m(x, 'pct'); }); break;
      case 'dmgPerStatDiff': m(q, 'pctPer'); break;
      case 'dmgPerUnit': m(q, 'pct'); break;
      case 'nextAttack': case 'mark': (q.mods || []).forEach(function (x) { m(x, 'v'); }); break;
      case 'heat': if (q.mode !== 'set') m(q, 'v'); break;
      case 'heatConvert': m(q, 'toMpPctMax'); break;
      case 'shareDamage': m(q, 'pct'); break;
      case 'revive': m(q, 'hpPct'); if (q.hpPct > 100) q.hpPct = 100; break;
      case 'startShield': m(q, 'pctOfCap'); break;
      case 'costReduce': m(q, 'pct'); break;
      case 'cond': q.then = (q.then || []).map(function (x) { return scaleOp(x, f); }); break;
    }
    return q;
  }
  SK.scaled = function (def, lv) {
    if (!def) return def;
    var f = SK.lvMul(lv, def), q = JSON.parse(JSON.stringify(def));
    q.lv = Math.max(1, Math.min(SK.lvMax(def), Math.round(num(lv)) || 1));
    if (f === 1) return q;
    if (q.dmg) q.dmg.mul = r2(q.dmg.mul * f);
    q.ops = (q.ops || []).map(function (p) { return scaleOp(p, f); });
    return q;
  };

  /* ===== Socket / khảm / tháo / nâng cấp =====
     ST.sock = { "<id trang bị>": [ "sk:…" | null, … ] }   Skill đã khảm gắn với món trang bị (theo ID trang bị), KHÔNG tự chuyển sang món khác.
     Số Socket tối đa = phẩm cấp Giai (1–6); trang bị có thể khai báo equips[].sockets (≤ tối đa) để mở ít hơn. */
  var eqLook = function () { return null; };
  SK.setEquipLookup = function (fn) { eqLook = fn || eqLook; };
  SK.eqDef = function (id) { return eqLook(id); };
  var WEAPON_BAN = { hp: 1, mp: 1, droneHangar: 1, droneCtl: 1, bagCap: 1 };   /* spec §5.1: Vũ khí không khảm skill tăng HP/MP tối đa hoặc tải trọng Drone */
  var BACKPACK_SLOTS = { wing: 1, pet: 1, drone: 1 };
  SK.socketsOf = function (ST, eqDef) {
    var t = SK.tierOf(eqDef), open = eqDef && eqDef.sockets != null && eqDef.sockets !== '' ? Math.max(0, Math.min(t.sockets, Math.round(num(eqDef.sockets)))) : t.sockets;
    var arr = (ST && ST.sock && ST.sock[eqDef && eqDef.id]) || [], list = [];
    for (var i = 0; i < t.sockets; i++) list.push(i < open ? (arr[i] || null) : 'locked');
    return { max: t.sockets, open: open, list: list, tier: t };
  };
  function effStats(def) {
    var o = {}, walk = function (ops) { (ops || []).forEach(function (p) {
      if (p.stat) o[p.stat] = 1; if (p.ofStat) [].concat(p.ofStat).forEach(function (x) { if (x && x.stat) o[x.stat] = 1; });
      if (p.op === 'cond') walk(p.then); if (p.mods) walk(p.mods); }); };
    walk(def.ops); return o;
  }
  /* Kiểm tra tương thích Skill ↔ trang bị: slot, loại vũ khí, và nhóm hiệu ứng bị cấm theo spec. */
  SK.compat = function (def, eqDef) {
    if (!def || !eqDef) return { ok: false, msg: 'Thiếu dữ liệu skill hoặc trang bị.' };
    var slot = eqDef.slot;
    if ((def.equip || []).indexOf(slot) < 0) return { ok: false, msg: 'Skill này không khảm được vào ' + (SLN[slot] || slot) + ' (chỉ: ' + SK.slotText(def) + ').' };
    if (slot === 'weapon' && def.weaponKind && String(eqDef.weaponKind || '') !== def.weaponKind) return { ok: false, msg: 'Skill chỉ dùng cho vũ khí loại ' + (WKN[def.weaponKind] || def.weaponKind) + '.' };
    if (slot === 'weapon') { var es = effStats(def), bad = Object.keys(es).filter(function (k) { return WEAPON_BAN[k]; }); if (bad.length) return { ok: false, msg: 'Vũ khí không khảm được skill tăng ' + sname(bad[0]) + '.' }; }
    return { ok: true };
  };
  SK.installedSet = function (ST) {
    var o = {}; Object.keys((ST && ST.sock) || {}).forEach(function (e) { (ST.sock[e] || []).forEach(function (i) { if (i) o[i] = e; }); }); return o;
  };
  SK.ownsEquip = function (ST, id) {
    if (num(ST.inv && ST.inv[id]) > 0 || num(ST.petBag && ST.petBag[id]) > 0) return true;
    return Object.keys(ST.eq || {}).some(function (s) { return ST.eq[s] === id; });
  };
  SK.install = function (ST, eqId, iid, idx) {
    var ins = SK.inst(ST, iid), def = ins && SK.def(ins.sid), eq = SK.eqDef(eqId);
    if (!ins || !def) return { ok: false, msg: 'Không tìm thấy Skill Item.' };
    if (!eq) return { ok: false, msg: 'Không tìm thấy trang bị trong database.' };
    if (!SK.ownsEquip(ST, eqId)) return { ok: false, msg: 'Bạn không sở hữu trang bị này.' };
    if (!(num(ST.inv && ST.inv[iid]) > 0)) return { ok: false, msg: 'Skill phải nằm trong túi chính (không phải đang khảm hoặc ở túi Pet).' };
    if (SK.installedSet(ST)[iid]) return { ok: false, msg: 'Skill này đang khảm ở nơi khác.' };
    var c = SK.compat(def, eq); if (!c.ok) return c;
    var so = SK.socketsOf(ST, eq), arr = (ST.sock = ST.sock || {})[eqId] = (ST.sock[eqId] || []).slice(0, so.max);
    while (arr.length < so.max) arr.push(null);
    var dup = arr.some(function (x) { var i2 = x && SK.inst(ST, x); return i2 && i2.sid === ins.sid; });
    if (dup) return { ok: false, msg: 'Trang bị này đã khảm skill ' + def.name + '.' };
    var at = idx != null ? idx : arr.findIndex(function (x, i) { return !x && i < so.open; });
    if (at < 0 || at >= so.open) return { ok: false, msg: so.open ? 'Hết Socket trống (' + so.open + '/' + so.max + ').' : 'Trang bị chưa mở Socket nào.' };
    if (arr[at]) return { ok: false, msg: 'Socket này đã có skill.' };
    arr[at] = iid; delete ST.inv[iid];
    return { ok: true, msg: 'Đã khảm ' + def.name + ' vào ' + eq.name + ' (Socket ' + (at + 1) + ').', idx: at };
  };
  /* Tháo: tiêu hao vật phẩm tháo khảm; chỉ trừ khi tháo thành công. Skill giữ nguyên Level. bag = VG.bag (kiểm tra túi còn chỗ). */
  SK.uninstall = function (ST, eqId, idx, bag) {
    var arr = ST.sock && ST.sock[eqId], iid = arr && arr[idx], ins = iid && SK.inst(ST, iid);
    if (!iid || !ins) return { ok: false, msg: 'Socket trống.' };
    var rm = SK.CFG.removeItem, need = SK.CFG.removeCost;
    if (num(ST.inv && ST.inv[rm]) < need) return { ok: false, msg: 'Cần ' + need + ' ' + ((SK.meta.items[rm] || {}).name || 'vật phẩm tháo khảm') + ' để tháo skill.' };
    if (bag && bag.used(ST) >= bag.CAP) return { ok: false, msg: 'Túi đầy, không còn chỗ nhận Skill sau khi tháo.' };
    arr[idx] = null; ST.inv[iid] = 1;
    ST.inv[rm] = num(ST.inv[rm]) - need; if (ST.inv[rm] <= 0) delete ST.inv[rm];
    var d = SK.def(ins.sid);
    return { ok: true, msg: 'Đã tháo ' + (d ? d.name : 'skill') + ' (giữ Lv ' + ins.lv + ').' };
  };
  SK.upgradeCost = function (ST, iid) {
    var ins = SK.inst(ST, iid), d = ins && SK.def(ins.sid); if (!d) return null;
    if (d.passive && !SK.CFG.passiveScales) return { max: true, passive: true };
    if (ins.lv >= SK.lvMax(d)) return { max: true };
    var c = SK.CFG.upgradeCost; return { item: SK.CFG.upgradeItem, n: c[Math.min(c.length - 1, ins.lv - 1)] };
  };
  /* Nâng cấp bằng vật phẩm (không dùng EXP). Skill đang khảm vẫn nâng được (vật phẩm lấy từ túi chính). */
  SK.upgrade = function (ST, iid) {
    var ins = SK.inst(ST, iid), d = ins && SK.def(ins.sid); if (!d) return { ok: false, msg: 'Không tìm thấy Skill Item.' };
    var c = SK.upgradeCost(ST, iid);
    if (c.passive) return { ok: false, msg: 'Nội tại không nâng cấp được.' };
    if (c.max) return { ok: false, msg: 'Skill đã đạt cấp tối đa.' };
    var nm = (SK.meta.items[c.item] || {}).name || c.item;
    if (num(ST.inv && ST.inv[c.item]) < c.n) return { ok: false, msg: 'Cần ' + c.n + ' ' + nm + ' (có ' + num(ST.inv && ST.inv[c.item]) + ').' };
    ST.inv[c.item] = num(ST.inv[c.item]) - c.n; if (ST.inv[c.item] <= 0) delete ST.inv[c.item];
    ins.lv++;
    return { ok: true, msg: d.name + ' lên Lv ' + ins.lv + ' (+' + SK.CFG.pct + '% hiệu ứng).' };
  };
  /* Skill đang HOẠT ĐỘNG: khảm trên trang bị ĐANG MẶC, còn tương thích; Wing/Pet/Drone cần Ba lô. Mỗi mục: {iid,sid,lv,slot,eqid,def}. */
  SK.collectActive = function (ST) {
    var out = [], eq = (ST && ST.eq) || {};
    Object.keys(eq).forEach(function (slot) {
      if (BACKPACK_SLOTS[slot] && !eq.backpack) return;
      var ed = SK.eqDef(eq[slot]); if (!ed) return; var arr = (ST.sock && ST.sock[ed.id]) || [], so = SK.socketsOf(ST, ed);
      arr.slice(0, so.open).forEach(function (iid) {
        var ins = iid && SK.inst(ST, iid), d = ins && SK.def(ins.sid); if (!d || !SK.compat(d, ed).ok) return;
        out.push({ iid: iid, sid: d.id, lv: ins.lv, slot: slot, eqid: ed.id, def: d });
      });
    });
    return out;
  };

  /* ===== Tooltip kiểu TFT ===== */
  SK.CSS = '.sktip{--bc:#c9a24a;width:100%;box-sizing:border-box;background:#0d1a21;border:1px solid #3d3a2c;border-top:2px solid var(--bc);color:#e9e3d0;font:14px/1.5 system-ui,-apple-system,sans-serif;border-radius:3px;box-shadow:0 6px 22px #000b;overflow:hidden;text-align:left}' +
    '.sktip *{box-sizing:border-box}.sktip-hd{display:flex;align-items:stretch;gap:0;background:linear-gradient(90deg,#1b2d36,#12222a)}' +
    '.sktip-ic{flex:0 0 72px;min-height:72px;display:flex;align-items:center;justify-content:center;font-size:38px;background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--bc) 55%,#fff) 0,var(--bc) 38%,#101a20 100%);border-right:1px solid #0008;text-shadow:0 2px 6px #000a}' +
'.sk-fr{--shp:inset(0 round 22%);display:block;position:relative;width:100%;height:100%;aspect-ratio:1;margin:auto;clip-path:var(--shp);background:linear-gradient(155deg,#f3dc9c 0%,#b8904f 38%,#6e5230 62%,#d9b878 100%)}' +
    '.sk-fr>.sk-ico{position:absolute!important;inset:8%!important;width:84%!important;height:84%!important;max-width:none!important;object-fit:cover!important;clip-path:var(--shp);border-radius:0!important;background:#0b0f15}' +
    '.sk-fr[data-br=COMBAT]{--shp:polygon(17% 0,83% 0,100% 17%,100% 83%,83% 100%,17% 100%,0 83%,0 17%)}' +
    '.sk-fr[data-br=WEAPON]{--shp:polygon(4% 0,96% 0,96% 58%,50% 100%,4% 58%)}' +
    '.sk-fr[data-br=ELEMENTAL]{--shp:circle(50% at 50% 50%)}' +
    '.sk-fr[data-br=MECHA]{--shp:polygon(50% 0,94% 25%,94% 75%,50% 100%,6% 75%,6% 25%)}' +
    '.sk-fr[data-br=SUPPORT]{--shp:polygon(50% 0,100% 50%,50% 100%,0 50%)}' +
    '.sk-fr[data-br=SPECIAL]{--shp:polygon(50% 0,61% 23%,85% 15%,77% 39%,100% 50%,77% 61%,85% 85%,61% 77%,50% 100%,39% 77%,15% 85%,23% 61%,0 50%,23% 39%,15% 15%,39% 23%)}' +
    '.sk-fr[data-br=SUPPORT]>.sk-ico,.sk-fr[data-br=SPECIAL]>.sk-ico{inset:11%!important;width:78%!important;height:78%!important}' +
    '#vgb .c .sk-fr,#vgb .insp-th .sk-fr{width:88%;height:88%}#vgb .vgb-ghost .sk-fr{width:36px;height:36px}' +
    '.mk-root .sk-fr{display:inline-block;width:1.6em;height:1.6em;vertical-align:middle}.mk-root .mk-detail-art .sk-fr{width:2.2em;height:2.2em}' +
    '.sk-ic img[src*="assets/skills/"]{image-rendering:auto;object-fit:cover;border-radius:6px}' +
    '.sk-ico{display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit;-webkit-user-drag:none;user-select:none}.sk-sock .ss .sk-ico{border-radius:7px}.mk-root .sk-ico{display:inline-block;width:1.5em;height:1.5em;border-radius:8px;vertical-align:middle}.mk-root .mk-detail-art .sk-ico{width:2.1em;height:2.1em;border-radius:12px}' +
    '.sktip-ic img{width:100%;height:100%;object-fit:cover}.sktip-ti{flex:1;min-width:0;padding:8px 12px;display:flex;flex-direction:column;justify-content:center}' +
    '.sktip-ti b{font-size:19px;font-weight:700;color:#f6ecd0;line-height:1.2}.sktip-ti small{font-size:12px;color:#9fb0b3;letter-spacing:.2px;margin-top:2px}' +
    '.sktip-lv{align-self:center;margin-right:46px;padding:2px 9px;border-radius:10px;border:1px solid var(--bc);color:#fff;font:700 12px system-ui;background:#0007;white-space:nowrap}' +
    '.sktip-bd{padding:11px 14px 10px}.sktip-tx{margin:0 0 6px}.sktip-tx:last-child{margin-bottom:0}.sktip-ln{display:block;margin-top:3px}' +
    '.sktip-nt{margin:8px 0 0;color:#8f9ea1;font-style:italic;font-size:13px}.sktip-nt b{color:#b9c6c8;font-style:normal}' +
    '.sktip-st{margin:0;padding:9px 14px 11px;border-top:1px solid #3a4a50;display:grid;gap:3px}.sktip-st>div{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 12px}' +
    '.sktip-st>div>span:first-child{color:#e9e3d0}.sktip-st .vals{color:#6f7f83;white-space:nowrap;font-variant-numeric:tabular-nums}.sktip-st .vals b{color:#fff}' +
    '.sktip .n-p{color:#ff9d4d;font-weight:700}.sktip .n-m{color:#2fd0ff;font-weight:700}.sktip .n-o{color:#ffd96a;font-weight:700}.sktip .n-h{color:#6fe08e;font-weight:700}.sktip .n-d{color:#ff7a68;font-weight:700}' +
    '.sktip .kw{color:#d6e86a;font-weight:700}.sktip .rq{color:#ffb86a}.sktip .est{color:#9fb0b3;font-size:12px}' +
    '.sk-sock{margin:10px 0 6px;padding:8px 10px;border:1px solid #5a4a2a;border-radius:8px;background:#0d1a21;color:#e9e3d0;font:13px/1.4 system-ui}.sk-sock-h{font-weight:700;color:#ffd96a;margin-bottom:6px;font-size:13px}.sk-sock-g{display:flex;flex-wrap:wrap;gap:8px}' +
    '.sk-sock .ss{position:relative;width:48px;height:48px;border-radius:9px;border:2px dashed #6f7f83;background:#16262e;color:#9fb0b3;font-size:22px;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}.sk-sock .ss.lk{cursor:default;opacity:.45;border-style:solid}' +
    '.sk-sock .ss.on{border:2px solid var(--bc,#c9a24a);background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--bc,#c9a24a) 45%,#fff),var(--bc,#c9a24a) 60%,#101a20);color:#fff}.sk-sock .ss i{position:absolute;right:2px;bottom:1px;font:700 10px system-ui;font-style:normal;text-shadow:0 0 3px #000}' +
    '.sk-note{font:12px/1.4 system-ui;color:#9fb0b3;margin-top:6px}.sk-pick h4{margin:0 0 8px;font-size:15px;color:#ffd96a}.sk-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;min-height:52px;margin-bottom:6px;padding:6px 10px;border-radius:9px;border:1px solid #6d5b3d;background:linear-gradient(#2a4047,#18292f);color:#f3e7c9;font:14px system-ui;cursor:pointer}.sk-row:disabled{opacity:.45}.sk-row small{display:block;color:#9fb0b3;font-size:11px}.sk-ri{flex:0 0 38px;height:38px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:20px;background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--bc,#c9a24a) 45%,#fff),var(--bc,#c9a24a) 60%,#101a20)}';
  function mxLv(def) { return def && def.passive && !SK.CFG.passiveScales ? 1 : SK.lvMax(def); }
  var cssDone = false;
  SK.injectCSS = function () {
    if (cssDone || typeof document === 'undefined') return; cssDone = true;
    var s = document.createElement('style'); s.id = 'vgsk-css'; s.textContent = SK.CSS; document.head.appendChild(s);
  };
  /* tipHtml(def, lv, {stats}) → HTML tooltip. stats = VG.stats.fromState(ST).all (tùy chọn, để hiện số sát thương ước tính). */
  SK.tipHtml = function (def, lv, o) {
    if (!def) return '<div class="sktip"><div class="sktip-bd">Không có dữ liệu skill.</div></div>';
    SK.injectCSS(); o = o || {}; lv = Math.max(1, Math.min(SK.lvMax(def), Math.round(num(lv)) || 1));
    var sd = SK.scaled(def, lv);
    var br = SK.BR[def.branch] || SK.BR.PASSIVE, d = def.dmg, st = o.stats || null, h = '', ln = [];
    var sk = d ? (d.kind === 'mixed' ? ['n-o', 'P.ATK + M.ATK'] : d.kind === 'mAtk' ? ['n-m', 'M.ATK'] : ['n-p', 'P.ATK']) : null;
    if (d) {
      var pct = Math.round(d.mul * SK.lvMul(lv, def) * 100), ex = (d.scale || []).map(function (x) { return ' + ' + r1(x.pct) + '% ' + esc(sname(x.stat)); }).join('');
      var est = SK.estimate(def, lv, st);
      ln.push('Tấn công ' + (d.aoe ? '<b class="kw">toàn bộ địch</b>' : 'mục tiêu') + ', gây <span class="' + sk[0] + '">' + pct + '% ' + sk[1] + ex + '</span> sát thương' +
        (d.hits > 1 ? ' × <b class="n-o">' + d.hits + '</b> đòn' : '') + (est ? ' (<span class="' + sk[0] + '">≈' + fmtN(est) + '</span>)' : '') + '.');
    }
    SK.opTexts(sd).forEach(function (t) { ln.push(t + '.'); });
    var rq = SK.reqText(def); if (rq) ln.push('<span class="rq">Yêu cầu: ' + esc(rq) + '.</span>');
    h += '<div class="sktip" style="--bc:' + br[1] + '"><div class="sktip-hd"><div class="sktip-ic">' + (def.img && /^data:image\//.test(def.img) ? '<img alt="" src="' + esc(def.img) + '">' : SK.iconHtml(def)) + '</div>' +
      '<div class="sktip-ti"><b>' + esc(def.name) + '</b><small>' + esc(br[0]) + ' · ' + esc(SK.typeText(def)) + '</small></div><div class="sktip-lv">Lv ' + lv + (mxLv(def) > 1 ? '/' + mxLv(def) : '') + '</div></div>' +
      '<div class="sktip-bd"><p class="sktip-tx">' + ln.map(function (t) { return '<span class="sktip-ln">' + t + '</span>'; }).join('') + '</p>';
    /* ghi chú nghiêng: mô tả + luật cơ chế mới */
    var notes = []; if (def.desc) notes.push(esc(def.desc));
    (def.mech || []).filter(function (k) { return SK.meta.mechanics[k] && SK.meta.mechanics[k].rule && ['pierce', 'cond'].indexOf(k) < 0; }).slice(0, 2).forEach(function (k) {
      notes.push('<b>' + esc(SK.meta.mechanics[k].n) + '</b>: ' + esc(SK.meta.mechanics[k].rule));
    });
    if (notes.length) h += notes.map(function (t) { return '<p class="sktip-nt">' + t + '</p>'; }).join('');
    h += '</div><div class="sktip-st">';
    var row = function (a, b) { return '<div><span>' + a + '</span><span class="vals">' + b + '</span></div>'; };
    var cur = function (arr, i) { return arr.map(function (x, k) { return k === i ? '<b>' + x + '</b>' : x; }).join(' / '); };
    var mx = SK.lvMax(def), L = mx <= 1 || SK.lvMul(mx, def) === 1 ? [lv] : [1, Math.ceil((1 + mx) / 2), mx].filter(function (x, i, a) { return a.indexOf(x) === i; }), ci = L.indexOf(lv); if (ci < 0) { L.push(lv); L.sort(function (a, b) { return a - b; }); ci = L.indexOf(lv); }
    if (d) {
      var big = st ? L.map(function (x) { return fmtN(SK.estimate(def, x, st)); }) : L.map(function (x) { return Math.round(d.mul * SK.lvMul(x, def) * 100) + '%'; });
      var now = st ? '<span class="' + sk[0] + '">' + fmtN(SK.estimate(def, lv, st)) + '</span> <span class="est">(' + sk[1] + ')</span>' : '<span class="' + sk[0] + '">' + Math.round(d.mul * SK.lvMul(lv, def) * 100) + '% ' + sk[1] + '</span>';
      h += row('Sát thương: ' + now, L.length > 1 ? '[ ' + cur(big, ci) + ' ]' : '');
      if (d.hits > 1) h += row('Số đòn:', d.hits);
    } else h += row('Sát thương:', 'Không gây sát thương trực tiếp');
    if (!def.passive) {
      h += row('Tiêu hao:', '<span style="color:#e9e3d0">NL ' + def.cost.en + ' · HL ' + def.cost.so + '</span>');
      h += row('Hồi chiêu:', def.cd ? def.cd + ' lượt' : 'Không');
    }
    h += row('Khảm vào:', '<span style="color:#e9e3d0">' + esc(SK.slotText(def)) + '</span>');
    h += '</div></div>';
    return h;
  };
})(typeof window != 'undefined' ? window : globalThis);
