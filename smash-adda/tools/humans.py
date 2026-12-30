"""Builds the people in Smash Adda as rigged GLB files.

Source: MakeHuman core assets (CC0): base mesh, shape targets, skins, clothes, hair. They come from the
npm package makehuman-data@0.0.2 (unpack it and pass its folder with --data).
Each person = shape targets + a stylised (slightly larger) head, recoloured skin and clothes, a reduced
skeleton of 21 bones, a right hand closed around a racket handle, and blink / smile / cheer / frown morphs.

  python humans.py --data /path/to/makehuman-data/package --out ../models [name ...]
"""
import json, struct, sys, os, io, argparse
import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser(); ap.add_argument('--data', required=True); ap.add_argument('--out', default='models'); ap.add_argument('names', nargs='*')
A = ap.parse_args()
D = A.data + '/public/data/'

H = json.load(open(D + 'models/human_full_size.json'))
BASE = np.array(H['vertices'], np.float64).reshape(-1, 3)
UV = np.array(H['uvs'][0], np.float64).reshape(-1, 2)
MATN = [m['DbgName'] for m in H['materials']]
F = np.array(H['faces']).reshape(-1, 10)             # type, a b c d, material, uva uvb uvc uvd
JOINT = {k: np.array(v) for k, v in H['metadata']['joint_pos_idxs'].items()}
BN = [b['name'] for b in H['bones']]; BP = [b['parent'] for b in H['bones']]
SI = np.array(H['skinIndices']).reshape(-1, 4); SW = np.array(H['skinWeights'], np.float64).reshape(-1, 4)
TN = sorted(json.load(open(A.data + '/src/json/targets/target-list.json'))['targets'].keys()); TI = {n: i for i, n in enumerate(TN)}
TB = np.memmap(D + 'targets/targets.bin', dtype=np.int16, mode='r', shape=(len(TN), len(BASE), 3))
def T(name):
    k = 'data/targets/' + name + '.target'
    if k not in TI and '-baby-' in name: return 0.0        # babies have no height / proportion targets
    return TB[TI[k]].astype(np.float64) * 1e-3

# ---------- bones ----------
def clean(n): return n.split('____')[0]
KEEP = ['hips', 'spine', 'chest', 'neck', 'head', 'eyeL', 'eyeR', 'claL', 'armL', 'foreL', 'handL', 'claR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
PAR = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', eyeL='head', eyeR='head', claL='chest', armL='claL', foreL='armL', handL='foreL', claR='chest', armR='claR', foreR='armR', handR='foreR',
           thighL='hips', shinL='thighL', footL='shinL', thighR='hips', shinR='thighR', footR='shinR')
