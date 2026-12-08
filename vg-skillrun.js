/* vg-skillrun.js — Chạy Skill Item trong trận (battle.html). Đợt 3.
   Nguồn skill: VG.skillitem.collectActive(save) = skill KHẢM trên trang bị ĐANG MẶC (sai loại / sai vũ khí / thiếu Ba lô → không hoạt động).
   Trận 1 đấu 1: Mecha (+Drone/Pet) vs 1 địch. who: self/ally/team → Mecha (team gồm cả Drone/Pet); enemy/enemies → địch.
   Điểm nối với battle.html qua đối tượng B = { G, say, pop, vfx, lunge, hitE(d,name,crit,igShield), heal(frac), setHeat(v), refresh(), pace(), render() }.
   Trạng thái trận lưu trong G.sk (không ghi vào save). Mọi hệ số "draft" lấy từ database/skill-items.json › meta (không hardcode ở đây). */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {}, SR = VG.skillrun = {};
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  var SKI = function () { return VG.skillitem; };
  var PCTKEY = { hp: 'hpPct', pAtk: 'pAtkPct', pDef: 'pDefPct', speed: 'speedPct', mp: 'mpPct', mAtk: 'mAtkPct', mDef: 'mDefPct', ohThr: 'ohThrPct' };
  var strip = function (h) { return String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'); };
  var mode = function (k) { return (SKI().meta.statMode || {})[k] || 'pct'; };
  var mech = function (id) { return (SKI().meta.mechanics || {})[id] || {}; };

  /* ===== Dựng danh sách skill từ Socket ===== */
  function effOf(sd) {
    if (sd.dmg) return 'dmg';
    var o = (sd.ops || []).map(function (p) { return p.op; });
    if (o.indexOf('heal') >= 0 || o.indexOf('hot') >= 0) return 'heal';
    if (o.indexOf('shield') >= 0) return 'shield';
    return 'buff';
  }
  function needDrone(sd) {
    return (sd.ops || []).some(function (p) { return p.op === 'droneSacrifice' || p.op === 'includeDrones' || p.op === 'lockDrone' || (p.op === 'dmgPerUnit' && p.unit === 'drone'); });
  }
  SR.build = function (SV) {
    var act = [], pas = [];
    SKI().collectActive(SV).forEach(function (x) {
      var sd = SKI().scaled(x.def, x.lv), pa = !!sd.passive;
      var o = { id: x.iid, iid: x.iid, sid: x.sid, item: true, name: sd.name, ic: sd.ic, type: sd.vgType, lv: 0, en: pa ? 0 : sd.cost.en, so: pa ? 0 : sd.cost.so,
        mul: sd.dmg ? sd.dmg.mul : 1, hits: sd.dmg ? sd.dmg.hits : 1, eff: effOf(sd), r: Math.max(1, SKI().rarity(sd)), slot: x.slot, eqid: x.eqid, def: sd, lvl: x.lv, passive: pa, needDrone: needDrone(sd),
        d: strip((sd.dmg ? 'Sát thương ×' + sd.dmg.mul + (sd.dmg.hits > 1 ? ' × ' + sd.dmg.hits + ' đòn' : '') + '. ' : '') + SKI().opTexts(sd).join('. ')) + (sd.cd ? ' (Hồi chiêu ' + sd.cd + ' lượt)' : '') };
      (pa ? pas : act).push(o);
    });
    act.sort(function (a, b) { return b.r - a.r; });
    return { act: act, pas: pas };
  };

  /* ===== Trạng thái trận ===== */
  SR.init = function (G, passives) {
    G.sk = { cd: {}, buffs: [], hots: [], next: null, taunt: 0, share: null, revive: null, reviveUsed: false, droneLock: 0, extraPending: false, extraUsed: false, comboHits: 0, pas: passives || [], elemTurns: 0, elemOverride: null };
    SR.initEnemy(G);
  };
  SR.initEnemy = function (G) {
    var e = G.e; if (e && e.u) { e.u0 = Object.assign({}, e.u); e.spd0 = e.spd; e.deb = []; e.st = { stun: 0, freeze: 0, silence: 0, burn: null, anti: 0, immune: 0 }; e.mark = null; e.silenced = false; }
  };
  var rs = function (G) { return G.sk || (G.sk = { cd: {}, buffs: [], hots: [], pas: [] }); };

  /* ===== Chỉ số: nội tại + buff đi vào VG.stats (mods % lõi + cộng phẳng ST.skF) ===== */
  SR.statMods = function (G, base) {
    var pct = {}, flat = {}, S = rs(G), list = [];
    (S.pas || []).forEach(function (s) { (s.def.ops || []).forEach(function (p) { if (p.op === 'mod') list.push({ stat: p.stat, v: p.v }); else if (p.op === 'addStat') list.push({ stat: p.stat, v: p.v, flat: true }); }); });
    (S.buffs || []).forEach(function (b) { list.push({ stat: b.stat, v: b.v }); });
    list.forEach(function (m) {
      var md = m.flat ? 'flat' : mode(m.stat);
      if (md === 'pct' && PCTKEY[m.stat]) pct[PCTKEY[m.stat]] = (pct[PCTKEY[m.stat]] || 0) + m.v;
      else if (md === 'pct') flat[m.stat] = (flat[m.stat] || 0) + num(base && base[m.stat]) * m.v / 100;
      else flat[m.stat] = (flat[m.stat] || 0) + m.v;
    });
    return { pct: pct, flat: flat };
  };
  SR.costRed = function (G) { var r = 0; (rs(G).pas || []).forEach(function (s) { (s.def.ops || []).forEach(function (p) { if (p.op === 'costReduce') r += num(p.pct); }); }); return Math.min(60, r); };

  /* ===== Địch: debuff chỉ số ===== */
  function applyEnemy(G) {
    var e = G.e, u = Object.assign({}, e.u0); e.spd = e.spd0;
    e.deb.forEach(function (d) {
      var md = mode(d.stat), f = function (x) { return md === 'pct' ? x * (1 + d.v / 100) : x + d.v; };
      if (u[d.stat] != null) u[d.stat] = Math.max(0, f(num(u[d.stat])));
      if (d.stat === 'speed') e.spd = Math.max(1, Math.round(f(e.spd0)));
    });
    e.u = u;
  }
  function addDeb(G, id, stat, v, t) {
    var e = G.e; e.deb = e.deb.filter(function (d) { return !(d.id === id && d.stat === stat); });
    e.deb.push({ id: id, stat: stat, v: v, t: t + 1 }); applyEnemy(G);
  }

  /* ===== Điều kiện ===== */
  function wornEls(G) {
    var E = VG.element, t = E && E.T && E.T.tags, o = {}, eq = G.SVeq || {}; if (!t) return o;
    Object.keys(eq).forEach(function (s) { var tag = t[eq[s]]; if (tag && tag.element) o[tag.element] = 1; });
    return o;
  }
  function condOK(G, c) {
    var e = G.e;
    if (c === 'armorBroken') return num(e.sh) <= 0 || e.deb.some(function (d) { return d.stat === 'pDef' && d.v < 0; });
    if (c === 'actsBeforeTarget') return num(G.spd) > num(e.spd);
    if (c === 'targetHpBelow30') return e.hp < e.max * 0.3;
    if (c === 'distinctElements>=3') return Object.keys(wornEls(G)).length >= 3;
    return false;
  }

  /* ===== Kiểm tra dùng được ===== */
  SR.reason = function (G, s) {
    var S = rs(G), d = s.def, r = d.req || {};
    if (num(S.cd[s.iid]) > 0) return 'Hồi chiêu: còn ' + S.cd[s.iid] + ' lượt.';
    if (s.needDrone && !G.drone) return 'Cần có Drone đang triệu hồi.';
    if (r.equip && !(G.SVeq && G.SVeq[r.equip] && G.SVeq.backpack)) return 'Cần mặc ' + r.equip + ' (và Ba lô).';
    if (r.heatPct && G.heat < num(G.S.mecha.ohCap) * r.heatPct / 100) return 'Cần Tải nhiệt ≥ ' + r.heatPct + '%.';
    if (r.element) { var E = VG.element, t = E && E.T && E.T.tags; if (t && Object.keys(t).length && !wornEls(G)[r.element]) return 'Cần trang bị đang mặc có hệ ' + r.element + '.'; }
    var ops = d.ops || [];
    if (ops.some(function (p) { return p.op === 'revive'; }) && (S.revive || S.reviveUsed)) return 'Phượng hoàng chỉ dùng 1 lần mỗi trận.';
    if (ops.some(function (p) { return p.op === 'extraTurn'; }) && S.extraUsed) return 'Không thể dùng Hành động thêm liên tiếp.';
    var hc = ops.filter(function (p) { return p.op === 'hpCost'; })[0]; if (hc && G.hp <= G.hp * hc.pctCurrent / 100 + 1) return 'Không đủ HP để hy sinh.';
    return '';
  };

  /* ===== Thi triển ===== */
  var killed = function (G) { return G.e.dead; };
  function whoSelfish(w) { return w === 'self' || w === 'ally' || w === 'team'; }
  function pushBuff(G, s, p) {
    var S = rs(G), id = s.iid + ':' + p.stat;
    S.buffs = S.buffs.filter(function (b) { return b.id !== id; });
    S.buffs.push({ id: id, sk: s.iid, name: s.name, stat: p.stat, v: p.v, t: num(p.turns) + 1 });
  }
  function prepare(G, s, ops, cx, B, passiveCtx) {
    var S = rs(G), e = G.e;
    ops.forEach(function (p) {
      switch (p.op) {
        case 'mod':
          if (whoSelfish(p.who)) { if (num(p.turns) > 0) pushBuff(G, s, p); else cx.hitMods.push({ stat: p.stat, v: p.v }); }
          else { if (num(p.turns) > 0) addDeb(G, s.iid, p.stat, p.v, p.turns); else cx.defMods.push({ stat: p.stat, v: p.v }); }
          break;
        case 'pierce': cx.pierce[p.stat] = num(cx.pierce[p.stat]) + p.v; break;
        case 'dmgBonus': cx.bonus += p.v; break;
        case 'dmgPerStatDiff': cx.bonus += Math.min(num(p.cap), num(p.pctPer) * Math.max(0, num(G.S.all[p.stat]) - num(e.u[p.stat]))); break;
        case 'dmgPerUnit': cx.bonus += num(p.pct) * (G.drone ? 1 : 0); break;
        case 'perHitStack': cx.perHit.push({ stat: p.stat, v: p.v }); break;
        case 'lifesteal': cx.steal += p.v; break;
        case 'cond': if (condOK(G, p['if'])) prepare(G, s, p.then || [], cx, B); break;
        case 'comboFinale': cx.finale = p; break;
        case 'includeDrones': cx.drones = true; break;
        case 'nextAttack': S.next = { mods: (p.mods || []).map(function (m) { return { stat: m.stat, v: m.v }; }) }; B.say(s.name + ': đòn đánh kế tiếp được cường hóa.'); break;
        case 'mark': e.mark = { t: num(p.turns) + 1, mods: (p.mods || []).map(function (m) { return { stat: m.stat, v: m.v }; }) }; B.say('Mục tiêu bị đánh dấu ' + p.turns + ' lượt.'); break;
        case 'elemEffBonus': cx.elemBonus += p.v; break;
        case 'elemCopy': S.elemOverride = { to: 'weapon', from: p.frm, t: num(p.turns) + 1 }; B.say(s.name + ': Vũ khí mang hệ của Giáp thân ' + p.turns + ' lượt.'); break;
        case 'elemPick': cx.elemPick = p.n; break;
        case 'elemRes': B.say(s.name + ': +' + p.v + '% kháng nguyên tố ' + p.turns + ' lượt (địch hiện chưa dùng hệ nguyên tố).'); break;
        default: cx.after.push(p);
      }
    });
  }
  function applyStat(a, m) { var md = mode(m.stat); if (a[m.stat] != null || true) a[m.stat] = md === 'pct' ? num(a[m.stat]) * (1 + m.v / 100) : num(a[m.stat]) + m.v; }
  function kindOf(s) {
    var d = s.def, k = d.dmg.kind, txt = (d.effText || '') + ' ' + (d.dmgText || '');
    if (k === 'mAtk') return 'magic';
    if (d.weaponKind === 'bow' || /projAcc/.test(txt) || /droneCtl|droneHangar/.test(txt) || d.branch === 'MECHA') return 'projectile';
    return 'melee';
  }
  function doDamage(G, s, cx, B) {
    var d = s.def.dmg, S = rs(G), e = G.e, landed = 0, total = 0, kind = kindOf(s), parts = d.kind === 'mixed' ? [['melee', 'pAtk'], ['magic', 'mAtk']] : [[kind, d.kind]];
    B.lunge('pm', 'r'); B.vfx('#pm', '#em', s.r >= 4 ? '#ffd15c' : '#4de3ff', d.hits > 1 ? 'orb' : 'beam');
    var pre = S.next && S.next.mods; if (pre) { S.next = null; cx.hitMods = cx.hitMods.concat(pre); }
    var mul = d.mul + (cx.finale ? num(cx.finale.mulPerHit) * num(S.comboHits) : 0);
    for (var i = 0; i < d.hits && !killed(G); i++) {
      parts.forEach(function (pt) {
        if (killed(G)) return;
        var a = Object.assign({}, G.S.all), du = Object.assign({}, e.u);
        (d.scale || []).forEach(function (x) { a[pt[1]] = num(a[pt[1]]) + num(G.S.all[x.stat]) * num(x.pct) / 100; });
        cx.hitMods.concat(cx.perHit.map(function (h) { return { stat: h.stat, v: h.v * i }; }), e.mark ? e.mark.mods : []).forEach(function (m) { applyStat(a, m); });
        if (cx.finale) a.comboDmg = num(a.comboDmg) * num(cx.finale.comboDmgMul || 1);
        cx.defMods.forEach(function (m) { applyStat(du, m); });
        Object.keys(cx.pierce).forEach(function (k) { if (k !== 'shieldCap') du[k] = num(du[k]) * (1 - Math.min(100, cx.pierce[k]) / 100); });
        var share = parts.length > 1 ? 0.5 : 1, ex = { kind: pt[0], mul: mul * share, comboIdx: landed, outMul: 1 + cx.bonus / 100 };
        if (cx.elemBonus && VG.stats.hooks && VG.stats.hooks.element) { var em = num(VG.stats.hooks.element(null, null)) || 1; ex.elem = em > 1 ? 1 + (em - 1) * (1 + cx.elemBonus / 100) : em; }
        var r = VG.stats.attack(a, du, ex);
        if (!r.hit) { B.say(s.name + ': trượt (tỷ lệ trúng ' + Math.round(r.chance) + '%).'); B.pop('TRƯỢT', 'e', 'dmg'); return; }
        landed++; S.comboHits = num(S.comboHits) + 1; total += r.dmg; B.hitE(r.dmg, s.name, r.crit, Math.min(100, num(cx.pierce.shieldCap)) / 100);
      });
    }
    if (cx.drones && G.drone && !killed(G)) { var x = Math.round((num(G.drone.dmg) + 0.25 * num(G.atk)) * mul * (0.9 + Math.random() * 0.2)); total += x; B.hitE(x, G.drone.name || 'Drone'); }
    if (cx.steal && total > 0) { B.heal(Math.min(1, total * cx.steal / 100 / Math.max(1, G.max))); }
    return total;
  }
  function chance(G, base, bonus) { return Math.max(5, Math.min(95, VG.stats.statusChance(G.S.all, G.e.u, num(base) + num(bonus)))); }
  function afterOp(G, s, p, B) {
    var S = rs(G), e = G.e, cf = SKI().CFG, sc = (SKI().meta.statusCfg || {}).base || 60;
    var heal = function (frac) { B.heal(Math.min(1, frac)); };
    switch (p.op) {
      case 'status': {
        if (killed(G)) break; var nm = mech(p.id).n || p.id;
        if (e.st.immune > 0 && (p.id === 'stun' || p.id === 'freeze')) { B.say(e.name + ' đang miễn nhiễm ' + nm + '.'); break; }
        var ch = chance(G, sc, p.chanceBonus);
        if (Math.random() * 100 >= ch) { B.say(s.name + ': ' + nm + ' thất bại (' + Math.round(ch) + '%).'); break; }
        if (p.id === 'burn') e.st.burn = { t: p.turns, dot: Math.round(num(mech('burn').dotMul || 0.35) * num(G.S.all.mAtk)) };
        else e.st[p.id] = p.turns;   /* Choáng/Đóng băng/Câm: đếm bằng số LƯỢT ĐỊCH (giảm ở enemyTurn), không +1 */
        B.say(e.name + ' dính ' + nm + ' ' + p.turns + ' lượt.'); break;
      }
      case 'heal': {
        var h = num(p.pctMax) / 100 + (p.ofStat ? num(G.S.all[p.ofStat.stat]) * num(p.ofStat.pct) / 100 / Math.max(1, G.max) : 0);
        heal(h); if (p.who === 'team' && G.drone) G.drone.hp = Math.min(G.drone.max, G.drone.hp + Math.round(G.drone.max * Math.min(1, h)));
        if (p.who === 'team' && G.pet) G.pet.hp = Math.min(G.pet.max, G.pet.hp + Math.round(G.pet.max * Math.min(1, h))); break;
      }
      case 'hot': S.hots.push({ id: s.iid, name: s.name, pct: p.pctMax, t: p.turns + 1, scale: p.scaleStat }); B.say(s.name + ': hồi HP mỗi lượt trong ' + p.turns + ' lượt.'); break;
      case 'restore': { var v = Math.round(G.enMax * num(p.pctMax) / 100); G.en = Math.min(G.enMax, G.en + v); B.say(s.name + ': +' + v + ' năng lượng.'); break; }
      case 'drain': { var dv = Math.round(num(e.en) * num(p.pctCurrent) / 100); e.en = Math.max(0, e.en - dv); G.en = Math.min(G.enMax, G.en + dv); B.say(s.name + ': hút ' + dv + ' năng lượng của ' + e.name + '.'); break; }
      case 'shield': {
        if (!G.gear) { B.say('Cần trang bị lá chắn để nạp.'); break; }
        var sv = Math.round((p.ofStat || []).reduce(function (a, x) { return a + num(G.S.all[x.stat]) * num(x.pct) / 100; }, 0));
        G.sh = Math.min(Math.max(250, G.shMax), G.sh + sv); B.say(s.name + ': +' + sv + ' lá chắn.'); B.pop('+' + sv, 'p', 'sh'); break;
      }
      case 'heat': {
        var cap = num(G.S.mecha.ohCap), dv2 = p.mode === 'set' ? -G.heat : p.mode === 'flat' ? p.v : p.mode === 'pctCurrent' ? G.heat * p.v / 100 : cap * p.v / 100;
        B.setHeat(G.heat + Math.round(dv2)); break;
      }
      case 'heatConvert': if (G.heat >= p.heat) { B.setHeat(G.heat - p.heat); var cv = Math.round(G.enMax * num(p.toMpPctMax) / 100); G.en = Math.min(G.enMax, G.en + cv); B.say(s.name + ': đổi ' + p.heat + ' nhiệt thành ' + cv + ' năng lượng.'); } else B.say('Không đủ nhiệt để chuyển đổi.'); break;
      case 'cleanse': B.say(s.name + ': thanh lọc (Mecha hiện không dính Debuff nào).'); break;
      case 'dispel': case 'strip': {
        if (p.op === 'strip' && p.what === 'shield') { e.sh = 0; B.say(s.name + ': xóa lá chắn của ' + e.name + '.'); break; }
        if (num(e.en) >= 30) { e.en = Math.max(0, e.en - 30); B.say(s.name + ': giải trừ "Tụ lực" của ' + e.name + '.'); } else B.say(s.name + ': địch không có Buff nào để giải trừ.'); break;
      }
      case 'taunt': S.taunt = p.turns + 1; B.say(s.name + ': khiêu khích ' + p.turns + ' lượt (Drone không bị nhắm).'); break;
      case 'shareDamage': S.share = { pct: p.pct, t: p.turns + 1 }; B.say(s.name + ': chịu thay ' + p.pct + '% sát thương cho đồng minh ' + p.turns + ' lượt.'); break;
      case 'revive': S.revive = { hpPct: p.hpPct, clearHeat: !!p.clearHeat }; B.say(s.name + ': Phượng hoàng sẵn sàng (hồi sinh ' + p.hpPct + '% HP khi bị hạ).'); break;
      case 'antiHeal': e.st.anti = p.turns + 1; B.say(s.name + ': ' + e.name + ' bị cấm hồi phục ' + p.turns + ' lượt.'); break;
      case 'cdReduce': Object.keys(S.cd).forEach(function (k) { S.cd[k] = Math.max(0, S.cd[k] - p.n); }); B.say(s.name + ': giảm ' + p.n + ' lượt hồi chiêu.'); break;
      case 'extraTurn': S.extraPending = true; S.extraUsed = true; B.say(s.name + ': hành động thêm!'); break;
      case 'droneSacrifice': if (G.drone) { B.say('Drone tự hủy!'); G.drone = null; B.syncComps && B.syncComps(); } break;
      case 'lockDrone': S.droneLock = p.turns + 1; B.say('Skill Drone bị khóa ' + p.turns + ' lượt.'); break;
      case 'hpCost': { var c = Math.round(G.hp * num(p.pctCurrent) / 100); G.hp = Math.max(1, G.hp - c); B.say(s.name + ': hy sinh ' + c + ' HP.'); B.pop('-' + c, 'p', 'dmg'); break; }
      case 'comboFinale': case 'elemPick': break;
    }
  }
  /* Chạy 1 skill item (đã trừ NL + nhiệt cơ bản bởi battle.use). */
  SR.cast = function (s, B) {
    var G = B.G, S = rs(G), d = s.def, cx = { hitMods: [], defMods: [], pierce: {}, bonus: 0, perHit: [], steal: 0, finale: null, drones: false, elemBonus: 0, elemPick: 0, after: [] };
    if ((d.ops || []).some(function (p) { return p.op === 'hpCost'; })) afterOp(G, s, (d.ops || []).filter(function (p) { return p.op === 'hpCost'; })[0], B);
    var rest = (d.ops || []).filter(function (p) { return p.op !== 'hpCost'; });
    prepare(G, s, rest, cx, B);
    if (d.dmg) doDamage(G, s, cx, B); else { B.lunge('pm', 'r'); B.vfx('#pm', '#pm', '#e5a93c', 'support'); B.say(s.name + '!'); }
    cx.after.forEach(function (p) { if (!G.e.dead || p.op === 'extraTurn') afterOp(G, s, p, B); });
    S.cd[s.iid] = num(d.cd) > 0 ? d.cd + 1 : 1; /* cd tối thiểu 1: chống spam trong 1 lượt */
    B.refresh();
  };

  /* ===== Hết lượt Mecha / đầu lượt Mecha ===== */
  SR.endAct = function (G) {
    var S = rs(G);
    Object.keys(S.cd).forEach(function (k) { if (S.cd[k] > 0) S.cd[k]--; });
    S.buffs.forEach(function (b) { b.t--; }); S.buffs = S.buffs.filter(function (b) { return b.t > 0; });
    S.hots.forEach(function (h) { h.t--; }); S.hots = S.hots.filter(function (h) { return h.t > 0; });
    ['taunt', 'droneLock'].forEach(function (k) { if (S[k] > 0) S[k]--; });
    if (S.share) { S.share.t--; if (S.share.t <= 0) S.share = null; }
    if (S.elemOverride) { S.elemOverride.t--; if (S.elemOverride.t <= 0) S.elemOverride = null; }
    S.comboHits = 0; S.extraUsed = false;
    var e = G.e; if (e && e.deb) { var n0 = e.deb.length; e.deb.forEach(function (d) { d.t--; }); e.deb = e.deb.filter(function (d) { return d.t > 0; }); if (e.mark) { e.mark.t--; if (e.mark.t <= 0) e.mark = null; } if (e.st && e.st.anti > 0) e.st.anti--; if (e.st && e.st.silence > 0 && false) e.st.silence--; if (n0 !== e.deb.length) applyEnemy(G); }
  };
  SR.startTurn = function (B) {
    var G = B.G, S = rs(G);
    S.hots.forEach(function (h) { var f = num(h.pct) / 100 * (h.scale ? 1 + num(G.S.all[h.scale]) / 100 : 1); B.heal(Math.min(1, f)); });
    (S.pas || []).forEach(function (s) { (s.def.ops || []).forEach(function (p) { if (p.op === 'heatPerTurn') B.setHeat(G.heat + num(p.v)); }); });
  };
  SR.hasBuff = function (G, s) { return rs(G).buffs.some(function (b) { return b.sk === s.iid; }); };
  SR.takeExtra = function (G) { var S = rs(G); if (S.extraPending) { S.extraPending = false; return true; } return false; };

  /* ===== Lượt địch: DoT, bỏ lượt, câm ===== */
  SR.enemyTurn = function (B) {
    var G = B.G, e = G.e, st = e.st; if (!st) return false;
    e.silenced = st.silence > 0; if (st.silence > 0) st.silence--;
    if (st.immune > 0) st.immune--;
    if (st.burn && st.burn.t > 0) { B.hitE(st.burn.dot, 'Thiêu đốt'); st.burn.t--; if (st.burn.t <= 0) st.burn = null; if (e.dead) return true; }
    if (st.stun > 0) { st.stun--; st.immune = 1; B.say(e.name + ' bị Choáng, mất lượt!'); B.pace(); B.render(); return true; }
    if (st.freeze > 0) {
      st.freeze--; B.say(e.name + ' bị Đóng băng, mất lượt!');
      if (st.freeze <= 0) { var td = Math.round(num(mech('freeze').dotMul || 0.3) * num(G.S.all.mAtk)); B.hitE(td, 'Rã băng'); st.immune = 1; }
      B.pace(); B.render(); return true;
    }
    return false;
  };
  SR.enemySilenced = function (G) { return !!(G.e && G.e.silenced); };
  /* Hồi sinh (Phượng hoàng) khi HP về 0 hoặc nổ lõi. Trả true nếu đã cứu. */
  SR.tryRevive = function (B) {
    var G = B.G, S = rs(G); if (!S.revive) return false;
    var r = S.revive; S.revive = null; S.reviveUsed = true;
    G.hp = Math.max(1, Math.round(G.max * num(r.hpPct) / 100)); if (r.clearHeat) B.setHeat(0);
    B.say('🔥 Phượng hoàng hồi sinh Mecha với ' + G.hp + ' HP!'); B.pop('+' + G.hp, 'p', 'heal'); B.vfx('#pm', '#pm', '#ffb347', 'support'); return true;
  };
  /* Sát thương vào Drone/Pet: chia sẻ cho Mecha nếu có Share Damage. Trả phần Mecha phải chịu. */
  SR.shareOf = function (G, dd) { var S = rs(G); return S.share ? Math.round(dd * num(S.share.pct) / 100) : 0; };
  SR.droneProtected = function (G) { return rs(G).taunt > 0; };
  SR.droneLocked = function (G) { return rs(G).droneLock > 0; };

  /* ===== Hiển thị trạng thái (thanh buff của UI) ===== */
  SR.buffStates = function (G) {
    var S = rs(G), nm = function (k) { return SKI().meta && k; };
    var out = S.buffs.map(function (b) { return { id: 'sk_' + b.id, label: b.name, kind: 'good', el: 'Vô', stacks: 1, turns: b.t - 1, desc: (b.v >= 0 ? '+' : '') + b.v + (mode(b.stat) === 'flat' ? '' : '%') + ' ' + b.stat + '.' }; });
    S.hots.forEach(function (h) { out.push({ id: 'hot_' + h.id, label: h.name, kind: 'good', el: 'Mộc', stacks: 1, turns: h.t - 1, desc: 'Hồi ' + h.pct + '% HP mỗi lượt.' }); });
    if (S.taunt > 0) out.push({ id: 'taunt', label: 'Khiêu khích', kind: 'good', el: 'Kim', stacks: 1, turns: S.taunt - 1, desc: 'Drone/Pet không bị nhắm.' });
    if (S.share) out.push({ id: 'share', label: 'Chia sẻ sát thương', kind: 'good', el: 'Kim', stacks: 1, turns: S.share.t - 1, desc: 'Chịu thay ' + S.share.pct + '% sát thương cho đồng minh.' });
    if (S.revive) out.push({ id: 'revive', label: 'Phượng hoàng', kind: 'good', el: 'Hỏa', stacks: 1, turns: null, desc: 'Hồi sinh ' + S.revive.hpPct + '% HP khi bị hạ (1 lần).' });
    if (S.droneLock > 0) out.push({ id: 'dlock', label: 'Khóa Drone', kind: 'bad', el: 'Vô', stacks: 1, turns: S.droneLock - 1, desc: 'Skill Drone bị khóa.' });
    return out;
  };
  SR.enemyStates = function (G) {
    var e = G.e, out = []; if (!e || !e.st) return out;
    var add = function (id, label, t, desc) { out.push({ id: id, label: label, kind: 'bad', el: 'Vô', stacks: 1, turns: t == null ? null : Math.max(0, t), desc: desc }); };
    if (e.st.stun > 0) add('stun', 'Choáng', e.st.stun, 'Mất hành động kế tiếp.');
    if (e.st.freeze > 0) add('freeze', 'Đóng băng', e.st.freeze, 'Mất hành động kế tiếp, rã băng chịu sát thương.');
    if (e.st.silence > 0) add('silence', 'Câm lặng', e.st.silence, 'Không dùng được đòn nặng.');
    if (e.st.burn) add('burn', 'Thiêu đốt', e.st.burn.t, 'Mất ' + e.st.burn.dot + ' HP mỗi lượt.');
    if (e.st.anti > 0) add('anti', 'Cấm hồi phục', e.st.anti - 1, 'Không thể hồi phục.');
    if (e.mark) add('mark', 'Bị đánh dấu', e.mark.t - 1, 'Nhận thêm sát thương từ các nguồn.');
    (e.deb || []).forEach(function (d) { add('deb_' + d.id + d.stat, d.stat + ' ' + d.v + (mode(d.stat) === 'flat' ? '' : '%'), d.t - 1, 'Debuff chỉ số.'); });
    return out;
  };
  SR.passiveList = function (G) { return (rs(G).pas || []).map(function (s) { return { n: s.ic + ' ' + s.name, d: 'Nội tại — ' + s.d }; }); };
})(typeof window != 'undefined' ? window : globalThis);
