"""Every machine and person in Chanda Calling, built from curves and baked in Blender. The building kit comes from Garuda Squadron.
  pip install bpy ; python models.py out_dir [name ...]
Forward is +z, up is y, metres, standing on y = 0. Each corner carries a paint slot and baked shade; the game picks the colours.
File: uint32 header length, JSON header, then per part: int16 position x3 + int8 normal x3 + uint8 slot + uint8 shade (padded), then uint16/uint32 index."""
import sys, json, math, struct, numpy as np, bpy
PRI, SEC, ACC, DARK, GLASS, GLOW, STEEL, HOLE, FOIL, SOLAR, CLOTH, RED, GOLD = range(13)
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
def lathe(P, slot=PRI, m=32, turn=0., at=(0, 0, 0), cap=(1, 1), slots=None):   # P rows: radius, y
    a = np.arange(m) / m * 2 * np.pi + turn; V = np.concatenate([np.stack([np.sin(a) * max(r, .001), np.full(m, y), np.cos(a) * max(r, .001)], 1) for r, y in P]); F = []; S = []
    for i in range(len(P) - 1):
        for j in range(m): F.append((i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j)); S.append(slots[i] if slots else slot)
    if cap[0]: F.append(tuple(range(m))[::-1]); S.append(S[0])
    if cap[1]: F.append(tuple((len(P) - 1) * m + j for j in range(m))); S.append(S[-2 if cap[0] else -1])
    o = M(); o.add(V + np.array(at), F, S); return o
def panel(w, h, slot=SOLAR, t=.05, fr=.05):   # a solar panel lying flat, facing up, starting at x = 0
    o = box((w / 2, 0, 0), (w, t, h), STEEL, .01); o.join(box((w / 2, t * .55, 0), (w - fr * 2, .012, h - fr * 2), slot, .003)); return o
def dish(r, slot=PRI): o = lathe([(r * .06, 0), (r * .4, r * .07), (r * .75, r * .24), (r, r * .45), (r * .97, r * .47), (r * .72, r * .27), (r * .38, r * .10), (.01, r * .04)], slot, 28); o.join(cyl((0, 0, 0), (0, r * .62, 0), .012, .012, STEEL, 6)); o.join(ball((0, r * .64, 0), r * .07, ACC, 10)); [o.join(cyl((math.sin(q) * r * .85, r * .34, math.cos(q) * r * .85), (0, r * .62, 0), .008, .008, STEEL, 5)) for q in (0, 2.09, 4.19)]; return o
def one(o, **k): return dict(parts={'body': (o, [0, 0, 0])}, meta=dict(len=4, **k))
def handrail(a, b, h=.10, ax=(0, 0, 1)):
    a, b, u = np.array(a, float), np.array(b, float), np.array(ax, float) * h; o = cyl(a + u, b + u, .016, .016, ACC, 8); [o.join(cyl(p, p + u, .013, .013, STEEL, 6)) for p in (a, b)]; return o

