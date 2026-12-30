"""Plank pictures for the boards: long grain with growth rings, fibres and pores. python wood.py --out ../img"""
import numpy as np, sys
from PIL import Image
out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '../img'; W, H = 1024, 1024
def noise(w, h, fx, fy, seed):
    r = np.random.default_rng(seed); g = r.random((int(fy) + 3, int(fx) + 3)); x = np.linspace(0, fx, w, endpoint=False); y = np.linspace(0, fy, h, endpoint=False); xi, yi = x.astype(int), y.astype(int); tx, ty = x - xi, y - yi; tx = tx * tx * (3 - 2 * tx); ty = (ty * ty * (3 - 2 * ty))[:, None]
    a = g[yi][:, xi] * (1 - tx) + g[yi][:, xi + 1] * tx; b = g[yi + 1][:, xi] * (1 - tx) + g[yi + 1][:, xi + 1] * tx; return a * (1 - ty) + b * ty
def ramp(t, cs): t = np.clip(t, 0, 1) * (len(cs) - 1); i = np.minimum(t.astype(int), len(cs) - 2); f = (t - i)[..., None]; c = np.array([[int(q[k:k + 2], 16) for k in (1, 3, 5)] for q in cs], float); return c[i] * (1 - f) + c[i + 1] * f
def wood(name, cs, rings, warp, pores, seed, q=86):
    y = np.linspace(0, 1, H)[:, None]; u = y * rings + noise(W, H, 2, 5, seed) * warp + noise(W, H, 5, 14, seed + 1) * warp * .22 + noise(W, H, 14, 60, seed + 2) * .10
    f = u % 1; ring = np.where(f < .82, f / .82, (1 - f) / .18) ** 1.6; fib = noise(W, H, 14, 420, seed + 3) * .6 + noise(W, H, 40, 900, seed + 4) * .4; big = noise(W, H, 3, 3, seed + 5)
    t = .18 + ring * .42 + (fib - .5) * .34 + (big - .5) * .30; im = ramp(t, cs); p = noise(W, H, 60, 1000, seed + 6) * noise(W, H, 16, 40, seed + 7); im *= (1 - pores * np.clip((p - .55) * 6, 0, 1))[..., None]
    Image.fromarray(np.clip(im + np.random.default_rng(1).normal(0, 1.5, im.shape), 0, 255).astype(np.uint8)).save(f'{out}/{name}.webp', quality=q)
wood('maple', ['#f0cf9c', '#e3b87c', '#cf9a5c', '#b57d42'], 7, 2.6, .30, 3)
wood('honey', ['#dda565', '#c98848', '#ad6c33', '#8c5226'], 8, 3.0, .35, 11)
wood('sheesham', ['#7a4526', '#5f331b', '#432211', '#2b150b'], 10, 3.6, .45, 23)
