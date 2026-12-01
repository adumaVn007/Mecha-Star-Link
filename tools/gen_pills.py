# -*- coding: utf-8 -*-
"""Sinh database/pills.json (130 đan dược), nối 130 bản vẽ vào database/blueprints.json,
mở rộng cấp nghề Luyện đan trong database/jobs.json. Chạy lại được nhiều lần (idempotent).
Nguồn tên/phân nhóm: MSL_Danh_Sach_130_Dan_Duoc.txt (truyền đường dẫn làm tham số)."""
import json, re, sys, os, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tools', 'MSL_Danh_Sach_130_Dan_Duoc.txt')
raw = open(SRC, 'rb').read().decode('utf-8-sig')
names = {}
for ln in raw.splitlines():
    m = re.match(r'^(\d{3})\.\s+(.+?)\s*$', ln)
    if m: names[int(m.group(1))] = re.sub(r'\s*\(.*\)$', '', m.group(2)).strip()
assert sorted(names) == list(range(1, 131)), 'thiếu ID'

GROUPS = [
 ('exp',  'Tăng EXP tu luyện',   1,  20),
 ('brk',  'Hỗ trợ đột phá',      21, 40),
 ('stat', 'Tăng chỉ số cơ bản',  41, 60),
 ('bat',  'Chiến đấu tổng quát', 61, 80),
 ('heal', 'Hồi phục & trị thương', 81, 100),
 ('elem', 'Chiến đấu theo hệ',   101, 124),
 ('multi','Chiến đấu đa hệ',     125, 130)]
def grp(i):
    for g in GROUPS:
        if g[2] <= i <= g[3]: return g
G_ORDER = {g[0]: n for n, g in enumerate(GROUPS)}

# ---- hiệu ứng ----
EXP = [4,6,8,10,12,15,18,22,26,30,36,42,50,60,70,80,100,125,150,200]       # % EXP cần để lên cảnh giới kế
BRK = [5,8,10,12,15,10,12,15,18,20,10,12,15,20,25,30,35,40,45,50]           # % tăng tỉ lệ đột phá (CHƯA nối: game chưa có hệ đột phá)
STAT = {41:{'max':20},42:{'max':35},43:{'atk':3},44:{'atk':4},45:{'spd':20},46:{'spd':25},47:{'spd':30},48:{'spd':35},
 49:{'soulMax':6},50:{'soulMax':8},51:{'enMax':8},52:{'enMax':10,'soulMax':5},53:{'shMax':12},54:{'shMax':18},
 55:{'max':50},56:{'enMax':15},57:{'max':40,'shMax':10},58:{'soulMax':15},59:{'max':60,'atk':5,'spd':30},
 60:{'max':100,'atk':8,'spd':50,'enMax':15,'soulMax':15,'shMax':20}}
def B(*a): return [{'stat': a[i], 'pct': a[i+1]} for i in range(0, len(a), 2)]
BAT = {61:B('atk',15),62:B('atk',20),63:B('atk',18),64:B('dmgRed',12),65:B('atk',22),66:B('spd',15),67:B('atk',25),68:B('atk',22),
 69:B('atk',28),70:B('atk',35),71:B('dmgRed',15),72:B('dmgRed',20),73:B('dmgRed',18),74:B('spd',20),75:B('dmgRed',25),76:B('atk',30),
 77:B('atk',32),78:B('atk',34),79:B('atk',15,'spd',25),80:B('atk',40,'spd',20,'dmgRed',20)}
HE = {'fire':'Hỏa','water':'Thủy','grass':'Mộc','ground':'Thổ','steel':'Kim','dark':'Ám','electric':'Điện','ice':'Băng',
      'light':'Quang','radiation':'Phóng xạ','plasma':'Plasma','void':'Hư Không'}
