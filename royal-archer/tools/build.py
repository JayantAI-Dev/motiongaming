"""A small modeller for the forts. Everything is a sheet: a grid of points with its own place in the light map, so nothing overlaps
and no automatic unwrapping is needed. bake() lights the lot in Blender's Cycles and writes one compact mesh plus the light.
Axes: x right, y up, the archer stands at 0,0,0 and shoots towards -z. Metres."""
import math, json, struct, random, os, sys, time, numpy as np
from contextlib import contextmanager
LAYER = {n: i for i, n in enumerate('stone pave sand plaster frieze jali wood cloth leaf marble mud rug thatch marigold'.split())}
TILE = dict(stone=2.6, pave=3.4, sand=7, plaster=4, frieze=2.4, jali=1.5, wood=1.5, cloth=1.5, leaf=1, marble=3.6, mud=4, rug=2.2, thatch=2.6, marigold=.55)
T0 = time.time(); R = random.Random(5); rnd = R.uniform; pi = math.pi
def rgb(h):
    if not isinstance(h, str): return np.array(h, float)
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
def shade(c, k): return rgb(c) * k
class Scene:
    def __init__(s): s.P = []; s.M = [np.eye(4)]; s.lights = []; s.crowd = []; s.marks = {}; s.dens = 1; s.nolit = 0; s.shadow = 1; s.group = 0
S = Scene()
def mat4(x=0, y=0, z=0, ry=0, k=1, rx=0, rz=0):
    a, b, c = ((math.cos(v), math.sin(v)) for v in (ry, rx, rz)); Y = np.array([[a[0], 0, a[1]], [0, 1, 0], [-a[1], 0, a[0]]]); X = np.array([[1, 0, 0], [0, b[0], -b[1]], [0, b[1], b[0]]]); Z = np.array([[c[0], -c[1], 0], [c[1], c[0], 0], [0, 0, 1]]); m = np.eye(4); m[:3, :3] = Y @ X @ Z * k; m[:3, 3] = x, y, z; return m
@contextmanager
def at(*a, **k): S.M.append(S.M[-1] @ mat4(*a, **k)); yield; S.M.pop()
def world(p): m = S.M[-1]; p = np.asarray(p, float); return p @ m[:3, :3].T + m[:3, 3]
def sheet(g, col='#ffffff', layer='plaster', out=None, uv=None, tile=None, sway=0, emit=0, dens=1, lit=1, off=(0, 0), vcol=None, swap=False):
    """g: rows x cols x 3. out: a direction (or 'c' = away from the middle) that the front should face. sway: 0..1 per point or number"""
    g = np.asarray(g, float); r, c = g.shape[:2]; w = world(g); du = np.linalg.norm(np.diff(w, axis=1), axis=2); dv = np.linalg.norm(np.diff(w, axis=0), axis=2); su = np.concatenate([[0], np.cumsum(du.max(0))]); sv = np.concatenate([[0], np.cumsum(dv.max(1))])
    if out is not None:
        a = np.cross(w[:-1, 1:] - w[:-1, :-1], w[1:, :-1] - w[:-1, :-1]).sum((0, 1)) + np.cross(w[1:, :-1] - w[1:, 1:], w[:-1, 1:] - w[1:, 1:]).sum((0, 1)); o = S.M[-1][:3, :3] @ np.asarray(out, float)
        if a @ o < 0: w = w[:, ::-1]; su = su[-1] - su[::-1]
    t = tile or TILE[layer]
    if uv is None: U, Vv = np.meshgrid(su / t + off[0], sv / t + off[1])
    elif isinstance(uv, tuple): U, Vv = np.meshgrid(np.linspace(0, uv[0], c), np.linspace(0, uv[1], r))
    else: U, Vv = np.asarray(uv)[..., 0], np.asarray(uv)[..., 1]
    if swap: U, Vv = Vv, U
    C = np.broadcast_to(rgb(col), (r, c, 3)) if vcol is None else np.asarray(vcol, float); S.P.append(dict(p=w, uv=np.stack([U, Vv], 2), c=C, l=LAYER[layer], sw=np.broadcast_to(np.asarray(sway, float), (r, c)), em=emit, su=su, sv=sv, d=dens * S.dens, lit=lit and not S.nolit, sh=S.shadow))
def rect(x0, y0, x1, y1, z, col, layer='plaster', n=(1, 1), face=1, **k):
    X, Y = np.meshgrid(np.linspace(x0, x1, n[0] + 1), np.linspace(y0, y1, n[1] + 1)); sheet(np.stack([X, Y, X * 0 + z], 2), col, layer, (0, 0, face), **k)
def floor(x0, z0, x1, z1, y, col, layer='pave', n=(1, 1), h=None, face=1, **k):
    X, Z = np.meshgrid(np.linspace(x0, x1, n[0] + 1), np.linspace(z0, z1, n[1] + 1)); Y = X * 0 + y if h is None else h(X, Z) + y; sheet(np.stack([X, Y, Z], 2), col, layer, (0, face, 0), **k)
