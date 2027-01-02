"""The people of Last Bench: children in uniform and the grown-ups, each with ten working fingers, plus the player's own hand.
Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets, see ../CREDITS.md) and
gives it 30 finger bones, because here the fingers are the game.

  python people.py --data /path/to/makehuman-data/package --out ../models [name ...]      (name "hand" = the player's hand)
"""
import os, re, importlib.util
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
R = dict; rng = np.random.default_rng(11); srgb = H.srgb

# ---- finger bones: f1L1 = thumb, first joint, left hand
FB = [f'f{f}{s}{j}' for s in 'LR' for f in range(1, 6) for j in (1, 2, 3)]
H.KEEP += FB
for s in 'LR':
    for f in range(1, 6):
        for j in (1, 2, 3): H.PAR[f'f{f}{s}{j}'] = f'hand{s}' if j == 1 else f'f{f}{s}{j - 1}'; H.JP[f'f{f}{s}{j}'] = f'finger{f}-{j}.{s}____head'
red0 = H.reduce_name
def red(n):
    if n.startswith('finger'): return f'f{n[6]}{n[-1]}{n[8]}'
    return red0(n)
H.RED = np.array([H.KEEP.index(red(H.clean(n))) for n in H.BN])
H.FULLW = np.zeros((len(H.BASE), len(H.KEEP)))
for k in range(4): np.add.at(H.FULLW, (np.arange(len(H.BASE)), H.RED[H.SI[:, k]]), H.SW[:, k])
H.FULLW /= np.maximum(H.FULLW.sum(1, keepdims=True), 1e-9)
H.posehands = lambda v, grip: v            # hands stay open; the game bends them

# only what can be seen behind a desk: drop everything below the hips
build_body = H.F[:, 5] == 0
def primitive(G, v, q, uq, uv, bw, mat, morphs=None, zero=None, _p=H.primitive):
    low = bw[:, [H.KEEP.index(b) for b in ('thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR')]].sum(1) > .9
    k = ~low[q].all(1)
    if not k.any(): return None
    return _p(G, v, q[k], uq[k], uv, bw, mat, morphs, zero)
H.primitive = primitive

# ---- cloth
def uniform(shirt='#f3f1e8', tie=None, sash=None, badge=None, vest=None, stripe=None):
    """white shirt with a placket, buttons, collar, pocket and the house tie"""
    def f(P):
        x = P['x'] / P['w']; y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); fr = P['nz'] > 0; o = np.broadcast_to(srgb(shirt), x.shape + (3,)).copy()
        def put(m, c): o[m] = srgb(c)
        if stripe: put(((P['x'] * 5) % 1) < .12, stripe)
        if vest: put((np.abs(x) < 1.02) & ~(fr & (np.abs(x) < .42 * np.clip((y - .48) / .5, 0, 1))), vest); put((np.abs(x) < 1.02) & fr & (np.abs(np.abs(x) - .42 * np.clip((y - .48) / .5, 0, 1)) < .035) & (y > .48), tie or '#ffffff')
        else:
            put(fr & (np.abs(np.abs(x) - .085) < .006), '#cfccc0'); put(fr & (np.abs(x) < .03) & (((y * 7) % 1 - .5) ** 2 * .9 + (x * 9) ** 2 * .05 < .006), '#b9b5a6')
            pk = fr & (x > .30) & (x < .66) & (y > .52) & (y < .76); e = np.minimum(np.minimum(x - .30, .66 - x), np.minimum(y - .52, .76 - y)); put(pk & (e < .012), '#cfccc0')
        if tie: w = .05 + .07 * np.clip((1 - y) / .75, 0, 1); t = fr & (np.abs(x) < w) & (y > .12); put(t, tie); put(t & ((((y * 1.0 + x * .8) * 7) % 1) < .22), sash or '#f2c14a')
        if badge: put(fr & ((x - .48) ** 2 + ((y - .84) * .8) ** 2 < .0042), badge); put(fr & ((x - .48) ** 2 + ((y - .84) * .8) ** 2 < .0018), '#fff3cf')
        put((np.abs(x) > 1.55) & (np.abs(x) < 1.60), '#d5d2c6'); return o
    return f
