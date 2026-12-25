"""Makes the four landscapes: periodic noise, water erosion, baked sunlight and colour, and a flying route through the low ground.
  python land.py out_dir [name ...]
Writes h-NAME.webp (lossless, height in two bytes), c-NAME.webp (colour), s-NAME.webp (sunlight and shadow) and route-NAME.json."""
import sys, math, json, heapq, numpy as np
from numba import njit, prange
from PIL import Image
N, SIZE = 2048, 16384.; CELL = SIZE / N; LO, HI = -400., 3600.
@njit(fastmath=True)
def grad(ix, iy, s):
    n = (ix * 73856093) ^ (iy * 19349663) ^ (s * 83492791); n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; a = ((n ^ (n >> 16)) & 0xffff) / 65536. * 6.2831853; return math.cos(a), math.sin(a)
@njit(fastmath=True)
def pn(x, y, p, s):                       # gradient noise that repeats every p cells
    a = math.floor(x); b = math.floor(y); fx = x - a; fy = y - b; i = int(a); j = int(b); u = fx ** 3 * (fx * (fx * 6 - 15) + 10); v = fy ** 3 * (fy * (fy * 6 - 15) + 10); r = 0.
    for dj in (0, 1):
        for di in (0, 1):
            gx, gy = grad((i + di) % p, (j + dj) % p, s); r += (gx * (fx - di) + gy * (fy - dj)) * (u if di else 1 - u) * (v if dj else 1 - v)
    return r * 1.5
@njit(fastmath=True)
def fbm(x, y, p, o, s, g=.5):
    r = 0.; a = 1.; t = 0.
    for k in range(o): r += a * pn(x * p, y * p, p, s + k); t += a; a *= g; p *= 2
    return r / t
@njit(fastmath=True)
def ridge(x, y, p, o, s, g=.5):
    r = 0.; a = 1.; t = 0.; w = 1.
    for k in range(o): n = 1 - abs(pn(x * p, y * p, p, s + k)); n *= n; r += a * n * w; w = min(1., max(0., n * 1.6)); t += a; a *= g; p *= 2
    return r / t
@njit(fastmath=True)
def ss(a, b, x): t = min(1., max(0., (x - a) / (b - a))); return t * t * (3 - 2 * t)
@njit(parallel=True, fastmath=True)
def shape(kind):
    H = np.zeros((N, N), np.float64)
    for j in prange(N):
        for i in range(N):
            x = i / N; y = j / N; wx = x + .035 * fbm(x, y, 4, 4, 90); wy = y + .035 * fbm(x, y, 4, 4, 95)
            if kind == 0:                 # big snowy ridges with one wide valley
                v = ridge(wx, wy, 3, 8, 3); m = ss(-.35, .45, fbm(wx, wy, 3, 3, 40)); vy = abs((wx + .11 * math.sin(6.2831853 * wy) + .05 * math.sin(12.5663706 * wy + 1) - .5)); val = ss(.02, .22, min(vy, 1 - vy)); H[j, i] = -30 + val * (240 + 3000 * v ** 1.35 * (.45 + .75 * m)) + 60 * fbm(wx, wy, 12, 4, 60)
            elif kind == 1:               # islands
                n = fbm(wx, wy, 5, 3, 11); k = ss(.13, .52, n); r = ridge(wx, wy, 10, 6, 17); sh = ss(-.02, .22, n); H[j, i] = -90 + 86 * sh + k * (60 + 760 * r * k) + 10 * k * fbm(wx, wy, 40, 4, 61); H[j, i] += 420 * ss(.62, .80, pn(wx * 14, wy * 14, 14, 33)) * ss(.03, .12, n)   # steep green pillars
            elif kind == 2:               # table mountains and canyons
                c = abs(fbm(wx, wy, 3, 4, 21)); c2 = abs(fbm(wx, wy, 7, 4, 27)); can = ss(.035, .11, c); sm = ss(.02, .06, c2); pl = fbm(wx, wy, 5, 5, 50); h = 380 + 360 * ss(-.25, .35, pl) + 90 * fbm(wx, wy, 9, 5, 52); st = 105.; q = h / st; f = q - math.floor(q); h = (math.floor(q) + ss(.55, .95, f)) * st * .8 + h * .2; H[j, i] = 20 + 12 * fbm(wx, wy, 24, 4, 70) + (h * (.32 + .68 * sm)) * can
            else:                         # the top of a storm, with black peaks through it
                a = abs(fbm(wx, wy, 5, 6, 31, .52)); b = 1 - abs(pn(wx * 11, wy * 11, 11, 37)); H[j, i] = 60 + 620 * (1 - a * 2.6) * ss(-.5, .5, fbm(wx, wy, 3, 3, 39)) + 90 * b * b + 40 * (1 - abs(pn(wx * 34, wy * 34, 34, 38)))
    return H
