"""Turns a rigged person (tools/people.py) into light meshes with the whole movement baked in, so the game can draw
hundreds of watchers at once. Frames are positions + normals per vertex; the GPU blends between them.
  python crowd.py glb_dir out_dir      (needs bpy for the mesh reduction)"""
import sys, json, struct, io, numpy as np, bpy
from PIL import Image
KEEP = ['hips', 'spine', 'chest', 'neck', 'head', 'eyeL', 'eyeR', 'claL', 'armL', 'foreL', 'handL', 'claR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
PAR = dict(spine='hips', chest='spine', neck='chest', head='neck', eyeL='head', eyeR='head', claL='chest', armL='claL', foreL='armL', handL='foreL', claR='chest', armR='claR', foreR='armR', handR='foreR', thighL='hips', shinL='thighL', footL='shinL', thighR='hips', shinR='thighR', footR='shinR')
NB = len(KEEP) + 1; OAR = len(KEEP)
def load(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bn = b[28 + n:]
    CT = {5126: '<f4', 5121: '<u1', 5123: '<u2', 5125: '<u4'}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; return np.frombuffer(bn, CT[a['componentType']], a['count'] * NC[a['type']], v['byteOffset']).reshape(a['count'], -1)
    def img(t): v = j['bufferViews'][j['images'][j['textures'][t]['source']]['bufferView']]; return Image.open(io.BytesIO(bn[v['byteOffset']:v['byteOffset'] + v['byteLength']]))
    J = {}; 
    for i, b_ in enumerate(KEEP): J[b_] = np.array(j['nodes'][i]['translation']) + (J[PAR[b_]] if b_ in PAR else 0)
    pr = {}
    for m in j['meshes']:
        for q in m['primitives']:
            mt = j['materials'][q['material']]; A = q['attributes']; w = np.zeros((j['accessors'][A['POSITION']]['count'], NB)); ji, jw = acc(A['JOINTS_0']), acc(A['WEIGHTS_0']) / 255.
            for k in range(4): np.add.at(w, (np.arange(len(w)), ji[:, k]), jw[:, k])
            pr.setdefault(mt['name'], []).append(dict(v=acc(A['POSITION']).astype(float), uv=acc(A['TEXCOORD_0']).astype(float), w=w, f=acc(q['indices']).reshape(-1, 3).astype(int), img=img(mt['pbrMetallicRoughness']['baseColorTexture']['index']) if 'baseColorTexture' in mt['pbrMetallicRoughness'] else None))
    return J, pr, j['scenes'][0]['extras']
def weld(p):
    """merge the vertices that were only split for the texture; keep uv per corner"""
    k, i = np.unique(np.round(p['v'], 5), axis=0, return_inverse=True); i = i.ravel(); v = np.zeros((len(k), 3)); w = np.zeros((len(k), NB)); v[i] = p['v']; w[i] = p['w']; f = i[p['f']]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); return v, w, f[ok], p['uv'][p['f']][ok]
def comps(n, f):
    l = np.arange(n)
    while True:
        m = l[f].min(1); k = l.copy(); np.minimum.at(k, f.ravel(), np.repeat(m, 3)); k = k[k]
        if (k == l).all(): return l
        l = k
def reduce(v, w, f, uv, tris):
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], f.tolist()); u = me.uv_layers.new(name='u'); u.data.foreach_set('uv', uv.reshape(-1, 2).astype('f4').ravel()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    for b in range(NB):
        g = o.vertex_groups.new(name=str(b)); nz = np.nonzero(w[:, b] > .01)[0]
        for i in nz: g.add([int(i)], float(w[i, b]), 'REPLACE')
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(f)); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); M = e.to_mesh(); M.calc_loop_triangles()
    V = np.array([x.co[:] for x in M.vertices]); W = np.zeros((len(V), NB))
    for i, x in enumerate(M.vertices):
        for g in x.groups: W[i, g.group] = g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6); F = np.array([t.vertices[:] for t in M.loop_triangles]); L = np.array([t.loops[:] for t in M.loop_triangles]); U = np.array([d.uv[:] for d in M.uv_layers[0].data])[L]; e.to_mesh_clear(); return V, W, F, U

