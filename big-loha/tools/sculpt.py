"""Clay for the sea creatures: distance fields blended together, turned into meshes, thinned in Blender, with shade and
materials worked out per corner. Axes as in the game: x right, y up, z towards Loha (the way they face).
File: u32 header length, JSON header, normals i8x4, colours u8x4, [bones u8x4, weights u8x4], positions u16x3, indices u16/u32.
Colours: r = shade in folds, g = glow (weak spots, lights), b = main to accent colour, a = 0 skin, .33 shell or bone, .66 wet eye or pearl, 1 flesh."""
import json, struct, math, os, numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
LT = np.random.default_rng(3).random((64, 64, 64)).astype('f4')
def vn(p): return map_coordinates(LT, [p[..., 0] % 64, p[..., 1] % 64, p[..., 2] % 64], order=1, mode='grid-wrap')
def fbm(p, o=4):
    s = 0; a = .5; t = 0
    for i in range(o): s = s + a * vn(p + np.array([11.3, 5.1, 7.7]) * i); t += a; a *= .5; p = p * 2.03
    return s / t
def ridge(p, o=3):
    s = 0; a = .5; t = 0
    for i in range(o): s = s + a * (1 - np.abs(2 * vn(p + np.array([3.3, 9.1, 1.7]) * i) - 1)); t += a; a *= .5; p = p * 2.1
    return s / t
def cells(p, seed=0):
    """distance to scattered points: bumps, warts, barnacles. 0 at a point"""
    q = np.floor(p); f = p - q; d = np.full(p.shape[:-1], 9., 'f4')
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for k in (-1, 0, 1): c = q + (i, j, k); h = np.stack([LT[tuple((c + (s, seed, 0)).astype(int).transpose(-1, *range(c.ndim - 1)) % 64)] for s in (0, 17, 39)], -1); d = np.minimum(d, np.linalg.norm(np.array([i, j, k]) + .15 + .7 * h - f, axis=-1))
    return d
A = lambda *v: np.array(v, 'f4'); L = lambda v: np.linalg.norm(v, axis=-1)
def ell(p, c, r): r = A(*r); q = (p - A(*c)) / r; k = L(q); return k * (k - 1) / np.maximum(L(q / r), 1e-6)
def cap(p, a, b, ra, rb=None):
    a, b = A(*a), A(*b); rb = ra if rb is None else rb; d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return L(p - a - t[..., None] * d) - (ra + (rb - ra) * t)
def path(p, pts, rad):
    d = 1e9
    for i in range(len(pts) - 1): d = np.minimum(d, cap(p, pts[i], pts[i + 1], rad[i], rad[i + 1]))
    return d
def box(p, c, s, r=.3): q = np.abs(p - A(*c)) - A(*s) + r; return L(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def ab(p): p = p.copy(); p[..., 0] = np.abs(p[..., 0]); return p
def rx(p, d, c=(0, 0, 0)): d = math.radians(d); q = p - A(*c); return np.stack([q[..., 0], q[..., 1] * math.cos(d) + q[..., 2] * math.sin(d), -q[..., 1] * math.sin(d) + q[..., 2] * math.cos(d)], -1) + A(*c)
def rz(p, d, c=(0, 0, 0)): d = math.radians(d); q = p - A(*c); return np.stack([q[..., 0] * math.cos(d) + q[..., 1] * math.sin(d), -q[..., 0] * math.sin(d) + q[..., 1] * math.cos(d), q[..., 2]], -1) + A(*c)
def vnormals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], n)
    return N / np.maximum(L(N)[:, None], 1e-12)
