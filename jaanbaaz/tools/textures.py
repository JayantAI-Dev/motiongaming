"""Surfaces: photo scans (CC0, ambientCG and friends, from the MatSynth collection on Hugging Face) worked into floors and walls: brass strips in terrazzo, tie holes in shuttered concrete, glazed metro tiles, slatted wood ceilings.
  python -I textures.py scans_dir out_dir [name ...]     scans_dir holds <name>.<basecolor|normal|roughness>
Each surface becomes two pictures: t-<name> colour, t-<name>-n normal x, normal y, roughness."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
S = 1024
def H(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2
def rd(n, k): return np.asarray(Image.open(f'{src}/{n}.{k}').convert('RGB' if k != 'roughness' else 'L').resize((S, S), Image.LANCZOS), float) / 255
def scan(n): return rd(n, 'basecolor') ** 2.2, rd(n, 'normal')[..., :2] * 2 - 1, rd(n, 'roughness')
def noise(seed, f, o=5):
    r = np.random.default_rng(seed); s = 0; a = 1; t = 0
    for i in range(o):
        n = f * 2 ** i
        if n > 256: break
        g = np.pad(r.random((n, n)), 3, mode='wrap'); xs = (np.arange(S) + .5) / S * n + 2.5; from scipy.ndimage import map_coordinates as mc
        s = s + a * mc(g, np.meshgrid(xs, xs, indexing='ij'), order=3, mode='nearest'); t += a; a *= .52
    return s / t
def nm(h, k): return np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k], -1)
def mix(a, b, t): return a * (1 - t[..., None]) + b * t[..., None] if np.ndim(a) == 3 else a * (1 - t) + b * t
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
y, x = np.mgrid[0:S, 0:S] / S
def full(h): return np.ones((S, S, 3)) * H(h)
def save(n, c, N, r, size=1024, q=84):
    f = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('u1')).resize((size, size), Image.LANCZOS)
    f(np.clip(c, 0, 1) ** (1 / 2.2)).save(f'{out}/t-{n}.webp', quality=q, method=6); f(np.dstack([N * .5 + .5, r])).save(f'{out}/t-{n}-n.webp', quality=q + 4, method=6); print(n, flush=True)
def edge(t, n): f = (t * n) % 1; return np.minimum(f, 1 - f) / n      # distance to the nearest of n lines, 0..1 over the picture
n1, n2, n3 = (noise(1, 3), noise(2, 5), noise(3, 12, 4)) if __name__ == '__main__' else (0, 0, 0)
def terr():     # pale terrazzo in 1.5 m bays with brass strips (3 m)
    c, N, r = scan('acg_terrazzo_008'); c = c * np.array([1.0, .97, .92]) * (.92 + .14 * n1)[..., None]; e = np.minimum(edge(x, 2), edge(y, 2)); b = ss(.0016, .0010, e); c = mix(c, full('#c79a4c'), b); return c, N * .25, np.clip(.13 + .07 * n2 + .05 * (n3 > .56) + b * .12, 0, 1)
def gran():     # dark polished granite slabs, 75 cm (3 m)
    c, N, r = scan('0935_granite_001'); e = np.minimum(edge(x, 4), edge(y, 4)); cid = np.random.default_rng(4).random((4, 4))[(y * 4).astype(int), (x * 4).astype(int)]; c = c * .62 * (.82 + .36 * cid)[..., None]; j = ss(.0022, .0010, e); c = mix(c, full('#1c1d1f'), j); return c, N * .15 + nm(gaussian_filter(-j, 1), .8), np.clip(.12 + .06 * n2 + .04 * cid + j * .5, 0, 1)
def pane():     # white aluminium panels 1.2 x 2.4 (2.4 m)
    c, N, r = scan('acg_metal_009'); ex, ey = edge(x, 2), edge(y, 1); j = np.maximum(ss(.0045, .003, ex), ss(.0045, .003, ey)); lip = np.maximum(ss(.010, .004, ex), ss(.010, .004, ey)); c = full('#dfe1dd') * (.93 + .1 * n2)[..., None]; c = mix(c, full('#2c2f31'), j); sm = ss(.62, .8, n1) * .10; return c * (1 - sm)[..., None], N * .10 + nm(gaussian_filter(-lip, 2, mode='wrap'), 1.6), np.clip(.34 + .10 * n3 + j * .5, 0, 1)
def slat():     # warm oak slats, dark gaps (1.2 m)
    im = np.asarray(Image.open(wood).convert('RGB').resize((S, S)), float) / 255; l = im.mean(2); l = l / gaussian_filter(l, 60, mode='wrap'); k = 8; f = (x * k) % 1; id_ = (x * k).astype(int); sh = np.random.default_rng(9).random(k); L = np.stack([np.roll(l[:, i], int(sh[id_[0, i]] * S)) for i in range(S)], 1); g = np.minimum(f, 1 - f); gap = ss(.10, .075, g); r_ = ss(.075, .17, g); c = full('#b07a44') * (np.clip(L, .5, 1.5) ** .8 * (.82 + .3 * sh[id_]))[..., None] * (.55 + .45 * r_)[..., None]; c = mix(c, full('#17120d'), gap); return c, nm(gaussian_filter(r_ + .06 * L, 1.2, mode='wrap'), 3.0), np.clip(.46 + .2 * n3 + gap * .4, 0, 1)
def tiles(ca, cb, band, nx, ny):
    def f():
        c, N, r = scan('acg_tiles_036'); row = (y * ny).astype(int); off = 0; col_ = ((x * nx + off) % nx).astype(int); cid = np.random.default_rng(12).random((ny, nx))[row, col_]; ex = edge(x, nx); ey = edge(y, ny); e = np.minimum(ex, ey); g = ss(.0022, .0012, e); bev = ss(.0065, .0015, e); c = full(ca) * (.80 + .34 * cid)[..., None]; c = mix(c, full(cb) * (.85 + .3 * cid)[..., None], (cid > .955) * 1.); 
        if band: c = np.where(((row == ny // 2) | (row == ny // 2 - 1))[..., None], full(band) * (.85 + .25 * cid)[..., None], c)
        c = mix(c, full('#8b877c'), g); tl = np.random.default_rng(13).normal(0, .02, (ny, nx, 2))[row, col_]; return c, nm(gaussian_filter(-bev, 1.4, mode='wrap'), 2.2) + tl * (1 - bev)[..., None] + nm(n3, 1.0) * .4, np.clip(.10 + .06 * n3 + .05 * cid + g * .6, 0, 1)
    return f
def bunk():     # shuttered concrete: 1.2 x 1.2 panels, tie holes, damp runs (2.4 m)
    c, N, r = scan('acg_concrete_041_a'); c2 = scan('acg_concrete_036')[0]; l = c.mean(2); l /= l.mean(); ex, ey = edge(x, 2), edge(y, 2); j = np.maximum(ss(.004, .0015, ex), ss(.004, .0015, ey)); cid = np.random.default_rng(3).random((2, 2))[(y * 2).astype(int), (x * 2).astype(int)]; fx, fy = (x * 2) % 1, (y * 2) % 1; hd = np.minimum.reduce([np.hypot(fx - a, fy - b) for a in (.2, .8) for b in (.2, .8)]) / 2; h = ss(.009, .0075, hd); run = np.zeros((S, S))
    for a in (.1, .4, .6, .9):
        for b in (.1, .4, .6, .9): d = (y - b) % 1; run = np.maximum(run, ss(.012, .002, np.abs(x - a + .003 * np.sin(y * 40))) * np.exp(-d * 9) * (.3 + .7 * (np.sin(a * 77 + b * 31) > 0)))
    c = full('#8d8f8b') * (np.clip(l, .4, 1.7) ** .9 * (.80 + .3 * cid) * (.72 + .5 * n2))[..., None]; c = mix(c, c * np.array([.55, .45, .34]), run * .7); c = mix(c, c * .25, np.maximum(j * .7, h)); c = c * (1 - .35 * ss(.55, .75, n1))[..., None]; return c, N * .7 + nm(gaussian_filter(-(h * 2 + j), 1.2, mode='wrap'), 1.6), np.clip(.62 + .3 * (n2 - .5) - .25 * ss(.55, .75, n1), 0, 1)
def bfloor():     # painted, worn concrete that holds a little water (4 m)
    c, N, r = scan('acg_concrete_016'); l = c.mean(2); l /= l.mean(); w = ss(.5, .62, n1 * .7 + n3 * .3); c = full('#6f7a78') * (np.clip(l, .5, 1.5) * (.7 + .5 * n2))[..., None]; c = mix(c, full('#8b867c') * (.6 + .6 * n3)[..., None], ss(.54, .6, n2 * .6 + n3 * .4) * .8); c = mix(c, c * .55, w); return c, N * .5 * (1 - w)[..., None] + nm(n3, .8) * .3 * (1 - w)[..., None], np.clip(.42 + .3 * n3 - .30 * w, .06, 1)
def asph(): c, N, r = scan('acg_asphalt_025_a'); return c * 1.5 * (.8 + .4 * n1)[..., None], N, np.clip(r * .5 + .45, 0, 1)
def acou():     # 60 cm ceiling tiles (2.4 m)
    c, N, r = scan('acg_office_ceiling_001'); e = np.minimum(edge(x, 4), edge(y, 4)); j = ss(.006, .004, e); c = full('#e4e2da') * (.94 + .08 * n3)[..., None]; pin = np.random.default_rng(2).random((S, S)) > .985; c = mix(c, c * .6, gaussian_filter(pin * 1., .7) * 1.5); c = mix(c, full('#c8c9c4'), j); return c, nm(gaussian_filter(j, 1.5, mode='wrap'), 1.5), .85 - .3 * j
def navy(): c, N, r = scan('acg_carpet_012'); l = c.mean(2); l /= l.mean(); st = ss(.015, .008, edge(x + .06 * np.sin(y * 6.283), 4)); c = full('#1f3558') * (np.clip(l, .3, 2) ** .7)[..., None]; c = mix(c, full('#c56a2c') * (np.clip(l, .3, 2) ** .7)[..., None], st); return c, N, np.full((S, S), .95)
def grat(): c, N, r = scan('acg_metal_walkway_004'); return c * np.array([1, .95, .9]), N, np.clip(r, .3, 1)
def ivory():     # white marble with a fine gold and green border every 1.2 m: the palace walls (2.4 m)
    c, N, r = scan('acg_marble_012'); l = c.mean(2); l /= l.mean(); c = full('#efe6d6') * (np.clip(l, .5, 1.3) ** .5)[..., None]; fx, fy = (x * 2) % 1, (y * 1) % 1; ex = np.minimum(fx, 1 - fx) / 2; ey = np.minimum(fy, 1 - fy); e = np.minimum(ex, ey); ln = ss(.0028, .0018, np.abs(e - .032)) + ss(.0018, .0010, np.abs(e - .042)); c = mix(c, full('#b98a35'), np.clip(ln, 0, 1)); u, v = (fx - .5) / 2, fy - .5; ang = np.arctan2(v, u); rr = np.hypot(u, v); 
    def petal(cx, cy, a, L, w): X = (u - cx) * np.cos(a) + (v - cy) * np.sin(a); Y = -(u - cx) * np.sin(a) + (v - cy) * np.cos(a); t = np.clip(X / L, 0, 1); return ss(-.0012, .0012, w * np.sin(np.pi * t ** .75) - np.abs(Y)) * (X > 0) * (X < L)
    stem = ss(.0025, .0012, np.abs(u - .010 * np.sin(v * 22))) * (v > -.02) * (v < .30); c = mix(c, full('#3f6b4c'), stem)
    for k in range(6): s = 1 if k % 2 else -1; c = mix(c, full('#4a7f58'), petal(0, .05 + k * .04, (np.pi / 2 - s * (.95 + k * .03)) - np.pi, .060, .011)); 
    for k in range(9): a = np.pi + k * np.pi / 8; c = mix(c, full('#b3392c' if k % 2 else '#d8763a'), petal(0, -.03, a, .085, .013))
    c = mix(c, full('#d9a93e'), ss(.014, .011, np.hypot(u, v + .03))); return c, N * .12 + nm(ln, .3), np.clip(.20 + .12 * n3, 0, 1)
def carve():     # rose sandstone with a carved lattice band (2.4 m)
    c, N, r = scan('acg_concrete_036'); l = c.mean(2); l /= gaussian_filter(l, 80, mode='wrap'); c = full('#c98a68') * (np.clip(l, .5, 1.5) ** .6 * (.82 + .3 * n1))[..., None]; k = 12; a = np.abs(((x + y) * k / 2) % 1 - .5); b = np.abs(((x - y) * k / 2) % 1 - .5); lat = ss(.30, .40, np.maximum(a, b)); bd = ((y > .10) & (y < .26)) * 1.; rim = ss(.006, .003, np.minimum(np.abs(y - .10), np.abs(y - .26))) + ss(.004, .002, np.abs(y - .08)) + ss(.004, .002, np.abs(y - .28)); jn = ss(.0026, .001, np.minimum(edge(x + .125 * ((y * 4).astype(int) % 2), 2), edge(y, 4))) * (1 - bd); h = lat * bd + rim * .8 + (1 - bd) - jn; c = c * (1 - .55 * bd * (1 - lat))[..., None] * (1 - .4 * jn)[..., None]; return c, N * .4 + nm(gaussian_filter(h, 1.3, mode='wrap'), 2.2), np.clip(.72 + .2 * n3, 0, 1)
def gild():     # painted palace ceiling: midnight blue, gold stars and lotus (2 m)
    c = full('#20365c') * (.8 + .35 * n2)[..., None]; k = 4; u, v = (x * k) % 1 - .5, (y * k) % 1 - .5; rr = np.hypot(u, v); th = np.arctan2(v, u); fl = ss(0, .012, .24 + .07 * np.cos(th * 8) - rr) - ss(0, .012, .20 + .06 * np.cos(th * 8) - rr) + ss(0, .012, .06 - rr) + ss(0, .012, .013 - np.abs(rr - .13)); st = ss(0, .012, .05 + .03 * np.cos(4 * np.arctan2(((v + 1) % 1) - .5, ((u + 1) % 1) - .5)) - np.hypot(((u + 1) % 1) - .5, ((v + 1) % 1) - .5)); fr = ss(.012, .006, np.minimum(np.abs(u + .5), np.abs(v + .5))) ; g = np.clip(fl + st + fr, 0, 1); c = mix(c, full('#d3a247') * (.75 + .5 * n3)[..., None], g); return c, nm(gaussian_filter(g, 1.2, mode='wrap'), .9), np.clip(.7 - .35 * g, 0, 1)
def lawnm():     # white marble floor with dark star inlay, polished (2 m)
    c, N, r = scan('acg_marble_012'); l = c.mean(2); l /= l.mean(); c = full('#e8dfd0') * (np.clip(l, .5, 1.3) ** .7)[..., None]; k = 2; u, v = (x * k) % 1 - .5, (y * k) % 1 - .5; sq = lambda a: np.maximum(np.abs(u * np.cos(a) + v * np.sin(a)), np.abs(-u * np.sin(a) + v * np.cos(a))); s8 = np.minimum(sq(0), sq(np.pi / 4)); c = mix(c, full('#7d3428'), ss(.232, .228, s8)); c = mix(c, full('#e8dfd0') * l[..., None] ** .5, ss(.205, .201, s8)); c = mix(c, full('#2f5a50'), ss(.142, .138, s8)); c = mix(c, full('#c79a4c'), ss(.05, .046, np.hypot(u, v))); e = np.minimum(np.abs(u + .5), np.abs(v + .5)); e = np.minimum(e, np.minimum(np.abs(u - .5), np.abs(v - .5))); c = mix(c, full('#39332c'), ss(.012, .009, e)); return c, N * .08, np.clip(.09 + .08 * n2 + .05 * (n3 > .57), 0, 1)
def metal(): c, N, r = scan('acg_metal_009'); l = c.mean(2); l /= l.mean(); sc = ss(.60, .72, n3) * .25; return full('#f4f4f2') * (np.clip(l, .7, 1.3) * (.86 + .18 * n2) * (1 - sc * .5))[..., None], N * .5, np.clip(.36 + .22 * n3 + sc, 0, 1)
def enamel():
    sc = np.zeros((S, S)); r = np.random.default_rng(6)
    for i in range(70): a, b, t, L = r.random() * S, r.random() * S, r.random() * 6.28, 20 + r.random() * 90; k = np.arange(int(L)); sc[(b + np.sin(t) * k).astype(int) % S, (a + np.cos(t) * k).astype(int) % S] = 1
    sc = gaussian_filter(sc, .7, mode='wrap') * 1.4; return full('#f6f5f2') * (.90 + .14 * n2)[..., None] * (1 - .3 * np.clip(sc, 0, 1))[..., None], nm(n3, 1.2) * .25, np.clip(.36 + .16 * n3 + sc * .4, 0, 1)
def cloth(): c, N, r = scan('acg_fabric_030'); l = c.mean(2); l /= l.mean(); return full('#f2f0ec') * (np.clip(l, .5, 1.5) * (.84 + .24 * n2))[..., None], N * .9, np.clip(.82 + .2 * n3, 0, 1)
def camo(tones):
    def f():
        c, N, r = scan('acg_fabric_030'); l = c.mean(2); l /= l.mean(); w = lambda a: a; m = [noise(21 + i, 5, 4) * .8 + noise(41 + i, 16, 3) * .2 for i in range(3)]; c = full(tones[0])
        for k, (q, t) in enumerate(zip(m, (.55, .56, .61))): e = ss(t - .006, t + .006, q); c = mix(c, full(tones[k + 1]), e)
        return c * (np.clip(l, .5, 1.5) * (.88 + .2 * n2))[..., None], N * .8 + nm(gaussian_filter(n3, 4), 6) * .3, np.clip(.84 + .1 * n3, 0, 1)
    return f
T = dict(terr=terr, gran=gran, pane=pane, slat=slat, mtile=tiles('#0e6b70', '#e8a13a', '#e9e2cf', 16, 8), wtile=tiles('#e9e4d6', '#d8cfbb', None, 12, 24), bunk=bunk, bfloor=bfloor, asph=asph, acou=acou, navy=navy, grat=grat, ivory=ivory, carve=carve, gild=gild, lawnm=lawnm, metal=metal, enamel=enamel, cloth=cloth, camo=camo(['#7c7450', '#4b5230', '#4a3a26', '#1f2118']), camob=camo(['#4a4038', '#2a2524', '#6a2418', '#141213']))
if __name__ == '__main__':
    src, out = sys.argv[1:3]; wood = out + '/../../hotel-savera/img/t-wood.webp'
    for n in sys.argv[3:] or T: save(n, *T[n]())
