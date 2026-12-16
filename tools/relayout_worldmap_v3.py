#!/usr/bin/env python3
"""Worldmap v3: thành/kinh đô = 1 ô; vòng viền (owner) = PHẠM VI của từng thành; 8 thành bao quanh kinh đô, nằm NGOÀI lãnh thổ kinh đô.
Dùng: python3 tools/relayout_worldmap_v3.py database/worldmap.legacy-v2.json database/worldmap.json
Giữ nguyên: kích thước, id/tên/tọa độ neo kinh đô, id + tên 7 thành cũ mỗi nước, sect/cave/realm/farm/legacy, địa hình + decos hoang dã, NPC, transport.
Đổi: thành lớn fp 4x4 -> 1x1; thành trì fp 2x2 -> 1x1; lãnh thổ kinh đô = hình vuông bán kính R quanh kinh đô; mỗi thành có lãnh thổ bán kính r riêng,
      đặt ở khoảng cách D theo 8 hướng quanh kinh đô (giữ hướng cũ của 7 thành; hướng còn trống nhận thành thứ 8 mới)."""
import json, sys, random, math
src, dst = sys.argv[1], sys.argv[2]
J = json.load(open(src, encoding='utf-8')); W, H = J['w'], J['h']
T = [list(r) for r in J['tiles']]; rnd = random.Random(20261216)
R, r, D = 9, 4, 15                      # bán kính lãnh thổ kinh đô / thành; khoảng cách tâm thành tới kinh đô (ô trống 1 ô giữa các lãnh thổ)
NEW8 = {1: ('pl_c1_9', 'Thanh Phong Thành', '清风城'), 2: ('pl_c2_9', 'Chu Tước Thành', '朱雀城'), 3: ('pl_c3_9', 'Huyền Băng Thành', '玄冰城')}
sg = lambda v: (v > 0) - (v < 0)
def hsh(x, y, s):
    h = ((x*374761393) ^ (y*668265263) ^ (s*2147483647)) & 0xFFFFFFFF; h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296
def vn(x, y, s):
    xi, yi = math.floor(x), math.floor(y); xf, yf = x-xi, y-yi; u = xf*xf*(3-2*xf); v = yf*yf*(3-2*yf)
    a, b, c, d = hsh(xi,yi,s), hsh(xi+1,yi,s), hsh(xi,yi+1,s), hsh(xi+1,yi+1,s); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
fbm = lambda x, y, s: vn(x/5,y/5,s)*.6 + vn(x/2.5,y/2.5,s+1)*.4

P = J['places']; byid = {p['id']: p for p in P}
caps = {p['country']: p for p in P if p['kind'] == 'capital'}
OWN = [[0]*W for _ in range(H)]
terr = {}                                # (x,y) -> (country, cx, cy, radius)  mọi ô thuộc lãnh thổ
road = set(); cityTile = set(); roleOf = {}
old_rects = [(c['rect']['x'], c['rect']['y'], c['rect']['w'], c['rect']['h']) for c in J['countries']]
inold = lambda x, y: any(a <= x < a+w and b <= y < b+h for a, b, w, h in old_rects)

