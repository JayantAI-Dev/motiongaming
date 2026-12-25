"""Tiling surface pictures for the four places, drawn with numpy (nothing is downloaded)."""
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
rng = np.random.default_rng(11)
def srgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def noise(w, h, cx, cy, oct=4, seed=0):
    """smooth noise that repeats at the edges; cx, cy = cells across"""
    r = np.random.default_rng(seed); out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(oct):
        a, b = int(cx * 2 ** o), int(cy * 2 ** o)
        if a > w or b > h: break
        g = r.random((b, a)); x = np.arange(w) / w * a; y = np.arange(h) / h * b; x0 = x.astype(int); y0 = y.astype(int); fx = x - x0; fy = (y - y0)[:, None]; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); x1 = (x0 + 1) % a; y1 = (y0 + 1) % b
        out += amp * ((g[y0][:, x0] * (1 - fx) + g[y0][:, x1] * fx) * (1 - fy) + (g[y1][:, x0] * (1 - fx) + g[y1][:, x1] * fx) * fy); tot += amp; amp *= .55
    return out / tot
def mixc(a, b, t): t = t[..., None]; return srgb(a) * (1 - t) + srgb(b) * t
def boards(w, h, n, cols, seed=1, seam=.55, joints=3, var=.10):
    """n strips across the width, grain running along the height"""
    r = np.random.default_rng(seed); im = np.zeros((h, w, 3)); e = np.linspace(0, w, n + 1).astype(int); g = noise(w, h, 90, 5, 4, seed); f = noise(w, h, 240, 7, 2, seed + 1)
    for i in range(n):
        cuts = np.sort(r.integers(0, h, joints)); a, b = e[i], e[i + 1]
        for k in range(joints):
            y0, y1 = cuts[k], cuts[(k + 1) % joints] + (h if k == joints - 1 else 0); idx = np.arange(y0, y1) % h; t = r.random(); c = srgb(cols[r.integers(len(cols))]) * (1 + r.uniform(-var, var)); sh = r.integers(0, h)
            gg = g[(idx + sh) % h][:, a:b]; ff = f[(idx + sh * 3) % h][:, a:b]; im[idx, a:b] = c * (1 + (gg[..., None] - .5) * .34 + (ff[..., None] - .5) * .22)
            if joints > 1: im[y0 % h, a:b] *= seam + .1
        im[:, a] *= seam
    return im
