# Mecha Star Link — gói cập nhật Chợ Skill + phẩm chất Hoàng→Thần

Chép đè vào thư mục gốc repo (giữ nguyên cấu trúc, file trong database/ vào database/).

## Việc bắt buộc
Thêm vào index.html, ngay sau vg-skillitem.js:
    <script src="vg-skillmarket.js"></script>
(Nên tăng ?v= của các script đã đổi để trình duyệt không dùng bản cache.)

## File sửa
vg-bag.js, vg-char.js, vg-skillitem.js, vg-market.js, vg-market-ui.js, city-ui.js, database/mecha-studio.json
## File mới
vg-skillmarket.js, database/skill-market.json

## Nội dung
- Phẩm chất 6 bậc: Hoàng 1 < Huyền 2 < Địa 3 < Thiên 4 < Thánh 5 < Thần 6 (bỏ Phổ thông→Truyền thuyết / Phàm→Cực phẩm).
- Utopia (12 món): rarity 3 + tier 3 => Địa Giai, 3 socket khảm skill.
- Chợ Skill ở mọi thành/làng: 10 skill + 5 bản vẽ skill, làm mới theo resetHours (database/skill-market.json, mặc định 3 giờ thật). Có mục chế tạo từ bản vẽ.
- Nhân vật mới: 5 skill ngẫu nhiên, lưu trong save, tạo lại nhân vật thì random lại.

## Chưa làm / cần chỉnh
- Giá trong skill-market.json là bản nháp.
- craftLimit/craftMax của bản vẽ skill chưa dùng.
- Các trang admin còn nhãn phẩm cũ (chưa có file).