JP = dict(hips='spine05____head', spine='spine04____head', chest='spine02____head', neck='neck01____head', head='head____head')
for s in 'LR': JP.update({'eye' + s: f'eye.{s}____head', 'cla' + s: f'clavicle.{s}____head', 'arm' + s: f'upperarm01.{s}____head', 'fore' + s: f'lowerarm01.{s}____head', 'hand' + s: f'wrist.{s}____head', 'thigh' + s: f'upperleg01.{s}____head', 'shin' + s: f'lowerleg01.{s}____head', 'foot' + s: f'foot.{s}____head'})
def reduce_name(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''
    b = n[:-2] if s else n
    m = [('root', 'hips'), ('spine05', 'hips'), ('pelvis', 'hips'), ('spine04', 'spine'), ('spine03', 'spine'), ('spine02', 'chest'), ('spine01', 'chest'), ('breast', 'chest'), ('neck', 'neck'), ('clavicle', 'cla'), ('shoulder', 'cla'), ('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger', 'hand'), ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')]
    if b == 'eye': return 'eye' + s
    for k, v in m:
        if b.startswith(k): return v + (s if v in ('cla', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot') else '')
    return 'head'
RED = np.array([KEEP.index(reduce_name(clean(n))) for n in BN])
HEADISH = np.array([KEEP[i] in ('head', 'eyeL', 'eyeR') for i in RED])
FULLW = np.zeros((len(BASE), len(KEEP)))
for k in range(4): np.add.at(FULLW, (np.arange(len(BASE)), RED[SI[:, k]]), SW[:, k])
FULLW /= np.maximum(FULLW.sum(1, keepdims=True), 1e-9)
HEADW = (HEADISH[SI] * SW).sum(1)

def rot(axis, a):
    axis = axis / np.linalg.norm(axis); x, y, z = axis; c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])

# ---------- shape ----------
AGES = ('baby', 'child', 'young', 'old')
def shape(p):
    """p: g (0 male..1 female), age years, muscle/weight/height -1..1, race dict, extra {target: weight}"""
    v = BASE.copy()
    a = p['age']
    if a < 12: aw = {'baby': 1 - (a - 1) / 11, 'child': (a - 1) / 11}
    elif a < 25: aw = {'child': (25 - a) / 13, 'young': (a - 12) / 13}
    else: aw = {'young': max(0, (90 - a) / 65), 'old': min(1, (a - 25) / 65)}
    gw = {'male': 1 - p['g'], 'female': p['g']}
    def tri(x, lo, mid, hi): return {lo: max(0, -x), mid: 1 - abs(x), hi: max(0, x)}
    mw = tri(p.get('muscle', 0), 'minmuscle', 'averagemuscle', 'maxmuscle'); ww = tri(p.get('weight', 0), 'minweight', 'averageweight', 'maxweight')
    ht = p.get('height', 0)
    for g, gwv in gw.items():
        for ag, agv in aw.items():
            if gwv * agv < 1e-4: continue
            for r, rv in p.get('race', {'caucasian': .6, 'asian': .25, 'african': .15}).items(): v += T(f'macrodetails/{r}-{g}-{ag}') * gwv * agv * rv
            for m, mv in mw.items():
                for w, wv in ww.items():
                    c = gwv * agv * mv * wv
                    if c < 1e-4: continue
                    v += T(f'macrodetails/universal-{g}-{ag}-{m}-{w}') * c
                    if ht: v += T(f'macrodetails/height/{g}-{ag}-{m}-{w}-' + ('maxheight' if ht > 0 else 'minheight')) * c * abs(ht)
                    pr = p.get('prop', .5)
                    if pr: v += T(f'macrodetails/proportions/{g}-{ag}-{m}-{w}-' + ('idealproportions' if pr > 0 else 'uncommonproportions')) * c * abs(pr)
    for k, w in p.get('extra', {}).items():
        if k.startswith('*'):
            for s in 'lr': v += T(k[1:].replace('@', s)) * w
        else: v += T(k) * w
    return v
def jpos(v, name): return v[JOINT[name]].mean(0)

def stylise(v, k):
    """bigger head, blended down the neck"""
    c = jpos(v, 'head____head') + [0, .1, 0]
    return v + (v - c) * ((k - 1) * HEADW)[:, None]

def posehands(v, grip):
    """close the racket hand round a handle, relax the other"""
    out = v.copy()
    for s in 'LR':
        g = grip == s
        J = lambda n: jpos(v, f'{n}.{s}____head'); Jt = lambda n: jpos(v, f'{n}.{s}____tail')
        # palm normal from the knuckles: across x along, pointing out of the palm
        along = Jt('finger3-1') - J('wrist'); across = J('finger5-1') - J('finger2-1')
        n = np.cross(along, across); n /= np.linalg.norm(n)
        ax = across / np.linalg.norm(across)
        # which way curls into the palm: palm faces the body (towards -x for the left hand at x>0) and down
        body = np.array([-1 if s == 'L' else 1, -.6, 0.2])
        sgn = 1
        test = rot(ax, .5) @ (along / np.linalg.norm(along)) - along / np.linalg.norm(along)
        if test @ body < 0: sgn = -1
        M = {}
        def chain(bones, angs, axis):
            Mt = np.eye(4)
            for b, a in zip(bones, angs):
                o = J(b); R = np.eye(4); R[:3, :3] = rot(axis, a); R[:3, 3] = o - R[:3, :3] @ o
                Mt = Mt @ R; M[f'{b}.{s}'] = Mt.copy()
        for f in range(2, 6):
            if g: an = (.55, .75, .4) if f == 2 else (1.15, 1.35, .75)
            else: an = (.22 + .06 * f, .32, .2)
            chain([f'finger{f}-{i}' for i in (1, 2, 3)], [sgn * a for a in an], ax)
        tax = along / np.linalg.norm(along)
        if g: chain(['finger1-1', 'finger1-2', 'finger1-3'], [sgn * -.35 * (1 if s == 'L' else 1), .0, .0], tax); 
        W = np.zeros(len(v)); acc = np.zeros_like(v)
        for k in range(4):
            for b, Mx in M.items():
                i = (np.array([clean(x) for x in BN])[SI[:, k]] == b); w = SW[:, k] * i
                if not i.any(): continue
                acc += w[:, None] * (v @ Mx[:3, :3].T + Mx[:3, 3]); W += w
        out += acc - v * W[:, None]
    return out

# ---------- meshes ----------
def vnormals(v, quads):
    n = np.zeros_like(v)
    for t in ((0, 1, 2), (0, 2, 3)):
        a, b, c = (quads[:, i] for i in t); fn = np.cross(v[b] - v[a], v[c] - v[a])
        for i in (a, b, c): np.add.at(n, i, fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def parse_faces(j):
    f = j['faces']; i = 0; q = []; u = []
    while i < len(f):
        t = f[i]; n = 4 if t & 1 else 3; i += 1; vi = f[i:i + n]; i += n
        if t & 2: i += 1
        ui = f[i:i + n] if t & 8 else [0] * n; i += n if t & 8 else 0
        if t & 32: i += n
        if n == 3: vi = vi + [vi[2]]; ui = ui + [ui[2]]
        q.append(vi); u.append(ui)
    return np.array(q), np.array(u)
class Proxy:
    C = {}
    def __new__(cls, kind, name):
        if (kind, name) in cls.C: return cls.C[kind, name]
        o = super().__new__(cls); cls.C[kind, name] = o
        base = f'{D}proxies/{kind}/{name}/'; j = json.load(open(base + name + '.json'))
        o.dir = base; o.name = name; o.ref = np.array(j['ref_vIdxs']); o.w = np.array(j['weights']); o.off = np.array(j['offsets'])
        o.q, o.uq = parse_faces(j); o.uv = np.array(j['uvs'][0]).reshape(-1, 2)
        dv = j['metadata'].get('deleteVerts'); o.dele = np.array(dv, bool) if dv and len(dv) == len(BASE) else np.zeros(len(BASE), bool)
        return o
    def fit(o, v, scale=1.0): return (v[o.ref] * o.w[:, :, None]).sum(1) + o.off * scale
    def bw(o): return (FULLW[o.ref] * o.w[:, :, None]).sum(1)
    def tex(o, suf): 
        for f in os.listdir(o.dir + 'textures'):
            if f.endswith(suf + '.png'): return Image.open(o.dir + 'textures/' + f)
    def parts(o):
        """connected pieces of the garment (top, trousers, ...) -> label per vertex"""
        lab = np.arange(len(o.ref))
        while True:
            m = lab[o.q].min(1); n = lab.copy(); np.minimum.at(n, o.q.ravel(), np.repeat(m, 4))
            if (n == lab).all(): return lab
            lab = n

def raster(uvq, vals, size, fill=None):
    """paint per-corner values into UV space. uvq (F,4,2), vals (F,4,C) -> image (size,size,C), mask"""
    out = np.zeros((size, size, vals.shape[2])); mask = np.zeros((size, size), bool)
    P = uvq.copy(); P[..., 0] *= size; P[..., 1] = (1 - P[..., 1]) * size
    for tri in ((0, 1, 2), (0, 2, 3)):
        for p, c in zip(P[:, tri], vals[:, tri]):
            x0, y0 = np.floor(p.min(0) - 1).astype(int); x1, y1 = np.ceil(p.max(0) + 1).astype(int)
            x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, size); y1 = min(y1, size)
            if x1 <= x0 or y1 <= y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
            d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
            if abs(d) < 1e-9: continue
            a = ((p[1, 1] - p[2, 1]) * (X - p[2, 0]) + (p[2, 0] - p[1, 0]) * (Y - p[2, 1])) / d
            b = ((p[2, 1] - p[0, 1]) * (X - p[2, 0]) + (p[0, 0] - p[2, 0]) * (Y - p[2, 1])) / d
            g = 1 - a - b; e = -.25; k = (a >= e) & (b >= e) & (g >= e)
            if not k.any(): continue
            sub = out[y0:y1, x0:x1]; sub[k] = a[k][:, None] * c[0] + b[k][:, None] * c[1] + g[k][:, None] * c[2]; mask[y0:y1, x0:x1] |= k
    return out, mask

rng = np.random.default_rng(4)
def srgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def arr(im, size): return np.asarray(im.convert('RGB').resize((size, size), Image.LANCZOS), float)

def skin_tex(p, v, size=1024):
    g = 'female' if p['g'] > .5 else 'male'; ag = 'young' if p['age'] < 38 else 'middleage' if p['age'] < 58 else 'old'
    def find(r):
        d = f'{D}skins/{ag}_{r}_{g}/textures/'; fs = sorted(f for f in os.listdir(d) if 'special' not in f); return Image.open(d + fs[-1])
    lt = arr(find('asian'), size); dk = arr(find('african'), size); k = p.get('tone', .45)
    im = lt * (1 - k) + dk * k
    # warm Bengali browns instead of a grey mix
    lum = im.mean(2, keepdims=True); im = lum + (im - lum) * p.get('sat', 1.12)
    im = im * np.array([1.0, .955, .90]) ** (k * 1.2)
    big = np.asarray(Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2)), float)
    im = im + (im - big) * .55 + rng.normal(0, 2.0, (size, size, 1))
    body = F[F[:, 5] == 0]
    vals = v[body[:, 1:5]]; pos, m = raster(UV[body[:, 6:10]], vals, size)
    eL, eR = jpos(v, 'eye.L____head'), jpos(v, 'eye.R____head'); s = eL[0] - eR[0]; ey = (eL[1] + eR[1]) / 2
    X = pos[..., 0] / s; Y = (pos[..., 1] - ey) / s; Z = (pos[..., 2] - eL[2]) / s; face = m & (Z > -.1)
    def soft(d, w): return np.clip(1 - d / w, 0, 1)
    def tint(mask, col, amt): 
        nonlocal im; a = (mask * amt)[..., None]; im = im * (1 - a) + srgb(col) * a
    # a little life in the cheeks, nose and lips
    for sx in (-1, 1): tint(soft(np.hypot(X - sx * .62, Y + .62), .5) * face, p.get('blush', '#b8523c'), .13)
    if p.get('moustache'):
        d = np.abs(Y - (-.80 - .24 * np.abs(X) ** 1.6)); tint(np.clip(soft(d, .12) * 2.2, 0, 1) * (np.abs(X) < .62) * face, p['moustache'], .93)
    if p.get('stubble'): 
        ly = -1.04
        tint(np.clip((ly + .35 - Y) * 2.5, 0, 1) * (Y > ly - 1.0) * (np.abs(X) > .0) * face * (.6 + .4 * rng.random((size, size))) * (1 - np.exp(-((X / .42) ** 2 + ((Y - ly) / .16) ** 2))), '#2a211d', p['stubble'])
    if p.get('bindi'): tint((np.hypot(X, Y - .46) < .10) * face, '#a3121c', 1)
    out = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
    return out

