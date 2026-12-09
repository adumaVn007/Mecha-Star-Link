// Test đợt 3: Socket / khảm / tháo / nâng cấp / chạy skill trong trận — chạy: node tools/test-skill-run.mjs
import fs from 'fs';
globalThis.window = undefined;
const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const load = f => new Function(rd(f)).call(globalThis);
['vg-core.js', 'vg-stats.js', 'vg-skillitem.js', 'vg-skillrun.js', 'vg-bag.js'].forEach(load);
const V = globalThis.VG, BG = V.bag, SK = V.skillitem, SR = V.skillrun, GM = V.game, ST_ = V.stats;
const J = JSON.parse(rd('database/skill-items.json')), EL = JSON.parse(rd('database/elements.json')), MS = JSON.parse(rd('database/mecha-studio.json'));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗', m); } };
SK.setData(J, EL); BG.setLegacy({}); BG.setLib(MS);
const EQ = {}; MS.equips.forEach(e => EQ[e.id] = e); SK.setEquipLookup(id => EQ[id] || null);
const fresh = () => { const S = GM.defaults({ id: 't', spawn: { x: 1, y: 1 } }); BG.init(S); return S; };

// --- dữ liệu: 12 skill cũ Utopia đã gỡ
ok(MS.equips.filter(e => e.id.startsWith('utopia_')).every(e => !(e.skills && e.skills.length)), 'Utopia không còn skill cũ');
ok(fs.existsSync(new URL('../database/backup/utopia-old-skills.json', import.meta.url)), 'có bản sao lưu skill cũ');
// --- cấu hình cấp
ok(SK.CFG.maxUp === 5 && SK.CFG.pct === 5 && SK.lvMax(SK.def('CMB_001')) === 6, 'cấp tối đa 5 lần nâng (Lv6)');
ok(Math.abs(SK.lvMul(6, SK.def('CMB_001')) - 1.25) < 1e-9, '5 lần × 5% = +25%');
const pas = J.skills.find(s => s.passive); ok(SK.lvMul(6, pas) === 1, 'nội tại không tăng');
ok(Math.abs(SK.scaled(SK.def('CMB_001'), 6).dmg.mul - SK.def('CMB_001').dmg.mul * 1.25) < 0.01, 'scaled() nhân hệ số sát thương');
const m1 = J.skills.find(s => s.ops.some(o => o.op === 'mod' && o.turns > 0)), op0 = m1.ops.find(o => o.op === 'mod' && o.turns > 0);
ok(Math.abs(SK.scaled(m1, 6).ops.find(o => o.op === 'mod' && o.turns > 0).v - op0.v * 1.25) < 0.011 && SK.scaled(m1, 6).ops.find(o => o.op === 'mod' && o.turns > 0).turns === op0.turns, 'scaled() nhân số liệu, giữ nguyên số lượt');
// --- khảm / tháo
let S = fresh(); SK.CFG.defaultTier = 1;
const wp = { ...EQ.utopia_weapon, tier: 3 }; EQ.utopia_weapon = wp;       // 3 Socket cho test
S.eq.weapon = 'utopia_weapon'; S.inv.utopia_head = 1;
const swordSkill = J.skills.find(s => s.equip.includes('weapon') && s.weaponKind === 'sword' && !s.passive && !Object.keys(JSON.stringify(s.ops).match(/"stat":"(hp|mp)"/g) || {}).length);
const mk = sid => BG.add(S, sid, 1).ids[0];
const a = mk(swordSkill.id), r1 = SK.install(S, 'utopia_weapon', a);
ok(r1.ok && !S.inv[a] && S.sock.utopia_weapon[0] === a, 'khảm vào vũ khí kiếm');
ok(!SK.install(S, 'utopia_weapon', a).ok, 'không khảm lại skill đang khảm');
const a2 = mk(swordSkill.id); ok(!SK.install(S, 'utopia_weapon', a2).ok, 'không khảm trùng skill trên cùng trang bị');
const head = J.skills.find(s => s.equip.length === 1 && s.equip[0] === 'head' && !s.passive) || J.skills.find(s => !s.equip.includes('weapon'));
const h1 = mk(head.id); ok(!SK.install(S, 'utopia_weapon', h1).ok && /không khảm được/.test(SK.install(S, 'utopia_weapon', h1).msg), 'sai slot bị từ chối');
const bow = J.skills.find(s => s.weaponKind === 'bow'); const b1 = mk(bow.id); ok(!SK.install(S, 'utopia_weapon', b1).ok, 'cung không khảm vào kiếm');
S.inv.utopia_arm = 1; const noEq = J.skills.find(s => s.equip.includes('arm') && !s.equip.includes('weapon')); ok(SK.install(S, 'utopia_arm', mk(noEq.id)).ok === false || SK.socketsOf(S, EQ.utopia_arm).open >= 1, 'Hoàng Giai = 1 Socket');
// tháo
ok(!SK.uninstall(S, 'utopia_weapon', 0, BG).ok && S.sock.utopia_weapon[0] === a, 'tháo cần Phù Tháo Khảm');
S.inv.sk_remover = 2; S.skI[a].lv = 4;
const un = SK.uninstall(S, 'utopia_weapon', 0, BG); ok(un.ok && S.inv[a] === 1 && S.skI[a].lv === 4 && S.inv.sk_remover === 1 && !S.sock.utopia_weapon[0], 'tháo: giữ Level, trừ 1 Phù');
const fullCap = BG.CAP; SK.install(S, 'utopia_weapon', a); BG.CAP = BG.used(S); const un2 = SK.uninstall(S, 'utopia_weapon', 0, BG); BG.CAP = fullCap;
ok(!un2.ok && S.sock.utopia_weapon[0] === a && S.inv.sk_remover === 1, 'túi đầy: không tháo, không mất Phù');
ok(SK.gc(S) >= 0 && S.skI[a], 'gc giữ skill đang khảm');
// --- nâng cấp
S.inv.sk_essence = 3; S.skI[a].lv = 1; let up = SK.upgrade(S, a); ok(up.ok && S.skI[a].lv === 2 && S.inv.sk_essence === 2, 'nâng lần 1 tốn 1 Tinh Hoa');
up = SK.upgrade(S, a); ok(up.ok && S.skI[a].lv === 3 && !S.inv.sk_essence, 'nâng lần 2 tốn 2');
ok(!SK.upgrade(S, a).ok && S.skI[a].lv === 3, 'thiếu vật phẩm: không nâng');
S.inv.sk_essence = 99; for (let i = 0; i < 9; i++) SK.upgrade(S, a); ok(S.skI[a].lv === 6 && !SK.upgrade(S, a).ok, 'tối đa 5 lần nâng');
const pi = mk(pas.id); ok(!SK.upgrade(S, pi).ok && /Nội tại/.test(SK.upgrade(S, pi).msg), 'nội tại không nâng cấp');
// --- collectActive: chỉ skill khảm trên trang bị đang mặc
S.skI[a].lv = 2; ok(SK.collectActive(S).some(x => x.iid === a && x.lv === 2), 'skill khảm trên đồ đang mặc hoạt động, giữ Lv');
S.eq = {}; ok(SK.collectActive(S).length === 0, 'tháo đồ ra: skill ngừng hoạt động');
S.eq.weapon = 'utopia_weapon';
// --- ép tương thích cho cả 120 skill
let unusable = []; J.skills.forEach(s => { if (!['head','body','shoulder','arm','glove','leg','boot','weapon','backpack','wing','pet','drone'].some(sl => SK.compat(s, { id: 'x', slot: sl, weaponKind: s.weaponKind || '' }).ok)) unusable.push(s.id); });
ok(unusable.length === 0, 'mọi skill khảm được ít nhất 1 slot: ' + unusable.join(','));

