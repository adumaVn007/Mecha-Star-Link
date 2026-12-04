#!/usr/bin/env python3
"""Làm ảnh vách đá lặp liền mạch (512x384) từ ảnh AI/Gemini.

    python3 tools/make_cliff.py vao.png ra.png [--crop L,T,R,B] [--x0 0] [--overlap 0.25] [--size 512x384]

Việc script làm (thay cho Offset + vá đường nối trong Photoshop):
  1. (tuỳ chọn) --crop: cắt bỏ phần thừa (viền bo, nút bấm, chữ) nếu ảnh là ảnh chụp màn hình.
  2. Lấy 1 cửa sổ tỉ lệ 4:3 trong dải ảnh (bắt đầu tại --x0), dài thêm 1 đoạn gối --overlap.
  3. Trộn mép phải vào mép trái bằng smoothstep -> hai mép khớp nhau, lặp ngang không lộ đường nối.
  4. Đổi về --size (mặc định 512x384) và lưu PNG.
  5. Lưu thêm <ra>_preview.png: ảnh lặp 3 lần cạnh nhau để mày kiểm tra bằng mắt.

Ảnh vào càng to càng nét: hãy bấm nút TẢI XUỐNG (download) của Gemini để lấy ảnh gốc, đừng chụp màn hình.
Sau đó đặt kết quả vào assets/worldmap/kit/c_vach_da.png (editor tự nhận, không cần kéo-thả),
hoặc thả vào slot "Vách đá" trong Content Browser rồi Ctrl+S.
Cần: pip install pillow numpy
"""
import argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--crop', default=''); ap.add_argument('--x0', type=int, default=0)
ap.add_argument('--overlap', type=float, default=0.25); ap.add_argument('--size', default='512x384')
a = ap.parse_args()
TW, TH = [int(v) for v in a.size.lower().split('x')]
im = Image.open(a.src).convert('RGB')
if a.crop:
    l, t, r, b = [int(v) for v in a.crop.split(',')]; im = im.crop((l, t, r, b))
W, H = im.size
L = round(H * TW / TH)                       # độ dài 1 viên gạch (đúng tỉ lệ ra, không méo)
ov = round(L * a.overlap)
x0 = max(0, min(a.x0, W - 1))
if x0 + L + ov > W:                          # không đủ chỗ: lùi cửa sổ, rồi co đoạn gối
    x0 = max(0, W - L - ov)
if x0 + L + ov > W:
    ov = max(0, W - x0 - L)
if x0 + L > W:                               # ảnh hẹp hơn 4:3: dùng toàn bộ bề ngang (sẽ bị giãn nhẹ khi đổi cỡ)
    L = W - x0; ov = 0
S = np.asarray(im.crop((x0, 0, x0 + L + ov, H))).astype(float)
out = S[:, :L].copy()
if ov > 4:
    t = np.linspace(1, 0, ov)[None, :, None]; t = t * t * (3 - 2 * t)      # 1 = hoàn toàn là đoạn nối tiếp phía sau mép phải
    out[:, :ov] = S[:, :ov] * (1 - t) + S[:, L:L + ov] * t
res = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((TW, TH), Image.LANCZOS)
res.save(a.dst, optimize=True)
pv = Image.new('RGB', (TW * 3, TH)); [pv.paste(res, (i * TW, 0)) for i in range(3)]
pp = a.dst.rsplit('.', 1)[0] + '_preview.png'; pv.save(pp)
e = float(np.abs(np.asarray(res).astype(int)[:, 0] - np.asarray(res).astype(int)[:, -1]).mean())
print('ok %s -> %s (%dx%d), cửa sổ x=%d, dài=%d, gối=%d, lệch mép=%.1f' % (a.src, a.dst, TW, TH, x0, L, ov, e))
print('xem thử:', pp)
