# Mecha Star Link — Vân Giáp

Repo: https://github.com/adumaVn007/Mecha-Star-Link
Trang chính (GitHub Pages): https://adumavn007.github.io/Mecha-Star-Link/

## ▶ Vào game
- https://mecha-star-link.pages.dev/ — game
- https://adumavn007.github.io/Mecha-Star-Link/play.html — đường dẫn ngắn, tự chuyển vào game
- https://adumavn007.github.io/Mecha-Star-Link/battle.html — màn chiến đấu (game tự mở, không vào trực tiếp)
- https://adumavn007.github.io/Mecha-Star-Link/bag-test.html — test Túi đồ & Trang bị (không đụng save thật)

## 🛠 Công cụ chỉnh sửa
- https://adumavn007.github.io/Mecha-Star-Link/admin.html — Mecha Studio (admin)
- https://adumavn007.github.io/Mecha-Star-Link/stat-formula.html — chỉ số theo cấp bậc
- https://adumavn007.github.io/Mecha-Star-Link/AdminEditNPCPlayer.html — NPC
- https://adumavn007.github.io/Mecha-Star-Link/AdminEditMonster.html — quái & boss
- https://adumavn007.github.io/Mecha-Star-Link/EditEvent.html — sự kiện ngẫu nhiên trên bản đồ: giao chiến & kỳ ngộ có lựa chọn (thử Str/Agi/Int), bậc, tỉ lệ, điều kiện xuất hiện, thưởng (database/world-events.json)
- https://adumavn007.github.io/Mecha-Star-Link/EditJobMSL.html — nghề
- https://adumavn007.github.io/Mecha-Star-Link/AdminEditBlueprint.html — bản vẽ chế tạo
- https://adumavn007.github.io/Mecha-Star-Link/editmisson.html — nhiệm vụ / NPC / thành tựu / danh tiếng
- https://adumavn007.github.io/Mecha-Star-Link/worldmap-editor.html — bản đồ thế giới
- https://adumavn007.github.io/Mecha-Star-Link/player.html — hồ sơ người chơi
- https://adumavn007.github.io/Mecha-Star-Link/EditPlayoutCombat.html — nền giao diện chiến đấu theo địa hình (database/combat-ui.json)
- https://adumavn007.github.io/Mecha-Star-Link/EditSkill.html — skill trang bị & skill cơ bản (database/skills.json, ghi đè skill trong mecha-studio.json)
- https://adumavn007.github.io/Mecha-Star-Link/EditTypeGame.html — hệ nguyên tố: 12 hệ, 24 hiệu ứng, sơ đồ khắc chế, gắn hệ lên trang bị (database/elements.json + database/equip-elements.json)

## 🤖 Mecha 3D / thư viện
Trang tổng hợp (vào đây trước, đã chia nhóm): https://adumavn007.github.io/Mecha-Star-Link/mecha-library.html

**1. Mecha Studio dùng chung**
- https://adumavn007.github.io/Mecha-Star-Link/mecha-studio.html — quản lý / chỉnh sửa Mecha modular

**2. Prime Mecha — 2 trang riêng, chức năng khác nhau**
- https://adumavn007.github.io/Mecha-Star-Link/prime-mecha-lab.html — Lab: thử nghiệm và lắp ghép
- https://adumavn007.github.io/Mecha-Star-Link/prime-mecha-library.html — Thư viện tra cứu (đọc `database/prime-mecha.json`)

**3. Solomon — model có GLB / 2.5D (cùng đọc `database/solomon-mecha.json`)**
- https://adumavn007.github.io/Mecha-Star-Link/solomon-hangar.html — Hangar 3D, xem và ghép 10 model
- https://adumavn007.github.io/Mecha-Star-Link/solomon-isometric-gallery.html — Gallery 2.5D, tự đọc database, không khai báo model thủ công trong HTML

**4. Solomon — concept art tham khảo (KHÔNG nằm trong database model / gameplay)**
- https://adumavn007.github.io/Mecha-Star-Link/solomon-concept-gallery-02.html — Concept Set 02
- https://adumavn007.github.io/Mecha-Star-Link/solomon-concept-gallery-03.html — Concept Set 03
- https://adumavn007.github.io/Mecha-Star-Link/solomon-concept-gallery-02-part-2.html — Concept Set 02 phần tiếp #35–#44 (đọc manifest riêng)