# ---------- 1. đặt lại thành ----------
ring_places = []
for cid, cap in caps.items():
    cx, cy = cap['x'], cap['y']
    kids = [p for p in P if p['kind'] == 'city' and p.get('parent') == cap['id']]
    dirs = {}
    for p in kids: dirs[(sg(p['x']-cx), sg(p['y']-cy))] = p
    assert len(dirs) == len(kids) and (0, 0) not in dirs, ('hướng thành trùng', cid)
    free = [d for d in [(-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)] if d not in dirs]
    assert len(free) == 8-len(kids)
    for d in free:
        nid, nm, cn = NEW8[cid]; assert nid not in byid
        p = dict(id=nid, name=nm, nameCn=cn, kind='city', country=cid, parent=cap['id'], x=0, y=0, desc='Thành lớn của '+next(c['name'] for c in J['countries'] if c['id']==cid)+'.')
        P.append(p); byid[nid] = p; dirs[d] = p
    cap['fp'] = dict(x=cx, y=cy, w=1, h=1); cap['range'] = R; cityTile.add((cx, cy))
    for dy in range(-R, R+1):
        for dx in range(-R, R+1): terr[(cx+dx, cy+dy)] = (cid, cx, cy, R)
    for (sx, sy), p in dirs.items():
        px, py = cx+sx*D, cy+sy*D; p['x'], p['y'] = px, py; p['fp'] = dict(x=px, y=py, w=1, h=1); p['range'] = r; cityTile.add((px, py)); ring_places.append(p)
        for dy in range(-r, r+1):
            for dx in range(-r, r+1): terr[(px+dx, py+dy)] = (cid, px, py, r)
    # đường: thập tự qua kinh đô, vòng vuông cách kinh đô D ô đi qua tâm 8 thành (nối các thành với nhau)
    for k in range(-D-r, D+r+1):
        road.add((cx+k, cy)); road.add((cx, cy+k))
        road.add((cx+k, cy+D)); road.add((cx+k, cy-D)); road.add((cx+D, cy+k)); road.add((cx-D, cy+k))
for (x, y), v in terr.items(): OWN[y][x] = v[0]
cap_bbox = {cid: (c['x']-D-r-3, c['y']-D-r-3, c['x']+D+r+3, c['y']+D+r+3) for cid, c in caps.items()}

# ---------- 2. địa hình ----------
def style(cid, x, y, s, e):
    n = fbm(x, y, s); m = fbm(x+90, y+40, s+7)
    if cid == 1:
        if e <= 1 and n > .52: return 'r'
        if n > .58: return 'f'
        if hsh(x, y, s+3) < .05: return 'h'
        return '.'
    if cid == 2:
        if e <= 1 and n > .5: return 'r'
        if n > .62: return 'r'
        if m > .66: return 'u'
        return 's'
    if e <= 1 and n > .5: return 'w'
    if n > .64: return 'm'
    if m > .66: return 'u'
    return 'n'
changed = set()
for y in range(H):
    for x in range(W):
        if inold(x, y) and (x, y) not in terr: T[y][x] = '.'; changed.add((x, y))
for cid, (x0, y0, x1, y1) in cap_bbox.items():      # vành đai đất liền quanh cụm thành
    for y in range(max(0, y0-8), min(H, y1+9)):
        for x in range(max(0, x0-8), min(W, x1+9)):
            if (x, y) not in terr and T[y][x] == 'w': T[y][x] = '.'; changed.add((x, y))
for (x, y), (cid, cx, cy, rad) in terr.items():
    e = rad - max(abs(x-cx), abs(y-cy))
    T[y][x] = 'd' if (x, y) in road or (x, y) in cityTile else style(cid, x, y, cid*11, e); changed.add((x, y))
for (x, y) in road:
    if 0 <= x < W and 0 <= y < H and T[y][x] != 'd': T[y][x] = 'd'; changed.add((x, y))
# thành trì: 1 ô, trả 3 ô thừa của fp 2x2 cũ về đồng cỏ
forts = [p for p in P if p['kind'] == 'fortress']
for p in forts:
    f = p['fp']
    for dx in range(f['w']):
        for dy in range(f['h']):
            if (f['x']+dx, f['y']+dy) not in terr: T[f['y']+dy][f['x']+dx] = '.'; changed.add((f['x']+dx, f['y']+dy))
    T[p['y']][p['x']] = 'd'                      # ô thành trì (1 ô) là đường

# ---------- 3. place khác nằm đè lãnh thổ -> dời ra ngoài (chỉ thành trì/tông môn/hang/bí cảnh; farm phải ở trong lãnh thổ kinh đô) ----------
def near_terr(x, y, m):
    return any((x+dx, y+dy) in terr for dx in range(-m, m+1) for dy in range(-m, m+1))
