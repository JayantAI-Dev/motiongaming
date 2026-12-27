"""Floors, walls, the fine grain of materials and the paintings, all drawn with numpy (nothing is downloaded).
  python textures.py ../img        t-NAME.webp = colour, n-NAME.webp = slope x, slope y, roughness"""
import sys, os, math, importlib.util, numpy as np
from PIL import Image, ImageDraw, ImageFilter
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('sl', here + '/../../strike-lane/tools/textures.py'); T = importlib.util.module_from_spec(sp); src = open(sp.origin).read().split("if __name__")[0]; exec(compile(src.split('\nOUT')[0], 'sl', 'exec'), T.__dict__)
noise, mixc, srgb = T.noise, T.mixc, T.srgb; OUT = sys.argv[1] if len(sys.argv) > 1 else here + '/../img'; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(8)
def save(n, a, h=None, rough=.5, k=6., q=86):
    a = np.clip(a, 0, 255).astype('u1'); Image.fromarray(a).save(f'{OUT}/t-{n}.webp', quality=q, method=6)
    if h is None: h = np.zeros(a.shape[:2])
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; r = np.broadcast_to(np.asarray(rough, float), h.shape); Image.fromarray((np.clip(np.stack([.5 - gx * .5, .5 + gy * .5, r], 2), 0, 1) * 255).astype('u1')).save(f'{OUT}/n-{n}.webp', quality=90, method=6); print(n, a.shape, os.path.getsize(f'{OUT}/t-{n}.webp') // 1024, os.path.getsize(f'{OUT}/n-{n}.webp') // 1024, 'KB')
def veins(s, sc, seed, sharp=16): n = noise(s, s, sc, sc, 6, seed); m = noise(s, s, sc, sc, 6, seed + 1); return np.clip(1 - np.abs(n - m) * sharp, 0, 1) ** 2 * noise(s, s, 3, 3, 3, seed + 2)
S = 1024; Y, X = np.mgrid[0:S, 0:S] / S
def edge(u, w): f = np.abs(((u + .5) % 1) - .5); return np.clip(f / w, 0, 1)      # 0 on a joint, 1 away from it
# ---- cream and black marble, 1 m slabs, 4 m tile
def marble():
    i, j = np.floor(X * 4).astype(int), np.floor(Y * 4).astype(int); c = (i + j) % 2; r = np.random.default_rng(2).random((4, 4)); a = np.zeros((S, S, 3)); v = [veins(S, 4, 20 + 5 * k, 13) for k in range(2)]; v = np.where((i * 7 + j * 3) % 2 == 0, v[0], np.roll(v[1], (311, 177), (0, 1))); cl = noise(S, S, 6, 6, 4, 4); L = mixc('#e8dfd0', '#9c8f80', np.clip(v * 1.7 + (cl - .5) * .5, 0, 1)); D = mixc('#1d211f', '#a79f8e', np.clip(v * 1.15 + (cl - .52) * .14, 0, 1)); a = np.where(c[..., None], D, L) * (.94 + .1 * r[j, i][..., None]); e = np.minimum(edge(X * 4, .006), edge(Y * 4, .006)); a *= (.45 + .55 * e)[..., None]
    # brass studs where four slabs meet
    d = np.maximum(np.abs(((X * 4 + .5) % 1) - .5), np.abs(((Y * 4 + .5) % 1) - .5)); d = np.abs(((X * 4 + .5) % 1) - .5) + np.abs(((Y * 4 + .5) % 1) - .5); m = d < .075; a[m] = srgb('#c0923f') * (.9 + .2 * cl[m][:, None]); save('marble', a, e * .3, np.where(m, .28, .13 + .10 * cl + (1 - e) * .5), 5)
# ---- red sandstone and white marble stars, 2.5 m tile
def inlay():
    s = 2 * S; im = Image.new('L', (s, s), 0); d = ImageDraw.Draw(im); n = 2; w = s / n
    def star(cx, cy, r, k, col, a0=0., q=.62):
        p = [(cx + math.cos(a0 + i * math.pi / k) * (r if i % 2 == 0 else r * q), cy + math.sin(a0 + i * math.pi / k) * (r if i % 2 == 0 else r * q)) for i in range(2 * k)]
        for ox in (-s, 0, s):
            for oy in (-s, 0, s): d.polygon([(x + ox, y + oy) for x, y in p], fill=col)
    for i in range(n):
        for j in range(n): cx, cy = (i + .5) * w, (j + .5) * w; star(cx, cy, w * .54, 8, 90, math.pi / 8, .765); star(cx, cy, w * .50, 8, 255, math.pi / 8, .765); star(cx, cy, w * .40, 8, 90, 0, .765); star(cx, cy, w * .37, 8, 160, 0, .765); star(cx, cy, w * .22, 8, 255, math.pi / 8, .6); star(cx, cy, w * .10, 8, 90, 0, .7); star(i * w, j * w, w * .20, 4, 90, 0, .7071); star(i * w, j * w, w * .17, 4, 255, 0, .7071); star(i * w, j * w, w * .09, 4, 160, math.pi / 4, .7071)
    k = np.asarray(im.resize((S, S), Image.LANCZOS), float); cl = noise(S, S, 7, 7, 5, 9); f = noise(S, S, 120, 120, 2, 3); red = mixc('#8f4128', '#b05c3a', cl); wh = mixc('#e6dcc8', '#b9ad9b', np.clip(veins(S, 5, 60, 12) * 1.4 + (cl - .5) * .5, 0, 1)); blk = mixc('#26302e', '#46504c', cl); gr = mixc('#4d6a5c', '#6d8a78', cl)
    w_ = lambda c, q: np.clip(1 - np.abs(k - c) / q, 0, 1)[..., None]; a = red * w_(0, 60) + blk * w_(90, 38) + gr * w_(160, 38) + wh * w_(255, 60); t = w_(0, 60) + w_(90, 38) + w_(160, 38) + w_(255, 60); a = a / np.maximum(t, .05); a = np.where(t < .15, blk, a) * (.95 + .1 * f[..., None]); g = np.asarray(im.resize((S, S), Image.LANCZOS).filter(ImageFilter.FIND_EDGES), float) / 255; a *= (1 - .3 * np.clip(g, 0, 1))[..., None]; save('inlay', a, -g * .2, .20 + .16 * cl + .2 * g, 3)
# ---- herringbone teak, 2.4 m tile
def wood():
    n = 8; w = S // (2 * n); a = np.zeros((S, S, 3)); h = np.ones((S, S)); g = noise(S, S, 5, 100, 4, 3); g2 = noise(S, S, 9, 260, 2, 4); r = np.random.default_rng(4); L = 4; C_ = ['#6b3d1e', '#7d4a26', '#5a3218', '#875230', '#6f4322']
    for j in range(-1, 2 * n + 1):
        for i in range(-1, 2 * n // L + 2):
            for o in (0, 1):      # o = 0 lies along x, 1 along y
                x, y = (i * 2 * L // 2 + j, j) if o == 0 else (i * 2 * L // 2 + j + L // 1 - 0, j - L + 1); 
                pw, ph = (L, 1) if o == 0 else (1, L); X0, Y0 = x * w, y * w; c = srgb(C_[r.integers(5)]) * r.uniform(.86, 1.14); sh = r.integers(0, S); ys = (np.arange(ph * w) + Y0) % S; xs = (np.arange(pw * w) + X0) % S; yy, xx = np.meshgrid(np.arange(ph * w), np.arange(pw * w), indexing='ij'); G = g[(yy + sh) % S, (xx + sh * 3) % S] if o == 0 else g.T[(yy + sh) % S, (xx + sh * 3) % S]; G2 = g2[(yy + sh) % S, (xx + sh) % S] if o == 0 else g2.T[(yy + sh) % S, (xx + sh) % S]; e = np.minimum.reduce([yy, xx, ph * w - 1 - yy, pw * w - 1 - xx]) / 1.6; e = np.clip(e, 0, 1); a[np.ix_(ys, xs)] = c * (1 + (G[..., None] - .5) * .75 + (G2[..., None] - .5) * .35) * (.35 + .65 * e[..., None]); h[np.ix_(ys, xs)] = e * .5 + G * .25
    save('wood', a, h, .30 + .22 * g + (1 - np.clip(h * 1.4, 0, 1)) * .3, 3)
def terrazzo(): a = T.terrazzo(S, '#c9c6b8', ('#3b4f46', '#8c6b42', '#20262a', '#efe9da', '#7d8a86', '#a4523a')); e = np.minimum(edge(X * 2, .0035), edge(Y * 2, .0035)); a = np.where(e[..., None] < .9, srgb('#b98f45'), a); save('terrazzo', a, None, .16 + .10 * noise(S, S, 9, 9, 4, 6))
def concrete(): n = noise(S, S, 4, 4, 7, 2); f = noise(S, S, 140, 140, 2, 5); st = veins(S, 3, 90, 40); a = mixc('#4c5256', '#787e80', np.clip(n * 1.2 - .1, 0, 1)) * (.93 + .14 * f[..., None]) * (1 - .35 * st[..., None]); e = np.minimum(edge(X * 2, .004), edge(Y * 2, .004)); a *= (.5 + .5 * e)[..., None]; save('concrete', a, n * .8 + f * .25 + e * .2, .34 + .3 * n + .1 * f, 2.2)
def steel():
    n = noise(S, S, 5, 5, 6, 3); a = mixc('#59636c', '#7b858d', n); h = np.zeros((S, S)); c = 16
    U, V = X * c, Y * c; i, j = np.floor(U), np.floor(V); o = ((i + j) % 2) * 2 - 1; u, v = U % 1 - .5, V % 1 - .5; p, q = (u + o * v) * .7071, (u - o * v) * .7071; d = np.sqrt((p / .40) ** 2 + (q / .095) ** 2); h = np.clip((1 - d) * 3, 0, 1); e = np.minimum(edge(X * 2, .005), edge(Y * 2, .005)); a = a * (.86 + .34 * h[..., None]) * (.4 + .6 * e[..., None]); save('steel', a, h * .45 + e * .3, .36 + .2 * n - .14 * h, 4)
# ---- rugs: a field that repeats (3 m) and a runner (across = 0..1, along repeats)
def persian(name, field, line, gold, blue, run):
    s = S * 2; im = Image.new('RGB', (s, s), field); d = ImageDraw.Draw(im); r = np.random.default_rng(3)
    def flower(x, y, q, c1, c2):
        for ox in (-s, 0, s):
            for oy in (-s, 0, s):
                for k in range(8): a = k * math.pi / 4; d.ellipse([x + ox + math.cos(a) * q * .6 - q * .3, y + oy + math.sin(a) * q * .6 - q * .3, x + ox + math.cos(a) * q * .6 + q * .3, y + oy + math.sin(a) * q * .6 + q * .3], fill=c1)
                d.ellipse([x + ox - q * .3, y + oy - q * .3, x + ox + q * .3, y + oy + q * .3], fill=c2)
    def vine(x, y, q, a0, c):
        p = [(x + math.cos(a0 + t * 4) * q * t, y + math.sin(a0 + t * 4) * q * t) for t in np.linspace(.1, 1, 24)]
        for ox in (-s, 0, s):
            for oy in (-s, 0, s): d.line([(a + ox, b + oy) for a, b in p], fill=c, width=9); d.ellipse([p[-1][0] + ox - 16, p[-1][1] + oy - 16, p[-1][0] + ox + 16, p[-1][1] + oy + 16], fill=c)
    n = 4
    for i in range(n):
        for j in range(n):
            x, y = (i + .5) * s / n, (j + .5) * s / n
            for k in range(4): vine(x, y, s / n * .52, k * math.pi / 2 + (i + j) % 2, gold)
            flower(x, y, s / n * .23, line, blue); flower(x + s / n / 2, y + s / n / 2, s / n * .13, blue, gold); flower(x + s / n / 2, y, 34, gold, field); flower(x, y + s / n / 2, 34, gold, field)
    if run:      # two borders down the long sides
        for a, b, c in ((0, .15, blue), (.012, .03, gold), (.12, .138, gold)): [d.rectangle([q0 * s, 0, q1 * s, s], fill=c) for q0, q1 in ((a, b), (1 - b, 1 - a))]
        for j in range(16):
            for q in (.075, .925): flower(q * s, (j + .5) * s / 16, 44, line if j % 2 else gold, field)
    a = np.asarray(im.resize((S, S), Image.LANCZOS), float); wv = .5 + .25 * np.sin(X * S * math.pi / 2) + .25 * np.sin(Y * S * math.pi / 2); f = rng.random((S, S)); a *= (.80 + .22 * wv + .12 * f)[..., None]; save(name, a, wv * .5 + f * .4, .92, 1.6, 82)
# ---- walls. plaster is grey and takes the room's colour
def plaster():
    s = S; im = Image.new('L', (s * 2, s * 2), 128); d = ImageDraw.Draw(im); q = s * 2 / 4
    for i in range(-1, 5):
        for j in range(-1, 5):      # a tall leaf damask in staggered rows
            x, y = (i + .5 * (j % 2)) * q, j * q
            for k, c in ((1, 150), (.80, 122), (.58, 154), (.28, 118)): p = [(x + math.sin(a) * q * .36 * k * (1 + .22 * math.cos(3 * a)), y - math.cos(a) * q * .50 * k) for a in np.linspace(0, 2 * math.pi, 60)]; d.polygon(p, fill=c)
            for sg in (-1, 1): d.arc([x + sg * q * .30 - q * .2, y - q * .2, x + sg * q * .30 + q * .2, y + q * .2], 60 if sg > 0 else 240, 300 if sg > 0 else 480, fill=150, width=10)
    k = np.asarray(im.resize((s, s), Image.LANCZOS), float) / 128 - 1; n = noise(s, s, 4, 4, 6, 5); f = noise(s, s, 200, 200, 2, 7); a = np.ones((s, s, 3)) * 205 * (1 + k * .55 + (n - .5) * .22 + (f - .5) * .08)[..., None]; save('plaster', a, k * .5 + f * .15, .62 - .8 * np.clip(k, -.2, .2), 2.4)
def mirror():      # sheesh work: gold ribs with small tilted mirrors between them
    s = S; im = Image.new('L', (s * 2, s * 2), 0); idm = Image.new('L', (s * 2, s * 2), 0); d = ImageDraw.Draw(im); e = ImageDraw.Draw(idm); n = 6; w = s * 2 / n; r = np.random.default_rng(6); vals = r.integers(20, 255, (n, n, 60))
    for i in range(-1, n + 1):
        for j in range(-1, n + 1):
            cx, cy = (i + .5) * w, (j + .5) * w; v = vals[j % n, i % n]
            for ring_, (r0, r1, k) in enumerate(((.02, .15, 6), (.18, .31, 12), (.34, .47, 12))):
                for t in range(k): a0, a1 = 2 * math.pi * (t + .06) / k, 2 * math.pi * (t + .94) / k; am = (a0 + a1) / 2; P = [(cx + math.cos(a0) * r0 * w, cy + math.sin(a0) * r0 * w), (cx + math.cos(a0) * r1 * w * .93, cy + math.sin(a0) * r1 * w * .93), (cx + math.cos(am) * r1 * w, cy + math.sin(am) * r1 * w), (cx + math.cos(a1) * r1 * w * .93, cy + math.sin(a1) * r1 * w * .93), (cx + math.cos(a1) * r0 * w, cy + math.sin(a1) * r0 * w)]; d.polygon(P, fill=255); e.polygon(P, fill=int(v[ring_ * 14 + t]))
            q = w * .13; P = [(cx + w / 2, cy + w / 2 - q), (cx + w / 2 + q, cy + w / 2), (cx + w / 2, cy + w / 2 + q), (cx + w / 2 - q, cy + w / 2)]; d.polygon(P, fill=255); e.polygon(P, fill=int(v[55]))
    m = np.asarray(im.resize((s, s), Image.LANCZOS), float) / 255; g = np.asarray(idm.resize((s, s), Image.NEAREST), float) / 255; cl = noise(s, s, 8, 8, 4, 2)[..., None]; gold = mixc('#8c5a26', '#d8a850', cl[..., 0]); gl = mixc('#a9b7bd', '#eaf0f0', g); gl = np.where((g > .86)[..., None], srgb('#b23a3a'), gl); gl = np.where((g < .14)[..., None], srgb('#2f7f8c'), gl); a = gold * (1 - m[..., None]) + gl * m[..., None]
    Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(f'{OUT}/t-mirror.webp', quality=86, method=6); tx = (np.sin(g * 91) * .30) * m; ty = (np.cos(g * 57) * .30) * m; h = -m * .4; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 2 + tx; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 2 + ty; Image.fromarray((np.clip(np.stack([.5 - gx * .5, .5 + gy * .5, .34 - .28 * m], 2), 0, 1) * 255).astype('u1')).save(f'{OUT}/n-mirror.webp', quality=92, method=6); print('mirror')
def panels():      # riveted steel sheets, 2 m
    n = noise(S, S, 3, 3, 6, 4); st = noise(S, S, 60, 4, 4, 8); e = np.minimum(edge(X * 2, .008), edge(Y * 1, .004)); a = mixc('#4a545c', '#6c777e', n) * (.86 + .28 * st[..., None]) * (.35 + .65 * e[..., None]); h = e * .5
    for cx in np.arange(0, 2) / 2:
        for x in (cx + .035, cx + .465):
            for y in np.arange(.04, 1, .115): d = np.hypot(((X - x + .5) % 1 - .5), ((Y - y + .5) % 1 - .5)) / .009; b = np.clip(1.4 - d, 0, 1); h = np.maximum(h, h + b * .4); a *= (1 + .22 * b)[..., None]
    a = np.where((np.abs(Y - .72) < .035)[..., None], srgb('#c79a2c') * (.7 + .5 * n[..., None]), a); save('panels', a, h, .42 + .24 * n, 5)
def boxes():      # a wall of deposit boxes, 2 m
    n = 8; m = 10; u, v = X * n, Y * m; e = np.minimum(edge(u, .035), edge(v, .045)); i, j = np.floor(u).astype(int), np.floor(v).astype(int); r = np.random.default_rng(5).random((m, n)); cl = noise(S, S, 5, 5, 5, 3); a = mixc('#8d7a4c', '#c3a765', cl) * (.86 + .22 * r[j, i])[..., None] * (.25 + .75 * e[..., None]); fu, fv = u % 1, v % 1; k = np.hypot((fu - .5) * 1.25, fv - .60); key = k < .10; a[key] = srgb('#54451f'); a[(k < .035)] = srgb('#15110a'); pl = (np.abs(fu - .5) < .20) & (np.abs(fv - .26) < .09); a[pl] = srgb('#e9dfc4') * .9; save('boxes', a, e * .6 + np.where(key, .15, 0) + np.where(pl, .1, 0), .30 + .16 * cl, 5)
# ---- fine grain for everything that stands: R veins, G wood, B rough grain, A weave (as brightness around .5)
def grain():
    s = 512; v = veins(s, 4, 11, 14); w = noise(s, s, 3, 48, 5, 2) * .7 + noise(s, s, 8, 160, 2, 3) * .3; g = noise(s, s, 24, 24, 4, 4); y, x = np.mgrid[0:s, 0:s]; c = .5 + .22 * np.sin(x * math.pi / 2) + .22 * np.sin(y * math.pi / 2); f = lambda q: np.clip((q - np.percentile(q, 1)) / (np.percentile(q, 99) - np.percentile(q, 1)), 0, 1); Image.fromarray((np.stack([np.clip(v * 1.6, 0, 1), f(w), f(g * .6 + c * .4)], 2) * 255).astype('u1')).save(f'{OUT}/grain.webp', quality=90, method=6); print('grain')
# ---- eight paintings in one sheet (4 x 2), oil on canvas
def art():
    W, H = 512, 384; sheet = Image.new('RGB', (W * 4, H * 2)); r = np.random.default_rng(21); yy, xx = np.mgrid[0:H, 0:W]
    def sky(a, b, c): t = (yy / H)[..., None]; return np.where(t < .5, srgb(a) * (1 - t * 2) + srgb(b) * t * 2, srgb(b) * (2 - t * 2) + srgb(c) * (t * 2 - 1))
    def hill(im, base, amp, col, seed, f=3): q = noise(W, 4, f, 1, 5, seed)[0]; y = base * H - (q - .5) * amp * H; m = yy > y[None]; k = np.clip((yy - y[None]) / (H * .3), 0, 1)[..., None]; im[m] = (srgb(col) * (1 - .35 * k))[m]; return y
    def dab(im): 
        out = im.copy()
        for k in range(5200): x, y = r.integers(0, W), r.integers(0, H); c = im[y, x] * r.uniform(.88, 1.14); L = r.integers(4, 15); x1 = min(W, x + L); y1 = min(H, y + r.integers(2, 4)); out[y:y1, x:x1] = c
        return out * (.93 + .14 * noise(W, H, 90, 70, 2, 5)[..., None])
    def sun(im, x, y, q, c): d = np.hypot(xx - x * W, yy - y * H); im[:] = im + (srgb(c) - im) * np.clip(np.exp(-(d / (q * W * 2.4)) ** 2) * .55, 0, 1)[..., None]; im[d < q * W] = srgb(c)
    def pil(im, f): p = Image.fromarray(np.clip(im, 0, 255).astype('u1')); f(ImageDraw.Draw(p)); return np.asarray(p, float).copy()
    def palace(d, x, y, k, c, lit):
        d.rectangle([x - 90 * k, y - 46 * k, x + 90 * k, y], fill=c)
        for q, h, w in ((-90, 74, 13), (90, 74, 13), (-45, 60, 11), (45, 60, 11), (0, 84, 22)): d.rectangle([x + (q - w) * k, y - h * k, x + (q + w) * k, y], fill=c); d.pieslice([x + (q - w * 1.15) * k, y - (h + w * 1.3) * k, x + (q + w * 1.15) * k, y - (h - w) * k], 180, 360, fill=c); d.line([x + q * k, y - (h + w * 1.3) * k, x + q * k, y - (h + w * 2.1) * k], fill=c, width=max(1, int(2 * k)))
        for i in range(-7, 8): d.pieslice([x + (i * 12 - 4) * k, y - 30 * k, x + (i * 12 + 4) * k, y - 18 * k], 180, 360, fill=lit); d.rectangle([x + (i * 12 - 4) * k, y - 24 * k, x + (i * 12 + 4) * k, y - 10 * k], fill=lit)
    def tree(d, x, y, k, c, t): d.line([x, y, x, y - 70 * k], fill=t, width=int(7 * k)); [d.ellipse([x + a * k - 26 * k, y - 80 * k + b * k - 20 * k, x + a * k + 26 * k, y - 80 * k + b * k + 20 * k], fill=c) for a, b in ((0, 0), (-24, 10), (24, 9), (-10, -18), (14, -16))]
    P = []
    a = sky('#23406b', '#c8704a', '#f0c070'); sun(a, .62, .5, .05, '#ffe9a8'); hill(a, .66, .25, '#7a4a58', 1); hill(a, .78, .2, '#4a2f42', 2, 4); a = pil(a, lambda d: palace(d, 170, 262, 1.1, '#2e1f33', '#ffcf6a')); P.append(a)
    a = sky('#0d1b3a', '#24477a', '#3d6f97'); sun(a, .3, .24, .055, '#f6f1d8'); hill(a, .6, .2, '#16304f', 3); a[yy > H * .7] = (srgb('#1b4468') * (1 + .35 * np.sin(yy * .5 + np.sin(xx * .03) * 2)[..., None] * np.exp(-((xx - .3 * W) / 60.) ** 2)[..., None]))[yy > H * .7]; a = pil(a, lambda d: (d.polygon([(300, 290), (420, 290), (400, 312), (320, 312)], fill='#120d10'), d.polygon([(355, 288), (355, 190), (412, 284)], fill='#d9c9a0'))); P.append(a)
    a = np.ones((H, W, 3)) * srgb('#a63a24'); a = pil(a, lambda d: ([d.ellipse([256 + math.cos(t) * 150 - 22, 300 - abs(math.sin(t)) * 210 - 30, 256 + math.cos(t) * 150 + 22, 300 - abs(math.sin(t)) * 210 + 30], fill='#14785f') for t in np.linspace(.1, 3.04, 15)], [d.ellipse([256 + math.cos(t) * 150 - 10, 300 - abs(math.sin(t)) * 210 - 12, 256 + math.cos(t) * 150 + 10, 300 - abs(math.sin(t)) * 210 + 12], fill='#e2b13c') for t in np.linspace(.1, 3.04, 15)], [d.line([256, 300, 256 + math.cos(t) * 150, 300 - abs(math.sin(t)) * 210], fill='#0f5a4c', width=5) for t in np.linspace(.1, 3.04, 15)], d.ellipse([216, 225, 296, 345], fill='#1d4f9c'), d.line([256, 240, 268, 160], fill='#1d4f9c', width=24), d.ellipse([250, 138, 290, 172], fill='#1d4f9c'), d.rectangle([0, 340, W, H], fill='#d8a24a'))); P.append(a)
    a = sky('#86b3c4', '#cfdcc8', '#e9dfae'); hill(a, .55, .3, '#7f9d8e', 7); hill(a, .7, .18, '#5c8550', 8, 5); a[yy > H * .80] = srgb('#c8b45a'); a = pil(a, lambda d: [tree(d, x, y, k, c, '#4a3020') for x, y, k, c in ((90, 330, 1.4, '#2f5a2c'), (400, 320, 1.6, '#3d6b30'), (240, 300, .9, '#48783a'))]); P.append(a)
    a = sky('#e6c27a', '#eeb06a', '#d9805a'); hill(a, .62, .12, '#c46a3e', 9, 2); hill(a, .74, .1, '#9c4a30', 10, 2); a = pil(a, lambda d: [(d.ellipse([x, 238, x + 66 * k, 238 + 44 * k], fill='#3a221c'), d.ellipse([x + 20 * k, 222, x + 46 * k, 260], fill='#3a221c'), d.line([x + 60 * k, 252, x + 84 * k, 214], fill='#3a221c', width=9), d.ellipse([x + 76 * k, 204, x + 100 * k, 220], fill='#3a221c'), [d.line([x + q * k, 262, x + (q - 3) * k, 312], fill='#3a221c', width=6) for q in (12, 22, 46, 56)]) for x, k in ((60, 1), (200, 1.05), (340, .95))]); P.append(a)
    a = np.ones((H, W, 3)) * srgb('#20352f'); a = pil(a, lambda d: ([d.ellipse([256 + math.cos(t) * q - 34, 190 + math.sin(t) * q * .8 - 24, 256 + math.cos(t) * q + 34, 190 + math.sin(t) * q * .8 + 24], fill=c) for q, c, n in ((120, '#d86a7c', 11), (78, '#eda0a0', 8), (36, '#f6d6b8', 5)) for t in np.linspace(0, 6.28, n, endpoint=False)], d.polygon([(200, 300), (312, 300), (296, 372), (216, 372)], fill='#2f6fa0'))); P.append(a)
    a = sky('#4a6f9a', '#a8c0cc', '#dfe6dc'); y1 = hill(a, .52, .7, '#dfe8ee', 12, 3); hill(a, .70, .4, '#8aa3b8', 13, 4); hill(a, .84, .2, '#39546a', 14, 5); P.append(a)
    a = sky('#1a1530', '#3a2350', '#7a3a52'); a = pil(a, lambda d: ([d.ellipse([x, y, x + 3, y + 3], fill='#ffeec0') for x, y in zip(r.integers(0, W, 60), r.integers(0, 200, 60))], palace(d, 256, 330, 1.9, '#140d1c', '#ffb84a'))); P.append(a)
    for i, a in enumerate(P): sheet.paste(Image.fromarray(np.clip(dab(np.asarray(a, float)), 0, 255).astype('u1')), (i % 4 * W, i // 4 * H))
    sheet.resize((1024, 384), Image.LANCZOS).save(f'{OUT}/art.webp', quality=86, method=6); print('art')
if __name__ == '__main__':
    for f in (marble, inlay, wood, terrazzo, concrete, steel, plaster, mirror, panels, boxes, grain, art): f()
    persian('rug', '#6e1626', '#e0cfa6', '#c79a4a', '#1f3c5c', 0); persian('runner', '#7a1622', '#e0cfa6', '#c79a4a', '#1d2f4a', 1)
    names = ['marble', 'inlay', 'wood', 'terrazzo', 'concrete', 'steel', 'rug', 'runner', 'plaster', 'mirror', 'panels', 'boxes']; c = Image.new('RGB', (1600, 1200)); [c.paste(Image.open(f'{OUT}/t-{n}.webp').resize((390, 390)), (i % 4 * 400, i // 4 * 400)) for i, n in enumerate(names)]; c.save('/tmp/tex.jpg')
