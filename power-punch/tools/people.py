"""The people in Power Punch: boxers in trunks, vests and boots, the coach, Amma, and the boxing gloves.

Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets) and adds:
trunks cut from trousers and flared, bare torsos and racer-back vests, boots painted up the shin, and a glove mesh grown from soft shapes.

  python people.py --data /path/to/makehuman-data/package --out ../models [name ... | gloves]
"""
import sys, os, importlib.util
import numpy as np
from PIL import Image, ImageFilter
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
srgb = H.srgb; KEEP = H.KEEP

# ---- boot shafts and laces are painted straight on the shin, so they bend with the leg
skin0 = H.skin_tex
def skin_tex(p, v, size=1024):
    im = np.asarray(skin0(p, v, size), float); body = H.F[H.F[:, 5] == 0]; q = body[:, 1:5]; w = H.FULLW; g = lambda *b: w[:, [KEEP.index(x) for x in b]].sum(1)
    kn = H.jpos(v, 'lowerleg01.L____head')[1]; an = H.jpos(v, 'foot.L____head'); leg = g('shinL', 'shinR', 'footL', 'footR', 'thighL', 'thighR'); n = H.vnormals(v, H.F[:, 1:5])
    vals = np.stack([v[:, 0], v[:, 1], v[:, 2], leg, n[:, 2]], 1)[q]; a, m = H.raster(H.UV[body[:, 6:10]], vals, size); t = (a[..., 1] - an[1]) / (kn - an[1]); wv = 1 + H.rng.normal(0, .03, (size, size, 1))
    if p.get('boot'):
        k = m & (a[..., 3] > .5) & (t < .56); im[k] = (srgb(p['boot']) * wv)[k]; im[k & (t > .50)] = srgb(p['trim']); x = np.abs(np.abs(a[..., 0]) - abs(an[0]))
        lace = k & (a[..., 4] > .55) & (t < .49) & (x < .19); im[lace] = srgb(p['boot']) * .72; im[lace & (((t * 13) % 1) < .42)] = srgb('#f4f1ea')
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
H.skin_tex = skin_tex

# ---- trunks: only the trousers of a suit, cut above the knee and flared towards the hem
WAIST = [0]
def trunks(px, cut=.50, wide=.36):
    if getattr(px, 'cut', None): return
    b = H.BASE; hip = H.jpos(b, 'upperleg01.L____head')[1]; kn = H.jpos(b, 'lowerleg01.L____head')[1]; y = px.fit(b)[:, 1]; lim = kn + (hip - kn) * cut; lab = px.parts(); low = np.zeros(len(y), bool)
    for i in np.unique(lab):
        if y[lab == i].min() < kn: low |= lab == i
    top = y[low].max(); keep = low[px.q].all(1) & ~(y[px.q].max(1) < lim); px.q = px.q[keep]; px.uq = px.uq[keep]; px.dele = px.dele & ~(b[:, 1] < lim + 1.1) & ~(b[:, 1] > top - .45); px.cut = 1; f0 = type(px).fit; amt = np.clip((hip + .8 - y) / (hip + .8 - lim), 0, 1) * low; band = np.clip((y - top + .75) / .5, 0, 1) * low
    def fit(v, scale=1.0):
        o = f0(px, v, scale); hl = H.jpos(v, 'upperleg01.L____head'); kl = H.jpos(v, 'lowerleg01.L____head')
        for s in (1, -1):
            k = (o[:, 0] * s > 0) & (amt > 0); t = np.clip((hl[1] - o[k, 1]) / (hl[1] - kl[1]), 0, 1)[:, None]; c = (hl * (1 - t) + kl * t) * [s, 1, 1]; d = o[k] - c; d[:, 1] = 0; a = np.arctan2(d[:, 0], d[:, 2]); n = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), .01); o[k] += n * (amt[k] * (wide + .07 * np.sin(a * 6)))[:, None]
        c = o[low][:, [0, 2]].mean(0); d = o[:, [0, 2]] - c; n = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), .01); o[:, [0, 2]] += n * (band * .07)[:, None]
        hem = hl[1] * cut + kl[1] * (1 - cut); u = low & (y < lim); o[u, 1] = hem; WAIST[0] = o[low][:, 1].max(); return o
    px.fit = fit
def vest(px):
    if getattr(px, 'cut', None): return
    px.cut = 1; f0 = type(px).fit
    def fit(v, scale=1.0): o = f0(px, v, scale); return o + H.vnormals(o, px.q) * .055
    px.fit = fit; t0 = px.tex
    def tex(suf):
        d = px.dir + 'textures/'; g = lambda f: Image.open(d + f).convert('RGB')
        return Image.new('RGB', (64, 64), '#808080') if suf == 'diffuse' else g('Tank_Top_01_NRM.png') if suf == 'normal' else None
    px.tex = tex; px.parts = lambda: np.zeros(len(px.ref), int)
