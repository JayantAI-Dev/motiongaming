"""Makes the four landscapes of Tota One: shape, water erosion, flat places for villages, roads, baked sun and colour, and where the forest grows.
  python land.py out_dir [name ...]
Writes h-NAME.webp (height in two bytes), c-NAME.webp (colour), s-NAME.webp (red sun, green sky light), f-NAME.webp (red forest, green kind of tree, blue road) and sites.json.
The noise, erosion and light come from Garuda Squadron's land.py. Map: 8192 m, middle at 0,0, x east, z south, water at height 0."""
import sys, os, math, json, importlib.util, numpy as np
from numba import njit, prange
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('gs', here + '/../../garuda-squadron/tools/land.py'); G = importlib.util.module_from_spec(sp); sp.loader.exec_module(G)
N, SIZE = 2048, 8192.; CELL = SIZE / N; G.CELL = CELL; LO, HI = -60., 1900.
fbm, ridge, pn, ss, st, col, mix, S = G.fbm, G.ridge, G.pn, G.ss, G.st, G.col, G.mix, G.S
@njit(parallel=True, fastmath=True)
def shape(kind):
    H = np.zeros((N, N))
    for j in prange(N):
        for i in range(N):
            x = i / N; y = j / N; wx = x + .02 * fbm(x, y, 5, 4, 90); wy = y + .02 * fbm(x, y, 5, 4, 95); X = (x - .5) * 8192; Z = (y - .5) * 8192; R = math.hypot(X, Z); far = ss(1250, 3300, R); n = fbm(wx, wy, 14, 5, 60); m = fbm(wx, wy, 7, 4, 44)
            if kind == 0:                 # a lake in a bowl, tall snowy mountains around it
                h = 34 + 42 * n + 95 * ss(420, 1350, R) * (.7 + 1.1 * m) + 60 * ss(-.05, .5, m); h += far * (120 + 1500 * ridge(wx, wy, 5, 8, 3) ** 1.5); d = math.hypot((X + 90) / 1.35, Z - 230) + 70 * n + 50 * m; h = -15 + (h + 15) * ss(255, 430, d)
                q = math.hypot(X - 330, Z + 250) + 30 * n; h = 14 + (h - 14) * ss(60, 230, q) if q < 230 else h
            elif kind == 1:               # low sal hills with a wide slow river
                h = 26 + 40 * n + 34 * ss(-.2, .5, m) + far * (60 + 420 * ridge(wx, wy, 7, 6, 13)); c = 250 * math.sin(Z / 430. + .6) + 90 * math.sin(Z / 190. + 2) + 26 * n; d = abs(X - c); h = 5 + (h - 5) * ss(60, 330, d); h = -8 + (h + 8) * ss(34, 62, d + 8 * n)
            elif kind == 2:               # red table mountains with a drowned canyon
                c = 260 * math.sin(Z / 520. + 2.2) + 120 * math.sin(Z / 230.); d = abs(X - c) + 55 * n; d2 = abs(Z + 160 - 220 * math.sin(X / 420. + 1)) + 50 * m + (0 if X > c else 400); w = 78 + 70 * ss(.1, .5, fbm(wx, wy, 9, 3, 77) + .25); can = ss(w, w + 120, d); sm = ss(45, 130, d2); h = 118 + 62 * ss(-.25, .35, m) + 26 * n + far * (90 + 560 * ss(.25, .7, ridge(wx, wy, 6, 5, 23))); q = h / 34.; f = q - math.floor(q); h = (math.floor(q) + ss(.5, .95, f)) * 34. * .75 + h * .25; h = 14 + (h - 14) * (.25 + .75 * sm); h = -16 + (h + 16) * can
            else:                         # one long burning mountain between two lakes
                u = (X * .8 + Z * .6); v = (-X * .6 + Z * .8); top = math.exp(-(v / 330.) ** 2) * (.72 + .5 * fbm(wx, wy, 9, 3, 71)); h = 30 + 34 * n + 330 * top * ss(1700, 500, abs(u)) + 50 * ss(-.1, .5, m) + far * (120 + 1200 * ridge(wx, wy, 5, 8, 31) ** 1.4)
                for cx, cz, r in ((-560., 560., 215.), (640., -420., 190.)): d = math.hypot((X - cx), (Z - cz) * 1.25) + 50 * n + 30 * m; h = -14 + (h + 14) * ss(r, r + 150, d)
            H[j, i] = h
    return H
