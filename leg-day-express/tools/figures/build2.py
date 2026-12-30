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

# ---- v46: swap the tube body for a sculpted mesh (made from the same drawing), fitted to the drawing
import os
SCULPT = os.environ.get('SCULPT')
if SCULPT:
    bpy.data.objects.remove(body, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=SCULPT)
    body = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name != 'tail'][0]
    for o in list(bpy.context.scene.objects):
        if o.type == 'EMPTY': bpy.data.objects.remove(o, do_unlink=True)
    body.name = 'body'; body.parent = None
    bpy.context.view_layer.objects.active = body; body.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = body.data
    V = np.array([v.co[:] for v in me.vertices])
    V[:, 0] *= -1; V[:, 1] *= -1          # face +Y like the drawing rig
    zmin, zmax = V[:, 2].min(), V[:, 2].max()
    sc = TOPZ / (zmax - zmin); V *= sc; V[:, 2] -= V[:, 2].min()
    # fit to the drawing silhouette: search a small scale/offset that best overlaps the figure mask
    sub = V[::7]
    def score(k, dx, dz):
        X = sub[:, 0] * k + dx; Z = sub[:, 2] * k + dz
        px = np.round(CX - X / S).astype(int); py = np.round(anY - (Z - 0.09) / S).astype(int)
        ok = (px >= 0) & (px < W) & (py >= 0) & (py < H)
        return M[py[ok], px[ok]].mean() if ok.any() else 0
    best = (score(1, 0, 0), 1, 0, 0)
    for k in np.linspace(0.94, 1.06, 13):
        for dx in np.linspace(-0.05, 0.05, 11):
            for dz in np.linspace(-0.05, 0.05, 11):
                sv = score(k, dx, dz)
                if sv > best[0]: best = (sv, k, dx, dz)
    print('fit', best)
    _, k, dx, dz = best
    V *= k; V[:, 0] += dx; V[:, 2] += dz
    # depth: put the chest's middle on the picture plane (bones and weight segments live at y = 0)
    zc = P(0, j['chest'][1])[1]; band = np.abs(V[:, 2] - zc) < 0.06
    V[:, 1] -= (V[band, 1].min() + V[band, 1].max()) / 2
    for i, v in enumerate(me.vertices): v.co = V[i]
    me.update()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0005); bpy.ops.object.mode_set(mode='OBJECT')
    dc = body.modifiers.new('dc', 'DECIMATE'); dc.ratio = min(1.0, int(os.environ.get('FACES', '15000')) / max(1, len(me.polygons)))
    bpy.ops.object.modifier_apply(modifier='dc')
    for m_ in list(me.materials): pass
    me.materials.clear()
    bpy.ops.object.shade_smooth()
    me.calc_normals_split() if hasattr(me, 'calc_normals_split') else None
    print('sculpt faces', len(me.polygons))
    # v48: the sculpt's open fingers read as claws in motion; swap each hand for a smooth rounded fist
    import bmesh as _bmh
    bmh = _bmh.new(); bmh.from_mesh(me); bmh.verts.ensure_lookup_table()
    FISTS = []
    for wn in ('wrR', 'wrL'):
        wx, wz = P(*j[wn]); sg = 1 if wx > 0 else -1
        hv = [v for v in bmh.verts if v.co.z < wz - 0.005 and v.co.z > wz - 0.16 and v.co.x * sg > 0.185]
        c = Vector((sum(v.co.x for v in hv), sum(v.co.y for v in hv), sum(v.co.z for v in hv))) / max(1, len(hv))
        print('hand', wn, len(hv), tuple(round(t, 3) for t in c))
        _bmh.ops.delete(bmh, geom=hv, context='VERTS')
        cz = wz - 0.062
        r = _bmh.ops.create_uvsphere(bmh, u_segments=14, v_segments=10, radius=1.0)
        for v in r['verts']:
            v.co = Vector((wx + sg * 0.004 + v.co.x * 0.04, c.y + v.co.y * 0.047, cz + v.co.z * 0.066))
        FISTS.append(('wrL' if wx < 0 else 'wrR', [v for v in r['verts']]))
    bmh.verts.ensure_lookup_table(); bmh.verts.index_update()
    FISTC = [(g, [tuple(v.co) for v in vs]) for g, vs in FISTS]
    bmh.normal_update(); bmh.to_mesh(me); bmh.free(); me.update()
    bpy.ops.object.shade_smooth()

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
HEADMAP = None
if SCULPT:
    # the sculpt's head is not exactly the drawing's: map head points with their own scale, top to top
    Vh = np.array([v.co[:] for v in body.data.vertices])
    zt = Vh[:, 2].max(); zc_ = P(0, j['headc'][1])[1]
    band = np.abs(Vh[:, 2] - (zt - (zt - zc_) * 1.0)) < 0.01
    sw = Vh[band, 0].max() - Vh[band, 0].min()
    yy = int(j['headc'][1]); row = np.where(M[yy])[0]; row = row[np.abs(row - CX) < 200]
    dw = (row.max() - row.min()) * S
    hs = sw / dw; HEADMAP = (zt, hs, P(0, j['neck'][1])[1])
    print('head map', zt, hs, sw, dw)
