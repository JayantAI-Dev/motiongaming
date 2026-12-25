"""The people of Royal Archer. Uses the character builder from Smash Adda (MakeHuman CC0 assets) and adds what a Rajput court wears:
flared angarkha skirts, wound turbans with a jewel, veils and sashes.
  python people.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]
sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
one = H['posehands']; KEEP, FULLW, F, MATN, BASE = H['KEEP'], H['FULLW'], H['F'], H['MATN'], H['BASE']; jpos, primitive, srgb, Proxy = H['jpos'], H['primitive'], H['srgb'], H['Proxy']; pi = np.pi
H['posehands'] = lambda v, grip: np.where(v[:, :1] > 0, one(v, 'L'), one(v, 'R'))          # both hands closed: bow and string
rng = np.random.default_rng(6)
def weave(im, amt=.03): a = np.asarray(im, float); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; return Image.fromarray(np.clip(a * (1 + amt * np.sin(x * pi / 2) * np.cos(y * pi / 2) + rng.normal(0, amt * .6, (h, w)))[..., None], 0, 255).astype(np.uint8))
def bloom(d, x, y, r, c, core, n=6):
    for k in range(n): a = k * 2 * pi / n; q = r * .42; cx, cy = x + np.cos(a) * r * .6, y + np.sin(a) * r * .6; d.ellipse([cx - q, cy - q, cx + q, cy + q], c)
    d.ellipse([x - r * .34, y - r * .34, x + r * .34, y + r * .34], core)
def skirt_tex(k, W=1024, h=512):
    im = Image.new('RGB', (W, h), k['col']); d = ImageDraw.Draw(im); g, b = k.get('gold', '#d9a441'), k['border']; n = k.get('rows', 4)
    for j in range(n):
        for i in range(26): x = (i + (j % 2) * .5) * W / 26; y = 26 + j * (h - 150) / n; bloom(d, x, y + 10, 9, k.get('motif', g), k['col'], 6)
    y0 = h - 112; d.rectangle([0, y0, W, h], b); 
    for y, t in ((y0, 7), (y0 + 16, 3), (h - 26, 4), (h - 12, 12)): d.rectangle([0, y, W, y + t], g)
    for i in range(36): x = (i + .5) * W / 36; bloom(d, x, y0 + 52, 17, g if i % 2 else k.get('motif2', '#f4e3bd'), b, 8)
    return weave(im)
def cloth_tex(col, stripe, edge, W=512, h=256, n=9, dots=1):
    im = Image.new('RGB', (W, h), col); d = ImageDraw.Draw(im)
    for i in range(n): x = i * W / n; d.rectangle([x, 0, x + W / n * .28, h], stripe)
    if dots:
        for i in range(n * 2):
            for j in range(6): x, y = (i + .5 + (j % 2) * .5) * W / n / 2, (j + .5) * h / 6; d.ellipse([x - 3, y - 3, x + 3, y + 3], edge)
    d.rectangle([0, 0, W, 9], edge); d.rectangle([0, h - 10, W, h], edge); return weave(im, .04)
def grid(P, uvs=None, flip=False):
    n, m = P.shape[:2]; g = np.arange(n * m).reshape(n, m); q = np.stack([g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:]], -1).reshape(-1, 4); q = q[:, ::-1] if flip else q; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'); return P.reshape(-1, 3), q, np.stack([v.ravel(), u.ravel()], 1) if uvs is None else uvs
def joinm(L): V, Q, U = [], [], []; o = 0; [(V.append(v), Q.append(q + sum(len(x) for x in V[:-1])), U.append(u)) for v, q, u in L]; return np.concatenate(V), np.concatenate(Q), np.concatenate(U)
def tube(C, r, m=8, u0=0, u1=1, squash=1.):
    C = np.asarray(C, float); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; up = np.array([0, 1, 0.]); A = np.cross(T, up); A /= np.linalg.norm(A, axis=1, keepdims=True) + 1e-9; B_ = np.cross(A, T); a = np.linspace(0, 2 * pi, m + 1); r = np.broadcast_to(r, len(C)); P = C[:, None] + (A[:, None] * np.cos(a)[None, :, None] * squash + B_[:, None] * np.sin(a)[None, :, None]) * r[:, None, None]; u = np.linspace(u0, u1, len(C)); U = np.stack([np.repeat(u, m + 1), np.tile(np.linspace(0, 1, m + 1), len(C))], 1); return grid(P, U)
def ball(c, r, n=10): t, a = np.meshgrid(np.linspace(0, pi, n // 2 + 2), np.linspace(0, 2 * pi, n + 1), indexing='ij'); return grid(np.stack([c[0] + r[0] * np.sin(t) * np.sin(a), c[1] + r[1] * np.cos(t), c[2] + r[2] * np.sin(t) * np.cos(a)], 2))
def drape(G, v, blouse, bpx, p, sc):
    o = []; one_w = lambda n, b: np.eye(len(KEEP))[KEEP.index(b)][None].repeat(n, 0); hip = p['_hip']; body = F[F[:, 5] == 0][:, 1:5].ravel(); foot = v[body, 1].min()
    add = lambda nm, m, w, tex, rough=.8, double=True: o.append(primitive(G, sc(m[0]), m[1], m[1], m[2], w, G.material(nm, G.image(tex, 86), rough, double=double)))
    if p.get('skirt'):
        k = p['skirt']; ln = k.get('len', .55); fl = k.get('flare', 1.); waist = blouse[np.abs(blouse[:, 1] - hip - .9) < .5]; tr = v[body][np.abs(v[body, 1] - hip - .2) < .6]; tr = tr[np.abs(tr[:, 0]) < 2.2]; cx = 0; cz = (tr[:, 2].max() + tr[:, 2].min()) / 2; rx = max(np.abs(tr[:, 0]).max(), 1.25) + .22; rz = (tr[:, 2].max() - tr[:, 2].min()) / 2 + .24; n, m = 15, 96; a = np.linspace(0, 2 * pi, m + 1); P = np.zeros((n, m + 1, 3)); y0 = hip + 1.0; y1 = hip - (hip - foot - .35) * ln
        for i in range(n):
            t = i / (n - 1); f = t ** .85; pl = (np.cos(a * 22) * .10 + np.cos(a * 11 + 1) * .06) * f * fl; R1 = 1 + 0 * a; ax = rx + (fl * 1.35 * f) * ln / .55 + pl; az = rz + (fl * 1.45 * f) * ln / .55 + pl; hug = .10 * np.sin(t * pi) ; P[i] = np.stack([cx + np.sin(a) * (ax - hug), np.full(m + 1, y0 + (y1 - y0) * t) + .06 * np.cos(a * 22) * f, cz + np.cos(a) * (az - hug)], 1)
        V, Q, U = grid(P); w = np.zeros((len(V), len(KEEP))); d = np.clip((hip - .4 - V[:, 1]) / (hip - foot) / .5, 0, 1) * .62; L = np.clip(.5 + V[:, 0] / 2.4, 0, 1); w[:, KEEP.index('hips')] = 1 - d; w[:, KEEP.index('thighL')] = d * L; w[:, KEEP.index('thighR')] = d * (1 - L); up = np.clip((V[:, 1] - hip) / 1.0, 0, 1) * .5; w[:, KEEP.index('spine')] = up; w[:, KEEP.index('hips')] *= 1 - up; w /= w.sum(1, keepdims=True); add('skirt', (V, Q, U), w, skirt_tex(k))
        # waist sash with two hanging ends
        a = np.linspace(0, 2 * pi, 49); C = np.stack([np.sin(a) * (rx + .10), hip + .92 + .05 * np.sin(a * 3), cz + np.cos(a) * (rz + .10)], 1); L_ = []
        for s, dy in ((0, 0), (1, .24), (2, .46)): L_.append(tube(C + [0, dy, 0] + np.stack([a * 0, .05 * np.sin(a * 2 + s), a * 0], 1), .20 - .02 * s, 7, 0, 4, .8))
        s0 = [.55, hip + .9, cz + rz + .18]
        for dx, l in ((.10, 3.1), (.45, 2.5)): y = np.linspace(0, 1, 8); X = np.stack([np.stack([s0[0] + dx * t + (j - .5) * (.30 + .26 * t), np.full(1, s0[1] - l * t)[0], s0[2] + .30 * t ** .6 * fl + .05 * np.sin(t * 6)]) for t in y for j in np.linspace(0, 1, 4)]).reshape(8, 4, 3); L_.append(grid(X))
        M = joinm(L_); nz = sum(len(x[0]) for x in L_[:3]); w = one_w(len(M[0]), 'hips'); w[:nz] = one_w(nz, 'hips') * .5 + one_w(nz, 'spine') * .5; add('sash', M, w, cloth_tex(p['sash'], p.get('sash2', '#d9a441'), '#f0c760', n=5, dots=0))
    hv = v[body][FULLW[body][:, KEEP.index('head')] > .85]; lo, hi = hv.min(0), hv.max(0); top = hi[1]; ey = (jpos(v, 'eye.L____head')[1]); ear = np.abs(hv[:, 0]).max(); hw = np.percentile(np.abs(hv[hv[:, 1] > ey + .35][:, 0]), 99); zf = hv[(hv[:, 1] > ey + .5)][:, 2]; cz = (zf.max() + zf.min()) / 2; hd = (zf.max() - zf.min()) / 2; tall = top - ey
    if p.get('turban'):
        col, st = p['turban'][:2]; L_ = []; big = p.get('tsize', 1.); a = np.linspace(0, 2 * pi, 57)
        for i in range(8):       # wound rolls: they cross over the forehead in a V
            t = i / 7; s = 1 if i % 2 else -1; r = (.29 - .07 * t) * big; y = ey + tall * (.50 + .50 * t); w1 = np.sqrt(max(.05, 1 - max(0, (t * .62)) ** 2)); ra = (hw * w1 + .12 + .08 * big * (1 - t * .5)); rb = (hd * w1 + .12 + .08 * big * (1 - t * .5)); C = np.stack([np.sin(a) * ra, y + s * np.sin(a) * .20 * (1 - t * .5) + np.cos(a) * .15 * (1 - t) - (1 - np.cos(a)) * .16 * (1 - t), cz + np.cos(a) * rb], 1); L_.append(tube(C, r, 9, 0, 6, 1.05))
        t, a2 = np.meshgrid(np.linspace(.02, pi * .5, 7), np.linspace(0, 2 * pi, 25), indexing='ij'); L_.append(grid(np.stack([np.sin(t) * np.sin(a2) * hw * .98, ey + tall * .92 + np.cos(t) * tall * .42 * big, cz + np.sin(t) * np.cos(a2) * hd * .98], 2)))
        if p.get('tail', 1):    # the loose end down the back
            y = np.linspace(0, 1, 9); ln = p.get('tailLen', 3.6); X = np.stack([np.array([(-.15 + (j - .5) * (.55 + .5 * t)) * .9 - .25 * t, ey + tall * .55 - ln * t, cz - hd - .22 - .55 * np.sin(t * 2.2) * .6 + .05 * np.sin(j * 6)]) for t in y for j in np.linspace(0, 1, 5)]).reshape(9, 5, 3); L_.append(grid(X))
        M = joinm(L_); w = one_w(len(M[0]), 'head'); 
        if p.get('tail', 1): k = 45; low = np.clip((ey - .6 - M[0][-k:, 1]) / 1.6, 0, .8)[:, None]; w[-k:] = one_w(k, 'head') * (1 - low) + one_w(k, 'chest') * low
        add('turban', M, w, cloth_tex(col, st, p.get('tedge', '#f0c760'), n=7))
        g = [cz + hd + .40 * big]; J = [ball((0, ey + tall * .80, g[0]), (.17, .24, .09), 10), ball((0, ey + tall * .80 + .34, g[0] + .00), (.08, .11, .06), 8)]; add('gold', joinm(J), one_w(sum(len(x[0]) for x in J), 'head'), Image.new('RGB', (16, 16), '#e2a93c'), .3); r = ball((0, ey + tall * .80, g[0] + .06), (.09, .13, .07), 8); add('gem', r, one_w(len(r[0]), 'head'), Image.new('RGB', (16, 16), p.get('gem', '#b3122a')), .1)
        if p.get('plume'):
            C = np.stack([np.zeros(9), ey + tall * .8 + .3 + np.linspace(0, 1.55, 9), g[0] - .05 + .35 * np.sin(np.linspace(0, 1, 9) * 2) - .3 * np.linspace(0, 1, 9) ** 2], 1); r = tube(C, np.array([.03, .10, .17, .21, .23, .22, .19, .12, .02]), 8, squash=.35); add('plume', r, one_w(len(r[0]), 'head'), Image.new('RGB', (16, 16), p['plume']))
    if p.get('veil'):
        n, m = 16, 25; P = np.zeros((n, m, 3)); shw = p['_shw']; sh = p['_sh']
        for i in range(n):
            t = i / (n - 1); y = ey + tall * 1.10 - (ey + tall * 1.1 - sh + 4.6) * t
            hd2 = np.clip((ey + tall * 1.1 - y) / (tall * 1.0), 0, 1); r = np.sqrt(1 - (1 - hd2) ** 2); s = np.clip((ey - .9 - y) / 1.5, 0, 1); s = s * s * (3 - 2 * s); wx = (hw + .22) * r * (1 - s) + (shw + .75) * s; wz = (hd + .24) * r * (1 - s) + 1.15 * s; op = .30 * (1 - s) + .42 * s; a = np.linspace(-pi * (1 - op), pi * (1 - op), m) + pi; zc = cz * (1 - s) + (cz - .85) * s; P[i] = np.stack([np.sin(a) * wx, np.full(m, y) - .10 * np.abs(np.cos(a * 2)) * s, zc + np.cos(a) * wz + .05 * np.sin(a * 9) * s], 1)
        V, Q, U = grid(P); q = np.clip((ey - .6 - V[:, 1]) / 1.6, 0, 1)[:, None]; add('veil', (V, Q, U), one_w(len(V), 'head') * (1 - q) + one_w(len(V), 'chest') * q, cloth_tex(p['veil'][0], p['veil'][0], p['veil'][1], n=12))
    if p.get('jewel'):
        a = np.linspace(-1.9, 1.9, 25); sh = p['_sh']; nk = v[body][FULLW[body][:, KEEP.index('neck')] > .5]; zf = v[body][(np.abs(v[body, 0]) < .8) & (np.abs(v[body, 1] - sh + .35) < .4)][:, 2].max(); L_ = []
        for k in range(p['jewel']): R1 = .62 + k * .30; C = np.stack([np.sin(a) * R1, sh + .55 - (np.cos(a) + .35) * (.50 + .34 * k), nk[:, 2].mean() + np.cos(a) * (zf - nk[:, 2].mean() + .16)], 1); L_.append(tube(C, .055 + .01 * k, 6))
        M = joinm(L_); add('gold', M, one_w(len(M[0]), 'chest'), Image.new('RGB', (16, 16), '#e2a93c'), .3)
    return o
H['sari'] = drape
def angarkha(base, trim, edge=None, piping='#e2ac44'):
    """crossed-over coat: a diagonal opening edged with gold, broad collar and cuffs"""
    edge = edge or trim
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; fr = P['nz'] > -.1; d = y - .42 - (x + .55) * .55; u = np.abs(x); m = ((np.sin(P['x'] * 5.2) * np.sin(P['y'] * 5.2)) > .80)
        return H['mix'](P, base, (m & (u < 1.55), piping), ((np.abs(d) < .055) & fr & (u < .95), trim), (((np.abs(d - .068) < .013) | (np.abs(d + .068) < .013)) & fr & (u < .95), piping), ((y > .90 - .05 * u) & (u < .75), trim), ((np.abs(y - .885 + .05 * u) < .016) & (u < .8), piping), ((u > 1.9), edge), ((u > 1.86) & (u < 1.91), piping), ((u > 1.16) & (u < 1.24), piping))
    return f
IND, EYE, R = H['IND'], H['EYE'], dict
M = ['male_casualsuit06', 'shoes01']; W = ['female_casualsuit01', 'shoes05']
PEOPLE = {
 'kesar': R(g=1, age=15, weight=-.15, height=.12, race=IND, tone=.46, head=1.10, hair='Braid01', haircol='#17100d', clothes=W, top=angarkha('#138a86', '#c5322f', '#0d5f66'), bottom='#f3dfb4', shoe='#a8602c', sari=1, bindi=1, skirt=R(len=.50, flare=1.0, col='#138a86', border='#c5322f', motif='#f2c35b'), sash='#f08a1d', sash2='#d8431f', turban=('#f39a1f', '#ffc04a'), tsize=.92, tailLen=3.0, extra={**EYE, 'mouth/mouth-angles-up': .35}),
 'bhairon': R(g=0, age=74, weight=-.1, muscle=.1, height=.05, race=IND, tone=.56, head=1.07, hair='Full_beard', haircol='#e9e5dc', clothes=M, top=angarkha('#f3ead4', '#7d1f2c', '#e2d4b2'), bottom='#efe5cd', shoe='#8a5a30', sari=1, skirt=R(len=.62, flare=.8, col='#f3ead4', border='#7d1f2c', motif='#c98f4a', rows=3), sash='#7d1f2c', turban=('#fbf6ea', '#ece2cc'), tedge='#c5322f', tsize=1.12, extra={**EYE}),
 'ranvijay': R(g=0, age=18, weight=-.25, muscle=.3, height=.14, race=IND, tone=.36, head=1.08, hair='short03', haircol='#1a100d', clothes=M, top=angarkha('#7a1430', '#141019', '#141019'), bottom='#16121c', shoe='#d8a33c', sari=1, skirt=R(len=.56, flare=1.1, col='#7a1430', border='#141019', motif='#e6b04a'), sash='#141019', sash2='#e2ac44', turban=('#7a1430', '#e2ac44'), plume='#f7f2e6', gem='#0f7a5a', jewel=2, stubble=.12, extra={**EYE, 'chin/chin-prominent-more': .3}),
 'noor': R(g=1, age=18, weight=-.2, muscle=.2, height=.16, race=IND, tone=.34, head=1.08, hair='ponytail01', haircol='#2a1710', clothes=W, top=angarkha('#5a2a86', '#1f8a5d', '#3c1b60'), bottom='#e9dcf2', shoe='#6b3a22', sari=1, skirt=R(len=.52, flare=1.0, col='#5a2a86', border='#1f8a5d', motif='#e9c4ff'), sash='#1f8a5d', jewel=1, extra={**EYE, '*cheek/@-cheek-bones-out': .35}),
 'zorawar': R(g=0, age=42, weight=.55, muscle=.9, height=.18, race=IND, tone=.60, head=1.04, hair='Moustache', haircol='#15100e', clothes=M, top=angarkha('#23385c', '#8f979f', '#8f979f', '#cfd6dc'), bottom='#d8c7a2', shoe='#3a2618', sari=1, skirt=R(len=.54, flare=.9, col='#23385c', border='#a5272d', motif='#cfd6dc', gold='#cfd6dc'), sash='#a5272d', turban=('#b3272c', '#d8452e'), tsize=1.12, gem='#20406b', stubble=.45, extra={**EYE, 'head/head-square': .6}),
 'rani': R(g=1, age=46, weight=.05, height=.08, race=IND, tone=.34, head=1.07, hair='ponytail01', haircol='#1b120f', clothes=['female_casualsuit02', 'shoes05'], top=angarkha('#c21f55', '#e2ac44', '#8d1440'), bottom='#c21f55', shoe='#d8a33c', sari=1, bindi=1, skirt=R(len=1.0, flare=1.25, col='#c21f55', border='#e08a1c', motif='#f4cf7a', rows=5), sash='#e08a1c', veil=('#f0a02c', '#c21f55'), jewel=3, extra={**EYE, 'mouth/mouth-angles-up': .25}),
 'cman': R(g=0, age=30, weight=.05, muscle=.4, height=0, race=IND, tone=.60, head=1.06, hair='short02', haircol='#120e0c', clothes=['male_casualsuit04'], top='#ffffff', bottom='#f3efe2', moustache='#17110f', stubble=.2, extra=dict(EYE)),
 'cwoman': R(g=1, age=30, weight=.1, height=-.1, race=IND, tone=.55, head=1.08, hair='ponytail01', haircol='#140d0b', clothes=['female_casualsuit02'], top='#ffffff', bottom='#ffffff', extra=dict(EYE)),
}
if __name__ == '__main__':
    for n in names or PEOPLE: H['build'](n, PEOPLE[n])
