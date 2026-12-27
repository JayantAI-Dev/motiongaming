"""Hard-surface kit: builds machines out of bevelled parts in Blender, unwraps them into one atlas, bakes shade and wear,
and writes the game's shape file. Blender axes: x right, y forward, z up. In the game: x right, y up, -z forward.
File: u32 header length, JSON header, normals i8x4, colours u8x4 (r free, g free, b part, a bone), uv u16x2, positions u16x3, indices u16/u32.
Atlas picture: r = shade in corners, g = worn edges, b = plate seams."""
import bpy, bmesh, math, json, struct, os, sys, numpy as np
from mathutils import Vector, Matrix, Euler
MATS = ['paintA', 'paintB', 'paintC', 'dark', 'steel', 'rubber', 'glass', 'hazard', 'rope', 'light', 'rust', 'moss']
class Kit:
    def __init__(s):
        bpy.ops.wm.read_factory_settings(use_empty=True); s.parts = {}; s.order = []; s.cur = None; s.mats = [bpy.data.materials.new(m) for m in MATS]; s.T = Matrix()
    def part(s, name): s.cur = name; s.parts.setdefault(name, []); s.order.append(name) if name not in s.order else None; s.T = Matrix(); return s
    def _add(s, bm, mat, bevel=0, seg=1, smooth=True, loc=(0, 0, 0), rot=(0, 0, 0)):
        me = bpy.data.meshes.new('m'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); o.matrix_world = s.T @ Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
        for m in s.mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', [MATS.index(mat)] * len(me.polygons)); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
        if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(32); b.harden_normals = False; b.use_clamp_overlap = True
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 80
        s.parts[s.cur].append(o); return o
    def box(s, size, loc=(0, 0, 0), mat='paintA', bevel=.18, rot=(0, 0, 0), taper=None, seg=1, shear=None):
        """taper = (x, y) scale of the top face; shear = (x, y) shift of the top face"""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            t = v.co.z > 0; v.co = Vector((v.co.x * size[0] * (taper[0] if taper and t else 1) + (shear[0] if shear and t else 0), v.co.y * size[1] * (taper[1] if taper and t else 1) + (shear[1] if shear and t else 0), v.co.z * size[2]))
        return s._add(bm, mat, bevel, seg, True, loc, rot)
    def prism(s, pts, depth, loc=(0, 0, 0), mat='paintA', bevel=.18, rot=(0, 0, 0), axis='x', seg=1, taper=1.):
        """outline pushed along an axis. axis x: pts are (y, z); y: (x, z); z: (x, y)"""
        bm = bmesh.new(); P = lambda p, h: {'x': (h, p[0], p[1]), 'y': (p[0], h, p[1]), 'z': (p[0], p[1], h)}[axis]; c = np.mean(pts, 0); a = [bm.verts.new(P(p, -depth / 2)) for p in pts]; b = [bm.verts.new(P(c + (np.array(p) - c) * taper, depth / 2)) for p in pts]; n = len(pts); bm.faces.new(a); bm.faces.new(b[::-1])
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
        return s._add(bm, mat, bevel, seg, True, loc, rot)
    def cyl(s, r, h, loc=(0, 0, 0), mat='dark', axis='z', n=20, r2=None, bevel=.12, rot=None, seg=1):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h); return s._add(bm, mat, bevel, seg, True, loc, rot or {'z': (0, 0, 0), 'x': (0, 90, 0), 'y': (-90, 0, 0)}[axis])
    def lathe(s, prof, loc=(0, 0, 0), mat='steel', axis='z', n=24, rot=None):
        """prof: (radius, height) points"""
        bm = bmesh.new(); R = [[bm.verts.new((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z)) for k in range(n)] if r > 1e-4 else [bm.verts.new((0, 0, z))] * n for r, z in prof]
        for a, b in zip(R[:-1], R[1:]):
            for k in range(n):
                q = []; [q.append(v) for v in (a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]) if v not in q]
                if len(q) > 2: bm.faces.new(q)
        o = s._add(bm, mat, 0, 1, True, loc, rot or {'z': (0, 0, 0), 'x': (0, 90, 0), 'y': (-90, 0, 0)}[axis]); e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(40); o.modifiers.move(1, 0); return o
    def tube(s, pts, r, mat='rubber', n=8, smooth=3, closed=False):
        P = [Vector(p) for p in pts]
        if smooth > 1:
            Q = []; m = len(P)
            for i in range(m if closed else m - 1):
                g = lambda j: P[j % m] if closed else P[max(0, min(m - 1, j))]; a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
                for k in range(smooth): t = k / smooth; Q.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
            if not closed: Q.append(P[-1])
            P = Q
        bm = bmesh.new(); R = []; m = len(P); up = None
        for i, p in enumerate(P):
            d = ((P[(i + 1) % m] - P[i - 1]) if closed else (P[min(m - 1, i + 1)] - P[max(0, i - 1)])).normalized(); up = (up - d * up.dot(d)).normalized() if up else d.orthogonal().normalized(); q = d.cross(up); R.append([bm.verts.new(p + (up * math.cos(2 * math.pi * k / n) + q * math.sin(2 * math.pi * k / n)) * (r[i * (len(r) - 1) // max(1, m - 1)] if isinstance(r, (list, tuple)) else r)) for k in range(n)])
        for i in range(m if closed else m - 1):
            a, b = R[i], R[(i + 1) % m]
            for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        if not closed: bm.faces.new(R[0]); bm.faces.new(R[-1])
        return s._add(bm, mat)
    def piston(s, a, b, r=.6, mat='steel'):
        a, b = Vector(a), Vector(b); d = b - a; m = a + d * .55; rot = [math.degrees(x) for x in d.to_track_quat('Z', 'Y').to_euler()]; s.cyl(r, d.length * .58, a + d * .29, 'dark', rot=rot, n=14); s.cyl(r * .62, d.length * .5, a + d * .75, mat, rot=rot, n=12, bevel=0); s.cyl(r * 1.25, r * .8, m, 'dark', rot=rot, n=14)
        for p in (a, b): s.cyl(r * 1.1, r * 2.4, p, 'dark', axis='x', n=12)
    def rivets(s, a, b, k, r=.16, nrm=(0, 1, 0), mat=None):
        a, b, n = Vector(a), Vector(b), Vector(nrm).normalized(); bm = bmesh.new(); u = n.orthogonal(); w = n.cross(u)
        for i in range(k):
            p = a.lerp(b, i / max(1, k - 1)); base = [bm.verts.new(p + (u * math.cos(t) + w * math.sin(t)) * r - n * .02) for t in [j * math.pi / 3 for j in range(6)]]; top = [bm.verts.new(p + (u * math.cos(t) + w * math.sin(t)) * r * .55 + n * r * .6) for t in [j * math.pi / 3 for j in range(6)]]; bm.faces.new(top)
            for j in range(6): bm.faces.new((base[j], base[(j + 1) % 6], top[(j + 1) % 6], top[j]))
        s._add(bm, mat or 'steel')
    def ladder(s, a, b, w=.9, out=(0, 0, 0)):
        a, b = Vector(a), Vector(b); d = b - a; x = d.cross(Vector((0, 1, 0)) if abs(d.normalized().y) < .9 else Vector((1, 0, 0))).normalized() * w / 2
        for q in (-1, 1): s.tube([a + x * q, b + x * q], .09, 'steel', 5, 1)
        for i in range(int(d.length / .75)): p = a + d * ((i + .5) / int(d.length / .75)); s.tube([p - x, p + x], .06, 'steel', 4, 1)
    def rail(s, pts, h=1.1, mat='steel'):
        P = [Vector(p) for p in pts]; s.tube([p + Vector((0, 0, h)) for p in P], .07, mat, 5, 1); s.tube([p + Vector((0, 0, h * .5)) for p in P], .05, mat, 4, 1)
        for p in P: s.tube([p, p + Vector((0, 0, h))], .07, mat, 4, 1)
    def truss(s, a, b, w, r=.16, k=6, mat='paintA', w2=None):
        a, b = Vector(a), Vector(b); d = b - a; u = d.orthogonal().normalized(); v = d.cross(u).normalized(); w2 = w if w2 is None else w2; C = [[a + d * i / k + (u * x + v * y) * (w + (w2 - w) * i / k) / 2 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for i in range(k + 1)]
        for c in range(4): s.tube([C[0][c], C[-1][c]], r, mat, 4, 1)
        for i in range(k):
            for c in range(4): s.tube([C[i][c], C[i + 1][(c + 1 + i % 2 * 2) % 4]], r * .6, mat, 4, 1); s.tube([C[i][c], C[i][(c + 1) % 4]], r * .6, mat, 4, 1)
    def tyre(s, loc, R=1.5, r=.55, axis='x'):
        s.lathe([(R + r * math.cos(t), r * math.sin(t)) for t in [math.pi * 2 * k / 9 for k in range(10)]], loc, 'rubber', axis, 18)
    # ---- unwrap, bake, write
    def finish(s, path, atlas=None, size=2048, spp=24, mirror=(), ao=7., gap=.0025, extra=None):
        sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); objs = []; big = 0
        for i, n in enumerate(s.order):
            bm = bmesh.new()
            for o in s.parts[n]: me = o.evaluated_get(dg).to_mesh(); me.transform(o.matrix_world); bm.from_mesh(me)
            me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); q = bpy.data.objects.new(n, me); [me.materials.append(m) for m in s.mats]; objs.append((n, q, me))
            co = np.array([v.co[:] for v in me.vertices]); big = max(big, np.abs(co).max())
        for n in s.order:
            for o in s.parts[n]: bpy.data.objects.remove(o)
        # normals were made by modifiers per piece: compute again after the join, by angle and area
        G = math.ceil(math.sqrt(len(objs))); off = {}
        for i, (n, q, me) in enumerate(objs): off[n] = Vector((i % G, i // G, 0)) * (big * 2.4 + ao); q.location = off[n]; sc.collection.objects.link(q); w = q.modifiers.new('w', 'WEIGHTED_NORMAL'); w.weight = 80
        if atlas:
            bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for _, q, _ in objs]; bpy.context.view_layer.objects.active = objs[0][1]
            for _, _, me in objs: me.uv_layers.new(name='uv')
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=gap, area_weight=.4, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=gap, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
            img = bpy.data.images.new('atlas', size, size, float_buffer=False); img.colorspace_settings.name = 'Non-Color'
            for m in s.mats:
                m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); cb = N.new('ShaderNodeCombineColor'); a = N.new('ShaderNodeAmbientOcclusion'); a.samples = 8; a.inputs['Distance'].default_value = ao; bv = N.new('ShaderNodeBevel'); bv.samples = 6; bv.inputs['Radius'].default_value = .22; ge = N.new('ShaderNodeNewGeometry'); dt = N.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; mp = N.new('ShaderNodeMapRange'); mp.inputs[1].default_value = .995; mp.inputs[2].default_value = .80; L.new(bv.outputs[0], dt.inputs[0]); L.new(ge.outputs['True Normal'], dt.inputs[1]); L.new(dt.outputs['Value'], mp.inputs[0])
                br = N.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.; br.inputs['Brick Width'].default_value = 3.1; br.inputs['Row Height'].default_value = 1.9; br.inputs['Mortar Size'].default_value = .035; br.inputs['Mortar Smooth'].default_value = .4; br.inputs['Color1'].default_value = (.35, .35, .35, 1); br.inputs['Color2'].default_value = (.75, .75, .75, 1); br.inputs['Mortar'].default_value = (0, 0, 0, 1); tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sx.inputs[0]); add = N.new('ShaderNodeMath'); L.new(sx.outputs[0], add.inputs[0]); L.new(sx.outputs[1], add.inputs[1]); cx = N.new('ShaderNodeCombineXYZ'); L.new(add.outputs[0], cx.inputs[0]); L.new(sx.outputs[2], cx.inputs[1]); L.new(cx.outputs[0], br.inputs['Vector'])
                L.new(a.outputs['AO'], cb.inputs[0]); L.new(mp.outputs[0], cb.inputs[1]); L.new(br.outputs['Color'], cb.inputs[2]); L.new(cb.outputs[0], em.inputs[0]); L.new(em.outputs[0], out.inputs[0]); t = N.new('ShaderNodeTexImage'); t.image = img; N.active = t
            sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = False; sc.render.bake.margin = 6; sc.render.bake.use_clear = True; bpy.ops.object.bake(type='EMIT'); px = np.empty(size * size * 4, 'f4'); img.pixels.foreach_get(px); px = px.reshape(size, size, 4)[::-1, :, :3]
            from PIL import Image; Image.fromarray((np.clip(px, 0, 1) * 255 + .5).astype('u1')).save(atlas, quality=88, method=6)
        dg = bpy.context.evaluated_depsgraph_get(); P, N, C, U, F, bones = [], [], [], [], [], []; o = 0
        for n, q, me0 in objs:
            me = q.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); uv = me.uv_layers.active.data if me.uv_layers else None; seen = {}; pp, nn, cc, uu, ff = [], [], [], [], []; cn = me.corner_normals
            for t in me.loop_triangles:
                f = []
                for l, v in zip(t.loops, t.vertices):
                    nr = cn[l].vector; w = tuple(uv[l].uv) if uv else (0, 0); k = (v, round(nr.x, 1), round(nr.y, 1), round(nr.z, 1), round(w[0], 4), round(w[1], 4), t.material_index)
                    if k not in seen: seen[k] = len(pp); c = me.vertices[v].co; pp.append((c.x, c.z, -c.y)); nn.append((nr.x, nr.z, -nr.y)); cc.append((0, 0, t.material_index * 20)); uu.append(w)
                    f.append(seen[k])
                ff.append(f)
            for flip in ([False, True] if n in mirror else [False]):
                name = n + ('L' if flip else 'R') if n in mirror else n; b = len(bones); bones.append(name); S = np.array([-1, 1, 1]) if flip else np.ones(3); P.append(np.array(pp) * S); N.append(np.array(nn) * S); C.append(np.concatenate([np.array(cc), np.full((len(cc), 1), b)], 1)); U.append(np.array(uu)); g = np.array(ff); F.append((g[:, ::-1] if flip else g) + o); o += len(pp)
        P, N, C, U, F = map(np.concatenate, (P, N, C, U, F)); mn, mx = P.min(0), P.max(0); wide = len(P) > 65535; h = json.dumps(dict(v=len(P), t=len(F), min=mn.tolist(), max=mx.tolist(), bones=bones, uv=1, wide=int(wide), **(extra or {})), separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); q = np.round((P - mn) / (mx - mn) * 65535).astype('<u2'); n8 = np.zeros((len(P), 4), 'i1'); n8[:, :3] = np.round(np.clip(N, -1, 1) * 127); pad = b'\0\0' if len(P) % 2 else b''
        open(path, 'wb').write(struct.pack('<I', len(h)) + h + n8.tobytes() + C.astype('u1').tobytes() + np.round(np.clip(U, 0, 1) * 65535).astype('<u2').tobytes() + q.tobytes() + pad + F.astype('<u4' if wide else '<u2').tobytes()); print(os.path.basename(path), len(P), 'verts', len(F), 'tris', os.path.getsize(path) // 1024, 'KB', bones, flush=True)
def preview(path, png, poses=None, size=(900, 900), cam=(60, 80, 30), at=(0, 0, 30), lens=50):
    """quick look at the parts laid out by poses {name: Matrix}"""