def box(x, y, z, w, h, d, col, layer='stone', skip='b', top=None, **k):
    """x,z middle; y bottom. skip: faces to leave out (b bottom, t top, k back, f front, l, r)"""
    a, b, c, e = x - w / 2, x + w / 2, z - d / 2, z + d / 2; q = lambda p, o: sheet(p, col, layer, o, **k)
    if 'f' not in skip: q([[(a, y, e), (b, y, e)], [(a, y + h, e), (b, y + h, e)]], (0, 0, 1))
    if 'k' not in skip: q([[(a, y, c), (b, y, c)], [(a, y + h, c), (b, y + h, c)]], (0, 0, -1))
    if 'l' not in skip: q([[(a, y, c), (a, y, e)], [(a, y + h, c), (a, y + h, e)]], (-1, 0, 0))
    if 'r' not in skip: q([[(b, y, c), (b, y, e)], [(b, y + h, c), (b, y + h, e)]], (1, 0, 0))
    if 't' not in skip: sheet([[(a, y + h, c), (b, y + h, c)], [(a, y + h, e), (b, y + h, e)]], top or col, layer, (0, 1, 0), **k)
    if 'b' not in skip: q([[(a, y, c), (b, y, c)], [(a, y, e), (b, y, e)]], (0, -1, 0))
def lathe(x, y, z, prof, col, layer='stone', n=12, a0=0, a1=2 * pi, rib=0, face=1, rot=0, **k):
    """prof: [(radius, height)]; bottom to top"""
    A = np.linspace(a0, a1, n + 1) + rot; g = np.array([[(x + math.sin(a) * r * (1 + (rib * abs(math.cos(a * 8)) if rib else 0)), y + h, z + math.cos(a) * r) for a in A] for r, h in prof]); g = g if face > 0 else g[:, ::-1]
    # rows go up, columns turn from +z to +x: the outside is the front
    sheet(g, col, layer, None, **k)