# flat places: name, x, z, radius ; roads: points the road passes
SITES = dict(
 neelam=dict(base=(-600, 640, 46), devgaon=(610, -20, 120), tower=(-520, -560, 20), camp=(60, -430, 42), ghat=(330, 610, 60), meadow=(-760, 60, 60)),
 hathi=dict(base=(-640, 720, 46), salboni=(640, 420, 115), school=(-560, -330, 60), depot=(470, -560, 62), rock=(-250, -760, 36), ford=(160, 120, 40), meadow=(700, -120, 60)),
 lal=dict(base=(-760, 620, 46), mandir=(330, -330, 34), basti=(700, 300, 95), camp=(-560, -420, 45), bridge=(-420, 80, 30), dam=(620, -700, 50)),
 kaali=dict(base=(-900, 200, 46), kohra=(-300, 860, 125), rampur=(900, -120, 110), hospital=(180, 620, 55), tower=(60, 60, 20), camp=(-420, -420, 45)))
ROADS = dict(neelam=[[(-1500, 900), (-600, 690), (-200, 640), (330, 650), (640, 330), (660, 60), (900, -300), (1500, -520)]],
 hathi=[[(-1500, 860), (-640, 760), (-560, 300), (-600, -290), (-300, -640), (100, -720), (470, -500), (740, -120), (700, 380), (1500, 640)]],
 lal=[[(-1500, 700), (-760, 580), (-620, 200), (-700, -200), (-560, -470), (-200, -900), (-60, -1500)], [(1500, 420), (760, 260), (420, 60), (380, -290), (600, -640), (1500, -900)]],
 kaali=[[(-1500, 160), (-900, 240), (-760, 800), (-300, 800), (180, 660), (640, 330), (860, -60), (1500, -300)]])
SUN = dict(neelam=S(-48, 32), hathi=S(62, 24), lal=S(-70, 13), kaali=S(30, 42))
def spline(P, step=4.):
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; n = max(4, int(np.hypot(*(c - b)) / step)); t = np.arange(n)[:, None] / n; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(o)
def look(H, x, z): i = np.clip(((x + SIZE / 2) / CELL).astype(int), 0, N - 1); j = np.clip(((z + SIZE / 2) / CELL).astype(int), 0, N - 1); return H[j, i]
def carve(H, name):                       # roads and flat places; returns how much road there is
    X, Z = np.meshgrid((np.arange(N) + .5) * CELL - SIZE / 2, (np.arange(N) + .5) * CELL - SIZE / 2); road = np.zeros_like(H); clear = np.zeros_like(H)
    for P in ROADS[name]:
        q = spline(P); h = np.maximum(look(G.blur(H, 4), q[:, 0], q[:, 1]), 3.5); k = np.hanning(61); k /= k.sum(); h = np.convolve(np.pad(h, 30, 'edge'), k, 'valid'); D = np.full_like(H, 1e9); T = np.zeros_like(H)
        for (x, z), y in zip(q, h):
            i, j = int((x + SIZE / 2) / CELL), int((z + SIZE / 2) / CELL); a, b = slice(max(0, j - 9), j + 10), slice(max(0, i - 9), i + 10); d = np.hypot(X[a, b] - x, Z[a, b] - z); m = d < D[a, b]; D[a, b] = np.where(m, d, D[a, b]); T[a, b] = np.where(m, y, T[a, b])
        k = 1 - st(7, 32, D); H = H + (T - H) * k * (D < 1e8); road = np.maximum(road, 1 - st(3., 7., D)); clear = np.maximum(clear, 1 - st(9, 16, D))
    for n, (x, z, r) in SITES[name].items():
        d = np.hypot(X - x, Z - z); m = d < r; y = max(4., float(np.median(H[m]))); slope = .35 if n in ('devgaon', 'kohra', 'rampur', 'basti') else 0.; t = y + (H - y) * slope; H = H + (np.maximum(t, 3.) - H) * (1 - st(r * .75, r * 1.7, d)); clear = np.maximum(clear, 1 - st(r * .85, r * 1.15, d))
    return H, road, clear
