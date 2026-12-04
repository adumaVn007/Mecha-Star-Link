#!/usr/bin/env python3
"""Sinh bộ TƯỜNG THÀNH iso cho Worldmap (PNG nền trong suốt, 64px rộng, đáy ảnh = đỉnh dưới của ô hình thoi 64x32).

    python3 tools/gen_wall_kit.py [thư_mục_ra]      (mặc định: assets/worldmap/wall)

Ra file:
  w_00..w_15      16 mảnh tường theo mặt nạ hàng xóm (bit: 1=ĐB(y-1) 2=ĐN(x+1) 4=TN(y+1) 8=TB(x-1))
  w_00_b..w_15_b  16 bản biến thể (rêu nhiều hơn, mất 1 răng cưa) để khỏi lặp
  d_gate_x / d_gate_y   cổng thành (tường chạy dọc trục x / trục y), đặt như "icon" trên ô đường
  d_tower               tháp canh chiếm trọn 1 ô

Cách dựng: hộp trục-thẳng trong không gian ô (u,v∈[0,1]) chiếu iso 2:1, z-buffer theo từng điểm ảnh,
gạch/đá tính theo toạ độ thế giới nên các mảnh liền nhau khớp họa tiết. Chạy 4× rồi thu nhỏ cho mịn.
Muốn đổi dáng/màu: sửa hằng số ở đầu file rồi chạy lại. Hoạ sĩ thay bằng ảnh tay vẽ cùng tên là xong.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

np.seterr(all='ignore')
SS, PW = 4, 64
T, WH, MH = .22, 40., 9.            # nửa bề dày tường, chiều cao tường, chiều cao răng cưa
LIGHT = {'top': 1.0, 'left': .80, 'right': .60}   # ánh sáng từ trên-trái
STONE = np.array([138., 146., 158.]); STONE_TOP = np.array([178., 186., 196.])
MORTAR = np.array([78., 82., 92.]); MOSS = np.array([88., 112., 72.])
ROOF = np.array([166., 104., 74.]); ROOF_DK = np.array([108., 62., 48.]); TRIM = np.array([176., 122., 90.])


def h2(ix, iy, seed):
    n = (np.asarray(ix).astype(np.int64) * 374761393 + np.asarray(iy).astype(np.int64) * 668265263 + int(seed) * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n ^= (n >> 16)
    return (n & 0xFFFF) / 65535.0


def vn(x, y, seed):
    ix, iy = np.floor(x), np.floor(y); fx, fy = x - ix, y - iy
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b, c, d = h2(ix, iy, seed), h2(ix + 1, iy, seed), h2(ix, iy + 1, seed), h2(ix + 1, iy + 1, seed)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return a * (1 - t) + b * t


class Box:
    def __init__(s, u0, u1, v0, v1, z0, z1, kind='stone', fx=None, moss=1.0, seed=0):
        s.u0, s.u1, s.v0, s.v1, s.z0, s.z1, s.kind, s.fx, s.moss, s.seed = u0, u1, v0, v1, z0, z1, kind, fx or {}, moss, seed


def stone_side(s, z, seed, moss):
    row = np.floor(z / 6.); off = (row % 2) * 8.; col = np.floor((s + off) / 16.)
    bx = (s + off) % 16.; by = z % 6.
    jit, warm = h2(col, row, seed), h2(col + 57, row + 11, seed + 3)
    c = STONE[None, :] * (.86 + .26 * jit)[:, None]
    c[:, 0] += (warm - .5) * 14; c[:, 2] -= (warm - .5) * 10
    n = vn(s * .35, z * .35, seed) * .5 + vn(s * 1.3, z * 1.3, seed + 9) * .5
    c *= (.90 + .2 * n)[:, None]
    c *= np.where(by > 4.4, 1.08, np.where(by < 2.0, .93, 1.0))[:, None]
    mort = ((bx < 1.1) | (by < 1.0)).astype(float)
    c = mix(c, MORTAR, mort * .8)
    st = vn(s * .18, z * .025, seed + 5); c *= (1 - np.clip(st - .62, 0, 1) * 1.1)[:, None]
    mm = np.clip((9. - z) / 9., 0, 1) * (.5 + .5 * vn(s * .4, z * .2, seed + 7)) * moss
    return mix(c, MOSS, np.clip(mm * .65, 0, .85))


def stone_top(u, v, seed, moss):
    su, sv = u * 64., v * 64.; iu, iv = np.floor(su / 16.), np.floor(sv / 16.)
    c = STONE_TOP[None, :] * (.9 + .2 * h2(iu, iv, seed))[:, None]
    c *= (.93 + .14 * vn(su * .5, sv * .5, seed + 2))[:, None]
    mort = (((su % 16.) < 1.0) | ((sv % 16.) < 1.0)).astype(float)
    c = mix(c, np.array([128., 136., 148.]), mort * .7)
    return mix(c, MOSS, np.clip((vn(su * .2, sv * .2, seed + 4) - .62) * 2.0 * moss, 0, .6))


def roof_side(s, z, seed):
    row = np.floor(z / 3.); jit = h2(np.floor(s / 4.), row, seed)
    c = ROOF[None, :] * (.85 + .3 * jit)[:, None]
    return mix(c, ROOF_DK, ((z % 3.) < .8).astype(float) * .7)


def roof_top(u, v, seed):
    q = (u + v) * 64.; jit = h2(np.floor(q / 4.), 0, seed)
    c = (ROOF * 1.12)[None, :] * (.9 + .2 * jit)[:, None]
    return mix(c, ROOF_DK, ((q % 4.) < .9).astype(float) * .5)


def arch_fx(cs, hw, hr):
    def f(col, s, z, light):
        inner = ((np.abs(s - cs) <= hw) & (z <= hr)) | (((s - cs) ** 2 + (z - hr) ** 2 <= hw * hw) & (z > hr))
        hw2 = hw + 2.6
        outer = ((np.abs(s - cs) <= hw2) & (z <= hr)) | (((s - cs) ** 2 + (z - hr) ** 2 <= hw2 * hw2) & (z > hr))
        ring = outer & ~inner
        col[ring] = TRIM * light * (.9 + .15 * vn(s[ring] * .5, z[ring] * .5, 3))[:, None]
        t = np.clip(z[inner] / max(hr, 1), 0, 1)
        dark = np.array([16., 18., 26.])[None, :] * (1 - t)[:, None] + np.array([46., 40., 38.])[None, :] * t[:, None]
        col[inner] = dark
        fl = inner & (z < 3.0); col[fl] = np.array([112., 98., 74.]) * (.8 + .2 * light)
        return col
    return f


def slit_fx(centers, z0, z1):
    def f(col, s, z, light):
        m = np.zeros(len(s), bool)
        for c in centers: m |= (np.abs(s - c) <= 1.4) & (z >= z0) & (z <= z1)
        col[m] = np.array([20., 22., 30.]); return col
    return f


def render(boxes, H, seed=1, shadow=True):
    HS, WS = H * SS, PW * SS
    sx = (np.arange(WS) + .5) / SS; sy = (np.arange(HS) + .5) / SS
    SX, SY = np.meshgrid(sx, sy)
    Hb = H - 32.
    col = np.zeros((HS, WS, 3)); depth = np.full((HS, WS), -1e9); cov = np.zeros((HS, WS), bool)
    a = (SX - 32.) / 32.
    for bi, b in enumerate(boxes):
        sd = seed * 131 + b.seed * 17 + bi
        # mặt trên
        bb = (SY + b.z1 - Hb) / 16.; u = (a + bb) / 2; v = (bb - a) / 2
        faces = [('top', (u >= b.u0) & (u <= b.u1) & (v >= b.v0) & (v <= b.v1), u, v, np.full_like(u, b.z1))]
        v2 = b.u1 - a; z2 = Hb + (b.u1 + v2) * 16 - SY      # mặt +u (bên phải)
        faces.append(('right', (v2 >= b.v0) & (v2 <= b.v1) & (z2 >= b.z0) & (z2 <= b.z1), np.full_like(v2, b.u1), v2, z2))
        u3 = b.v1 + a; z3 = Hb + (u3 + b.v1) * 16 - SY      # mặt +v (bên trái)
        faces.append(('left', (u3 >= b.u0) & (u3 <= b.u1) & (z3 >= b.z0) & (z3 <= b.z1), u3, np.full_like(u3, b.v1), z3))
        for name, m, fu, fv, fz in faces:
            d = fu + fv + fz / 16.
            m = m & (d > depth + 1e-6)
            if not m.any(): continue
            uu, vv, zz = fu[m], fv[m], fz[m]
            if name == 'top':
                c = stone_top(uu, vv, sd, b.moss) if b.kind != 'roof' else roof_top(uu, vv, sd)
                s_coord = uu * 64.
            else:
                s_coord = (vv if name == 'right' else uu) * 64.
                c = stone_side(s_coord, zz, sd + (3 if name == 'right' else 0), b.moss) if b.kind != 'roof' else roof_side(s_coord, zz, sd)
            light = LIGHT[name]
            c = c * light * (.82 + .18 * np.clip(zz / 30., 0, 1))[:, None]
            if name in b.fx: c = b.fx[name](c, s_coord, zz, light)
            col[m] = np.clip(c, 0, 255); depth[m] = d[m]; cov |= m
    # viền mực nhẹ ở biên hình
    er = np.array(Image.fromarray((cov * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 127
    col[cov & ~er] *= .66
    out = np.zeros((HS, WS, 4)); out[..., :3] = col; out[..., 3] = cov * 255
    if shadow:   # bóng tiếp xúc dưới chân tường (liền mạch giữa các ô vì chỉ phụ thuộc hình chân tường)
        bb = (SY - Hb) / 16.; gu = (a + bb) / 2; gv = (bb - a) / 2
        g = np.zeros((HS, WS), bool)
        for b in boxes:
            if b.z0 > 0: continue
            e = .10
            g |= (gu >= b.u0 - e + .05) & (gu <= b.u1 + e + .05) & (gv >= b.v0 - e + .05) & (gv <= b.v1 + e + .05)
        g &= (gu >= 0) & (gu <= 1) & (gv >= 0) & (gv <= 1) & ~cov
        bl = np.array(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6 * SS))) / 255.
        sh = (bl * .36 * (~cov))
        out[~cov, :3] = np.array([18., 20., 28.]); out[..., 3] = np.where(cov, 255, sh * 255)
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA').convert('RGBa').resize((PW, H), Image.LANCZOS).convert('RGBA')
    return im


def wall_piece(mask, seed, dmg):
    straight = mask in (5, 10)
    pt = T if straight else T + .04
    pz = WH if straight else WH + 5
    moss = 1.0 + dmg * 1.1
    B = [Box(.5 - pt, .5 + pt, .5 - pt, .5 + pt, 0, pz, moss=moss)]
    if mask & 1: B.append(Box(.5 - T, .5 + T, 0, .5, 0, WH, moss=moss))
    if mask & 2: B.append(Box(.5, 1, .5 - T, .5 + T, 0, WH, moss=moss))
    if mask & 4: B.append(Box(.5 - T, .5 + T, .5, 1, 0, WH, moss=moss))
    if mask & 8: B.append(Box(0, .5, .5 - T, .5 + T, 0, WH, moss=moss))
    mer = []
    if mask & 1: mer.append(Box(.5 - T, .5 + T, .25 - .11, .25 + .11, WH, WH + MH, moss=moss))
    if mask & 2: mer.append(Box(.75 - .11, .75 + .11, .5 - T, .5 + T, WH, WH + MH, moss=moss))
    if mask & 4: mer.append(Box(.5 - T, .5 + T, .75 - .11, .75 + .11, WH, WH + MH, moss=moss))
    if mask & 8: mer.append(Box(.25 - .11, .25 + .11, .5 - T, .5 + T, WH, WH + MH, moss=moss))
    if dmg and mer and h2(mask, seed, 5) > .35:
        mer.pop(int(h2(mask, seed, 9) * len(mer)) % len(mer))
    B += mer
    if not straight:
        B.append(Box(.5 - pt - .03, .5 + pt + .03, .5 - pt - .03, .5 + pt + .03, pz, pz + 3, moss=moss))
    return render(B, 96, seed)


def gate_piece(axis, seed=7):
    G = WH + 12
    if axis == 'x':   # tường chạy theo u; mặt thấy được là +v (trái)
        B = [Box(0, .22, .5 - T, .5 + T, 0, WH), Box(.78, 1, .5 - T, .5 + T, 0, WH),
             Box(.18, .82, .5 - .33, .5 + .33, 0, G, fx={'left': arch_fx(32., 11., 19.)}),
             Box(.12, .88, .5 - .40, .5 + .40, G, G + 5, 'roof'), Box(.22, .78, .5 - .30, .5 + .30, G + 5, G + 11, 'roof'),
             Box(.32, .68, .5 - .18, .5 + .18, G + 11, G + 16, 'roof')]
    else:             # tường chạy theo v; mặt thấy được là +u (phải)
        B = [Box(.5 - T, .5 + T, 0, .22, 0, WH), Box(.5 - T, .5 + T, .78, 1, 0, WH),
             Box(.5 - .33, .5 + .33, .18, .82, 0, G, fx={'right': arch_fx(32., 11., 19.)}),
             Box(.5 - .40, .5 + .40, .12, .88, G, G + 5, 'roof'), Box(.5 - .30, .5 + .30, .22, .78, G + 5, G + 11, 'roof'),
             Box(.5 - .18, .5 + .18, .32, .68, G + 11, G + 16, 'roof')]
    return render(B, 112, seed)


def tower_piece(seed=11):
    TZ = 70.
    sl = slit_fx([20., 44.], 36., 52.)
    B = [Box(0, 1, 0, 1, 0, 6), Box(.06, .94, .06, .94, 6, TZ, fx={'left': sl, 'right': sl})]
    for c in (.2, .5, .8):
        B += [Box(c - .08, c + .08, .06, .16, TZ, TZ + MH), Box(c - .08, c + .08, .84, .94, TZ, TZ + MH)]
    for c in (.35, .65):
        B += [Box(.06, .16, c - .08, c + .08, TZ, TZ + MH), Box(.84, .94, c - .08, c + .08, TZ, TZ + MH)]
    B += [Box(.28, .72, .28, .72, TZ, TZ + 4, 'roof'), Box(.36, .64, .36, .64, TZ + 4, TZ + 10, 'roof'), Box(.45, .55, .45, .55, TZ + 10, TZ + 18, 'roof')]
    return render(B, 128, seed)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else 'assets/worldmap/wall'
    os.makedirs(out, exist_ok=True)
    for m in range(16):
        wall_piece(m, 1, 0).save(os.path.join(out, 'w_%02d.png' % m), optimize=True)
        wall_piece(m, 2, 1).save(os.path.join(out, 'w_%02d_b.png' % m), optimize=True)
    gate_piece('x').save(os.path.join(out, 'd_gate_x.png'), optimize=True)
    gate_piece('y').save(os.path.join(out, 'd_gate_y.png'), optimize=True)
    tower_piece().save(os.path.join(out, 'd_tower.png'), optimize=True)
    print('đã ghi %d file vào %s' % (len(os.listdir(out)), out))


if __name__ == '__main__':
    main()
