"""Builds the four places of plan.py and works out the light in them.
  python places.py ../models [air mahal metro fort] [--bake] [--fast]     (needs bpy, scipy, Pillow)
Light is path traced by Blender's Cycles and kept as three grey pictures, one a light: the sun and sky (in the metro: the train's lamps), the lamps, the alarm lights. The game colours and mixes them live, so the power can fail and the train can arrive."""
import sys, json, numpy as np
from mesh import Mesh, write, rng
from plan import P, HT
TEX = dict(terr=3.0, gran=3.0, pane=2.4, slat=1.2, mtile=2.4, wtile=2.4, bunk=2.4, bfloor=4.0, asph=2.6, acou=2.4, navy=2.4, grat=1.0, ivory=2.4, carve=2.4, gild=2.0, lawnm=2.0, rug=1.4, hull=2.4, deck=1.6, lino=2.0, mint=2.4, dado=2.4, panelt=1.2, rubber=2.0, rock=3.2, dirt=2.6, stone=3.4, fresco=3.4, marble=3.0, checker=2.4, plank=1.6, parquet=1.8, concrete=3.0, carpet=1.6, tilef=1.2, green=2.3, rose=2.3, red=2.3, blue=2.3, plaster=2.6, brick=2.6, tile=1.2, panel=1.2, wood=1.2)
DW, DH = 1.0, 2.14
AW = dict(a=1.5, a2=2.2, a4=4.4, S=1.9)      # how wide the open arches are
# how the openings are framed, by wall: material, colour, thickness
FRAME = dict(pane=('metal', '#3a3f42'), mtile=('steel', '#c4c8c8'), wtile=('metal', '#5a6264'), bunk=('metal', '#4a504c'), slat=('metal', '#2a2624'), ivory=('gold', '#c79a4c'), carve=('cloth', '#d8a07c'), hull=('metal', '#52625a'), panelt=('metal', '#8d9296'), brick=('metal', '#4a544c'), tile=('metal', '#4a544c'), mint=('enamel', '#8f9a88'), rock=('wood', '#a08a70'), stone=('cloth', '#b08a68'), fresco=('cloth', '#b08a68'))
def bump(p):
    """smooth 3D noise 0..1 that depends on the place only, so that neighbouring faces of rock meet"""
    x, y, z = p.T; v = np.sin(x * 1.9 + np.sin(z * 1.3) * 1.4) * np.sin(y * 2.3 + x * .7 + 1) + np.sin(z * 2.1 + np.sin(y * 1.7) * 1.2 + 2) * np.sin(x * 1.1 - y * 1.9) + .55 * np.sin(x * 4.7 + y * 3.1) * np.sin(z * 4.3 - y * 3.7 + 1) + .3 * np.sin(x * 9.1 + z * 2) * np.sin(z * 8.3 + y * 7.7); return np.clip(.5 + v * .30, 0, 1)
def rockwork(V, b, h, doors):
    """push the skin of a tunnel inwards; nothing moves around the openings or on the floor"""
    x0, z0, x1, z1 = b; w = lambda t: np.clip(1 - np.maximum(t, 0) / .5, 0, 1); d = np.stack([w(V[:, 0] - x0) - w(x1 - V[:, 0]), -w(h - V[:, 1]) * .9, w(V[:, 2] - z0) - w(z1 - V[:, 2])], 1); a = .06 + .34 * bump(V)
    for x, z, *_ in doors: q = np.clip((np.hypot(V[:, 0] - x, V[:, 2] - z) - .85) / .8, 0, 1); a = a * q
    return V + d * a[:, None]
class Atlas:
    """every big flat surface gets its own rectangle in the light picture"""
    def __init__(s, size): s.S = size; s.r = []
    def add(s, w, h): s.r.append((w, h)); return len(s.r) - 1
    def pack(s):
        lo, hi = 6., 90.
        for _ in range(18):
            d = (lo + hi) / 2; ok = s.tryp(d)
            if ok: lo = d; s.out = ok; s.d = d
            else: hi = d
        return s.d
    def tryp(s, d):
        x = y = rowh = 0; out = {}; q = [(int(np.ceil(h * d)) + 5, int(np.ceil(w * d)) + 5, i) for i, (w, h) in enumerate(s.r)]; q.sort(reverse=True)
        for h, w, i in q:
            if w > s.S: return None
            if x + w > s.S: x = 0; y += rowh; rowh = 0
            if y + h > s.S: return None
            out[i] = (x + 2.5, y + 2.5, s.r[i][0] * d, s.r[i][1] * d); x += w; rowh = max(rowh, h)
        return out
def segs(a, b, cuts):
    """what is left of a..b after taking out the cuts"""
    out = []; p = a
    for c0, c1 in sorted(cuts):
        if c0 > p: out.append((p, c0))
        p = max(p, c1)
    if p < b: out.append((p, b))
    return out
