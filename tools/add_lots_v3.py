#!/usr/bin/env python3
"""Thêm Ô đất MẪU (công trình + mức chiếm tự do + trang trí) vào database/worldmap-v3.json — idempotent (ghi đè j['lots']).
Dữ liệu mẫu để xem thử; thiết kế thật do team làm trong Studio. KHÔNG chạy lại gen_world_v3.py sau đó mà không chạy lại script này."""
import json, random, sys, os
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'database', 'worldmap-v3.json')
j = json.load(open(P, encoding='utf-8'))
T = j['tiles']; W, H = j['w'], j['h']
BLOCK = set('wxr')          # nước / tường / núi: không đặt Ô đất
centers = {(p['x'], p['y']) for p in j['places']}
rnd = random.Random(7)
lots = {}
def ok(x, y): return 0 <= x < W and 0 <= y < H and T[y][x] not in BLOCK and (x, y) not in centers and (x, y) not in lots
def put(x, y, b, o, v=None, p='sau', s=None, d=None):
    if not ok(x, y): return
    l = {'x': x, 'y': y, 'b': b, 'v': rnd.randrange(3) if v is None else v, 'o': o, 'p': p, 's': rnd.randrange(1000) if s is None else s}
    if d is not None: l['d'] = d
    lots[(x, y)] = l
mix = {'capital': [('house', .45), ('shop', .45), ('lau', .55), ('luyen_dan', .60), ('lo_ren', .65), ('house', .50), ('shop', .40)],
       'city': [('house', .45), ('shop', .42), ('luyen_dan', .55), ('lo_ren', .60), ('house', .50)],
       'fortress': [('chuong', .55), ('house', .45), ('lo_ren', .5)],
       'village': [('house', .40), ('house', .50), ('chuong', .45)]}
for pl in j['places']:
    cells = [(c[0], c[1]) for c in (pl.get('cells') or [])]
    cells = [c for c in cells if ok(*c)]
    rnd.shuffle(cells)
    kinds = mix.get(pl['kind'], [])
    for i, c in enumerate(cells):
        if i < len(kinds): put(c[0], c[1], kinds[i][0], kinds[i][1])
        elif i < len(kinds) + 2: put(c[0], c[1], '', 0, d=None)   # ô chỉ trang trí (cây cối tự rải)
# Linh Điền trên các ô ruộng 'g' quanh thành: 50–98%
farms = [(x, y) for y in range(H) for x in range(W) if T[y][x] == 'g' and ok(x, y)]
rnd.shuffle(farms)
for i, (x, y) in enumerate(farms[:18]): put(x, y, 'linh_dien', [.98, .9, .75, .6][i % 4], v=i % 4, p='giua')
# Mỏ khoáng: ô đất cạnh núi
mines = [(x, y) for y in range(1, H - 1) for x in range(1, W - 1) if ok(x, y) and T[y][x] in '.fs' and any(T[y + dy][x + dx] == 'r' for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
rnd.shuffle(mines)
for x, y in mines[:6]: put(x, y, 'mo_khoang', rnd.choice([.75, .85, .98]), v=rnd.randrange(4), p='giua')
j['lots'] = sorted(lots.values(), key=lambda l: (l['y'], l['x']))
json.dump(j, open(P, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('lots:', len(j['lots']))
