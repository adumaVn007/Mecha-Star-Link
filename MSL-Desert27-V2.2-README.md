# MSL Desert27 V2.2 – đồng mặt phẳng World Map
Base commit: c4e2df4eb036708353bed4719ebd8c6ce269a5db.
Thay index.html của đúng phiên bản base sau khi đối chiếu; thêm các file còn lại. Không thay database, các sprite rừng, NPC, cơ chế di chuyển hay lãnh thổ.
- 27 PNG RGBA 256×384 giữ nguyên SHA-256 của bộ đã duyệt.
- Renderer chuẩn hóa mặt đất về 64×32, loại bỏ thành dựng phía trước khi vẽ, cache từng mẫu; không sửa ảnh gốc.
- Áp dụng trên World Map chính, loại trừ bí cảnh; giữ seed, route và collision.
- Trang worldmap-desert-test.html là bản thử độc lập: xem bản mặt phẳng mới, cao độ cũ, random mẫu, zoom và map gốc.
- Test logic: 9.549 cát, 105 đường đất khớp hướng, 25 mẫu tự động, không đổi 180.000 ô và 71 địa điểm.
- Test hình học 27 mẫu: mặt ô đầy, không có alpha ngoài cạnh trước (trừ khử răng cưa dưới nửa pixel).
- Kiểm thử local Canvas; chưa từng xác nhận deploy GitHub Pages.
Nếu main đã thay đổi, áp dụng diff tối thiểu thay vì ghi đè toàn bộ index.html.
