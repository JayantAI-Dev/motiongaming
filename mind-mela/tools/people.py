"""The people of Mind Mela, dressed for a desert fair.

Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets) and adds
embroidered kurtas, spiral-wound turbans, coloured saris and the Forgetting Man's porcelain mask.

  python people.py --data /path/to/makehuman-data/package --out ../models [name ...]
"""
import os, importlib.util
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
KEEP = H.KEEP; srgb0 = H.srgb; rng = np.random.default_rng(8)

# ---- cloth
def kurta(base, a, b, c='#ffffff', dots=True, coat=None):
    """plain cloth with an embroidered neck panel, hem and cuffs; coat = colour of an open waistcoat over it"""
    def f(P):
        x = P['x'] / P['w']; y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); s = P['w']; front = P['nz'] > 0
        o = np.broadcast_to(srgb0(base), x.shape + (3,)).copy(); X, Y = P['x'], P['y']
        def put(m, col): o[m] = srgb0(col)
        if dots: put((((X * 3.1 + (np.floor(Y * 3.1) % 2) * .5) % 1 - .5) ** 2 + ((Y * 3.1) % 1 - .5) ** 2 < .022) & (np.abs(x) < 1.0), c)
        if coat: k = (np.abs(x) < 1.02) & ((np.abs(x) > .30) | ~front); put(k, coat); put(k & front & (np.abs(x) < .37), a); put(k & front & (np.abs(x) > .37) & (np.abs(x) < .40), b)
        w = .27 if not coat else .16; pan = front & (np.abs(x) < w) & (y > .28); put(pan, a)
        e = np.abs(np.abs(x) - w); put(front & (y > .28) & (e < .025), b)
        zz = np.abs(((Y * 1.6) % 1) - .5) * 2 * w * .72; put(pan & (np.abs(np.abs(x) - zz) < .028), c)
        put(pan & (x ** 2 * s * s + (((Y * 1.6) % 1 - .5) / 1.6) ** 2 < .012), '#eef6ff')
        for lo, hi, col in ((1.55, 1.62, b), (1.62, 1.78, a), (1.78, 1.84, b)): put((np.abs(x) > lo) & (np.abs(x) < hi), col)
        cu = (np.abs(x) > 1.62) & (np.abs(x) < 1.78); put(cu & (np.abs(((Y + P['z']) * 3) % 1 - .5) < .18), c)
        return o
    return f

# ---- turbans, wound in a spiral and fixed to the head
def headbox(v):
    k = H.HEADW > .9; p = v[k]; b = H.F[H.F[:, 5] == 0][:, 1:5].ravel(); m = np.zeros(len(v), bool); m[b] = 1; p = v[k & m]; return p.min(0), p.max(0)
def lathe(G, sc, prof, cx, cz, n, tex, rough, bend, w='head', uvr=(1, 1)):
    vs, uv, q = [], [], []
    for i, (r, y) in enumerate(prof):
        for j in range(n + 1): vs.append(bend(j / n * 2 * np.pi, r, y, i / (len(prof) - 1))); uv.append((j / n * uvr[0], i / (len(prof) - 1) * uvr[1]))
    for i in range(len(prof) - 1):
        for j in range(n): a = i * (n + 1) + j; q.append((a, a + n + 1, a + n + 2, a + 1))
    vs = np.array(vs); bw = np.zeros((len(vs), len(KEEP))); bw[:, KEEP.index(w)] = 1; q = np.array(q)[:, ::-1]
    return H.primitive(G, sc(vs), q, q, np.array(uv), bw, G.material('turban', G.image(tex), rough, double=True))
def clothtex(a, b, c, W=512):
    y, x = np.mgrid[0:W, 0:W] / W; im = np.broadcast_to(srgb0(a), (W, W, 3)).copy(); band = (y * 8 + x) % 1
    im[(band > .78)] = srgb0(b); im[(band > .84) & (band < .92)] = srgb0(c); d = (((x * 40) % 1 - .5) ** 2 + ((band * 6) % 1 - .5) ** 2 * .5 < .05) & (band < .7) & (np.floor(band * 6) % 2 == 0); im[d] = srgb0(c)
    return Image.fromarray(np.clip(im * (1 + rng.normal(0, .03, (W, W, 1)) + .05 * np.sin(x * 900)[..., None]), 0, 255).astype(np.uint8))