def cloth_tex(px, fitv, p, size=1024):
    """repaint a garment: each piece gets its own colour and pattern, keeping the folds and stitching"""
    lab = px.parts(); ids = np.unique(lab); y = fitv[:, 1]; hipY = p['_hip']
    tops = [i for i in ids if y[lab == i].max() > hipY + 2.2]
    istop = np.isin(lab, tops)
    N = vnormals(fitv, px.q)
    vals = np.concatenate([fitv, N, istop[:, None].astype(float)], 1)[px.q]
    img, m = raster(px.uv[px.uq], vals, size)
    pos, nrm, top = img[..., :3], img[..., 3:6], img[..., 6] > .5
    dif = arr(px.tex('diffuse'), size); ao = px.tex('ao'); ao = arr(ao, size)[..., :1] / 255 if ao else np.ones((size, size, 1))
    nm = px.tex('normal'); fold = np.ones((size, size, 1))
    if nm: n = arr(nm, size) / 127.5 - 1; fold = 1 + (n[..., :1] * .22 + n[..., 1:2] * .30)
    weave = 1 + rng.normal(0, .018, (size, size, 1))
    out = np.zeros((size, size, 3))
    P = dict(x=pos[..., 0], y=pos[..., 1], z=pos[..., 2], nx=nrm[..., 0], nz=nrm[..., 2], hip=hipY, sh=p['_sh'], w=p['_shw'])
    tc = p['top'](P) if callable(p['top']) else dif if p['top'] == 'orig' else np.broadcast_to(srgb(p['top']), (size, size, 3))
    if p['top'] == 'orig': tcol = dif
    else: tcol = tc * fold * weave
    b = p.get('bottom', 'jeans')
    if b == 'jeans': bcol = dif * np.array(p.get('jeans', (1, 1, 1)))
    else:
        bc = b(P) if callable(b) else np.broadcast_to(srgb(b), (size, size, 3))
        l = dif.mean(2, keepdims=True); bl = np.asarray(Image.fromarray(l[..., 0].astype(np.uint8)).filter(ImageFilter.GaussianBlur(14)), float)[..., None]
        bcol = bc * np.clip(1 + (l - bl) / 255 * .5, .7, 1.2) * fold * weave
    out = np.where(top[..., None], tcol, bcol) * (.35 + .65 * ao)
    # bleed past the seams
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)); mk = Image.fromarray((m * 255).astype(np.uint8))
    bg = im.copy()
    for r in (4, 10):
        a = np.asarray(Image.composite(im, Image.new('RGB', im.size), mk).filter(ImageFilter.GaussianBlur(r)), float); w = np.asarray(mk.filter(ImageFilter.GaussianBlur(r)), float)[..., None] / 255
        bg = Image.composite(bg, Image.fromarray(np.clip(a / np.maximum(w, .02), 0, 255).astype(np.uint8)), mk) if r == 4 else bg
    return bg, (nm.convert('RGB').resize((512, 512)) if nm else None)

