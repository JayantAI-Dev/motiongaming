"""Elephant (grown and calf share it) and hill goat, sculpted as distance fields with the tools of Lehar Rush.
  python animals.py out_dir      Facing -z, feet at y = 0. Colour channels: r daylight, g leg (0 none, 60 per leg), b how much it swings, a part."""
import sys, os, importlib.util, numpy as np
from scipy.spatial import cKDTree
here = os.path.dirname(os.path.abspath(__file__)); q = importlib.util.spec_from_file_location('ss', here + '/../../lehar-rush/tools/shapes.py'); S = importlib.util.module_from_spec(q); q.loader.exec_module(S); smin = S.smin
def P(x, y, z): return np.stack([np.abs(x), y, z], -1)
def cap(p, a, b, ra, rb): a, b = np.array(a, float), np.array(b, float); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def ell(p, c, r): q = (p - np.array(c, float)) / np.array(r, float); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r)
def elephant(x, y, z):
    p = P(x, y, z); d = ell(p, (0, 1.72, .15), (.72, .74, 1.10)); d = smin(d, ell(p, (0, 1.86, -.62), (.58, .60, .60)), .3); d = smin(d, ell(p, (0, 1.70, 1.0), (.55, .62, .45)), .25); d = smin(d, ell(p, (0, 2.12, -1.28), (.36, .46, .40)), .22); d = smin(d, ell(p, (.14, 2.40, -1.28), (.2, .2, .24)), .12)
    T = [(0, 2.0, -1.55), (0, 1.55, -1.80), (0, 1.05, -1.88), (0, .55, -1.86), (0, .26, -1.98), (0, .30, -2.14)]; R = [.22, .17, .13, .095, .07, .055]
    for a, b, r0, r1 in zip(T[:-1], T[1:], R[:-1], R[1:]): d = smin(d, cap(p, a, b, r0, r1), .07)
    d = d + .010 * np.sin(y * 42) * np.clip(-(z + 1.45) * 4, 0, 1) * (y < 1.7); e = np.array([.42, 2.08, -1.12]); q = p - e; qx = q[..., 0] * .80 + q[..., 2] * .60; qz = -q[..., 0] * .60 + q[..., 2] * .80; ear = np.maximum((np.sqrt(((qx - .30) / .42) ** 2 + ((q[..., 1] + .10 + .15 * (qx - .3)) / .52) ** 2) - 1) * .42, np.abs(qz + .07 * np.sin(q[..., 1] * 5)) - .022); d = smin(d, ear, .05)
    for (lx, lz) in ((.36, -.62), (.36, .92)): l = cap(p, (lx, 1.4, lz), (lx, .72, lz - .02), .27, .205); l = smin(l, cap(p, (lx, .72, lz - .02), (lx, .10, lz), .19, .20), .08); l = np.maximum(l, -y + .0); d = smin(d, l, .16)
    d = smin(d, cap(p, (0, 1.95, 1.38), (0, 1.2, 1.55), .05, .03), .05); return d + (S.fbm(x * 9, y * 9, z * 9, 3) - .5) * .03
def tusk(x, y, z): p = P(x, y, z); return smin(cap(p, (.20, 1.72, -1.55), (.25, 1.34, -1.86), .055, .045), cap(p, (.25, 1.34, -1.86), (.22, 1.22, -2.12), .045, .015), .03)
def goat(x, y, z):
    p = P(x, y, z); d = ell(p, (0, .66, .04), (.17, .19, .36)); d = smin(d, ell(p, (0, .70, -.24), (.14, .18, .16)), .08); d = smin(d, cap(p, (0, .76, -.32), (0, 1.0, -.50), .09, .07), .06); d = smin(d, cap(p, (0, 1.03, -.52), (0, .93, -.72), .075, .042), .03); d = smin(d, cap(p, (.06, 1.05, -.50), (.17, 1.0, -.47), .03, .012), .02); d = smin(d, cap(p, (0, .78, .36), (0, .86, .46), .03, .015), .02); d = smin(d, cap(p, (0, .88, -.70), (0, .78, -.70), .018, .006), .015)
    for (lx, lz) in ((.09, -.24), (.09, .26)): l = cap(p, (lx, .56, lz), (lx, .30, lz + .01), .055, .032); l = smin(l, cap(p, (lx, .30, lz + .01), (lx, .02, lz), .026, .026), .02); d = smin(d, l, .05)
    return d + (S.fbm(x * 30, y * 14, z * 30, 3) - .5) * .022
def horn(x, y, z): p = P(x, y, z); return smin(cap(p, (.035, 1.07, -.50), (.06, 1.22, -.42), .022, .016), cap(p, (.06, 1.22, -.42), (.09, 1.25, -.30), .016, .006), .01)
def make(name, L, hip, xs, out):
    VV, NN, CC, FF, o = [], [], [], [], 0
    for f, part, lo, hi, n, tris in L:
        V, F, sm, st = S.mc(f, lo, hi, n); hn = S.vnormals(V, F); v, fc = S.reduce(V, F, tris); _, i = cKDTree(V).query(v, 5); N = hn[i].mean(1); N /= np.linalg.norm(N, axis=1, keepdims=True); C = np.zeros((len(v), 4)); ao = np.ones(len(v)); size = hi[1]
        for q in (.03, .08, .2): d = q * size; ao -= .3 * np.clip(1 - sm(v + N * d) / d, 0, 1)
        k = np.clip((hip - v[:, 1]) / hip * 1.5, 0, 1) * (v[:, 2] > xs); fr = v[:, 2] < .15 * hip; leg = 1 + (v[:, 0] > 0) + 2 * ~fr; C[:, 0] = np.clip(ao, .2, 1) * 255; C[:, 1] = np.where((k > 0) & (part == 0), leg * 60, 0); C[:, 2] = k * 255 * (part == 0); C[:, 3] = part * 100; VV.append(v); NN.append(N); CC.append(C); FF.append(fc + o); o += len(v)
    S.write(f'{out}/{name}.bin', *(np.concatenate(a) for a in (VV, NN, CC, FF)))
if __name__ == '__main__':
    make('elephant', [(elephant, 0, (-1.15, -.05, -2.3), (1.15, 2.75, 1.7), 150, 5200), (tusk, 1, (-.4, 1.1, -2.2), (.4, 1.85, -1.4), 60, 260)], 1.35, -1.25, sys.argv[1]); make('goat', [(goat, 0, (-.25, -.03, -.85), (.25, 1.2, .55), 110, 1700), (horn, 1, (-.14, 1.0, -.6), (.14, 1.32, -.2), 50, 160)], .52, -.45, sys.argv[1])
