"""The tourists of the lifeguard missions: four people in rash guards and shorts, wet hair, each with a life vest that the
game can show or hide. MakeHuman (CC0) bodies through Smash Adda's builder; the movement is worked out in js/people.js.
  python tourists.py /path/to/makehuman-data/package out_dir [name ...]
File: u32 header length, JSON header (joints, sizes per level of detail), then for each level: positions u16x3, uv u16x2,
bones u8x4, weights u8x4, normals i8x3, part u8 (0 body, 1 hair strands, 2 vest), indices u16.
Texture alpha says what may be coloured: 255 as painted, about 170 top, about 85 shorts."""
import sys, os, json, struct, numpy as np, bpy
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]; sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
T, F, UV, KEEP, JP, jpos, FULLW, Proxy, raster, srgb = (H[k] for k in ('T', 'F', 'UV', 'KEEP', 'JP', 'jpos', 'FULLW', 'Proxy', 'raster', 'srgb')); BI = KEEP.index; NB = len(KEEP)
IND = {'caucasian': .45, 'asian': .15, 'african': .40}; EUR = {'caucasian': 1.}; EAS = {'asian': .9, 'caucasian': .1}
U = 'expression/units/caucasian/'; CALL = {U + 'mouth-open': .30, U + 'eyebrows-left-up': .5, U + 'eyebrows-right-up': .5}
PEOPLE = {
 'asha': dict(g=1, age=24, weight=-.05, muscle=.2, height=.0, race=IND, tone=.58, hair='#15100e', long=.30, extra=CALL),
 'dev': dict(g=0, age=31, weight=.25, muscle=.15, height=.05, race=IND, tone=.62, hair='#120e0c', long=0, stubble=.30, extra=CALL),
 'emma': dict(g=1, age=47, weight=.40, muscle=.0, height=-.05, race=EUR, tone=.10, hair='#6b3f22', long=.12, extra=CALL),
 'leo': dict(g=0, age=52, weight=.45, muscle=.0, height=.12, race=EUR, tone=.14, hair='#8b8780', long=0, stubble=.18, extra=CALL),
}
cl = lambda x, a=0., b=1.: np.clip(x, a, b)
def ss(a, b, x): t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t)
def fields(v, J, g):
    """signed fields per vertex (positive = inside, about in metres): top, shorts, hair, vest"""
    W = FULLW; w = lambda *b: W[:, [BI(x) for x in b]].sum(1); y = v[:, 1]
    top = np.minimum(y - (J['hips'][1] + .015), .5); neck = np.linalg.norm((v - (J['neck'] + [0, .012, .012])) * [1, 1.15, 1], axis=1) - .088; top = np.minimum(top, neck); top = np.where(w('neck', 'head', 'eyeL', 'eyeR') > .75, -.05, top)
    sh = np.minimum(J['hips'][1] + .045 - y, .5)
    for s in 'LR':
        a, b = J['arm' + s], J['fore' + s]; L = np.linalg.norm(b - a); t = (v - a) @ (b - a) / L; m = w('arm' + s, 'fore' + s, 'hand' + s) > .5; top = np.where(m, np.minimum(np.maximum(top, .02), L * .56 - t), top)
        a, b = J['thigh' + s], J['shin' + s]; L = np.linalg.norm(b - a); t = (v - a) @ (b - a) / L; m = w('thigh' + s, 'shin' + s, 'foot' + s) > .5; sh = np.where(m, np.minimum(sh, L * (.66 if g < .5 else .42) - t), sh)
    sh = np.where(w('armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'claL', 'claR') > .3, -.05, sh)
    eL, eR = J['eyeL'], J['eyeR']; s = eL[0] - eR[0]; X = np.abs(v[:, 0]) / s; Y = (y - eL[1]) / s; Z = (v[:, 2] - eL[2]) / s
    line = np.interp(Z, [-3.2, -2.3, -1.75, -1.45, -1.05, -.72, -.45, -.1, .4], [-1.35, -1.3, -.75, .35, .30 if g > .5 else -.35, .45, .85, 1.02, 1.06]); hair = np.where(w('head', 'neck') > .5, (Y - line) * s, -.05)
    ear = (X > 1.08) & (Y < .42) & (Y > -1.1) & (Z < -.95) & (Z > -2.1); hair = np.where(ear, -.02, hair)
    arm = w('armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'); sx = abs(J['armL'][0]); vest = np.minimum.reduce([y - (J['spine'][1] - .035), J['armL'][1] + .045 - y - 1.1 * np.maximum(0, np.abs(v[:, 0]) - sx * .55), (.38 - arm) * .3, neck - .028, sx * 1.02 - np.abs(v[:, 0])]); return top, sh, hair, vest
def smooth(V, Q, n):
    e = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); c = np.bincount(e[:, 0], minlength=len(V)); 
    for _ in range(n):
        s = np.zeros_like(V); np.add.at(s, e[:, 0], V[e[:, 1]]); V = np.where(c[:, None] > 0, V * .4 + .6 * s / np.maximum(c, 1)[:, None], V)
    return V
def paint(p, v, J, fl, size=1024):
    p = {**p}; vv = v / .1; body = F[F[:, 5] == 0]; base = np.asarray(H['skin_tex'](p, p['_raw'], size), float); top, sh, hair, _ = fl
    vals = np.concatenate([v, top[:, None], sh[:, None], hair[:, None], H['vnormals'](v, body[:, 1:5])], 1)[body[:, 1:5]]; im, m = raster(UV[body[:, 6:10]], vals, size); P, top, sh, hair, N = im[..., :3], im[..., 3], im[..., 4], im[..., 5], im[..., 6:]
    rng = np.random.default_rng(5); no = lambda r: (lambda a: (a - a.mean()) / a.std())(np.asarray(Image.fromarray((rng.random((size, size)) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r)), float)); a1, a2 = no(1.2), no(9)
    eL, eR = J['eyeL'], J['eyeR']; s = eL[0] - eR[0]; X = P[..., 0] / s; Y = (P[..., 1] - eL[1]) / s; Z = (P[..., 2] - eL[2]) / s; rgb = base.copy(); hc = srgb(p['hair'])
    # eyebrows, a dark lash line, lips a little redder
    bx = np.abs(X) - .52; by = Y - (.40 + .07 * np.cos(bx * 3.2) - .06 * np.maximum(bx, 0)); k = cl(1.5 - np.abs(by) / (.050 + .02 * (bx < 0))) * cl((.40 - np.abs(bx)) * 9) * (Z > -.55) * m; k = k * (.72 + .22 * np.sin((X * 40 + Y * 55))); rgb = rgb * (1 - k[..., None] * .85) + hc * .8 * k[..., None] * .85
    # hair: wet, in strands from the crown
    an = np.arctan2(P[..., 0], P[..., 2] - J['head'][2] + .01); st = .5 + .5 * np.sin(an * 60 + a2 * 2.6 + a1 * .5 + Y * 2.2); h = cl(hair / .006 + .45 * a1 * .5 + .5) * m; hr = hc * (.72 + .42 * st[..., None] ** 2) * (1 + .10 * a1[..., None]); rgb = rgb * (1 - h[..., None]) + hr * h[..., None]
    al = np.full((size, size), 255.); f = 1 + .022 * a1
    fold = 1 + .10 * np.sin(P[..., 1] * 95 + a2 * .8 + np.abs(P[..., 0]) * 60) * ss(.10, .0, np.abs(P[..., 1] - J['hips'][1] - .08)) + .05 * np.sin(P[..., 0] * 50 + P[..., 1] * 22)
    t = top > 0; seam = np.exp(-((top - .010) / .0035) ** 2) * .35 + np.exp(-((top - .001) / .003) ** 2) * .5; c = (215 * f * fold * (1 - seam)); panel = (np.abs(P[..., 0]) > .115) & (P[..., 1] < J['armL'][1] - .03); c = np.where(panel, c * .55, c); rgb[t] = np.repeat(c[t][:, None], 3, 1); al[t] = 170
    b = (sh > 0) & ~(top > .012); seam = np.exp(-((sh - .012) / .004) ** 2) * .35 + np.exp(-((sh - .001) / .003) ** 2) * .5; fl2 = 1 + .12 * np.sin(P[..., 0] * 70 + P[..., 2] * 45 + a2 * .8); c = 205 * f * fl2 * (1 - seam); c = np.where(np.abs(np.abs(P[..., 0]) - .16 - (J['hips'][1] - P[..., 1]) * .12) < .009, 250, c); rgb[b] = np.repeat(c[b][:, None], 3, 1); al[b] = 85
    # contact shade where cloth meets skin
    for q in (top, sh): rgb *= (1 - .35 * np.exp(-((q + .006) / .008) ** 2) * (q < 0) * m)[..., None]
    # bleed past the seams of the map
    o = np.dstack([cl(rgb, 0, 255), al]); mk = m.copy()
    for _ in range(10):
        acc = np.zeros_like(o); cn = np.zeros((size, size)); w = mk.astype(float)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)): r = np.roll(w, (dy, dx), (0, 1)); acc += np.roll(o, (dy, dx), (0, 1)) * r[..., None]; cn += r
        n = ~mk & (cn > 0); 
        o[n] = acc[n] / cn[n][:, None]; best = o[..., 3]; o[n, 3] = np.array([85, 170, 255])[np.abs(best[n][:, None] - [85, 170, 255]).argmin(1)]; mk |= n
    return Image.fromarray(o.astype('u1'), 'RGBA')
