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