plain = lambda c: H.track(c, c)
IND, HILL, E = H.IND, H.HILL, H.EYE
W, M = ['female_casualsuit01'], ['male_casualsuit06']
NAVY = plain('#1f2c52'); RED, GRN, BLU, YEL = '#b3242f', '#1f7a4d', '#2456b0', '#d99a14'
PEOPLE = {
 'jugnu':   R(g=0, age=13, weight=-.3, height=.0, race=IND, tone=.50, head=1.12, hair='short02', haircol='#15100f', clothes=M, top=uniform(tie=RED), knot=RED, bottom=NAVY, extra={**E, 'mouth/mouth-angles-up': .45, '*ears/@-ear-size-big': .5}),
 'lattu':   R(g=0, age=12.5, weight=.35, height=-.1, race=IND, tone=.42, head=1.12, hair='short04', haircol='#17100f', clothes=M, top=uniform(tie=GRN), knot=GRN, bottom=NAVY, extra={**E, 'head/head-round': .7, '*cheek/@-cheek-volume-inflate': .5}),
 'tuktuk':  R(g=.62, age=11.5, weight=-.1, height=.1, race=IND, tone=.38, head=1.14, hair='Braid01', haircol='#1b110e', brows='eyebrow001', clothes=W, top=uniform(tie=BLU, badge='#d8a021'), knot=BLU, bottom=NAVY, extra={**E, 'mouth/mouth-angles-up': -.1}),
 'sethi':   R(g=0, age=14, weight=.5, height=.15, race=IND, tone=.34, head=1.10, hair='short01', haircol='#1a1210', clothes=M, top=uniform(tie=YEL, sash='#8c1f28'), knot=YEL, bottom=NAVY, extra={**E, 'head/head-round': .5, '*cheek/@-cheek-volume-inflate': .4}),
 'kaki':    R(g=1, age=61, weight=.3, muscle=-.2, height=-.1, race=IND, tone=.50, head=1.08, hair='Wig_bun_blonde', haircol='#bdb8b2', clothes=W, top=uniform('#c7452f', stripe='#e9a13b'), bottom=plain('#7b2130'), sari=1, drape=('#1f7f78', '#f0b73a', '#c7452f'), bindi=1, extra={**E, 'mouth/mouth-angles-up': .3}),
 'rinku':   R(g=.62, age=11.5, weight=-.25, height=.15, race=IND, tone=.45, head=1.13, hair='Braid01', haircol='#120c0b', brows='eyebrow001', clothes=W, top=uniform(tie=GRN), knot=GRN, bottom=NAVY, extra={**E, 'mouth/mouth-angles-up': .6, '*cheek/@-cheek-bones-out': .3}),
 'patel':   R(g=0, age=13, weight=-.45, height=.1, race=IND, tone=.36, head=1.14, hair='short02', haircol='#15100f', clothes=M, top=uniform(tie=BLU, badge='#d8a021'), knot=BLU, bottom=NAVY, glasses=1, extra={**E, 'head/head-oval': .5}),
 'dsouza':  R(collar=('#efe4cf', None), g=1, age=47, weight=.0, height=.1, race=IND, tone=.30, head=1.07, hair='long01', haircol='#3a2a22', clothes=W, top=uniform('#efe4cf', stripe='#b9a27a', vest='#5d3a5e', tie='#c9a24a'), bottom=plain('#3b2b3f'), glasses=2, extra={**E}),
 'noor':    R(g=.62, age=11.5, weight=-.2, height=.0, race=IND, tone=.30, head=1.14, hair='long01', haircol='#1d120f', brows='eyebrow001', clothes=W, top=uniform(tie=RED), knot=RED, bottom=NAVY, extra={**E, '*eyes/@-eye-size-big': .5}),
 'rathore': R(collar=('#ffffff', None), g=0, age=44, weight=.35, muscle=.7, height=.2, race=IND, tone=.46, head=1.05, hair='short04', haircol='#191412', clothes=M, top=uniform('#c9372c', stripe='#c9372c', vest='#c9372c', tie='#ffffff'), bottom=plain('#22252e'), moustache='#16100e', whistle=1, extra={**E, 'head/head-square': .5}),
 'zara':    R(g=.62, age=13, weight=-.1, height=.3, race=IND, tone=.34, head=1.11, hair='ponytail01', haircol='#20140f', brows='eyebrow001', clothes=W, top=uniform(vest='#1f2c52', tie='#d8a021', badge='#d8a021'), knot='#d8a021', bottom=NAVY, extra={**E, '*cheek/@-cheek-bones-out': .4}),
 'bakshi':  R(collar=('#f4f2ea', RED), g=0, age=62, weight=.1, muscle=.0, height=.3, race=IND, tone=.34, head=1.06, hair='short04', haircol='#c9c6c0', clothes=['male_elegantsuit01'], top=uniform('#3b3f46', vest='#3b3f46', tie=RED), bottom=plain('#2c2f35'), moustache='#b9b5ae', glasses=2, extra={**E, 'head/head-rectangular': .4}),
}

