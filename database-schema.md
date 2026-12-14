# Vân Giáp — Định dạng dữ liệu của `database/mecha-studio.json` (cập nhật)

> Phần đánh dấu MỚI do bản `admin.html` này thêm. Trường cũ giữ nguyên, dữ liệu cũ vẫn đọc được.

## Cảnh giới chính thức (MỚI) — trường `realm` (số 0–48, trống = chưa đặt)
| realm | Cảnh giới |
|---|---|
| 0–11 | Hoàng / Huyền / Địa / Thiên Giai, mỗi giai: Sơ, Trung, Hậu kỳ (0–2 Hoàng, 3–5 Huyền, 6–8 Địa, 9–11 Thiên) |
| 12–47 | Thánh Giai: 12 tầng × (Sơ, Trung, Hậu) = 36 bậc |
| 48 | Thần Giai |

Trường cũ `rank` (nhân vật) và `lv` (quái) vẫn là "Thánh Giai bậc N" mà game hiện tại dùng, KHÔNG đổi. `realm` là trường mới đứng cạnh. Cần chủ dự án quyết định cách nối hai hệ (xem ghi chú bàn giao).

## Nhân vật `humans[]` — thêm `str`, `agi`, `int`, `realm`
Sức mạnh (máu, sát thương cơ bản) · Nhanh nhẹn (tốc độ, chính xác) · Trí tuệ (mana, khả năng áp dụng hiệu ứng).

## Pet và Drone — vẫn là `equips[]` với `slot:"pet"` hoặc `slot:"drone"`
Trường mới: `mpAtk`, `dmg`, `dmgType:"nontype"`, `dmgShape:"single"|"aoe"`, `acc`, `skill:"<id nguyên liệu nhánh skill>"`, `dur` (ẩn), `recipe:[{m:"<id nguyên liệu>", q:số lượng}]`.
`hp` của Pet/Drone là HP riêng của nó (không phải "+HP" cho Mecha). `dtype` (Sentry/Repair/Shield) giữ nguyên.
`dur`: số lần hư hỏng/thu hồi tối đa trước khi bị phá hủy hoàn toàn.
Chỉ số cuối = giá trị gốc + Σ (q × ảnh hưởng của nguyên liệu).

## `materials[]` — Nguyên liệu (MỚI)
`{ id, name, img?, desc, branch:"monster"|"herb"|"pill"|"method"|"skill", realm?, fxHp, fxMp, fxDmg, fxAcc, fxDur }`
- monster = Tài liệu từ quái vật · herb = Linh dược / quả kì bí · pill = Đan dược · method = Công pháp · skill = Skill.
- `realm` dùng cho Công pháp và Skill. Các `fx*` là ảnh hưởng lên Pet/Drone cho mỗi 1 nguyên liệu (Skill không có `fx*`).

## `database/stat-formula.json` (v:3)
Xuất từ trang Công thức. Trang Hồ sơ đọc tệp này. Có thể chưa tồn tại trên GitHub.

## Hàm GitHub cho trang Công thức/Hồ sơ (`vg-github.js`)
`VG.loadDB()`, `VG.loadFormula()`, `VG.save(path, obj, message)`. Chỉ ghi được `database/stat-formula.json`. Token lưu sessionStorage.
Mecha Studio (`admin.html`) có đồng bộ GitHub riêng, đã có sẵn từ trước.

## `database/npc.json` (v:1) — NPC trong game (MỚI)
Tạo/sửa bằng `AdminEditNPCPlayer.html` (trước đây là `player.html`). `{ v:1, npcs:[ … ] }`
Mỗi NPC: `id`, `name`, `title`, `role` (dan|thuong|dan_su|tho_ren|nhiem_vu|thu_ve|tong_mon|khac), `faction`, `rank` (0–48, cảnh giới như `realm`), `level`, `str`/`agi`/`int` (chỉ số gốc), `zone` (id trong `world-events.json`), `x`/`y` (ô trên bản đồ), `attitude` (friendly|neutral|hostile), `lines[]` (lời thoại), `bio`, `img` (data URL).
Ràng buộc khi lưu: ô nằm trong bản đồ khu vực, không trùng điểm xuất phát, không trùng NPC khác cùng ô.

