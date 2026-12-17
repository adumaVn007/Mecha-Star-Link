#!/usr/bin/env python3
"""Chuyển database/worldmap.json (v1) -> v2 theo MSL_World_Map_Redesign_Spec.md.
Dùng: python3 tools/gen_worldmap_v2.py database/worldmap.legacy-v1.json database/worldmap.json
Giữ nguyên: kích thước 300x600, mã quốc gia 1/2/3, id place cũ (pl_1.., pl_12.., pl_23.. + pl_2..5, pl_13..16, pl_24..27),
sect/cave/realm/farm, địa hình + decos vùng hoang dã. Bỏ: tường biên cũ, đường cũ, thôn (village) cũ."""
import json, sys, random, math
src, dst = sys.argv[1], sys.argv[2]
J = json.load(open(src, encoding='utf-8'))
W, H = J['w'], J['h']
T = [list(r) for r in J['tiles']]              # T[y][x]
OWN = [[0]*W for _ in range(H)]
rnd = random.Random(20261215)

# ---------- 1. dọn dữ liệu cũ ngoài quốc gia ----------
for y in range(H):
    for x in range(W):
        if T[y][x] in ('x', 'd'): T[y][x] = '.'      # tường biên + đường cũ -> đồng cỏ
J_places = J['places']
decos = [tuple(d) for d in J['decos']]

# ---------- 2. quốc gia ----------
C = {
 1: dict(name='Thanh Vân Quốc', cn='青云国', color='#1fbf9a', ox=61,  oy=121, empty=(3, 13), prefix='c1'),
 2: dict(name='Xích Viêm Quốc', cn='赤炎国', color='#d8382b', ox=141, oy=291, empty=(3, 8),  prefix='c2'),
 3: dict(name='Huyền Minh Quốc', cn='玄冥国', color='#7a3fc0', ox=221, oy=461, empty=(3, 3),  prefix='c3'),
}
CITIES = {
 1: [('Thanh Vân Thành','青云城','pl_1'),('Thiên Kiếm Thành','天剑城','pl_2'),('Linh Tiêu Thành','凌霄城','pl_3'),('Bích Lạc Thành','碧落城','pl_4'),
     ('Huyền Nguyệt Thành','玄月城','pl_5'),('Vân Hải Thành','云海城','pl_c1_6'),('Thiên Hà Thành','天河城','pl_c1_7'),('Tử Trúc Thành','紫竹城','pl_c1_8')],
 2: [('Xích Viêm Thành','赤炎城','pl_12'),('Phần Thiên Thành','焚天城','pl_13'),('Liệt Dương Thành','烈阳城','pl_14'),('Hỏa Vân Thành','火云城','pl_15'),
     ('Viêm Long Thành','炎龙城','pl_16'),('Thiên Lô Thành','天炉城','pl_c2_6'),('Huyết Diệm Thành','血焰城','pl_c2_7'),('Kim Ô Thành','金乌城','pl_c2_8')],
 3: [('Huyền Minh Thành','玄冥城','pl_23'),('U Minh Thành','幽冥城','pl_24'),('Băng Phách Thành','冰魄城','pl_25'),('Vạn Hồn Thành','万魂城','pl_26'),
     ('Thiên Âm Thành','天音城','pl_27'),('Cửu U Thành','九幽城','pl_c3_6'),('Hàn Nguyệt Thành','寒月城','pl_c3_7'),('Tử Vi Thành','紫微城','pl_c3_8')],
}
RING = [(3,3),(8,3),(13,3),(13,8),(13,13),(8,13),(3,13),(3,8)]   # offset góc trên-trái của 8 ô vòng ngoài (mỗi ô 4x4)

def hsh(x, y, s):
    h = (x*374761393) ^ (y*668265263) ^ (s*2147483647); h &= 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296
def vn(x, y, s):
    xi, yi = math.floor(x), math.floor(y); xf, yf = x-xi, y-yi
    u = xf*xf*(3-2*xf); v = yf*yf*(3-2*yf)
    a, b, c, d = hsh(xi,yi,s), hsh(xi+1,yi,s), hsh(xi,yi+1,s), hsh(xi+1,yi+1,s)
    return a + (b-a)*u + (c-a)*v + (a-b-c+d)*u*v
def fbm(x, y, s): return vn(x/5,y/5,s)*.6 + vn(x/2.5,y/2.5,s+1)*.4

places_new, fp_tiles = [], {}      # fp_tiles[(x,y)] = place id
def reserve(p):
    f = p['fp']
    for dx in range(f['w']):
        for dy in range(f['h']):
            k = (f['x']+dx, f['y']+dy)
            assert k not in fp_tiles, ('chồng lấn', p['name'], fp_tiles[k])
            fp_tiles[k] = p['id']