def tube(pts, r, col, layer='wood', n=6, **k):
    p = np.asarray(pts, float); g = []; r = np.broadcast_to(r, len(p))
    for i in range(len(p)):
        t = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-9; a = np.cross(t, (0, 1, 0) if abs(t[1]) < .95 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(a, t); g.append([p[i] + (a * math.cos(q) + b * math.sin(q)) * r[i] for q in np.linspace(2 * pi, 0, n + 1)])
    sheet(g, col, layer, None, **k)
def sag(a, b, d, n=12): a, b = np.array(a, float), np.array(b, float); return [a + (b - a) * t - np.array([0, d * 4 * t * (1 - t), 0]) for t in np.linspace(0, 1, n + 1)]

# ---------------------------------------------------------------- the parts of a Rajput palace
def foil(t, cusps=7, sharp=.62): u = np.abs(2 * t - 1); return (1 - u ** 2.1) ** sharp - .085 * np.abs(np.sin(t * pi * cusps)) * (1 - u ** 6) + .06 * np.exp(-(u / .10) ** 2)
def archwall(n, bay, H, op, spring, rise, T=.5, col='#e0a56c', layer='stone', y0=0, trim=None, back=True, seg=22, inner=None, cusps=7, line=True):
    """n bays of cusped arches, facing +z at z = 0, thickness T"""
    L = n * bay; t = np.linspace(0, 1, seg + 1); trim = trim or col; inner = inner or col
    for i in range(n):
        cx = -L / 2 + (i + .5) * bay; x = cx + (t - .5) * op; y = y0 + spring + rise * np.maximum(0, foil(t, cusps)); y[0] = y[-1] = y0 + spring
        for z, f in ((0, 1),) + (((-T, -1),) if back else ()):
            sheet(np.stack([np.stack([x, y, x * 0 + z], 1), np.stack([x, x * 0 + y0 + H, x * 0 + z], 1)]), col, layer, (0, 0, f), uv=np.stack([np.stack([x, y], 1), np.stack([x, x * 0 + y0 + H], 1)]) / TILE[layer])
            for s in (-1, 1): e = cx + s * op / 2; o = cx + s * bay / 2; rect(min(e, o), y0, max(e, o), y0 + H, z, col, layer, face=f, uv=np.array([[(min(e, o), y0), (max(e, o), y0)], [(min(e, o), y0 + H), (max(e, o), y0 + H)]]) / TILE[layer])
        sheet(np.stack([np.stack([x, y, x * 0], 1), np.stack([x, y, x * 0 - T], 1)]), inner, layer, (0, -1, 0))
        for s in (-1, 1): e = cx + s * op / 2; sheet([[(e, y0, 0), (e, y0, -T)], [(e, y0 + spring, 0), (e, y0 + spring, -T)]], inner, layer, (-s, 0, 0))
        if line: k = 1.10; X = cx + (x - cx) * k; Yo = y0 + spring + (y - y0 - spring) * k + .04; sheet(np.stack([np.stack([x, y, x * 0 + .03], 1), np.stack([X, Yo, x * 0 + .03], 1)]), trim, 'plaster', (0, 0, 1), dens=.6)
def column(x, y, z, h, r, col, layer='stone', n=10): lathe(x, y, z, [(r * 1.7, 0), (r * 1.7, h * .05), (r * 1.25, h * .07), (r * 1.45, h * .12), (r * .92, h * .16), (r * 1.0, h * .45), (r * .82, h * .80), (r * 1.15, h * .82), (r * .85, h * .85), (r * 1.7, h * .94), (r * 1.7, h)], col, layer, n)
def eave(x0, x1, y, z, d, col, drop=.35, br=.9, face=1, layer='stone'):
    """chhajja: the sloping stone shade above every opening, on brackets"""
    L = x1 - x0; a = (x0, y, z); sheet([[(x0, y - drop, z + d), (x1, y - drop, z + d)], [(x0, y, z), (x1, y, z)]], col, layer, (0, 1, .3)); sheet([[(x0, y - drop - .06, z + d), (x1, y - drop - .06, z + d)], [(x0, y - .10, z), (x1, y - .10, z)]], shade(col, .85), layer, (0, -1, 0)); sheet([[(x0, y - drop - .06, z + d), (x1, y - drop - .06, z + d)], [(x0, y - drop, z + d), (x1, y - drop, z + d)]], col, layer, (0, 0, 1))
    if br:
        for x in np.arange(x0 + br / 2, x1, br): sheet([[(x - .06, y - .75, z), (x + .06, y - .75, z)], [(x - .06, y - .5, z + d * .22), (x + .06, y - .5, z + d * .22)], [(x - .06, y - drop * .8 - .10, z + d * .72), (x + .06, y - drop * .8 - .10, z + d * .72)]], shade(col, .92), layer, (0, -1, 1), dens=.5); [sheet([[(x + s * .06, y - .75, z), (x + s * .06, y - .1, z)], [(x + s * .06, y - .5, z + d * .22), (x + s * .06, y - .12, z + d * .22)], [(x + s * .06, y - drop * .8 - .10, z + d * .72), (x + s * .06, y - drop * .8 - .06, z + d * .72)]], shade(col, .85), layer, (s, 0, 0), dens=.4) for s in (-1, 1)]
KW = [(0, .5), (.5, .5), (.62, .56), (.80, .40), (.92, .18), (1, .0)]
def merlons(x0, x1, y, z, h, w, col, T=.22, layer='stone', back=True):
    """kanguras: the leaf-shaped battlements"""
    n = max(1, round((x1 - x0) / w)); w = (x1 - x0) / n
    for i in range(n):
        c = x0 + (i + .5) * w; P = [(q * w * .92, y + t * h) for t, q in KW]
        for zz, f in ((z, 1),) + (((z - T, -1),) if back else ()): sheet([[(c - q, yy, zz), (c + q, yy, zz)] for q, yy in P], col, layer, (0, 0, f), dens=.8)
        for s in (-1, 1): sheet([[(c + s * q, yy, z), (c + s * q, yy, z - T)] for q, yy in P], shade(col, .97), layer, (s, .5, 0), dens=.5)
def dome(x, y, z, r, col, layer='plaster', n=16, k=1.0, gold='#e0a83a', rib=.03, fin=1):
    p = [(r * 1.10, 0), (r * 1.12, .06 * r), (r * 1.0, .10 * r)] + [(r * (1.04 * math.cos(a) ** .82 + .02), r * (.12 + 1.12 * k * math.sin(a) ** 1.05)) for a in np.linspace(.05, 1.50, 9)]; lathe(x, y, z, p, col, layer, n, rib=rib, dens=.8); t = p[-1][1]
    if fin: lathe(x, y + t - .02 * r, z, [(r * .20, 0), (r * .15, .05 * r), (r * .05, .10 * r), (r * .12, .20 * r), (r * .12, .26 * r), (r * .03, .34 * r), (r * .07, .44 * r), (r * .02, .54 * r), (0.004, .82 * r)], gold, 'plaster', 8, dens=.6)
def chhatri(x, y, z, r, h, col, dcol=None, n=8, layer='stone', base=.35, ry=0, seg=10):
    """domed kiosk on pillars"""
    dcol = dcol or col
    with at(x, y, z, ry):
        rot = pi / n; lathe(0, 0, 0, [(r * 1.22, 0), (r * 1.22, base * .7), (r * 1.14, base)], col, layer, n, rot=rot); lathe(0, base, 0, [(r * 1.14, 0), (.01, .001)], col, layer, n, rot=rot, dens=.6)
        for i in range(n):
            a = 2 * pi * i / n + rot; column(math.sin(a) * r, base, math.cos(a) * r, h, r * .062 if n > 4 else r * .085, col, layer, 6)
            am = a + pi / n; w = 2 * r * math.sin(pi / n)
            with at(math.sin(am) * r * math.cos(pi / n), base, math.cos(am) * r * math.cos(pi / n), am): archwall(1, w, h * .42, w * .86, .01, h * .30, .10, col, layer, y0=h * .58, back=True, seg=seg, cusps=5, line=False)
        lathe(0, base + h, 0, [(r * 1.42, -.16 * r), (r * 1.42, -.12 * r), (r * 1.02, .06 * r), (r * 1.02, .20 * r)], col, layer, n * 2, rot=rot); lathe(0, base + h, 0, [(r * .3, .02), (r * 1.42, -.17 * r)], shade(col, .85), layer, n * 2, rot=rot, face=1); dome(0, base + h + .20 * r, 0, r * .92, dcol, 'plaster', 16)
def bangla(w, d, h, col, y, z, layer='plaster', gold='#e0a83a'):
    """curved Bengali roof over a balcony"""
    X = np.linspace(-1, 1, 13); rows = []
    for v in np.linspace(0, 1, 6): rows.append([(x * w / 2 * 1.12, y + h * (1 - .55 * x * x) * math.sin(v * pi / 2) ** .8 - .30 * h * x * x, z + d * 1.15 * math.cos(v * pi / 2)) for x in X])
    sheet(rows, col, layer, (0, 1, 1)); e = np.array(rows[0]); sheet([e - [0, .07, 0], e], shade(col, .85), layer, (0, 0, 1)); g = np.array(rows[-1]); g[:, 1] += .02; sheet([g, g + [0, .10, .02]], gold, 'plaster', (0, 0, 1), dens=.4)
    for x in (-.55, 0, .55): lathe(x * w / 2, y + h * (1 - .55 * x * x) - .1, z + .04, [(.07, 0), (.10, .12), (.03, .22), (.07, .32), (.004, .55)], gold, 'plaster', 6, dens=.4)
def jharokha(x, y, z, w, h, d, col, trim='#f3e3c0', roof=None, layer='stone', win=None):
    """hanging balcony with a pierced screen"""
    roof = roof or trim
    with at(x, y, z):
        for k in range(3): a, b = 1 - k * .26, 1 - (k + 1) * .26; sheet([[(-w / 2 * b, -.32 * (k + 1), 0), (-w / 2 * b, -.32 * (k + 1), d * b), (w / 2 * b, -.32 * (k + 1), d * b), (w / 2 * b, -.32 * (k + 1), 0)], [(-w / 2 * a, -.32 * k, 0), (-w / 2 * a, -.32 * k, d * a), (w / 2 * a, -.32 * k, d * a), (w / 2 * a, -.32 * k, 0)]], shade(col, .95 - k * .05), layer, (0, -.3, 1))
        box(0, 0, d / 2, w * 1.05, .10, d * 1.05, trim, 'plaster', skip='k'); rail = h * .30; j = 'jali'
        rect(-w / 2, .1, w / 2, rail, d, trim, j); [sheet([[(s * w / 2, .1, 0), (s * w / 2, .1, d)], [(s * w / 2, rail, 0), (s * w / 2, rail, d)]], trim, j, (s, 0, 0)) for s in (-1, 1)]; box(0, rail, d / 2, w * 1.04, .08, d * 1.04, trim, 'plaster', skip='k')
        n = 3; 
        for i in range(n + 1): column(-w / 2 + .06 + i * (w - .12) / n, rail + .08, d - .06, h * .82 - rail, .045, trim, 'plaster', 6)
        with at(0, 0, d - .03): archwall(n, (w - .1) / n, h * .24, (w - .1) / n * .82, .01, h * .16, .06, trim, 'plaster', y0=h * .72, back=False, seg=10, cusps=5, line=False)
        for s in (-1, 1): sheet([[(s * w / 2, h * .72, 0), (s * w / 2, h * .72, d)], [(s * w / 2, h * .96, 0), (s * w / 2, h * .96, d)]], trim, 'plaster', (s, 0, 0))
        rect(-w / 2 + .05, rail, w / 2 - .05, h * .9, .03, win or '#2a1710', 'plaster'); eave(-w * .62, w * .62, h * 1.0, 0, d * 1.35, trim, .16, 0, layer='plaster'); bangla(w * 1.02, d, h * .34, roof, h * .98, 0)
def window(x, y, z, w, h, trim, dark='#24130d', jali=1):
    t = np.linspace(0, 1, 15); X = x + (t - .5) * w; Y = y + h * .62 + h * .38 * np.maximum(0, foil(t, 5)); sheet([np.stack([X, X * 0 + y, X * 0 + z + .015], 1), np.stack([X, Y, X * 0 + z + .015], 1)], trim if jali else dark, 'jali' if jali else 'plaster', (0, 0, 1), uv=np.stack([np.stack([X, X * 0 + y], 1), np.stack([X, Y], 1)]) / 1.1)
    k = 1.16; X2 = x + (X - x) * k; Y2 = y + (Y - y) * 1.09; sheet([np.stack([X, Y, X * 0 + z + .03], 1), np.stack([X2, Y2, X * 0 + z + .03], 1)], trim, 'plaster', (0, 0, 1), dens=.6); [rect(min(x + s * w / 2, x + s * w / 2 * k), y, max(x + s * w / 2, x + s * w / 2 * k), y + h * .66, z + .03, trim, 'plaster', dens=.6) for s in (-1, 1)]; box(x, y - .1, z + .06, w * 1.25, .1, .14, trim, 'plaster', skip='bk', dens=.6)
def stairs(x, y0, z, w, steps, run, h, col, layer='stone', ry=0):
    with at(x, y0, z, ry):
        for i in range(steps): y = i * h; rect(-w / 2, y, w / 2, y + h, -i * run, shade(col, .92), layer); floor(-w / 2, -(i + 1) * run, w / 2, -i * run, y + h, col, layer)
def bunting(a, b, d, n, cols, s=.34):
    p = sag(a, b, d, n); tube(p, .012, '#3a2a20', 'plaster', 3, dens=.2)
    for i in range(n): q, r = p[i], p[i + 1]; e = r - q; m = (q + r) / 2; sheet([[m + [0, -s * 1.3, 0], m + [0, -s * 1.3, 0]], [q + e * .1, r - e * .1]], cols[i % len(cols)], 'plaster', None, sway=[[1, 1], [.05, .05]], dens=.6)
def garland(a, b, d, r=.075, n=14): tube(sag(a, b, d, n), r, '#ffffff', 'marigold', 6, dens=.5, sway=np.concatenate([[0], np.full(n - 1, .12), [0]])[:, None])
def drops(a, b, n, l, r=.05):
    a, b = np.array(a, float), np.array(b, float)
    for i in range(n): p = a + (b - a) * (i + .5) / n; tube([p, p - [0, l * .5, 0], p - [0, l, 0]], [r, r, r * 1.6], '#ffffff', 'marigold', 5, dens=.4, sway=np.array([[0], [.12], [.3]]))
def banner(x, y, z, w, h, col, ry=0, pole=1, edge='#e9b949', layer='cloth'):
    with at(x, y, z, ry):
        X, Y = np.meshgrid(np.linspace(-w / 2, w / 2, 6), np.linspace(0, 1, 9)); Z = np.sin(Y * 5 + X * 3) * .07 * (1 - Y); g = np.stack([X, Y * h, Z], 2); sw = (1 - Y) * .8; sheet(g, col, layer, (0, 0, 1), sway=sw); sheet(g - [0, 0, .01], col, layer, (0, 0, -1), sway=sw); e = g[:2].copy(); e[..., 2] += .012; sheet(e, edge, 'plaster', (0, 0, 1), sway=sw[:2], dens=.6)
        if pole: tube([(-w / 2 - .12, h + .02, 0), (w / 2 + .12, h + .02, 0)], .03, '#7a4a22', 'wood', 6, dens=.4)
def flagpole(x, y, z, h, col, w=1.5, fh=.9, ry=0, wind=1):
    tube([(x, y, z), (x, y + h, z)], [.045, .03], '#7a4a22', 'wood', 6, dens=.4); lathe(x, y + h, z, [(.03, 0), (.08, .08), (.02, .18), (.004, .34)], '#e0a83a', 'plaster', 6, dens=.4)
    with at(x, y + h - fh, z, ry):
        t = np.linspace(0, 1, 9); hh = fh * (1 - t * .92); X = t * w * wind; Z = np.sin(t * 7) * .10 * t; lo = np.stack([X, fh / 2 - hh / 2 - t * .12, Z], 1); hi = np.stack([X, fh / 2 + hh / 2 - t * .12, Z], 1); sw = np.tile(t * 1.5, (2, 1)); sheet([lo, hi], col, 'plaster', (0, 0, 1), sway=sw); sheet(np.stack([lo, hi]) - [0, 0, .008], col, 'plaster', (0, 0, -1), sway=sw)
def awning(x, y, z, w, d, col, col2, ry=0, h=2.6, drop=.5, poles=1):
    with at(x, y, z, ry):
        n = max(3, round(w / .5)); X = np.linspace(-w / 2, w / 2, n + 1)
        for i in range(n):
            c = col if i % 2 else col2; q = []
            for v in np.linspace(0, 1, 6): q.append([(X[i], h + drop * (1 - v) - math.sin(v * pi) * .16, -d / 2 + d * v), (X[i + 1], h + drop * (1 - v) - math.sin(v * pi) * .16, -d / 2 + d * v)])
            sw = np.array([[.1 * math.sin(v * pi)] * 2 for v in np.linspace(0, 1, 6)]); sheet(q, c, 'plaster', (0, 1, 0), sway=sw); sheet(np.array(q) - [0, .012, 0], c, 'plaster', (0, -1, 0), sway=sw); e = q[-1]; m = (X[i] + X[i + 1]) / 2; sheet([[(X[i], h - .24, d / 2), (m, h - .36, d / 2), (X[i + 1], h - .24, d / 2)], [e[0], (m, h, d / 2), e[1]]], c, 'plaster', (0, 0, 1), sway=[[.5] * 3, [0] * 3])
        if poles: [tube([(sx * (w / 2 - .1), 0, sz * (d / 2 - .1)), (sx * (w / 2 - .1), h + (drop if sz < 0 else 0), sz * (d / 2 - .1))], .045, '#c9552f', 'wood', 6, dens=.5) for sx in (-1, 1) for sz in (-1, 1)]
def pot(x, y, z, r, col='#b9623a', n=12, band=1):
    p = [(r * .42, 0), (r * .80, r * .28), (r * 1.0, r * .75), (r * .86, r * 1.22), (r * .46, r * 1.50), (r * .42, r * 1.62), (r * .60, r * 1.78)]; lathe(x, y, z, p, col, 'mud', n, dens=1.2, tile=1.2); lathe(x, y + r * 1.62, z, [(.60 * r, r * .16), (r * .3, r * .02)], shade(col, .35), 'plaster', n, dens=.4)
    if band: lathe(x, y + r * .70, z, [(r * 1.012, 0), (r * 1.012, r * .10)], '#f2e6d0', 'plaster', n, dens=.4)
def tree(x, y, z, h, r, tint='#a9c46a', trunk='#6b5138', sun=(0, 1, 0), seed=0, cards=70, flat=.62, sunc=(1.5, 1.25, .9), amb=(.34, .38, .42), lean=.4, puffs=6, size=1.5):
    """trunk, branches and crowns of leaf cards, shaded as if each crown were a ball"""
    q = random.Random(seed); s = np.array(sun, float); s /= np.linalg.norm(s)
    with at(x, y, z, q.uniform(0, 6)):
        top = np.array([lean * q.uniform(-1, 1), h * .56, lean * q.uniform(-1, 1)]); tube([(0, -.2, 0), (top[0] * .2, h * .2, top[2] * .3), (top[0] * .7, h * .42, top[2] * .6), top], np.array([.07, .05, .04, .03]) * h * .55, trunk, 'wood', 7, tile=2); C = []
        for i in range(puffs):
            a = i * 2.4 + q.uniform(-.4, .4); d = r * (.30 + .40 * (i / puffs)) if i else 0; c = np.array([math.cos(a) * d, h * .78 + q.uniform(-.10, .12) * h * (1 if i else 0) + (0 if i else r * .22), math.sin(a) * d]) + top * [1, 0, 1]; C.append(c); tube([top * [1, .86, 1], (top + c) / 2 + [0, -.1 * h, 0], c], np.array([.026, .018, .008]) * h * .6, trunk, 'wood', 5, dens=.5, tile=2)
        Rw = S.M[-1][:3, :3]; mid = np.mean(C, 0)
        for k in range(cards):
            c = C[k % puffs]; u = q.uniform(-1, 1); a = q.uniform(0, 2 * pi); rr = math.sqrt(1 - u * u); n = np.array([rr * math.cos(a), u, rr * math.sin(a)]); pr = r * .50 * (q.uniform(.55, 1)); p = c + n * pr * [1, flat, 1]; w = size * q.uniform(.75, 1.15) * r / 2.6; nn = n + np.array([q.uniform(-.7, .7) for _ in range(3)]); nn /= np.linalg.norm(nn); t = np.cross(nn, (0, 1, 0.01)); t /= np.linalg.norm(t); b = np.cross(t, nn); g = [[p - t * w - b * w, p + t * w - b * w], [p - t * w + b * w, p + t * w + b * w]]
            N = (p - mid); N /= np.linalg.norm(N) + 1e-6; N = N * .7 + n * .5; N /= np.linalg.norm(N); li = max(0., float((Rw @ N) @ s)) ** .8; dp = min(1, np.linalg.norm((p - mid) / [1, flat, 1]) / (r * .95)); L = (np.array(sunc) * li * (.35 + .65 * dp) + np.array(amb) * (.55 + .45 * N[1]) * (.35 + .65 * dp)) * rgb(tint) * q.uniform(.85, 1.12)
            S.nolit = 1; sheet(g, L / 2.5, 'leaf', None, uv=(1, 1), sway=.22 + .12 * q.random()); S.nolit = 0
def light(x, y, z, power, col, size=.12): S.lights.append((world((x, y, z)), power, rgb(col), size, S.group))
def people(x, z, y=0, ry=0, k='c'): p = world((x, y, z)); d = S.M[-1][:3, :3] @ np.array([math.sin(ry), 0, math.cos(ry)]); S.crowd.append([round(float(v), 2) for v in p] + [round(math.atan2(d[0], d[2]), 2), k])
# height fields
def vnoise(x, z, f, seed=0):
    x, z = np.asarray(x) * f + seed * 7.13, np.asarray(z) * f + seed * 3.7; i, j = np.floor(x), np.floor(z); u, v = x - i, z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); h = lambda a, b: np.modf(np.abs(np.sin(a * 127.1 + b * 311.7) * 43758.5453))[0]; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
