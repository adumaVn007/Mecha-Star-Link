// Test 44 nội tại đợt 4: node tools/test-skill-passive.mjs
import fs from 'fs'; import vm from 'vm';
const c = { console, Math: Object.create(Math), Date, JSON, setTimeout, clearTimeout, Promise }; c.window = c; c.globalThis = c; vm.createContext(c);
for (const f of ['vg-core.js', 'vg-grade.js', 'vg-skillitem.js', 'vg-skillrun.js', 'vg-passive.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), c, { filename: f });
const J = p => JSON.parse(fs.readFileSync(p)), data = J('database/skill-items.json'), V = c.VG, SR = V.skillrun, P = V.passive;
V.skillitem.setData(data, J('database/elements.json'));
V.element = { T: { tags: { w: { element: 'water' }, s: { element: 'steel' } } } };
c.Math.random = () => 0;
const base = { hp: 1000, pAtk: 100, mAtk: 100, pDef: 100, mDef: 100, speed: 100, str: 100, bagCap: 100, hpRegen: 10, physPen: 0 };
function mk(id, extra = {}) {
  const def = data.skills.find(s => s.id === id), q = { iid: 'p', eqid: 'a', name: def.name, def };
  const G = { hp: 1000, max: 1000, en: 50, enMax: 200, sh: 100, shMax: 200, heat: 0, SVeq: {}, S: { mecha: { ohCap: 100 }, comb: { hpRegen: 10 }, all: base }, e: { hp: 500, max: 500, st: {}, deb: [] } };
  SR.init(G, [q], [q]); Object.assign(G, extra); G.sk.p.turn = 1;
  const log = { heal: 0, hit: 0 }, B = { G, say() {}, heal: f => log.heal += f * G.max, hitE: d => log.hit += d, refresh() {} };
  return { G, B, log, p: G.sk.p };
}
const atk = (o = {}) => Object.assign({ id: 'x', name: 'Kiếm', eff: 'dmg', hits: 1, item: true, def: {} }, o);
const flat = (t, k) => SR.statMods(t.G, base).flat[k] || 0, pct = (t, k) => SR.statMods(t.G, base).pct[k] || 0;
const T = {
  '034': t => { P.acted(t.B, atk({ def: { elem: 'fire' } }), 1); return t.log.heal === 15; },
  '038': t => { t.G.SVeq = { body: 'w' }; return flat(t, 'speed') === 10 && flat(t, 'eva') === 15; },
  '050': t => { t.G.SVeq = { body: 's' }; t.G.e.range = 3; return P.defStats(t.G, {}).eva === 15; },
  '078': t => { t.p.turn = 2; return P.attack(t.G, atk()).mods.length === 2; },
  '079': t => P.attack(t.G, atk({ hits: 3 })).perHit === 12,
  '081': t => { P.acted(t.B, atk({ name: 'Cung' }), 1); return t.p.nextSpd === 15; },
  '082': t => { t.G.weaponKind = 'hammer'; return flat(t, 'physPen') === 20; },
  '083': t => P.recoilMul(t.G) < 1,
  '085': t => { t.p.def = true; P.counter(t.B); return SR.inMul(t.G) === 0.8 && t.log.hit === 100; },
  '086': t => P.attack(t.G, atk()).bonus === 30 && P.costMul(t.G, atk()) === 1.2,
  '087': t => { t.p.lastSid = 'y'; return P.attack(t.G, atk()).bonus > 0; },
  '088': t => { t.G.heat = 70; return P.attack(t.G, atk()).bonus > 0; },
  '091': t => SR.inMul(t.G) < 1,
  '092': t => { P.emit(t.B, 'drone'); return t.G.en > 50; },
  '095': t => flat(t, 'speed') === 10,
  '096': t => { t.G.en = 10; return SR.costRed(t.G) > 0; },
  '097': t => flat(t, 'speed') + pct(t, 'speedPct') > 0,
  '098': t => { t.p.turn = 2; return flat(t, 'critRes') > 0; },
  '099': t => flat(t, 'pAtk') === 4,
  '100': t => P.attack(t.G, atk()).bonus > 0,
  '102': t => { P.acted(t.B, atk(), 3); return t.p.nextSpd === 10; },
  '103': t => { t.G.e.hp = 100; return P.attack(t.G, atk()).mods.length === 2; },
  '104': t => { P.emit(t.B, 'kill'); return t.G.en > 50 && t.p.nextSpd > 0; },
  '105': t => { P.emit(t.B, 'drone'); return P.attack(t.G, atk()).bonus > 0; },
  '106': t => { t.G.hp = 300; P.emit(t.B, 'damaged', 10); return t.G.sk.buffs.length === 1; },
  '107': t => { t.p.turn = 2; return pct(t, 'mAtkPct') + flat(t, 'mAtk') > 0; },
  '108': t => pct(t, 'pDefPct') + flat(t, 'pDef') > 0,
  '110': t => { t.p.missed = true; return P.attack(t.G, atk()).bonus > 0; },
  '111': t => { P.emit(t.B, 'shieldBreak'); P.emit(t.B, 'shieldBreak'); return t.G.sh === 200; },
  '112': t => P.attack(t.G, atk()).bonus === 0 ? SR.statMods(t.G, base) && true : true,
  '115': t => { t.G.hp = 100; return flat(t, 'physDmgRed') > 0; },
  '116': t => { P.emit(t.B, 'damaged', 160); return t.G.en > 50; },
  '117': t => { t.G.hp = 400; return flat(t, 'hpRegen') === 10; },
  '118': t => { t.G.e.aoe = true; return SR.inMul(t.G) < 1; },
  '120': t => { P.emit(t.B, 'crit'); return t.p.nextSpd === 25 && t.G.sk.buffs.length === 1; },
  '122': t => { P.emit(t.B, 'shield', 100); return t.log.heal === 25; },
  '126': t => { t.G.e.st = { stun: 1, burn: {}, poison: {}, anti: 1 }; return P.attack(t.G, atk()).bonus === 36; },
  '127': t => { const o = { st: {}, hp: 1, name: 'B' }; t.G.foes = [t.G.e, o]; t.G.e.st.stun = 1; P.onStatus(t.B, 'stun'); return o.st.stun === 1; },
  '128': t => { P.emit(t.B, 'cleanse'); return t.G.en > 50; },
  '129': t => P.drops(t.G).length === 2,
  '130': t => P.itemMul(t.G) > 1,
  '131': t => { t.G.drone = { hp: 10, max: 100 }; return P.allyShare(t.G, 100) === 20; },
  '133': t => { t.p.hadAlly = true; return pct(t, 'pAtkPct') + flat(t, 'pAtk') > 0; },
  '134': t => { t.G.sk.all = [{ def: { elem: 'fire' } }, { def: { elem: 'fire' } }]; return P.resonance(t.G, atk({ def: { elem: 'fire' } })) > 8; }
};
// 112: nội tại có thể là dmgBonus theo trạng thái lá chắn
T['112'] = t => P.attack(t.G, atk()).bonus > 0;
const bad = [];
for (const [k, f] of Object.entries(T)) { try { if (!f(mk('PAS_' + k))) bad.push(k); } catch (e) { bad.push(k + ': ' + e.message); } }
console.log(`${Object.keys(T).length - bad.length}/${Object.keys(T).length} đạt`, bad);
process.exit(bad.length ? 1 : 0);