def turban(G, v, sc, cols, size=1.0, tail=True, plume=None):
    lo, hi = headbox(v); cx = 0; H_ = hi[1] - lo[1]; cz = (lo[2] + hi[2]) / 2 - .02 * H_; rx = (hi[0] - lo[0]) / 2 * 1.0; rz = (hi[2] - lo[2]) / 2 * 1.0; y0 = lo[1] + H_ * .69; prof = []
    for i in range(46):
        t = i / 45; a = t * np.pi * .5; prof.append(((1.0 + .20 * size * np.sin(min(1, t * 1.25) * np.pi) ** .7) * np.sqrt(max(0, 1 - t ** 3.2)), (1 - (1 - t) ** 1.25) * H_ * .60 * (.7 + .3 * size)))
    prof[0] = (1.0, 0)
    def bend(th, r, y, t):
        ridge = np.abs(np.sin(np.pi * (t * 6.5 + th / (2 * np.pi) + .15 * np.sin(th * 2)))) ** .6; rr = r * (.955 + .085 * ridge); tilt = -.30 * np.cos(th) * (1 - t * .6) * rz * .55 + .06 * np.sin(th) * rx; return (cx + np.sin(th) * rr * rx, y0 + y - tilt * .55 + (.10 * H_ if False else 0), cz + np.cos(th) * rr * rz)
    out = [lathe(G, sc, prof, cx, cz, 64, clothtex(*cols), .8, bend)]
    if tail:        # the loose end hangs behind the shoulder
        n = 16; vs, uv, q = [], [], []
        for i in range(n + 1):
            t = i / n
            for j in range(5): u = j / 4 - .5; vs.append((.45 * rx + u * .55 * rx + .06 * np.sin(t * 9), y0 + .16 * H_ - t * 1.25 * H_, cz - rz * (1.10 + .10 * np.sin(t * 5 + u * 5)) - .10 * t)); uv.append((t * .5, j / 4 * .3))
        for i in range(n):
            for j in range(4): a = i * 5 + j; q.append((a, a + 1, a + 6, a + 5))
        vs = np.array(vs); bw = np.zeros((len(vs), len(KEEP))); bw[:, KEEP.index('head')] = 1; q = np.array(q); out.append(H.primitive(G, sc(vs), q, q, np.array(uv), bw, G.material('tail', G.image(clothtex(*cols)), .85, double=True)))
    if plume:       # a brooch and a feather
        fz = cz + rz * 1.16; gold = Image.new('RGB', (8, 8), plume[0]); P = [(0.02, 0), (.30, .02), (.34, .05), (.22, .10), (.02, .13)]; k = rx * .62
        def jb(th, r, y, t): return (np.sin(th) * r * k, y0 + .30 * H_ + np.cos(th) * r * k * 1.35, fz + y * k)
        out.append(lathe(G, sc, P, 0, 0, 24, gold, .25, jb)); n = 22; vs, uv, q = [], [], []
        for i in range(n + 1):
            t = i / n; w = .26 * rx * np.sin(np.pi * min(1, .12 + t * .86)) ** .7; yy = y0 + (.38 + .62 * t) * H_; zz = fz - .05 * rz - .75 * rz * t ** 2.2
            for j in range(3): u = (j - 1) * w; vs.append((u + .10 * rx * np.sin(t * 2), yy, zz - abs(j - 1) * .04)); uv.append((j / 2, t))
        for i in range(n):
            for j in range(2): a = i * 3 + j; q.append((a, a + 1, a + 4, a + 3))
        y, x = np.mgrid[0:256, 0:64] / np.array([256, 64])[:, None, None]; y = 1 - y; im = np.broadcast_to(srgb0(plume[1]), (256, 64, 3)).copy(); e = ((x - .5) / .5) ** 2 + ((y - .80) / .15) ** 2
        for r_, c in ((.62, plume[2]), (.34, plume[3]), (.12, '#101030')): im[e < r_] = srgb0(c)
        im *= (1 + .16 * np.sin((np.abs(x - .5) * 60 + y * 130)))[..., None]; vs = np.array(vs); bw = np.zeros((len(vs), len(KEEP))); bw[:, KEEP.index('head')] = 1; q = np.array(q); out.append(H.primitive(G, sc(vs), q, q, np.array(uv), bw, G.material('plume', G.image(Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))), .6, double=True)))
    return out
