#!/usr/bin/env bash
# Chạy toàn bộ test patch-6. Cần: node, python3 + playwright (PLAYWRIGHT_BROWSERS_PATH nếu trình duyệt cài sẵn ở chỗ khác).
# Test Playwright dùng host ảo http://msl.test + MOCK api.github.com (KHÔNG bao giờ ghi lên GitHub thật).
cd "$(dirname "$0")" || exit 1
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers}"
fail=0
for t in t_livemap.js t_zone.js t_v3.js; do echo "== node $t"; node $t || fail=1; done
for t in t_zone_ui.py t_game_v3.py t_lots.py t_random_cell.py studio_e2e_r.py; do echo "== python $t"; python3 $t || fail=1; done
echo; echo "Ghi chú: studio_e2e_r.py baseline = 29/30 (1 fail 'no console errors' là 404 giả lập GitHub, vô hại)."
exit $fail
