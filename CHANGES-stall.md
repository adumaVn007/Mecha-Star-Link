# Gian hàng cho thuê — giai đoạn 1 + 2
Luật giá: khởi điểm 1 Siêu, mỗi lần +1, 25 Siêu = MUA ĐỨT (thắng ngay). Cấu hình: database/stalls.json (startBid, minStep, maxBid).

## File
MỚI:  vg-stall.js · database/stalls.json · worker/msl-stall.js
SỬA:  index.html (+8 dòng) · city-ui.js (+3 dòng) · worker/msl-world.js (+3 dòng: import, stallInit, route /api/stall)

## Triển khai (thứ tự)
1. Up vg-stall.js, database/stalls.json, index.html, city-ui.js lên repo/Pages (Pages PHẢI có database/stalls.json trước vì Worker đọc cấu hình từ đó).
2. Chép worker/msl-stall.js + worker/msl-world.js vào thư mục worker, `wrangler deploy`. Bảng mới tự tạo (CREATE IF NOT EXISTS), không cần migration mới.
3. (Tuỳ chọn) gán chủ thành = Tông môn: `wrangler secret put STALL_ADMIN`, rồi
   POST /api/stall/admin {"key":"<STALL_ADMIN>","pid":"<id thành>","clan":<id tông môn>} (đăng nhập bằng token bất kỳ).
   Tông chủ/Phó tông chủ của tông môn đó chỉnh tỷ lệ nộp thành (0–20%) ngay trong màn Gian hàng.

## Chế độ
- Chưa đăng nhập / Worker chưa có route: chế độ cục bộ (đối thủ NPC mô phỏng, Siêu trong save).
- Đã đăng nhập + Worker có /api/stall: chế độ máy chủ (đấu giá thật, Siêu trong Kho máy chủ, hoàn tiền + thông báo qua tin nhắn hệ thống).