## `database/jobs.json` (v:1) — Nghề (MỚI)
Tạo/sửa bằng `EditJobMSL.html`. `{ v:1, jobs:[ … ] }`. Mỗi nghề: `id`, `name`, `icon`, `desc`,
`levels[]` (`{name, exp}` — thứ tự = cấp 1,2,3…; `exp` = EXP lên cấp kế tiếp, cấp cuối 0),
`equips[]` (`{id, name, slot, reqLv, desc, img}`), `recipes[]` (`{id, name, reqLv, exp, mats, out, desc}`; `reqLv` = cấp nghề mở khóa, `exp` = EXP nhận khi chế).
Tiến trình nghề của người chơi lưu trong save: `ST.jobs[jobId] = { lv, xp }` (mặc định cấp 1, 0 EXP).

## Phẩm chất — trường `rarity` (tùy chọn) trên `equips[]`, `items[]`, `materials[]` và trang bị nghề (`jobs.json › equips[]`)
6 bậc, thấp → cao: 1 Hoàng phẩm · 2 Huyền phẩm · 3 Địa phẩm · 4 Thiên phẩm · 5 Thánh phẩm · 6 Thần phẩm (màu đỏ). Bảng tên/màu DUY NHẤT nằm trong `vg-grade.js` (`VG.grade`), mọi trang đọc từ đó. Thiếu trường = 1; số lớn hơn 6 gộp về 6. Vật phẩm cũ giữ nguyên số `rarity`, không cần di trú.
Thêm/sửa: Mecha Studio (`admin.html`, ô "Phẩm chất", có thanh lọc theo phẩm chất; danh sách xếp từ thấp → cao) và `EditJobMSL.html` (trang bị nghề).

## Phẩm cấp nhiệm vụ — trường `grade` (tùy chọn) trên `quests[]` của `database/quests.json`
Cùng 6 bậc với phẩm chất (1–6, thiếu = 1, lớn hơn 6 gộp về 6). Thêm/sửa trong `editmisson.html` (ô "Phẩm cấp"). Trong game: bảng Nhiệm vụ có thanh lọc phẩm cấp, mỗi nhóm trạng thái xếp thấp → cao, viền màu + nhãn phẩm cấp ở danh sách và chi tiết.

## Giao diện chỉnh sửa dùng chung
`vg-admin.css` + `vg-admin.js` là mẫu duy nhất cho `admin.html`, `AdminEditNPCPlayer.html`, `AdminEditMonster.html`, `EditJobMSL.html`, `editmisson.html`, `stat-formula.html`, `player.html`: màu/phông nằm ở biến `:root` của `vg-admin.css`; `vg-admin.js` chèn thanh điều hướng giữa các công cụ. Trang dạng form gắn `class="ed"` vào `<body>`. `worldmap-editor.html` là trình vẽ bản đồ toàn màn hình nên giữ bố cục riêng (đã có trong thanh điều hướng của các trang khác).

## Túi đồ & Trang bị của người chơi — nằm trong SAVE (`vg_save_v1`), KHÔNG ghi vào database (MỚI)
Module `vg-bag.js`. Khóa tùy chọn trong save: `inv {id:số lượng}` (id = id trong `mecha-studio.json`), `eq {slot:id}` (slot: head, body, shoulder, arm, glove, leg, boot, weapon, backpack, wing, pet, drone), `petBag {id:số lượng}`, `eqB {max,atk,spd,sh}` (tổng chỉ số trang bị, tính lại từ database mỗi lần mặc/tháo/mở túi). Vật phẩm cũ `cell/tonic/nano/shcell` vẫn ở `ST.items`. Save cũ không có các khóa này vẫn chạy.
Sức chứa túi chính 200 ô (10 ô/hàng), mỗi id là 1 ô (cộng dồn số lượng). Túi đầy → vào `petBag` (cần mặc Ba lô + Pet, tối đa 20 ô); không có Pet thì báo không nhặt được. Hàm nhặt đồ: `VG.bag.add(ST, id, qty)` → `{ok, where, msg}`.
Pet/Drone: `hp` là HP riêng, không cộng vào chỉ số Mecha. Cánh/Drone/Pet cần mặc Ba lô trước.

