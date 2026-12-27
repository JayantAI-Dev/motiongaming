"""Everything that stands in the museum, and the twelve stolen treasures. Facing south (+z), feet at y = 0, in metres."""
import math, numpy as np
from kit import *
pi = math.pi; R = np.random.default_rng(5)
def ring(r, n, y=0, a0=0): return [(r * math.sin(a0 + 2 * pi * i / n), y, r * math.cos(a0 + 2 * pi * i / n)) for i in range(n)]
def base(g, w, d, h, m=GREY, top=IVORY): g.box(0, 0, 0, w, h * .16, d, m, .02); g.box(0, h * .16, 0, w * .88, h * .68, d * .88, top, .012, .4); g.box(0, h * .84, 0, w * .97, h * .16, d * .97, m, .02); return g
def plaque(g, z, y=.3): g.box(0, y, z, .34, .12, .012, BRASS, .003); return g

# ---------------------------------------------------------------- statues
S = np.array
POSES = {
 'dancer': ('strike-lane/models/devika.glb', dict(turn=dict(hips=(0, .25, .10), spine=(0, .1, -.16), chest=(0, .15, -.12), neck=(0, -.15, .15), head=(.05, -.35, .12)), aim=dict(armR=(-.75, .62, .1), foreR=(.25, .95, .22), armL=(.92, .1, .2), foreL=(.45, -.35, .75), thighL=(.3, -.95, .16), shinL=(-.05, -1, -.05))), 7600),
 'warrior': ('talwar/models/kesari.glb', dict(turn=dict(chest=(-.05, .12, 0), head=(-.06, .18, 0)), aim=dict(armR=(-.34, -.92, .2), foreR=(.25, -.15, .95), armL=(.42, -.88, -.05), foreL=(.12, -.9, .42), thighL=(.2, -.97, .12), thighR=(-.16, -.98, -.06))), 7600),
 'thinker': ('talwar/models/ustad.glb', dict(lift=(0, -.42, 0), turn=dict(hips=(.12, 0, 0), spine=(.20, 0, 0), chest=(.18, 0, 0), head=(.22, .12, 0)), aim=dict(thighL=(.24, -.12, .97), shinL=(.0, -1, .06), thighR=(-.26, -.06, .97), shinR=(-.0, -1, -.05), armR=(-.12, -.78, .62), foreR=(.32, .86, .36), armL=(.18, -.86, .48), foreL=(-.35, -.05, .94))), 5600),
 'drummer': ('talwar/models/bir.glb', dict(lift=(0, -.42, 0), turn=dict(hips=(.05, .1, 0), chest=(.1, .1, 0), head=(-.18, .25, .1)), aim=dict(thighL=(.55, -.1, .83), shinL=(-.2, -.98, .05), thighR=(-.55, -.1, .83), shinR=(.2, -.98, .05), armR=(-.55, -.55, .62), foreR=(.55, -.05, .83), armL=(.55, -.4, .7), foreL=(-.55, .1, .83))), 5600),
}
C = {}
def statue(k):
    if k in C: return C[k]
    p, pose, n = POSES[k]; v, f, nn = cast(p, pose, n, .0115, ('eyebrows', 'eyelashes')); v[:, 1] -= v[:, 1].min(); v[:, [0, 2]] -= (v[:, [0, 2]].max(0) + v[:, [0, 2]].min(0)) / 2; C[k] = (v, f, nn); return C[k]
def figure(k, mat, k_=1.12, y=.62):
    g = base(Geo(), 1.0, 1.0, y, GREY, IVORY if mat is not IVORY else BLACK); v, f, n = statue(k); g.add(v * k_ + [0, y, 0], f, mat, n); return plaque(g, .455)
def dancer(): return figure('dancer', IVORY, 1.16)
def warrior(): return figure('warrior', BRONZE, 1.1)
def seat(g, y): g.box(0, y, -.10, .56, .42, .5, GREY, .04)
def thinker(): g = figure('thinker', IVORY, 1.15, .55); seat(g, .55); return g
def drummer():
    g = figure('drummer', SAND, 1.12, .55); seat(g, .55); g.lathe(0, 1.05, .46, [(0, 0), (.15, 0), (.21, .16), (.15, .32), (0, .32)], SAND, 20); return g
BUSTS = ['talwar/models/gajraj.glb', 'talwar/models/noor.glb', 'talwar/models/shamsher.glb', 'talwar/models/mirza.glb']; bi = [0]
def bust():
    k = bi[0] % 4; bi[0] += 1
    if ('b', k) not in C: M = person(BUSTS[k]); y = M['J']['armL'][1] - .20; C['b', k] = cast(BUSTS[k], dict(aim=dict(armL=(.3, -1, 0), armR=(-.3, -1, 0))), 3400, .009, ('eyebrows', 'eyelashes'), y)
    v, f, n = C['b', k]; keep = np.abs(v[:, 0]) < .235; f = f[keep[f].all(1)]; m = [IVORY, BRONZE, SAND, BLACK][k]; g = Geo(); g.box(0, 0, 0, .62, .10, .62, GREY, .02); g.box(0, .1, 0, .46, .92, .46, [BLACK, IVORY, BLACK, IVORY][k], .012, .35); g.box(0, 1.02, 0, .56, .07, .56, GREY, .02); g.lathe(0, 1.09, 0, [(0, 0), (.14, 0), (.13, .03), (.07, .06), (.07, .12), (.12, .16), (0, .17)], m, 20); g.add((v - [0, v[:, 1].min(), v[:, 2].mean()]) * 1.12 + [0, 1.20, 0], f, m, n); return plaque(g, .235, .7)

def beast(name, f, lo, hi, n, tris):
    if name not in C: C[name] = carve(f, lo, hi, n, tris)
    return C[name]
def ab(p, a=2): q = p.copy(); q[..., a] = np.abs(q[..., a]); return q
def elephant():      # length along x, trunk to -x
    def f(p):
        q = ab(p); d = ell(q, (0.15, 1.32, 0), (.98, .66, .60)); d = smin(d, ell(q, (.62, 1.28, 0), (.62, .62, .55)), .2); d = smin(d, ell(q, (-.98, 1.66, 0), (.42, .47, .36)), .22); d = smin(d, ell(q, (-1.08, 1.96, .14), (.20, .17, .16)), .14)
        T = [(-1.28, 1.62, 0, .20), (-1.48, 1.32, 0, .155), (-1.55, .98, 0, .125), (-1.54, .66, 0, .10), (-1.66, .44, 0, .085), (-1.84, .44, 0, .07), (-1.92, .56, 0, .06)]
        for a, b in zip(T[:-1], T[1:]): d = smin(d, cap(q, a[:3], b[:3], a[3], b[3]), .07)
        d = d + .006 * np.sin(p[..., 1] * 42) * (p[..., 0] < -1.3)
        for x, sw in ((-.52, .04), (.86, -.03)): d = smin(d, cap(q, (x, 1.05, .32), (x + sw, .16, .32), .25, .20), .14); d = smin(d, ell(q, (x + sw, .06, .32), (.235, .10, .23)), .04)
        ear = np.maximum(ell(q, (-.62, 1.58, .46), (.38, .50, .30)), np.abs(q[..., 2] - .44 - (q[..., 0] + .9) * .42) - .035); d = smin(d, ear, .05); tusk = np.minimum(cap(q, (-1.26, 1.40, .17), (-1.52, 1.12, .22), .055, .045), cap(q, (-1.52, 1.12, .22), (-1.80, 1.10, .20), .045, .018)); d = np.minimum(d, tusk); d = smin(d, cap(q, (1.16, 1.5, 0), (1.32, .8, .02), .05, .03), .04)
        cl = np.maximum(ell(q, (0.1, 1.33, 0), (.80, .70, .655)), np.maximum(np.abs(p[..., 0] - .1) - .42, 1.0 - p[..., 1])); d = np.minimum(d, cl - .012 * (np.sin(p[..., 0] * 30) * np.sin(p[..., 1] * 30) > .3)); return d + (fb(p * 9) - .5) * .014
    v, f, n = beast('elephant', f, (-2.05, -.02, -.95), (1.45, 2.3, .95), 150, 9000); g = Geo(); g.box(0, 0, 0, 3.4, .10, 1.7, GREY, .02); g.box(0, .10, 0, 3.2, .40, 1.5, IVORY, .02); g.box(0, .50, 0, 3.36, .08, 1.66, GREY, .02); g.add(v * 1.0 + [.22, .58, 0], f, BLACK, n)
    # howdah: a little pavilion on its back
    y = 2.56; g.box(.3, y - .08, 0, .9, .14, .84, GOLD, .02)
    for x in (-.06, .66):
        for z in (-.34, .34): g.lathe(x, y + .06, z, [(.03, 0), (.022, .05), (.022, .40), (.035, .46)], GOLD, 10)
    g.lathe(.3, y + .50, 0, [(.0, 0), (.58, 0), (.56, .05), (.44, .16), (.22, .26), (.06, .30), (.03, .36), (.05, .40), (0, .46)], GOLD, 24); return plaque(g, .76, .25)
