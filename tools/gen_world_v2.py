#!/usr/bin/env python3
"""Sinh database/worldmap-v2.json — map mới theo thiết kế "ô đất" (sếp Ẩn, 2026-12-05).
3 quốc gia, mỗi quốc gia vùng 20×20 = 400 ô từ điểm mốc (nghiêng theo hàng), bên trong:
Kinh đô 8×8 (vành tường), Thành trì L4×4 (vành tường) / M3×4 / S3×3 (không tường), 2 Thị trấn 2×2, 3 Làng 2×2, 1 bí cảnh, 1 hang.
Map cũ database/worldmap.json KHÔNG bị đụng tới. Chạy: python3 tools/gen_world_v2.py
"""
import json, math, random, os

W, H = 100, 76
SEED = 20261205
rnd = random.Random(SEED)

T = {'grass': '.', 'forest': 'f', 'water': 'w', 'rock': 'r', 'sand': 's', 'road': 'd', 'herb': 'h'}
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
    1: dict(cap='Hi Thủ Kinh Đô', L='Bạch Vân Thành', M='Thanh Phong Thành', S='Lam Sơn Thành', towns=['Giang Khẩu Trấn', 'Tùng Lâm Trấn'], vills=['Hạ Thôn', 'Liễu Hương', 'Đông Điền'], realm='Bích Hồ Bí Cảnh', cave='Hàn Nguyệt Động'),
    2: dict(cap='Thiên Đô Kinh Đô', L='Kim Loan Thành', M='Xích Dương Thành', S='Thạch Bảo Thành', towns=['Hoàng Sa Trấn', 'Ngân Hà Trấn'], vills=['Cổ Miếu Thôn', 'Hoa Điền Thôn', 'Bắc Thủy Làng'], realm='Lạc Nhật Bí Cảnh', cave='Ngũ Phong Động'),
    3: dict(cap='Di Luân Kinh Đô', L='Hỏa Long Thành', M='Huyền Thiết Thành', S='Tàn Dương Thành', towns=['Liệt Phong Trấn', 'Mặc Trì Trấn'], vills=['Tro Thôn', 'Lửa Điền', 'Nam Hà Làng'], realm='Huyết Nguyệt Bí Cảnh', cave='Cửu U Động'),
}
GATE_CAP = {1: 'se', 2: 'sw', 3: 'nw'}
CITY_DIM = {'L': (4, 4), 'M': (3, 4), 'S': (3, 3)}
# (loại, tên khoá, u0, v0) — u,v = góc trên-trái footprint trong vùng quốc gia
LAYOUT = [
    ('capital', 'cap', 6, 6), ('city', 'L', 1, 1), ('city', 'M', 15, 1), ('city', 'S', 1, 15),
    ('fortress', 'T0', 15, 15), ('fortress', 'T1', 10, 16),
    ('village', 'V0', 17, 9), ('village', 'V1', 1, 10), ('village', 'V2', 9, 2),
    ('realm', 'R', 13, 18), ('cave', 'C', 3, 12),
]

def footprint(x, y, w, h):
    x0 = x - ((w - 1) >> 1); y0 = y - ((h - 1) >> 1)
    return x0, y0, x0 + w - 1, y0 + h - 1

places, fps = [], []

def region_ok(cn, x0, y0, x1, y1):
    a, sh = cn['anchor'], cn['shape']
    for y in range(y0, y1 + 1):
        v = y - a['y']
        if v < 0 or v >= sh['h']: return False
        s = shift(sh['skew'], v)
        if x0 < a['x'] + s or x1 > a['x'] + sh['w'] - 1 + s: return False
    return True

def cell_in_region(cn, x, y):
    a, sh = cn['anchor'], cn['shape']; v = y - a['y']
    if v < 0 or v >= sh['h']: return False
    s = shift(sh['skew'], v); return a['x'] + s <= x <= a['x'] + sh['w'] - 1 + s

def side_toward(fc, tc):
    dx, dy = tc[0] - fc[0], tc[1] - fc[1]
    if abs(dx) >= abs(dy): return 'se' if dx > 0 else 'nw'
    return 'sw' if dy > 0 else 'ne'

