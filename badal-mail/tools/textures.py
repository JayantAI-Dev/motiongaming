"""Track gravel (colour and bumps) and a spruce branch with needles.   python textures.py out_dir"""
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
out = sys.argv[1]; r = np.random.default_rng(4); n = 512
def norm(h, k): x = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; y = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(x * x + y * y + 1); return np.stack([-x / l, y / l, 1 / l], -1) * .5 + .5
def stones(m, seed):
    p = np.random.default_rng(seed).random((m, 2)) * n; q = np.concatenate([p + [a * n, b * n] for a in (-1, 0, 1) for b in (-1, 0, 1)]); T = cKDTree(q); y, x = np.mgrid[0:n, 0:n]; d, i = T.query(np.stack([x.ravel(), y.ravel()], 1), 2); e = (d[:, 1] - d[:, 0]).reshape(n, n); return np.clip(e / (n / math.sqrt(m) * .42), 0, 1), (i[:, 0] % m).reshape(n, n)
e, i = stones(420, 1); e2, i2 = stones(1500, 2); top = e > .16; g = r.random(420); t = r.random(420); tilt = r.normal(size=(420, 2)); y, x = np.mgrid[0:n, 0:n] / n; h = np.where(top, .45 + .55 * np.sqrt(e) + .18 * (tilt[i][..., 0] * np.sin(x * 40) + tilt[i][..., 1] * np.sin(y * 40)) * .3, .35 * np.sqrt(e2)); base = np.array([.40, .385, .37]); warm = np.array([.46, .39, .31]); c = base + (warm - base) * t[i][..., None]; c = c * (.62 + .7 * g[i])[..., None]; low = np.array([.26, .235, .21]) * (.7 + .6 * r.random(1500)[i2])[..., None]; c = np.where(top[..., None], c, low) * (.38 + .62 * np.clip(h * 1.5, 0, 1))[..., None]; c *= 1 + r.normal(size=(n, n, 1)) * .05
Image.fromarray((np.clip(c, 0, 1) * 255).astype('u1')).save(f'{out}/gravel.webp', quality=84, method=6); Image.fromarray((norm(h, 5.) * 255).astype('u1')).save(f'{out}/gravel-n.webp', quality=86, method=6)
# branch: grows to the right, sprays of needles on side twigs, drooping tips
W, H = 1024, 512; im = Image.new('RGBA', (W, H), (44, 62, 38, 0)); d = ImageDraw.Draw(im); L = []
def twig(x, y, a, l, w, depth):
    k = int(l / 7); px, py = x, y
    for j in range(k):
        u = j / k; a += r.normal() * .03 + .004 * (1 if a < 1.2 else 0); nx, ny = px + math.cos(a) * 7, py + math.sin(a) * 7; L.append((2 if depth == 0 else 1, px, py, nx, ny, w * (1 - u * .75), None))
        for s in (1, -1):
            for q in range(3 if depth else 2):
                b = a + s * r.uniform(.55, 1.05); m = r.uniform(17, 27) * (1 - .45 * u); g = r.uniform(.55, 1.25) * (.8 + .35 * u); L.append((0 if r.random() < .5 else 3, px, py, px + math.cos(b) * m, py + math.sin(b) * m, r.uniform(1.4, 2.6), (int(58 * g), int(84 * g), int(46 * g))))
        if depth < 2 and j % (5 if depth == 0 else 6) == 3 and u < .93:
            s = 1 if (j // 5) % 2 else -1; twig(px, py, a + s * r.uniform(.65, .95), l * (.42 if depth == 0 else .34) * (1 - u * .72), w * .5, depth + 1)
        px, py = nx, ny
twig(14, 256, 0, 960, 9, 0)
for z, *p, w, c in sorted(L, key=lambda q: q[0]): d.line(p, fill=(*(c or (74, 54, 38)), 255), width=max(1, round(w)))
im = im.resize((512, 256), Image.LANCZOS); a = np.array(im); al = a[..., 3]; bg = np.array(im.convert('RGB').filter(ImageFilter.GaussianBlur(6))); a[..., :3] = np.where(al[..., None] < 40, np.array([52, 74, 42]), a[..., :3]); Image.fromarray(a).save(f'{out}/spruce.webp', quality=88, method=6, exact=True); print('done')
