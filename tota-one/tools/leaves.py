"""Twigs, leaves and grass for the forest, drawn large and shrunk.
  python leaves.py out_dir
leaves.webp, 1024 x 1024: top left a deodar branch, top right a spray of sal leaves, bottom left dry grass, bottom right a bush twig."""
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
r = np.random.default_rng(12); K = 3; Z = 512 * K
def c(a, b, t, j=.12): t = min(1, max(0, t)); k = 1 + r.uniform(-j, j); return tuple(int(min(255, (x + (y - x) * t) * k)) for x, y in zip(a, b)) + (255,)
def new(bg): im = Image.new('RGBA', (Z, Z), bg + (0,)); return im, ImageDraw.Draw(im)
def deodar():                             # root on the left, tip on the right; needles in tight brushes along drooping twigs
    im, d = new((38, 58, 34))
    def brush(x, y, a, L, n, dark):
        for i in range(n):
            t = i / n; px, py = x + math.cos(a) * L * t, y + math.sin(a) * L * t
            for s in (-1, 1): b = a + s * r.uniform(.45, 1.05); l = K * r.uniform(13, 23) * (1.1 - .5 * t); d.line((px, py, px + math.cos(b) * l, py + math.sin(b) * l), c((24, 44, 28), (112, 138, 70), t * .6 + r.uniform(0, .35) - dark), width=int(K * 1.5))
    for lay in (.25, 0.):
        for k in range(34):
            t = (k + .5) / 34; x = Z * (.02 + .90 * t); s = -1 if k % 2 else 1; L = Z * .43 * (1 - t) ** .75 * r.uniform(.8, 1.05) + Z * .05; a = s * (1.15 - .55 * t) + r.uniform(-.1, .1); y = Z * .5
            d.line((x, y, x + math.cos(a) * L, y + math.sin(a) * L), fill=(62, 46, 34, 255), width=K * 2); brush(x, y, a, L, int(L / K / 2.4), lay)
            for q in (.35, .6, .8): b = a + s * r.uniform(-.7, .2); brush(x + math.cos(a) * L * q, y + math.sin(a) * L * q, b, L * .34, int(L * .34 / K / 2.4), lay)
    d.line((0, Z * .5, Z * .95, Z * .5), fill=(70, 52, 38, 255), width=K * 4); brush(Z * .55, Z * .5, 0, Z * .43, 90, 0); return im
def leaf(d, x, y, a, L, w, A, B, t):
    n = 12; P = [(q / n, math.sin(math.pi * (q / n) ** .8) * w) for q in range(n + 1)]; f = lambda u, v: (x + (math.cos(a) * u - math.sin(a) * v) * L, y + (math.sin(a) * u + math.cos(a) * v) * L)
    k = c(A, B, t); d.polygon([f(u, v) for u, v in P] + [f(0, 0)], fill=k); d.polygon([f(u, -v) for u, v in P] + [f(0, 0)], fill=tuple(int(q * .78) for q in k[:3]) + (255,)); d.line([f(0, 0), f(1, 0)], fill=tuple(min(255, int(q * 1.25)) for q in k[:3]) + (255,), width=K)
def spray(A, B, L0, w, n, seed_r):
    im, d = new(tuple(int(q * .8) for q in A))
    for k in range(n):
        t = k / n; a = r.uniform(0, 6.283); q = Z * .40 * math.sqrt(r.uniform(0, 1)) * (1 - .15 * t); x, y = Z / 2 + math.cos(a) * q, Z / 2 + math.sin(a) * q; b = a + r.normal(0, seed_r); L = K * L0 * r.uniform(.7, 1.25); L = min(L, Z * .5 - q - 4); leaf(d, x, y, b, max(L, K * 14), w, A, B, t * .8 + r.uniform(0, .3))
    return im
def grass():
    im, d = new((150, 128, 70))
    for k in range(210):
        x = Z * (.5 + r.normal(0, .15)); a = -math.pi / 2 + (x / Z - .5) * 1.5 + r.normal(0, .16); L = Z * r.uniform(.35, .9); px, py = x, Z; P = [(px, py)]; bend = r.normal(0, .05); m = 10; col = c((112, 104, 50), (206, 180, 104), k / 210 + r.uniform(-.2, .2))
        for i in range(m): px += math.cos(a) * L / m; py += math.sin(a) * L / m; a += bend; P.append((px, max(2, py)))
        for i in range(m): d.line((P[i], P[i + 1]), fill=col, width=max(2, int(K * 3.2 * (1 - i / m) + 2)))
    return im
def fix(im):                              # colour bleeds out under the clear parts, so edges never show a dark rim
    a = im.resize((512, 512), Image.LANCZOS); n = np.asarray(a).astype(float); al = n[..., 3:] / 255; p = np.asarray(im).astype(float); w = p[..., 3:]; q = lambda z: np.asarray(Image.fromarray(np.uint8(np.clip(z, 0, 255))).resize((512, 512), Image.BOX)).astype(float); W = q(w[..., 0].repeat(1).reshape(Z, Z)); out = np.stack([q(p[..., i] * w[..., 0] / 255) for i in range(3)], 2); B = out.copy(); BW = W.copy()
    for s in (2, 6, 18, 60): f = lambda z: np.asarray(Image.fromarray(z.astype(np.float32)).filter(ImageFilter.GaussianBlur(s))) if False else np.asarray(Image.fromarray(np.uint8(np.clip(z, 0, 255))).filter(ImageFilter.GaussianBlur(s))).astype(float); m = np.clip(1 - BW / 255, 0, 1); B += np.stack([f(out[..., i]) for i in range(3)], 2) * m[..., None]; BW += f(W) * m
    return np.dstack([np.clip(B / np.maximum(BW, 2)[..., None] * 255, 0, 255), n[..., 3]])
A = np.zeros((1024, 1024, 4)); A[:512, :512] = fix(deodar()); A[:512, 512:] = fix(spray((44, 66, 22), (148, 158, 62), 40, .32, 620, .6)); A[512:, :512] = fix(grass()); A[512:, 512:] = fix(spray((62, 64, 28), (160, 146, 74), 24, .26, 800, .8))
Image.fromarray(A.astype(np.uint8)).save(sys.argv[1] + '/leaves.webp', quality=86, method=6, exact=True); b = Image.new('RGB', (1024, 1024), (120, 150, 190)); b.paste(Image.fromarray(A.astype(np.uint8)), (0, 0), Image.fromarray(A[..., 3].astype(np.uint8))); b.save('/tmp/w/leaves.jpg')
