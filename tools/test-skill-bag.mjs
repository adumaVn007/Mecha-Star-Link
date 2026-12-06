// Test túi đồ + Skill Item — chạy: node tools/test-skill-bag.mjs
import fs from 'fs';
globalThis.window = undefined;
const load = f => new Function(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).call(globalThis);
['vg-core.js', 'vg-stats.js', 'vg-skillitem.js', 'vg-bag.js'].forEach(load);
const V = globalThis.VG, BG = V.bag, SK = V.skillitem, GM = V.game;
const J = JSON.parse(fs.readFileSync(new URL('../database/skill-items.json', import.meta.url), 'utf8'));
const EL = JSON.parse(fs.readFileSync(new URL('../database/elements.json', import.meta.url), 'utf8'));
const BP = JSON.parse(fs.readFileSync(new URL('../database/blueprints.json', import.meta.url), 'utf8')).blueprints;
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗', m); } };
SK.setData(J, EL); ok(SK.ready && SK.list.length === 120, 'nạp 120 skill');
const ST = GM.defaults({ id: 't', spawn: { x: 1, y: 1 } }); BG.setLegacy({}); BG.init(ST);
// thêm skill gốc → bản thể
let r = BG.add(ST, 'CMB_001', 1); ok(r.ok && r.ids.length === 1, 'add 1 skill');
const iid = r.ids[0]; ok(SK.isInst(iid) && ST.inv[iid] === 1 && ST.skI[iid].lv === 1, 'bản thể Lv1 trong túi');
r = BG.add(ST, 'CMB_001', 3); ok(r.ok && Object.keys(ST.skI).length === 4 && BG.used(ST) === 4, 'add 3 → 3 bản thể riêng, chiếm 4 ô');
ok(BG.nameOf(iid) === 'Xung Kích Năng Lượng' || !!BG.nameOf(iid), 'nameOf bản thể');
ok(BG.findItem(iid).k === 's' && BG.findItem('CMB_001').k === 'sd', 'findItem s / sd');
ok(BG.nameOf('CMB_001') === J.skills.find(s => s.id === 'CMB_001').name, 'nameOf id gốc (đích bản vẽ)');
// túi đầy
BG.CAP = 5; r = BG.add(ST, 'CMB_002', 3); ok(!r.ok && r.added === 1 && Object.keys(ST.skI).length === 5 + 0, 'túi đầy: báo lỗi, bản thể nháp bị hủy'); 
ok(SK.gc(ST) === 0, 'gc không xóa bản thể còn trong túi'); delete ST.inv[iid]; ok(SK.gc(ST) === 1 && !ST.skI[iid], 'gc dọn bản thể mồ côi'); BG.CAP = 200;
// phẩm cấp 6 bậc
ok(SK.tierOf({ tier: 6 }).sockets === 6 && SK.tierOf({ tier: 1 }).name === 'Hoàng Giai', 'tier 1/6');
ok(SK.tierOf({ rarity: 5 }).t === 1 && SK.tierOf({ rarity: 5 }).auto, 'chưa gán bậc → Hoàng Giai (1 Socket), đánh dấu auto');
ok(SK.tierOf({}).t === 1, 'tier mặc định');
// tooltip cho cả 120 skill, mọi level
const st = SK.statsOf(ST); ok(st && st.pAtk > 0, 'statsOf có pAtk');
J.skills.forEach(s => { [1, 5, 10].forEach(lv => { let h = ''; try { h = SK.tipHtml(s, lv, { stats: st }); } catch (e) { ok(0, s.id + ' lỗi ' + e.message); }
  ok(!/undefined|NaN|\[object/.test(h), s.id + ' Lv' + lv + ' chứa undefined/NaN'); ok(h.includes(s.name.replace(/&/g, '&amp;')), s.id + ' thiếu tên'); }); });
ok(SK.tipHtml(null).includes('Không có dữ liệu'), 'tip null an toàn');
// bản vẽ
const sb = BP.filter(b => b.kind === 'skill'); ok(sb.length === 120 && new Set(BP.map(b => b.id)).size === BP.length, '120 bản vẽ skill, ID bản vẽ không trùng');
ok(sb.every(b => SK.def(b.target) && b.craftLimit >= 1 && b.craftLimit <= b.craftMax), 'bản vẽ trỏ đúng skill');
ok(BP.length === 377 && BP.filter(b => b.kind === 'skillmat').length === 2, 'tổng bản vẽ 377 (255 cũ + 120 skill + 2 vật phẩm hệ thống)');
// save cũ không có skI vẫn chạy
const old = GM.defaults({ id: 't', spawn: { x: 1, y: 1 } }); delete old.skI; BG.init(old); ok(old.skI && BG.used(old) === 0, 'save cũ tương thích');
console.log(bad ? `\n${bad} lỗi` : 'OK: túi đồ + Skill Item + tooltip 120×3 + bản vẽ'); process.exit(bad ? 1 : 0);
