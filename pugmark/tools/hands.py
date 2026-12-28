"""Ira's right arm and hand, with every finger joint, a rolled shirt sleeve, a bandage, a red thread and a watch.
  python hands.py /path/to/makehuman-data/package        (npm package makehuman-data@0.0.2, CC0 body)
The arm is turned so that the wrist is the origin, the fingers point to -z, the back of the hand is up and the thumb is on the left.
js/hands.js mirrors it for the left arm. Writes models/arm.bin and img/arm.webp, img/arm-n.webp."""
import sys, os, json, numpy as np, bpy
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
here = os.path.dirname(os.path.abspath(__file__)); data = sys.argv[1]; root = os.path.dirname(here)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]; sys.argv = ['humans.py', '--data', data, '--out', '/tmp']; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
F, UV, BN, SI, SW, jpos = (H[k] for k in ('F', 'UV', 'BN', 'SI', 'SW', 'jpos'))
p = dict(g=.62, age=24, weight=-.15, muscle=.15, height=0, race={'caucasian': .45, 'asian': .15, 'african': .40}, tone=.50); v = H['shape'](p); J_ = lambda n, e='head': jpos(v, f'{n}.R____{e}')
along = J_('finger3-1') - J_('wrist'); L = np.linalg.norm(along); along /= L; kn = J_('finger5-1') - J_('finger2-1'); kn -= along * (kn @ along); kn /= np.linalg.norm(kn); dor = np.cross(kn, along)  # sign fixed below
body = F[F[:, 5] == 0]; N0 = H['vnormals'](v, body[:, 1:5])
def isb(*pre): return np.array([any(H['clean'](n) == q + '.R' or H['clean'](n).startswith(q) and H['clean'](n).endswith('.R') for q in pre) for n in BN])
def weight(mask): return (SW * mask[SI]).sum(1)
# the back of the hand is where the thumb is NOT when the thumb's pad faces the palm: use the elbow's hinge instead
w1 = weight(isb('finger3-1')); 
Z = -along; tip = J_('finger3-3', 'tail') - J_('finger3-1'); curl = tip - along * (tip @ along); Y = -curl / np.linalg.norm(curl); Y -= Z * (Y @ Z); Y /= np.linalg.norm(Y); X = np.cross(Y, Z); R = np.stack([X, Y, Z]); o = J_('wrist'); th = R @ (J_('finger1-3') - o); print('thumb side (should be negative x)', th * .1, 'det', np.linalg.det(R))
P = (v - o) @ R.T * .1; tj = lambda q: ((q - o) @ R.T * .1)
bones = ['ua', 'fa', 'fb', 'ha'] + [f'f{i}{k}' for i in range(1, 6) for k in (1, 2, 3)]; parents = [-1, 0, 1, 2] + [3 if k == 1 else 3 + (i - 1) * 3 + k - 1 for i in range(1, 6) for k in (1, 2, 3)]
heads = [J_('upperarm01'), J_('lowerarm01'), J_('lowerarm02'), J_('wrist')] + [J_(f'finger{i}-{k}') for i in range(1, 6) for k in (1, 2, 3)]; JJ = np.array([tj(q) for q in heads]); tails = np.array([tj(J_(f'finger{i}-3', 'tail')) for i in range(1, 6)])
masks = [isb('upperarm', 'shoulder', 'clavicle'), isb('lowerarm01'), isb('lowerarm02'), isb('wrist', 'metacarpal')] + [isb(f'finger{i}-{k}') for i in range(1, 6) for k in (1, 2, 3)]; W = np.stack([weight(m) for m in masks], 1)
arm = W.sum(1); f = body[(arm[body[:, 1:5]] > .55).all(1)]; print('quads', len(f), 'joints', dict(zip(bones, JJ.round(3).tolist())))
# ---- smooth it: two rounds of Catmull-Clark
bpy.ops.wm.read_factory_settings(use_empty=True); used, inv = np.unique(f[:, 1:5], return_inverse=True); q = inv.reshape(-1, 4); me = bpy.data.meshes.new('a'); me.from_pydata(P[used].tolist(), [], q.tolist()); ul = me.uv_layers.new(name='u'); ul.data.foreach_set('uv', UV[f[:, 6:10]].astype('f4').ravel()); ob = bpy.data.objects.new('a', me); bpy.context.collection.objects.link(ob)
for b in range(len(bones)):
    g = ob.vertex_groups.new(name=str(b))
    for i in np.nonzero(W[used, b] > .001)[0]: g.add([int(i)], float(W[used[i], b]), 'REPLACE')