## `database/world-events.json` (v:1) — Sự kiện ngẫu nhiên trên bản đồ
Tạo/sửa bằng `EditEvent.html` (trước đây sửa tay). `{ v, note, tiers{}, monsters[], events[], zones[] }`. Game bắt buộc có `events` và `zones` (thiếu thì không khởi động). `EditEvent.html` chỉ sửa `tiers` và `events`, giữ nguyên `monsters` và `zones`.
- `tiers`: đúng 4 khóa cố định `small` · `medium` · `large` · `super` (thứ tự trong game, không thêm được bậc mới). Mỗi bậc: `name`, `icon`, `color`, `weight` (≥1; game coi 0 là 1).
  Chọn sự kiện: bốc bậc theo `weight` (chỉ tính bậc có ít nhất 1 sự kiện **đủ điều kiện**), rồi bốc 1 sự kiện trong bậc theo `weight` riêng của sự kiện (mặc định 1). Bậc quyết định cảnh giới dị thú so với người chơi: Nhỏ −3, Trung 0, Lớn +3, Siêu +6 (±4, trong `index.html › pickMon`). Bí cảnh và boss cũng dùng bậc này (chỉ dùng sự kiện giao chiến).
- `events[]`: `id` (duy nhất; đang nằm trong save người chơi nên không đổi id đã dùng — xóa thì điểm sự kiện cũ tự biến mất khi tải), `name`, `tier`, `desc`, `type` (`battlevsmonster`, hiện chưa dùng),
  `xp` (KN gốc × hệ số theo cảnh giới dị thú; chỉ dùng khi quái không có `xp` riêng), `stone {thuong|trung|cao|sieu: [min,max]}` (cộng khi thắng),
  `drops[] {id, q, chance}` (`chance` là PHẦN TRĂM 0–100, thiếu = 100; ví dụ `chance:1` = 1%),
  `monsters[]` (chỉ dùng ở chế độ luyện tập; trên bản đồ dị thú chọn theo cảnh giới + địa hình), `lvDelta` / `hpMul` / `atkMul` (chỉ áp dụng cho quái KHÔNG có `rank`; hiện mọi quái trong `monsters.json` đều có `rank`).
- Điều kiện xuất hiện (mọi loại sự kiện, đều không bắt buộc): `weight` (trọng số trong bậc, mặc định 1), `minRank` / `maxRank` (0–48, cảnh giới người chơi), `once` (true = chỉ gặp 1 lần trong save), `cooldown` (số ngày `ST.day` phải chờ sau khi giải quyết). Đã giải quyết = thắng trận hoặc chọn xong kỳ ngộ, ghi vào `ST.evDone{id: ngày}` trong save; boss không tính.
- **Kỳ ngộ** (`type: "choice"`): sự kiện có lựa chọn, không tự đi lang thang / phục kích, không sinh trong bí cảnh, chiếm 1 ô. Thêm `icon` (ký hiệu trên bản đồ) và `choices[]` (1–4; người chơi luôn có thêm nút “Rời đi”). Mỗi lựa chọn:
  `text`, `cost {thuong|trung|cao|sieu: số}` (trừ khi chọn; thiếu thì nút bị khóa), `minRank` (lựa chọn ẩn khi chưa đủ cảnh giới),
  `check {stat: str|agi|int, diff: easy|medium|hard|extreme}` (thử vận; tỉ lệ = 85/65/45/25% + 40 × (chỉ số ÷ mức trung bình ở cảnh giới − 1), mức trung bình = 10 + 10/3 × cảnh giới, kẹp 5–95%),
  `ok` (kết quả, hoặc khi thử thành công) và `fail` (khi thử thất bại). Mỗi kết quả: `text`, `xp` (× hệ số cảnh giới người chơi), `stone {…: [min,max]}`, `drops[] {id,q,chance}`, `hp` / `en` (% HP / linh lực tối đa, âm = mất, HP không xuống dưới 1),
  `fight: true` (chọc giận dị thú: kỳ ngộ thành trận đánh, không chọn lại được; thắng nhận `xp`/`stone`/`drops` của sự kiện), `keep: true` (kỳ ngộ ở lại trên bản đồ; chỉ có hiệu lực khi lựa chọn KHÔNG thử vận).
  Trao thưởng qua `VG.quest.grant` (tự đột phá, túi đầy thì báo). Nội dung kỳ ngộ do dự án tự viết.