def build(name, size=3072):
    D = P[name]; A = Atlas(size); arch = {}; trim = {}; wins = []
    def face(room, tex, o, u, v, w, h):
        """flat surface from corner o along unit vectors u, v"""
        if w < .01 or h < .01: return
        o, u, v = (np.array(q, float) for q in (o, u, v)); n = np.cross(u, v); i = A.add(w, h); k = TEX.get(tex, 1.5); C = [(0, 0), (w, 0), (w, h), (0, h)]; pr = [o @ np.abs(u), o @ np.abs(v)]; su = np.sign(u.sum()); sv = np.sign(v.sum())
        if tex == 'rock':
            nu, nv = max(1, int(np.ceil(w / .3))), max(1, int(np.ceil(h / .3))); a, b = (q.ravel() for q in np.meshgrid(np.linspace(0, w, nu + 1), np.linspace(0, h, nv + 1))); P0 = o + np.outer(a, u) + np.outer(b, v); q = D['rooms'][room]; bb = q['b']; bb = (bb[0] + HT, bb[1] + HT, bb[2] - HT, bb[3] - HT); f = lambda p: rockwork(p, bb, q['h'], D['doors']); V = f(P0); e = 1e-3; N = np.cross(f(P0 + u * e) - V, f(P0 + v * e) - V); N /= np.linalg.norm(N, axis=1, keepdims=True); k0 = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]).ravel(); F = np.concatenate([np.stack([k0, k0 + 1, k0 + nu + 2], 1), np.stack([k0, k0 + nu + 2, k0 + nu + 1], 1)])
            arch.setdefault((room, tex), []).append(dict(V=V, N=N, U=np.stack([(pr[0] + su * a) / k, (pr[1] + sv * b) / k], 1), i=i, C=np.stack([a, b], 1), wh=(w, h), F=F)); return
        arch.setdefault((room, tex), []).append(dict(wh=(w, h), F=np.array([[0, 1, 2], [0, 2, 3]]), V=np.array([o + u * a + v * b for a, b in C]), N=np.tile(n, (4, 1)), U=np.array([((pr[0] + su * a) / k, (pr[1] + sv * b) / k) for a, b in C]), i=i, C=C))
    for rn, r in D['rooms'].items():
        x0, z0, x1, z1 = r['b']; h = r['h']; T = trim.setdefault(rn, Mesh()); X0, Z0, X1, Z1 = x0 + HT, z0 + HT, x1 - HT, z1 - HT
        face(rn, r['floor'], (X0, 0, Z1), (1, 0, 0), (0, 0, -1), X1 - X0, Z1 - Z0); sky = r['ceil'] == 'sky'; face(rn, r['ceil'], (X0, h, Z0), (1, 0, 0), (0, 0, 1), X1 - X0, Z1 - Z0) if not sky else None
        for side in 'nswe':
            ax = 'x' if side in 'ns' else 'z'; at = dict(n=z0, s=z1, w=x0, e=x1)[side]; a, b = (X0, X1) if ax == 'x' else (Z0, Z1); I = dict(n=Z0, s=Z1, w=X0, e=X1)[side]; inn = dict(n=(0, 0, 1), s=(0, 0, -1), w=(1, 0, 0), e=(-1, 0, 0))[side]
            pt = (lambda t, y, d=0: (t, y, I + d * inn[2])) if ax == 'x' else (lambda t, y, d=0: (I + d * inn[0], y, t)); fwd = side in 'ne' and side == 'n' or side == 'e'; fl = side in ('n', 'e')   # direction in which "right" goes when you look at the wall
            U = np.array((1, 0, 0) if ax == 'x' else (0, 0, 1), float) * (1 if side in 'ne' else -1)
            U = U if side in ('n', 's') else -U * -1 if side == 'e' else -U * -1
            def wall(tex, t0, t1, y0, y1, d=0):
                u = np.array((1., 0, 0) if ax == 'x' else (0, 0, 1.)); o = pt(t0, y0, d)
                if np.cross(u, (0, 1, 0)) @ np.array(inn) < 0: u = -u; o = pt(t1, y0, d)
                face(rn, tex, o, u, (0, 1, 0), t1 - t0, y1 - y0)
            def bar(t0, t1, y, hh, d, mat='wood', c='#ffffff', r_=.008, off=0):
                w = t1 - t0; p = pt((t0 + t1) / 2, y, d / 2 + off); T.box(mat, *((w, hh, d) if ax == 'x' else (d, hh, w)), *p, c, r_)
            op = []; 
            for x, z, k, kind in D['doors']:
                q, t = (z, x) if k == 'x' else (x, z)
                if k == ax and abs(q - at) < .01 and a < t < b: wd = AW.get(kind, DW); op.append((t - wd / 2, t + wd / 2, 0, (3.1 if kind == 'a4' else 2.35) if kind[0] == 'a' else 2.2 if kind == 'S' else DH, kind))
            for x, z, s in D['windows']:
                q, t = (z, x) if s in 'ns' else (x, z)
                if s == side and abs(q - at) < .01 and a < t < b: ww, y0, y1 = D.get('wins', {}).get((x, z), D['win']); op.append((t - ww / 2, t + ww / 2, y0, y1, 'w'))
            wn = r['wain']; wl = r['wall']; fm = FRAME.get(wl); low = 'tile' if wl == 'tile' else 'dado' if wl == 'mint' else 'panelt' if wl == 'panelt' else 'wood'; hi = 'plaster' if r['wall'] == 'tile' else 'wood' if r['wall'] == 'panel' else r['wall']
            for t0, t1 in segs(a, b, [(o[0], o[1]) for o in op]):
                if wn: wall(low, t0, t1, 0, wn); wall(hi, t0, t1, wn, h)
                else: wall(hi, t0, t1, 0, h)
                if low == 'wood' and wn:
                    L = t1 - t0; n = max(1, round(L / .62))
                    if L > .3:
                        for i in range(n):
                            c = t0 + (i + .5) * L / n; w2 = L / n - .13
                            if w2 > .12:
                                for yy in (.24, wn - .13): bar(c - w2 / 2, c + w2 / 2, yy, .022, .016)
                                for s in (-1, 1): p = pt(c + s * w2 / 2, .24, .008); T.box('wood', *((.022, wn - .35, .016) if ax == 'x' else (.016, wn - .35, .022)), *p, r=.005)
                    bar(t0, t1, wn - .03, .05, .045, r_=.014)
                elif wn: bar(t0, t1, wn - .02, .04, .02, 'enamel', '#3a5a50'); bar(t0, t1, 0, .09, .02, 'enamel', '#2c3a34') if wl == 'mint' else 0
                elif fm and wl in ('ivory', 'carve'): bar(t0, t1, 0, .22, .05, *fm, .015)
                elif fm and wl in ('pane', 'mtile', 'wtile', 'bunk', 'slat'): bar(t0, t1, 0, .10, .018, 'metal', '#2c3032', .005)
                elif wl == 'panelt': bar(t0, t1, 0, .12, .02, *fm, .006); bar(t0, t1, h - .06, .06, .05, *fm, .01)
                if r['skirt'] and rn not in ('lift',) and low == 'wood' and r['wall'] not in ('brick', 'plaster'): bar(t0, t1, 0, .16, .026, r_=.01)
            if not fm and wl != 'panel' and wn: bar(a, b, h - .10, .10, .10, 'enamel', '#8a8272', .03); bar(a, b, h - .17, .07, .045, 'enamel', '#8a8272', .02); bar(a, b, h - .52, .035, .022, 'wood')
            for t0, t1, y0, y1, kind in op:
                if y1 < h: 
                    if y1 < wn: wall(low, t0, t1, y1, wn); wall(hi, t0, t1, wn, h)
                    else: wall(hi, t0, t1, y1, h)
                if kind == 'w':
                    if wn and wn > y0: wall(low, t0, t1, 0, y0)
                    elif wn: wall(low, t0, t1, 0, wn); wall(hi, t0, t1, wn, y0)
                    else: wall(hi, t0, t1, 0, y0)
                dp = -.22 if kind == 'w' else -HT; tex = wl if fm and wl not in ('brick', 'tile', 'mint', 'rock') else 'plaster' if kind == 'w' and wl in ('brick', 'plaster', 'tile', 'mint') else 'wood'; tex = 'stone' if tex == 'fresco' else tex; o = np.array(inn, float); u = np.array((1., 0, 0) if ax == 'x' else (0, 0, 1.))
                for t, sg in ((t0, 1), (t1, -1)):    # sides of the opening, facing each other
                    p = np.array(pt(t, y0, dp)); q = o * 1.; n = np.cross(q, (0, 1, 0)); 
                    if n @ (u * sg) < 0: p = np.array(pt(t, y0, 0)); q = -o
                    face(rn, tex, p, q, (0, 1, 0), -dp, y1 - y0)
                for y, sg in ((y1, -1),) + (((y0, 1),) if kind == 'w' else ()):
                    p = np.array(pt(t0, y, dp)); e = u
                    if np.cross(e, o)[1] * sg < 0: p = np.array(pt(t1, y, dp)); e = -u
                    face(rn, tex, p, e, o, t1 - t0, -dp)
                cm, cc = fm or ('wood', '#ffffff'); cw = .11 if wl != 'rock' else .2; rnd_ = kind == 'w' and D.get('glaze') == 'r'
                if rnd_:      # a porthole: a plate with a round hole, a brass ring, two hinges
                    W_ = t1 - t0; H = y1 - y0; c0 = np.array(pt((t0 + t1) / 2, (y0 + y1) / 2, .004)); ang = dict(n=0, s=np.pi, w=np.pi / 2, e=-np.pi / 2)[side]; q = Mesh(); R0 = min(W_, H) / 2 - .02
                    def plate(u_, v_): a_ = u_ * 2 * np.pi; ca, sa = np.cos(a_), np.sin(a_); k_ = 1 / np.maximum(np.abs(ca), np.abs(sa)); e_ = (R0 * (1 - v_) + v_ * k_ * (W_ / 2 + .05)); return np.stack([ca * e_, sa * e_, 0 * u_], -1)
                    q.grid('metal', plate, 48, 2, '#5c6c64', (2, .3), flip=True); a_ = np.linspace(0, 2 * np.pi, 33); q.tube('metal', np.stack([np.cos(a_) * (R0 + .02), np.sin(a_) * (R0 + .02), 0 * a_ + .02], 1), .03, '#b08a48', 8); q.tube('metal', np.stack([np.cos(a_) * (R0 - .01), np.sin(a_) * (R0 - .01), 0 * a_ - .10], 1), .02, '#8a6a38', 6)
                    for a_ in np.arange(8) * np.pi / 4 + .39: q.lathe('metal', [(.014, 0), (.011, .009), (0, .011)], np.cos(a_) * (R0 + .02), np.sin(a_) * (R0 + .02), .045, '#8a6a38', 6, rx=np.pi / 2)
                    T.put(q, *c0, ang); g = Mesh().quad('glass', (-W_ / 2, -H / 2, 0), (W_ / 2, -H / 2, 0), (W_ / 2, H / 2, 0), (-W_ / 2, H / 2, 0), [[0, 0], [W_, 0], [W_, H], [0, H]]); T.put(g, *pt((t0 + t1) / 2, (y0 + y1) / 2, -.17), ang); wins.append(dict(p=[round(float(q_), 3) for q_ in pt((t0 + t1) / 2, y0, -.12)], w=W_, h=H, n=list(inn), room=rn, nx=1, ny=1)); continue
                if kind[0] == 'a' and wl in ('ivory', 'carve'):       # cusped arch
                    W_ = t1 - t0; ang = dict(n=0, s=np.pi, w=np.pi / 2, e=-np.pi / 2)[side]; top_ = 3.08 if kind == 'a4' else 2.33; y_ = lambda x_: top_ - .62 * np.abs(x_ / (W_ / 2)) ** 2.2 - .05 * np.abs(np.cos(np.abs(x_) / (W_ / 2) * np.pi * 2.5)); q = Mesh(); xx = lambda u_: (u_ - .5) * W_
                    q.grid('cloth', lambda u_, v_: np.stack([xx(u_), y_(xx(u_)) * (1 - v_) + (top_ + .03) * v_, 0 * u_], -1), 40, 2, '#d8a07c', (W_, .5)); q.grid('cloth', lambda u_, v_: np.stack([xx(u_), y_(xx(u_)), -.12 * (1 - v_)], -1), 40, 1, '#b87e5c', (W_, .2), flip=False); q.tube('gold', [(x_, y_(x_), .012) for x_ in np.linspace(-W_ / 2, W_ / 2, 41)], .022, '#d8a94a', 6); T.put(q, *pt((t0 + t1) / 2, 0, .012), ang)
                for t in (t0 - cw / 2, t1 + cw / 2): bar(t - cw / 2, t + cw / 2, y0 if kind == 'w' else 0, y1 - y0 + .0, .035, cm, cc, .01); bar(t - .012, t + .012, y0 if kind == 'w' else 0, y1 - y0, .05, cm, cc, .008)
                bar(t0 - cw - .02, t1 + cw + .02, y1, cw + .01, .045, cm, cc, .012); bar(t0 - cw - .04, t1 + cw + .04, y1 + cw, .035, .075, cm, cc, .012)
                if kind == 'w':
                    bar(t0 - cw - .03, t1 + cw + .03, y0 - .05, .05, .12, cm, cc, .014); H = y1 - y0; W_ = t1 - t0; m = Mesh(); nx, ny = (1, 1) if D.get('glaze') == 'b' else (max(2, round(W_ / 1.3)), max(1, round(H / 1.6))); wc = '#d8d0c0' if (cm, cc) == ('wood', '#ffffff') or wl in ('mint',) else '#e8c078' if wl in ('ivory', 'carve') else '#6a7276'; wm = 'wood' if wc == '#d8d0c0' else 'metal'
                    for i in range(nx + 1): m.box(wm, .05 if i in (0, nx) else .028, H, .04, -W_ / 2 + i * W_ / nx, 0, 0, wc, .006)
                    for j in range(ny + 1): m.box(wm, W_, .06 if j in (0, ny) else .028, .036, 0, j * H / ny - (.03 if j else 0), 0, wc, .006)
                    ang = dict(n=0, s=np.pi, w=np.pi / 2, e=-np.pi / 2)[side]; T.put(m, *pt((t0 + t1) / 2, y0, -.15), ang); g = Mesh().quad('glass', (-W_ / 2, 0, 0), (W_ / 2, 0, 0), (W_ / 2, H, 0), (-W_ / 2, H, 0), [[0, 0], [W_, 0], [W_, H], [0, H]]); T.put(g, *pt((t0 + t1) / 2, y0, -.17), ang); wins.append(dict(p=[round(float(q), 3) for q in pt((t0 + t1) / 2, y0, -.12)], w=W_, h=H, n=list(inn), room=rn, nx=nx, ny=ny))
        if rn in ():       # ceiling beams
            nx, nz = max(1, round((x1 - x0) / 4)), max(1, round((z1 - z0) / 4))
            for i in range(1, nx): T.box('wood', .22, .2, Z1 - Z0, x0 + (x1 - x0) * i / nx, h - .2, (z0 + z1) / 2, r=.02)
            for i in range(1, nz): T.box('wood', X1 - X0, .16, .18, (x0 + x1) / 2, h - .16, z0 + (z1 - z0) * i / nz, r=.02)
        if name in ('cellar', 'hold') and rn in ('passage', 'boiler', 'laundry', 'kitchen', 'engine', 'pump') or name == 'ward' and rn in ('morgue', 'corridor'):
            for j in range(3): xx = x0 + .35 + j * .2; L_ = X1 - X0 > Z1 - Z0; T.tube('metal', [((xx, h - .2 - j * .05, z) if not L_ else (z, h - .2 - j * .05, xx - x0 + z0)) for z in (np.linspace(X0, X1, 8) if L_ else np.linspace(Z0, Z1, 8))], [.07, .05, .035][j], ['#5a4a40', '#8a5a3a', '#6a6a64'][j], 12)
        if wl == 'hull' and r['ceil'] == 'hull':       # ribs of the hull, every 1.6 m across the ceiling and down the walls where there is no opening
            L_ = X1 - X0 > Z1 - Z0; a, b = (X0, X1) if L_ else (Z0, Z1); n = max(1, round((b - a) / 1.6)); busy = [(x if L_ else z) for x, z, k, *_ in D['doors'] if (k == 'x') == L_ and x0 - .1 < x < x1 + .1 and z0 - .1 < z < z1 + .1] + [(x if L_ else z) for x, z, sd in D['windows'] if (sd in 'ns') == L_ and x0 - .1 < x < x1 + .1 and z0 - .1 < z < z1 + .1]; big = 1.75 if D.get('open') and rn == 'prom' else .75
            for i in range(1, n):
                t = a + (b - a) * i / n; T.box('metal', *((.07, .12, Z1 - Z0) if L_ else (X1 - X0, .12, .07)), *((t, h - .12, (z0 + z1) / 2) if L_ else ((x0 + x1) / 2, h - .12, t)), '#5c6c64', .01)
                if all(abs(t - q) > big for q in busy):
                    for q in ((Z0 + .035, Z1 - .035) if L_ else (X0 + .035, X1 - .035)): T.box('metal', .07, h - .1, .07, *((t, 0, q) if L_ else (q, 0, t)), '#5c6c64', .01)
        if D.get('ribs') and wl == 'panelt':
            n = max(1, round((X1 - X0) / 2.4))
            for i in range(1, n): T.box('metal', .05, .04, Z1 - Z0, X0 + (X1 - X0) * i / n, h - .04, (z0 + z1) / 2, '#8d9296', .01)
            for z in (Z0 + .55, Z1 - .55): T.tube('metal', [(x, h - .42, z) for x in np.linspace(X0, X1, 5)], .013, '#a8acae', 8)
    d = A.pack(); ch = []; print(name, 'light map', round(d, 1), 'px/m', len(A.r), 'surfaces')
    rect = {}
    for (rn, tex), L in arch.items():
        V = []; N = []; U = []; U2 = []; F = []
        for q in L:
            x, y, w, h = A.out[q['i']]; a, b = q['wh']; o = sum(map(len, V)); V.append(q['V']); N.append(q['N']); U.append(q['U']); U2.append(np.array([((x + c[0] / a * w) / size, (y + c[1] / b * h) / size) for c in q['C']])); F += (np.asarray(q['F']) + o).tolist()
        U = np.concatenate(U); U -= np.floor(U.min(0)); n = len(U); ch.append(dict(r=rn, m='A:' + tex, V=np.concatenate(V), N=np.concatenate(N), U=U, U2=np.concatenate(U2), C=np.full((n, 4), 255), F=F))
    for rn, T in trim.items():
        for m in T.p: V, N, U, C, F = T.get(m); ch.append(dict(r=rn, m=m, V=V, N=N, U=U, C=C, F=F))
    return D, A, ch, wins
