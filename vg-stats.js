/* vg-stats.js — HỆ THỐNG CHỈ SỐ CƠ BẢN của Vân Giáp (nguồn công thức DUY NHẤT).
   Đặc tả: "Đặc tả hệ thống chỉ số game MSL" (3 chỉ số gốc → 9 chỉ số cơ bản → 21 chỉ số kết hợp → 6 chỉ số Mecha).
   Module thuần tính toán (không đụng DOM/save) → chạy được trong trình duyệt lẫn Node (tools/test-stats.mjs).
   Đơn vị: mọi chỉ số "%" lưu bằng SỐ PHẦN TRĂM (25.5 = 25,5%).
   Các điểm nối để thêm sau (không cần sửa công thức lõi):
     • Buff/Debuff  → VG.stats.hooks.mods(unit)   (đổi chỉ số trước khi tính)  +  tham số o.outMul / o.inMul của attack()
     • 12 hệ nguyên tố → VG.stats.hooks.element(attEl, defEl) (mặc định 1; tự dùng VG.element.mult nếu đã nạp)  hoặc o.elem
   Thứ tự tính sát thương: xem S.attack(). */
(function (g) {
  var VG = g.VG = g.VG || {}, S = VG.stats = {};
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var round2 = function (v) { return Math.round(v * 100) / 100; };

  /* ===== Hằng số cân bằng (chủ dự án chỉnh ở đây, KHÔNG nằm trong công thức đặc tả) ===== */
  S.CFG = {
    baseAttr: { str: 10, agi: 10, int: 10 },     /* GỐC chung cho người chơi, quái, NPC: 10 Str / 10 Agi / 10 Int ở cảnh giới rankBase */
    rankBase: 0,                                  /* cảnh giới KHỞI ĐẦU của nhân vật mới = 0 (Hoàng Giai Sơ kỳ): 10/10/10 + 0 điểm; mỗi cảnh giới sau +pointsPerRank điểm */
    legacyRankBase: 12,                           /* save cũ (chưa có p.rb) được tính điểm theo mốc 12 như trước → không bị cấp thêm điểm */
    legacySpeedBase: 580,                         /* save cũ được bù (580 − speedBase) SPEED một lần để không bị chậm đi */
    pointsPerRank: 10,                            /* mỗi lần đột phá 1 cảnh giới chỉ cho 10 điểm để CỘNG vào Str/Agi/Int (người chơi tự chia; quái/NPC tự chia theo monSplit) */
    monSplit: { str: 0.4, agi: 0.3, int: 0.3 },   /* quái/NPC chưa khai báo attr: chia điểm theo tỷ lệ này */
    freeDefault: 10,                              /* điểm tự do mặc định mỗi cảnh giới nếu bảng không ghi (khớp editor) */
    rankCount: 49,                                /* số cảnh giới (trùng GM.MAXR + 1) */
    resetCost: { thuong: 5000 },                  /* phí Reset điểm chỉ số gốc (linh thạch trong ST.stones) */
    attrVersion: 2,                               /* save có p.attrV < 2 sẽ được đổi sang hệ 10/10/10 + điểm chưa cộng (p.pts) */
    compensateOldSave: true,                      /* true: save cũ giữ nguyên HP/ATK/SPEED/MP/Giáp bằng cộng phẳng p.bonus (không mất sức mạnh). Nhân vật mới KHÔNG có bù này */
    critDmgAttrCap: 150,                          /* trần phần Crit DMG sinh ra từ Str/Agi/Int (chỉ số kết hợp) */
    critDmgMax: 400,                              /* trần Crit DMG của cả game (gồm trang bị/đan/skill) */
    monQuality: {                                 /* phẩm chất quái 1–6 (6 chưa khai báo thì dùng như 5) → PDef (= tỷ lệ × ATK quái) và ACC mặc định; editor quái chỉnh riêng từng con */
      1: { pDefRatio: 0.10, acc: 0 }, 2: { pDefRatio: 0.20, acc: 5 }, 3: { pDefRatio: 0.30, acc: 10 },
      4: { pDefRatio: 0.45, acc: 15 }, 5: { pDefRatio: 0.60, acc: 20 }
    },
    speedBase: 50,                                /* SPEED nền của Mecha khi chưa tính chỉ số (SPEED = nền + 0,5×Agi + trang bị) */
    monMul: { min: 1.5, max: 4 },                 /* QUÁI: HP/ATK/SPEED = công thức Player × hệ số, tăng tuyến tính từ min (cảnh giới 0) tới max (cảnh giới cuối). m.mul ghi đè */
    atbScale: 10,                                 /* nhân tốc độ nạp thanh lượt trong chiến đấu (giữ nhịp trận khi SPEED nền chỉ còn 50) */
    hitMin: 5, hitMax: 100,                       /* tỷ lệ trúng cuối cùng bị kẹp trong khoảng này (%) */
    critMode: 'bonus',                            /* 'bonus': sát thương chí mạng = 1 + stat% (nền 100% → ×2). 'total': ×stat% (nền 100% → ×1) */
    variance: [0.95, 1.05],                       /* dao động sát thương ngẫu nhiên mỗi đòn */
    enemyAcc: 100,                                /* độ chính xác mặc định của quái chưa khai báo (%) */
    ohThresholdRatio: 0.7,                        /* Overheat Threshold = 70% Overheat Capital (+ trang bị) */
    overloadPenalty: 20,                          /* % giảm P.ATK, M.ATK, SPEED, ACC, EVA khi quá tải */
    heatPerSo: 4,                                 /* skill chưa khai báo heat: nhiệt sinh ra = chi phí 'so' cũ × hệ số này */
    coolPct: 8, restCoolPct: 20,                  /* tản nhiệt mỗi lượt / thêm khi Kết lượt (% Overheat Capital) */
    mechaBase: { droneCtl: 1, droneHangar: 1, bagCap: 0, radar: 0 }
  };

  /* Khóa của 3 nhóm dữ liệu (đúng yêu cầu triển khai mục 4 của đặc tả) */
  S.BASE_KEYS = ['str', 'agi', 'int'];
  S.CORE_KEYS = ['hp', 'pAtk', 'pDef', 'speed', 'acc', 'eva', 'mp', 'mAtk', 'mDef'];
  S.COMB_KEYS = ['physPen', 'armorPenRate', 'meleeAcc', 'statusRes', 'physCritRate', 'physCritDmg', 'comboDmg', 'overheatLoad',
    'hpRegen', 'mpRegen', 'physDmgRed', 'magDmgRed', 'shieldCap', 'debuffRes',
    'magAcc', 'magCritRate', 'magCritDmg', 'projAcc', 'energyCtl', 'critRes', 'statusChance'];
  S.MECHA_KEYS = ['droneCtl', 'droneHangar', 'ohCap', 'ohThr', 'bagCap', 'radar'];
  /* Chỉ số cộng phẳng từ trang bị / đan dược / xuất thân (ST.p.bonus, ST.eqB.f). Khóa lạ bị bỏ qua. */
  S.FLAT_KEYS = S.CORE_KEYS.concat(['shield', 'ohCap', 'ohThr', 'ohThrPct', 'droneCtl', 'droneHangar', 'bagCap', 'radar'], S.COMB_KEYS);

  S.LABEL = {
    str: 'Sức mạnh (Str)', agi: 'Nhanh nhẹn (Agi)', int: 'Trí tuệ (Int)',
    hp: 'HP', pAtk: 'P.ATK (Công vật lý)', pDef: 'P.DEF (Thủ vật lý)', speed: 'SPEED (Tốc độ lượt)', acc: 'ACC (Chính xác)', eva: 'EVA (Né tránh)', mp: 'MP (Năng lượng)', mAtk: 'M.ATK (Công phép)', mDef: 'M.DEF (Thủ phép)',
    physPen: 'Xuyên giáp vật lý', armorPenRate: 'Tỷ lệ xuyên giáp', meleeAcc: 'Trúng đòn cận chiến', statusRes: 'Kháng trạng thái', physCritRate: 'Tỷ lệ chí mạng vật lý', physCritDmg: 'ST chí mạng vật lý', comboDmg: 'ST combo (mỗi đòn)', overheatLoad: 'Overheat Load',
    hpRegen: 'Hồi HP / lượt', mpRegen: 'Hồi MP / lượt', physDmgRed: 'Giảm ST vật lý', magDmgRed: 'Giảm ST phép', shieldCap: 'Dung lượng lá chắn', debuffRes: 'Kháng suy yếu',
    magAcc: 'Trúng đòn phép', magCritRate: 'Tỷ lệ chí mạng phép', magCritDmg: 'ST chí mạng phép', projAcc: 'Trúng đường đạn', energyCtl: 'Kiểm soát năng lượng', critRes: 'Kháng chí mạng', statusChance: 'Tỷ lệ gây trạng thái',
    droneCtl: 'Drone Control', droneHangar: 'Drone Hangar', ohCap: 'Overheat Capital', ohThr: 'Overheat Threshold', ohThrPct: 'Ngưỡng quá tải (+% Capital)', bagCap: 'Backpack Capacity', radar: 'Sensor Radar'
  };
  S.PCT = { acc: 1, eva: 1, armorPenRate: 1, meleeAcc: 1, statusRes: 1, physCritRate: 1, physCritDmg: 1, comboDmg: 1, physDmgRed: 1, magDmgRed: 1, debuffRes: 1, magAcc: 1, magCritRate: 1, magCritDmg: 1, projAcc: 1, energyCtl: 1, critRes: 1, statusChance: 1 };

  /* ===== Điểm nối Buff/Debuff + Nguyên tố (để trống = không ảnh hưởng) ===== */
  S.hooks = {
    /* unit = {attr, flat, ctx}. Trả về {pAtkPct,mAtkPct,pDefPct,mDefPct,speedPct,accAdd,evaAdd,hpPct,mpPct} (đều tùy chọn). */
    mods: function (/* unit */) { return null; },
    /* Hệ số khắc chế hệ: mặc định 1; nếu VG.element có mult() thì dùng. */
    element: function (a, d) {
      if (!a || !d) return 1;
      try { if (VG.element && VG.element.mult) { var m = +VG.element.mult(a, d); return isFinite(m) && m > 0 ? m : 1; } } catch (e) {}
      return 1;
    }
  };

  /* ===== Nhóm 1+2+3+4: từ 3 chỉ số gốc + cộng phẳng → toàn bộ chỉ số =====
     attr = {str,agi,int} (đã gồm trang bị) · flat = cộng phẳng (khóa trong FLAT_KEYS) · opts = {overload:bool, mods:{…}} */
  S.compute = function (attr, flat, opts) {
    opts = opts || {}; flat = flat || {};
    var C = S.CFG, str = Math.max(0, num(attr && attr.str)), agi = Math.max(0, num(attr && attr.agi)), int = Math.max(0, num(attr && attr.int));
    var F = function (k) { return num(flat[k]); };
    var md = Object.assign({}, S.hooks.mods({ attr: { str: str, agi: agi, int: int }, flat: flat, ctx: opts.ctx }) || {}, opts.mods || {});
    var pct = function (k) { return 1 + num(md[k]) / 100; };
    var ov = opts.overload ? 1 - C.overloadPenalty / 100 : 1;

    /* --- CoreDerivedStats (9) --- */
    var core = {
      hp: Math.round((10 * str + F('hp')) * pct('hpPct')),
      pAtk: round2((1 * str + F('pAtk')) * pct('pAtkPct') * ov),
      pDef: round2((0.5 * str + F('pDef')) * pct('pDefPct')),
      speed: round2((C.speedBase + 0.5 * agi + F('speed')) * pct('speedPct') * ov),
      acc: round2((Math.min(60, 0.5 * agi) + F('acc') + num(md.accAdd)) * ov),   /* tối đa 60% từ Agi; phần còn lại từ vũ khí/vật phẩm khảm */
      eva: round2((Math.min(40, 0.25 * agi) + F('eva') + num(md.evaAdd)) * ov),  /* tối đa 40% từ Agi */
      mp: Math.round((5 * int + F('mp')) * pct('mpPct')),
      mAtk: round2((1 * int + F('mAtk')) * pct('mAtkPct') * ov),
      mDef: round2((0.5 * int + F('mDef')) * pct('mDefPct'))
    };

    /* --- CombinedStats (21) --- */
    var cap = function (v, max) { return Math.min(max, Math.max(0, v)); };
    var comb = {
      physPen: round2(0.25 * str + 0.15 * agi + F('physPen')),
      armorPenRate: round2(cap(0.12 * str + 0.15 * agi + F('armorPenRate'), 60)),
      meleeAcc: round2(85 + cap(0.15 * str + 0.25 * agi + F('meleeAcc'), 25)),
      statusRes: round2(cap(0.18 * str + 0.12 * agi + F('statusRes'), 75)),
      physCritRate: round2(5 + cap(0.10 * str + 0.25 * agi + F('physCritRate'), 70)),
      physCritDmg: round2(Math.min(C.critDmgMax, Math.min(C.critDmgAttrCap, 100 + 0.15 * str + 0.10 * agi) + F('physCritDmg'))),
      comboDmg: round2(clamp(5 + 0.03 * str + 0.045 * agi + F('comboDmg'), 5, 20)),
      overheatLoad: round2(5 * str + 3 * agi + F('overheatLoad')),
      hpRegen: Math.round(0.8 * str + 0.4 * int + F('hpRegen')),
      mpRegen: Math.round(0.2 * str + 0.7 * int + F('mpRegen')),
      physDmgRed: round2(cap(0.20 * str + 0.08 * int + F('physDmgRed'), 70)),
      magDmgRed: round2(cap(0.08 * str + 0.20 * int + F('magDmgRed'), 70)),
      shieldCap: Math.round(1.5 * str + 2.0 * int + F('shield') + F('shieldCap')),
      debuffRes: round2(cap(0.12 * str + 0.20 * int + F('debuffRes'), 75)),
      magAcc: round2(90 + cap(0.10 * agi + 0.15 * int + F('magAcc'), 10)),
      magCritRate: round2(5 + cap(0.12 * agi + 0.22 * int + F('magCritRate'), 70)),
      magCritDmg: round2(Math.min(C.critDmgMax, Math.min(C.critDmgAttrCap, 100 + 0.10 * agi + 0.15 * int) + F('magCritDmg'))),
      projAcc: round2(88 + cap(0.22 * agi + 0.10 * int + F('projAcc'), 12)),
      energyCtl: round2(cap(0.12 * agi + 0.28 * int + F('energyCtl'), 60)),
      critRes: round2(cap(0.18 * agi + 0.12 * int + F('critRes'), 65)),
      statusChance: round2(cap(0.12 * agi + 0.25 * int + F('statusChance'), 80))
    };

    /* --- MechaStats (6): chỉ số nhân vật + 12 bộ phận --- */
    var mb = C.mechaBase, ohCap = Math.round(comb.overheatLoad + F('ohCap'));
    var mecha = {
      droneCtl: Math.max(0, Math.round(mb.droneCtl + F('droneCtl'))),
      droneHangar: Math.max(0, Math.round(mb.droneHangar + F('droneHangar'))),
      ohCap: ohCap,
      ohThr: Math.max(0, Math.min(ohCap, Math.round(ohCap * (C.ohThresholdRatio + (F('ohThrPct') + num(md.ohThrPct)) / 100) + F('ohThr') + num(md.ohThrAdd)))),
      bagCap: Math.max(0, Math.round(mb.bagCap + F('bagCap'))),
      radar: Math.max(0, round2(mb.radar + F('radar')))
    };
    return { attr: { str: str, agi: agi, int: int }, core: core, comb: comb, mecha: mecha, all: Object.assign({}, core, comb, mecha), overload: !!opts.overload };
  };

  /* ===== Nối với save (ST.p, ST.eqB) ===== */
  /* Cộng phẳng người chơi: ST.p.bonus (xuất thân, đan dược vĩnh viễn, di chuyển dữ liệu cũ) + ST.eqB (trang bị). */
  S.attrOf = function (ST) {
    var p = (ST && ST.p) || {}, b = (ST && ST.eqB) || {}, C = S.CFG;
    var base = function (k) { return p[k] != null ? num(p[k]) : C.baseAttr[k]; };
    var ra = p.rankAuto || {}; /* cộng tự động theo cảnh giới từ bảng database/stat-formula.json (nếu có) */
    return { str: base('str') + num(ra.str) + num(b.str), agi: base('agi') + num(ra.agi) + num(b.agi), int: base('int') + num(ra.int) + num(b.int) };
  };
  S.flatOf = function (ST, withEquip) {
    var p = (ST && ST.p) || {}, f = {}, add = function (o) { if (o) S.FLAT_KEYS.forEach(function (k) { if (o[k]) f[k] = (f[k] || 0) + num(o[k]); }); };
    add(p.bonus);
    if (ST && ST.skF) add(ST.skF);   /* cộng phẳng từ Skill Item đang hoạt động (chỉ trong trận, không lưu) */
    if (withEquip !== false) {
      var b = (ST && ST.eqB) || {};
      f.hp = (f.hp || 0) + num(b.max); f.pAtk = (f.pAtk || 0) + num(b.atk); f.speed = (f.speed || 0) + num(b.spd); f.shield = (f.shield || 0) + num(b.sh);
      add(b.f);
    }
    return f;
  };
  /* Bản chụp chỉ số đầy đủ của người chơi. opts.equip=false → chỉ nhân vật (không trang bị). */
  S.fromState = function (ST, opts) {
    opts = opts || {}; var withEq = opts.equip !== false, a = S.attrOf(withEq ? ST : { p: ST && ST.p });
    var snap = S.compute(a, S.flatOf(ST, withEq), opts);
    if (!(ST && ST.p && ST.p.gear === false)) return snap;
    snap.comb.shieldCap = 0; snap.all.shieldCap = 0; return snap;               /* không mang lá chắn */
  };
  /* Ghi bản sao chỉ số CŨ (p.max/atk/spd/enMax/reg/shMax) để các module chưa chuyển (túi đồ, thành, đan dược…) vẫn đọc đúng. Nguồn thật là p.str/agi/int + p.bonus. */
  S.sync = function (ST) {
    var p = ST.p, s = S.fromState(ST, { equip: false }), gear = p.gear !== false;
    S.BASE_KEYS.forEach(function (k) { p[k] = p[k] != null ? num(p[k]) : S.CFG.baseAttr[k]; }); /* p.str/agi/int = điểm gốc + điểm đã cộng (KHÔNG gồm rankAuto/trang bị) */
    p.max = s.core.hp; p.atk = Math.round(s.core.pAtk); p.spd = Math.round(s.core.speed); p.enMax = s.core.mp; p.reg = s.comb.mpRegen;
    var ea = S.attrOf({ p: p }); p.shMax = Math.round(1.5 * ea.str + 2 * ea.int + num(p.bonus && p.bonus.shield)); if (!gear) p.shMax = p.shMax || 0;
    return ST;
  };
  /* Đồng bộ điểm: tổng điểm đã nhận = (Str−gốc)+(Agi−gốc)+(Int−gốc)+điểm chưa cộng phải ≥ pointsPerRank × (cảnh giới − rankBase).
     Chỉ BÙ phần thiếu (lên cấp mà chưa gọi rankUp), không bao giờ trừ → chạy nhiều lần vẫn an toàn, không cấp trùng. Trả về số điểm vừa bù. */
  S.reconcile = function (ST) {
    var p = ST && ST.p, C = S.CFG; if (!p || p.str == null || p.agi == null || p.int == null) return 0;
    var lv = Math.max(0, Math.floor(num(p.lv))), spent = S.spentOf(p), have = spent.total + Math.max(0, num(p.pts));
    var want = Math.max(C.pointsPerRank * Math.max(0, lv - S.rbOf(p)), S.tableFree(lv)), d = want - have, ch = false;
    if (d > 0) { p.pts = Math.max(0, num(p.pts)) + d; ch = true; }
    if (S.table) { var a = S.tableAuto(lv), o = p.rankAuto || {}; if (a.str !== num(o.str) || a.agi !== num(o.agi) || a.int !== num(o.int)) { p.rankAuto = a; ch = true; } }
    if (ch) S.sync(ST);
    return d > 0 ? d : 0;
  };
  /* ===== Bảng cấp bậc từ database/stat-formula.json (v3): ranks[i] = {str,agi,int,free,...}, i = số thứ tự cảnh giới (trùng p.lv) ===== */
  S.table = null; S.tableState = 'chưa tải';
  S.setTable = function (j) {
    S.table = null;
    if (!j || typeof j !== 'object') { S.tableState = 'không đọc được file'; return false; }
    var N = S.CFG.rankCount, src = Array.isArray(j.ranks) ? j.ranks : [], had = src.length, t = [], i;
    for (i = 0; i < N; i++) { /* đủ 49 bậc như editor (ensureRanks): thiếu bậc nào thì thêm mặc định free=10, str/agi/int=0 */
      var r = src[i] || {}, f = r.free === undefined || r.free === null ? S.CFG.freeDefault : Math.max(0, num(r.free));
      t.push({ str: num(r.str), agi: num(r.agi), int: num(r.int), free: f });
    }
    S.table = t;
    S.tableState = 'đã nạp ' + N + ' bậc' + (had < N ? ' (file chưa đủ bậc: tự thêm ' + (N - had) + ' bậc mặc định — hãy mở stat-formula.html bấm Lưu lên GitHub)' : '');
    return true;
  };
  /* Số liệu chẩn đoán điểm của người chơi (hiện trong panel Nhân vật để biết game đã đọc gì) */
  S.diag = function (ST) {
    var p = ST.p, lv = Math.max(0, Math.floor(num(p.lv))), C = S.CFG, sp = S.spentOf(p).total, pts = Math.max(0, num(p.pts)), flat = C.pointsPerRank * Math.max(0, lv - S.rbOf(p)), tb = S.tableFree(lv);
    return { state: S.tableState, lv: lv, flat: flat, table: S.table ? tb : null, want: Math.max(flat, tb), have: sp + pts, auto: S.tableAuto(lv) };
  };
  S.tableFree = function (lv) { if (!S.table) return 0; var t = 0, i; for (i = 0; i <= lv && i < S.table.length; i++) { var f = S.table[i] && S.table[i].free; t += f === undefined || f === null ? S.CFG.freeDefault : Math.max(0, num(f)); } return t; };
  S.tableAuto = function (lv) { var o = { str: 0, agi: 0, int: 0 }, i; if (!S.table) return o; for (i = 0; i <= lv && i < S.table.length; i++) { var r = S.table[i] || {}; S.BASE_KEYS.forEach(function (k) { o[k] += num(r[k]); }); } return o; };
  S.loadTable = function () {
    var g = typeof window != 'undefined' ? window : globalThis, p = 'database/stat-formula.json';
    if (typeof fetch != 'function') return Promise.resolve(false);
    return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return g.VG && g.VG.fetchJSON ? g.VG.fetchJSON(p).catch(function () { return null; }) : null; })
      .then(function (j) { return S.setTable(j); }).catch(function () { S.tableState = 'lỗi khi đọc file'; return false; });
  };
  /* Điểm đã cộng tay vào từng chỉ số gốc (so với gốc 10) */
  S.spentOf = function (p) {
    var o = { total: 0 }; S.BASE_KEYS.forEach(function (k) { var v = Math.max(0, num(p && p[k] != null ? p[k] : S.CFG.baseAttr[k]) - S.CFG.baseAttr[k]); o[k] = v; o.total += v; }); return o;
  };
  /* Chi tiết 1 chỉ số gốc: gốc / điểm cảnh giới đã cộng / trang bị / tổng + hiệu ứng của +1 điểm (tính bằng chính S.compute, không hardcode) */
  S.attrDetail = function (ST, key) {
    var p = ST.p, eq = num(ST.eqB && ST.eqB[key]), sp = S.spentOf(p)[key], base = S.CFG.baseAttr[key];
    var a = S.attrOf(ST), b = { str: a.str, agi: a.agi, int: a.int }; b[key] += 1;
    var f = S.flatOf(ST, true), cur = S.compute(a, f).all, nxt = S.compute(b, f).all, eff = [];
    Object.keys(nxt).forEach(function (k) { var d = Math.round((nxt[k] - cur[k]) * 100) / 100; if (d) eff.push({ k: k, label: S.LABEL[k] || k, d: d, text: (d > 0 ? '+' : '') + S.fmt(k, d) }); });
    var au = num(p.rankAuto && p.rankAuto[key]);
    return { key: key, base: base, rank: sp, auto: au, equip: eq, total: base + sp + au + eq, pts: Math.max(0, Math.floor(num(p.pts))), eff: eff };
  };
  /* Reset toàn bộ điểm đã cộng tay: hoàn lại thành điểm chưa cộng, thu phí CFG.resetCost từ ST.stones. {ok,msg,refund} */
  S.reset = function (ST) {
    var p = ST && ST.p, c = S.CFG.resetCost || {}; if (!p) return { ok: false, msg: 'Không có dữ liệu nhân vật.' };
    S.reconcile(ST); var sp = S.spentOf(p); if (!sp.total) return { ok: false, msg: 'Chưa cộng điểm nào để reset.' };
    ST.stones = ST.stones || {}; var lack = Object.keys(c).filter(function (k) { return num(ST.stones[k]) < num(c[k]); });
    if (lack.length) return { ok: false, msg: 'Không đủ linh thạch để reset (cần ' + Object.keys(c).map(function (k) { return c[k] + ' ' + ({ thuong: 'Thường', trung: 'Trung', cao: 'Cao', sieu: 'Siêu' }[k] || k); }).join(' + ') + ').' };
    Object.keys(c).forEach(function (k) { ST.stones[k] = num(ST.stones[k]) - num(c[k]); });
    S.BASE_KEYS.forEach(function (k) { p[k] = S.CFG.baseAttr[k]; });
    p.pts = Math.max(0, num(p.pts)) + sp.total; S.sync(ST); return { ok: true, msg: 'Đã reset: hoàn ' + sp.total + ' điểm tiềm năng.', refund: sp.total };
  };
  /* Đột phá 1 cảnh giới: +10 điểm chưa cộng (p.pts). Người chơi tự chia vào Str/Agi/Int bằng S.alloc. */
  S.rankUp = function (p) { p.pts = Math.max(0, num(p.pts)) + S.CFG.pointsPerRank; return p; };
  S.alloc = function (ST, key, n) {
    var p = ST && ST.p; n = Math.floor(num(n));
    if (!p || S.BASE_KEYS.indexOf(key) < 0 || n < 1 || num(p.pts) < n) return false;
    p[key] = num(p[key] != null ? p[key] : S.CFG.baseAttr[key]) + n; p.pts = num(p.pts) - n; S.sync(ST); return true;
  };
  /* Tổng điểm gốc ở một cảnh giới (dùng chung người chơi / quái / NPC): 30 + 10 × số cảnh giới trên rankBase */
  S.pointsAt = function (rank) { var C = S.CFG; return 3 * 10 + C.pointsPerRank * Math.max(0, num(rank) - C.rankBase); };
  /* Quái / NPC: attr tự khai báo (m.attr) hoặc chia tự động; mỗi khóa trống = tự động. Điểm thừa so với gốc 10 chia theo monSplit. */
  S.unitAttr = function (m, rank) {
    var C = S.CFG, extra = Math.max(0, S.pointsAt(rank != null ? rank : m && m.rank) - 30), a = (m && m.attr) || {}, o = {};
    S.BASE_KEYS.forEach(function (k) { o[k] = a[k] != null && a[k] !== '' ? Math.max(0, num(a[k])) : C.baseAttr[k] + Math.round(extra * C.monSplit[k]); });
    return o;
  };
  /* Hệ số quái so với Player cùng cảnh giới: min → max theo cảnh giới (tuyến tính). m.mul > 0 ghi đè. */
  S.monMul = function (m, rank) {
    var o = num(m && m.mul); if (o > 0) return o;
    var C = S.CFG.monMul, r = Math.max(0, Math.min(S.CFG.maxRank || 48, num(rank != null ? rank : m && m.rank)));
    return C.min + (C.max - C.min) * r / (S.CFG.maxRank || 48);
  };
  /* Chỉ số tự tính của quái: điểm tự cộng (unitAttr) → công thức Player → nhân hệ số. Trả {hp, atk, spd, mul, attr}. */
  S.monStats = function (m, rank) {
    var rk = rank != null ? rank : m && m.rank, attr = S.unitAttr(m, rk), mul = S.monMul(m, rk), c = S.compute(attr, {}).core;
    return { hp: Math.max(1, Math.round(c.hp * mul)), atk: Math.max(1, Math.round(c.pAtk * mul)), spd: Math.max(1, Math.round(c.speed * mul)), mul: Math.round(mul * 1000) / 1000, attr: attr };
  };
  S.monQ = function (m) { var r = Math.round(num(m && m.rarity)); return r >= 1 ? Math.min(6, r) : 1; };
  /* PDef / ACC mặc định theo phẩm chất; m.pdef / m.acc (≥0, khác rỗng) ghi đè */
  S.monDefaults = function (m, atk) {
    var q = S.CFG.monQuality[S.monQ(m)] || S.CFG.monQuality[5], A = num(atk != null ? atk : m && m.atk);
    return { pDef: Math.round(A * q.pDefRatio * 100) / 100, acc: q.acc };
  };
  /* Mốc cảnh giới tính điểm của TỪNG nhân vật: p.rb (save mới = 0; save cũ = 12, do GM.load đánh dấu) */
  S.LEGACY_RANK_BASE = S.CFG.legacyRankBase;
  S.rbOf = function (p) { return p && p.rb != null && isFinite(+p.rb) ? +p.rb : S.CFG.rankBase; };
  /* Save "mới tạo" bị đặt nhầm Thánh Giai (cảnh giới 12, chưa có tiến trình nào) → đưa về khởi đầu chuẩn: Hoàng Giai Sơ kỳ, 10/10/10, 0 điểm. */
  S.untouchedLegacy = function (ST) {
    var p = ST && ST.p; if (!p || num(p.rb) !== S.LEGACY_RANK_BASE || Math.floor(num(p.lv)) !== 12 || num(p.xp) > 0 || num(ST.kills) > 0 || num(ST.cleared) > 0) return false;
    if (S.spentOf(p).total > 0 || num(p.pts) > 0) return false;
    var q = ST.q && ST.q.st; if (q) for (var k in q) if (q[k] && num(q[k].n) > 0) return false;
    return true;
  };
  S.resetFresh = function (ST) {
    var p = ST.p; p.lv = 0; p.xp = 0; p.rb = S.CFG.rankBase; p.spdFix = 1; p.bonus = {}; S.initAttr(p); S.sync(ST);
    p.hp = p.max; p.en = p.enMax; p.sh = p.shMax; return ST;
  };
  /* Khởi tạo cho nhân vật mới (rank = cảnh giới hiện tại) */
  S.initAttr = function (p) {
    var C = S.CFG; if (p.rb == null) p.rb = C.rankBase;
    var n = Math.max(0, num(p.lv) - S.rbOf(p));
    S.BASE_KEYS.forEach(function (k) { p[k] = C.baseAttr[k]; });
    p.pts = C.pointsPerRank * n; p.attrV = C.attrVersion;
    p.bonus = p.bonus || {}; return p;
  };
  /* Save cũ (chưa có str/agi/int): tính Str/Agi/Int theo cảnh giới và GIỮ phần chênh so với số cũ dưới dạng cộng phẳng (không mất tiến trình; không âm). */
  S.migrate = function (ST) {
    var p = ST.p, C = S.CFG; if (!p) return ST;
    if (S.untouchedLegacy(ST)) return S.resetFresh(ST);
    if (num(p.rb) === S.LEGACY_RANK_BASE && !p.spdFix) { /* save cũ: bù SPEED nền đã giảm để sức mạnh không đổi */
      p.spdFix = 1; var dsp = num(C.legacySpeedBase) - num(C.speedBase);
      if (dsp > 0 && p.attrV != null && num(p.attrV) >= C.attrVersion) { p.bonus = p.bonus || {}; p.bonus.speed = (p.bonus.speed || 0) + dsp; S.sync(ST); }
    }
    var hasAttr = p.str != null && p.agi != null && p.int != null;
    if (hasAttr && num(p.attrV) >= C.attrVersion) { p.bonus = p.bonus || {}; S.reconcile(ST); return ST; }
    var oldAttr, old;
    if (hasAttr) { /* save hệ 40/40/20 (+4/+2/+2): đổi sang gốc 10/10/10 + điểm chưa cộng */
      oldAttr = { str: num(p.str), agi: num(p.agi), int: num(p.int) };
      var os = S.compute(oldAttr, S.flatOf({ p: p }, false));
      old = { hp: os.core.hp, pAtk: os.core.pAtk, speed: os.core.speed, mp: os.core.mp, shield: os.comb.shieldCap };
    } else old = { hp: num(p.max), pAtk: num(p.atk), speed: num(p.spd), mp: num(p.enMax), shield: num(p.shMax) };
    p.bonus = hasAttr ? (p.bonus || {}) : {};
    S.initAttr(p);
    if (C.compensateOldSave) {
      var s = S.compute({ str: p.str, agi: p.agi, int: p.int }, S.flatOf({ p: p }, false)), nw = { hp: s.core.hp, pAtk: s.core.pAtk, speed: s.core.speed, mp: s.core.mp, shield: s.comb.shieldCap };
      Object.keys(old).forEach(function (k) { var d = Math.round(old[k] - nw[k]); if (old[k] && d > 0) p.bonus[k] = (p.bonus[k] || 0) + d; });
    }
    S.reconcile(ST); return S.sync(ST);
  };

  /* ===== Quái: dựng "đơn vị" cùng cấu trúc phẳng để dùng chung attack() =====
     m = {atk, …, st:{pDef,mDef,eva,acc,physCritRate,physCritDmg,critRes,physPen,armorPenRate,physDmgRed,magDmgRed,mAtk,statusRes,debuffRes,…}} — thiếu khóa = trung tính (0) */
  S.unitFromMonster = function (m, atk, rank) {
    var st = (m && m.st) || {}, ph = num(atk != null ? atk : m && m.atk);
    /* nền: chỉ số suy ra từ Str/Agi/Int của quái (gốc 10/10/10 + 10 điểm mỗi cảnh giới); hp/atk/spd thật vẫn lấy từ dữ liệu quái */
    var base = S.compute(S.unitAttr(m, rank), {}).all, u = {};
    S.CORE_KEYS.concat(S.COMB_KEYS).forEach(function (k) { u[k] = st[k] != null ? num(st[k]) : num(base[k]); });
    var d = S.monDefaults(m, ph);
    u.pDef = st.pDef != null ? num(st.pDef) : (m && m.pdef !== '' && m.pdef != null ? Math.max(0, num(m.pdef)) : d.pDef);
    u.acc = st.acc != null ? num(st.acc) : (m && m.acc !== '' && m.acc != null ? Math.max(0, num(m.acc)) : d.acc);
    u.pAtk = st.pAtk != null ? num(st.pAtk) : ph; u.mAtk = st.mAtk != null ? num(st.mAtk) : ph;
    u.meleeAcc = st.meleeAcc != null ? num(st.meleeAcc) : S.CFG.enemyAcc; u.projAcc = st.projAcc != null ? num(st.projAcc) : S.CFG.enemyAcc; u.magAcc = st.magAcc != null ? num(st.magAcc) : S.CFG.enemyAcc;
    return u;
  };

  /* ===== Sát thương =====
     a = attacker.all, d = defender.all (hoặc unitFromMonster). o = {
       kind:'melee'|'projectile'|'magic'  mul:hệ số skill  comboIdx:số đòn đã trúng trong lượt này  rng:()=>[0,1)
       outMul:hệ số buff/debuff của người đánh (BUFF/DEBUFF)  inMul:hệ số buff/debuff của người nhận (BUFF/DEBUFF)
       elem:hệ số nguyên tố (NGUYÊN TỐ) hoặc attEl/defEl để tra VG.stats.hooks.element
       force:'hit'|'miss' , crit:true|false (ép kết quả — dùng cho kiểm thử) }
     Thứ tự: ① trúng/trượt (ACC+tỷ lệ loại đòn−EVA) → ② ATK×mul×dao động → ③ ×combo → ④ ×buff người đánh → ⑤ ×nguyên tố
             → ⑥ ×chí mạng (có kháng chí mạng) → ⑦ ×giáp: ATK/(ATK+DEF hiệu dụng), DEF hiệu dụng=(DEF−xuyên giáp phẳng)×(1−tỷ lệ xuyên) → ⑧ ×(1−giảm ST%) → ⑨ ×buff người nhận → làm tròn, tối thiểu 1. */
  S.hitChance = function (a, d, kind) {
    var t = kind === 'magic' ? num(a.magAcc) : kind === 'projectile' ? num(a.projAcc) : num(a.meleeAcc);
    return clamp(t + num(a.acc) - num(d.eva), S.CFG.hitMin, S.CFG.hitMax);
  };
  S.attack = function (a, d, o) {
    o = o || {}; var C = S.CFG, rng = o.rng || Math.random, kind = o.kind || 'melee', magic = kind === 'magic';
    var res = { hit: false, crit: false, dmg: 0, chance: S.hitChance(a, d, kind), kind: kind, parts: {} };
    var hit = o.force === 'hit' ? true : o.force === 'miss' ? false : rng() * 100 < res.chance;
    if (!hit) return res; res.hit = true;
    var atk = magic ? num(a.mAtk) : num(a.pAtk), df = magic ? num(d.mDef) : num(d.pDef);
    var penF = magic ? num(a.magPen) : num(a.physPen), penR = clamp(magic ? num(a.magPenRate) : num(a.armorPenRate), 0, 60);
    var eff = Math.max(0, df - penF) * (1 - penR / 100), defMult = atk > 0 ? atk / (atk + eff) : 1;
    var v = C.variance, vr = v[0] + rng() * (v[1] - v[0]);
    var comboMul = 1 + Math.max(0, num(o.comboIdx)) * num(a.comboDmg) / 100;
    var rate = clamp(magic ? num(a.magCritRate) : num(a.physCritRate), 0, 100);
    var crit = o.crit != null ? !!o.crit : rng() * 100 < rate; res.crit = crit;
    var cd = Math.min(C.critDmgMax, magic ? num(a.magCritDmg) : num(a.physCritDmg)), cr = clamp(num(d.critRes), 0, 100) / 100, critMul = 1;
    if (crit) critMul = C.critMode === 'total' ? 1 + (cd / 100 - 1) * (1 - cr) : 1 + (cd / 100) * (1 - cr);
    var red = clamp(magic ? num(d.magDmgRed) : num(d.physDmgRed), 0, 100) / 100;
    var elem = o.elem != null ? num(o.elem) : S.hooks.element(o.attEl, o.defEl);
    var out = o.outMul != null ? num(o.outMul) : 1, inn = o.inMul != null ? num(o.inMul) : 1;
    var raw = atk * (o.mul != null ? num(o.mul) : 1) * vr;
    var dmg = raw * comboMul * out * elem * critMul * defMult * (1 - red) * inn;
    res.parts = { atk: atk, vr: vr, comboMul: comboMul, out: out, elem: elem, critMul: critMul, effDef: eff, defMult: defMult, red: red, inn: inn };
    res.dmg = Math.max(1, Math.round(dmg)); return res;
  };
  /* Tỷ lệ gây trạng thái (điểm nối cho hệ trạng thái sau này): base% × (1+Status Effect Chance) × (1−kháng). type: 'status' | 'debuff' */
  S.statusChance = function (a, d, base, type) {
    var r = clamp(type === 'debuff' ? num(d.debuffRes) : num(d.statusRes), 0, 100) / 100;
    return clamp(num(base == null ? 100 : base) * (1 + num(a.statusChance) / 100) * (1 - r), 0, 100);
  };

  /* ===== Năng lượng & nhiệt ===== */
  S.mpCost = function (cost, s) { cost = Math.max(0, num(cost)); if (!cost) return 0; return Math.max(1, Math.round(cost * (1 - clamp(num(s && s.energyCtl), 0, 60) / 100))); };
  S.heatOf = function (sk) { var h = num(sk && sk.heat); return h > 0 ? h : Math.max(0, num(sk && sk.so)) * S.CFG.heatPerSo; };
  /* 'ok' | 'overload' (≥ Threshold: giảm chỉ số) | 'explode' (> Capital: nổ, thua ngay) */
  S.heatState = function (heat, m) { heat = num(heat); if (heat > num(m.ohCap)) return 'explode'; if (heat >= num(m.ohThr) && num(m.ohThr) > 0) return 'overload'; return 'ok'; };
  S.coolAmount = function (m, rest) { return Math.round(num(m.ohCap) * (S.CFG.coolPct + (rest ? S.CFG.restCoolPct : 0)) / 100); };

  /* ===== Hiển thị: bảng chỉ số theo 4 nhóm cho giao diện nhân vật ===== */
  S.fmt = function (k, v) {
    v = num(v); if (S.PCT[k]) return (Math.round(v * 10) / 10) + '%';
    return Math.round(v * 10) / 10 === Math.round(v) ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
  };
  S.sheet = function (snap) {
    var g = function (title, keys, src) { return { title: title, rows: keys.map(function (k) { return { k: k, label: S.LABEL[k] || k, v: src[k], text: S.fmt(k, src[k]) }; }) }; };
    return [g('Chỉ số gốc', S.BASE_KEYS, snap.attr), g('Chỉ số cơ bản', S.CORE_KEYS, snap.core), g('Chỉ số kết hợp', S.COMB_KEYS, snap.comb), g('Chỉ số Mecha', S.MECHA_KEYS, snap.mecha)];
  };
})(typeof window != 'undefined' ? window : globalThis);
