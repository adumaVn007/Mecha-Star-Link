/* vg-grade.js — BẢNG PHẨM CHẤT DUY NHẤT của Vân Giáp (6 bậc, thấp → cao). Mọi trang game + trang admin đọc từ đây.
   Dùng cho: phẩm chất trang bị / vật phẩm / nguyên liệu / trang bị nghề / bản vẽ / quái / đan dược (trường `rarity`) và phẩm cấp nhiệm vụ (`grade`).
   Thiếu hoặc sai giá trị = 1. Muốn đổi tên/màu: sửa đúng 1 chỗ ở đây. (Prime vẫn nhận diện riêng trong vg-bag.js.) */
(function (g) {
  var VG = g.VG = g.VG || {};
  var N = ['', 'Hoàng phẩm', 'Huyền phẩm', 'Địa phẩm', 'Thiên phẩm', 'Thánh phẩm', 'Thần phẩm'];
  var C = ['', '#a89f8d', '#4fa86a', '#3d7fd6', '#8c52d6', '#d9a21b', '#e0463c'];
  VG.grade = {
    MAX: 6, N: N, C: C,
    clamp: function (v) { var r = Math.round(+v); return r >= 1 ? Math.min(6, r) : 1; },
    name: function (v) { return N[VG.grade.clamp(v)]; },
    color: function (v) { return C[VG.grade.clamp(v)]; }
  };
})(typeof window != 'undefined' ? window : globalThis);
