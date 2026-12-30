# Builds a rigged runner (GLB) from a front-view character drawing.
# Run: /tmp/bv/bin/python /tmp/rig/build.py male|female
# Shape: tubes whose widths are measured from the drawing's silhouette, fused by a voxel remesh.
# Texture: the drawing projected from the front (front material) and a painted back (back material),
# UVs in the cropped texture's space. Bones sit at the joints and all point straight up, so their rest
# rotation is identity in three.js and the game's existing pose code can drive them directly.
import sys, math, json
sys.path.insert(0, '/tmp/rig')
import numpy as np
from PIL import Image, ImageDraw
import bpy, bmesh
from mathutils import Vector
from joints import J

NAME = sys.argv[-1]
j = J[NAME]
FEM = NAME == 'female'
img = Image.open(f'/tmp/rig/{NAME}.png').convert('RGB')
W, H = img.size
# ---- silhouette: flood the white background from the corners
a = np.array(img).astype(int)
binm = Image.fromarray(((a.min(axis=2) > 236) * 255).astype(np.uint8), 'L').copy()
for c in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]:
    ImageDraw.floodfill(binm, c, 128)
M = np.array(binm) != 128  # figure

CROP = (520, 110, 1240, 2280)  # texture crop (x0, y0, x1, y1)
anY = (j['anL'][1] + j['anR'][1]) / 2
TOPZ = 1.78 if not FEM else 1.72
S = (TOPZ - 0.09) / (anY - j['top'][1])  # metres per pixel above the ankles
CX = j['top'][0] if not FEM else (j['shL'][0] + j['shR'][0]) / 2

def P(x, y):  # image pixel -> Blender (X, Z); the figure faces +Y, so image left = +X
    return (-(x - CX) * S, 0.09 + (anY - y) * S)

def run(x, y, dx, dy, maxr=400):
    """distance to the silhouette edge from (x,y) going along (dx,dy)"""
    for r in range(0, maxr):
        xi, yi = int(round(x + dx * r)), int(round(y + dy * r))
        if xi < 0 or yi < 0 or xi >= W or yi >= H or not M[yi, xi]:
            return r
    return maxr

def measure(p0, p1, n, maxr=200):
    """widths across the segment p0->p1: list of (t, center_px, half_width_px)"""
    out = []
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(dx, dy); ux, uy = dx / L, dy / L; px, py = -uy, ux
    for i in range(n + 1):
        t = i / n; x = p0[0] + dx * t; y = p0[1] + dy * t
        a1 = run(x, y, px, py, maxr); a2 = run(x, y, -px, -py, maxr)
        cx, cy = x + px * (a1 - a2) / 2, y + py * (a1 - a2) / 2
        out.append((t, (cx, cy), (a1 + a2) / 2))
    return out

def smooth(vals, k=1):
    v = list(vals)
    for _ in range(k):
        v = [v[0]] + [(v[i - 1] + 2 * v[i] + v[i + 1]) / 4 for i in range(1, len(v) - 1)] + [v[-1]]
    return v

parts = []  # (name, rings) ; ring = (center Vector, axisA Vector, ra, axisB Vector, rb)
SEG = {}    # bone -> list of (p0, p1, radius) in metres for skin weights