# ---- things worn on the head, fixed to it
def tube(pts, r, n=8):
    pts = np.array(pts, float); vs, q = [], []
    for i, p in enumerate(pts):
        d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; d /= np.linalg.norm(d); a = np.cross(d, [0.13, 1, .2]); a /= np.linalg.norm(a); b = np.cross(d, a)
        vs += [p + r * (np.cos(t) * a + np.sin(t) * b) for t in np.arange(n) / n * 2 * np.pi]
    for i in range(len(pts) - 1):
        for j in range(n): q.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    return np.array(vs), np.array(q)
def fixed(G, sc, v, q, col, rough, bone='head', metal=0, name='wear'):
    bw = np.zeros((len(v), len(H.KEEP))); bw[:, H.KEEP.index(bone)] = 1; m = G.material(name, None, rough, double=True, color=[*((srgb(col) / 255) ** 2.2), 1]); G.j['materials'][m]['pbrMetallicRoughness']['metallicFactor'] = metal
    return H.primitive(G, sc(v), q, q, np.zeros((len(v), 2)), bw, m)
def glasses(G, v, sc, kind):
    eL, eR = H.jpos(v, 'eye.L____head'), H.jpos(v, 'eye.R____head'); s = eL[0] - eR[0]; body = H.F[H.F[:, 5] == 0][:, 1:5].ravel(); hb = np.unique(body[H.HEADW[body] > .9]); hv = v[hb]; nose = hv[(np.abs(hv[:, 0]) < .12 * s) & (np.abs(hv[:, 1] - eL[1] + .1 * s) < .12 * s), 2].max() + .03 * s; o = []; col = '#1b1716' if kind == 1 else '#7a3d22'; w, h = (.40, .33) if kind == 1 else (.42, .28); p = 2.6 if kind == 1 else 2.2
    for g in (-1, 1):
        t = np.linspace(0, 2 * np.pi, 41); c, sn = np.cos(t), np.sin(t); X = np.sign(c) * np.abs(c) ** (2 / p) * w * s; Y = np.sign(sn) * np.abs(sn) ** (2 / p) * h * s; cx = g * .52 * s; z = nose - .10 * s * ((cx + X) / s) ** 2
        vs, q = tube(np.stack([cx + X, eL[1] - .03 * s + Y, z], 1), .03 * s); o.append(fixed(G, sc, vs, q, col, .3))
        side = hv[np.abs(hv[:, 1] - eL[1]) < .2 * s]; xw = np.abs(side[:, 0]).max(); vs, q = tube([[g * .92 * s, eL[1] + .05 * s, nose - .10 * s * .85], [g * (xw * .97 + .02 * s), eL[1] + .07 * s, nose - .9 * s], [g * (xw + .02 * s), eL[1] + .05 * s, eL[2] - 1.25 * s]], .024 * s); o.append(fixed(G, sc, vs, q, col, .3))
    vs, q = tube([[-.13 * s, eL[1] + .02 * s, nose + .0 * s], [0, eL[1] + .07 * s, nose + .03 * s], [.13 * s, eL[1] + .02 * s, nose]], .026 * s); o.append(fixed(G, sc, vs, q, col, .3)); return o
def whistle(G, v, sc, blouse):
    c = blouse; w = 1.6; o = []; top = H.jpos(v, 'neck01____head'); 
    def front(x, y): k = (np.abs(c[:, 0] - x) < .35) & (np.abs(c[:, 1] - y) < .35); return (c[k, 2].max() if k.any() else top[2] + .8) + .10
    Y0, Y1 = top[1] - .1, top[1] - 2.3
    for g in (-1, 1): vs, q = tube([[g * .62 * (1 - t) ** .8, Y0 + (Y1 - Y0) * t, front(g * .62 * (1 - t) ** .8, Y0 + (Y1 - Y0) * t)] for t in np.linspace(0, 1, 12)], .045); o.append(fixed(G, sc, vs, q, '#1d2a6b', .8, 'chest'))
    vs, q = tube([[0, Y1, front(0, Y1) + .05], [0, Y1 - .5, front(0, Y1 - .5) + .05]], .17, 14); o.append(fixed(G, sc, vs, q, '#d7dadf', .25, 'chest', 1)); return o

