"""Surface textures for the forts: 14 tiling pictures (1024 px), packed into two strips. All made from noise and geometry.
  python textures.py out_dir"""
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
N = 1024; R = np.random.default_rng(11)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); U, W = xx / N, yy / N
def noise(b, lo=1, hi=512, seed=0, sx=1, sy=1):
    """tiling noise; b = how fast fine detail fades; result has mean 0 and spread 1"""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; fy, fx = np.meshgrid(f, f, indexing='ij'); k = np.hypot(fx * sx, fy * sy); k0 = np.hypot(fx, fy); a = np.where((k0 >= lo) & (k0 <= hi), 1 / np.maximum(k, .5) ** b, 0); z = np.fft.ifft2(np.fft.fft2(r.normal(size=(N, N))) * a).real; return ((z - z.mean()) / z.std()).astype(np.float32)
def relief(h, k=1.): gx = np.roll(h, 1, 1) - np.roll(h, -1, 1); gy = np.roll(h, 1, 0) - np.roll(h, -1, 0); return np.clip(1 + k * (gx * .55 + gy * .83), .35, 1.7)   # lit from the upper left
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rgb(l, c=(1, 1, 1)): return l[..., None] * np.array(c, np.float32)
def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def wrapdraw(f, mode='RGB', bg=0, S=2):
    im = Image.new(mode, (N * S, N * S), bg); d = ImageDraw.Draw(im); f(d, S); return im.resize((N, N), Image.LANCZOS)
def blocks(rows, cuts, gap, seed):
    """running bond: distance to the nearest joint, and a random number per block"""
    r = np.random.default_rng(seed); d = np.zeros((N, N), np.float32); idn = np.zeros((N, N), np.float32); ed = np.cumsum([0] + rows) / sum(rows) * N; wb = noise(1.6, 2, 60, seed) * 1.6
    for j in range(len(rows)):
        m = (yy >= ed[j]) & (yy < ed[j + 1]); n = cuts; w = r.uniform(.75, 1.3, n); c = np.cumsum(w) / w.sum() * N; c = np.concatenate([[0], c]); off = r.uniform(0, N); x = (xx + off) % N; i = np.clip(np.searchsorted(c, x[m], 'right') - 1, 0, n - 1); xm = x[m]; dx = np.minimum(xm - c[i], c[i + 1] - xm); dy = np.minimum(yy[m] - ed[j], ed[j + 1] - yy[m]); d[m] = np.minimum(dx, dy) + wb[m]; idn[m] = r.uniform(0, 1, n)[i]
    return d, idn
def stone():
    d, i = blocks([1, 1.15, .9, 1.1, 1, .85], 3, 4, 3); n = noise(1.7, 2, 400, 5); f = noise(.7, 30, 500, 6); h = ss(1, 9, d) * 3 + n * .5 + f * .35; pit = ss(1.7, 2.6, noise(1., 20, 200, 9)); l = (.80 + .10 * (i - .5) + n * .035 + f * .03) * relief(h, .30) * (.55 + .45 * ss(0, 5, d)) * (1 - .25 * pit); st = ss(.6, 2.2, noise(1.8, 1, 60, 8, 3, .4)); o = rgb(l); o *= 1 - st[..., None] * np.array([.10, .15, .18]); o *= 1 + (i - .5)[..., None] * np.array([.10, .02, -.06]); return o
def pave():
    d, i = blocks([1.2, .8, 1, 1.1, .9], 4, 4, 21); n = noise(1.8, 2, 300, 22); f = noise(.6, 40, 500, 23); h = ss(1, 7, d) * 2.4 + n * .5 + f * .3; l = (.80 + .15 * (i - .5) + n * .04 + f * .025) * relief(h, .30); dust = ss(-.3, 1.4, noise(2, 1, 40, 24)) * .5 + .5 * (1 - ss(0, 7, d)); o = rgb(l); o = o * (1 - .45 * dust[..., None]) + .45 * dust[..., None] * np.array([.90, .79, .62]) * (1 + f[..., None] * .03); return o
