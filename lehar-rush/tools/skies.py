"""Paints the four skies. The air comes from the sky painter made for Vallam Kali (scattering); the clouds are heaps of
knobbly balls, marched ray by ray with light marched towards the sun, so they stand up like real summer cumulus.
  python skies.py out_dir [name ...]"""
import sys, os, math, importlib.util, numpy as np
from numba import njit, prange
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('vk', here + '/../../vallam-kali/tools/skies.py'); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K); S, A = K.S, K.A; vn, h3, hg = K.vn, K.h3, K.hg
W, H = K.W, K.H
@njit(fastmath=True)
def dens(x, y, z, P, L, n, base, sc, oc):
    m = -9e9
    for q in range(n): p = P[L[q]]; m = max(m, p[3] - math.sqrt((x - p[0]) ** 2 + ((y - p[1]) * 1.12) ** 2 + (z - p[2]) ** 2))
    if m < -.18 * sc: return 0.
    s = 0.; a = .5; t = 0.; f = 2.6 / sc; X = .8 * x + .6 * z; Z = .8 * z - .6 * x; Y = y
    for i in range(oc): s += a * abs(2 * vn(X * f + 7.3 * i, Y * f + 3.1 * i, Z * f + 1.7 * i) - 1); t += a; a *= .56; f *= 2.17
    return min(1., max(0., (m + (.27 - s / t) * sc * .62) / (sc * .055))) * min(1., max(0., (y - base + sc * .10 * (s / t)) / (sc * .12)))
@njit(parallel=True, fastmath=True)
def clouds(im, C, P, sun, sunC, ambT, ambB, haze, hazeC, far):
    for j in prange(H):
        el = (-1.5 + 91.5 * ((H - 1 - j) / (H - 1)) ** 1.7) * math.pi / 180; dy = math.sin(el); ce = math.cos(el); L = np.zeros(400, np.int64); LL = np.zeros(400, np.int64)
        if dy < 0: continue
        for i in range(W):
            az = (i / W - .5) * 2 * math.pi; dx = math.sin(az) * ce; dz = math.cos(az) * ce; tr = 1.; r = g = b = 0.; cs = dx * sun[0] + dy * sun[1] + dz * sun[2]
            for c in range(len(C)):           # near to far
                a0, a1, base, sc, dist = C[c]; a0 = int(a0); a1 = int(a1); n = 0; t0 = 9e9; t1 = 0.
                for q in range(a0, a1):
                    p = P[q]; R = p[3] + .2 * sc; tc = p[0] * dx + p[1] * dy + p[2] * dz; d2 = p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - tc * tc
                    if tc > 0 and d2 < R * R: h = math.sqrt(R * R - d2); L[n] = q; n += 1; t0 = min(t0, tc - h); t1 = max(t1, tc + h)
                if n == 0: continue
                N = 0
                for q in range(a0, a1): LL[N] = q; N += 1
                st = sc * .045; t = max(t0, 0.) + st * h3(i, j, c); ph = .62 * hg(cs, .45) + .22 * hg(cs, -.2) + .16 * hg(cs, .86); hz = 1 - math.exp(-dist / haze)
                while t < t1 and tr > .02:
                    x = dx * t; y = dy * t; z = dz * t; d = dens(x, y, z, P, L, n, base, sc, 5)
                    if d > .01:
                        od = 0.; ls = sc * .07; lt = 0.
                        for k in range(5): lt += ls; od += dens(x + sun[0] * lt, y + sun[1] * lt, z + sun[2] * lt, P, LL, N, base, sc, 3) * ls; ls *= 1.6
                        od *= 9. / sc; li = math.exp(-od) + .42 * math.exp(-od * .25) + .14 * math.exp(-od * .06); a = 1 - math.exp(-d * 26 / sc * st); hh = min(1., max(0., (y - base) / (sc * 2.4))); k = tr * a * (1 - hz)
                        r += k * (sunC[0] * li * ph * 12 + ambB[0] * (1 - hh) * .38 + ambT[0] * (.24 + .42 * hh)) + tr * a * hz * hazeC[0]; g += k * (sunC[1] * li * ph * 12 + ambB[1] * (1 - hh) * .38 + ambT[1] * (.24 + .42 * hh)) + tr * a * hz * hazeC[1]; b += k * (sunC[2] * li * ph * 12 + ambB[2] * (1 - hh) * .38 + ambT[2] * (.24 + .42 * hh)) + tr * a * hz * hazeC[2]; tr *= 1 - a
                    t += st * (1. if d > .01 else 1.5)
            im[j, i, 0] = im[j, i, 0] * tr + r; im[j, i, 1] = im[j, i, 1] * tr + g; im[j, i, 2] = im[j, i, 2] * tr + b