// --- chạy trong trận: thi triển cả 120 skill
function battleG(SV) {
  ST_.migrate(SV); const G = { ST: { p: Object.assign({}, SV.p, { bonus: {} }), eqB: {} }, gear: true, heat: 0, overload: false, buffs: [], combo: 0, SVeq: SV.eq };
  G.ST.p.gear = true; G.S = ST_.fromState(G.ST, { overload: false, mods: {} });
  const c = G.S.core; G.max = c.hp; G.hp = c.hp; G.enMax = c.mp; G.en = c.mp; G.atk = c.pAtk; G.spd = c.speed; G.shMax = G.S.comb.shieldCap; G.sh = 0; G.drone = { name: 'Drone', hp: 90, max: 90, dmg: 30 };
  G.e = { name: 'Sói', hp: 1e9, max: 1e9, sh: 500, shMax: 500, en: 60, enMax: 60, spd: 60, atk: 80, dead: false }; G.e.u = ST_.unitFromMonster({}, G.e.atk, 20);
  return G;
}
const logs = []; let cnt = 0;
const mkB = G => ({ get G() { return G; }, say: t => logs.push(t), pop() {}, vfx() {}, lunge() {}, hitE: (d, n, c, ig) => { const e = G.e; if (e.dead) return; const ab = Math.min(e.sh, Math.round(d * (1 - (ig || 0)))); e.sh -= ab; e.hp -= d - ab; if (!(d >= 0)) throw new Error('dmg NaN'); },
  heal: p => { G.hp = Math.min(G.max, G.hp + Math.round(G.max * p)); }, setHeat: v => { G.heat = Math.max(0, Math.round(v)); }, refresh() { }, pace() { }, render() { } });
