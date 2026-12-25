"""Clouds and explosions, built as 3D smoke and flattened into pictures.
  python puffs.py out_dir [clouds] [boom]
clouds.webp: 4 x 2 clouds. Red, green and blue hold the light that arrives from the left, from above and from the right, so the game can light them from any side.
boom.webp: 8 x 8 frames. Red = heat, green = light on the smoke, alpha = how solid."""
import sys, os, math, importlib.util, numpy as np
from numba import njit, prange
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('vk', here + '/../../vallam-kali/tools/skies.py'); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K); vn = K.vn; fbm = K.fbm
@njit(parallel=True, fastmath=True)
def cloud(n, nz, B, seed, ero, f, flat, soft):
    D = np.zeros((n, n, nz), np.float32)
    for j in prange(n):
        for i in range(n):
            for k in range(nz):
                x = (i + .5) / n * 2 - 1; y = 1 - (j + .5) / n * 2; z = ((k + .5) / nz * 2 - 1) * nz / n
                q = .10 * (fbm(x * 3 + seed, y * 3, z * 3, 3) - .5); X = x + q * 1.6; Y = y + q
                m = -9.
                for b in range(len(B)): m = max(m, B[b, 3] - math.sqrt((X - B[b, 0]) ** 2 + (Y - B[b, 1]) ** 2 + (z - B[b, 2]) ** 2))
                if m < -.12: continue
                e = 0.; a = .5; g = f
                X_ = (.8 * x + .6 * z) * g + seed * 3; Y_ = (y * .9 + x * .3) * g + 7; Z_ = (.8 * z - .6 * x + .3 * y) * g + 3
                for o in range(6): v = vn(X_, Y_, Z_); e += a * abs(v * 2 - 1); a *= .56; g0 = .36 * X_ + .48 * Y_ - .80 * Z_; g1 = -.80 * X_ + .60 * Y_; g2 = .48 * X_ + .64 * Y_ + .60 * Z_; X_ = g0 * 2.07 + 1.3; Y_ = g1 * 2.07 + 4.1; Z_ = g2 * 2.07 + 2.7
                d = (m + (.30 - e) * ero * .42) / soft; d = min(1.4, d)
                if flat > -2: d *= min(1., max(0., (y - flat + .22 * (.3 - e)) / .16))
                ed = max(abs(x), abs(y)); d *= min(1., max(0., (1 - ed) / .10)); D[j, i, k] = max(0., d)
    return D
def flatten(D, ext):
    n = D.shape[0]; T = D * ext * 2 / n; c = np.cumsum(T, 2); tr = np.exp(-(c - T)); a = 1 - np.exp(-T); al = 1 - np.exp(-c[..., -1]); out = np.zeros((n, n, 4))
    ph = lambda od: .62 * np.exp(-od) + .28 * np.exp(-od * .26) + .10 * np.exp(-od * .07); edge = 1 - .45 * np.exp(-D * 9)
    for ch, od in ((0, np.cumsum(T, 1)), (1, np.cumsum(T, 0)), (2, np.cumsum(T[:, ::-1], 1)[:, ::-1])): out[..., ch] = (tr * a * ph(od) * edge).sum(2)
    out[..., :3] /= np.maximum(al, 1e-3)[..., None]; out[..., 3] = al; return out
