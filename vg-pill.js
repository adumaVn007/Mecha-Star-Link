/* vg-pill.js — Đan dược cho Vân Giáp. Định nghĩa: database/pills.json (items[] + craft{} + combat{}), sửa bằng AdminEditPill.html.
   Trạng thái người chơi nằm trong save: ST.pill = { used:{<id>:số viên đã dùng}, buff:[{id,name,battles,fx:[{stat,pct}],el:[…]}] }.
   Loại (type): exp +% EXP lên cấp · stat tăng chỉ số vĩnh viễn (giới hạn lim) · bat buff chiến đấu theo số trận · brk Tiên Đan đột phá bình cảnh (vg-core.js GM.gate: 6 loại Hoàng → Thần Quang)
   · nano/cell/tonic: hồi HP%/năng lượng/hồn lực — do vg-bag.js và battle.html xử lý sẵn. */
(function (g) {
  var VG = g.VG = g.VG || {}, P = VG.pill = { DB: null, items: [], by: {} };
  var DEF = { craft: { baseByTier: { 1: 85, 2: 75, 3: 65, 4: 55, 5: 45, 6: 35 }, perLv: 6, min: 5, max: 95, failExpPct: 50 }, combat: { maxActive: 2 } };
  var KIND = { exp: 1, stat: 1, bat: 1, brk: 1 };
  var SN = { max: 'HP', atk: 'Công kích', spd: 'Tốc độ', enMax: 'Năng lượng tối đa', soulMax: 'Hồn lực tối đa', shMax: 'Giáp' };
  var BN = { atk: 'Công kích', spd: 'Tốc độ', dmgRed: 'Giảm sát thương' };
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };

  P.set = function (j) {
    P.DB = j && Array.isArray(j.items) ? j : null; P.items = P.DB ? P.DB.items.filter(function (x) { return x && x.id; }) : []; P.by = {};
    P.items.forEach(function (x) { P.by[x.id] = x; });
  };
  P.load = function () {
    var get = function (p) { return fetch(p, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; }); };
    return get('database/pills.json').then(function (j) { P.set(j); return P.DB; });
  };
  P.cfg = function () { var d = P.DB || {}; return { craft: Object.assign({}, DEF.craft, d.craft || {}), combat: Object.assign({}, DEF.combat, d.combat || {}) }; };
  P.isPillId = function (id) { return !!P.by[id]; };
  P.handles = function (d) { return !!(d && KIND[d.type]); };
  P.ensure = function (ST) { var p = ST.pill = (ST.pill && typeof ST.pill === 'object') ? ST.pill : {}; p.used = p.used || {}; p.buff = Array.isArray(p.buff) ? p.buff : []; return p; };

  /* Mô tả hiệu ứng (hiển thị trong túi đồ) */
  P.label = function (d) {
    if (d.type === 'exp') return '+' + num(d.val) + '% EXP lên cảnh giới kế';
    if (d.type === 'brk') return P.brkText(d);
    if (d.type === 'stat') return Object.keys(d.stats || {}).map(function (k) { return (SN[k] || k) + ' +' + d.stats[k]; }).join(', ') + ' (vĩnh viễn, tối đa ' + (d.lim | 0 || 1) + ' viên)';
    if (d.type === 'bat') return (d.buff || []).map(function (b) { return (BN[b.stat] || b.stat) + ' +' + b.pct + '%'; }).join(', ') + ' · ' + (d.battles | 0 || 1) + ' trận';
    return '';
  };

  /* Tiên Đan đột phá: mô tả mốc dùng được (theo GM.BRK trong vg-core.js) */
  P.brkText = function (d) {
    var GM = VG.game, k = ''; if (!GM || !GM.BRK) return 'Đột phá bình cảnh';
    Object.keys(GM.BRK).forEach(function (x) { if (GM.BRK[x] === d.id) k = x; });
    if (!k) return 'Đột phá bình cảnh';
    var lvs = []; for (var i = 0; i < GM.MAXR; i++) if (GM.gateKey(i) === k) lvs.push(i);
    if (!lvs.length) return 'Đột phá bình cảnh';
    if (lvs.length === 1) return 'Đột phá ' + GM.rankName(lvs[0]) + ' → ' + GM.rankName(lvs[0] + 1);
    return 'Đột phá mỗi tầng ' + GM.rankName(lvs[0]).replace(/ Tầng \d+.*$/, '') + ' lên tầng kế (' + lvs.length + ' lần)';
  };
  P.nextGate = function (lv) { var GM = VG.game; for (var i = Math.max(0, lv | 0); i < GM.MAXR; i++) if (GM.gate(i)) return i; return -1; };
  /* Dùng đan ngoài bản đồ. Trả {ok, msg, used}. used = số viên bị trừ khỏi túi. Không trừ khi ok=false. */
  P.use = function (ST, d, n) {
    var p = ST.p, S = P.ensure(ST), GM = VG.game, id = d.id;
    n = Math.max(1, Math.floor(num(n) || 1));
    var min = d.minLv | 0; if (min && p.lv < min) return { ok: false, msg: 'Cần cảnh giới ' + GM.rankName(min) + ' trở lên để dùng ' + d.name + '.' };
    if (d.type === 'brk') {
      if (p.lv >= GM.MAXR) return { ok: false, msg: 'Đã đạt cảnh giới tối cao.' };
      var gk = GM.gate ? GM.gate(p.lv) : '', ng = P.nextGate(p.lv);
      if (!gk) return { ok: false, msg: 'Chưa tới bình cảnh: lên ' + GM.rankName(p.lv + 1) + ' tự động khi đủ kinh nghiệm.' + (ng >= 0 ? ' Bình cảnh kế ở ' + GM.rankName(ng) + ', cần ' + ((P.by[GM.gate(ng)] || {}).name || 'Tiên Đan') + '.' : '') + ' (Không bị trừ.)' };
      if (gk !== id) return { ok: false, msg: 'Bình cảnh ' + GM.rankName(p.lv) + ' → ' + GM.rankName(p.lv + 1) + ' cần ' + ((P.by[gk] || {}).name || gk) + ', không phải ' + d.name + '. (Không bị trừ.)' };
      var nd = GM.need(p.lv);
      if (num(p.xp) < nd) return { ok: false, msg: 'Kinh nghiệm chưa đầy (' + GM.fmt(p.xp) + ' / ' + GM.fmt(nd) + '). Tu luyện tới khi đầy thanh EXP rồi mới đột phá. (Không bị trừ.)' };
      p.xp = Math.max(0, num(p.xp) - nd); p.lv++;
      if (VG.stats) { VG.stats.rankUp(p); VG.stats.sync(ST); p.hp = p.max; p.en = p.enMax; }
      if (VG.quest && VG.quest.levelUp) VG.quest.levelUp(ST);
      if (p.lv >= GM.MAXR) p.xp = 0;
      return { ok: true, used: 1, msg: 'ĐỘT PHÁ THÀNH CÔNG: ' + GM.rankName(p.lv) + '!' + (VG.stats ? ' +' + VG.stats.CFG.pointsPerRank + ' điểm tiềm năng (mở bảng Nhân vật để cộng).' : '') };
    }
    if (d.type === 'exp' && GM.atGate && GM.atGate(p)) return { ok: false, msg: 'Đang ở bình cảnh, kinh nghiệm đã đầy: dùng ' + ((P.by[GM.gate(p.lv)] || {}).name || 'Tiên Đan') + ' để đột phá trước. (Không bị trừ.)' };
    if (d.type === 'exp') {
      if (p.lv >= GM.MAXR) return { ok: false, msg: 'Đã đạt cảnh giới tối cao, không cần thêm kinh nghiệm.' };
      var tot = 0, c = 0, lv0 = p.lv;
      for (; c < n && p.lv < GM.MAXR && !(GM.atGate && GM.atGate(p)); c++) { var gain = Math.max(1, Math.round(GM.need(p.lv) * num(d.val) / 100)); p.xp += gain; tot += gain; if (VG.quest && VG.quest.levelUp) VG.quest.levelUp(ST); }
      return { ok: true, used: c, msg: 'Đã dùng ' + d.name + (c > 1 ? ' ×' + c : '') + ': +' + tot + ' KN' + (p.lv > lv0 ? ' · Lên cảnh giới ' + GM.rankName(p.lv) + '!' : '') };
    }
    if (d.type === 'stat') {
      var lim = d.lim | 0 || 1, have = S.used[id] | 0;
      if (have >= lim) return { ok: false, msg: d.name + ' đã dùng tối đa (' + lim + ' viên), không còn tác dụng.' };
      var k = Math.min(n, lim - have), st = d.stats || {};
      for (var key in st) {
        var v = num(st[key]) * k; if (!v) continue;
        if (VG.stats) { /* chỉ số mới: đan vĩnh viễn cộng phẳng vào p.bonus; soulMax (Hồn lực) đã bị thay bằng hệ Overheat nên không còn tác dụng */
          var FK = { max: 'hp', atk: 'pAtk', spd: 'speed', enMax: 'mp', shMax: 'shield' }[key]; if (!FK) continue;
          p.bonus = p.bonus || {}; p.bonus[FK] = (p.bonus[FK] || 0) + v; VG.stats.sync(ST); if (key === 'max') p.hp = Math.min(p.max, p.hp + v); else if (key === 'enMax') p.en = Math.min(p.enMax, p.en + v); continue;
        }
        p[key] = (p[key] || 0) + v;
        if (key === 'max') p.hp = Math.min(p.max, p.hp + v); else if (key === 'enMax') p.en = Math.min(p.enMax, p.en + v); else if (key === 'soulMax') p.soul = Math.min(p.soulMax, p.soul + v);
      }
      S.used[id] = have + k;
      return { ok: true, used: k, msg: 'Đã dùng ' + d.name + (k > 1 ? ' ×' + k : '') + ': ' + P.label(d).replace(/ \(vĩnh viễn.*$/, '') + ' (' + S.used[id] + '/' + lim + ').' };
    }
    if (d.type === 'bat') {
      var mx = Math.max(1, P.cfg().combat.maxActive | 0), b = S.buff.filter(function (x) { return x.id !== id; });
      var ent = { id: id, name: d.name, battles: Math.max(1, d.battles | 0 || 1), fx: (d.buff || []).map(function (x) { return { stat: x.stat, pct: num(x.pct) }; }), el: d.el || [] };
      b.push(ent); var dropped = null; while (b.length > mx) dropped = b.shift();
      S.buff = b;
      return { ok: true, used: 1, msg: 'Đã dùng ' + d.name + ': ' + P.label(d) + '.' + (dropped ? ' (' + dropped.name + ' hết tác dụng do vượt ' + mx + ' đan chiến đấu cùng lúc.)' : '') };
    }
    return { ok: false, msg: 'Loại đan này chưa được hỗ trợ.' };
  };

  /* Chế tạo: tỉ lệ thành công tăng theo cấp nghề so với cấp yêu cầu của bản vẽ. Trả 0..1.
     Công thức: base(tier) + perLv × (cấp nghề − cấp yêu cầu), kẹp [min,max]. Đan có thể ghi đè: rate0, perLv. */
  P.rate = function (bp, jobLv) {
    var it = P.by[bp && bp.target]; if (!it) return 1;
    var c = P.cfg().craft, base = it.rate0 != null && it.rate0 !== '' ? num(it.rate0) : num(c.baseByTier[it.tier] != null ? c.baseByTier[it.tier] : 50),
      per = it.perLv != null && it.perLv !== '' ? num(it.perLv) : num(c.perLv), r = base + per * Math.max(0, jobLv - (+bp.reqLv || 1));
    return Math.max(num(c.min), Math.min(num(c.max), r)) / 100;
  };
  P.failExpPct = function (bp) { var it = P.by[bp && bp.target], c = P.cfg().craft; return Math.max(0, Math.min(100, num(it && it.failExpPct != null && it.failExpPct !== '' ? it.failExpPct : c.failExpPct))); };

  /* Buff chiến đấu còn hiệu lực → danh sách buff cho battle.html (stat: atk|spd|dmgRed) */
  P.battleBuffs = function (SV) {
    var out = []; ((SV.pill && SV.pill.buff) || []).forEach(function (b) { if (b.battles > 0) (b.fx || []).forEach(function (x) { out.push({ id: 'pill_' + b.id + '_' + x.stat, name: b.name, stat: x.stat, pct: num(x.pct) }); }); });
    return out;
  };
  /* Gọi khi kết thúc một trận thật: trừ 1 trận của mọi đan chiến đấu */
  P.afterBattle = function (SV) {
    if (!SV.pill || !Array.isArray(SV.pill.buff)) return; SV.pill.buff = SV.pill.buff.map(function (b) { b.battles--; return b; }).filter(function (b) { return b.battles > 0; });
  };
})(typeof window != 'undefined' ? window : globalThis);