Cấu trúc và quy tắc: [MSL_LIBRARY_STRUCTURE_v0.8.md](MSL_LIBRARY_STRUCTURE_v0.8.md)

**Chốt liên kết database**
- Link vào thư viện: `mecha-library.html` (một cửa duy nhất, đã chia nhóm)
- Solomon: `database/solomon-mecha.json` — Hangar, Gallery 2.5D và game (`vg-solomon.js`) cùng đọc file này
- Prime: `database/prime-mecha.json` — Prime Library đọc; Prime Lab tự khai báo trong mã, chưa nối vào game
- Concept Solomon: `database/solomon-concept-*.json` — chỉ để tham khảo, không vào chiến đấu / trang bị / save
- Mecha Studio: không đọc database (chỉ xuất file JSON); `database/mecha-studio.json` do `admin.html` quản lý

## 📦 File dữ liệu & file lớn (mở bằng link, không dán vào chat)
Mở trực tiếp (raw):
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/mecha-studio.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/worldmap.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/world-events.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/drops.json — tỉ lệ rơi đồ khi thắng trận (bản vẽ Skill 20%)
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/monsters.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/quests.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/npc.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/jobs.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/blueprints.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/origins.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/city-items.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/combat-ui.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/skills.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/solomon-mecha.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/prime-mecha.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/solomon-concept-02.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/solomon-concept-set-03.json
- https://raw.githubusercontent.com/adumaVn007/Mecha-Star-Link/main/database/solomon-concept-02-part-2.json

File lớn (xem trên GitHub):
- https://github.com/adumaVn007/Mecha-Star-Link/blob/main/msl-solomon-embed.js (~4,6 MB)
- https://github.com/adumaVn007/Mecha-Star-Link/blob/main/msl-prime-embed.js (~1,3 MB)
- https://github.com/adumaVn007/Mecha-Star-Link/blob/main/msl-concept02-embed.js (~4 MB, ảnh Concept Set 02 + phần tiếp)
- https://github.com/adumaVn007/Mecha-Star-Link/blob/main/msl-concept03-embed.js (~2,9 MB, ảnh Concept Set 03)
- https://github.com/adumaVn007/Mecha-Star-Link/blob/main/MSL-npc-nhiemvu.zip
- https://github.com/adumaVn007/Mecha-Star-Link/blob/main/database-schema.md — định dạng dữ liệu

## 🧩 Module dùng chung
vg-skill.js · vg-combat-scene.js · vg-core.js · vg-github.js · vg-char.js · vg-bag.js · vg-quest.js · vg-mapart.js · vg-admin.js/.css · worldmap-gen.js · city-ui.js

## Triển khai
Settings → Pages → Deploy from a branch → `main` / `(root)`. Có `.nojekyll` để Pages không chạy Jekyll.


## 🔮 Hệ nguyên tố (EditTypeGame)
- Trang chỉnh sửa: https://adumavn007.github.io/Mecha-Star-Link/EditTypeGame.html
- Dữ liệu: `database/elements.json` (12 hệ, 24 hiệu ứng, ma trận khắc chế) · `database/equip-elements.json` (gắn hệ lên trang bị) · module dùng chung `vg-element.js`
- Hệ số: khắc chế ×1.5 · bình thường ×1.0 · bị khắc ×0.75. Ma trận khắc chế ĐÃ DUYỆT ngày 2026-11-28 (3 thay đổi so với bảng gốc, xem `matrixProposed.changes`).
- Chưa nối vào `battle.html` (xem `database-schema.md`, mục “Hệ nguyên tố”).

https://adumavn007.github.io/Mecha-Star-Link/editSecretReam.html Edit bí cảnh (kích thước, số quái, phần thưởng)

https://adumavn007.github.io/Mecha-Star-Link/AdminEditHerb.html Xem/sửa danh sách 100 linh dược (database/linh-duoc.json)

https://adumavn007.github.io/Mecha-Star-Link/AdminEditPill.html Edit 130 đan dược (database/pills.json); bản vẽ đan: AdminEditBlueprint.html (bp_pill_001…130); trong game: thành trì → ⚗ Lò luyện đan

https://adumavn007.github.io/Mecha-Star-Link/EditSkillItem.html Edit Skill Item (nâng cấp, chi phí, hiệu ứng 120 skill)

https://adumavn007.github.io/Mecha-Star-Link/skill-test.html Test Skill Item / khảm / tooltip (save tạm, không ghi save thật)
