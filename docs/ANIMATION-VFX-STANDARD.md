# Chuẩn Animation & VFX trong Battle — Mecha Star Link

> Phiên bản 1 · 05/12/2026 · Người viết: Travis (backend)
> Áp dụng cho: animation đòn đánh của Mecha/quái, VFX va chạm, tia/đạn, trong `battle.html` bản JS/HTML và khi chuyển sang Godot 4.
> Demo chạy thử: mở thẳng `tools/vfx-attack-demo.html` (file:// được, không cần server).

Mục tiêu: **ai làm asset cũng ra cùng một chuẩn, code đọc được ngay, không phải sửa tay từng file.**

---

## 1. Thuật ngữ

| Từ | Nghĩa |
|---|---|
| **Sheet** | Ảnh chứa mọi frame xếp **một hàng ngang**, các frame bằng nhau |
| **Pivot** | Điểm chân nhân vật chạm đất trong frame. Code đặt pivot đúng vị trí đứng trên sân |
| **Hit-frame** | Frame mà đòn chạm mục tiêu. Mọi thứ (VFX, damage, rung) chạy đúng lúc này |
| **Socket** | Điểm gắn trên nhân vật: `muzzle` (mũi vũ khí / nòng súng), `blade_tip`, `core` (lõi ngực). Gốc phát tia/đạn |
| **Hurtbox** | Vùng thân thật của quái, nơi nhận đòn |
| **Hit point** | Điểm va chạm = giao của đường đòn với hurtbox. VFX va chạm nổ ở đây, **không nổ ở tâm quái** |
| **Hit-stop** | Khựng hình vài chục ms khi trúng đòn cho cảm giác có lực |
| **Mask trắng** | VFX vẽ màu trắng/xám, code nhuộm màu lúc chạy (`tint`) → 1 file dùng cho mọi hệ |

---

## 2. Thứ tự một đòn đánh (Battle timeline)

```
chọn skill
 → play(anim attack)                         // chạy sheet của Mecha
 → tới hitFrame:
      p0  = socket muzzle của frame đó
      hit = giao(đường đòn từ p0, hurtbox quái)
      spawn trail (beam/đạn)  p0 → hit       // nếu skill có
      spawn VFX va chạm tại hit
      applyDamage()                          // TÍNH SỐ Ở ĐÂY, không tính trước
      pop số + quái chớp trắng + rung + hit-stop
 → anim chạy hết → về idle → lượt kế
```

- **Mọi thời gian chia cho `UI.speed`** (x1/x2/x3), không dùng `setTimeout` cố định → đổi tốc độ vẫn khớp.
- Hit-stop: làm chậm toàn cảnh còn 5% trong `hitStop` ms (không dừng hẳn).

---

## 3. Chuẩn Animation đòn đánh (sprite Mecha / quái)

### 3.1 File
| Mục | Chuẩn |
|---|---|
| Định dạng | **PNG hoặc WebP có alpha mềm**. ❌ Không dùng GIF (alpha chỉ 2 mức → răng cưa, AI hay cắt sai frame) |
| Bố cục | 1 hàng ngang, N frame bằng nhau, không viền, không chữ |
| Khung | **Cùng 1 khung cho mọi frame**, đủ rộng chứa cả đoạn lao tới và vũ khí vươn xa nhất. Không cắt sát từng frame (mất chuyển động lao tới) |
| Hướng | Phe ta quay **sang phải**. Quái quay sang trái (hoặc code lật) |
| FPS | 8–12 fps (≈ 80–120 ms/frame). Vạn Kiếm: 8 frame × 120 ms |
| Đường dẫn | `assets/anim/<tên-mecha>/<state>.webp` vd `assets/anim/van-kiem/attack.webp` |

### 3.2 Nội dung frame
- Chia nhịp: **đứng → lấy đà → ra đòn (hit) → thu về**. Hit-frame nên rơi khoảng 40–60% thời lượng.
- **Frame cuối phải về gần tư thế idle (frame 0)**, nếu không sẽ giật khi chuyển sang idle.
- **Màu nhất quán**: vũ khí, cánh, giáp không đổi màu giữa các frame.
- **KHÔNG vẽ ánh sáng, tia, vụ nổ vào sprite nhân vật.** Hiệu ứng là VFX riêng do code đặt (để quái xa/gần đều trúng, đổi màu theo hệ được).
- Nền trong suốt thật, không bóng đổ (code tự vẽ bóng elip dưới chân).

### 3.3 Khai báo — `database/anims.json`
```json
"van_kiem.attack": {
  "sheet": "assets/anim/van-kiem/attack.webp",
  "frame": [650, 457], "frames": 8, "fps": 8.33, "loop": false,
  "pivot": [261, 404],
  "hitFrame": 3,
  "weaponKind": "spear",
  "muzzle": [null, null, [502,299], [639,207], [612,218], [609,222], [603,201], [563,218]],
  "vfx": { "hit": "hit_pierce", "trail": "beam_cyan" }
}
```
- Toạ độ tính trong 1 frame, gốc (0,0) góc trên trái.
- `muzzle[i]` = mũi vũ khí ở frame i (đo bằng tay hoặc script, `null` nếu không thấy vũ khí).

### 3.4 State chuẩn (khi làm đủ bộ)
| State | Frame | Loop | Ghi chú |
|---|---|---|---|
| `idle` | 4 | ✔ | thở / lơ lửng |
| `attack_melee` | 6–8 | ✘ | có `hitFrame` |
| `attack_ranged` | 5–8 | ✘ | có `hitFrame`, trail từ `muzzle` |
| `cast` | 6 | ✘ | buff/heal, VFX tại `core` |
| `hurt` | 2 | ✘ | |
| `death` | 6 | ✘ | |

---

## 4. Chuẩn VFX va chạm (hit VFX)

### 4.1 Bộ hiện có — `assets/vfx/hit/`
| ID | Dùng cho | Frame | Ghi chú |
|---|---|---|---|
| `hit_pierce` | Thương, kiếm đâm | 5 | chấm sáng → nổ sao → tia xuyên → vòng sóng → tan |
| `hit_slash` | Đao, kiếm chém | 5 | 2 nhát chéo hình chữ X → nổ sao → vụn |
| `hit_energy` | Beam, súng, phép | 5 | lõi → nổ tròn → vòng hoa văn → vỡ |

Mỗi loại có 2 file:
- `hit_xxx.png` — **mask trắng** (RGBA trắng, alpha = độ sáng). **Game dùng file này.**
- `hit_xxx_cyan.png` — bản xem trước đã nhuộm xanh lơ + glow. Chỉ để xem / fallback.

### 4.2 Chuẩn file
| Mục | Chuẩn |
|---|---|
| Màu | **Trắng / xám sáng**, không màu. Code nhuộm theo hệ skill |
| Bố cục | 1 hàng ngang, 5–6 frame bằng nhau |
| Neo (anchor) | **Tâm vụ nổ nằm giữa khung** của mọi frame |
| FPS | 18–24 (cả hiệu ứng ~0,25–0,35 giây) |
| Nhịp | frame 1–2 lóe to nhất → tan dần. Không để frame cuối trống trơn |
| Hiển thị | Blend `lighter` (cộng sáng) + glow `shadowBlur` màu tint + lớp lõi trắng |
| Đặt tại | **Hit point**, không phải tâm quái |

### 4.3 Khai báo — `database/vfx.json`
```json
"hit_pierce": {
  "kind": "sprite", "sheet": "assets/vfx/hit/hit_pierce.png",
  "frame": [288, 303], "frames": 5, "fps": 18, "anchor": [144, 151],
  "at": "hitPoint", "blend": "lighter", "scale": 0.72,
  "tint": "#5eead4", "glow": 10, "shake": 1, "hitStop": 70, "sfx": "hit_pierce"
}
```
`kind`: `sprite` (sheet) · `beam` (tia vẽ bằng code, `from` socket → `to` hitPoint) · `ring` (vòng buff/heal tại `core`).

### 4.4 Màu tint theo hệ (đề xuất, chốt sau)
| Hệ | Tint |
|---|---|
| Năng lượng / Vạn Kiếm | `#5eead4` xanh lơ |
| Vật lý | `#f5f5f5` trắng |
| Hỏa | `#ff7a3d` |
| Lôi | `#c4b5fd` |
| Độc | `#a3e635` |
| Quái đánh ta | `#ff5e5e` đỏ |

---

## 5. Đặt VFX đúng chỗ (hit point)

```
p0 = muzzle[hitFrame]  → đổi sang toạ độ sân đấu theo pivot + scale
y  = clamp(p0.y, đỉnh hurtbox + 12%, đáy hurtbox − 12%)   // đâm cao/thấp quá vẫn nổ trên thân
x  = mép trước hurtbox tại độ cao y + 14px                 // cắm vào thân một chút
VFX va chạm vẽ với anchor đặt tại (x, y)
```
Quái khai báo hurtbox trong `database/monsters.json` (tính từ chân quái):
```json
"slime_01": { "hurtbox": { "x": -60, "y": -150, "w": 120, "h": 140 } }
```
Chưa có hurtbox → tạm dùng khung bao của sprite quái thu nhỏ 80%.

---

## 6. Quy trình làm VFX bằng AI

### 6.1 Prompt mẫu (thay phần mô tả theo loại)
```
2D game VFX sprite sheet, <loại> impact hit effect, 6 frames in a single horizontal row, NOT a grid,
each frame 128x128 px, total 768x128, evenly spaced, no gaps, no borders, no grid lines.
<mô tả hình theo từng frame: 1 nhỏ → 2 lóe to nhất → 3–4 lan ra → 5–6 tan>
Pure white and light grey glow only, no color, on a pure solid black background (#000000).
Anime cel-shaded game effect style, crisp hard edges, clean shapes, high contrast, xianxia fantasy mecha game.
Centered in each frame, effect stays inside the frame, nothing cut off.
```
Negative: `color, character, weapon, text, numbers, frame labels, grid lines, borders, grey background, transparent checkerboard, blurry, smoke, realistic, 3D render, watermark`

### 6.2 Xuất file
- Xin **PNG nền đen**. Không xuất GIF. Nếu chỉ có GIF: xem trên nền tối (nền trắng sẽ thấy trống trơn).
- Lỗi hay gặp: xếp thành lưới 2 hàng, số frame lệch, lén tô màu, nền xám, tràn khung. Gặp thì gen lại hoặc gen từng frame riêng 128×128.

### 6.3 Chuẩn hoá bằng tool
```bash
python3 tools/make_hit_vfx.py raw.png --name hit_slash --cols 6
python3 tools/make_hit_vfx.py raw.png --name hit_slash --cols 3 --rows 2 --frames 5 --scale 0.62
python3 tools/make_hit_vfx.py raw.gif --name hit_energy --cols 6 --drop-last --gif-tiles 2x2
```
Tool tự: ghép GIF bị cắt ô, bỏ đường kẻ ô, căn tâm, ra `hit_xxx.png` (mask) + `hit_xxx_cyan.png` (preview) và in đoạn JSON để chép vào `database/vfx.json`.

---

## 7. Checklist nghiệm thu

**Animation**
- [ ] PNG/WebP alpha mềm, 1 hàng ngang, cùng khung
- [ ] Quay phải, pivot ở chân, đã khai báo `pivot`
- [ ] Không có ánh sáng/tia vẽ sẵn
- [ ] Màu vũ khí/cánh không đổi giữa frame
- [ ] Frame cuối về gần idle
- [ ] Đã khai báo `hitFrame` + `muzzle` trong `anims.json`

**VFX**
- [ ] Trắng/xám, nền đen hoặc trong suốt, 5–6 frame 1 hàng
- [ ] Tâm vụ nổ giữa khung, không tràn
- [ ] Đã chạy `make_hit_vfx.py`, đã thêm vào `vfx.json`
- [ ] Mở `tools/vfx-attack-demo.html` thử: nổ đúng chỗ, đổi màu được, x2/x3 vẫn khớp

---

## 8. Hiện trạng & việc còn lại

**Đã có (nhánh `feature/battle-anim-vfx-standard`)**
- `assets/anim/van-kiem/attack.webp` — Vạn Kiếm attack 8 frame (bản sạch)
- `assets/vfx/hit/` — 3 VFX va chạm (mask + preview)
- `database/anims.json`, `database/vfx.json`
- `tools/make_hit_vfx.py`, `tools/vfx-attack-demo.html`

**Lỗi asset Vạn Kiếm cần vẽ lại**
- Thương đổi màu đồng → xanh từ F4
- Cánh F3 (và nửa dưới F2) trắng xám, các frame khác xanh lam
- F7 chưa về tư thế F0
- Vẫn là GIF gốc → rìa hơi răng cưa; cần bản PNG

**Việc code (backend, làm theo thứ tự)**
1. `VG.skill.norm()` giữ lại `vfx`, `anim`, `icon` (hiện bị bỏ trước khi vào Battle)
2. Đọc `database/vfx.json` + `anims.json`; bỏ màu/loại hardcode trong `vfxBurst()` của `battle.html` (giữ CSS beam/slash cũ làm fallback)
3. Timeline hit-frame như mục 2; damage tính tại hit-frame
4. Thêm `hurtbox` cho quái trong `monsters.json`
5. Khi sang Godot: sheet → `SpriteFrames`, hit-frame → `AnimationPlayer` method track, socket → `Marker2D`, VFX → `AnimatedSprite2D` với `CanvasItemMaterial` blend Add + `modulate` = tint