def lander():
    B = M(); o8 = math.pi / 8
    B.join(lathe([(1.55, 1.22), (1.98, 1.36), (2.06, 1.50), (2.06, 2.72), (1.92, 2.90), (1.2, 2.96)], FOIL, 8, o8)); B.join(lathe([(2.10, 2.02), (2.10, 2.10)], STEEL, 8, o8, cap=(0, 0)))
    for i in range(8):                       # boxes and blankets on the eight sides
        a = i * math.pi / 4; R = ry(a); q = M()
        if i % 2: q.join(box((0, 2.12, 1.98), (.86, .82, .16), (PRI, SEC)[i % 4 == 1], .03)); q.join(box((0, 2.12, 2.07), (.6, .5, .05), DARK if i % 4 == 1 else STEEL, .02)); [q.join(cyl((x, y, 2.06), (x, y, 2.09), .018, .018, STEEL, 6)) for x in (-.38, .38) for y in (1.77, 2.47)]
        else: q.join(box((0, 1.62, 1.95), (.7, .22, .10), DARK, .02))
        B.join(q, rot=R)
    B.join(lathe([(.20, 1.30), (.24, 1.16), (.36, .98), (.52, .78), (.60, .62), (.57, .62), (.49, .78), (.33, .98), (.16, 1.18)], DARK, 32, cap=(0, 0), slots=[STEEL, DARK, DARK, DARK, STEEL, HOLE, HOLE, HOLE])); B.join(lathe([(.17, 1.17), (.01, 1.18)], GLOW, 24, cap=(0, 0)))
    # cabin
    C = loft([(-1.28, 4.05, .55, .55, .62, 2.6), (-1.18, 4.05, .95, .86, .92, 2.8), (-.80, 4.08, 1.22, 1.10, 1.08, 2.8), (.55, 4.10, 1.28, 1.14, 1.10, 2.8), (1.00, 4.02, 1.10, .96, 1.0, 2.8), (1.30, 3.90, .72, .60, .74, 2.7)], PRI, 48, 5, slots=lambda z, a: SEC if -.86 < z < -.70 else ACC if -.62 < z < -.50 else PRI); B.join(C)
    B.join(loft([(.86, 4.24, .72, .30, .30, 3), (1.10, 4.19, .66, .28, .30, 3), (1.255, 4.12, .52, .22, .26, 3)], GLASS, 28, 3)); B.both(loft([(.18, 4.35, .30, .30, .25, 3), (.62, 4.35, .30, .26, .25, 3)], GLASS, 20, 3, cx=1.03))
    B.join(lathe([(.72, 5.10), (.74, 5.24), (.70, 5.34), (.60, 5.36), (.58, 5.28), (.02, 5.26)], STEEL, 36, slots=[STEEL, ACC, STEEL, STEEL, DARK], cap=(0, 0))); [B.join(box((0, 5.36, .66), (.10, .06, .10), RED, .02), rot=ry(k * math.pi / 2)) for k in range(4)]
    for sx in (1, -1):                       # round tanks, thruster clusters, folded ladders
        B.join(ball((sx * 1.42, 3.62, -.22), .50, FOIL, 26)); B.join(ring((sx * 1.42, 3.62, -.22), .505, .025, STEEL, 32, 6, 'y'))
        for sz in (1, -1):
            c = np.array([sx * 1.58, 4.62, sz * .86 - .1]); B.join(cyl((sx * 1.02, 4.55, sz * .62 - .1), c, .035, .035, STEEL, 8)); B.join(box(c, (.16, .22, .16), PRI, .03))
            for d in ((0, 1, 0), (0, -1, 0), (sx, 0, 0), (0, 0, sz)): d = np.array(d, float); B.join(cyl(c + d * .06, c + d * .24, .025, .075, DARK, 12))
    # the back, which the player sees most: life support pack, hatch, dish, lights
    B.join(box((0, 3.98, -1.42), (1.16, 1.02, .40), PRI, .08)); B.join(box((-.27, 4.06, -1.64), (.44, .62, .06), DARK, .02)); B.join(box((.29, 4.18, -1.64), (.40, .34, .06), SEC, .02)); [B.join(box((.16 + k * .13, 3.84, -1.645), (.07, .07, .04), (GLOW, RED, GLOW)[k], .012)) for k in range(3)]; [B.join(box((-.27, 3.84 + k * .09, -1.68), (.36, .025, .03), STEEL, .006)) for k in range(6)]
    B.join(handrail((-.66, 3.62, -1.46), (-.66, 4.40, -1.46), .12, (0, 0, -1))); B.join(handrail((.66, 3.62, -1.46), (.66, 4.40, -1.46), .12, (0, 0, -1)))
    B.join(cyl((-.85, 4.95, -.55), (-.98, 5.62, -.62), .035, .028, STEEL, 8)); B.join(dish(.50), rot=rx(-.5) @ rz(.35), at=(-.98, 5.62, -.62)); B.join(cyl((.8, 5.0, -.6), (.8, 6.35, -.7), .018, .008, STEEL, 6)); B.join(ball((.8, 6.36, -.7), .045, RED, 10))
    for sx in (1, -1):                       # solar wings
        W = M(); W.join(cyl((1.9, 2.95, -.2), (2.55, 3.15, -.2), .04, .04, STEEL, 8)); p = panel(1.55, 1.5); W.join(p, rot=rz(.16), at=(2.5, 3.14, -.2)); p2 = panel(1.55, 1.5); W.join(p2, rot=rz(.16), at=(4.09, 3.40, -.2)); B.join(W, sx < 0)
    L = M(); L.join(cyl((0, 2.45, 1.95), (0, .74, 3.35), .085, .085, PRI, 14)); L.join(cyl((0, .95, 3.18), (0, .20, 3.79), .055, .055, STEEL, 12)); L.join(ring((0, .98, 3.155), .09, .02, ACC, 16, 6)); L.join(cyl((.62, 1.42, 1.86), (0, .80, 3.28), .035, .035, STEEL, 8)); L.join(cyl((-.62, 1.42, 1.86), (0, .80, 3.28), .035, .035, STEEL, 8)); L.join(lathe([(.10, .22), (.16, .20), (.46, .10), (.50, .04), (.44, 0), (.01, 0)], FOIL, 28, at=(0, 0, 3.82), cap=(0, 0))); [L.join(box((0, 2.2 - k * .27, 2.36 + k * .222), (.34, .03, .03), STEEL, .006)) for k in range(5)]
    parts = {'body': (B, [0, 0, 0])}
    for k in range(4): q = M(); q.join(L, rot=ry(math.pi / 4 + k * math.pi / 2)); parts['leg%d' % k] = (q, [0, 0, 0])
    return dict(parts=parts, meta=dict(len=8))

