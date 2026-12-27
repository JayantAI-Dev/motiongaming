"""Every sculpted shape in the game, made from maths: sea stacks, arches, boulders, the jet ski, its rider, the dolphin.
Rocks, rider: distance fields turned into meshes. Jet ski, dolphin: smooth skins stretched over cross-sections.
  python shapes.py out_dir [rocks] [ski] [rider] [dolphin]      (needs numpy, scipy, scikit-image, bpy for mesh reduction)
File: u32 header length, JSON header, positions u16x3, normals i8x4, colours u8x4, [bones u8x4, weights u8x4], indices u16.
Colour channels: r = daylight that reaches the spot, g = plants or accent, b = part number, a = free."""
import sys, json, struct, math, numpy as np
from scipy.ndimage import map_coordinates
def reduce(V, F, tris):
    import bpy
    if len(F) <= tris: return V, F
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); M = e.to_mesh(); M.calc_loop_triangles(); v = np.array([x.co[:] for x in M.vertices]); f = np.array([t.vertices[:] for t in M.loop_triangles]); e.to_mesh_clear(); return v, f
def write(path, V, N, C, F, extra=None, W=None):
    mn, mx = V.min(0), V.max(0); hd = dict(v=len(V), t=len(F), min=mn.tolist(), max=mx.tolist(), skin=W is not None, **(extra or {})); h = json.dumps(hd, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); q = np.round((V - mn) / np.maximum(mx - mn, 1e-9) * 65535).astype('<u2'); n = np.zeros((len(V), 4), 'i1'); n[:, :3] = np.round(np.clip(N, -1, 1) * 127)
    b = struct.pack('<I', len(h)) + h + n.tobytes() + np.round(np.clip(C, 0, 255)).astype('u1').tobytes()
    if W is not None: ix = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ix, 1); w = w / w.sum(1, keepdims=True); wi = np.floor(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); b += ix.astype('u1').tobytes() + wi.astype('u1').tobytes()
    b += q.tobytes() + F.astype('<u2').tobytes(); open(path, 'wb').write(b); print(path.split('/')[-1], len(V), 'verts', len(F), 'tris', len(b) // 1024, 'KB', flush=True)
def vnormals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
# ---- noise on arrays
def lattice(seed): return np.random.default_rng(seed).random((64, 64, 64)).astype('f4')
LT = lattice(3)
def vn(x, y, z): return map_coordinates(LT, [np.asarray(x) % 64, np.asarray(y) % 64, np.asarray(z) % 64], order=1, mode='grid-wrap')
def fbm(x, y, z, o=4, g=2.03):
    s = 0; a = .5; t = 0
    for i in range(o): s = s + a * vn(x + 11.3 * i, y + 5.1 * i, z + 7.7 * i); t += a; a *= .5; x, y, z = x * g, y * g, z * g
    return s / t
def ridge(x, y, z, o=4):
    s = 0; a = .5; t = 0
    for i in range(o): s = s + a * (1 - np.abs(2 * vn(x + 3.3 * i, y + 9.1 * i, z + 1.7 * i) - 1)); t += a; a *= .5; x, y, z = x * 2.1, y * 2.1, z * 2.1
    return s / t
def mc(f, lo, hi, n):
    from skimage.measure import marching_cubes
    lo, hi = np.array(lo, float), np.array(hi, float); st = (hi - lo).max() / n; d = np.ceil((hi - lo) / st).astype(int) + 1; g = np.meshgrid(*[lo[i] + st * np.arange(d[i]) for i in range(3)], indexing='ij'); D = f(*g); D = np.asarray(D, 'f4'); D[[0, -1]] = np.maximum(D[[0, -1]], .01); D[:, [0, -1]] = np.maximum(D[:, [0, -1]], .01); D[:, :, [0, -1]] = np.maximum(D[:, :, [0, -1]], .01); V, F, _, _ = marching_cubes(D, 0.); V = V * st + lo; F = F[:, ::-1]
    N = vnormals(V, F); c = V.mean(0); 
    if np.sum(N * (V - c)) < 0: F = F[:, ::-1]
    samp = lambda p: map_coordinates(D, ((p - lo) / st).T, order=1, mode='nearest'); return V, F, samp, st
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)

