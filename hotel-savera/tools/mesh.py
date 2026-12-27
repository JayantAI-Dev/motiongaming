"""Small mesh kit: bevelled boxes, turned legs, mouldings, pleated cloth. Metres, y up. A part = (positions, normals, uv in metres, tint+shade colours, triangles), kept per material."""
import numpy as np, json, struct
MATS = ['wood', 'cloth', 'metal', 'enamel', 'art', 'glow', 'floor', 'wall', 'ceil', 'glass']
rng = np.random.default_rng(7)
def col(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
class Mesh:
    def __init__(s): s.p = {}
    def add(s, mat, V, N, U, F, c='#ffffff', C=None):
        V = np.asarray(V, float); C = np.tile(np.append(col(c), 255.), (len(V), 1)) if C is None else C
        s.p.setdefault(mat, []).append((V, np.asarray(N, float), np.asarray(U, float), C, np.asarray(F, int))); return s
    def xf(s, f, g):
        for k in s.p: s.p[k] = [(f(V), g(N), U, C, F) for V, N, U, C, F in s.p[k]]
        return s
    def move(s, x=0, y=0, z=0): return s.xf(lambda V: V + [x, y, z], lambda N: N)
    def turn(s, a, ax='y'):
        c, n = np.cos(a), np.sin(a); R = {'y': [[c, 0, n], [0, 1, 0], [-n, 0, c]], 'x': [[1, 0, 0], [0, c, -n], [0, n, c]], 'z': [[c, -n, 0], [n, c, 0], [0, 0, 1]]}[ax]; R = np.array(R); return s.xf(lambda V: V @ R.T, lambda N: N @ R.T)
    def put(s, o, x=0, y=0, z=0, ry=0):
        import copy
        o = copy.deepcopy(o)
        if ry: o.turn(ry)
        o.move(x, y, z)
        for k, L in o.p.items(): s.p.setdefault(k, []).extend(L)
        return s
    def get(s, mat):
        L = s.p[mat]; o = 0; out = [[], [], [], [], []]
        for V, N, U, C, F in L:
            for a, b in zip(out, (V, N, U, C, F + o)): a.append(b)
            o += len(V)
        return [np.concatenate(a) for a in out]
    # ---- shapes
    def box(s, mat, w, h, d, x=0, y=0, z=0, c='#ffffff', r=.008, ry=0, rx=0, rz=0):
        """y is the bottom; edges are rounded so that light catches them"""
        r = min(r, w * .45, h * .45, d * .45); H = np.array([w, h, d]) / 2; P = []; N = []; U = []; idx = {}; off = rng.random(2) * 3; L = int(np.argmax([w, h, d]))
        for a in range(3):
            for sg in np.ndindex(2, 2, 2):
                q = np.array(sg) * 2 - 1; p = q * H - q * r * (np.arange(3) != a); n = np.zeros(3); n[a] = q[a]; idx[a, sg] = len(P); P.append(p); N.append(n); o = [i for i in range(3) if i != a]
                g = L if L != a else o[1]; e = [i for i in o if i != g][0]; U.append([p[e] + off[0], p[g] + off[1]])
        P = np.array(P); N = np.array(N); F = []
        def tri(*t):
            t = list(t); n = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])
            if n @ N[t].sum(0) < 0: t[1], t[2] = t[2], t[1]
            F.append(t)
        def quad(a, b, c_, d_): tri(a, b, c_); tri(a, c_, d_)
        B = [(0, 0), (1, 0), (1, 1), (0, 1)]
        for a in range(3):
            for k in (0, 1): quad(*[idx[a, tuple(np.insert(b, a, k))] for b in B])
            i, j = [q for q in range(3) if q != a]
            for si in (0, 1):
                for sj in (0, 1):
                    def g(e, f): t = [0, 0, 0]; t[a] = e; t[i] = si; t[j] = sj; return idx[f, tuple(t)]
                    quad(g(0, i), g(1, i), g(1, j), g(0, j))
        for sg in np.ndindex(2, 2, 2): tri(*[idx[a, sg] for a in range(3)])
        P = P + [0, h / 2, 0]; m = Mesh().add(mat, P, N, U, F, c)
        if rx: m.turn(rx, 'x')
        if rz: m.turn(rz, 'z')
        if ry: m.turn(ry)
        return s.put(m, x, y, z)
    def lathe(s, mat, prof, x=0, y=0, z=0, c='#ffffff', n=16, rx=0, rz=0, ry=0, uvk=1, sq=0):
        """prof: [(radius, height), ...] from bottom to top"""
        P = np.array(prof, float); t = np.gradient(P, axis=0); nr = np.stack([t[:, 1], -t[:, 0]], 1); nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9); a = np.linspace(0, 2 * np.pi, n + 1); ca, sa = np.cos(a), np.sin(a); k = len(P); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); R = max(P[:, 0].max(), .01)
        V = np.stack([np.outer(P[:, 0], ca), np.repeat(P[:, 1:2], n + 1, 1), np.outer(P[:, 0], sa)], -1).reshape(-1, 3); N = np.stack([np.outer(nr[:, 0], ca), np.repeat(nr[:, 1:2], n + 1, 1), np.outer(nr[:, 0], sa)], -1).reshape(-1, 3); U = np.stack([np.tile(a * R, k), np.repeat(L, n + 1)], 1) * uvk
        i = np.arange(k - 1)[:, None] * (n + 1) + np.arange(n)[None]; i = i.ravel(); F = np.concatenate([np.stack([i, i + n + 1, i + 1], 1), np.stack([i + 1, i + n + 1, i + n + 2], 1)]); m = Mesh().add(mat, V, N, U, F, c)
        for r_, ax in ((rx, 'x'), (rz, 'z'), (ry, 'y')):
            if r_: m.turn(r_, ax)
        return s.put(m, x, y, z)
    def tube(s, mat, pts, r, c='#ffffff', n=8):
        P = np.array(pts, float); T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); a = np.linspace(0, 2 * np.pi, n + 1); V = []; N = []; U = []; L = 0; up = np.array([0, 1., 0]) if abs(T[0][1]) < .9 else np.array([1., 0, 0])
        for i, (p, t) in enumerate(zip(P, T)):
            b = np.cross(t, up); b /= max(np.linalg.norm(b), 1e-9); up = np.cross(b, t); d = np.outer(np.cos(a), b) + np.outer(np.sin(a), up); V.append(p + d * r); N.append(d); L += np.linalg.norm(P[i] - P[i - 1]) if i else 0; U.append(np.stack([a * r, np.full(n + 1, L)], 1))
        i = (np.arange(len(P) - 1)[:, None] * (n + 1) + np.arange(n)[None]).ravel(); F = np.concatenate([np.stack([i, i + n + 1, i + 1], 1), np.stack([i + 1, i + n + 1, i + n + 2], 1)]); return s.add(mat, np.concatenate(V), np.concatenate(N), np.concatenate(U), F, c)
    def grid(s, mat, f, nu, nv, c='#ffffff', uv=(1, 1), two=False, flip=False, C=None):
        """f(u, v) -> (…, 3) on 0..1; smooth surface"""
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); P = f(u, v); du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9); N = -N if flip else N
        i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]).ravel(); A = np.stack([i, i + 1, i + nu + 2], 1); B = np.stack([i, i + nu + 2, i + nu + 1], 1); F = np.concatenate([A, B]); F = F[:, ::-1] if flip else F; V = P.reshape(-1, 3); n = N.reshape(-1, 3); U = np.stack([u.ravel() * uv[0], v.ravel() * uv[1]], 1); s.add(mat, V, n, U, F, c, C)
        if two: s.add(mat, V - n * .004, -n, U, F[:, ::-1], c, C)
        return s
    def quad(s, mat, a, b, c_, d, uv=None, c='#ffffff'):
        """corners counter-clockwise from the front"""
        P = np.array([a, b, c_, d], float); n = np.cross(P[1] - P[0], P[3] - P[0]); n /= np.linalg.norm(n); w, h = np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[3] - P[0]); U = uv if uv is not None else [[0, 0], [w, 0], [w, h], [0, h]]; return s.add(mat, P, np.tile(n, (4, 1)), U, [[0, 1, 2], [0, 2, 3]], c)
    def ntris(s): return sum(len(F) for L in s.p.values() for *_, F in L)
