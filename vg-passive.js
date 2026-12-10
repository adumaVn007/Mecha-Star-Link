/* vg-passive.js — cơ chế nội tại đợt 4 (PAS_034–134), cộng hưởng skill, đồ rơi sau trận, hàm đội hình 5v5 (chờ battle nhiều đơn vị).
   Nạp SAU vg-skillrun.js. Trạng thái trận nằm trong G.sk.p (không ghi save). Hệ số nháp: skill-items.json › meta.resonance / meta.drops. */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {}, SR = VG.skillrun, P = VG.passive = {}, PT = VG.party = { SIZE: 5 };
  var n = function (v) { return +v || 0; }, meta = function () { return VG.skillitem.meta || {}; };
  var st = function (G) { var S = G.sk || (G.sk = {}); return S.p || (S.p = { turn: 0, fired: {}, lost: 0, spd: 0, nextSpd: 0, foeActs: 0 }); };
  var pas = function (G) { return (G.sk && G.sk.pas) || []; };

  /* ===== Đội hình: G.allies / G.foes (mảng) khi có 5v5; trận 1v1 tự suy ra ===== */
  var alive = function (L) { return L.filter(function (u) { return u && !u.dead && !(u.hp <= 0); }).slice(0, PT.SIZE); };
  PT.allies = function (G) { return alive(G.allies || [G.drone, G.pet]); };
  PT.foes = function (G) { return alive(G.foes || [G.e]); };
  PT.targets = function (G, aoe) { var f = PT.foes(G); return aoe ? f : [G.e]; };
  PT.spread = function (G, id, val, chance) {
    var o = PT.foes(G).filter(function (u) { return u !== G.e; }); if (!o.length || Math.random() * 100 >= chance) return null;
    var t = o[Math.floor(Math.random() * o.length)]; t.st = t.st || {}; t.st[id] = typeof val === 'object' ? Object.assign({}, val) : val; return t;
  };

  /* ===== Điều kiện ===== */
  var EQ = function (G, el) { var T = VG.element && VG.element.T && VG.element.T.tags, eq = G.SVeq || {}; return !!T && Object.keys(eq).some(function (k) { var t = T[eq[k]]; return t && String(t.element).toLowerCase() === el; }); };
  var elemOf = function (d) { return String((d && (d.elem || (d.req && d.req.element))) || '').toLowerCase(); };
  var isKind = function (s, k, re) { return !!s && ((s.def && s.def.weaponKind === k) || re.test(s.name || '')); };
  var sword = function (s) { return isKind(s, 'sword', /kiếm|saber|đao/i); }, bow = function (s) { return isKind(s, 'bow', /cung|tiễn|bow/i); };
  var C = {
    wearsWater: function (G) { return EQ(G, 'water'); }, wearsSteel: function (G) { return EQ(G, 'steel'); },
    usingElementFire: function (G, s) { return !!s && elemOf(s.def) === 'fire'; },
    turnFirst: function (G) { return st(G).turn <= 1; }, turnFirst2: function (G) { return st(G).turn <= 2; }, turnEven: function (G) { var t = st(G).turn; return t > 0 && t % 2 === 0; },
    selfIdle: function (G) { var p = st(G); return p.turn > 1 && !p.lastAtk; }, selfDefending: function (G) { var p = st(G); return !!(p.def || p.lastDef); },
    idleSword: function (G, s) { return sword(s) && C.selfIdle(G); }, swordMulti: function (G, s) { return sword(s) && s.hits > 1; },
    weaponHammer: function (G) { return /ham|búa|chùy/i.test(String(G.weaponKind || '')); },
    multiHit: function (G, s) { return !!s && s.hits > 1; }, singleHit: function (G, s) { return !!s && s.eff === 'dmg' && s.hits === 1 && !!s.item; },
    switchedSkillType: function (G, s) { var p = st(G); return !!s && !!p.lastSid && p.lastSid !== s.id; },
    lastAttackMissed: function (G, s) { return !!s && !!st(G).missed; }, targetHitByAlly: function (G, s) { return !!s && !!st(G).allyHit; },
    targetNotActed: function (G, s) { var p = st(G); return !!s && p.foeActs < p.turn; }, targetHpBelow35: function (G) { return !!G.e && G.e.hp < G.e.max * 0.35; },
    heatAbove60: function (G) { return !!G.S && G.heat > n(G.S.mecha.ohCap) * 0.6; }, mpBelow30: function (G) { return G.en < G.enMax * 0.3; },
    selfHasShield: function (G) { return G.sh > 0; }, selfHpBelow30: function (G) { return G.hp < G.max * 0.3; }, selfHpBelow50: function (G) { return G.hp < G.max * 0.5; },
    aloneInTeam: function (G) { return !!st(G).hadAlly && !PT.allies(G).length; },
    targetRanged: function (G) { return !!(G.e && (G.e.ranged || n(G.e.range) > 1)); }, incomingSingleTarget: function (G) { return !(G.e && G.e.aoe); }, incomingAoE: function (G) { return !!(G.e && G.e.aoe); }
  };
  P.cond = function (G, c, s) { return C[c] ? !!C[c](G, s) : false; };
  var SKC = /^(usingElementFire|idleSword|swordMulti|multiHit|singleHit|switchedSkillType|lastAttackMissed|targetHitByAlly|targetNotActed|targetHpBelow35)$/;
  var INC = /^(targetRanged|incomingSingleTarget|incomingAoE)$/;
  /* Duyệt mọi op nội tại: cb(op, điều kiện, skill nội tại) */
  var each = function (G, cb) { pas(G).forEach(function (q) { (q.def.ops || []).forEach(function (o) { if (o.op === 'cond') (o.then || []).forEach(function (t) { cb(t, o['if'], q); }); else cb(o, '', q); }); }); };
  var sum = function (G, op, key, s) { var v = 0; each(G, function (o, c) { if (o.op === op && (!c || P.cond(G, c, s))) v += n(o[key]); }); return v; };

  /* ===== Cộng hưởng skill: ≥2 skill khảm cùng hệ ===== */
  P.resonance = function (G, s) {
    var el = elemOf(s && s.def); if (!el) return 0;
    var c = (G.sk.all || []).filter(function (x) { return elemOf(x.def) === el; }).length, T = (meta().resonance || {}).tiers || { 2: 8, 3: 15 }, v = 0;
    Object.keys(T).forEach(function (k) { if (c >= +k) v = Math.max(v, n(T[k])); });
    return v * (1 + sum(G, 'linkBonus', 'pct') / 100);
  };

  /* ===== Đòn đánh của Mecha (cả skill cơ bản) ===== */
  P.attack = function (G, s) {
    var r = { bonus: P.resonance(G, s), mods: [], perHit: 0 };
    each(G, function (o, c) {
      if (o.op === 'dmgPerDebuff') { var e = G.e, x = e.st || {}, k = (e.deb || []).filter(function (d) { return d.v < 0; }).length + ['burn', 'poison', 'dot'].filter(function (i) { return x[i]; }).length + ['stun', 'freeze', 'silence', 'anti'].filter(function (i) { return x[i] > 0; }).length; r.bonus += Math.min(n(o.cap) || 36, k * n(o.pct)); return; }
      if (!c || !P.cond(G, c, s)) return;
      if (o.op === 'dmgBonus') r.bonus += n(o.v); else if (!SKC.test(c)) return; else if (o.op === 'mod') r.mods.push({ stat: o.stat, v: o.v }); else if (o.op === 'perHitDmg') r.perHit += n(o.pct);
    });
    return r;
  };
  P.costMul = function (G, s) { return s && s.item ? 1 + sum(G, 'costUp', 'pct', s) / 100 : 1; };
  P.acted = function (B, s, landed) {
    var G = B.G, p = st(G);
    if (s.eff === 'dmg') {
      p.atk = true; p.missed = !landed; p.allyHit = false;
      each(G, function (o, c) { if (o.op === 'heal' && c === 'usingElementFire' && P.cond(G, c, s)) heal(B, n(o.ofRegen) * n(G.S.comb.hpRegen)); });
      if (landed >= 3) p.nextSpd += sum2(G, 'afterCombo');
    }
    if (bow(s)) p.nextSpd += sum2(G, 'usedBowSkill');
    if (s.eff === 'shield') p.def = true;
    p.lastSid = s.id;
  };
  var sum2 = function (G, c) { var v = 0; each(G, function (o, k) { if (k === c && o.stat === 'speed') v += n(o.v); }); return v; };
  var heal = function (B, hp) { if (hp > 0) B.heal(Math.min(1, hp / Math.max(1, B.G.max))); };

  /* ===== Sự kiện: kill, drone, shield, cleanse, shieldBreak, crit, damaged ===== */
  var EV = { kill: 'onKill', drone: 'droneAttack', shield: 'shieldGained', cleanse: 'debuffResistedOrCleared', shieldBreak: 'shieldBrokenFirst', crit: 'selfCritHit', lowHp: 'selfHpBelow40', lost: 'lostHp15pct' };
  P.emit = function (B, ev, val) {
    var G = B.G, p = st(G);
    if (ev === 'drone') p.allyHit = true;
    if (ev === 'damaged') {
      p.lost += n(val); while (p.lost >= G.max * 0.15) { p.lost -= G.max * 0.15; P.emit(B, 'lost'); }
      if (G.hp > 0 && G.hp < G.max * 0.4 && !p.fired.low) { p.fired.low = 1; P.emit(B, 'lowHp'); }
      return;
    }
    if (ev === 'shieldBreak') { if (p.fired.sb) return; p.fired.sb = 1; }
    each(G, function (o, c, q) {
      if (ev === 'kill' && o.op === 'onKill' && !c) { if (o.stat === 'speed') p.nextSpd += n(o.v); return; }
      if (c !== EV[ev]) return;
      if (o.op === 'restore') { G.en = Math.min(G.enMax, G.en + n(o.v)); B.say(q.name + ': +' + o.v + ' năng lượng.'); }
      else if (o.op === 'heal') heal(B, n(val) * n(o.ofShield) / 100);
      else if (o.op === 'shield') { var v = Math.round(G.shMax * n(o.pctOfCap) / 100); G.sh += v; B.say(q.name + ': tái tạo ' + v + ' lá chắn.'); }
      else if (o.op === 'mod') { if (o.stat === 'speed') p.nextSpd += n(o.v); else G.sk.buffs.push({ id: q.iid + ':' + o.stat, sk: q.iid, name: q.name, stat: o.stat, v: o.v, t: (n(o.turns) || 1) + 1 }); }
    });
    B.refresh();
  };
  /* Địch đánh: hệ số giảm sát thương + né thêm */
  P.defStats = function (G, all) {
    var a = Object.assign({}, all);
    each(G, function (o, c) { if (INC.test(c) && o.op === 'mod' && o.stat === 'eva' && P.cond(G, c) && (c !== 'targetRanged' || EQ(G, 'steel'))) a.eva = n(a.eva) + n(o.v); });
    return a;
  };
  P.counter = function (B) {
    var G = B.G, c = sum(G, 'counterChance', 'pct');
    if (c && G.hp > 0 && !G.e.dead && Math.random() * 100 < c) B.hitE(Math.max(1, Math.round(n(G.S.all.pAtk))), 'Phản đòn');
  };
  P.allyShare = function (G, dd) { if (!G.drone || G.drone.hp >= G.drone.max * 0.3) return 0; var v = 0; each(G, function (o, c) { if (c === 'allyHpLow' && o.op === 'shareDamage') v += n(o.pct); }); return Math.round(dd * Math.min(100, v) / 100); };
  P.recoilMul = function (G) { return 1 - Math.min(100, sum(G, 'recoilReduce', 'pct')) / 100; };
  P.itemMul = function (G) { return 1 + sum(G, 'itemEfficiency', 'pct') / 100; };
  P.onStatus = function (B, id) { var G = B.G, c = sum(G, 'spreadDebuff', 'chance'); var t = c && PT.spread(G, id, G.e.st[id], c); if (t) B.say('Hiệu ứng lây sang ' + t.name + '.'); };
  /* Đồ rơi sau trận: tỉ lệ = meta.drops[id] (mặc định 0) + bonus nội tại */
  P.drops = function (G) {
    var bonus = sum(G, 'dropBonus', 'pct'), D = meta().drops || {}, out = [];
    ['sk_essence', 'bp_shard'].forEach(function (id) { if (Math.random() * 100 < n(D[id]) + bonus) out.push(id); });
    return out;
  };

  /* ===== Bọc các hook sẵn có ===== */
  var init = SR.init, mods = SR.statMods, start = SR.startTurn, end = SR.endAct, inMul = SR.inMul, red = SR.costRed;
  SR.init = function (G, list, all) { init(G, list); G.sk.all = all || list || []; st(G); };
  SR.statMods = function (G, base) {
    var keep = G.sk.pas;
    /* mod phụ thuộc đòn đánh / đòn tới / sự kiện không tính vào chỉ số thường trực */
    G.sk.pas = keep.map(function (q) { return { def: { ops: (q.def.ops || []).filter(function (o) { var c = o['if']; return !(o.op === 'cond' && (SKC.test(c) || INC.test(c) || Object.keys(EV).some(function (k) { return EV[k] === c; }))); }) } }; });
    var r = mods(G, base); G.sk.pas = keep;
    var add = function (k, v) { r.flat[k] = n(r.flat[k]) + v; };
    each(G, function (o, c, q) {
      if (c && !P.cond(G, c)) return;
      if (o.op === 'statPerStat') add(o.stat, Math.floor(n(base[o.perStat]) / (n(o.per) || 1) * n(o.v)));
      else if (o.op === 'mulStat') add(o.stat, n(base[o.stat]) * (n(o.x) - 1));
      else if (o.op === 'allStatsPerSocket') { var k = (G.sk.all || []).filter(function (x) { return x.eqid === q.eqid; }).length; ['hp', 'pAtk', 'mAtk', 'pDef', 'mDef', 'speed'].forEach(function (s) { add(s, n(base[s]) * n(o.pct) * k / 100); }); }
    });
    if (st(G).spd) add('speed', st(G).spd);
    return r;
  };
  SR.startTurn = function (B) { var G = B.G, p = st(G); p.turn++; p.spd = p.nextSpd; p.nextSpd = 0; if (PT.allies(G).length) p.hadAlly = true; B.refresh(); return start(B); };
  SR.endAct = function (G) { var p = st(G); p.lastAtk = !!p.atk; p.lastDef = !!p.def; p.atk = p.def = false; end(G); };
  SR.inMul = function (G) {
    var m = inMul(G), cut = 0;
    each(G, function (o, c) { if (INC.test(c) && o.op === 'mod' && o.stat === 'physDmgRed' && P.cond(G, c)) cut += n(o.v); else if (o.op === 'dmgCut' && P.cond(G, c)) cut += n(o.pct); });
    st(G).foeActs++;
    return m * (1 - Math.min(80, cut) / 100);
  };
  SR.costRed = function (G) { var v = 0; each(G, function (o, c) { if (c && o.op === 'costReduce' && P.cond(G, c)) v += n(o.pct); }); return Math.min(60, red(G) + v); };
})(typeof window != 'undefined' ? window : globalThis);