def rover():
    B = M(); B.join(box((0, .62, 0), (1.12, .16, 2.9), SEC, .04)); [B.join(box((x, .60, 0), (.09, .13, 3.0), STEEL, .02)) for x in (-.58, .58)]; B.join(box((0, .725, .52), (1.10, .05, 1.0), DARK, .015))
    B.join(loft([(1.10, .74, .56, .10, .12, 4), (1.34, .82, .60, .22, .18, 3.6), (1.62, .76, .54, .16, .16, 3.4), (1.80, .68, .40, .07, .10, 3)], PRI, 32, 4, slots=lambda z, a: ACC if 1.40 < z < 1.50 else PRI)); [B.join(box((x, .80, 1.80), (.20, .13, .05), GLOW, .02)) for x in (-.33, .33)]; [B.join(box((x, .80, 1.78), (.26, .19, .06), DARK, .03)) for x in (-.33, .33)]; B.join(cyl((-.62, .54, 1.72), (.62, .54, 1.72), .035, .035, STEEL, 10))
    B.join(loft([(.94, .98, .50, .05, .28, 4), (1.08, 1.05, .52, .12, .34, 4), (1.18, 1.00, .50, .04, .28, 4)], DARK, 24, 3)); B.join(box((0, 1.10, .965), (.62, .16, .03), GLASS, .01)); B.join(box((-.2, 1.10, .945), (.14, .08, .012), GLOW, .003)); B.join(cyl((0, .74, .45), (0, 1.06, .52), .03, .03, STEEL, 8)); B.join(cyl((-.07, 1.08, .52), (.07, 1.08, .52), .032, .032, DARK, 10))
    for sx in (.32, -.32):                   # two web seats
        B.join(box((sx, .90, -.18), (.50, .08, .50), DARK, .03)); B.join(box((0, 0, 0), (.50, .66, .07), DARK, .03), rot=rx(-.20), at=(sx, 1.22, -.50)); [B.join(box((0, y, .045), (.42, .05, .02), ACC, .008), rot=rx(-.20), at=(sx, 1.22, -.50)) for y in (-.18, 0, .18)]; B.join(box((sx, .80, -.18), (.40, .14, .40), STEEL, .02))
    # wheel arms and mudguards
    for z in (1.12, -1.12):
        for sx in (1, -1):
            for y in (.52, .70): B.join(cyl((sx * .56, y, z - .10), (sx * .92, y - .08, z), .026, .026, STEEL, 8)); B.join(cyl((sx * .56, y, z + .10), (sx * .92, y - .08, z), .026, .026, STEEL, 8))
            B.join(cyl((sx * .62, .86, z), (sx * .90, .50, z), .045, .045, ACC, 12)); G = M(); n = 14; r = .60; V = []; F = []
            for i in range(n + 1): a = -.25 + i / n * 2.35; [V.append((x, math.sin(a) * r, math.cos(a) * r)) for x in (-.19, .19)]; [V.append((x, math.sin(a) * (r + .025), math.cos(a) * (r + .025))) for x in (.19, -.19)]
            for i in range(n): F += [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for j in range(4)]
            F += [(0, 1, 2, 3), tuple(n * 4 + j for j in (3, 2, 1, 0))]; G.add(np.array(V), F, PRI); B.join(G, at=(sx * 1.08, .47, z))
    # behind the seats: the rack the player looks at
    B.join(box((0, .98, -1.12), (1.16, .52, .66), PRI, .05)); B.join(box((0, .98, -1.12), (1.18, .10, .68), ACC, .02)); B.join(box((0, .98, -1.47), (.96, .34, .05), DARK, .02)); [B.join(box((x, 1.06, -1.505), (.15, .07, .03), RED, .015)) for x in (-.40, .40)]; [B.join(box((-.16 + k * .08, .92, -1.505), (.05, .11, .03), GLOW, .008)) for k in range(5)]; B.join(cyl((-.60, .56, -1.56), (.60, .56, -1.56), .04, .04, STEEL, 10)); B.join(ball((-.30, 1.36, -1.10), .17, FOIL, 18)); B.join(cyl((.12, 1.35, -1.14), (.50, 1.35, -1.14), .12, .12, FOIL, 18)); B.join(ring((.31, 1.35, -1.14), .123, .012, STEEL, 24, 6, 'x'))
    for sx in (1, -1): B.join(cyl((sx * .58, .74, -.72), (sx * .55, 1.98, -.86), .03, .03, STEEL, 10)); B.join(cyl((sx * .55, 1.98, -.86), (sx * .50, 1.20, -1.20), .022, .022, STEEL, 8))
    B.join(cyl((-.55, 1.98, -.86), (.55, 1.98, -.86), .03, .03, STEEL, 10)); [B.join(box((x, 2.02, -.80), (.15, .09, .07), GLOW, .02)) for x in (-.22, 0, .22)]; p = panel(1.36, .74); B.join(p, rot=rx(.18), at=(-.68, 2.10, -1.12))
    B.join(cyl((.66, .80, 1.05), (.70, 1.92, 1.02), .025, .02, STEEL, 8)); B.join(dish(.36), rot=rx(.75), at=(.70, 1.92, 1.02)); B.join(cyl((-.52, 1.98, -.86), (-.56, 3.2, -1.0), .012, .006, STEEL, 6)); B.join(ball((-.56, 3.2, -1.0), .03, RED, 8))
    # wire-mesh wheel with chevron treads
    W = M(); R = .47; W.join(ring((0, 0, 0), R - .075, .075, STEEL, 40, 10, 'x', 1.5)); W.join(cyl((-.07, 0, 0), (.07, 0, 0), .21, .21, PRI, 28)); W.join(cyl((-.09, 0, 0), (.09, 0, 0), .10, .10, ACC, 20)); [W.join(cyl((0, math.cos(a) * .19, math.sin(a) * .19), (0, math.cos(a) * .36, math.sin(a) * .36), .02, .02, STEEL, 6)) for a in np.arange(10) / 10 * 2 * math.pi]
    for i in range(20): a = i / 20 * 2 * math.pi; [W.join(box((0, 0, 0), (.15, .022, .055), DARK, .006), rot=rx(a) @ np.array([[math.cos(.5 * s), 0, math.sin(.5 * s)], [0, 1, 0], [-math.sin(.5 * s), 0, math.cos(.5 * s)]]), at=(s * .065, math.cos(a) * (R - .002), math.sin(a) * (R - .002))) for s in (1, -1)]
    return dict(parts={'body': (B, [0, 0, 0]), 'wheel': (W, [0, 0, 0])}, meta=dict(len=3.4, apart=1, wheels=[[1.08, 1.12], [-1.08, 1.12], [1.08, -1.12], [-1.08, -1.12]], r=R))

