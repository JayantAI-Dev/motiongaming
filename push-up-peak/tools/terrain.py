"""The mountain range around the climb: sculpted, eroded, then lit once and saved as a picture wrapped on a mesh.
The climber always hangs at the origin and only goes up, so the land is stored in rings around them: columns are
compass directions, rows run outwards and are packed where the slopes actually face the climber.
  python terrain.py out_dir [place ...]       (keeps the eroded height map in /tmp/w/height.npy)"""
import sys, os, math, numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter as G
N, EXT = 1536, 14000.                  # grid, half width in metres
AZ0, AZW = -150., 200.                 # compass range that can be seen (0 = straight into the wall)
TW, TH, MW, MH = 4096, 2048, 513, 257
C = np.array([math.sin(math.radians(-50)), -math.cos(math.radians(-50))]); U = np.array([-C[1], C[0]])   # down the valley, and to its right
@njit(fastmath=True)
def h2(x, y): n = (x * 73856093) ^ (y * 19349663); n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
@njit(fastmath=True)
def vn(x, y):
    a = math.floor(x); b = math.floor(y); x -= a; y -= b; i = int(a); j = int(b); x = x * x * x * (x * (x * 6 - 15) + 10); y = y * y * y * (y * (y * 6 - 15) + 10)
    return (h2(i, j) * (1 - x) + h2(i + 1, j) * x) * (1 - y) + (h2(i, j + 1) * (1 - x) + h2(i + 1, j + 1) * x) * y
@njit(fastmath=True)
def fbm(x, y, o):
    s = 0.; a = .5; t = 0.
    for i in range(o): s += a * vn(x, y); t += a; a *= .5; x, y = x * 1.62 - y * 1.21 + 17.1, x * 1.21 + y * 1.62 + 3.7
    return s / t
@njit(fastmath=True)
def ridged(x, y, o):
    s = 0.; a = .5; t = 0.; p = 1.
    for i in range(o): v = 1 - abs(vn(x, y) * 2 - 1); v *= v; s += a * v * p; p = min(1., v * 1.6); t += a; a *= .5; x, y = x * 1.62 - y * 1.21 + 7.1, x * 1.21 + y * 1.62 + 31.7
    return s / t
@njit(parallel=True, fastmath=True)
def base(cx, cz, ux, uz):
    H = np.zeros((N, N))
    for j in prange(N):
        for i in range(N):
            x = (i / (N - 1) * 2 - 1) * EXT; z = (j / (N - 1) * 2 - 1) * EXT; wx = x + 700 * (fbm(x / 2600 + 5, z / 2600, 3) - .5); wz = z + 700 * (fbm(x / 2600 + 50, z / 2600 + 9, 3) - .5)
            t = wx * cx + wz * cz; u = wx * ux + wz * uz; ax = -700 + 620 * math.sin(t / 1500 + .4) + 260 * math.sin(t / 640); d = abs(u - ax)
            head = 1 / (1 + math.exp(-(t - 7200) / 700)); fl = 2150 + max(0., t) * .055 + 1500 * head
            v = 1 - math.exp(-(d / 2300) ** 1.25); rd = ridged(wx / 3300 + 3.3, wz / 3300 + 1.7, 7); side = 1500 + 2350 * rd + 700 * (fbm(x / 5200, z / 5200 + 40, 2) - .5)
            h = fl + v * side
            for (pt, pu, ph, pw) in ((9300., 500., 3300., 1500.), (6200., -3300., 1800., 1300.), (5200., 2700., 1500., 1200.), (11500., -3200., 2300., 1700.), (3600., -4300., 1300., 1300.)):
                qx = t - pt; qu = u - pu; an = math.atan2(qu, qx); r = math.hypot(qx, qu) * (1 + .20 * math.cos(3 * an + pt) + .10 * math.cos(5 * an + pu)); k = max(0., 1 - r / (pw * 1.9)); h += ph * k ** 1.45 * (.80 + .35 * rd)
            H[j, i] = h + 60 * (fbm(x / 260, z / 260, 4) - .5)
    return H