def fbm(x, z, f, o=5, seed=0):
    s, a, t = 0, .5, 0
    for k in range(o): s = s + a * vnoise(x, z, f, seed + k); t += a; a *= .5; f *= 2.05
    return s / t
def ridge(z0, x0, x1, h, col, haze, amt, seed, f=.012, base=-6, d=60, nx=90, layer='sand', nz=7, wall=None):
    """a line of hills far away, already mixed with the colour of the air"""
    X, V = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(0, 1, nz)); top = h * (.30 + 1.0 * fbm(X, X * 0 + z0, f, 5, seed) ** 1.4 * 1.5); r = fbm(X, V * d, f * 5, 4, seed + 3); Y = base + (top - base) * V ** .75 * (.82 + .32 * r) ; Y[-1] = base + (top[0] - base) * (.86 + .2 * r[-1]); Z = z0 - V * d + (r - .5) * d * .5; n = np.gradient(Y, axis=1); sl = np.clip(.8 + n * .10 + (r - .5) * 1.1, .35, 1.25)[..., None]; g = np.clip((r - .42) * 5, 0, 1)[..., None]; c = (rgb(col[0]) * (1 - g) + rgb(col[1]) * g) * sl; c = c * (1 - amt) + rgb(haze) * amt; S.nolit = 1; sheet(np.stack([X, Y, Z], 2), '#ffffff', layer, (0, .3, 1), vcol=c / 2.5 * 1.35, tile=60); S.nolit = 0; return X[0], Y[-1], Z[-1]

