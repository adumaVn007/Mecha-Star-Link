#!/usr/bin/env python3
"""Sinh database/worldmap-v3.json — map theo MÔ HÌNH Ô (sếp Ẩn 07/12/2026), model:"cell".
- 3 quốc gia, mỗi nước vùng 20×20 = 400 ô từ điểm mốc (nghiêng theo hàng) — giữ nguyên như v2.
- Mỗi Kinh đô / Thành / Trấn / Làng chỉ chiếm ĐÚNG 1 ô (đặt hình thành ở Tầng 4). Các ô xung quanh là ô thường thuộc QUYỀN SỞ HỮU (place.cells):
  Kinh đô 16 ô, Thành 8 ô, Trấn 6 ô (tạm, chờ sếp), Làng 4 ô. Ô sở hữu là đồng bằng / ruộng lúa; nhà/công trình xây sau trên ô thuê.
- KHÔNG rải cây/cỏ làm icon: thực vật (Tầng 3) do dữ liệu ô sống vẽ theo độ phì + mùa. Chỉ rải núi/đá (vật thể tĩnh).
- Map cũ (worldmap.json, worldmap-v2.json) KHÔNG bị đụng tới. Chạy: python3 tools/gen_world_v3.py  (ghi đè worldmap-v3.json — đừng chạy lại nếu đã sửa tay trong Studio)
"""
import json, math, os, sys

W, H = 100, 76
SEED = 20261207
ZONE_N = {'capital': 16, 'city': 8, 'fortress': 6, 'village': 4}   # khớp WMR.ZONE_N (js/wm/wm-zone.js)

tiles = [['.' for _ in range(W)] for _ in range(H)]
owner = [[0 for _ in range(W)] for _ in range(H)]

def hv(x, y, k):
    h = (x * 73856093) ^ (y * 19349663) ^ (k * 83492791)
    h &= 0xFFFFFFFF
    h = ((h ^ (h >> 15)) * 2246822519) & 0xFFFFFFFF
    return ((h ^ (h >> 13)) & 0xFFFFFFFF) / 4294967295.0

def noise(x, y, sc, k):
    fx, fy = x / sc, y / sc
    x0, y0 = math.floor(fx), math.floor(fy)
    tx, ty = fx - x0, fy - y0
    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty)
    a = hv(x0, y0, k); b = hv(x0 + 1, y0, k); c = hv(x0, y0 + 1, k); d = hv(x0 + 1, y0 + 1, k)
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty

def shift(skew, v):
    return math.floor(skew * v + .5)

COUNTRIES = [
    {'id': 1, 'name': 'Hi Thủ Quốc', 'color': '#3a8dff', 'anchor': {'x': 8, 'y': 20}, 'shape': {'w': 20, 'h': 20, 'skew': 0.0}},
    {'id': 2, 'name': 'Thiên Đô Quốc', 'color': '#f2c230', 'anchor': {'x': 54, 'y': 6}, 'shape': {'w': 20, 'h': 20, 'skew': 0.3}},
    {'id': 3, 'name': 'Di Luân Quốc', 'color': '#e0463c', 'anchor': {'x': 50, 'y': 46}, 'shape': {'w': 20, 'h': 20, 'skew': -0.3}},
]
NAMES = {
    1: dict(cap='Hi Thủ Kinh Đô', cities=['Bạch Vân Thành', 'Thanh Phong Thành', 'Lam Sơn Thành'], towns=['Giang Khẩu Trấn', 'Tùng Lâm Trấn'], vills=['Hạ Thôn', 'Liễu Hương', 'Đông Điền'], realm='Bích Hồ Bí Cảnh', cave='Hàn Nguyệt Động'),
    2: dict(cap='Thiên Đô Kinh Đô', cities=['Kim Loan Thành', 'Xích Dương Thành', 'Thạch Bảo Thành'], towns=['Hoàng Sa Trấn', 'Ngân Hà Trấn'], vills=['Cổ Miếu Thôn', 'Hoa Điền Thôn', 'Bắc Thủy Làng'], realm='Lạc Nhật Bí Cảnh', cave='Ngũ Phong Động'),
    3: dict(cap='Di Luân Kinh Đô', cities=['Hỏa Long Thành', 'Huyền Thiết Thành', 'Tàn Dương Thành'], towns=['Liệt Phong Trấn', 'Mặc Trì Trấn'], vills=['Tro Thôn', 'Lửa Điền', 'Nam Hà Làng'], realm='Huyết Nguyệt Bí Cảnh', cave='Cửu U Động'),
}
# (loại, khoá, u, v) — u,v = vị trí MỘT Ô trong vùng 20×20 của quốc gia. Thứ tự = thứ tự tự điền vùng sở hữu (Kinh đô trước)
LAYOUT = [
    ('capital', 'cap', 10, 10),
    ('city', 'C0', 3, 3), ('city', 'C1', 16, 4), ('city', 'C2', 4, 16),
    ('fortress', 'T0', 16, 16), ('fortress', 'T1', 10, 17),
    ('village', 'V0', 17, 10), ('village', 'V1', 2, 10), ('village', 'V2', 9, 3),
    ('realm', 'R', 13, 18), ('cave', 'C', 3, 13),
]
KIND_NAME = {'capital': 'Kinh đô', 'city': 'Thành', 'fortress': 'Trấn', 'village': 'Làng'}

