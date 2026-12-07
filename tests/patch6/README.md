# Test patch-6 (mô hình Ô — `model:"cell"`)

| File | Kiểm gì |
|---|---|
| `t_livemap.js` | `WML.MapSim`: tất định (cùng seed+ngày → cùng chữ ký dù tua thẳng / từng bước / lùi rồi tiến), sự kiện ép phát lại đúng, hiệu năng |
| `t_zone.js` | vùng sở hữu: tự điền đủ N ô, liền khối, không chồng, undo/redo, map cũ không có cờ cell |
| `t_v3.js` | `database/worldmap-v3.json`: 16/8/6/4 ô mỗi loại, Map Check = 0 lỗi, round-trip JSON |
| `t_zone_ui.py` | Studio `?map=v3`: phím O, tô/xoá ô bằng chuột, vượt N / ô nước bị từ chối, Place tool 1 ô + tự điền, tooltip "Thuộc …" |
| `t_game_v3.py` | Game `?map=v3`: nạp model cell, hover → viền + tooltip, bấm ảnh thành chọn đúng ô; v1 và v2 vẫn mở |
| `studio_e2e_r.py` | hồi quy Studio (baseline 29/30) |

Chạy: `./run_all.sh` (đặt `OUT=/đường/dẫn` để lấy ảnh chụp).
