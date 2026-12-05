/* Kiểm thử khởi đầu Hoàng Giai Sơ kỳ + công thức EXP + chuyển save cũ. Chạy: node tools/test-core.mjs */
import fs from 'fs';
globalThis.window = undefined;
const ld = f => new Function(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).call(globalThis);
ld('vg-stats.js'); ld('vg-core.js');
const VG = globalThis.VG, GM = VG.game, S = VG.stats; let fail = 0;
const eq = (n, a, b, t = 0.011) => { if (Math.abs(a - b) > t) { fail++; console.log('FAIL', n, a, '!=', b) } else console.log('ok  ', n, a) };
const D = GM.defaults({ id: 'z', spawn: { x: 1, y: 1 } }), p = D.p;
eq('start lv', p.lv, 0); console.log('     ', GM.rankName(p.lv));
eq('str', p.str, 10); eq('agi', p.agi, 10); eq('int', p.int, 10); eq('pts', p.pts, 0);
eq('speed 50+0.5*10', p.spd, 55); eq('hp full', p.hp, p.max); eq('en full', p.en, p.enMax);
const sc = S.compute({ str: 10, agi: 10, int: 10 }, {}); eq('speed core', sc.core.speed, 55);
/* EXP */
eq('need0', GM.need(0), 100); eq('need1 x1.5', GM.need(1), 150); eq('need8', GM.need(8), Math.round(100 * Math.pow(1.5, 8)), 1);
eq('need9 x2', GM.need(9) / GM.need(8), 2, 0.01); eq('need11 x2', GM.need(11) / GM.need(10), 2, 0.01);
const r12 = GM.need(12) / GM.need(11); eq('Thánh→Thần hệ số chung ~1.44', r12, 1.4388, 0.01);
eq('hệ số đều cấp 13', GM.need(13) / GM.need(12), r12, 0.01); eq('hệ số đều cấp 40', GM.need(40) / GM.need(39), r12, 0.01);
eq('need47 ≈ 10 tỷ', GM.need(47) / 1e10, 1, 0.001);
let mono = true; for (let i = 1; i <= 48; i++) if (!(GM.need(i) > GM.need(i - 1))) mono = false; eq('tăng dần', mono ? 1 : 0, 1);
eq('xpScale(0)', GM.xpScale(0), 1); eq('xpScale(47)=need47/100', GM.xpScale(47), GM.need(47) / 100, 1); console.log('      need48 =', GM.need(48), '| abbr:', GM.abbr(GM.need(12)), GM.abbr(GM.need(48)), GM.abbr(100000), GM.abbr(999));
/* lên cấp: +10 điểm, không cấp trùng */
S.rankUp(p); eq('rankUp pts', p.pts, 10); p.lv = 1; eq('reconcile no dup', S.reconcile(D), 0); eq('pts giữ', p.pts, 10);
/* save cũ đã chơi (lv 20, rb=12): không bị cấp thêm điểm, giữ SPEED */
const old = { p: { lv: 20, xp: 5, rb: 12, str: 10, agi: 10, int: 10, attrV: 2, pts: 80, bonus: {}, hp: 100, max: 100, atk: 10, en: 50, enMax: 50, reg: 1, soul: 1, soulMax: 1, sh: 1, shMax: 1, gear: true, spd: 585 }, kills: 7, cleared: 3 };
S.migrate(old); eq('old pts không đổi', old.p.pts, 80); eq('old speed giữ 585', old.p.spd, 585); eq('old lv giữ', old.p.lv, 20);
S.migrate(old); eq('migrate lần 2 không bù trùng', old.p.spd, 585);
/* save mới tạo bị đặt nhầm Thánh Giai → về Hoàng Giai Sơ kỳ */
const bug = { p: { lv: 12, xp: 0, rb: 12, str: 10, agi: 10, int: 10, attrV: 2, pts: 0, bonus: { hp: 300 }, hp: 400, max: 400, atk: 40, en: 100, enMax: 100, reg: 8, soul: 100, soulMax: 100, sh: 120, shMax: 120, gear: true, spd: 600 }, kills: 0, cleared: 0 };
S.migrate(bug); eq('bug → lv0', bug.p.lv, 0); eq('bug → speed 55', bug.p.spd, 55); eq('bug → hp 100', bug.p.max, 100); eq('bug → pts 0', bug.p.pts, 0);
/* lv 12 nhưng đã chơi (kills>0) thì KHÔNG đụng */
const keep = JSON.parse(JSON.stringify(bug)); keep.p.lv = 12; keep.p.rb = 12; keep.kills = 2; keep.p.bonus = {}; S.migrate(keep); eq('đã chơi giữ lv12', keep.p.lv, 12);
/* Quái: hệ số 1.5→4, chỉ số tự tính theo công thức Player */
eq('monMul 0', S.monMul({}, 0), 1.5); eq('monMul 48', S.monMul({}, 48), 4); eq('monMul ghi đè', S.monMul({ mul: 2.5 }, 10), 2.5);
const ms = S.monStats({ rank: 1 }); const at = S.unitAttr({ rank: 1 }, 1), pl = S.compute(at, {}).core;
eq('quái hp = Player × mul', ms.hp, Math.round(pl.hp * ms.mul), 1); eq('quái atk', ms.atk, Math.round(pl.pAtk * ms.mul), 1); eq('quái spd', ms.spd, Math.round(pl.speed * ms.mul), 1);
eq('quái rank0 attr 10/10/10', S.unitAttr({ rank: 0 }, 0).str + S.unitAttr({ rank: 0 }, 0).agi + S.unitAttr({ rank: 0 }, 0).int, 30);
eq('attr ghi đè', S.unitAttr({ rank: 5, attr: { str: 99 } }, 5).str, 99);
eq('quái mạnh dần theo bậc', S.monStats({ rank: 40 }).hp > S.monStats({ rank: 10 }).hp ? 1 : 0, 1);
const db = JSON.parse(fs.readFileSync(new URL('../database/monsters.json', import.meta.url), 'utf8')), w = { monsters: [{ id: 'mon_xich_lang', name: 'cũ', lv: 12, hp: 300, atk: 30, spd: 450 }] };
globalThis.__VG_DATA = { 'database/monsters.json': db };
await GM.loadMonsters(w); eq('nạp đủ 80 quái', w.monsters.length, 80);
const xl = w.monsters.find(m => m.id === 'mon_xich_lang'); eq('quái cũ bị ghi đè (rank 1)', xl.rank, 1); eq('có hp tự tính', xl.hp > 0 ? 1 : 0, 1);
const types = new Set(w.monsters.map(m => m.shape)); eq('5 loài', types.size, 5);
let cover = 1; for (let r = 0; r <= 47; r++) for (const sh of types) if (!w.monsters.some(m => m.shape === sh && Math.abs(m.rank - r) <= 4)) cover = 0; eq('mỗi cảnh giới 0–47 đều có đủ 5 loài (±4)', cover, 1);
console.log('      ví dụ rank1:', JSON.stringify(S.monStats({ rank: 1 })), 'player r0 speed', D.p.spd);
console.log(fail ? 'FAILED ' + fail : 'ALL PASS'); process.exit(fail ? 1 : 0);
