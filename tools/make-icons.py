#!/usr/bin/env python3
# 生成 PWA 图标（无外部依赖，仅 Pillow）。用法：python3 tools/make-icons.py
from PIL import Image, ImageDraw, ImageFont
import math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")
os.makedirs(OUT, exist_ok=True)

INK = (28, 25, 22)
INK2 = (43, 37, 32)
PAPER = (247, 244, 237)
GOLD = (176, 141, 87)
RED = (166, 58, 43)
FONT = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"

def make(size, maskable=False):
    S = 2
    W = size * S
    img = Image.new("RGB", (W, W), INK)
    d = ImageDraw.Draw(img)
    # soft radial center
    cx = cy = W / 2
    for i in range(90, 0, -1):
        r = W * 0.62 * i / 90
        t = 1 - i / 90
        col = tuple(int(INK[j] + (INK2[j] - INK[j]) * (t ** 1.7)) for j in range(3))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)

    k = 0.84 if maskable else 1.0
    def P(r): return r * W * k
    # rings
    for r, w, col in [(0.388, 0.009, GOLD), (0.315, 0.0035, GOLD)]:
        rr = P(r)
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=col, width=max(2, int(W * w)))
    # 12 ticks
    for i in range(12):
        ang = math.radians(i * 30 - 90)
        r1, r2 = P(0.325), P(0.365)
        x1, y1 = cx + r1 * math.cos(ang), cy + r1 * math.sin(ang)
        x2, y2 = cx + r2 * math.cos(ang), cy + r2 * math.sin(ang)
        d.line([x1, y1, x2, y2], fill=GOLD, width=max(3, int(W * 0.0055)))
    # paper disc
    pr = P(0.235)
    d.ellipse([cx - pr, cy - pr, cx + pr, cy + pr], fill=PAPER, outline=RED, width=max(4, int(W * 0.005)))
    # character
    fs = int(P(0.28))
    font = ImageFont.truetype(FONT, fs)
    box = d.textbbox((0, 0), "择", font=font)
    tw, th = box[2] - box[0], box[3] - box[1]
    tx = cx - tw / 2 - box[0]
    ty = cy - th / 2 - box[1] - W * 0.008
    d.text((tx, ty), "择", font=font, fill=INK)
    # small red dot below
    dr = P(0.017)
    dy = cy + P(0.255)
    d.ellipse([cx - dr, dy - dr, cx + dr, dy + dr], fill=RED)
    return img.resize((size, size), Image.LANCZOS)

for name, size, mask in [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, False),
    ("favicon-64.png", 64, False),
]:
    make(size, mask).save(os.path.join(OUT, name), optimize=True)
    print("wrote", name)