def lowshoe(px):
    if getattr(px, 'cut', None): return
    b = H.BASE; y = px.fit(b)[:, 1]; lim = H.jpos(b, 'foot.L____head')[1] + .18; k = y[px.q].mean(1) < lim; px.q = px.q[k]; px.uq = px.uq[k]; px.dele = px.dele & ~(b[:, 1] > lim - .25); px.cut = 1; t0 = px.tex
    def tex(suf):      # the source shoe is nearly black: lift it so the boot colour shows
        t = t0(suf)
        if suf != 'diffuse' or t is None: return t
        a = np.asarray(t.convert('RGB'), float).mean(2, keepdims=True); a = np.clip(a / np.percentile(a, 60) * 150, 40, 235); return Image.fromarray(np.repeat(a, 3, 2).astype(np.uint8))
    px.tex = tex
def silk(base, trim, kind='side'):
    """satin trunks: a wide waistband, a hem line and a stripe or panel down each side"""
    def f(P):
        y = P['y']; w = WAIST[0]; o = np.ones(y.shape + (3,)) * srgb(base); hem = y < np.percentile(y[y > 1], 1) + .30 if (y > 1).any() else y < -9; sd = np.abs(P['nx']); lay = []
        if kind == 'side': lay += [((sd > .90), trim)]
        if kind == 'panel': lay += [((sd > .72), trim)]
        if kind == 'half': lay += [((P['x'] > 0), trim)]
        if kind == 'star': lay += [((np.abs(((y * 1.3) % 1) - .5) + np.abs(((P['x'] * 1.3 + np.floor(y * 1.3) * .5) % 1) - .5) < .17), trim)]
        lay += [((y > w - .85), trim), ((y > w - .60) & (y < w - .52), base), ((y > w - .30) & (y < w - .22), base)]
        for m, c in lay: o[m] = srgb(c)
        return o
    return f
def singlet(base, trim, kind='plain'):
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; o = np.ones(y.shape + (3,)) * srgb(base)
        if kind == 'side': o[np.abs(P['nx']) > .80] = srgb(trim)
        if kind == 'hoop': o[(y > .34) & (y < .52)] = srgb(trim); o[(y > .56) & (y < .60)] = srgb(trim)
        if kind == 'sash': d = y - .50 - x * .5; o[np.abs(d) < .10] = srgb(trim)
        if kind == 'yoke': o[y > .66] = srgb(trim)
        return o
    return f