s = ob.modifiers.new('s', 'SUBSURF'); s.levels = 2; dg = bpy.context.evaluated_depsgraph_get(); M = ob.evaluated_get(dg).to_mesh(preserve_all_data_layers=True, depsgraph=dg)
V = np.array([x.co[:] for x in M.vertices]); N = np.array([x.normal[:] for x in M.vertices]); WW = np.zeros((len(V), len(bones)))
for i, x in enumerate(M.vertices):
    for g in x.groups: WW[i, g.group] = g.weight
WW /= np.maximum(WW.sum(1, keepdims=True), 1e-6); M.calc_loop_triangles(); T = np.array([t.vertices[:] for t in M.loop_triangles]); TL = np.array([t.loops[:] for t in M.loop_triangles]); U = np.array([d.uv[:] for d in M.uv_layers[0].data])
fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); print('winding', ((fn * N[T[:, 0]]).sum(1) > 0).mean())
def split(t, tl, V, N, W):  # one vertex per place and uv
    k = np.c_[t.ravel(), np.round(U[tl.ravel()] * 65535).astype(int)]; u, i = np.unique(k, axis=0, return_inverse=True); return dict(v=V[u[:, 0]], n=N[u[:, 0]], uv=u[:, 1:] / 65535, w=W[u[:, 0]], f=i.reshape(-1, 3))
# how far along the arm: 0 at the wrist, 1 at the elbow, beyond that the upper arm
el = JJ[1]; Lf = np.linalg.norm(el); ax = el / Lf; t = np.where(WW[:, 0] > .5, 1.02 + np.linalg.norm(V - el, axis=1) / Lf, V @ ax / Lf); CUFF = .60; tt = t[T].mean(1)
skin = split(T[tt < CUFF + .12], TL[tt < CUFF + .12], V, N, WW)
# ---- the skin picture: only the part of the map the arm uses
S = 4096; tex = np.asarray(H['skin_tex'](p, v, S)); nv = len(skin['v']); e = skin['f'][:, [0, 1, 1, 2]].reshape(-1, 2); comp = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (nv, nv)), directed=False)[1]; im = np.zeros((1024, 1024, 3)); isl = []
# the hand gets most of the picture, the forearm a corner of it
for c in np.unique(comp):
    k = comp == c; a, b = skin['uv'][k].min(0) - .003, skin['uv'][k].max(0) + .003; hand = skin['v'][k][:, 2].min() < -.1; x0, y0, w_, h_ = (0, 0, 800, 1024) if hand else (806, 0, 218, 300)
    cr = Image.fromarray(tex[int((1 - b[1]) * S):int((1 - a[1]) * S), int(a[0] * S):int(b[0] * S)]).resize((w_, h_), Image.LANCZOS); im[y0:y0 + h_, x0:x0 + w_] = np.asarray(cr); q = (skin['uv'][k] - a) / (b - a); skin['uv'][k] = np.c_[(x0 + q[:, 0] * w_) / 1024, 1 - (y0 + (1 - q[:, 1]) * h_) / 1024]
