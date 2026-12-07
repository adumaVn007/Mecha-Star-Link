/* wm-sizes.js — BẢNG CHUẨN KÍCH THƯỚC vật thể trên worldmap (patch-6, map model:"cell"). MỘT bảng duy nhất, Studio + game cùng đọc.
   Đơn vị: px ở zoom 1; 1 ô = hình thoi 64×32. Chuẩn xem claude/msl-worldmap-size-standard.md.
   - th(key): chiều cao chuẩn của 1 ảnh deco/cây (0 = không có trong bảng → dùng cỡ cũ KIT_S). Chỉ có hiệu lực khi WMR.cellModel (map v1/v2 giữ nguyên).
   - Travis chốt 07/12 18:00: Mecha và quái = hộp 30×25, Boss = hộp 96×96, cây 47×49, bụi nhỏ hơn cây 2–3 lần, giếng / miếu ≈ cây.
   - PLAYER_BOX / MON_BOX / BOSS_BOX: ảnh được thu vừa HỘP (giữ tỉ lệ, không méo). */
(function (g) {
  'use strict';
  var WMR = g.WMR = g.WMR || {};
  var H = {
    /* cây: rộng 47 × cao 49 (d_tree_1 tỉ lệ 512×530) */
    d_tree: 49, d_pine: 46, d_sakura: 49, d_willow: 55, d_mangrove: 50, d_deadtree: 45,
    /* bụi / cỏ nhỏ hơn cây 2–3 lần */
    d_bush: 18, d_fern: 15, d_flowers: 10, d_reed: 20, d_lily: 8, d_lotus: 11,
    d_boulder: 15, d_mossrock: 12, d_pillar: 26, d_grave: 15, d_glowlog: 11, d_spiritpond: 12, d_bones: 8,
    d_ruinpil: 24, d_ruinarch: 34, d_vinestone: 16,
    /* vật trang trí cỡ gần cây: miếu rộng ~44, giếng rộng ~38 */
    d_shrine: 39, d_gotable: 16, d_well: 28, d_signpost: 18
  };
  WMR.SZ = {
    H: H, PLAYER_BOX: [30, 25], MON_BOX: [30, 25], BOSS_BOX: [96, 96],
    th: function (key) { return WMR.cellModel ? (H[key] || 0) : 0; },
    /* kích thước vẽ {w,h} (px, đã nhân zoom) của ảnh nw×nh cao theo chuẩn th */
    fit: function (th, nw, nh, z) { var h = th * z, w = h * nw / nh; return { w: w, h: h }; },
    /* thu ảnh nw×nh vừa HỘP [bw,bh] (giữ tỉ lệ): trả {w,h} đã nhân zoom và k = hệ số trên ảnh gốc ở zoom 1 */
    fitBox: function (box, nw, nh, z) { var k = Math.min(box[0] / nw, box[1] / nh); return { w: nw * k * z, h: nh * k * z, k: k }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