# the builder paints one garment at a time with p['top'] / p['bottom'], which is all these two pieces need
IND, HILL, E, R = H.IND, H.HILL, H.EYE, dict
M = ['male_casualsuit04', 'shoes06']; W = ['female_casualsuit01', 'Tank_Top_01', 'shoes06']
PEOPLE = {
 'kayal':  R(g=1, age=17, weight=-.2, muscle=.55, height=.15, race=IND, tone=.62, head=1.08, hair='ponytail01', haircol='#17100e', clothes=W, top=singlet('#d3261f', '#f7efe0', 'side'), bottom=silk('#d3261f', '#f7efe0'), boot='#f3eee2', trim='#d3261f', extra={**E, 'mouth/mouth-angles-up': .2, '*cheek/@-cheek-bones-out': .3}),
 'guna':   R(g=0, age=16, weight=-.35, muscle=.2, height=-.05, race=IND, tone=.66, head=1.10, hair='short01', haircol='#17100f', clothes=['male_casualsuit04', 'Tank_Top_01', 'shoes06'], top=singlet('#f2b51f', '#1c1f24', 'side'), bottom=silk('#1c1f24', '#f2b51f'), boot='#1c1f24', trim='#f2b51f', mood=.8, extra={**E, 'mouth/mouth-angles-up': .5}),
 'selvi':  R(g=1, age=29, weight=.35, muscle=.5, height=-.05, race=IND, tone=.58, head=1.07, hair='Wig_bun_blonde', haircol='#1a1210', bindi=1, clothes=W, top=singlet('#1f8f6a', '#ffe08a', 'yoke'), bottom=silk('#7a2f8a', '#ffe08a'), boot='#ffe08a', trim='#7a2f8a', extra={**E, 'head/head-round': .5}),
 'bala':   R(g=0, age=38, weight=.85, muscle=.95, height=.2, race=IND, tone=.74, head=1.03, hair='short04', haircol='#120e0d', moustache='#120e0d', stubble=.4, clothes=M, top='#ffffff', bottom=silk('#2f6fa8', '#e8f4ff', 'panel'), boot='#1b2430', trim='#e8f4ff', extra={**E, 'head/head-square': .7, 'stomach/stomach-tone-decr': .4}),
 'jo':     R(g=0, age=45, weight=.4, muscle=.95, height=.12, race=IND, tone=.70, head=1.04, hair='short04', haircol='#3a3330', stubble=.75, moustache='#2c2523', clothes=M, top='#ffffff', bottom=silk('#143a5c', '#f0a12b', 'side'), boot='#7a4a22', trim='#f0a12b', extra={**E, 'head/head-square': .4}),
 'fathima':R(g=1, age=20, weight=-.35, muscle=.5, height=.0, race=IND, tone=.36, head=1.09, hair='Braid01', haircol='#140d0c', clothes=W, top=singlet('#12b5b0', '#ffffff', 'sash'), bottom=silk('#0d3f52', '#12b5b0', 'panel'), boot='#ffffff', trim='#12b5b0', extra={**E, 'head/head-oval': .5}),
 'kannan': R(g=0, age=32, weight=-.3, muscle=.6, height=.32, race=IND, tone=.60, head=1.04, hair='short02', haircol='#15100e', stubble=.3, clothes=M, top='#ffffff', bottom=silk('#e2571f', '#fff3df', 'side'), boot='#e2571f', trim='#fff3df', extra={**E, 'head/head-rectangular': .7, 'chin/chin-prominent-more': .4}),
 'mani':   R(g=0, age=33, weight=.05, muscle=.6, height=.05, race=IND, tone=.52, head=1.07, hair='afro01', haircol='#1a100e', moustache='#1a100e', clothes=M, top='#ffffff', bottom=silk('#e0a92e', '#7a1fa0', 'star'), boot='#e0a92e', trim='#7a1fa0', mood=.7, extra={**E, 'mouth/mouth-angles-up': .4}),
 'lucky':  R(g=1, age=31, weight=-.1, muscle=.8, height=.22, race=IND, tone=.48, head=1.07, hair='short03', haircol='#7a2a18', clothes=W, top=singlet('#17181d', '#e23a5f', 'sash'), bottom=silk('#17181d', '#e23a5f'), boot='#e23a5f', trim='#17181d', extra={**E, '*cheek/@-cheek-bones-out': .5}),
 'rajan':  R(g=0, age=48, weight=.35, muscle=.85, height=.3, race=IND, tone=.56, head=1.05, hair='short01', haircol='#100c0b', moustache='#0d0908', clothes=M, top='#ffffff', bottom=silk('#5b0f16', '#d8b25a', 'panel'), boot='#0f0e10', trim='#d8b25a', mood=-.1, extra={**E, 'chin/chin-prominent-more': .5, 'head/head-square': .4}),
 'thoibi': R(g=1, age=22, weight=-.2, muscle=.75, height=-.1, race=HILL, tone=.30, head=1.10, hair='short03', haircol='#120d0c', clothes=W, top=singlet('#f4f5f7', '#d6202b', 'hoop'), bottom=silk('#d6202b', '#f4f5f7'), boot='#f4f5f7', trim='#d6202b', blush='#c23b35', extra={**E, '*cheek/@-cheek-volume-inflate': .3}),
 'suman':  R(g=1, age=26, weight=.3, muscle=.95, height=.4, race=IND, tone=.34, head=1.04, hair='Wig_bun_blonde', haircol='#1c120f', clothes=W, top=singlet('#1f7a3a', '#ff8a1f', 'yoke'), bottom=silk('#1f7a3a', '#ff8a1f', 'panel'), boot='#ff8a1f', trim='#1f7a3a', extra={**E, 'head/head-square': .4}),
 'devika': R(g=1, age=27, weight=-.15, muscle=.9, height=.35, race=IND, tone=.46, head=1.06, hair='ponytail01', haircol='#0f0b0b', clothes=W, top=singlet('#0f1014', '#d8b25a', 'side'), bottom=silk('#0f1014', '#d8b25a'), boot='#d8b25a', trim='#0f1014', mood=-.15, extra={**E, '*cheek/@-cheek-bones-out': .6, 'head/head-oval': .4}),
 'anbu':   R(g=0, age=61, weight=.25, muscle=.35, height=-.05, race=IND, tone=.68, head=1.07, hair='short04', haircol='#d2cec6', moustache='#d8d4cc', clothes=['male_casualsuit04', 'shoes06'], top=H.jersey('#f3ede0', '#1f6f73', '#c2261f', 'side'), bottom=H.track('#1f3a4a', '#f3ede0'), shoe='#e9e4da', long=1, mood=.5, extra={**E}),
 'amma':   R(g=1, age=44, weight=.2, muscle=.2, height=-.05, race=IND, tone=.60, head=1.08, hair='Wig_bun_blonde', haircol='#1f1613', clothes=['female_casualsuit02', 'shoes05'], top='#a5161f', bottom='#efe6d2', sari=1, bindi=1, shoe='#8a5a3a', long=1, mood=.4, extra={**E}),
}

