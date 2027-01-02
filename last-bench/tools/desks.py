"""Paints the desk tops and the chart-paper field as pictures (colour + height), used by places.py."""
import numpy as np, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 3072, 1740                     # 1.5 m x .85 m of desk
PX = W / 1.5
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def noise(w, h, sx, sy, oct=5, seed=0):
    r = np.random.default_rng(seed); o = np.zeros((h, w)); a = 1; t = 0
    for k in range(oct):
        g = r.random((max(2, int(sy * 2 ** k)) + 1, max(2, int(sx * 2 ** k)) + 1)).astype(np.float32); o += a * np.asarray(Image.fromarray(g).resize((w, h), Image.BICUBIC)); t += a; a *= .55
    return o / t
def wood(c0, c1, c2, seed=1, planks=1, grain=1.):
    """long grain along x with darker pores and a few rings"""
    n = noise(W, H, 2, 26, 6, seed); y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None]; rings = .5 + .5 * np.sin((n * 9 + y * 11 + noise(W, H, 1.5, 3, 3, seed + 1) * 9) * 6.283 * .8); fine = noise(W, H, 9, 420, 3, seed + 2); t = np.clip(.55 * rings + .45 * n, 0, 1)[..., None]
    o = rgb(c0) * (1 - t) + rgb(c1) * t; p = np.clip((fine - .56) * 7, 0, 1)[..., None] * grain; o = o * (1 - p * .5) + rgb(c2) * p * .5; h = 1 - p[..., 0] * .35
    for k in range(1, planks):
        e = np.abs(y - k / planks) * H; m = np.exp(-(e / 3.5) ** 2)[..., None]; o = o * (1 - m * .85); h = h - m[..., 0] * np.ones((H, W)) * 1.2; o = np.where((y > k / planks)[..., None], o * (1 + .05 * (-1) ** k), o)
    return o, h