def dec(v, w, f, uv, n, solid=0, dense=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], f.tolist()); u = me.uv_layers.new(name='u'); u.data.foreach_set('uv', uv.reshape(-1, 2).astype('f4').ravel()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    for b in range(NB):
        g = o.vertex_groups.new(name=str(b))
        for i in np.nonzero(w[:, b] > .01)[0]: g.add([int(i)], float(w[i, b]), 'REPLACE')
    if solid: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = solid; s.offset = 1; s.use_rim = True
    nt = sum(len(q) - 2 for q in f) * (2.1 if solid else 1); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / nt); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get()
    if dense is not None:
        g = o.vertex_groups.new(name='keep')
        for i, k in enumerate(dense): g.add([i], float(k), 'REPLACE')
        m.vertex_group = 'keep'; m.invert_vertex_group = True; m.vertex_group_factor = 1.2
    dg.update(); e = o.evaluated_get(dg); M = e.to_mesh(); M.calc_loop_triangles(); V = np.array([x.co[:] for x in M.vertices]); W = np.zeros((len(V), NB))
    for i, x in enumerate(M.vertices):
        for g in x.groups:
            if g.group < NB: W[i, g.group] = g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6); Fc = np.array([t.vertices[:] for t in M.loop_triangles]); L = np.array([t.loops[:] for t in M.loop_triangles]); Uc = np.array([d.uv[:] for d in M.uv_layers[0].data])[L]; N = np.array([x.normal[:] for x in M.vertices]); e.to_mesh_clear(); return V, W, Fc, Uc, N