@njit(fastmath=True)
def erode(H, n, seed):
    np.random.seed(seed); S = H.shape[0]; cell = 2 * EXT / (S - 1)
    for k in range(n):
        x = np.random.random() * (S - 3) + 1; y = np.random.random() * (S - 3) + 1; dx = dy = 0.; v = 1.; w = 1.; s = 0.
        for step in range(70):
            i = int(x); j = int(y); fx = x - i; fy = y - j; a = H[j, i]; b = H[j, i + 1]; c = H[j + 1, i]; d = H[j + 1, i + 1]
            gx = ((b - a) * (1 - fy) + (d - c) * fy) / cell; gy = ((c - a) * (1 - fx) + (d - b) * fx) / cell; h = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
            dx = dx * .1 - gx * .9; dy = dy * .1 - gy * .9; L = math.hypot(dx, dy)
            if L < 1e-7: break
            dx /= L; dy /= L; x2 = x + dx; y2 = y + dy
            if x2 < 1 or y2 < 1 or x2 >= S - 2 or y2 >= S - 2: break
            i2 = int(x2); j2 = int(y2); f2 = x2 - i2; g2 = y2 - j2; h2_ = (H[j2, i2] * (1 - f2) + H[j2, i2 + 1] * f2) * (1 - g2) + (H[j2 + 1, i2] * (1 - f2) + H[j2 + 1, i2 + 1] * f2) * g2; dh = (h2_ - h) / cell
            cap = max(-dh, .01) * v * w * 7.
            if s > cap or dh > 0: q = min(s, dh) if dh > 0 else (s - cap) * .08; s -= q; e = q * cell
            else: q = min((cap - s) * .30, -dh); s += q; e = -q * cell
            H[j, i] += e * (1 - fx) * (1 - fy); H[j, i + 1] += e * fx * (1 - fy); H[j + 1, i] += e * (1 - fx) * fy; H[j + 1, i + 1] += e * fx * fy
            v = math.sqrt(max(.01, v * v - dh * 3.)); v = min(v, 3.); w *= .985; x = x2; y = y2
@njit(fastmath=True)
def hb(H, x, z):
    f = (x / EXT + 1) * .5 * (N - 1); g = (z / EXT + 1) * .5 * (N - 1); f = min(max(f, 1.), N - 2.01); g = min(max(g, 1.), N - 2.01); i = int(f); j = int(g); f -= i; g -= j
    r = 0.
    for m in range(-1, 3):
        b = (((-.5 * g + 1) * g - .5) * g) if m == -1 else ((1.5 * g - 2.5) * g * g + 1) if m == 0 else (((-1.5 * g + 2) * g + .5) * g) if m == 1 else ((.5 * g - .5) * g * g)
        J = min(max(j + m, 0), N - 1); q = 0.
        for n in range(-1, 3): a = (((-.5 * f + 1) * f - .5) * f) if n == -1 else ((1.5 * f - 2.5) * f * f + 1) if n == 0 else (((-1.5 * f + 2) * f + .5) * f) if n == 1 else ((.5 * f - .5) * f * f); q += a * H[J, min(max(i + n, 0), N - 1)]
        r += b * q
    return r
@njit(fastmath=True)
def trees(x, z, d):
    """a conifer wood seen from above: cones; returns height, shade seed"""
    best = 0.; sd = 0.; s = 9.; a = math.floor(x / s); b = math.floor(z / s)
    for j in range(-1, 2):
        for i in range(-1, 2):
            p = int(a) + i; q = int(b) + j
            if h2(p, q + 991) > d: continue
            cx = (p + .15 + .7 * h2(p + 7, q)) * s; cz = (q + .15 + .7 * h2(p, q + 7)) * s; R = 3.4 + 2.6 * h2(p + 3, q + 5); r = math.hypot(x - cx, z - cz) / R
            if r < 1: hh = (1 - r) * R * 3.1
            else: continue
            if hh > best: best = hh; sd = h2(p + 11, q + 13)
    return best, sd
