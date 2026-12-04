#!/usr/bin/env python3
"""Sinh bộ biến thể núi lớn từ MỘT ảnh núi (đã qua prep_sprite.py) để ghép thành dãy núi trông tự nhiên.

    python3 tools/prep_sprite.py anh_goc.png /tmp/nui.png --width 640 --fade 0.04
    python3 tools/prep_sprite.py anh_tuyet.png /tmp/tuyet.png --width 640 --fade 0.04
    python3 tools/prep_sprite.py anh_lua.png /tmp/lua.png --width 640 --fade 0.07
    python3 tools/make_mount_variants.py assets/worldmap/kit --green /tmp/nui.png --snow /tmp/tuyet.png --fire /tmp/lua.png

Ra webp (mỗi tông x 4 dáng):
    d_mount_1..4        tông gốc (rêu + đá xanh xám)                 [từ --green]
    d_mount_warm_1..4   núi đá đỏ (đất nung / sa thạch, rêu khô)      [suy ra từ --green bằng bảng màu]
    d_mount_snow_1..4   núi tuyết                                    [từ --snow; nếu bỏ qua thì suy ra từ --green]
    d_mount_fire_1..4   núi lửa                                      [từ --fire; bỏ qua thì không sinh]
Dáng: 1 = nguyên bản · 2 = cao + nghiêng trái · 3 = vừa + nghiêng phải · 4 = thấp (đồi đá).
Cách tạo dáng: chỉ co/giãn + nghiêng PHẦN THÂN phía trên đường chân (hai đỉnh trái/phải của hình thoi),
phần nền hình thoi bên dưới giữ nguyên, nên mọi biến thể có CÙNG chân (Cỡ 3, Dịch dọc 40) và đáy ảnh vẫn trùng đỉnh dưới hình thoi.
Engine chọn ngẫu nhiên 1 trong 4 dáng theo toạ độ ô (và lệch cỡ ±12%) => dãy núi không lặp.
Cần: pip install pillow numpy opencv-python-headless scipy
"""
import sys, os
import numpy as np, cv2
from PIL import Image
from scipy.ndimage import gaussian_filter

SHAPES = [(1.00, 0.00), (1.30, -0.07), (0.82, 0.09), (0.55, -0.05)]   # (hệ số cao, độ nghiêng đỉnh theo tỉ lệ bề rộng)
Q = 88                                                                  # chất lượng webp


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def warp(rgba, vs, lean):
    """co/giãn + nghiêng phần thân phía trên đường chân; giữ nguyên phần nền hình thoi bên dưới."""
    H, W = rgba.shape[:2]
    yb = H - 1 - W / 4.0                      # hàng của 2 đỉnh trái/phải hình thoi
    Hb = yb; Hb2 = Hb * vs
    H2 = int(round(Hb2 + W / 4.0 + 1))
    yy, xx = np.mgrid[0:H2, 0:W].astype(np.float32)
    h2 = Hb2 - yy                              # độ cao trên đường chân (ảnh ra)
    above = h2 > 0
    sy = np.where(above, yb - h2 / vs, yb + (yy - Hb2))
    sh = np.where(above, (np.maximum(h2, 0) / max(Hb2, 1)) ** 1.35 * lean * W, 0)
    sx = xx - sh
    pm = rgba.astype(np.float32).copy(); pm[..., :3] *= pm[..., 3:4] / 255.0       # premultiplied
    out = cv2.remap(pm, sx, sy.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    a = np.clip(out[..., 3:4], 0, 255)
    rgb = np.where(a > 1, out[..., :3] * 255.0 / np.maximum(a, 1), 0)
    return np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8)


def lum(rgb):
    return (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]) / 255.0


def snow(rgba, seed):
    H, W = rgba.shape[:2]; rgb = rgba[..., :3].astype(np.float32); L = lum(rgb)
    yb = H - 1 - W / 4.0; hn = np.clip((yb - np.mgrid[0:H, 0:W][0]) / max(yb, 1), 0, 1)          # 0 chân .. 1 đỉnh
    rng = np.random.RandomState(seed); n = gaussian_filter(rng.randn(H, W), 6); n = n / (np.abs(n).max() + 1e-6)
    Ln = np.clip((L - 0.20) / 0.55, 0, 1)
    w = smooth(0.34, 0.66, hn + n * 0.10) * smooth(0.20, 0.55, Ln + n * 0.08)                      # tuyết trên cao + mặt sáng
    w += 0.35 * smooth(0.55, 0.85, Ln) * smooth(0.10, 0.40, hn)                                      # lốm đốm tuyết thấp hơn
    w = np.clip(w, 0, 1) * 0.92
    shade = np.clip(0.55 + 0.6 * L, 0, 1)[..., None]
    sc = (1 - shade) * np.array([176, 192, 214]) + shade * np.array([248, 250, 253])
    out = rgb * (1 - w[..., None]) + sc * w[..., None]
    return np.dstack([out, rgba[..., 3]]).clip(0, 255).astype(np.uint8)


def warm(rgba):
    rgb = rgba[..., :3].astype(np.float32); L = lum(rgb)
    lo, hi = np.percentile(L[rgba[..., 3] > 128], [2, 98]); Ln = np.clip((L - lo) / max(hi - lo, 1e-3), 0, 1)
    stops = np.array([[0.00, 38, 28, 32], [0.30, 98, 66, 54], [0.58, 166, 118, 86], [0.82, 214, 176, 132], [1.00, 244, 224, 190]], np.float32)
    g = np.stack([np.interp(Ln, stops[:, 0], stops[:, c]) for c in (1, 2, 3)], -1)
    out = g * 0.80 + rgb * 0.20
    greenish = ((rgb[..., 1] > rgb[..., 0] + 6) & (rgb[..., 1] > rgb[..., 2] + 6)).astype(np.float32)[..., None]   # rêu xanh -> bụi khô
    dry = np.array([138, 122, 78], np.float32) * (0.55 + 0.7 * Ln[..., None])
    out = out * (1 - greenish * 0.8) + dry * greenish * 0.8
    return np.dstack([out, rgba[..., 3]]).clip(0, 255).astype(np.uint8)


def save(arr, path):
    Image.fromarray(arr, 'RGBA').save(path, 'WEBP', quality=Q, method=6, alpha_quality=95)


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('outdir'); ap.add_argument('--green', required=True, help='ảnh núi gốc (đã prep_sprite)')
    ap.add_argument('--snow', default=''); ap.add_argument('--fire', default='')
    a = ap.parse_args(); os.makedirs(a.outdir, exist_ok=True)
    ld = lambda f: np.asarray(Image.open(f).convert('RGBA'))
    green = ld(a.green); snow_base = ld(a.snow) if a.snow else None; fire_base = ld(a.fire) if a.fire else None
    fam = [('d_mount', green, lambda x: x), ('d_mount_warm', green, warm)]
    fam.append(('d_mount_snow', snow_base if snow_base is not None else green, (lambda x: x) if snow_base is not None else None))
    if fire_base is not None: fam.append(('d_mount_fire', fire_base, lambda x: x))
    n = 0
    for i, (vs, lean) in enumerate(SHAPES, 1):
        for name, base, fn in fam:
            s_ = base if (vs == 1.0 and lean == 0) else warp(base, vs, lean)
            out = fn(s_) if fn else snow(s_, i)
            p = os.path.join(a.outdir, '%s_%d.webp' % (name, i)); save(out, p); n += 1
            print('ok', p, '%dx%d' % (s_.shape[1], s_.shape[0]), '%d KB' % (os.path.getsize(p) // 1024))
    print('xong %d ảnh' % n)


main()
