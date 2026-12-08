/* vg-ap.js — Hệ thống Action Point (AP) trong chiến đấu. Nguồn quy tắc: Combat_Action_Point__AP__System_Spec.md.
   - Quỹ AP mỗi lượt = bậc cảnh giới lớn (Hoàng 1 … Thần 6), tính từ số thứ tự cảnh giới 0–48 (CFG.tierMin). Mốc đổi tại 1 chỗ này.
   - Mỗi skill CHỦ ĐỘNG (SK) tốn CFG.cost AP. Nội tại/bị động không tốn. Vật phẩm & Chạy: 0 AP.
   - Hồi chiêu skill thường: trường `cd` (số lượt; tối thiểu 1 = không dùng lại cùng skill trong cùng lượt) trong skill (mecha-studio.json equips[].skills / skills.json basic). Skill Item dùng cd của vg-skillrun (không đụng).
   - Quái dùng cùng bảng AP theo rank (CFG.enemyActs=false để quái chỉ ra 1 đòn/lượt như cũ). Pet/Drone không có AP riêng. */
(function (g) {
  var VG = g.VG = g.VG || {}, A = VG.ap = {};
  A.CFG = { cost: 1, tierMin: [0, 3, 6, 9, 12, 48], names: ['', 'Hoàng', 'Huyền', 'Địa', 'Thiên', 'Thánh', 'Thần'], enemyActs: true };
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  A.tier = function (lv) { lv = Math.floor(num(lv)); var t = 1; A.CFG.tierMin.forEach(function (m, i) { if (lv >= m) t = i + 1; }); return t; };
  A.base = function (lv) { return A.tier(lv); };
  A.enemyActs = function (lv) { return A.CFG.enemyActs ? A.base(lv) : 1; };
  A.key = function (s) { return s.iid || ((s.eqid || 'basic') + ':' + s.id); };
  A.cdLeft = function (G, s) { return s.item ? 0 : num((G.apcd || {})[A.key(s)]); };
  /* Lý do không dùng được do AP / hồi chiêu ('' = được) */
  A.reason = function (G, s) {
    if (num(G.ap) < A.CFG.cost) return 'Hết AP: không thể dùng thêm skill trong lượt này.';
    var c = A.cdLeft(G, s); if (c > 0) return 'Hồi chiêu: còn ' + c + ' lượt.';
    return '';
  };
  A.ok = function (G, s) { return !A.reason(G, s); };
  A.spend = function (G, s) {
    G.ap = Math.max(0, num(G.ap) - A.CFG.cost);
    if (s && !s.item) { G.apcd = G.apcd || {}; var cd = Math.round(num(s.cd)); G.apcd[A.key(s)] = cd > 0 ? cd + 1 : 1; } /* cd tối thiểu 1: khóa skill đến hết lượt này, chống spam trong 1 lượt */
    return G.ap;
  };
  A.refund = function (G) { G.ap = num(G.ap) + A.CFG.cost; };
  A.startTurn = function (G) { G.ap = A.base(G.lv); return G.ap; };
  /* Cuối lượt: AP dư mất; hồi chiêu skill thường giảm 1 */
  A.endTurn = function (G) { G.ap = 0; var c = G.apcd || {}; Object.keys(c).forEach(function (k) { if (c[k] > 0) c[k]--; }); };
})(typeof window != 'undefined' ? window : globalThis);