def strands(J, hv, s, L, seed):
    """long wet hair: a few flat ropes down the back"""
    r = np.random.default_rng(seed); V, W, Fc, UVs = [], [], [], []; o = 0; back = hv[:, 2].min(); y0 = J['head'][1] + .055; cx = 0
    for k in range(7):
        a = (k - 3) / 3; x0 = a * .062; n = 7; m = 6; P = []
        for i in range(n): u = i / (n - 1); P.append([x0 * (1 - .15 * u) + .006 * np.sin(u * 5 + k), y0 - .02 * abs(a) - L * (.86 + .14 * r.random()) * u, back + .012 + .045 * abs(a) ** 2 + .035 * np.sin(u * 2.6) * (1 - .4 * abs(a)) - .055 * ss(.25, 1, u)])
        P = np.array(P); rad = np.array([.012, .017, .017, .016, .014, .010, .003])
        for i in range(n):
            for j in range(m): q = j / m * 2 * np.pi; V.append(P[i] + [np.cos(q) * rad[i] * 1.35, 0, np.sin(q) * rad[i] * .8]); u = cl((y0 - P[i][1]) / .30); w = np.zeros(NB); w[BI('head')] = 1 - ss(.15, .6, u); w[BI('neck')] = ss(.15, .6, u) * (1 - ss(.6, 1, u)); w[BI('chest')] = ss(.6, 1, u); W.append(w)
        for i in range(n - 1):
            for j in range(m): a_, b_, c_, d_ = o + i * m + j, o + i * m + (j + 1) % m, o + (i + 1) * m + j, o + (i + 1) * m + (j + 1) % m; Fc += [(a_, b_, c_), (b_, d_, c_)]
        o += n * m
    V = np.array(V); Fc = np.array(Fc); return V, np.array(W), Fc, np.zeros((len(Fc), 3, 2)), None