def uv_of(co, n=None):
    xpx = CX - co.x / S
    ypx = anY - (co.z - 0.09) / S
    if HEADMAP and co.z > HEADMAP[2] - 0.03:
        zt, hs, zn = HEADMAP; w = min(1, (co.z - (zn - 0.03)) / 0.05)
        hx = CX - co.x / (S * hs); hy = j['top'][1] + (zt - co.z) / (S * hs)
        xpx += (hx - xpx) * w; ypx += (hy - ypx) * w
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
HAIRPX = j['top'][1] + (j['headc'][1] - j['top'][1]) * 0.55  # hairline on the drawing (px)
mF, mB, mS, mH, mSo = mat('front'), mat('back'), mat('shoe'), mat('hair'), mat('sole')
body.data.materials.append(mF); body.data.materials.append(mB); body.data.materials.append(mS); body.data.materials.append(mSo)
for poly in body.data.polygons:
    c = poly.center; n = poly.normal
    if c.z < 0.118 and c.z < 0.09 + 0.03 or (c.z < 0.125 and abs(c.y) > 0.07):
        poly.material_index = 3 if c.z < 0.026 else 2
    elif n.y < -0.2 or (SCULPT and c.z > P(0, j['chin'][1])[1] + 0.02 and (n.y < -0.05 or (HEADMAP and c.z > HEADMAP[0] - (j['top'][1] and (HAIRPX - j['top'][1]) * S * HEADMAP[1]) and n.y < 0.7))):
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
if not SCULPT:
    weigh(body, SEG)
