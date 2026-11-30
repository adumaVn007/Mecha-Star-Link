# Túi Đồ & Trang bị — khung bag_ui (2026-11-30)
File đổi: vg-bag.js (giữ nguyên toàn bộ API VG.bag, chỉ đổi CSS + vài wrapper markup)
File mới: assets/ui/bag/* (cắt từ bag_ui.png)
- *_ov.webp = khung đã làm trong suốt phần ruột (đè lên nội dung, không che chữ)
- slot / slot_sel / slot_red = ô trang bị (thường / chọn / lỗi-orphan); btn / btn_on / btn_dark = nút
- dv_* = thanh chia có ngọc; title = bảng tên; window/panel_* gốc + corner/strip giữ để dùng sau
Layout: >=768px chia trái/phải, <768px xếp dọc cuộn, màn thấp (<480px cao) có chế độ gọn.
