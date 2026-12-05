#!/usr/bin/env python3
"""Sinh bộ deco đầm lầy (placeholder vẽ code, phong cách sơn bột nhẹ) -> assets/worldmap/kit/
   d_reed_1..3 (lau sậy), d_deadtree_1..3 (cây khô rêu), d_mangrove_1..2 (cây đước), d_lily_1..3 (lá sen/hoa).
   Quy ước: chân vật thể (tâm bóng nước) cách đáy ảnh W/4 px để khớp công thức Neo chân (dy = 16*Cỡ - 8).
   Họa sĩ thay bằng ảnh Gemini cùng tên là xong (xem claude/msl-worldmap-art-prompts.md, mục F).
   Dùng: python3 tools/gen_swamp_kit.py [thư_mục_ra=assets/worldmap/kit] [--preview /tmp/swamp_preview.png]"""
import math, random, sys, os
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
SS = 4
def canvas(W, H): return Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
def bez(p0, p1, p2, n=16):
    return [((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0], (1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]) for t in [i/n for i in range(n+1)]]
def ribbon(d, pts, w0, w1, col):
    L, R = [], []
    for i, (x, y) in enumerate(pts):
        a = pts[max(0, i-1)]; b = pts[min(len(pts)-1, i+1)]
        dx, dy = b[0]-a[0], b[1]-a[1]; n = math.hypot(dx, dy) or 1; nx, ny = -dy/n, dx/n
        w = (w0 + (w1-w0)*i/(len(pts)-1)) / 2
        L.append((x+nx*w, y+ny*w)); R.append((x-nx*w, y-ny*w))
    d.polygon(L + R[::-1], fill=col)