def tube(name, pts, rx, ratio, bone, yoff=0.0, caps=True):
    """pts: list of (X,Z) metres; rx: half widths metres; ratio: depth/width (scalar or list)"""
    rings = []
    n = len(pts)
    for i in range(n):
        p = Vector((pts[i][0], yoff if not callable(yoff) else yoff(i / (n - 1)), pts[i][1]))
        q0 = pts[max(0, i - 1)]; q1 = pts[min(n - 1, i + 1)]
        d = Vector((q1[0] - q0[0], 0, q1[1] - q0[1])).normalized()
        A = Vector((d.z, 0, -d.x))  # perpendicular in the picture plane
        B = Vector((0, 1, 0))
        r = ratio[i] if isinstance(ratio, list) else ratio
        rings.append((p, A, rx[i], B, rx[i] * r, d))
    if caps:  # rounded ends
        p, A, ra, B, rb, d = rings[0]
        cl = caps if isinstance(caps, (int, float)) and caps is not True else min(ra, rb)
        start = [(p - d * cl * s, A, ra * math.sqrt(max(0.02, 1 - s * s)), B, rb * math.sqrt(max(0.02, 1 - s * s)), d) for s in (0.85, 0.6, 0.3)]
        p, A, ra, B, rb, d = rings[-1]
        cl = caps if isinstance(caps, (int, float)) and caps is not True else min(ra, rb)
        end = [(p + d * cl * s, A, ra * math.sqrt(max(0.02, 1 - s * s)), B, rb * math.sqrt(max(0.02, 1 - s * s)), d) for s in (0.3, 0.6, 0.85)]
        rings = start + rings + end
    parts.append((name, rings))
    for i in range(len(pts) - 1):
        SEG.setdefault(bone, []).append((Vector((pts[i][0], 0, pts[i][1])), Vector((pts[i + 1][0], 0, pts[i + 1][1])), max(0.02, (rx[i] + rx[i + 1]) / 2)))

def limb(name, a, b, n, ratio, bone, shrink=1.0, minr=6):
    m = measure(j[a] if isinstance(a, str) else a, j[b] if isinstance(b, str) else b, n)
    hw = smooth([max(minr, w) * shrink for _, _, w in m], 2)
    pts = [P(*c) for _, c, _ in m]
    tube(name, pts, [w * S for w in hw], ratio, bone)

# ---- arms (image right = character's left = 'L' at -X)
for side, (sh, el, wr, ha) in {'L': ('shR', 'elR', 'wrR', 'haR'), 'R': ('shL', 'elL', 'wrL', 'haL')}.items():
    limb('uarm' + side, sh, el, 10, 1.0, 'sh' + side, 0.97)
    limb('farm' + side, el, wr, 10, 0.92, 'el' + side, 0.97)
    limb('hand' + side, wr, ha, 6, 0.5, 'wr' + side, 0.95)
# ---- legs, down to the ankle
for side, (hp, kn, an) in {'L': ('hipR', 'knR', 'anR'), 'R': ('hipL', 'knL', 'anL')}.items():
    limb('thigh' + side, hp, kn, 12, 0.98, 'hip' + side, 0.98)
    limb('shin' + side, kn, an, 12, 1.0, 'kn' + side, 0.98)

# ---- torso: rows from the crotch up to the neck, clipped where the arms touch
crotchY = None
for y in range(int(j['hipL'][1]), H):
    xs = int(CX)
    if not M[y, xs]:
        crotchY = y; break
crotchY = crotchY or int(j['hipL'][1] + 90)
neckBaseY = int(j['neck'][1] + (j['shL'][1] - j['neck'][1]) * 0.35)
ys = list(range(crotchY - 10, neckBaseY, -12))
def arm_inner(y, side):
    sh, el = (j['shL'], j['elL']) if side < 0 else (j['shR'], j['elR'])
    t = (y - sh[1]) / (el[1] - sh[1])
    if t < 0: return None
    x = sh[0] + (el[0] - sh[0]) * min(1, t)
    return x - side * 45  # arm centre minus an upper-arm radius
tor = []
for y in ys:
    l = run(CX, y, -1, 0, 500); r = run(CX, y, 1, 0, 500)
    xl, xr = CX - l, CX + r
    il, ir = arm_inner(y, -1), arm_inner(y, 1)
    if il is not None and y > j['shL'][1] + 120: xl = max(xl, il)
    if ir is not None and y > j['shR'][1] + 120: xr = min(xr, ir)
    tor.append(((xl + xr) / 2, y, (xr - xl) / 2))