def write(path, chunks, extra=None):
    """chunks: list of dict(meta..., V, N, U, C, F, [U2]). u32 header length, JSON header, then per chunk: pos u16x3 (+pad), normal i8x4, colour u8x4, uv f16x2, [uv2 u16x2], index u16/u32"""
    H = []; B = b''
    for ch in chunks:
        V = np.asarray(ch['V']); mn, mx = V.min(0), V.max(0); q = np.zeros((len(V), 4), '<u2'); q[:, :3] = np.round((V - mn) / np.maximum(mx - mn, 1e-9) * 65535); n = np.zeros((len(V), 4), 'i1'); n[:, :3] = np.round(np.clip(ch['N'], -1, 1) * 127); big = len(V) > 65535
        h = {k: v for k, v in ch.items() if k not in ('V', 'N', 'U', 'C', 'F', 'U2')}; h.update(v=len(V), t=len(ch['F']), min=np.round(mn, 4).tolist(), max=np.round(mx, 4).tolist(), o=len(B)); b = q.tobytes() + n.tobytes() + np.round(np.clip(ch['C'], 0, 255)).astype('u1').tobytes() + np.asarray(ch['U']).astype('<f2').tobytes()
        if ch.get('U2') is not None: h['l'] = 1; b += np.round(np.clip(ch['U2'], 0, 1) * 65535).astype('<u2').tobytes()
        b += np.asarray(ch['F']).astype('<u4' if big else '<u2').tobytes(); b += b'\0' * (-len(b) % 4); B += b; H.append(h)
    j = json.dumps(dict(c=H, **(extra or {})), separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(path, 'wb').write(struct.pack('<I', len(j)) + j + B); print(path.split('/')[-1], len(chunks), 'chunks', sum(h['t'] for h in H), 'tris', (len(B) + len(j)) // 1024, 'KB', flush=True)
