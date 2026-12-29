"""Shrinks the people for the web: small normals and texture coordinates, and face shapes stored only where they move something.
  python pack.py ../models/*.glb"""
import sys, json, struct
import numpy as np
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
for f in sys.argv[1:]:
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    if 'KHR_mesh_quantization' in j['extensionsUsed']: continue
    def rd(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; return np.frombuffer(B, CT[a['componentType']], a['count'] * NC[a['type']], v['byteOffset']).reshape(a['count'], -1)
    out = bytearray(); views = []; new = []
    def view(d, tgt=None):
        while len(out) % 4: out.append(0)
        views.append(dict(buffer=0, byteOffset=len(out), byteLength=len(d), **({'target': tgt} if tgt else {}))); out.extend(d); return len(views) - 1
    norm, uvs, morph = set(), set(), set()
    for m in j['meshes']:
        for p in m['primitives']:
            norm.add(p['attributes']['NORMAL']); uvs.add(p['attributes']['TEXCOORD_0'])
            for t in p.get('targets', []): morph.add(t['POSITION'])
    for i, a in enumerate(j['accessors']):
        d = rd(i); o = {k: v for k, v in a.items() if k != 'bufferView'}; v = j['bufferViews'][a['bufferView']]
        if i in norm:
            q = np.zeros((len(d), 4), np.int8); q[:, :3] = np.round(d * 127); vi = view(q.tobytes(), 34962); views[vi]['byteStride'] = 4; o.update(bufferView=vi, componentType=5120, normalized=True)
        elif i in uvs and d.min() >= 0 and d.max() <= 1: o.update(bufferView=view(np.round(d * 65535).astype('<u2').tobytes(), 34962), componentType=5123, normalized=True)
        elif i in morph:
            k = np.where(np.abs(d).max(1) > 2e-5)[0]
            if not len(k): k = np.array([0])
            q = np.clip(np.round(d * 32767), -32767, 32767).astype('<i2'); s = q[k]
            o.update(componentType=5122, normalized=True, min=(q.min(0)).tolist(), max=(q.max(0)).tolist(), sparse=dict(count=len(k), indices=dict(bufferView=view(k.astype('<u2').tobytes()), componentType=5123), values=dict(bufferView=view(s.tobytes()))))
        else: o['bufferView'] = view(d.tobytes(), v.get('target'))
        new.append(o)
    for im in j['images']: v = j['bufferViews'][im['bufferView']]; im['bufferView'] = view(B[v['byteOffset']:v['byteOffset'] + v['byteLength']])
    j['accessors'] = new; j['bufferViews'] = views; j['extensionsUsed'].append('KHR_mesh_quantization'); j['extensionsRequired'] = ['KHR_mesh_quantization']
    while len(out) % 4: out.append(0)
    j['buffers'] = [dict(byteLength=len(out))]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print(f, len(b) // 1024, '->', (28 + len(js) + len(out)) // 1024, 'KB')