def astro():   # each part hangs from its own joint at the origin; the game bends them
    T = M(); T.join(loft([(-.02, 0, .20, .15, .15, 2.4), (.10, 0, .235, .17, .17, 2.5), (.30, .0, .265, .19, .18, 2.5), (.44, -.01, .27, .18, .18, 2.5), (.53, -.01, .19, .15, .15, 2.2), (.57, -.01, .17, .15, .15, 2)], CLOTH, 36, 4), rot=rx(-math.pi / 2)); T.join(box((0, .30, -.29), (.46, .62, .24), PRI, .06)); T.join(box((0, .16, -.415), (.34, .20, .03), DARK, .02)); T.join(box((0, .47, -.415), (.30, .10, .03), ACC, .02)); T.join(box((0, .31, .20), (.26, .17, .10), PRI, .03)); [T.join(cyl((x, .33, .25), (x, .33, .27), .018, .018, (RED, STEEL, GLOW)[k], 10)) for k, x in enumerate((-.07, 0, .07))]; [T.join(cyl((s * .07, .28, .24), (s * .20, .46, .12), .015, .015, ACC, 8)) for s in (1, -1)]; T.join(ring((0, .575, 0), .165, .024, STEEL, 36, 8, 'y')); T.join(ring((0, -.01, 0), .20, .026, STEEL, 36, 8, 'y'))
    Hd = M(); Hd.join(ball((0, .15, 0), .200, PRI, 36, (1, 1.05, 1.06))); vz = []; Hd.join(loft([(.02, .165, .176, .150, .130, 2.4), (.10, .165, .172, .146, .126, 2.4), (.17, .165, .140, .118, .100, 2.3), (.218, .165, .085, .07, .06, 2.2), (.232, .165, .02, .02, .02, 2)], GOLD, 36, 4)); Hd.join(ring((0, .165, .045), .172, .020, STEEL, 40, 8)); Hd.join(box((0, .345, .02), (.08, .02, .26), ACC, .008)); [Hd.join(box((s * .205, .25, .05), (.05, .05, .09), DARK, .015)) for s in (1, -1)]; [Hd.join(box((s * .205, .25, .10), (.036, .036, .012), GLOW, .004)) for s in (1, -1)]
    def limb(L, r0, r1, bands=()):
        o = lathe([(r0 * .5, .03), (r0 * .92, .0), (r0, -.05), (r0 * .98, -L * .4), (r1 * 1.02, -L * .75), (r1, -L + .02), (r1 * .7, -L - .02)], CLOTH, 24); [o.join(ring((0, y, 0), r, .013, s, 24, 6, 'y')) for y, r, s in bands]; return o
    AU = limb(.28, .122, .100, ((-.06, .121, STEEL), (-.17, .111, ACC))); [AU.join(ring((0, -.25 - k * .025, 0), .093, .016, CLOTH, 24, 6, 'y')) for k in range(3)]
    AL = limb(.25, .098, .076, ((-.205, .082, STEEL), (-.232, .080, ACC))); AL.join(ball((0, -.315, .005), .074, DARK, 16, (.85, 1.2, .95))); [AL.join(cyl((x, -.35, .02), (x * 1.05, -.425, .045), .019, .015, DARK, 8)) for x in (-.036, -.012, .012, .036)]; AL.join(cyl((.045, -.30, .03), (.075, -.35, .065), .019, .015, DARK, 8))
    LU = limb(.42, .150, .118, ((-.05, .150, STEEL), (-.24, .134, ACC))); [LU.join(ring((0, -.38 - k * .03, 0), .112, .018, CLOTH, 24, 6, 'y')) for k in range(3)]
    LL = limb(.40, .118, .098, ((-.30, .106, STEEL),)); LL.join(loft([(-.13, -.42, .070, .10, .065, 2.6), (-.05, -.41, .088, .13, .075, 2.6), (.08, -.42, .092, .10, .065, 2.8), (.17, -.435, .080, .065, .05, 2.6), (.215, -.445, .04, .03, .03, 2.2)], PRI, 24, 3)); LL.join(box((0, -.487, .04), (.19, .035, .35), DARK, .012))
    return dict(parts={k: (v, [0, 0, 0]) for k, v in dict(torso=T, head=Hd, armU=AU, armL=AL, legU=LU, legL=LL).items()}, meta=dict(len=1.6, apart=1))

