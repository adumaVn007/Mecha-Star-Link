# Battle UI — skin khung tranh từ Battle_ui.png (30/11/2026)

Giữ nguyên layout V2 (leader duyệt) và toàn bộ logic trận; chỉ thay lớp vẽ.

| File | Thay đổi |
|---|---|
| `css/battle-skin.css` (mới) | Nạp sau battle-msl.css. Panel HP (khung teal = ta, đỏ = quái), nút/chip trên cùng (plaque 3-slice ngang), thanh LƯỢT (rail + chân dung tròn, Mecha = bát giác), menu lệnh 4 ô, bảng NL/HL + tooltip + nhật ký + popup (khung panel), thẻ skill theo loại |
| `js/battle-ui.js` | `CFG.fan` w/h/spacing 48×68 → 50×80 / 54; số NL trên thẻ bỏ ký tự ⚡ (nằm trong vòng tròn); tên skill dài (>10 ký tự) gắn class `long` để thu chữ |
| `battle.html` | thêm `<link css/battle-skin.css?v=2>` |
| `assets/ui/battle/*.webp` | 17 khung cắt từ Battle_ui.png (corner_*, strip_*, plaque_*: để dành, chưa dùng hết) |

**Thẻ skill:** ATTACK = đỏ, BUFF = vàng, SUPPORT = xanh ngọc. Vòng nhỏ góc trái = NL, bảng chữ nhật trên cùng = HL, vòng lớn = icon, ruy băng = tên, đáy = loại. Thẻ khoá / không đủ NL vẫn xám như cũ.

**Gỡ skin:** bỏ dòng `<link>` trong battle.html; muốn thẻ cũ thì trả `CFG.fan` về w:48,h:68,spacing:52.
**Đường cong:** `CFG.fan.flat = false` vẫn cho bài quạt cong, khung thẻ dùng được cho cả hai.
Khung là tranh vẽ nên các phần tử skin đặt `image-rendering:auto` (không pixelated).

## Hành Trang trong trận (thêm)
- `battle.html`: `bag()` dựng lại thành cửa sổ khung (lưới 4×3 ô + cột chi tiết + nút DÙNG), thêm `bagRender()`, `bagSel()`, bảng icon `IT_IC`. Logic `item()` giữ nguyên (dùng xong tốn 1 lượt). Hiện vẫn chỉ 4 món cũ trong `IT`; nối với túi đồ thật (đan mua ở Phường thị) là bước sau.
- `css/battle-skin.css`: khối `.bagbox` (khung frame_teal, ô dùng `assets/ui/bag/slot*.webp` + divider của túi Trang bị).

## Cập nhật 2: Hành Trang nối với túi thật + đổi tên linh thạch

- **Hành Trang trong trận** giờ có thêm mọi vật phẩm tiêu hao trong `inv` / `petBag` (type `cell` = +năng lượng, `tonic` = +hồn lực, `nano` = +% HP) lấy định nghĩa từ lib + `database/city-items.json`. Thuốc mua ở Phường thị dùng được ngay.
  - Dùng tốn 1 lượt như vật phẩm cũ; nút DÙNG tắt nếu chỉ số đã đầy (không phí thuốc).
  - Kho chỉ bị trừ khi trận kết thúc (thắng/thua/bỏ chạy), giống `SV.items` cũ. Luyện tập không trừ. Trừ `inv` trước rồi mới tới `petBag`.
  - Ô có sao phẩm cấp ở góc; hơn 12 vật phẩm thì lưới cuộn dọc.
- **Đổi nhãn**: Linh thạch "Thường" → "Hạ" (Hạ / Trung / Cao / Siêu) trong game, chợ, nhiệm vụ, trang admin và tài liệu. Key dữ liệu `thuong` giữ nguyên nên save cũ không bị ảnh hưởng.
- **Siêu là tiền nạp**: chợ và `CityUI.adapter.pay/wealth` không còn tự trừ hay đổi lẻ Siêu; chỉ Hạ/Trung/Cao quy đổi với nhau. Số dư Siêu giữ nguyên khi mua bán. (Muốn Siêu dùng được trong chợ thì thêm lại `['sieu', 1000000]` vào `MONEY` trong `vg-market.js` và `STV` trong `index.html`.)

## Cập nhật 3: nén ảnh nền Battle

- `assets/combat-bg/Battle_01..04.png` (mỗi ảnh ~6.8 MB, tổng 27.5 MB) → `battle_01..04.webp` (460-560 KB mỗi ảnh, tổng ~2 MB). Giữ nguyên kích thước 2720×1530, WebP quality 92 (PSNR ~42 dB, mắt thường không thấy khác). `Battle_05.png` (trùng `forest.png`, 640×360) → `battle_05.webp`.
- **Sửa lỗi chữ hoa/thường**: code tìm `battle_NN` (chữ thường) nhưng file cũ là `Battle_NN.png` (chữ hoa). Windows bỏ qua phân biệt hoa/thường nên chạy được, còn GitHub Pages thì 404 và rơi về `forest.png`. File mới đặt tên chữ thường nên chạy cả hai nơi.
- `CFG.bgFormats` đổi thành `['webp', 'png']` (thử webp trước). Thêm nền mới: đặt `battle_06.webp` rồi tăng `randomBg.to` trong `js/battle-ui.js`.
- Ảnh gốc PNG vẫn còn trong lịch sử git (commit 8f53551) nếu cần lấy lại.

## Cập nhật: icon pixel 16×16 cho vật phẩm tiêu hao
- Thêm `assets/items/{cell,tonic,nano,shcell}.png` (Pin năng lượng / Tinh dịch hồn lực / Gói nano / Pin lá chắn), render `image-rendering: pixelated`.
- Dùng ở: Hành Trang trong trận (`battle.html` IT_IC), Trang bị & Túi đồ (`vg-bag.js` ITIMG), Phường thị (`city-ui.js` gán `img` cho món có `type` cell/tonic/nano/shcell, `vg-market-ui.js` hàm `art()`).
- Món không có icon riêng vẫn dùng emoji cũ. Muốn đổi icon: thay file PNG cùng tên.
