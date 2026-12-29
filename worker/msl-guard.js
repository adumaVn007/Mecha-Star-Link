/* msl-guard.js — kiểm tra bản lưu trước khi ghi lên máy chủ.
   Chỉ CHẶN giá trị không thể có khi chơi bình thường; mức tăng bất thường chỉ GHI LOG (xem Logs của Worker).
   Không sửa bản lưu. Không chống được mọi kiểu gian lận (giá trị nằm trong trần vẫn qua). */
const MAXR = 48, PTS = 10, BASE = 10;
const MAX_STONE = 1e12, MAX_COUNT = 1e9, MAX_XP = 2e10;
const TIERS = ['thuong', 'trung', 'cao', 'sieu'];
const obj = o => o && typeof o === 'object' && !Array.isArray(o);
/* null/thiếu = 0 (JSON đổi NaN thành null: không khóa người chơi vì lỗi cũ) */
const bad = (v, max) => { if (v == null) return false; const n = Number(v); return !Number.isFinite(n) || n < 0 || n > max; };

/* table = database/stat-formula.json (có thể không có) */
export function pointBudget(lv, table) {
  const r = table && Array.isArray(table.ranks) ? table.ranks : null;
  let t = 0;
  for (let i = 0; i <= lv; i++) { const f = r && r[i] ? r[i].free : null; t += f == null ? PTS : Math.max(0, Number(f) || 0); }
  return Math.max(t, PTS * (lv + 1));
}

export function checkSave(sv, table) {
  if (!obj(sv) || !obj(sv.p)) return 'thiếu dữ liệu nhân vật';
  const p = sv.p, lv = Number(p.lv);
  if (!Number.isInteger(lv) || lv < 0 || lv > MAXR) return 'cảnh giới';
  if (bad(p.xp, MAX_XP)) return 'kinh nghiệm';
  let used = 0;
  for (const k of ['str', 'agi', 'int']) {
    if (p[k] == null) continue;
    if (bad(p[k], 1e6)) return 'chỉ số ' + k;
    used += Math.max(0, Number(p[k]) - BASE);
  }
  if (bad(p.pts, 1e6)) return 'điểm tiềm năng';
  if (used + Number(p.pts || 0) > pointBudget(lv, table)) return 'tổng điểm tiềm năng vượt cảnh giới';
  if (sv.stones != null) {
    if (!obj(sv.stones)) return 'linh thạch';
    for (const k of TIERS) if (bad(sv.stones[k], MAX_STONE)) return 'linh thạch';
  }
  for (const bag of ['items', 'inv', 'petBag']) {
    if (sv[bag] == null) continue;
    if (!obj(sv[bag])) return 'túi đồ';
    for (const v of Object.values(sv[bag])) if (bad(v, MAX_COUNT)) return 'số lượng vật phẩm';
  }
  return '';
}

/* So với bản trước: chỉ để ghi log, không chặn (chơi offline lâu hoặc rút kho đều làm tăng nhanh). */
export function suspicious(sv, prev) {
  if (!prev || !obj(prev.p)) return [];
  const out = [], up = Number(sv.p.lv) - Number(prev.p.lv);
  if (up > 6) out.push('cảnh giới +' + up);
  const w = s => TIERS.reduce((t, k, i) => t + (Number(s && s[k]) || 0) * Math.pow(100, i), 0);
  const d = w(sv.stones) - w(prev.stones);
  if (d > 25e6) out.push('linh thạch +' + d + ' (quy Thường)');
  return out;
}
