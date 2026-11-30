# Phường thị (Marketplace) — ghép vào game + skin khung UI (30/11/2026)

**Ghép từ agent Marketplace:** vg-market.js, vg-market-ui.js, css/marketplace.css, market-test.html, city-ui.js (bản mới), README.md, database-schema.md.
`index.html`: gộp 3 chiều — giữ HUD v3, worldmap Solomon, vg-core/vg-solomon mới; chỉ thêm phần Marketplace (script, CSS, adapter loadMarket/quoteMarket/tradeMarket/marketSnapshot/marketQuestWarning, Esc đóng City UI).

**Skin:** `css/marketplace-skin.css` (nạp sau marketplace.css) + `assets/ui/market/*.webp` cắt từ market_ui.png / item_ui.png.
- Thẻ vật phẩm: tier 1/2/3 → item_1/2/3 (xám/xanh lá/xanh dương); chọn → item_sel (glow cyan). item_4/5 dự phòng cho tier 4–5.
- Cột danh mục = panel_l, cột chi tiết = panel_r, Mua/Bán = tabbar + btn_jade, nút chính = sbtn_gold, nút phụ/ví/ô tìm kiếm = sbtn_dark, tiêu đề = title, ô icon = sq_*.
- 3 card kiểu kỹ năng trong market_ui.png: bỏ. Vạch ✦ dọc: không dùng.
- Có khối riêng cho điện thoại xoay ngang (max-height 480px): gom header/bộ lọc để còn thấy danh sách.
- Gỡ skin: bỏ dòng `<link ... marketplace-skin.css>` trong index.html và market-test.html.

## Cập nhật 2 (điện thoại ngang + font tiếng Việt + file://)

- **Điện thoại ngang / cửa sổ thấp** (`max-height: 600px` và rộng ≥ 560px, trong `css/marketplace-skin.css`):
  - Bỏ hàng tiêu đề "Marketplace"; ví (4 loại linh thạch + túi đồ) nổi lên chung hàng với tiêu đề modal.
  - Hàng lọc (Mua/Bán + tìm kiếm + phẩm cấp + sắp xếp) còn 1 hàng ~39px; tab loại ~36px; ẩn chân trang.
  - Cột chi tiết hẹp lại còn 196px, thẻ vật phẩm thấp lại, ẩn dòng "Đang có N" trên thẻ (vẫn còn trong cột chi tiết).
  - Màn rất thấp (≤ 360px) chỉ hiện icon ở tab loại. Màn 560-639px ví chỉ hiện số.
  - Kết quả đo: ở 844×390 vùng danh sách cao 274px (trước đó ~150px); 667×320 cao 204px.
- **Font tiếng Việt**: Georgia trên Windows thiếu một số chữ hai dấu (ồ, ế…) nên dấu bị lệch. Thêm `css/vn-font.css` (font "VGVi", chỉ phủ U+1EA0-1EF9, lấy từ Cambria/Times New Roman/Noto Serif nếu máy có). Đã gắn vào `body`, `marketplace.css`, `city-ui.js`.
- **Mở bằng file://**: Phường thị đọc `database/city-items.json` local trước, lỗi thì đọc từ GitHub `main` (cần mạng). Nếu màn hình báo câu "Hãy chạy game qua server…hoặc GitHub Pages" nghĩa là đang mở bản cũ.
- Phiên bản file: `marketplace.css?v=202611303`, `marketplace-skin.css?v=10`, `vn-font.css?v=1`.