def nav(D, props, step=.125):
    """distance to the nearest solid thing (red), walls that block sight (green), room number (blue)"""
    from scipy.ndimage import distance_transform_edt as edt
    b = np.array([r['b'] for r in D['rooms'].values()]); x0, z0 = b[:, :2].min(0) - .5; x1, z1 = b[:, 2:].max(0) + .5; nx, nz = int(np.ceil((x1 - x0) / step)), int(np.ceil((z1 - z0) / step)); X, Z = np.meshgrid(x0 + (np.arange(nx) + .5) * step, z0 + (np.arange(nz) + .5) * step); free = np.zeros((nz, nx), bool); room = np.zeros((nz, nx), int)
    for i, r in enumerate(D['rooms'].values()): a = r['b']; k = (X > a[0] + HT) & (X < a[2] - HT) & (Z > a[1] + HT) & (Z < a[3] - HT); free |= k; room[k] = i + 1
    for x, z, ax, kind in D['doors']:
        if kind == 'D': continue
        w = AW.get(kind, DW) / 2; k = (np.abs((X if ax == 'x' else Z) - (x if ax == 'x' else z)) < w) & (np.abs((Z if ax == 'x' else X) - (z if ax == 'x' else x)) <= HT + step); free |= k
    walls = ~free; solid = walls.copy(); foot = {}; top = {}; hh = np.zeros((nz, nx)); sh = D.get('shrink', 0)
    for c in props:
        V = c['V']; top[c['n']] = max(top.get(c['n'], 0), V[:, 1].max()); t = c['F']; y_ = V[:, 1][t]; k = V[np.unique(t[(y_.min(1) < .9) & (y_.max(1) > .03)])]
        if len(k): mn, mx = k[:, [0, 2]].min(0), k[:, [0, 2]].max(0); f = foot.get(c['n']); foot[c['n']] = (np.minimum(mn, f[0]), np.maximum(mx, f[1])) if f else (mn, mx)
    skip = ('rug', 'rails', 'pipes', 'padH', 'diyas', 'garland2', 'drape', 'extinguisher', 'traincar', 'mandap', 'heli', 'arch')
    for p in D['props']:
        n, x, z, ry = p[:4]; y = p[4] if len(p) > 4 else 0
        if n in skip or n.startswith('post') and n != 'post' or y > .1: continue
        mn, mx = foot[n]; c, s = np.cos(ry), np.sin(ry); dx, dz = X - x, Z - z; lx, lz = c * dx - s * dz, s * dx + c * dz; q = .06 if n.startswith('sheet') else 0; k = (lx > mn[0] + q) & (lx < mx[0] - q) & (lz > mn[1] + q) & (lz < mx[1] - q); solid |= k; hh[k] = np.maximum(hh[k], top[n] + y)
    def block(x, z, ry, w, dd, h):
        c, s = np.cos(ry), np.sin(ry); dx, dz = X - x, Z - z; lx, lz = c * dx - s * dz, s * dx + c * dz; k = (np.abs(lx) < w / 2) & (np.abs(lz) < dd / 2); solid[k] = True; hh[k] = np.maximum(hh[k], h)
    for n, x, z, ry, *_ in D['props']:
        c, s = np.cos(ry), np.sin(ry); at = lambda a, b: (x + c * a + s * b, z - s * a + c * b)
        if n == 'mandap': block(x, z, ry, .7, .7, .5); [block(*at(a * 1.6, b * 1.6), ry, .3, .3, 2.4) for a in (-1, 1) for b in (-1, 1)]
        if n == 'arch': [block(*at(a * .47, 0), ry, .16, .5, 2.1) for a in (-1, 1)]
        if n == 'heli': block(*at(.4, 0), ry, 4.6, 2.0, 2.4); block(*at(-3.6, 0), ry, 3.6, .5, 2.4)
        if n == 'traincar': [block(*at(a * 1.55, b * 1.25), ry, 1.7, .5, .9) for a in (-1, 1) for b in (-1, 1)]
    d = edt(~solid) * step; d = np.where(edt(~walls) * step <= d + 1e-6, np.maximum(d - sh, 0), d); img = np.stack([np.clip(d / 2 * 255, 0, 255), np.where(walls, 255, np.clip(hh, 0, 2.4) / 2.4 * 200), room * 12], -1).astype('u1'); return img, dict(x=float(x0), z=float(z0), step=step, w=nx, h=nz)
