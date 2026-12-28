"""Makes the four roads: first the road, then a landscape that carries it, then water erosion, sunlight and colour.
  python land.py out_dir [name ...]          (numpy, scipy, numba, pillow)
Writes h-NAME.webp (lossless, height in two bytes), c-NAME.webp (colour), s-NAME.webp (red sunlight, green open sky) and line-NAME.bin
(the road, the shape of the ground beside it, plants). The path finder comes from Badal Mail, noise and erosion from Garuda Squadron."""
import sys, os, math, json, struct, importlib.util, numpy as np
from numba import njit, prange
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates, gaussian_filter
import scipy.sparse as sp, scipy.sparse.linalg as sl
here = os.path.dirname(os.path.abspath(__file__)); q = importlib.util.spec_from_file_location('bm', here + '/../../badal-mail/tools/land.py'); B = importlib.util.module_from_spec(q); q.loader.exec_module(B); G = B.G
fbm, ridge, noise, st, col, mix, bell = G.fbm, G.ridge, G.noise, G.st, G.col, G.mix, B.bell
N, SIZE, CELL, LO, HI, L0, L1 = B.N, B.SIZE, B.CELL, B.LO, B.HI, B.L0, B.L1
STA = [200, 3800, 7400]; B.STA = STA             # villages with a straight road: start, half way, finish
# side: where the land rises (1 right, -1 left); tilt: how steeply; R: bend radius from, to; roll: height of the rolling hills in the grade; humps: short jumps; floor: the level of the land at the edge of the map
P = {
 'konkan': dict(seed=5, sun=(-58, 30), side=1, tilt=.40, R=(150, 420), y0=34, grade=[(1500, .9), (2700, -1.0), (4100, .8), (5600, -.9), (9000, .5)], roll=.022, floor=-60, amp=.8, humps=[1130, 2480, 4560, 6010], bridges=[(2050, 52, 26), (5050, 60, 30)], er=(300000, (2.2, .16, .3, .12, 3))),
 'thar': dict(seed=14, sun=(118, 11), side=1, tilt=.03, R=(220, 640), y0=60, grade=[(1500, .5), (3000, -.6), (4400, .7), (6000, -.5), (9000, .2)], roll=.030, floor=42, amp=.10, humps=[980, 1720, 2650, 3260, 4700, 5420, 6200, 6800], bridges=[], er=(60000, (1.2, .10, .4, .2, 3))),
 'ghats': dict(seed=27, sun=(40, 48), side=-1, tilt=.56, R=(95, 250), y0=210, grade=[(1500, 3.2), (2700, 3.6), (4100, -2.2), (5600, -3.6), (9000, 1.8)], roll=.012, floor=90, amp=1.0, humps=[], bridges=[(1250, 60, 44), (2950, 78, 56), (4900, 56, 42), (6350, 66, 50)], er=(420000, (2.6, .22, .25, .1, 3))),
 'ladakh': dict(seed=41, sun=(-34, 21), side=1, tilt=.50, R=(85, 260), y0=300, grade=[(1500, 3.4), (2700, 3.8), (4100, -3.0), (5600, 3.4), (9000, -2.6)], roll=.016, floor=170, amp=1.15, humps=[2300, 5150], bridges=[(1700, 58, 46), (5850, 70, 56)], er=(560000, (2.8, .24, .25, .1, 3))),
}
def line(p):
    for k in range(400000):
        a = B.path(p, p['seed'] * 100000 + k)
        if a: break
    else: raise SystemExit('no road found')
    K, (x, z) = a; K = gaussian_filter(K, 15, mode='nearest'); r = np.random.default_rng(p['seed'] * 100000 + k); r.uniform(); r.uniform(); h0 = r.uniform(0, 6.283); H = h0 + np.cumsum(K); X = x + np.cumsum(np.sin(H)); Z = z - np.cumsum(np.cos(H)); s = np.arange(L0, L1).astype(float); g = np.zeros(len(s)); a = L0
    for b, v in p['grade']: g[(s >= a) & (s < b)] = v / 100; a = b
    r = np.random.default_rng(p['seed']); g += p['roll'] * sum(np.sin(s / w * 6.283 + r.uniform(0, 6.28)) * a for w, a in ((430, .8), (270, .7), (163, .35)))
    for q in STA: g *= st(60, 150, abs(s - q))
    g[s < 100] = 0; g[s > 7500] = 0; g = gaussian_filter(g, 22, mode='nearest'); Y = p['y0'] + np.cumsum(g)
    for c in p['humps']: t = np.clip((s - c) / 34, -1, 1); Y += 1.75 * (1 - t * t) ** 2 * (1 + .25 * np.clip(t, 0, 1))       # a culvert with a hump: fast bikes leave the ground
    g = np.gradient(Y); print('road found after', k, 'x', X.min(), X.max(), 'z', Z.min(), Z.max(), 'y', Y.min(), Y.max(), 'tightest', 1 / abs(K).max(), flush=True); return dict(s=s, x=X, z=Z, y=Y, h=H, k=K, g=g)
