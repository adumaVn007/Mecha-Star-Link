#!/usr/bin/env python3
"""Cắt ảnh mây (lưới 4x5) và ảnh đàn chim (11 khung hoạt hình) của Gemini thành atlas cho hiệu ứng khí quyển.

    python3 tools/make_fx_atlas.py may.png chim.png assets/worldmap/fx

Ra:
    assets/worldmap/fx/clouds.webp   atlas 20 đám mây (nền hồng gỡ trộn -> trong suốt thật, không ám tím)
    assets/worldmap/fx/birds.webp    atlas 11 khung bay của đàn chim (cùng khung hình, dùng làm flipbook)
    assets/worldmap/fx/atlas.js      toạ độ từng ô (nạp bằng thẻ <script>, chạy được cả khi mở file://)
Ảnh chim có khung viền + số thứ tự: script chỉ lấy phần bên trong khung (bỏ viền và số).
Cần: pip install pillow numpy opencv-python-headless
"""
import sys, os, json
import numpy as np, cv2
from PIL import Image

KEY = np.array([255., 0., 255.], np.float32)


def unmix(rgb):
    """gỡ nền hồng #FF00FF khỏi vùng bán trong suốt (mây/khói trung tính): pixel = F*(1-c) + key*c"""
    px = rgb.astype(np.float32)
    m = np.minimum(px[..., 0], px[..., 2]) - px[..., 1]
    c = np.where(m > 8, np.clip(m / 255.0, 0, 0.995), 0.0)
    alpha = np.clip(((1 - c) - 0.04) / 0.92, 0, 1)
    F = np.where(c[..., None] > 0, (px - KEY * c[..., None]) / np.maximum(1 - c[..., None], 0.02), px)
    ex = np.maximum(0, np.minimum(F[..., 0:1], F[..., 2:3]) - F[..., 1:2]) * (alpha[..., None] < 0.98)   # tím còn sót ở rìa
    F = F - np.concatenate([ex, np.zeros_like(ex), ex], -1) * .95
    return np.dstack([np.clip(F, 0, 255), alpha * 255]).astype(np.uint8)


def trim(rgba, pad=2):
    ys, xs = np.where(rgba[..., 3] > 6)
    if len(ys) == 0: return rgba
    y0, y1, x0, x1 = max(0, ys.min() - pad), min(rgba.shape[0], ys.max() + 1 + pad), max(0, xs.min() - pad), min(rgba.shape[1], xs.max() + 1 + pad)
    return rgba[y0:y1, x0:x1]


def strip_star(rgba):
    """xoá dấu sao Gemini ở góc dưới-phải"""
    A = rgba[..., 3]; n, lab, st, _ = cv2.connectedComponentsWithStats((A > 40).astype(np.uint8), connectivity=8)
    H, W = A.shape
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if x + w / 2 > 0.82 * W and y + h / 2 > 0.82 * H and w < 0.05 * W and h < 0.05 * H: A[lab == i] = 0
    return rgba


def scale(rgba, f):
    pm = np.dstack([rgba[..., :3].astype(np.float32) * rgba[..., 3:4] / 255.0, rgba[..., 3:4].astype(np.float32)])
    pm = cv2.resize(pm, (max(1, int(round(rgba.shape[1] * f))), max(1, int(round(rgba.shape[0] * f)))), interpolation=cv2.INTER_AREA)
    a = np.clip(pm[..., 3:4], 0, 255); rgb = np.where(a > 1, pm[..., :3] * 255.0 / np.maximum(a, 1), 0)
    return np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8)


def pack(imgs, width):
    """xếp kệ (shelf packing) -> (atlas RGBA, [[x,y,w,h],...])"""
    x = y = rowh = 0; rects = []
    for im in imgs:
        h, w = im.shape[:2]
        if x + w + 2 > width: x = 0; y += rowh + 2; rowh = 0
        rects.append([x, y, w, h]); x += w + 2; rowh = max(rowh, h)
    H = y + rowh + 2; atlas = np.zeros((H, width, 4), np.uint8)
    for im, (rx, ry, w, h) in zip(imgs, rects): atlas[ry:ry + h, rx:rx + w] = im
    return atlas, rects


def save(arr, path, q=88):
    Image.fromarray(arr, 'RGBA').save(path, 'WEBP', quality=q, method=6, alpha_quality=95)