def bake(name, D, A, ch, wins, props, out, size=3072):
    import bpy, mathutils, time; from PIL import Image; from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; w3 = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    def mat(n, c): m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; return m
    AL = dict(terr=.62, gran=.10, pane=.70, slat=.24, mtile=.20, wtile=.62, bunk=.26, bfloor=.18, asph=.09, acou=.72, navy=.06, grat=.10, ivory=.66, carve=.36, gild=.12, lawnm=.55, rug=.16, plaster=.5, wood=.16); S = {'cloth': .32, 'wood': .3, 'metal': .22, 'enamel': .45, 'steel': .5, 'gold': .45, 'sign': .3}; MT = {k: mat(k, (v,) * 3) for k, v in {**AL, **S}.items()}; img = bpy.data.images.new('b', size, size, float_buffer=True); half = bpy.data.images.new('h', size // 2, size // 2, float_buffer=True); TN = []; FAST = '--fast' in sys.argv
    for k in AL: nt = MT[k].node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; TN.append(t)
    def obj(n, V, F, m, U2=None):
        me = bpy.data.meshes.new(n); me.from_pydata(w3(np.asarray(V, float)).tolist(), [], np.asarray(F).tolist()); me.materials.append(m)
        if U2 is not None: uv = me.uv_layers.new(name='l'); uv.data.foreach_set('uv', np.asarray(U2)[np.asarray(F).ravel()].ravel())
        o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
    V = []; F = []; U = []; mi = []; o0 = 0; arch = [c for c in ch if c['m'][:2] == 'A:']; names = sorted({c['m'][2:] for c in arch})
    for c in arch: V.append(c['V']); F += (np.array(c['F']) + o0).tolist(); U.append(c['U2']); mi += [names.index(c['m'][2:])] * len(c['F']); o0 += len(c['V'])
    main = obj('arch', np.concatenate(V), F, MT[names[0]], np.concatenate(U)); [main.data.materials.append(MT[n]) for n in names[1:]]; main.data.polygons.foreach_set('material_index', mi)
    for c in ch:
        if c['m'] in S: obj('t', c['V'], c['F'], MT[c['m']])
    lib = {}
    for c in props:
        if c['m'] in S: me = bpy.data.meshes.new(c['n']); me.from_pydata(w3(c['V']).tolist(), [], c['F'].tolist()); me.materials.append(MT[c['m']]); lib.setdefault(c['n'], []).append(me)
    for p in D['props']:
        for me in lib.get(p[0], []): o = bpy.data.objects.new('p', me); o.location = (p[1], -p[2], p[4] if len(p) > 4 else 0); o.rotation_euler = (0, 0, p[3]); sc.collection.objects.link(o)
    # probes: a tiny six-sided cross at every point of a coarse grid
    b = np.array([r['b'] for r in D['rooms'].values()]); lo = b[:, :2].min(0); hi = b[:, 2:].max(0); hm = max(r['h'] for r in D['rooms'].values()); st = .5; gx, gz = int(round((hi[0] - lo[0]) / st)), int(round((hi[1] - lo[1]) / st)); ny = 5; ys = np.linspace(.25, hm - .35, ny); X, Y, Z = np.meshgrid(lo[0] + (np.arange(gx) + .5) * st, ys, lo[1] + (np.arange(gz) + .5) * st, indexing='ij'); c = np.stack([X, Y, Z], -1).reshape(-1, 3); inside = np.zeros(len(c), bool)
    for r in D['rooms'].values(): a = r['b']; inside |= (c[:, 0] > a[0] + .1) & (c[:, 0] < a[2] - .1) & (c[:, 2] > a[1] + .1) & (c[:, 2] < a[3] - .1) & (c[:, 1] < r['h'] - .05)
    ci = np.where(inside)[0]; e = .012; T = []; 
    for n in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)): n = np.array(n, float); a = np.roll(n, 1); q = np.cross(n, a); T.append(np.stack([n * .02 + a * e, n * .02 + q * e, n * .02 - (a + q) * e]))
    pv = (c[ci][:, None, None] + np.array(T)[None]).reshape(-1, 3); pr = obj('probe', pv, np.arange(len(pv)).reshape(-1, 3), MT['plaster']); ca = pr.data.color_attributes.new('b', 'FLOAT_COLOR', 'POINT'); pr.data.color_attributes.active_color = ca; pr.visible_diffuse = pr.visible_shadow = False
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 5; sc.cycles.sample_clamp_indirect = 6; sc.render.bake.margin = 2; sc.render.bake.use_clear = True; sc.render.bake.use_pass_color = False
    mask = np.zeros((size, size), int); 
    for i, (x, y, w, h) in A.out.items(): mask[int(y - 1.5):int(np.ceil(y + h + 1.5)), int(x - 1.5):int(np.ceil(x + w + 1.5))] = i + 1
    def sel(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    def run(direct, spp, o=main, tgt='IMAGE_TEXTURES'):
        sel(o); sc.cycles.samples = spp // 4 if FAST else spp; im = half if direct is False or FAST else img; sc.render.bake.margin = 2
        for t in TN: t.image = im
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'} if direct else {'INDIRECT'} if direct is False else {'DIRECT', 'INDIRECT'}, target=tgt)
        if tgt == 'IMAGE_TEXTURES': n_ = im.size[0]; a = np.empty(n_ * n_ * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(n_, n_, 4)[..., 0]; return a.copy() if n_ == size else np.repeat(np.repeat(a, 2, 0), 2, 1)
        a = np.empty(len(o.data.vertices) * 4, 'f4'); ca.data.foreach_get('color', a); return a.reshape(-1, 4)[:, 0].copy()
    def smooth(a, s):
        a = np.nan_to_num(a, posinf=0, neginf=0); g = np.zeros_like(a); own = np.zeros(a.shape, bool)
        for i, (x, y, w, h) in A.out.items(): q = np.s_[int(y):int(np.ceil(y + h)), int(x):int(np.ceil(x + w))]; g[q] = gaussian_filter(a[q], s, mode='nearest'); own[q] = True
        k = mask > 0; hole = ~own; ind = edt(hole, return_distances=False, return_indices=True); return np.where(k, g[tuple(ind)], 0)
    IN = D.get('inwin'); sund = np.array(D.get('sun') or (0, 1, 0), float); sund /= np.linalg.norm(sund)
    def lights(kind):
        for o in [o for o in sc.collection.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
        def L(t, p, e, **k): l = bpy.data.lights.new('l', t); l.energy = e; [setattr(l, a, b_) for a, b_ in k.items()]; o = bpy.data.objects.new('l', l); o.location = (p[0], -p[2], p[1]); sc.collection.objects.link(o); return o
        if kind == 'lamp':
            for x, y, z, e_, k in D['lamps']: L('POINT', (x, y, z), e_ * (1.9 if k != 'none' else 2.2), shadow_soft_size=.12 if k != 'none' else .5)
            return
        if kind == 'acc':
            for x, y, z, e_ in D['acc']: L('POINT', (x, y, z), e_, shadow_soft_size=.06)
            return
        if D.get('sunlamps'): [L('POINT', (x, y, z), e_, shadow_soft_size=.1) for x, y, z, e_ in D['sunlamps']]; return
        o = L('SUN', (0, 60, 0), 34 * D['sunE'], angle=.02); o.rotation_euler = mathutils.Vector((sund[0], -sund[2], sund[1])).to_track_quat('Z', 'Y').to_euler()
        for r_ in D['rooms'].values():
            if r_['ceil'] == 'sky': x0_, z0_, x1_, z1_ = r_['b']; L('AREA', ((x0_ + x1_) / 2, r_['h'] + .3, (z0_ + z1_) / 2), 17 * (x1_ - x0_) * (z1_ - z0_), shape='RECTANGLE', size=x1_ - x0_, size_y=z1_ - z0_)
        for w in wins: n = np.array(w['n'], float); a = L('AREA', np.array(w['p']) + [0, w['h'] / 2, 0] - n * .02, 17 * w['w'] * w['h'], shape='RECTANGLE', size=w['w'], size_y=w['h']); a.rotation_euler = mathutils.Vector((n[0], -n[2], n[1])).to_track_quat('-Z', 'Y').to_euler()
    for w in wins: w['d'] = np.round(-sund, 4).tolist(); w['e'] = w['d']
    lm = []; pb = []; sca = []
    for kind in ('sun', 'lamp', 'acc'):
        t0 = time.time(); lights(kind); d = run(True, 14); i = run(False, 40); g = smooth(d, .8) + smooth(i, 9); v = run(None, 96, pr, 'VERTEX_COLORS').reshape(-1, 18).mean(1); full = np.zeros(len(c)); full[ci] = v; full = full.reshape(gx, ny, gz); hole = ~inside.reshape(gx, ny, gz); ind = edt(hole, return_distances=False, return_indices=True); full = full[tuple(ind)]
        g = np.nan_to_num(g, posinf=0, neginf=0); full = np.nan_to_num(full, posinf=0, neginf=0); s = max(np.percentile(g[mask > 0], 99.8), 1e-3); sca.append(float(s)); lm.append((np.clip(g / s, 0, 1) ** .5 * 255).round().astype('u1')); pb.append((np.clip(full / s, 0, 1) ** .5 * 255).round().astype('u1')); print(name, kind, 'scale %.2f mean %.3f  %.0fs' % (s, g[mask > 0].mean(), time.time() - t0), flush=True)
    Image.fromarray(np.concatenate(lm)).save(f'{out}/lm-{name}.webp', quality=86, method=6); a = np.stack(pb, -1); Image.fromarray(np.concatenate([a[:, y] for y in range(ny)], 0)).save(f'{out}/pb-{name}.webp', lossless=True, quality=100)
    return dict(scale=sca, probe=dict(x=float(lo[0]), z=float(lo[1]), nx=gx, ny=ny, nz=gz, st=st, y0=float(ys[0]), y1=float(ys[-1])))
if __name__ == '__main__':
    out = sys.argv[1]; import struct
    from PIL import Image
    from rd import read
    todo = [a for a in sys.argv[2:] if a in P] or list(P); 
    for n in todo:
        D, A, ch, wins = build(n); props = read(f'{out}/props-{n}.bin')[1]; miss = {p[0] for p in D['props']} - {c['n'] for c in props}; assert not miss, miss; im, nv = nav(D, props); Image.fromarray(im).save(f'{out}/../img/nav-{n}.webp', lossless=True, quality=100)
        ex = dict(rooms={k: dict(b=r['b'], h=r['h']) for k, r in D['rooms'].items()}, doors=D['doors'], wins=wins, props=D['props'], lamps=D['lamps'], start=D['start'], water=D.get('water', 0), nav=nv, set=n)
        try: old = read(f'{out}/{n}.bin')[0]; ex.update(scale=old['scale'], probe=old['probe']); [w.update(d=o['d'], e=o['e']) for w, o in zip(wins, old['wins'])]
        except Exception: pass
        if '--bake' in sys.argv: ex.update(bake(n, D, A, ch, wins, props, out + '/../img'))
        write(f'{out}/{n}.bin', ch, ex)