@njit(fastmath=True)
def erode(H, n, seed, cap, er, dep, inertia, rad):
    np.random.seed(seed); F = np.zeros_like(H); br = []
    for a in range(-rad, rad + 1):
        for b in range(-rad, rad + 1):
            d = math.sqrt(a * a + b * b)
            if d < rad: br.append((a, b, rad - d))
    tw = sum([q[2] for q in br])
    for _ in range(n):
        x = np.random.random() * N; y = np.random.random() * N; dx = dy = 0.; v = 1.; w = 1.; s = 0.
        for it in range(90):
            i = int(x); j = int(y); u = x - i; t = y - j; i %= N; j %= N; i1 = (i + 1) % N; j1 = (j + 1) % N; a = H[j, i]; b = H[j, i1]; c = H[j1, i]; d = H[j1, i1]; gx = (b - a) * (1 - t) + (d - c) * t; gy = (c - a) * (1 - u) + (d - b) * u; h = a * (1 - u) * (1 - t) + b * u * (1 - t) + c * (1 - u) * t + d * u * t
            dx = dx * inertia - gx * (1 - inertia); dy = dy * inertia - gy * (1 - inertia); l = math.sqrt(dx * dx + dy * dy)
            if l < 1e-6: break
            dx /= l; dy /= l; x = (x + dx) % N; y = (y + dy) % N; F[j, i] += w; i2 = int(x) % N; j2 = int(y) % N; u2 = x - int(x); t2 = y - int(y); i3 = (i2 + 1) % N; j3 = (j2 + 1) % N; h2 = (H[j2, i2] * (1 - u2) + H[j2, i3] * u2) * (1 - t2) + (H[j3, i2] * (1 - u2) + H[j3, i3] * u2) * t2; dh = h2 - h
            C = max(-dh, .4) * v * w * cap
            if s > C or dh > 0:
                q = min(dh, s) if dh > 0 else (s - C) * dep; s -= q; H[j, i] += q * (1 - u) * (1 - t); H[j, i1] += q * u * (1 - t); H[j1, i] += q * (1 - u) * t; H[j1, i1] += q * u * t
            else:
                q = min((C - s) * er, -dh); s += q
                for (a_, b_, z) in br: H[(j + b_) % N, (i + a_) % N] -= q * z / tw
            v = math.sqrt(max(.01, v * v - dh * .12)); v = min(v, 6.); w *= .982
            if h2 < -2: break
    return F
@njit(parallel=True, fastmath=True)
def light(H, sx, sy, sz):                 # soft shadow along the sun, and how much sky each point sees
    S = np.zeros((N, N)); A = np.zeros((N, N)); t = sy / math.hypot(sx, sz); ux = sx / math.hypot(sx, sz); uz = sz / math.hypot(sx, sz)
    def_ = 16
    for j in prange(N):
        for i in range(N):
            h = max(H[j, i], 0.); k = 1.; d = 1.2
            while d < 420:
                x = i + ux * d; y = j + uz * d; a = int(math.floor(x)); b = int(math.floor(y)); u = x - a; v = y - b; g = (H[b % N, a % N] * (1 - u) + H[b % N, (a + 1) % N] * u) * (1 - v) + (H[(b + 1) % N, a % N] * (1 - u) + H[(b + 1) % N, (a + 1) % N] * u) * v; e = (h + d * CELL * t - g) / (d * CELL); k = min(k, .5 + e * 22); d *= 1.045
                if h + d * CELL * t > 3400 or k <= 0: break
            S[j, i] = min(1., max(0., k)); o = 0.
            for q in range(def_):
                an = q / def_ * 6.2831853 + .3; cx = math.cos(an); cz = math.sin(an); m = 0.; d = 1.5
                while d < 110: m = max(m, (H[int(j + cz * d) % N, int(i + cx * d) % N] - h) / (d * CELL)); d *= 1.5
                o += 1 - m / math.sqrt(1 + m * m)
            A[j, i] = o / def_
    return S, A