def sand():
    n = noise(2, 1, 200, 31); f = noise(.35, 60, 512, 32); w = noise(1.9, 2, 30, 34); rp = np.sin((W * 26 + w * .18 + U * 2) * 2 * math.pi) * ss(-.4, 1., noise(2, 1, 12, 35)); peb = ss(2.3, 3.0, noise(.8, 60, 260, 36)); h = rp * .5 + f * .55 + n * .6 + peb * 2; l = (.82 + n * .035 + f * .035) * relief(h, .16); o = rgb(l); o *= 1 - peb[..., None] * np.array([.12, .16, .2]); return o
def plaster():
    n = noise(2, 1, 200, 41); f = noise(.8, 20, 500, 42); s = noise(1.8, 1, 60, 43, 4, .35); c = np.abs(noise(1.5, 2, 120, 44)); cr = ss(.022, 0, c) * ss(.2, 1, noise(2, 1, 10, 45)); l = (.86 + n * .035 + f * .012 - .06 * ss(.6, 2, s)) * relief(n * .8 + f * .3, .12) * (1 - .4 * cr); chip = ss(1.9, 2.05, noise(1.7, 3, 90, 46)); o = rgb(l); o = o * (1 - chip[..., None]) + chip[..., None] * np.array([.66, .52, .40]) * relief(f, .2)[..., None]; return o
def flower(d, S, x, y, r, pet, col, core, n=8, rot=0):
    for k in range(n): a = rot + k * 2 * math.pi / n; cx, cy = x + math.cos(a) * r * .62, y + math.sin(a) * r * .62; q = r * .36; d.ellipse([(cx - q) * S, (cy - q) * S, (cx + q) * S, (cy + q) * S], col)
    d.ellipse([(x - r * .32) * S, (y - r * .32) * S, (x + r * .32) * S, (y + r * .32) * S], core)
def leaf(d, S, x, y, a, l, w, col):
    p = []; 
    for t in np.linspace(0, 1, 9): q = math.sin(t * math.pi) * w; p.append((x + math.cos(a) * l * t - math.sin(a) * q, y + math.sin(a) * l * t + math.cos(a) * q))
    for t in np.linspace(1, 0, 9): q = -math.sin(t * math.pi) * w; p.append((x + math.cos(a) * l * t - math.sin(a) * q, y + math.sin(a) * l * t + math.cos(a) * q))
    d.polygon([(u * S, v * S) for u, v in p], col)