def glove():
    """a 12 oz glove from soft blobs: x towards the thumb, y out along the punch, z out of the palm. Saved as int16 positions, int8 normals, part ids and indices"""
    from skimage.measure import marching_cubes
    st = .0045; ax = [np.arange(-.12, .12, st), np.arange(-.135, .235, st), np.arange(-.115, .125, st)]; X, Y, Z = np.meshgrid(*ax, indexing='ij'); P = np.stack([X, Y, Z], -1)
    def ell(c, r): q = (P - c) / r; k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r)
    def cap(a, b, ra, rb): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
    def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
    fist = smin(ell((-.004, .118, -.018), (.071, .078, .062)), ell((-.004, .100, .020), (.066, .066, .058)), .03); fist = smin(fist, ell((-.002, .052, -.004), (.058, .055, .050)), .035); fist = smin(fist, ell((-.004, .158, -.004), (.060, .044, .056)), .03)
    crease = np.exp(-((Y - .092 - (Z - .06) * .4) / .010) ** 2) * np.clip((Z - .035) / .02, 0, 1) * .006; fist = fist + crease
    th = smin(cap((.050, .040, .022), (.074, .092, .030), .027, .029), cap((.074, .092, .030), (.058, .140, .034), .029, .024), .02)
    r = np.hypot(X, Z * 1.06); cuff = np.maximum(r - (.0455 + .006 * np.clip(-Y / .1, 0, 1)), np.abs(Y + .040) - .070); cuff = cuff - .004; hole = np.maximum(r - .040, Y + .02); cuff = np.maximum(cuff, -hole)
    band = np.maximum(np.abs(r - .0505) - .0045, np.abs(Y + .046) - .024) - .002
    seam = lambda d: .0022 * np.exp(-(d / .0035) ** 2); body = smin(fist, th, .006); body = body + seam(Z + .012 + .15 * (Y - .1)) * (Y > .03) * (np.abs(X) > .03); D = np.stack([body, cuff, band]); a = smin(smin(body, cuff, .008), band, .002)
    v, f, n, _ = marching_cubes(a, 0, spacing=(st,) * 3, gradient_direction='ascent'); v += [x[0] for x in ax]
    # relax the grid pattern, then normals from the field
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); 
    for it in range(4):
        s = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1); v = v * .5 + s / c[:, None] * .5
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v); [np.add.at(n, f[:, i], fn) for i in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True)
    if (n * (v - [0, .1, 0])).sum(1).mean() < 0: n = -n; f = f[:, ::-1]
    ix = np.round((v - [x[0] for x in ax]) / st).astype(int); ix = [np.clip(ix[:, i], 0, len(ax[i]) - 1) for i in range(3)]; d = D[:, ix[0], ix[1], ix[2]]; part = np.argmin(d, 0); tz = th[ix[0], ix[1], ix[2]] < fist[ix[0], ix[1], ix[2]]; part[(part == 0) & (v[:, 1] < .012)] = 1; part[(part == 0) & (v[:, 2] > .012) & ~tz & (v[:, 1] < .10)] = 3; part[(part == 1) & (np.abs(v[:, 1] - .012) < .006)] = 2
    pm = (part == 3).astype(float); side = part == 3; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    for it in range(7): s = np.zeros(len(v)); c = np.zeros(len(v)); np.add.at(s, e[:, 0], pm[e[:, 1]]); np.add.at(c, e[:, 0], 1); pm = pm * .4 + s / np.maximum(c, 1) * .6     # a soft edge the shader can cut cleanly
    part_ = np.round(pm * 255)
    b = np.array([len(v), len(f)], '<u4').tobytes() + np.round(v * 1e5).astype('<i2').tobytes() + np.round(n * 127).astype('i1').tobytes() + part_.astype('u1').tobytes(); b += b'\0' * (-len(b) % 4) + f.astype('<u4').tobytes(); open(H.A.out + '/glove.bin', 'wb').write(b); print('glove', len(v), len(f), len(b) // 1024, 'KB', v.min(0).round(3), v.max(0).round(3), np.bincount(part))

if __name__ == '__main__':
    os.makedirs(H.A.out, exist_ok=True)
    for n in H.A.names or [*PEOPLE, 'gloves']:
        if n == 'gloves': glove(); continue
        p = PEOPLE[n]; H.Proxy.C.clear(); p['hand'] = 'R'
        if not p.get('long'):
            p.setdefault('shoe', p['boot'])
            for c in p['clothes']: (trunks if 'suit' in c else vest if 'Tank' in c else lowshoe)(H.Proxy('clothes', c))
        H.build(n, p)
