# Icon skill

Mỗi skill có 1 icon ảnh: `assets/skills/<ID>.webp` (ví dụ `CMB_001.webp`, `WPN_SWD_001.webp`).

## Quy tắc vẽ
- 256×256, vuông, nền tối, **không chữ, không khung**. Game tự thu nhỏ còn 32–48px.
- **Mỗi skill một màu riêng** ("400 skill 400 màu"): màu chủ đạo lấy cột *Màu riêng / Mã màu* trong `danh-sach-icon.csv`.
- **Game tự vẽ khung theo nhánh** quanh icon, nên ảnh không cần khung:

| Nhánh | ID | Khung |
|---|---|---|
| Chiến đấu | CMB | bát giác |
| Vũ khí | WPN_SWD / WPN_BOW / WPN_HAM | khiên |
| Nguyên tố | ELM | tròn |
| Cơ giáp | MCH | lục giác |
| Hỗ trợ | SUP | hình thoi (phần giữa ảnh hiện rõ nhất) |
| Tuyệt kỹ | SPC | sao 8 cánh (phần giữa ảnh hiện rõ nhất) |
| Nội tại | PAS | vuông bo góc |

## `danh-sach-icon.csv` — nguồn chuẩn duy nhất
Đủ 400 skill: ID, tên, nhánh, khung, hệ, màu riêng, mô tả, cột **Đã có ảnh** (x = đã có trong game).
Khi nhờ AI vẽ: dán đúng dòng ID + tên + mô tả + mã màu, dặn **không tự đặt tên**, và chỉ vẽ ID chưa có dấu x.

## Thêm icon mới
1. Bỏ file `<ID>.webp` vào thư mục này (đúng ID, viết hoa).
2. Thêm ID vào `ids` trong `manifest.json`, đổi `v` để máy người chơi tải ảnh mới.
3. Đánh dấu x ở cột *Đã có ảnh* trong `danh-sach-icon.csv`.
4. Chạy `python3 tools/make_skill_thumbs.py` để tạo bản nhỏ 128×128 trong `s/` (danh sách, túi đồ dùng bản này cho nhẹ). Quên cũng không sao: thiếu bản nhỏ thì game tự dùng ảnh gốc.

Skill chưa có trong `manifest.json`, hoặc ảnh lỗi → game hiện emoji như cũ.
Muốn tắt khung: thêm `"frame": false` vào `manifest.json`. Muốn bỏ bản nhỏ, luôn dùng ảnh gốc: đổi `"thumb"` thành `false`.