for cn in COUNTRIES:
    cid = cn['id']; nm = NAMES[cid]; a, sh = cn['anchor'], cn['shape']
    cap_id = None; cap_c = None; made = {}
    for kind, key, u0, v0 in LAYOUT:
        if kind == 'capital': w_, h_ = 8, 8
        elif kind == 'city': w_, h_ = CITY_DIM[key]
        elif kind == 'fortress': w_, h_ = 2, 2
        else: w_, h_ = 1, 1
        vc = v0 + h_ // 2
        lo = max(a['x'] + shift(sh['skew'], v) for v in range(v0, v0 + h_))
        hi = min(a['x'] + sh['w'] - 1 + shift(sh['skew'], v) for v in range(v0, v0 + h_)) - (w_ - 1)
        X0 = max(lo, min(hi, a['x'] + u0 + shift(sh['skew'], vc)))
        Y0 = a['y'] + v0
        x = X0 + ((w_ - 1) >> 1); y = Y0 + ((h_ - 1) >> 1)
        x0, y0, x1, y1 = footprint(x, y, w_, h_)
        assert region_ok(cn, x0, y0, x1, y1), (cid, kind, key)
        for q in fps:
            assert x1 < q[0] or x0 > q[2] or y1 < q[1] or y0 > q[3], ('overlap', cid, key)
        fps.append((x0, y0, x1, y1))
        p = {'id': 'v2_%d_%s' % (cid, key.lower()), 'kind': kind, 'x': x, 'y': y, 'country': cid, 'parent': '', 'desc': ''}
        if kind == 'capital':
            p.update(name=nm['cap'], w=8, h=8, ring=1, gate=GATE_CAP[cid], desc='Kinh đô của ' + cn['name'] + ' (8×8 = 64 ô).')
            cap_id = p['id']; cap_c = ((x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2)
        elif kind == 'city':
            p.update(name=nm[key], w=w_, h=h_, size=key, ring=(1 if key == 'L' else 0), desc='Thành trì %s %d×%d (%d ô) — clan thuê cả thành.' % ({'L': 'lớn', 'M': 'vừa', 'S': 'nhỏ'}[key], w_, h_, w_ * h_))
            p['gate'] = side_toward(((x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2), cap_c); p['parent'] = cap_id
        elif kind == 'fortress':
            i = int(key[1]); p.update(name=nm['towns'][i], w=2, h=2, desc='Thị trấn 2×2 (4 ô).')
        elif kind == 'village':
            i = int(key[1]); p.update(name=nm['vills'][i], w=2, h=2, desc='Làng 2×2 (4 ô).')
        elif kind == 'realm':
            p.update(name=nm['realm'], desc='Bí cảnh.')
        else:
            p.update(name=nm['cave'], desc='Hang động.')
        places.append(p); made[key] = p
    for p in places:
        if p['country'] == cid and p['kind'] in ('fortress', 'village') and not p['parent']:
            best = min([q for q in places if q['country'] == cid and q['kind'] == 'city'], key=lambda q: abs(q['x'] - p['x']) + abs(q['y'] - p['y']))
            p['parent'] = best['id']

def in_fp(x, y):
    return any(f[0] <= x <= f[2] and f[1] <= y <= f[3] for f in fps)

# ---- địa hình nền ----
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

def margin_fp(x, y, m):
    return any(f[0] - m <= x <= f[2] + m and f[1] - m <= y <= f[3] + m for f in fps)

for y in range(4, H - 4):
    for x in range(4, W - 4):
        n1 = noise(x, y, 5.5, 1); n2 = noise(x, y, 7, 2); n3 = noise(x, y, 9, 3)
        own = owner[y][x]
        if margin_fp(x, y, 1): continue
        if own:
            if n1 > .70: tiles[y][x] = 'f'
            elif n2 > .86: tiles[y][x] = 'h'
        else:
            if n3 > .72: tiles[y][x] = 'w'
            elif n2 > .66: tiles[y][x] = 'r'
            elif n1 > .52: tiles[y][x] = 'f'

# ---- đường ----
def door(p):
    x0, y0, x1, y1 = footprint(p['x'], p['y'], p['w'], p['h']); gs = p['gate']
    n = p['w'] if gs in ('sw', 'ne') else p['h']
    gw = 2 if n >= 6 else 1; s = (n - gw) // 2; mid = s + (gw >> 1)
    if gs == 'sw': return (x0 + mid, y1 + 1)
    if gs == 'ne': return (x0 + mid, y0 - 1)
    if gs == 'se': return (x1 + 1, y0 + mid)
    return (x0 - 1, y0 + mid)

def paint_road(a, b):
    x, y = a; bx, by = b
    def put(x, y):
        if 0 <= x < W and 0 <= y < H and not in_fp(x, y):
            tiles[y][x] = 'd'
    put(x, y)
    while x != bx: x += 1 if bx > x else -1; put(x, y)
    while y != by: y += 1 if by > y else -1; put(x, y)

doors = {}
for p in places:
    if p['kind'] in ('capital', 'city'): doors[p['id']] = door(p)
caps = {p['country']: p for p in places if p['kind'] == 'capital'}
for cid, cap in caps.items():
    d0 = doors[cap['id']]
    for p in places:
        if p['country'] != cid or p is cap: continue
        if p['kind'] == 'city': paint_road(d0, doors[p['id']])
        elif p['kind'] in ('fortress', 'village'): paint_road(d0, (p['x'], p['y']))
cids = sorted(caps)
for i in range(len(cids)):
    for j in range(i + 1, len(cids)):
        paint_road(doors[caps[cids[i]]['id']], doors[caps[cids[j]]['id']])
# đường ra khỏi footprint: bảo đảm ô neo không phải nước/núi
for p in places:
    f = footprint(p['x'], p['y'], p.get('w', 1), p.get('h', 1))
    for y in range(f[1], f[3] + 1):
        for x in range(f[0], f[2] + 1):
            if tiles[y][x] in ('w', 'r'): tiles[y][x] = '.'

# ---- bịt các vùng đất kín không nối với điểm xuất phát (Map Check báo "đảo") ----
def blocked_ch(c): return c in ('w', 'r', 'x')
sp = door(caps[1])
seen = set([sp]); st_ = [sp]
while st_:
    x, y = st_.pop()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in seen and not blocked_ch(tiles[ny][nx]):
            seen.add((nx, ny)); st_.append((nx, ny))
filled = 0
for y in range(H):
    for x in range(W):
        if not blocked_ch(tiles[y][x]) and (x, y) not in seen:
            assert not owner[y][x] and not in_fp(x, y), ('pocket in country', x, y)
            tiles[y][x] = 'w'; filled += 1
print('bịt ô kín:', filled)

# ---- trang trí ----
decos = []; taken = set()
def free(x, y):
    return 0 <= x < W and 0 <= y < H and (x, y) not in taken and not in_fp(x, y) and tiles[y][x] not in ('w', 'd')
def put_deco(t, x, y):
    if free(x, y): taken.add((x, y)); decos.append([t, x, y])
for y in range(4, H - 4):
    for x in range(4, W - 4):
        t = tiles[y][x]; r = hv(x, y, 77)
        if t == 'f' and r < .88: put_deco(['grove', 'grove', 'pinegrove', 'orchard'][int(hv(x, y, 78) * 4) % 4] if owner[y][x] else ['grove', 'pinegrove', 'pinegrove'][int(hv(x, y, 78) * 3) % 3], x, y)
        elif t == 'r':
            if r < .55 and all((x + dx, y + dy) not in taken for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2)): put_deco('mount', x, y)
            elif r < .7: put_deco('boulder', x, y)
        elif t == 'h' and r < .6: put_deco('flowers', x, y)
        elif t == '.' and owner[y][x] and r < .05 and not margin_fp(x, y, 0): put_deco('meadow', x, y)
        elif t == '.' and not owner[y][x] and r < .03: put_deco(['bush', 'fern', 'tree'][int(hv(x, y, 79) * 3) % 3], x, y)

doorc = door(caps[1])
j = {
    'v': 1,
    'note': 'Bản đồ v2 (ô đất): 3 quốc gia 20×20 = 400 ô từ điểm mốc, Kinh đô 8×8, Thành trì lớn 4×4 / vừa 3×4 / nhỏ 3×3, Thị trấn 2×2, Làng 2×2. Sinh bởi tools/gen_world_v2.py; sửa bằng worldmap-editor.html?map=v2. Bản cũ database/worldmap.json giữ nguyên.',
    'w': W, 'h': H, 'seed': SEED, 'spawn': {'x': doorc[0], 'y': doorc[1]},
    'terrainLegend': {'.': 'grass', 'f': 'forest', 'w': 'water', 'r': 'rock', 's': 'sand', 'n': 'snow', 'm': 'swamp', 'd': 'road', 'u': 'ruin', 'h': 'herb', 'x': 'wall'},
    'countries': COUNTRIES,
    'kinds': ['capital', 'city', 'fortress', 'sect', 'cave', 'realm', 'village', 'farm', 'other'],
    'places': places, 'decos': decos,
    'tiles': [''.join(r) for r in tiles], 'owner': [''.join(str(c) for c in r) for r in owner], 'wallH': [],
}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'database', 'worldmap-v2.json')
with open(out, 'w', encoding='utf8') as f:
    json.dump(j, f, ensure_ascii=False, separators=(',', ':'))
print('ok', out, 'places', len(places), 'decos', len(decos), 'spawn', j['spawn'])