@njit(fastmath=True)
def fine(H, x, z, r, tl):
    h = hb(H, x, z); e = 14.; sl = math.hypot(hb(H, x + e, z) - hb(H, x - e, z), hb(H, x, z + e) - hb(H, x, z - e)) / (2 * e); k = min(1., max(0., (sl - .45) / .7)); o = 3 + int(min(4., max(0., math.log2(5000. / max(r, 100.)) + 1.5)))
    det = (ridged(x / 210, z / 210, o) - .45) * 62 * k + (fbm(x / 90, z / 90, o) - .5) * (9 + 14 * k); return h + det, sl
@njit(fastmath=True)
def wood(h, sl, x, z, tl): return min(1., max(0., (tl + 260 * (fbm(x / 330, z / 330, 3) - .5) * 2 - h) / 160)) * min(1., max(0., (1.25 - sl) / .3)) * min(1., max(0., (fbm(x / 210 + 9, z / 210, 3) - .30) / .12))
@njit(parallel=True, fastmath=True)
def params(H, alt0, alt1, A, R):
    """for each direction: distances so that rows are spent where slopes face the climber"""
    out = np.zeros((A, R)); K = 4000
    W = np.zeros((A, K))
    for a in prange(A):
        az = (AZ0 + AZW * a / (A - 1)) * math.pi / 180; sx = math.sin(az); sz = -math.cos(az); m0 = m1 = -9.; p0 = p1 = 0.
        for k in range(K):
            r = 110 * math.exp(k / (K - 1) * math.log(13600 / 110.)); h = hb(H, sx * r, sz * r); e0 = math.atan2(h - alt0, r); e1 = math.atan2(h - alt1, r)
            w = .00035
            if k: 
                if e0 > m0 - .01: w += max(0., e0 - p0)
                if e1 > m1 - .01: w += max(0., e1 - p1)
            m0 = max(m0, e0); m1 = max(m1, e1); p0 = e0; p1 = e1; W[a, k] = w
    for a in prange(A):
        cum = np.zeros(K); s = 0.
        for k in range(K):
            v = 0.; t = 0.
            for d in range(-14, 15, 2): b = min(max(a + d, 0), A - 1); g = math.exp(-(d / 8.) ** 2); v += g * W[b, k]; t += g
            s += v / t; cum[k] = s
        k = 0
        for i in range(R):
            q = cum[0] + (s - cum[0]) * i / (R - 1)
            while k < K - 2 and cum[k + 1] < q: k += 1
            f = min(1., max(0., (q - cum[k]) / max(1e-12, cum[k + 1] - cum[k]))); out[a, i] = 110 * math.exp((k + f) / (K - 1) * math.log(13600 / 110.))
    return out
