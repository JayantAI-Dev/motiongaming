"""Shapes as plain arrays: boxes with soft edges, turned and swept forms, sculpted blobs and posed people cast as statues.
Every vertex carries its own colour, roughness, metalness and material class, so a whole museum wing is one draw call."""
import json, struct, math, os, numpy as np
PLAIN, MARBLE, WOOD, STONE, METAL, BONE, CLOTH, GLOW = range(8)
def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
class Mat:
    def __init__(s, col, rough=.6, metal=0., cls=PLAIN, glow=0.): s.c = lin(col); s.r = rough; s.m = metal; s.k = cls; s.g = glow
IVORY = Mat('#e4ddcf', .32, 0, MARBLE); GREY = Mat('#8d8a86', .5, 0, STONE); SAND = Mat('#c08a5c', .75, 0, STONE); BLACK = Mat('#23221f', .28, 0, MARBLE); BRONZE = Mat('#7a4f27', .34, 1, METAL); VERDI = Mat('#4f6b55', .5, .6, METAL)
BRASS = Mat('#d9a441', .24, 1, METAL); GOLD = Mat('#f0b94a', .2, 1, METAL); SILVER = Mat('#c9ced4', .24, 1, METAL); STEEL = Mat('#8b939c', .34, 1, METAL); GUN = Mat('#3a4048', .4, .8, METAL); TEAK = Mat('#5b3219', .42, 0, WOOD); DARK = Mat('#33200f', .4, 0, WOOD); CRATE = Mat('#a67a45', .8, 0, WOOD)
BONE_ = Mat('#cdbb94', .62, 0, BONE); VELVET = Mat('#7a1420', .9, 0, CLOTH); NAVY = Mat('#1b2b4d', .9, 0, CLOTH); LEAF = Mat('#2f5a2a', .55, 0, PLAIN); SOIL = Mat('#2a1c12', .95); TERRA = Mat('#a8532e', .7, 0, STONE); WHITE = Mat('#efe8da', .5); RUBBER = Mat('#15171a', .7); PAPER = Mat('#e9dcc0', .8)