class Scratch:
    """things cut, drawn and spilled on a desk. cut = deep, pen = ink"""
    def __init__(s, F): s.cut = Image.new('L', (W, H)); s.pen = Image.new('RGBA', (W, H)); s.c = ImageDraw.Draw(s.cut); s.p = ImageDraw.Draw(s.pen); s.F = F; s.r = random.Random(4)
    def font(s, n, z): return ImageFont.truetype(f'{s.F}/{n}.ttf', int(z))
    def carve(s, t, x, y, z, rot=0, font='CabinSketch-Bold', v=230):
        f = s.font(font, z); b = f.getbbox(t); im = Image.new('L', (b[2] + 40, b[3] + 40)); ImageDraw.Draw(im).text((20, 20), t, font=f, fill=v); im = im.rotate(rot, expand=True, resample=Image.BICUBIC); s.cut.paste(im, (int(x - im.width / 2), int(y - im.height / 2)), im)
    def ink(s, t, x, y, z, rot=0, col=(28, 46, 120, 200), font='PatrickHand-Regular'):
        f = s.font(font, z); b = f.getbbox(t); im = Image.new('RGBA', (b[2] + 40, b[3] + 40)); ImageDraw.Draw(im).text((20, 20), t, font=f, fill=col); im = im.rotate(rot, expand=True, resample=Image.BICUBIC); s.pen.alpha_composite(im, (max(0, int(x - im.width / 2)), max(0, int(y - im.height / 2))))
    def circle(s, x, y, r, w=3, v=150, a=(0, 360)): s.c.arc((x - r, y - r, x + r, y + r), *a, fill=v, width=w); s.c.ellipse((x - 5, y - 5, x + 5, y + 5), fill=220)
    def scratches(s, n, v=90):
        for _ in range(n): x, y, a, l = s.r.random() * W, s.r.random() * H, s.r.gauss(.2, .8), s.r.expovariate(1 / 160); s.c.line((x, y, x + math.cos(a) * l, y + math.sin(a) * l), fill=int(v * s.r.random()), width=s.r.choice((1, 1, 2)))
    def blot(s, x, y, r, col=(22, 30, 92, 215)):
        for _ in range(26): a, d = s.r.random() * 6.28, s.r.expovariate(1 / (r * .5)); q = r * math.exp(-d / r) * s.r.uniform(.35, .8); s.p.ellipse((x + math.cos(a) * d - q, y + math.sin(a) * d - q, x + math.cos(a) * d + q, y + math.sin(a) * d + q), fill=col)
    def heart(s, x, y, z): s.c.line([(x + z * 16 * math.sin(t) ** 3 / 16, y - z * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in [k / 40 * 6.283 for k in range(41)]], fill=200, width=7)
    def apply(s, col, hgt, dark=.72, light=None):
        c = np.asarray(s.cut.filter(ImageFilter.GaussianBlur(1.3)), float)[..., None] / 255; col = col * (1 - c * dark) + (rgb(light) if light else col * .2) * c * (dark if light else 0); p = np.asarray(s.pen.filter(ImageFilter.GaussianBlur(.8)), float); a = p[..., 3:] / 255; return col * (1 - a * .85) + p[..., :3] * a * .85, hgt - c[..., 0] * 2.2
def class_desk(F):
    o, h = wood('#a8713f', '#7c4b27', '#3c2112', 3, 2); s = Scratch(F); wear = noise(W, H, 5, 3, 4, 9)[..., None]; o = o * (.86 + .3 * wear); o = o + np.clip(wear - .58, 0, 1) * 90
    s.scratches(420); C = (W / 2, H / 2)
    s.carve('Beat me at hand cricket and', 560, 1420, 62, 3, 'PatrickHand-Regular'); s.carve('games period is yours for ever.', 590, 1490, 62, 3, 'PatrickHand-Regular'); s.carve('V. Bakshi  8-B  1994', 640, 1572, 74, 3)
    s.carve('8-B', 2660, 300, 210, -8); s.heart(2540, 1180, 95); s.carve('S + R', 2540, 1185, 52, 0, 'PatrickHand-Regular'); s.carve('LAST BENCH', 2570, 1560, 104, 4); s.carve('BORED', 300, 330, 92, 12); s.carve('RAVI', 2790, 760, 70, 5)
    for k in range(5): s.c.line((330 + k * 22, 620, 322 + k * 22, 700), fill=200, width=6)
    s.c.line((316, 690, 436, 630), fill=200, width=6); s.circle(2760, 980, 88); s.circle(2815, 980, 88); s.circle(210, 960, 120, 3, 130, (20, 300))
    x0, y0 = 360, 980
    for k in (1, 2): s.c.line((x0 + k * 56, y0, x0 + k * 56, y0 + 168), fill=170, width=5); s.c.line((x0, y0 + k * 56, x0 + 168, y0 + k * 56), fill=170, width=5)
    s.ink('x', x0 + 28, y0 + 22, 64); s.ink('o', x0 + 84, y0 + 78, 64); s.ink('x', x0 + 140, y0 + 22, 64); s.ink('o', x0 + 28, y0 + 134, 64); s.ink('x', x0 + 84, y0 + 22, 64)
    s.blot(2480, 620, 42); s.blot(470, 860, 20); s.ink('maths = zzz', 2330, 1360, 74, -6); s.ink('a² + b² = bunk', 360, 200, 70, 5); s.ink('Period 7: GAMES (cancelled!)', 1560, 1690, 60, 0, (150, 24, 30, 210)); return s.apply(o, h)
def canteen_desk(F):
    y, x = np.mgrid[0:H, 0:W] / (PX * .045); a, b = (x % 2) < 1, (y % 2) < 1; red, pk, wh = rgb('#c8352c'), rgb('#e58f80'), rgb('#f7eee0'); o = np.where((a & b)[..., None], red, np.where((a ^ b)[..., None], pk, wh)); weave = noise(W, H, 300, 170, 1, 3)[..., None]; o = o * (.93 + .12 * weave); fold = np.exp(-((np.arange(W) - W * .33) / 9) ** 2)[None] + np.exp(-((np.arange(W) - W * .71) / 9) ** 2)[None]; h = fold * .8 * np.ones((H, W))
    s = Scratch(F)
    for cx, cy, r in ((420, 1380, 118), (2600, 420, 112), (2710, 500, 112), (380, 520, 100)): [s.p.ellipse((cx - r + k, cy - r, cx + r + k, cy + r), outline=(120, 62, 20, 90), width=7) for k in (0, 3)]
    for _ in range(150): a_, d = s.r.random() * 6.28, s.r.expovariate(1 / 120); q = s.r.uniform(1.5, 5); cx, cy = 2520 + math.cos(a_) * d, 1340 + math.sin(a_) * d; s.p.ellipse((cx - q, cy - q, cx + q, cy + q), fill=(178, 112, 38, 220))
    return s.apply(o, h)
def library_desk(F):
    o, h = wood('#6b3a1e', '#43200f', '#200d06', 8, 3, .6); s = Scratch(F); s.scratches(90, 50); s.carve('Silence', 2560, 1560, 60, 0, 'PatrickHand-Regular', 120); o2 = o.copy(); return s.apply(o2, h)
def office_desk(F):
    o, h = wood('#5a2a16', '#391608', '#1a0804', 12, 1, .5); y, x = np.mgrid[0:H, 0:W]; e = np.minimum(np.minimum(x, W - x), np.minimum(y, H - y)); le = e > 150; n = noise(W, H, 240, 136, 3, 5); l = rgb('#5d1a22') * (.8 + .4 * n)[..., None]; o = np.where(le[..., None], l, o); h = np.where(le, .5 + n * .35, h); g = (e > 176) & (e < 184) | (e > 196) & (e < 199); o[g] = rgb('#c79a3e'); d = ((((x // 1) % 46 - 23) ** 2 + (e - 212) ** 2) < 46) & (e > 200); o[d] = rgb('#c79a3e'); return Scratch(F).apply(o, h)
def field(F, N=1536):
    """green chart paper, coloured in with crayon and cut out by hand; returns RGBA"""
    w, hh = N, int(N * .74); im = Image.new('RGB', (w, hh), '#4f9a3f'); d = ImageDraw.Draw(im); r = random.Random(2)
    for k in range(7600):
        x, y = r.random() * w, r.random() * hh; band = int(x / w * 12) % 2; c = r.choice(['#57a845', '#64b34c', '#4f9f40', '#6fbb55'] if band else ['#3f8d3a', '#479640', '#398436', '#4f9f40']); a = (1.35 if band else 1.8) + r.gauss(0, .08); l = r.uniform(18, 60); d.line((x, y, x + math.cos(a) * l, y + math.sin(a) * l), fill=c, width=r.choice((2, 3, 4)))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), float); g = noise(w, hh, 420, 300, 1, 3)[..., None]; a = a * (.86 + .28 * g); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); cx, cy = w / 2, hh / 2
    for q in range(3):                 # the thirty yard ring, chalk dashes
        for k in range(44): t0 = k / 44 * 6.283; d.arc((cx - w * .27 - q, cy - hh * .29 - q, cx + w * .27 + q, cy + hh * .29 + q), math.degrees(t0), math.degrees(t0) + 4, fill='#eef3dc', width=3)
    m = Image.new('L', (w, hh)); pts = []
    for k in range(180): t = k / 180 * 6.283; e = 1 - .010 * (math.sin(t * 13) * .5 + math.sin(t * 29 + 1) * .3 + math.sin(t * 7 + 2) * .6) - .012; pts.append((cx + math.cos(t) * w / 2 * e, cy + math.sin(t) * hh / 2 * e))
    ImageDraw.Draw(m).polygon(pts, fill=255); im.putalpha(m); return im
DESKS = {'class': class_desk, 'canteen': canteen_desk, 'library': library_desk, 'office': office_desk}
def make(name, F, tmp):
    c, h = DESKS[name](F); Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(f'{tmp}/{name}_c.png'); h = (h - h.min()) / (h.max() - h.min()); Image.fromarray((h * 65535).astype(np.uint16)).save(f'{tmp}/{name}_h.png'); field(F).save(f'{tmp}/field.png')
if __name__ == '__main__':
    import sys
    for n in DESKS: make(n, sys.argv[1], sys.argv[2])