# ---------- GLB writer ----------
class GLB:
    def __init__(s): s.bin = bytearray(); s.j = dict(asset=dict(version='2.0', generator='smash-adda humans.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], skins=[])
    def view(s, b, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        o = len(s.bin); s.bin += b; v = dict(buffer=0, byteOffset=o, byteLength=len(b))
        if target: v['target'] = target
        s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, typ, ct, target=34962, norm=False, mm=False):
        d = dict(bufferView=s.view(a.tobytes(), target), componentType=ct, count=len(a), type=typ)
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def image(s, im, q=88, alpha=False):
        b = io.BytesIO(); im.save(b, 'WEBP' , quality=q, method=6)
        s.j['images'].append(dict(bufferView=s.view(b.getvalue()), mimeType='image/webp')); s.j['textures'].append(dict(sampler=0, source=len(s.j['images']) - 1, extensions=dict(EXT_texture_webp=dict(source=len(s.j['images']) - 1)))); return len(s.j['textures']) - 1
    def material(s, name, tex=None, rough=.8, ntex=None, alpha=False, double=False, color=(1, 1, 1, 1), nscale=1):
        m = dict(name=name, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=rough, baseColorFactor=list(color)))
        if tex is not None: m['pbrMetallicRoughness']['baseColorTexture'] = dict(index=tex)
        if ntex is not None: m['normalTexture'] = dict(index=ntex, scale=nscale)
        if alpha: m['alphaMode'] = 'MASK'; m['alphaCutoff'] = .4
        if double: m['doubleSided'] = True
        s.j['materials'].append(m); return len(s.j['materials']) - 1
    def save(s, path):
        s.j['extensionsUsed'] = ['EXT_texture_webp']
        while len(s.bin) % 4: s.bin.append(0)
        s.j['buffers'] = [dict(byteLength=len(s.bin))]; js = json.dumps(s.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(s.bin)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(s.bin), 0x004E4942) + bytes(s.bin))

def primitive(G, v, q, uq, uv, bw, mat, morphs=None, zero=None):
    n = vnormals(v, q)
    key = q.ravel().astype(np.int64) * 100000 + uq.ravel(); u, inv = np.unique(key, return_inverse=True); vi = u // 100000; ui = u % 100000
    idx = inv.reshape(-1, 4); tri = np.concatenate([idx[:, [0, 1, 2]], idx[:, [0, 2, 3]]]); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    top = np.argsort(-bw[vi], 1)[:, :4]; w = np.take_along_axis(bw[vi], top, 1); w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    at = dict(POSITION=G.acc((v[vi]).astype('<f4'), 'VEC3', 5126, mm=True), NORMAL=G.acc(np.concatenate([np.round(n[vi] * 127), np.zeros((len(vi), 1))], 1).astype('<i1'), 'VEC3', 5120, norm=True) if False else G.acc(n[vi].astype('<f4'), 'VEC3', 5126),
              TEXCOORD_0=G.acc(np.stack([uv[ui, 0], 1 - uv[ui, 1]], 1).astype('<f4'), 'VEC2', 5126), JOINTS_0=G.acc(top.astype('<u1'), 'VEC4', 5121), WEIGHTS_0=G.acc(w8.astype('<u1'), 'VEC4', 5121, norm=True))
    pr = dict(attributes=at, indices=G.acc((tri if len(vi) > 65535 else tri).astype('<u2' if len(vi) < 65536 else '<u4').ravel(), 'SCALAR', 5123 if len(vi) < 65536 else 5125, 34963), material=mat)
    if morphs is not None: pr['targets'] = [dict(POSITION=G.acc(d[vi].astype('<f4'), 'VEC3', 5126, mm=True)) for d in morphs]
    return pr

EXPR = ['blink', 'smile', 'cheer', 'frown']
def expr(p):
    r = 'macro'; e = 'expression/units/caucasian/'
    def s(*l): 
        o = np.zeros_like(BASE)
        for n, w in l: o += T(e + n) * w
        return o
    return [s(('eye-left-closure', 1), ('eye-right-closure', 1)),
            s(('mouth-corner-puller', .8), ('mouth-elevation', .15), ('eye-left-slit', .25), ('eye-right-slit', .25)),
            s(('mouth-open', .55), ('mouth-corner-puller', .7), ('eyebrows-left-up', .7), ('eyebrows-right-up', .7)),
            s(('eyebrows-left-down', .9), ('eyebrows-right-down', .9), ('mouth-depression', .5), ('eye-left-slit', .3), ('eye-right-slit', .3))]

