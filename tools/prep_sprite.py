#!/usr/bin/env python3
"""Xử lý ảnh sprite từ Gemini/AI: xoá nền hồng #FF00FF -> trong suốt, cắt sát viền, chuẩn hoá chân hình thoi, đổi cỡ, lưu PNG.

    python3 tools/prep_sprite.py vao.png ra.png [--width 640] [--fade 0.04] [--cells 3] [--iso auto|off] [--slab auto|off] [--info crop.json]

- --width: chiều rộng ảnh ra (px). Chỉ quyết định độ nét, KHÔNG quyết định to/nhỏ trong game
  (to/nhỏ do "Cỡ" trong Content Browser: Cỡ = số ô chiều ngang). Mặc định 640.
- Nền hồng được GỠ TRỘN (unmix) chứ không chỉ cắt ngưỡng: khói/sương/mây bán trong suốt đè lên nền hồng
  sẽ ra màu xám/trắng trong suốt thật, không còn ám tím.
- --iso auto: đo độ dốc cạnh hình thoi của chân núi. Gemini hay vẽ dốc ~0.56-0.60 thay vì 0.5 (2:1) của lưới game;
  nếu dốc hơn 0.52 thì nén phần dưới đường chân lại cho đúng 2:1 (thân núi phía trên giữ nguyên).
- --slab auto: nếu chân núi là "tấm đất dày" (có mặt hông tối ở 2 cạnh dưới) thì cắt bỏ phần mặt hông,
  chỉ giữ mặt trên hình thoi, để chân núi chạm đất sạch.
- --fade: làm mờ dần 2 cạnh dưới của nền hình thoi (tỉ lệ theo chiều rộng, 0 = tắt).
- --cells: số ô chân núi mong muốn (nên lẻ: 3, 5). Chỉ để in ra Cỡ + Dịch dọc khuyên dùng.
Cần: pip install pillow numpy opencv-python-headless
"""
import argparse
import numpy as np
import cv2
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--width', type=int, default=640)
ap.add_argument('--fade', type=float, default=0.0); ap.add_argument('--cells', type=int, default=3)
ap.add_argument('--iso', default='auto'); ap.add_argument('--slab', default='auto')
ap.add_argument('--info', default='')   # ghi JSON {x0,y0,cw,width}: gốc cắt trong ảnh nguồn + bề rộng ảnh ra, để quy đổi toạ độ (vd. cờ) sang ảnh ra
a = ap.parse_args()

px = np.asarray(Image.open(a.src).convert('RGB')).astype(np.float32)
key = np.array([255., 0., 255.], np.float32)

# ---- 1. gỡ trộn nền hồng: pixel = F*(1-c) + key*c, với F gần trung tính (min(R,B) <= G) => c = (min(R,B)-G)/255
m = np.minimum(px[..., 0], px[..., 2]) - px[..., 1]
c = np.where(m > 8, np.clip(m / 255.0, 0, 0.995), 0.0)
alpha = np.clip(((1 - c) - 0.04) / 0.92, 0, 1)
F = np.where(c[..., None] > 0, (px - key * c[..., None]) / np.maximum(1 - c[..., None], 0.02), px)
F = np.clip(F, 0, 255)
# viền sát nền: triệt phần tím/hồng còn sót (min(R,B) > G) nhưng không đụng đất nung/lửa (B < G)
solid = Image.fromarray((alpha > .5).astype(np.uint8) * 255)
k = max(3, int(round(max(F.shape[:2]) * 0.004)) * 2 + 1)
edge = (np.asarray(solid.filter(ImageFilter.MinFilter(k))) == 0)[..., None]
ex = np.maximum(0, np.minimum(F[..., 0:1], F[..., 2:3]) - F[..., 1:2])
F = np.where(edge, F - np.concatenate([ex, np.zeros_like(ex), ex], -1) * .95, F)
alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(np.float32) / 255
# xoá dấu sao Gemini ở góc dưới-phải (thành phần nhỏ, nằm sát góc) để không làm sai bbox / phép đo chân
n_, lab, st_, cen = cv2.connectedComponentsWithStats((alpha > 0.25).astype(np.uint8), connectivity=8)
if n_ > 1:
    big = st_[1:, cv2.CC_STAT_AREA].max(); Hh, Ww = alpha.shape
    for i_ in range(1, n_):
        x_, y_, w_, h_, ar_ = st_[i_]
        if ar_ < 0.01 * big and x_ + w_ / 2 > 0.80 * Ww and y_ + h_ / 2 > 0.80 * Hh:
            alpha[lab == i_] = 0
rgba = np.dstack([np.clip(F, 0, 255), alpha * 255]).astype(np.uint8)

