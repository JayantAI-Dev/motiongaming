"""The people in Safe Hands: footballers in shirts, shorts, socks and boots, plus the keeper's gloves.

Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets) and adds:
shorts cut from trousers, socks and undershirts painted on the body, numbers on shirts, and glove meshes grown from a hand.

  python people.py --data /path/to/makehuman-data/package --out ../models [name ... | gloves]
"""
import sys, os, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
srgb = H.srgb; KEEP = H.KEEP
FONT = here + '/number.ttf'

# ---- socks and sleeves are painted straight on the skin, so they bend with the leg
skin0 = H.skin_tex
def skin_tex(p, v, size=1024):
    im = np.asarray(skin0(p, v, size), float); body = H.F[H.F[:, 5] == 0]; q = body[:, 1:5]
    w = H.FULLW; g = lambda *b: w[:, [KEEP.index(x) for x in b]].sum(1)
    kn = H.jpos(v, 'lowerleg01.L____head')[1]; an = H.jpos(v, 'foot.L____head')[1]
    leg = g('shinL', 'shinR', 'footL', 'footR', 'thighL', 'thighR'); arm = g('foreL', 'foreR', 'armL', 'armR', 'claL', 'claR')
    el = np.abs(H.jpos(v, 'wrist.L____head')[0])
    vals = np.stack([v[:, 0], v[:, 1], v[:, 2], leg, arm], 1)[q]; a, m = H.raster(H.UV[body[:, 6:10]], vals, size)
    y = a[..., 1]; t = (y - an) / (kn - an); wv = 1 + H.rng.normal(0, .03, (size, size, 1)) + (np.sin(a[..., :1] * 60 + a[..., 2:3] * 40) * .03)
    if p.get('socks'):
        k = m & (a[..., 3] > .5) & (t < .90); im[k] = (srgb(p['socks']) * wv)[k]
        k2 = k & (t > .74); im[k2] = (srgb(p.get('sockband', '#ffffff')) * wv)[k2]
        im[k & (t > .80) & (t < .84)] = srgb(p['socks'])
    if p.get('sleeves'):
        k = m & (a[..., 4] > .5) & (np.abs(a[..., 0]) < el - .12); im[k] = (srgb(p['sleeves']) * wv)[k]
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
H.skin_tex = skin_tex

# ---- shorts: trousers cut above the knee and widened towards the hem
P0 = H.Proxy.__new__
def shorts(px, cut=.42):
    if getattr(px, 'cut', None): return
    b = H.BASE; hip = H.jpos(b, 'upperleg01.L____head')[1]; kn = H.jpos(b, 'lowerleg01.L____head')[1]; y = px.fit(b)[:, 1]; lim = kn + (hip - kn) * cut
    lab = px.parts(); low = np.zeros(len(y), bool)
    for i in np.unique(lab):
        if y[lab == i].min() < kn: low |= lab == i
    keep = ~(low[px.q].all(1) & (y[px.q].max(1) < lim)); px.q = px.q[keep]; px.uq = px.uq[keep]; px.dele = px.dele & ~(b[:, 1] < lim + .9) ; px.cut = 1; f0 = type(px).fit
    amt = np.clip((hip + .8 - y) / (hip + .8 - lim), 0, 1) * low
    def fit(v, scale=1.0):
        o = f0(px, v, scale); hl = H.jpos(v, 'upperleg01.L____head'); kl = H.jpos(v, 'lowerleg01.L____head')
        for s in (1, -1):
            k = (o[:, 0] * s > 0) & (amt > 0); t = np.clip((hl[1] - o[k, 1]) / (hl[1] - kl[1]), 0, 1)[:, None]; c = (hl * (1 - t) + kl * t) * [s, 1, 1]; d = o[k] - c; d[:, 1] = 0
            a = np.arctan2(d[:, 0], d[:, 2]); n = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), .01); o[k] += n * (amt[k] * (.20 + .06 * np.sin(a * 7)))[:, None]
        hem = hl[1] * cut + kl[1] * (1 - cut); u = low & (y < lim); o[u, 1] = hem + (o[u, 0] * 0)
        return o
    px.fit = fit