def collar(G, v, sc, g, px, col, knot):
    """a shirt collar folded over the garment's neck edge, and the knot of the tie"""
    e = {}
    for f in px.q:
        for a, b in zip(f, np.roll(f, -1)):
            if a != b: k = (min(a, b), max(a, b)); e[k] = e.get(k, 0) + 1
    ed = np.array([k for k, n in e.items() if n == 1]); nk = H.jpos(v, 'neck01____head'); pt = g[np.unique(ed)]; pt = pt[(np.abs(pt[:, 0]) < 1.15) & (pt[:, 1] > nk[1] - 1.5) & (np.abs(pt[:, 2] - nk[2]) < 1.6)]
    c = np.array([0, 0, (pt[:, 2].min() + pt[:, 2].max()) / 2]); th = np.arctan2(pt[:, 0], pt[:, 2] - c[2]); o = np.argsort(th); th = th[o]; r = np.hypot(pt[:, 0], pt[:, 2] - c[2])[o]; y = pt[o, 1]; ex = lambda a: np.concatenate([a, a, a]); T3 = np.concatenate([th - 2 * np.pi, th, th + 2 * np.pi]); n = 60; out = []; t = np.linspace(.10, 2 * np.pi - .10, n); rr = np.interp(t, T3, ex(r)); yy = np.interp(t, T3, ex(y))
    for _ in range(4): rr[1:-1] = (rr[:-2] + 2 * rr[1:-1] + rr[2:]) / 4; yy[1:-1] = (yy[:-2] + 2 * yy[1:-1] + yy[2:]) / 4
    fr = np.clip(1 - np.minimum(t, 2 * np.pi - t) / .75, 0, 1); rows = [(rr * .97, yy - .12), (rr * .90, yy + .20 - fr * .10), (rr * .93, yy + .25 - fr * .10), (rr * 1.04 + .03, yy + .16 - fr * .08), (rr * 1.16 + .06 + fr * .16, yy - .16 - fr * .42)]; vs = np.concatenate([np.stack([np.sin(t) * a, b, c[2] + np.cos(t) * a], 1) for a, b in rows]); q = np.array([(k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i) for k in range(4) for i in range(n - 1)]); out.append(fixed(G, sc, vs, q, col, .85, 'chest', name='collar'))
    if knot: f = np.interp(0, T3, ex(r)); y0 = np.interp(0, T3, ex(y)); W = [(.17, .06), (.20, -.02), (.13, -.34)]; vs = np.array([(sx * w, y0 + h, c[2] + f + z) for w, h in W for sx, z in ((-1, .04), (-.5, .20), (.5, .20), (1, .04))]); q = np.array([(k * 4 + i, k * 4 + i + 1, k * 4 + i + 5, k * 4 + i + 4) for k in range(2) for i in range(3)]); out.append(fixed(G, sc, vs, q, knot, .7, 'chest', name='knot'))
    return out
# sitting pushes the thighs through the hem of the shirt: the shirt follows the hips only, the trousers shrink a little under it
fit0 = H.Proxy.fit
def pieces(o, n):
    par = np.arange(n)
    while True:
        m = par[o.q].min(1); new = par.copy(); [np.minimum.at(new, o.q[:, i], m) for i in range(4)]
        if (new == par).all(): return par
        par = new
def fit(o, v, scale=1.0):
    x = fit0(o, v, scale).copy()
    if 'shoe' in o.name: return x
    if not hasattr(o, 'pc'): o.pc = pieces(o, len(x))
    hip = H.jpos(v, 'spine05____head'); low = np.zeros(len(x), bool)
    for r in np.unique(o.pc):
        k = o.pc == r
        if k.sum() > 300 and x[k, 1].min() < hip[1] - 1.5 and x[k, 1].max() < hip[1] + 1.6: low |= k
    o.low = low
    if not low.any(): return x
    hem = x[~low, 1].min()
    if hem > hip[1] - .3: x[~low, 1] -= 1.5 * np.clip(1 - (x[~low, 1] - hem) / 1.6, 0, 1)      # a short blouse reaches below the desk too
    if not hasattr(o, 'cut'): o.cut = 1; k = ~(low & (x[:, 1] > hip[1] - 2.2))[o.q].any(1); o.q, o.uq = o.q[k], o.uq[k]      # under the shirt and under the desk: never seen
    top = x[low, 1].max(); d = x - hip; d[:, 1] = 0; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); w = np.clip(1 - (top - x[:, 1]) / 2.6, 0, 1) * (x[:, 1] <= top + .01)
    return x + d * np.where(low, -.10, .05)[:, None] * np.where(np.abs(x[:, 0]) < 1.9, w, 0)[:, None]