- `monsters[]`: quái gốc (`name, lv, hp, atk, spd, sh, shape`), bị `monsters.json` ghi đè theo `id`. `zones[]`: khu vực cũ 22×22, dùng khi không có `worldmap.json`.

## `database/monsters.json` (v:1) — Quái & Boss (MỚI)
Tạo/sửa bằng `AdminEditMonster.html`. `{ v:1, monsters:[ … ] }`. Trộn vào `world.monsters` theo `id` (trùng id = ghi đè quái gốc trong `world-events.json`); quái thiếu `hp`/`atk`/`spd` > 0 thì bị bỏ qua (chưa vào game).
Mỗi quái: `id`, `name`, `kind` (`monster`|`boss`), `shape` (wolf|turtle|tiger), `rank` (0–48, cùng hệ cảnh giới người chơi), `hp`/`atk`/`spd`/`sh` (chỉ số cơ bản, lấy từ database), `weight` (trọng số xuất hiện), `xp` (tùy chọn, trống = theo sự kiện), `terrain[]` (trống = mọi nơi), `roam` (di chuyển trên bản đồ; 5 phút/bước theo đồng hồ thật), `range` (phạm vi tấn công, ô; 0 = tự động theo bậc), `angry` (0–100, độ hung dữ), `img` (data URL), `desc`.
Boss: `bossMap {x, y, roam (bán kính đi lại), respawnDays, respawnKills, tier}`; hạ boss thì hồi sinh sau số ngày hoặc số trận (`ST.bossDown` trong save).
Kích thước trên bản đồ: `0.8 + 0.025 × rank`; `rank 48` (Thần Giai) chiếm 3×3 ô. Số quái trên bản đồ = ×3 bản cũ; vùng ngoài lãnh thổ và xa thành dày hơn trong lãnh thổ. Quái chọn theo cảnh giới người chơi (±4 bậc, lệch theo cấp sự kiện), mỗi lần giao chiến có 35% đổi sang loại khác cùng cỡ ô.

## `database/quests.json` (v:1) — Nhiệm vụ, thành tựu, danh tiếng (MỚI)
Tạo/sửa bằng `editmisson.html`. Chỉ lưu ĐỊNH NGHĨA; tiến độ người chơi nằm trong save (`ST.q`), không ghi lên GitHub.
`{ v, factions[], repLevels[{min,name,discount}], quests[], achievements[] }`
Nhiệm vụ: `id`, `name`, `type` (system|main|side|chain|daily|repeat), `scope` (country|sect|system = tab hiển thị), `desc`, `giver` (id NPC, trống = nhận trong bảng), `giveAt {x,y,r}`, `turnIn` (id NPC trả), `turnAt {x,y,r}`,
`req {rank, country, quest[], notQuest[], questActive[], flag[], noFlag[], rep{phe:số}, season[0-3], day[a,b]}`,
`objectives[] {t: kill|collect|talk|use|explore|visit, target, n, text, x,y,r (explore), fn (use), consume (collect)}`,
`rewards {xp, stones{thuong,trung,cao,sieu}, items[{id,q}], rep{phe:số}, flags[]}`,
`choices[] {text, rewards, rep, flags}` (nhân quả: người chơi chọn khi trả; thưởng cộng vào thưởng gốc), `next[]` (id nhiệm vụ mở khóa), `repeat {days}`, `onGive`, `onDone`.
Thành tựu: `{id, branch (combat|explore|quest|rep), name, stat (kills|boss|cleared|visited|quests|repMax), goal, reward}`.
Save: `ST.q = {st:{id:{s,p[],d,n,ch}}, flags, rep, ach, pin, track{kills,boss,visited,talk,seen,names}}` — thiếu thì tự tạo mặc định (save cũ chạy bình thường).

## `database/npc.json` (v:2) — trường mở rộng cho NPC (tương thích ngược với v:1)
Giữ nguyên trường cũ. Thêm (tùy chọn): `functions[]` (quest | shop | rest | guide | job:<id nghề>), `shop[{id,price{thuong},q}]` (id = vật phẩm cũ cell/tonic/nano/shcell hoặc id trong mecha-studio.json), `restCost{}`, `guide`, `dialog {start,nodes{id:{text|[{if,text}],choices[{text,go,if,do[]}]}}}` (do: accept|flag|rep|give|shop|rest|openquests|end),
`schedule {mode:'patrol', stepMin, path[{x,y}]}`, `showIf` (cùng cú pháp `req`). `zone:'the_gioi_van_giap'` = ô tuyệt đối trên bản đồ 300×600. Module: `vg-quest.js`.

