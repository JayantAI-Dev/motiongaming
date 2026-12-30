"""The fighters in Talwar as rigged GLB files.

Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets) and dresses the
people for a duel: flared coats with bones of their own (the game swings them), sashes, wound turbans with a tail, capes,
bracers, mirror armour, helmets, beards. Both hands are closed: one holds a blade, the other a shield or a second blade.

  python warriors.py --data /path/to/makehuman-data/package --out ../models [name ...]
"""
import sys, os, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
srgb = H.srgb; F = H.F; UV = H.UV; jpos = H.jpos; rng = np.random.default_rng(9)
NS = 8                                                   # skirt sectors
SK = [f'sk{i}{c}' for i in range(NS) for c in 'ab']; TAIL = ['tail0', 'tail1', 'tail2']; CAPE = [f'cp{i}{c}' for i in range(3) for c in 'abc']
B0 = len(H.KEEP); KEEP = H.KEEP; KEEP += SK + TAIL + CAPE; K = {b: i for i, b in enumerate(KEEP)}
for i in range(NS): H.PAR[f'sk{i}a'] = 'hips'; H.PAR[f'sk{i}b'] = f'sk{i}a'
H.PAR.update(tail0='head', tail1='tail0', tail2='tail1')
for i in range(3): H.PAR.update({f'cp{i}a': 'chest', f'cp{i}b': f'cp{i}a', f'cp{i}c': f'cp{i}b'})
H.FULLW = np.concatenate([H.FULLW, np.zeros((len(H.BASE), len(KEEP) - B0))], 1)
class Both:                                              # "is this the hand that grips?" -> always
    def __eq__(s, o): return True
BODY = F[F[:, 5] == 0]
one = lambda b, n: np.eye(len(KEEP))[np.full(n, K[b])]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def grid(n, m, wrap):
    g = np.arange(n * m).reshape(n, m); a = g[:-1]; b = g[1:]
    if wrap: return np.stack([a, np.roll(a, -1, 1), np.roll(b, -1, 1), b], -1).reshape(-1, 4)
    return np.stack([a[:, :-1], a[:, 1:], b[:, 1:], b[:, :-1]], -1).reshape(-1, 4)
def gridwrap(P, W, uvs):
    """close a tube without a texture seam: repeat the first column"""
    P = np.concatenate([P, P[:, :1]], 1); W = np.concatenate([W, W[:, :1]], 1); n, m = P.shape[:2]; return P.reshape(-1, 3), grid(n, m, False), np.stack(np.broadcast_arrays(*uvs(n, m)), -1).reshape(-1, 2), W.reshape(n * m, -1)

