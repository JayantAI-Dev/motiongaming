"""Paints the four skies (from Vallam Kali): atmospheric scattering plus ray-marched clouds (numba, CPU).
Panorama: u = azimuth (centre = down the course), v = elevation, stored as el = -1.5 + 91.5 * v^1.7 so the horizon gets most pixels.
  python skies.py out_dir [name ...]"""
import sys, math, numpy as np
from numba import njit, prange
from PIL import Image
W, H = 3072, 768
@njit(fastmath=True)
def h3(x, y, z):
    n = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791); n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
@njit(fastmath=True)
def vn(x, y, z):
    a = math.floor(x); b = math.floor(y); c = math.floor(z); x -= a; y -= b; z -= c; i = int(a); j = int(b); k = int(c)
    x = x * x * x * (x * (x * 6 - 15) + 10); y = y * y * y * (y * (y * 6 - 15) + 10); z = z * z * z * (z * (z * 6 - 15) + 10)
    r = 0.
    for dk in (0, 1):
        for dj in (0, 1):
            r += ((h3(i, j + dj, k + dk) * (1 - x) + h3(i + 1, j + dj, k + dk) * x) * (y if dj else 1 - y)) * (z if dk else 1 - z)
    return r
@njit(fastmath=True)
def fbm(x, y, z, o):
    s = 0.; a = .5; t = 0.
    for i in range(o): s += a * vn(x, y, z); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; z = z * 2.03 + 9.2
    return s / t
@njit(fastmath=True)
def dens(x, y, z, B, T, cov, sc, ero, oc):
    h = (y - B) / (T - B)
    if h <= 0 or h >= 1: return 0.
    c = fbm(x / sc, 3.1, z / sc, 3); c = (c - (1 - cov)) / .22
    if c <= 0: return 0.
    c = min(c, 1.); top = .25 + .75 * c
    if h > top: return 0.
    prof = min(1., h / .07) * (1 - (h / top) ** 3)
    n = fbm(x / 420, y / 330, z / 420, oc) * .8 + .2 * fbm(x / 1300, y / 1100, z / 1300, 2)
    d = c * prof - (1 - n) * ero * (.55 + .7 * h)
    return min(1., max(0., d * 3.2))
@njit(fastmath=True)
def hg(c, g): return (1 - g * g) / (4 * math.pi * (1 + g * g - 2 * g * c) ** 1.5)
@njit(fastmath=True)
def atmo(dy, cs, sy, turb):
    """single scattering through a round atmosphere; returns rgb"""
    Re = 6360e3; Ra = 6440e3; HR = 7994.; HM = 1200.; bR = (5.8e-6, 13.5e-6, 33.1e-6); bM = 21e-6 * turb
    dy = max(dy, .004); b = Re * dy; L = -b + math.sqrt(b * b + Ra * Ra - Re * Re); N = 40; oR = oM = 0.; r = np.zeros(3); m = np.zeros(3); prev = 0.
    for i in range(N):
        t1 = L * ((i + 1) / N) ** 2; ds = t1 - prev; t = prev + ds * .5; prev = t1
        px = t * math.sqrt(1 - dy * dy); py = Re + t * dy; hh = math.sqrt(px * px + py * py) - Re; dR = math.exp(-hh / HR) * ds; dM = math.exp(-hh / HM) * ds; oR += dR; oM += dM
        # towards the sun
        mu = max(sy, .012) + (px / Re) * .0; b2 = (Re + hh) * mu; L2 = -b2 + math.sqrt(b2 * b2 + Ra * Ra - (Re + hh) ** 2); lR = lM = 0.
        for j in range(10): s = L2 * ((j + .5) / 10); q = math.sqrt((Re + hh) ** 2 + s * s + 2 * (Re + hh) * s * mu) - Re; lR += math.exp(-q / HR) * L2 / 10; lM += math.exp(-q / HM) * L2 / 10
        for c in range(3): a = math.exp(-(bR[c] * (oR + lR) + bM * 1.1 * (oM + lM))); r[c] += a * dR; m[c] += a * dM
    pR = 3 / (16 * math.pi) * (1 + cs * cs); pM = hg(cs, .76)
    out = np.zeros(3)
    for c in range(3): out[c] = 20 * (r[c] * bR[c] * (pR + .035) + m[c] * bM * (pM + .02))
    return out
