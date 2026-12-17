# Tiny GLB writer for build123d parts: one node per part, named "<prop>.<material>".
# build123d axes (X right, Y forward, Z up) -> game axes (x, y up, z back): (X, Z, -Y)
import json, struct, numpy as np
from build123d import Vector

def tess(shape, tol=0.02, ang=0.7):
    P, N, I = [], [], []
    for f in shape.faces():
        vs, tris = f.tessellate(tol, ang)
        if not tris: continue
        base = len(P)
        for v in vs:
            try: n = f.normal_at(v)
            except Exception: n = Vector(0, 0, 1)
            P.append((v.X, v.Z, -v.Y)); N.append((n.X, n.Z, -n.Y))
        for t in tris: I.append((base + t[0], base + t[1], base + t[2]))
    P = np.array(P, np.float32); N = np.array(N, np.float32); I = np.array(I, np.uint32)
    # make winding agree with the normals
    if len(I):
        a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
        fn = np.cross(b - a, c - a); flip = (fn * (N[I[:, 0]] + N[I[:, 1]] + N[I[:, 2]])).sum(1) < 0
        I[flip] = I[flip][:, [0, 2, 1]]
    nl = np.linalg.norm(N, axis=1, keepdims=True); N = N / np.maximum(nl, 1e-9)
    return P, N, I

def write(path, parts):
    """parts: list of (name, shape)"""
    buf = bytearray(); views = []; accs = []; meshes = []; nodes = []
    def add(arr, target, comp, typ, cnt, mn=None, mx=None):
        while len(buf) % 4: buf.append(0)
        off = len(buf); b = arr.tobytes(); buf.extend(b)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), 'target': target})
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': cnt, 'type': typ}
        if mn is not None: a['min'] = mn; a['max'] = mx
        accs.append(a); return len(accs) - 1
    tot = 0
    for name, shape in parts:
        P, N, I = tess(shape)
        pa = add(P, 34962, 5126, 'VEC3', len(P), P.min(0).tolist(), P.max(0).tolist())
        na = add(N, 34962, 5126, 'VEC3', len(N))
        ia = add(I.reshape(-1), 34963, 5125, 'SCALAR', I.size)
        meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': pa, 'NORMAL': na}, 'indices': ia}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1}); tot += len(I); print(name, len(I))
    while len(buf) % 4: buf.append(0)
    js = {'asset': {'version': '2.0', 'generator': 'build123d props'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}],
          'nodes': nodes, 'meshes': meshes, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    jb = json.dumps(js, separators=(',', ':')).encode()
    while len(jb) % 4: jb += b' '
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(buf)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    open(path, 'wb').write(out); return tot