Pq, m = H['raster'](skin['uv'][skin['f']][:, [0, 1, 2, 2]], np.concatenate([skin['v'], skin['n']], 1)[skin['f']][:, [0, 1, 2, 2]], 1024); pos, nr = Pq[..., :3], Pq[..., 3:]; g = lambda q, r: gaussian_filter(np.asarray(q, float), r)
lum = im.mean(2); gr = im.mean(2, keepdims=True); im = (gr + (im - gr) * .78) * np.array([.97, 1.0, 1.02]); im = im * (1 + .10 * np.clip((g(lum, 14) - lum) / 18, -1, 1))[..., None]; palm = np.clip(-nr[..., 1] * 1.6, 0, 1) * (pos[..., 2] < .02) * m; pg = g(palm, 6)[..., None]; im = im * (1 - pg * .5) + np.array([176, 122, 94.]) * (im / im[m].mean(0)).clip(.7, 1.25) * pg * .5
im = np.where(m[..., None], im, 0); rng = np.random.default_rng(2); no = lambda r, k=1024: (lambda q: (q - q.mean()) / q.std())(g(rng.normal(0, 1, (k, k)), r)); n1, n3, n9 = no(.8), no(3), no(9); hgt = n1 * .35 + no(1.6) * .5
# creases over the knuckles, one deep line under each joint, tendons, and nails
for i in range(5):
    js = [JJ[4 + i * 3 + k] for k in range(3)] + [tails[i]]
    for k in range(3):
        d = js[k + 1] - js[k]; ln = np.linalg.norm(d); d = d / ln; r = pos - js[k]; al = r @ d; pr = np.linalg.norm(r - al[..., None] * d, axis=2); up = np.array([0, 1, 0]) - d * d[1]; up = up / np.linalg.norm(up) if i else np.array([-.55, .83, 0.]); up = up - d * (up @ d); up /= np.linalg.norm(up); u = nr @ up; near = (pr < .0135) * (np.abs(al) < .012) * m
        if k or i == 0:
            wv = .5 + .5 * np.sin((al + n9 * .0006 + pr * u * .05) / .0021 * 6.283); kn_ = near * np.clip(u * 1.6 - .25, 0, 1) * np.exp(-(al / .0058) ** 2); hgt -= kn_ * wv ** 3 * 7; im *= 1 - (kn_ * (.08 + .13 * wv ** 3))[..., None] * np.array([.8, 1, 1.05])
            cr = near * np.clip(-u * 1.8, 0, 1) * np.exp(-((al + n9 * .0004) / .0011) ** 2); hgt -= cr * 14; im *= 1 - (cr * .20)[..., None] * np.array([.7, 1, 1.1])
        elif i: kk = np.exp(-((al - .004) / .009) ** 2) * (pr < .017) * np.clip(u, 0, 1) * m; im *= 1 - (kk * .16)[..., None] * np.array([.65, 1, 1.05])
        if k == 2:
            sd = np.cross(d, up); la = r @ sd; e_ = ln - al; w_ = .0056 if i else .0072; l_ = .0118 if i else .0145; q = np.hypot(np.maximum(np.abs(la) / w_, 0), np.maximum(e_ - l_ * .55, 0) / (l_ * .55)); nail = np.clip((1.02 - q) * 9, 0, 1) * (u > .25) * (e_ > .0004) * (e_ < l_ * 1.2) * m; rim = np.clip(1 - np.abs(q - 1.03) * 9, 0, 1) * (u > .2) * (e_ > .001) * (e_ < l_ * 1.3) * m; free = nail * np.clip((.0022 - e_) / .0009, 0, 1); lun = nail * np.clip((e_ - l_ * .82) / .0015, 0, 1)
            im = im * (1 - nail * .85)[..., None] + np.array([206, 150, 130.]) * (nail * .85)[..., None]; im = im * (1 - np.maximum(free * .75, lun * .3))[..., None] + np.array([232, 214, 196.]) * np.maximum(free * .75, lun * .3)[..., None]; im *= 1 - (rim * .34)[..., None]; hgt = hgt * (1 - nail) - rim * 10
bk = np.clip(nr[..., 1] * 1.5 - .3, 0, 1) * m * (pos[..., 2] < .0) * (pos[..., 2] > -.095)
for i in (1, 2, 3, 4): a_, b_ = JJ[3] + [0, .02, 0], JJ[4 + i * 3]; d = b_ - a_; q = np.clip(((pos - a_) @ d) / (d @ d), 0, 1); dx = pos[..., 0] - (a_[0] + d[0] * q); hgt += bk * np.exp(-(dx / .0026) ** 2) * q * 26; im *= 1 + (bk * np.exp(-(dx / .0026) ** 2) * q * .05)[..., None]
vn = np.abs(no(26)); vk = bk * np.exp(-(vn / .09) ** 2); im = im * (1 - (vk * .05)[..., None] * np.array([1.2, .7, .55])); hgt += g(vk, 3) * 8
pl = np.clip(-nr[..., 1] * 1.6, 0, 1) * m * (pos[..., 2] > -.10) * (pos[..., 2] < -.012)
for z0, k0, c0 in ((-.082, .35, .0), (-.066, -.25, 2.5), (-.050, -1.1, 5)): ln_ = pos[..., 2] - (z0 + k0 * pos[..., 0] + c0 * pos[..., 0] ** 2 * 3); q = pl * np.exp(-(ln_ / .0009) ** 2); hgt -= q * 9; im *= 1 - (q * .15)[..., None] * np.array([.7, 1, 1.1])
im *= (1 + .022 * n1 + .016 * n3 + .018 * n9)[..., None]
mk = m.copy(); out = im.copy()
for _ in range(14):
    w = mk.astype(float); acc = np.zeros_like(out); c = np.zeros_like(w)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): r = np.roll(w, (dy, dx), (0, 1)); acc += np.roll(out, (dy, dx), (0, 1)) * r[..., None]; c += r
    n = ~mk & (c > 0); out[n] = acc[n] / c[n][:, None]; mk |= n