def chikoo():  # Nani's robot: a round brown body like the fruit, one eye, four wheels, a patched ear
    B = M(); B.join(ball((0, .46, 0), .33, SEC, 40, (1.08, .92, 1.12))); B.join(ring((0, .46, 0), .352, .018, STEEL, 48, 8, 'y')); B.join(lathe([(.17, .755), (.12, .785), (.02, .79)], ACC, 28)); B.join(box((0, .43, -.35), (.26, .18, .06), PRI, .03)); [B.join(box((-.06 + k * .06, .44, -.385), (.035, .05, .02), GLOW, .006)) for k in range(3)]
    for s in (1, -1): B.join(box((s * .30, .20, 0), (.07, .09, .58), STEEL, .02)); p = panel(.34, .40, SOLAR, .02, .02); q = M(); q.join(p, rot=rz(.5), at=(.24, .70, -.04)); B.join(q, s < 0)
    B.join(cyl((0, .74, -.08), (0, .84, -.05), .05, .045, DARK, 14))
    Hd = M(); Hd.join(loft([(-.15, .13, .10, .08, .08, 2.6), (-.08, .13, .165, .115, .115, 2.8), (.08, .13, .175, .12, .12, 2.8), (.14, .13, .15, .10, .10, 2.6)], PRI, 32, 4)); Hd.join(cyl((0, .13, .13), (0, .13, .19), .098, .092, DARK, 32)); Hd.join(cyl((0, .13, .186), (0, .13, .194), .076, .070, GLOW, 28)); Hd.join(ring((0, .13, .19), .088, .012, STEEL, 32, 8)); Hd.join(cyl((.10, .23, -.03), (.16, .48, -.06), .009, .006, STEEL, 6)); Hd.join(ball((.16, .49, -.06), .024, RED, 10)); Hd.join(cyl((-.10, .23, -.03), (-.13, .36, -.04), .009, .008, STEEL, 6)); Hd.join(box((-.135, .39, -.04), (.07, .06, .02), ACC, .008), rot=np.eye(3)); Hd.join(box((-.10, .235, .05), (.09, .012, .07), RED, .004))
    W = M(); W.join(ring((0, 0, 0), .125, .045, DARK, 28, 8, 'x', 1.3)); W.join(cyl((-.03, 0, 0), (.03, 0, 0), .09, .09, STEEL, 18)); W.join(cyl((-.04, 0, 0), (.04, 0, 0), .04, .04, ACC, 12))
    return dict(parts={'body': (B, [0, 0, 0]), 'head': (Hd, [0, .84, -.05]), 'wheel': (W, [0, 0, 0])}, meta=dict(len=1, r=.17, apart=1))