road_tiles = set(); countries = []
for cid, c in C.items():
    ox, oy = c['ox'], c['oy']
    for dy in range(20):
        for dx in range(20): OWN[oy+dy][ox+dx] = cid
    slots = [(8, 8)] + [s for s in RING if s != c['empty']]          # tâm = thành #1
    assert len(slots) == 8
    for i, (sx, sy) in enumerate(slots):
        nm, cn, pid = CITIES[cid][i]
        fx, fy = ox+sx, oy+sy
        p = dict(id=pid, name=nm, nameCn=cn, kind='capital' if i == 0 else 'city', country=cid, parent='' if i == 0 else CITIES[cid][0][2],
                 x=fx+1, y=fy+1, fp=dict(x=fx, y=fy, w=4, h=4), desc=('Kinh thành' if i == 0 else 'Thành lớn')+' của '+c['name']+'.')
        reserve(p); places_new.append(p)
    # đường nội bộ: 2 trục dọc + 2 trục ngang bao quanh thành trung tâm, chỉ nằm trong lãnh thổ (offset 3..16)
    for k in (7, 12):
        for t in range(3, 17): road_tiles.add((ox+k, oy+t)); road_tiles.add((ox+t, oy+k))
    countries.append(dict(id=cid, name=c['name'], nameCn=c['cn'], color=c['color'], rect=dict(x=ox, y=oy, w=20, h=20)))
for k in list(road_tiles):
    assert k not in fp_tiles, 'đường đè thành'
# ---------- 3. địa hình trong quốc gia ----------
def style(cid, x, y, s):
    n = fbm(x, y, s); m = fbm(x+90, y+40, s+7); edge = min(x-C[cid]['ox'], y-C[cid]['oy'], C[cid]['ox']+19-x, C[cid]['oy']+19-y)
    if cid == 1:   # tiên môn: núi, rừng trúc, linh thảo
        if edge <= 1 and n > .52: return 'r'
        if n > .58: return 'f'
        if hsh(x, y, s+3) < .05: return 'h'
        return '.'
    if cid == 2:   # núi lửa, sa mạc
        if edge <= 1 and n > .5: return 'r'
        if n > .62: return 'r'
        if m > .66: return 'u'
        return 's'
    if edge <= 1 and n > .5: return 'w'        # huyền băng, âm khí
    if n > .64: return 'm'
    if m > .66: return 'u'
    return 'n'
for cid, c in C.items():
    for dy in range(20):
        for dx in range(20):
            x, y = c['ox']+dx, c['oy']+dy
            T[y][x] = 'd' if ((x, y) in road_tiles or (x, y) in fp_tiles) else style(cid, x, y, cid*11)
rects = [(c['ox'], c['oy']) for c in C.values()]
# vành đai đất liền: nước trong vòng 8 ô quanh mỗi quốc gia -> đồng cỏ (vùng hoang dã quanh quốc gia là đất liền để người chơi tiếp cận)
for ox, oy in rects:
    for y in range(max(0, oy-8), min(H, oy+28)):
        for x in range(max(0, ox-8), min(W, ox+28)):
            if not (ox <= x < ox+20 and oy <= y < oy+20) and T[y][x] == 'w': T[y][x] = '.'
inrect = lambda x, y: any(ox <= x < ox+20 and oy <= y < oy+20 for ox, oy in rects)

# ---------- 4. place cũ giữ lại ----------
old_fort = [p for p in J_places if p['kind'] == 'fortress']
keep = [p for p in J_places if p['kind'] in ('sect', 'cave', 'realm', 'farm') or p.get('legacy')]
for p in keep:
    q = dict(p)
    if q['kind'] != 'farm': q['country'] = 0 if not inrect(q['x'], q['y']) else q['country']
    if q['kind'] == 'farm': assert inrect(q['x'], q['y']) and (q['x'], q['y']) not in fp_tiles and (q['x'], q['y']) not in road_tiles, ('farm', q['name'])
    if q['kind'] != 'farm' and inrect(q['x'], q['y']): raise SystemExit('place cũ nằm trong quốc gia: '+q['name'])
    places_new.append(q)
# ---------- 5. thành trì nhỏ 2x2 (ngoài quốc gia, chưa có chủ) ----------
used = [(p['x'], p['y']) for p in places_new]
def fp_ok(x, y, margin=3):
    if x < 6 or y < 6 or x+2 > W-6 or y+2 > H-6: return False
    for dx in range(-margin, 2+margin):
        for dy in range(-margin, 2+margin):
            if inrect(x+dx, y+dy): return False
    for dx in range(2):
        for dy in range(2):
            if (x+dx, y+dy) in fp_tiles: return False
    if any(abs(px-x) < 5 and abs(py-y) < 5 for px, py in used): return False
    return True
