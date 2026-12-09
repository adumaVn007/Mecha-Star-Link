// Test cơ chế mới (đợt 2 skill → runtime đợt 4) — chạy: node tools/test-skill-mech.mjs
import fs from 'fs';
globalThis.window = undefined;
const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const load = f => new Function(rd(f)).call(globalThis);
['vg-grade.js', 'vg-core.js', 'vg-stats.js', 'vg-skillitem.js', 'vg-skillrun.js', 'vg-bag.js'].forEach(load);
const V = globalThis.VG, SK = V.skillitem, SR = V.skillrun, GM = V.game, ST_ = V.stats;
const J = JSON.parse(rd('database/skill-items.json')), EL = JSON.parse(rd('database/elements.json'));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗', m); } };
SK.setData(J, EL);
const fresh = () => { const S = GM.defaults({ id: 't', spawn: { x: 1, y: 1 } }); V.bag.init(S); return S; };
function mk(pas = [], ehp = 1e9, boss = false) {
  const Sv = fresh(); ST_.migrate(Sv); const G = { ST: { p: Object.assign({}, Sv.p, { bonus: {} }), eqB: {} }, gear: true, heat: 0, overload: false, buffs: [], combo: 0, SVeq: {}, atb: 0 };
  G.ST.p.gear = true; G.S = ST_.fromState(G.ST, { overload: false, mods: {} }); const c = G.S.core;
  Object.assign(G, { max: c.hp, hp: c.hp, enMax: c.mp, en: c.mp, atk: c.pAtk, spd: c.speed, shMax: G.S.comb.shieldCap, sh: 0, drone: { name: 'Drone', hp: 90, max: 90, dmg: 30 } });
  G.e = { name: 'Sói', hp: ehp, max: ehp, sh: 0, shMax: 500, en: 60, enMax: 60, spd: 60, atk: 80, dead: false, boss }; G.e.u = ST_.unitFromMonster({}, G.e.atk, 20);
  const log = []; let lost = false, hurt = 0;
  const B = { get G() { return G; }, say: t => log.push(t), pop() {}, vfx() {}, lunge() {}, refresh() {}, pace() {}, render() {}, setHeat: v => { G.heat = Math.max(0, Math.round(v)); },
    hitE: (d, n, c, ig) => { const e = G.e; if (e.dead) return; const ab = Math.min(e.sh, Math.round(d * (1 - (ig || 0)))); e.sh -= ab; e.hp -= d - ab; if (e.hp <= 0) { e.hp = 0; e.dead = true; G.over = true; } },
    hitP: d => { hurt += d; G.hp -= d; }, heal: p => { G.hp = Math.min(G.max, G.hp + Math.round(G.max * p)); }, lose: () => { lost = true; G.over = true; } };
  const o = id => { const sd = SK.scaled(SK.def(id), 1); return { iid: 'sk:' + id, sid: id, item: true, name: sd.name, ic: sd.ic, def: sd, r: 3, en: 0, so: 0, passive: !!sd.passive, needDrone: false }; };
  SR.init(G, pas.map(o)); return { G, B, o, log, get lost() { return lost; }, get hurt() { return hurt; } };
}
const cast = (T, id) => SR.cast(T.o(id), T.B);

