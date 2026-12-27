"""Makes the four mountain lines: first the railway, then a mountain that fits it, then water erosion, sunlight and colour.
  python land.py out_dir [name ...]
Writes h-NAME.webp (lossless, height in two bytes), c-NAME.webp (colour), s-NAME.webp (red sunlight, green open sky) and line-NAME.bin
(the track, the shape of the ground beside it, plants)."""
import sys, os, math, json, struct, importlib.util, numpy as np
from numba import njit, prange
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
import scipy.sparse as sp, scipy.sparse.linalg as sl
here = os.path.dirname(os.path.abspath(__file__)); q = importlib.util.spec_from_file_location('gl', here + '/../../garuda-squadron/tools/land.py'); G = importlib.util.module_from_spec(q); q.loader.exec_module(G)
fbm, ridge, noise, st, col, mix = G.fbm, G.ridge, G.noise, G.st, G.col, G.mix
N, SIZE = 2048, 5120.; CELL = SIZE / N; G.CELL = CELL; LO, HI = -300., 1300.
STA = [200 + 1200 * k for k in range(7)]; L0, L1 = -120, 7680          # stations; the line starts and ends inside a tunnel
# side: where the mountain rises (1 right, -1 left). grade: [until, percent]. bridges: centre, half length, depth, kind. tunnels: from, to
P = {
 'chai': dict(seed=2, sun=(-52, 33), side=1, R=(95, 210), grade=[(1400, 1.2), (2600, 1.8), (3700, 2.6), (4900, -1.6), (6100, 1.2), (9000, -1.4)], y0=230, cloud=-62,
   bridges=[(760, 46, 30, 'stone'), (1880, 80, 46, 'stone'), (3130, 40, 26, 'girder'), (4270, 62, 38, 'stone'), (5480, 100, 58, 'stone'), (6820, 44, 30, 'girder')], tunnels=[(2100, 2215), (3330, 3420), (5790, 5900)]),
 'ghats': dict(seed=9, sun=(40, 48), side=-1, R=(80, 180), grade=[(1400, 2.6), (2600, 3.2), (3700, -1.0), (4900, 2.0), (6100, -3.4), (9000, -3.4)], y0=200, cloud=-70,
   bridges=[(640, 52, 40, 'girder'), (1730, 90, 62, 'stone'), (2950, 60, 46, 'stone'), (4240, 50, 40, 'girder'), (5300, 70, 50, 'stone'), (6720, 60, 48, 'girder')], tunnels=[(900, 1010), (1960, 2120), (3250, 3370), (5580, 5700), (6980, 7090)]),
 'deodar': dict(seed=21, sun=(118, 15), side=1, R=(75, 170), grade=[(1400, 3.4), (2600, 3.0), (3700, -4.2), (4900, -4.4), (6100, 1.6), (9000, 2.4)], y0=300, cloud=-110,
   bridges=[(830, 60, 52, 'stone'), (1860, 135, 128, 'arch'), (3080, 54, 44, 'girder'), (4300, 74, 56, 'stone'), (5420, 70, 60, 'girder'), (6700, 96, 70, 'stone')], tunnels=[(1020, 1110), (2140, 2240), (3360, 3480), (4520, 4620), (5660, 5790)]),
 'snow': dict(seed=33, sun=(-30, 24), side=-1, R=(75, 175), grade=[(1400, 2.2), (2600, 2.6), (3700, -2.6), (4900, 2.4), (6100, 2.8), (9000, 1.6)], y0=320, cloud=-90,
   bridges=[(700, 44, 34, 'girder'), (1840, 70, 54, 'stone'), (3010, 60, 50, 'girder'), (4180, 84, 64, 'stone'), (5380, 110, 92, 'arch'), (6560, 60, 46, 'girder')], tunnels=[(960, 1060), (2080, 2200), (3300, 3400), (4420, 4540), (5700, 5800), (6830, 6990)]),
}
def path(p, seed):
    """random bends with a straight at every station, kept inside the map and away from itself"""
    r = np.random.default_rng(seed); K = np.zeros(L1 - L0); s = L0; x, z, h = 2560 + r.uniform(-1500, 1500), 2560 + r.uniform(-1500, 1500), r.uniform(0, 6.283); X = [(x, z)]; stops = [-60] + STA + [7600]
    def go(n, k):
        nonlocal s, x, z, h
        for _ in range(int(n)):
            if s >= L1: return True
            K[s - L0] = k; h += k; x += math.sin(h); z += -math.cos(h); s += 1; X.append((x, z))
            if not (430 < x < SIZE - 430 and 430 < z < SIZE - 430): return False
            if s % 25 == 0:
                q = np.array(X[:-420:25]) if len(X) > 440 else None
                if q is not None and len(q) and np.min(np.hypot(q[:, 0] - x, q[:, 1] - z)) < 250: return False
        return True
    while s < L1:
        nx = next((a for a in stops if s < a + 95), 1e9); room = nx - 95 - s
        if room < 70:
            if not go(max(1, nx + 95 - s), 0): return None
            continue
        a = math.radians(r.uniform(28, 135)); R = r.uniform(*p['R']); sg = 1 if r.random() < .5 else -1; c = math.atan2(2560 - x, -(2560 - z)); d = (c - h + math.pi) % (2 * math.pi) - math.pi
        if math.hypot(x - 2560, z - 2560) > 1150: sg = 1 if d > 0 else -1
        if not go(min(room, a * R), sg / R): return None
        room = nx - 95 - s
        if room > 40 and not go(min(room, r.uniform(20, 120)), 0): return None
    return K, X[0]