# ---- sea stacks. 1 unit = 1 metre at scale 1; water line at y = 0, roots reach below it
def rock(name, f, lo, hi, n, tris, spots=0, seed=1, low=0):
    V, F, S, st = mc(f, lo, hi, n)
    if low: skin(name + 'l', V, F, S, hi, low, 0, seed); skin(name + 'm', V, F, S, hi, tris // 3, 0, seed)
    skin(name, V, F, S, hi, tris, spots, seed)
def skin(name, V, F, S, hi, tris, spots, seed):
    Vd, Fd = reduce(V, F, tris); hn = vnormals(V, F)
    from scipy.spatial import cKDTree
    k = cKDTree(V); _, i = k.query(Vd, 6); N = hn[i].mean(1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); fn = vnormals(Vd, Fd); N = np.where((N * fn).sum(1, keepdims=True) < .2, fn, N)
    size = max(hi[1], 4) ; ao = np.ones(len(Vd))
    for q in (.02, .05, .11, .2): d = q * size; ao -= .34 * np.clip(1 - S(Vd + N * d + [0, d * .35, 0]) / d, 0, 1)
    ao = np.clip(ao, .12, 1); nz = fbm(Vd[:, 0] / size * 9, Vd[:, 1] / size * 9, Vd[:, 2] / size * 9, 3); up = N[:, 1]; moss = np.clip((up - .30 + (nz - .5) * 1.5) * 2.6, 0, 1) * np.clip((Vd[:, 1] - size * .09) / (size * .06), 0, 1)
    C = np.stack([ao * 255, moss * 255, nz * 255, np.zeros(len(Vd))], 1); ex = {}
    if spots:       # where bushes and palms can hold on
        r = np.random.default_rng(seed); a = np.linalg.norm(np.cross(Vd[Fd[:, 1]] - Vd[Fd[:, 0]], Vd[Fd[:, 2]] - Vd[Fd[:, 0]]), axis=1); w = a * np.maximum(moss[Fd].mean(1), 0) ** 1.5; w /= w.sum(); P = []
        for j in r.choice(len(Fd), 4000, p=w):
            u, v = sorted(r.random(2)); b = Fd[j]; p = Vd[b[0]] * u + Vd[b[1]] * (v - u) + Vd[b[2]] * (1 - v); nn = N[b].mean(0)
            if len(P) < spots and all(np.linalg.norm(p - x[:3]) > size * .055 for x in P): P.append([*p, *nn])
        ex['spots'] = np.round(np.array(P), 2).tolist()
    write(f'{OUT}/{name}.bin', Vd, N, C, Fd, ex)
def stack(seed, H, R, lean=0., tops=1, foot=1.):
    r = np.random.default_rng(seed); T = [(r.uniform(-.45, .45) * R * (i > 0), r.uniform(-.45, .45) * R * (i > 0), H * (1 if i == 0 else r.uniform(.45, .8)), R * (1 if i == 0 else r.uniform(.45, .7))) for i in range(tops)]; o = seed * 13.7
    def f(x, y, z):
        s = R * .9; wx = x + (fbm(x / s + o, y / s * .5, z / s, 3) - .5) * R * .7; wz = z + (fbm(x / s + 9, y / s * .5 + o, z / s, 3) - .5) * R * .7; d = 1e9
        for (cx, cz, h, rr) in T:
            t = np.clip(y / h, -1, 1.3); pr = rr * (1.02 - .34 * np.clip(t, 0, 1) ** 1.6 - .62 * np.clip((t - .72) / .33, 0, 1.2) ** 2.2); notch = np.exp(-((y - 1.1) / 1.5) ** 2) * .13 * rr * foot; pr = pr - notch + np.clip(-y, 0, 9) * .22
            q = np.hypot(wx - cx - lean * y, wz - cz); dd = np.maximum((q - pr) * .85, (y - h) * .8); d = smin(d, dd, rr * .16) if not np.isscalar(d) else dd
        flute = ridge(wx / 3.4 + o, y / 26., wz / 3.4, 3); led = ridge(wx / 14 + o, y / 3.6 + fbm(x / 9, 0 * y, z / 9, 2) * 1.6, wz / 14, 3); fine = fbm(x / 1.6, y / 2.2, z / 1.6, 3)
        k = R / 9.; return d + (flute - .62) * 2.3 * k + (led - .6) * 1.7 * k + (fine - .5) * .9 * k
    return f
def rocks():
    for i, (s, H, R, l, t) in enumerate([(4, 46, 11, .03, 2), (7, 34, 13, -.02, 3), (12, 58, 12, .05, 2), (21, 24, 12, 0, 3)]):
        rock(f'stack{i}', stack(s, H, R, l, t), (-R * 2.1, -7, -R * 2.1), (R * 2.1 + H * .06, H * 1.12, R * 2.1), 150, 3600, 70, s, 460)
    A = stack(31, 30, 34, 0, 1, .4)
    def arch(x, y, z):      # a long wall with a gate through it: 26 m wide, 15 m high
        o = 5.; w = (fbm(x / 9 + o, y / 9, z / 9, 3) - .5) * 5; th = 7.5 + 2.6 * np.clip((14 - y) / 14, -1, 1) + 5 * np.exp(-((np.abs(x) - 24) / 11) ** 2); top = 27 + 7 * np.sin(x * .11 + 1.2) - (np.abs(x) / 40) ** 4 * 26; wall = np.maximum(np.maximum(np.abs(z + w) - th, (y - top) * .7), np.abs(x) - 41); e = smin(wall, 9e9 * 0 + np.maximum(np.abs(z + w) - th, wall), 2.); hx, hy = x + w * .5, y + w * .35; hole = (np.sqrt((hx / 14.5) ** 2 + (np.maximum(hy, -99) / 16.) ** 2) - 1) * 14; hole = np.where(hy < 0, np.abs(hx) - 14.5, hole)
        d = np.maximum(e, -hole); flute = ridge(x / 3.6 + o, y / 24, z / 3.6, 3); led = ridge(x / 16, y / 3.8 + fbm(x / 9, 0 * y, z / 9, 2) * 1.6, z / 16, 3); return d + (flute - .62) * 2.2 + (led - .6) * 1.7 + (fbm(x / 1.7, y / 2.2, z / 1.7, 3) - .5) * .9
    rock('arch', arch, (-46, -7, -20), (46, 41, 20), 210, 5200, 80, 5, 900)
    for i, s in enumerate((3, 8)):
        def bl(x, y, z, s=s): return np.sqrt(x ** 2 + (y * 1.35) ** 2 + (z * 1.15) ** 2) - 2.1 + (ridge(x / 2.2 + s, y / 2.2, z / 2.2, 3) - .6) * 1.5 + (fbm(x / .7 + s, y / .7, z / .7, 3) - .5) * .5
        rock(f'boulder{i}', bl, (-3.3, -2.6, -3.3), (3.3, 2.6, 3.3), 60, 420)

# ---- skins over cross-sections
def pch(zk, vk, z):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(zk, np.array(vk, float), axis=0)(z)
class Mesh:
    def __init__(s): s.V = []; s.F = []; s.P = []; s.G = []; s.n = 0
    def grid(s, G, part, close=False, flip=False, g=0):
        """G: rows x cols x 3"""
        G = np.asarray(G, float); a, b = G.shape[:2]; i = np.arange(a * b).reshape(a, b) + s.n; j = np.roll(i, -1, 1) if close else i[:, 1:]; i0 = i if close else i[:, :-1]; q = np.stack([i0[:-1], j[:-1], j[1:], i0[1:]], -1).reshape(-1, 4); f = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); f = f[:, ::-1] if flip else f; s.V.append(G.reshape(-1, 3)); s.F.append(f); s.P.append(np.full(a * b, part)); s.G.append(np.full(a * b, g, float)); s.n += a * b
    def tube(s, pts, r, part, n=10, cap=True):
        pts = np.array(pts, float); r = np.broadcast_to(r, len(pts)); d = np.gradient(pts, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); up = np.array([0, 1, 0.]) if abs(d[0][1]) < .9 else np.array([0, 0, 1.]); a = np.cross(d, up); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(d, a); t = np.linspace(0, 2 * np.pi, n, endpoint=False); R = [pts[i] + r[i] * (np.outer(np.cos(t), a[i]) + np.outer(np.sin(t), b[i])) for i in range(len(pts))]
        if cap: R = [np.tile(pts[0], (n, 1))] + R + [np.tile(pts[-1], (n, 1))]
        s.grid(R, part, close=True)
    def ball(s, c, r, part, n=14, m=10):
        t = np.linspace(0, np.pi, m); p = np.linspace(0, 2 * np.pi, n, endpoint=False); s.grid([[[c[0] + r[0] * math.sin(a) * math.cos(b), c[1] + r[1] * math.cos(a), c[2] + r[2] * math.sin(a) * math.sin(b)] for b in p] for a in t], part, close=True, flip=True)
    def out(s, crease=38):
        """weld, face everything outward by part, split sharp edges"""
        V = np.concatenate(s.V); F = np.concatenate(s.F); P = np.concatenate(s.P); G = np.concatenate(s.G); key = np.concatenate([np.round(V, 4), P[:, None]], 1); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); V, P, G = V[fi], P[fi], G[fi]; F = inv[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); ok = ar > 1e-10; F, fn = F[ok], fn[ok]; un = fn / np.linalg.norm(fn, axis=1, keepdims=True)
        inc = [[] for _ in V]
        for i, f in enumerate(F):
            for k in f: inc[k].append(i)
        nv, nn, nf, seen = [], [], F.copy(), {}; ca = math.cos(math.radians(crease))
        for i, f in enumerate(F):
            for c in range(3):
                k = f[c]; m = [j for j in inc[k] if un[j] @ un[i] > ca]; n = fn[m].sum(0); n /= max(np.linalg.norm(n), 1e-12); h = (k, *np.round(n, 2)); 
                if h not in seen: seen[h] = len(nv); nv.append(k); nn.append(n)
                nf[i, c] = seen[h]
        nv = np.array(nv); return V[nv], np.array(nn), P[nv], G[nv], nf