def build(name, p):
    v = shape(p); v = stylise(v, p.get('head', 1.1))
    ms = expr(p); v = v + ms[1] * p.get('mood', .3)
    v0 = v; v = posehands(v, p.get('hand', 'R'))
    k = .1; body = F[F[:, 5] == 0]
    ground = v[body[:, 1:5].ravel(), 1].min() - .12; 
    unit = (jpos(BASE, 'eye.L____head') - jpos(BASE, 'eye.R____head'))[0]; hs = (jpos(v, 'eye.L____head') - jpos(v, 'eye.R____head'))[0] / unit
    bs = np.linalg.norm(jpos(v, 'neck01____head') - jpos(v, 'spine05____head')) / np.linalg.norm(jpos(BASE, 'neck01____head') - jpos(BASE, 'spine05____head'))
    p['_hip'] = jpos(v, 'spine05____head')[1]; p['_sh'] = jpos(v, 'upperarm01.L____head')[1]; p['_shw'] = jpos(v, 'upperarm01.L____head')[0]
    G = GLB(); prims = []
    hsz = p.get('head', 1.1)
    sc = lambda x: np.stack([x[:, 0], x[:, 1] - ground, x[:, 2]], 1) * k
    dele = np.zeros(len(BASE), bool); worn = []
    for kind, nm in [('clothes', c) for c in p['clothes']]:
        px = Proxy(kind, nm); worn.append(px); dele |= px.dele
    keep = ~dele[body[:, 1:5]].all(1)
    b = body[keep]
    prims.append(primitive(G, sc(v), b[:, 1:5], b[:, 6:10], UV, FULLW, G.material('skin', G.image(skin_tex(p, v)), .62), [m * k * hsz for m in ms]))
    for px in worn:
        fv = px.fit(v, bs)
        if px.name.startswith('shoes'):
            t = px.tex('diffuse').convert('RGB'); 
            if p.get('shoe'): a = np.asarray(t, float); l = a.mean(2, keepdims=True); t = Image.fromarray(np.clip(a * .25 + l / 150 * srgb(p['shoe']) * .75, 0, 255).astype(np.uint8))
            mat = G.material('shoes', G.image(t), .6)
        else:
            t, nm = cloth_tex(px, fv, p); mat = G.material('cloth', G.image(t), .86, G.image(nm, 80) if nm else None, double=True)
        prims.append(primitive(G, sc(fv), px.q, px.uq, px.uv, px.bw(), mat))
    if p.get('sari'): prims += sari(G, v, worn[0].fit(v, bs), worn[0], p, sc)
    def alpha(kind, nm, tint=None, rough=.55, scale=hs, morph=False):
        px = Proxy(kind, nm); im = px.tex('').convert('RGBA')
        if tint is not None:
            a = np.asarray(im, float).copy(); l = a[..., :3].mean(2, keepdims=True); a[..., :3] = np.clip(srgb(tint) * (l / max(20, np.percentile(l[a[..., 3] > 120], 80))) ** .8, 0, 255); im = Image.fromarray(a.astype(np.uint8))
        # spread colour under the transparent pixels so edges don't fringe
        a = np.asarray(im, float); rgb = a[..., :3]; al = a[..., 3:] / 255; bl = lambda x: np.stack([np.asarray(Image.fromarray(np.clip(x[..., i], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), float) for i in range(x.shape[2])], 2)
        fl = bl(rgb * al) / np.maximum(bl(al * 255) / 255, .02); rgb = rgb * al + np.clip(fl, 0, 255) * (1 - al); im = Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), a[..., 3:]], 2).astype(np.uint8))
        mt = G.material(kind, G.image(im, 85), rough, alpha=True, double=True)
        mm = [(m[px.ref] * px.w[:, :, None]).sum(1) * k * hsz for m in ms] if morph else None
        prims.append(primitive(G, sc(px.fit(v, scale)), px.q, px.uq, px.uv, px.bw(), mt, mm))
    if p.get('hair'): alpha('hair', p['hair'], p.get('haircol'))
    alpha('eyebrows', p.get('brows', 'eyebrow006' if p['g'] > .5 else 'eyebrow001'), p.get('haircol') if p['age'] > 60 else '#1a1210', .8, morph=True)
    alpha('eyelashes', 'eyelashes02' if p['g'] > .5 else 'Eyelashes01', '#0d0908', .8, morph=True)
    px = Proxy('eyes', 'Low-Poly'); prims.append(primitive(G, sc(px.fit(v, hs)), px.q, px.uq, px.uv, px.bw(), G.material('eyes', G.image(Image.fromarray((np.asarray(Image.open(px.dir + 'textures/brown_eye.png').convert('RGB'), float) ** np.array([1.25, 1.35, 1.4]) / 255 ** np.array([.25, .35, .4])).astype(np.uint8)), 90), .08), [np.zeros((len(px.ref), 3))] * 4))
    # every primitive needs the same morph list in glTF: split into two meshes instead
    J = {b: (jpos(v, JP[b]) - [0, ground, 0]) * k for b in KEEP}
    nodes = G.j['nodes']
    for b in KEEP: nodes.append(dict(name=b, translation=(J[b] - (J[PAR[b]] if PAR[b] else 0)).tolist()))
    for i, b in enumerate(KEEP):
        ch = [KEEP.index(c) for c in KEEP if PAR[c] == b]
        if ch: nodes[i]['children'] = ch
    # helpful markers: where the handle sits in the racket hand, and the fingertips direction
    hs_ = p.get('hand', 'R'); palm = (jpos(v, f'finger3-1.{hs_}____head') * .62 + jpos(v, f'wrist.{hs_}____head') * .38 - [0, ground, 0]) * k
    kn = (jpos(v0, f'finger2-1.{hs_}____head') - jpos(v0, f'finger5-1.{hs_}____head')); kn /= np.linalg.norm(kn)
    al = jpos(v0, f'finger3-1.{hs_}____head') - jpos(v0, f'wrist.{hs_}____head'); al /= np.linalg.norm(al); pn = np.cross(al, kn); pn /= np.linalg.norm(pn)
    if pn[1] > 0: pn = -pn                                   # palms face down at rest
    ibm = np.tile(np.eye(4), (len(KEEP), 1, 1)); 
    for i, b in enumerate(KEEP): ibm[i, :3, 3] = -J[b]
    G.j['skins'].append(dict(joints=list(range(len(KEEP))), skeleton=0, inverseBindMatrices=G.acc(ibm.transpose(0, 2, 1).reshape(-1, 16).astype('<f4'), 'MAT4', 5126, None)))
    face = [q for q in prims if 'targets' in q]; rest = [q for q in prims if 'targets' not in q]
    G.j['meshes'] += [dict(name='face', primitives=face, weights=[0, 0, 0, 0], extras=dict(targetNames=EXPR)), dict(name='body', primitives=rest)]
    nodes += [dict(name='face', mesh=0, skin=0), dict(name='body', mesh=1, skin=0)]
    G.j['scenes'][0]['nodes'] = [0, len(nodes) - 2, len(nodes) - 1]
    off = palm - J['hand' + hs_]
    G.j['scenes'][0]['extras'] = dict(hand=hs_, palm=(off + pn * .018).tolist(), knuckle=kn.tolist(), palmN=pn.tolist(), along=al.tolist(), height=float(sc(v)[body[:, 1:5].ravel(), 1].max()), eye=((J['eyeL'] + J['eyeR']) / 2).tolist())
    os.makedirs(A.out, exist_ok=True); G.save(f'{A.out}/{name}.glb'); print(name, os.path.getsize(f'{A.out}/{name}.glb') // 1024, 'KB', 'height %.2f' % G.j['scenes'][0]['extras']['height'], flush=True)

def sari(G, v, blouse, bpx, p, sc):
    """a Bengali red-border white sari: pleated skirt from the CC0 skirt helper, and a pallu wound over the left shoulder"""
    sk = F[F[:, 5] == MATN.index('helper-skirt')]; q = sk[:, 1:5]; used = np.unique(q); mp = -np.ones(len(BASE), int); mp[used] = np.arange(len(used)); q = mp[q]; s = v[used].copy()
    c = s[:, [0, 2]].mean(0); hip = p['_hip']; y0 = s[:, 1].min(); 
    foot = v[F[F[:, 5] == 0][:, 1:5].ravel(), 1].min()
    ys = s[:, 1]; t = (hip + .6 - ys) / (hip + .6 - y0); s[:, 1] = np.where(ys < hip, hip - (hip - ys) * (hip - foot - .45) / (hip - y0), ys)
    # subdivide so the pleats have something to bend
    for _ in range(2):
        e = {}; nv = list(s); nq = []
        def mid(a, b):
            kk = (min(a, b), max(a, b))
            if kk not in e: e[kk] = len(nv); nv.append((nv[a] + nv[b]) / 2)
            return e[kk]
        for a, b, cc, d in q:
            ab, bc, cd, da = mid(a, b), mid(b, cc), mid(cc, d), mid(d, a); m = len(nv); nv.append((nv[a] + nv[b] + nv[cc] + nv[d]) / 4)
            nq += [(a, ab, m, da), (ab, b, bc, m), (m, bc, cc, cd), (da, m, cd, d)]
        s = np.array(nv); q = np.array(nq)
    d = s[:, [0, 2]] - c; r = np.linalg.norm(d, axis=1); th = np.arctan2(d[:, 0], d[:, 1]); dn = np.clip((hip + .4 - s[:, 1]) / (hip - foot), 0, 1)
    pl = np.cos(th * 34) * np.exp(-(th / .5) ** 2) * .16 + np.cos(th * 13 + 1) * .05
    rr = r + (pl + .05) * dn ** .5 + .2; s[:, [0, 2]] = c + d / np.maximum(r, 1e-6)[:, None] * rr[:, None]
    bw = np.zeros((len(s), len(KEEP))); up = np.clip((s[:, 1] - hip + 1.5) / 1.5, 0, 1); L = np.clip(.5 + (s[:, 0] - c[0]) / 1.2, 0, 1); down = np.clip((hip - 1 - s[:, 1]) / 6, 0, 1) * .55
    bw[:, KEEP.index('hips')] = 1 - down * .9; bw[:, KEEP.index('thighL')] = down * .9 * L; bw[:, KEEP.index('thighR')] = down * .9 * (1 - L)
    uv = np.stack([th / (2 * np.pi) + .5, (s[:, 1] - s[:, 1].min()) / (s[:, 1].max() - s[:, 1].min())], 1)
    def tex(kind, W=512, Hh=512):
        y = np.linspace(1, 0, Hh)[:, None]; x = np.linspace(0, 1, W)[None]
        im = np.ones((Hh, W, 3)) * srgb('#efe6d2') * (1 + rng.normal(0, .015, (Hh, W, 1)))
        red = srgb('#a5161f'); gold = srgb('#d9a441')
        e = y * np.ones_like(x) if kind == 'skirt' else np.minimum(y, 1 - y) * np.ones_like(x)
        w = .10 if kind == 'skirt' else .17; im[e < w] = red; im[(e > w * .72) & (e < w * .82)] = gold
        bt = (e < w * .6) & (np.abs(((x * (40 if kind == 'skirt' else 24)) % 1) - .5) + np.abs(e / w - .32) * 1.6 < .28); im[bt] = gold
        if kind == 'skirt': dots = (((x * 26 + (np.floor(y * 14) % 2) * .5) % 1 - .5) ** 2 + ((y * 14) % 1 - .5) ** 2 < .012) & (e > w * 1.1); im[dots] = red
        else:
            dots = (((x * 16 + (np.floor(y * 6) % 2) * .5) % 1 - .5) ** 2 + ((y * 6) % 1 - .5) ** 2 < .014) & (e > w * 1.1); im[dots] = red; im[:, int(W * .93):] = red
        return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
    out = [primitive(G, sc(s), q, q, uv, bw, G.material('sari', G.image(tex('skirt')), .7, double=True))]
    # pallu: a wide band wound from the right hip, across the front, over the left shoulder and down the back
    sh = p['_sh']; tor = blouse; N, M = 60, 14
    trunk = v[F[F[:, 5] == 0][:, 1:5].ravel()]; tw = FULLW[F[F[:, 5] == 0][:, 1:5].ravel()][:, [KEEP.index(b) for b in ('hips', 'spine', 'chest', 'claL', 'claR')]].sum(1) > .6
    cloud = np.concatenate([tor[bpx.bw()[:, [KEEP.index(b) for b in ('hips', 'spine', 'chest', 'claL', 'claR')]].sum(1) > .55], trunk[tw]])
    cw = np.concatenate([bpx.bw()[bpx.bw()[:, [KEEP.index(b) for b in ('hips', 'spine', 'chest', 'claL', 'claR')]].sum(1) > .55], FULLW[F[F[:, 5] == 0][:, 1:5].ravel()][tw]])
    cx, cz = 0, cloud[:, 2].mean(); w = p['_shw']
    # control path (x, y, front +1/back -1), band half-width direction
    path = np.array([[-w * .85, hip + .1, 1], [-w * .5, hip + .8, 1], [w * .05, hip + 2.0, 1], [w * .45, sh - 1.0, 1], [w * .62, sh - .1, .7], [w * .62, sh + .35, 0], [w * .60, sh - .2, -.7], [w * .50, sh - 1.6, -1], [w * .42, hip + .6, -1], [w * .40, hip - 2.2, -1], [w * .38, hip - 3.6, -1]])
    tt = np.linspace(0, len(path) - 1, N); C = np.stack([np.interp(tt, range(len(path)), path[:, i]) for i in range(3)], 1)
    for _ in range(3): C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4
    pts = np.zeros((N, M, 3)); Wt = np.zeros((N, M, len(KEEP)))
    for i in range(N):
        d2 = C[min(i + 1, N - 1), :2] - C[max(i - 1, 0), :2]; f = i / (N - 1); hw = np.interp(f, [0, .15, .4, .55, .75, 1], [.9, 1.0, .85, .55, .8, .95]) * w * .62
        side = np.array([-d2[1], d2[0]]); ln = np.linalg.norm(side); side = side / ln if ln > 1e-3 else np.array([1., 0]); 
        if abs(C[i, 2]) < .95: side = np.array([-1., 0]) if i > N * .25 else side
        if i > N * .6: side = np.array([1., 0]) if False else np.array([-1., 0])
        for j in range(M):
            a = (j / (M - 1) - .5) * 2; x, y = C[i, :2] + side * a * hw; front = C[i, 2]
            near = np.hypot(cloud[:, 0] - x, (cloud[:, 1] - y) * .8); k = near < .55
            if front > .3: z = cloud[k, 2].max() + .20 if k.any() else cz + .6
            elif front < -.3: z = cloud[k, 2].min() - .22 if k.any() else cz - .9
            else: z = cz + front * .5
            if abs(front) <= .85 and i > N * .3: kk = np.abs(cloud[:, 0] - x) < .3; y = max(y, 0) if not kk.any() else (cloud[kk & (np.abs(cloud[:, 2] - z) < .5), 1].max() + .2 if (kk & (np.abs(cloud[:, 2] - z) < .5)).any() else y)
            pts[i, j] = [x, y, z + np.sin(j * 1.9 + i * .05) * .05]
            nn = np.argsort(((cloud - pts[i, j]) ** 2).sum(1))[:6]; Wt[i, j] = cw[nn].mean(0)
    for _ in range(5):
        P2 = pts.copy(); P2[1:-1, 1:-1] = (pts[:-2, 1:-1] + pts[2:, 1:-1] + pts[1:-1, :-2] + pts[1:-1, 2:] + 2 * pts[1:-1, 1:-1]) / 6; P2[1:-1, 0] = (pts[:-2, 0] + pts[2:, 0] + pts[1:-1, 0]) / 3; P2[1:-1, -1] = (pts[:-2, -1] + pts[2:, -1] + pts[1:-1, -1]) / 3; pts = P2
    g = np.arange(N * M).reshape(N, M); q2 = np.stack([g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:]], -1).reshape(-1, 4)
    uu, vv = np.meshgrid(np.linspace(0, 1, N), np.linspace(0, 1, M), indexing='ij'); W2 = Wt.reshape(-1, len(KEEP)); W2[:, [KEEP.index('armL'), KEEP.index('armR')]] = 0; W2 /= np.maximum(W2.sum(1, keepdims=True), 1e-6)
    out.append(primitive(G, sc(pts.reshape(-1, 3)), q2, q2, np.stack([uu.ravel(), vv.ravel()], 1), W2, G.material('sari', G.image(tex('pallu')), .7, double=True)))
    return out