hw = smooth([t[2] for t in tor], 2)
pts = [P(t[0], t[1]) for t in tor]
zs = [p[1] for p in pts]
def tor_ratio(z):
    zc = P(0, j['chest'][1])[1]; zw = P(0, j['waist'][1])[1]; zs_ = P(0, j['shL'][1])[1]
    if z > zs_ - 0.02: return 0.55
    if z > zc: return 0.62 + (zs_ - z) / max(0.01, zs_ - zc) * 0.08
    if z > zw: return 0.72
    return 0.8
tube('torso', pts, [w * S for w in hw], [tor_ratio(z) for z in zs], 'torso', yoff=0.0, caps=0.03)
# torso weights: pelvis below the waist, torso above
SEG.pop('torso')
zw = P(0, j['waist'][1])[1]
pelv = [(i, z) for i, z in enumerate(zs)]
for i in range(len(pts) - 1):
    b = 'pelvis' if (zs[i] + zs[i + 1]) / 2 < zw else 'torso'
    SEG.setdefault(b, []).append((Vector((0, 0, zs[i])), Vector((0, 0, zs[i + 1])), max(0.05, hw[i] * S)))

# ---- neck and head (rows)
hy = list(range(int(j['top'][1]) + 4, neckBaseY + 1, 10))
rows = []
for y in hy:
    l = run(CX, y, -1, 0, 400); r = run(CX, y, 1, 0, 400)
    w = (l + r) / 2
    if y > j['chin'][1] + 10: w = min(w, 70)  # neck, not shoulders
    rows.append((CX + (r - l) / 2, y, w))
if FEM:  # ignore the ponytail sticking out on the right of the picture
    rows = [(CX, y, min(w, 125 if y < j['chin'][1] else w)) for _, y, w in rows]
hw = smooth([r[2] for r in rows], 1)
pts = [P(r[0] if not FEM else CX, r[1]) for r in rows]
def head_ratio(z):
    zchin = P(0, j['chin'][1])[1]
    return 1.18 if z > zchin else 1.0
head_off = lambda t: 0.012 * (1 - t)
tube('head', pts, [w * S for w in hw], [head_ratio(p[1]) for p in pts], 'head', yoff=head_off)
SEG.pop('head')
zchin = P(0, j['chin'][1])[1]
for i in range(len(pts) - 1):
    b = 'head' if (pts[i][1] + pts[i + 1][1]) / 2 > zchin - 0.04 else 'torso'
    SEG.setdefault(b, []).append((Vector((0, 0, pts[i][1])), Vector((0, 0, pts[i + 1][1])), max(0.04, hw[i] * S)))

# ---- shoes: rounded boxes from the ankle, toes forward (+Y)
for side, an in {'L': 'anR', 'R': 'anL'}.items():
    ax, az = P(*j[an]); ax *= 1.0
    sec = []
    L0, L1 = -0.07, 0.19
    for k in range(9):
        t = k / 8; yv = L0 + (L1 - L0) * t
        hgt = 0.085 * (1 - 0.55 * t ** 1.6); wid = 0.05 * (0.85 + 0.25 * math.sin(math.pi * min(1, t * 1.2)))
        sec.append((yv, hgt, wid))
    rings = []
    for yv, hgt, wid in sec:
        rings.append((Vector((ax, yv, hgt / 2 + 0.004)), Vector((1, 0, 0)), wid, Vector((0, 0, 1)), hgt / 2 + 0.006, Vector((0, 1, 0))))
    d = Vector((0, 1, 0))
    p, A, ra, B, rb, _ = rings[0]; rings = [(p - d * 0.02, A, ra * 0.7, B, rb * 0.7, d)] + rings
    p, A, ra, B, rb, _ = rings[-1]; rings = rings + [(p + d * 0.025, A, ra * 0.7, B, rb * 0.7, d)]
    parts.append(('shoe' + side, rings))
    SEG.setdefault('an' + side, []).append((Vector((ax, 0, 0.05)), Vector((ax, 0.15, 0.04)), 0.06))