Image.fromarray(out.clip(0, 255).astype('u1')).save(root + '/img/arm.webp', quality=88)
h = g(np.where(m, hgt, 0), .7); gx = np.gradient(h, axis=1); gy = np.gradient(h, axis=0); nn = np.dstack([-gx * .14, gy * .14, np.ones_like(h)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True); Image.fromarray(((nn * .5 + .5) * 255).astype('u1')).save(root + '/img/arm-n.webp', quality=86)
# ---- cloth: the sleeve is the arm pushed outwards, with folds; rolled up below the elbow
an = np.arctan2(V[:, 0] - (V @ ax)[:, None][:, 0] * ax[0], V[:, 1] - (V @ ax) * ax[1]); PI = np.pi
def shell(lo, hi, off, kind):
    k = (t[T].max(1) > lo) & (t[T].min(1) < hi); Vv = V + N * off[:, None]; q = np.clip(lo - t, 0, None) - np.clip(t - hi, 0, None); Vv = Vv + ax * (q * Lf)[:, None]  # a clean edge instead of a torn one
    d = split(T[k], TL[k], Vv, N, WW); d['kind'] = kind; return d
fold = .0030 * np.sin(t * 34 + 1.6 * np.sin(an * 2) + an) + .0022 * np.sin(t * 61 - an * 3 + 2) + .0016 * np.sin(an * 5 + t * 15); roll = .0065 * np.exp(-((t - CUFF - .055) / .045) ** 4)
sleeve = shell(CUFF, 9, .0075 + fold * np.clip((t - CUFF) * 6 - .4, 0, 1) + roll + .005 * np.clip(t - .8, 0, .4), 'cloth'); band = shell(.16, .47, .0022 + .0007 * np.sin(t * 95 + an), 'band')
def ncalc(d):
    k = np.round(d['v'], 6); u, i = np.unique(k, axis=0, return_inverse=True); i = i.ravel(); n = np.zeros((len(u), 3)); t_ = d['f']; fnn = np.cross(d['v'][t_[:, 1]] - d['v'][t_[:, 0]], d['v'][t_[:, 2]] - d['v'][t_[:, 0]])
    for c in range(3): np.add.at(n, i[t_[:, c]], fnn)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); d['n'] = n[i]
for d in (sleeve, band): ncalc(d); tv = d['v'] @ ax / Lf; av = np.arctan2(d['v'][:, 0], d['v'][:, 1]); d['uv'] = np.c_[(av / (2 * PI) + .5), np.clip(tv / 2, 0, 1)]
# ---- rings round the wrist: radius of the skin in every direction
VS = V[(t > .02) & (t < .16)]
def ring(z, a):
    c = V[np.abs(V[:, 2] - z) < .006].mean(0); d = np.array([np.sin(a), np.cos(a), 0]); q = V[np.abs(V[:, 2] - z) < .008] - c; r = np.linalg.norm(q[:, :2], axis=1); g_ = (q[:, :2] @ d[:2]) / np.maximum(r, 1e-6); return c, d, r[g_ > .96].max() if (g_ > .96).any() else r.max()
def torus(z, prof, wob=0, n=64):
    vs, fs = [], []; m_ = len(prof); rs = np.array([ring(z, i / n * 2 * PI)[2] for i in range(n)]); rs = (np.roll(rs, 1) + rs * 2 + np.roll(rs, -1)) / 4; c = ring(z, 0)[0]
    for i in range(n):
        a = i / n * 2 * PI; d = np.array([np.sin(a), np.cos(a), 0]); 
        for x, y in prof: vs.append(np.array([c[0], c[1], z]) + d * (rs[i] + y) + np.array([0, 0, x + wob * np.sin(a * 3 + z * 900)]))
    for i in range(n):
        for j in range(m_): A, B, C, D = i * m_ + j, i * m_ + (j + 1) % m_, (i + 1) % n * m_ + j, (i + 1) % n * m_ + (j + 1) % m_; fs += [(A, C, B), (B, C, D)]
    return np.array(vs), np.array(fs)
def rigid(parts, cols):
    v_, f_, c_ = [], [], []; k = 0
    for (a_, b_), c in zip(parts, cols): v_.append(a_); f_.append(b_ + k); c_.append(np.tile(c, (len(a_), 1))); k += len(a_)
    d = dict(v=np.concatenate(v_), f=np.concatenate(f_), col=np.concatenate(c_) / 255.); w = np.zeros((len(d['v']), len(bones))); w[:, 2] = .75; w[:, 3] = .25; d['w'] = w; ncalc(d); fc = np.cross(d['v'][d['f'][:, 1]] - d['v'][d['f'][:, 0]], d['v'][d['f'][:, 2]] - d['v'][d['f'][:, 0]]); return d