def paint(name, H, F, AO, slope, big, fine, wood, road):
    L = lambda c: np.zeros((N, N, 3)) + col(c); X, Z = np.meshgrid((np.arange(N) + .5) * CELL - SIZE / 2, (np.arange(N) + .5) * CELL - SIZE / 2); far = st(1500, 2100, np.hypot(X, Z)); rock = st(.62, 1.05, slope + fine * .25)
    P = dict(neelam=('#5d6540', '#7d7950', '#3e4527', '#2b4524', '#7d766c', '#5b554d', '#b3a68c'), hathi=('#80753f', '#9c8450', '#6b5230', '#4a5a22', '#9a6a48', '#6d4a35', '#c9ab7a'), lal=('#94744a', '#a8845a', '#7a5434', '#46512a', '#a8684a', '#77452f', '#cfa67c'), kaali=('#59603f', '#6f6b46', '#3a3d26', '#26391f', '#6e6a66', '#4c4845', '#8f8471'))[name]
    C = mix(L(P[0]), col(P[1]), st(-.3, .4, big + fine * .7)); C = mix(C, col(P[2]), wood * (1 - far) * .85); C = mix(C, col(P[3]), wood * far * (.8 + .2 * st(-.3, .3, fine)))
    if name == 'lal': b = np.sin((H + 8 * big) / 4.6) * .5 + np.sin((H + 6 * fine) / 11.) * .5; R = mix(L(P[4]), col(P[5]), st(-.2, .7, b)); R = mix(R, col('#d09c74'), st(.4, .95, -b) * .7)
    else: R = mix(L(P[4]), col(P[5]), st(-.4, .5, fine + big))
    C = C + (R - C) * rock[..., None]
    if name in ('neelam', 'kaali'): C = mix(C, col('#eef2f7'), st(560, 860, H + big * 220 + fine * 90) * (1 - st(1.0, 1.7, slope)))
    C = mix(C, col(P[6]), (1 - st(.6, 4.5, H + fine * 3)) * (H > -2.5) * (1 - rock * .7)); C = mix(C, col(P[6]) * .45, st(-2, -9, H) * .8); C = mix(C, col('#9c8867') if name != 'lal' else col('#d9ab7d'), road * .85)
    return C * (.35 + .65 * np.clip(AO, 0, 1) ** 1.1)[..., None]
def go(name, out):
    k = list(SITES).index(name); H = shape(k); H0 = H.copy(); F = G.erode(H, [420000, 160000, 220000, 420000][k], 5, 2.6, .2, .25, .1, 3); H = np.clip(H, H0 - 14, H0 + 14); H = H * .6 + G.blur(H, .8) * .4; H, road, clear = carve(H, name); print(name, H.min(), H.max(), flush=True)
    s = SUN[name]; Sh, AO = G.light(H, *s); gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * CELL); gz = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * CELL); slope = np.hypot(gx, gz); nl = (-gx * s[0] + s[1] - gz * s[2]) / np.sqrt(1 + slope ** 2); big = G.noise(12, 4, 101 + k * 31); fine = G.noise(80, 5, 111); mid = G.noise(26, 4, 121 + k * 37)
    wood = st([-.16, -.05, .02, -.2][k], [.10, .2, .3, .08][k], mid + big * .6 + .12) * (1 - st(.75, 1.05, slope)) * st(2.5, 7, H) * (1 - st(430, 620, H + big * 160)) * (1 - clear)
    C = paint(name, H, F, AO, slope, big, fine, wood, road); sun = np.clip(nl, 0, 1) * Sh; sun = np.where(H < .2, s[1] * Sh, sun)
    enc = lambda c: (np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8); Image.fromarray(enc(C)).save(f'{out}/c-{name}.webp', quality=80, method=6)
    q = np.zeros((N, N, 3)); q[..., 0] = np.sqrt(np.clip(sun, 0, 1)); q[..., 1] = np.clip(AO, 0, 1); q[..., 2] = q[..., 1]; Image.fromarray((q * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.BOX).save(f'{out}/s-{name}.webp', quality=82, method=6)
    w = np.stack([wood, st(-.25, .25, G.noise(18, 3, 131)), road], 2); Image.fromarray((w * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.BOX).save(f'{out}/f-{name}.webp', quality=88, method=6)
    h = H.reshape(N // 2, 2, N // 2, 2).mean((1, 3)); v = np.clip((h - LO) / (HI - LO) * 16383, 0, 16383).round().astype(int); im = np.zeros((N // 2, N // 2, 3), np.uint8); im[..., 0] = v >> 6; im[..., 1] = (v & 63) * 4; Image.fromarray(im).save(f'{out}/h-{name}.webp', lossless=True, method=6, quality=100)
    c = slice(N // 2 - 400, N // 2 + 400); d = C[c, c] * (sun[c, c][..., None] * 2.2 + .35) * np.where(H[c, c] < 0, .35, 1.)[..., None] * (1 - .5 * wood[c, c])[..., None]; Image.fromarray(enc(d)).save(f'/tmp/w/top-{name}.jpg')
    f = f'{out}/sites.json'; J = json.load(open(f)) if os.path.exists(f) else {}; J[name] = dict(sites=SITES[name], roads=[[[round(a), round(b)] for a, b in spline(P, 24.)] for P in ROADS[name]]); json.dump(J, open(f, 'w'), separators=(',', ':')); print(name, 'done', flush=True)
if __name__ == '__main__':
    for n in (sys.argv[2:] or SITES): go(n, sys.argv[1])