def cell_in_region(cn, x, y):
    a, sh = cn['anchor'], cn['shape']; v = y - a['y']
    if v < 0 or v >= sh['h']: return False
    s = shift(sh['skew'], v); return a['x'] + s <= x <= a['x'] + sh['w'] - 1 + s

# ---- nền: biển quanh map, quốc gia = đồng bằng ----
for y in range(H):
    for x in range(W):
        e = min(x, y, W - 1 - x, H - 1 - y)
        if e < 3: tiles[y][x] = 'w'
        elif e == 3: tiles[y][x] = 's'
for cn in COUNTRIES:
    a, sh = cn['anchor'], cn['shape']
    for v in range(sh['h']):
        s = shift(sh['skew'], v)
        for u in range(sh['w']):
            x, y = a['x'] + u + s, a['y'] + v
            owner[y][x] = cn['id']
            if tiles[y][x] != 'w': tiles[y][x] = '.'

# ---- địa điểm 1 ô ----
places = []
place_cells = set()

def place_xy(cn, u, v):
    a, sh = cn['anchor'], cn['shape']
    return a['x'] + u + shift(sh['skew'], v), a['y'] + v

for cn in COUNTRIES:
    cid = cn['id']; nm = NAMES[cid]; cap_id = None; ci = ti = vi = 0
    for kind, key, u, v in LAYOUT:
        x, y = place_xy(cn, u, v)
        assert cell_in_region(cn, x, y), (cid, key)
        p = {'id': 'v3_%d_%s' % (cid, key.lower()), 'kind': kind, 'x': x, 'y': y, 'country': cid, 'parent': '', 'desc': ''}
        if kind == 'capital':
            p['name'] = nm['cap']; cap_id = p['id']
        elif kind == 'city':
            p['name'] = nm['cities'][ci]; ci += 1; p['parent'] = cap_id
        elif kind == 'fortress':
            p['name'] = nm['towns'][ti]; ti += 1
        elif kind == 'village':
            p['name'] = nm['vills'][vi]; vi += 1
        elif kind == 'realm':
            p['name'] = nm['realm']; p['desc'] = 'Bí cảnh.'
        else:
            p['name'] = nm['cave']; p['desc'] = 'Hang động.'
        if kind in ZONE_N:
            p['desc'] = '%s — 1 ô đặt thành, sở hữu %d ô xung quanh.' % (KIND_NAME[kind], ZONE_N[kind])
        places.append(p); place_cells.add((x, y))
    for p in places:
        if p['country'] == cid and p['kind'] in ('fortress', 'village') and not p['parent']:
            best = min([q for q in places if q['country'] == cid and q['kind'] == 'city'], key=lambda q: abs(q['x'] - p['x']) + abs(q['y'] - p['y']))
            p['parent'] = best['id']