def lowshoe(px):
    if getattr(px, 'cut', None): return
    b = H.BASE; y = px.fit(b)[:, 1]; lim = H.jpos(b, 'foot.L____head')[1] + .18; k = y[px.q].mean(1) < lim; px.q = px.q[k]; px.uq = px.uq[k]; px.dele = px.dele & ~(b[:, 1] > lim - .25); px.cut = 1
def numbered(f, num, col):
    ft = ImageFont.truetype(FONT, 400); ft.set_variation_by_axes([700]); im = Image.new('L', (900, 700), 0); d = ImageDraw.Draw(im); d.text((40, 40), num, 255, ft); im = im.crop(im.getbbox()).resize((256, 256)); a = np.asarray(im) > 128; asp = (1.0 if len(num) > 1 else .3 if num == '1' else .58)
    def g(P):
        o = f(P); y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']
        for back, s, cy in ((True, .46, .58), (False, .17, .70)):
            u = (-x if back else x - .42) / (2.1 * s * asp) + .5; vv = (cy - y) / s + .5; ok = (u > 0) & (u < 1) & (vv > 0) & (vv < 1) & ((P['nz'] < -.1) if back else (P['nz'] > .1))
            uu = np.clip(u * 255, 0, 255).astype(int); ww = np.clip(vv * 255, 0, 255).astype(int); o[ok & a[ww, uu]] = srgb(col)
        return o
    return g
def kit(base, stripe, trim, kind, num, ncol): return numbered(H.jersey(base, stripe, trim, kind), num, ncol)
def plain(c, trim): return H.track(c, trim)