def mir(half): half = np.asarray(half); L = half[:, ::-1].copy(); L[..., 0] *= -1; return np.concatenate([L[:, :-1], half], 1)      # half: rows x cols, col 0 on the centre line
def dense(row, k):
    """adds points on each straight part of a section; k = points per part"""
    out = []; 
    for a, b, n in zip(row[:-1], row[1:], k): out += [a + (b - a) * i / n for i in range(n)]
    return np.array(out + [row[-1]])
def occl(V, N, n=48, far=1.2):
    """daylight per vertex, by casting rays at the mesh itself (Blender's BVH)"""
    return None
def ski():
    for lod in (0, 1):
        M = Mesh(); nz = 54 if lod == 0 else 20; z = np.linspace(-1.62, 1.72, nz); z = np.concatenate([z[:-1], [1.72]])
        K = [-1.62, -.6, .3, .9, 1.3, 1.56, 1.72]
        keel = pch(K, [-.20, -.24, -.25, -.19, -.04, .13, .29], z); cx = pch(K, [.46, .51, .52, .44, .29, .14, .02], z); cy = pch(K, [-.10, -.11, -.10, -.02, .09, .20, .305], z); gx = pch(K, [.55, .60, .61, .55, .40, .225, .035], z); gy = pch(K, [.13, .13, .16, .23, .285, .325, .345], z)
        # hull: two flats and a hard chine, then flared sides
        rows = [dense(np.array([[0, keel[i], z[i]], [cx[i] * .52, keel[i] * .62 + cy[i] * .38 - .012, z[i]], [cx[i] * .56, keel[i] * .56 + cy[i] * .44 + .012, z[i]], [cx[i], cy[i], z[i]], [cx[i] + .035 * min(1, cx[i] * 6), cy[i] + .02, z[i]], [gx[i] * .97, cy[i] * .4 + gy[i] * .6 - .02, z[i]], [gx[i], gy[i] - .025, z[i]]]), (2, 1, 2, 1, 3, 1) if lod == 0 else (1, 1, 1, 1, 1, 1)) for i in range(nz)]
        M.grid(mir(rows), 0)
        M.grid(mir([[[0, keel[0], z[0]], [0, keel[0], z[0]]], [[0, .02, z[0]], [.3, .0, z[0]]]]), 0) if False else None
        st = np.array(mir(rows)[0]); M.grid(np.stack([st, st * [1, 0, 1] + [0, .13, 0]]), 1, flip=True)           # transom
        # rubber bumper all round
        for s in (1, -1): M.tube([[s * (gx[i] + .006), gy[i], z[i]] for i in range(nz)], .034, 1, 8 if lod == 0 else 5)
        # deck: rim, foot wells, pedestal, and the hood that grows out of it
        w = pch([-1.62, -1.34, -1.24, .10, .42, .62, 1.72], [0, 0, 1, 1, .7, 0, 0], z); top = pch([-1.62, -1.3, -1.2, -.2, .25, .48, .66, .95, 1.3, 1.58, 1.72], [.17, .19, .30, .33, .40, .62, .665, .60, .475, .375, .35], z); pw = pch([-1.62, -1.2, .2, .5, .8, 1.3, 1.72], [.36, .24, .21, .25, .27, .16, .01], z)
        rows = []
        for i in range(nz):
            g, y, t, p, k = gx[i], gy[i], top[i], min(pw[i], gx[i] * .7), w[i]; xo = g - .075 * min(1, g * 3); mid = (xo + p) / 2; well = y + .02 + (t - y) * .10; fl = well * (1 - k) + .015 * k; sh = (y + t) / 2 * (1 - k) + .05 * k
            rows.append(dense(np.array([[0, t + .012, z[i]], [p * .45, t + .010, z[i]], [p * .62, t - .022 * (1 - k), z[i]], [p, t - .055, z[i]], [p + (xo - p) * .22 + .02 * k, sh * (1 - k) + (fl + .03) * k, z[i]], [p + (xo - p) * .34, fl * k + (y * .72 + t * .28) * (1 - k), z[i]], [xo - .02 * k, fl * k + (y + .03) * (1 - k), z[i]], [xo, y + .035, z[i]], [g, y + .012, z[i]]]), (2, 1, 2, 3, 1, 2, 1, 1) if lod == 0 else (1, 1, 1, 1, 1, 1, 1, 1)))
        M.grid(mir(rows), 2, flip=True)
        st = np.array(mir(rows)[0]); M.grid(np.stack([st, st * [1, 0, 1] + [0, .13, 0]]), 1)
        # seat: two cushions with a step
        zs = np.linspace(-1.12, .34, 26 if lod == 0 else 9); y = pch([-1.12, -1.02, -.75, -.42, -.34, -.1, .2, .34], [.40, .60, .635, .60, .555, .54, .60, .62], zs); wd = pch([-1.12, -.9, -.4, .1, .34], [.13, .19, .185, .15, .11], zs); rows = []
        for i in range(len(zs)): e = min(1, (i + .0) / 1.5, (len(zs) - 1 - i) / 1.5); a = np.linspace(0, np.pi / 2, 7 if lod == 0 else 4); rows.append([[wd[i] * np.sin(t) ** .7 * (.75 + .25 * e), .30 + (y[i] - .30) * np.cos(t) ** .45 * (.8 + .2 * e), zs[i]] for t in a])
        M.grid(mir(rows), 3, flip=True)
        # steering: cowl, screen, bar, grips, mirrors
        zc = np.linspace(.30, .92, 12 if lod == 0 else 6); yc = pch([.30, .42, .60, .78, .92], [.66, .86, .84, .73, .62], zc); wc = pch([.30, .45, .7, .92], [.10, .17, .19, .10], zc); a = np.linspace(0, np.pi / 2, 6 if lod == 0 else 4)
        M.grid(mir([[[wc[i] * np.sin(t) ** .75, .50 + (yc[i] - .50) * np.cos(t) ** .55, zc[i]] for t in a] for i in range(len(zc))]), 4, flip=True)
        zc = np.linspace(.56, .86, 7 if lod == 0 else 4); M.grid(mir([[[(.17 - .06 * (q - .56) / .3) * np.sin(t), .74 + (.30 - .28 * ((q - .56) / .3) ** .8) * np.cos(t) ** .7, q + .02 * np.sin(t) ** 2 * -1] for t in a] for q in zc]), 6, flip=True)
        for s in (1, -1):
            M.tube([[0, .88, .44], [s * .16, .90, .42], [s * .24, .90, .39]], .020, 5, 7 if lod == 0 else 5); M.tube([[s * .24, .90, .39], [s * .42, .895, .33]], .027, 1, 8 if lod == 0 else 5)
            if lod == 0:
                M.tube([[s * .36, .915, .40], [s * .27, .92, .455]], .010, 5, 6); M.tube([[s * .30, .70, .74], [s * .40, .78, .72]], .016, 1, 6); M.ball([s * .455, .80, .70], [.085, .055, .045], 0, 10, 8); M.ball([s * .455, .80, .668], [.070, .042, .025], 6, 10, 6)
                M.tube([[s * .575, .03, -1.35], [s * .60, .02, -1.0], [s * .585, .03, -.7]], [.03, .045, .02], 1, 8)          # sponsons
                for q in range(3): M.tube([[s * (.40 - q * .035), .37 + q * .025, .92 + q * .075], [s * (.33 - q * .035), .405 + q * .025, 1.0 + q * .075]], .011, 1, 5)    # vents
        M.tube([[0, -.10, -1.50], [0, -.09, -1.74]], [.12, .085], 1, 12 if lod == 0 else 6); M.ball([0, .24, -1.45], [.03, .05, .03], 5, 8, 6)
        if lod == 0: M.ball([0, .885, .50], [.085, .045, .06], 1, 12, 8); M.tube([[-.30, .30, -1.38], [-.24, .36, -1.34], [0, .38, -1.33], [.24, .36, -1.34], [.30, .30, -1.38]], .018, 1, 7)
        V, N, P, G, F = M.out(34); C = np.zeros((len(V), 4)); C[:, 0] = light(V, N, F) * 255; C[:, 2] = P * 25; write(f'{OUT}/ski{lod}.bin', V, N, C, F)