forts = []
for p in old_fort:
    f = dict(id=p['id'], name=p['name'], kind='fortress', x=p['x'], y=p['y'], fp=dict(x=p['x'], y=p['y'], w=2, h=2), country=0, parent='',
             desc='Thành trì vùng hoang dã, mục tiêu tranh đoạt của người chơi và bang hội.', owner=None, guildOwner=None, status='unclaimed')
    assert fp_ok(f['x'], f['y'], 3), ('thành trì cũ không hợp lệ', f['name'])
    reserve(f); forts.append(f); used.append((f['x'], f['y']))
NEW = ['Thiết Bích Trì','Lôi Phong Trì','Huyền Quang Trì','Tuyết Lĩnh Trì','Xích Sa Trì','Ngân Hà Trì','Cự Long Trì','Bạch Hổ Trì','Thanh Long Trì','Huyền Vũ Trì','Kim Cang Trì','Thiên Cơ Trì']
ni = 0
while ni < len(NEW):
    best, bd = None, -1
    for _ in range(4000):
        x, y = rnd.randint(8, W-10), rnd.randint(8, H-10)
        if not fp_ok(x, y, 12): continue
        if any(T[y+dy][x+dx] in ('w', 'r') for dx in range(2) for dy in range(2)): continue
        d = min(max(abs(x-ux), abs(y-uy)) for ux, uy in used)
        if d > bd: best, bd = (x, y), d
    x, y = best
    f = dict(id='pl_ft_%02d' % (ni+1), name=NEW[ni], kind='fortress', x=x, y=y, fp=dict(x=x, y=y, w=2, h=2), country=0, parent='',
             desc='Thành trì vùng hoang dã, mục tiêu tranh đoạt của người chơi và bang hội.', owner=None, guildOwner=None, status='unclaimed')
    reserve(f); forts.append(f); used.append((x, y)); ni += 1
for f in forts:
    for dx in range(2):
        for dy in range(2): T[f['y']+dy][f['x']+dx] = 'd'
places_new += forts
# ---------- 6. decos ----------
def bad(x, y): return inrect(x, y) or (x, y) in fp_tiles
decos = [d for d in decos if not bad(d[1], d[2])]
occupied = {(p['x'], p['y']) for p in places_new}
for npc in json.load(open('database/npc.json', encoding='utf-8'))['npcs']: occupied.add((int(npc['x']), int(npc['y'])))
dset = set()
for cid, c in C.items():
    for dy in range(20):
        for dx in range(20):
            x, y = c['ox']+dx, c['oy']+dy; t = T[y][x]
            if (x, y) in road_tiles or (x, y) in fp_tiles or (x, y) in occupied: continue
            r = rnd.random(); k = None
            if t == 'f': k = 'tree' if r < .5 else 'pine'
            elif t == 'r': k = 'peak' if r < .6 else 'boulder'
            elif t == 'n': k = 'pine' if r < .08 else None
            elif t == 'm': k = 'lotus' if r < .5 else 'tree'
            elif t == 'h': k = 'spring'
            elif t == 'u': k = 'ruinpil'
            elif t == '.' and r < .05: k = 'tree' if r < .03 else 'crystal'
            elif t == 's' and r < .06: k = 'boulder'
            elif t == 'w' and r < .15: k = 'lotus'
            if k: decos.append((k, x, y))
J['decos'] = [list(d) for d in decos]
# ---------- 7. xuất ----------
J['tiles'] = [''.join(r) for r in T]
J['owner'] = [''.join(str(v) for v in r) for r in OWN]
J['countries'] = countries
J['places'] = places_new
J['spawn'] = dict(x=C[1]['ox']+9, y=C[1]['oy']+12)  # trên đường nội bộ gần Thanh Vân Thành (chỉ là mặc định dự phòng)
J['v'] = 2
J['note'] = ('Bản đồ thế giới 300×600 ô (v2, MSL_World_Map_Redesign_Spec). 3 quốc gia 20×20 ô; mỗi quốc gia 8 thành lớn 4×4 (place.fp = vùng chiếm dụng {x,y,w,h}, '
             'place.x/y = ô neo bên trong vùng). Thành trì nhỏ 2×2 ngoài quốc gia: owner/guildOwner = null, status = unclaimed. '
             'Phân vùng PvP theo owner[y][x]: 0 = hoang dã PvP tự do; >0 = lãnh thổ quốc gia (không PvP tự do). Đường nội bộ = ô địa hình d trong lãnh thổ. Bản cũ: worldmap.legacy-v1.json.')
json.dump(J, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ok', len(places_new), 'places;', len(forts), 'thành trì')