@njit(parallel=True, fastmath=True)
def render(sun, turb, sunC, ambT, ambB, B, T, cov, sc, ero, ext, far, hazeC, haze, skyMul, over, night, seed, tint):
    im = np.zeros((H, W, 3), np.float32)
    for j in prange(H):
        el = (-1.5 + 91.5 * ((H - 1 - j) / (H - 1)) ** 1.7) * math.pi / 180; dy = math.sin(el); ce = math.cos(el)
        for i in range(W):
            az = (i / W - .5) * 2 * math.pi; dx = math.sin(az) * ce; dz = math.cos(az) * ce; cs = dx * sun[0] + dy * sun[1] + dz * sun[2]
            sky = atmo(dy, cs, sun[1], turb) * skyMul * tint; up = max(dy, 0.)
            for c in range(3): sky[c] = sky[c] * (1 - over) + over * (hazeC[c] * (1 - up ** .5) + ambT[c] * 1.6 * up ** .5)
            if night > 0:
                g = 1 - up ** .45
                for c in range(3): sky[c] = ambT[c] * (1 - g) + ambB[c] * g
                k = (cs - .99955) / .00012; moon = min(1., max(0., k)); mt = .75 + .25 * fbm(dx * 90, dy * 90, dz * 90, 3)
                for c in range(3): sky[c] += moon * mt * 2.4 * (1., .97, .88)[c] + (.10 * math.exp((cs - 1) * 900) + .035 * math.exp((cs - 1) * 60)) * (1., .95, .85)[c]
                if dy > .02 and moon == 0:
                    gx = az * 210 * ce; gy = el * 210; a = int(math.floor(gx)); b = int(math.floor(gy)); s = h3(a, b, 77)
                    if s > .972: px = gx - a - .2 - .6 * h3(a, b, 5); py = gy - b - .2 - .6 * h3(a, b, 9); m = max(0., 1 - math.sqrt(px * px + py * py) / (.10 + .16 * h3(a, b, 3))); v = m * m * (h3(a, b, 4) ** 3 * 1.6 + .16) * min(1, up * 5); sky[0] += v; sky[1] += v * .97; sky[2] += v * 1.05
            else:
                d = max(0., (cs - .99985) / .00010); d = min(1., d) * (1 - over)
                for c in range(3): sky[c] += sunC[c] * (d * 6 + .10 * math.exp((cs - 1) * 700) + .03 * math.exp((cs - 1) * 60)) * (1 - over * .8)
            # clouds
            tr = 1.; col = np.zeros(3); dm = 0.
            if dy > .012:
                t0 = B / dy; t1 = min(T / dy, far)
                if t0 < far:
                    N = 90; st = (t1 - t0) / N; st = min(st, 90. + t0 * .012); t = t0 + st * h3(i, j, 3); ph = .55 * hg(cs, .55) + .30 * hg(cs, -.15) + .12 * hg(cs, .88); wsum = 0.
                    n = 0
                    while t < t1 and n < 240 and tr > .02:
                        n += 1; x = dx * t + seed; y = dy * t; z = dz * t; d = dens(x, y, z, B, T, cov, sc, ero, 5)
                        if d > .005:
                            od = 0.; ls = 55.; lt = 0.
                            for k in range(6): lt += ls; ls *= 1.55; od += dens(x + sun[0] * lt, y + sun[1] * lt, z + sun[2] * lt, B, T, cov, sc, ero, 3 if k > 1 else 4) * ls
                            od *= ext; li = math.exp(-od) + .45 * math.exp(-od * .28) + .16 * math.exp(-od * .07); pw = 1 - .55 * math.exp(-d * 5); h = (y - B) / (T - B); a = 1 - math.exp(-d * ext * st)
                            for c in range(3): col[c] += tr * a * (sunC[c] * li * ph * 9 * pw + (ambB[c] * (1 - h) * .75 + ambT[c] * (.35 + .8 * h)) * .95)
                            dm += tr * a * t; wsum += tr * a; tr *= 1 - a
                        t += st * (1. if d > .005 else 1.6)
                    if wsum > 0:
                        hz = 1 - math.exp(-(dm / wsum) / haze)
                        for c in range(3): col[c] = col[c] * (1 - hz) + sky[c] * hz * (1 - tr)
            for c in range(3):
                v = sky[c] * tr + col[c]; k = math.exp(-max(dy, 0.) * 26) * .75 if over + night > 0 else math.exp(-max(dy, 0.) * 30) * .35; im[j, i, c] = v * (1 - k) + hazeC[c] * k
    return im
def S(az, el): a, e = math.radians(az), math.radians(el); return np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
A = lambda *v: np.array(v, float)
def D(x, y, z): v = np.array([x, y, -z]); return v / np.linalg.norm(v)      # same direction as the sun in forts.py
P = dict(
 village=dict(sun=D(.62, .42, .48), turb=.9, sunC=A(1.75, 1.45, 1.05), ambT=A(.40, .54, .82), ambB=A(.74, .66, .60), B=1500., T=2700., cov=.40, sc=4200., ero=1.0, ext=.0045, far=60000., hazeC=A(1.12, .86, .60), haze=36000., skyMul=1.35, tint=A(1.04, .98, .98), over=0., night=0., seed=5000., exp=.92),
 court=dict(sun=D(-.55, .50, .52), turb=.8, sunC=A(1.75, 1.30, .85), ambT=A(.44, .50, .78), ambB=A(.80, .58, .50), B=1300., T=3600., cov=.50, sc=5200., ero=.92, ext=.0050, far=60000., hazeC=A(1.10, .74, .54), haze=30000., skyMul=1.4, tint=A(1.06, .96, .98), over=0., night=0., seed=33000., exp=.90),
 lake=dict(sun=D(-.70, .30, -.42), turb=1.25, sunC=A(1.9, 1.02, .52), ambT=A(.42, .40, .66), ambB=A(.86, .48, .42), B=1500., T=3300., cov=.54, sc=5000., ero=.92, ext=.0048, far=60000., hazeC=A(1.25, .68, .42), haze=32000., skyMul=1.25, tint=A(1.16, .88, .98), over=0., night=0., seed=12000., exp=.95),
 night=dict(sun=D(-.386, .407, -.828), turb=1., sunC=A(.30, .33, .42), ambT=A(.020, .034, .100), ambB=A(.095, .080, .150), B=1600., T=2700., cov=.40, sc=4600., ero=.95, ext=.0045, far=60000., hazeC=A(.20, .13, .16), haze=26000., skyMul=1., tint=A(1,1,1), over=0., night=1., seed=61000., exp=1.35),
)
def tm(x): x = np.maximum(x, 0); return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
def go(n, out):
    p = dict(P[n]); e = p.pop('exp'); im = render(**p); pass
    x = tm(im * e * .62); x = np.where(x > .0031308, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - .055, 12.92 * x)
    x = x + (np.random.default_rng(1).random(x.shape) - .5) / 255
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/sky-{n}.webp', quality=88, method=6); print(n, flush=True)
if __name__ == '__main__':
    for n in (sys.argv[2:] or P): go(n, sys.argv[1])
