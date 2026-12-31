#!/usr/bin/env python3
"""Tạo bản icon skill nhỏ 128×128 cho danh sách, túi đồ, ô khảm (ảnh gốc 256×256 chỉ dùng ở bảng chi tiết, Luyện Kỹ Đài và trong trận).

    python3 tools/make_skill_thumbs.py           tạo bản nhỏ còn thiếu hoặc cũ hơn ảnh gốc
    python3 tools/make_skill_thumbs.py --all     tạo lại tất cả

Vào:  assets/skills/<ID>.webp
Ra:   assets/skills/s/<ID>.webp   (~5 KB, bản gốc 5–70 KB)
Quên chạy sau khi thêm icon cũng không sao: thiếu bản nhỏ thì game tự dùng ảnh gốc.
Cần: pip install pillow
"""
import glob, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'skills')
OUT = os.path.join(ROOT, 's')
os.makedirs(OUT, exist_ok=True)
n = a = b = 0
for src in sorted(glob.glob(os.path.join(ROOT, '*.webp'))):
    dst = os.path.join(OUT, os.path.basename(src))
    if '--all' in sys.argv or not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
        Image.open(src).convert('RGB').resize((128, 128), Image.LANCZOS).save(dst, 'WEBP', quality=86, method=6)
        n += 1
    a += os.path.getsize(src); b += os.path.getsize(dst)
print(f'Tạo {n} ảnh nhỏ. Tổng: gốc {a // 1024} KB → nhỏ {b // 1024} KB')