class Geo:
    def __init__(s): s.V = []; s.N = []; s.A = []; s.F = []; s.n = 0
    def add(s, V, F, mat, N=None, smooth=None):
        V = np.asarray(V, float); F = np.asarray(F, int)
        if N is None: V, F, N = shade(V, F, 40 if smooth is None else smooth)
        a = np.tile([*mat.c, mat.r, mat.m, mat.k, mat.g], (len(V), 1)); s.V.append(V); s.N.append(N); s.A.append(a); s.F.append(F + s.n); s.n += len(V); return s
    def arrays(s): return np.concatenate(s.V), np.concatenate(s.N), np.concatenate(s.A), np.concatenate(s.F)
    def put(s, g, x=0, y=0, z=0, r=0, k=1.):
        """a copy of g turned by r (radians about y), scaled and moved"""
        V, N, A, F = g.arrays() if isinstance(g, Geo) else g; c, q = math.cos(r), math.sin(r); R = np.array([[c, 0, q], [0, 1, 0], [-q, 0, c]]); s.V.append(V * k @ R.T + [x, y, z]); s.N.append(N @ R.T); s.A.append(A); s.F.append(F + s.n); s.n += len(V); return s
    # ---- forms
    def box(s, x, y, z, w, h, d, mat, b=.012, cut=.45):
        """middle of the bottom at x, y, z; b = soft edge; long sides are cut so that light can vary along them"""
        b = min(b, w / 3, h / 3, d / 3); V = []; F = []; n = 0; H = np.array([w / 2, h / 2, d / 2]); I = H - b
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3; nu, nv = max(1, math.ceil(2 * I[u] / cut)), max(1, math.ceil(2 * I[v] / cut))
            for sg in (1, -1):
                U, W = np.meshgrid(np.linspace(-I[u], I[u], nu + 1), np.linspace(-I[v], I[v], nv + 1), indexing='ij'); P = np.zeros((*U.shape, 3)); P[..., ax] = sg * H[ax]; P[..., u] = U; P[..., v] = W; i = np.arange(U.size).reshape(U.shape) + n; q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); q = q if sg > 0 else q[:, ::-1]; V.append(P.reshape(-1, 3)); F.append(q); n += U.size
        for ax in range(3 if b else 0):      # bevel strips along the twelve edges
            u, v = (ax + 1) % 3, (ax + 2) % 3; na = max(1, math.ceil(2 * I[ax] / cut)); t = np.linspace(-I[ax], I[ax], na + 1)
            for su in (1, -1):
                for sv in (1, -1):
                    P = np.zeros((na + 1, 2, 3)); P[..., ax] = t[:, None]; P[:, 0, u] = su * H[u]; P[:, 0, v] = sv * I[v]; P[:, 1, u] = su * I[u]; P[:, 1, v] = sv * H[v]; i = np.arange(2 * (na + 1)).reshape(-1, 2) + n; q = np.stack([i[:-1, 0], i[1:, 0], i[1:, 1], i[:-1, 1]], -1); q = q if su * sv < 0 else q[:, ::-1]; V.append(P.reshape(-1, 3)); F.append(q); n += P.size // 3
        V = np.concatenate(V) + [x, y + h / 2, z]; F = np.concatenate(F); F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); return s.add(V, F, mat, smooth=20)
    def lathe(s, x, y, z, prof, mat, n=28, smooth=38, sq=1.):
        """prof = (radius, height) from bottom to top"""
        P = np.array(prof, float); out = [P[0]]
        for a, b in zip(P[:-1], P[1:]): k = max(1, math.ceil(np.linalg.norm(b - a) / .4)); out += [a + (b - a) * i / k for i in range(1, k + 1)]
        P = np.array(out); t = np.linspace(0, 2 * np.pi, n, endpoint=False); G = np.stack([np.outer(P[:, 0], np.sin(t)), np.repeat(P[:, 1:], n, 1), np.outer(P[:, 0], np.cos(t)) * sq], -1); return s.sheet(G + [x, y, z], mat, True, smooth=smooth)
    def sheet(s, G, mat, close=False, flip=False, smooth=40):
        G = np.asarray(G, float); a, b = G.shape[:2]; i = np.arange(a * b).reshape(a, b); j = np.roll(i, -1, 1) if close else i[:, 1:]; i0 = i if close else i[:, :-1]; q = np.stack([i0[:-1], j[:-1], j[1:], i0[1:]], -1).reshape(-1, 4); f = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); return s.add(G.reshape(-1, 3), f[:, ::-1] if flip else f, mat, smooth=smooth)
    def tube(s, pts, r, mat, n=8, cap=True, close=False, smooth=50):
        P = np.array(pts, float); r = np.broadcast_to(np.asarray(r, float), len(P)); d = np.gradient(P, axis=0) if not close else np.roll(P, -1, 0) - np.roll(P, 1, 0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); up = np.eye(3)[np.argmin(np.abs(d).max(0))]; a = np.cross(d, up); a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); b = np.cross(d, a); t = np.linspace(0, 2 * np.pi, n, endpoint=False)
        R = [P[i] + r[i] * (np.outer(np.cos(t), a[i]) + np.outer(np.sin(t), b[i])) for i in range(len(P))]
        if close: R.append(R[0])
        elif cap: R = [np.tile(P[0], (n, 1))] + R + [np.tile(P[-1], (n, 1))]
        return s.sheet(R, mat, True, smooth=smooth)
    def ball(s, x, y, z, r, mat, n=16, m=11): r = np.broadcast_to(np.asarray(r, float), 3); t = np.linspace(0, np.pi, m); p = np.linspace(0, 2 * np.pi, n, endpoint=False); return s.sheet([[[x + r[0] * math.sin(a) * math.sin(b), y - r[1] * math.cos(a), z + r[2] * math.sin(a) * math.cos(b)] for b in p] for a in t], mat, True, smooth=80)
    def slab(s, poly, y0, y1, mat, axis='y', smooth=25):
        """a flat outline (convex or star-shaped about its middle) given thickness"""
        P = np.array(poly, float); c = P.mean(0); n = len(P); f = lambda p, h: np.insert(p, {'x': 0, 'y': 1, 'z': 2}[axis], h, 1); V = np.concatenate([f(P, y0), f(P, y1), f(c[None], y0), f(c[None], y1)]); i = np.arange(n); j = (i + 1) % n; F = np.concatenate([np.stack([i, j, j + n], 1), np.stack([i, j + n, i + n], 1), np.stack([j, i, np.full(n, 2 * n)], 1), np.stack([i + n, j + n, np.full(n, 2 * n + 1)], 1)])
        q = V[F]; vol = np.einsum('ij,ij->i', q[:, 0] - V.mean(0), np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])).sum(); return s.add(V, F if vol > 0 else F[:, ::-1], mat, smooth=smooth)

