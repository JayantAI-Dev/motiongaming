"""Turns the renders of places.py into the game's pictures: air between near and far, a camera's soft glow, and a compact
encoding that keeps the lamps brighter than white:  stored = (x / (1 + x)) ^ (1 / 2.2)
  python develop.py /tmp/bbr ../img roof metro rain old [turf floor]"""
import sys, os, json, numpy as np, OpenEXR
from PIL import Image
def rgb(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return np.array([((x + .055) / 1.055) ** 2.4 for x in c], np.float32)
def load(p):
    with OpenEXR.File(p) as f: return {k: v.pixels.astype(np.float32) for q in f.parts for k, v in q.channels.items()}
def pick(ch, *ends): return next(v for k, v in ch.items() if any(k.endswith(e) for e in ends))
def small(a, w, h): return np.stack([np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.BOX)) for i in range(3)], -1)
def big(a, w, h): return np.stack([np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.BICUBIC)) for i in range(3)], -1)
def gauss(a, r):
    k = np.exp(-.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum(); f = lambda v: np.convolve(v, k, 'valid')
    a = np.apply_along_axis(f, 1, np.pad(a, ((0, 0), (3 * r, 3 * r)), 'wrap')); return np.apply_along_axis(f, 0, np.pad(a, ((3 * r, 3 * r), (0, 0)), 'edge')).astype(np.float32)
def soft(a, r): return np.stack([gauss(a[..., i], r) for i in range(3)], -1)
src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
for n in names:
    if n == 'turf':
        ch = load(f'{src}/turf.exr'); c = pick(ch, 'Combined', 'Combined.RGBA', 'Combined.RGB')[..., :3].mean(-1); nn = np.stack([pick(ch, 'Normal.X'), pick(ch, 'Normal.Y')], -1)
        c = np.clip(c / np.percentile(c, 97), 0, 1.15) / 1.15; t = np.stack([c ** (1 / 1.0), nn[..., 0] * .5 + .5, -nn[..., 1] * .5 + .5], -1); Image.fromarray((np.clip(t, 0, 1) * 255).astype(np.uint8)).save(f'{out}/turf.webp', quality=88); print('turf', c.mean()); continue
    if n == 'floor':
        ch = load(f'{src}/floor_f.exr'); c = pick(ch, 'RGBA', 'RGB', 'Combined')[..., :3]; m = np.percentile(c, 99.5); print('floor mean', (c / m).mean((0, 1))); Image.fromarray((np.clip(c / m, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(f'{out}/floor.webp', quality=92); continue
    ch = load(f'{src}/{n}.exr'); I = json.load(open(f'{src}/{n}.json')); a = np.nan_to_num(pick(ch, 'Combined', 'Combined.RGBA', 'Combined.RGB')[..., :3].copy()); d = pick(ch, 'Depth.Z', 'Depth.V', 'Depth')
    if d.ndim == 3: d = d[..., 0]
    H, W = d.shape; f = 1 - np.exp(-np.clip(d - 30, 0, 4000) / I['fd']); f = np.where(d > 2000, 0, f)[..., None]; hz = rgb(I['fog']); a = a * (1 - f * .75) + hz * f * .42
    lat = np.linspace(47, -10, H)[:, None, None]; a += hz * .10 * np.exp(-np.clip(lat, 0, 90) / 9)
    s = 8; b = np.minimum(np.maximum(small(a, W // s, H // s) - .8, 0), 14); g = soft(b, max(1, W // 3000)) * .10 + soft(b, max(2, W // 900)) * .10 + soft(b, max(3, W // 300)) * .06; a += big(g, W, H)
    np.save(f'{src}/{n}.npy', a.astype(np.float16)); e = (a / (1 + np.maximum(a, 0))).clip(0, 1) ** (1 / 2.2); im = Image.fromarray((e * 255 + .5).astype(np.uint8)); im.save(f'{out}/{n}.webp', quality=88, method=6)
    if W > 5000: im.resize((4096, round(H * 4096 / W)), Image.LANCZOS).save(f'{out}/{n}-s.webp', quality=84, method=6)
    t = np.clip(a * 1.3, 0, None); t = (t * (2.51 * t + .03)) / (t * (2.43 * t + .59) + .14); Image.fromarray((np.clip(t, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(f'{src}/{n}_view.jpg', quality=88); print(n, W, H, os.path.getsize(f'{out}/{n}.webp') // 1024, 'KB')