else:
    # sculpted mesh: Blender's bone-heat weights on a helper skeleton whose bones run along the limbs,
    # then the same group names drive the real (straight-up) rig
    seg = {
        'pelvis': (J3('pelvis'), J3('waist')), 'torso': (J3('waist'), J3('headj')), 'head': (J3('headj'), J3('top')),
        'shL': (J3('shR'), J3('elR')), 'elL': (J3('elR'), J3('wrR')), 'wrL': (J3('wrR'), J3('wrR') + Vector((0, 0, -0.12))),
        'shR': (J3('shL'), J3('elL')), 'elR': (J3('elL'), J3('wrL')), 'wrR': (J3('wrL'), J3('wrL') + Vector((0, 0, -0.12))),
        'hipL': (J3('hipR'), J3('knR')), 'knL': (J3('knR'), Vector((P(*j['anR'])[0], 0, 0.09))), 'anL': (Vector((P(*j['anR'])[0], 0, 0.09)), Vector((P(*j['anR'])[0], 0.14, 0.03))),
        'hipR': (J3('hipL'), J3('knL')), 'knR': (J3('knL'), Vector((P(*j['anL'])[0], 0, 0.09))), 'anR': (Vector((P(*j['anL'])[0], 0, 0.09)), Vector((P(*j['anL'])[0], 0.14, 0.03))),
    }
    par = {k: v[1] for k, v in joints.items()}
    ha = bpy.data.armatures.new('heat'); hr = bpy.data.objects.new('heat', ha); bpy.context.collection.objects.link(hr)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = hr; hr.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); hb = {}
    for n_, (a_, b_) in seg.items():
        e = ha.edit_bones.new(n_); e.head = a_; e.tail = b_; hb[n_] = e
    for n_ in seg:
        if par[n_]: hb[n_].parent = hb[par[n_]]
    bpy.ops.object.mode_set(mode='OBJECT')
    body.vertex_groups.clear()
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); hr.select_set(True); bpy.context.view_layer.objects.active = hr
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    print('heat groups', [g.name for g in body.vertex_groups][:20])
    for m_ in list(body.modifiers): body.modifiers.remove(m_)
    body.parent = None
    bpy.data.objects.remove(hr, do_unlink=True)
    # fists: rigid on their wrist bone
    allg = list(body.vertex_groups)
    for gname_, cos in FISTC:
        cs = {tuple(round(t, 5) for t in c_) for c_ in cos}
        ids = [v.index for v in body.data.vertices if tuple(round(t, 5) for t in v.co) in cs]
        print('fist', gname_, len(ids))
        for g in allg: g.remove(ids)
        body.vertex_groups[gname_].add(ids, 1.0, 'REPLACE')
    # bone heat bleeds between the hanging hands and the thighs: inside the hip line, below the waist, no arm weights
    armg = {g.index for g in body.vertex_groups if g.name[:2] in ('sh', 'el', 'wr')}
    xin = abs(J3('hipL').x) + 0.075; zw = J3('waist').z
    for v in body.data.vertices:
        if v.co.z < zw and abs(v.co.x) < xin:
            ws = [(g.group, g.weight) for g in v.groups]
            keep = [(gi_, w) for gi_, w in ws if gi_ not in armg and w > 0]
            if len(keep) < len(ws) and keep:
                tot = sum(w for _, w in keep)
                for gi_, w in ws:
                    if gi_ in armg: body.vertex_groups[gi_].remove([v.index])
                for gi_, w in keep: body.vertex_groups[gi_].add([v.index], w / tot, 'REPLACE')
    # where a fist touches the thigh the sculpt is one surface: cut faces that join an arm to the hips/legs
    dom = {}
    for v in body.data.vertices:
        if v.groups: dom[v.index] = max(v.groups, key=lambda g: g.weight).group
    gname = {g.index: g.name for g in body.vertex_groups}
    def kind(i):
        n_ = gname.get(dom.get(i), '')
        return 'arm' if n_[:2] in ('sh', 'el', 'wr') else 'low' if n_ in ('pelvis', 'hipL', 'hipR', 'knL', 'knR') else 'other'
    import bmesh as _bm
    bm_ = _bm.new(); bm_.from_mesh(body.data); bm_.faces.ensure_lookup_table()
    cut = [f for f in bm_.faces if {kind(v.index) for v in f.verts} >= {'arm', 'low'} and f.calc_center_median().z < zw + 0.05]
    print('cut faces', len(cut))
    _bm.ops.delete(bm_, geom=cut, context='FACES'); bm_.to_mesh(body.data); bm_.free(); body.data.update()
    # feet: keep the shoes rigid on the ankle
    gi = {g.name: g for g in body.vertex_groups}
    for v in body.data.vertices:
        if v.co.z < 0.1:
            side = 'anL' if v.co.x < 0 else 'anR'
            for g in body.vertex_groups:
                try: g.remove([v.index])
                except Exception: pass
            k = max(0, min(1, (v.co.z - 0.06) / 0.04))
            gi[side].add([v.index], 1 - 0.5 * k, 'REPLACE'); gi['kn' + side[-1]].add([v.index], 0.5 * k, 'REPLACE')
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
