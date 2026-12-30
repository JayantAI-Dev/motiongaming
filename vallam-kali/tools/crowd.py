"""Turns a rigged person (tools/people.py) into light meshes with the whole movement baked in, so the game can draw
hundreds of rowers at once. Frames are positions + normals per vertex; the GPU blends between them.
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
ROW = [(0, [.52, .60, .66], [.32, 1.20, .50], .62, -.42), (.12, [.54, .50, .46], [.32, 1.06, .46], .58, -.30), (.33, [.54, .55, -.02], [.28, .98, .30], .20, .16), (.43, [.58, .80, .02], [.22, 1.12, .28], .12, .12), (.63, [.48, 1.08, .36], [.20, 1.62, .28], .04, -.05), (.84, [.48, 1.16, .60], [.24, 1.68, .42], .26, -.32)]
HELM = [(0, [.40, 1.02, .52], [.12, 1.46, .44], .40, -.35), (.33, [.42, .98, .10], [.10, 1.36, .36], .12, .15), (.47, [.42, 1.10, .10], [.10, 1.46, .36], .08, .1), (.8, [.38, 1.18, .50], [.12, 1.60, .42], .22, -.3)]
def clips(J, ex, n):
    s = J['hips'][1]; foot = J['footL'][1]; h = s / .95; C = {}; sg = lambda *a: np.array(a)
    def row(u): k = keyed(ROW, u); return pose(J, ex, [0, .52, -.02], k[6], k[7], k[:3], k[3:6], [.17, .16, .55], [-.17, .16, .55], .1, ('L', 'R'))
    def helm(u): k = keyed(HELM, u); return pose(J, ex, [0, s * .955, -.06], k[6], k[7], k[:3] * h, k[3:6] * h, [.20, foot, .22], [-.20, foot, -.18], .1, ('L', 'R'))
    def pole(u): d = .5 + .5 * np.cos(u * 2 * np.pi); y = 1.28 - .34 * d ** 2; return pose(J, ex, [0, s * (.985 - .03 * d), 0], .12 + .10 * d, 0, sg(.03, y, .36) * h, sg(-.03, y + .26, .36) * h, [.18, foot, .05], [-.18, foot, .0], -.05, ('L', 'R'))
    def cheer(u): a = np.sin(u * 2 * np.pi); b = np.cos(u * 2 * np.pi); j = abs(np.sin(u * 2 * np.pi)); return pose(J, ex, [.03 * a, s * (.965 + .035 * j), 0], -.04, .1 * a, sg(.26 + .16 * a, 1.92 + .05 * b, .12) * h, sg(-.26 + .16 * a, 1.92 - .05 * b, .12) * h, [.13, foot, 0], [-.13, foot, 0], -.15, None, .05 * a)
    def clap(u): c = abs(np.sin(u * 2 * np.pi)) * .13; return pose(J, ex, [0, s * .985, 0], .02, .08 * np.sin(u * 2 * np.pi), sg(.02 + c, 1.27, .32) * h, sg(-.02 - c, 1.27, .32) * h, [.12, foot, 0], [-.12, foot, 0], -.05)
    def stand(u): a = np.sin(u * 2 * np.pi); return pose(J, ex, [.015 * a, s * .99, 0], .0, .06 * a, sg(.24, .86, .06) * h, sg(-.24, .86, .06) * h, [.11, foot, 0], [-.11, foot, 0], -.05)
    F = dict(row=row, helm=helm, pole=pole, cheer=cheer, clap=clap, stand=stand); return {k: np.stack([F[k](i / n) for i in range(n)]) for k in F}

def ell(c, r, nu, nv, b, v0=0., v1=1., tuck=0):
    """part of an ellipsoid (hair cap, head band)"""
    V, F = [], []
    for j in range(nv + 1):
        t = (v0 + (v1 - v0) * j / nv) * np.pi
        for i in range(nu): a = i / nu * 2 * np.pi; V.append([c[0] + r[0] * np.sin(t) * np.cos(a), c[1] + r[1] * np.cos(t), c[2] + r[2] * np.sin(t) * np.sin(a)])
    for j in range(nv):
        for i in range(nu): a, b_, c_, d = j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu; F += [(a, b_, c_), (b_, d, c_)]
    return np.array(V), np.array(F)
def oarmesh(long, lod):
    """origin at the lower hand; +y up the shaft. Leaf-shaped blade below."""
    V, F = [], []; n = 6 if lod == 0 else 3; dn = 2.7 if long else .72; up = 1.0 if long else .74; bl = .75 if long else .46
    def tube(y0, y1, r0, r1):
        o = len(V)
        for y, r in ((y0, r0), (y1, r1)):
            for i in range(n): a = i / n * 2 * np.pi; V.append([r * np.cos(a), y, r * np.sin(a)])
        for i in range(n): a, b = o + i, o + (i + 1) % n; F.extend([(a, a + n, b), (b, a + n, b + n)])
    tube(-dn + bl * .5, up, .019, .016)
    prof = [(0, .02), (.12, .055), (.35, .085), (.65, .080), (.9, .04), (1, .018)] if lod == 0 else [(0, .02), (.4, .085), (1, .018)]
    for s in (1, -1):
        o = len(V)
        for t, w in prof:
            y = -dn + bl * t; w *= 1.15
            V.extend([[-w, y, 0], [0, y, s * .014], [w, y, 0]])
        for i in range(len(prof) - 1):
            a = o + i * 3
            for k in (0, 1): q = (a + k, a + k + 1, a + k + 3, a + k + 4); F.extend([(q[0], q[1], q[2]), (q[1], q[3], q[2])] if s > 0 else [(q[1], q[0], q[2]), (q[3], q[1], q[2])])
    return np.array(V), np.array(F)

def make(src, name, out, lods):
    J, pr, ex = load(src); A = Image.new('RGB', (1024, 512)); sk = pr['skin'][0]; cl = pr['cloth'][0]; A.paste(sk['img'].convert('RGB').resize((512, 512), Image.LANCZOS), (0, 0)); A.paste(cl['img'].convert('RGB').resize((512, 512), Image.LANCZOS), (512, 0))
    dark, wood, white = (30, 21, 18), (168, 112, 58), (240, 236, 226)          # swatches in an unused strip
    for i, c in enumerate((dark, wood, white)): A.paste(c, (1024 - 24, i * 24, 1024, i * 24 + 24))
    sw = lambda i: np.array([(1024 - 12) / 1024, (i * 24 + 12) / 512]); A.save(f'{out}/{name}.webp', quality=88, method=6); hy = J['hips'][1]
    for li, (ts, tc, fr_n, which) in enumerate(lods):
        parts = []
        for k, p, t, off in (('skin', sk, ts, 0), ('cloth', cl, tc, .5)):
            v, w, f, uv = weld(p); V, W, F, U = reduce(v, w, f, uv, t); U = U * [.5, 1] + [off, 0]
            if k == 'cloth':
                l = comps(len(v), f); top = np.array([v[l == i][:, 1].max() > hy + .2 for i in l]); near = np.array([np.argmin(((v - x) ** 2).sum(1)) for x in V]); pid = np.where(top[near], 1, 2)
            else: pid = np.zeros(len(V), int)
            parts.append((V, W, F, U, pid))
        hw = np.zeros(NB); hw[KEEP.index('head')] = 1; hv = sk['v'][sk['w'][:, KEEP.index('head')] > .8]; lo, hi = hv.min(0), hv.max(0); c = np.array([0, hi[1] - (hi[1] - lo[1]) * .44, (lo[2] + hi[2]) / 2 - .012]); r = np.array([(hi[0] - lo[0]) * .5 * .93, (hi[1] - c[1]) * 1.045, (hi[2] - lo[2]) * .5 * .99]); n = 12 if li == 0 else 7
        def addp(V, F, w, s, pid): parts.append((V, np.tile(w, (len(V), 1)), F, np.tile(sw(s), (len(F), 3, 1)), np.full(len(V), pid)))
        V, F = ell(c, r, n, 4 if li == 0 else 2, None, 0, .44); V[:, 1] += np.clip((V[:, 2] - c[2]) / r[2], -1, 1) * .018 - .004; back = V[:, 2] < c[2]; V[back, 1] -= (c[2] - V[back, 2]) * .55 * (V[back, 1] < c[1] + r[1] * .5); addp(V, F, hw, 0, 0)
        if name == 'man': V, F = ell(c, r * [1.09, 1.04, 1.08], n, 2 if li == 0 else 1, None, .30, .43); V[:, 1] += (V[:, 2] - c[2]) * .22; addp(V, F, hw, 2, 3)
        else: V, F = ell(c + [0, -.03, -r[2] * 1.12], r * [.55, .42, .42], 6, 3 if li == 0 else 2, None); addp(V, F, hw, 0, 0)
        ow = np.zeros(NB); ow[OAR] = 1
        if any(x in which for x in ('row', 'helm', 'pole')):
            a, fa = oarmesh(False, li); addp(a, fa, ow, 1, 4)
            if 'helm' in which: b, fb = oarmesh(True, li); addp(b, fb, ow, 1, 5)
            if 'pole' in which: b, fb = oarmesh(False, 1); b = b * [1.2, 0, 1.2] + np.where(b[:, 1:2] > 0, 1, -1) * np.array([0, .95, 0]); addp(b, fb, ow, 1, 6)
        V = []; W = []; F = []; U = []; I = []; o = 0
        for v, w, f, u, p in parts: V.append(v); W.append(w); F.append(f + o); U.append(u); I.append(p); o += len(v)
        V, W, F, U, I = (np.concatenate(x) for x in (V, W, F, U, I)); C = clips(J, ex, fr_n); 
        ck = np.round(U.reshape(-1, 2) * 4096).astype(np.int64); key = F.ravel() * (1 << 26) + ck[:, 0] * 8192 + ck[:, 1]; _, first, inv = np.unique(key, return_index=True, return_inverse=True); vi = F.ravel()[first]; uv = U.reshape(-1, 2)[first]; tri = inv.reshape(-1, 3); pid = I[vi]; pos = []; nor = []
        for cn in which:
            for M in C[cn]:
                T = np.einsum('vb,bij->vij', W, M); X = np.einsum('vij,vj->vi', T[:, :3, :3], V) + T[:, :3, 3]
                hide = ((I == 4) & (cn != 'row')) | ((I == 5) & (cn != 'helm')) | ((I == 6) & (cn != 'pole')); X[hide] = X[0]
                fn = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); N = np.zeros_like(X)
                for i in range(3): np.add.at(N, F[:, i], fn)
                N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); pos.append(X[vi]); nor.append(N[vi])
        pos = np.stack(pos); nor = np.stack(nor); mn, mx = pos.min((0, 1)), pos.max((0, 1)); q = np.round((pos - mn) / (mx - mn) * 65535).astype('<u2'); nq = np.round(nor * 127).astype('i1')
        hd = json.dumps(dict(v=len(vi), t=len(tri), n=fr_n, clips=list(which), min=mn.tolist(), max=mx.tolist())).encode(); hd += b' ' * (-(len(hd) + 4) % 4)
        with open(f'{out}/{name}{li}.bin', 'wb') as fo: fo.write(struct.pack('<I', len(hd)) + hd + q.tobytes() + np.round(np.clip(uv, 0, 1) * 65535).astype('<u2').tobytes() + tri.astype('<u2').tobytes() + nq.tobytes() + pid.astype('u1').tobytes())
        print(name, li, len(vi), 'verts', len(tri), 'tris', flush=True)
if __name__ == '__main__':
    g, o = sys.argv[1:3]
    make(g + '/rower.glb', 'man', o, [(850, 700, 20, ('row', 'helm', 'pole', 'clap')), (170, 150, 16, ('row', 'helm', 'cheer', 'clap', 'stand'))])
    make(g + '/woman.glb', 'woman', o, [(170, 220, 16, ('cheer', 'clap', 'stand'))])
