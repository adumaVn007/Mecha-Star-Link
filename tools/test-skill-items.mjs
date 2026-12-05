// Kiểm tra database/skill-items.json — chạy: node tools/test-skill-items.mjs
import fs from 'fs';
const J = JSON.parse(fs.readFileSync(new URL('../database/skill-items.json', import.meta.url), 'utf8'));
const EL = JSON.parse(fs.readFileSync(new URL('../database/elements.json', import.meta.url), 'utf8')).elements.map(e => e.id);
const SLOTS = ['head','body','shoulder','arm','glove','leg','boot','weapon','backpack','wing','pet','drone'];
const STAT = Object.keys(J.meta.statMode);
const BR = { COMBAT:18, ELEMENTAL:18, WEAPON:18, MECHA:17, SUPPORT:17, SPECIAL:16, PASSIVE:16 };
let bad = 0; const err = m => { bad++; console.log('✗', m); };
const S = J.skills, ids = new Set(S.map(s => s.id));
if (S.length !== 120) err('số skill ' + S.length);
if (ids.size !== S.length) err('ID trùng');
const cnt = {}; S.forEach(s => cnt[s.branch] = (cnt[s.branch] || 0) + 1);
for (const k in BR) if (cnt[k] !== BR[k]) err('nhánh ' + k + ' = ' + cnt[k]);
if (J.meta.tiers.map(t => t.sockets).join() !== '1,2,3,4,5,6') err('bảng 6 phẩm cấp sai');
const walk = (ops, id) => (ops || []).forEach(p => {
  if (p.op === 'mod' && !STAT.includes(p.stat)) err(id + ' stat lạ ' + p.stat);
  if (p.op === 'pierce' && !STAT.includes(p.stat)) err(id + ' pierce stat lạ ' + p.stat);
  if (p.op === 'cond') walk(p.then, id);
  if (p.op === 'nextAttack' || p.op === 'mark') walk(p.mods, id);
  if (p.op === 'status' && !J.meta.mechanics[p.id]) err(id + ' status chưa định nghĩa ' + p.id);
  if (['taunt','dispel','cleanse','shareDamage','revive','antiHeal','cdReduce','elemCopy','elemPick','elemRes','mark','extraTurn','comboFinale','droneSacrifice','lockDrone'].includes(p.op) && !J.meta.mechanics[p.op]) err(id + ' op chưa định nghĩa ' + p.op);
});
S.forEach(s => {
  if (s.item_type !== 'SKILL') err(s.id + ' item_type');
  if (s.minRank !== 0) err(s.id + ' minRank phải = 0');
  s.equip.forEach(e => SLOTS.includes(e) || err(s.id + ' slot lạ ' + e));
  if (!s.equip.length) err(s.id + ' thiếu trang bị');
  if (s.req && s.req.element && !EL.includes(s.req.element)) err(s.id + ' hệ lạ ' + s.req.element);
  if (s.elem && !EL.includes(s.elem) && !['weapon','random3'].includes(s.elem)) err(s.id + ' elem lạ ' + s.elem);
  if (s.dmg) { if (!(s.dmg.mul > 0) || !(s.dmg.hits >= 1)) err(s.id + ' mul/hits'); s.dmg.scale.forEach(x => STAT.includes(x.stat) || err(s.id + ' scale stat ' + x.stat)); }
  if (s.passive && s.dmg) err(s.id + ' passive mà có sát thương');
  if (s.passive && s.branch !== 'PASSIVE') err(s.id + ' passive sai nhánh');
  if (!s.passive && s.cost.en <= 0) err(s.id + ' thiếu chi phí');
  if (!(s.blueprint.craftLimit >= 1 && s.blueprint.craftLimit <= s.blueprint.craftMax && s.blueprint.craftMax <= 3)) err(s.id + ' giới hạn chế tạo');
  walk(s.ops, s.id);
  if (!s.dmg && !s.ops.length) err(s.id + ' không có sát thương lẫn hiệu ứng');
});
if (S.filter(s => s.newMechanic).length !== 17) err('số skill cơ chế mới != 17');
console.log(bad ? `\n${bad} lỗi` : `OK: ${S.length} skill, 7 nhánh, ${S.filter(s=>s.newMechanic).length} cơ chế mới, ${Object.keys(J.meta.mechanics).length} mô tả cơ chế`);
process.exit(bad ? 1 : 0);