// False Swipe: không hạ chết
{ const T = mk([], 50); for (let i = 0; i < 20; i++) cast(T, 'CMB_020'); ok(!T.G.e.dead && T.G.e.hp >= 1, 'leaveHp: địch còn ≥1 HP'); }
// Phản chấn
{ const T = mk(); const hp0 = T.G.hp; for (let i = 0; i < 5; i++) { cast(T, 'WPN_HAM_007'); SR.endAct(T.G); } ok(T.hurt > 0 && T.G.hp >= 1 && T.G.hp < hp0, 'recoil: Mecha chịu phản chấn, không tự chết'); }
// Nghỉ nạp
{ const T = mk(); cast(T, 'SPC_017'); ok(SR.startTurn(T.B) === 'skip' && SR.startTurn(T.B) === '', 'recharge: mất đúng 1 lượt'); }
// Tích tụ
{ const T = mk(); cast(T, 'SPC_024'); ok(!SR.buffStates(T.G).some(b => /mAtk/.test(b.desc)), 'chargeTurn: chưa có buff ngay'); ok(SR.startTurn(T.B) === 'skip' && SR.buffStates(T.G).some(b => /mAtk/.test(b.desc)), 'chargeTurn: sau 1 lượt tích tụ mới có buff'); }
// Đảo thứ tự
{ const T = mk(); cast(T, 'SUP_020'); ok(SR.trick(T.G), 'trickRoom bật'); for (let i = 0; i < 4; i++) SR.endAct(T.G); ok(!SR.trick(T.G), 'trickRoom hết sau 3 lượt'); }
// OHKO
{ const r = Math.random; Math.random = () => 0; const T = mk([], 1e9, false); cast(T, 'SPC_028'); ok(T.G.e.dead, 'ohko: kết liễu địch thường'); const B2 = mk([], 1e9, true); cast(B2, 'SPC_028'); ok(!B2.G.e.dead, 'ohko: Boss miễn nhiễm'); Math.random = r; }
{ const r = Math.random; Math.random = () => 0.99; const T = mk(); T.G.e.st.immune = 0; cast(T, 'SPC_029'); ok(!T.G.e.dead && T.G.e.st.freeze === 2, 'ohko thất bại → Đóng băng 2 lượt'); Math.random = r; }
// Diệt vong
{ const T = mk(); cast(T, 'SPC_021'); let r = ''; for (let i = 0; i < 3 && r !== 'over'; i++) r = SR.startTurn(T.B); ok(r === 'over' && T.G.e.dead === false && T.lost, 'perishSong (perishSelf): Mecha bị hạ khi hết đếm ngược'); }
{ const T = mk(); J.meta.mechanics.perishSong.perishSelf = false; cast(T, 'SPC_021'); for (let i = 0; i < 3; i++) SR.startTurn(T.B); ok(T.G.e.dead && !T.lost, 'perishSong (perishSelf=false): chỉ địch bị hạ'); J.meta.mechanics.perishSong.perishSelf = true; }
// Liên kết định mệnh + Dư chấn
{ const T = mk(); cast(T, 'SPC_022'); T.G.hp = 0; ok(SR.onDeath(T.B) && T.G.e.dead, 'destinyBond: địch bị hạ theo'); }
{ const T = mk([], 1000); cast(T, 'MCH_020'); T.G.hp = 0; SR.onDeath(T.B); ok(T.G.e.hp < 1000, 'aftermath: gây sát thương chuẩn khi bị phá hủy'); }
// Nội tại
{ const T = mk(['PAS_018']); const hp0 = T.G.hp; T.G.hp = 0; ok(SR.guard(T.G, hp0) && T.G.hp === 1, 'sturdy: giữ lại 1 HP khi đầy máu'); T.G.hp = 0; ok(!SR.guard(T.G, hp0 - 1), 'sturdy: không áp khi chưa đầy máu'); }
{ const T = mk(['PAS_029']); ok(Math.abs(SR.inMul(T.G) - 0.6) < 1e-9, 'fullHpReduce: -40% khi đầy HP'); T.G.hp -= 1; ok(SR.inMul(T.G) === 1, 'fullHpReduce: tắt khi mất máu'); }
{ const T = mk(['PAS_032']); T.G.hp = Math.round(T.G.max * .5); const h0 = T.G.hp; SR.onWin(T.B); ok(T.G.hp > h0, 'endBattleHeal: hồi cuối trận'); }
{ const T = mk(['PAS_023']); for (let i = 0; i < 8; i++) SR.endAct(T.G); ok(T.G.sk.stacks.speed === 50, 'stackPerTurn: cộng dồn tối đa 50%'); const m = SR.statMods(T.G, T.G.S.all); ok(Object.keys(m.pct).concat(Object.keys(m.flat)).length > 0, 'stackPerTurn vào statMods'); }
{ const T = mk(['PAS_021']); const a = SR.statMods(T.G, T.G.S.all); T.G.sk.buffs.push({ id: 'x', sk: 'x', name: 'x', stat: 'pDef', v: -20, t: 2 }); const b = SR.statMods(T.G, T.G.S.all); ok(JSON.stringify(a) !== JSON.stringify(b), 'guts: +pAtk khi dính debuff'); }
{ const T = mk(['PAS_031']); ok(Math.abs(SR.pressure(T.G) - 1.25) < 1e-9, 'pressure: +25% mp'); }
{ const T = mk(['PAS_025']); T.G.sk.buffs.push({ id: 'x', sk: 'x', name: 'x', stat: 'pDef', v: -20, t: 3 }); const r = Math.random; Math.random = () => 0; SR.endAct(T.G); Math.random = r; ok(!T.G.sk.buffs.some(b => b.v < 0), 'autoCleanse: xóa debuff'); }
// Hỗ trợ / cơ chế khác
{ const T = mk(); T.G.max = 1000; T.G.hp = 100; T.G.e.hp = 300; T.G.e.max = 1000; cast(T, 'SUP_025'); ok(T.G.hp === 200 && T.G.e.hp === 200, 'painSplit: chia đều'); }
{ const T = mk(); T.G.sk.buffs.push({ id: 'a', sk: 'a', name: 'a', stat: 'pAtk', v: 30, t: 3 }); cast(T, 'SUP_021'); ok(T.G.sk.buffs.length === 0, 'haze: xóa buff'); }
{ const T = mk(); T.G.sk.buffs.push({ id: 'a', sk: 'a', name: 'a', stat: 'pAtk', v: 30, t: 3 }); cast(T, 'SUP_033'); ok(!T.G.sk.buffs.length && T.G.e.deb.some(d => d.stat === 'pAtk' && d.v === 30), 'swapMods: chuyển buff sang địch'); }
{ const T = mk(); cast(T, 'SUP_031'); ok(T.G.sk.buffs.some(b => b.stat === 'pAtk') && T.G.e.en === 30, 'snatch: cướp Tụ lực'); }
{ const T = mk(); T.G.hp = 10; cast(T, 'SUP_028'); SR.startTurn(T.B); ok(T.G.hp === 10, 'delayedHeal: chưa hồi ngay'); SR.startTurn(T.B); ok(T.G.hp > 10, 'delayedHeal: hồi sau 1 lượt'); }
{ const T = mk(); cast(T, 'SUP_022'); ok(T.G.sk.hh === 40, 'helpingHand ghi nhận'); cast(T, 'CMB_001'); ok(T.G.sk.hh === 0, 'helpingHand dùng cho skill kế tiếp'); }
{ const T = mk(); T.G.hp = Math.round(T.G.max * .8); const en0 = T.G.en = 0; cast(T, 'MCH_032'); ok(T.G.en > 0 && T.G.hp < Math.round(T.G.max * .8), 'hpToMp: đổi HP lấy năng lượng'); }
{ const T = mk(); T.G.sh = 100; cast(T, 'MCH_031'); ok(T.G.sh <= 80 + 1e-9, 'shieldCost: -20% khiên'); }
{ const T = mk(); T.G.hp = 500; T.G.e.hp = 1e6; T.G.e.max = 1e6; cast(T, 'SPC_026'); ok(T.G.hp === 1 && T.G.e.hp === 1e6 - 500, 'finalGambit: sát thương chuẩn = HP hiện tại, HP về 1'); }
{ const T = mk(); T.G.hp = 10; T.G.e.hp = 1000; T.G.e.max = 1000; cast(T, 'CMB_021'); ok(T.G.e.hp < 1000, 'endeavor: kéo HP địch xuống'); }
{ const T = mk(); cast(T, 'WPN_HAM_010'); ok(T.G.sk.cd['sk:WPN_HAM_010'] >= 2, 'noConsecutive: cd ≥ 2'); }
{ const T = mk(); cast(T, 'CMB_023'); const a0 = T.G.atb; SR.endAct(T.G); ok(T.G.atb > a0, 'priority: cộng ATB'); }
{ const T = mk(); for (let i = 0; i < 12; i++) cast(T, 'CMB_036'); ok(T.G.e.hp < 1e9, 'dmgFromStat (Body Press) gây sát thương'); }
{ const T = mk(); cast(T, 'MCH_030'); cast(T, 'CMB_035'); ok(true, 'hitsFromStat/ComboAxel không lỗi'); }
{ const T = mk(); const r = Math.random; Math.random = () => 0; T.G.e.st.immune = 0; for (let i = 0; i < 3; i++) cast(T, 'WPN_SWD_012'); Math.random = r; ok(T.G.e.st.poison, 'poison: gây Nhiễm độc'); const hp = T.G.e.hp; SR.enemyTurn(T.B); ok(T.G.e.hp < hp, 'poison: mất HP mỗi lượt địch'); }
{ const T = mk(); cast(T, 'ELM_031'); ok(T.G.e.st.dot, 'dot: ghi nhận phân rã'); const hp = T.G.e.hp; SR.enemyTurn(T.B); ok(T.G.e.hp < hp, 'dot: mất % HP tối đa'); }
{ const T = mk(['PAS_020']); const r = Math.random; Math.random = () => 0; T.G.e.st.immune = 0; cast(T, 'ELM_022'); Math.random = r; ok(!T.G.e.st.burn, 'sheerForce: vô hiệu hiệu ứng phụ'); }
// Toàn bộ skill đợt 2: không NaN, trạng thái hợp lệ
let n = 0; J.skills.slice(120).forEach(def => { const T = mk(def.passive ? [def.id] : []); try { if (def.passive) { SR.statMods(T.G, T.G.S.all); SR.startTurn(T.B); SR.endAct(T.G); SR.inMul(T.G); } else { cast(T, def.id); SR.buffStates(T.G); SR.enemyStates(T.G); SR.endAct(T.G); SR.enemyTurn(T.B); SR.startTurn(T.B); } ['hp', 'en', 'sh', 'heat'].forEach(k => ok(isFinite(T.G[k]), def.id + ' ' + k + ' NaN')); n++; } catch (e) { ok(false, def.id + ' lỗi: ' + e.message); } });
ok(n === 120, 'chạy đủ 120 skill đợt 2: ' + n);
console.log(bad ? `\n${bad} lỗi` : 'OK: cơ chế mới đợt 2 (' + n + ' skill + các kịch bản hành vi)'); process.exit(bad ? 1 : 0);
