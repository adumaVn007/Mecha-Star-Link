# Icon skill

Mỗi skill có thể có 1 icon ảnh: `assets/skills/<ID>.webp` (vd. `CMB_001.webp`).

- Kích thước: 256×256, vuông, nền tối, không chữ. Game tự thu nhỏ còn 32–48px.
- Kiểu: theo bản mẫu A (vẽ có tia/chuyển động), **màu chủ đạo theo nhánh** để nhìn là biết nhánh:

| Nhánh | Màu | Mã |
|---|---|---|
| Chiến đấu (CMB) | đỏ cam | #e0674f |
| Nguyên tố (ELM) | xanh dương nhạt | #4fb3e0 |
| Vũ khí (WPN) | vàng hổ phách | #d9a21b |
| Cơ giáp (MCH) | xanh ngọc | #4fd0bd |
| Hỗ trợ (SUP) | xanh lá | #5fcf80 |
| Tuyệt kỹ (SPC) | tím | #b46aff |
| Nội tại (PAS) | đồng xám | #a89f8d |

- `danh-sach-icon.csv`: đủ 400 skill (ID, tên, nhánh, màu, mô tả) — dán từng dòng cho AI vẽ để **hình đúng tên skill**.

## Thêm icon mới
1. Bỏ file `<ID>.webp` vào thư mục này (đúng ID, viết hoa).
2. Thêm ID vào `ids` trong `manifest.json`, đổi `v` (vd. ngày hôm nay) để máy người chơi tải ảnh mới.

Skill chưa có trong `manifest.json`, hoặc ảnh lỗi → game hiện emoji như cũ, không vỡ giao diện.
Thay ảnh cũ: chỉ cần ghi đè file cùng tên + đổi `v`.

## Lưu ý khi nhờ AI vẽ
Luôn đưa **ID + tên đúng** lấy từ `danh-sach-icon.csv`. Đừng để AI tự đặt tên theo ID: đợt CMB_003–014 trước đó AI tự bịa tên, nên 10/12 ảnh bị lệch ID và phải đổi tên file lại cho khớp game.