def horse():
    def f(p):
        q = ab(p); d = ell(q, (.05, 1.22, 0), (.66, .33, .27)); d = smin(d, ell(q, (.50, 1.24, 0), (.32, .34, .28)), .12); d = smin(d, ell(q, (-.44, 1.20, 0), (.30, .36, .25)), .12); d = smin(d, cap(q, (-.52, 1.34, 0), (-.86, 1.90, 0), .23, .125), .12); d = smin(d, cap(q, (-.88, 1.96, 0), (-1.22, 1.70, 0), .125, .075), .06); d = smin(d, cap(q, (-.84, 2.02, .06), (-.83, 2.16, .075), .035, .012), .02)
        def leg(P, r): nonlocal d; [globals() for _ in ()]; 
        L = [[(-.50, 1.05, .15), (-.50, .60, .15), (-.52, .14, .15)], [(.62, 1.10, .16), (.74, .62, .16), (.70, .14, .16)]]
        for a, b, c in L: d = smin(d, cap(q, a, b, .125, .062), .08); d = smin(d, cap(q, b, c, .058, .045), .03); d = smin(d, cap(q, c, (c[0] - .03, .03, c[2]), .05, .075), .03)
        lift = p[..., 2] > 0; mane = np.maximum(cap(q, (-.50, 1.62, 0), (-.80, 2.10, 0), .16, .08), np.abs(p[..., 2]) - .035); d = smin(d, mane, .02); t = np.minimum(cap(q, (.78, 1.42, 0), (.98, 1.20, 0), .07, .09), cap(q, (.98, 1.20, 0), (1.02, .55, 0), .09, .03)); d = smin(d, t, .04)
        sad = np.maximum(ell(q, (.02, 1.24, 0), (.44, .37, .315)), np.maximum(np.abs(p[..., 0] - .02) - .24, 1.08 - p[..., 1])); return np.minimum(d, sad) + (fb(p * 14) - .5) * .008
    v, f, n = beast('horse', f, (-1.42, -.02, -.42), (1.22, 2.25, .42), 150, 7000); g = Geo(); g.box(0, 0, 0, 2.6, .10, 1.1, GREY, .02); g.box(0, .1, 0, 2.42, .42, .92, BLACK, .02); g.box(0, .52, 0, 2.56, .07, 1.06, GREY, .02); g.add(v + [.1, .59, 0], f, BRONZE, n); return plaque(g, .47, .25)
def lion():
    def f(p):
        q = ab(p); d = ell(q, (.12, .60, 0), (.72, .30, .25)); d = smin(d, ell(q, (.58, .56, .06), (.32, .33, .24)), .1); d = smin(d, ell(q, (-.50, .72, 0), (.34, .40, .33)), .1); d = smin(d, ell(q, (-.70, 1.02, 0), (.30, .34, .30)), .06); face = ell(q, (-.88, 1.04, 0), (.20, .21, .17)); d = smin(d, face, .04); d = smin(d, ell(q, (-1.04, .97, 0), (.13, .10, .10)), .04); d = np.maximum(d, -ell(q, (-1.12, .905, 0), (.09, .022, .08))); d = np.maximum(d, -ell(q, (-1.02, 1.09, .085), (.035, .022, .028)))
        d = smin(d, ell(q, (-.72, 1.29, .17), (.05, .075, .06)), .03); mane = .035 * np.sin(np.arctan2(p[..., 1] - 1.0, np.abs(p[..., 2]) + .02) * 17 + p[..., 0] * 16) * np.exp(-(ell(q, (-.62, .95, 0), (.34, .40, .36)) / .06) ** 2); d = d - mane * (p[..., 0] > -.86)
        d = smin(d, cap(q, (-.52, .44, .19), (-.62, .10, .20), .13, .085), .06); d = smin(d, cap(q, (-.62, .08, .20), (-.98, .07, .20), .085, .075), .04); d = smin(d, ell(q, (.52, .30, .24), (.30, .24, .12)), .06); d = smin(d, cap(q, (.62, .09, .26), (.14, .07, .28), .085, .07), .04); t = [(.86, .5, 0), (1.02, .25, .12), (.92, .09, .34), (.55, .08, .42)]
        for a, b in zip(t[:-1], t[1:]): d = smin(d, cap(p, a, b, .045, .04), .03)
        return smin(d, ell(p, (.47, .09, .43), (.10, .06, .06)), .03) + (fb(p * 12) - .5) * .01
    v, f, n = beast('lion', f, (-1.3, -.01, -.55), (1.15, 1.45, .6), 150, 6500); g = Geo(); g.box(0, 0, 0, 2.2, .09, 1.0, GREY, .02); g.box(0, .09, 0, 2.05, .38, .86, BLACK, .02); g.box(0, .47, 0, 2.18, .07, .98, GREY, .02); g.add(v * .92 + [.06, .53, 0], f, SAND, n); return plaque(g, .44, .22)

# ---------------------------------------------------------------- bones
def bone(g, a, b, r, k=1.7, n=10):
    a, b = S(a, float), S(b, float); t = np.linspace(0, 1, 11); q = 1 + (k - 1) * (np.exp(-(t / .11) ** 2) + np.exp(-((1 - t) / .11) ** 2)); g.tube([a + (b - a) * u for u in t], r * q, BONE_, n)
def headbone():      # a big hunter's skull, nose to -x, about 1.5 m
    def f(p):
        q = ab(p); top = 1.0; d = ell(q, (.38, .42, 0), (.36, .30, .27)); sn = ell(q, (-.22, .33, 0), (.60, .25, .17)); d = smin(d, sn, .10); d = np.maximum(d, -(p[..., 1] - .17 - .05 * np.sin((p[..., 0] + .75) * 4)))
        for c, r in (((.30, .52, .27), (.095, .12, .16)), ((.02, .46, .20), (.13, .10, .12)), ((.55, .44, .28), (.09, .15, .14)), ((-.64, .42, .10), (.07, .05, .08))): d = np.maximum(d, -ell(q, c, r))
        d = smin(d, cap(q, (.24, .66, .17), (.46, .68, .20), .05, .04), .04); j = cap(q, (.60, .22, .22), (-.12, -.06, .15), .085, .075); j = smin(j, cap(q, (-.12, -.06, .15), (-.74, .02, .05), .075, .06), .04); d = np.minimum(d, j)
        for i in range(11):
            x = -.76 + i * .078; z = .06 + .105 * min(1, (i + 1.5) / 6); L = .13 - .05 * abs(i - 4) / 6 + (.03 if i % 3 == 0 else 0); d = np.minimum(d, cap(q, (x, .20 + .05 * math.sin((x + .75) * 4), z), (x + .025, .20 - L, z), .026, .004))
            if i < 9: d = np.minimum(d, cap(q, (x + .04, .02 - .05 * i / 9, z - .01), (x + .055, .12 - .05 * i / 9, z - .012), .021, .004))
        return d + (fb(p * 16) - .5) * .012
    return beast('skull', f, (-.95, -.2, -.42), (.85, .85, .42), 150, 6500)