def carpet(s, seed=3):
    """a loud bowling-alley carpet: rings, rays and commas on deep plum"""
    S = s * 3; im = Image.new('RGB', (S, S), '#241433'); d = ImageDraw.Draw(im); r = np.random.default_rng(seed); C = ['#ff4f3a', '#ffc94d', '#1fb5a8', '#fff1dc', '#e2589b', '#4b63d6']
    for i in range(70):
        x, y = r.integers(0, S, 2); q = r.integers(24, 130) * s // 512 * 3 // 2; c = C[r.integers(6)]; k = r.integers(5); a = r.integers(0, 360)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                X, Y = x + ox, y + oy; B = [X - q, Y - q, X + q, Y + q]
                if k == 0: d.ellipse(B, outline=c, width=max(3, q // 5))
                elif k == 1: d.pieslice(B, int(a), int(a) + 70, fill=c)
                elif k == 2: d.arc(B, int(a), int(a) + 200, fill=c, width=max(4, q // 3))
                elif k == 3: 
                    for j in range(5): t = np.radians(a + j * 72); d.line([X + np.cos(t) * q * .35, Y + np.sin(t) * q * .35, X + np.cos(t) * q, Y + np.sin(t) * q], fill=c, width=max(4, q // 5))
                else: d.ellipse([X - q // 4, Y - q // 4, X + q // 4, Y + q // 4], fill=c)
    a = np.asarray(im.resize((s, s), Image.LANCZOS), float); return a * (1 + r.normal(0, .07, (s, s, 1))) * (.86 + .28 * noise(s, s, 6, 6, 3, 5)[..., None])
def tiles(s, n, m, col, col2, grout, seed=2, gloss=.06, gap=2, offset=False):
    r = np.random.default_rng(seed); im = np.ones((s, s, 3)) * srgb(grout); W, H = s // n, s // m
    for j in range(m):
        for i in range(-1, n + 1):
            x0 = i * W + (W // 2 if offset and j % 2 else 0) + gap; x1 = x0 + W - gap * 2; y0, y1 = j * H + gap, (j + 1) * H - gap; c = srgb(col if (i + j) % 2 or not col2 else col2) * (1 + r.normal(0, gloss)); a, b = max(x0, 0), min(x1, s)
            if b > a: im[y0:y1, a:b] = c
    return im * (1 + (noise(s, s, 12, 12, 4, seed)[..., None] - .5) * .10)
def terrazzo(s, base='#d9d2c4', chips=('#7a3b30', '#e8b25a', '#3f7d76', '#f7f1e4', '#8a8478'), seed=4):
    im = Image.new('RGB', (s * 2, s * 2), base); d = ImageDraw.Draw(im); r = np.random.default_rng(seed); S = 2 * s
    for i in range(1500):
        x, y = r.integers(0, S, 2); q = r.uniform(5, 22); n = r.integers(4, 7); t = np.sort(r.random(n)) * 6.283; p = [(np.cos(a) * q * r.uniform(.6, 1), np.sin(a) * q * r.uniform(.6, 1)) for a in t]; c = chips[r.integers(len(chips))]
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -30 < x + ox < S + 30 and -30 < y + oy < S + 30: d.polygon([(x + ox + a, y + oy + b) for a, b in p], fill=c)
    return np.asarray(im.resize((s, s), Image.LANCZOS), float) * (.95 + .1 * noise(s, s, 8, 8, 3, 2)[..., None])
def marble(s, a='#efe9de', b='#a99f92', seed=6, scale=4):
    n = noise(s, s, scale, scale, 6, seed); m = noise(s, s, scale, scale, 6, seed + 1); v = np.clip(1 - np.abs(n - m) * 16, 0, 1) ** 2 * noise(s, s, 3, 3, 3, seed + 2); return mixc(a, b, np.clip(v * 1.5 + (noise(s, s, 5, 5, 3, seed + 3) - .5) * .35, 0, 1))
def plaster(s, a, b, seed=7): n = noise(s, s, 5, 5, 6, seed); f = noise(s, s, 90, 90, 2, seed + 1); return mixc(a, b, np.clip((n - .3) * 1.7, 0, 1)) * (.96 + .08 * f[..., None])
def painted(s, bg='#b8584a', a='#f3e3c4', b='#2f7d73', gold='#d9a441', seed=9):
    """palace wall paper: a flower in a pointed arch, repeated"""
    S = 1024; im = Image.new('RGB', (S, S), bg); d = ImageDraw.Draw(im)
    def flower(cx, cy, q):
        d.line([cx, cy, cx, cy + q * 1.9], fill=b, width=int(q * .09))
        for sd in (-1, 1):
            for k in range(3): y = cy + q * (.7 + k * .42); d.ellipse([cx + sd * q * .08 + (sd < 0) * -q * .62, y - q * .13, cx + sd * q * .08 + (sd > 0) * q * .62, y + q * .13], fill=b)
        for k in range(8): t = k * np.pi / 4; X, Y = cx + np.cos(t) * q * .36, cy + np.sin(t) * q * .36; d.ellipse([X - q * .22, Y - q * .22, X + q * .22, Y + q * .22], fill=a)
        d.ellipse([cx - q * .2, cy - q * .2, cx + q * .2, cy + q * .2], fill=gold)
    for i in range(3):
        for j in range(3):
            for o in (0, .5):
                cx, cy = (i + o) * 512 , (j + o) * 512; pts = [(cx + sx * 150 * np.sin(t) ** .8, cy + 40 - 215 * np.cos(t)) for sx, rg in ((1, np.linspace(0, np.pi, 24)), (-1, np.linspace(np.pi, 0, 24))) for t in rg]; d.line(pts + pts[:1], fill=gold, width=9, joint='curve'); flower(cx, cy - 40, 92)
    a_ = np.asarray(im.resize((s, s), Image.LANCZOS), float); return a_ * (.86 + .24 * noise(s, s, 6, 6, 5, seed)[..., None])
def bricks(s, a, b, m, seed=8):
    im = tiles(s, 4, 12, a, None, m, seed, .13, 3, True); n = noise(s, s, 30, 30, 4, seed)[..., None]; return im * (.78 + .44 * n)
def grid(s, bg, col, w=3, n=8):
    im = np.ones((s, s, 3)) * srgb(bg)
    for k in range(n): p = k * s // n; im[p:p + w] = srgb(col); im[:, p:p + w] = srgb(col)
    return im
def fabric(s, c, seed=5): r = np.random.default_rng(seed); x, y = np.meshgrid(np.arange(s), np.arange(s)); return srgb(c) * (1 + .10 * np.sin(x * np.pi / 2)[..., None] * np.sin(y * np.pi / 2)[..., None] + r.normal(0, .05, (s, s, 1)) + (noise(s, s, 6, 6, 3, seed)[..., None] - .5) * .2)
def concrete(s, c='#6b6a70', seed=12): return srgb(c) * (.75 + .5 * noise(s, s, 5, 5, 6, seed)[..., None]) * (1 + np.random.default_rng(seed).normal(0, .02, (s, s, 1)))
MAPLE = ['#d9a566', '#cf9757', '#dfae70', '#c98f50', '#e2b57a']; OLD = ['#a9713c', '#b87f46', '#9a6233', '#c08a50', '#ad7840']; PALE = ['#e3c08e', '#dcb680', '#e8c998', '#d6ad75']; DARK = ['#4a2a18', '#5a341e', '#3f2213', '#643c24']; EBONY = ['#2a2230', '#332a3a', '#241c29', '#3a3042']
ALL = {
 'lane-home': lambda: boards(1024, 2048, 39, MAPLE, 1, .62, 1, .07), 'lane-glow': lambda: boards(1024, 2048, 39, EBONY, 2, .6, 1), 'lane-palace': lambda: boards(1024, 2048, 39, OLD, 3, .55, 1, .09), 'lane-arena': lambda: boards(1024, 2048, 39, PALE, 4, .7, 1, .05),
 'oak': lambda: boards(1024, 1024, 12, ['#b98a55', '#a97a47', '#c39763', '#b1834e'], 5), 'walnut': lambda: boards(1024, 1024, 8, DARK, 6, .5, 2), 'teak': lambda: boards(1024, 1024, 9, ['#7d4a28', '#8a5430', '#6f3f20'], 7, .5, 2),
 'carpet': lambda: carpet(1024), 'terrazzo': lambda: terrazzo(1024), 'mint': lambda: tiles(512, 6, 6, '#8fcdbb', None, '#dfe9dc', 2, .05), 'check': lambda: tiles(512, 4, 4, '#f2e6cf', '#d8432f', '#5b3a30', 3, .03, 1), 'plaster': lambda: plaster(512, '#f1dfba', '#d8bd8b'), 'plum': lambda: plaster(512, '#2b1a3f', '#1c1030'),
 'marble': lambda: marble(1024), 'marbleg': lambda: marble(1024, '#2f5a50', '#8fb3a3', 16, 5), 'painted': lambda: painted(1024), 'sand': lambda: plaster(512, '#ead2b4', '#d2ae88', 19), 'brick': lambda: bricks(512, '#8b3f30', None, '#4d3a35'), 'concrete': lambda: concrete(512), 'dark': lambda: concrete(512, '#1b1d27', 13), 'glowgrid': lambda: grid(512, '#0c0618', '#7a2bff', 4, 8),
 'red': lambda: fabric(256, '#b3261e'), 'teal': lambda: fabric(256, '#157f78'), 'velvet': lambda: fabric(256, '#5c1226'), 'navy': lambda: fabric(256, '#1a2547'),
}
def make(d, names=None):
    os.makedirs(d, exist_ok=True)
    for k in names or ALL:
        p = f'{d}/{k}.png'
        if not os.path.exists(p): Image.fromarray(np.clip(ALL[k](), 0, 255).astype(np.uint8)).save(p)
if __name__ == '__main__': import sys; make(sys.argv[1])