def line(p):
    for k in range(200000):
        a = path(p, p['seed'] * 100000 + k)
        if a: break
    else: raise SystemExit('no line found')
    K, (x, z) = a; K = gaussian_filter(K, 13, mode='nearest'); h0 = None
    # headings again with the softened bends; find the start heading that gives the same first straight
    r = np.random.default_rng(p['seed'] * 100000 + k); r.uniform(); r.uniform(); h0 = r.uniform(0, 6.283); H = h0 + np.cumsum(K); X = x + np.cumsum(np.sin(H)); Z = z - np.cumsum(np.cos(H)); s = np.arange(L0, L1)
    g = np.zeros(len(s)); a = L0
    for b, v in p['grade']: g[(s >= a) & (s < b)] = v / 100; a = b
    for q in [-60] + STA + [7600]: g[abs(s - q) < 105] = 0
    g[s < 200] = 0; g[s > 7400] = 0; g = gaussian_filter(g, 28, mode='nearest'); Y = p['y0'] + np.cumsum(g); print('line found after', k, 'x', X.min(), X.max(), 'z', Z.min(), Z.max(), 'y', Y.min(), Y.max(), 'tightest', 1 / abs(K).max(), flush=True)
    return dict(s=s, x=X, z=Z, y=Y, h=H, k=K, g=g)
