#!/usr/bin/env python3
"""Kiểm tra worldmap v3. Dùng: python3 tools/check_worldmap_v3.py database/worldmap.json [database/transport.json] [database/npc.json]"""
import json, sys
from collections import deque
J = json.load(open(sys.argv[1], encoding='utf-8')); W, H = J['w'], J['h']; T, O, P = J['tiles'], J['owner'], J['places']; L = J['layout']; ok = True
def chk(n, c, i=''):
    global ok; ok &= bool(c); print(('PASS ' if c else 'FAIL ')+n+(' — '+str(i) if i != '' else ''))
own = lambda x, y: int(O[y][x])
chk('kích thước 300x600', (W, H) == (300, 600) and len(T) == H and all(len(r) == W for r in T) and len(O) == H and all(len(r) == W for r in O))
big = [p for p in P if p['kind'] in ('capital', 'city') and p.get('country')]
chk('27 thành: mỗi quốc gia 1 kinh đô + 8 thành', all(sum(p['kind'] == 'capital' for p in big if p['country'] == i) == 1 and sum(p['kind'] == 'city' for p in big if p['country'] == i) == 8 for i in (1, 2, 3)) and len(big) == 27, len(big))
chk('mọi thành/kinh đô/thành trì chỉ 1 ô (fp 1x1, neo = fp)', all(p['fp'] == dict(x=p['x'], y=p['y'], w=1, h=1) for p in P if p['kind'] in ('capital', 'city', 'fortress') and p.get('fp')) and all(p.get('fp') for p in P if p['kind'] in ('capital', 'city', 'fortress') and p['country'] or p['kind'] == 'fortress'))
cont = [p for p in big if p.get('country')]
def sq(p): r = p['range']; return {(p['x']+dx, p['y']+dy) for dx in range(-r, r+1) for dy in range(-r, r+1)}
exp = {}
for p in cont:
    for t in sq(p): exp[t] = p['country']
bad = [(x, y) for y in range(H) for x in range(W) if own(x, y) != exp.get((x, y), 0)]
chk('owner[y][x] đúng bằng hợp các phạm vi (không ô thừa/thiếu)', not bad, bad[:5])
chk('phạm vi: kinh đô %d, thành %d' % (L['capitalRange'], L['cityRange']), all(p['range'] == (L['capitalRange'] if p['kind'] == 'capital' else L['cityRange']) for p in cont))
ov = [(a['name'], b['name']) for i, a in enumerate(cont) for b in cont[i+1:] if sq(a) & sq(b)]
chk('các phạm vi không chồng nhau (vòng viền tách rời)', not ov, ov[:3])
touch = [(a['name'], b['name']) for i, a in enumerate(cont) for b in cont[i+1:] if max(abs(a['x']-b['x']), abs(a['y']-b['y'])) <= a.get('range', 0)+b.get('range', 0)+1]
chk('giữa 2 phạm vi luôn còn ≥1 ô trống (viền không dính nhau)', not touch, touch[:3])
for c in J['countries']:
    cap = next(p for p in P if p['kind'] == 'capital' and p['country'] == c['id']); cs = [p for p in big if p['country'] == c['id'] and p['kind'] == 'city']
    chk('%s: 8 thành nằm NGOÀI lãnh thổ kinh đô, quanh kinh đô' % c['name'], all(max(abs(p['x']-cap['x']), abs(p['y']-cap['y'])) == L['ringDistance'] and (p['x'], p['y']) not in sq(cap) for p in cs) and len({(p['x']-cap['x'], p['y']-cap['y']) for p in cs}) == 8)
    chk('%s: kinh đô ở tâm lãnh thổ' % c['name'], own(cap['x'], cap['y']) == c['id'])
ft = [p for p in P if p['kind'] == 'fortress']
chk('thành trì: 1 ô, ngoài mọi phạm vi, chưa có chủ', all(own(p['x'], p['y']) == 0 and p['owner'] is None and p['status'] == 'unclaimed' for p in ft), len(ft))
chk('farm nằm trong lãnh thổ kinh đô; place khác ngoài lãnh thổ', all((own(p['x'], p['y']) > 0) == (p['kind'] == 'farm') for p in P if p['kind'] not in ('capital', 'city') or not p.get('country')))
pos = [(p['x'], p['y']) for p in P]; chk('không 2 place trùng ô', len(pos) == len(set(pos)))
ids = {p['id'] for p in P}; chk('id place không trùng', len(ids) == len(P))
chk('mọi ô thành là đường (d)', all(T[p['y']][p['x']] == 'd' for p in big+ft))
chk('mọi place có ô neo không nằm trên nước/núi', all(T[p['y']][p['x']] not in 'wr' for p in P))
seen = set(); comps = []
for y in range(H):
    for x in range(W):
        if own(x, y) and (x, y) not in seen:
            q = deque([(x, y)]); seen.add((x, y)); n = 0
            while q:
                a, b = q.popleft(); n += 1
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    u, v = a+dx, b+dy
                    if 0 <= u < W and 0 <= v < H and own(u, v) == own(x, y) and (u, v) not in seen: seen.add((u, v)); q.append((u, v))
            comps.append(n)
chk('mỗi quốc gia đúng 9 vòng viền (1 kinh đô + 8 thành)', len(comps) == 27 and sorted(comps) == sorted([361]*3+[81]*24), sorted(set(comps)))
if len(sys.argv) > 2:
    tr = json.load(open(sys.argv[2], encoding='utf-8')); chk('transport.json: mọi route trỏ tới place còn tồn tại', all(r['from'] in ids and r['to'] in ids for r in tr['routes']), [r['id'] for r in tr['routes'] if r['from'] not in ids or r['to'] not in ids])
if len(sys.argv) > 3:
    cityt = {(p['x'], p['y']) for p in P}
    for n in json.load(open(sys.argv[3], encoding='utf-8'))['npcs']:
        t = (int(n['x']), int(n['y'])); chk('NPC %s %s không đè ô place, đứng trong lãnh thổ quốc gia' % (n['id'], t), t not in cityt and own(*t) > 0)
print('TỔNG:', 'PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)
