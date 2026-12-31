# Tranh cho sự kiện

Mỗi sự kiện dùng 1 tranh. Chưa có tranh thì game tự ghép cảnh từ nền trận đấu, nên thiếu tranh nào cũng không lỗi.

## Yêu cầu tranh

- Khổ ngang 16:9, **1280×720** (AI xuất to hơn cũng được, sẽ thu lại).
- Vật chính ở **nửa trái**. **40% bên phải để tối và ít chi tiết** vì các nút lựa chọn nằm ở đó. 15% dưới cùng là nền đất đơn giản.
- Không chữ, không khung, không logo.
- Tên file = ID sự kiện, ví dụ `ev_k_s1.png`.

## Đưa vào game

1. Đổi sang `.webp`, để ở `assets/events/<ID>.webp`.
2. Trong `database/event-scenes.json`, thêm `"img": true` vào đúng ID đó.
3. Thay tranh cũ thì tăng số `v` ở đầu file.

Tranh riêng cho từng kết quả (không bắt buộc): thêm `"end": { "c0_ok": "ev_k_s1_ok.webp", "c0_fail": "..." }`, với `c0` là lựa chọn đầu tiên.

## Câu dùng chung

Dán câu này vào cuối mỗi lần vẽ để 15 tranh cùng một kiểu:

> Style: detailed pixel art / hand-painted fantasy background, xianxia world mixed with ancient mecha, cinematic light, same look as a side-view RPG battle background. 16:9, 1280x720. Main subject in the LEFT HALF. Keep the RIGHT 40% calm and darker (buttons go there) and the bottom 15% simple ground. No text, no letters, no UI, no frame, no watermark.

## 15 tranh (đã có đủ, giữ mô tả để vẽ lại khi cần)

### ev_k_s1 · Xác Vân Giáp bỏ hoang

> An abandoned humanoid war mecha lying on its side beside a mossy forest road, armor rusted and cracked, vines growing over it, a faint blue spirit-stone core still glowing in its open chest.

### ev_k_s2 · Bụi linh thảo trên vách đá

> A steep cliff ledge above a misty abyss, a small cluster of glowing jade-green spirit herbs growing from a crack in the rock, petals drifting in the wind.

### ev_k_s3 · Thương nhân lạc đường

> A nervous travelling merchant with a huge overloaded backpack standing at a fork in a country road at dusk, glancing at a dark bush where two eyes are glinting.

### ev_k_m1 · Trạm truyền tin đổ nát

> A ruined ancient signal tower made of bronze and stone, half collapsed, a weak cyan beam flickering at the top, fresh deep claw marks around its base.

### ev_k_m2 · Suối linh tuyền

> A hidden steaming spirit spring in a bamboo grove, glowing pale-blue water, drops of condensed spirit energy hanging from the leaves, soft mist.

### ev_k_m3 · Hai dị thú tranh lãnh địa

> Two exhausted monstrous beasts fighting over territory on a dusty plain: a dark blue tiger and a black wolf with purple flames, both wounded, dust flying.

### ev_k_m4 · Tiếng chuông cổ miếu

> A small abandoned mountain temple just after rain, wet forest and mist, the interior completely dark, yet the stone steps in front are strangely dry, a bronze bell barely visible inside.

### ev_k_m4b · Đứa trẻ dưới chuông

> Inside a dark old temple, a small child in simple old clothes sits under a large hanging bronze bell, hugging a broken wooden mecha puppet, one candle burning, slightly transparent ghostly edges, sad and quiet, not scary.

### ev_k_m4c · Chiếc hộp gỗ

> A small open wooden box on the stone floor of an old temple under a bronze bell, a few glowing blue spirit stones and an old yellowed letter inside, first morning light coming through the door.

### ev_k_l1 · Phế tích xưởng Vân Giáp

> An ancient mecha workshop revealed deep in an overgrown forest, a huge round stone door carved with glowing formation patterns, broken mecha parts half buried around it.

### ev_k_l2 · Tu sĩ trọng thương

> A wounded cultivator in torn robes leaning against a rock in a rainy valley, holding a storage pouch tightly to the chest, distant torches of pursuers on the hill. No gore.

### ev_k_l3 · Mạch linh thạch lộ thiên

> A fresh landslide exposing a sparkling vein of blue spirit crystals in the hillside, cracked ground, small falling rocks and dust.

### ev_k_x1 · Thiên thạch rơi

> A burning meteorite in a deep smoking crater at night, molten cracks, embers rising, the air distorted by chaotic spirit energy, something vaguely moving at the bottom.

### ev_k_x2 · Lời mời của ẩn sĩ

> A mountain peak above a sea of clouds at sunrise, an old hermit with a long white beard sitting at a stone table under a twisted pine, pouring tea, one empty cup waiting for a guest.

### ev_k_x3 · Vết nứt không gian

> The air in a snowy field cracked like a broken mirror, a tall jagged rift floating above the ground, another world with a purple sky and floating islands visible through it.

## Nối nhiều cảnh

Trong `world-events.json`, kết quả của một lựa chọn có thể ghi `"next": "<ID>"` để mở cảnh tiếp theo ngay sau đó. Cảnh chỉ dùng để nối thì thêm `"hidden": true` để nó không tự xuất hiện trên bản đồ. Mẫu: `ev_k_m4` → `ev_k_m4b` → `ev_k_m4c`.