### Biến số trong mô tả nhiệm vụ (`desc`, `onGive`, `onDone`, `objectives[].text`)
`{n}` `{target}` `{from}` `{to}` `{item}` `{x}` `{y}` `{fn}` (của mục tiêu 1; mục tiêu k dùng `{ok.n}`, `{ok.target}`…), `{giver}` `{turnIn}` `{reward}` `{name}`. Tên lấy từ database (quái, NPC, địa điểm). `text` trống = tự sinh theo loại mục tiêu.
Mục tiêu mới `deliver`: `{t:'deliver', from:<id địa điểm hoặc NPC>, to:<id>, itemName}` — tới `from` để nhận, tới `to` để giao (2 bước, lưu trong save).

## Cơ chế chỉ số Mecha (MỚI)
Chỉ số nhân vật (`ST.p`: max, atk, spd, shMax) = chỉ số cơ bản của Mecha. Trang bị chỉ cộng vào Mecha qua `ST.eqB` (tính lại mỗi lần mặc/tháo), KHÔNG ghi vào `ST.p`. Tháo trang bị thì chỉ số Mecha về lại chỉ số cơ bản. Túi đồ hiển thị 2 hàng: "Nhân vật = Mecha cơ bản" và "Mecha khi mặc trang bị"; bảng Nhân vật hiển thị chỉ số gốc + dòng tổng khi đang mặc. Trận đấu (`battle.html`) vẫn dùng chỉ số gốc + `eqB`.

## Bộ Mecha cơ bản "Utopia" (MỚI) — trong `database/mecha-studio.json › equips[]`
12 bộ phận, id `utopia_<ô>` (head, body, shoulder, arm, glove, leg, boot, weapon, backpack, wing, pet, drone), trường `set:"Utopia"`, phẩm chất 1. Chỉ số khởi điểm nhỏ, chỉnh trong Mecha Studio. Mỗi bản save được tặng bộ này vào túi đồ 1 lần (cờ `ST.starter`); túi đầy thì chưa đặt cờ và thử lại lần mở túi sau.

## `database/blueprints.json` (v:1) — Bản vẽ chế tạo (MỚI)
Tạo/sửa bằng `AdminEditBlueprint.html`. `{ v:1, blueprints:[ … ] }`. Mỗi bản vẽ: `id`, `name` ("Bản vẽ <tên trang bị>"), `target` (id trang bị trong `mecha-studio.json`), `job` (id nghề trong `jobs.json`), `reqLv` (cấp nghề), `exp` (EXP nghề nhận khi chế), `rarity` (1–5), `desc`,
`stones{thuong,trung,cao,sieu}` (trừ riêng từng loại), `cores[{id,q}]` (Tinh hạch quái thú), `monmats[{id,q}]` (Vật liệu từ yêu thú), `extra[{id,q}]` (vật phẩm bổ sung để cân bằng). `id` nguyên liệu = id trong `mecha-studio.json` hoặc `city-items.json`.
Trong game (bảng Nghề → mục "Bản vẽ chế tạo"): cần đã học nghề, đủ cấp nghề, đủ linh thạch + nguyên liệu trong túi (túi chính + túi Pet). Thành công: trừ nguyên liệu, thêm trang bị vào túi, cộng EXP nghề (lên cấp theo `jobs.json › levels`). Túi đầy: hủy chế tạo, không mất gì.