@njit(parallel=True, fastmath=True)
def light(H, PR, sun, sunC, sky, bounce, snowl, treel, autumn, night, seed):
    A, R = PR.shape; im = np.zeros((TH, TW, 3), np.float32)
    for i in prange(TW):
        fa = i / (TW - 1) * (A - 1); a = min(int(fa), A - 2); fa -= a; az = (AZ0 + AZW * i / (TW - 1)) * math.pi / 180; sx = math.sin(az); sz = -math.cos(az)
        for j in range(TH):
            r = PR[a, j] * (1 - fa) + PR[a + 1, j] * fa; x = sx * r; z = sz * r; e = max(1.2, r * .0011)
            h, sl = fine(H, x, z, r, treel); w = wood(h, sl, x, z, treel); th = 0.; sd = 0.; nx = 0.; nz = 0.
            hx, _ = fine(H, x + e, z, r, treel); hz, _ = fine(H, x, z + e, r, treel); nx = -(hx - h) / e; nz = -(hz - h) / e
            slope = math.hypot(nx, nz)
            if w > .02 and r < 9000:
                th, sd = trees(x, z, w * .92); ee = max(1.0, e); t1, _ = trees(x + ee, z, w * .92); t2, _ = trees(x, z + ee, w * .92); q = min(1., 2600. / r); nx -= (t1 - th) / ee * .8 * q; nz -= (t2 - th) / ee * .8 * q
            L = math.sqrt(nx * nx + nz * nz + 1); n0 = nx / L; n1 = 1 / L; n2 = nz / L
            # what the ground is made of
            v = fbm(x / 34, z / 34, 4); big = fbm(x / 700, z / 700, 3); st = .5 + .5 * math.sin(h / 17. + 5 * fbm(x / 400, z / 400, 3)); 
            c0 = .20 + .13 * v + .05 * st; c1 = .175 + .115 * v + .035 * st; c2 = .155 + .10 * v + .02 * st                                     # rock
            g = min(1., max(0., (1.15 - slope + (v - .5) * .8) / .25)) * min(1., max(0., (treel + 1000 + 500 * (big - .5) - h) / 250))     # grass
            gr0 = .13 + autumn * .13 + .05 * v; gr1 = .15 + autumn * .035 + .05 * v; gr2 = .045 + .02 * v
            c0 += (gr0 - c0) * g; c1 += (gr1 - c1) * g; c2 += (gr2 - c2) * g
            t = x * C0 + z * C1; u = x * U0 + z * U1
            if h < 2760 and slope < .42 and h > 2150:                                                                     # terraced fields by the village
                f = min(1., max(0., (.42 - slope) / .1)) * (1 - w); k1 = h2(int(math.floor(x / 46 + fbm(x / 90, z / 90, 2) * 2)), int(math.floor(h / 7.))); f *= .8; c0 += (.16 + .20 * k1 - c0) * f; c1 += (.17 + .10 * k1 - c1) * f; c2 += (.05 + .02 * k1 - c2) * f
            if th > .3: k = min(1., th / 5.); dk = .55 + .6 * k; a0 = autumn * (1. if sd > .72 else 0.); c0 = (.030 + .035 * sd + a0 * .30) * dk; c1 = (.052 + .035 * sd + a0 * .13) * dk; c2 = (.026 + .014 * sd) * dk
            sn = min(1., max(0., (h - snowl + 900 * (fbm(x / 600, z / 600, 4) - .5) + 160 * (v - .5)) / 200)) * min(1., max(0., (2.15 - slope + (v - .5) * 1.5) / .45))
            if th > .3: sn *= .55
            c0 += (.86 - c0) * sn; c1 += (.89 - c1) * sn; c2 += (.95 - c2) * sn
            # sun, with long shadows cast by the ridges
            sh = 1.; s = 14.
            for q in range(46):
                yy = h + th * .5 + 3 + sun[1] * s; px = x + sun[0] * s; pz = z + sun[2] * s
                if yy > 7600 or abs(px) > EXT or abs(pz) > EXT: break
                dd = hb(H, px, pz) - yy; sh = min(sh, 1 - (dd + s * .02) / (s * .04))
                if sh <= 0: break
                s *= 1.155
            sh = max(0., min(1., sh)); nl = max(0., n0 * sun[0] + n1 * sun[1] + n2 * sun[2]); nl = nl * (1 - .35 * sn) + .35 * sn * max(0., sun[1] * .6 + .25 * nl)
            ao = 0.
            for d in range(10):
                an = (d + h2(i, j) * .9) * .6283; mx = 0.
                for q in range(7): s = 9. * 2.3 ** q; mx = max(mx, (hb(H, x + math.cos(an) * s, z + math.sin(an) * s) - h) / s)
                ao += 1 / (1 + mx * mx) if mx > 0 else 1.
            ao /= 10.; 
            if w > .02: ao *= .55 + .45 * min(1., th / 7.) if th > .3 else 1 - .45 * w
            up = .5 + .5 * n1
            for c in range(3):
                al = (c0, c1, c2)[c]; o = al * (sunC[c] * nl * sh + sky[c] * ao * up + bounce[c] * (1 - up * .5) * (.4 + .6 * ao)); im[j, i, c] = o
            # houses: a scatter of slate roofs and lit windows on the flatter ground by the river
            if h < 2720 and slope < .38 and r < 5200:
                m = 24.; hx_ = math.floor(x / m); hz_ = math.floor(z / m); k = h2(int(hx_) + 31, int(hz_) + 77); cl = fbm(x / 420 + 3, z / 420 + 8, 2)
                if k < .26 * max(0., (cl - .50) * 6):
                    lx = x / m - hx_ - .5; lz = z / m - hz_ - .5; an = k * 40; ca = math.cos(an); sa = math.sin(an); p = lx * ca + lz * sa; q = -lx * sa + lz * ca
                    if abs(p) < .30 and abs(q) < .20:
                        ns = (1 if q > 0 else -1); rn0 = -sa * ns * .6; rn2 = ca * ns * .6; nl = max(0., (rn0 * sun[0] + .8 * sun[1] + rn2 * sun[2])); a_ = (.30, .12, .09) if k * 97 % 1 < .4 else (.20, .22, .26)
                        for c in range(3): im[j, i, c] = a_[c] * (sunC[c] * nl * sh + sky[c]) 
                    elif night > 0 and abs(p) < .40 and abs(q) < .32 and h2(int(p * 20) + int(hx_), int(q * 20)) < .6:
                        for c in range(3): im[j, i, c] += (3.2, 1.7, .55)[c] * night
    return im
