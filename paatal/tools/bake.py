"""Light of every level, worked out once by following rays of light from each point of the air (path tracing, no GPU).
  python tools/bake.py out_folder [level ...]
For each cubic metre of open air: light from everywhere (colour and main direction), how much sun gets there, torch light (amount and main direction).
Written as light/N.bin.gz: JSON head, then three RGBA volumes. js/gfx.js reads it with bilinear lookups for every surface, the hero and the haze."""
import sys, json, gzip, struct, subprocess, base64, os, time, numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import convolve
out = sys.argv[1]; levels = [int(a) for a in sys.argv[2:]] or range(1, 13); here = os.path.dirname(os.path.abspath(__file__))
F4 = np.float32
def bake(n, rays=160):
    t0 = time.time(); D = json.loads(subprocess.check_output(['node', here + '/scene.mjs', str(n)])); Li = D['light']; rng = np.random.default_rng(n); sunD = np.array(Li['sunD']); sun = np.array(Li['sun']); sky = np.array(Li['sky']); low = np.array(Li['low']); stone = np.array(Li['stone']); flo = np.array(Li['floor']); glow = np.array(Li['glow'])
    T = []; N = []; A = []; G = []
    def quad(a, b, c, d, nn, al, g=0): T.extend([[a, b, c], [a, c, d]]); N.extend([nn, nn]); A.extend([al, al]); G.extend([g, g])
    for x, y, z, d in D['quads']:
        nn = np.array(D['N'][d], float); u = np.array([0, 0, 1.]) if nn[0] else np.array([1., 0, 0]); v = np.cross(nn, u); p = np.array([x, y, z]); bottom = nn[1] > 0; quad(p - u - v, p + u - v, p + u + v, p - u + v, nn, flo if bottom else stone, 1 if bottom else 0)
    for x0, y0, z0, x1, y1, z1 in D['boxes']:
        c = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)])
        for i, nn in (((0, 1, 3, 2), (-1, 0, 0)), ((4, 5, 7, 6), (1, 0, 0)), ((0, 1, 5, 4), (0, -1, 0)), ((2, 3, 7, 6), (0, 1, 0)), ((0, 2, 6, 4), (0, 0, -1)), ((1, 3, 7, 5), (0, 0, 1))): quad(*c[list(i)], np.array(nn, float), stone * 1.05)
    for ox, y, oz, dx, dz, l, drop, w in D['ramps']:
        a = np.array([ox, y, oz]); f = np.array([dx * l, -drop, dz * l]); r = np.array([-dz, 0, dx]) * w / 2; nn = np.cross(f, r); nn *= np.sign(nn[1]) / np.linalg.norm(nn); quad(a - r, a + r, a + f + r, a + f - r, nn, stone)
    T = np.array(T, F4); N = np.array(N, F4); A = np.array(A, F4); G = np.array(G); sc = rs.EmbreeScene(); TriangleMesh(sc, T)
    hit = lambda o, d: sc.run(o.astype(F4), d.astype(F4), output=True); occ = lambda o, d, dist: sc.run(o.astype(F4), d.astype(F4), dist.astype(F4), query='OCCLUDED')
    b = D['b']; lo = np.floor(np.array(b[:3])).astype(int) - 1; hi = np.ceil(np.array(b[3:])).astype(int) + 2; dim = hi - lo; op = D['open']; g = np.frombuffer(base64.b64decode(op['g']), 'u1').reshape(op['n'][::-1]); 
    Z, Y, X = np.meshgrid(*[np.arange(dim[a]) + lo[a] + .5 for a in (2, 1, 0)], indexing='ij'); P = np.stack([X, Y, Z], -1).reshape(-1, 3); ci = (np.floor(P / 2).astype(int) - np.array(op['o'])); ok = np.all((ci >= 0) & (ci < np.array(op['n'])), 1); ok[ok] = g[ci[ok, 2], ci[ok, 1], ci[ok, 0]] > 0
    for x0, y0, z0, x1, y1, z1 in D['boxes']: ok &= ~((P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 1] > y0) & (P[:, 1] < y1) & (P[:, 2] > z0) & (P[:, 2] < z1))
    for ox, y, oz, dx, dz, l, drop, w in D['ramps']: f = (P[:, 0] - ox) * dx + (P[:, 2] - oz) * dz; r = -(P[:, 0] - ox) * dz + (P[:, 2] - oz) * dx; ok &= ~((f > 0) & (f < l) & (np.abs(r) < w / 2) & (P[:, 1] < y - drop * f / l))
    I = np.nonzero(ok)[0]; Q = P[I]; M = len(I); tor = np.array(D['torches'], float).reshape(-1, 3)
    skyc = lambda d: np.where(d[:, 1:2] > 0, low + (sky - low) * np.clip(d[:, 1:2] * 1.8, 0, 1), low)
    def sunat(p, nn):
        c = np.clip(nn @ sunD, 0, None); r = np.zeros(len(p)); k = np.nonzero(c > 0)[0]
        if sun[0] > 0 and len(k): h = occ(p[k] + nn[k] * .02, np.tile(sunD, (len(k), 1)), np.full(len(k), 1e4)); r[k] = c[k] * (h < 0)
        return r[:, None] * sun
    def fireat(p, nn=None):       # torch light at a point: amount and direction
        s = np.zeros(len(p)); v = np.zeros((len(p), 3))
        for t in tor:
            d = t - p; r2 = (d ** 2).sum(1); k = np.nonzero(r2 < 15 ** 2)[0]
            if not len(k): continue
            dd = d[k]; r = np.sqrt(r2[k]); u = dd / r[:, None]; w = np.maximum(0, 1 - (r / 15) ** 2) ** 2 / (r2[k] + .5)
            if nn is not None: w = w * np.clip((nn[k] * u).sum(1), 0, None)
            m = w > 1e-4; k = k[m]; u = u[m]; w = w[m]; r = r[m]
            if len(k): w = w * (occ((p[k] + (nn[k] * .02 if nn is not None else 0)), u, r - .25) < 0)
            s[k] += w; v[k] += w[:, None] * u
        return s, v
    # sun: is it seen, from a few places inside each cell
    vis = np.zeros(M)
    if sun[0] > 0:
        for _ in range(10): vis += occ(Q + rng.uniform(-.5, .5, (M, 3)), np.tile(sunD, (M, 1)), np.full(M, 1e4)) < 0
        vis /= 10
    E = np.zeros((M, 3)); V = np.zeros((M, 3)); up = np.zeros(M); f1, fv = fireat(Q); f1 = f1 * .5; fv = fv * .5; fb = np.zeros(M); fbv = np.zeros((M, 3)); ga = np.pi * (3 - 5 ** .5); LW = np.array([.3, .59, .11])
    for k in range(rays):          # evenly spread directions, turned at random for every cell
        z = 1 - (2 * k + 1) / rays; ph = rng.uniform(0, 6.283, M); r0 = np.sqrt(1 - z * z); d = np.stack([r0 * np.cos(ph), np.full(M, z), r0 * np.sin(ph)], 1); d = d + rng.normal(0, .03, (M, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d0 = d; o = Q + rng.uniform(-.3, .3, (M, 3)); thr = np.ones((M, 3)); L = np.zeros((M, 3)); act = np.arange(M); fl = np.zeros(M)
        for bounce in range(3):
            h = hit(o, d); pr = h['primID']; miss = pr < 0; L[act[miss]] += thr[miss] * skyc(d[miss])
            if bounce == 0: up[miss] += 1
            m = ~miss; act = act[m]; thr = thr[m]; pr = pr[m]
            if not len(act): break
            p = o[m] + d[m] * h['tfar'][m][:, None]; nn = N[pr].astype(float); nn = np.where(((nn * d[m]).sum(1) > 0)[:, None], -nn, nn); al = A[pr]
            L[act] += thr * (al * sunat(p, nn) / np.pi + (G[pr] == 1)[:, None] * glow * (.75 + .5 * rng.random((len(pr), 1))))
            if bounce == 0 and len(tor): s, _ = fireat(p, nn); fl[act] += s * al.mean(1) * 1.3
            thr = thr * al; o = p + nn * .02
            if bounce == 2: L[act] += thr * (sky * .15 + glow * .10); break
            q = rng.normal(size=(len(act), 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); d = nn + q * .98; d /= np.linalg.norm(d, axis=1, keepdims=True)
        L = np.minimum(L, 6); E += L; V += (L @ LW)[:, None] * d0; fb += fl; fbv += fl[:, None] * d0
    E /= rays; V /= rays; up /= rays; fb /= rays; fbv /= rays; lum = E @ LW; dv = V / np.maximum(lum, 1e-5)[:, None]; f = f1 + fb; fd = (fv + fbv) / np.maximum(f, 1e-5)[:, None]
    dz, dy, dx = dim[::-1]; full = np.zeros((dz, dy, dx, 12)); full.reshape(-1, 12)[I] = np.column_stack([E, vis, dv, f, fd, up]); w = np.zeros((dz, dy, dx)); w.reshape(-1)[I] = 1
    ker = np.zeros((3, 3, 3)); ker[1, 1, 1] = 2.4; ker[0, 1, 1] = ker[2, 1, 1] = ker[1, 0, 1] = ker[1, 2, 1] = ker[1, 1, 0] = ker[1, 1, 2] = .45          # quiet the grain, but not across walls
    sm = np.stack([convolve(full[..., i] * w, ker, mode='constant') for i in range(12)], -1) / np.maximum(convolve(w, ker, mode='constant'), 1e-6)[..., None]; sm[..., 3] = full[..., 3]; full = np.where(w[..., None] > 0, sm, 0)
    box = np.ones((3, 3, 3))
    for _ in range(3):               # carry the light a little way into the stone, so that lookups at a wall do not go dark
        nw = convolve(w, box, mode='constant'); add = (w == 0) & (nw > 0); fill = np.stack([convolve(full[..., i] * w, box, mode='constant') for i in range(12)], -1) / np.maximum(nw, 1e-6)[..., None]; full[add] = fill[add]; w[add] = 1
    q = lambda v: np.clip(np.round(v * 255), 0, 255).astype('u1'); K = Li['K']; a = np.concatenate([q(np.sqrt(np.clip(full[..., :3] / K, 0, 1))), q(full[..., 3:4])], -1); h = lambda v: np.where(w[..., None] > 0, q(np.round((np.clip(v, -1, 1) * .5 + .5) * 63) / 63), 128).astype('u1'); bb = np.concatenate([h(full[..., 4:7]), q(np.sqrt(np.clip(full[..., 7:8], 0, 1)))], -1); c = np.concatenate([h(full[..., 8:11]), q(full[..., 11:12])], -1)
    head = json.dumps(dict(lo=lo.tolist(), n=dim.tolist(), K=K)).encode(); head += b' ' * (-(4 + len(head)) % 4)
    raw = struct.pack('<I', len(head)) + head + b''.join(v[..., i].tobytes() for v in (a, bb, c) for i in range(4))          # planes, they pack better
    os.makedirs(out, exist_ok=True); z = gzip.compress(raw, 9); open(f'{out}/{n}.bin.gz', 'wb').write(z); print(n, D['place'], 'cells', M, 'mean', np.round(E.mean(0), 3), 'max', np.round(np.percentile(E, 99, axis=0), 2), 'sun', round(vis.mean(), 3), 'fire', round(f.mean(), 3), len(z) // 1024, 'KB', round(time.time() - t0), 's', flush=True)
for n in levels: bake(n, int(os.environ.get('RAYS', 160)))