def nrm(V, Fc):
    n = np.cross(V[Fc[:, 1]] - V[Fc[:, 0]], V[Fc[:, 2]] - V[Fc[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, Fc[:, i], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def make(name, p):
    raw = H['shape'](p); p['_raw'] = raw; body = F[F[:, 5] == 0]; g0 = raw[body[:, 1:5].ravel(), 1].min(); v = (raw - [0, g0, 0]) * .1; J = {b: (jpos(raw, JP[b]) - [0, g0, 0]) * .1 for b in KEEP}; fl = fields(v, J, p['g']); top, sh, hair, vest = fl; Q = body[:, 1:5]; N = H['vnormals'](v, Q); im = paint(p, v, J, fl)
    d = np.zeros(len(v)); d = np.maximum(d, .007 * ss(-.002, .006, top)); leg = ss(.0, .20, J['hips'][1] + .02 - v[:, 1]); d = np.maximum(d, (.008 + (.020 if p['g'] < .5 else .008) * leg) * ss(-.003, .004, sh)); d = np.maximum(d, .010 * ss(-.004, .010, hair)); v2 = v + N * d[:, None]; sm = smooth(v2, Q, 3); k = ss(.0, .02, np.maximum(top, sh))[:, None]; v2 = v2 * (1 - k * .7) + sm * k * .7
    # crop to used vertices
    def sub(quads, pos): u, i = np.unique(quads.ravel(), return_inverse=True); return u, pos[u], i.reshape(quads.shape)
    uq = UV[body[:, 6:10]]; ub, vb, qb = sub(Q, v2); hd = ss(.3, .8, FULLW[ub][:, [BI('head'), BI('eyeL'), BI('eyeR')]].sum(1)) * (v[ub][:, 2] > J['eyeL'][2] - .075) * .75
    vk = (vest[Q] > 0).all(1); sv = smooth(v + N * .020, Q, 14); Vn = H['vnormals'](sv, Q); uv_, vv, qv = sub(Q[vk], sv + Vn * .006); wv = FULLW[uv_].copy(); 
    for s in 'LR': wv[:, BI('chest')] += wv[:, BI('arm' + s)] + wv[:, BI('cla' + s)]; wv[:, [BI('arm' + s), BI('cla' + s)]] = 0
    # even out the cut edge of the vest
    e = np.sort(np.concatenate([qv[:, [0, 1]], qv[:, [1, 2]], qv[:, [2, 3]], qv[:, [3, 0]]]), 1); eu_, cn = np.unique(e, axis=0, return_counts=True); eb = eu_[cn == 1]
    for _ in range(12):
        a = np.zeros_like(vv); c = np.zeros(len(vv))
        for i, j in ((0, 1), (1, 0)): np.add.at(a, eb[:, i], vv[eb[:, j]]); np.add.at(c, eb[:, i], 1)
        vv = np.where(c[:, None] > 0, .4 * vv + .6 * a / np.maximum(c, 1)[:, None], vv)
    eye = Proxy('eyes', 'Low-Poly'); hs = 1; ev = (eye.fit(raw, hs) - [0, g0, 0]) * .1; ei = np.asarray(Image.open(eye.dir + 'textures/brown_eye.png').convert('RGB').resize((96, 96), Image.LANCZOS)); A = np.array(im); A[:96, :96, :3] = ei; A[:96, :96, 3] = 255; hc = srgb(p['hair']); A[96:112, :16, :3] = (hc * .8).astype('u1'); A[96:112, :16, 3] = 255; Image.fromarray(A, 'RGBA').save(f'{out}/t-{name}.webp', quality=86, method=6, exact=True, alpha_quality=100)
    hn = cKDTree(v2[ub]); HN = H['vnormals'](v2, Q)[ub]; levels = []; blob = b''
    for nt, nv, le in ((4600, 620, 1), (1300, 240, 0)):
        V, W, Fc, Uc, _ = dec(vb, FULLW[ub], qb, uq, nt, dense=hd if le else None); Uc = np.stack([Uc[..., 0], 1 - Uc[..., 1]], -1); _, i = hn.query(V, 3); Nn = HN[i].mean(1); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True); parts = [(V, W, Fc, Uc, Nn, 0)]
        ew = eye.bw(); et = np.concatenate([eye.q[:, [0, 1, 2]], eye.q[:, [0, 2, 3]]]); eu = np.concatenate([eye.uq[:, [0, 1, 2]], eye.uq[:, [0, 2, 3]]]); ok = (et[:, 0] != et[:, 1]) & (et[:, 1] != et[:, 2]) & (et[:, 0] != et[:, 2]); et, eu = et[ok], eu[ok]; e2 = eye.uv[eu]; parts.append((ev, ew, et, np.stack([e2[..., 0], 1 - e2[..., 1]], -1) * 96 / 1024, nrm(ev, et), 0))
        if p['long']: S = strands(J, v2[ub][hair[ub] > 0], 0, p['long'], 3); parts.append((S[0], S[1], S[2], S[3] + np.array([8 / 1024, 104 / 1024]), nrm(S[0], S[2]), 1))
        X = dec(vv, wv, qv, np.zeros((len(qv), 4, 2)), nv, solid=.026); parts.append((X[0], X[1], X[2], X[3], X[4], 2))
        P, B, C, NN, UU, I, FF = [], [], [], [], [], [], []; o = 0
        for V, W, Fc, Uc, Nn, pid in parts:
            key = Fc.ravel().astype(np.int64) * (1 << 26) + np.round(Uc.reshape(-1, 2)[:, 0] * 4096).astype(np.int64) * 8192 + np.round(Uc.reshape(-1, 2)[:, 1] * 4096).astype(np.int64); _, fi, inv = np.unique(key, return_index=True, return_inverse=True); vi = Fc.ravel()[fi]; t = np.argsort(-W[vi], 1)[:, :4]; w = np.take_along_axis(W[vi], t, 1); w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
            P.append(V[vi]); B.append(t); C.append(w8); NN.append(Nn[vi]); UU.append(Uc.reshape(-1, 2)[fi]); I.append(np.full(len(vi), pid)); FF.append(inv.reshape(-1, 3) + o); o += len(vi)
        P, B, C, NN, UU, I, FF = (np.concatenate(x) for x in (P, B, C, NN, UU, I, FF)); mn, mx = P.min(0), P.max(0); levels.append(dict(v=len(P), t=len(FF), min=np.round(mn, 5).tolist(), max=np.round(mx, 5).tolist())); b = np.round((P - mn) / (mx - mn) * 65535).astype('<u2').tobytes() + np.round(cl(UU) * 65535).astype('<u2').tobytes() + B.astype('u1').tobytes() + C.astype('u1').tobytes() + np.round(NN * 127).astype('i1').tobytes() + I.astype('u1').tobytes(); b += b'\0' * (len(b) % 2) + FF.astype('<u2').tobytes(); blob += b + b'\0' * (len(b) % 2)
    h = json.dumps(dict(bones=KEEP, joints={k: np.round(J[k], 4).tolist() for k in KEEP}, lod=levels), separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(f'{out}/t-{name}.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print(name, [(l['v'], l['t']) for l in levels], (len(h) + len(blob)) // 1024, 'KB', os.path.getsize(f'{out}/t-{name}.webp') // 1024, 'KB', 'height', round(float(v[Q.ravel(), 1].max()), 2), flush=True)
for n in names or PEOPLE: make(n, PEOPLE[n])