# ---------------------------------------------------------------- light
RANGE = 4.0
def pack(size):
    """give every sheet its own rectangle in the light map"""
    P = [p for p in S.P if p['lit']]; base = []
    for p in P: c = p['p'].reshape(-1, 3); dz = np.maximum(0, np.maximum(c[:, 2] - 6, -58 - c[:, 2])); d = np.sqrt(c[:, 0] ** 2 + dz ** 2 + (c[:, 1] * .5) ** 2).min(); base.append((p['su'][-1], p['sv'][-1], p['d'] * min(1, 16 / max(d, 1))))
    lo, hi = .5, 60
    def go(k, place=False):
        s = [(max(2, min(size - 4, math.ceil(a * k * d) + 1)), max(2, min(size - 4, math.ceil(b * k * d) + 1)), i) for i, (a, b, d) in enumerate(base)]; x = 6; y = 1; row = 0; out = {}
        for w, h, i in sorted([(max(a, b), min(a, b), i) for a, b, i in s], key=lambda t: (-t[1], -t[0])):
            if x + w + 2 > size: x = 1; y += row + 2; row = 0
            if y + h + 1 > size: return None
            out[i] = (x, y, w, h); x += w + 2; row = max(row, h)
        return out, s
    for _ in range(18):
        m = (lo + hi) / 2
        if go(m): lo = m
        else: hi = m
    out, s = go(lo); print('light map %d: %d sheets, %.1f texels/m' % (size, len(P), lo), flush=True)
    for i, p in enumerate(P):
        x, y, w, h = out[i]; a, b, _ = s[i]; tr = (w, h) != (a, b); U = p['su'] / max(p['su'][-1], 1e-6); V = p['sv'] / max(p['sv'][-1], 1e-6); U, V = np.meshgrid(U, V); q = np.stack([V, U] if tr else [U, V], 2); p['lm'] = (np.array([x, y]) + .5 + q * (np.array([w, h]) - 1)) / size
    for p in S.P:
        if not p['lit']: p['lm'] = np.full(p['p'].shape[:2] + (2,), 2.5 / size)       # a corner kept at full white