used = [(p['x'], p['y']) for p in P if p['kind'] != 'farm']
moved = []
for p in P:
    if p['kind'] in ('capital', 'city', 'farm') or p.get('legacy'): continue
    if not near_terr(p['x'], p['y'], 1): continue
    ox, oy = p['x'], p['y']; best = None
    for rr in range(1, 60):
        for dx in range(-rr, rr+1):
            for dy in range(-rr, rr+1):
                if max(abs(dx), abs(dy)) != rr: continue
                x, y = ox+dx, oy+dy
                if x < 6 or y < 6 or x > W-7 or y > H-7 or near_terr(x, y, 3) or (x, y) in road: continue
                if T[y][x] in ('w', 'r') or any(abs(ux-x) < 5 and abs(uy-y) < 5 for ux, uy in used if (ux, uy) != (ox, oy)): continue
                best = (x, y); break
            if best: break
        if best: break
    assert best, ('không dời được', p['name'])
    p['x'], p['y'] = best
    if p.get('fp'): p['fp'] = dict(x=best[0], y=best[1], w=1, h=1)
    T[best[1]][best[0]] = 'd'; changed.add(best); moved.append((p['name'], (ox, oy), best))
for p in forts: p['fp'] = dict(x=p['x'], y=p['y'], w=1, h=1)

# ---------- 4. decos ----------
occupied = {(p['x'], p['y']) for p in P}
for n in json.load(open('database/npc.json', encoding='utf-8'))['npcs']: occupied.add((int(n['x']), int(n['y'])))
decos = [d for d in J['decos'] if (d[1], d[2]) not in changed and (d[1], d[2]) not in occupied]
for (x, y), (cid, cx, cy, rad) in sorted(terr.items()):
    if (x, y) in road or (x, y) in cityTile or (x, y) in occupied: continue
    t = T[y][x]; q = rnd.random(); k = None
    if t == 'f': k = 'tree' if q < .5 else 'pine'
    elif t == 'r': k = 'peak' if q < .6 else 'boulder'
    elif t == 'n': k = 'pine' if q < .08 else None
    elif t == 'm': k = 'lotus' if q < .5 else 'tree'
    elif t == 'h': k = 'spring'
    elif t == 'u': k = 'ruinpil'
    elif t == '.' and q < .05: k = 'tree' if q < .03 else 'crystal'
    elif t == 's' and q < .06: k = 'boulder'
    elif t == 'w' and q < .15: k = 'lotus'
    if k: decos.append([k, x, y])
J['decos'] = decos

# ---------- 5. xuất ----------
for c in J['countries']:
    cap = caps[c['id']]; c['rect'] = dict(x=cap['x']-R, y=cap['y']-R, w=2*R+1, h=2*R+1)
J['tiles'] = [''.join(row) for row in T]; J['owner'] = [''.join(str(v) for v in row) for row in OWN]
J['layout'] = dict(version=3, capitalRange=R, cityRange=r, ringDistance=D, note='Thành/kinh đô/thành trì = 1 ô (fp 1x1). place.range = bán kính phạm vi (hình vuông Chebyshev, hiện trên màn hình là hình thoi). owner[y][x] = quốc gia sở hữu phạm vi; viền màu = vòng phạm vi của từng thành. 8 thành vây quanh kinh đô, nằm ngoài lãnh thổ kinh đô.')
J['note'] = ('Bản đồ thế giới 300×600 ô (v3). 3 quốc gia: lãnh thổ kinh đô 19×19 (range 9); 8 thành lớn mỗi quốc gia nằm ngoài lãnh thổ kinh đô, vây quanh theo 8 hướng, '
             'mỗi thành 1 ô với phạm vi 9×9 (range 4). Thành trì nhỏ = 1 ô, chưa có chủ. owner[y][x]: 0 = hoang dã PvP tự do; >0 = phạm vi của thành thuộc quốc gia đó. Bản cũ: worldmap.legacy-v2.json.')
json.dump(J, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ok', len(P), 'places; dời:', moved)