IND, HILL, E = H.IND, H.HILL, H.EYE
M = ['male_casualsuit04', 'shoes06']; W = ['female_casualsuit01', 'shoes06']
R = dict
PEOPLE = {
 'lia':    R(g=1, age=15, weight=-.15, height=.25, race=IND, tone=.40, head=1.10, hair='ponytail01', haircol='#1b110e', clothes=W, top=kit('#ffc21f', '#17324d', '#17324d', 'yoke', '1', '#17324d'), sleeves='#ffc21f', bottom=plain('#17324d', '#ffc21f'), socks='#ffc21f', sockband='#17324d', shoe='#e9e4da', extra={**E, 'mouth/mouth-angles-up': .3}),
 'tino':   R(g=0, age=70, weight=.2, muscle=-.3, height=-.1, race=IND, tone=.42, head=1.08, hair='short04', haircol='#d5d2cb', clothes=['male_casualsuit06', 'shoes01'], top='#4f86a8', bottom='#d9cdb2', extra={**E, 'stomach/stomach-tone-decr': .5, 'mouth/mouth-angles-up': .3}, long=1),
 'savio':  R(g=0, age=15, weight=-.2, height=.0, race=IND, tone=.52, head=1.10, hair='short01', haircol='#17100f', clothes=M, top=kit('#1f8a5b', '#ffffff', '#ffffff', 'chest', '10', '#0f3d2a'), bottom=plain('#ffffff', '#1f8a5b'), socks='#1f8a5b', shoe='#30343a', extra={**E}),
 'pinto':  R(g=0, age=16, weight=.8, height=.05, race=IND, tone=.38, head=1.09, hair='afro01', haircol='#1c1412', clothes=M, top=kit('#f0e3c8', '#c2452d', '#c2452d', 'hoops', '9', '#3a1b12'), bottom=plain('#7a2c1d', '#f0e3c8'), socks='#c2452d', shoe='#20242a', extra={**E, 'head/head-round': .7, '*cheek/@-cheek-volume-inflate': .6}),
 'agnes':  R(g=1, age=44, weight=.1, muscle=.4, height=.05, race=IND, tone=.46, head=1.07, hair='Wig_bun_blonde', haircol='#241814', clothes=W, top=kit('#ffffff', '#6b3fa0', '#6b3fa0', 'side', '7', '#6b3fa0'), bottom=plain('#2a2140', '#ffffff'), shoe='#f2f2f2', extra={**E}, long=1),
 'dodo':   R(g=0, age=24, weight=-.05, muscle=.8, height=.12, race=IND, tone=.58, head=1.07, hair='short02', haircol='#1a1110', clothes=M, top=kit('#e8302a', '#ffd23f', '#ffd23f', 'chest', '5', '#ffd23f'), bottom=plain('#e8302a', '#ffd23f'), socks='', shoe='#ffd23f', extra={**E, 'chin/chin-prominent-more': .3}),
 'zelia':  R(g=1, age=19, weight=-.25, muscle=.3, height=.25, race=IND, tone=.44, head=1.09, hair='long01', haircol='#3a1e12', clothes=W, top=kit('#17b3b0', '#ff7a4d', '#ffffff', 'sash', '11', '#ffffff'), bottom=plain('#0d5f6b', '#ff7a4d'), socks='#17b3b0', shoe='#ff7a4d', extra={**E}),
 'bosco':  R(g=0, age=43, weight=.6, muscle=.9, height=.12, race=IND, tone=.64, head=1.05, hair='short04', haircol='#15100e', clothes=M, top=kit('#23406e', '#e8e2d0', '#e8e2d0', 'hoops', '4', '#c93a2b'), bottom=plain('#1a2c4c', '#e8e2d0'), socks='#23406e', shoe='#22262c', moustache='#17110f', stubble=.4, extra={**E, 'head/head-square': .6}),
 'ishaan': R(g=0, age=18, weight=-.35, height=.15, race=IND, tone=.34, head=1.09, hair='curly2', haircol='#191010', clothes=M, top=kit('#ef5b9c', '#2b1140', '#2b1140', 'halves', '8', '#ffffff'), bottom=plain('#2b1140', '#ef5b9c'), socks='#ef5b9c', shoe='#e9f24a', extra={**E, 'head/head-invertedtriangular': .3}),
 'tomba':  R(g=0, age=20, weight=-.1, muscle=.5, height=.12, race=HILL, tone=.28, head=1.09, hair='short02', haircol='#120d0c', clothes=M, top=kit('#d6202b', '#101216', '#ffffff', 'side', '17', '#ffffff'), bottom=plain('#101216', '#d6202b'), socks='#d6202b', shoe='#f4f4f4', extra={**E}),
 'zara':   R(g=1, age=22, weight=-.2, muscle=.4, height=.15, race=IND, tone=.28, head=1.08, hair='Braid01', haircol='#120c0c', clothes=['female_casualsuit01', 'shoes06'], top=kit('#141821', '#a6f23c', '#a6f23c', 'bolt', '14', '#a6f23c'), bottom=plain('#141821', '#a6f23c'), socks='#141821', sockband='#a6f23c', shoe='#a6f23c', extra={**E, '*cheek/@-cheek-bones-out': .4}),
 'arjun':  R(g=0, age=25, weight=.1, muscle=.8, height=.15, race=IND, tone=.46, head=1.06, hair='short04', haircol='#17100f', clothes=M, top=kit('#ff7a1a', '#ffffff', '#ffffff', 'yoke', '6', '#4a1d00'), bottom=plain('#ffffff', '#ff7a1a'), socks='#ff7a1a', shoe='#1d2027', stubble=.5, extra={**E, 'head/head-square': .3}),
 'kiara':  R(g=1, age=23, weight=-.2, muscle=.5, height=.2, race=IND, tone=.36, head=1.07, hair='ponytail01', haircol='#5a2f1a', clothes=W, top=kit('#f4f5f7', '#1746d1', '#e11d48', 'sash', '22', '#1746d1'), bottom=plain('#1746d1', '#ffffff'), socks='#f4f5f7', sockband='#1746d1', shoe='#e11d48', extra={**E}),
 'rocky':  R(g=0, age=24, weight=-.05, muscle=.7, height=.12, race=IND, tone=.40, head=1.06, hair='short02', haircol='#c9a14a', clothes=M, top=kit('#0d0f14', '#d8b25a', '#d8b25a', 'chest', '9', '#d8b25a'), bottom=plain('#0d0f14', '#d8b25a'), socks='#0d0f14', sockband='#d8b25a', shoe='#d8b25a', extra={**E, 'chin/chin-prominent-more': .4}),
}