def shade(V, F, crease=40):
    """weld, then split wherever two faces meet at more than the crease angle"""
    key = np.round(V, 5); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); V = V[fi]; F = inv.ravel()[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); k = ar > 1e-10; F, fn, ar = F[k], fn[k], ar[k]; un = fn / ar[:, None]; ca = math.cos(math.radians(crease))
    # corners sorted by vertex; inside one vertex, group the faces that agree
    c = F.ravel(); fid = np.repeat(np.arange(len(F)), 3); o = np.argsort(c, kind='stable'); st = np.searchsorted(c[o], np.arange(len(V))); en = np.append(st[1:], len(o)); nv = []; nn = []; out = np.zeros(len(c), int)
    for v in range(len(V)):
        ids = o[st[v]:en[v]]; fs = fid[ids]; U = un[fs]; W = fn[fs]
        if len(ids) == 0: continue
        if len(ids) < 40 and (U @ U[0] > ca).all(): n = W.sum(0); out[ids] = len(nv); nv.append(v); nn.append(n); continue
        G = U @ U.T > ca; S = G @ W; S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-12); seen = {}
        for q, i in enumerate(ids):
            h = tuple(np.round(S[q], 1))
            if h not in seen: seen[h] = len(nv); nv.append(v); nn.append(S[q])
            out[i] = seen[h]
    N = np.array(nn); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); return V[nv], out.reshape(-1, 3), N

# ---- sculpting: distance fields turned into skins
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def cap(p, a, b, ra, rb): a, b = np.array(a, float), np.array(b, float); ab = b - a; t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def ell(p, c, r, yaw=0, pitch=0):
    q = p - np.array(c, float)
    if pitch: k, g = math.cos(pitch), math.sin(pitch); q = np.stack([q[..., 0] * k + q[..., 1] * g, -q[..., 0] * g + q[..., 1] * k, q[..., 2]], -1)
    q = q / np.array(r, float); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r)
_L = np.random.default_rng(3).random((64, 64, 64)).astype('f4')
def vn(p):
    from scipy.ndimage import map_coordinates
    return map_coordinates(_L, [p[..., 0] % 64, p[..., 1] % 64, p[..., 2] % 64], order=1, mode='grid-wrap')
def fb(p, o=3):
    s = 0; a = .5; t = 0
    for i in range(o): s = s + a * vn(p + 7.3 * i); t += a; a *= .5; p = p * 2.03
    return s / t
def carve(f, lo, hi, n, tris):
    from skimage.measure import marching_cubes
    lo, hi = np.array(lo, float), np.array(hi, float); st = (hi - lo).max() / n; d = np.ceil((hi - lo) / st).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[i] + st * np.arange(d[i]) for i in range(3)], indexing='ij'), -1); D = np.asarray(f(g), 'f4'); D[[0, -1]] = np.maximum(D[[0, -1]], .01); D[:, [0, -1]] = np.maximum(D[:, [0, -1]], .01); D[:, :, [0, -1]] = np.maximum(D[:, :, [0, -1]], .01)
    V, F, _, _ = marching_cubes(D, 0); V = V * st + lo; return thin(V, F, tris)
def thin(V, F, tris):
    """fewer triangles, but the smooth shading of the dense skin"""
    import bpy
    from scipy.spatial import cKDTree
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(n, F[:, i], fn) for i in range(3)]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); c = V.mean(0); vol = np.einsum('ij,ij->', V[F[:, 0]] - c, fn)
    if vol < 0: F = F[:, ::-1]; n = -n
    me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    if len(F) > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); M = e.to_mesh(); M.calc_loop_triangles(); v = np.array([q.co[:] for q in M.vertices]); f = np.array([t.vertices[:] for t in M.loop_triangles]); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); _, i = cKDTree(V).query(v, 4); N = n[i].mean(1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); return v, f, N