# ---- posing
def fr(a, b): y = a / np.linalg.norm(a); x = np.cross(y, b); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1)
def aim(d0, p0, d1, p1): return fr(d1, p1) @ fr(d0, p0).T
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def pose(J, ex, hips, lean, twist, L, R, fL, fR, head=0., oar=None, side=0., pole=(-.75, -.35), kneeOut=.12):
    """returns 22 4x4 matrices. L, R = hand targets; oar = (lower hand, upper hand) names or None"""
    G = {}; P = {}
    G['hips'] = ry(twist * .3) @ rx(lean * .35) @ rz(side * .5); P['hips'] = np.array(hips, float)
    def ch(b, r): p = PAR[b]; P[b] = P[p] + G[p] @ (J[b] - J[p]); G[b] = r
    ch('spine', G['hips'] @ rx(lean * .3) @ ry(twist * .3)); ch('chest', G['spine'] @ rx(lean * .35) @ ry(twist * .4) @ rz(side * .5)); ch('neck', G['chest'] @ rx(-lean * .4 + head * .5) @ ry(-twist * .5)); ch('head', G['neck'] @ rx(-lean * .4 + head * .5) @ ry(-twist * .4))
    for s in 'LR': ch('eye' + s, G['head']); ch('cla' + s, G['chest'])
    def limb(s, a, f, h, tgt, pol, rp):
        ch(a, np.eye(3)); o = P[a]; la = np.linalg.norm(J[f] - J[a]); lf = np.linalg.norm(J[h] - J[f]); d = np.array(tgt, float) - o; D = np.linalg.norm(d); D2 = np.clip(D, abs(la - lf) + .03, la + lf - .004); u = d / D; c = np.clip((la * la + D2 * D2 - lf * lf) / (2 * la * D2), -1, 1); q = pol - u * (pol @ u); q /= np.linalg.norm(q); el = u * c * la + q * np.sqrt(1 - c * c) * la; end = u * D2
        d0 = (J[f] - J[a]) / la; G[a] = aim(d0, rp, el, q); P[f] = o + el; d1 = (J[h] - J[f]) / lf; G[f] = aim(d1, rp, end - el, q); P[h] = o + end; G[h] = G[f]
    limb('L', 'armL', 'foreL', 'handL', L, np.array([.9, *pole]), np.array([.35, -.3, -1])); limb('R', 'armR', 'foreR', 'handR', R, np.array([-.9, *pole]), np.array([-.35, -.3, -1]))
    limb('L', 'thighL', 'shinL', 'footL', fL, np.array([kneeOut, .6, 1]), np.array([0, 0, 1.])); limb('R', 'thighR', 'shinR', 'footR', fR, np.array([-kneeOut, .6, 1]), np.array([0, 0, 1.]))
    for s in 'LR': G['foot' + s] = np.eye(3)
    M = np.tile(np.eye(4), (NB, 1, 1)); knR = np.array(ex['knuckle']); alR = np.array(ex['along']); kn = dict(R=knR, L=knR * [-1, 1, 1]); al = dict(R=alR, L=alR * [-1, 1, 1])
    if oar:
        lo, up = (P['handL'], P['handR']) if oar[0] == 'L' else (P['handR'], P['handL']); ax = (up - lo) / np.linalg.norm(up - lo)
        for s in 'LR': 
            fd = P['hand' + s] - P['fore' + s]; 
            if np.linalg.norm(np.cross(ax, fd)) > .05: G['hand' + s] = aim(kn[s] * (1 if s == 'R' else 1), al[s], ax, fd)
        lo2 = lo + G['hand' + oar[0]] @ (al[oar[0]] * .075); M[OAR, :3, :3] = fr(ax, np.array([0, 0, 1.])); M[OAR, :3, 3] = lo2
    else: M[OAR, :3, :3] = 0; M[OAR, :3, 3] = P['hips']
    for i, b in enumerate(KEEP): M[i, :3, :3] = G[b]; M[i, :3, 3] = P[b] - G[b] @ J[b]
    return M