# ---- build meshes
def make_obj(name, rings, nseg=20):
    bm = bmesh.new(); vs = []
    for (p, A, ra, B, rb, d) in rings:
        ring = []
        for k in range(nseg):
            a_ = 2 * math.pi * k / nseg
            ring.append(bm.verts.new(p + A * (ra * math.cos(a_)) + B * (rb * math.sin(a_))))
        vs.append(ring)
    for i in range(len(vs) - 1):
        for k in range(nseg):
            bm.faces.new([vs[i][k], vs[i][(k + 1) % nseg], vs[i + 1][(k + 1) % nseg], vs[i + 1][k]])
    bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob

bpy.ops.wm.read_factory_settings(use_empty=True)
objs = [make_obj(n, r) for n, r in parts]
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active; body.name = 'body'
# fuse into one skin, smooth, simplify
rm = body.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.0065; rm.use_smooth_shade = True
bpy.ops.object.modifier_apply(modifier='rm')
sm = body.modifiers.new('sm', 'SMOOTH'); sm.factor = 0.6; sm.iterations = 6
bpy.ops.object.modifier_apply(modifier='sm')
dc = body.modifiers.new('dc', 'DECIMATE'); dc.ratio = min(1.0, 9000 / max(1, len(body.data.polygons)))
bpy.ops.object.modifier_apply(modifier='dc')
bpy.ops.object.shade_smooth()
me = body.data
print('faces', len(me.polygons), 'verts', len(me.vertices))

# ---- ponytail (separate, not fused)
tailInfo = None
if FEM:
    hz = P(0, j['top'][1])[1]
    base = Vector((0, -0.085, hz - 0.07))
    pts3 = [base + Vector((0, -0.07 * math.sin(t * 1.6) + 0.02 * t, -0.3 * t)) for t in [i / 8 for i in range(9)]]
    rings = []
    for i, p in enumerate(pts3):
        t = i / 8; r = 0.012 + 0.05 * math.sin(math.pi * min(1, 0.15 + t * 0.95)) * (1 - 0.5 * t)
        d = (pts3[min(8, i + 1)] - pts3[max(0, i - 1)]).normalized()
        A = Vector((1, 0, 0)); B = d.cross(A).normalized()
        rings.append((p, A, r, B, r * 0.8, d))
    pt = make_obj('tail', rings, 12)
    tailInfo = (base, pts3[4])

# ---- UVs: front projection into the cropped texture
cw, ch = CROP[2] - CROP[0], CROP[3] - CROP[1]
K_IN = 26
def uv_of(co, n=None):
    xpx = CX - co.x / S
    ypx = anY - (co.z - 0.09) / S
    if n is not None:  # on the sides and tops, sample a little inside the drawing, away from its outline
        k = K_IN * (1 - abs(n.y)) ** 1.5
        xpx += n.x * k; ypx += n.z * k
    return ((xpx - CROP[0]) / cw, 1 - (ypx - CROP[1]) / ch)
def mat(name):
    m = bpy.data.materials.new(name); return m
for o in [body] + ([pt] if FEM else []):
    me = o.data
    uvl = me.uv_layers.new(name='UV')
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index]
            uvl.data[li].uv = uv_of(v.co, v.normal)
mF, mB, mS, mH, mSo = mat('front'), mat('back'), mat('shoe'), mat('hair'), mat('sole')
body.data.materials.append(mF); body.data.materials.append(mB); body.data.materials.append(mS); body.data.materials.append(mSo)
for poly in body.data.polygons:
    c = poly.center; n = poly.normal
    if c.z < 0.118 and c.z < 0.09 + 0.03 or (c.z < 0.125 and abs(c.y) > 0.07):
        poly.material_index = 3 if c.z < 0.026 else 2
    elif n.y < -0.2:
        poly.material_index = 1
    else:
        poly.material_index = 0
if FEM:
    pt.data.materials.append(mH)

