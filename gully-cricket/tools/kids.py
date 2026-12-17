# Builds smooth kid characters (metaball sculpt) in Blender from joint positions dumped by scene.js.
# Usage: python3 kids.py joints.json outdir [id-filter]
import bpy, bmesh, json, sys, math, os
from mathutils import Vector, Quaternion

K = 1 / 0.57  # metaball radius -> surface radius (stiffness 2, threshold .6)
RES = float(os.environ.get('RES', '0.007'))

def B(p): return Vector((p[0], -p[2], p[1]))
def BQ(q): return Quaternion((q[3], q[0], -q[2], q[1]))
def hexcol(h):
    h = h.lstrip('#'); h = ''.join(ch * 2 for ch in h) if len(h) == 3 else h; c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1,)

def mat(name, col, rough=.85, emit=0, sss=0, coat=0, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexcol(col); b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = hexcol(col); b.inputs['Emission Strength'].default_value = emit
    if coat: b.inputs['Coat Weight'].default_value = coat
    return m

class Fam:
    def __init__(self, name, m, res=RES):
        self.mb = bpy.data.metaballs.new(name); self.mb.resolution = res; self.mb.threshold = .6
        self.ob = bpy.data.objects.new(name, self.mb); bpy.context.scene.collection.objects.link(self.ob); self.m = m
    def ball(self, c, r, st=2.0):
        e = self.mb.elements.new(type='BALL'); e.co = c; e.radius = r * K; e.stiffness = st; return e
    def cap(self, a, b, r, st=2.0):
        a, b = Vector(a), Vector(b); d = b - a; L = d.length
        e = self.mb.elements.new(type='CAPSULE'); e.co = (a + b) / 2; e.radius = r * K; e.stiffness = st
        e.size_x = max(L / 2 - r * 0.0, 0.001)
        e.rotation = Vector((1, 0, 0)).rotation_difference(d.normalized()) if L > 1e-5 else Quaternion(); return e
    def ell(self, c, q, sx, sy, sz, st=2.0):
        # sx lateral, sy front/back, sz vertical (surface semi-axes)
        r = max(sx, sy, sz); e = self.mb.elements.new(type='ELLIPSOID'); e.co = c; e.radius = r * K; e.stiffness = st
        e.size_x, e.size_y, e.size_z = sx / r, sy / r, sz / r; e.rotation = q; return e

def finish(f, ratio=.35):
    bpy.context.view_layer.objects.active = f.ob
    for o in bpy.context.scene.objects: o.select_set(o == f.ob)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.view_layer.objects.active
    if len(ob.data.vertices) == 0: bpy.data.objects.remove(ob); return None
    if ratio < 1:
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d')
    for p in ob.data.polygons: p.use_smooth = True
    ob.data.materials.clear(); ob.data.materials.append(f.m); return ob

def uvs(name, c, r, m, scale=(1, 1, 1), q=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    ob.location = c; ob.scale = scale
    if q: ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = q
    for p in me.polygons: p.use_smooth = True
    me.materials.append(m); return ob

def torus(name, c, R, r, m, q):
    bm = bmesh.new()
    seg, sides = 24, 8
    verts = []
    for i in range(seg):
        a = i / seg * math.tau; ring = []
        for j in range(sides):
            b = j / sides * math.tau
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        verts.append(ring)
    for i in range(seg):
        for j in range(sides):
            bm.faces.new((verts[i][j], verts[(i + 1) % seg][j], verts[(i + 1) % seg][(j + 1) % sides], verts[i][(j + 1) % sides]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    ob.location = c; ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = q
    for p in me.polygons: p.use_smooth = True
    me.materials.append(m); return ob

def build(J, out, post=None, ratio=.4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o, s = J['o'], J['s']
    girl, dadi = o.get('girl'), o.get('longSleeve')
    M = dict(skin=mat('skin', o['skin'], .48), shirt=mat('shirt', o['shirt'], .9), shorts=mat('shorts', o['shorts'], .9),
             hair=mat('hair', o['hair'], .55), white=mat('eyewhite', '#f4f1ec', .25), iris=mat('iris', '#1a0f0a', .08),
             shine=mat('shine', '#ffffff', .1, emit=2), shoe=mat('shoe', '#f2f2f2', .55), sole=mat('sole', '#16b3a1', .7),
             lip=mat('lip', '#7a3426', .5), brow=mat('brow', o['hair'] if o['hair'] != '#d8d8d8' else '#9a9a9a', .7))
    if o.get('cap'): M['cap'] = mat('cap', o['cap'], .8)
    if o.get('wrist'): M['band'] = mat('band', o['wrist'], .85)
    bq = BQ(J['body']); bp = [B(p) for p in J['bodyPts']]
    up = bq @ Vector((0, 0, 1)); fwd = bq @ Vector((0, -1, 0)); lat = bq @ Vector((1, 0, 0))
    limbs = {k: [B(p) for p in J[k]] for k in ('armL', 'armR', 'legL', 'legR')}
    EXTRA = []
    skin, shirt, shorts = Fam('skin', M['skin']), Fam('shirt', M['shirt']), Fam('shorts', M['shorts'])
    # torso core (skin) + shirt shell
    skin.ell(bp[2], bq, .15 * s, .105 * s, .2 * s)
    skin.ell(bp[0], bq, .15 * s, .11 * s, .12 * s)
    skin.cap(bp[3], B(J['head']), .048 * s)
    shirt.ell(bp[1], bq, .155 * s, .112 * s, .13 * s)
    shirt.ell(bp[2], bq, .178 * s, .13 * s, .14 * s)
    shirt.ell(bp[3] - up * .01 * s, bq, .2 * s, .115 * s, .075 * s)
    if not dadi:
        shorts.ell(bp[0] + up * .01 * s, bq, .178 * s, .13 * s, .11 * s)
    for side in ('armL', 'armR'):
        fa, fs = Fam('skin_' + side, M['skin']), Fam('sleeve_' + side, M['shirt']); EXTRA.extend([fa, fs])
        S, E, W, Wz = limbs[side]
        fdir = (W - E).normalized()
        fa.cap(S, E, .05 * s); fa.cap(E, W, .044 * s)
        fa.ell(W + fdir * .045 * s, Quaternion(), .048 * s, .048 * s, .048 * s)  # fist
        fa.ball(W + fdir * .03 * s + (Wz - W).normalized() * .03 * s, .02 * s)       # thumb
        sl = S + (E - S) * (1.0 if dadi else .5)
        fs.cap(S + (S - bp[3]).normalized() * -.01 * s, sl, .06 * s)
        fs.ball(sl, .058 * s, st=4)
        if dadi: fs.cap(E, E + (W - E) * .85, .052 * s)
        if side == 'armR' and o.get('wrist'):
            torus('band', E + (W - E) * .8, .043 * s, .014 * s, M['band'], Vector((0, 0, 1)).rotation_difference(fdir))
    for side in ('legL', 'legR'):
        fl, fsh, fo, fso = Fam('skin_' + side, M['skin']), Fam('shorts_' + side, M['shorts']), Fam('shoe_' + side, M['shoe']), Fam('sole_' + side, M['sole']); EXTRA.extend([fl, fsh, fo, fso])
        H, Kn, A, Az = limbs[side]
        ldir0 = (A - Kn).normalized()
        fl.cap(H, Kn, .072 * s); fl.cap(Kn, A - ldir0 * .06 * s, .055 * s)
        fl.ball(Kn + (A - Kn) * .3 - ((Az - A).normalized()) * .012 * s, .055 * s)  # calf
        if not dadi:
            fsh.cap(H + (H - Kn).normalized() * .03 * s, H + (Kn - H) * .5, .085 * s)
        fz = (Az - A); fz = (fz - fz.project((Kn - A).normalized())).normalized()
        ldir = (A - Kn).normalized()
        fq = fz.to_track_quat('Y', 'Z')
        fo.ell(A - ldir * .055 * s + fz * .035 * s, fq, .066 * s, .11 * s, .058 * s)
        fso.ell(A - ldir * .02 * s + fz * .035 * s, fq, .068 * s, .112 * s, .022 * s, st=3)
    if dadi:  # long kurta-skirt
        sk = Fam('skirt', M['shorts'])
        for i in range(14):
            t = i / 13; c = bp[0] + up * (.02 - .6 * t) * s
            sk.ell(c, bq, (.175 + .07 * t) * s, (.135 + .06 * t) * s, .1 * s)
    # head
    hq = BQ(J['headQ']); hc = B(J['head']); hs = 1.32 * s
    hl = lambda x, y, z: hc + hq @ Vector((x * hs, -z * hs, y * hs))  # head-local three coords -> blender
    head = Fam('head', M['skin'])
    head.ell(hl(0, .005, 0), hq, .112 * hs, .118 * hs, .122 * hs)
    head.ell(hl(0, -.055, .03), hq, .085 * hs, .075 * hs, .06 * hs)       # cheeks/jaw
    head.ball(hl(0, -.005, .118), .018 * hs, st=3)                        # nose
    for sx in (-1, 1): head.ell(hl(sx * .112, 0, -.005), hq, .018 * hs, .03 * hs, .036 * hs, st=3)  # ears
    # eyes
    for sx in (-1, 1):
        ec = hl(sx * .043, .012, .094)
        uvs('eyeW', ec, .03 * hs, M['white'], (1, 1, 1.15), hq)
        uvs('iris', hl(sx * .043, .012, .118), .019 * hs, M['iris'], (1, .45, 1.15), hq)
        uvs('shine', hl(sx * .043 + .007, .022, .126), .0045 * hs, M['shine'])
        br = Fam('brow%d' % sx, M['brow'], res=RES * .6)
        br.cap(hl(sx * .02, .06, .113), hl(sx * .068, .056, .1), .007 * hs, st=3)
        finish(br, 1)
    lip = Fam('lip', M['lip'], res=RES * .5)
    pts = [hl(math.sin(a) * .028, -.045 + (1 - math.cos(a)) * .016, .113 - abs(math.sin(a)) * .006) for a in (-1.0, -.5, 0, .5, 1.0)]
    for a, b in zip(pts, pts[1:]): lip.cap(a, b, .0055 * hs, st=3)
    finish(lip, 1)
    # hair
    hair = Fam('hair', M['hair'])
    import random; R = random.Random(sum(ord(c) * (i + 1) for i, c in enumerate(J['id'])))
    hr = .124
    for i in range(70):
        th = R.uniform(0, math.tau); ph = R.uniform(0, 1.25)
        x, y, z = math.sin(ph) * math.cos(th), math.cos(ph), math.sin(ph) * math.sin(th)
        if z > .35 and y < .62: continue  # keep the face clear
        if y < -.15: continue
        if o.get('cap') and y > .1: continue
        hair.ball(hl(x * hr * .95, y * hr * .98 + .01, z * hr * .95 - .006), R.uniform(.03, .045) * hs, st=2.5)
    if girl and not o.get('cap'):
        for i in range(5): hair.ball(hl(0, -.02 - i * .035, -.13 - i * .01), (.04 - i * .004) * hs)
    if girl:
        for i in range(5): hair.ball(hl(0, .0 - i * .04, -.14 - i * .012), (.042 - i * .004) * hs)
        for sx in (-1, 1):
            for i in range(4): hair.ball(hl(sx * (.108 - i * .004), .03 - i * .035, .03 - i * .012), (.034 - i * .003) * hs)
    if dadi: hair.ball(hl(0, .03, -.13), .05 * hs)
    if o.get('cap'):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context='VERTS')
        for v in bm.verts: v.co = Vector((v.co.x * .132, v.co.y * .137, v.co.z * .088))
        # brim: a flattened half-ring in front (three +z = blender -y)
        rim = []
        for i in range(17):
            a = math.pi * i / 16; ca, sa = math.cos(a), math.sin(a)
            rim.append((bm.verts.new((ca * .128, -sa * .128, 0)), bm.verts.new((ca * .12, -sa * .215, -.018))))
        for (a0, b0), (a1, b1) in zip(rim, rim[1:]): bm.faces.new((a0, a1, b1, b0))
        me = bpy.data.meshes.new('cap'); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('cap', me); bpy.context.scene.collection.objects.link(ob)
        ob.scale = (hs, hs, hs); ob.location = hl(0, .058, -.008)
        tilt = Quaternion((1, 0, 0), math.radians(-12))  # front edge up
        ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = hq @ tilt
        sol = ob.modifiers.new('t', 'SOLIDIFY'); sol.thickness = .008
        for p_ in me.polygons: p_.use_smooth = True
        me.materials.append(M['cap'])
    if o.get('glasses'):
        gm = mat('frame', '#1d1d1d', .35)
        for sx in (-1, 1): torus('glass', hl(sx * .043, .012, .125), .03 * hs, .0045 * hs, gm, hq)
    for f in [skin, shirt, shorts, head, hair] + EXTRA: finish(f, ratio)
    if dadi: finish(sk, ratio)
    if post: post(J); return
    for ob in bpy.context.scene.objects: ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, J['id'] + '.glb'), export_format='GLB', use_selection=False, export_apply=True)

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    flt = sys.argv[3] if len(sys.argv) > 3 else ''
    os.makedirs(out, exist_ok=True)
    for J in json.load(open(src)):
        if flt and flt not in J['id']: continue
        build(J, out); print('built', J['id'], flush=True)