def reduce(V, F, tris):
    import bpy
    if len(F) <= tris: return V, F
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True; M = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); M.calc_loop_triangles(); return np.array([x.co[:] for x in M.vertices]), np.array([t.vertices[:] for t in M.loop_triangles])
class Clay:
    """one part. add(f, k, b, g, a): shape f(p), softness k, colours. dent(f): carve. skin(f): fine relief added to everything"""
    def __init__(s, lo, hi, n=130, tris=4000): s.lo, s.hi, s.n, s.tris, s.L, s.cut, s.rel = lo, hi, n, tris, [], [], []
    def add(s, f, k=.5, b=0., g=0., a=0.): s.L.append((f, k, b, g, a)); return s
    def dent(s, f, k=.3, a=1., b=0., g=0.): s.cut.append((f, k, a, b, g)); return s
    def skin(s, f): s.rel.append(f); return s
    def field(s, p):
        d = None
        for f, k, *_ in s.L: e = f(p); d = e if d is None else smin(d, e, k)
        for f in s.rel: d = d + f(p)
        for f, k, *_ in s.cut: d = -smin(-d, f(p), k)
        return d
    def mesh(s, bone=0, weights=None, scale=1.):
        lo, hi = np.array(s.lo, float), np.array(s.hi, float); st = (hi - lo).max() / s.n; d = np.ceil((hi - lo) / st).astype(int) + 1; X = np.stack(np.meshgrid(*[(lo[i] + st * np.arange(d[i])).astype('f4') for i in range(3)], indexing='ij'), -1); D = s.field(X).astype('f4')
        for ax in range(3): q = [slice(None)] * 3; q[ax] = [0, -1]; D[tuple(q)] = np.maximum(D[tuple(q)], .01)
        V, F, _, _ = marching_cubes(D, 0.); V = V * st + lo; fn = vnormals(V, F); samp = lambda p: map_coordinates(D, ((p - lo) / st).T, order=1, mode='nearest')
        if np.mean(samp(V + fn * st)) < 0: F = F[:, ::-1]; fn = -fn
        v, f = reduce(V, F, s.tris); _, i = cKDTree(V).query(v, 5); n = fn[i].mean(1); n /= np.maximum(L(n)[:, None], 1e-9); z = vnormals(v, f); n = np.where((n * z).sum(1, keepdims=True) < .2, z, n); size = (hi - lo).max(); ao = np.ones(len(v))
        for q in (.012, .03, .07, .13): e = q * size; ao -= .30 * np.clip(1 - samp(v + n * e) / e, 0, 1)
        ao = np.clip(ao, .10, 1); p = v.astype('f4'); E = np.stack([q[0](p) for q in s.L], 1); w = np.exp(-np.clip((E - E.min(1, keepdims=True)) / (size * .006), 0, 30)); w /= w.sum(1, keepdims=True); col = lambda j: (w * np.stack([q[j](p) if callable(q[j]) else np.full(len(p), q[j]) for q in s.L], 1)).sum(1); b, g = col(2), col(3); a = np.array([q[4] for q in s.L])[E.argmin(1)]
        for c, k, ca, cb, cg in s.cut: m = c(p) < size * .012; a[m] = ca; b[m] = cb; g[m] = cg
        W = np.zeros((len(v), 64)); 
        if weights: W = weights(v)
        else: W[:, bone] = 1
        return [v * scale, n, np.stack([ao, np.clip(g, 0, 1), np.clip(b, 0, 1), a], 1), f, W]
def tube(pts, rad, bone=0, n=6, b=0., g=0., a=0., weights=None):
    pts = np.array(pts, float); m = len(pts); d = np.gradient(pts, axis=0); d /= L(d)[:, None]; up = np.array([0, 1, 0.]) if abs(d[0][1]) < .9 else np.array([0, 0, 1.]); u = np.cross(d, up); u /= L(u)[:, None]; w = np.cross(d, u); t = np.linspace(0, 2 * np.pi, n, endpoint=False); r = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(np.atleast_1d(rad))), np.atleast_1d(rad)); N = np.cos(t)[None, :, None] * u[:, None] + np.sin(t)[None, :, None] * w[:, None]; V = (pts[:, None] + N * r[:, None, None]).reshape(-1, 3); F = []
    for i in range(m - 1):
        for k in range(n): q, z = i * n + k, i * n + (k + 1) % n; F += [(q, z, z + n), (q, z + n, q + n)]
    F = np.array(F); N = N.reshape(-1, 3)
    if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    W = np.zeros((len(V), 64)); W[:, bone] = 1; return [V, N, np.tile([.9, g, b, a], (len(V), 1)).astype(float), F, weights(V) if weights else W]
def flip(m, bone_map):
    V, N, C, F, W = m; S = np.array([-1, 1, 1]); w = W.copy(); w[:] = 0
    for i in range(W.shape[1]): w[:, bone_map.get(i, i)] += W[:, i]
    return [V * S, N * S, C, F[:, ::-1], w]
def save(path, parts, bones, **extra):
    o = 0; V, N, C, F, W = [], [], [], [], []
    for v, n, c, f, w in parts: V.append(v); N.append(n); C.append(c); F.append(np.asarray(f) + o); W.append(w); o += len(v)
    V, N, C, F, W = map(np.concatenate, (V, N, C, F, W)); mn, mx = V.min(0), V.max(0); wide = len(V) > 65535; h = json.dumps(dict(v=len(V), t=len(F), min=mn.tolist(), max=mx.tolist(), skin=1, bones=bones, wide=int(wide), **extra), separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); n8 = np.zeros((len(V), 4), 'i1'); n8[:, :3] = np.round(np.clip(N, -1, 1) * 127); ix = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ix, 1); w /= w.sum(1, keepdims=True); wi = np.floor(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
    open(path, 'wb').write(struct.pack('<I', len(h)) + h + n8.tobytes() + np.round(np.clip(C, 0, 1) * 255).astype('u1').tobytes() + ix.astype('u1').tobytes() + wi.astype('u1').tobytes() + np.round((V - mn) / (mx - mn) * 65535).astype('<u2').tobytes() + F.astype('<u4' if wide else '<u2').tobytes()); print(os.path.basename(path), len(V), 'verts', len(F), 'tris', os.path.getsize(path) // 1024, 'KB', flush=True)