# ---- people cast as statues: any rigged person from the other games, posed, melted into one skin and thinned
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../../'
def person(path):
    b = open(ROOT + path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; T = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4', 5120: 'i1'}; K = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); k = K[a['type']]; return np.frombuffer(B, T[a['componentType']], a['count'] * k, o).reshape(-1, k)
    J = {}; par = {}; names = [q.get('name') for q in j['nodes']]
    for i, q in enumerate(j['nodes']):
        for c in q.get('children', []): par[names[c]] = names[i]
    sk = j['skins'][0]['joints']; bones = [names[i] for i in sk]
    def pos(m): t = np.array(j['nodes'][names.index(m)].get('translation', [0, 0, 0]), float); return t + (pos(par[m]) if m in par else 0)
    for m in bones: J[m] = pos(m)
    P = []
    for me in j['meshes']:
        for p in me['primitives']:
            w = acc(p['attributes']['WEIGHTS_0']).astype(float); w /= w.sum(1, keepdims=True); P.append(dict(mat=j['materials'][p['material']]['name'], v=acc(p['attributes']['POSITION']).astype(float), j=acc(p['attributes']['JOINTS_0']), w=w, f=acc(p['indices']).reshape(-1, 3).astype(int)))
    return dict(J=J, par=par, bones=bones, P=P)
def rotv(a, b):
    """the turn that takes direction a to direction b"""
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c < -.9999: return -np.eye(3) + 2 * np.outer([0, 0, 1], [0, 0, 1])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def eul(x, y, z): cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z); return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def cast(path, pose, tris=5200, vox=.016, skip=('eyebrows', 'eyelashes'), crop=None, only=None):
    """pose: turn = {bone: (x, y, z) added to its parent}, aim = {bone: direction the limb should point}, lift = move the hips"""
    import bpy
    M = person(path); J = M['J']; child = {'arm': 'fore', 'fore': 'hand', 'thigh': 'shin', 'shin': 'foot'}; R = {}; Q = {}
    for b in M['bones']:
        p = M['par'].get(b); Rp = R.get(p, np.eye(3)); r = Rp @ eul(*pose.get('turn', {}).get(b, (0, 0, 0)))
        if b in pose.get('aim', {}): r = rotv(r @ (J[child[b[:-1]] + b[-1]] - J[b]), np.array(pose['aim'][b], float)) @ r
        R[b] = r; Q[b] = Q[p] + Rp @ (J[b] - J[p]) if p in Q else J[b] + np.array(pose.get('lift', (0, 0, 0)), float)
    VV = []; FF = []; o = 0
    for p in M['P']:
        if p['mat'] in skip or only and p['mat'] not in only: continue
        v = np.zeros_like(p['v'])
        for k in range(4):
            for bi in np.unique(p['j'][:, k]): b = M['bones'][bi]; i = p['j'][:, k] == bi; v[i] += p['w'][i, k:k + 1] * ((p['v'][i] - J[b]) @ R[b].T + Q[b])
        VV.append(v); FF.append(p['f'] + o); o += len(v)
    V = np.concatenate(VV); F = np.concatenate(FF)
    if crop is not None: k = V[:, 1] > crop; F = F[k[F].all(1)]
    # pack every cloth and hair sheet into one solid with a signed distance grid
    from scipy.spatial import cKDTree
    a, b_, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; L = np.maximum(np.linalg.norm(b_ - a, axis=1), np.maximum(np.linalg.norm(c - a, axis=1), np.linalg.norm(c - b_, axis=1))); pts = [a, b_, c]; 
    for n in (1, 2, 3, 4, 6, 9):
        i = L > vox * .8 * n
        for u in np.linspace(0, 1, n + 1):
            for w in np.linspace(0, 1 - u, max(1, int((1 - u) * n) + 1)): pts.append(a[i] * (1 - u - w) + b_[i] * u + c[i] * w)
    P = np.concatenate(pts); lo = P.min(0) - 4 * vox; hi = P.max(0) + 4 * vox; d = np.ceil((hi - lo) / vox).astype(int); G = np.zeros(d, bool); G[tuple(((P - lo) / vox).astype(int).T)] = True
    from scipy.ndimage import binary_dilation, binary_erosion, binary_fill_holes, distance_transform_edt, gaussian_filter, label
    G = binary_dilation(G, iterations=2); G = binary_fill_holes(G)
    if crop is not None:
        for q in range(d[1]): G[:, q] = binary_fill_holes(G[:, q])      # a bust is open below: close it slice by slice
    G = binary_erosion(G, iterations=1); lb, n = label(G); 
    if n > 1: sz = np.bincount(lb.ravel()); sz[0] = 0; G = np.isin(lb, np.nonzero(sz > sz.max() * .02)[0])
    D = gaussian_filter(distance_transform_edt(~G) - distance_transform_edt(G), .75)
    from skimage.measure import marching_cubes
    v, f, _, _ = marching_cubes(D, 0); return thin(v * vox + lo + vox * .5, f, tris)
