"""Repeating surfaces, made from noise: limestone cliff, beach sand, seabed, light nets on the sea floor, foam.
  python textures.py out_dir      Colour in rgb; normal maps hold x, y and height."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
out = sys.argv[1]; N = 512; R = np.random.default_rng(5); yy, xx = np.mgrid[0:N, 0:N] / N
def per(fx, fy, seed, o=5, g=.5):
    """repeating noise: random lattice, wrapped"""
    s = 0; a = 1; t = 0
    for i in range(o):
        nx, ny = max(1, int(fx * 2 ** i)), max(1, int(fy * 2 ** i)); 
        if nx > N // 2 or ny > N // 2: break
        L = np.random.default_rng(seed * 31 + i).random((ny, nx)); s = s + a * map_coordinates(L, [yy * ny, xx * nx], order=3, mode='grid-wrap'); t += a; a *= g
    return s / t
def warp(I, dx, dy): return map_coordinates(I, [(yy * N + dy) % N, (xx * N + dx) % N], order=1, mode='grid-wrap')
def worley(n, seed, k=2):
    r = np.random.default_rng(seed); P = np.stack(np.meshgrid(np.arange(n), np.arange(n), indexing='ij'), -1).reshape(-1, 2) + r.random((n * n, 2)); P = P / n; D = np.full((k, N, N), 9.)
    for p in P:
        d = np.hypot((yy - p[0] + .5) % 1 - .5, (xx - p[1] + .5) % 1 - .5) * n
        for j in range(k): m = np.minimum(D[j], d); d = np.maximum(D[j], d); D[j] = m
    return D
def nrm(H, k): gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * k; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * k; l = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([.5 - .5 * gx * l, .5 + .5 * gy * l, np.clip(H, 0, 1)], -1)
def save(a, n, q=86): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{n}.webp', quality=q, method=6)
def ramp(t, S): t = np.clip(t, 0, 1)[..., None]; k = [s[0] for s in S]; C = np.array([s[1] for s in S], float) / 255; return np.stack([np.interp(t[..., 0], k, C[:, i]) for i in range(3)], -1)
n01 = lambda a: (a - a.min()) / (a.max() - a.min())
# cliff: pale bands, ochre and rust stains running down, dark cracks and pits
w = 40 * (per(3, 3, 1) - .5); bands = n01(warp(per(2, 14, 2, 4, .6), w, w * 1.4)); W = worley(5, 3); crack = np.clip((W[1] - W[0]) * 7 + n01(per(6, 6, 17)) * 1.3 - .3, 0, 1); crack = warp(crack, 26 * (per(8, 8, 7) - .5) * 2, 26 * (per(8, 8, 8) - .5) * 2); W2 = worley(22, 9); cr2 = warp(np.clip((W2[1] - W2[0]) * 4, 0, 1), w * .5, w * .4); fine = n01(per(24, 24, 4, 4, .65)); lump = n01(per(6, 9, 5, 5, .55))
H = .40 * lump + .28 * bands + .30 * fine + .09 * crack + .03 * cr2; H = n01(H); drip = n01(per(26, 2, 6, 4, .6)); stain = np.clip((drip - .52) * 4, 0, 1); rust = np.clip((n01(per(5, 3, 12, 4)) - .45) * 2.4, 0, 1)
C = ramp(bands * .45 + lump * .35 + fine * .25, [(0, (112, 92, 70)), (.35, (158, 132, 100)), (.65, (196, 170, 134)), (1, (226, 206, 174))]); C = C * (1 - rust[..., None] * .5) + ramp(fine, [(0, (142, 92, 52)), (1, (196, 138, 82))]) * rust[..., None] * .5; C *= (1 - .42 * stain * (1 - bands * .4))[..., None]; C *= (.72 + .28 * np.minimum(crack * 1.3, 1))[..., None] * (.93 + .07 * cr2)[..., None] * (.72 + .5 * lump)[..., None]; save(C, 'cliff', 84); save(nrm(gf(H, .7, mode='wrap'), 15), 'cliff-n', 88)
# sand and the ribbed seabed
rib = np.sin((yy * 13 + .32 * np.sin(xx * 2 * np.pi * 2) + 1.0 * (per(3, 3, 21) - .5)) * 2 * np.pi) * .5 + .5; g = n01(per(120, 120, 22, 2)); S = n01(.5 * rib + .25 * n01(per(5, 5, 23)) + .15 * g); save(ramp(S * .75 + g * .25, [(0, (206, 178, 132)), (.5, (232, 210, 166)), (1, (250, 236, 200))]), 'sand', 80); save(nrm(gf(S, 1, mode='wrap'), 7), 'sand-n', 84)
# light nets: folded wave fronts
c = np.zeros((N, N)); r = np.random.default_rng(3)
P = (yy * N, xx * N); dx = np.zeros((N, N)); dy = np.zeros((N, N))
for i in range(36): kx, ky = r.integers(-7, 8, 2); L = np.hypot(kx, ky); 
hx = np.zeros((N, N)); 
for i in range(60):
    kx, ky = r.integers(-8, 9, 2); L = np.hypot(kx, ky)
    if L < 1.5: continue
    ph = r.random() * 6.28; a = L ** -1.7; s = np.cos((kx * xx + ky * yy) * 2 * np.pi + ph) * a; dx += s * kx; dy += s * ky
M = 4; big = np.zeros((N, N))
for a in range(M):
    for b in range(M):
        u = (xx * N + a / M + 7.5 * np.roll(dx, 0)) % N; v = (yy * N + b / M + 7.5 * dy) % N; np.add.at(big, (v.astype(int) % N, u.astype(int) % N), 1 / M / M)
big = gf(big, .9, mode='wrap'); big = np.clip(big / np.percentile(big, 99.3), 0, 1) ** .8
# foam: bubbles in lace. r = light net, g = foam lace, b = soft noise
W3 = worley(14, 31); lace = 1 - np.clip((W3[1] - W3[0]) * 2.1, 0, 1); W4 = worley(34, 32); l2 = 1 - np.clip((W4[1] - W4[0]) * 1.9, 0, 1); wq = 34 * (per(5, 5, 33) - .5); foam = n01(warp(lace, wq, -wq) * .62 + warp(l2, wq, wq) * .42 + n01(per(9, 9, 34)) * .5); save(np.stack([big, foam, n01(per(4, 4, 35, 6, .55))], -1), 'foam', 90)