def dino():
    g = Geo(); g.box(0, 0, 0, 11.6, .16, 3.0, BLACK, .02, .5); g.box(0, .16, 0, 11.3, .19, 2.7, WHITE, .02, .5); y0 = .35
    # spine: tail (x +) to head (x -)
    K = S([(5.45, 1.35, .18), (4.2, 1.62, .06), (2.9, 1.95, 0), (1.7, 2.22, 0), (.75, 2.36, 0), (-.4, 2.42, 0), (-1.4, 2.58, 0), (-2.15, 2.98, 0), (-2.65, 3.42, 0), (-3.15, 3.66, 0)], float); from scipy.interpolate import PchipInterpolator, CubicSpline
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]); sp = CubicSpline(s, K); n = 62; u = np.linspace(0, s[-1], n); P = sp(u); D = sp(u, 1); D /= np.linalg.norm(D, axis=1, keepdims=True)
    for i in range(n):
        f = u[i] / s[-1]; r = np.interp(f, [0, .15, .42, .55, .75, 1], [.022, .05, .125, .13, .105, .085]); a, d = P[i], D[i]; up = S([0, 1, 0.]) - d * d[1]; up /= np.linalg.norm(up); w = np.cross(d, up); L = s[-1] / n * .44; g.tube([a - d * L, a - d * L * .6, a, a + d * L * .6, a + d * L], [r * 1.08, r * .98, r * .80, r * .98, r * 1.08], BONE_, 9)
        h = np.interp(f, [0, .2, .42, .55, .72, 1], [.02, .12, .34, .36, .22, .16]); g.tube([a + up * r * .6, a + up * (r + h) - d * -.05], [r * .30, r * .22], BONE_, 6); t = np.interp(f, [0, .1, .4, .55, 1], [0, .10, .30, .24, .10])
        if t > .03: [g.tube([a, a + w * q * t + up * t * .25], [r * .3, r * .16], BONE_, 5) for q in (1, -1)]
        if f < .34 and f > .05: g.tube([a - up * r * .6, a - up * (r + h * .8) + d * -.06], [r * .22, r * .12], BONE_, 5)
    # ribs
    for i, x in enumerate(np.linspace(.35, -1.75, 13)):
        k = int(np.argmin(np.abs(P[:, 0] - x))); a = P[k]; b = math.sin(pi * (i + 1.6) / 15.5); wd = .34 + .40 * b; dp = .60 + .72 * b; sw = .20
        for q in (1, -1): T = np.linspace(0, 1, 10); g.tube([[a[0] + sw * t * 1.2, a[1] + .04 - dp * (t ** 1.25), q * (wd * math.sin(min(1, t * 1.08) * pi * .86) ** .8 + .03)] for t in T], np.interp(T, [0, .3, 1], [.034, .030, .013]), BONE_, 6)
    # hips and legs
    hp = S([.72, 2.22, 0])
    for q in (1, -1):
        g.add(*[(lambda v, f, n: (v * [1, 1, q] + hp + [0, 0, q * .24], f if q > 0 else f[:, ::-1]))(*beast('ilium', lambda p: smin(np.maximum(ell(p, (0, .16, 0), (.62, .30, .3)), np.abs(p[..., 2]) - .035), smin(cap(p, (.05, .05, 0), (.62, -.62, .02), .07, .04), cap(p, (-.12, .05, 0), (-.50, -.72, .02), .07, .05), .05), .05), (-.72, -.9, -.12), (.72, .55, .12), 80, 1300))][0], BONE_)
        st = .34 if q > 0 else -.30; h = hp + [0, -.02, q * .34]; kn = h + [-.42 + st * .5, -.86, q * .10]; an = kn + [.42 + st * .2, -.80, 0]; ft = S([an[0] - .26 + st * .1, y0 + .10, an[2]]); bone(g, h, kn, .095); bone(g, kn, an, .072); bone(g, kn + [.06, 0, .05 * q], an + [.03, .05, .04 * q], .028, 1.4, 6); bone(g, an, ft, .062, 1.5)
        for t, L in ((-.42, .40), (0, .50), (.42, .40)):
            p0 = ft; p1 = ft + S([-math.cos(t) * L * .55, -.02, math.sin(t) * L * .55]); p2 = ft + S([-math.cos(t) * L, -.075, math.sin(t) * L]); bone(g, p0, p1, .036, 1.4, 7); bone(g, p1, p2, .028, 1.4, 7); g.tube([p2, p2 + S([-math.cos(t) * .10, .0, math.sin(t) * .10]), p2 + S([-math.cos(t) * .17, -.03, math.sin(t) * .17])], [.026, .018, .003], BONE_, 6)
        g.tube([ft, ft + [.16, -.02, 0], ft + [.24, -.05, 0]], [.02, .015, .003], BONE_, 5); sh = S([-1.62, 2.06, q * .42]); g.tube([S([-.95, 2.55, q * .36]), sh], [.045, .065], BONE_, 7); el = sh + [.10, -.32, q * .06]; ha = el + [-.28, -.14, 0]; bone(g, sh, el, .034, 1.5, 7); bone(g, el, ha, .024, 1.4, 6)
        for t in (-.05, .05): g.tube([ha, ha + [-.10, -.03, t], ha + [-.15, -.10, t]], [.017, .013, .002], BONE_, 5)
    v, f, n = headbone(); a = .10; Rz = S([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); g.add(v @ Rz.T * 1.12 + [-3.85, 3.36, 0], f, BONE_, n @ Rz.T)
    # the steel that holds it up
    for x, y in ((2.9, 1.85), (.72, 2.1), (-1.2, 2.4)): g.tube([[x, y0, 0], [x, y, 0]], .028, GUN, 8); g.lathe(x, y0, 0, [(0, 0), (.16, 0), (.16, .02), (.04, .05), (0, .05)], GUN, 16)
    g.box(-4.6, y0, 1.05, .7, .02, .4, BRASS, .004); return g
def skull(): g = Geo(); g.box(0, 0, 0, 1.9, .10, 1.3, BLACK, .02); g.box(0, .1, 0, 1.7, .5, 1.1, WHITE, .015); v, f, n = headbone(); g.tube([[0, .6, 0], [0, .86, 0]], .03, GUN); g.add(v * .95 + [.02, .84, 0], f, BONE_, n); return plaque(g, .56, .3)
def egg():
    g = Geo(); g.lathe(0, 0, 0, [(0, 0), (.48, 0), (.48, .08), (.40, .12), (.38, .72), (.46, .78), (.46, .86), (0, .86)], BLACK, 32)
    for i in range(60): a = i * 2.4; r = .20 + .17 * (i % 7) / 7; g.tube([[math.cos(a) * r, .87 + .03 * (i % 4), math.sin(a) * r], [math.cos(a + .9) * r, .90 + .03 * (i % 3), math.sin(a + .9) * r]], .011, CRATE, 5)
    return g
def ammonite():
    g = Geo(); g.box(0, 0, 0, 1.6, .08, .8, GREY, .02); g.box(0, .08, 0, 1.4, .42, .6, BLACK, .02); T = np.linspace(0, 6.6 * pi, 170); r = .035 * np.exp(T * .1425); P = np.stack([np.cos(T) * r, np.sin(T) * r, 0 * T], 1); k = r * .30 * (1 + .09 * np.sin(T * 9)); g.tube(P + [0, 1.16, 0], np.maximum(k, .012), SAND, 14, smooth=80); g.box(0, .5, 0, .5, .12, .3, GUN, .02); return plaque(g, .31, .22)
def orrery():
    g = Geo(); g.lathe(0, 0, 0, [(0, 0), (1.18, 0), (1.18, .10), (1.05, .14), (.95, .16), (.95, .30), (.30, .34), (.10, .42), (.07, .86), (.12, .92), (0, .95)], BLACK, 40); g.tube(ring(1.02, 48, .33), .018, BRASS, 6, close=True); y = 1.12; g.ball(0, y, 0, .17, GOLD, 24, 16)
    for i, (r, s, m, a) in enumerate(((.34, .035, SILVER, .4), (.50, .055, Mat('#c97b3c', .4), 2.6), (.68, .06, Mat('#3c78b8', .3), 4.4), (.84, .045, Mat('#b0452c', .5), 1.3), (1.02, .11, Mat('#d2a672', .4), 5.6))): g.tube(ring(r, 48, y - .02 * i), .007, BRASS, 5, close=True); x, z = math.sin(a) * r, math.cos(a) * r; g.ball(x, y - .02 * i, z, s, m, 14, 10); g.tube([[0, .92 - .03 * i, 0], [x, .92 - .03 * i, z], [x, y - .02 * i, z]], .008, BRASS, 5)
    g.tube([[math.cos(a) * .17 + math.sin(a * 0) * 0 + math.sin(5.6) * 1.02, y - .08 + math.cos(a) * .05, math.cos(5.6) * 1.02 + math.sin(a) * .17] for a in np.linspace(0, 2 * pi, 24, endpoint=False)], .006, GOLD, 5, close=True); return g
def globe():
    g = Geo(); g.lathe(0, 0, 0, [(0, 0), (.36, 0), (.36, .04), (.10, .10), (.06, .2), (.09, .34), (.05, .42), (0, .44)], TEAK, 24); g.tube([[math.sin(a) * .56 * math.cos(.0), .98 - math.cos(a) * .56, 0] for a in np.linspace(0.0, 2 * pi, 40, endpoint=False)], .018, BRASS, 7, close=True); sea = Mat('#2b5d66', .35); land = Mat('#b08a4e', .5); t = np.linspace(0, pi, 28); p = np.linspace(0, 2 * pi, 48, endpoint=False); G = S([[[math.sin(a) * math.sin(b), -math.cos(a), math.sin(a) * math.cos(b)] for b in p] for a in t]); i0 = g.n; g.sheet(G * .50 + [0, .98, 0], sea, True, smooth=80); A = g.A[-1]; q = (g.V[-1] - [0, .98, 0]) / .5; L = fb(q * 1.7 + 5, 4) > .52; A[L, :3] = land.c; A[L, 3] = .55; g.lathe(0, .84, 0, [(.60, 0), (.66, 0), (.66, .03), (.60, .03), (.60, 0)], TEAK, 36)
    for a in range(4): x, z = math.sin(a * pi / 2 + .78) * .62, math.cos(a * pi / 2 + .78) * .62; g.tube([[x * .4, .1, z * .4], [x * .95, .5, z * .95], [x, .85, z]], [.02, .02, .025], TEAK, 7)
    return g

# ---------------------------------------------------------------- furniture and fittings
def plinth(): g = base(Geo(), 1.0, 1.0, .45, GREY, IVORY); g.box(0, .45, 0, .78, .008, .78, BRASS, .003); return plaque(g, .447, .2)
def column(): g = Geo(); a = np.arange(48); P = [(.45, 0), (.45, .10), (.40, .14), (.42, .20), (.36, .26)]; g.box(0, 0, 0, .92, .12, .92, GREY, .02); g.lathe(0, .12, 0, P, IVORY, 32); T = np.linspace(0, 2 * pi, 60, endpoint=False); fl = .335 - .018 * np.abs(np.sin(T * 10)); Y = np.linspace(.36, 3.72, 13); g.sheet([[[r * (1 - .10 * (y / 4) ** 2) * math.sin(t), y, r * (1 - .10 * (y / 4) ** 2) * math.cos(t)] for t, r in zip(T, fl)] for y in Y], IVORY, True, smooth=70); g.lathe(0, 3.70, 0, [(.31, 0), (.36, .05), (.33, .10), (.47, .30), (.47, .36), (0, .36)], IVORY, 32); g.box(0, 4.06, 0, 1.0, .16, 1.0, GREY, .02); return g
def vitrine(w=1.4):
    g = Geo(); g.box(0, 0, 0, w - .06, .07, .82, BLACK, .01); g.box(0, .07, 0, w, .86, .88, TEAK, .012, .35); 
    for i in range(int(w / .6)): x = -w / 2 + (i + .5) * w / int(w / .6); g.box(x, .16, .445, w / int(w / .6) - .14, .66, .014, DARK, .006)
    g.box(0, .93, 0, w + .04, .10, .92, BRASS, .012, .35); g.box(0, 1.03, 0, w - .10, .015, .78, VELVET, .004, .3)
    for x in (-1, 1):
        for z in (-1, 1): g.box(x * (w / 2 - .02), 1.03, z * .42, .018, .55, .018, BRASS, .003, .3)
    for z in (-1, 1): g.box(0, 1.57, z * .42, w - .02, .018, .018, BRASS, .003, .3)
    for x in (-1, 1): g.box(x * (w / 2 - .02), 1.57, 0, .018, .018, .84, BRASS, .003, .3)
    return g
GLASS = {'vitrine': (1.36, .84), 'longcase': (2.56, .84)}
def little(g, w, k):       # small old things under the glass
    r = np.random.default_rng(k); y = 1.045
    for i in range(int(w / .38)):
        x = -w / 2 + .24 + i * .38; z = r.uniform(-.14, .14); q = r.integers(0, 6); m = [BRASS, BRONZE, SILVER, TERRA, IVORY][r.integers(5)]
        if q == 0: g.lathe(x, y, z, [(0, 0), (.06, 0), (.09, .08), (.05, .16), (.065, .20), (.05, .20), (.04, .15), (0, .05)], m, 16)
        elif q == 1: g.tube([[x + math.cos(a) * .09, y + .01, z + math.sin(a) * .09] for a in np.linspace(0, 2 * pi, 20, endpoint=False)], .013, m, 6, close=True)
        elif q == 2: g.box(x, y, z, .16, .02, .12, PAPER, .003); g.box(x, y + .02, z, .10, .006, .07, m, .002)
        elif q == 3: g.lathe(x, y, z, [(0, 0), (.05, 0), (.05, .02), (.015, .05), (.015, .12), (.06, .15), (.0, .17)], m, 14); g.ball(x, y + .2, z, .035, m, 10, 8)
        elif q == 4: [g.lathe(x + a * .05, y + .002 * j, z + b * .05, [(0, 0), (.022, 0), (.022, .006), (0, .006)], m, 10) for j, (a, b) in enumerate(((-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)))]
        else: g.ball(x, y + .055, z, (.075, .055, .055), m, 14, 10); g.tube([[x - .07, y + .06, z], [x - .13, y + .10, z]], [.02, .012], m, 6)
    return g
vk = [0]
def vitrine_(): vk[0] += 1; return little(vitrine(), 1.3, vk[0])
def longcase(): vk[0] += 1; return little(vitrine(2.6), 2.5, vk[0] + 40)
def bench():
    g = Geo(); g.box(0, .33, 0, 1.9, .10, .60, VELVET, .035, .3)
    for i in range(5): g.ball(-.76 + i * .38, .428, 0, (.018, .008, .018), BRASS, 8, 6)
    g.box(0, .27, 0, 1.86, .06, .56, TEAK, .012)
    for x in (-.82, .82):
        for z in (-.21, .21): g.lathe(x, 0, z, [(.022, 0), (.03, .04), (.02, .10), (.035, .20), (.035, .27)], TEAK, 10)
    return g
def urn(): g = Geo(); g.box(0, 0, 0, .8, .10, .8, GREY, .015); g.lathe(0, .10, 0, [(0, 0), (.22, 0), (.23, .04), (.12, .10), (.11, .16), (.20, .30), (.36, .62), (.40, .88), (.34, 1.12), (.20, 1.26), (.18, 1.36), (.27, 1.46), (.27, 1.50), (.20, 1.48), (.15, 1.36), (0, 1.2)], Mat('#2d5b8c', .22, 0, MARBLE), 36, 60); [g.tube(ring(r, 40, y), .012, GOLD, 5, close=True) for r, y in ((.402, .98), (.352, 1.22), (.265, 1.60), (.215, .40))]; return g
def palm():
    g = Geo(); g.lathe(0, 0, 0, [(0, 0), (.24, 0), (.32, .10), (.36, .42), (.39, .46), (.34, .46), (.32, .40), (0, .40)], BRASS, 28); g.lathe(0, .395, 0, [(0, .02), (.31, 0)], SOIL, 16); r = np.random.default_rng(4)
    for i in range(26):
        a = i * 2.4; L = r.uniform(.55, .95); up = r.uniform(.55, 1.25) * (1.15 if i > 14 else .75); s = np.linspace(0, 1, 8); c = S([[math.sin(a) * L * t ** 1.2 * .8, .42 + up * (t * 1.25 - t ** 2.6 * .62), math.cos(a) * L * t ** 1.2 * .8] for t in s]); w = .075 * np.sin(np.clip(s * .93 + .07, 0, 1) * pi) ** .8; sd = S([math.cos(a), 0, -math.sin(a)]); f = np.stack([c - sd * w[:, None], c + S([0, .02, 0]), c + sd * w[:, None]], 1); g.sheet(f, LEAF, smooth=60); g.sheet(f - [0, .003, 0], LEAF, flip=True, smooth=60)
    return g
def desk():
    g = Geo(); g.box(0, .74, 0, 1.8, .05, .85, TEAK, .012, .3); [g.box(x, .04, 0, .46, .70, .76, TEAK, .01, .35) for x in (-.62, .62)]; [g.box(x, .08 + i * .22, .385, .40, .19, .02, DARK, .006) for x in (-.62, .62) for i in range(3)]; [g.ball(x, .175 + i * .22, .405, .018, BRASS, 8, 6) for x in (-.62, .62) for i in range(3)]; g.box(0, .45, -.30, .8, .29, .03, TEAK, .005); g.box(0, .792, .06, .70, .006, .46, Mat('#24452f', .8), .002)
    g.lathe(.62, .79, -.14, [(0, 0), (.09, 0), (.09, .02), (.02, .04), (.014, .26), (0, .27)], BRASS, 16); g.lathe(.62, 1.02, -.14, [(.13, 0), (.125, .02), (.07, .12), (.02, .13)], Mat('#1c6b46', .25), 20); g.box(-.55, .79, .02, .24, .05, .32, NAVY, .006); g.box(-.53, .84, .03, .22, .04, .30, VELVET, .006); g.box(.12, .798, .08, .30, .006, .21, PAPER, .002); g.lathe(.36, .79, .16, [(0, 0), (.035, 0), (.04, .07), (.033, .07), (.03, .015), (0, .01)], IVORY, 14); return g
def safe():
    g = Geo(); b = Mat('#1f3a34', .38, .35, METAL); g.box(0, .06, 0, 1.0, 1.29, .80, b, .035, .3); [g.lathe(x, 0, z, [(.05, 0), (.06, .02), (.04, .06)], GUN, 10) for x in (-.4, .4) for z in (-.3, .3)]; g.box(0, .13, .395, .86, 1.14, .035, b, .015, .3); g.tube([[-.40, .17, .42], [.40, .17, .42], [.40, 1.23, .42], [-.40, 1.23, .42]], .008, GOLD, 5, close=True, smooth=20)
    [g.tube([[-.46, y - .06, .42], [-.46, y + .06, .42]], .022, STEEL, 8) for y in (.35, 1.05)]; dial_(g, .10, .84, .43, .10); g.lathe(0, 0, 0, [(0, 0)] * 2, STEEL, 4) if 0 else None
    for i in range(3): a = i * 2 * pi / 3 + .5; g.tube([[-.20, .84, .46], [-.20 + math.sin(a) * .11, .84 + math.cos(a) * .11, .47]], [.010, .012], STEEL, 7); g.ball(-.20 + math.sin(a) * .115, .84 + math.cos(a) * .115, .47, .018, STEEL, 8, 6)
    g.ball(-.20, .84, .455, (.03, .03, .02), STEEL, 10, 8); g.box(0, 1.10, .418, .34, .07, .008, BRASS, .003); return g
def dial_(g, x, y, z, r):
    for q, d, m in ((r, .012, STEEL), (r * .86, .022, GUN), (r * .46, .045, STEEL)): T = np.linspace(0, 2 * pi, 40, endpoint=False); g.sheet([[[x + k * math.cos(t), y + k * math.sin(t), z + e] for t in T] for k, e in ((q, -.01), (q, d - .003), (q - .004, d), (0, d))], m, True, smooth=30)
def armour():
    g = base(Geo(), .9, .9, .28, GREY, BLACK); m = SILVER; g.tube([[0, .28, -.05], [0, 1.3, -.05]], .02, GUN)
    for s in (1, -1): g.lathe(s * .12, .28, .02, [(.06, 0), (.065, .10), (.075, .28), (.055, .44), (.085, .52), (.10, .72), (.085, .88), (0, .9)], m, 16); g.ball(s * .12, .32, .10, (.065, .05, .13), m, 12, 8); g.ball(s * .12, .77, .06, (.07, .075, .06), BRASS, 12, 8); g.ball(s * .27, 1.63, 0, (.105, .095, .11), m, 14, 10); g.tube([[s * .29, 1.58, 0], [s * .34, 1.30, .04]], [.062, .055], m, 12); g.ball(s * .345, 1.28, .04, .062, BRASS, 10, 8); g.tube([[s * .345, 1.26, .05], [s * .22, 1.12, .27]], [.052, .042], m, 12); g.ball(s * .20, 1.11, .30, .052, m, 10, 8)
    g.lathe(0, 1.08, 0, [(0, 0), (.21, 0), (.24, .06), (.17, .13), (.20, .30), (.215, .46), (.15, .58), (.08, .62), (0, .62)], m, 28, 50, .74); [g.lathe(0, 1.02 - i * .055, 0, [(.225 + i * .016, 0), (.23 + i * .012, .06)], m, 28, 50, .8) for i in range(4)]; g.lathe(0, 1.68, 0, [(.085, 0), (.09, .04), (.125, .10), (.135, .20), (.115, .30), (.05, .37), (.015, .41), (.02, .44), (0, .47)], m, 24, 60); g.box(0, 1.82, .105, .19, .022, .06, RUBBER, .004); g.tube([[0, 1.74, .135], [0, 1.98, .125], [0, 2.08, .04]], .010, BRASS, 6)
    for i in range(7): t = i / 6; g.tube([[0, 2.10 + .02 * i, -.02 - .015 * i], [0, 2.22 + .02 * math.sin(t * 3), -.10 - .05 * t], [0, 2.12 - .10 * t, -.20 - .08 * t]], [.012, .03, .006], VELVET, 6)
    g.tube([[-.20, .28, .33], [-.20, 2.15, .29]], .016, TEAK, 8); g.lathe(-.20, 2.13, .29, [(.02, 0), (.045, .06), (0, .30)], STEEL, 4, 20); return g
def books(g, w, y, z, r):
    x = -w / 2 + .03; C_ = ['#5a1f1b', '#1d3a4a', '#3a4a25', '#6b4a1d', '#2b2433', '#7a5a35', '#223a2c']
    while x < w / 2 - .06:
        t = r.uniform(.025, .06); h = r.uniform(.22, .33)
        if r.random() < .08: x += .08; continue
        a, b, f = x + t * .03, x + t * .97, z + .11 + r.uniform(-.01, .01); g.sheet([[[a, y, f], [b, y, f]], [[a, y + h, f], [b, y + h, f]], [[a, y + h, f - .22], [b, y + h, f - .22]]], Mat(C_[r.integers(7)], .6), smooth=20); x += t
def shelf(k=[0]):
    k[0] += 1; r = np.random.default_rng(k[0]); g = Geo(); w = 2.2; g.box(0, 0, -.25, w, 2.42, .03, DARK, .004, .4); [g.box(x, 0, 0, .05, 2.42, .52, TEAK, .008, .4) for x in (-w / 2 + .025, 0, w / 2 - .025)]; g.box(0, 2.42, 0, w + .06, .08, .57, TEAK, .015, .4); g.box(0, 0, 0, w, .10, .52, TEAK, .01, .4)
    for y in (.10, .56, 1.02, 1.48, 1.94): 
        g.box(0, y, 0, w - .08, .03, .48, TEAK, .005, .4)
        for s in (-1, 1): 
            h = Geo(); books(h, 1.0, y + .03, .08, r); g.put(h, s * .54)
    return g
def locker():
    g = Geo(); m = Mat('#5d6b73', .45, .5, METAL)
    for i in range(4): x = -.825 + i * .55; g.box(x, .06, 0, .54, 2.24, .58, m, .008, .4); g.box(x, .10, .285, .49, 2.14, .018, m, .006, .4); [g.box(x, 1.85 + j * .05, .298, .24, .014, .006, RUBBER, .002) for j in range(4)]; g.box(x + .18, 1.12, .30, .03, .14, .02, STEEL, .005); g.box(x - .08, 1.55, .298, .12, .05, .004, PAPER, .001)
    g.box(0, 0, 0, 2.18, .06, .54, RUBBER, .004); return g
def crate(w=1.3, h=1.15, d=1.1):
    g = Geo(); g.box(0, .04, 0, w - .06, h - .06, d - .06, Mat('#8a6236', .85, 0, WOOD), .004, .35); n = 6
    for i in range(n): x = -w / 2 + (i + .5) * w / n; [g.box(x, .05, s * (d / 2 - .02), w / n - .015, h - .08, .03, CRATE, 0, .6) for s in (-1, 1)]; g.box(x, h - .03, 0, w / n - .015, .03, d, CRATE, 0, .6)
    for s in (-1, 1):
        for z in (-1, 1): g.box(s * (w / 2 - .05), .0, z * (d / 2 - .0), .10, h, .03, CRATE, .004, .4)
        for y in (.02, h - .12): g.box(0, y, s * d / 2, w, .10, .035, CRATE, .004, .4)
        for i in range(5): g.box(s * (w / 2 - .015), .05, -d / 2 + (i + .5) * d / 5, .03, h - .08, d / 5 - .015, CRATE, 0, .6)
    return g
def crates(): g = Geo(); g.put(crate(1.45, 1.15, 1.35)); g.put(crate(1.15, 1.05, 1.0), .05, 1.15, .02, .16); return g
def screen():
    g = Geo()
    for i in range(4): x = -.75 + i * .5; z = .05 * (1 if i % 2 else -1); g.box(x, .06, z, .48, 2.02, .03, DARK, .006, .35); g.box(x, .20, z + .018, .38, 1.72, .012, Mat('#b98b3a', .45, .7, METAL), .004, .3); [g.ball(x + .10 * math.sin(j * 1.3 + i), .42 + j * .22, z + .026, (.05, .07, .006), LEAF if j % 2 else VELVET, 9, 6) for j in range(7)]
    return g
def throne():
    g = Geo(); g.box(0, 0, 0, 1.7, .16, 1.3, IVORY, .02); g.box(0, .16, -.02, 1.45, .12, 1.12, GREY, .02); g.box(0, .28, -.08, 1.02, .26, .82, GOLD, .03, .3); g.box(0, .54, -.06, .90, .12, .74, VELVET, .05, .3); t = np.linspace(0, pi, 15); g.slab([(math.cos(a) * .52, 1.55 + math.sin(a) * .62) for a in t] + [(-.52, .5), (.52, .5)], -.52, -.44, GOLD, 'z'); g.slab([(math.cos(a) * .40, 1.50 + math.sin(a) * .50) for a in t] + [(-.40, .66), (.40, .66)], -.45, -.41, VELVET, 'z')
    for k in range(11): a = pi * (k + .5) / 11; g.ball(math.cos(a) * .55, 1.55 + math.sin(a) * .66, -.48, (.055, .055, .04), [GOLD, Mat('#1c8a6a', .15), Mat('#8a1c2c', .15)][k % 3], 12, 8)
    for s in (-1, 1): g.box(s * .56, .28, -.02, .14, .54, .86, GOLD, .03, .3); g.ball(s * .56, .90, .38, (.09, .10, .10), GOLD, 14, 10); g.lathe(s * .54, .5, -.48, [(.05, 0), (.04, .6), (.06, 1.1), (.03, 1.2), (.07, 1.3), (0, 1.45)], GOLD, 14)
    return g
def pump():
    g = Geo(); g.box(0, 0, 0, 2.4, .16, 1.4, GUN, .02); p = Mat('#2f6f72', .4, .3, METAL); t = np.linspace(0, 2 * pi, 28, endpoint=False); g.sheet([[[x, .80 + r * math.sin(a), r * math.cos(a)] for a in t] for x, r in ((-.95, 0), (-.95, .40), (-.90, .48), (.35, .48), (.40, .40), (.40, 0))], p, True, True, smooth=35)
    for x in (-.7, -.2, .2): g.tube([[x, .80 + math.sin(a) * .50, math.cos(a) * .50] for a in np.linspace(0, 2 * pi, 28, endpoint=False)], .025, STEEL, 6, close=True)
    g.tube([[.40, .8, 0], [.62, .8, 0]], .12, STEEL, 14); g.lathe(.85, .16, 0, [(.30, 0), (.30, .9), (.22, 1.0), (.10, 1.05), (.10, 1.3), (.16, 1.3), (.16, 1.36), (0, 1.36)], p, 24); g.tube([[.85, 1.45, 0], [.85, 1.60, 0], [.6, 1.62, 0], [-.6, 1.62, 0], [-.7, 1.5, 0], [-.7, 1.2, 0]], .06, BRASS, 12); r = [[.85 + math.sin(a) * .16, 1.56, math.cos(a) * .16 + .28] for a in np.linspace(0, 2 * pi, 20, endpoint=False)]; g.tube(r, .014, Mat('#b3261c', .4), 6, close=True); g.tube([[.85, 1.5, 0], [.85, 1.56, .28]], .02, STEEL, 6)
    for x in (-.75, .2): g.box(x, .16, 0, .14, .3, .8, GUN, .02)
    g.ball(-.2, 1.05, .46, (.07, .07, .03), WHITE, 14, 8); return g
def console():
    g = Geo(); g.box(0, 0, 0, 2.4, .72, .8, GUN, .02, .35); P = [(-.45, .72), (.45, .72), (.45, .80), (-.10, 1.04), (-.45, 1.04)]; q = S(P); 
    g.slab([(p[0], p[1]) for p in P], -1.2, 1.2, GUN, 'x') if 0 else None; g.box(0, .72, -.22, 2.4, .32, .40, GUN, .02, .35); g.box(0, .72, .20, 2.36, .07, .44, STEEL, .01, .35); r = np.random.default_rng(1)
    for i in range(3): g.box(-.78 + i * .78, .76, -.015, .62, .24, .012, Mat('#123c40', .2, 0, GLOW, .5), .004)
    for i in range(34): g.box(-1.05 + (i % 17) * .13, .79, .12 + .14 * (i // 17), .05, .018, .05, Mat(['#d63a2a', '#e8b23a', '#3aa36a', '#cfd6da'][r.integers(4)], .4, 0, GLOW, .25), .004)
    return g
def bars(): g = Geo(); [g.tube([[-.9 + i * .18, 0, 0], [-.9 + i * .18, 1.55, 0]], .016, STEEL, 8) for i in range(11)]; [g.box(0, y, 0, 2.0, .05, .06, STEEL, .008) for y in (.12, .8, 1.52)]; return g
MAKE = dict(plinth=plinth, dancer=dancer, warrior=warrior, thinker=thinker, drummer=drummer, bust=bust, elephant=elephant, horse=horse, lion=lion, column=column, vitrine=vitrine_, longcase=longcase, bench=bench, urn=urn, palm=palm, desk=desk, safe=safe, armour=armour, globe=globe, shelf=shelf, locker=locker, crate=crate, crates=crates, screen=screen, dino=dino, skull=skull, egg=egg, ammonite=ammonite, orrery=orrery, throne=throne, pump=pump, console=console, bars=bars)

# ---------------------------------------------------------------- lamps, doors
def lamp(kind, h):      # hangs from the ceiling; y = 0 is the bulb
    g = Geo()
    if kind == 'steel': g.box(0, .02, 0, 1.3, .07, .22, GUN, .01); g.box(0, .0, 0, 1.2, .02, .14, Mat('#dff4ff', .3, 0, GLOW, 1), .003); [g.tube([[x, .09, 0], [x, h, 0]], .006, GUN, 5) for x in (-.5, .5)]; return g
    g.tube([[0, .30, 0], [0, h, 0]], .010, BRASS, 6); g.lathe(0, .16, 0, [(.02, .16), (.05, .10), (.03, .05), (.12, 0), (.03, -.04), (0, -.06)], BRASS, 16)
    for i in range(6): a = i * pi / 3; x, z = math.sin(a) * .34, math.cos(a) * .34; g.tube([[0, .14, 0], [x * .5, .02, z * .5], [x, .06, z]], .009, BRASS, 6); g.lathe(x, .06, z, [(0, 0), (.03, 0), (.036, .02), (0, .03)], BRASS, 10); g.ball(x, .13, z, (.042, .055, .042), Mat('#ffe2b0', .3, 0, GLOW, 1), 12, 8)
    return g
def doorleaf(w, h, k):
    g = Geo(); m = STEEL if k == 'steel' else TEAK
    for s in (-1, 1):
        g.box(s * w / 4, 0, 0, w / 2 - .01, h, .08, m, .008, .4)
        for y, q in ((.14, .62), (.88, .5), (1.50, h - 1.66)): 
            if q > .1: g.box(s * w / 4, y, 0, w / 2 - .22, q, .11, DARK if m is TEAK else GUN, .012, .4)
        g.ball(s * .07, 1.05, .08, .035, BRASS, 10, 8); g.ball(s * .07, 1.05, -.08, .035, BRASS, 10, 8)
    return g
def grille(w, h):
    g = Geo(); n = int(w / .14); [g.tube([[-w / 2 + (i + .5) * w / n, 0, 0], [-w / 2 + (i + .5) * w / n, h, 0]], .012, GUN, 6) for i in range(n)]; [g.box(0, y, 0, w, .04, .05, GUN, .006) for y in (.05, h * .5, h - .05)]
    for i in range(n - 1): g.tube([[-w / 2 + (i + 1) * w / n + math.cos(a) * .055, h * .5 + .16 + math.sin(a) * .055, 0] for a in np.linspace(0, 2 * pi, 12, endpoint=False)], .007, BRASS, 5, close=True)
    return g

# ---------------------------------------------------------------- the twelve treasures (true size, y = 0 at the bottom)
def t_bell(): g = Geo(); g.lathe(0, 0, 0, [(.19, 0), (.205, .01), (.20, .04), (.165, .10), (.145, .22), (.12, .29), (.05, .33), (0, .335), ], BRASS, 40, 50); g.lathe(0, 0, 0, [(.18, .012), (.15, .08), (.12, .26), (0, .30)], BRASS, 32, 60); [g.tube(ring(r, 40, y), .006, GOLD, 5, close=True) for r, y in ((.172, .085), (.150, .19), (.143, .225))]; g.tube([[math.cos(a) * .055, .365 + math.sin(a) * .055, 0] for a in np.linspace(0, 2 * pi, 20, endpoint=False)], .012, BRASS, 8, close=True); g.tube([[0, .25, 0], [0, .03, 0]], .008, GUN, 6); g.ball(0, .015, 0, .03, GUN, 12, 8); return g
def t_dancer(): g = Geo(); g.lathe(0, 0, 0, [(0, 0), (.11, 0), (.11, .02), (.08, .03), (.08, .045), (0, .045)], BRONZE, 28); v, f, n = statue('dancer'); g.add(v * .235 + [0, .045, 0], f, BRONZE, n); return g
def t_lion(): lion(); v, f, n = C['lion']; g = Geo(); g.box(0, 0, 0, .40, .035, .20, BLACK, .006); g.add(v * .165 + [.01, .035, 0], f, GOLD, n); return g
def t_astrolabe():
    g = Geo(); T = np.linspace(0, 2 * pi, 60, endpoint=False); y = .22; o = lambda r, z: [[math.cos(t) * r, y + math.sin(t) * r, z] for t in T]; g.sheet([o(0, -.012), o(.17, -.012), o(.175, -.008), o(.175, .010), o(.170, .014), o(.150, .014), o(.148, .006), o(0, .006)], BRASS, True, smooth=30)
    g.tube([[math.cos(t) * .078 , y + .045 + math.sin(t) * .078, .011] for t in T], .0045, GOLD, 5, close=True); g.tube([[math.cos(t) * .125, y + math.sin(t) * .125, .010] for t in T], .004, GOLD, 5, close=True)
    for i in range(12): a = i * pi / 6; g.tube([[math.cos(a) * .125, y + math.sin(a) * .125, .012], [math.cos(a + .16) * .095, y + math.sin(a + .16) * .095, .012]], [.005, .001], GOLD, 5)
    for i in range(36): a = i * pi / 18; g.box(math.cos(a) * .16, y + math.sin(a) * .16 - .003, .015, .003, .006, .003, GUN, .0008)
    g.tube([[-.13, y - .06, .018], [0, y, .020], [.13, y + .06, .018]], [.003, .008, .003], SILVER, 6); g.ball(0, y, .020, .012, GOLD, 10, 8); g.tube([[math.cos(t) * .026, y + .205 + math.sin(t) * .026, 0] for t in T[::3]], .005, BRASS, 6, close=True); g.box(0, y + .165, 0, .05, .03, .014, BRASS, .004); g.box(0, 0, -.02, .20, .02, .10, TEAK, .005); g.tube([[-.06, .02, -.02], [-.05, .07, -.02]], .006, TEAK, 6); g.tube([[.06, .02, -.02], [.05, .07, -.02]], .006, TEAK, 6); return g
def t_egg():
    def f(p): return ell(p, (0, .17, 0), (.125, .17, .125)) + (fb(p * 46) - .5) * .010 - .004 * (fb(p * 90, 2) > .6)
    if 'egg_' not in C: C['egg_'] = carve(f, (-.16, -.01, -.16), (.16, .36, .16), 90, 4200)
    g = Geo(); v, f_, n = C['egg_']; g.add(v, f_, Mat('#a08a68', .62, 0, STONE), n); return g
def t_meteor():
    def f(p): d = ell(p, (0, .15, 0), (.19, .145, .15)) + (fb(p * 11) - .5) * .10; 
    def f2(p):
        d = ell(p, (0, .15, 0), (.19, .145, .15)) + (fb(p * 11 + 3) - .5) * .09; r = np.random.default_rng(2)
        for _ in range(16): a = r.normal(size=3); a /= np.linalg.norm(a); d = np.maximum(d, -(np.linalg.norm(p - (S([0, .15, 0]) + a * [.20, .155, .16]), axis=-1) - r.uniform(.02, .045)))
        return d
    if 'met' not in C: C['met'] = carve(f2, (-.26, -.04, -.22), (.26, .34, .22), 100, 4600)
    g = Geo(); v, f_, n = C['met']; g.add(v - [0, v[:, 1].min(), 0], f_, Mat('#4a4440', .36, .75, METAL), n); return g
def t_anklets():
    g = Geo()
    for s in (-1, 1):
        for k in range(3): g.tube([[s * .115 + math.cos(a) * .085, .03 + k * .016, math.sin(a) * .085] for a in np.linspace(0, 2 * pi, 40, endpoint=False)], .006, SILVER, 6, close=True)
        for i in range(20): a = i * pi / 10; x, z = s * .115 + math.cos(a) * .095, math.sin(a) * .095; g.ball(x, .017, z, .0125, SILVER, 9, 7); g.box(x, .002, z, .004, .008, .012, GUN, .001)
    return g
def t_peacock():
    g = Geo(); g.lathe(0, 0, 0, [(0, 0), (.13, 0), (.13, .015), (.05, .035), (.022, .07), (.03, .12), (.02, .17), (.06, .20), (0, .20)], BRASS, 30); g.ball(0, .265, .01, (.060, .062, .085), BRASS, 20, 14); g.tube([[0, .29, .07], [0, .345, .105], [0, .40, .10], [0, .425, .115]], [.032, .022, .018, .022], BRASS, 12); g.ball(0, .43, .12, (.022, .022, .027), BRASS, 12, 8); g.tube([[0, .428, .14], [0, .42, .165]], [.008, .002], GOLD, 6); [g.tube([[0, .45, .115], [q * .018, .485, .105]], [.0025, .004], GOLD, 5) for q in (-1, 0, 1)]
    e = Mat('#1b7f74', .2, .4, METAL)
    for k in range(13): a = pi * (.05 + .90 * k / 12); c = S([math.cos(a), math.sin(a)]); L = .30; g.tube([[c[0] * L * t, .25 + c[1] * L * t, -.05 - .03 * t] for t in np.linspace(.1, 1, 6)], [.006, .010, .014, .020, .024, .008], BRASS, 7); g.ball(c[0] * L * .86, .25 + c[1] * L * .86, -.052, (.021, .021, .008), e, 12, 8); g.ball(c[0] * L * .86, .25 + c[1] * L * .86, -.044, (.010, .010, .006), Mat('#142a8c', .15), 10, 7)
    for k in range(5): a = pi * (k + .5) / 5; x, z = math.cos(a) * .15, .02 + math.sin(a) * .11; g.tube([[math.cos(a) * .05, .19, .02 + math.sin(a) * .04], [x, .17, z]], .006, BRASS, 6); g.lathe(x, .165, z, [(0, 0), (.022, .006), (.028, .018), (.020, .016), (0, .008)], BRASS, 14)
    return g
def t_veena():
    g = Geo(); wd = Mat('#7a3a18', .28, 0, WOOD); g.ball(-.30, .11, 0, (.13, .11, .12), wd, 24, 16); g.ball(.34, .08, 0, (.085, .08, .08), wd, 20, 14); g.tube([[-.32, .20, 0], [0, .185, 0], [.42, .185, 0], [.50, .17, 0], [.53, .13, 0]], [.030, .026, .024, .022, .030], wd, 12); [g.box(-.16 + i * .037, .208, 0, .005, .012, .050, BRASS, .001) for i in range(15)]; [g.tube([[-.38, .222, z], [.44, .222, z]], .0012, SILVER, 4) for z in (-.015, -.005, .005, .015)]; [g.tube([[.40 + i * .025, .185, -.05 * (1 if i % 2 else -1)], [.40 + i * .025, .185, .0]], [.010, .004], IVORY, 7) for i in range(4)]; g.tube(ring(.06, 20, .222), .003, GOLD, 5, close=True); return g
def t_pages(): g = Geo(); r = np.random.default_rng(3); [g.put(Geo().box(0, 0, 0, .22, .003, .30, PAPER, .0008), r.uniform(-.012, .012), i * .0034, r.uniform(-.012, .012), r.uniform(-.09, .09)) for i in range(14)]; [g.box(-.0, .048, -.11 + i * .022, .15 - .05 * (i % 3 == 2), .0008, .003, NAVY, .0002) for i in range(10)]; g.box(.06, .049, .10, .05, .002, .05, VELVET, .0006); return g
def t_diamond():
    m = Mat('#5fb4ff', .03, .0, GLOW, .35); n = 16; T = np.linspace(0, 2 * pi, n, endpoint=False); L = [(0, 0), (.055, .055), (.105, .098), (.108, .104), (.088, .125), (.062, .136), (0, .136)]; g = Geo(); g.sheet([[[r * math.sin(t + (i % 2) * pi / n), y, r * math.cos(t + (i % 2) * pi / n)] for t in T] for i, (r, y) in enumerate(L)], m, True, smooth=2); [g.tube([[.062 * math.sin(a), .0, .062 * math.cos(a)], [.10 * math.sin(a), .075, .10 * math.cos(a)], [.112 * math.sin(a), .108, .112 * math.cos(a)]], .005, GOLD, 6) for a in (0, pi / 2, pi, 3 * pi / 2)]; g.tube(ring(.062, 30), .008, GOLD, 7, close=True); return g
def t_ledger(): g = Geo(); r = Mat('#a3161f', .55, 0, CLOTH); g.box(0, 0, 0, .30, .012, .40, r, .004); g.box(.006, .012, 0, .275, .062, .38, PAPER, .003); g.box(0, .074, 0, .30, .012, .40, r, .004); g.box(-.146, .0, 0, .014, .086, .40, r, .005); [g.box(-.150, .0, z, .012, .088, .02, GOLD, .003) for z in (-.14, 0, .14)]; [g.slab([(x, z), (x - a * .05, z), (x, z - b * .05)], .086, .089, GOLD) for x, z, a, b in ((.148, .198, 1, 1), (.148, -.198, 1, -1), (-.13, .198, -1, 1), (-.13, -.198, -1, -1))]; g.box(0, .086, 0, .14, .003, .06, GOLD, .001); return g
PRIZE = dict(bell=t_bell, dancer=t_dancer, lion=t_lion, astrolabe=t_astrolabe, egg=t_egg, meteor=t_meteor, anklets=t_anklets, peacock=t_peacock, veena=t_veena, pages=t_pages, diamond=t_diamond, ledger=t_ledger)