J.skills.forEach(def => {
  const Sv = fresh(); Sv.eq.weapon = 'utopia_weapon'; const G = battleG(Sv), B = mkB(G);
  const sd = SK.scaled(def, 3), pa = !!sd.passive, o = { iid: 'sk:t' + def.id, sid: def.id, item: true, name: sd.name, ic: sd.ic, type: sd.vgType, en: sd.cost.en, so: sd.cost.so, def: sd, passive: pa, r: 3, needDrone: false };
  SR.init(G, pa ? [o] : []); G.heat = 50; G.hp = Math.round(G.max * 0.5);
  try {
    if (pa) { const x = SR.statMods(G, G.S.all); for (const k in x.flat) ok(isFinite(x.flat[k]), def.id + ' flat NaN ' + k); SR.startTurn(B); SR.costRed(G); }
    else {
      const w = SR.reason(G, o); if (w && !/Drone|hệ|Tải nhiệt|Ba lô|mặc|HP để hy sinh/.test(w)) ok(false, def.id + ' reason lạ: ' + w);
      const tot = () => G.e.hp + G.e.sh, before = tot(); for (let t = 0; t < 30 && tot() === before && sd.dmg; t++) SR.cast(o, B); if (!sd.dmg) SR.cast(o, B);
      if (sd.dmg) ok(tot() < before, def.id + ' không gây sát thương sau 30 lần'); cnt++;
      SR.buffStates(G); SR.enemyStates(G); SR.endAct(G); SR.enemyTurn(B); SR.endAct(G);
      ['hp', 'en', 'heat', 'sh'].forEach(k => ok(isFinite(G[k]), def.id + ' ' + k + ' NaN'));
    }
  } catch (e) { ok(false, def.id + ' lỗi: ' + e.message); }
});
ok(cnt >= 100, 'đã thi triển ' + cnt + ' skill chủ động');
// cơ chế đặc biệt
const GG = (() => { const Sv = fresh(); const G = battleG(Sv); SR.init(G, []); return G; })(), BB = mkB(GG);
const cast = id => { const d = SK.def(id), sd = SK.scaled(d, 1); SR.cast({ iid: 'sk:' + id, sid: id, item: true, name: sd.name, ic: sd.ic, def: sd, r: 3, en: 0, so: 0 }, BB); };
GG.e.st.immune = 0; for (let i = 0; i < 40 && !GG.e.st.stun; i++) cast('WPN_HAM_001'); ok(GG.e.st.stun > 0, 'Choáng được gây lên địch');
const skipped = SR.enemyTurn(BB); ok(skipped === true && GG.e.st.stun === 0, 'địch bị Choáng mất lượt');
cast('SPC_008'); GG.hp = 0; ok(SR.tryRevive(BB) && GG.hp > 0 && !SR.tryRevive(BB), 'Phượng hoàng hồi sinh đúng 1 lần');
cast('SUP_011'); ok(SR.droneProtected(GG), 'Khiêu khích bảo vệ Drone'); cast('SUP_015'); ok(SR.shareOf(GG, 100) === 40 * 1, 'Chia sẻ sát thương 40%');
cast('SPC_011'); ok(SR.takeExtra(GG) && !SR.takeExtra(GG), 'Hành động thêm 1 lần');
cast('MCH_013'); ok(GG.e.mark && GG.e.mark.t > 0, 'Đánh dấu mục tiêu');
cast('CMB_010'); ok(GG.e.deb.some(d => d.stat === 'speed') && GG.e.spd < GG.e.spd0, 'Debuff tốc độ địch giảm SPD');
for (let i = 0; i < 4; i++) SR.endAct(GG); ok(GG.e.deb.length === 0 && GG.e.spd === GG.e.spd0, 'Debuff hết hạn khôi phục chỉ số');
console.log(bad ? `\n${bad} lỗi` : 'OK: Socket + khảm/tháo + nâng cấp + chạy ' + cnt + ' skill trong trận'); process.exit(bad ? 1 : 0);