bw0 = H.Proxy.bw
def bw(o):
    w = bw0(o).copy()
    if hasattr(o, 'low'):
        leg = [i for i, b in enumerate(H.KEEP) if re.match('thigh|shin|calf|foot|toe|leg', b)]; k = ~o.low; w[k, H.KEEP.index('hips')] += w[np.ix_(k, leg)].sum(1); w[np.ix_(k, leg)] = 0
    return w
H.Proxy.bw = bw
H.Proxy.fit = fit
new0 = H.Proxy.__new__; H.Proxy.__new__ = staticmethod(lambda c, k, n: new0(c, k, 'Eyelashes01' if n == 'eyelashes02' else n))      # plain lashes, these are mostly children
sari0 = H.sari
def extras(G, v, blouse, bpx, p, sc):
    o = []; s0 = H.srgb
    if 'drape' in p: mp = dict(zip(('#efe6d2', '#a5161f', '#d9a441'), p['drape'])); H.srgb = lambda h: s0(mp.get(h, h)); o += sari0(G, v, blouse, bpx, p, sc); H.srgb = s0
    if p.get('glasses'): o += glasses(G, v, sc, p['glasses'])
    if p.get('whistle'): o += whistle(G, v, sc, blouse)
    if p.get('collar'): o += collar(G, v, sc, blouse, bpx, *p['collar'])
    return [x for x in o if x]
H.sari = extras
for p in PEOPLE.values():
    if p['bottom'] is NAVY: p['collar'] = ('#f3f1e8', p['knot'])
    if p.get('glasses') or p.get('whistle') or p.get('collar'): p['sari'] = 1