def water(im, cx, cy, rw, rh, rnd):
    lay = canvas(im.width//SS, im.height//SS); d = ImageDraw.Draw(lay)
    d.ellipse([(cx-rw)*SS, (cy-rh)*SS, (cx+rw)*SS, (cy+rh)*SS], fill=(26, 46, 44, 190))
    d.ellipse([(cx-rw*.78)*SS, (cy-rh*.78)*SS, (cx+rw*.78)*SS, (cy+rh*.78)*SS], fill=(34, 62, 58, 200))
    lay = lay.filter(ImageFilter.GaussianBlur(2.2*SS)); d = ImageDraw.Draw(lay)
    for k in (.45, .72):
        d.arc([(cx-rw*k)*SS, (cy-rh*k)*SS, (cx+rw*k)*SS, (cy+rh*k)*SS], 200, 330, fill=(150, 190, 178, 110), width=int(1.2*SS))
    im.alpha_composite(lay)
def finish(im, seed):
    W, H = im.width//SS, im.height//SS
    im = im.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.35))
    a = np.asarray(im).astype(np.float32); rng = np.random.RandomState(seed)
    n = rng.rand(H//2+1, W//2+1).astype(np.float32); n = np.asarray(Image.fromarray((n*255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32)/255
    a[..., :3] *= (.93 + .14*n)[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def mix(c1, c2, t): return tuple(int(c1[i]*(1-t)+c2[i]*t) for i in range(3))

def reed(seed):
    W, H = 128, 192; rnd = random.Random(seed); im = canvas(W, H); cx, cy = W/2, H-W/4
    water(im, cx, cy, 44, 15, rnd); d = ImageDraw.Draw(im)
    greens = [(62, 86, 46), (84, 112, 56), (112, 138, 68), (140, 160, 82)]
    for i in range(18):
        bx = cx + rnd.uniform(-26, 26); by = cy + rnd.uniform(-5, 6); ln = rnd.uniform(.5, 1) * (H*.6); lean = rnd.uniform(-30, 30)
        tip = (bx+lean, by-ln); ctl = (bx+lean*.2+rnd.uniform(-6, 6), by-ln*.55)
        col = mix(greens[0], greens[3], min(1, max(0, .5 - lean/70 + rnd.uniform(-.2, .2))))
        ribbon(d, [(p[0]*SS, p[1]*SS) for p in bez((bx, by), ctl, tip)], 3.4*SS, .6*SS, col+(255,))
    for i in range(4):
        bx = cx + rnd.uniform(-18, 18); by = cy; ln = rnd.uniform(.72, .95)*H*.68; lean = rnd.uniform(-14, 14)
        tip = (bx+lean, by-ln); pts = bez((bx, by), (bx+lean*.3, by-ln*.5), tip)
        ribbon(d, [(p[0]*SS, p[1]*SS) for p in pts], 1.8*SS, 1.2*SS, (92, 104, 58, 255))
        ex, ey = pts[-3]; fx, fy = pts[-1]
        d.ellipse([(ex-3.2)*SS, (ey-9)*SS, (ex+3.2)*SS, (ey+5)*SS], fill=(98, 66, 40, 255)); d.ellipse([(ex-2.2)*SS, (ey-8)*SS, (ex+.4)*SS, (ey+1)*SS], fill=(142, 100, 62, 255))
        ribbon(d, [(ex*SS, (ey-8)*SS), (fx*SS, (fy-6)*SS)], 1.3*SS, .4*SS, (84, 74, 46, 255))
    return finish(im, seed)

def deadtree(seed):
    W, H = 192, 320; rnd = random.Random(seed); im = canvas(W, H); cx, cy = W/2, H-W/4
    water(im, cx, cy, 56, 19, rnd); d = ImageDraw.Draw(im); tips = []
    dark, light = (66, 56, 48), (126, 112, 94)
    def branch(x, y, ang, ln, w, depth):
        ex, ey = x+math.sin(ang)*ln, y-math.cos(ang)*ln; mx, my = (x+ex)/2+rnd.uniform(-5, 5)*(depth+1)/2, (y+ey)/2
        pts = bez((x, y), (mx, my), (ex, ey), 10); P = [(p[0]*SS, p[1]*SS) for p in pts]
        ribbon(d, P, w*SS, max(.8, w*.55)*SS, dark+(255,))
        ribbon(d, [(p[0]-w*.18*SS, p[1]) for p in P], w*.34*SS, max(.5, w*.2)*SS, light+(255,))
        if depth >= 3 or ln < 16: tips.append((ex, ey)); return
        n = 2 if depth > 0 else 3
        for k in range(n):
            branch(ex, ey, ang + rnd.uniform(-.8, .8) + (k-(n-1)/2)*.35, ln*rnd.uniform(.6, .78), w*.62, depth+1)
        if rnd.random() < .5: tips.append((ex, ey))
    for k in (-1, 0, 1):   # rễ chân
        ribbon(d, [(p[0]*SS, p[1]*SS) for p in bez((cx+k*4, cy-34), (cx+k*13, cy-12), (cx+k*26, cy+2))], 9*SS, 3*SS, dark+(255,))
    branch(cx, cy-4, rnd.uniform(-.08, .08), 82, 15, 0)
    for (ex, ey) in tips:   # rêu rủ
        for k in range(rnd.randint(1, 3)):
            sx = ex+rnd.uniform(-8, 8); sy = ey+rnd.uniform(-2, 8); ln = rnd.uniform(14, 36); pts = [(sx+math.sin(i*.6+k)*2.2, sy+ln*i/8) for i in range(9)]
            ribbon(d, [(p[0]*SS, p[1]*SS) for p in pts], 2.2*SS, .5*SS, (150, 164, 128, 215))
    return finish(im, seed)

def mangrove(seed):
    W, H = 256, 256; rnd = random.Random(seed); im = canvas(W, H); cx, cy = W/2, H-W/4
    water(im, cx, cy, 82, 28, rnd); d = ImageDraw.Draw(im); root, rl = (78, 58, 42), (132, 98, 70)
    for k in range(9):
        gx = cx + (k-4)*rnd.uniform(11, 15); top = (cx+rnd.uniform(-10, 10), cy-70)
        P = [(p[0]*SS, p[1]*SS) for p in bez(top, ((top[0]+gx)/2+(gx-cx)*.35, cy-60), (gx, cy+rnd.uniform(-4, 6)))]
        ribbon(d, P, 6*SS, 2.4*SS, root+(255,)); ribbon(d, [(p[0]-1.4*SS, p[1]) for p in P], 2.2*SS, 1*SS, rl+(255,))
    ribbon(d, [(p[0]*SS, p[1]*SS) for p in bez((cx, cy-62), (cx+rnd.uniform(-8, 8), cy-92), (cx+rnd.uniform(-6, 6), cy-120))], 18*SS, 12*SS, (70, 54, 40, 255))
    blobs = [(cx+rnd.uniform(-58, 58), cy-132+rnd.uniform(-28, 26), rnd.uniform(24, 40)) for _ in range(15)]
    blobs.sort(key=lambda b: b[1])
    for (x, y, r) in blobs:
        d.ellipse([(x-r)*SS, (y-r*.82)*SS, (x+r)*SS, (y+r*.82)*SS], fill=(40, 76, 54, 255))
    for (x, y, r) in blobs:
        d.ellipse([(x-r*.82)*SS, (y-r*.72-r*.12)*SS, (x+r*.55)*SS, (y+r*.3)*SS], fill=(62, 104, 66, 255))
        d.ellipse([(x-r*.7)*SS, (y-r*.7)*SS, (x+r*.05)*SS, (y-r*.1)*SS], fill=(108, 148, 82, 255))
    for k in range(7):
        x = cx+rnd.uniform(-52, 52); y = cy-112+rnd.uniform(0, 26); ln = rnd.uniform(26, 52)
        ribbon(d, [(x*SS, y*SS), ((x+rnd.uniform(-3, 3))*SS, (y+ln)*SS)], 1.6*SS, .6*SS, (88, 70, 48, 230))
    return finish(im, seed)

def lily(seed):
    W, H = 128, 96; rnd = random.Random(seed); im = canvas(W, H); cx, cy = W/2, H-W/4
    water(im, cx, cy, 52, 17, rnd); d = ImageDraw.Draw(im)
    pads = sorted([(cx+rnd.uniform(-38, 38), cy+rnd.uniform(-9, 9), rnd.uniform(13, 21)) for _ in range(8)], key=lambda p: p[1])
    for (x, y, r) in pads:
        ry = r*.5; d.ellipse([(x-r)*SS, (y-ry)*SS, (x+r)*SS, (y+ry)*SS], fill=(52, 92, 54, 255))
        d.ellipse([(x-r*.9)*SS, (y-ry*.95)*SS, (x+r*.78)*SS, (y+ry*.7)*SS], fill=(88, 134, 72, 255))
        a = rnd.uniform(0, 6.28); d.polygon([(x*SS, y*SS), ((x+math.cos(a-.2)*r*1.2)*SS, (y+math.sin(a-.2)*ry*1.2)*SS), ((x+math.cos(a+.2)*r*1.2)*SS, (y+math.sin(a+.2)*ry*1.2)*SS)], fill=(30, 54, 50, 235))
        d.arc([(x-r*.9)*SS, (y-ry*.95)*SS, (x+r*.78)*SS, (y+ry*.7)*SS], 190, 300, fill=(150, 186, 108, 255), width=int(1.3*SS))
    for (fx, fy) in [(cx+rnd.uniform(-26, 0), cy-4), (cx+rnd.uniform(4, 28), cy-1)][:rnd.randint(1, 2)]:
        for k in range(8):
            a = -3.14 + k*.45 + .05; px, py = fx+math.cos(a)*10, fy-3+math.sin(a)*8-6
            d.polygon([(fx*SS, (fy-3)*SS), ((px-3)*SS, (py+2)*SS), (px*SS, (py-5)*SS), ((px+3)*SS, (py+2)*SS)], fill=(230, 146, 168, 255))
            d.polygon([((px-1.4)*SS, (py)*SS), (px*SS, (py-5)*SS), ((px+1.4)*SS, (py)*SS)], fill=(252, 214, 222, 255))
        d.ellipse([(fx-2.4)*SS, (fy-8)*SS, (fx+2.4)*SS, (fy-3.5)*SS], fill=(240, 196, 70, 255))
    return finish(im, seed)

KIT = [('d_reed', reed, 3), ('d_deadtree', deadtree, 3), ('d_mangrove', mangrove, 2), ('d_lily', lily, 3)]
if __name__ == '__main__':
    out = 'assets/worldmap/kit'; prev = None; a = sys.argv[1:]
    if '--preview' in a: i = a.index('--preview'); prev = a[i+1]; del a[i:i+2]
    if a: out = a[0]
    os.makedirs(out, exist_ok=True); sheet = []
    for key, fn, n in KIT:
        for i in range(1, n+1):
            im = fn(i*101+len(key)); im.save(os.path.join(out, '%s_%d.webp' % (key, i)), quality=88, method=6); sheet.append(im)
    if prev:
        W = sum(im.width for im in sheet)+10*len(sheet); H = max(im.height for im in sheet)
        bg = Image.new('RGBA', (W, H), (74, 96, 76, 255)); x = 0
        for im in sheet: bg.alpha_composite(im, (x, H-im.height)); x += im.width+10
        bg.convert('RGB').save(prev)
    print('xong', sum(n for _, _, n in KIT), 'ảnh ->', out)