def blur(a, s):
    f = np.fft.rfft2(a); ky = np.fft.fftfreq(N)[:, None]; kx = np.fft.rfftfreq(N)[None]; return np.fft.irfft2(f * np.exp(-2 * (np.pi * s) ** 2 * (kx ** 2 + ky ** 2)), a.shape)
def noise(p, o, s):
    @njit(parallel=True, fastmath=True)
    def f():
        r = np.zeros((N, N))
        for j in prange(N):
            for i in range(N): r[j, i] = fbm(i / N, j / N, p, o, s)
        return r
    return f()
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def col(h): return np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
def mix(a, b, k): return a + (np.asarray(b) - a) * k[..., None]
def S(az, el): a, e = math.radians(az), math.radians(el); return math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)
SUN = dict(himadri=S(38, 17), sea=S(-42, 46), rann=S(28, 12), storm=S(-20, 30))
def paint(name, H, F, AO, slope, big, fine):
    C = np.zeros((N, N, 3)); L = lambda c: C + col(c)
    if name == 'himadri':
        C = mix(L('#6e665f'), col('#4a443f'), st(-.4, .5, fine + big)); C = mix(C, col('#8a7f73'), st(.1, .5, fine) * .5)
        grass = (1 - st(.55, 1.0, slope + fine * .3)) * (1 - st(1050, 1500, H + big * 500)); C = mix(C, col('#7a7a44'), grass); wood = (1 - st(.75, 1.25, slope)) * (1 - st(620, 1050, H + big * 460 + fine * 160)) * st(-.25, .05, big + fine * .6); C = mix(C, col('#24361f'), wood * .95)
        snow = st(950, 1500, H + big * 420 + fine * 200) * (1 - st(.95, 1.55, slope + fine * .35)); C = mix(C, col('#eef2f7'), snow); C = mix(C, col('#d6cdb8'), st(3.2, 5.5, np.log1p(F)) * (1 - snow) * .45 * (H < 900))
        C = mix(C, col('#b9ad94'), (1 - st(2, 16, H)) * (H > -3))
    elif name == 'sea':
        C = mix(L('#7d766b'), col('#59544c'), st(-.3, .5, fine)); wood = (1 - st(1.5, 2.4, slope + fine * .5)) * st(6, 26, H); C = mix(C, col('#1f4a1c'), wood); C = mix(C, col('#4f7a2b'), wood * st(-.1, .5, big + fine) * .8); C = mix(C, col('#16361b'), wood * st(.1, .5, -fine) * .6); C = mix(C, col('#f1e3bd'), 1 - st(5, 11, H + fine * 5)); C = mix(C, col('#d8e8c8'), (1 - st(-30, -4, H)) * .0)
        C = mix(C, col('#7b6a48'), st(.18, .5, noise(60, 3, 7)) * (H < -3) * .7)
    elif name == 'rann':
        b = np.sin((H + 14 * big) / 11.) * .5 + np.sin((H + 10 * fine) / 27.) * .5; C = mix(L('#b5562e'), col('#7c2f1f'), st(-.2, .7, b)); C = mix(C, col('#e2a066'), st(.35, .95, -b) * .8); flat = 1 - st(.25, .6, slope); C = mix(C, col('#d08a50'), flat * .75); C = mix(C, col('#efe4d6'), flat * (1 - st(24, 44, H + fine * 14)) * st(-.25, .15, big)); C = mix(C, col('#6b6a3a'), flat * st(.25, .5, fine + big * .4) * (H > 45) * .5)
    else:
        C = L('#dfe4ee'); C = mix(C, col('#a9b2c6'), st(-.3, .4, fine) * .3)
    ao = np.clip(AO, 0, 1) ** (.6 if name == 'storm' else 1.1); return C * (.22 + .78 * ao)[..., None]