## Hệ nguyên tố (MỚI) — `database/elements.json`, `database/equip-elements.json`, `vg-element.js`, `EditTypeGame.html`
**Trạng thái: ma trận ĐÃ DUYỆT 2026-11-28; dữ liệu + trình chỉnh sửa + module + loader `GM.loadElements()` (vg-core.js) đã xong. CHƯA nối vào damage trong `battle.html`: `monsters.json` chưa có trường hệ cho quái nên chưa có hệ phòng thủ để tính khắc chế.**
- `elements.json` (v:1): `order[]` (thứ tự vòng tròn như sơ đồ), `elements[]` (12 hệ: `id,name,role,icon,color,desc,effects[2]`), `effects[]` (24 hiệu ứng: `id,element,name,vi,category,domain,target,desc,duration(lượt),chance(%),stackLimit,value,unit,stat,tick,resistType,cleanseable,ccGroup,pvp{chanceMult,durationMult,valueMult},diminishing,engine,note,proposed`), `rules` (hệ số ×1.5/×1.0/×0.75, trần kháng, nhóm khống chế cứng), `matrix{status,approved,approvedAt,strong{hệ:[2 hệ bị khắc chế mạnh]}}`, `matrixProposed` (bản cân bằng AI + lý do từng thay đổi), `matrixOriginal` (bảng gốc của prompt để đối chiếu).
- Ma trận chỉ lưu `strong` (A khắc B). "Bị khắc chế ×0.75" được SUY RA từ đó → luôn đối xứng; sơ đồ và hệ số combat dùng cùng nguồn.
- `engine`: `ready` = chỉ số đã có (hp, atk, spd, en, dmgRed…); `mapped` = ánh xạ vào chỉ số hiện có / cần hook combat; `needs` = game chưa có hệ thống (Evasion/Accuracy người chơi, ẩn nấp, di chuyển bản đồ) — chưa nối, không tạo giả. Plasma Thermal Surge ánh xạ vào chi phí `en` vì game chưa có hệ nhiệt (cần phê duyệt).
- `equip-elements.json` (v:1): `tags{<id trang bị trong mecha-studio.json>: {el, fx[], chance, el2, ratio, dmgBonus, pen, resist{hệ:%}, statusResist, durRed}}`. Vắng mục = không hệ (Non type). Vũ khí: `el2/ratio/pen/dmgBonus/chance`; bộ phận: `resist/dmgBonus/statusResist/durRed/pen`; Pet/Drone: `el/fx/chance`. Không sửa `mecha-studio.json`; trường cũ `dmgType:"nontype"` của Pet/Drone giữ nguyên.
- API: `VG.element.mult(att,def)`, `.audit(strong,declared)`, `.calc(base,att,def)` (nhân hệ số đúng 1 lần), `.wheelSVG({sel})`, `.checkTag(tag)`.

## Marketplace NPC — không đổi schema SAVE

Nguồn catalog là `database/city-items.json`: `cat` thuộc thao/dan/khi/phu/khoang, phẩm cấp 1–3; `price` là giá trị quy về Linh Thạch Hạ. Không thêm bảng hàng hoặc định giá trang bị Mecha.

API `VG.market.setCatalog(items)` nhận `{id,name,type,tier,price,he,desc}` và trả whitelist. `quote(ST,{side,id,qty})` chỉ xem trước; `transact(ST,request)` kiểm tra lại, stage inv/petBag/items/stones rồi commit. Kết quả gồm `ok,code,msg,id,side,qty,unitPrice,total,owned,maxQty,where,balance,balanceAfter`. Truyền `expectedUnitPrice` khi xác nhận; lệch giá trả `PRICE_CHANGED`.

CityUI adapter bổ sung `loadMarket,quoteMarket,tradeMarket,marketSnapshot,marketQuestWarning`. Adapter game persist một lần sau thành công rồi refresh HUD/nhiệm vụ; `persisted:false` là chưa xác minh lưu, không phải rollback. Giao diện `VG.marketUI.mount(container,ctx)`/`destroy()` dùng chung cho game và preview.

Không thêm trường save. Vật phẩm đang mặc không thuộc nguồn bán; trừ inv trước petBag. Hàng cho nhiệm vụ collect vẫn bán được kèm cảnh báo; tiến độ dựa trên lượng còn lại.