def keyed(K, u):
    """closed Catmull-Rom through [(u, values...)]"""
    n = len(K); us = [k[0] for k in K]; i = max(k for k in range(n) if us[k] <= u + 1e-9); g = lambda j: (us[j % n] + (j // n), np.concatenate([np.atleast_1d(np.asarray(x, float)) for x in K[j % n][1:]])); (t0, a), (t1, b), (t2, c), (t3, d) = g(i - 1), g(i), g(i + 1), g(i + 2); t = (u - t1) / (t2 - t1); m1 = (c - a) / (t2 - t0) * (t2 - t1); m2 = (d - b) / (t3 - t1) * (t2 - t1); return (2 * t**3 - 3 * t**2 + 1) * b + (t**3 - 2 * t**2 + t) * m1 + (-2 * t**3 + 3 * t**2) * c + (t**3 - t**2) * m2
def clips(J, ex, n):
    s = J['hips'][1]; foot = J['footL'][1]; h = s / .95; C = {}; sg = lambda *a: np.array(a)
    def cheer(u): a = np.sin(u * 2 * np.pi); b = np.cos(u * 2 * np.pi); j = abs(np.sin(u * 2 * np.pi)); return pose(J, ex, [.03 * a, s * (.965 + .035 * j), 0], -.04, .1 * a, sg(.26 + .16 * a, 1.92 + .05 * b, .12) * h, sg(-.26 + .16 * a, 1.92 - .05 * b, .12) * h, [.13, foot, 0], [-.13, foot, 0], -.15, None, .05 * a)
    def clap(u): c = abs(np.sin(u * 2 * np.pi)) * .13; return pose(J, ex, [0, s * .985, 0], .02, .08 * np.sin(u * 2 * np.pi), sg(.02 + c, 1.27, .32) * h, sg(-.02 - c, 1.27, .32) * h, [.12, foot, 0], [-.12, foot, 0], -.05)
    def stand(u): a = np.sin(u * 2 * np.pi); return pose(J, ex, [.015 * a, s * .99, 0], .0, .06 * a, sg(.24, .86, .06) * h, sg(-.24, .86, .06) * h, [.11, foot, 0], [-.11, foot, 0], -.05)
    F = dict(cheer=cheer, clap=clap, stand=stand); return {k: np.stack([F[k](i / n) for i in range(n)]) for k in F}

def ell(c, r, nu, nv, b, v0=0., v1=1., tuck=0):
    """part of an ellipsoid (hair cap, head band)"""
    V, F = [], []
    for j in range(nv + 1):
        t = (v0 + (v1 - v0) * j / nv) * np.pi
        for i in range(nu): a = i / nu * 2 * np.pi; V.append([c[0] + r[0] * np.sin(t) * np.cos(a), c[1] + r[1] * np.cos(t), c[2] + r[2] * np.sin(t) * np.sin(a)])
    for j in range(nv):
        for i in range(nu): a, b_, c_, d = j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu; F += [(a, b_, c_), (b_, d, c_)]
    return np.array(V), np.array(F)
def rows(R, closed=True):
    """rows of rings -> triangles"""
    n = len(R[0]); V = np.concatenate([np.array(r, float) for r in R]); F = []
    for j in range(len(R) - 1):
        for i in range(n if closed else n - 1): a, b, c, d = j * n + i, j * n + (i + 1) % n, (j + 1) * n + i, (j + 1) * n + (i + 1) % n; F += [(a, c, b), (b, c, d)]
    return V, np.array(F)
def make(src, name, out, lods):
    J, pr, ex = load(src); A = Image.new('RGB', (1024, 512)); sk = pr['skin'][0]; cl = pr['cloth'][0]; A.paste(sk['img'].convert('RGB').resize((512, 512), Image.LANCZOS), (0, 0)); A.paste(cl['img'].convert('RGB').resize((512, 512), Image.LANCZOS), (512, 0))
    for i, c in enumerate(((26, 19, 17), (240, 236, 226))): A.paste(c, (1024 - 24, i * 24, 1024, i * 24 + 24))
    sw = lambda i: np.array([(1024 - 12) / 1024, (i * 24 + 12) / 512]); A.save(f'{out}/{name}.webp', quality=88, method=6); hy = J['hips'][1]; bi = KEEP.index; man = name == 'man'
    for li, (ts, tc, fr_n, which) in enumerate(lods):
        parts = []; hi_ = li == 0
        for k, p, t, off in (('skin', sk, ts, 0), ('cloth', cl, tc, .5)):
            v, w, f, uv = weld(p)
            if k == 'cloth' and not man: keep = v[f][:, :, 1].max(1) > hy - .10; f, uv = f[keep], uv[keep]
            V, W, F, U = reduce(v, w, f, uv, t); U = U * [.5, 1] + [off, 0]
            if k == 'cloth':
                l = comps(len(v), f); top = np.array([v[l == i][:, 1].max() > hy + .2 for i in l]); near = np.array([np.argmin(((v - x) ** 2).sum(1)) for x in V]); pid = np.where(top[near], 1, 4 if man else 2)
            else: pid = np.zeros(len(V), int)
            parts.append((V, W, F, U, pid))
        one = lambda b: np.eye(NB)[bi(b)]; hv = sk['v'][sk['w'][:, bi('head')] > .8]; lo, hi = hv.min(0), hv.max(0); c = np.array([0, hi[1] - (hi[1] - lo[1]) * .44, (lo[2] + hi[2]) / 2 - .012]); r = np.array([(hi[0] - lo[0]) * .5 * .93, (hi[1] - c[1]) * 1.045, (hi[2] - lo[2]) * .5 * .99]); n = 14 if hi_ else 7
        def addp(V, F, w, s, pid): w = np.asarray(w, float); parts.append((V, w if w.ndim == 2 else np.tile(w, (len(V), 1)), F, np.tile(sw(s), (len(F), 3, 1)), np.full(len(V), pid)))
        hw = one('head'); V, F = ell(c, r, n, 4 if hi_ else 2, None, 0, .44); V[:, 1] += np.clip((V[:, 2] - c[2]) / r[2], -1, 1) * .018 - .004; back = V[:, 2] < c[2]; V[back, 1] -= (c[2] - V[back, 2]) * .55 * (V[back, 1] < c[1] + r[1] * .5); addp(V, F, hw, 0, 0)
        ring = lambda y, rx_, rz_, z0=0., m=n, wob=0.: [[rx_ * np.sin(a) * (1 + wob * np.cos(a * 7)), y, z0 + rz_ * np.cos(a) * (1 + wob * np.cos(a * 7))] for a in np.linspace(0, 2 * np.pi, m + 1)[:-1]]
        waist = cl['v'][np.abs(cl['v'][:, 1] - hy - .06) < .04]; wx = np.abs(waist[:, 0])[np.abs(waist[:, 0]) < .26].max() * 1.04; wz = (waist[:, 2].max() - waist[:, 2].min()) / 2 * 1.08; cz = (waist[:, 2].max() + waist[:, 2].min()) / 2
        if man:      # a wound turban and a long coat
            prof = [(-.02, .98), (.0, 1.16), (.035, 1.24), (.07, 1.18), (.10, .9), (.115, .4), (.115, .01)] if hi_ else [(-.02, 1.0), (.03, 1.22), (.08, 1.0), (.11, .01)]
            V, F = rows([[[x, y + (z - c[2]) * .22, z] for x, y, z in ring(c[1] + r[1] * .45 + dy, r[0] * k, r[2] * k, c[2], n)] for dy, k in prof]); addp(V, F, hw, 1, 3)
            V, F = rows([ring(hy + .08 - t * .62, wx * (1 + .42 * t), wz * (1 + .75 * t), cz, n * 2 if hi_ else n, .05 * t if hi_ else 0) for t in ((0, .5, 1) if hi_ else (0, 1))]); addp(V, F, one('hips'), 1, 1); V, F = rows([ring(hy + .12, wx * 1.03, wz * 1.04, cz), ring(hy + .03, wx * 1.07, wz * 1.09, cz)]); addp(V, F, one('hips'), 1, 3)
        else:        # a full skirt, and a veil from the head down the back
            V, F = rows([ring(hy + .10 - t * (hy + .02), wx * (1 + 1.25 * t ** .8), wz * (1 + 1.9 * t ** .8), cz, n * 2 if hi_ else n, .05 * t if hi_ else 0) for t in ((0, .25, .6, 1) if hi_ else (0, .4, 1))]); addp(V, F, one('hips'), 1, 2)
            m = 13 if hi_ else 7; an = np.linspace(-2.0, 2.0, m); P, WV = [], []
            for j, (y, kx, kz, b) in enumerate([(r[1] * 1.10, .05, .05, 'head'), (r[1] * .92, .62, .62, 'head'), (r[1] * .35, 1.10, 1.10, 'head'), (-r[1] * .55, 1.18, 1.18, 'head'), (-r[1] * 1.5, 1.35, 1.25, 'neck'), (-r[1] * 2.6, 2.15, 1.45, 'chest'), (-r[1] * 5.4, 1.9, 1.65, 'spine'), (-r[1] * 7.2, 1.7, 1.9, 'hips')]):
                for a in an * (1 if j < 5 else .82): P.append([np.sin(a) * r[0] * kx, c[1] + y, c[2] - np.cos(a) * r[2] * kz - (.03 if j > 4 else 0)]); WV.append(one(b))
            _, F = rows([P[i * m:(i + 1) * m] for i in range(8)], False); addp(np.array(P), np.concatenate([F, F[:, ::-1]]), np.array(WV), 1, 3)
        V = []; W = []; F = []; U = []; I = []; o = 0
        for v, w, f, u, p in parts: V.append(v); W.append(w); F.append(f + o); U.append(u); I.append(p); o += len(v)
        V, W, F, U, I = (np.concatenate(x) for x in (V, W, F, U, I)); C = clips(J, ex, fr_n)
        ck = np.round(U.reshape(-1, 2) * 4096).astype(np.int64); key = F.ravel() * (1 << 26) + ck[:, 0] * 8192 + ck[:, 1]; _, first, inv = np.unique(key, return_index=True, return_inverse=True); vi = F.ravel()[first]; uv = U.reshape(-1, 2)[first]; tri = inv.reshape(-1, 3); pid = I[vi]; pos = []; nor = []
        for cn in which:
            for M in C[cn]:
                T = np.einsum('vb,bij->vij', W, M); X = np.einsum('vij,vj->vi', T[:, :3, :3], V) + T[:, :3, 3]
                fn = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); N = np.zeros_like(X)
                for i in range(3): np.add.at(N, F[:, i], fn)
                N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); pos.append(X[vi]); nor.append(N[vi])
        pos = np.stack(pos); nor = np.stack(nor); mn, mx = pos.min((0, 1)), pos.max((0, 1)); q = np.round((pos - mn) / (mx - mn) * 65535).astype('<u2'); nq = np.round(nor * 127).astype('i1')
        hd = json.dumps(dict(v=len(vi), t=len(tri), n=fr_n, clips=list(which), min=mn.tolist(), max=mx.tolist())).encode(); hd += b' ' * (-(len(hd) + 4) % 4)
        with open(f'{out}/{name}{li}.bin', 'wb') as fo: fo.write(struct.pack('<I', len(hd)) + hd + q.tobytes() + np.round(np.clip(uv, 0, 1) * 65535).astype('<u2').tobytes() + tri.astype('<u2').tobytes() + nq.tobytes() + pid.astype('u1').tobytes())
        print(name, li, len(vi), 'verts', len(tri), 'tris', flush=True)
if __name__ == '__main__':
    g, o = sys.argv[1:3]; K = ('cheer', 'clap', 'stand')
    make(g + '/cman.glb', 'man', o, [(900, 420, 16, K), (210, 130, 16, K)]); make(g + '/cwoman.glb', 'woman', o, [(900, 320, 16, K), (210, 90, 16, K)])