def main():
    cloud_src, bird_src, out = sys.argv[1], sys.argv[2], sys.argv[3]; os.makedirs(out, exist_ok=True)
    # ---- mây: lưới 4 cột x 5 hàng
    im = np.asarray(Image.open(cloud_src).convert('RGB')); H, W = im.shape[:2]
    rgba = strip_star(unmix(im)); cl = []
    for r in range(5):
        for c in range(4):
            cell = rgba[r * H // 5:(r + 1) * H // 5, c * W // 4:(c + 1) * W // 4]
            t = trim(cell); f = min(1.0, 400.0 / t.shape[1]); cl.append(scale(t, f) if f < 1 else t)
    atlas, cr = pack(cl, 2048); save(atlas, os.path.join(out, 'clouds.webp'))
    print('mây: %d ảnh, atlas %dx%d' % (len(cl), atlas.shape[1], atlas.shape[0]))
    # ---- chim: tự dò khung viền (đường sáng mảnh) rồi lấy phần trong khung, dưới dòng số thứ tự
    bim = np.asarray(Image.open(bird_src).convert('RGB')); BH, BW = bim.shape[:2]
    ib = bim.astype(int); line = (ib[..., 0] > 200) & (ib[..., 2] > 200) & (ib[..., 1] > 70)
    def groups(v, thr):
        g = []
        for i in np.where(v > thr)[0]:
            if g and i - g[-1][-1] <= 2: g[-1].append(i)
            else: g.append([i])
        return [(q[0], q[-1]) for q in g]
    cl_ = groups(line.sum(0), BH * 0.16); rl_ = groups(line.sum(1), BW * 0.09)
    xp = [(cl_[i][1], cl_[i + 1][0]) for i in range(0, len(cl_) - 1, 2)]; yp = [(rl_[i][1], rl_[i + 1][0]) for i in range(0, len(rl_) - 1, 2)]
    fr = []
    for i in range(11):
        r, c = divmod(i, len(xp)); (xa, xb), (ya, yb) = xp[c], yp[r]
        fr.append(unmix(bim[ya + int(0.17 * (yb - ya)):yb - 6, xa + 6:xb - 6]))
    ys = [np.where(f[..., 3] > 6)[0] for f in fr]; xs = [np.where(f[..., 3] > 6)[1] for f in fr]
    y0_, y1_ = min(a.min() for a in ys) - 3, max(a.max() for a in ys) + 4; x0_, x1_ = min(a.min() for a in xs) - 3, max(a.max() for a in xs) + 4
    fr = [f[max(0, y0_):y1_, max(0, x0_):x1_] for f in fr]               # cùng 1 khung cho mọi frame => flipbook không giật
    f_ = min(1.0, 320.0 / fr[0].shape[1]); fr = [scale(f, f_) if f_ < 1 else f for f in fr]
    fh, fw = fr[0].shape[:2]; cols = 6; rows = 2; ba = np.zeros((rows * fh, cols * fw, 4), np.uint8); brects = []
    for i, f in enumerate(fr):
        r, c = divmod(i, cols); ba[r * fh:(r + 1) * fh, c * fw:(c + 1) * fw] = f; brects.append([c * fw, r * fh, fw, fh])
    save(ba, os.path.join(out, 'birds.webp'))
    print('chim: %d khung %dx%d, atlas %dx%d' % (len(fr), fw, fh, ba.shape[1], ba.shape[0]))
    js = ('/* sinh bởi tools/make_fx_atlas.py — đừng sửa tay */\n(function (g) { g.WMR = g.WMR || {}; g.WMR.FX_ATLAS = %s; })(typeof window != \'undefined\' ? window : globalThis);\n'
          % json.dumps({'clouds': {'src': 'assets/worldmap/fx/clouds.webp', 'rects': cr},
                        'birds': {'src': 'assets/worldmap/fx/birds.webp', 'frames': brects, 'fw': fw, 'fh': fh}}, separators=(',', ':')))
    open(os.path.join(out, 'atlas.js'), 'w', encoding='utf8').write(js)
    for f in ('clouds.webp', 'birds.webp', 'atlas.js'): print(' ', f, os.path.getsize(os.path.join(out, f)) // 1024, 'KB')


main()