circ = lambda r, y, n=8: [(np.cos(i / n * 2 * PI) * r, y + np.sin(i / n * 2 * PI) * r) for i in range(n)]
thread = rigid([torus(.030 + i * .0026, circ(.0014, .0010), .0007) for i in range(4)], [(178, 22, 20), (214, 150, 28), (178, 22, 20), (160, 14, 20)])
strap = torus(.036, [(-.0085, .0006), (-.0085, .0026), (.0085, .0026), (.0085, .0006)]); c, d, r = ring(.036, 0); y = c[1] + r
def disc(R0, prof, n=48):
    vs, fs = [], []
    for i in range(n):
        a = i / n * 2 * PI
        for r_, h_ in prof: vs.append([c[0] + np.sin(a) * r_, y + h_, .036 + np.cos(a) * r_])
    k = len(prof)
    for i in range(n):
        for j in range(k - 1): A, B, C, D = i * k + j, i * k + j + 1, (i + 1) % n * k + j, (i + 1) % n * k + j + 1; fs += [(A, C, B), (B, C, D)]
    return np.array(vs), np.array(fs)
hand_ = lambda a0, l, w_: (np.array([[c[0] + np.sin(a0) * q * l + np.cos(a0) * s_ * w_, y + .00745, .036 - np.cos(a0) * q * l + np.sin(a0) * s_ * w_] for q, s_ in ((0, -1), (0, 1), (1, 1), (1, -1))]), np.array([(0, 1, 2), (0, 2, 3)]))
watch = rigid([strap, disc(0, [(.0165, 0), (.0170, .004), (.0165, .0072), (.0145, .0080), (.0140, .0070)]), disc(0, [(.0140, .0070), (0, .0070)]), hand_(-1.0, .0075, .0007), hand_(1.05, .0112, .0005)], [(52, 30, 17), (196, 192, 184), (236, 230, 212), (20, 20, 22), (20, 20, 22)])
# ---- pack
def fixw(d):
    fc = np.cross(d['v'][d['f'][:, 1]] - d['v'][d['f'][:, 0]], d['v'][d['f'][:, 2]] - d['v'][d['f'][:, 0]]); return d
parts = dict(skin=skin, sleeve=sleeve, band=band, thread=thread, watch=watch); blob = b''; hd = dict(bones=bones, parents=parents, J=np.round(JJ, 4).tolist(), tips=np.round(tails, 4).tolist(), names=list(parts), lods=[])
def put(a_):
    global blob
    blob += b'\0' * (-len(blob) % 4); k = len(blob); blob += a_.tobytes(); return k
for n_, d in parts.items():
    v_ = d['v']; lo = v_.min(0); sc = np.ptp(v_, 0).max() / 65535; q = np.round((v_ - lo) / sc).astype(np.uint16); e = dict(n=len(v_), lo=lo.tolist(), sc=float(sc), p=put(np.c_[q, np.zeros(len(q), np.uint16)].astype(np.uint16)), nr=put(np.c_[np.round(d['n'] * 127), np.zeros(len(q))].astype(np.int8)))
    if 'uv' in d: e['uv'] = put(np.round(np.clip(d['uv'], 0, 1) * 65535).astype(np.uint16))
    if 'col' in d: e['c'] = put(np.c_[np.round(d['col'] * 255), np.full(len(v_), 255)].astype(np.uint8))
    i = np.argsort(-d['w'], 1)[:, :4]; x = np.take_along_axis(d['w'], i, 1); x /= x.sum(1, keepdims=True); y_ = np.round(x * 255).astype(int); y_[:, 0] += 255 - y_.sum(1); e['j'] = put(i.astype(np.uint8)); e['w'] = put(y_.astype(np.uint8)); e['i'] = put(d['f'].astype(np.uint16 if len(v_) < 65536 else np.uint32).ravel()); e['ni'] = int(d['f'].size); e['big'] = int(len(v_) >= 65536); hd['lods'].append(e); print(n_, len(v_), len(d['f']))
s = json.dumps(hd, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); open(root + '/models/arm.bin', 'wb').write(np.uint32(len(s)).tobytes() + s + blob); print(os.path.getsize(root + '/models/arm.bin') // 1024, 'KB')
