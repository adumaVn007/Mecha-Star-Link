# Phẩm chất 6 bậc dùng chung (2026-12-07)
- Thêm `vg-grade.js`: bảng duy nhất `VG.grade` (N tên, C màu, clamp 1-6). Hoàng phẩm xám be · Huyền xanh lá · Địa xanh dương · Thiên tím · Thánh vàng kim · Thần đỏ `#e0463c`.
- Game dùng bảng chung: vg-bag.js, vg-quest.js, city-ui.js, battle.html, js/battle-ui.js. Các chỗ chặn ở 5 đã nâng lên 6: vg-core.js (quái), vg-stats.js (monQ, phẩm 6 chưa có trong monQuality thì dùng như phẩm 5).
- Admin dùng bảng chung và có phẩm 6: admin.html (bỏ bước gộp 6→5 khi mở), AdminEditBlueprint, EditJobMSL, AdminEditMonster, AdminEditPill, EditSkill, editmisson. vg-admin.css thêm `.q6`.
- Chưa đổi: vg-market-ui.js / css/marketplace-skin.css (skin chợ chỉ có ảnh thẻ 5 bậc), vg-skillmarket.js bpTier (chặn 5 theo skin chợ).