# ---- vùng sở hữu: tự điền n ô gần nhất, liền khối (cùng ý với WMR.zoneFill trong js/wm/wm-zone.js) ----
taken = set(place_cells)

def zone_fill(p, n):
    got, inset, front = [], set(), {}
    def ok(x, y):
        return 0 <= x < W and 0 <= y < H and (x, y) not in taken and tiles[y][x] not in ('w', 'r', 'x') and owner[y][x] == p['country']
    def add_front(x, y):
        if (x, y) in inset or (x, y) in front or not ok(x, y): return
        dx, dy = x - p['x'], y - p['y']
        front[(x, y)] = dx * dx + dy * dy + hv(x, y, SEED & 0xFFFF) * .7
    def take(x, y):
        inset.add((x, y)); front.pop((x, y), None); got.append([x, y]); taken.add((x, y))
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): add_front(x + d[0], y + d[1])
    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): add_front(p['x'] + d[0], p['y'] + d[1])
    while len(got) < n and front:
        best = min(front.items(), key=lambda kv: (kv[1], kv[0][1], kv[0][0]))[0]
        take(*best)
    got.sort(key=lambda c: (c[1], c[0]))
    return got

for p in places:
    if p['kind'] in ZONE_N:
        p['cells'] = zone_fill(p, ZONE_N[p['kind']])
        assert len(p['cells']) == ZONE_N[p['kind']], (p['name'], len(p['cells']))

zone_all = {}
for p in places:
    for c in p.get('cells', []): zone_all[tuple(c)] = p

def near_zone(x, y, m):
    for dy in range(-m, m + 1):
        for dx in range(-m, m + 1):
            if (x + dx, y + dy) in zone_all or (x + dx, y + dy) in place_cells: return True
    return False

# ---- địa hình: ngoài vùng sở hữu dùng nhiễu; trong vùng sở hữu = đồng bằng / ruộng ----
for y in range(4, H - 4):
    for x in range(4, W - 4):
        if (x, y) in zone_all or (x, y) in place_cells: continue
        n1 = noise(x, y, 5.5, 1); n2 = noise(x, y, 7, 2); n3 = noise(x, y, 9, 3); n4 = noise(x, y, 6, 4)
        own = owner[y][x]
        if near_zone(x, y, 1): continue
        if own:
            if n1 > .70: tiles[y][x] = 'f'
            elif n2 > .86: tiles[y][x] = 'h'
            elif n4 > .74 and near_zone(x, y, 3): tiles[y][x] = 'g'        # ruộng lan ra quanh các nơi có người
        else:
            if n3 > .72: tiles[y][x] = 'w'
            elif n2 > .66: tiles[y][x] = 'r'
            elif n1 > .52: tiles[y][x] = 'f'

for (x, y), p in zone_all.items():
    farm_p = {'capital': .30, 'city': .42, 'fortress': .42, 'village': .50}[p['kind']]
    tiles[y][x] = 'g' if hv(x, y, 505) < farm_p else '.'
for (x, y) in place_cells:
    tiles[y][x] = 'd'      # ô đặt thành: nền lát đường (hình thành đứng ở Tầng 4)

# ---- đường nối các nơi (không đè lên ô sở hữu — ô sở hữu là đất thuê) ----
def paint_road(a, b):
    x, y = a; bx, by = b
    def put(x, y):
        if 0 <= x < W and 0 <= y < H and (x, y) not in zone_all and (x, y) not in place_cells and tiles[y][x] not in ('w',):
            tiles[y][x] = 'd'
    put(x, y)
    while x != bx: x += 1 if bx > x else -1; put(x, y)
    while y != by: y += 1 if by > y else -1; put(x, y)