# ---------- wardrobe ----------
def mix(P, base, *layers):
    out = np.broadcast_to(srgb(base), P['x'].shape + (3,)).copy()
    for m, c in layers: out[m] = srgb(c)
    return out
def jersey(base, stripe, trim=None, kind='chest'):
    trim = trim or stripe
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; lay = []
        if kind == 'chest': lay += [((y > .52) & (y < .66), stripe), ((y > .69) & (y < .715), trim)]
        if kind == 'sash': d = y - .55 - x * .38; lay += [(np.abs(d) < .09, stripe), (np.abs(d - .13) < .015, trim)]
        if kind == 'halves': lay += [(x > 0, stripe)]
        if kind == 'side': lay += [((np.abs(P['nx']) > .8) & (y < .85), stripe)]
        if kind == 'hoops': lay += [(((y * 6) % 1) < .5, stripe)]
        if kind == 'yoke': lay += [(y > .80 - .10 * np.abs(x), stripe), ((y > .765 - .10 * np.abs(x)) & (y < .785 - .10 * np.abs(x)), trim)]
        if kind == 'bolt': z = np.abs(((y * 3) % 1) - .5) * .5; lay += [((np.abs(x + .25 - z * 1.2) < .12) & (P['nz'] > 0), stripe)]
        lay += [((np.abs(x) > 1.62) & (np.abs(x) < 1.72), trim)]
        return mix(P, base, *lay)
    return f