# ---- gloves: a hand grown thicker, split by palm and back into one texture
def subdiv(v, q):
    e = {}; nv = list(v); fp = v[q].mean(1); fi = len(v) + 0; eds = {}
    for f, (a, b, c, d) in enumerate(q):
        for i, j in ((a, b), (b, c), (c, d), (d, a)): eds.setdefault((min(i, j), max(i, j)), []).append(f)
    F0 = len(v); E0 = F0 + len(q); ei = {k: E0 + n for n, k in enumerate(eds)}; out = np.zeros((E0 + len(eds), 3)); out[F0:E0] = fp
    for k, fs in eds.items(): out[ei[k]] = (v[k[0]] + v[k[1]] + fp[fs].sum(0)) / (2 + len(fs)) if len(fs) == 2 else (v[k[0]] + v[k[1]]) / 2
    n = np.zeros(len(v)); Q = np.zeros_like(v); Rr = np.zeros_like(v); bd = np.zeros(len(v), bool); m = np.zeros(len(v))
    for f, qq in enumerate(q):
        for i in qq: Q[i] += fp[f]; n[i] += 1
    for k, fs in eds.items():
        for i in k: Rr[i] += (v[k[0]] + v[k[1]]) / 2; m[i] += 1
        if len(fs) == 1: bd[list(k)] = True
    nn = np.maximum(n, 1)[:, None]; out[:F0] = (Q / nn + 2 * Rr / np.maximum(m, 1)[:, None] + (nn - 3) * v) / nn; out[:F0][bd] = v[bd]
    nq = []
    for f, (a, b, c, d) in enumerate(q):
        g = lambda i, j: ei[(min(i, j), max(i, j))]; ab, bc, cd, da = g(a, b), g(b, c), g(c, d), g(d, a); nq += [(a, ab, F0 + f, da), (ab, b, bc, F0 + f), (F0 + f, bc, c, cd), (da, F0 + f, cd, d)]
    return out, np.array(nq)
