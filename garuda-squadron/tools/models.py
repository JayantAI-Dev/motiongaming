"""Every aircraft, ship and machine in Garuda Squadron, built from curves and baked in Blender.
  pip install bpy ; python models.py out_dir [name ...]
Nose points to -z, y is up, metres. Each corner carries a paint slot and baked shade; the game picks the colours.
File: uint32 header length, JSON header, then per part: int16 position x3 + int8 normal x3 + uint8 slot + uint8 shade (padded), then uint16/uint32 index."""
import sys, json, math, struct, numpy as np, bpy
PRI, SEC, ACC, DARK, GLASS, GLOW, STEEL, HOLE = range(8)
class M:
    def __init__(s): s.v = []; s.f = []; s.s = []; s.n = 0
    def add(s, v, f, slot): v = np.asarray(v, float); s.v.append(v); s.f += [tuple(i + s.n for i in q) for q in f]; s.s += [slot] * len(f) if np.isscalar(slot) else list(slot); s.n += len(v); return s
    def join(s, o, mirror=False, at=(0, 0, 0), rot=None, k=1.):
        v = np.concatenate(o.v) * k; f = o.f
        if rot is not None: v = v @ np.asarray(rot).T
        v = v + np.asarray(at)
        if mirror: v = v * [-1, 1, 1]; f = [q[::-1] for q in f]
        return s.add(v, f, list(o.s))
    def both(s, o): s.join(o); s.join(o, True); return s
def rx(a): c, q = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -q], [0, q, c]])
def ry(a): c, q = math.cos(a), math.sin(a); return np.array([[c, 0, q], [0, 1, 0], [-q, 0, c]])
def rz(a): c, q = math.cos(a), math.sin(a); return np.array([[c, -q, 0], [q, c, 0], [0, 0, 1]])
def smooth(S, k):                         # more stations along a body, on a smooth curve through the given ones
    S = np.array(S, float); n = len(S); T = np.zeros_like(S)
    for i in range(n):
        a, b = max(i - 1, 0), min(i + 1, n - 1); d = S[b, 0] - S[a, 0]; T[i] = (S[b] - S[a]) / (d if abs(d) > 1e-9 else 1)
    out = []
    for i in range(n - 1):
        h = S[i + 1, 0] - S[i, 0]
        for j in range(k):
            t = j / k; a, b, c, d = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2; out.append(a * S[i] + b * h * T[i] + c * S[i + 1] + d * h * T[i + 1])
    out.append(S[-1]); return np.array(out)
def loft(S, slot=PRI, m=32, k=4, cap=(1, 1), cx=0., slots=None):
    """S rows: z, centre y, half width, height up, height down, squareness (2 = round)"""
    S = smooth(S, k) if k > 1 else np.array(S, float); V = []; a = np.arange(m) / m * 2 * np.pi
    for z, cy, w, hu, hd, e in S:
        c, s = np.cos(a), np.sin(a); x = np.sign(c) * np.abs(c) ** (2 / e) * max(w, .001); y = np.sign(s) * np.abs(s) ** (2 / e) * np.where(s > 0, max(hu, .001), max(hd, .001)); V.append(np.stack([x + cx, y + cy, np.full(m, z)], 1))
    F = []; sl = []
    for i in range(len(S) - 1):
        for j in range(m): F.append((i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m)); sl.append(slots(S[i][0], a[j]) if slots else slot)
    n = len(S)
    if cap[0]: F.append(tuple(range(m))); sl.append(sl[0])
    if cap[1]: F.append(tuple((n - 1) * m + j for j in range(m))[::-1]); sl.append(cap[1] if cap[1] != 1 else sl[-1])
    o = M(); o.add(np.concatenate(V), F, sl); return o
def wing(P, slot=PRI, k=9, cap=True, edge=None):
    """P rows: tip-wards stations (x, y, leading edge z, chord, thickness)"""
    t = (1 - np.cos(np.linspace(0, np.pi, k))) / 2; th = 2.6 * (.2969 * np.sqrt(t) - .126 * t - .3516 * t ** 2 + .2843 * t ** 3 - .1036 * t ** 4) * 1.9; V = []; P = np.array(P, float); d = np.diff(P[:, :2], axis=0); d = np.vstack([d[:1], d]); d /= np.linalg.norm(d, axis=1)[:, None]
    for (x, y, z, c, h), (dx, dy) in zip(P, d):
        up = np.stack([x - dy * th * h, y + dx * th * h, z + t * c], 1); dn = np.stack([x + dy * th * h, y - dx * th * h, z + t * c], 1)[1:-1][::-1]; V.append(np.vstack([up, dn]))
    m = len(V[0]); F = []; sl = []
    for i in range(len(P) - 1):
        for j in range(m): F.append((i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j)); sl.append(edge if edge is not None and (j < 1 or j >= m - 1) else slot)
    if cap: F.append(tuple((len(P) - 1) * m + j for j in range(m))); sl.append(slot); F.append(tuple(range(m))[::-1]); sl.append(slot)
    o = M(); o.add(np.concatenate(V), F, sl); return o
def fine(P, n): P = np.array(P, float); u = np.linspace(0, len(P) - 1, n); return np.stack([np.interp(u, range(len(P)), P[:, i]) for i in range(P.shape[1])], 1)
def cyl(a, b, r0, r1, slot=STEEL, m=20, cap=True, k=1):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; u = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); t = np.arange(m) / m * 2 * np.pi; V = []
    for i in range(k + 1): q = i / k; V.append(a + d * L * q + (np.cos(t)[:, None] * u + np.sin(t)[:, None] * w) * (r0 + (r1 - r0) * q))
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(k) for j in range(m)]
    if cap: F += [tuple(range(m))[::-1], tuple(k * m + j for j in range(m))]
    o = M(); o.add(np.concatenate(V), F, slot); return o
def box(c, s, slot=PRI, bev=.08, taper=(1, 1)):
    """a box with softened edges; taper shrinks the top in x and z"""
    x, y, z = np.array(s) / 2.; b = min(bev, x * .5, y * .5, z * .5); L = []
    for yy, i in ((-y, b), (-y + b, 0), (y - b, 0), (y, b)):
        t = (yy + y) / (2 * y); kx, kz = 1 + (taper[0] - 1) * t, 1 + (taper[1] - 1) * t; X, Z = x * kx - i, z * kz - i; L.append([(X - b, yy, -Z), (X, yy, -Z + b), (X, yy, Z - b), (X - b, yy, Z), (-X + b, yy, Z), (-X, yy, Z - b), (-X, yy, -Z + b), (-X + b, yy, -Z)])
    F = [(i * 8 + j, (i + 1) * 8 + j, (i + 1) * 8 + (j + 1) % 8, i * 8 + (j + 1) % 8) for i in range(3) for j in range(8)] + [tuple(range(8)), tuple(24 + j for j in range(8))[::-1]]
    o = M(); o.add(np.concatenate(L) + np.array(c), F, slot); return o