def checks(a, b, c, n=9):
    def f(P):
        u = P['x'] * n / 6 + P['z'] * n / 6; w = P['y'] * n / 6; s = ((u % 1) < .34).astype(float) + ((w % 1) < .34); out = srgb(a) * (1 - s[..., None] / 2) + srgb(b) * s[..., None] / 2
        out[((u % 1) > .62) & ((u % 1) < .68)] = srgb(c); return out
    return f
def track(base, stripe):
    return lambda P: mix(P, base, (np.abs(P['nx']) > .965, stripe))

IND = {'caucasian': .72, 'asian': .10, 'african': .18}; HILL = {'caucasian': .12, 'asian': .88}
EYE = {'*eyes/@-eye-size-big': .7}
def E(**k): return {**EYE, **{a.replace('__', '/').replace('_', '-'): b for a, b in k.items()}}
PEOPLE = {
 'bablu':  dict(g=0, age=11, weight=.45, height=0, race=IND, tone=.42, head=1.10, hair='short02', haircol='#1c1412', clothes=['male_casualsuit04', 'shoes06'], top=jersey('#f2b01e', '#d2322d', '#ffffff', 'hoops'), bottom=track('#27406b', '#f2f2f2'), extra={**EYE, 'head/head-round': .7, '*cheek/@-cheek-volume-inflate': .6}),
 'ghosh':  dict(g=0, age=68, weight=.35, muscle=-.4, height=-.2, race=IND, tone=.38, head=1.08, hair='short04', haircol='#b9b4ac', clothes=['male_casualsuit06', 'shoes01'], top='#f1ede2', bottom='#6b6250', glasses=1, moustache='#cfcac0', extra={**EYE, 'stomach/stomach-tone-decr': .6, '*eyes/@-eye-size-big': .5}),
 'dida':   dict(g=1, age=66, weight=.25, muscle=-.3, height=-.35, race=IND, tone=.34, head=1.10, hair='ponytail01', haircol='#d5d1ca', clothes=['female_casualsuit02', 'shoes05'], top='#a5161f', bottom='#efe6d2', sari=1, bindi=1, shoe='#e9e4da', extra={**EYE, 'mouth/mouth-angles-up': .3}),
 'riju':   dict(g=0, age=17, weight=-.35, height=.1, race=IND, tone=.52, head=1.10, hair='short01', haircol='#17100f', clothes=['male_casualsuit04', 'shoes05'], top=jersey('#1b1d2a', '#19c2b4', '#ff5fa2', 'bolt'), jeans=(.55, .6, .75), extra={**EYE, 'head/head-invertedtriangular': .3}),
 'montu':  dict(g=0, age=41, weight=.75, muscle=.5, height=-.05, race=IND, tone=.62, head=1.06, hair='short04', haircol='#15100e', clothes=['male_worksuit01', 'shoes02'], top='orig', moustache='#17110f', stubble=.35, extra={**EYE, 'head/head-square': .5}),
 'tina':   dict(g=1, age=18, weight=-.2, height=0, race=IND, tone=.40, head=1.10, hand='L', hair='ponytail01', haircol='#22140f', clothes=['female_casualsuit01', 'shoes05'], top=jersey('#7a3bd1', '#ffd23f', '#ffffff', 'sash'), bottom=track('#1d1a2b', '#ffd23f'), extra=dict(EYE)),
 'tamang': dict(g=0, age=52, weight=.3, height=-.25, race=HILL, tone=.30, head=1.08, hair='short04', haircol='#2a2523', clothes=['male_casualsuit05', 'shoes03'], top='#1e2f4d', bottom='#1b2230', moustache='#241d1a', extra=dict(EYE)),
 'pema':   dict(g=1, age=16, weight=-.1, height=-.1, race=HILL, tone=.20, head=1.12, hair='Braid01', haircol='#120c0c', clothes=['male_casualsuit02', 'shoes06'], top=jersey('#c8324a', '#f4e9d8', '#1d3f72', 'yoke'), bottom=track('#26324a', '#c8324a'), blush='#c23b35', extra={**EYE, '*cheek/@-cheek-volume-inflate': .4}),
 'norbu':  dict(g=0, age=34, weight=.1, muscle=.7, height=.1, race=HILL, tone=.38, head=1.06, hair='short02', haircol='#171110', clothes=['male_casualsuit06', 'shoes02'], top=jersey('#1f7a5a', '#f3c13a', '#ffffff', 'side'), bottom=track('#15241f', '#f3c13a'), stubble=.3, extra=dict(EYE)),
 'anvi':   dict(g=1, age=21, weight=-.3, muscle=.3, height=.18, race=IND, tone=.30, head=1.08, hair='long01', haircol='#1b0f0e', clothes=['female_casualsuit01', 'shoes05'], top=jersey('#f4f5f7', '#e11d48', '#111827', 'chest'), bottom=track('#111827', '#e11d48'), extra={**EYE, '*cheek/@-cheek-bones-out': .4}),
 'vihaan': dict(g=0, age=22, weight=-.1, muscle=.4, height=.12, race=IND, tone=.36, head=1.07, hair='short02', haircol='#1a1110', clothes=['male_casualsuit04', 'shoes05'], top=jersey('#0d0f14', '#d8b25a', '#d8b25a', 'sash'), bottom=track('#0d0f14', '#d8b25a'), extra={**EYE, 'chin/chin-prominent-more': .3}),
 'mishti': dict(g=1, age=14, weight=-.15, height=-.1, race=IND, tone=.46, head=1.12, hair='ponytail01', haircol='#1b110e', clothes=['female_casualsuit01', 'shoes06'], top=jersey('#12a594', '#ffcf3f', '#ffffff', 'chest'), bottom=track('#143642', '#ffcf3f'), extra={**EYE, 'mouth/mouth-angles-up': .3}),
}
if __name__ == '__main__':
    for n in (A.names or PEOPLE): build(n, PEOPLE[n])