def light(V, N, F, n=40, far=.9, ground=None):
    import bpy; from mathutils.bvhtree import BVHTree
    T = BVHTree.FromPolygons(V.tolist(), F.tolist()); r = np.random.default_rng(1); D = r.normal(size=(n, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); o = np.zeros(len(V))
    for i in range(len(V)):
        s = w = 0
        for d in D:
            c = d @ N[i]; d = d if c > 0 else -d; c = abs(c) * (1 + .5 * d[1]); w += c; h = T.ray_cast((V[i] + N[i] * .006).tolist(), d.tolist(), far); s += c * (1 if h[0] is None else min(1, h[3] / far) ** .8 * .6)
        o[i] = s / w
    return np.clip(o, .08, 1)

# ---- the rider, modelled in the riding position (so bending stays small). Origin = hips.
BONES = ['hips', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR']
def rider():
    J = dict(hips=[0, 0, 0], chest=[0, .20, .05], head=[0, .50, .16], armL=[.185, .43, .13], foreL=[.285, .20, .30], handL=[.31, .265, .545], thighL=[.095, -.01, .03], shinL=[.215, -.03, .43], footL=[.235, -.44, .33], toeL=[.245, -.50, .53]); J = {k: np.array(v, float) for k, v in J.items()}
    for k in list(J):
        if k.endswith('L'): J[k[:-1] + 'R'] = J[k] * [-1, 1, 1]
    def cap(p, a, b, ra, rb): ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
    def ell(p, c, r): q = (p - c) / r; k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r)
    def P(x, y, z): return np.stack([x, y, z], -1)
    ab = lambda p: np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)
    up = (J['head'] - J['chest']); up = up / np.linalg.norm(up); fw = np.array([0, -up[2], up[1]])
    def body(x, y, z):
        p = ab(P(x, y, z)); d = ell(p, np.array([0, .0, -.015]), np.array([.165, .125, .135])); d = smin(d, ell(p, np.array([0, .13, .025]), np.array([.142, .15, .105])), .06); d = smin(d, ell(p, np.array([0, .34, .09]), np.array([.175, .17, .115])), .07); d = smin(d, cap(p, np.array([0, .40, .12]), np.array([0, .55, .165]), .062, .055), .04)
        a = cap(p, J['armL'], J['foreL'], .062, .046); a = smin(a, ell(p, J['armL'] + [-.004, .005, 0], np.array([.072, .072, .07])), .03); a = smin(a, cap(p, J['foreL'], J['handL'], .047, .032), .02); d = smin(d, a, .045)
        l = cap(p, J['thighL'], J['shinL'], .092, .060); l = smin(l, ell(p, (J['thighL'] + J['shinL']) / 2 + [0, -.015, -.03], np.array([.082, .085, .16])), .04); l = smin(l, cap(p, J['shinL'], J['footL'], .057, .040), .03); l = smin(l, ell(p, J['shinL'] + [.004, -.14, -.045], np.array([.052, .12, .056])), .03); return smin(d, l, .05) + (fbm(x * 22, y * 22, z * 22, 2) - .5) * .006
    def vest(x, y, z):
        p = ab(P(x, y, z)); o = np.array([0, .30, .075]); q = p - o; u = q @ up; f = q @ fw; w = p[..., 0]; r = np.sqrt((np.maximum(w - .055, 0) / .135) ** 2 + (f / .148) ** 2); sh = (r - 1) * .14; sh = np.maximum(sh, np.abs(u + .005) - .205); arm = np.linalg.norm(p - J['armL'] - [.02, -.01, 0], axis=-1) - .098; neck = np.sqrt((w / .085) ** 2 + ((f - .01) / .09) ** 2) - 1; d = np.maximum(sh, -arm); d = np.maximum(d, np.where(u > .1, -neck * .085, -9)); 
        for c in (-.13, -.045, .04, .125): d = d + .010 * np.exp(-((u - c) / .010) ** 2)
        return d + .012 * np.exp(-(w / .008) ** 2) * (f > 0)
    H = J['head'] + [0, .155, .035]
    def helmet(x, y, z):
        p = P(x, y, z) - H; d = ell(p, np.array([0, .012, -.012]), np.array([.126, .142, .152])); jaw = ell(p, np.array([0, -.062, .045]), np.array([.100, .078, .118])); d = smin(d, jaw, .035); vis = np.maximum(np.maximum(np.abs(p[..., 1] - .012 + p[..., 2] * .05) - .046, -(p[..., 2] - .035)), np.abs(p[..., 0]) - .115); d = np.maximum(d, -(np.maximum(vis, -(d + .012)))); d = np.maximum(d, -(ell(p, np.array([0, -.13, -.02]), np.array([.085, .07, .095])))); fin = np.maximum(np.maximum(np.abs(p[..., 0]) - .012, np.abs(p[..., 1] - .128) - .018), np.abs(p[..., 2] + .06) - .06); return smin(d, fin, .02)
    def visor(x, y, z): p = P(x, y, z) - H; d = ell(p, np.array([0, .012, -.012]), np.array([.120, .136, .146])); return np.maximum(d, np.maximum(np.abs(p[..., 1] - .012 + p[..., 2] * .05) - .055, -(p[..., 2] - .02)))
    def glove(x, y, z): p = ab(P(x, y, z)); h = J['handL']; d = ell(p, h + [-.004, .004, .025], np.array([.052, .042, .050])); d = smin(d, cap(p, h + [-.045, -.005, .055], h + [.045, .0, .05], .024, .022), .02); t = cap(p, h + [-.035, .0, .01], h + [-.045, -.028, .04], .016, .014); return smin(smin(d, t, .012), cap(p, h - (h - J['foreL']) * .22, h, .042, .036), .015)
    def boot(x, y, z): p = ab(P(x, y, z)); f, t = J['footL'], J['toeL']; d = cap(p, f + [0, -.035, -.02], t, .050, .040); d = smin(d, cap(p, f + [0, .10, .01], f + [0, -.03, 0], .049, .050), .03); return np.maximum(d, -(p[..., 1] - (-.545)))
    parts = [(body, 0, (-.42, -.56, -.2), (.42, .62, .66), 150, 5200, 1500), (vest, 1, (-.24, .02, -.14), (.24, .60, .32), 84, 2300, 620), (helmet, 2, (-.16, .46, -.02), (.16, .86, .40), 76, 2600, 560), (visor, 3, (-.15, .52, .1), (.15, .80, .40), 50, 420, 90), (glove, 4, (.2, .15, .38), (.42, .38, .68), 60, 600, 130), (boot, 5, (.15, -.60, .2), (.34, -.25, .62), 50, 420, 110)]; hi = {}
    for lod in (0, 1):
        VV, NN, CC, FF, WW = [], [], [], [], []; o = 0
        for (f, pid, lo, up_, n, t0, t1) in parts:
            if pid not in hi: hi[pid] = mc(f, lo, up_, n)
            V, F, S, st = hi[pid]; hn = vnormals(V, F); v, fc = reduce(V, F, t0 if lod == 0 else t1); from scipy.spatial import cKDTree; _, i = cKDTree(V).query(v, 5); nn = hn[i].mean(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
            if pid > 3: v = np.concatenate([v, v * [-1, 1, 1]]); nn = np.concatenate([nn, nn * [-1, 1, 1]]); fc = np.concatenate([fc, fc[:, ::-1] + len(v) // 2])
            seg = {'hips': (J['hips'] - [0, .05, 0], J['chest'] - [0, .06, 0], .15), 'chest': (J['chest'] + [0, .06, .02], J['head'] - [0, .06, .02], .17), 'head': (J['head'] + [0, .05, .01], H, .12)}
            for s in 'LR': seg.update({'arm' + s: (J['arm' + s], J['fore' + s], .06), 'fore' + s: (J['fore' + s], J['hand' + s], .045), 'thigh' + s: (J['thigh' + s] * .55 + J['shin' + s] * .45, J['shin' + s], .085), 'shin' + s: (J['shin' + s], J['foot' + s], .055)})
            D = np.stack([np.maximum(cap(v, a, b, r, r), -.03) for a, b, r in (seg[k] for k in BONES)], 1)
            for k, b in enumerate(BONES):
                if b[-1] in 'LR': D[(v[:, 0] * (1 if b[-1] == 'L' else -1)) < -.02, k] = 9
            if pid == 0: D[:, 2] += .05
            W = np.exp(-(D - D.min(1, keepdims=True)) / .016); 
            if pid in (2, 3): W[:] = 0; W[:, 2] = 1
            if pid == 1: W[:] = 0; h = np.clip((v[:, 1] - .10) / .12, 0, 1); W[:, 1] = h; W[:, 0] = 1 - h
            if pid in (4, 5): W[:] = 0; k = BONES.index('foreL' if pid == 4 else 'shinL'); W[v[:, 0] > 0, k] = 1; W[v[:, 0] < 0, k + 2] = 1
            W[W < .02] = 0; W /= W.sum(1, keepdims=True); VV.append(v); NN.append(nn); CC.append(np.full(len(v), pid)); FF.append(fc + o); WW.append(W); o += len(v)
        V, N, P_, F, W = (np.concatenate(x) for x in (VV, NN, CC, FF, WW)); C = np.zeros((len(V), 4)); C[:, 0] = light(V, N, F, 32, .35) * 255; C[:, 2] = P_ * 25; write(f'{OUT}/rider{lod}.bin', V, N, C, F, dict(joints={k: np.round(v, 4).tolist() for k, v in J.items()}, bones=BONES), W)
def dolphin():
    M = Mesh(); t = np.linspace(0, 1, 26); z = 1.25 - 2.5 * t; hh = pch([0, .03, .10, .16, .24, .45, .7, .9, 1], [.012, .035, .055, .15, .20, .245, .15, .055, .03], t); ww = pch([0, .03, .10, .16, .24, .45, .7, .9, 1], [.012, .045, .06, .13, .18, .205, .11, .032, .02], t); yc = pch([0, .1, .16, .24, .45, .8, 1], [-.06, -.05, -.01, .0, .0, .03, .04], t); a = np.linspace(0, 2 * np.pi, 16, endpoint=False); M.grid([[[ww[i] * math.sin(b), yc[i] + hh[i] * math.cos(b), z[i]] for b in a] for i in range(26)], 0, close=True, flip=False)
    def fin(root, tip, chord, tc, th, part=0):
        root, tip = np.array(root, float), np.array(tip, float); R = []; n = np.cross(tip - root, [0, 0, 1.]); n /= np.linalg.norm(n)
        for u in np.linspace(0, 1, 6): c = chord * (1 - u) ** .8 + tc * u; p = root + (tip - root) * u + np.array([0, 0, -1]) * .16 * u * u; R.append([p + np.array([0, 0, c * .5 * math.cos(b)]) + n * th * (1 - u * .8) * math.sin(b) for b in np.linspace(0, 2 * np.pi, 10, endpoint=False)])
        M.grid(R, part, close=True)
    fin([0, .20, -.05], [0, .50, -.22], .36, .05, .025)
    for s in (1, -1): fin([s * .13, -.12, .42], [s * .44, -.26, .20], .22, .05, .018); fin([s * .01, .04, -1.18], [s * .36, .04, -1.30], .24, .04, .02)
    V, N, P, G, F = M.out(50); c = V.mean(0); C = np.zeros((len(V), 4)); C[:, 0] = 255; C[:, 1] = np.clip((-.02 - V[:, 1]) * 9 + .3, 0, 1) * 255
    bad = np.sum(N[:200] * (V[:200] - [0, 0, 0]) * [1, 1, 0]); F = F[:, ::-1] if bad < 0 else F; N = -N if bad < 0 else N; write(f'{OUT}/dolphin.bin', V, N, C, F)
if __name__ == '__main__':
    OUT = sys.argv[1]
    for f in sys.argv[2:] or ['rocks', 'ski', 'rider', 'dolphin']: globals()[f]()
