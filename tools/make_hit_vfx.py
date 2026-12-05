#!/usr/bin/env python3
"""make_hit_vfx.py — chuẩn hoá VFX va chạm do AI vẽ thành spritesheet theo docs/ANIMATION-VFX-STANDARD.md

Đầu vào: 1 ảnh PNG/WebP chứa các frame hiệu ứng TRẮNG trên nền ĐEN (hoặc nền trong suốt).
Đầu ra (cùng thư mục --out):
  <name>.png        mask trắng RGBA (alpha = độ sáng), dải ngang N frame, dùng trong game để nhuộm màu
  <name>_cyan.png   bản xem trước đã nhuộm màu + glow (đổi màu bằng --tint)
  in ra JSON gợi ý để chép vào database/vfx.json

Ví dụ:
  python3 tools/make_hit_vfx.py raw_slash.png --name hit_slash --cols 3 --rows 2 --frames 5
  python3 tools/make_hit_vfx.py raw_pierce.png --name hit_pierce --cols 6 --drop-last
  python3 tools/make_hit_vfx.py raw.gif --name hit_energy --cols 6 --gif-tiles 2x2   # GIF bị tool xuất cắt thành 4 ô

Cần: pip install pillow numpy
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageFilter


def load_alpha(path, gif_tiles=None):
    im = Image.open(path)
    if gif_tiles:  # GIF mà mỗi frame là 1 ô của sheet gốc (lỗi hay gặp khi AI xuất GIF)
        c, r = map(int, gif_tiles.lower().split("x"))
        tiles = []
        for i in range(c * r):
            im.seek(i); tiles.append(im.convert("RGBA"))
        w, h = tiles[0].size
        full = Image.new("RGBA", (w * c, h * r))
        for i, t in enumerate(tiles):
            full.alpha_composite(t, ((i % c) * w, (i // c) * h))
        im = full
    im = im.convert("RGBA")
    a = np.array(im)
    alpha = a[..., 3].astype(float) / 255
    lum = a[..., :3].max(axis=2).astype(float) / 255
    if alpha.min() > 0.99:          # nền đen đục -> độ sáng là mask
        m = lum
    else:                           # nền trong suốt -> alpha là mask (giữ phần tối bên trong nét)
        m = alpha * np.clip(lum * 1.2, 0, 1)
    return (m * 255).astype(np.uint8)


def slice_frames(a, cols, rows, frames):
    H, W = a.shape
    cw, ch = W / cols, H / rows
    out = []
    for r in range(rows):
        for c in range(cols):
            if len(out) >= frames:
                break
            f = a[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)].copy()
            f[:, :3] = 0; f[:, -3:] = 0; f[:3] = 0; f[-3:] = 0  # bỏ vụn tràn từ ô bên cạnh
            f[(f > 0).mean(1) > 0.95] = 0                         # bỏ đường kẻ ô ngang
            f[:, (f > 0).mean(0) > 0.95] = 0                      # bỏ đường kẻ ô dọc
            out.append(f)
    hmax = max(f.shape[0] for f in out); wmax = max(f.shape[1] for f in out)
    return [np.pad(f, ((0, hmax - f.shape[0]), (0, wmax - f.shape[1]))) for f in out]


def centered_crop(frames, pad=24):
    U = None
    for f in frames:
        ys, xs = np.nonzero(f > 8)
        if not len(xs):
            continue
        bb = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        U = bb if U is None else (min(U[0], bb[0]), min(U[1], bb[1]), max(U[2], bb[2]), max(U[3], bb[3]))
    H, W = frames[0].shape
    cx, cy = W / 2, H / 2  # neo = tâm ô, giữ đúng tâm vụ nổ
    hw = max(cx - U[0], U[2] - cx) + pad; hh = max(cy - U[1], U[3] - cy) + pad
    x0, x1, y0, y1 = int(cx - hw), int(cx + hw), int(cy - hh), int(cy + hh)
    P = 200
    return [np.pad(f, P)[y0 + P:y1 + P, x0 + P:x1 + P] for f in frames]


def glow(m, color):
    img = Image.fromarray(m)
    c = np.array(img.filter(ImageFilter.GaussianBlur(1.0)), float) / 255
    a1 = np.array(img.filter(ImageFilter.GaussianBlur(5)), float) / 255
    a2 = np.array(img.filter(ImageFilter.GaussianBlur(14)), float) / 255
    g = np.clip(a1 * 1.1 + a2 * 0.9, 0, 1)
    col = np.array(color, float) / 255
    rgb = np.clip(c[..., None] + g[..., None] * col * (1 - c[..., None]), 0, 1)
    al = np.maximum(c, g * 0.85)
    return Image.fromarray(np.dstack([rgb * 255, al * 255]).astype(np.uint8), "RGBA")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src")
    ap.add_argument("--name", required=True, help="vd hit_slash")
    ap.add_argument("--cols", type=int, required=True)
    ap.add_argument("--rows", type=int, default=1)
    ap.add_argument("--frames", type=int, help="số frame thật (mặc định cols*rows)")
    ap.add_argument("--drop-last", action="store_true", help="bỏ frame cuối gần như trống")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--tint", default="#5eead4")
    ap.add_argument("--gif-tiles", help="vd 2x2 nếu GIF bị cắt thành ô")
    ap.add_argument("--out", default="assets/vfx/hit")
    a = ap.parse_args()

    n = a.frames or a.cols * a.rows
    frames = slice_frames(load_alpha(a.src, a.gif_tiles), a.cols, a.rows, n)
    if a.drop_last:
        frames = frames[:-1]
    frames = centered_crop(frames)
    color = tuple(int(a.tint[i:i + 2], 16) for i in (1, 3, 5))
    masks, previews = [], []
    for f in frames:
        m = Image.fromarray(f); p = glow(f, color)
        if a.scale != 1:
            sz = (round(m.width * a.scale), round(m.height * a.scale))
            m = m.resize(sz, Image.LANCZOS); p = p.resize(sz, Image.LANCZOS)
        masks.append(m); previews.append(p)
    w, h = masks[0].size; N = len(masks)
    sheet = Image.new("RGBA", (w * N, h)); prev = Image.new("RGBA", (w * N, h))
    for i, (m, p) in enumerate(zip(masks, previews)):
        sheet.paste(Image.merge("RGBA", (Image.new("L", m.size, 255),) * 3 + (m,)), (i * w, 0))
        prev.alpha_composite(p, (i * w, 0))
    os.makedirs(a.out, exist_ok=True)
    sheet.save(os.path.join(a.out, a.name + ".png"), optimize=True)
    prev.save(os.path.join(a.out, a.name + "_cyan.png"), optimize=True)
    entry = {a.name: {"kind": "sprite", "sheet": f"{a.out}/{a.name}.png", "preview": f"{a.out}/{a.name}_cyan.png",
                      "frame": [w, h], "frames": N, "fps": 18, "anchor": [w // 2, h // 2],
                      "at": "hitPoint", "blend": "lighter", "scale": 0.72, "tint": a.tint, "glow": 10,
                      "shake": 1, "hitStop": 70, "sfx": a.name}}
    print(json.dumps(entry, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