# ---- 2. cắt sát
A = rgba[..., 3]
ys, xs = np.where(A > 8); CROP = (int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1)); rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
H, W = rgba.shape[:2]; A = rgba[..., 3]

# ---- 3. đo hình thoi chân: độ dốc cạnh dưới (trung vị trên 2 nửa), độ dày mặt hông ở 2 đỉnh trái/phải
solidA = A > 128
has = solidA.any(0); ybot = np.where(has, H - 1 - np.argmax(solidA[::-1], 0), -1)
cx = (W - 1) / 2.0; sl = []
for lo_, hi_, sgn in ((0.12, 0.38, 1), (0.62, 0.88, -1)):                  # hồi quy tuyến tính cạnh dưới mỗi nửa (không phụ thuộc đỉnh dưới)
    xs_ = np.arange(int(lo_ * W), int(hi_ * W)); ok_ = ybot[xs_] >= 0
    if ok_.sum() > 10: sl.append(sgn * np.polyfit(xs_[ok_], ybot[xs_][ok_], 1)[0])
s_med = float(np.median(sl)) if sl else 0.5; ratio = s_med / 0.5
def run_up(x):                                   # đoạn đặc liên tục từ đáy cột x đi lên
    if ybot[x] < 0: return 0
    y = ybot[x]; n = 0
    while y >= 0 and solidA[y, x]: n += 1; y -= 1
    return n
th = (run_up(2) + run_up(W - 3)) / 2.0
slab = (a.slab == 'auto' and th > 0.03 * W)
yf = (H - 1 - th) if slab else (H - 1)
hf = s_med * (W / 2.0); yt = yf - hf
print('đo: W=%d H=%d  dốc cạnh=%.3f  mặt hông=%s (dày %.0f px)' % (W, H, s_med, 'CÓ' if slab else 'không', th))

# ---- 4. cắt mặt hông (giữ mặt trên hình thoi)
if slab:
    yy, xx = np.mgrid[0:H, 0:W]; dx = np.abs(xx - (W - 1) / 2.0)
    y_edge = yt + hf * (1 - dx / (W / 2.0))
    cut = (yy > y_edge - 3) & (yy > yt)
    rgba = rgba.copy(); rgba[..., 3] = np.where(cut, 0, rgba[..., 3])
    rgba = rgba[:int(round(yf)) + 2]; H = rgba.shape[0]

# ---- 5. nén phần dưới đường chân cho đúng 2:1
if a.iso == 'auto' and ratio > 1.04:
    kf = 0.5 / s_med; yb = int(round(yt))
    top, low = rgba[:yb], rgba[yb:]
    pm = lambda im: np.dstack([im[..., :3].astype(np.float32) * im[..., 3:4] / 255.0, im[..., 3:4].astype(np.float32)])
    lo = cv2.resize(pm(low), (W, max(1, int(round(low.shape[0] * kf)))), interpolation=cv2.INTER_AREA)
    al = np.clip(lo[..., 3:4], 0, 255); rgb = np.where(al > 1, lo[..., :3] * 255.0 / np.maximum(al, 1), 0)
    low2 = np.dstack([np.clip(rgb, 0, 255), al]).astype(np.uint8)
    rgba = np.vstack([top, low2]); H = rgba.shape[0]
    print('nén phần dưới x%.3f -> dốc 0.500' % kf)

img = Image.fromarray(rgba, 'RGBA')
h = round(H * a.width / W)
img = img.convert('RGBa').resize((a.width, h), Image.LANCZOS).convert('RGBA')

# ---- 6. mờ dần 2 cạnh dưới của hình thoi (đáy ảnh = đỉnh dưới hình thoi, dốc đã chuẩn 0.5)
if a.fade > 0:
    Wn, Hn = img.size; arr = np.asarray(img).astype(np.float32)
    yy, xx = np.mgrid[0:Hn, 0:Wn]; dx = np.abs(xx - (Wn - 1) / 2.0)
    e = (Hn - 1 - yy) - dx / 2.0
    f = max(1.0, a.fade * Wn)
    t = np.clip(e / f, 0, 1); t = t * t * (3 - 2 * t)
    arr[..., 3] *= t
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
img.save(a.dst, optimize=True)
if a.info:
    import json; json.dump({'x0': CROP[0], 'y0': CROP[1], 'cw': CROP[2], 'width': a.width}, open(a.info, 'w'))
k = max(1, a.cells)
print('ok %s -> %s (%dx%d)' % (a.src, a.dst, img.width, img.height))
print('Chân %d ô  ->  Cỡ = %d, Dịch dọc = %d' % (k, k, 16 * k - 8))