# ---- armature: joints, every bone pointing straight up
def J3(name, yv=0.0):
    x, z = P(*j[name]); return Vector((x, yv, z))
pel = J3('pelvis'); wai = J3('waist'); hdj = J3('headj')
joints = {
    'pelvis': (pel, None), 'torso': (wai, 'pelvis'), 'head': (hdj, 'torso'),
    'shL': (J3('shR'), 'torso'), 'elL': (J3('elR'), 'shL'), 'wrL': (J3('wrR'), 'elL'),
    'shR': (J3('shL'), 'torso'), 'elR': (J3('elL'), 'shR'), 'wrR': (J3('wrL'), 'elR'),
    'hipL': (J3('hipR'), 'pelvis'), 'knL': (J3('knR'), 'hipL'), 'anL': (Vector((P(*j['anR'])[0], 0, 0.09)), 'knL'),
    'hipR': (J3('hipL'), 'pelvis'), 'knR': (J3('knL'), 'hipR'), 'anR': (Vector((P(*j['anL'])[0], 0, 0.09)), 'knR'),
}
if FEM:
    joints['tail1'] = (tailInfo[0], 'head'); joints['tail2'] = (tailInfo[1], 'tail1')
arm = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
eb = {}
for n_, (p, par) in joints.items():
    b = arm.edit_bones.new(n_); b.head = p; b.tail = p + Vector((0, 0, 0.06)); b.roll = 0; eb[n_] = b
for n_, (p, par) in joints.items():
    if par: eb[n_].parent = eb[par]; eb[n_].use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')

# ---- skin weights: distance to each bone's segments, measured in that segment's radii
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / max(1e-9, ab.dot(ab)))); return (p - (a + ab * t)).length
def weigh(o, segs):
    groups = {n_: o.vertex_groups.new(name=n_) for n_ in joints}
    for v in o.data.vertices:
        p = v.co.copy()  # 3D: segments lie in the picture plane, so depth keeps the back of the shoulder off the arm bones
        if p.z < 0.13 and o.name == 'body' and v.co.z < 0.13:  # feet
            side = 'anL' if v.co.x < 0 else 'anR'
            k = max(0, min(1, (v.co.z - 0.07) / 0.06))
            groups[side].add([v.index], 1 - k * 0.5, 'REPLACE'); groups['kn' + side[-1]].add([v.index], k * 0.5, 'REPLACE'); continue
        sc = []
        for bn, lst in segs.items():
            d = min(segd(p, a, b) / r for a, b, r in lst)
            sc.append((d, bn))
        sc.sort(); top = sc[:3]
        ws = [(1 / (max(0.05, d) ** 8), bn) for d, bn in top]
        tot = sum(w for w, _ in ws)
        for w, bn in ws:
            if w / tot > 0.02: groups[bn].add([v.index], w / tot, 'REPLACE')
weigh(body, SEG)
if FEM:
    g1 = pt.vertex_groups.new(name='tail1'); g2 = pt.vertex_groups.new(name='tail2')
    for v in pt.data.vertices:
        k = max(0, min(1, (tailInfo[0].z - v.co.z) / 0.32 * 1.6 - 0.3))
        g1.add([v.index], 1 - k, 'REPLACE'); g2.add([v.index], k, 'REPLACE')
for o in [body] + ([pt] if FEM else []):
    o.parent = rig; md = o.modifiers.new('arm', 'ARMATURE'); md.object = rig
# ---- export
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'/tmp/rig/{NAME}.glb', export_format='GLB', use_selection=True, export_skins=True,
    export_animations=False, export_morph=False, export_yup=True, export_apply=False, export_materials='EXPORT', export_image_format='NONE')
json.dump({'S': S, 'CX': CX, 'anY': anY, 'crop': CROP, 'joints': {k: list(v[0]) for k, v in joints.items()}}, open(f'/tmp/rig/{NAME}.json', 'w'), indent=1)
print('ok', NAME)