def base(T, p):
    """the smoothest land that carries the road along a slope: a thin plate pinned to it"""
    n = 256; c = SIZE / n; I = sp.identity(n); d = sp.diags([1, -2, 1], [-1, 0, 1], (n, n)).tolil(); d[0, 0] = d[-1, -1] = -1; L = sp.kron(I, d) + sp.kron(d, I); A = (L.T @ L).tocsr() * 1. - L * .004; b = np.zeros(n * n); t = p['tilt']; Yg = gaussian_filter(T['y'], 60)
    for off, w in ((0, 30.), (30, 8.), (-30, 8.), (90, 1.), (-90, 1.)):
        i = np.arange(0, len(T['x']), 6); x = T['x'][i] + np.cos(T['h'][i]) * off; z = T['z'][i] + np.sin(T['h'][i]) * off; v = Yg[i] + off * p['side'] * t * (1 if abs(off) < 40 else 1.18); u, w_ = x / c - .5, z / c - .5; a, e = np.floor(u).astype(int), np.floor(w_).astype(int); f, g = u - a, w_ - e
        r = sp.csr_matrix((np.concatenate([(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g]), (np.tile(np.arange(len(i)), 4), np.concatenate([e * n + a, e * n + a + 1, (e + 1) * n + a, (e + 1) * n + a + 1]))), (len(i), n * n)); A = A + w * r.T @ r; b += w * (r.T @ v)
    H = sl.spsolve(A.tocsc(), b).reshape(n, n); lo, hi = T['y'].min() - 60 - 180 * t, T['y'].max() + 60 + 520 * t; H = np.where(H > hi - 120, hi - 120 + 240 * np.tanh((H - hi + 120) / 240), H); H = np.where(H < lo + 80, lo + 80 + 110 * np.tanh((H - lo - 80) / 110), H); g = (np.arange(N) + .5) * CELL / c - .5; return map_coordinates(H, np.meshgrid(g, g, indexing='ij'), order=3, mode='nearest')
def go(name, out):
    p = P[name]; T = line(p); H = base(T, p); gz, gx = np.meshgrid((np.arange(N) + .5) * CELL, (np.arange(N) + .5) * CELL, indexing='ij'); tr = cKDTree(np.stack([T['x'], T['z']], 1)); D, I = tr.query(np.stack([gx.ravel(), gz.ravel()], 1), workers=-1); D = D.reshape(N, N); I = I.reshape(N, N); S_ = T['s'][I]; sd = (gx - T['x'][I]) * np.cos(T['h'][I]) + (gz - T['z'][I]) * np.sin(T['h'][I]); up = sd * p['side']; Yt = T['y'][I]
    @njit(parallel=True, fastmath=True)
    def rd(pp, o, s, w):
        r = np.zeros((N, N))
        for j in prange(N):
            for i in range(N): x, y = i / N, j / N; r[j, i] = ridge(x + w * fbm(x, y, 5, 4, 90), y + w * fbm(x, y, 5, 4, 95), pp, o, s)
        return r
    big = rd(4, 8, p['seed'] + 3, .03); mid = rd(13, 6, p['seed'] + 7, .012); A = st(20, 330, D); amp = p['amp']; E = np.maximum(abs(gx - SIZE / 2), abs(gz - SIZE / 2))
    H = H + amp * (A * 300 * (big - .47) + st(14, 90, D) * 46 * (mid - .5)) + st(12, 50, D) * 5 * noise(90, 4, 31) + amp * st(170, 620, D) * 330 * (rd(3, 6, p['seed'] + 13, .04) - .42)
    if name == 'thar':                       # long dunes with a steep lee side, and a few table hills
        w = noise(3, 4, 61) * 260; u = (gx * .82 + gz * .57 + w) / 190; f = u - np.floor(u); crest = np.where(f < .72, (f / .72) ** 1.6, ((1 - f) / .28) ** 1.1); m = st(-.25, .35, noise(5, 3, 71)); H += st(18, 120, D) * m * 17 * crest + st(200, 700, D) * m * 14; t = st(.18, .26, noise(6, 4, 83)) * st(170, 330, D); H += t * (46 + 12 * noise(40, 4, 85))
    if name == 'konkan': H = np.where(H < 6, 6 - 34 * (1 - np.exp((H - 6) / 34)) * 1.0, H); H -= st(-14, 6, -H) * 6
    H = H + (p['floor'] - H) * st(SIZE / 2 - (420 if name != 'thar' else 700), SIZE / 2 - 60, E)
    for c, w, d in p['bridges']: t = (S_ - c) / (w * 1.06); H -= d * bell(t) ** .75 * np.where(up < 0, 1 - .75 * st(120, 420, -up), 1 - st(30, 230, up)) * (D < 460)
    n_er, ar = p['er']; F = G.erode(H, n_er, 5, *ar); H = H * .5 + G.blur(H, .8) * .5
    inb = np.zeros((N, N), bool); plat = np.zeros((N, N))
    for c, w, d in p['bridges']: inb |= abs(S_ - c) < w - 4
    for q in STA: plat = np.maximum(plat, 1 - st(70, 120, abs(S_ - q)))              # villages sit on a wide shelf
    W0, W1 = 8.6, 9.0; ku, kd = (1.75, .85) if name != 'thar' else (.35, .30)
    def bed(H, D, Yt, inb, wd): f = Yt - .28; hi = f + np.maximum(D - wd, 0) * ku + st(24, 60, D) * 200; lo = f - np.maximum(D - wd, 0) * kd - st(30, 80, D) * 200; h = np.minimum(H, hi); return np.where(inb, np.minimum(h, np.where(D < 14, Yt - 3.6, 9e9)), np.maximum(h, lo))
    H = bed(H, D, Yt, inb, W0 + 17 * plat); print(name, 'height', H.min(), H.max(), flush=True)
    s = G.S(*p['sun']); Sh, AO = G.light(H + 300, *s); X_ = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * CELL); Z_ = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * CELL); slope = np.hypot(X_, Z_); nl = (-X_ * s[0] + s[1] - Z_ * s[2]) / np.sqrt(1 + slope ** 2); sun = np.clip(nl, 0, 1) * Sh
    bg, fine = noise(6, 4, 101), noise(48, 5, 111); flow = np.log1p(F); C = np.zeros((N, N, 3)); Lc = lambda c: C + col(c); wood = np.zeros((N, N)); near = st(14, 24, D); crop = np.zeros((N, N))
    if name == 'konkan':
        C = mix(Lc('#7f8a3c'), col('#5c7a2c'), st(-.3, .4, bg + fine * .5)); C = mix(C, col('#a8623a'), st(.05, .45, fine + bg * .3) * .55); rock = st(.95, 1.5, slope + fine * .35); wood = (1 - rock) * st(-.2, .14, fine * .7 + bg) * near * st(5, 11, H); C = mix(C, col('#2f5a22'), wood * .85); C = mix(C, col('#7a4330'), rock); C = mix(C, col('#4c2f26'), rock * st(-.2, .4, fine)); C = mix(C, col('#dcc49a'), st(7, 3.2, H + fine * 3)); C = mix(C, col('#6b3524'), st(.3, .9, slope) * st(12, 5, H) * .8)
    elif name == 'thar':
        C = mix(Lc('#c8935a'), col('#d9ab6e'), st(-.3, .4, bg + fine * .4)); C = mix(C, col('#b57a48'), st(.1, .5, fine) * .5); C = mix(C, col('#a08a4e'), st(.05, .35, noise(20, 4, 131)) * (1 - st(.2, .4, slope)) * .55); rock = st(.55, .9, slope + fine * .2); C = mix(C, col('#9a5f3c'), rock); C = mix(C, col('#6e4028'), rock * st(-.2, .4, fine)); wood = st(.02, .35, noise(16, 4, 141)) * (1 - st(.15, .35, slope)) * near
    elif name == 'ghats':
        C = mix(Lc('#4a5a2c'), col('#5d7a30'), st(-.3, .4, fine)); rock = st(1.15, 1.7, slope + fine * .35); wood = (1 - rock) * st(-.42, -.1, fine * .8 + bg) * near; C = mix(C, col('#1d3a18'), wood * .92); C = mix(C, col('#34552a'), wood * st(0, .5, bg + fine)); C = mix(C, col('#4c463c'), rock); C = mix(C, col('#2e2a26'), rock * st(-.2, .4, fine)); C = mix(C, col('#5f7a34'), rock * st(.1, .5, noise(24, 4, 55)) * .6)
    else:
        band = .5 + .5 * np.sin(H / 26 + fine * 3 + bg * 5); C = mix(Lc('#9c8468'), col('#b39a7c'), st(-.3, .4, bg + fine * .5)); C = mix(C, col('#7c6054'), st(.45, .95, slope + fine * .3) * (.45 + .55 * band)); C = mix(C, col('#6c5a62'), st(.6, .9, band) * st(.5, 1., slope) * .5); C = mix(C, col('#8f8a4e'), st(6.2, 8.5, flow + bg * 2) * (1 - st(.3, .6, slope)) * .7); snow = st(520, 740, H + bg * 220 + fine * 100) * (1 - st(.9, 1.6, slope)); C = mix(C, col('#eef2f8'), snow); wood = st(.0, .3, bg + fine) * (1 - st(.3, .7, slope)) * near * (1 - snow)
    C = mix(C, col(dict(konkan='#93543a', thar='#c49a68', ghats='#63533e', ladakh='#a08a72')[name]), (1 - st(8, 13, D)) * .85); ao = np.clip(AO, 0, 1); enc = lambda c: (np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
    Image.fromarray(enc(C)).save(f'{out}/c-{name}.webp', quality=80, method=6); s2 = np.zeros((N // 2, N // 2, 3)); hf = lambda a: a.reshape(N // 2, 2, N // 2, 2).mean((1, 3)); s2[..., 0] = np.sqrt(np.clip(hf(sun), 0, 1)); s2[..., 1] = hf(ao); s2[..., 2] = hf(np.clip(wood, 0, 1)); Image.fromarray((s2 * 255 + .5).astype(np.uint8)).save(f'{out}/s-{name}.webp', quality=86, method=6)
    # the runtime map is coarse, so it dips under the finer strip that is laid along the road
    sink = 5 * (1 - st(27, 36, D)); hs = hf(H - sink); v = np.clip((hs - LO) / (HI - LO) * 16383, 0, 16383).round().astype(int); im = np.zeros((N // 2, N // 2, 3), np.uint8); im[..., 0] = v >> 6; im[..., 1] = (v & 63) * 4; Image.fromarray(im).save(f'{out}/h-{name}.webp', lossless=True, method=6, quality=100)
    at = lambda x, z, A=H: map_coordinates(A, [np.asarray(z) / CELL - .5, np.asarray(x) / CELL - .5], order=1, mode='nearest')
    off = np.array([6.6, 7.8, 9, 11, 13.5, 17, 21, 28, 40]); i = np.arange(0, len(T['x']), 4); pr = np.zeros((len(i), 18))
    for m, o in enumerate(np.concatenate([-off[::-1], off])):
        x = T['x'][i] + np.cos(T['h'][i]) * o; z = T['z'][i] + np.sin(T['h'][i]) * o; s_ = T['s'][i]; b_ = np.zeros(len(i), bool)
        for c, w, d in p['bridges']: b_ |= abs(s_ - c) < w - 4
        h = at(x, z); pq = np.max([1 - st(70, 120, abs(s_ - q)) for q in STA], 0); pr[:, m] = (bed(h, np.full(len(i), abs(o)), T['y'][i], b_, W0 + 17 * pq) if abs(o) < 28 else h) - T['y'][i]
    # plants: x, z, kind, size. kinds: 0 main tree, 1 second tree, 2 bush, 4 rock
    r = np.random.default_rng(4); L = []; tak = np.zeros((1024, 1024), bool)
    def sow(n, kind, dens, dmin, dmax, sz, gap):
        x = r.uniform(40, SIZE - 40, n); z = r.uniform(40, SIZE - 40, n); d = at(x, z, D); ok = (d > dmin) & (d < dmax) & (r.random(n) < at(x, z, dens) * np.clip(1.15 - d / dmax, .0, 1) ** 1.6)
        for a, b in zip(x[ok], z[ok]):
            i, j = int(a / 5), int(b / 5)
            if gap and tak[j, i]: continue
            if gap: tak[j, i] = 1
            L.append((a, b, kind, r.uniform(*sz)))
    nf = 1 - st(.95, 1.6, slope); cut = st(9.5, 14, D) * (1 - inb * (D < 22))
    for q in STA: cut = cut * np.where((abs(S_ - q) < 110) & (D < 34), 0, 1)
    if name == 'konkan': dry = st(4, 8, H); sow(620000, 0, (wood * .55 + .03) * nf * cut * dry, 13, 480, (.7, 1.35), 1); sow(520000, 1, (st(60, 10, H) * .5 + .12) * nf * cut * dry, 11, 420, (.75, 1.25), 1); sow(520000, 2, (.45 * wood + .10) * cut * dry, 9.5, 120, (.6, 1.4), 0); sow(200000, 4, (.05 + .5 * st(9, 3, H)) * cut, 10, 170, (.3, 1.4), 0)
    elif name == 'thar': sow(300000, 0, (wood * .16 + .012) * cut, 14, 480, (.55, 1.05), 1); sow(420000, 2, (wood * .4 + .05) * cut, 10, 170, (.4, 1.1), 0); sow(160000, 4, (.03 + .5 * st(.5, .8, slope)) * cut, 10, 220, (.3, 1.2), 0)
    elif name == 'ghats': sow(900000, 0, wood * nf * cut, 13, 430, (.7, 1.5), 1); sow(260000, 1, wood * .5 * nf * cut, 12, 300, (.7, 1.2), 1); sow(700000, 2, (wood * .6 + .14) * cut, 9.5, 120, (.7, 1.7), 0); sow(220000, 4, (.05 + .4 * st(.6, 1.1, slope)) * cut, 10, 160, (.3, 1.3), 0)
    else: sow(300000, 2, (wood * .35 + .05) * cut, 10, 150, (.35, .9), 0); sow(700000, 4, (.10 + .5 * st(.45, .9, slope)) * cut, 10, 260, (.25, 1.6), 0)
    L = np.array(L); hd = json.dumps(dict(n=len(i), ds=4, s0=L0, off=off.tolist(), sta=STA, bridges=p['bridges'], humps=p['humps'], side=p['side'], floor=p['floor'], cloud=float(T['y'].min() - 70), plants=len(L), sun=p['sun']), separators=(',', ':')).encode(); hd += b' ' * (-(len(hd) + 4) % 4)
    tk = np.stack([T['x'][i], T['y'][i], T['z'][i], T['h'][i], T['k'][i], T['g'][i]], 1).astype('<f4'); pl = np.zeros((len(L), 4), '<u2'); pl[:, 0] = L[:, 0] / SIZE * 65535; pl[:, 1] = L[:, 1] / SIZE * 65535; pl[:, 2] = L[:, 2]; pl[:, 3] = L[:, 3] * 1000; ph = np.round((at(L[:, 0], L[:, 1]) - LO) / (HI - LO) * 65535).astype('<u2')
    open(f'{out}/line-{name}.bin', 'wb').write(struct.pack('<I', len(hd)) + hd + tk.tobytes() + np.round(np.clip(pr, -300, 300) * 100).astype('<i2').tobytes() + pl.tobytes() + ph.tobytes())
    print(name, 'plants', [int((L[:, 2] == k).sum()) for k in range(5)], 'files', [os.path.getsize(f'{out}/{f}-{name}.{e}') // 1024 for f, e in (('h', 'webp'), ('c', 'webp'), ('s', 'webp'), ('line', 'bin'))], flush=True)
    v = (enc(C)[::4, ::4] * (.35 + .75 * sun[::4, ::4, None])).clip(0, 255).astype('uint8'); v[(T['z'] / CELL / 4).astype(int), (T['x'] / CELL / 4).astype(int)] = 255; os.makedirs('/tmp/w', exist_ok=True); Image.fromarray(v).save(f'/tmp/w/map-{name}.png')
if __name__ == '__main__':
    for n in (sys.argv[2:] or P): go(n, sys.argv[1])
