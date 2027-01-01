/* vg-skillrun.js — Chạy Skill Item trong trận (battle.html). Đợt 3.
   Nguồn skill: VG.skillitem.collectActive(save) = skill KHẢM trên trang bị ĐANG MẶC (sai loại / sai vũ khí / thiếu Ba lô → không hoạt động).
   Trận 1 đấu 1: Mecha (+Drone/Pet) vs 1 địch. who: self/ally/team → Mecha (team gồm cả Drone/Pet); enemy/enemies → địch.
   Điểm nối với battle.html qua đối tượng B = { G, say, pop, vfx, lunge, hitE(d,name,crit,igShield), heal(frac), setHeat(v), refresh(), pace(), render() }.
   Đợt 4 (cơ chế mới đợt 2: leaveHp, recoil, recharge, trickRoom, ohko, perishSong...): xem khối "Cơ chế mở rộng". Hệ số lấy từ meta.mechanics.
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
    return (sd.ops || []).some(function (p) { return p.op === 'droneSacrifice' || p.op === 'includeDrones' || p.op === 'lockDrone' || p.op === 'hitsFromStat' || (p.op === 'dmgPerUnit' && p.unit === 'drone'); });
  }
  SR.build = function (SV) {
    var act = [], pas = [];
    SKI().collectActive(SV).forEach(function (x) {
      var sd = SKI().scaled(x.def, x.lv), pa = !!sd.passive;
      var o = { id: x.iid, iid: x.iid, sid: x.sid, ilv: x.lv, item: true, name: sd.name, ic: sd.ic, type: sd.vgType, lv: 0, en: pa ? 0 : sd.cost.en, so: pa ? 0 : sd.cost.so,
        mul: sd.dmg ? sd.dmg.mul : 1, hits: sd.dmg ? sd.dmg.hits : 1, eff: effOf(sd), r: Math.max(1, SKI().rarity(sd)), slot: x.slot, eqid: x.eqid, def: sd, lvl: x.lv, passive: pa, needDrone: needDrone(sd),
        d: strip((sd.dmg ? 'Sát thương ×' + sd.dmg.mul + (sd.dmg.hits > 1 ? ' × ' + sd.dmg.hits + ' đòn' : '') + '. ' : '') + SKI().opTexts(sd).join('. ')) + (sd.cd ? ' (Hồi chiêu ' + sd.cd + ' lượt)' : '') };
      (pa ? pas : act).push(o);
    });
    act.sort(function (a, b) { return b.r - a.r; });
    return { act: act, pas: pas };
  };

  /* ===== Trạng thái trận ===== */
  SR.init = function (G, passives) {
    G.sk = { cd: {}, buffs: [], hots: [], next: null, taunt: 0, share: null, revive: null, reviveUsed: false, droneLock: 0, extraPending: false, extraUsed: false, comboHits: 0, pas: passives || [], elemTurns: 0, elemOverride: null,
      stacks: {}, recharge: 0, charge: 0, pend: [], trick: 0, absorb: null, bond: 0, perish: null, aftermath: null, wish: null, hh: 0, hurt: 0, prio: 0, encore: 0, lastHv: false, immune: null };
    SR.initEnemy(G);
  };
  SR.initEnemy = function (G) {
    var e = G.e; if (e && e.u) { e.u0 = Object.assign({}, e.u); e.spd0 = e.spd; e.deb = []; e.st = { stun: 0, freeze: 0, silence: 0, burn: null, poison: null, dot: null, anti: 0, immune: 0, lock: 0 }; e.mark = null; e.silenced = false; }
  };
  var rs = function (G) { return G.sk || (G.sk = { cd: {}, buffs: [], hots: [], pas: [] }); };

  /* ===== Chỉ số: nội tại + buff đi vào VG.stats (mods % lõi + cộng phẳng ST.skF) ===== */
  SR.statMods = function (G, base) {
    var pct = {}, flat = {}, S = rs(G), list = [];
    (S.pas || []).forEach(function (s) { (function w(ops) { (ops || []).forEach(function (p) { if (p.op === 'mod') list.push({ stat: p.stat, v: p.v }); else if (p.op === 'addStat') list.push({ stat: p.stat, v: p.v, flat: true }); else if (p.op === 'cond' && condOK(G, p['if'])) w(p.then); }); })(s.def.ops); });
    Object.keys(S.stacks || {}).forEach(function (k) { list.push({ stat: k, v: S.stacks[k] }); });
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
  function selfDebuff(G) { var S = rs(G); return !!G.overload || (S.buffs || []).some(function (b) { return b.v < 0; }); }
  function enemyDebuff(e) { var s = e.st || {}; return (e.deb || []).some(function (d) { return d.v < 0; }) || !!(s.burn || s.poison || s.dot || s.stun > 0 || s.freeze > 0 || s.silence > 0 || s.anti > 0); }
  function condOK(G, c) {
    var e = G.e; if (!e) return false;
    if (c === 'selfHasDebuff') return selfDebuff(G);
    if (c === 'targetHasDebuff') return enemyDebuff(e);
    if (c === 'actsAfterTarget') return num(G.spd) < num(e.spd);
    if (c === 'targetFaster') return num(e.spd) > num(G.spd);
    if (c === 'targetUsesDamage') return true;   /* địch 1v1 luôn tấn công */
    if (c === 'selfJustHit') return num(rs(G).hurt) > 0;
    if (c === 'targetShieldHigh') return num(e.sh) > 0 && num(e.sh) >= num(e.shMax) * num(mech('cond').shieldHighPct || 30) / 100;
    if (c === 'armorBroken') return num(e.sh) <= 0 || e.deb.some(function (d) { return d.stat === 'pDef' && d.v < 0; });
    if (c === 'actsBeforeTarget') return num(G.spd) > num(e.spd);
    if (c === 'targetHpBelow30') return e.hp < e.max * 0.3;
    if (c === 'distinctElements>=3') return Object.keys(wornEls(G)).length >= 3;
    return !!(VG.passive && VG.passive.cond(G, c));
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
    var hc = ops.filter(function (p) { return p.op === 'hpCost'; })[0]; if (hc && G.hp <= (hc.pctMax != null ? G.max * hc.pctMax / 100 : G.hp * hc.pctCurrent / 100) + 1) return 'Không đủ HP để hy sinh.';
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
          if (cx.charge && whoSelfish(p.who) && num(p.turns) > 0) { S.pend.push({ stat: p.stat, v: p.v, turns: p.turns }); break; }
          if (whoSelfish(p.who)) { if (num(p.turns) > 0) pushBuff(G, s, p); else cx.hitMods.push({ stat: p.stat, v: p.v }); }
          else { if (num(p.turns) > 0) addDeb(G, s.iid, p.stat, p.v, p.turns); else cx.defMods.push({ stat: p.stat, v: p.v }); }
          break;
        case 'pierce': cx.pierce[p.stat] = num(cx.pierce[p.stat]) + p.v; break;
        case 'dmgBonus': cx.bonus += p.v; break;
        case 'dmgPerStatDiff': cx.bonus += Math.min(num(p.cap), num(p.pctPer) * Math.max(0, p.dir === 'enemyFaster' ? num(e.u[p.stat]) - num(G.S.all[p.stat]) : num(G.S.all[p.stat]) - num(e.u[p.stat]))); break;
        case 'dmgPerUnit': cx.bonus += num(p.pct) * (p.unit === 'heat' ? num(G.heat) : (G.drone ? 1 : 0)); break;
        case 'leaveHp': cx.leave = true; break;
        case 'dmgVsStat': cx.vsStat = true; break;
        case 'ignoreBuff': cx.ignore = p.stats || []; break;
        case 'hitsFromStat': cx.hits = Math.max(1, Math.round(num(G.S.all && G.S.all[p.stat]) || num(G.S.mecha && G.S.mecha[p.stat]) || 1)); break;
        case 'priority': S.prio = Math.max(num(S.prio), num(p.speedPct)); break;
        case 'chargeTurn': cx.charge = p; S.charge = Math.max(1, num(p.n)); S.pend = []; B.say(s.name + ': tích tụ năng lượng ' + p.n + ' lượt.'); break;
        case 'elemAuto': { var wl = Object.keys(wornEls(G)); B.say(s.name + ': ' + (wl.length ? 'đòn đổi sang hệ ' + wl[0] + (p.mode === 'counter' ? ' (địch chưa có hệ nguyên tố nên chưa tính khắc chế)' : ' (hệ của trang bị đang mặc)') : 'chưa có trang bị hệ nguyên tố để đổi hệ') + '.'); break; }
        case 'perHitStack': cx.perHit.push({ stat: p.stat, v: p.v }); break;
        case 'lifesteal': cx.steal += p.v; break;
        case 'cond': if (condOK(G, p['if'])) prepare(G, s, p.then || [], cx, B); break;
        case 'comboFinale': cx.finale = p; break;
        case 'includeDrones': cx.drones = true; break;
        case 'nextAttack': if (s.def.dmg) { cx.deferNext = (p.mods || []).map(function (m) { return { stat: m.stat, v: m.v }; }); break; } S.next = { mods: (p.mods || []).map(function (m) { return { stat: m.stat, v: m.v }; }) }; B.say(s.name + ': đòn đánh kế tiếp được cường hóa.'); break;
        case 'mark': e.mark = { t: num(p.turns) + 1, mods: (p.mods || []).map(function (m) { return { stat: m.stat, v: m.v }; }) }; B.say('Mục tiêu bị đánh dấu ' + p.turns + ' lượt.'); break;
        case 'elemEffBonus': cx.elemBonus += p.v; break;
        case 'elemCopy': S.elemOverride = { to: p.to || 'weapon', from: p.frm, t: num(p.turns) + 1 }; B.say(s.name + ': ' + (p.to === 'armor' ? 'toàn bộ giáp mang hệ của Vũ khí' : 'Vũ khí mang hệ của Giáp thân') + ' ' + p.turns + ' lượt.'); break;
        case 'elemPick': cx.elemPick = p.n; break;
        case 'recoil': case 'onKill': case 'noConsecutive': break;   /* xử lý trong SR.cast */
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
    var d = s.def.dmg, S = rs(G), e = G.e, landed = 0, total = 0, kind = kindOf(s), parts = d.kind === 'mixed' ? [['melee', 'pAtk'], ['magic', 'mAtk']] : [[kind, d.kind]], hitsN = cx.hits || d.hits;
    B.lunge('pm', 'r'); B.vfx('#pm', '#em', s.r >= 4 ? '#ffd15c' : '#4de3ff', hitsN > 1 ? 'orb' : 'beam');
    var pre = S.next && S.next.mods; if (pre) { S.next = null; cx.hitMods = cx.hitMods.concat(pre); }
    var mul = d.mul + (cx.finale ? num(cx.finale.mulPerHit) * num(S.comboHits) : 0);
    for (var i = 0; i < hitsN && !killed(G); i++) {
      parts.forEach(function (pt) {
        if (killed(G)) return;
        var a = Object.assign({}, G.S.all), du = Object.assign({}, e.u);
        if (d.kind === 'pDef') a.pAtk = num(a.pDef);   /* Body Press: dùng pDef thay pAtk */
        (d.scale || []).forEach(function (x) { a[pt[1]] = num(a[pt[1]]) + num(G.S.all[x.stat]) * num(x.pct) / 100; });
        cx.hitMods.concat(cx.perHit.map(function (h) { return { stat: h.stat, v: h.v * i }; }), e.mark ? e.mark.mods : []).forEach(function (m) { applyStat(a, m); });
        if (cx.finale) a.comboDmg = num(a.comboDmg) * num(cx.finale.comboDmgMul || 1);
        cx.defMods.forEach(function (m) { applyStat(du, m); });
        if (cx.vsStat) du.mDef = num(e.u.pDef);   /* Psycho Cut: mAtk đối chiếu pDef */
        (cx.ignore || []).forEach(function (k) { if (e.u0 && e.u0[k] != null) du[k] = Math.min(num(du[k]), num(e.u0[k])); });
        Object.keys(cx.pierce).forEach(function (k) { if (k !== 'shieldCap') du[k] = num(du[k]) * (1 - Math.min(100, cx.pierce[k]) / 100); });
        var share = parts.length > 1 ? 0.5 : 1, ex = { kind: pt[0], mul: mul * share, comboIdx: landed, outMul: 1 + (cx.bonus + num(cx.phd) * i) / 100 };
        if (cx.elemBonus && VG.stats.hooks && VG.stats.hooks.element) { var em = num(VG.stats.hooks.element(null, null)) || 1; ex.elem = em > 1 ? 1 + (em - 1) * (1 + cx.elemBonus / 100) : em; }
        var r = VG.stats.attack(a, du, ex);
        if (!r.hit) { B.say(s.name + ': trượt (tỷ lệ trúng ' + Math.round(r.chance) + '%).'); B.pop('TRƯỢT', 'e', 'dmg'); return; }
        var dm = r.dmg; if (cx.leave) dm = Math.max(0, Math.min(dm, num(e.sh) + num(e.hp) - 1));   /* False Swipe: luôn để lại 1 HP */
        landed++; S.comboHits = num(S.comboHits) + 1; total += dm; B.hitE(dm, s.name, r.crit, Math.min(100, num(cx.pierce.shieldCap)) / 100);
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
        else if (p.id === 'poison') e.st.poison = { t: p.turns, dot: Math.round(num(mech('poison').dotMul || 0.3) * num(G.S.all.pAtk)) };
        else e.st[p.id] = p.turns;   /* Choáng/Đóng băng/Câm: đếm bằng số LƯỢT ĐỊCH (giảm ở enemyTurn), không +1 */
        B.say(e.name + ' dính ' + nm + ' ' + p.turns + ' lượt.'); if (VG.passive) VG.passive.onStatus(B, p.id); break;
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
        G.sh = Math.min(Math.max(250, G.shMax), G.sh + sv); B.say(s.name + ': +' + sv + ' lá chắn.'); B.pop('+' + sv, 'p', 'sh'); if (VG.passive) VG.passive.emit(B, 'shield', sv); break;
      }
      case 'heat': {
        var cap = num(G.S.mecha.ohCap), dv2 = p.mode === 'set' ? -G.heat : p.mode === 'flat' ? p.v : p.mode === 'pctCurrent' ? G.heat * p.v / 100 : cap * p.v / 100;
        B.setHeat(G.heat + Math.round(dv2)); break;
      }
      case 'heatConvert': if (G.heat >= p.heat) { B.setHeat(G.heat - p.heat); var cv = Math.round(G.enMax * num(p.toMpPctMax) / 100); G.en = Math.min(G.enMax, G.en + cv); B.say(s.name + ': đổi ' + p.heat + ' nhiệt thành ' + cv + ' năng lượng.'); } else B.say('Không đủ nhiệt để chuyển đổi.'); break;
      case 'cleanse': {
        var neg = S.buffs.filter(function (b) { return b.v < 0 && (!p.stats || p.stats.indexOf(b.stat) >= 0); }).slice(0, num(p.n) || 1);
        if (!neg.length) { B.say(s.name + ': thanh lọc (Mecha hiện không dính Debuff nào).'); break; }
        S.buffs = S.buffs.filter(function (b) { return neg.indexOf(b) < 0; }); B.refresh(); B.say(s.name + ': gỡ ' + neg.length + ' Debuff khỏi Mecha.'); if (VG.passive) VG.passive.emit(B, 'cleanse'); break;
      }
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
      case 'hpCost': { var c = p.pctMax != null ? Math.round(G.max * num(p.pctMax) / 100) : Math.round(G.hp * num(p.pctCurrent) / 100); G.hp = Math.max(1, G.hp - c); B.say(s.name + ': hy sinh ' + c + ' HP.'); B.pop('-' + c, 'p', 'dmg'); break; }
      case 'comboFinale': case 'elemPick': break;
      default: ext(G, s, p, B);
    }
  }

  /* ===== Cơ chế mở rộng (đợt 4): các op mới của Skill đợt 2 =====
     Hệ số lấy từ ops + meta.mechanics (draft). Trận 1 đấu 1: "đồng minh/đội" = Mecha (+Drone/Pet). */
  function wornBody(G) { var E = VG.element, t = E && E.T && E.T.tags, b = G.SVeq && G.SVeq.body, tag = t && b && t[b]; return tag && tag.element || ''; }
  function ext(G, s, p, B) {
    var S = rs(G), e = G.e;
    switch (p.op) {
      case 'randomStatus': { var ids = p.ids || []; if (ids.length) afterOp(G, s, { op: 'status', id: ids[Math.floor(Math.random() * ids.length)], who: 'enemy', turns: p.turns || 1, chanceBonus: p.chanceBonus }, B); break; }
      case 'statusByStat': { var L = ['burn', 'freeze', 'stun', 'silence', 'poison']; afterOp(G, s, { op: 'status', id: L[Math.floor(num(G.S.all[p.stat])) % L.length], who: 'enemy', turns: 1, chanceBonus: 20 }, B); break; }
      case 'dot': e.st.dot = { t: p.turns, pct: p.pctMaxHp }; B.say(s.name + ': ' + e.name + ' mất ' + p.pctMaxHp + '% HP tối đa mỗi lượt trong ' + p.turns + ' lượt.'); break;
      case 'endeavor': {
        var dm = Math.round(Math.min(Math.max(0, num(e.hp) - num(G.hp)), num(G.atk) * num(p.capPct) / 100));
        if (dm <= 0) { B.say(s.name + ': HP địch không cao hơn Mecha, không có tác dụng.'); break; }
        B.hitE(dm, s.name, false, 1); break;
      }
      case 'ohko': {
        if (killed(G)) break;
        if (e.boss) B.say(s.name + ': Boss miễn nhiễm kết liễu tức thì.');
        else if (Math.random() * 100 < num(p.chance)) { B.say(s.name + ': KẾT LIỄU TỨC THÌ!'); B.hitE(num(e.hp) + num(e.sh), s.name, true, 1); break; }
        else B.say(s.name + ': kết liễu thất bại (' + p.chance + '%).');
        if (p.else_status && !killed(G) && !(e.st.immune > 0)) { e.st[p.else_status] = num(p.else_turns) || 1; B.say(e.name + ' dính ' + (mech(p.else_status).n || p.else_status) + ' ' + e.st[p.else_status] + ' lượt.'); }
        break;
      }
      case 'finalGambit': { var x = Math.round(num(G.hp) * num(p.dmgPctCurrentHp) / 100); B.pop('-' + Math.max(0, G.hp - num(p.setHp || 1)), 'p', 'dmg'); G.hp = Math.max(1, num(p.setHp || 1)); B.say(s.name + ': dồn toàn bộ sinh mệnh (' + x + ' sát thương chuẩn).'); B.hitE(x, s.name, false, 1); break; }
      case 'shieldCost': { var sc = Math.round(num(G.sh) * num(p.pctCurrent) / 100); G.sh = Math.max(0, G.sh - sc); B.say(s.name + ': tiêu hao ' + sc + ' lá chắn.'); break; }
      case 'hpToMp': {
        var hl = Math.min(Math.round(G.max * num(p.hpPctMax) / 100), Math.max(0, G.hp - 1)), mp = Math.round(G.enMax * num(p.mpPctMax) / 100);
        G.hp -= hl; G.en = Math.min(G.enMax, G.en + mp); B.pop('-' + hl, 'p', 'dmg'); B.say(s.name + ': đổi ' + hl + ' HP lấy ' + mp + ' năng lượng.'); break;
      }
      case 'trickRoom': S.trick = p.turns + 1; B.say(s.name + ': thứ tự hành động bị đảo (chậm đánh trước) ' + p.turns + ' lượt.'); break;
      case 'haze': S.buffs = []; S.stacks = {}; e.deb = []; e.mark = null; applyEnemy(G); B.refresh(); B.say(s.name + ': xóa mọi Buff/Debuff chỉ số trên sân.'); break;
      case 'helpingHand': S.hh = num(p.pct); B.say(s.name + ': skill sát thương kế tiếp +' + p.pct + '%.'); break;
      case 'immune': S.immune = { ids: p.ids || [], t: p.turns + 1 }; B.say(s.name + ': đội miễn nhiễm trạng thái bất lợi ' + p.turns + ' lượt.'); break;
      case 'encore': S.encore = p.turns + 1; B.say(s.name + ': ' + e.name + ' bị ép lặp lại kiểu đòn vừa dùng ' + p.turns + ' lượt.'); break;
      case 'painSplit': { var av = Math.round((num(G.hp) + num(e.hp)) / 2); G.hp = Math.min(G.max, av); e.hp = Math.max(1, Math.min(e.max, av)); B.say(s.name + ': chia đều sinh lực — Mecha ' + Math.round(G.hp) + ' HP, ' + e.name + ' ' + Math.round(e.hp) + ' HP.'); break; }
      case 'delayedHeal': S.wish = { pct: p.pctMax, t: num(p.delay) + 1 }; B.say(s.name + ': gói hồi phục ' + p.pctMax + '% HP sẽ kích hoạt sau ' + p.delay + ' lượt.'); break;
      case 'snatch': {
        var sb = mech('snatch').buff || { stat: 'pAtk', v: 20, turns: 2 };
        if (num(e.en) >= 30) { e.en -= 30; pushBuff(G, s, { stat: sb.stat, v: sb.v, turns: sb.turns }); B.refresh(); B.say(s.name + ': cướp "Tụ lực" của ' + e.name + ' (+' + sb.v + '% ' + sb.stat + ' ' + sb.turns + ' lượt).'); }
        else B.say(s.name + ': địch không có Buff nào để cướp.'); break;
      }
      case 'swapMods': {
        var st = p.stats || [], mine = S.buffs.filter(function (b) { return st.indexOf(b.stat) >= 0; }), th = e.deb.filter(function (d) { return st.indexOf(d.stat) >= 0; });
        S.buffs = S.buffs.filter(function (b) { return mine.indexOf(b) < 0; }); e.deb = e.deb.filter(function (d) { return th.indexOf(d) < 0; });
        th.forEach(function (d) { S.buffs.push({ id: s.iid + ':sw:' + d.stat, sk: s.iid, name: s.name, stat: d.stat, v: d.v, t: d.t }); });
        mine.forEach(function (b) { e.deb.push({ id: s.iid + ':sw:' + b.stat, stat: b.stat, v: b.v, t: b.t }); });
        applyEnemy(G); B.refresh(); B.say(s.name + ': hoán đổi mức ' + st.join('/') + ' giữa Mecha và ' + e.name + (mine.length + th.length ? '.' : ' (cả hai đều chưa có thay đổi).')); break;
      }
      case 'recharge': S.recharge = num(p.n) || 1; B.say(s.name + ': Mecha sẽ nghỉ ' + S.recharge + ' lượt nạp năng lượng.'); break;
      case 'perishSong': S.perish = { t: num(p.turns) || 3 }; B.say(s.name + ': đếm ngược diệt vong ' + S.perish.t + ' lượt (dùng Xóa chỉ số / Giải trừ để hủy).'); break;
      case 'destinyBond': S.bond = p.turns + 1; B.say(s.name + ': liên kết định mệnh ' + p.turns + ' lượt.'); break;
      case 'aftermath': S.aftermath = num(p.pctMaxHp); B.say(s.name + ': cài kích nổ dư chấn ' + p.pctMaxHp + '% HP tối đa.'); break;
      case 'lockBuff': e.st.lock = p.turns + 1; B.say(s.name + ': ' + e.name + ' không thể nhận Buff ' + (p.stats || []).join('/') + ' ' + p.turns + ' lượt.'); break;
      case 'nullifyEquip': B.say(s.name + ': ' + e.name + ' không mang trang bị ' + p.slot + ' nên chưa có gì để vô hiệu.'); break;
      case 'nullifyStat': addDeb(G, s.iid + ':nl', p.stat, -100, p.turns); B.say(s.name + ': vô hiệu ' + p.stat + ' của ' + e.name + ' ' + p.turns + ' lượt.'); break;
      case 'elemAbsorb': S.absorb = { pct: p.healPct, t: p.turns + 1 }; B.say(s.name + ': sẵn sàng hấp thụ đòn cùng hệ giáp thân (' + p.turns + ' lượt).'); break;
    }
  }
  /* Chạy 1 skill item (đã trừ NL + nhiệt cơ bản bởi battle.use). */
  SR.cast = function (s, B) {
    var G = B.G, S = rs(G), d = s.def, ops = d.ops || [], cx = { hitMods: [], defMods: [], pierce: {}, bonus: 0, perHit: [], steal: 0, finale: null, drones: false, elemBonus: 0, elemPick: 0, after: [], hits: 0, leave: false, vsStat: false, ignore: null, deferNext: null, charge: null };
    var pa = S.pas || [], has = function (op) { return pa.some(function (q) { return (q.def.ops || []).some(function (o) { return o.op === op; }); }); };
    var statusy = function (p) { return p.op === 'status' || p.op === 'randomStatus' || p.op === 'statusByStat' || p.op === 'dot' || (p.op === 'mod' && p.stat === 'statusChance'); };
    var sheer = !!d.dmg && has('sheerForce');
    if (ops.some(function (p) { return p.op === 'hpCost'; })) afterOp(G, s, ops.filter(function (p) { return p.op === 'hpCost'; })[0], B);
    var rest = ops.filter(function (p) { return p.op !== 'hpCost' && !(sheer && statusy(p)); });
    prepare(G, s, rest, cx, B);
    if (d.dmg) {
      pa.forEach(function (q) { (q.def.ops || []).forEach(function (o) {
        if (o.op === 'technician' && d.dmg.mul <= num(o.mulMax)) cx.bonus += num(o.pct);
        else if (o.op === 'sheerForce') cx.bonus += num(o.pct);
        else if (o.op === 'sameElemBonus') { var el = d.elem || (d.req && d.req.element); if (el && wornEls(G)[el]) cx.bonus += num(o.pct); }
      }); });
      if (S.hh) { cx.bonus += S.hh; S.hh = 0; }
    }
    var total = 0, h0 = num(S.comboHits);
    if (d.dmg && VG.passive) { var pv = VG.passive.attack(G, s); cx.bonus += pv.bonus; cx.hitMods = cx.hitMods.concat(pv.mods); cx.phd = pv.perHit; }
    if (d.dmg) total = doDamage(G, s, cx, B); else { B.lunge('pm', 'r'); B.vfx('#pm', '#pm', '#e5a93c', 'support'); B.say(s.name + '!'); }
    if (cx.deferNext) { S.next = { mods: cx.deferNext }; B.say(s.name + ': đòn đánh kế tiếp được cường hóa (trúng chắc + chí mạng).'); }
    var rc = rest.filter(function (p) { return p.op === 'recoil'; })[0];
    if (rc && total > 0 && B.hitP) { var rv = Math.min(Math.round(total * num(rc.pctDealt) / 100 * (VG.passive ? VG.passive.recoilMul(G) : 1)), Math.max(0, num(G.hp) + num(G.sh) - 1)); if (rv > 0) { B.hitP(rv); B.say(s.name + ': phản chấn ' + rv + ' sát thương lên Mecha.'); } }
    var ko = rest.filter(function (p) { return p.op === 'onKill'; })[0];
    if (ko && G.e.dead) pushBuff(G, s, { stat: ko.stat, v: ko.v, turns: ko.turns || 9 });
    cx.after.forEach(function (p) { if (sheer && statusy(p)) return; if (!G.e.dead || p.op === 'extraTurn') afterOp(G, s, p, B); });
    S.cd[s.iid] = num(d.cd) > 0 ? d.cd + 1 : 1; /* cd tối thiểu 1: chống spam trong 1 lượt */
    if (rest.some(function (p) { return p.op === 'noConsecutive'; })) S.cd[s.iid] = Math.max(S.cd[s.iid], 2);   /* không dùng 2 lượt liên tiếp */
    if (VG.passive) VG.passive.acted(B, s, num(S.comboHits) - h0);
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
    if (S.prio) { G.atb = num(G.atb) + (num(mech('priority').boost) || 250) * S.prio / 100; S.prio = 0; }   /* Ưu tiên lượt: cộng ATB để hành động sớm hơn */
    ['trick', 'encore', 'bond'].forEach(function (k) { if (S[k] > 0) S[k]--; });
    if (S.absorb && --S.absorb.t <= 0) S.absorb = null;
    if (S.immune && --S.immune.t <= 0) S.immune = null;
    (S.pas || []).forEach(function (q) { (q.def.ops || []).forEach(function (o) {
      if (o.op === 'stackPerTurn') S.stacks[o.stat] = Math.min(num(o.cap), num(S.stacks[o.stat]) + num(o.v));
      else if (o.op === 'autoCleanse' && Math.random() * 100 < num(o.chance)) S.buffs = S.buffs.filter(function (b) { return b.v >= 0; });
    }); });
    S.hurt = 0; if (G.e && G.e.st && G.e.st.lock > 0) G.e.st.lock--;
    var e = G.e; if (e && e.deb) { var n0 = e.deb.length; e.deb.forEach(function (d) { d.t--; }); e.deb = e.deb.filter(function (d) { return d.t > 0; }); if (e.mark) { e.mark.t--; if (e.mark.t <= 0) e.mark = null; } if (e.st && e.st.anti > 0) e.st.anti--; if (e.st && e.st.silence > 0 && false) e.st.silence--; if (n0 !== e.deb.length) applyEnemy(G); }
  };
  SR.startTurn = function (B) {
    var G = B.G, S = rs(G);
    S.hots.forEach(function (h) { var f = num(h.pct) / 100 * (h.scale ? 1 + num(G.S.all[h.scale]) / 100 : 1); B.heal(Math.min(1, f)); });
    (S.pas || []).forEach(function (s) { (s.def.ops || []).forEach(function (p) { if (p.op === 'heatPerTurn') B.setHeat(G.heat + num(p.v)); }); });
    if (S.wish && --S.wish.t <= 0) { B.heal(Math.min(1, num(S.wish.pct) / 100)); B.say('Đèn hiệu cầu nguyện kích hoạt!'); S.wish = null; }
    if (S.perish && --S.perish.t <= 0) {
      S.perish = null; B.say('☠ Khúc hát diệt vong vang lên!');
      if (G.drone) { G.drone = null; B.syncComps && B.syncComps(); }
      if (mech('perishSong').perishSelf !== false) { G.hp = 0; if (!SR.tryRevive(B)) { B.lose && B.lose(); return 'over'; } }
      if (!G.e.dead) B.hitE(num(G.e.hp) + num(G.e.sh), 'Khúc hát diệt vong', false, 1);
      if (G.over || G.e.dead) return 'over';
    }
    if (S.charge > 0) { S.charge--; if (S.charge <= 0) { (S.pend || []).forEach(function (m) { pushBuff(G, { iid: 'chg', name: 'Tích tụ' }, { stat: m.stat, v: m.v, turns: num(m.turns) + 1 }); }); S.pend = []; B.refresh(); B.say('Tích tụ xong: các hiệu ứng được kích hoạt.'); } else B.say('Mecha đang tích tụ năng lượng…'); return 'skip'; }
    if (S.recharge > 0) { S.recharge--; B.say('Mecha nghỉ nạp năng lượng, mất lượt này.'); return 'skip'; }
    return '';
  };
  /* ===== Hook cho battle.html (đợt 4) ===== */
  SR.hurt = function (G) { rs(G).hurt = 1; };
  SR.trick = function (G) { return rs(G).trick > 0; };
  SR.pressure = function (G) { var m = 1; (rs(G).pas || []).forEach(function (q) { (q.def.ops || []).forEach(function (o) { if (o.op === 'pressure') m += num(o.mpPct) / 100; }); }); return m; };
  SR.encore = function (G, hv, can) { var S = rs(G); if (S.encore > 0) return !!(S.lastHv && can); S.lastHv = !!hv; return hv; };
  SR.inMul = function (G) {
    var S = rs(G), m = 1;
    (S.pas || []).forEach(function (q) { (q.def.ops || []).forEach(function (o) { if (o.op === 'fullHpReduce' && num(G.hp) >= num(G.max)) m *= 1 - num(o.pct) / 100; }); });
    if (S.absorb && G.e) { var be = wornBody(G), ee = G.e.elem || G.e.element; if (be && ee && be === ee) { m = 0; G.hp = Math.min(G.max, G.hp + Math.round(G.max * num(S.absorb.pct) / 100)); S.absorb = null; } }
    return m;
  };
  /* Khung gầm kiên cố: đang đầy HP mà bị đòn chí tử thì giữ lại 1 HP */
  SR.guard = function (G, hp0) {
    var S = rs(G); if (!(G.hp <= 0 && num(hp0) >= num(G.max))) return false;
    if (!(S.pas || []).some(function (q) { return (q.def.ops || []).some(function (o) { return o.op === 'sturdy'; }); })) return false;
    G.hp = 1; return true;
  };
  /* Mecha bị hạ (sau Phượng hoàng): Dư chấn + Liên kết định mệnh. Trả true nếu địch chết theo. */
  SR.onDeath = function (B) {
    var G = B.G, S = rs(G), e = G.e; if (!e || e.dead) return false;
    if (S.aftermath) { var x = Math.round(G.max * num(S.aftermath) / 100); S.aftermath = null; B.say('💥 Dư chấn: lõi phụ phát nổ, ' + x + ' sát thương chuẩn!'); B.hitE(x, 'Kích nổ dư chấn', false, 1); }
    if (!e.dead && S.bond > 0) { S.bond = 0; B.say('🔗 Liên kết định mệnh: ' + e.name + ' bị hạ theo!'); B.hitE(num(e.hp) + num(e.sh), 'Liên kết định mệnh', false, 1); }
    return !!e.dead;
  };
  SR.onWin = function (B) {
    var G = B.G, S = rs(G);
    (S.pas || []).forEach(function (q) { (q.def.ops || []).forEach(function (o) {
      if (o.op === 'endBattleHeal' && G.hp > 0) B.heal(Math.min(1, num(o.pctMax) / 100));
      else if (o.op === 'onKillStack' || o.op === 'onAnyKill') S.stacks[o.stat] = Math.min(num(o.cap) || 1e9, num(S.stacks[o.stat]) + num(o.v));
    }); });
  };
  SR.hasBuff = function (G, s) { return rs(G).buffs.some(function (b) { return b.sk === s.iid; }); };
  SR.takeExtra = function (G) { var S = rs(G); if (S.extraPending) { S.extraPending = false; return true; } return false; };

  /* ===== Lượt địch: DoT, bỏ lượt, câm ===== */
  SR.enemyTurn = function (B) {
    var G = B.G, e = G.e, st = e.st; if (!st) return false;
    e.silenced = st.silence > 0; if (st.silence > 0) st.silence--;
    if (st.immune > 0) st.immune--;
    if (st.burn && st.burn.t > 0) { B.hitE(st.burn.dot, 'Thiêu đốt'); st.burn.t--; if (st.burn.t <= 0) st.burn = null; if (e.dead) return true; }
    if (st.poison && st.poison.t > 0) { B.hitE(st.poison.dot, 'Nhiễm độc'); st.poison.t--; if (st.poison.t <= 0) st.poison = null; if (e.dead) return true; }
    if (st.dot && st.dot.t > 0) { B.hitE(Math.round(num(e.max) * num(st.dot.pct) / 100), 'Phân rã'); st.dot.t--; if (st.dot.t <= 0) st.dot = null; if (e.dead) return true; }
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
    if (S.trick > 0) out.push({ id: 'trick', label: 'Đảo thứ tự', kind: 'good', el: 'Vô', stacks: 1, turns: S.trick - 1, desc: 'Speed thấp hành động trước.' });
    if (S.bond > 0) out.push({ id: 'bond', label: 'Liên kết định mệnh', kind: 'good', el: 'Vô', stacks: 1, turns: S.bond - 1, desc: 'Nếu bị hạ, kẻ hạ gục bị hạ theo.' });
    if (S.aftermath) out.push({ id: 'after', label: 'Dư chấn', kind: 'good', el: 'Hỏa', stacks: 1, turns: null, desc: 'Nổ ' + S.aftermath + '% HP tối đa khi bị phá hủy.' });
    if (S.absorb) out.push({ id: 'absorb', label: 'Hấp thụ nguyên tố', kind: 'good', el: 'Vô', stacks: 1, turns: S.absorb.t - 1, desc: 'Đòn cùng hệ giáp thân hồi ' + S.absorb.pct + '% HP.' });
    if (S.wish) out.push({ id: 'wish', label: 'Đèn hiệu cầu nguyện', kind: 'good', el: 'Mộc', stacks: 1, turns: S.wish.t - 1, desc: 'Hồi ' + S.wish.pct + '% HP khi kích hoạt.' });
    if (S.perish) out.push({ id: 'perish', label: 'Diệt vong', kind: 'bad', el: 'Vô', stacks: 1, turns: S.perish.t, desc: 'Mọi đơn vị bị hạ khi hết đếm ngược.' });
    if (S.recharge > 0 || S.charge > 0) out.push({ id: 'rech', label: S.charge > 0 ? 'Tích tụ' : 'Nạp năng lượng', kind: 'bad', el: 'Vô', stacks: 1, turns: S.charge || S.recharge, desc: 'Mất lượt kế tiếp.' });
    if (S.droneLock > 0) out.push({ id: 'dlock', label: 'Khóa Drone', kind: 'bad', el: 'Vô', stacks: 1, turns: S.droneLock - 1, desc: 'Skill Drone bị khóa.' });
    return out;
  };
  SR.enemyStates = function (G) {
    var e = G.e, out = []; if (!e || !e.st) return out;
    var add = function (id, label, t, desc) { out.push({ id: id, label: label, kind: 'bad', el: 'Vô', stacks: 1, turns: t == null ? null : Math.max(0, t), desc: desc }); };
    if (e.st.stun > 0) add('stun', 'Choáng', e.st.stun, 'Mất hành động kế tiếp.');
    if (e.st.freeze > 0) add('freeze', 'Đóng băng', e.st.freeze, 'Mất hành động kế tiếp, rã băng chịu sát thương.');
    if (e.st.silence > 0) add('silence', 'Câm lặng', e.st.silence, 'Không dùng được đòn nặng.');
    if (e.st.poison) add('poison', 'Nhiễm độc', e.st.poison.t, 'Mất ' + e.st.poison.dot + ' HP mỗi lượt.');
    if (e.st.dot) add('dot', 'Phân rã', e.st.dot.t, 'Mất ' + e.st.dot.pct + '% HP tối đa mỗi lượt.');
    if (e.st.burn) add('burn', 'Thiêu đốt', e.st.burn.t, 'Mất ' + e.st.burn.dot + ' HP mỗi lượt.');
    if (e.st.anti > 0) add('anti', 'Cấm hồi phục', e.st.anti - 1, 'Không thể hồi phục.');
    if (e.mark) add('mark', 'Bị đánh dấu', e.mark.t - 1, 'Nhận thêm sát thương từ các nguồn.');
    (e.deb || []).forEach(function (d) { add('deb_' + d.id + d.stat, d.stat + ' ' + d.v + (mode(d.stat) === 'flat' ? '' : '%'), d.t - 1, 'Debuff chỉ số.'); });
    return out;
  };
  SR.passiveList = function (G) { return (rs(G).pas || []).map(function (s) { return { n: s.ic + ' ' + s.name, d: 'Nội tại — ' + s.d }; }); };
})(typeof window != 'undefined' ? window : globalThis);
