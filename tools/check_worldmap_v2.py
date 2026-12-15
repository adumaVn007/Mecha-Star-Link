#!/usr/bin/env python3
import json, sys
from collections import deque
J = json.load(open(sys.argv[1], encoding='utf-8')); W, H = J['w'], J['h']
T, O = J['tiles'], J['owner']; P = J['places']; ok = True
def chk(name, cond, info=''):
    global ok; ok &= bool(cond); print(('PASS ' if cond else 'FAIL ')+name+(' — '+str(info) if info != '' else ''))
own = lambda x, y: int(O[y][x])
chk('kích thước 300x600', (W, H) == (300, 600) and len(T) == H and all(len(r) == W for r in T) and len(O) == H)
cnt = {i: sum(r.count(str(i)) for r in O) for i in (1, 2, 3)}
chk('3 quốc gia, mỗi nước đúng 400 ô', len(J['countries']) == 3 and all(v == 400 for v in cnt.values()), cnt)
for c in J['countries']:
    r = c['rect']; xs = [x for y in range(H) for x in range(W) if own(x, y) == c['id']]; ys = [y for y in range(H) for x in range(W) if own(x, y) == c['id']]
    chk('quốc gia %d là hình vuông 20x20 liền khối' % c['id'], (max(xs)-min(xs)+1, max(ys)-min(ys)+1) == (20, 20) and (min(xs), min(ys)) == (r['x'], r['y']), (c['name'], r))
rc = {c['id']: c['rect'] for c in J['countries']}
gap = lambda a, b: max(max(a['x'], b['x'])-min(a['x']+20, b['x']+20), max(a['y'], b['y'])-min(a['y']+20, b['y']+20))
gaps = {(a, b): gap(rc[a], rc[b]) for a, b in ((1, 2), (2, 3), (1, 3))}
chk('các quốc gia cách nhau >= 100 ô hoang dã', all(g >= 100 for g in gaps.values()), gaps)
big = [p for p in P if p['kind'] in ('capital', 'city') and p.get('fp') and p['fp']['w'] == 4]
chk('24 thành lớn', len(big) == 24, len(big))
chk('mỗi quốc gia đúng 8 thành lớn', all(sum(1 for p in big if p['country'] == i) == 8 for i in (1, 2, 3)))
chk('thành lớn fp 4x4 (16 ô)', all(p['fp']['w'] == 4 and p['fp']['h'] == 4 for p in big))
occ = {}; overlap = []
def tiles(p): return [(p['fp']['x']+dx, p['fp']['y']+dy) for dx in range(p['fp']['w']) for dy in range(p['fp']['h'])]
for p in P:
    if p.get('fp'):
        for t in tiles(p):
            if t in occ: overlap.append((p['name'], occ[t]))
            occ[t] = p['name']
chk('không chồng lấn vùng chiếm dụng', not overlap, overlap[:3])
chk('thành lớn nằm trọn trong quốc gia sở hữu', all(own(x, y) == p['country'] for p in big for x, y in tiles(p)))
chk('ô neo (x,y) nằm trong fp', all(p['fp']['x'] <= p['x'] < p['fp']['x']+p['fp']['w'] and p['fp']['y'] <= p['y'] < p['fp']['y']+p['fp']['h'] for p in P if p.get('fp')))
ft = [p for p in P if p['kind'] == 'fortress']
chk('thành trì nhỏ fp 2x2', all(p['fp']['w'] == 2 and p['fp']['h'] == 2 for p in ft), len(ft))
chk('thành trì nằm ngoài cả 3 quốc gia', all(own(x, y) == 0 for p in ft for x, y in tiles(p)))
chk('thành trì mặc định chưa có chủ', all(p['owner'] is None and p['guildOwner'] is None and p['status'] == 'unclaimed' and p['country'] == 0 for p in ft))
spread = sorted({(p['x']//100, p['y']//150) for p in ft}); chk('thành trì rải rác nhiều khu', len(spread) >= 6, spread)
other = [p for p in P if not p.get('fp')]
chk('place khác (sect/cave/realm/farm/legacy) không nằm trong fp', all((p['x'], p['y']) not in occ for p in other), [p['name'] for p in other if (p['x'], p['y']) in occ])
chk('chỉ farm nằm trong quốc gia (không place khác)', all((own(p['x'], p['y']) > 0) == (p['kind'] == 'farm') for p in other))
# đường: thành phần liên thông ô 'd'
seen = set(); comps = []
for y in range(H):
    for x in range(W):
        if T[y][x] == 'd' and (x, y) not in seen:
            q = deque([(x, y)]); seen.add((x, y)); cells = []
            while q:
                cx, cy = q.popleft(); cells.append((cx, cy))
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    nx, ny = cx+dx, cy+dy
                    if 0 <= nx < W and 0 <= ny < H and T[ny][nx] == 'd' and (nx, ny) not in seen: seen.add((nx, ny)); q.append((nx, ny))
            comps.append(cells)
span = [len({own(x, y) for x, y in c}) for c in comps]
chk('không thành phần đường nào nối 2 quốc gia', all(len({own(x, y) for x, y in c} - {0}) <= 1 for c in comps))
chk('không đường dính liền giữa lãnh thổ và hoang dã', all(len({own(x, y) for x, y in c}) == 1 for c in comps))
road_c = [c for c in comps if own(*c[0]) > 0]; chk('mỗi quốc gia 1 mạng đường liên thông', sorted(own(*c[0]) for c in road_c) == [1, 2, 3], [len(c) for c in road_c])
for i in (1, 2, 3):   # mọi thành lớn chạm đường nội bộ
    net = set(next(c for c in road_c if own(*c[0]) == i)); r = {t for t in net}
    touch = lambda p: any((x+dx, y+dy) in net and (x+dx, y+dy) not in occ for x, y in tiles(p) for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)))
    chk('quốc gia %d: cả 8 thành lớn tiếp giáp đường nội bộ' % i, all(touch(p) for p in big if p['country'] == i))
tr = json.load(open('database/transport.json', encoding='utf-8')) if len(sys.argv) > 2 else None
ids = {p['id'] for p in P}
if tr: chk('transport.json: mọi route trỏ tới place còn tồn tại', all(r['from'] in ids and r['to'] in ids for r in tr['routes']), [r['id'] for r in tr['routes'] if r['from'] not in ids or r['to'] not in ids])
chk('id place không trùng', len(ids) == len(P))
if len(sys.argv) > 3:
    nj = json.load(open(sys.argv[3], encoding='utf-8'))
    for n in nj['npcs']:
        t = (int(n['x']), int(n['y'])); chk('NPC %s (%d,%d) không nằm trong fp' % (n['id'], *t), t not in occ)
print('TỔNG:', 'PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)