caps = {p['country']: p for p in places if p['kind'] == 'capital'}
for cid, cap in caps.items():
    for p in places:
        if p['country'] != cid or p is cap or p['kind'] in ('realm', 'cave'): continue
        paint_road((cap['x'], cap['y']), (p['x'], p['y']))
cids = sorted(caps)
for i in range(len(cids)):
    for j in range(i + 1, len(cids)):
        a, b = caps[cids[i]], caps[cids[j]]
        paint_road((a['x'], a['y']), (b['x'], b['y']))
# bí cảnh / hang: ô neo đi được
for p in places:
    if tiles[p['y']][p['x']] in ('w', 'r'): tiles[p['y']][p['x']] = '.'

# ---- bịt vùng đất kín không nối với điểm xuất phát ----
def blocked_ch(c): return c in ('w', 'r', 'x')
cap1 = caps[1]; sp = (cap1['x'], cap1['y'] + 1)
if blocked_ch(tiles[sp[1]][sp[0]]): tiles[sp[1]][sp[0]] = '.'
seen = {sp}; stk = [sp]
while stk:
    x, y = stk.pop()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in seen and not blocked_ch(tiles[ny][nx]):
            seen.add((nx, ny)); stk.append((nx, ny))
filled = 0
for y in range(H):
    for x in range(W):
        if not blocked_ch(tiles[y][x]) and (x, y) not in seen:
            if owner[y][x] or (x, y) in place_cells: sys.exit('LỖI: ô kín trong quốc gia %d,%d' % (x, y))
            tiles[y][x] = 'w'; filled += 1
print('bịt ô kín:', filled)

# ---- vật thể tĩnh (Tầng 4): chỉ núi / đá. Cây cỏ do Tầng 3 (ô sống) tự vẽ ----
decos = []; taken_d = set()
def put_deco(t, x, y):
    if 0 <= x < W and 0 <= y < H and (x, y) not in taken_d and (x, y) not in place_cells and (x, y) not in zone_all and tiles[y][x] not in ('w', 'd'):
        taken_d.add((x, y)); decos.append([t, x, y])
for y in range(4, H - 4):
    for x in range(4, W - 4):
        if tiles[y][x] != 'r': continue
        r = hv(x, y, 77)
        if r < .55 and all((x + dx, y + dy) not in taken_d for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2)): put_deco('mount', x, y)
        elif r < .7: put_deco('boulder', x, y)

j = {
    'v': 1, 'model': 'cell',
    'note': 'Bản đồ v3 (MÔ HÌNH Ô, sếp Ẩn 07/12/2026): mỗi Kinh đô/Thành/Trấn/Làng đúng 1 ô; vùng sở hữu quanh nơi đó = place.cells (Kinh đô 16, Thành 8, Trấn 6 tạm, Làng 4). Quốc gia 20×20 = 400 ô. Sinh bởi tools/gen_world_v3.py; sửa bằng worldmap-editor.html?map=v3.',
    'w': W, 'h': H, 'seed': SEED, 'spawn': {'x': cap1['x'], 'y': cap1['y'] + 1},
    'terrainLegend': {'.': 'grass', 'f': 'forest', 'w': 'water', 'r': 'rock', 's': 'sand', 'n': 'snow', 'm': 'swamp', 'd': 'road', 'u': 'ruin', 'h': 'herb', 'x': 'wall', 'g': 'farm'},
    'countries': COUNTRIES,
    'kinds': ['capital', 'city', 'fortress', 'sect', 'cave', 'realm', 'village', 'farm', 'other'],
    'places': places, 'decos': decos,
    'tiles': [''.join(r) for r in tiles], 'owner': [''.join(str(c) for c in r) for r in owner], 'wallH': [],
}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'database', 'worldmap-v3.json')
with open(out, 'w', encoding='utf8') as f:
    json.dump(j, f, ensure_ascii=False, separators=(',', ':'))
kc = {}
for p in places: kc[p['kind']] = kc.get(p['kind'], 0) + 1
print('ok', os.path.normpath(out), 'places', kc, 'decos', len(decos), 'spawn', j['spawn'])