# ---------- cloth patterns ----------
def img(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def fabric(W, Hh, base, weave=.02):
    return np.ones((Hh, W, 3)) * srgb(base) * (1 + rng.normal(0, weave, (Hh, W, 1)))
def buti(a, x, y, col, s=.5, r=.3):
    """little flowers in staggered rows; x, y already scaled to cells"""
    r0 = np.floor(y); fx = (x + (r0 % 2) * .5) % 1 - .5; fy = y % 1 - .5; d = np.hypot(fx, fy); t = np.arctan2(fy, fx)
    m = (d < r * (.55 + .45 * np.abs(np.cos(t * 2.5)))) & (d > r * .16); a[m] = a[m] * (1 - s) + srgb(col) * s; return a
def border(a, y, w, col, gold, x, n):
    """a woven border: y is the distance from the edge"""
    m = y < w; a[m] = srgb(col); g = ((y > w * .80) & (y < w * .92)) | ((y > w * .06) & (y < w * .16)); a[g] = srgb(gold)
    fx = (x * n) % 1 - .5; fy = (y / w - .48) / .5; pet = (np.abs(fx) * 1.5 + np.abs(fy) * 1.1 < .62) & (np.abs(fx) * 1.5 + np.abs(fy) * 1.1 > .34); dot = np.hypot(fx * 1.2, fy * .8) < .15; a[m & (pet | dot)] = srgb(gold); return a
def skirt_tex(p, W=1024, Hh=512):
    y = np.linspace(0, 1, Hh)[:, None] * np.ones((1, W)); x = np.linspace(0, 1, W)[None] * np.ones((Hh, 1)); s = p['skirt']
    a = fabric(W, Hh, s['col']); 
    if s.get('buti'): buti(a, x * s.get('nx', 36), y * s.get('ny', 9), s['buti'], .85, .24)
    if s.get('panel'): m = (np.floor(x * 16) % 2) == 0; a[m] = a[m] * .25 + srgb(s['panel']) * .75
    border(a, 1 - y, s.get('bw', .13), s.get('edge', '#7a1626'), s.get('gold', '#d9a441'), x, 44)
    pl = .5 + .5 * np.cos(x * 2 * np.pi * s.get('pl', 28)); a *= (.80 + .20 * pl[..., None] * (.3 + .7 * y[..., None]) + .10); a *= (1 - .28 * np.exp(-y * 9))[..., None]
    return img(a)
def stripes_tex(cols, W=512, Hh=256, slant=1.0, n=10, gold=None):
    """leheriya: tie-dyed waves of colour"""
    y = np.linspace(0, 1, Hh)[:, None] * np.ones((1, W)); x = np.linspace(0, 1, W)[None] * np.ones((Hh, 1)); ph = (x * n + y * slant * 3 + .10 * np.sin(y * 25)) % 1; a = fabric(W, Hh, cols[0]); k = len(cols)
    for i, c in enumerate(cols): m = (ph * k >= i) & (ph * k < i + 1); a[m] = srgb(c) * (1 + rng.normal(0, .02, (m.sum(), 1)))
    if gold: m = np.minimum(y, 1 - y) < .06; a[m] = srgb(gold)
    return img(a)

# ---------- things grown round the body ----------
def ring_radius(cloud, c, ys, nt, win, pad):
    """how far the clothed body reaches in every direction at every height"""
    d = cloud[:, [0, 2]] - c; r = np.hypot(*d.T); th = np.arctan2(d[:, 0], d[:, 1]); T = np.linspace(0, 2 * np.pi, nt, endpoint=False); out = np.zeros((len(ys), nt))
    for i, y in enumerate(ys):
        k = np.abs(cloud[:, 1] - y) < win
        for j, t in enumerate(T):
            a = np.abs((th[k] - t + np.pi) % (2 * np.pi) - np.pi) < .30; out[i, j] = (r[k][a] * np.cos((th[k][a] - t))).max() if a.any() else 0
        z = out[i] == 0
        if z.any() and not z.all(): out[i][z] = np.interp(T[z], T[~z], out[i][~z], period=2 * np.pi)
    for _ in range(4): out = (np.roll(out, 1, 1) + 2 * out + np.roll(out, -1, 1)) / 4
    return out + pad, T
def skirt(G, v, cloud, p, sc, J):
    s = p['skirt']; hip = p['_hip']; knee = jpos(v, 'lowerleg01.L____head')[1]; foot = v[BODY[:, 1:5].ravel(), 1].min(); y0 = hip + 1.15; y1 = knee - (knee - foot) * s.get('len', .1); NR, NT = 15, 96
    ys = y0 + (y1 - y0) * np.linspace(0, 1, NR); c = np.array([0, cloud[(np.abs(cloud[:, 1] - hip) < .5), 2].mean()]); R, T = ring_radius(cloud, c, ys, NT, .22, .10); t = np.linspace(0, 1, NR)[:, None]
    R = np.maximum.accumulate(R, 0); fl = R[0:1] + (s.get('flare', 1.9)) * t ** 1.25; R = np.maximum(R, fl); R[0] = R[0] - .02; n = s.get('pl', 28); R = R + np.cos(T * n)[None] * .13 * t ** .8 + np.cos(T * 9 + 1)[None] * .10 * t
    P = np.stack([c[0] + np.sin(T)[None] * R, np.broadcast_to(ys[:, None], R.shape) + np.cos(T * 9 + 1)[None] * .06 * t, c[1] + np.cos(T)[None] * R], -1)
    def weights(T_, t_):
        """T_ angle, t_ 0 at the waist .. 1 at the hem"""
        w = np.zeros(np.broadcast(T_, t_).shape + (len(KEEP),)); T_, t_ = np.broadcast_arrays(T_, t_); q = (T_ / (2 * np.pi) * NS) % NS; i0 = np.floor(q).astype(int) % NS; f = q - np.floor(q); f = f * f * (3 - 2 * f); h = 1 - ss(.03, .30, t_); b = ss(.42, .66, t_)
        for i, k in ((i0, 1 - f), ((i0 + 1) % NS, f)):
            for ch, u in (('a', (1 - h) * (1 - b)), ('b', (1 - h) * b)): np.add.at(w.reshape(-1, len(KEEP)), (np.arange(w.size // len(KEEP)), np.array([K[f'sk{z}{ch}'] for z in range(NS)])[i.ravel()]), (k * u).ravel())
        w[..., K['hips']] += h; return w
    W = weights(T[None], t); a, q, uv, w = gridwrap(P, W, lambda n_, m: (np.linspace(0, 1, m)[None], 1 - np.linspace(0, 1, n_)[:, None]))
    m = G.material('skirt', G.image(skirt_tex(p), 86), .82, double=True); out = [H.primitive(G, sc(a), q, q, uv, w, m)]
    # bones: from the waist to half way, half way to the hem
    for i in range(NS):
        j = int(round(i * NT / NS)); 
        J[f'sk{i}a'] = P[1, j].copy(); J[f'sk{i}b'] = P[NR // 2, j].copy()
    p['_hem'] = [P[-1, int(round(i * NT / NS))].copy() for i in range(NS)]
    # sash: folds wound round the waist, two ends hanging over the coat
    if p.get('sash'):
        u = np.linspace(0, 1, 13)[:, None]; hh = p.get('sashw', .85); y = y0 + .22 - u * hh; yy = y[:, 0]; rr, _ = ring_radius(cloud, c, yy, NT, .16, .08); sk_ = np.stack([np.interp((y0 - yy) / (y0 - y1), t[:, 0], R[:, j]) for j in range(NT)], 1); rr = np.where((yy < y0)[:, None], np.maximum(rr, sk_ + .05), rr) + .15 * np.sin(np.clip(u * 1.1, 0, 1) * np.pi) ** .6 + .035 * np.abs(np.sin(u * np.pi * 4 + np.sin(T)[None] * .9))
        S = np.stack([np.sin(T)[None] * rr, y + np.sin(T)[None] * .05, c[1] + np.cos(T)[None] * rr], -1); ws = np.zeros(S.shape[:2] + (len(KEEP),)); ws[..., K['hips']] = .6; ws[..., K['spine']] = .4
        a, q, uv, w = gridwrap(S, ws, lambda n_, m: (np.linspace(0, 6, m)[None], np.linspace(0, 1, n_)[:, None])); tx = stripes_tex(p['sash'], slant=.4, n=8, gold=p.get('sashg', '#d9a441')); ms = G.material('sash', G.image(tx, 86), .7, double=True); out.append(H.primitive(G, sc(a), q, q, uv, w, ms))
        for th0, L, wd in ((.62, .62, .55), (.92, .48, .46)):
            n_, mm = 12, 6; tt = np.linspace(.02, L, n_); th = th0 + (np.linspace(-.5, .5, mm)) * wd * .42; Tg, tg = np.meshgrid(th, tt); idx = tg * (NR - 1); i0 = np.clip(np.floor(idx).astype(int), 0, NR - 2); f = idx - i0; Rj = lambda ii: np.stack([np.interp(Tg[r], T, R[ii[r, 0]], period=2 * np.pi) for r in range(n_)]); rr = Rj(i0) * (1 - f) + Rj(i0 + 1) * f + .16 + .06 * np.cos(np.linspace(0, 9, mm))[None]
            E_ = np.stack([np.sin(Tg) * rr, y0 + (y1 - y0) * tg, c[1] + np.cos(Tg) * rr], -1); q = grid(n_, mm, False); uv = np.stack(np.meshgrid(np.linspace(0, .5, mm), np.linspace(0, 1, n_)), -1).reshape(-1, 2); out.append(H.primitive(G, sc(E_.reshape(-1, 3)), q, q, uv, weights(Tg, tg).reshape(-1, len(KEEP)), ms))
    return out
def headbox(v):
    k = (H.HEADW > .55); used = np.zeros(len(v), bool); used[np.unique(BODY[:, 1:5])] = True; h = v[k & used]; ey = (jpos(v, 'eye.L____head') + jpos(v, 'eye.R____head'))[1] / 2; up = h[h[:, 1] > ey + .3]; return dict(top=h[:, 1].max(), eye=ey, z0=up[:, 2].min(), z1=up[:, 2].max(), x=np.abs(up[:, 0]).max(), pts=h)
def turban(G, v, p, sc, J):
    t = p['turban']; h = headbox(v); cz = (h['z0'] + h['z1']) / 2; ax = h['x'] * 1.05 + .06; az = (h['z1'] - h['z0']) / 2 * 1.04 + .06; H_ = h['top'] - h['eye']; NV, NU = 46, 96; u = np.linspace(0, 2 * np.pi, NU, endpoint=False)[None]; s = np.linspace(0, 1, NV)[:, None]; bulk = t.get('bulk', .5)
    rim = h['eye'] + H_ * (.46 + .10 * np.cos(u)) - H_ * .30 * (1 - np.cos(u)) / 2                        # above the brow, lower at the back
    top = h['top'] + .20 + .5 * bulk; y = rim + (top - rim) * np.sin(s * np.pi / 2) ** 1.05; prof = np.cos(s * np.pi / 2) ** .62; out = bulk * np.sin(np.clip(s * 1.55, 0, 1) * np.pi) ** .8 * .95
    uu = (u + np.pi) % (2 * np.pi) - np.pi; ph = s * t.get('n', 6.5) + .85 * np.abs(uu) / np.pi * (1 if t.get('v', 1) else 0) + (0 if t.get('v', 1) else uu / np.pi * .5); ridge = np.abs(np.sin(ph * np.pi)) ** .55
    r = prof + 0; rx = ax * r + out * (1) + (ridge - .6) * .16 * (prof ** .3); rz = az * r + out * 1.0 + (ridge - .6) * .16 * (prof ** .3); rx = np.maximum(rx, 0.02 * (1 - s) + .0); rz = np.maximum(rz, .02 * (1 - s)); k = 1 - ss(.86, 1, s); rx *= k; rz *= k
    P = np.stack([np.sin(u) * rx + .02 * np.sin(u * 5), np.broadcast_to(y, rx.shape) + (ridge - .5) * .07, cz + np.cos(u) * rz], -1); P[..., 2] -= .25 * bulk * s ** 2
    W = np.broadcast_to(one('head', 1)[0], P.shape[:2] + (len(KEEP),)); rep = t.get('rep', 2); a, q, uv, w = gridwrap(P, W, lambda n_, m: (np.linspace(0, rep, m)[None] * np.ones((n_, 1)), np.linspace(0, 4, n_)[:, None] * np.ones((1, m))))
    mt = G.material('turban', G.image(stripes_tex(t['cols'], n=t.get('sn', 5), slant=t.get('slant', 1.2)), 88), .8, double=True); out_ = [H.primitive(G, sc(a), q, q, uv, w, mt)]
    p['_rim'] = lambda x, z: np.interp(np.arctan2(x, z - cz) % (2 * np.pi), u[0], rim[0], period=2 * np.pi)
    # the tail of the cloth, down the back
    if t.get('tail', 1):
        L = t.get('tlen', 4.6); n_, m = 16, 7; f = np.linspace(0, 1, n_)[:, None]; e = np.linspace(-.5, .5, m)[None]; y0 = rim[0, NU // 2] + .55; z0 = cz - az - bulk * .55 - .05; wd = .75 + .75 * f; P = np.stack([e * wd * 1.1 + 0 * f, y0 - f * L + 0 * e, z0 - .30 * f ** .6 + .09 * np.cos(e * 14) * (.3 + f)], -1)
        W = np.zeros((n_, m, len(KEEP))); q3 = f[:, 0] * 3; 
        for i, b in enumerate(TAIL): W[:, :, K[b]] = np.clip(1 - np.abs(q3 - (i + .5)), 0, 1)[:, None] + (0 if i < 2 else np.clip(q3 - 2.5, 0, 1)[:, None])
        W[:, :, K['head']] = np.clip(.5 - q3, 0, 1)[:, None]; W /= W.sum(2, keepdims=True); q = grid(n_, m, False); uv = np.stack(np.broadcast_arrays(e * .5 + .5, f * 2), -1).reshape(-1, 2); out_.append(H.primitive(G, sc(P.reshape(-1, 3)), q, q, uv, W.reshape(-1, len(KEEP)), mt))
        for i, b in enumerate(TAIL): J[b] = np.array([0, y0 - L * i / 3, z0 - .30 * (i / 3) ** .6])
        p['_tailend'] = np.array([0, y0 - L, z0 - .3])
    if t.get('gem'):
        fy = rim[0, 0] + .62; fz = cz + az + bulk * .95 + .12; gold = metal(G, '#e2ab3f'); red = G.material('gem', None, .08, color=(*(srgb(t['gem']) / 255) ** 2.2, 1)); out_ += [ball(G, sc, (0, fy, fz), (.24, .34, .10), 'head', gold), ball(G, sc, (0, fy, fz + .07), (.13, .19, .09), 'head', red)]
        for i in range(8): an = i / 8 * 2 * np.pi; out_.append(ball(G, sc, (np.sin(an) * .28, fy + np.cos(an) * .39, fz), (.055, .055, .055), 'head', gold, 8))
        if t.get('plume'):   # a feather standing over the brow
            n_ = 14; f = np.linspace(0, 1, n_)[:, None]; e = np.linspace(-1, 1, 5)[None]; wd = .34 * np.sin(np.clip(f * .92 + .10, 0, 1) * np.pi) ** .7; P = np.stack([e * wd + .25 * f ** 2, fy + .3 + f * 2.0 + 0 * e, fz + .05 - 1.1 * f ** 2 + .05 * (1 - e ** 2)], -1); q = grid(n_, 5, False); out_.append(H.primitive(G, sc(P.reshape(-1, 3)), q, q, np.stack(np.broadcast_arrays(e * .5 + .5, f), -1).reshape(-1, 2), one('head', n_ * 5), G.material('plume', G.image(plume_tex(t['plume']), 88), .7, double=True)))
    return out_
def plume_tex(c, W=64, Hh=256):
    y = np.linspace(0, 1, Hh)[:, None] * np.ones((1, W)); x = np.linspace(-1, 1, W)[None] * np.ones((Hh, 1)); a = np.ones((Hh, W, 3)) * srgb(c) * (.78 + .3 * (np.sin((y * 40 - np.abs(x) * 5) * np.pi) > 0))[..., None]; m = np.abs(x) < .08; a[m] = srgb('#f3e6c4'); return img(a)
def metal(G, c, rough=.28, m=1.0, tex=None):
    k = G.material('metal', tex, rough, color=(*(srgb(c) / 255) ** 2.2, 1), double=True); G.j['materials'][k]['pbrMetallicRoughness']['metallicFactor'] = m; return k
def ball(G, sc, c, r, bone, mat, n=16, W=None):
    P = np.array([[np.sin(b) * np.sin(a) * r[0] + c[0], np.cos(b) * r[1] + c[1], np.sin(b) * np.cos(a) * r[2] + c[2]] for b in np.linspace(0, np.pi, n // 2 + 1) for a in np.linspace(0, 2 * np.pi, n + 1)]); q = grid(n // 2 + 1, n + 1, False)[:, ::-1]; return H.primitive(G, sc(P), q, q, np.zeros((len(P), 2)), one(bone, len(P)) if W is None else np.repeat(W[None], len(P), 0), mat)
def lathe(G, sc, c, prof, bone, mat, up=(0, 1, 0), n=40, scale=(1, 1), uvk=1):
    """(radius, height) profile turned round an axis"""
    up = np.array(up, float); up /= np.linalg.norm(up); X = np.cross(up, [0, 0, 1] if abs(up[2]) < .9 else [1, 0, 0]); X /= np.linalg.norm(X); Z = np.cross(X, up); a = np.linspace(0, 2 * np.pi, n + 1); P = np.array([[np.array(c) + X * np.cos(t) * r * scale[0] + Z * np.sin(t) * r * scale[1] + up * h for t in a] for r, h in prof]); q = grid(len(prof), n + 1, False); uv = np.stack(np.meshgrid(a / (2 * np.pi) * uvk, np.linspace(0, 1, len(prof))), -1).reshape(-1, 2)
    P = P.reshape(-1, 3); return H.primitive(G, sc(P), q, q, uv, one(bone, len(P)) if isinstance(bone, str) else np.repeat(bone[None], len(P), 0), mat)
def shell(G, v, sc, pick, push, mat, uvs):
    """armour or cloth grown out of the body: the faces `pick`ed, pushed out along their normals"""
    n = H.vnormals(v, BODY[:, 1:5]); q = BODY[:, 1:5][pick[BODY[:, 1:5]].all(1)]; used = np.unique(q); mp = -np.ones(len(v), int); mp[used] = np.arange(len(used)); q = mp[q]; P = v[used] + n[used] * (push[used] if np.ndim(push) else push)[:, None] if np.ndim(push) else v[used] + n[used] * push; return H.primitive(G, sc(P), q, q, uvs(v[used]), H.FULLW[used], mat)
def bracers(G, v, sc, p):
    b = p['bracer']; col, gold = b[0], b[1]; out = []; W, Hh = 256, 256; y = np.linspace(0, 1, Hh)[:, None] * np.ones((1, W)); x = np.linspace(0, 1, W)[None] * np.ones((Hh, 1)); a = fabric(W, Hh, col, .05); e = np.minimum(y, 1 - y); a[e < .13] = srgb(gold); a[(e > .17) & (e < .20)] = srgb(gold); d = np.abs((x * 6) % 1 - .5) * 2 + np.abs((y * 3) % 1 - .5) * 2; a[(np.abs(d - .7) < .12) & (e > .22)] = srgb(gold)
    mt = metal(G, '#ffffff', .42, .75 if len(b) > 2 else .25, G.image(img(a), 88))
    for s in 'LR':
        a0 = jpos(v, f'lowerarm01.{s}____head'); a1 = jpos(v, f'wrist.{s}____head'); d = a1 - a0; L = np.linalg.norm(d); d /= L; t = ((v - a0) @ d) / L; k = (t > .30) & (t < .91) & (H.FULLW[:, K['fore' + s]] + H.FULLW[:, K['hand' + s]] > .85); r0 = v - a0 - np.outer((v - a0) @ d, d); ref = np.cross(d, [0, 0, 1.]); ref /= np.linalg.norm(ref); r2 = np.cross(d, ref)
        out.append(shell(G, v, sc, k, .20 + .05 * np.cos(t * 6), mt, lambda P: np.stack([np.arctan2((P - a0) @ ref, (P - a0) @ r2) / (2 * np.pi) + .5, (((P - a0) @ d) / L - .30) / .61], -1)))
    return out
def mirrors(G, v, sc, p, cloud):
    """char-aina: four polished plates over the chest"""
    out = []; g = metal(G, p.get('trim', '#d9a441'), .3); s_ = metal(G, p.get('plate', '#c9ccd4'), .16); y = p['_hip'] + (p['_sh'] - p['_hip']) * .56; w = np.zeros(len(KEEP)); w[K['chest']] = 1
    for sg in (1, -1):
        k = (np.abs(cloud[:, 1] - y) < .8) & (np.abs(cloud[:, 0]) < .7); z = (cloud[k, 2] * sg).max() * sg; c = (0, y, z - sg * .02); R = 1.02 * p.get('mir', 1); out.append(lathe(G, sc, c, [(R, 0), (R, .10), (R * .93, .17), (R * .88, .12)], 'chest', g, (0, .06, sg))); out.append(lathe(G, sc, c, [(R * .88, .12), (R * .55, .20), (R * .2, .24), (0, .25)], 'chest', s_, (0, .06, sg))); out.append(lathe(G, sc, (0, y, z + sg * .20), [(R * .24, 0), (R * .2, .08), (0, .14)], 'chest', g, (0, .06, sg)))
        for i in range(12): a = i / 12 * 2 * np.pi; out.append(ball(G, sc, (np.sin(a) * R * .72, y + np.cos(a) * R * .72, z + sg * .16), (.055, .055, .05), 'chest', g, 8))
    return out
def pads(G, v, sc, p):
    out = []; g = metal(G, p.get('trim', '#d9a441'), .3); s_ = metal(G, p.get('plate', '#3a3f4a'), .3)
    for s, sg in (('L', 1), ('R', -1)):
        c = jpos(v, f'upperarm01.{s}____head'); w = np.zeros(len(KEEP)); w[K['arm' + s]] = .55; w[K['cla' + s]] = .45; up = np.array([sg * .75, .75, 0]); up = up / np.linalg.norm(up)
        big = .78 + .22 * p['_shw'] / 1.75
        for i, (r, h) in enumerate(((1.16 * big, .50), (1.0 * big, .76))): q = c + up * (h - .45) + np.array([sg * .12 * (1 - i), -.22 * (1 - i), 0]); prof = [(np.sin(a) * r, np.cos(a) * r * .62) for a in np.linspace(1.35, 0, 8)]; out.append(lathe(G, sc, q, prof, w, s_, up)); out.append(lathe(G, sc, q, [(np.sin(1.35) * r + .0, np.cos(1.35) * r * .62 - .05), (np.sin(1.35) * r + .06, np.cos(1.35) * r * .62), (np.sin(1.25) * r + .03, np.cos(1.25) * r * .62 + .02)], w, g, up))
    return out
def mail_tex(W=512, Hh=512, c='#8a8f99'):
    y, x = np.mgrid[0:Hh, 0:W] / 16.; x = x + (np.floor(y) % 2) * .5; d = np.hypot(x % 1 - .5, y % 1 - .5); a = np.ones((Hh, W, 3)) * srgb('#1c1e24'); k = np.abs(d - .36) < .13; a[k] = srgb(c); a[k & ((y % 1) < .45)] *= 1.25; return img(a)
def helmet(G, v, p, sc):
    h = headbox(v); t = p['helmet']; cz = (h['z0'] + h['z1']) / 2; ax = h['x'] * 1.10 + .10; az = (h['z1'] - h['z0']) / 2 * 1.08 + .10; y0 = h['eye'] + (h['top'] - h['eye']) * .38; Ht = h['top'] - y0 + .35; steel = metal(G, t.get('col', '#4b505c'), .26); g = metal(G, t.get('trim', '#d9a441'), .3); c = (0, y0, cz); out = []
    dome = [(1.0 * np.cos(a) ** .8, np.sin(a) * Ht) for a in np.linspace(0, 1.50, 12)] + [(.10, Ht + .10), (.07, Ht + .35)]; out.append(lathe(G, sc, c, dome, 'head', steel, scale=(-ax, az)))
    out.append(lathe(G, sc, c, [(1.02, -.10), (1.07, 0), (1.05, .22), (1.0, .30)], 'head', g, scale=(-ax, az))); out.append(lathe(G, sc, (0, y0 + Ht + .1, cz), [(.17, 0), (.20, .12), (.08, .26), (.10, .36), (.045, .5), (.0, 1.35)], 'head', g, n=16))
    for i in range(4): a0 = i * np.pi / 2 + np.pi / 4; P = np.array([[np.sin(a0 + e * .05) * ax * (np.cos(b) ** .8 + .015), y0 + np.sin(b) * (Ht + .02), cz + np.cos(a0 + e * .05) * az * (np.cos(b) ** .8 + .015)] for b in np.linspace(.12, 1.45, 10) for e in (-1, 0, 1)]); q = grid(10, 3, False); out.append(H.primitive(G, sc(P), q, q, np.zeros((len(P), 2)), one('head', len(P)), g))
    if t.get('nose', 1): zf = max(h['pts'][np.abs(h['pts'][:, 1] - (h['eye'] - .35)) < .3][:, 2].max() + .10, cz + az); P = np.array([[x * w, y, z + (.05 if x == 0 else 0)] for y, w, z in ((y0 + .5, .10, cz + az * 1.06), (y0 + .1, .10, zf + .02), (h['eye'] + .1, .09, zf), (h['eye'] - .35, .16, zf), (h['eye'] - .55, .20, zf), (h['eye'] - .68, .02, zf)) for x in (-1, 0, 1)]); q = grid(6, 3, False); out.append(H.primitive(G, sc(P), q, q, np.zeros((len(P), 2)), one('head', len(P)), g))
    # curtain of mail round the neck
    n_, m = 9, 60; f = np.linspace(0, 1, n_)[:, None]; u = np.linspace(.62, 2 * np.pi - .62, m)[None]; L = 2.05; r = 1.0 + .10 * f + .04 * np.sin(u * 14) * f; P = np.stack([np.sin(u) * ax * r, y0 - .02 - f * L * (1 - .18 * np.cos(u * 2)), cz + np.cos(u) * az * r], -1); W = np.zeros((n_, m, len(KEEP))); k = ss(.55, 1, f) * .45; W[..., K['head']] = 1 - k; W[..., K['neck']] = k; q = grid(n_, m, False); out.append(H.primitive(G, sc(P.reshape(-1, 3)), q, q, np.stack(np.broadcast_arrays(u * 1.5, f * 1.1), -1).reshape(-1, 2), W.reshape(-1, len(KEEP)), metal(G, '#ffffff', .4, .8, G.image(mail_tex(), 85))))
    if t.get('plume'):
        for sg in (-1, 1): n_ = 16; f = np.linspace(0, 1, n_)[:, None]; e = np.linspace(-1, 1, 5)[None]; wd = .34 * np.sin(np.clip(f * .92 + .08, 0, 1) * np.pi) ** .6; P = np.stack([sg * (ax * .72 + .55 * f ** 1.5) + e * wd * .5, y0 + .55 + 2.5 * f - .5 * f ** 3 + 0 * e, cz + az * .55 - 1.5 * f ** 2 + e * wd * .8], -1); q = grid(n_, 5, False); out.append(H.primitive(G, sc(P.reshape(-1, 3)), q, q, np.stack(np.broadcast_arrays(e * .5 + .5, f), -1).reshape(-1, 2), one('head', n_ * 5), G.material('plume', G.image(plume_tex(t['plume']), 88), .7, double=True)))
    p['_rim'] = lambda x, z: np.full(np.shape(x), y0)
    return out
def cape(G, v, p, sc, cloud, J):
    c = p['cape']; sh = p['_sh']; w = p['_shw']; knee = jpos(v, 'lowerleg01.L____head')[1]; n_, m = 22, 15; f = np.linspace(0, 1, n_)[:, None]; e = np.linspace(-1, 1, m)[None]; k = (np.abs(cloud[:, 1] - sh) < 1.2); zb = cloud[k, 2].min() - .22; y0 = sh + .55; y1 = knee - .3; hw = w * (.80 + .55 * f ** .8)
    P = np.stack([e * hw, y0 - .5 * e ** 2 * (1 - f) + (y1 - y0) * f, zb - .30 * f - .55 * ss(0, .3, f) * 0 + .95 * (1 - f) ** 3 * np.abs(e) ** 2 + .13 * np.cos(e * 13) * (.2 + f) - .55 * f], -1); W = np.zeros((n_, m, len(KEEP))); q3 = f[:, 0] * 3; q2 = (e[0] + 1)
    for i in range(3):
        wi = np.clip(1 - np.abs(q2 - i), 0, 1)
        for j, ch in enumerate('abc'): W[:, :, K[f'cp{i}{ch}']] = (np.clip(1 - np.abs(q3 - (j + .5)), 0, 1) + (np.clip(q3 - 2.5, 0, 1) if j == 2 else 0))[:, None] * wi[None]
    top = np.clip(.5 - q3, 0, 1)[:, None]; W[:, :, K['chest']] += top; W /= W.sum(2, keepdims=True)
    for i in range(3):
        for j, ch in enumerate('abc'): J[f'cp{i}{ch}'] = np.array([(i - 1) * w * (.8 + .18 * j), y0 + (y1 - y0) * j / 3 - (.5 if i != 1 else 0) * (j == 0), zb - .28 * j])
    p['_capeend'] = [np.array([(i - 1) * w * 1.3, y1, zb - .85]) for i in range(3)]
    W_, Hh = 512, 512; y = np.linspace(0, 1, Hh)[:, None] * np.ones((1, W_)); x = np.linspace(0, 1, W_)[None] * np.ones((Hh, 1)); a = fabric(W_, Hh, c['col'], .03); buti(a, x * 10, y * 12, c.get('buti', c['edge']), .5, .2); border(a, np.minimum(np.minimum(x, 1 - x) * 1.0, 1 - y), .09, c['edge'], c.get('gold', '#d9a441'), np.where(1 - y < np.minimum(x, 1 - x), x, y), 22)
    q = grid(n_, m, False); return [H.primitive(G, sc(P.reshape(-1, 3)), q, q, np.stack(np.broadcast_arrays(e * .5 + .5, f), -1).reshape(-1, 2) * [1, -1] + [0, 1], W.reshape(-1, len(KEEP)), G.material('cape', G.image(img(a), 86), .8, double=True))]

# ---------- coat tops ----------
def angarkha(base, edge, gold='#d9a441', but=None, cross=1, sleeve=None, mailb=None):
    """a coat that ties across the chest, with a woven border round neck, front and cuffs"""
    def f(P):
        x = P['x'] / P['w']; y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); a = np.broadcast_to(srgb(base), x.shape + (3,)).copy(); fr = P['nz'] > -.05
        if but: buti(a, P['x'] * 1.35 + P['z'] * .6, P['y'] * 1.35, but, .9, .23)
        if mailb: a[:] = srgb('#33363f'); r = np.hypot(((P['x'] + P['z'] * .5) * 5 + (np.floor(P['y'] * 5) % 2) * .5) % 1 - .5, (P['y'] * 5) % 1 - .5); a[np.abs(r - .33) < .13] = srgb('#a4a9b5')
        if cross: d = np.abs(x + .10 - (y - .42) * .85 * 1.0); bnd = (fr & (y > .02) & (y < 1.15) & (d < .15)); g = fr & (y > .02) & (y < 1.15) & (np.abs(d - .15) < .025); a[bnd] = srgb(edge); a[g] = srgb(gold)
        else: d = np.abs(x); bnd = fr & (d < .13); a[bnd] = srgb(edge); a[fr & (np.abs(d - .13) < .025)] = srgb(gold); a[fr & (np.hypot(x * P['w'], ((P['y'] * 1.1) % 1 - .5) / 1.1) < .09)] = srgb(gold)
        nk = np.hypot(P['x'], (P['y'] - P['sh'] - .75)); a[(nk < 1.05) & (y > .9)] = srgb(edge); a[(np.abs(nk - 1.05) < .05) & (y > .9)] = srgb(gold)
        s = np.abs(x); 
        if sleeve: a[s > 1.35] = srgb(sleeve)
        a[(np.abs(s - 1.42) < .13) & (y < 1.1)] = srgb(edge); a[(np.abs(np.abs(s - 1.42) - .13) < .02)] = srgb(gold)
        return a
    return f
def churi(col, line=None):
    def f(P):
        a = np.broadcast_to(srgb(col), P['x'].shape + (3,)).copy(); y = P['y'] - P['hip']; k = y < -6.0; a[k] *= (.86 + .14 * np.sin(y[k] * 16))[:, None]
        if line: a[(np.abs(P['nx']) > .97)] = srgb(line)
        return a
    return f

def beardmesh(px): return px
def build(name, p):
    p = dict(p); v = H.shape(p); v = H.stylise(v, p.get('head', 1.06)); ms = H.expr(p); v = v + ms[1] * p.get('mood', .1); v0 = v; v = H.posehands(v, Both())
    k = .1; ground = v[BODY[:, 1:5].ravel(), 1].min() - .12; unit = (jpos(H.BASE, 'eye.L____head') - jpos(H.BASE, 'eye.R____head'))[0]; hs = (jpos(v, 'eye.L____head') - jpos(v, 'eye.R____head'))[0] / unit; bs = np.linalg.norm(jpos(v, 'neck01____head') - jpos(v, 'spine05____head')) / np.linalg.norm(jpos(H.BASE, 'neck01____head') - jpos(H.BASE, 'spine05____head'))
    p['_hip'] = jpos(v, 'spine05____head')[1]; p['_sh'] = jpos(v, 'upperarm01.L____head')[1]; p['_shw'] = jpos(v, 'upperarm01.L____head')[0]; hsz = p.get('head', 1.06); G = H.GLB(); G.j['asset']['generator'] = 'talwar warriors.py'; prims = []; J = {}
    sc = lambda x: np.stack([x[:, 0], x[:, 1] - ground, x[:, 2]], 1) * k
    H.Proxy.C.clear(); dele = np.zeros(len(H.BASE), bool); worn = []
    for nm in p['clothes']:
        px = H.Proxy('clothes', nm); fv = px.fit(v, bs)
        if p.get('bare') and 'suit' in nm:           # trousers only: drop the shirt
            lab = px.parts(); keep = np.array([fv[lab == l, 1].max() < p['_hip'] + 2.2 for l in lab]) if len(np.unique(lab)) < 50 else fv[:, 1] < p['_hip'] + 1; f = keep[px.q].all(1); px.q = px.q[f]; px.uq = px.uq[f]; low = v[:, 1] < p['_hip'] + .8; dele |= px.dele & low; px._cut = keep
        else: dele |= px.dele
        worn.append((px, fv))
    b = BODY[~dele[BODY[:, 1:5]].all(1)]; prims.append(H.primitive(G, sc(v), b[:, 1:5], b[:, 6:10], UV, H.FULLW, G.material('skin', G.image(H.skin_tex(p, v), 90), .62), [m * k * hsz for m in ms]))
    for px, fv in worn:
        if px.name.startswith('shoes'):
            t = px.tex('diffuse').convert('RGB'); a = np.asarray(t, float); l = a.mean(2, keepdims=True); t = Image.fromarray(np.clip(a * .15 + l / 130 * srgb(p.get('shoe', '#6b3a1c')) * .85, 0, 255).astype(np.uint8)).resize((512, 512)); mat = G.material('shoes', G.image(t), .55)
        else: t, nm = H.cloth_tex(px, fv, p); mat = G.material('cloth', G.image(t), .84, G.image(nm, 80) if nm else None, double=True)
        prims.append(H.primitive(G, sc(fv), px.q, px.uq, px.uv, px.bw(), mat))
    tr = [K[b] for b in ('hips', 'spine', 'chest', 'claL', 'claR', 'thighL', 'thighR', 'shinL', 'shinR')]; ub = np.unique(BODY[:, 1:5]); parts = [v[ub][H.FULLW[ub][:, tr].sum(1) > .8]]
    for px, fv in worn:
        if 'shoes' not in px.name: u = np.unique(px.q); parts.append(fv[u][px.bw()[u][:, tr].sum(1) > .8])
    cloud = np.concatenate(parts)
    if p.get('skirt'): prims += skirt(G, v, cloud, p, sc, J)
    if p.get('turban'): prims += turban(G, v, p, sc, J)
    if p.get('helmet'): prims += helmet(G, v, p, sc)
    if p.get('bracer'): prims += bracers(G, v, sc, p)
    if p.get('pads'): prims += pads(G, v, sc, p)
    if p.get('mirror'): prims += mirrors(G, v, sc, p, cloud)
    if p.get('cape'): prims += cape(G, v, p, sc, cloud, J)
    if p.get('mask'):      # a cloth over nose and mouth
        ey = (jpos(v, 'eye.L____head') + jpos(v, 'eye.R____head')) / 2; s = (jpos(v, 'eye.L____head') - jpos(v, 'eye.R____head'))[0]; pk = (H.HEADW > .3) & (v[:, 1] < ey[1] - .42 * s) & (v[:, 1] > ey[1] - 2.9 * s) & (v[:, 2] > ey[2] - 2.6 * s); prims.append(shell(G, v, sc, pk, .11, G.material('mask', G.image(stripes_tex(p['mask'], n=3)), .85, double=True), lambda P: np.stack([P[:, 0] * .4 + .5, P[:, 1] * .4 % 1], -1)))
    def alpha(kind, nm, tint=None, rough=.55, scale=hs, morph=False, cut=False, tailw=False):
        px = H.Proxy(kind, nm); im = px.tex('').convert('RGBA')
        if tint is not None: a = np.asarray(im, float).copy(); l = a[..., :3].mean(2, keepdims=True); a[..., :3] = np.clip(srgb(tint) * (l / max(20, np.percentile(l[a[..., 3] > 120], 80))) ** .8, 0, 255); im = Image.fromarray(a.astype(np.uint8))
        a = np.asarray(im, float); rgb = a[..., :3]; al = a[..., 3:] / 255; bl = lambda x: np.stack([np.asarray(Image.fromarray(np.clip(x[..., i], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), float) for i in range(x.shape[2])], 2); fl = bl(rgb * al) / np.maximum(bl(al * 255) / 255, .02); rgb = rgb * al + np.clip(fl, 0, 255) * (1 - al); im = Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), a[..., 3:]], 2).astype(np.uint8))
        if max(im.size) > 1024: im = im.resize((1024, 1024), Image.LANCZOS)
        mt = G.material(kind, G.image(im, 85), rough, alpha=True, double=True); fv = px.fit(v, scale); q, uq = px.q, px.uq; bw = px.bw()
        if cut and p.get('_rim'): kq = (fv[q][:, :, 1] < p['_rim'](fv[q][:, :, 0], fv[q][:, :, 2]) + .12).all(1); q, uq = q[kq], uq[kq]
        if tailw:   # the plait swings on its own bones
            h = headbox(v); nk = jpos(v, 'neck01____head'); y0 = nk[1] + 1.0; lo = fv[:, 1].min(); back = (fv[:, 1] < y0) ; ctr = lambda y: fv[(np.abs(fv[:, 1] - y) < .5) & back].mean(0) if ((np.abs(fv[:, 1] - y) < .5) & back).any() else np.array([0, y, nk[2] - 1]); L = max(.6, y0 - lo)
            for i, bn in enumerate(TAIL): J[bn] = ctr(y0 - L * i / 3 - .05); J[bn][1] = y0 - L * i / 3
            p['_tailend'] = np.array([J['tail2'][0], lo, J['tail2'][2]]); q3 = np.clip((y0 - fv[:, 1]) / L * 3, 0, 3); bw = bw.copy(); on = ss(0, .5, q3); bw *= (1 - on)[:, None]
            for i, bn in enumerate(TAIL): bw[:, K[bn]] += on * (np.clip(1 - np.abs(q3 - (i + .5)), 0, 1) + (np.clip(q3 - 2.5, 0, 1) if i == 2 else np.clip(.5 - q3, 0, 1) if i == 0 else 0))
        mm = [(m[px.ref] * px.w[:, :, None]).sum(1) * k * hsz for m in ms] if morph else None; prims.append(H.primitive(G, sc(fv), q, uq, px.uv, bw, mt, mm))
    hc = p.get('haircol', '#15100e')
    if p.get('hair'): alpha('hair', p['hair'], hc, cut=True, tailw=p.get('plait'))
    if p.get('beard'): alpha('hair', 'Full_beard', p.get('beardcol', hc), .8, scale=hs, morph=True)
    if p.get('tache'): alpha('hair', 'Moustache', p.get('beardcol', hc), .7, scale=hs * p['tache'], morph=True)
    alpha('eyebrows', p.get('brows', 'eyebrow006' if p['g'] > .5 else 'eyebrow001'), hc if p['age'] > 60 else '#1a1210', .8, morph=True); alpha('eyelashes', 'eyelashes02' if p['g'] > .5 else 'Eyelashes01', '#0d0908', .8, morph=True)
    px = H.Proxy('eyes', 'Low-Poly'); prims.append(H.primitive(G, sc(px.fit(v, hs)), px.q, px.uq, px.uv, px.bw(), G.material('eyes', G.image(Image.fromarray((np.asarray(Image.open(px.dir + 'textures/brown_eye.png').convert('RGB').resize((512, 512)), float) ** np.array([1.25, 1.35, 1.4]) / 255 ** np.array([.25, .35, .4])).astype(np.uint8)), 90), .08), [np.zeros((len(px.ref), 3))] * 4))
    for bn in KEEP[:B0]: J[bn] = jpos(v, H.JP[bn])
    use = [bn for bn in KEEP if bn in J]; ix = np.array([use.index(bn) if bn in J else 0 for bn in KEEP])
    J = {bn: (J[bn] - [0, ground, 0]) * k for bn in use}; nodes = G.j['nodes']
    for bn in use: nodes.append(dict(name=bn, translation=(J[bn] - (J[H.PAR[bn]] if H.PAR[bn] else 0)).tolist()))
    for i, bn in enumerate(use):
        ch = [use.index(c) for c in use if H.PAR[c] == bn]
        if ch: nodes[i]['children'] = ch
    # joint numbers were written for the full list: move them to the list this person uses
    for a in G.j['accessors']:
        if a['componentType'] == 5121 and a['type'] == 'VEC4' and not a.get('normalized'): bv = G.j['bufferViews'][a['bufferView']]; o = bv['byteOffset']; n = bv['byteLength']; G.bin[o:o + n] = ix[np.frombuffer(bytes(G.bin[o:o + n]), np.uint8)].astype(np.uint8).tobytes()
    ex = {}
    for s in 'RL':
        palm = (jpos(v, f'finger3-1.{s}____head') * .62 + jpos(v, f'wrist.{s}____head') * .38 - [0, ground, 0]) * k; kn = jpos(v0, f'finger2-1.{s}____head') - jpos(v0, f'finger5-1.{s}____head'); kn /= np.linalg.norm(kn); al = jpos(v0, f'finger3-1.{s}____head') - jpos(v0, f'wrist.{s}____head'); al /= np.linalg.norm(al); pn = np.cross(al, kn); pn /= np.linalg.norm(pn)
        if pn[1] > 0: pn = -pn
        ex[s] = dict(palm=(palm - J['hand' + s] + pn * .020).tolist(), knuckle=kn.tolist(), palmN=pn.tolist(), along=al.tolist())
    sx = lambda P: ((P - [0, ground, 0]) * k).tolist(); ends = {}
    if p.get('_hem'): ends.update({f'sk{i}': sx(P) for i, P in enumerate(p['_hem'])})
    if p.get('_tailend') is not None: ends['tail'] = sx(p['_tailend'])
    if p.get('_capeend'): ends.update({f'cp{i}': sx(P) for i, P in enumerate(p['_capeend'])})
    ibm = np.tile(np.eye(4), (len(use), 1, 1))
    for i, bn in enumerate(use): ibm[i, :3, 3] = -J[bn]
    G.j['skins'].append(dict(joints=list(range(len(use))), skeleton=0, inverseBindMatrices=G.acc(ibm.transpose(0, 2, 1).reshape(-1, 16).astype('<f4'), 'MAT4', 5126, None)))
    face = [q for q in prims if 'targets' in q]; rest = [q for q in prims if 'targets' not in q]; G.j['meshes'] += [dict(name='face', primitives=face, weights=[0] * 4, extras=dict(targetNames=H.EXPR)), dict(name='body', primitives=rest)]; nodes += [dict(name='face', mesh=0, skin=0), dict(name='body', mesh=1, skin=0)]
    G.j['scenes'][0]['nodes'] = [0, len(nodes) - 2, len(nodes) - 1]; G.j['scenes'][0]['extras'] = dict(hands=ex, ends=ends, height=float(sc(v)[BODY[:, 1:5].ravel(), 1].max()), eye=((J['eyeL'] + J['eyeR']) / 2).tolist())
    os.makedirs(H.A.out, exist_ok=True); fn = f'{H.A.out}/{name}.glb'; G.save(fn); tri = sum(G.j['accessors'][q['indices']]['count'] for q in prims) // 3; print(name, os.path.getsize(fn) // 1024, 'KB', tri, 'tris, height %.2f' % G.j['scenes'][0]['extras']['height'], flush=True)

IND = H.IND; E = {'*eyes/@-eye-size-big': .5}; EF = {'*eyes/@-eye-size-big': 1.0, 'chin/chin-width-min': .45, 'nose/nose-scale-horiz-decr': .35, 'nose/nose-width3-min': .4, 'head/head-oval': .4, 'chin/chin-height-min': .2}
skin0 = H.skin_tex
def skin_tex(p, v, size=1024):
    im = skin0(p, v, size)
    if p['g'] < .5: return im
    a = np.asarray(im, float); body = F[F[:, 5] == 0]; pos, m = H.raster(UV[body[:, 6:10]], v[body[:, 1:5]], size); eL, eR = jpos(v, 'eye.L____head'), jpos(v, 'eye.R____head'); s = eL[0] - eR[0]; ey = (eL[1] + eR[1]) / 2; X = pos[..., 0] / s; Y = (pos[..., 1] - ey) / s; Z = (pos[..., 2] - eL[2]) / s; f = m & (Z > -.3)
    red = (a[..., 0] - a[..., 1]) / np.maximum(a[..., 0], 1); lip = np.clip(1.6 - ((X / .44) ** 2 + ((Y + 1.12) / .26) ** 2) * 1.2, 0, 1) * f * np.clip((red - .30) * 7, 0, 1); a = a * (1 - lip[..., None] * .6) + srgb('#a02c3c') * lip[..., None] * .6
    for sx in (-1, 1): k = np.clip(1 - (((X - sx * .5) / .40) ** 2 + ((Y + .02) / .21) ** 2), 0, 1) ** .7 * f; a *= (1 - .55 * k)[..., None]
    for sx in (-1, 1): u = (sx * X - .20) / .62; th = .052 * (1 - .75 * np.clip(u, 0, 1)); k = np.clip(1.5 - np.abs(Y - (.36 + .20 * np.sin(np.clip(u, 0, 1) * 2.3))) / th, 0, 1) * (u > 0) * (u < 1) * f; a = a * (1 - k[..., None] * .8) + srgb('#1c1210') * k[..., None] * .8
    return img(a)
H.skin_tex = skin_tex
SUIT, SUITF = 'male_casualsuit02', 'male_casualsuit02'
G_ = '#d9a441'
PEOPLE = {
 'tara':    dict(g=1, age=21, weight=-.15, muscle=.35, height=.05, race=IND, tone=.46, head=1.07, hair='Braid01', plait=0, clothes=[SUITF, 'shoes04'], top=angarkha('#f2a51e', '#8c1330', but='#fff0c8'), bottom=churi('#7d1230'), skirt=dict(col='#f2a51e', buti='#fff0c8', edge='#8c1330', len=-.10, flare=1.7), sash=['#8c1330', '#b51f3c'], bracer=['#5b2f18', G_], bindi=1, shoe='#8a4a1e', extra={**EF, 'mouth/mouth-angles-up': .2, '*cheek/@-cheek-bones-out': .3}),
 'bhola':   dict(g=0, age=19, weight=-.45, muscle=-.2, height=.05, race=IND, tone=.50, head=1.09, hair='short02', clothes=[SUIT, 'shoes04'], top=angarkha('#ece4d0', '#3f7d4a', '#e8c56a', cross=1), bottom=churi('#d9cfb4'), skirt=dict(col='#ece4d0', edge='#3f7d4a', len=-.25, flare=1.4, bw=.08), sash=['#3f7d4a', '#5d9c5f'], turban=dict(cols=['#3f8f55', '#e9d9a0', '#3f8f55', '#2d6b3f'], bulk=.42, tlen=3.4), extra={**E, 'head/head-oval': .4, '*ears/@-ear-size-big': .6}),
 'gajraj':  dict(g=0, age=44, weight=1.0, muscle=.2, height=.05, race=IND, tone=.52, head=1.05, hair='short04', tache=1.12, clothes=[SUIT, 'shoes04'], top=angarkha('#e8752a', '#f4e8cc', G_, cross=0), bottom=churi('#f0e6cf'), skirt=dict(col='#f6ecd6', panel='#e8752a', edge='#b8391b', len=-.30, flare=1.3), sash=['#f0e2bf', '#c9402a', '#f0e2bf', '#f0e2bf'], turban=dict(cols=['#c9302a', '#f2b233', '#c9302a', '#a01f22'], bulk=.62), extra={**E, 'stomach/stomach-tone-decr': 1.0, 'stomach/stomach-pregnant-incr': .55, 'head/head-round': .7, '*cheek/@-cheek-volume-inflate': .8}),
 'ustad':   dict(g=0, age=70, weight=-.1, muscle=.3, height=.10, race=IND, tone=.38, head=1.05, hair='short04', haircol='#d8d4cb', beard=1, tache=1.0, clothes=[SUIT, 'shoes01'], top=angarkha('#f3efe4', '#c9b78a', '#c79a3c', but='#e2d3a8'), bottom=churi('#e9e2cf'), skirt=dict(col='#f3efe4', buti='#dcc88f', edge='#c9b78a', len=.25, flare=2.0), sash=['#2b4d8c', '#dfe6f2', '#2b4d8c', '#2b4d8c'], turban=dict(cols=['#f4f0e6', '#e6dfcc'], bulk=.55, gem='#2456b8'), bracer=['#3b2a1e', '#b98d3c'], extra=dict(E)),
 'noor':    dict(g=1, age=26, weight=-.2, muscle=.1, height=.12, race=IND, tone=.40, head=1.07, hair='ponytail01', plait=1, clothes=[SUITF, 'shoes04'], top=angarkha('#c81e6e', '#3a1152', G_, but='#ffd58a'), bottom=churi('#3a1152'), skirt=dict(col='#c81e6e', buti='#ffd58a', panel='#a31260', edge='#3a1152', len=.55, flare=3.6, pl=32, nx=44), sash=['#ffd23f', '#e59a1c'], bracer=['#d9a441', '#fff0c0', 1], bindi=1, shoe='#d9a441', blush='#c23b55', extra={**EF, 'mouth/mouth-angles-up': .3, '*cheek/@-cheek-bones-out': .3}),
 'mirza':   dict(g=0, age=31, weight=-.3, muscle=.1, height=.28, race=IND, tone=.32, head=1.05, hair='short04', tache=.92, clothes=[SUIT, 'shoes01'], top=angarkha('#128f9a', '#f1e7cc', G_, but='#e9f7ee'), bottom=churi('#f1ead6'), skirt=dict(col='#128f9a', buti='#e9f7ee', edge='#0c4c63', len=.45, flare=2.5), sash=['#f1e7cc', '#e06a86', '#f1e7cc', '#f1e7cc'], turban=dict(cols=['#f4ecd8', '#e77f98', '#f4ecd8', '#128f9a'], bulk=.45, gem='#0f9f6a', plume='#f7f3e8'), bracer=['#0c4c63', G_], shoe='#c98d2f', extra={**E, 'head/head-invertedtriangular': .5, 'chin/chin-prominent-more': .2}),
 'chhaya':  dict(g=1, age=29, weight=-.25, muscle=.5, height=.10, race=IND, tone=.55, head=1.05, hair='short01', clothes=[SUITF, 'shoes03'], top=angarkha('#1d1b2e', '#4a3a78', '#8f86b8'), bottom=churi('#15131f'), skirt=dict(col='#1d1b2e', edge='#4a3a78', gold='#8f86b8', len=-.20, flare=1.5), sash=['#4a3a78', '#322a55'], sashg='#8f86b8', turban=dict(cols=['#24213a', '#3b3360', '#24213a', '#1a182a'], bulk=.34, tlen=6.0), mask=['#2a2645', '#24213a'], bracer=['#15131f', '#8f86b8'], shoe='#26222f', extra=dict(EF)),
 'devika':  dict(g=1, age=35, weight=.0, muscle=.7, height=.35, race=IND, tone=.58, head=1.04, hair='ponytail01', plait=1, clothes=[SUITF, 'shoes01'], top=angarkha('#0f6b5c', '#e9dfc4', G_, cross=0), bottom=churi('#17324a'), skirt=dict(col='#0f6b5c', edge='#e9dfc4', gold='#c23a22', len=-.05, flare=1.7), sash=['#c23a22', '#e9dfc4', '#c23a22', '#c23a22'], bracer=['#c98d2f', '#fff0c0', 1], pads=1, plate='#b9863a', trim='#f0d9a0', bindi=1, extra={**EF, '*cheek/@-cheek-bones-out': .4}),
 'bir':     dict(g=0, age=23, weight=-.15, muscle=.4, height=.15, race=IND, tone=.28, head=1.06, hair='short02', clothes=[SUIT, 'shoes01'], top=angarkha('#a8142c', '#f0c75a', '#fff2c8', but='#f0c75a', cross=0), bottom=churi('#f5efe0'), skirt=dict(col='#a8142c', buti='#f0c75a', edge='#f0c75a', gold='#8c1022', len=.30, flare=2.0), sash=['#f0c75a', '#fff0c4', '#f0c75a', '#d99a2a'], turban=dict(cols=['#f0b428', '#ffe28a', '#f0b428', '#c9302a'], bulk=.58, gem='#c81632', plume='#ffffff'), cape=dict(col='#f2ead6', edge='#a8142c'), bracer=['#d9a441', '#fff0c0', 1], shoe='#d9a441', extra={**E, 'chin/chin-prominent-more': .3}),
 'bheema':  dict(g=0, age=37, weight=.75, muscle=1.0, height=.75, race=IND, tone=.66, head=1.0, hair='short04', tache=1.18, bare=1, clothes=[SUIT, 'shoes04'], top='#7a4a2a', bottom=churi('#e9dcc0'), skirt=dict(col='#e9dcc0', edge='#c23a22', len=-.45, flare=1.2), sash=['#c23a22', '#8c1e14'], sashw=1.15, bracer=['#6b3c1c', '#c98d2f'], stubble=.35, extra={**E, 'head/head-square': .8, 'torso/torso-scale-horiz-incr': .35, 'stomach/stomach-tone-decr': .4}),
 'kesari':  dict(g=1, age=46, weight=.1, muscle=.8, height=.25, race=IND, tone=.50, head=1.04, hair='bob01', haircol='#5b5450', clothes=[SUITF, 'shoes01'], top=angarkha('#d8541a', '#2a2430', G_, mailb=0), bottom=churi('#2a2430'), skirt=dict(col='#d8541a', panel='#b83c12', edge='#2a2430', len=.0, flare=1.9), sash=['#2a2430', '#f0c75a', '#2a2430', '#2a2430'], turban=dict(cols=['#e8691f', '#ffb347', '#e8691f', '#2a2430'], bulk=.50), bracer=['#4a505c', G_, 1], mirror=1, mir=.85, extra={**E, 'head/head-rectangular': .4}),
 'shamsher':dict(g=0, age=40, weight=.1, muscle=.8, height=.45, race=IND, tone=.44, head=1.03, beard=1, tache=1.05, clothes=[SUIT, 'shoes01'], top=angarkha('#33363f', '#1f4d63', '#c9ccd4', mailb=1), bottom=churi('#1b2a3a'), skirt=dict(col='#1f4d63', edge='#c9ccd4', gold='#1b2a3a', len=.05, flare=1.7), sash=['#c9ccd4', '#8b95a5'], sashg='#1b2a3a', helmet=dict(col='#8d95a3', trim='#c9ccd4', plume='#2f7fa3'), pads=1, plate='#8d95a3', trim='#d5d9e2', mirror=1, bracer=['#8d95a3', '#e9edf5', 1], extra=dict(E)),
 'rudra':   dict(g=0, age=52, weight=.25, muscle=.95, height=.60, race=IND, tone=.42, head=1.03, beard=1, tache=1.18, beardcol='#2b2522', clothes=[SUIT, 'shoes01'], top=angarkha('#33363f', '#7a0f1c', G_, mailb=1), bottom=churi('#1a1216'), skirt=dict(col='#2a1218', buti='#c98d2f', edge='#7a0f1c', len=.25, flare=2.1), sash=['#7a0f1c', '#a81a28'], helmet=dict(col='#24262e', trim='#e2ab3f', plume='#a81226'), pads=1, plate='#24262e', mirror=1, mir=1.12, cape=dict(col='#5a0d18', edge='#1a0c10', buti='#d9a441'), bracer=['#24262e', '#e2ab3f', 1], shoe='#2a1a14', extra={**E, 'head/head-rectangular': .6, 'eyebrows/eyebrows-angle-down': .0}),
}
PEOPLE['rudra']['extra'].pop('eyebrows/eyebrows-angle-down')
if __name__ == '__main__':
    for n in (H.A.names or PEOPLE): build(n, PEOPLE[n])