def route(H, name):                       # the cheapest closed way through the low ground, once around the map in z
    n = 128; k = N // n; G = np.maximum(blur(H, 10)[::k, ::k], 0); c = 1 + (G / 60.) ** 1.6; best = None
    if name == 'sea': c = 1 + (np.maximum(blur(H, 5)[::k, ::k], 0) / 12.) ** 1.5 + 5 * (1 - np.clip(blur((H > 0) * 1., 34)[::k, ::k] * 7, 0, 1))   # hug the islands
    for x0 in range(0, n, 8):
        D = np.full((n, n * 3), 1e18); P = {}; D[0, x0 + n] = 0; pq = [(0., 0, x0 + n)]
        while pq:
            d, j, i = heapq.heappop(pq)
            if d > D[j, i]: continue
            if j == n - 1: continue
            for dj, di in ((1, 0), (1, 1), (1, -1), (0, 1), (0, -1)):
                a, b = j + dj, i + di
                if 0 <= b < n * 3:
                    e = d + (c[a, b % n]) * math.hypot(dj, di)
                    if e < D[a, b]: D[a, b] = e; P[(a, b)] = (j, i); heapq.heappush(pq, (e, a, b))
        for i in range(x0 + n - 1, x0 + n + 2):
            if best is None or D[n - 1, i] < best[0]:
                q = (n - 1, i); L = []
                while q in P: L.append(q); q = P[q]
                L.append(q); best = (D[n - 1, i], L[::-1])
    p = np.array(best[1], float)[:, ::-1] * k * CELL; p[:, 0] -= SIZE     # x, z
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; m = 160; t = np.linspace(0, seg[-1], m, endpoint=False); q = np.stack([np.interp(t, seg, p[:, 0]), np.interp(t, seg, p[:, 1])], 1)
    sh = np.array([0, SIZE])
    for _ in range(14): q = (np.vstack([q[-1:] - sh, q[:-1]]) + 2 * q + np.vstack([q[1:], q[:1] + sh])) / 4
    return [[round(a, 1), round(b, 1)] for a, b in q]
def go(name, out):
    kind = ['himadri', 'sea', 'rann', 'storm'].index(name); H = shape(kind); er = [(900000, 3., .25, .25, .08, 3), (420000, 2.5, .22, .25, .1, 3), (320000, 2.2, .16, .3, .15, 3), (1, 1, .1, .1, .1, 2)][kind]; F = erode(H, er[0], 5, *er[1:]); print(name, 'height', H.min(), H.max(), flush=True)
    if kind < 3: H = H * .6 + blur(H, .7) * .4
    s = SUN[name]; Sh, AO = light(H, *s); gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * CELL); gz = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * CELL); slope = np.hypot(gx, gz); nl = (-gx * s[0] + s[1] - gz * s[2]) / np.sqrt(1 + slope ** 2)
    if kind == 3: nl = nl * .6 + .35; Sh = .35 + .65 * Sh
    sun = np.clip(nl, 0, 1) * Sh; sun = np.where(H < -1, s[1] * np.clip(Sh, 0, 1), sun); big = noise(6, 4, 101); fine = noise(40, 5, 111); C = paint(name, H, F, AO, slope, big, fine)
    enc = lambda c: (np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
    Image.fromarray(enc(C)).save(f'{out}/c-{name}.webp', quality=82, method=6); Image.fromarray((np.sqrt(np.clip(sun, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{out}/s-{name}.webp', quality=80, method=6)
    h = H.reshape(N // 2, 2, N // 2, 2).mean((1, 3)); v = np.clip((h - LO) / (HI - LO) * 16383, 0, 16383).round().astype(int); im = np.zeros((N // 2, N // 2, 3), np.uint8); im[..., 0] = v >> 6; im[..., 1] = (v & 63) * 4; Image.fromarray(im).save(f'{out}/h-{name}.webp', lossless=True, method=6, quality=100)
    json.dump(route(H, name), open(f'{out}/route-{name}.json', 'w')); np.save(f'/tmp/w/H-{name}.npy', H); print(name, 'done', flush=True)
if __name__ == '__main__':
    for n in (sys.argv[2:] or SUN): go(n, sys.argv[1])