ELEM = {101:('fire',B('atk',25)),102:('fire',B('atk',40,'dmgRed',10)),103:('water',B('dmgRed',25)),104:('water',B('atk',30,'spd',10)),
 105:('grass',B('atk',25)),106:('grass',B('atk',30)),107:('ground',B('atk',25)),108:('ground',B('dmgRed',30)),
 109:('steel',B('atk',30)),110:('steel',B('dmgRed',30)),111:('dark',B('atk',25)),112:('dark',B('atk',30)),
 113:('electric',B('atk',25,'spd',10)),114:('electric',B('atk',40)),115:('ice',B('atk',25)),116:('ice',B('dmgRed',25,'atk',10)),
 117:('light',B('atk',25)),118:('light',B('spd',20,'atk',15)),119:('radiation',B('atk',30)),120:('radiation',B('atk',45)),
 121:('plasma',B('atk',30)),122:('plasma',B('atk',45)),123:('void',B('atk',30)),124:('void',B('atk',45,'dmgRed',10))}
MULTI = {125:(['fire','electric'],B('atk',35,'spd',10)),126:(['ice','water'],B('atk',30,'dmgRed',15)),127:(['steel','ground'],B('dmgRed',35,'atk',15)),
 128:(['grass','dark'],B('atk',35,'dmgRed',10)),129:(['light','void'],B('atk',40,'spd',15)),130:(list(HE),B('atk',50,'dmgRed',20,'spd',20))}
# hồi phục: (type, val, fx metadata chưa áp dụng)
HEAL = {81:('nano',15,''),82:('nano',25,''),83:('nano',35,''),84:('nano',45,''),85:('nano',60,''),86:('cell',60,''),87:('cell',120,''),
 88:('nano',50,''),89:('nano',30,''),90:('nano',40,''),91:('nano',10,'cleanse_poison'),92:('nano',10,'cleanse_debuff'),93:('tonic',40,'cleanse_curse'),
 94:('tonic',40,''),95:('tonic',80,''),96:('tonic',150,''),97:('nano',70,'cleanse_all'),98:('nano',100,'revive'),99:('tonic',300,'revive_soul'),100:('nano',100,'full_restore')}