def mask(G, v, sc):
    """a porcelain half mask grown from the face itself"""
    eL, eR = H.jpos(v, 'eye.L____head'), H.jpos(v, 'eye.R____head'); s = eL[0] - eR[0]; ey = (eL[1] + eR[1]) / 2; b = H.F[H.F[:, 5] == 0][:, 1:5]; X = v[:, 0] / s; Y = (v[:, 1] - ey) / s; Z = (v[:, 2] - eL[2]) / s; n = H.vnormals(v, b); lip = -.98 + .34 * np.clip(np.abs(X) - .15, 0, 1)
    ok = (np.abs(X) < 1.16) & (Y > lip) & (Y < .80 - .22 * X ** 2) & (Z > -.45); hole = (((np.abs(X) - .52) / .37) ** 2 + ((Y - .02) / .19) ** 2 < 1); q = b[ok[b].all(1) & ~hole[b].any(1)]; ux = np.unique(q); mp = -np.ones(len(v), int); mp[ux] = np.arange(len(ux)); x = v + n * .045 * s
    for _ in range(6): a = x.copy(); c = np.ones(len(x)); [np.add.at(a, q[:, i], x[q[:, (i + 1) % 4]]) for i in range(4)]; [np.add.at(c, q[:, i], 1) for i in range(4)]; x = np.where((c > 4)[:, None], a / c[:, None], x)
    x = x + n * .05 * s; uv = np.stack([X / 2.6 + .5, Y / 2.6 + .5], 1)[ux]; W = 512; yy, xx = np.mgrid[0:W, 0:W] / W; xx = (xx - .5) * 2.6; yy = (.5 - yy) * 2.6; im = np.broadcast_to(srgb0('#f1ece2'), (W, W, 3)).copy(); e = np.sqrt(((np.abs(xx) - .52) / .37) ** 2 + ((yy - .02) / .19) ** 2); im[(e < 1.75)] = srgb0('#c99a3a'); im[e < 1.5] = srgb0('#2a1450'); im[(np.hypot(xx, yy - .50) < .12)] = srgb0('#c99a3a'); im[(np.hypot(xx, yy - .50) < .07)] = srgb0('#6b2bb0')
    t = np.abs(np.abs(xx) - .62 - .05 * np.sin(yy * 20)); im[(t < .03) & (yy < -.32)] = srgb0('#6b2bb0'); im[(np.abs(np.hypot(np.abs(xx) - .75, yy - .45) - .12) < .025)] = srgb0('#c99a3a')
    return [H.primitive(G, sc(x[ux]), mp[q], mp[q], uv, H.FULLW[ux], G.material('mask', G.image(Image.fromarray(im.astype(np.uint8)), 92), .18, double=True))]

sari0 = H.sari
def extras(G, v, blouse, bpx, p, sc):
    o = []; e = p['sari']
    if 'drape' in e: mp = dict(zip(('#efe6d2', '#a5161f', '#d9a441'), e['drape'])); H.srgb = lambda h: srgb0(mp.get(h, h)); o += sari0(G, v, blouse, bpx, p, sc); H.srgb = srgb0
    if 'turban' in e: o += turban(G, v, sc, *e['turban'])
    if 'mask' in e: o += mask(G, v, sc)
    return o
H.sari = extras