def frieze():
    """painted niches with a flowering plant, the way palace walls in Rajasthan are done"""
    red, dred, grn, dgr, gold, ind, cr = '#b3322b', '#7c1f22', '#3f7f4c', '#275a3a', '#d9a13a', '#27457d', '#f4e6c8'
    def f(d, S):
        d.rectangle([0, 0, N * S, N * S], cr); 
        for k in range(2):
            x0 = k * 512; box = lambda a, b, c, e, col: d.rectangle([(x0 + a) * S, b * S, (x0 + c) * S, e * S], col)
            p = [(60, 860), (60, 380)] + [(60 + 392 * t, 380 - 210 * (math.sin(t * math.pi) ** .75) - 16 * abs(math.sin(t * math.pi * 7))) for t in np.linspace(0, 1, 90)] + [(452, 860)]; g = lambda q, o: [((x0 + 256 + (u - 256) * o) * S, (560 + (v - 560) * o) * S) for u, v in q]; box(18, 130, 494, 890, '#c65a3a'); d.polygon(g(p, 1.075), gold); d.polygon(g(p, 1.045), dred); d.polygon(g(p, 1), '#fbf1da')
            for sx in (0, 1):   # corners above the arch
                cx = 62 if sx == 0 else 450; flower(d, S, x0 + cx, 190, 34, 0, cr, gold, 8); 
                for a in range(5): leaf(d, S, x0 + cx, 190, (math.pi * .1 + a * .35) if sx == 0 else math.pi - (math.pi * .1 + a * .35), 62, 7, gold)
            # vase, stems, flowers
            d.polygon([((x0 + 256 + u) * S, v * S) for u, v in ((-58, 850), (58, 850), (34, 822), (62, 770), (40, 726), (-40, 726), (-62, 770), (-34, 822))], ind); d.rectangle([(x0 + 196) * S, 744 * S, (x0 + 316) * S, 754 * S], gold)
            for s_, h, bend, r, c in ((0, 330, 0, 54, red), (-1, 470, 105, 42, '#d9632e'), (1, 470, 105, 42, '#d9632e'), (-1, 600, 128, 34, red), (1, 600, 128, 34, red), (-1, 372, 62, 26, ind), (1, 372, 62, 26, ind)):
                pt = [(x0 + 256 + s_ * bend * (t ** 1.5), 730 + (h - 730) * t - (30 * math.sin(t * math.pi) if s_ else 0)) for t in np.linspace(0, 1, 20)]; d.line([(u * S, v * S) for u, v in pt], dgr, 6 * S)
                for t in range(4, 18, 3): u, v = pt[t]; leaf(d, S, u, v, -math.pi / 2 + (.9 if t % 2 else -.9), 46, 9, grn)
                flower(d, S, *pt[-1], r, 0, c, gold, 10)
        for y in (0, 900):          # bands of flowers above and below
            d.rectangle([0, y * S, N * S, (y + 124) * S], dred); d.rectangle([0, (y + 8) * S, N * S, (y + 14) * S], gold); d.rectangle([0, (y + 108) * S, N * S, (y + 114) * S], gold)
            for k in range(9):
                x = k * 128; 
                if k % 2: flower(d, S, x, y + 61, 38, 0, cr, gold, 8)
                else: flower(d, S, x, y + 61, 38, 0, '#e08a3c', dred, 6)
                for a in (-.35, .35, math.pi - .35, math.pi + .35): leaf(d, S, x + 64, y + 61, a, 34, 7, '#6fa06a')
    a = np.asarray(wrapdraw(f), np.float32) / 255; n = noise(1.8, 1, 200, 51); f2 = noise(.7, 20, 500, 52); wear = ss(1.1, 1.9, noise(1.5, 3, 160, 53)) * .55; a = a * (1 + n[..., None] * .05 + f2[..., None] * .03); return a * (1 - wear[..., None]) + wear[..., None] * np.array([.86, .75, .60])
def jali():
    """pierced stone screen: eight-point stars"""
    n = 6; u, v = (U * n) % 1 - .5, (W * n) % 1 - .5; a = np.arctan2(v, u); r = np.hypot(u, v); q = 8; k = np.cos((a % (2 * math.pi / q)) - math.pi / q); s1 = r * k * 1.; k2 = np.cos(((a + math.pi / q) % (2 * math.pi / q)) - math.pi / q); star = np.maximum(np.maximum(abs(u), abs(v)), (abs(u) + abs(v)) * .7071); star = np.minimum(star, r * k2 * .97); u2, v2 = (U * n + .5) % 1 - .5, (W * n + .5) % 1 - .5; dia = np.maximum(abs(u2) , abs(v2)) * .3 + (abs(u2) + abs(v2)) * .7; hole = np.maximum(ss(.345, .315, star), ss(.175, .15, dia)); ring = ss(.03, 0, abs(star - .20)) * ss(.36, .30, star) * 0; sp = ss(.022, .012, np.minimum(abs(u * math.sin(math.pi / 8 * 0) - v), abs(u))) * 0; h = (1 - hole) * 5; l = (.84 + noise(1.5, 2, 300, 61) * .03) * relief(h + noise(.7, 30, 400, 62) * .2, .13); dk = np.roll(np.roll(hole, 5, 0), 5, 1); l = l * (1 - hole) + hole * (.10 + .10 * (1 - dk)); return rgb(l)
def wood():
    n = 6; i = np.floor(U * n); d = np.minimum((U * n) % 1, 1 - (U * n) % 1); o = np.random.default_rng(71).uniform(0, 1, n)[i.astype(int)]; g = np.zeros((N, N), np.float32); base = noise(1.2, 2, 400, 72, .12, 2.6); g = np.take_along_axis(base, ((yy + o * N) % N).astype(int), 0); l = (.74 + .22 * (o - .5) + g * .075) * relief(ss(0, .05, d) * 3 + g * .5, .22) * (.4 + .6 * ss(0, .035, d)); 
    for k in range(n):
        for y in (90, 600): q = np.hypot(xx - (k + .5) * N / n, yy - y); l = np.where(q < 11, .28 + .35 * ss(11, 3, np.hypot(xx - (k + .5) * N / n + 3, yy - y + 3)), l)
    return rgb(l, (1.04, .98, .90))