## database/pills.json — 130 đan dược (MỚI)
`{v, craft, combat, items[]}`. Mỗi item: `id pill_001…130, stt, name, rarity 1-6, tier 1-6, group (exp|brk|stat|bat|heal|elem|multi), type, minLv, price (tham khảo, không bán chợ), desc, note`.
- `type:exp` val = % EXP cần cho cảnh giới kế · `stat` stats{max,atk,spd,enMax,soulMax,shMax} + lim (số viên tối đa/nhân vật) · `bat` buff[{stat:atk|spd|dmgRed,pct}] + battles (số trận) + el[] (id hệ, lưu sẵn, chưa tác động) · `brk` val (CHƯA nối) · `nano|cell|tonic` hồi HP%/năng lượng/hồn lực (dùng được cả trong chiến đấu), `fx` = hiệu ứng phụ dự phòng (chưa nối).
- `craft`: baseByTier, perLv, min, max, failExpPct. Tỉ lệ = nền(bậc) + perLv×(cấp nghề − reqLv bản vẽ), kẹp [min,max]; đan có thể ghi đè `rate0, perLv, failExpPct`. Thất bại: mất nguyên liệu + linh thạch, nhận failExpPct% EXP nghề.
- Save: `ST.pill = {used:{id:n}, buff:[{id,name,battles,fx,el}]}`. Bản vẽ: `bp_pill_NNN` (nghề `luyendan`, nguyên liệu = linh dược trong linh-duoc.json). Nghề Luyện đan mở rộng 10 cấp trong jobs.json.

## `database/drops.json` (v:1) — Vật phẩm rơi khi thắng trận (MỚI) · `vg-loot.js`
`{v, note, monster:{blueprintChance, bossBlueprintChance, blueprintQty}}` — số là % (0–100). Thiếu file → mặc định 20 / 20 / 1.
- Lúc thắng trận (battle.html), mỗi nguồn tung riêng rồi cho vào túi ngay, hiện ở bảng "Chiến thắng" (dòng "Rơi:"):
  1. `drops[]` của sự kiện (`world-events.json`) — như cũ, giờ tính trong trận thay vì lúc về bản đồ.
  2. `drops[]` của con quái (`monsters.json`, tùy chọn, dạng `{id, q, chance}`) — vật liệu "xác quái" riêng từng loài.
  3. Bản vẽ Skill: `blueprintChance`% rơi `blueprintQty` bản vẽ, chọn ngẫu nhiên đều trong toàn bộ skill có bản vẽ (`skill-items.json`, 400 cái). Boss dùng `bossBlueprintChance`.
- Túi đầy: món nào không vừa thì bỏ lại (các món khác vẫn nhận). Luyện tập: không rơi.
- Save: `ST.result.loot = {got:[{id,q,name,src}], lost:[…]}` để bản đồ ghi nhật ký "Nhặt được …". Kết quả cũ không có `loot` → bản đồ tự tung `drops[]` của sự kiện như trước.

### Nguyên liệu yêu thú (MỚI) — `database/city-items.json` · `branch:"monster"`
103 nguyên liệu `ythu_*`: 5 Yêu Hạch theo giai (`cat:"yeuhach"`, phẩm 1–5) + 98 bộ phận (`cat:"yeuthu"`), **mỗi loài 5–8 bộ phận** phẩm 1–5.
Rơi qua `drops[]` của từng con trong `monsters.json` (tung riêng từng dòng):
Yêu Hạch 25% · phẩm 1: 35% (×1→×5 theo bậc) · phẩm 2: 25% (×1→×3) · phẩm 3: 6→18% · phẩm 4: 2→15% · phẩm 5: 0,5→5% (Hoàng → Thánh T9–T12).
AdminEditBlueprint đọc `database/city-items.json` nên các món này hiện ở nhóm "Tài liệu từ quái vật" khi chọn Tinh hạch / Vật liệu yêu thú cho bản vẽ.

