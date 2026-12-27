"""Paints the wood of the well and the tent cloth. python textures.py out_dir
wood.webp: colour, 12 upright boards. wood-n.webp: red, green = slope of the surface, blue = how rough."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, map_coordinates
out = sys.argv[1]; N = 1024; r = np.random.default_rng(5)
def noise(sy, sx, o=4, seed=0):
    q = np.random.default_rng(seed); a = np.zeros((N, N)); k = 1.
    for i in range(o): n = G(q.normal(size=(N, N)), (max(.5, sy / 2 ** i), max(.5, sx / 2 ** i)), mode='wrap'); a += n / n.std() * k; k *= .55
    return a / a.std()
B = 12; w = N / B; y, x = np.mgrid[0:N, 0:N].astype(float); b = (x // w).astype(int); u = x % w / w; hh = np.zeros((N, N)); col = np.zeros((N, N, 3)); rough = np.zeros((N, N))
grain = noise(90, 1.6, 4, 1); fine = noise(30, .7, 2, 2); blot = noise(60, 24, 4, 3); wear = noise(34, 20, 5, 4); long = noise(200, 6, 3, 7)
base = np.array([[.40, .235, .125], [.46, .29, .165], [.36, .215, .12], [.50, .325, .19], [.43, .25, .13], [.39, .25, .15]])
ring = np.zeros((N, N))
for i in range(B):
    m = b == i; sh = int(r.integers(0, N)); f = np.roll(grain, sh, 0) + np.roll(long, sh // 2, 0) * .6; warp = np.roll(blot, sh, 0); g = np.sin((u * (7 + r.integers(0, 7)) + warp * .35 + f * .25) * 2 * np.pi); ring[m] = g[m]; c = base[i * 5 % 6] * r.uniform(.86, 1.12); col[m] = c; hh[m] += r.uniform(-.5, .5)
    for k in range(r.integers(1, 3)):      # knots
        cy, cx = r.uniform(0, N), (i + r.uniform(.25, .75)) * w; d = np.hypot((np.abs((y - cy + N / 2) % N - N / 2)) / 1.7, x - cx); kn = np.exp(-(d / 9) ** 2) * m; col *= (1 - .62 * kn)[..., None]; hh -= kn * .5; ring += np.sin(d * .9) * np.exp(-(d / 26) ** 2) * m
col *= (1 + .10 * ring + .07 * grain + .05 * fine + .07 * blot)[..., None]; hh += ring * .10 + fine * .12 + grain * .10
edge = np.minimum(u, 1 - u) * w; gap = np.clip(1 - (edge - .6) / 1.6, 0, 1); bev = np.clip(1 - edge / 6, 0, 1); hh -= gap * 5 + bev ** 2 * 1.1; col *= (1 - .88 * gap)[..., None] * (1 - .22 * bev)[..., None]
rough += .62 - .05 * ring + .05 * fine
pol = np.clip(wear * .5 + .3, 0, 1); col = col * (1 + .16 * pol)[..., None]; rough -= pol * .17          # polished by tyres
grime = np.clip(-wear * .55 - .25, 0, 1); col *= (1 - .42 * grime)[..., None]; rough += grime * .16
for yy in (N * .125, N * .625):      # nails, two a board
    for i in range(B):
        for s in (.22, .78): d = np.hypot(y - yy - r.uniform(-3, 3), x - (i + s) * w); n = np.clip(4.2 - d, 0, 1); col = col * (1 - n[..., None]) + np.array([.20, .185, .17]) * n[..., None]; rough = rough * (1 - n) + .36 * n; hh += n * .9 - np.exp(-((d - 5) / 1.8) ** 2) * .5; run = np.exp(-((x - (i + s) * w) / 2.6) ** 2) * np.clip((y - yy) / 6, 0, 1) * np.exp(-np.clip(y - yy, 0, N) / 48); col *= (1 - .45 * run)[..., None]
for k in range(130): cy, cx, l = r.uniform(0, N), r.uniform(0, N), r.uniform(20, 120); d = np.abs(((y - cy - (x - cx) * r.uniform(-.12, .12)) + N / 2) % N - N / 2); s = np.exp(-(d / .8) ** 2) * (np.abs((x - cx + N / 2) % N - N / 2) < l) * r.uniform(.2, .8); hh -= s * .55; col *= (1 - .16 * s)[..., None]
dx = (np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) * .5; dy = (np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) * .5; k = .75; n = 1 / np.sqrt(1 + (dx * k) ** 2 + (dy * k) ** 2); nx, ny = -dx * k * n, dy * k * n
S = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
Image.fromarray(S(np.clip(col, 0, 1) ** (1 / 2.2))).save(out + '/wood.webp', quality=88, method=6); Image.fromarray(S(np.stack([nx * .5 + .5, ny * .5 + .5, rough], -1))).save(out + '/wood-n.webp', quality=90, method=6)
# puffs of smoke, and grit: r = soft cloud, g = finer cloud, b = grit
def tile(s, o, seed): return noise(s, s, o, seed)
q = lambda a, k=.2: S(a * k + .5); P = np.stack([q(tile(48, 6, 11)), q(tile(20, 5, 12)), q(tile(5, 3, 13))], -1); Image.fromarray(P).resize((512, 512), Image.LANCZOS).save(out + '/cloud.webp', quality=86, method=6)