C0, C1 = float(C[0]), float(C[1]); U0, U1 = float(U[0]), float(U[1])
def S(az, el): a, e = math.radians(az), math.radians(el); return np.array([math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)])
A_ = lambda *v: np.array(v, float)
P = dict(
 gorge=dict(alt=(2700, 3250), sun=S(-128, 25), sunC=A_(3.6, 2.25, 1.25), sky=A_(.52, .60, .85), bounce=A_(.20, .16, .12), snowl=4050., treel=3650., autumn=.15, night=.35),
 towers=dict(alt=(3500, 4200), sun=S(-118, 27), sunC=A_(3.9, 3.0, 2.0), sky=A_(.55, .72, 1.05), bounce=A_(.30, .22, .15), snowl=4000., treel=3450., autumn=.85, night=0.),
 ice=dict(alt=(4600, 5300), sun=S(-105, 34), sunC=A_(1.5, 1.75, 2.1), sky=A_(.70, .90, 1.25), bounce=A_(.25, .30, .38), snowl=3000., treel=3300., autumn=0., night=0.),
 bell=dict(alt=(5700, 6300), sun=S(-92, 6), sunC=A_(3.4, 1.65, .95), sky=A_(.34, .42, .80), bounce=A_(.22, .14, .16), snowl=3700., treel=3300., autumn=.2, night=1.),
)
SC = dict(gorge=2.6, towers=2.6, ice=2.6, bell=2.6)
def go(n, out, H):
    p = dict(P[n]); alt = p.pop('alt'); PR = params(H, float(alt[0]), float(alt[1]), 1025, TH); im = light(H, PR, seed=1, **p)
    b = np.stack([np.asarray(Image.fromarray(im[..., c]).resize((TW // 2, TH // 2), Image.BILINEAR).resize((TW, TH), Image.BILINEAR)) for c in range(3)], 2); im = np.maximum(im + (im - b) * .35, 0)
    x = np.sqrt(np.clip(im / SC[n], 0, 1)) + (np.random.default_rng(1).random(im.shape, np.float32) - .5) / 255
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/img/land-{n}.webp', quality=80, method=5)
    ai = np.linspace(0, 1024, MW).round().astype(int); ri = np.linspace(0, TH - 1, MH).round().astype(int); r = PR[ai][:, ri]; az = np.radians(AZ0 + AZW * np.arange(MW) / (MW - 1))[:, None]
    X = np.sin(az) * r; Z = -np.cos(az) * r; h = np.zeros_like(r)
    for i in range(MW):
        for j in range(MH): h[i, j] = fine(H, X[i, j], Z[i, j], r[i, j], 0.)[0]
    np.stack([r.T * 4, h.T * 8], 0).round().astype('<u2').tofile(f'{out}/data/land-{n}.bin'); print(n, flush=True); return im, PR
if __name__ == '__main__':
    f = '/tmp/w/height.npy'
    if os.path.exists(f): H = np.load(f)
    else:
        H = base(*C, *U); erode(H, 900000, 3); b = G(H, 1.1); H = b * .62 + G(H, 3.2) * .38; np.save(f, H)      # keep the ribs, lose the corrugation
    print('height', H.min(), H.max(), 'at the climber', H[N // 2, N // 2], flush=True)
    for n in (sys.argv[2:] or P): go(n, sys.argv[1], H)
