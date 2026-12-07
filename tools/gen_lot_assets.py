#!/usr/bin/env python3
"""Cắt ảnh công trình (nền hồng chroma-key, do Travis gửi 07/12) thành sprite riêng + sinh bản dữ liệu Ô đất.
Dùng:  python3 tools/gen_lot_assets.py <nhadan.png> <congtrinhcongnang.png> <linh_dien_cap1..4.png (4 file)>
Ra:    assets/worldmap/lots/*.webp · database/worldmap-lots.json · js/wm/wm-lotdata.js
Chạy lại sẽ ghi đè 3 nơi trên."""
import sys, os, json, numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/worldmap/lots')

def key(im):
    a = np.array(im.convert('RGBA')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (r > 190) & (b > 190) & (g < 130) & (abs(r - b) < 60)
    mm = m.copy()
    for _ in range(2):
        n = mm.copy(); n[1:] |= mm[:-1]; n[:-1] |= mm[1:]; n[:, 1:] |= mm[:, :-1]; n[:, :-1] |= mm[:, 1:]; mm = n
    near = mm.copy()
    for _ in range(4):
        n = near.copy(); n[1:] |= near[:-1]; n[:-1] |= near[1:]; n[:, 1:] |= near[:, :-1]; n[:, :-1] |= near[:, 1:]; near = n
    out = np.array(im.convert('RGBA'))
    out[..., 3] = np.where(mm, 0, 255)
    edge = (~mm) & near & ((r - g) > 25) & ((b - g) > 25)
    out[..., 0] = np.where(edge, np.minimum(out[..., 0], g + 30), out[..., 0]); out[..., 2] = np.where(edge, np.minimum(out[..., 2], g + 30), out[..., 2])
    return Image.fromarray(out)

def crop(im):
    return im.crop(im.getchannel('A').getbbox())

def pad_info(im):
    """bệ đất = hàng rộng nhất trong 28% đáy ảnh; tâm bệ cách đáy ≈ rộng/4"""
    a = np.array(im.getchannel('A')) > 0; H, W = a.shape; best = 0; bx = W / 2
    for y in range(int(H * .72), H):
        xs = np.where(a[y])[0]
        if len(xs) and xs[-1] - xs[0] > best: best = xs[-1] - xs[0]; bx = (xs[-1] + xs[0]) / 2
    return float(best), float(bx)

def sheet(path, skip_last=True):
    s = key(Image.open(path)); W, H = s.size; rows = [(0, 300), (300, 575), (575, H)]; out = []
    for ri, r in enumerate(rows):
        row = []
        for c in range(4):
            if ri == 2 and c == 3 and skip_last: continue   # có logo Gemini đè lên ảnh
            row.append(crop(s.crop((c * W // 4, r[0], (c + 1) * W // 4, r[1]))))
        out.append(row)
    return out

def save(im, name, maxw=None):
    if maxw and im.width > maxw: im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=92, method=6); return im

def entry(im, name, diamond=False):
    im = save(im, name, 560 if diamond else None)
    if diamond: pw = im.width * .97; cx = im.width / 2; cb = pw / 4 + im.width * .03
    else: pw, cx = pad_info(im); cb = pw / 4
    return {'src': 'assets/worldmap/lots/%s.webp' % name, 'w': im.width, 'h': im.height, 'pw': round(float(pw), 1), 'cx': round(float(cx), 1), 'cb': round(float(cb), 1)}

def main(a):
    os.makedirs(OUT, exist_ok=True)
    s1 = sheet(a[0]); s2 = sheet(a[1]); farms = [crop(key(Image.open(p))) for p in a[2:6]]
    B = []
    def add(id, name, grp, ims, hint, labels=None, diamond=False):
        B.append({'id': id, 'name': name, 'group': grp, 'hint': hint, 'variantName': 'Cấp' if diamond else 'Hướng',
                  'art': [entry(im, '%s_%d' % (id, i + 1), diamond) for i, im in enumerate(ims)]})
    add('house', 'Nhà dân', 'nha', s1[0], 'Nhà đất mái ngói, 4 hướng')
    add('shop', 'Cửa hàng / Quán', 'nha', s1[1], 'Quán nhỏ có hàng bày trước nhà, 4 hướng')
    add('lau', 'Nhà lầu', 'nha', s1[2], 'Nhà 2 tầng mái cong, 3 hướng')
    add('luyen_dan', 'Nhà Luyện Đan', 'congnang', s2[0], 'Tiệm thuốc / luyện đan (thảo dược treo, chum vại), 4 hướng')
    add('lo_ren', 'Lò Rèn', 'congnang', s2[1], 'Lò rèn có ống khói và đe, 4 hướng')
    add('chuong', 'Lầu Chuông', 'congnang', s2[2], 'Lầu 2 tầng có chuông, 3 hướng')
    add('linh_dien', 'Linh Điền', 'congnang', farms, 'Ruộng linh điền cấp 1-4 (ảnh dùng tạm, có tuyết vẽ sẵn)', diamond=True)
    B.append({'id': 'mo_khoang', 'name': 'Mỏ Khoáng', 'group': 'congnang', 'hint': 'Mỏ quặng — vẽ bằng code (chưa có ảnh)', 'variantName': 'Mức quặng', 'draw': 'mine', 'variants': 4, 'art': []})
    cat = {'v': 1, 'note': 'Danh mục công trình của Ô đất (patch-6). o = mức chiếm ô 0.05..1 do người thiết kế chọn trong Studio. art[i] = {src, w, h, pw: bề rộng bệ đất (px ảnh), cx: tâm bệ theo x, cb: khoảng từ đáy ảnh tới tâm bệ}.', 'buildings': B}
    with open(os.path.join(ROOT, 'database/worldmap-lots.json'), 'w') as f: json.dump(cat, f, ensure_ascii=False, indent=1)
    with open(os.path.join(ROOT, 'js/wm/wm-lotdata.js'), 'w') as f: f.write('/* SINH TỰ ĐỘNG bởi tools/gen_lot_assets.py từ database/worldmap-lots.json — đừng sửa tay */\n(function(g){g.WMR=g.WMR||{};g.WMR.LOT_CAT=' + json.dumps(cat, ensure_ascii=False, separators=(',', ':')) + ';})(typeof window!=="undefined"?window:globalThis);\n')
    print('ok', len(B), 'công trình,', sum(len(b['art']) for b in B), 'ảnh')
main(sys.argv[1:])