def camp():    # two round houses, a greenhouse, tunnels, sun panels, a tall antenna
    B = M()
    def house(x, z, r, h, glass=0):
        o = M(); n = 40; P = [(r * 1.04, -1.2), (r * 1.04, .5), (r, .62), (r * .99, h * .42)] + [(r * math.cos(t) ** .8, h * .42 + h * .58 * math.sin(t)) for t in np.linspace(.12, 1.45, 9)] + [(.3, h)]; S = [SEC, STEEL, PRI] + [CLOTH if not glass else GLASS] * 9 + [STEEL]; o.join(lathe(P, PRI, n, slots=S, cap=(0, 1)))
        for i in range(12):
            a = i / 12 * 2 * math.pi; R = ry(a); q = M(); pts = [(r * 1.0 * math.cos(t) ** .8 + .04, h * .42 + h * .58 * math.sin(t)) for t in np.linspace(.0, 1.4, 9)]
            for (r0, y0), (r1, y1) in zip([(r + .05, .5)] + pts, pts): q.join(cyl((0, y0, r0), (0, y1, r1), .07, .07, STEEL if glass else PRI, 8))
            if i % 3 == 1 and not glass: q.join(cyl((0, h * .30, r * .97), (0, h * .30, r + .12), .42, .40, STEEL, 24)); q.join(cyl((0, h * .30, r + .11), (0, h * .30, r + .13), .32, .32, GLOW, 24))
            o.join(q, rot=R)
        B.join(o, at=(x, 0, z))
    house(-9, -11, 6.2, 5.6); house(8.5, -13.5, 4.9, 4.7); house(-1, -25, 4.4, 4.2, 1)
    def tunnel(a, b): a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; n = int(L / .55); B.join(cyl(a, b, 1.25, 1.25, SEC, 24, False)); [B.join(ring((0, 0, 0), 1.27, .07, PRI, 28, 6), rot=ry(math.atan2(d[0], d[2])), at=a + d * L * (i + .5) / n) for i in range(n)]
    tunnel((-3.4, 1.35, -11.8), (4.2, 1.35, -13)); tunnel((-6, 1.35, -16), (-3, 1.35, -21.5))
    B.join(box((-7.2, 1.5, -4.2), (3.2, 3.2, 3.4), PRI, .3)); B.join(box((-7.2, 1.35, -2.46), (1.5, 2.3, .12), DARK, .05)); B.join(box((-7.2, 2.75, -2.44), (1.7, .16, .16), GLOW, .04)); B.join(box((-7.2, .15, -1.6), (2.4, .3, 1.8), STEEL, .05)); [B.join(box((-7.2 + s * 1.0, 1.35, -2.42), (.16, 2.3, .10), ACC, .03)) for s in (1, -1)]
    for i in range(4):                      # sun-tracking panels
        q = M(); q.join(cyl((0, 0, 0), (0, 3.0, 0), .10, .08, STEEL, 12)); q.join(panel(3.4, 5.0, SOLAR, .08, .08), rot=rz(-.62), at=(-1.4, 4.0, 0)); q.join(cyl((-.2, 3., -.0), (.3, 3.0, 0), .16, .16, DARK, 12)); B.join(q, at=(19 + i % 2 * 5.6, -.2, -20 + i // 2 * 7.5))
    m_ = M(); [m_.join(cyl((math.sin(a) * 1.1, -.3, math.cos(a) * 1.1), (math.sin(a) * .16, 15, math.cos(a) * .16), .06, .04, STEEL, 8)) for a in (0, 2.094, 4.189)]
    for k in range(9): y = k * 1.65; r = 1.1 - .94 * y / 15.3; r2 = 1.1 - .94 * (y + 1.65) / 15.3; [m_.join(cyl((math.sin(a) * r, y, math.cos(a) * r), (math.sin(a + 2.094) * r2, y + 1.65, math.cos(a + 2.094) * r2), .025, .025, STEEL, 5)) for a in (0, 2.094, 4.189)]
    m_.join(dish(2.1), rot=rx(.7) @ rz(.2), at=(0, 11.5, .6)); m_.join(ball((0, 15.2, 0), .18, RED, 14)); B.join(m_, at=(-20, 0, -19))
    for x, z, s in ((-17, -6, 1.), (-15.4, -5.1, .8), (15.4, -7.5, 1.)): B.join(lathe([(.9 * s, 0), (1.0 * s, .1), (1.0 * s, 2.2 * s), (.7 * s, 2.6 * s), (.1, 2.7 * s)], PRI, 24, at=(x, -.2, z), slots=[STEEL, PRI, ACC, STEEL], cap=(0, 1)))
    [B.join(box((x, .45, z), (1.5, 1.1, 1.0), c, .06), rot=np.eye(3)) for x, z, c in ((13.2, -5.2, ACC), (14.9, -4.6, SEC), (-13.2, -2.6, SEC))]
    return dict(parts={'body': (B, [0, 0, 0])}, meta=dict(len=30))

def ship():    # the ship waiting above: long truss, habitat ring, sun wings; the docking port looks down
    B = M(); B.join(loft([(-9, 0, .9, .9, .9, 2), (-8.4, 0, 1.5, 1.5, 1.5, 2), (-3, 0, 1.6, 1.6, 1.6, 2), (4, 0, 1.6, 1.6, 1.6, 2), (6.5, 0, 1.2, 1.2, 1.2, 2), (8, 0, .5, .5, .5, 2)], PRI, 40, 4, slots=lambda z, a: ACC if (-2.6 < z < -2.2 or 3.2 < z < 3.6) else SEC if -8.2 < z < -6 else PRI)); B.join(loft([(5.6, .35, 1.0, .9, .3, 2.4), (6.6, .3, .92, .74, .3, 2.4), (7.5, .15, .5, .4, .2, 2.4)], GLASS, 28, 3)); [B.join(cyl((s * 1.56, .5, z), (s * 1.62, .52, z), .20, .20, GLOW, 18)) for s in (1, -1) for z in (-1.6, -.4, .8, 2)]
    B.join(lathe([(1.15, -1.3), (1.15, -2.3), (1.45, -2.7), (1.5, -3.1), (1.36, -3.12), (1.28, -2.8), (.9, -2.5), (.02, -2.45)], PRI, 40, slots=[SEC, PRI, STEEL, ACC, STEEL, DARK, DARK], cap=(0, 0))); [B.join(box((0, -3.12, 1.42), (.22, .08, .14), GLOW, .02), rot=ry(k * math.pi / 4)) for k in range(8)]
    R = ring((0, 0, -4.6), 5.4, .62, PRI, 72, 16); B.join(R); B.join(ring((0, 0, -4.6), 5.4, .64, ACC, 72, 8, 'z', .22)); [B.join(cyl((0, 1.2, 0), (0, 5.0, 0), .22, .22, STEEL, 12), rot=rz(k * math.pi / 2 + math.pi / 4), at=(0, 0, -4.6)) for k in range(4)]; [B.join(box((0, 6.03, 0), (.34, .05, .26), GLOW, .02), rot=rz(k * math.pi / 12), at=(0, 0, -4.6)) for k in range(24)]
    for s in (1, -1):
        W = M(); W.join(cyl((1.4, 0, .4), (13.2, 0, .4), .10, .07, STEEL, 10)); [W.join(panel(2.6, 5.2, SOLAR, .06, .06), rot=rz(.0), at=(2.6 + k * 2.68, 0, .4)) for k in range(4)]; B.join(W, s < 0)
    for a in range(3): q = M(); q.join(lathe([(.25, 0), (.4, -.5), (.62, -1.1), (.58, -1.1), (.3, -.4)], DARK, 20, cap=(0, 0))); B.join(q, rot=rx(math.pi / 2), at=(math.sin(a * 2.094) * .75, math.cos(a * 2.094) * .75, -9.0))
    B.join(cyl((0, 1.5, 2.6), (0, 3.2, 2.6), .06, .05, STEEL, 8)); B.join(dish(1.3), at=(0, 3.2, 2.6)); return dict(parts={'body': (B, [0, 0, 0])}, meta=dict(len=26))

def mast():    # an old radio mast that wakes up
    B = M(); [B.join(cyl((math.sin(a) * .8, 0, math.cos(a) * .8), (0, 1.3, 0), .035, .035, STEEL, 8)) for a in (0, 2.094, 4.189)]; [B.join(lathe([(.02, .06), (.17, .05), (.19, 0)], DARK, 16, at=(math.sin(a) * .8, 0, math.cos(a) * .8))) for a in (0, 2.094, 4.189)]; B.join(cyl((0, 1.1, 0), (0, 4.2, 0), .05, .035, STEEL, 12)); B.join(box((0, 1.45, 0), (.46, .42, .36), FOIL, .05)); B.join(box((0, 1.45, .19), (.30, .24, .03), DARK, .01)); B.join(dish(.62), rot=rx(.8), at=(0, 3.3, .06)); [B.join(panel(.9, .55, SOLAR, .03, .03), s < 0, rot=rz(.35), at=(.12, 2.25, 0)) for s in (1, -1)]; B.join(cyl((0, 4.2, 0), (0, 4.45, 0), .09, .07, GLOW, 16)); B.join(ball((0, 4.47, 0), .072, GLOW, 12)); return one(B)
def lamp():    # one of the six lamps Nani packed: a brass lantern on a stick
    B = M(); B.join(lathe([(.24, 0), (.20, .05), (.05, .09), (.035, .14), (.035, 1.35), (.10, 1.40), (.17, 1.44), (.18, 1.48)], STEEL, 20)); B.join(lathe([(.13, 1.48), (.155, 1.60), (.155, 1.76), (.12, 1.86)], GLOW, 24)); [B.join(cyl((math.sin(a) * .17, 1.47, math.cos(a) * .17), (math.sin(a) * .15, 1.88, math.cos(a) * .15), .010, .010, ACC, 6)) for a in np.arange(6) / 6 * 6.283]; B.join(lathe([(.19, 1.87), (.17, 1.93), (.08, 2.02), (.03, 2.08), (.03, 2.12)], ACC, 24)); B.join(ring((0, 2.17, 0), .055, .010, STEEL, 20, 6)); return one(B)
def crate():   # spare air: a tank in a cage, on a flattened airbag
    B = M(); B.join(cyl((-.75, .62, 0), (.75, .62, 0), .40, .40, PRI, 32)); [B.join(ball((s * .75, .62, 0), .40, PRI, 28, (.45, 1, 1))) for s in (1, -1)]; [B.join(ring((x, .62, 0), .41, .03, ACC, 36, 8, 'x')) for x in (-.4, .4)]; [B.join(cyl((-1.05, y, z), (1.05, y, z), .035, .035, STEEL, 8)) for y in (.18, 1.08) for z in (-.48, .48)]; [B.join(cyl((x, .18, z), (x, 1.08, z), .035, .035, STEEL, 8)) for x in (-1.05, 1.05) for z in (-.48, .48)]; [B.join(cyl((x, y, -.48), (x, y, .48), .035, .035, STEEL, 8)) for x in (-1.05, 1.05) for y in (.18, 1.08)]; B.join(box((0, 1.05, 0), (.30, .10, .22), GLOW, .02)); return one(B)
MODELS = dict(lander=lander, rover=rover, astro=astro, chikoo=chikoo, camp=camp, ship=ship, mast=mast, lamp=lamp, crate=crate)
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
        v = np.concatenate(m.v); m.f = outward(v, m.f); me = bpy.data.meshes.new(pn_); me.from_pydata(v.tolist(), [], m.f); me.attributes.new('slot', 'INT', 'FACE').data.foreach_set('value', np.array(m.s, np.int32)); me.validate(); me.set_sharp_from_angle(angle=math.radians(38)); me.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER'); ob = bpy.data.objects.new(pn_, me); sc.collection.objects.link(ob); mt = bpy.data.materials.new('m'); me.materials.append(mt); obs.append((ob, piv)); ob.location = (len(obs) * 60 * d['meta'].get('apart', 0), 0, 0)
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