def cloth():
    """hand-block print: small flowers in rows, gold line near one edge; tinted in the game"""
    def f(d, S):
        for j in range(8):
            for i in range(8): x, y = i * 128 + (64 if j % 2 else 0) + 32, j * 128 + 64; flower(d, S, x, y, 24, 0, 255, 120, 6); [leaf(d, S, x, y + 22, a, 24, 5, 200) for a in (.6, math.pi - .6)]; d.ellipse([(x + 60) * S, (y - 4) * S, (x + 68) * S, (y + 4) * S], 220)
    m = np.asarray(wrapdraw(f, 'L'), np.float32) / 255; wv = 1 + .05 * np.sin(xx * math.pi / 2) * np.cos(yy * math.pi / 2) + noise(1.9, 1, 60, 81) * .03; o = rgb(np.full((N, N), .80, np.float32) * wv); return o * (1 - m[..., None]) + m[..., None] * np.array([1.25, 1.10, .72]) * wv[..., None]
def leaves():
    r = np.random.default_rng(91); im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for k in range(9): a = r.uniform(0, 6.28); d.line([(512, 512), (512 + math.cos(a) * 390, 512 + math.sin(a) * 390)], (96, 78, 58, 255), 9)
    L_ = []
    for k in range(17):      # twigs, each with its own leaves
        a = k * 2.4 + r.uniform(-.3, .3); l = r.uniform(250, 440); p = [(512 + math.cos(a + .5 * t) * l * t, 512 + math.sin(a + .5 * t) * l * t) for t in np.linspace(0, 1, 9)]; d.line(p, (92, 74, 54, 255), 6)
        for j in range(26): t = r.uniform(.22, 1.04); x, y = 512 + math.cos(a + .5 * t) * l * t, 512 + math.sin(a + .5 * t) * l * t; L_.append((r.uniform(), x + r.normal(0, 14), y + r.normal(0, 14), a + .5 * t + r.choice([-1, 1]) * r.uniform(.3, 1.2)))
    for t, x, y, a2 in sorted(L_): l = r.uniform(58, 96); w = l * r.uniform(.17, .24); b = .46 + .46 * t + r.uniform(-.06, .08); c = tuple(int(np.clip(v, 0, 1) * 255) for v in (b * .92, b, b * .62)); leaf(d, 1, x, y, a2, l, w, (*c, 255)); d.line([(x, y), (x + math.cos(a2) * l * .9, y + math.sin(a2) * l * .9)], tuple(min(255, int(v * 1.22)) for v in c) + (255,), 2)
    a = np.asarray(im, np.float32) / 255; al = a[..., 3]; c = a[..., :3]; bl = np.asarray(im.filter(ImageFilter.GaussianBlur(16)), np.float32) / 255; c = np.where(al[..., None] > .5, c, np.clip(bl[..., :3] / np.maximum(bl[..., 3:], .05), 0, 1) if True else 0); return np.concatenate([c, al[..., None]], 2)
def marble():
    d, i = blocks([1, 1, 1, 1], 3, 3, 101); v = np.abs(noise(1.7, 1, 120, 102)); v2 = np.abs(noise(1.6, 2, 200, 103)); l = .90 + .05 * (i - .5) - .16 * ss(.10, 0, v) * ss(-.5, 1, noise(2, 1, 8, 104)) - .06 * ss(.07, 0, v2) + noise(2, 1, 60, 105) * .012; l *= .78 + .22 * ss(-1, 3.5, d); return rgb(l, (1, .985, .96))