GL = {   # back, palm, edge, strap, text colour, name on the strap
 'tino': ('#e8b93a', '#efe6cf', '#7a4a1c', '#7a3b1e', '#f4e6bd', 'TINO 88'), 'mango': ('#ff8a1f', '#fff0d0', '#1f6b3a', '#1f6b3a', '#ffe08a', 'MANGO'), 'tide': ('#1aa7b8', '#eef8f6', '#0b3f5c', '#ff7a4d', '#ffffff', 'TIDE'),
 'storm': ('#3b3f8f', '#d9defa', '#b8f13c', '#15172e', '#b8f13c', 'STORM'), 'gold': ('#14151b', '#f3e2ac', '#d8b25a', '#d8b25a', '#14151b', 'NO. 1'),
}
def gloves():
    p = PEOPLE['lia']; v = H.shape(dict(p, age=20)); s = 'R'; J = lambda n: H.jpos(v, f'{n}.R____head'); Jt = lambda n: H.jpos(v, f'{n}.R____tail')
    wr = J('wrist'); al = Jt('finger3-1') - wr; L = np.linalg.norm(al); al /= L; ac = J('finger2-1') - J('finger5-1'); ac -= al * (ac @ al); ac /= np.linalg.norm(ac); nn = np.cross(al, ac); 
    if nn[1] > 0: nn = -nn            # out of the palm (palms face down at rest)
    Bm = np.stack([ac, al, nn], 1)    # local: x towards the thumb side, y to the fingertips, z out of the palm
    body = H.F[H.F[:, 5] == 0][:, 1:5]; wgt = H.FULLW[:, KEEP.index('handR')] + H.FULLW[:, KEEP.index('foreR')] * ((v - wr) @ al > -.62); q = body[(wgt[body] > .5).all(1)]
    # straighten the fingers a little and fan them out
    loc = (v - wr) @ Bm; names = [H.clean(b) for b in H.BN]; fan = {2: -.10, 3: -.02, 4: .06, 5: .15}
    for f, a in fan.items():
        w = np.zeros(len(v)); 
        for k in range(4): w += H.SW[:, k] * np.isin(H.SI[:, k], [i for i, b in enumerate(names) if b.startswith(f'finger{f}-') and b.endswith('.R')])
        o = (J(f'finger{f}-1') - wr) @ Bm; c, s_ = np.cos(a), np.sin(a); d = loc - o; r = np.stack([d[:, 0] * c - d[:, 1] * s_, d[:, 0] * s_ + d[:, 1] * c, d[:, 2]], 1) * [1.0, 1.08, 1] + o; loc = loc * (1 - w[:, None]) + r * w[:, None]
    used = np.unique(q); mp = -np.ones(len(v), int); mp[used] = np.arange(len(used)); q = mp[q]; x = loc[used]
    n = H.vnormals(x, q); fing = np.clip((x[:, 1] - L * .9) / (L * .5), 0, 1); thick = .085 + .035 * fing
    x = x + n * thick[:, None] * [1.15, 1, .95]
    for _ in range(3):        # soften knuckles and nails away
        a = np.zeros_like(x); c = np.zeros(len(x)); 
        for i in range(4): np.add.at(a, q[:, i], x[q[:, (i + 1) % 4]] + x[q[:, (i + 3) % 4]]); np.add.at(c, q[:, i], 2)
        x = x * .45 + a / c[:, None] * .55
    n = H.vnormals(x, q); x += n * .03
    # cuff flares at the wrist
    cu = np.clip((-x[:, 1] + .05) / .6, 0, 1); x[:, [0, 2]] *= (1 + cu * .22)[:, None]
    x, q = subdiv(x, q); n = H.vnormals(x, q)
    lo, hi = x.min(0), x.max(0); S = max(hi[0] - lo[0], (hi[1] - lo[1])) * 1.04; cx = (lo[0] + hi[0]) / 2; cy = (lo[1] + hi[1]) / 2
    # each quad goes wholly to the palm half or the back half of the picture; quads are not shared between them
    pal = n[q].mean(1)[:, 2] > -.05; u = (x[:, 0] - cx) / S + .5; w = (x[:, 1] - cy) / S + .5; uv = np.concatenate([np.stack([u * .5, w], 1), np.stack([.5 + u * .5, w], 1)]); uq = q + np.where(pal, 0, len(x))[:, None]
    G = H.GLB(); k = .1; col = GL['tino']
    def tex(c, left=False):
        Z = 1024; im = Image.new('RGB', (Z * 2, Z)); d = ImageDraw.Draw(im); X = lambda a, half: ((a - cx) / S + .5 + half) * Z; Y = lambda b: (1 - ((b - cy) / S + .5)) * Z; d.rectangle([0, 0, Z, Z], c[1]); d.rectangle([Z, 0, 2 * Z, Z], c[0]); rng = np.random.default_rng(3)
        fj = {}
        for f in range(1, 6):
            pts = [(J(f'finger{f}-{i}') - wr) @ Bm for i in (1, 2, 3)] + [(Jt(f'finger{f}-3') - wr) @ Bm]; a = fan.get(f, 0); o = pts[0]; c_, s_ = np.cos(a), np.sin(a); pts = [np.array([(t - o)[0] * c_ - (t - o)[1] * s_, ((t - o)[0] * s_ + (t - o)[1] * c_) * 1.08, 0]) + o if f > 1 else t for t in pts]; fj[f] = pts
        wd = S * .052
        for f, pts in fj.items():      # back of the hand: a pad along every finger with a stitched edge
            P2 = [(X(t[0], 1), Y(t[1])) for t in pts]; r = wd / S * Z
            for rr, cc in ((r * 1.0, c[2]), (r * .72, c[0])): d.line(P2, cc, int(rr * 2), joint='curve'); [d.ellipse([a - rr, b - rr, a + rr, b + rr], cc) for a, b in P2]
            for t in (.3, .62): 
                i = 1 if t < .5 else 2; a, b = P2[i]; d.line([(a - r * .6, b), (a + r * .6, b)], c[2], 7)
            P1 = [(X(t[0], 0), Y(t[1])) for t in pts]
            for i in (1, 2): a, b = P1[i]; d.line([(a - r * .8, b), (a + r * .8, b)], tuple(int(v_ * .84) for v_ in srgb(c[1])), 6)
        yk = np.mean([fj[f][0][1] for f in (2, 3, 4, 5)]); m0 = np.mean([fj[f][0][0] for f in (2, 3, 4, 5)])
        for q_ in range(3): y0 = Y(yk * (.72 - q_ * .17)); d.line([(X(m0, 1) - 150, y0 + 26), (X(m0, 1), y0 - 20), (X(m0, 1) + 150, y0 + 26)], c[2], 20, joint='curve')
        ys = Y(.12); 
        for h in (0, 1): d.rectangle([h * Z, ys, h * Z + Z, Z], c[3]); d.line([(h * Z, ys), (h * Z + Z, ys)], c[2], 8); d.line([(h * Z, ys + 16), (h * Z + Z, ys + 16)], c[4], 3)
        ft = ImageFont.truetype(FONT, 78); ft.set_variation_by_axes([600]); b = d.textbbox((0, 0), c[5], font=ft); t = Image.new('L', (b[2] + 8, b[3] + 8), 0); ImageDraw.Draw(t).text((0, 0), c[5], 255, ft); t = t if left else t.transpose(Image.FLIP_LEFT_RIGHT); im.paste(c[4], (int(X(-.02, 1) - t.width / 2), int(ys + 18)), t)
        d.text((X(m0 * .7, 1) - 26, Y(yk * .93) - 10), '1', c[2], ImageFont.truetype(FONT, 64)) if False else None
        a = np.asarray(im, float); a = a * (1 + rng.normal(0, .022, a.shape[:2] + (1,))); blot = np.asarray(Image.fromarray((rng.random((32, 64)) * 255).astype(np.uint8)).resize((Z * 2, Z), Image.BICUBIC), float)[..., None] / 255 - .5
        return Image.fromarray(np.clip(a * (1 + blot * (.16 if c[5].startswith('TINO') else .05)), 0, 255).astype(np.uint8))
    one = np.zeros((len(x), len(KEEP))); one[:, 0] = 1; mat = G.material('glove', G.image(tex(col), 90), .7)
    pr = H.primitive(G, x * k, q, uq, uv, one, mat); [pr['attributes'].pop(z) for z in ('JOINTS_0', 'WEIGHTS_0')]
    G.j['meshes'].append(dict(name='glove', primitives=[pr])); G.j['nodes'].append(dict(name='glove', mesh=0)); G.j['scenes'][0]['nodes'] = [0]; G.j.pop('skins'); G.save(H.A.out + '/glove.glb'); print('glove', len(x), os.path.getsize(H.A.out + '/glove.glb') // 1024, 'KB', (x.min(0) * k).round(3), (x.max(0) * k).round(3))
    for nme, c in GL.items():
        for left in (0, 1): tex(c, left).save(f"{H.A.out}/glove-{nme}{'-l' if left else ''}.webp", quality=84)

if __name__ == '__main__':
    want = H.A.names or [*PEOPLE, 'gloves']
    for n in want:
        if n == 'gloves': gloves(); continue
        p = PEOPLE[n]; H.Proxy.C.clear()
        if not p.get('long'):
            for c in p['clothes']:
                (shorts if 'suit' in c else lowshoe)(H.Proxy('clothes', c))
        H.build(n, p)