def hand():
    """the player's own right hand and forearm: smoothed once, light neutral skin that the game tints"""
    v = H.shape(R(g=.5, age=19, weight=-.1, race=IND)); k = .1; bi = [H.KEEP.index(b) for b in H.KEEP if b == 'handR' or (b[0] == 'f' and b[1].isdigit() and b[2] == 'R')]; fi = H.KEEP.index('foreR'); J = lambda n: H.jpos(v, n + '.R____head')
    wr, el = J('wrist'), J('lowerarm01'); body = H.F[H.F[:, 5] == 0]; t = ((v - el) @ (wr - el)) / ((wr - el) @ (wr - el)); w = H.FULLW[:, bi].sum(1) + H.FULLW[:, fi] * (t > .25); b = body[(w[body[:, 1:5]] > .6).all(1)]
    used = np.unique(b[:, 1:5]); mp = -np.ones(len(v), int); mp[used] = np.arange(len(used)); q = mp[b[:, 1:5]]; x = v[used]; bw = H.FULLW[used]
    # texture coordinates are per corner; carry them through the subdivision as extra values per face corner
    uc = H.UV[b[:, 6:10]]
    for _ in range(1): x, bw, q, uc = catmull(x, bw, q, uc)
    uv = uc.reshape(-1, 2); uq = np.arange(len(q) * 4).reshape(-1, 4); lo, hi = uv.min(0), uv.max(0); pad = .01; lo -= pad; hi += pad
    un, inv = np.unique(np.round(uv, 6), axis=0, return_inverse=True); uq = inv.reshape(-1, 4); uvn = (un - lo) / (hi - lo)
    S = 4096; lt = Image.open(find('asian')).convert('RGB'); dk = Image.open(find('african')).convert('RGB'); box = lambda im: im.crop((int(lo[0] * im.width), int((1 - hi[1]) * im.height), int(hi[0] * im.width), int((1 - lo[1]) * im.height)))
    a = np.asarray(box(lt).resize((1024, 1024), Image.LANCZOS), float); d = np.asarray(box(dk).resize((1024, 1024), Image.LANCZOS), float); im = a * .7 + d * .3; lum = im.mean(2, keepdims=True); im = lum + (im - lum) * 1.1
    G = H.GLB(); o = wr; sc = lambda y: (y - o) * k; pr = H.primitive.__defaults__[-1](G, sc(x), q, uq, uvn, bw, G.material('skin', G.image(Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)), 90), .55))
    names = ['foreR', 'handR'] + [f'f{f}R{j}' for f in range(1, 6) for j in (1, 2, 3)]; ix = [H.KEEP.index(n) for n in names]; P = {n: (H.jpos(v, H.JP[n]) - o) * k for n in names}
    # joints were written against the full list; rebuild them for the short one
    bwS = bw[:, ix]; bwS /= np.maximum(bwS.sum(1, keepdims=True), 1e-6); G = H.GLB(); pr = _prim(G, sc(x), q, uq, uvn, bwS, G.material('skin', G.image(Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)), 90), .55))
    for n in names: p = {'foreR': None, 'handR': 'foreR'}.get(n, H.PAR[n]); G.j['nodes'].append(dict(name=n, translation=(P[n] - (P[p] if p else 0)).tolist()))
    for i, n in enumerate(names):
        ch = [names.index(c) for c in names if {'foreR': None, 'handR': 'foreR'}.get(c, H.PAR[c]) == n]
        if ch: G.j['nodes'][i]['children'] = ch
    ibm = np.tile(np.eye(4), (len(names), 1, 1))
    for i, n in enumerate(names): ibm[i, :3, 3] = -P[n]
    G.j['skins'].append(dict(joints=list(range(len(names))), skeleton=0, inverseBindMatrices=G.acc(ibm.transpose(0, 2, 1).reshape(-1, 16).astype('<f4'), 'MAT4', 5126, None)))
    G.j['meshes'].append(dict(name='hand', primitives=[pr])); G.j['nodes'].append(dict(name='hand', mesh=0, skin=0)); G.j['scenes'][0]['nodes'] = [0, len(names)]; G.save(f'{H.A.out}/hand.glb'); print('hand', os.path.getsize(f'{H.A.out}/hand.glb') // 1024, 'KB', len(x), 'vertices')
_prim = primitive.__defaults__[-1]
def find(r): d = f'{H.D}skins/young_{r}_female/textures/'; return d + sorted(f for f in os.listdir(d) if 'special' not in f)[-1]
def catmull(x, bw, q, uc):
    n = len(x); E = np.sort(np.stack([q, np.roll(q, -1, 1)], -1).reshape(-1, 2), 1); ue, inv, cnt = np.unique(E, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1); dat = np.concatenate([x, bw], 1); fp = dat[q].mean(1)
    fs = np.zeros((len(ue), dat.shape[1])); np.add.at(fs, inv, np.repeat(fp, 4, 0)); mid = (dat[ue[:, 0]] + dat[ue[:, 1]]) / 2; inner = cnt == 2; ep = np.where(inner[:, None], (mid * 2 + fs) / 4, mid)
    val = np.zeros(n); np.add.at(val, q.ravel(), 1); F_ = np.zeros_like(dat); np.add.at(F_, q.ravel(), np.repeat(fp, 4, 0)); Rm = np.zeros_like(dat); ve = np.zeros(n)
    for i in (0, 1): np.add.at(Rm, ue[:, i], mid); np.add.at(ve, ue[:, i], 1)
    edge = np.zeros(n, bool); edge[ue[~inner].ravel()] = True; v = np.maximum(val, 1)[:, None]; nx = (F_ / v + 2 * Rm / np.maximum(ve, 1)[:, None] + (v - 3) * dat) / v
    bm = np.zeros_like(dat); bc = np.zeros(n)
    for i in (0, 1): np.add.at(bm, ue[~inner, i], mid[~inner]); np.add.at(bc, ue[~inner, i], 1)
    nx = np.where(edge[:, None], dat * .5 + bm / np.maximum(bc, 1)[:, None] * .5, nx); A = np.concatenate([nx, ep, fp]); e = inv.reshape(-1, 4) + n; f = np.arange(len(q)) + n + len(ue); Q, U = [], []; um = uc.mean(1)
    for i in range(4): j = (i - 1) % 4; Q.append(np.stack([q[:, i], e[:, i], f, e[:, j]], 1)); U.append(np.stack([uc[:, i], (uc[:, i] + uc[:, (i + 1) % 4]) / 2, um, (uc[:, i] + uc[:, j]) / 2], 1))
    return A[:, :3], A[:, 3:], np.concatenate(Q), np.concatenate(U)
if __name__ == '__main__':
    for n in H.A.names or ['hand', *PEOPLE]: H.Proxy.C.clear(); hand() if n == 'hand' else H.build(n, PEOPLE[n])
