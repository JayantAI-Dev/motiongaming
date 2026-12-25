"""Paints the fair's embroidered cloth (Kutch style: diamonds, flowers, zigzags and little round mirrors).
Used on the counter in places.py and, live, on the mirror shawl in the game.

  python cloth.py --out ../img"""
import argparse, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
S = 2
def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def cloth(W, H, ground, pal, cell, border=True, mirrors=True, seed=1):
    """returns (colour image, mirror mask)"""
    w, h, c = W * S, H * S, cell * S; im = Image.new('RGB', (w, h), ground); d = ImageDraw.Draw(im); mk = Image.new('L', (w, h), 0); m = ImageDraw.Draw(mk); R = np.random.default_rng(seed); st = max(2, int(c * .022))
    def stitch(a, b, col, wd): d.line([a, b], col, int(wd))
    def mirror(x, y, r):
        n = 26
        for k in range(n): a = k / n * 2 * math.pi; stitch((x + math.cos(a) * r * .92, y + math.sin(a) * r * .92), (x + math.cos(a + .10) * r * 1.42, y + math.sin(a + .10) * r * 1.42), pal[k % 2 * 3], st * 1.6)
        d.ellipse([x - r, y - r, x + r, y + r], rgb('#dfe9f2')); m.ellipse([x - r, y - r, x + r, y + r], 255) if mirrors else None
    def petal(x, y, a, L, wd, col, col2):
        n = 13
        for k in range(n):
            t = (k + .5) / n; q = math.sin(math.pi * t ** .8) * wd; px, py = x + math.cos(a) * L * t, y + math.sin(a) * L * t; nx, ny = -math.sin(a), math.cos(a); e = L * .10
            stitch((px, py), (px + nx * q + math.cos(a) * e, py + ny * q + math.sin(a) * e), col, st * 1.5); stitch((px, py), (px - nx * q + math.cos(a) * e, py - ny * q + math.sin(a) * e), col2, st * 1.5)
    def flower(x, y, r, a0, c1, c2, n=8):
        for k in range(n): petal(x + math.cos(a0 + k * 2 * math.pi / n) * r * .34, y + math.sin(a0 + k * 2 * math.pi / n) * r * .34, a0 + k * 2 * math.pi / n, r * .72, r * .19, c1, c2)
        mirror(x, y, r * .22)
    def zig(y, amp, step, col, wd):
        x = 0
        while x < w: stitch((x, y), (x + step / 2, y - amp), col, wd); stitch((x + step / 2, y - amp), (x + step, y), col, wd); x += step
    bh = int(c * .62) if border else 0; cols, rows = round(w / c), max(1, round((h - 2 * bh) / c)); cx, cy = w / cols, (h - 2 * bh) / rows
    for j in range(rows):
        for i in range(cols):
            x, y = (i + .5) * cx, bh + (j + .5) * cy; r = min(cx, cy) * .5; k = (i + j) % 2; a, b = pal[(i + j) % 3], pal[(i + j + 1) % 3 + 0]
            for q, col, wd in ((.99, pal[3], 2.4), (.90, a, 3.4)): d.line([(x, y - r * q), (x + r * q, y), (x, y + r * q), (x - r * q, y), (x, y - r * q)], col, int(st * wd), joint='curve')
            if k: flower(x, y, r * .74, math.pi / 8, a, b)
            else:
                for g in range(5):
                    q = .74 - g * .13; col = (a, pal[3], b, a, b)[g]; n = int(34 * q)
                    for s in range(n): t = s / n; [stitch((x + sx * r * q * t, y + sy * r * q * (1 - t)), (x + sx * r * (q - .11) * t, y + sy * r * (q - .11) * (1 - t)), col, st * 1.5) for sx in (-1, 1) for sy in (-1, 1)]
                mirror(x, y, r * .15)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    if border and (j == 0 and sy < 0 or j == rows - 1 and sy > 0): continue
                    X, Y = x + sx * cx * .5, y + sy * cy * .5; [stitch((X - math.cos(q) * r * .17, Y - math.sin(q) * r * .17), (X + math.cos(q) * r * .17, Y + math.sin(q) * r * .17), pal[3 if q else 0], st * 2) for q in (0, math.pi / 4, math.pi / 2, 3 * math.pi / 4)]
    if border:
        for y0 in (0, h - bh):
            d.rectangle([0, y0, w, y0 + bh], pal[4]); zig(y0 + bh * .24, bh * .13, bh * .24, pal[3], st * 2); zig(y0 + bh * .90, bh * .13, bh * .24, pal[0], st * 2); d.line([(0, y0 + bh * .97), (w, y0 + bh * .97)], pal[3], st * 2); d.line([(0, y0 + bh * .04), (w, y0 + bh * .04)], pal[0], st * 2); n = round(w / (bh * .66))
            for i in range(n): x = (i + .5) * w / n; mirror(x, y0 + bh * .52, bh * .12); [petal(x + s * bh * .19, y0 + bh * .52, 0 if s > 0 else math.pi, bh * .14, bh * .07, pal[1], pal[3]) for s in (-1, 1)]
    im = im.resize((W, H), Image.LANCZOS); mk = mk.resize((W, H), Image.LANCZOS); a = np.asarray(im, float); y, x = np.mgrid[0:H, 0:W]; wv = 1 + .05 * np.sin(x * 2.1) * np.sin(y * 2.1) + R.normal(0, .03, (H, W)); k = np.asarray(mk)[..., None] / 255
    return Image.fromarray(np.clip(a * (wv[..., None] * (1 - k) + k), 0, 255).astype(np.uint8)), mk
P = {  # flowers, zigzags, mirrors' rings
 'rann': ('#241a63', ('#ef3d86', '#ff9d2e', '#2bc4b4', '#fff0cc', '#8d1450')), 'bazaar': ('#8d1450', ('#ffb52e', '#2bc4b4', '#ff6a3d', '#fff0cc', '#241a63')),
 'mirror': ('#0f5a57', ('#ffb52e', '#ef3d86', '#ffe08a', '#fff0cc', '#5a1746')), 'fog': ('#1c1836', ('#8a6fd8', '#6f86c9', '#b0689f', '#cfc9ea', '#2f2558')) }
def counter(k): g, p = P[k]; return cloth(3072, 640, g, p, 320, True, True)
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default='../img'); A = ap.parse_args()
    im, mk = cloth(1024, 1024, '#241a63', P['rann'][1], 146, True, True); im.save(A.out + '/shawl.webp', quality=86); im.resize((512,512)).save('/tmp/w/p/cl.png')