## Luyện Kỹ Đài & Prime Hangar (MỚI) · `vg-forge-common.js`, `vg-skillforge.js`, `vg-prime.js`
Mở từ **Túi đồ** (2 nút cạnh "Gỡ tất cả"); script tự nạp khi bấm nên `index.html` không cần thẻ `<script>`. Muốn đặt nút ở chỗ khác: nạp 2 file rồi gọi `VG.skillforge.open()` / `VG.prime.open()`.
- **Bản vẽ Skill** (`skill-items.json` → `skills[i].blueprint`): thêm `cores` (Yêu Hạch ×2) + `monmats` (2 bộ phận yêu thú theo hệ/nhánh). Nhánh thường dùng Hoàng Giai, Cơ giáp/Hỗ trợ dùng Huyền Giai, Tuyệt kỹ dùng Địa Giai. `VG.skillmarket.craft` giờ trừ cả nguyên liệu. Bản sao `bp_*` trong `blueprints.json` có cùng số liệu (bảng Nghề dùng) — **sửa giá skill thì sửa ở `skill-items.json`** (Luyện Kỹ Đài đọc chỗ này).
- **Bộ phận Prime: 12 ô × 6 bậc = 72 món mỗi Prime** (`vg-solomon.js` sinh lúc chạy): 12 ô như Túi đồ (Đầu, Thân, Vai, Tay, Găng, Chân, Giày, Vũ khí, Ba lô, Cánh, Drone, Pet). Bậc 1→6 = Hoàng/Huyền/Địa/Thiên/Thánh/Thần Giai = **1→6 ô khảm Skill**. Id `sol_<mẫu>_<ô>_t<bậc>`; riêng bậc 3 giữ id cũ `sol_<mẫu>_<ô>` để save cũ không mất đồ. Chỉ số = mẫu Utopia × 0,5 / 0,75 / 1 / 1,5 / 2,2 / 3,2. Mặc Thân của Prime nào thì nhân vật trên bản đồ hiện hình Prime đó (`solomonId`).
- **720 bản vẽ Prime** `bp_<id bộ phận>` (`blueprints.json`), mỗi bậc chế riêng. Nguyên liệu theo bậc từ 2 loài yêu thú hợp mẫu: bậc 1 Yêu Hạch Hoàng ×3 + phẩm 1 ×8+8 + phẩm 2 ×3+3 … bậc 6 Yêu Hạch Thánh ×12 + phẩm 3 ×20+20 + phẩm 4 ×8+8 + phẩm 5 ×3+3; Thân/Vũ khí/Ba lô thêm 1–2 món. Linh thạch 2 Trung → 3 Cao + 1 Siêu. Bậc 1–2 cần Luyện khí cấp 1, bậc 3+ cấp 2. Sửa bằng AdminEditBlueprint.
- **Cộng hưởng Prime** (`vg-solomon.js` → `S.SET`, cộng trong `VG.bag.calc` nên vào cả trận đấu): mặc nhiều ô cùng một Prime (bậc nào cũng tính) → cộng % trên tổng chỉ số của chính các bộ phận đó: 2 món +5% HP · 4 +5% Công · 6 +8% Tốc · 8 +8% HP & Lá chắn · 12 +12% tất cả (cộng dồn).
- Ảnh lớn Prime: `assets/prime/<mẫu>.webp` (lấy từ ảnh preview có sẵn trong `msl-solomon-embed.js`).

## Đột phá (bình cảnh) & 6 Tiên Đan (MỚI) · `vg-core.js` GM.gate, `vg-pill.js`, `database/pills.json`
- Lên tiểu cảnh giới (Sơ → Trung → Hậu kỳ, các kỳ trong một Tầng Thánh) vẫn **tự động** khi đủ EXP.
- **16 bình cảnh** — EXP dừng ở mức đầy (HUD ghi "Bình cảnh"), phải dùng đúng Tiên Đan trong Túi đồ:
  Hoàng Hậu kỳ → Huyền (**Hoàng Tiên Đan** `pill_021`) · Huyền → Địa (**Huyền** `pill_022`) · Địa → Thiên (**Địa** `pill_023`) · Thiên → Thánh T1 (**Thiên** `pill_024`) · mỗi Tầng Thánh → Tầng kế, 11 lần (**Thánh** `pill_025`) · Thánh T12 Hậu kỳ → Thần Giai (**Thần Quang** `pill_026`).
- Đổi mốc / đan: `GM.BRK` và `GM.gateKey` trong `vg-core.js`. Dùng sai đan, chưa tới bình cảnh hoặc chưa đầy EXP → báo lý do, **không trừ đan**. Đột phá thành công: +1 cảnh giới, +10 điểm tiềm năng, hồi đầy HP/MP.
- Có Tiên Đan: luyện ở **Lò luyện đan** (`bp_pill_021…026`, Luyện đan cấp 1/3/5/7/9/10), hoặc **rơi khi hạ quái lúc đang ở bình cảnh** (`drops.json` → `brk.chance` 8%, boss `bossChance` 40%).
- 20 đan "Hỗ trợ đột phá" cũ (`pill_021…040`) được thay bằng 6 Tiên Đan; bản vẽ `bp_pill_027…040` bị bỏ.