def rarity_of(i, g):
    k, _, a, b = g; n = b - a + 1; pos = i - a
    return min(5, 1 + pos * 5 // n)
PEAK = {20, 40, 60, 80, 100, 124, 130}
def tier_of(i, g):
    r = rarity_of(i, g)
    return 6 if (i in PEAK and r == 5) else r
PRICE = {1: 300, 2: 1200, 3: 6000, 4: 30000, 5: 150000, 6: 600000}   # tham khảo (LT Thường), KHÔNG vào chợ

def desc_of(i, k, e):
    nm = names[i]
    if k == 'exp': return f'{nm}: dùng để tăng {EXP[i-1]}% kinh nghiệm cần có để lên cảnh giới kế tiếp.'
    if k == 'brk': return f'{nm}: hỗ trợ đột phá, tăng {BRK[i-21]}% tỉ lệ thành công. (Hệ đột phá chưa có nên chưa dùng được.)'
    if k == 'stat': return f'{nm}: tăng vĩnh viễn chỉ số cơ bản (' + ', '.join(f'{SN[s]} +{v}' for s, v in STAT[i].items()) + f'). Tối đa {e["lim"]} viên mỗi nhân vật.'
    if k in ('bat', 'elem', 'multi'):
        bf = e['buff']; txt = ', '.join(f'{BN[x["stat"]]} +{x["pct"]}%' for x in bf)
        he = (' Hệ ' + '/'.join(HE[h] for h in e['el']) + '.') if e.get('el') else ''
        return f'{nm}: tăng sức chiến đấu ({txt}) trong {e["battles"]} trận.{he}'
    t, v, fx = HEAL[i]
    lab = {'nano': f'hồi {v}% HP', 'cell': f'hồi {v} năng lượng', 'tonic': f'hồi {v} hồn lực'}[t]
    return f'{nm}: {lab}.' + (' (Hiệu ứng phụ chưa nối hệ trạng thái.)' if fx else '')
SN = {'max':'HP','atk':'Công kích','spd':'Tốc độ','enMax':'Năng lượng tối đa','soulMax':'Hồn lực tối đa','shMax':'Giáp'}
BN = {'atk':'Công kích','spd':'Tốc độ','dmgRed':'Giảm sát thương'}

items = []
for i in range(1, 131):
    g = grp(i); k = g[0]; r = rarity_of(i, g); t = tier_of(i, g)
    minLv = 12 + round((i - g[2]) / max(1, g[3] - g[2]) * 30) if k in ('exp', 'stat', 'bat', 'elem', 'multi') else 12
    e = {'id': f'pill_{i:03d}', 'stt': i, 'name': names[i], 'rarity': r, 'tier': t, 'group': k, 'groupName': g[1], 'branch': 'pill',
         'minLv': minLv if k in ('exp', 'stat') else 12, 'price': PRICE[t], 'note': 'Tạm – chỉ số cần cân bằng bằng AdminEditPill.html'}
    if k == 'exp': e.update(type='exp', val=EXP[i-1])
    elif k == 'brk': e.update(type='brk', val=BRK[i-21], prot=(i in (36,37,38,39)))
    elif k == 'stat':
        lim = {1:10,2:6,3:4,4:2,5:1,6:1}[t]; e.update(type='stat', stats=STAT[i], lim=lim)
    elif k == 'bat': e.update(type='bat', buff=BAT[i], battles=5 if i == 80 else 3, el=[])
    elif k == 'elem':
        el, bf = ELEM[i]; e.update(type='bat', buff=bf, battles=4 if i == 124 else 3, el=[el], he=HE[el])
    elif k == 'multi':
        el, bf = MULTI[i]; e.update(type='bat', buff=bf, battles=5 if i == 130 else 3, el=el, he='/'.join(HE[x] for x in el) if i != 130 else 'Vạn hệ')
    else:
        ty, v, fx = HEAL[i]; e.update(type=ty, val=v)
        if fx: e['fx'] = fx
    if k in ('bat', 'elem', 'multi'): e['minLv'] = 12 + round((i - g[2]) / max(1, g[3] - g[2]) * 30)
    e['desc'] = desc_of(i, k, e)
    if i == 25: e['desc'] += ' (Khác Hóa Thần Đan PILL_015 là đan tăng EXP.)'
    items.append(e)

pills = {'v': 1,
 '_note': '130 đan dược MSL (nguồn: MSL_Danh_Sach_130_Dan_Duoc.txt). Sửa bằng AdminEditPill.html. type: exp (+% EXP), brk (đột phá – chưa nối), stat (chỉ số vĩnh viễn, giới hạn lim/viên), bat (buff chiến đấu theo số trận), nano/cell/tonic (hồi HP%/năng lượng/hồn lực, dùng được cả trong chiến đấu). Đan KHÔNG có cat/price bán chợ: chỉ chế tạo/nhặt được. price = giá trị tham khảo.',
 'craft': {'baseByTier': {'1': 85, '2': 75, '3': 65, '4': 55, '5': 45, '6': 35}, 'perLv': 6, 'min': 5, 'max': 95, 'failExpPct': 50, 'failKeepPct': 0},
 'combat': {'maxActive': 2},
 'items': items}
json.dump(pills, open(os.path.join(ROOT, 'database/pills.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---- bản vẽ ----
LD = json.load(open(os.path.join(ROOT, 'database/linh-duoc.json'), encoding='utf-8'))['materials']
byT = {}
for m in LD: byT.setdefault(m['tier'], []).append(m)
AFF = {'exp': ['Mộc','Thủy','Dương','Tinh','Đạo'], 'brk': ['Hồn','Đạo','Lôi','Dương','Tinh'], 'stat': ['Kim','Thổ','Huyết','Mộc','Dương'],
       'bat': ['Hỏa','Lôi','Kim','Huyết','Dương'], 'heal': ['Mộc','Huyết','Hồn','Thủy','Dương'], 'multi': ['Ngũ Hành','Hồn','Dương']}
HEAFF = {'fire':['Hỏa','Dương'],'water':['Thủy','Băng'],'grass':['Mộc','Độc'],'ground':['Thổ'],'steel':['Kim'],'dark':['Âm','Ma'],'electric':['Lôi','Phong'],
 'ice':['Băng','Thủy'],'light':['Dương','Phật'],'radiation':['Độc','Tinh'],'plasma':['Hỏa','Dương','Lôi'],'void':['Không Gian','Hồn','Âm']}
def pickherbs(it, n):
    t = it['tier']; k = it['group']
    aff = HEAFF[it['el'][0]] if k == 'elem' else AFF.get(k, AFF['bat'])
    pool = [m for m in byT.get(t, [])] or byT.get(5, [])
    sc = lambda m: (0 if any(a in (m.get('he') or '') for a in aff) else 1, hashlib.md5((it['id'] + m['id']).encode()).hexdigest())
    pool = sorted(pool, key=sc)
    out = [pool[0], pool[1]]
    if t >= 2 and byT.get(t - 1):                       # nguyên liệu phụ bậc dưới
        low = sorted(byT[t - 1], key=sc); out.append(low[0])
    return out
STONE = {1: {'thuong': 30}, 2: {'thuong': 150}, 3: {'trung': 20}, 4: {'trung': 150}, 5: {'cao': 15}, 6: {'sieu': 5}}
EXPB = {1: 20, 2: 45, 3: 90, 4: 160, 5: 260, 6: 400}
REQ = {1: 1, 2: 3, 3: 5, 4: 7, 5: 9, 6: 10}
bpf = os.path.join(ROOT, 'database/blueprints.json'); bps = json.load(open(bpf, encoding='utf-8'))
bps['blueprints'] = [b for b in bps['blueprints'] if not b['id'].startswith('bp_pill_')]
for it in items:
    t = it['tier']; hs = pickherbs(it, 3)
    qty = [max(1, 4 - t // 2), max(1, 3 - t // 2), 1]
    extra = [{'id': h['id'], 'q': qty[n]} for n, h in enumerate(hs)]
    req = REQ[t] + (1 if (it['stt'] % 2 == 0 and t in (1, 2, 3, 4)) else 0)
    st = {'thuong': 0, 'trung': 0, 'cao': 0, 'sieu': 0}; st.update(STONE[t])
    bps['blueprints'].append({'id': 'bp_' + it['id'], 'name': 'Bản vẽ ' + it['name'], 'target': it['id'], 'job': 'luyendan', 'reqLv': req,
        'exp': EXPB[t], 'rarity': it['rarity'], 'stones': st, 'cores': [], 'monmats': [], 'extra': extra,
        'desc': f'Bản vẽ luyện {it["name"]} ({it["groupName"]}). Chỉnh nguyên liệu bằng AdminEditBlueprint.html.'})
json.dump(bps, open(bpf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---- nghề Luyện đan: mở rộng 10 cấp (giữ nguyên 2 cấp cũ) ----
jf = os.path.join(ROOT, 'database/jobs.json'); J = json.load(open(jf, encoding='utf-8'))
for j in J['jobs']:
    if j['id'] == 'luyendan':
        old = j['levels']; assert old[0]['name'] == 'Học đồ' and old[1]['name'] == 'Đan sư'
        ext = [('Đan sư Huyền Giai', 700), ('Đan sư Địa Giai', 1500), ('Đại Đan sư', 3000), ('Đan Tôn', 6000), ('Đan Thánh', 12000), ('Đan Đế', 25000), ('Đan Thần', 50000), ('Đan Tổ', 0)]
        if len(old) < 10:
            j['levels'] = old[:2] + [{'name': n, 'exp': e} for n, e in ext]
json.dump(J, open(jf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('pills', len(items), 'bps', len([b for b in bps['blueprints'] if b['id'].startswith('bp_pill_')]))