def clouds(out):
    r = np.random.default_rng(4); n = 512; A = np.zeros((n * 2, n * 4, 4))
    for c in range(8):
        B = []
        if c < 5:
            w = [.68, .58, .72, .5, .64][c]
            for k in range(26): x = r.uniform(-w, w); h = (1 - (x / w) ** 2) * [.75, 1.0, .45, 1.15, .8][c]; rad = r.uniform(.18, .34) * (1.1 - .5 * abs(x / w)); B.append((x, -.45 + r.uniform(0, 1) * h, r.uniform(-.2, .2), rad))
            for k in range(6): B.append((r.uniform(-w, w), -.45, r.uniform(-.15, .15), .27))
            D = cloud(n, 200, np.array(B), 11. * c + 3, 1., 3.6, -.62, .07)
        elif c < 7:
            for k in range(9): B.append((r.uniform(-.3, .3), r.uniform(-.3, .3), r.uniform(-.2, .2), r.uniform(.3, .5)))
            D = cloud(n, 200, np.array(B), 31. * c, 1.5, 2.6, -9., .30)
        else:
            for k in range(14): x = r.uniform(-.7, .7); B.append((x, x * .12 + r.uniform(-.12, .12), r.uniform(-.1, .1), r.uniform(.18, .3)))
            D = cloud(n, 140, np.array(B), 5., 1.9, 2.4, -9., .6) * .5
        A[c // 4 * n:c // 4 * n + n, c % 4 * n:c % 4 * n + n] = flatten(D, 34)
    A[..., :3] = np.clip(A[..., :3] * 1.02, 0, 1) ** (1 / 2.2); Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(out + '/clouds.webp', quality=84, method=6, exact=False)
@njit(parallel=True, fastmath=True)
def fire(n, nz, t, seed):
    D = np.zeros((n, n, nz), np.float32); H = np.zeros((n, n, nz), np.float32); R = .30 + .62 * (1 - math.exp(-7 * t))
    for j in prange(n):
        for i in range(n):
            for k in range(nz):
                x = (i + .5) / n * 2 - 1; y = 1 - (j + .5) / n * 2 - .10 * t; z = ((k + .5) / nz * 2 - 1) * nz / n; r = math.sqrt(x * x + y * y + z * z)
                if r > R * 1.12: continue
                s = 1.5 / R; e = 0.; a = .5; g = s * 1.25; rr = r / R; tw = .5 * t
                X_ = (.8 * x + .6 * z) * g + seed; Y_ = (y * .9 + x * .3) * g - t * 2.4; Z_ = (.8 * z - .6 * x + .3 * y) * g + tw * 3
                for o in range(5): v = vn(X_, Y_, Z_); e += a * abs(v * 2 - 1); a *= .55; g0 = .36 * X_ + .48 * Y_ - .80 * Z_; g1 = -.80 * X_ + .60 * Y_; g2 = .48 * X_ + .64 * Y_ + .60 * Z_; X_ = g0 * 2.07 + 1.3; Y_ = g1 * 2.07 + 4.1; Z_ = g2 * 2.07 + 2.7
                big = fbm(x * s * 1.1 + seed, y * s * 1.1 - t, z * s * 1.1, 2); d = .84 - rr + (.30 - e) * (1.0 + .5 * t) + (big - .5) * .8; d = max(0., d) * (6 - 3.4 * t); D[j, i, k] = min(1.6, d) * (1 - t) ** .75
                H[j, i, k] = max(0., 1.75 - t * 2.3 - e * (1.2 + 3.2 * t) + (1 - rr) * .5 + (big - .5) * .8)
    return D, H
def boom(out):
    n = 192; A = np.zeros((n * 8, n * 8, 4))
    for f in range(64):
        t = (f + .5) / 64; D, H = fire(n, 110, t, 3.7); T = D * 26 * 2 / n; c = np.cumsum(T, 2); tr = np.exp(-(c - T)); a = 1 - np.exp(-T); al = 1 - np.exp(-c[..., -1]); od = np.cumsum(T, 0) * .8 + np.cumsum(T, 1) * .35; li = .65 * np.exp(-od) + .35 * np.exp(-od * .25)
        o = A[f // 8 * n:f // 8 * n + n, f % 8 * n:f % 8 * n + n]; o[..., 0] = np.clip((tr * a * H).sum(2) / np.maximum(al, .02) / 1.8, 0, 1); o[..., 1] = (tr * a * li).sum(2) / np.maximum(al, .02); o[..., 3] = al
    Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(out + '/boom.webp', quality=86, method=6)
if __name__ == '__main__':
    for f in sys.argv[2:] or ['clouds', 'boom']: globals()[f](sys.argv[1])