IND, E, R = H.IND, H.EYE, dict
W, M = ['female_casualsuit01', 'shoes06'], ['male_casualsuit06', 'shoes01']
plain = lambda c: H.track(c, c)
PEOPLE = {
 'tara':  R(g=1, age=12, weight=-.1, height=.1, race=IND, tone=.42, head=1.13, hair='Braid01', haircol='#1b110e', clothes=W, top=kurta('#e8317a', '#231a5e', '#ffb52e', '#ffe9b8'), bottom=plain('#25b9a8'), extra={**E, 'mouth/mouth-angles-up': .35}, bindi=1),
 'naani': R(g=1, age=72, weight=.25, muscle=-.3, height=-.2, race=IND, tone=.44, head=1.09, hair='Wig_bun_blonde', haircol='#dcd9d2', clothes=W, top=kurta('#17806f', '#ffb52e', '#e8317a', '#fff1cf'), bottom=plain('#17806f'), sari=dict(drape=('#5a2a8c', '#e8317a', '#ffb52e')), bindi=1, extra={**E, 'mouth/mouth-angles-up': .4}),
 'gulab': R(g=0, age=52, weight=.1, muscle=.1, height=.12, race=IND, tone=.52, head=1.08, hair='short04', haircol='#2a2422', clothes=M, top=kurta('#f4ead2', '#b3202a', '#ffb52e', '#fff1cf', False, '#b3202a'), bottom=plain('#efe3c8'), moustache='#241a17', sari=dict(turban=(('#e23a2c', '#ffb52e', '#fff1cf'), 1.15, True, ('#d9a53a', '#1d7f86', '#2bb3a0', '#ffb52e'))), extra={**E, 'mouth/mouth-angles-up': .25}),
 'rani':  R(g=1, age=29, weight=-.1, muscle=.1, height=.15, race=IND, tone=.40, head=1.08, hair='long01', haircol='#17100f', clothes=W, top=kurta('#ff9d1f', '#8c1d5b', '#ffffff', '#ffe08a'), bottom=plain('#8c1d5b'), sari=dict(drape=('#12867c', '#e8317a', '#ffd35a')), bindi=1, extra={**E, 'mouth/mouth-angles-up': .3, '*cheek/@-cheek-bones-out': .3}),
 'moti':  R(g=0, age=48, weight=.95, muscle=-.1, height=-.05, race=IND, tone=.40, head=1.07, hair='short04', haircol='#1d1614', clothes=M, top=kurta('#ffffff', '#1f4f9e', '#ffb52e', '#fff1cf', False, '#1f4f9e'), bottom=plain('#ffffff'), moustache='#1a1311', sari=dict(turban=(('#ffb52e', '#e8317a', '#ffffff'), .8, False, None)), extra={**E, 'head/head-round': .8, 'stomach/stomach-pregnant-incr': .55, '*cheek/@-cheek-volume-inflate': .6}),
 'billu': R(g=0, age=15, weight=-.3, height=.05, race=IND, tone=.50, head=1.11, hair='short02', haircol='#17100f', clothes=M, top=kurta('#25b9a8', '#ffb52e', '#e8317a', '#ffffff', True, '#5a2a8c'), bottom=plain('#efe3c8'), extra={**E, 'mouth/mouth-angles-up': .3}),
 'bhool': R(g=0, age=58, weight=-.35, muscle=-.1, height=.45, race=IND, tone=.34, head=1.05, hair='short04', haircol='#8f8a98', clothes=['male_elegantsuit01', 'shoes01'], top=kurta('#1d1238', '#3a1e6e', '#c99a3a', '#8f6bd8', False, '#2a174f'), bottom=plain('#150c2a'), sari=dict(mask=1, turban=(('#3a1e6e', '#160d30', '#c99a3a'), 1.3, True, ('#c99a3a', '#2b1a52', '#6b2bb0', '#e6dcff'))), extra={**E, 'chin/chin-prominent-more': .3}, mood=.1),
}
if __name__ == '__main__':
    for n in H.A.names or PEOPLE: H.Proxy.C.clear(); H.build(n, PEOPLE[n])