def merged():
    V, U, C, L, E, F, lit, sh = [], [], [], [], [], [], [], []; o = 0
    for p in S.P:
        r, c = p['p'].shape[:2]; n = r * c; V.append(p['p'].reshape(-1, 3)); U.append(p['uv'].reshape(-1, 2)); C.append(np.concatenate([p['c'].reshape(-1, 3), np.full((n, 1), p['l'])], 1)); L.append(p['lm'].reshape(-1, 2)); E.append(np.stack([p['sw'].ravel(), np.full(n, p['em'])], 1)); a = (np.arange(r - 1)[:, None] * c + np.arange(c - 1)[None]).ravel() + o; F.append(np.stack([a, a + 1, a + c + 1, a + c], 1)); lit.append(np.full(len(a), p['lit'])); sh.append(np.full(len(a), p['l'] == LAYER['leaf'])); o += n
    return [np.concatenate(x) for x in (V, U, C, L, E, F, lit, sh)]
def bake(name, out, size=2048, sky=((.45, .62, 1.0), (1, .85, .7)), skyS=1., sun=None, spp=96, groups=(None,), key=None):
    """sun: (direction to the sun, strength, colour, angular size)"""
    import bpy
    from mathutils import Vector
    pack(size); V, U, C, L, E, F, lit, leafy = merged(); avg = np.array(json.load(open(out + '/surf.json')))
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.max_bounces = 5; cy.diffuse_bounces = 4; cy.sample_clamp_indirect = 4; cy.use_light_tree = True; cy.caustics_reflective = cy.caustics_refractive = False; cy.transparent_max_bounces = 8
    vv = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); alb = np.clip(C[:, :3] * avg[C[:, 3].astype(int)], 0, .85)
    def obj(nm, sel, leaf=False):
        f = F[sel]; me = bpy.data.meshes.new(nm); used, inv = np.unique(f, return_inverse=True); f2 = inv.reshape(-1, 4); me.vertices.add(len(used)); me.vertices.foreach_set('co', vv[used].astype('f4').ravel()); me.loops.add(f2.size); me.loops.foreach_set('vertex_index', f2.astype('i4').ravel()); me.polygons.add(len(f2)); me.polygons.foreach_set('loop_start', np.arange(0, f2.size, 4, dtype='i4')); me.update(calc_edges=True)
        uv = me.uv_layers.new(name='lm'); uv.data.foreach_set('uv', L[f].astype('f4').ravel()); ca = me.color_attributes.new('alb', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', np.concatenate([alb[f].reshape(-1, 3), np.ones((f.size, 1))], 1).astype('f4').ravel()); o = bpy.data.objects.new(nm, me); sc.collection.objects.link(o); m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; O = N('ShaderNodeOutputMaterial'); D = N('ShaderNodeBsdfDiffuse'); A = N('ShaderNodeVertexColor'); A.layer_name = 'alb'; nt.links.new(A.outputs[0], D.inputs[0])
        if leaf: T = N('ShaderNodeBsdfTransparent'); X = N('ShaderNodeMixShader'); X.inputs[0].default_value = .5; nt.links.new(T.outputs[0], X.inputs[1]); nt.links.new(D.outputs[0], X.inputs[2]); nt.links.new(X.outputs[0], O.inputs[0])
        else: nt.links.new(D.outputs[0], O.inputs[0])
        me.materials.append(m); return o, m
    main, mm = obj('main', lit)
    if (leafy).any(): obj('leaf', leafy, True)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; bg.inputs[1].default_value = skyS; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(sp.outputs[2], r.inputs[0]); e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*sky[1], 1); e[1].position = .55; e[1].color = (*sky[0], 1); nt.links.new(r.outputs[0], bg.inputs[0])
    if sun:
        d, st, col, ang = sun; l = bpy.data.lights.new('sun', 'SUN'); l.energy = st; l.color = rgb(col); l.angle = ang; o = bpy.data.objects.new('sun', l); sc.collection.objects.link(o); o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat('Z', 'Y').to_euler()
    LO = []
    for p, pw, col, sz, g in S.lights: l = bpy.data.lights.new('p', 'POINT'); l.energy = pw; l.color = col; l.shadow_soft_size = sz; o = bpy.data.objects.new('p', l); sc.collection.objects.link(o); o.location = (p[0], -p[2], p[1]); LO.append((o, g))
    img = bpy.data.images.new('lm', size, size, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'; n = mm.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; mm.node_tree.nodes.active = n; bpy.ops.object.select_all(action='DESELECT'); main.select_set(True); bpy.context.view_layer.objects.active = main; from PIL import Image
    cov = np.zeros((size, size), bool); 
    for p in S.P:
        if p['lit']: a = p['lm'].reshape(-1, 2) * size; x0, y0 = np.floor(a.min(0) + .01).astype(int); x1, y1 = np.floor(a.max(0) + .01).astype(int); cov[y0:y1 + 1, x0:x1 + 1] = 1
    def run(kind, s):
        cy.samples = s; bpy.ops.object.bake(type='DIFFUSE', pass_filter={kind}, margin=0, use_clear=True); a = np.empty(size * size * 4, 'f4'); img.pixels.foreach_get(a); return a.reshape(size, size, 4)[..., :3].copy()
    def dil(a, m, k=3):       # push the edge colour out over the gaps
        a = a.copy(); m = m.copy()
        for _ in range(k):
            s = np.zeros_like(a); c = np.zeros(m.shape)
            for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): s += np.roll(a * m[..., None], d, ax); c += np.roll(m, d, ax)
            f = ~m & (c > 0); a[f] = s[f] / c[f][:, None]; m |= f
        return a
    def smooth(a, it):         # quiet the noise, never across a border or a real edge
        cid = np.zeros((size, size), 'i4'); 
        for i, p in enumerate(S.P):
            if p['lit']: b = p['lm'].reshape(-1, 2) * size; x0, y0 = np.floor(b.min(0) + .01).astype(int); x1, y1 = np.floor(b.max(0) + .01).astype(int); cid[y0:y1 + 1, x0:x1 + 1] = i + 1
        for step in ([1, 2, 1] * 3)[:it]:
            lum = a.mean(2); s = a.copy(); c = np.ones((size, size), 'f4')
            for ax in (0, 1):
                for d in (-step, step): b = np.roll(a, d, ax); k = (np.roll(cid, d, ax) == cid) * np.exp(-((np.roll(lum, d, ax) - lum) / (.12 * lum + .02)) ** 2); s += b * k[..., None]; c += k
            a = s / c[..., None]
        return a
    for gi, g in enumerate(groups):
        for o, gg in LO: o.hide_render = g is not None and gg > g
        t = time.time(); dr = run('DIRECT', max(24, spp // 2)); ind = run('INDIRECT', spp); a = smooth(ind, 6) + smooth(dr, 2 if sun else 5); a = dil(a, cov); a[:5, :5] = 0; a[0:5, 0:5] = 2.5
        print(name, gi, 'baked %.0fs' % (time.time() - t), 'mean', a[cov].mean(0).round(3), 'p99', np.percentile(a[cov], 99).round(2), flush=True)
        q = np.sqrt(np.clip(a / RANGE, 0, 1)); q = q + (np.random.default_rng(1).random(q.shape) - .5) / 255; Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{name}-lm{gi}.webp', quality=90, method=4)
    write(name, out, V, U, C, L, E, F)
def write(name, out, V, U, C, L, E, F):
    lo, hi = V.min(0), V.max(0); pq = np.round((V - lo) / (hi - lo) * 65535).astype('<u2'); ex = np.zeros((len(V), 4), 'u1'); ex[:, 0] = np.clip(E[:, 0] * 100, 0, 255); ex[:, 1] = np.clip(E[:, 1] * 10, 0, 255); cs = np.where(C[:, :3] <= .0031308, C[:, :3] * 12.92, 1.055 * np.maximum(C[:, :3], 1e-6) ** (1 / 2.4) - .055); col = np.concatenate([np.clip(cs, 0, 1) * 255 + .5, C[:, 3:]], 1).astype('u1'); tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]], 1).reshape(-1, 3); a, b, c = V[tri[:, 0]], V[tri[:, 1]], V[tri[:, 2]]; tri = tri[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-7]
    hd = json.dumps(dict(v=len(V), i=tri.size, lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), range=RANGE, crowd=S.crowd, marks=S.marks)).encode(); hd += b' ' * (-(len(hd) + 4) % 8)
    pq4 = np.concatenate([pq, np.zeros((len(V), 1), '<u2')], 1)
    with open(f'{out}/{name}.fort', 'wb') as f: f.write(struct.pack('<I', len(hd)) + hd + pq4.astype('<u2').tobytes() + U.astype('<f2').tobytes() + np.round(L * 65535).astype('<u2').tobytes() + col.tobytes() + ex.tobytes() + tri.astype('<u4').tobytes())
    print(name, len(V), 'verts', tri.size // 3, 'tris', os.path.getsize(f'{out}/{name}.fort') // 1024, 'KB', '%.0fs' % (time.time() - T0), flush=True)