def heap(r, az, dist, w, h, base):
    """one cumulus: wide at the foot, towers where it likes. w = half width, h = height"""
    B = []; T = [(r.uniform(-.45, .45), r.uniform(.55, 1.)) for _ in range(3)]; c, s = math.cos(az), math.sin(az); sc = w * .34
    for k in range(64):
        x = r.uniform(-1, 1); top = max(max(e * math.exp(-((x - m) / .36) ** 2) for m, e in T), .34) * (1 - abs(x) ** 3); y = (r.uniform(0, 1) ** .9 if k > 14 else .05) * top * h; x = (k / 7 - 1) * .8 if k < 15 else x; z = r.uniform(-.38, .38) * (1 - .4 * abs(x)); R = w * r.uniform(.20, .31) * (1.10 - .42 * y / h) * (1 - .4 * abs(x) ** 2); X, Z = x * w, dist + z * w; B.append((X * c + Z * s, base + y + R * .3, -X * s + Z * c, R))
    return B, sc
P = dict(
 bay=dict(air=dict(sun=S(52, 44), turb=.45, sunC=A(1.8, 1.66, 1.42), ambT=A(.38, .56, .92), ambB=A(.62, .72, .84), hazeC=A(.40, .70, .98), skyMul=1.45, tint=A(.86, 1, 1.08)), cl=dict(sunC=A(2.5, 2.35, 2.1)), seed=3, n=9, tall=1.0, exp=.80),
 falls=dict(air=dict(sun=S(-58, 40), turb=.5, sunC=A(1.8, 1.62, 1.36), ambT=A(.40, .57, .90), ambB=A(.60, .70, .78), hazeC=A(.42, .72, .94), skyMul=1.4, tint=A(.90, 1, 1.05)), cl=dict(sunC=A(2.5, 2.3, 2.0)), seed=8, n=12, tall=1.35, exp=.80),
 swell=dict(air=dict(sun=S(30, 27), turb=.8, sunC=A(1.75, 1.38, 1.0), ambT=A(.36, .48, .70), ambB=A(.56, .60, .68), hazeC=A(.66, .74, .84), skyMul=1.3, tint=A(1.0, .98, 1.02)), cl=dict(sunC=A(2.4, 1.95, 1.5)), seed=14, n=16, tall=1.1, exp=.85),
 gold=dict(air=dict(sun=S(20, 10), turb=.9, sunC=A(1.9, .98, .50), ambT=A(.46, .42, .72), ambB=A(.84, .50, .52), hazeC=A(1.25, .62, .40), skyMul=1.35, tint=A(1.22, .84, 1.06)), cl=dict(sunC=A(3.2, 1.55, .72)), seed=21, n=11, tall=1.3, exp=.95),
)
def go(n, out):
    p = P[n]; a = p['air']; im = K.render(**a, B=1000., T=2000., cov=-1., sc=5000., ero=1., ext=.004, far=10., haze=5e4, over=0., night=0., seed=1.).astype(np.float64); r = np.random.default_rng(p['seed']); pu, cl = [], []; hp = []
    for k in range(p['n']): d = r.uniform(9500, 24000); w = r.uniform(2600, 5600) * (d / 14000) ** .5; hp.append((d, *heap(r, (k + r.uniform(.1, .9)) / p['n'] * 2 * math.pi, d, w, w * r.uniform(.75, 1.25) * p['tall'], r.uniform(500, 900) * (d / 12000) ** .5)))
    for k in range(26): d = r.uniform(30000, 42000); w = r.uniform(2600, 6000); hp.append((d, *heap(r, r.uniform(0, 6.283), d, w, w * r.uniform(.5, 1.1), 900)))
    for d, b, sc in sorted(hp, key=lambda x: x[0]): cl.append((len(pu), len(pu) + len(b), min(x[1] - x[3] * .3 for x in b), sc, d)); pu += b
    clouds(im, np.array(cl, float), np.array(pu, float), a['sun'], p['cl']['sunC'], a['ambT'], a['ambB'], 150000., a['hazeC'], 0.)
    el = -1.5 + 91.5 * (np.arange(H)[::-1] / (H - 1)) ** 1.7; k = (.55 * np.exp(-np.maximum(np.sin(np.radians(el)), 0) * 26))[:, None, None]; im = im * (1 - k) + a['hazeC'] * k
    x = K.tm(im * p['exp'] * .62); x = np.where(x > .0031308, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - .055, 12.92 * x); x = x + (np.random.default_rng(1).random(x.shape) - .5) / 255
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/sky-{n}.webp', quality=88, method=6); print(n, flush=True)
if __name__ == '__main__':
    for n in (sys.argv[2:] or P): go(n, sys.argv[1])