def base(T, p):
    """the smoothest land that carries the line along a slope: a thin plate pinned to the track"""
    n = 256; c = SIZE / n; I = sp.identity(n); d = sp.diags([1, -2, 1], [-1, 0, 1], (n, n)).tolil(); d[0, 0] = d[-1, -1] = -1; L = sp.kron(I, d) + sp.kron(d, I); A = (L.T @ L).tocsr() * 1.; b = np.zeros(n * n); W = sp.lil_matrix((n * n, n * n)); L1_ = L
    A = A - L1_ * .004                                             # a little membrane so that far land stays calm
    rows, vals, ws = [], [], []
    for off, w in ((0, 30.), (30, 8.), (-30, 8.), (90, 1.), (-90, 1.)):
        i = np.arange(0, len(T['x']), 6); x = T['x'][i] + np.cos(T['h'][i]) * off; z = T['z'][i] + np.sin(T['h'][i]) * off; rise = off * p['side']; v = T['y'][i] + (rise * .52 if abs(off) < 40 else rise * (.62 if rise > 0 else .60)); u, w_ = x / c - .5, z / c - .5; a, e = np.floor(u).astype(int), np.floor(w_).astype(int); f, g = u - a, w_ - e
        r = sp.csr_matrix((np.concatenate([(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g]), (np.tile(np.arange(len(i)), 4), np.concatenate([e * n + a, e * n + a + 1, (e + 1) * n + a, (e + 1) * n + a + 1]))), (len(i), n * n)); A = A + w * r.T @ r; b += w * (r.T @ v)
    H = sl.spsolve(A.tocsc(), b).reshape(n, n); m = T['y'].mean(); lo, hi = T['y'].min() - 150, T['y'].max() + 330; H = np.where(H > hi - 120, hi - 120 + 240 * np.tanh((H - hi + 120) / 240), H); H = np.where(H < lo + 80, lo + 80 + 110 * np.tanh((H - lo - 80) / 110), H); g = (np.arange(N) + .5) * CELL / c - .5; return map_coordinates(H, np.meshgrid(g, g, indexing='ij'), order=3, mode='nearest')
def bell(x): x = np.clip(np.abs(x), 0, 1); return (1 - x * x) ** 2
def go(name, out):
    p = P[name]; T = line(p); H = base(T, p); gz, gx = np.meshgrid((np.arange(N) + .5) * CELL, (np.arange(N) + .5) * CELL, indexing='ij'); tr = cKDTree(np.stack([T['x'], T['z']], 1)); D, I = tr.query(np.stack([gx.ravel(), gz.ravel()], 1), workers=-1); D = D.reshape(N, N); I = I.reshape(N, N); S_ = T['s'][I]; sd = (gx - T['x'][I]) * np.cos(T['h'][I]) + (gz - T['z'][I]) * np.sin(T['h'][I]); up = sd * p['side']; Yt = T['y'][I]
    @njit(parallel=True, fastmath=True)
    def rd(pp, o, s, w):
        r = np.zeros((N, N))
        for j in prange(N):
            for i in range(N): x, y = i / N, j / N; r[j, i] = ridge(x + w * fbm(x, y, 5, 4, 90), y + w * fbm(x, y, 5, 4, 95), pp, o, s)
        return r
    big = rd(4, 8, p['seed'] + 3, .03); mid = rd(13, 6, p['seed'] + 7, .012); A = st(14, 330, D); steep = dict(chai=.62, ghats=1., deodar=1.05, snow=1.25)[name]
    H = H + steep * (A * 300 * (big - .47) + st(8, 90, D) * 46 * (mid - .5)) + st(6, 40, D) * 5 * (noise(90, 4, 31) if name != 'chai' else noise(50, 3, 31))
    H += steep * st(170, 620, D) * 330 * (rd(3, 6, p['seed'] + 13, .04) - .42); E = np.maximum(abs(gx - SIZE / 2), abs(gz - SIZE / 2)); H = H + (T['y'].min() + p['cloud'] - 70 - H) * st(SIZE / 2 - 420, SIZE / 2 - 60, E)      # the map ends as an island in the clouds
    for c, w, d, kind in p['bridges']:                                  # a ravine under every bridge
        t = (S_ - c) / (w * 1.06); H -= d * bell(t) ** (.75 if kind != 'arch' else .55) * np.where(up < 0, 1 - .75 * st(120, 420, -up), 1 - st(20, 210, up)) * (D < 460)
    tun = [(L0 - 50, 85), *p['tunnels'], (7485, L1 + 50)]
    for a, b in tun: t = (S_ - (a + b) / 2) / ((b - a) / 2 + 14); H = np.maximum(H, np.where(D < 300, Yt + 26 * np.clip(1.25 - np.abs(t) ** 6, 0, 1) * (1 - st(20, 120, D)) - 400 * (np.abs(t) > 1.03) - 400 * st(60, 140, D), -999))
    n_er = dict(chai=260000, ghats=420000, deodar=520000, snow=520000)[name]; F = G.erode(H, n_er, 5, *dict(chai=(2., .15, .3, .15, 3), ghats=(2.6, .22, .25, .1, 3), deodar=(2.8, .24, .25, .1, 3), snow=(2.8, .22, .28, .1, 3))[name]); H = H * .5 + G.blur(H, .8) * .5
    # cuttings and banks: the line needs a flat bed 8 m wide; ravines and hills with a tunnel stay as they are
    inb = np.zeros((N, N), bool); inn = np.zeros((N, N), bool)
    for c, w, d, k in p['bridges']: inb |= abs(S_ - c) < w - 3
    for a, b in tun: inn |= (S_ > a) & (S_ < b)
    plat = np.zeros((N, N)); 
    for q in STA: plat = np.maximum(plat, 1 - st(48, 78, abs(S_ - q)))        # stations sit on a wide shelf
    wu, wd = 4.2 + 9 * plat * (sd > 0) + 1.5 * plat * (sd < 0), 4.2 + 9 * plat * (sd > 0) + 1.5 * plat * (sd < 0)
    def bed(H, D, Yt, inb, inn, wu, wd): f = Yt - .75; hi = f + np.maximum(D - wu, 0) * 1.75 + st(10, 40, D) * 200; lo = f - np.maximum(D - wd, 0) * .85 - st(16, 60, D) * 200; h = np.where(inn, H, np.minimum(H, hi)); return np.where(inb, np.minimum(h, np.where(D < 9, Yt - 3.2, 9e9)), np.maximum(h, np.where(inn, -999, lo)))
    H = bed(H, D, Yt, inb, inn, wu, wd); print(name, 'height', H.min(), H.max(), flush=True)
    s = G.S(*p['sun']); Sh, AO = G.light(H + 300, *s); X_ = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * CELL); Z_ = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * CELL); slope = np.hypot(X_, Z_); nl = (-X_ * s[0] + s[1] - Z_ * s[2]) / np.sqrt(1 + slope ** 2); sun = np.clip(nl, 0, 1) * Sh
    bg, fine = noise(6, 4, 101), noise(48, 5, 111); flow = np.log1p(F); C = np.zeros((N, N, 3)); Lc = lambda c: C + col(c); tea = np.zeros((N, N)); wood = np.zeros((N, N)); near = st(9, 16, D)
    if name == 'chai':
        C = mix(Lc('#6d7a3a'), col('#4d6b2a'), st(-.3, .4, bg + fine * .5)); C = mix(C, col('#8a7a55'), st(.9, 1.3, slope + fine * .3)); tea = st(-.16, .02, bg + .25 * noise(14, 3, 41)) * (1 - st(.75, 1.0, slope)) * near; row = .5 + .5 * np.sin((H + fine * .8) * 2 * np.pi / 2.3); C = mix(C, col('#6f8a4a'), tea); C = mix(C, col('#2f5a1c'), tea * st(.15, .6, row)); wood = (1 - tea) * st(.0, .22, fine + bg * .4) * (1 - st(1.0, 1.5, slope)) * near; C = mix(C, col('#2c4a22'), wood * .8)
    elif name == 'ghats':
        C = mix(Lc('#4a5a2c'), col('#5d7a30'), st(-.3, .4, fine)); rock = st(1.15, 1.7, slope + fine * .35); wood = (1 - rock) * st(-.42, -.1, fine * .8 + bg) * near; C = mix(C, col('#1d3a18'), wood * .92); C = mix(C, col('#34552a'), wood * st(0, .5, bg + fine)); C = mix(C, col('#4c463c'), rock); C = mix(C, col('#2e2a26'), rock * st(-.2, .4, fine)); C = mix(C, col('#5f7a34'), rock * st(.1, .5, noise(24, 4, 55)) * .6)
    elif name == 'deodar':
        C = mix(Lc('#7d7142'), col('#5f6a34'), st(-.3, .4, bg + fine * .4)); rock = st(1.0, 1.55, slope + fine * .35); wood = (1 - rock) * st(-.3, .06, fine * .7 + bg) * near * (1 - st(620, 860, H + bg * 200)); C = mix(C, col('#26351f'), wood * .9); C = mix(C, col('#7a6a58'), rock); C = mix(C, col('#54473c'), rock * st(-.3, .4, fine)); C = mix(C, col('#eef0f5'), st(660, 900, H + bg * 200 + fine * 90) * (1 - st(1.1, 1.8, slope)))
    else:
        rock = st(1.05, 1.6, slope + fine * .4); C = mix(Lc('#eef2f8'), col('#d5deec'), st(-.3, .4, fine) * .5); wood = (1 - rock) * st(-.12, .2, fine * .8 + bg * .8) * near * (1 - st(560, 760, H + bg * 200)); C = mix(C, col('#5a6660'), wood * .5); C = mix(C, col('#5b5654'), rock * .92); C = mix(C, col('#38353a'), rock * st(-.2, .4, fine) * .8)
    C = mix(C, col('#6a5c48') if name != 'snow' else col('#c9d0da'), (1 - st(4, 9, D)) * .8); ao = np.clip(AO, 0, 1); enc = lambda c: (np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
    Image.fromarray(enc(C)).save(f'{out}/c-{name}.webp', quality=80, method=6); s2 = np.zeros((N // 2, N // 2, 3)); hf = lambda a: a.reshape(N // 2, 2, N // 2, 2).mean((1, 3)); s2[..., 0] = np.sqrt(np.clip(hf(sun), 0, 1)); s2[..., 1] = hf(ao); s2[..., 2] = hf(np.clip(wood + tea * .4, 0, 1)); Image.fromarray((s2 * 255 + .5).astype(np.uint8)).save(f'{out}/s-{name}.webp', quality=86, method=6)
    # the runtime map is coarse, so it dips under the finer strip that is laid along the track
    sink = 4.5 * (1 - st(12, 18, D)) * ~inn; hs = hf(H - sink); v = np.clip((hs - LO) / (HI - LO) * 16383, 0, 16383).round().astype(int); im = np.zeros((N // 2, N // 2, 3), np.uint8); im[..., 0] = v >> 6; im[..., 1] = (v & 63) * 4; Image.fromarray(im).save(f'{out}/h-{name}.webp', lossless=True, method=6, quality=100)
    at = lambda x, z, A=H: map_coordinates(A, [np.asarray(z) / CELL - .5, np.asarray(x) / CELL - .5], order=1, mode='nearest')
    # strip beside the track, every 4 m: ground height at these distances from the middle
    off = np.array([2.6, 3.6, 4.6, 6, 8, 10.5, 13.5, 17, 21]); i = np.arange(0, len(T['x']), 4); pr = np.zeros((len(i), 18)); 
    for m, o in enumerate(np.concatenate([-off[::-1], off])):
        x = T['x'][i] + np.cos(T['h'][i]) * o; z = T['z'][i] + np.sin(T['h'][i]) * o; s_ = T['s'][i]; b_ = np.zeros(len(i), bool); n_ = b_.copy()
        for c, w, d, k in p['bridges']: b_ |= abs(s_ - c) < w - 3
        for a, b in tun: n_ |= (s_ > a) & (s_ < b)
        pq = np.max([1 - st(48, 78, abs(s_ - q)) for q in STA], 0); w_ = 4.2 + (9 if o > 0 else 1.5) * pq; h = at(x, z); pr[:, m] = bed(h, np.full(len(i), abs(o)), T['y'][i], b_, n_, w_, w_) - T['y'][i]
    # plants: x, z, kind, size. kinds: 0 main tree, 1 second tree, 2 bush, 3 tea, 4 rock
    r = np.random.default_rng(4); L = []; tak = np.zeros((1024, 1024), bool)
    def sow(n, kind, dens, dmin, dmax, sz, gap):
        x = r.uniform(40, SIZE - 40, n); z = r.uniform(40, SIZE - 40, n); d = at(x, z, D); ok = (d > dmin) & (d < dmax) & (r.random(n) < at(x, z, dens) * np.clip(1.15 - d / dmax, .0, 1) ** 1.6); 
        for a, b in zip(x[ok], z[ok]):
            i, j = int(a / 5), int(b / 5)
            if gap and tak[j, i]: continue
            if gap: tak[j, i] = 1
            L.append((a, b, kind, r.uniform(*sz)))
    nf = 1 - st(.95, 1.6, slope); cut = st(7, 11, D) * (1 - inb * (D < 14))
    for q in STA: cut = cut * np.where((abs(S_ - q) < 62) & (D < 24), 0, 1)
    if name == 'chai':
        sow(500000, 0, (wood * .5 + .035) * nf * cut, 9, 480, (.75, 1.35), 1); sow(160000, 1, wood * .35 * nf * cut, 12, 420, (.7, 1.2), 1); sow(260000, 2, (.25 * wood + .05) * cut, 6.5, 130, (.6, 1.3), 0)
        n = 5200000; x = r.uniform(400, SIZE - 400, n); z = r.uniform(400, SIZE - 400, n); d = at(x, z, D); ph = ((at(x, z) + at(x, z, fine) * .8) / 2.3) % 1; ok = (d > 8) & (d < 125) & (abs(ph - .25) < .13) & (at(x, z, tea * cut) > .6); x, z = x[ok], z[ok]; g = set(); 
        for a, b in zip(x, z):
            k = (int(a / 1.35), int(b / 1.35))
            if k in g: continue
            g.add(k); L.append((a, b, 3, r.uniform(.85, 1.15)))
    elif name == 'ghats': sow(900000, 0, wood * nf * cut, 9, 430, (.7, 1.5), 1); sow(260000, 1, wood * .5 * nf * cut, 9, 300, (.7, 1.2), 1); sow(700000, 2, (wood * .6 + .12) * cut, 6, 120, (.7, 1.7), 0)
    elif name == 'deodar': sow(900000, 0, wood * .9 * nf * cut, 9, 520, (.6, 1.45), 1); sow(120000, 1, wood * .2 * nf * cut, 10, 260, (.6, 1.1), 1); sow(260000, 2, (.12 + .2 * wood) * cut, 6, 100, (.5, 1.2), 0)
    else: sow(900000, 0, wood * .9 * nf * cut, 9, 720, (.55, 1.35), 1); sow(120000, 2, .08 * cut, 6, 90, (.4, .9), 0)
    sow(300000, 4, (.05 + .4 * st(.6, 1.1, slope) * (name != 'chai')) * cut, 6.5, 160, (.3, 1.3), 0); L = np.array(L); hd = json.dumps(dict(n=len(i), ds=4, s0=L0, off=off.tolist(), sta=STA, bridges=p['bridges'], tunnels=tun, side=p['side'], cloud=float(T['y'].min() + p['cloud']), plants=len(L), sun=p['sun']), separators=(',', ':')).encode(); hd += b' ' * (-(len(hd) + 4) % 4)
    tk = np.stack([T['x'][i], T['y'][i], T['z'][i], T['h'][i], T['k'][i], T['g'][i]], 1).astype('<f4'); pl = np.zeros((len(L), 4), '<u2'); pl[:, 0] = L[:, 0] / SIZE * 65535; pl[:, 1] = L[:, 1] / SIZE * 65535; pl[:, 2] = L[:, 2]; pl[:, 3] = L[:, 3] * 1000; ph = np.round((at(L[:, 0], L[:, 1]) - LO) / (HI - LO) * 65535).astype('<u2')
    open(f'{out}/line-{name}.bin', 'wb').write(struct.pack('<I', len(hd)) + hd + tk.tobytes() + np.round(np.clip(pr, -300, 300) * 100).astype('<i2').tobytes() + pl.tobytes() + ph.tobytes()); np.savez_compressed(f'/tmp/w/{name}.npz', H=H.astype('f4'), C=enc(C), sun=sun.astype('f4'), ao=ao.astype('f4'), x=T['x'], y=T['y'], z=T['z'], h=T['h'])
    print(name, 'plants', [int((L[:, 2] == k).sum()) for k in range(5)], 'files', [os.path.getsize(f'{out}/{f}-{name}.{e}') // 1024 for f, e in (('h', 'webp'), ('c', 'webp'), ('s', 'webp'), ('line', 'bin'))], flush=True)
if __name__ == '__main__':
    for n in (sys.argv[2:] or P): go(n, sys.argv[1])
