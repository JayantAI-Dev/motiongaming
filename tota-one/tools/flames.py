"""Flames from a real fluid simulation: hot gas rises, swirls and burns out. 64 frames that loop.
  python flames.py out_dir
flames.webp: 8 x 8 frames, 128 x 192 each. Red = heat, green = soot lit from the side, alpha = how solid."""
import sys, numpy as np
from numba import njit, prange
from PIL import Image
W, H, F = 128, 192, 64
@njit(fastmath=True)
def samp(q, x, y):
    x = min(max(x, 0.), W - 1.001); y = min(max(y, 0.), H - 1.001); i = int(x); j = int(y); a = x - i; b = y - j; return (q[j, i] * (1 - a) + q[j, i + 1] * a) * (1 - b) + (q[j + 1, i] * (1 - a) + q[j + 1, i + 1] * a) * b
@njit(parallel=True, fastmath=True)
def advect(q, u, v, dt, k):
    o = np.empty_like(q)
    for j in prange(H):
        for i in range(W):
            x = i - .5 * dt * u[j, i]; y = j - .5 * dt * v[j, i]; o[j, i] = samp(q, i - dt * samp(u, x, y), j - dt * samp(v, x, y)) * k
    return o
@njit(fastmath=True)
def project(u, v, p, n):
    d = np.zeros_like(u)
    for j in range(1, H - 1):
        for i in range(1, W - 1): d[j, i] = -.5 * (u[j, i + 1] - u[j, i - 1] + v[j + 1, i] - v[j - 1, i])
    for _ in range(n):
        for j in range(1, H - 1):
            for i in range(1, W - 1): p[j, i] += 1.75 * ((d[j, i] + p[j, i - 1] + p[j, i + 1] + p[j - 1, i] + p[j + 1, i]) * .25 - p[j, i])
        p[-1] = 0; p[0] = p[1]
    for j in range(1, H - 1):
        for i in range(1, W - 1): u[j, i] -= .5 * (p[j, i + 1] - p[j, i - 1]); v[j, i] -= .5 * (p[j + 1, i] - p[j - 1, i])
def go(out):
    r = np.random.default_rng(3); Y = np.arange(H)[:, None]; XX = np.arange(W)[None]; u, v, T, S, p = (np.zeros((H, W), np.float32) for _ in range(5)); X = np.arange(W) - W / 2; seeds = [(-30 + 7.5 * i, r.uniform(3, 6), r.uniform(0, 6.28), r.uniform(.04, .13)) for i in range(9)]; N = F + 20; A = []
    for k in range(150 + N * 3):
        src = np.zeros(W)
        for x, w, ph, f in seeds: src += np.exp(-((X - x - 4 * np.sin(k * f * .6 + ph)) / w) ** 2) * max(0, .45 + .75 * np.sin(k * f + ph * 3))
        src = np.clip(src, 0, 1.25) * np.exp(-(X / 40.) ** 4)
        for j in range(8): T[j] = np.maximum(T[j], src * (1 - j / 10) * (.9 + .2 * r.random(W))); S[j] = np.maximum(S[j], src * .8)
        w = np.zeros_like(u); w[1:-1, 1:-1] = .5 * (v[1:-1, 2:] - v[1:-1, :-2] - u[2:, 1:-1] + u[:-2, 1:-1]); a = np.abs(w); gx, gy = np.gradient(a, axis=1), np.gradient(a, axis=0); l = np.hypot(gx, gy) + 1e-4; u += .42 * gy / l * w; v += -.42 * gx / l * w; v += .062 * T; v *= .985; u *= .985; u += .10 * T * sum(np.sin(Y * q + XX * q * .6 * g - k * o + g) for q, o, g in ((.09, .11, 1), (.17, .23, 2.3), (.31, .37, 4.1)))
        project(u, v, p, 26); u = advect(u, u, v, 1., .996); v = advect(v, u, v, 1., .996); T = advect(T, u, v, 1., 1.); T = np.maximum(T - .0085 - .010 * T, 0).astype(np.float32); S = advect(S, u, v, 1., .990).astype(np.float32); e = np.clip(np.minimum(np.arange(W), W - 1 - np.arange(W)) / 22., 0, 1); T *= e; S *= e
        if k >= 150 and (k - 150) % 3 == 0: A.append((T.copy(), S.copy()))
    A = [tuple(A[i][c] if i >= 20 else A[i][c] * (i / 20) + A[i + F][c] * (1 - i / 20) for c in (0, 1)) for i in range(F)]; o = np.zeros((H * 8, W * 8, 4)); top = np.clip((H - np.arange(H)) / 26., 0, 1)[:, None]
    for i, (T, S) in enumerate(A): h = np.clip(T, 0, 1.1) / 1.1; s = np.clip(S * 1.2, 0, 1); al = np.clip(h * 2.6 + s * .34, 0, 1) * top * np.clip(np.arange(H) / 5., 0, 1)[:, None]; li = np.clip(.5 + (s - np.roll(s, 5, 1)) * 1.6, 0, 1); q = np.stack([h ** .8, li, h * 0, al], 2)[::-1]; o[i // 8 * H:i // 8 * H + H, i % 8 * W:i % 8 * W + W] = q
    Image.fromarray((np.clip(o, 0, 1) * 255 + .5).astype(np.uint8)).save(out + '/flames.webp', quality=84, method=6); h = o[..., 0]; c = np.stack([h ** 1.1 * 3, h ** 2.2 * 1.6, h ** 4], 2) * o[..., 3:]; Image.fromarray((np.clip(c, 0, 1) ** .6 * 255).astype(np.uint8)).save('/tmp/w/flames.jpg')
if __name__ == '__main__': go(sys.argv[1])