def mud():
    n = noise(1.9, 1, 300, 111); f = noise(.7, 20, 500, 112); h = n + f * .3; 
    def s(d, S):
        r = np.random.default_rng(3)
        for k in range(700): x, y, a, l = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 3.14), r.uniform(12, 40); d.line([(x * S, y * S), ((x + math.cos(a) * l) * S, (y + math.sin(a) * l) * S)], int(r.uniform(120, 255)), 2 * S)
    st = np.asarray(wrapdraw(s, 'L'), np.float32) / 255; hand = np.sin(np.hypot((U * 5) % 1 - .5, (W * 5 + np.floor(U * 5) * .5) % 1 + .2) * 46) * ss(.3, 0, abs((U * 5) % 1 - .5) - .15); l = (.80 + n * .04 + f * .02 + st * .10) * relief(h * .8 + hand * .7, .20); return rgb(l, (1, .985, .96))
def rug():
    c = [srgb(x) for x in ('#8e1f2a', '#e8d3a0', '#20406b', '#c8792a', '#8e1f2a', '#e8d3a0', '#2f6b57', '#e8d3a0')]; o = np.zeros((N, N, 3), np.float32); zz = np.abs(((U * 16) % 1) - .5) * .030; y = (W + zz) % 1; b = np.floor(y * 16).astype(int) % 8; 
    for k in range(8): o[b == k] = c[k]
    di = np.abs((U * 8) % 1 - .5) + np.abs((W * 8) % 1 - .5) * 1.; m = (di < .24) & ((np.floor(W * 8) % 2) == 0); o[m] = c[1]; o[(di < .13) & ((np.floor(W * 8) % 2) == 0)] = c[3]; wv = 1 + .16 * np.sin(yy * math.pi / 3) + noise(.4, 80, 500, 121) * .05; return o * wv[..., None]
def thatch():
    n = noise(1.1, 2, 500, 131, .07, 3); row = (W * 5 + noise(1.6, 2, 60, 132) * .05) % 1; l = (.70 + n * .13) * (.55 + .6 * row) * relief(n * .8, .25); return rgb(l, (1.05, .96, .78))
def marigold():
    o = np.zeros((N, N, 3), np.float32); r = np.random.default_rng(141); g = 8; best = np.full((N, N), 9.); idx = np.zeros((N, N), int); cs = []
    for j in range(g):
        for i in range(g):
            x, y = (i + .5 + r.uniform(-.1, .1) + (j % 2) * .5) * N / g, (j + .5 + r.uniform(-.1, .1)) * N / g; dx = (xx - x + N / 2) % N - N / 2; dy = (yy - y + N / 2) % N - N / 2; d = np.hypot(dx, dy) / (N / g) ; a = np.arctan2(dy, dx); d2 = d * (1 + .07 * np.sin(a * 12 + d * 20)); m = d2 < best; best = np.where(m, d2, best); ph = np.sin(d * 42 + np.sin(a * 13) * 1.1) ; c = srgb('#f28a12') if (i + j) % 3 else srgb('#f7bd1e'); o[m] = (c * (1.12 - d[..., None] * .95 + ph[..., None] * .11))[m]
    return o * np.clip(1.35 - best * .9, .3, 1.1)[..., None]
L = [stone, pave, sand, plaster, frieze, jali, wood, cloth, leaves, marble, mud, rug, thatch, marigold]
if __name__ == '__main__':
    out = sys.argv[1]; S = [Image.new('RGBA', (N, N * 7)) for _ in range(2)]; avg = []
    for i, f in enumerate(L):
        a = np.clip(f(), 0, 1.0); 
        if a.shape[2] == 3: a = np.concatenate([a, np.ones((N, N, 1))], 2)
        w = a[..., 3:]; lin = np.where(a[..., :3] <= .04045, a[..., :3] / 12.92, ((a[..., :3] + .055) / 1.055) ** 2.4); avg.append([round(float(x), 3) for x in (lin * w).sum((0, 1)) / w.sum()]); S[i // 7].paste(Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA'), (0, i % 7 * N)); print(f.__name__, avg[-1], flush=True)
    for k in range(2): S[k].save(f'{out}/surf{k}.webp', quality=80, method=5)
    import json; json.dump(avg, open(f'{out}/surf.json', 'w'))
    P = Image.new('RGB', (7 * 256, 512)); [P.paste(S[i // 7].crop((0, i % 7 * N, N, i % 7 * N + N)).convert('RGB').resize((256, 256)), (i % 7 * 256, i // 7 * 256)) for i in range(14)]; P.save('/tmp/w/surf.png')