def ball(c, r, slot=PRI, m=20, sq=(1, 1, 1)): S = [(-math.cos(t) * r * sq[2], 0, math.sin(t) * r * sq[0], math.sin(t) * r * sq[1], math.sin(t) * r * sq[1], 2) for t in np.linspace(.02, math.pi - .02, m // 2 + 1)]; o = loft(S, slot, m, 1); q = M(); q.join(o, at=c); return q
def ring(c, R, r, slot, m=48, k=10, axis='z', sq=1.):
    a = np.arange(m) / m * 2 * np.pi; b = np.arange(k) / k * 2 * np.pi; V = []
    for t in a: q = R + r * np.cos(b); V.append(np.stack([q * math.cos(t), q * math.sin(t), r * sq * np.sin(b)], 1))
    v = np.concatenate(V); F = [(i * k + j, ((i + 1) % m) * k + j, ((i + 1) % m) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(m) for j in range(k)]
    if axis == 'y': v = v[:, [0, 2, 1]] * [1, -1, 1]
    if axis == 'x': v = v[:, [2, 1, 0]] * [-1, 1, 1]
    o = M(); o.add(v + np.array(c), F, slot); return o
def nozzle(x, y, z, r, L=1.5):
    o = M(); o.join(cyl((x, y, z), (x, y, z + L * .45), r * 1.06, r * 1.0, DARK, 28, False)); o.join(cyl((x, y, z + L * .45), (x, y, z + L), r * .98, r * .74, STEEL, 28, False)); o.join(cyl((x, y, z + L), (x, y, z + L * .3), r * .69, r * .8, HOLE, 28, False)); o.join(cyl((x, y, z + L * .32), (x, y, z + L * .3), r * .8, r * .8, GLOW, 28)); o.join(ring((x, y, z + L), r * .715, .03, STEEL, 28, 6))
    for i in range(14): a = i / 14 * 2 * math.pi; c, s = math.cos(a), math.sin(a); o.join(cyl((x + c * r * .99, y + s * r * .99, z + L * .5), (x + c * r * .76, y + s * r * .76, z + L * .99), .035, .025, DARK, 5))
    return o
def missile(L=3.1, r=.13):
    o = loft([(-L / 2, 0, .01, .01, .01, 2), (-L / 2 + .18, 0, r * .75, r * .75, r * .75, 2), (-L / 2 + .45, 0, r, r, r, 2), (L / 2, 0, r, r, r, 2)], SEC, 14, 2, (1, DARK), slots=lambda z, a: DARK if z < -L / 2 + .3 else ACC if -L * .12 < z < -L * .06 else SEC)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4; R = rz(a); o.join(wing([(r * .8, 0, L * .27, .5, .02), (r + .3, 0, L * .4, .26, .012)], DARK, 5), rot=R); o.join(wing([(r * .8, 0, -L * .28, .3, .02), (r + .17, 0, -L * .2, .14, .012)], DARK, 5), rot=R)
    return o
def jet(p):
    """p: planform and body numbers. Returns body plus the parts that move."""
    L = p.get('len', 16.); w = p.get('fat', 1.); tw = p.get('engines', 2); h = L / 2; B = M(); ex = .72 * w if tw == 2 else 0; er = .62 if tw == 2 else .80
    nose = [(-h, -.16, .02, .02, .02, 2), (-h + .5, -.14, .17, .17, .15, 2), (-h + 1.6, -.06, .42, .40, .34, 2.1), (-h + 3.2, .04, .66 * w, .58, .52, 2.3), (-h + 5.0, .06, .86 * w, .64, .62, 2.6), (-h + 7.2, .02, 1.28 * w, .66, .66, 2.9), (h - 5.2, 0, 1.52 * w, .64, .66, 3.0), (h - 2.6, 0, (1.48 if tw == 2 else 1.05) * w, .58, .62, 2.8), (h - 1.2, 0, (1.36 if tw == 2 else .86) * w, .52, .58, 2.6)]
    B.join(loft(nose, PRI, 40, 5, (1, DARK), slots=lambda z, a: DARK if z < -h + .95 else PRI))
    B.join(cyl((0, -.16, -h - .9), (0, -.16, -h + .1), .012, .035, STEEL, 8))
    if p.get('canopy', 1):
        c0 = -h + 2.35; B.join(loft([(c0, .30, .03, .02, .1, 2), (c0 + .55, .42, .30, .26, .2, 2), (c0 + 1.35, .52, .43, .47, .2, 2), (c0 + 2.2, .56, .44, .48, .2, 2), (c0 + 3.1, .56, .36, .32, .2, 2), (c0 + 4.1, .54, .10, .08, .1, 2)], GLASS, 28, 5)); B.join(ring((0, .50, c0 + 1.06), .455, .035, DARK, 28, 6)); B.join(loft([(c0 + 2.7, .60, .20, .34, .2, 2), (c0 + 4.2, .56, .30, .20, .2, 2.2), (c0 + 6.6, .50, .20, .16, .2, 2.2), (h - 2.6, .42, .06, .06, .1, 2)], PRI, 20, 4))
    else: B.join(loft([(-h + 2., .2, .05, .05, .1, 2), (-h + 3.2, .42, .34, .26, .2, 2.2), (-h + 5.5, .5, .36, .26, .2, 2.2), (h - 3., .4, .1, .1, .1, 2)], DARK, 24, 5)); B.join(ball((0, -.02, -h + .9), .27, GLOW, 16, (1.35, .5, 1.2)))
    # intakes: open ducts under the shoulders
    I = M(); ix, iz = p.get('intake', (1.06, -h + 5.4)); S = [(iz, -.18, .40, .42, .46, 4.5), (iz + .5, -.18, .43, .45, .49, 4.5), (iz + 2.4, -.14, .48, .46, .50, 4), (iz + 5.2, -.06, .42, .40, .46, 3.2), (h - 2.2, 0, .3, .3, .4, 2.6)]; I.join(loft(S, PRI, 28, 4, (0, 1), ix * w)); I.join(loft([(iz + .001, -.18, .36, .38, .42, 4.5), (iz + 1.6, -.14, .30, .30, .32, 3)], HOLE, 28, 2, (0, HOLE), ix * w)); q = I.f; I2 = ring((ix * w, -.2, iz), .40, .035, ACC, 28, 6); I2.v[0] = (I2.v[0] - [ix * w, -.2, iz]) * [1, 1.09, 1] + [ix * w, -.2, iz]; I.join(I2); B.both(I)
    lx = p['wing'][0]; Lx = [(ix * w + .30, .06, p.get('lerx', -h + 4.4), lx[2] + lx[3] * .5 - p.get('lerx', -h + 4.4), .05), (lx[0] + .25, .06, lx[2] + .2, lx[3] * .5, .05)]
    if p.get('lerx') is not None: Lx.insert(0, (.5, .08, p['lerx'] - .9, 5., .06)); B.both(wing(Lx, PRI, 9, edge=ACC))
    W = fine(p['wing'], 14); B.both(wing(W, PRI, 13, edge=ACC)); tip = p['wing'][-1]
    if p.get('rails', 1): R = M(); R.join(cyl((tip[0], tip[1], tip[2] - .7), (tip[0], tip[1], tip[2] + tip[3] + .15), .07, .07, DARK, 10)); R.join(missile(2.9, .11), at=(tip[0] + .16, tip[1], tip[2] + .1)); B.both(R)
    for x, z in p.get('pylons', []): Y = M(); Y.join(box((x, -.30, z), (.10, .42, 1.7), DARK, .03, (1, 1.25))); Y.join(missile(), at=(x, -.60, z)); B.both(Y)
    parts = {}
    for i, (hx, hz, hy, P) in enumerate(p.get('fins', [])):       # upright fins, with a rudder that turns
        F = fine(P, 8); n = wing(F, PRI, 11, edge=ACC); B.both(n) if hx > .1 else B.join(n)
    for nm, piv, P in p.get('move', []):
        for sd, s in ((1, 'R'), (-1, 'L')): o = M(); o.join(wing(fine(P, 6), PRI, 9, edge=ACC if nm == 'can' else None), sd < 0, at=(-piv[0] if 0 else 0, 0, 0)); parts[nm + s] = (o, [piv[0] * sd, piv[1], piv[2]])
    for sx in ([ex, -ex] if tw == 2 else [0]): B.join(nozzle(sx, -.02, h - 1.35, er, 1.6))
    if tw == 2: B.join(loft([(h - 3., .02, .3, .4, .4, 2.5), (h - .4, 0, .16, .16, .2, 2.5), (h + .3, 0, .05, .06, .06, 2)], PRI, 16, 3))
    B.join(box((.62 * w, .42, -h + 4.6), (.08, .10, 1.1), DARK, .02)); B.join(cyl((.62 * w, .44, -h + 3.9), (.62 * w, .44, -h + 4.4), .035, .035, HOLE, 8)); B.join(wing([(0, .6, 1., .55, .02), (0, 1.0, 1.25, .28, .015)], DARK, 5)); B.join(wing([(0, -.6, -2, .55, .02), (0, -.95, -1.75, .28, .015)], DARK, 5))
    eng = [[ex, -.02, h + .2], [-ex, -.02, h + .2]] if tw == 2 else [[0, -.02, h + .2]]
    return dict(parts={'body': (B, [0, 0, 0]), **parts}, meta=dict(engines=eng, er=er * .72, tip=[tip[0], tip[1], tip[2] + tip[3] * .8], len=L))
JETS = {
 'garuda': dict(len=16.5, wing=[(1.3, .02, -2.2, 8.2, .16), (3.0, .0, -.1, 5.9, .12), (6.3, -.10, 3.9, 1.7, .05)], lerx=-4.6, rails=1, pylons=[(2.7, 1.9), (4.1, 3.2)], fins=[(1.25, 0, 0, [(1.15, .35, 3.0, 3.6, .09), (1.75, 2.0, 4.9, 2.2, .06), (2.05, 2.9, 6.0, 1.25, .04)])], move=[('can', (1.35, .28, -3.1), [(1.1, .28, -4.1, 2.1, .07), (3.1, .42, -2.7, .7, .03)]), ('ail', (3.6, -.05, 5.55), [(1.9, .0, 5.62, .75, .055), (5.6, -.08, 5.35, .55, .035)])]),
 'baaz': dict(len=17.2, wing=[(1.3, .05, 1.2, 4.6, .15), (3.2, .10, .4, 3.4, .11), (6.6, .24, -1.7, 1.7, .05)], lerx=-3.9, rails=1, pylons=[(2.6, 2.4), (3.9, 1.8)], fins=[(1.25, 0, 0, [(1.1, .35, 3.6, 3.4, .09), (1.9, 1.9, 5.3, 2.1, .06), (2.4, 2.8, 6.3, 1.2, .04)])], move=[('can', (1.35, .28, -3.3), [(1.1, .28, -4.5, 2.4, .07), (3.4, .36, -2.6, .9, .03)]), ('ail', (3.6, .1, 4.4), [(1.6, .06, 5.85, .7, .05), (4.0, .14, 3.5, .6, .04)])]),
 'dhruv': dict(len=17.8, fat=1.12, wing=[(1.4, .0, -4.2, 11.4, .17), (3.4, -.02, .3, 7.0, .12), (5.4, -.06, 3.4, 4.2, .07), (6.9, .10, 6.0, 1.5, .04)], rails=0, pylons=[(2.7, 2.8), (3.9, 3.8)], fins=[(1.7, 0, 0, [(1.9, .25, 3.8, 3.8, .09), (3.0, 1.8, 6.0, 2.0, .06), (3.5, 2.5, 7.0, 1.2, .04)])], move=[('ail', (3.8, .0, 7.2), [(2.0, .0, 7.2, .8, .05), (6.2, .0, 7.1, .55, .035)])]),
 'cobra': dict(len=18.2, fat=1.05, wing=[(1.4, .05, .8, 6.4, .16), (3.4, .0, 2.6, 4.2, .11), (6.2, -.35, 6.4, 1.3, .05)], lerx=-6.4, intake=(1.10, -2.4), rails=1, pylons=[(2.7, 3.6), (4.0, 4.6)], fins=[(1.2, 0, 0, [(1.3, .3, 4.0, 3.6, .09), (2.7, 1.9, 6.6, 1.9, .06), (3.3, 2.6, 7.9, .9, .04)])], move=[('ail', (3.6, .0, 6.9), [(1.8, .0, 7.0, .8, .05), (5.0, -.15, 6.9, .6, .035)])]),
 'viper': dict(len=14., fat=.9, engines=1, canopy=0, wing=[(1.1, .0, -.8, 6.2, .14), (2.6, -.2, 2.0, 3.8, .10), (5.0, -.75, 6.2, 1.0, .04)], lerx=-4.9, intake=(.86, -2.2), rails=0, pylons=[(2.0, 2.6)], fins=[(.8, 0, 0, [(.75, .3, 2.6, 3.2, .08), (1.9, 1.6, 5.2, 1.6, .05), (2.3, 2.1, 6.3, .7, .03)])], move=[('ail', (2.8, -.2, 5.6), [(1.5, -.05, 5.4, .7, .045), (4.0, -.48, 5.9, .5, .03)])]),
}
def drone():                              # the small one: a hard-edged paper dart with one red eye
    o = M(); o.join(loft([(-4, 0, .05, .04, .04, 2), (-3.2, 0, .42, .26, .22, 2.4), (-1, .05, .95, .46, .36, 2.6), (1.8, .05, .9, .42, .36, 2.6), (3.4, .0, .5, .34, .32, 2.4)], PRI, 28, 4, (1, DARK))); o.join(ball((0, .08, -3.35), .42, GLOW, 16, (1.15, .6, 1)))
    o.both(wing(fine([(.7, .05, -1.6, 4.6, .10), (2.4, .12, .8, 2.6, .07), (4.6, .55, 3.0, .9, .03)], 8), PRI, 9, edge=ACC)); o.both(wing([(.45, .3, 1.6, 1.8, .07), (1.3, 1.5, 3.1, .8, .03)], PRI, 7, edge=ACC)); o.join(nozzle(0, 0, 2.7, .44, 1.0)); o.both(cyl((1.1, -.12, -1.9), (1.1, -.12, .3), .07, .10, DARK, 8)); o.both(ball((1.6, .16, 1.0), .16, GLOW, 10, (1, .4, 2.5)))
    return dict(parts={'body': (o, [0, 0, 0])}, meta=dict(engines=[[0, 0, 3.8]], er=.34, tip=[4.6, .55, 3.6], len=8))
def hauler():                             # four-engined freighter: Annapurna when it is ours, a bomber when it is not
    o = M(); o.join(loft([(-19, -.6, .1, .1, .1, 2), (-18, -.5, 1.2, 1.0, .9, 2.1), (-15.5, -.1, 2.2, 2.1, 1.8, 2.3), (-11, .1, 2.6, 2.5, 2.4, 2.4), (6, .1, 2.6, 2.5, 2.4, 2.4), (13, .8, 1.7, 1.9, 1.6, 2.2), (19, 1.7, .4, .8, .5, 2)], PRI, 44, 4)); o.join(loft([(-17.2, .30, .5, .1, .1, 2), (-16.4, .7, 1.1, .62, .2, 2.6), (-15.2, 1.2, 1.35, .75, .2, 2.6), (-13.8, 1.7, 1.0, .5, .2, 2.4)], GLASS, 28, 4))
    W = fine([(1.5, 2.2, -5.5, 8.5, .55), (8, 2.4, -3.0, 6.0, .38), (18.5, 2.9, 1.8, 2.6, .14)], 16); o.both(wing(W, PRI, 13, edge=ACC)); o.join(loft([(-6, 2.1, 1.5, .8, .5, 2.4), (-1, 2.3, 2., .9, .5, 2.6), (5, 2.1, 1.2, .6, .5, 2.4)], PRI, 24, 3))
    for x, z in ((6.2, -5.2), (11.4, -3.0)):
        E = M(); E.join(loft([(z, 1.2, .78, .78, .78, 2), (z + .5, 1.2, .95, .95, .95, 2), (z + 2.6, 1.25, .92, .92, .92, 2), (z + 4.4, 1.3, .58, .58, .58, 2)], SEC, 28, 3, (0, 0))); E.join(cyl((x * 0, 1.2, z + .1), (0, 1.2, z + .5), .74, .74, HOLE, 28)); E.join(cyl((0, 1.2, z - .25), (0, 1.2, z + .3), .05, .26, STEEL, 16)); E.join(ring((0, 1.2, z), .80, .06, STEEL, 28, 6)); E.join(cyl((0, 1.3, z + 4.2), (0, 1.3, z + 4.5), .5, .46, GLOW, 20)); E.join(box((0, 2.1, z + 2.6), (.24, 1.2, 3.2), SEC, .05))
        for a in range(16): E.join(box((0, .48, 0), (.10, .5, .06), STEEL, .01), rot=rz(a * math.pi / 8), at=(0, 1.2, z + .3))
        q = M(); q.join(E, at=(x, 0, 0)); o.both(q)
    o.join(wing(fine([(0, 1.8, 10.5, 7.5, .32), (0, 8.2, 16.2, 3.6, .16)], 8), PRI, 11, edge=ACC)); o.both(wing(fine([(.1, 8.1, 15.6, 4.4, .20), (6.5, 8.4, 18.4, 1.9, .08)], 8), PRI, 11, edge=ACC)); o.both(loft([(-4, -1.9, .5, .6, .5, 2.6), (-1, -1.9, .85, .8, .7, 2.8), (3, -1.9, .8, .7, .6, 2.8), (6, -1.8, .3, .4, .3, 2.4)], SEC, 20, 3, cx=2.3))
    return dict(parts={'body': (o, [0, 0, 0])}, meta=dict(engines=[[6.2, 1.3, -.6], [-6.2, 1.3, -.6], [11.4, 1.3, 1.6], [-11.4, 1.3, 1.6]], er=.4, tip=[18.5, 2.9, 4], len=38))
def bomber():                             # Sarpa's flying wing
    o = M(); o.join(loft([(-9, 0, .3, .15, .15, 2), (-7.5, .1, 1.6, .7, .6, 2.2), (-3, .3, 3.2, 1.7, 1.3, 2.3), (3, .3, 3.0, 1.6, 1.3, 2.4), (8, .1, 1.6, .6, .6, 2.4)], PRI, 40, 4)); o.both(wing(fine([(1.0, .1, -6.5, 14, .9), (6, .1, -1.6, 8.4, .5), (17, .5, 7.5, 3.0, .12)], 18), PRI, 13, edge=ACC)); o.join(ball((0, .42, -7.8), .95, GLOW, 18, (1.7, .5, 1)))
    for x in (2.4, 4.8): E = M(); E.join(loft([(-2.8, .9, .7, .42, .5, 3), (0, 1.0, .85, .55, .6, 3), (5, .7, .7, .35, .5, 3)], SEC, 24, 3, (HOLE, HOLE), cx=x)); E.join(box((x, .8, 5.05), (1.1, .5, .1), GLOW, .02)); E.join(box((x, .95, -2.8), (1.2, .7, .1), HOLE, .02)); o.both(E)
    o.both(wing([(8.2, .3, 4.2, 4.2, .16), (9.0, 2.9, 7.2, 1.7, .06)], PRI, 9, edge=ACC)); o.join(box((0, -1.1, 0), (2.2, .5, 7), DARK, .1)); o.join(ball((0, 1.95, 1.2), .75, DARK, 18)); T = cyl((0, 0, 0), (0, 0, -2.2), .11, .09, STEEL, 10); o.both(M().join(T, at=(.28, 2.1, .8)))
    return dict(parts={'body': (o, [0, 0, 0])}, meta=dict(engines=[[x * s, .8, 5.4] for x in (2.4, 4.8) for s in (1, -1)], er=.35, tip=[17, .5, 10], len=18))
def harvester():                          # the cloud thief: an airship that drinks clouds through a ring
    o = M(); o.join(loft([(-24, 5, .3, .3, .3, 2), (-22, 5, 3.4, 3.4, 3.2, 2), (-15, 5, 6.6, 6.6, 6.2, 2), (-4, 5, 7.8, 7.8, 7.4, 2), (8, 5, 6.8, 6.8, 6.4, 2), (18, 5, 3.6, 3.6, 3.4, 2), (24, 5, .5, .5, .5, 2)], PRI, 48, 5, slots=lambda z, a: ACC if (-13.8 < z < -12.6 or 5. < z < 6.2) else SEC if int(a / (2 * math.pi) * 16) % 4 == 0 else PRI))
    for i in range(4): o.join(wing(fine([(2.4, 0, 12.5, 9, .3), (8.4, 0, 18.5, 5, .12)], 6), SEC, 9, edge=ACC), rot=rz(i * math.pi / 2 + math.pi / 4), at=(0, 5, 0))
    o.join(loft([(-11, -3.8, .8, .8, .6, 3), (-8, -3.8, 1.8, 1.2, 1.2, 3.2), (6, -3.8, 1.8, 1.2, 1.2, 3.2), (9, -3.6, .7, .8, .6, 3)], DARK, 28, 4)); o.join(ring((0, -10.5, -1), 6.2, .85, STEEL, 56, 14, 'y')); o.join(ring((0, -10.5, -1), 5.45, .28, GLOW, 56, 8, 'y', 1.6))
    for i in range(6): a = i / 6 * 2 * math.pi; o.join(cyl((math.cos(a) * 1.4, -4.6, -1 + math.sin(a) * 4), (math.cos(a) * 6.2, -10.2, -1 + math.sin(a) * 6.2), .16, .16, STEEL, 8)); o.join(box((math.cos(a) * 6.9, -10.5, -1 + math.sin(a) * 6.9), (1.4, 1.7, 1.4), DARK, .2))
    P = M(); P.join(cyl((0, 0, -1.6), (0, 0, 1.8), .8, .5, SEC, 20)); P.join(ring((0, 0, -.6), 1.7, .22, DARK, 32, 8)); P.join(cyl((0, 0, 1.75), (0, 0, 1.95), .42, .40, GLOW, 16)); q = M(); q.join(P, at=(5.8, -2.6, 3)); q.join(cyl((1.2, -3.4, 3), (5, -2.8, 3), .2, .16, STEEL, 8)); o.both(q); o.join(ball((0, -3.9, -10.6), .55, GLOW, 14))
    return dict(parts={'body': (o, [0, 0, 0])}, meta=dict(engines=[[5.8, -2.6, 5], [-5.8, -2.6, 5]], er=.4, tip=[8, 5, 20], len=48))
def turret():                             # a gun that turns; the head is its own part
    b = M(); b.join(cyl((0, 0, 0), (0, 1.0, 0), 3.0, 2.6, DARK, 28)); b.join(cyl((0, 1.0, 0), (0, 1.5, 0), 2.2, 2.0, STEEL, 28)); h = M(); h.join(box((0, 2.7, .3), (3.2, 2.2, 4.2), PRI, .35, (.72, .7))); h.join(ball((0, 2.7, -1.7), .5, GLOW, 14, (1.6, .7, 1)))
    for s in (1, -1):
        for y in (2.35, 3.0): h.join(cyl((s * 1.75, y, -.4), (s * 1.75, y, -4.6), .19, .15, STEEL, 12)); h.join(cyl((s * 1.75, y, -4.5), (s * 1.75, y, -5.2), .24, .24, DARK, 12))
        h.join(box((s * 1.75, 2.7, .6), (.9, 1.7, 2.6), SEC, .2))
    h.join(cyl((0, 3.7, 1.), (0, 5.2, 1.2), .07, .04, DARK, 6)); return dict(parts={'body': (b, [0, 0, 0]), 'head': (h, [0, 2.7, 0])}, meta=dict(engines=[], er=0, tip=[0, 0, 0], len=8))
def hood():                               # one head of Kaliya: a cobra hood on a neck of rings
    b = M(); h = M()
    for i in range(9): t = i / 8; b.join(cyl((0, i * 1.35, -2.2 * t * t + 1.2 * t), (0, i * 1.35 + 1.15, -2.2 * t * t + 1.2 * t), 2.2 - .7 * t, 2.05 - .7 * t, SEC if i % 2 else PRI, 22)); b.join(cyl((0, i * 1.35 + 1.05, -2.2 * t * t + 1.2 * t), (0, i * 1.35 + 1.4, -2.2 * t * t + 1.2 * t), 1.6 - .5 * t, 1.6 - .5 * t, DARK, 18))
    y = 12.6; h.join(loft([(-6.4, y + .2, .3, .2, .2, 2.2), (-5.6, y + .3, 1.2, .7, .6, 2.4), (-3.4, y + .5, 2.0, 1.2, .9, 2.4), (-.8, y + .3, 1.9, 1.4, 1.2, 2.3), (1.6, y - .2, 1.2, 1.2, 1.2, 2.2)], PRI, 32, 4)); h.join(loft([(-5.9, y - .7, .5, .15, .3, 2.4), (-3.6, y - .8, 1.5, .2, .5, 2.6), (-1, y - .6, 1.2, .3, .6, 2.4)], SEC, 24, 3))
    H = M(); H.join(wing(fine([(.5, y + 1.6, -1.2, 1.2, .5), (3.4, y + .6, -1.0, 1.3, .55), (4.6, y - 2.4, -.8, 1.3, .5), (3.2, y - 5.8, -.4, 1.2, .4), (1.2, y - 7.8, .0, 1., .3)], 18), PRI, 9, edge=ACC)); H.join(ball((2.5, y - 2.2, -1.35), .8, ACC, 16, (1, 1.5, .4))); H.join(ball((1.55, y + 1.1, -4.1), .62, GLOW, 14, (.7, .7, 1.5))); H.join(cyl((.8, y - .7, -5.3), (.8, y - 2.0, -5.0), .16, .03, STEEL, 8)); H.join(loft([(-.5, y - 2.4, 1.9, 2.9, 4.6, 2.2), (.2, y - 2.5, 1.6, 2.7, 4.2, 2.2)], SEC, 24, 2, cx=.9)); h.both(H); h.join(cyl((0, y - .5, -3), (0, y - .5, -6.9), .34, .30, DARK, 16)); h.join(cyl((0, y - .5, -6.85), (0, y - .5, -6.95), .24, .24, GLOW, 14))
    return dict(parts={'body': (b, [0, 0, 0]), 'head': (h, [0, 11.5, -1])}, meta=dict(engines=[], er=0, tip=[0, 0, 0], len=14))
def ship():                               # Kaliya's hull
    o = M(); L = 62; S = [(-L, 4, .3, 3.0, 4, 2), (-L + 8, 3.2, 4.0, 3.2, 5.5, 2.1), (-L + 24, 2.6, 8.4, 2.6, 6, 2.8), (-16, 2.2, 11, 2.2, 6, 3.6), (30, 2.2, 11, 2.2, 6, 3.8), (L - 6, 2.5, 9.4, 2.5, 6, 3.4), (L, 2.7, 8.4, 2.6, 5.6, 3.2)]
    o.join(loft(S, PRI, 44, 5, slots=lambda z, a: SEC if math.sin(a) < -.1 else PRI)); o.join(box((0, 4.9, 4), (15, 1.0, 84), DARK, .3))
    for z, w, h, l in ((8, 10, 5, 22), (6, 8, 4, 15), (5, 6, 3.4, 9)): y = 5.2 + {10: 0, 8: 5, 6: 9}[w]; o.join(box((0, y + h / 2, z), (w, h, l), PRI if w != 8 else SEC, .4, (.9, .93))); o.join(box((0, y + h * .72, z - l / 2 * .96), (w * .84, .8, .4), GLOW if w == 6 else GLASS, .1))
    o.join(cyl((0, 17, 6), (0, 28, 8), .5, .2, STEEL, 10)); o.join(ring((0, 22, 7), 2.4, .2, ACC, 28, 6, 'y')); o.join(box((0, 25, 7.2), (6, .4, .5), DARK, .05)); o.both(cyl((2.6, 13, 13), (2.6, 18.5, 15), 1.3, 1.2, DARK, 18)); 
    for z in range(-40, 50, 6): o.both(box((8.6 if -20 < z < 44 else 6.6 if z > -34 else 4.6, 5.4, z), (.2, 1.2, 4.6), STEEL, .04))
    for z in (-26, 30, 42): o.both(box((5.4, 5.9, z), (2.6, 1.4, 5), SEC, .2)); o.both(box((5.4, 6.7, z), (2.0, .3, 4.2), HOLE, .05))
    core = M(); core.join(cyl((0, 5, 24), (0, 8, 24), 4.4, 3.8, STEEL, 32)); core.join(ball((0, 8.2, 24), 3.1, GLOW, 24)); 
    for i in range(6): a = i * math.pi / 3; core.join(box((0, 0, 3.7), (1.2, 5, .7), DARK, .15, (.5, 1)), rot=ry(a), at=(0, 8.4, 24))
    return dict(parts={'body': (o, [0, 0, 0]), 'core': (core, [0, 8, 24])}, meta=dict(engines=[], er=0, tip=[0, 0, 0], len=124, heads=[[0, 5, -46], [0, 5, -28], [0, 5, -14], [0, 5, 36], [0, 5, 52]]))
def snake(kind):                          # Ajgar: head, ring segments, tail
    o = M()
    if kind == 'head':
        o.join(loft([(-17, -.6, .8, .5, .5, 2.4), (-15, 0, 3.4, 1.8, 1.5, 2.5), (-9, .6, 6.2, 3.4, 2.4, 2.4), (-3, .6, 6.6, 4.4, 3.4, 2.3), (4, .2, 5.0, 4.6, 4.4, 2.2), (9, 0, 4.2, 4.2, 4.2, 2)], PRI, 44, 5)); o.join(loft([(-15.5, -2.0, 1.4, .4, .7, 2.4), (-9, -2.6, 5.0, .6, 1.2, 2.6), (0, -2.6, 4.2, .8, 1.6, 2.4)], SEC, 32, 4))
        H = M(); H.join(ball((4.7, 2.5, -9.6), 1.75, GLOW, 20, (.7, .7, 1.6))); H.join(wing(fine([(3.6, 2.6, -7, 11, 1.), (8.8, 4.6, 1, 7.5, .5), (11.5, 7.4, 8, 3, .15)], 10), PRI, 11, edge=ACC)); H.join(cyl((2.2, -2.4, -14.2), (2.4, -5.8, -13), .5, .06, STEEL, 12)); H.join(cyl((2.5, 4, 0), (4.4, 8.5, 7), .8, .1, ACC, 12)); o.both(H); o.join(ring((0, 0, 9), 3.9, .5, DARK, 40, 10))
    elif kind == 'seg':
        o.join(loft([(-6, 0, 3.4, 3.4, 3.4, 2), (-4.8, 0, 4.4, 4.4, 4.4, 2.2), (0, 0, 4.7, 4.9, 4.5, 2.3), (4.4, 0, 4.1, 4.1, 4.1, 2.1), (6, 0, 3.2, 3.2, 3.2, 2)], PRI, 40, 4, (DARK, DARK), slots=lambda z, a: SEC if math.sin(a) < -.5 else PRI)); o.join(ring((0, 0, -.2), 4.72, .42, GLOW, 48, 8, 'z', 1.5)); o.join(ring((0, 0, -1.4), 4.75, .35, DARK, 48, 8)); o.join(ring((0, 0, 1.0), 4.7, .35, DARK, 48, 8)); o.join(wing([(0, 4.2, -3, 6.5, .5), (0, 8.4, 2.6, 2.4, .12)], ACC, 9)); o.both(wing(fine([(4, 0, -3, 6.4, .5), (8.4, -.8, 1.8, 2.6, .12)], 6), SEC, 9, edge=ACC)); o.join(cyl((0, 0, 5.8), (0, 0, 7.6), 2.4, 2.2, STEEL, 24))
    else:
        o.join(loft([(-6, 0, 3.4, 3.4, 3.4, 2), (-3, 0, 3.8, 3.8, 3.8, 2), (6, 0, 2.2, 2.2, 2.2, 2), (13, 0, 1.1, 1.1, 1.1, 2)], PRI, 36, 4, (DARK, DARK))); o.join(cyl((0, 0, 12.8), (0, 0, 13.4), .95, .9, GLOW, 20))
        for i in range(4): o.join(wing(fine([(1.6, 0, 4, 8, .4), (8, 0, 11.5, 3.6, .1)], 6), PRI, 9, edge=ACC), rot=rz(i * math.pi / 2 + math.pi / 4))
    return dict(parts={'body': (o, [0, 0, 0])}, meta=dict(engines=[[0, 0, 14]] if kind == 'tail' else [], er=1., tip=[0, 0, 0], len=14))
def takshak():                            # the flying fortress: half manta, half temple of guns. 210 m from tip to tip
    o = M(); o.join(loft([(-62, 0, 2, 1, 1, 2), (-56, 0, 9, 3.4, 2.6, 2.3), (-40, 1, 18, 7, 5, 2.4), (-14, 2, 25, 10, 8, 2.5), (18, 2, 23, 9.4, 8, 2.6), (46, 1, 13, 5.4, 5, 2.5), (60, 0, 6, 2.6, 2.6, 2.4)], PRI, 56, 5))
    o.both(wing(fine([(10, 1, -46, 98, 6.5), (36, 0, -14, 62, 4.2), (68, -4, 16, 38, 2.4), (104, -14, 50, 12, .6)], 26), PRI, 15, edge=ACC)); o.both(wing(fine([(16, 7, 14, 30, 1.6), (24, 22, 36, 14, .7), (26, 27, 45, 7, .3)], 8), SEC, 11, edge=ACC))
    for z, w, h, l, y in ((-8, 22, 5, 40, 11), (-4, 16, 5, 28, 15.4), (0, 10, 5, 16, 19.6)): o.join(box((0, y, z), (w, h, l), [PRI, SEC, PRI][int((y - 11) / 4)], .8, (.86, .88))); o.join(box((0, y + 1, z - l * .455), (w * .7, 1.0, .8), GLOW if y > 12 else GLASS, .1))
    o.join(cyl((0, 22, 3), (0, 35, 6), .9, .25, STEEL, 12)); o.join(ring((0, 28, 4.5), 4, .3, GLOW, 36, 8, 'y'))
    for i, (x, z, y) in enumerate(((14, -40, 2.4), (20, -26, 4.2), (30, 8, 5.5), (44, 14, 4.2), (56, 26, 3))): o.both(box((x, y + 1.0, z), (5, 2.2, 7), SEC, .5, (.8, .8))); o.both(box((x, y + 2.3, z), (3, .5, 5), DARK, .1))
    for x in (12, 26): o.both(loft([(-30 + x * .8, -5, 2.4, 2, 2, 3), (0, -5.6, 3.4, 2.8, 2.6, 3), (34, -4.4, 2.2, 2, 2, 3)], DARK, 24, 4, cx=x))
    o.both(ball((7.4, 2.0, -55.5), 2.0, GLOW, 20, (1, .5, 1.8)))
    for sx in range(-3, 4):
        if sx: o.join(cyl((sx * 2.2, -1.6, -57.5 + abs(sx) * 1.7), (sx * 2.3, -6.4, -56 + abs(sx) * 1.7), .8, .1, STEEL, 10))
    e = M(); e.join(loft([(-13, 0, 4.4, 4.2, 4.2, 2.2), (-11, 0, 5.4, 5.2, 5.2, 2.2), (0, 0, 5.8, 5.6, 5.6, 2.2), (10, 0, 4.4, 4.2, 4.2, 2.1)], SEC, 40, 4, (0, 0))); e.join(ring((0, 0, -13), 4.3, .35, ACC, 40, 8)); e.join(cyl((0, 0, -12.6), (0, 0, -11), 4.2, 4.2, HOLE, 36)); e.join(cyl((0, 0, -13.4), (0, 0, -10.8), .2, 1.5, STEEL, 20)); e.join(cyl((0, 0, 9.4), (0, 0, 13.4), 4.2, 3.4, STEEL, 40, False)); e.join(cyl((0, 0, 13.4), (0, 0, 10.4), 3.2, 3.5, HOLE, 40, False)); e.join(cyl((0, 0, 10.5), (0, 0, 10.4), 3.5, 3.5, GLOW, 36)); e.join(ring((0, 0, 2), 5.85, .5, GLOW, 48, 8))
    for a in range(12): e.join(box((0, 3.0, 0), (.5, 2.7, .3), STEEL, .05), rot=rz(a * math.pi / 6), at=(0, 0, -12))
    c = M(); c.join(cyl((0, -6.5, -10), (0, -10, -10), 9, 7.5, STEEL, 40)); c.join(ball((0, -10.4, -10), 6., GLOW, 32, (1, .8, 1)))
    for i in range(8): c.join(box((0, 0, 7.4), (2.2, 6.5, 1.2), DARK, .25, (1, 1)), rot=ry(i * math.pi / 4), at=(0, -10.5, -10))
    return dict(parts={'body': (o, [0, 0, 0]), 'core': (c, [0, -10, -10]), 'engine': (e, [0, 0, 0])}, meta=dict(engines=[], er=3.2, tip=[104, -14, 60], len=122, eng=[[38, -7, 34], [-38, -7, 34], [62, -8, 42], [-62, -8, 42]], guns=[[0, 22.2, 0], [30, 7.8, 8], [-30, 7.8, 8], [0, 9.5, -36], [56, 5.4, 26], [-56, 5.4, 26]]))
def buoy():
    o = M(); o.join(cyl((0, -2, 0), (0, 2.2, 0), 5.4, 5.0, PRI, 28)); o.join(ring((0, 1.4, 0), 5.2, .6, ACC, 40, 10, 'y')); o.join(cyl((0, 2, 0), (0, 14, 0), 1.2, .6, SEC, 14))
    for i in range(3): a = i * 2 * math.pi / 3; o.join(cyl((math.cos(a) * 4, 2, math.sin(a) * 4), (0, 10, 0), .22, .18, STEEL, 8))
    h = M(); h.join(loft([(-1.6, 0, 5.2, 2.8, 2.8, 2.2), (-.6, 0, 4.0, 2.2, 2.2, 2.2), (.4, 0, 1.0, .8, .8, 2)], PRI, 36, 3, (0, 1)), at=(0, 16, 0)); h.join(loft([(-1.5, 0, 5.0, 2.6, 2.6, 2.2), (-.5, 0, 3.7, 1.9, 1.9, 2.2)], DARK, 36, 2, (0, DARK)), at=(0, 16, 0)); h.join(cyl((0, 16, -.5), (0, 16, -3.2), .12, .12, STEEL, 8)); h.join(ball((0, 16, -3.3), .5, GLOW, 14)); h.join(cyl((0, 14, 0), (0, 15.6, .2), .5, .5, DARK, 12)); return dict(parts={'body': (o, [0, 0, 0]), 'head': (h, [0, 16, 0])}, meta=dict(engines=[], er=0, tip=[0, 0, 0], len=12))
def one(o): return dict(parts={'body': (o, [0, 0, 0])}, meta=dict(engines=[], er=0, tip=[0, 0, 0], len=4))
def gate():                               # a holding ring kept up by four small thrusters
    o = M(); o.join(ring((0, 0, 0), 24, 1.0, PRI, 72, 12, 'z', 1.7)); o.join(ring((0, 0, 0), 22.7, .34, GLOW, 72, 8, 'z', 2.4))
    for i in range(8): o.join(box((0, 24.4, 0), (4.2, 1.9, 4.4), SEC if i % 2 else ACC, .3, (.7, .8)), rot=rz(i * math.pi / 4))
    return one(o)
MODELS = {**{k: (lambda p=p: jet(p)) for k, p in JETS.items()}, 'drone': drone, 'hauler': hauler, 'bomber': bomber, 'harvester': harvester, 'turret': turret, 'hood': hood, 'ship': ship, 'snakehead': lambda: snake('head'), 'snakeseg': lambda: snake('seg'), 'snaketail': lambda: snake('tail'), 'takshak': takshak, 'buoy': buoy, 'missile': lambda: one(missile(3.4, .16)), 'gate': gate}
def outward(v, F):
    """Every closed shell must face outward: flip the ones whose signed volume is negative."""
    par = list(range(len(v)))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    key = {}; same = [key.setdefault(tuple(np.round(p, 5)), i) for i, p in enumerate(v)]
    for f in F:
        for q in f[1:]: par[find(same[q])] = find(same[f[0]])
    vol = {}; E = {}
    for f in F:
        r = find(same[f[0]]); vol[r] = vol.get(r, 0) + sum(float(np.dot(v[f[0]], np.cross(v[f[i]], v[f[i + 1]]))) for i in range(1, len(f) - 1))
        for a, b in zip(f, f[1:] + f[:1]): a, b = sorted((same[a], same[b])); a != b and E.setdefault(r, {}).__setitem__((a, b), E[r].get((a, b), 0) + 1)
    n = {}; [n.__setitem__(find(same[i]), n.get(find(same[i]), 0) + 1) for i in range(len(v))]; shut = {r: all(k > 1 for k in e.values()) or n[r] >= 200 for r, e in E.items()}   # small open shells are the insides of ducts and dishes
    return [tuple(f[::-1]) if vol[find(same[f[0]])] < 0 and shut.get(find(same[f[0]])) else f for f in F]
def bake(d, name):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.world = bpy.data.worlds.new('w'); big = max(d['meta']['len'], 4); sc.world.light_settings.distance = big * .35; obs = []
    for pn_, (m, piv) in d['parts'].items():
        v = np.concatenate(m.v); m.f = outward(v, m.f); me = bpy.data.meshes.new(pn_); me.from_pydata(v.tolist(), [], m.f); me.attributes.new('slot', 'INT', 'FACE').data.foreach_set('value', np.array(m.s, np.int32)); me.validate(); me.set_sharp_from_angle(angle=math.radians(38)); me.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER'); ob = bpy.data.objects.new(pn_, me); sc.collection.objects.link(ob); mt = bpy.data.materials.new('m'); me.materials.append(mt); obs.append((ob, piv))
    if name == 'takshak': obs[2][0].location = (0, 500, 0)
    if name == 'ship': pass
    H = dict(parts=[], **d['meta']); out = b''; tot = 0
    for ob, piv in obs:
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); me = ob.data; me.calc_loop_triangles(); nl = len(me.loops); T = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T); tp = np.zeros(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('polygon_index', tp)
        co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi); nn = np.zeros(nl * 3, np.float32); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3); ao = np.zeros(nl * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', ao); ao = ao.reshape(-1, 4)[:, 0]; sl = np.zeros(len(me.polygons), np.int32); me.attributes['slot'].data.foreach_get('value', sl); ls = np.zeros(nl, np.int32)
        for p in me.polygons: ls[p.loop_start:p.loop_start + p.loop_total] = sl[p.index]
        P = co[vi] - np.array(piv); k = max(np.abs(P).max(), .01) / 32000; a = P[T]; area = np.linalg.norm(np.cross(P[T[1::3]] - P[T[::3]], P[T[2::3]] - P[T[::3]]), axis=1); ok = np.repeat(area > 1e-7, 3); T = T[ok]
        # shade: average per vertex and paint, so it stays smooth
        key = vi.astype(np.int64) * 16 + ls; u, inv = np.unique(key, return_inverse=True); s = np.bincount(inv, ao) / np.bincount(inv); ao = s[inv]
        R = np.zeros(nl, dtype=[('p', '<i2', 3), ('n', 'i1', 3), ('s', 'u1'), ('a', 'u1'), ('_', 'u1')]); R['p'] = np.round(P / k); R['n'] = np.round(nn * 127); R['s'] = ls; R['a'] = np.clip(np.sqrt(np.clip(ao, 0, 1)) * 255, 0, 255); U, ix = np.unique(R[T], return_inverse=True); ix = ix.astype('<u4' if len(U) > 65535 else '<u2')
        b = U.tobytes() + b''.join([ix.tobytes()]); b += b'\0' * (-len(b) % 4); H['parts'].append(dict(name=ob.name, at=piv, k=float(k), v=len(U), i=len(ix), w=ix.itemsize, off=len(out))); out += b; tot += len(ix) // 3
    h = json.dumps(H).encode(); h += b' ' * (-len(h) % 4); return struct.pack('<I', len(h)) + h + out, tot
if __name__ == '__main__':
    for n in sys.argv[2:] or MODELS: b, t = bake(MODELS[n](), n); open(f'{sys.argv[1]}/{n}.bin', 'wb').write(b); print(n, t, 'triangles', len(b) // 1024, 'KB', flush=True)
