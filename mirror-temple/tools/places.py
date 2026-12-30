"""The four chambers of Mirror Temple, built and path-traced in Blender's Cycles (pip install bpy OpenEXR pillow scipy).
Each chamber is rendered twice from the same eye: asleep (door shut, dark) and awake (door open, sun and lamps).
The asleep render also gives colour, normals and depth, so the game can light the stone with moving beams.

  python places.py court|well|hall|star --out ../img [--w 3072] [--spp 64] [--state sleep|wake|both]"""
import argparse, sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../../smash-adda/tools')
from scene_lib import *
import scene_lib as L
from mathutils import noise as N
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='img'); ap.add_argument('--w', type=int, default=3072); ap.add_argument('--spp', type=int, default=64); ap.add_argument('--state', default='both'); ap.add_argument('--tmp', default='/tmp/mt'); ap.add_argument('--noenv', action='store_true'); A = ap.parse_args()
EYE = (0, 9.6, 7.8); PITCH = -46; TAN = .90          # the same numbers live in js/view.js
DW, DS, DH, DZ = 1.2, 2.05, 3.3, -5.0                # door: half width, where the arch starts, top, plane
rnd = R.uniform; pi = math.pi; PL = A.place

_area = area; _spot = spot
def spot(*a, **k): o = _spot(*a, **k); o.visible_glossy = False; return o
def area(*a, **k): o = _area(*a, **k); o.visible_glossy = False; return o
# ---------- materials ----------
def stone(name, a, b, rough=.8, bump=.5, scale=.9, dirt='#2a2018', dk=.75, var=.22, vein=None, coat=0, fine=26, crack=.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); MATS[name] = m; m.use_nodes = True; nt = m.node_tree; b_ = nt.nodes['Principled BSDF']; S = b_.inputs; n = nt.nodes.new; K = nt.links.new
    geo = n('ShaderNodeNewGeometry'); oi = n('ShaderNodeObjectInfo'); off = n('ShaderNodeVectorMath'); off.operation = 'MULTIPLY_ADD'; comb = n('ShaderNodeCombineXYZ'); K(oi.outputs['Random'], comb.inputs[0]); K(oi.outputs['Random'], comb.inputs[2]); K(comb.outputs[0], off.inputs[0]); off.inputs[1].default_value = (37, 11, 23); K(geo.outputs['Position'], off.inputs[2]); P = off.outputs[0]
    t = n('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 9; t.inputs['Roughness'].default_value = .65; K(P, t.inputs['Vector']); r = n('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .68; r.color_ramp.elements[0].color = (*rgb(a), 1); r.color_ramp.elements[1].color = (*rgb(b), 1); K(t.outputs[0], r.inputs[0]); col = r.outputs[0]
    def mix(mode, f, x, y):
        q = n('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = mode; q.inputs[0].default_value = f if not hasattr(f, 'links') else 0
        if hasattr(f, 'links'): K(f, q.inputs[0])
        K(x, q.inputs[6]); K(y, q.inputs[7]) if hasattr(y, 'links') else setattr(q.inputs[7], 'default_value', (*rgb(y), 1)); return q.outputs[2]
    if var:
        hv = n('ShaderNodeHueSaturation'); mr = n('ShaderNodeMapRange'); K(oi.outputs['Random'], mr.inputs[0]); mr.inputs[3].default_value = 1 - var; mr.inputs[4].default_value = 1 + var * .7; K(mr.outputs[0], hv.inputs['Value']); K(col, hv.inputs['Color']); col = hv.outputs[0]
    if vein:
        w = n('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = .7; w.inputs['Detail'].default_value = 14; w.inputs['Distortion'].default_value = 1.1; K(P, w.inputs['Vector']); vr = n('ShaderNodeValToRGB'); e = vr.color_ramp.elements; e[0].position = .47; e[0].color = (0, 0, 0, 1); e[1].position = .53; e[1].color = (0, 0, 0, 1); k = e.new(.5); k.color = (.26, .26, .26, 1); K(w.outputs[0], vr.inputs[0]); col = mix('MIX', vr.outputs[0], col, vein)
    ao = n('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = .22; ar = n('ShaderNodeValToRGB'); ar.color_ramp.elements[0].position = .35; ar.color_ramp.elements[1].position = .85; ar.color_ramp.elements[0].color = (dk, dk, dk, 1); ar.color_ramp.elements[1].color = (0, 0, 0, 1); K(ao.outputs['AO'], ar.inputs[0]); col = mix('MIX', ar.outputs[0], col, dirt)
    K(col, S['Base Color']); S['Roughness'].default_value = rough
    if rough < .7: rr = n('ShaderNodeMapRange'); K(t.outputs[0], rr.inputs[0]); rr.inputs[3].default_value = rough * .55; rr.inputs[4].default_value = min(1, rough * 1.5); K(rr.outputs[0], S['Roughness'])
    if coat: S['Coat Weight'].default_value = coat; S['Coat Roughness'].default_value = .06
    f = n('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = fine; f.inputs['Detail'].default_value = 8; f.inputs['Roughness'].default_value = .7; K(P, f.inputs['Vector']); g = n('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 3.4; g.inputs['Detail'].default_value = 4; K(P, g.inputs['Vector']); ad = n('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; K(g.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = 1.6; K(f.outputs[0], ad.inputs[2]); h = ad.outputs[0]
    bp = n('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .022; K(h, bp.inputs['Height']); K(bp.outputs[0], S['Normal']); return m
def metal(name, a, b, rough=.32): return mat(name, a, rough, 1, col2=b, nscale=6, bump=.12, bscale=30)
def glow(name, col, e): return mat(name, col, .5, emit=e)
GLASS = [.12]
def tinted(name, col):
    """coloured glass that lets coloured light through without caustics"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); MATS[name] = m; m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); n = nt.nodes.new; o = n('ShaderNodeOutputMaterial'); t = n('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (*rgb(col), 1); g = n('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .05; x = n('ShaderNodeMixShader'); x.inputs[0].default_value = .08; e = n('ShaderNodeEmission'); e.inputs[0].default_value = (*rgb(col), 1); e.inputs[1].default_value = GLASS[0]; ad = n('ShaderNodeAddShader'); K = nt.links.new; K(t.outputs[0], x.inputs[1]); K(g.outputs[0], x.inputs[2]); K(x.outputs[0], ad.inputs[0]); K(e.outputs[0], ad.inputs[1]); K(ad.outputs[0], o.inputs[0]); return m
def watermat(name, col, rough=.03, bump=.08, bs=2.2):
    m = bpy.data.materials.new(name); MATS[name] = m; m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; S = b.inputs; S['Base Color'].default_value = (*rgb(col), 1); S['Roughness'].default_value = rough; S['IOR'].default_value = 1.33; S['Specular IOR Level'].default_value = .9; t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = bs; t.inputs['Detail'].default_value = 3; tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], t.inputs['Vector']); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .1; nt.links.new(t.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], S['Normal']); return m

# ---------- shapes ----------
def panel(outer, holes, z, d, m, bevel=.012, axis='z', at=0, res=1):
    """flat shape in x,y with holes, `d` thick, front face at z (axis z) or standing on the side walls (axis x: outer is given in z,y)"""
    c = bpy.data.curves.new('pn', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(.001, d / 2 - bevel); c.bevel_depth = bevel; c.bevel_resolution = res; c.offset = -bevel
    for pts in [outer] + list(holes):
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, pts): p.co = (q[0], q[1], 0, 1)
    o = add(bpy.data.objects.new('pn', c), m)
    if axis == 'z': o.location = V(0, 0, z - d / 2); o.rotation_euler = (pi / 2, 0, 0)
    else: sgn = 1 if at < 0 else -1; o.location = V(at + sgn * -d / 2, 0, 0); o.rotation_euler = (pi / 2, 0, pi / 2) if sgn > 0 else (pi / 2, 0, -pi / 2)
    return o
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def pointed(w, sp, top, cx=0, y0=0, n=14):
    """door outline: straight sides, then two arcs meeting in a point (same curve as doorMask in js/view.js)"""
    R_ = [(cx + w * math.cos(t * pi / 2) ** .8 if t < 1 else cx, sp + (top - sp) * math.sin(t * pi / 2) ** 1.0) for t in [k / n for k in range(n + 1)]]; return [(cx - w, y0), (cx + w, y0)] + R_ + [(2 * cx - x, y) for x, y in R_[-2::-1]]
def cusped(w, sp, top, cx=0, y0=0, lobes=9, d=.32):
    base = pointed(w, sp, top, cx, y0, 40)[2:]; ln = [0]
    for i in range(1, len(base)): ln.append(ln[-1] + math.dist(base[i], base[i - 1]))
    def at(s):
        for i in range(1, len(base)):
            if ln[i] >= s: k = (s - ln[i - 1]) / max(1e-6, ln[i] - ln[i - 1]); return tuple(base[i - 1][j] + (base[i][j] - base[i - 1][j]) * k for j in (0, 1))
        return base[-1]
    nd = [at(ln[-1] * k / lobes) for k in range(lobes + 1)]; out = [(cx - w, y0), (cx + w, y0)]
    for a, b in zip(nd, nd[1:]):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; l = math.dist(a, b); nx, ny = (b[1] - a[1]) / l, -(b[0] - a[0]) / l
        if (mx - cx) * nx + (my - sp + .4) * ny < 0: nx, ny = -nx, -ny
        for k in range(8): t = k / 8; s = math.sin(t * pi) * l * d; out.append((a[0] + (b[0] - a[0]) * t + nx * s, a[1] + (b[1] - a[1]) * t + ny * s))
    out.append(nd[-1]); return out
def circle(cx, cy, r, n=24, a0=0): return [(cx + r * math.cos(a0 + 2 * pi * k / n), cy + r * math.sin(a0 + 2 * pi * k / n)) for k in range(n)]
def star(cx, cy, r, r2, n=8, a0=0): return [(cx + (r if k % 2 == 0 else r2) * math.cos(a0 + pi * k / n), cy + (r if k % 2 == 0 else r2) * math.sin(a0 + pi * k / n)) for k in range(2 * n)]
def clear(g):
    for o in g: bpy.data.objects.remove(o)
def spread(fn, places):
    """build once, copy many: places = (x, y, z, ry, s)"""
    g = group(fn); 
    for p in places: copy(g, *p)
    clear(g)
def petal(m, w=.2, h=.2, d=.06):
    vs, fs = [], []; n = 6
    for i in range(n + 1):
        t = i / n; ww = w / 2 * (1 - t ** 2.4) ** 1.05 if t < 1 else 0
        for j in range(5): u = j / 2 - 1; vs.append((u * ww, t * h, d * .7 * (1 - abs(u) ** 1.4) * (1 - .55 * t) + d * .45 * math.sin(t * pi * .9)))
    for i in range(n):
        for j in range(4): a = i * 5 + j; fs.append((a, a + 1, a + 6, a + 5))
    return mesh('petal', vs, fs, m, True)
def petals(x0, x1, y, z, m, w=.2, h=.2, d=.06, ry=0, up=True):
    """a row of lotus petals; along x, or along z when ry = +-90 degrees"""
    n = max(1, round((x1 - x0) / w)); s = (x1 - x0) / n
    def f():
        o = petal(m, s * .97, h, d)
        if not up: o.rotation_euler = (0, pi, 0)
    spread(f, [((x0 + s * (i + .5)), y, z, 0, 1) if not ry else (z, y, x0 + s * (i + .5), ry, 1) for i in range(n)])
def ashlar(u0, u1, y0, y1, w, mats, axis='z', h=.6, skip=lambda u, y: False, d=.5, jit=.025, lens=(.8, 1.5), face=1):
    """a wall of single stones. axis z: faces the camera at depth w. axis x: side wall at x = w facing `face`"""
    y = y0; row = 0
    while y < y1 - .01:
        hh = min(h * rnd(.9, 1.1), y1 - y); u = u0 - (row % 2) * .5
        while u < u1:
            l = rnd(*lens); a, b = max(u, u0), min(u + l, u1)
            if b - a > .06 and not skip((a + b) / 2, y + hh / 2):
                j = rnd(-jit, jit); c = (a + b) / 2
                if axis == 'z': box(c, y + .006, w - d / 2 + j, b - a - .014, hh - .014, d, R.choice(mats), bevel=.018)
                else: box(w - face * (d / 2 + j), y + .006, c, d, hh - .014, b - a - .014, R.choice(mats), bevel=.018)
            u += l
        y += hh; row += 1
def column(h, r, m, m2, n=8):
    def f():
        box(0, 0, 0, r * 3.1, .16, r * 3.1, m, bevel=.02); box(0, .16, 0, r * 2.7, .14, r * 2.7, m, bevel=.02); lathe(0, .30, 0, [(r * 1.25, 0), (r * 1.38, .05), (r * 1.25, .11), (r * 1.02, .13), (r * 1.12, .19), (r, .24)], m, 48)
        sh = h - 1.45; cyl((0, .54, 0), (0, .54 + sh * .36, 0), r, m, n=n, smooth=False); lathe(0, .54 + sh * .36, 0, [(r, 0), (r * 1.18, .04), (r * 1.18, .10), (r * .94, .14)], m2, 48); lathe(0, .54 + sh * .36 + .14, 0, [(r * .94 * (1 + .035 * (k % 2)), sh * .64 * k / 24 - .14 * (k / 24)) for k in range(25)], m, 16)
        y = .54 + sh; lathe(0, y, 0, [(r * .9, 0), (r * 1.2, .05), (r * 1.2, .10), (r * .9, .15), (r * 1.55, .34), (r * 1.6, .40), (r * 1.1, .44)], m2, 48)
        for k in range(12): a = 2 * pi * k / 12; o = petal(m, r * .62, .26, .05); o.location = V(math.cos(a) * r * .98, y + .12, math.sin(a) * r * .98); o.rotation_euler = Euler((-.38, 0, pi / 2 - a), 'XYZ')
        for yy, up in ((.56, 1), (.54 + sh * .34, 0), (y - .30, 1)):
            for k in range(14): a = 2 * pi * k / 14; o = petal(m2, r * .42, .22, .03); o.location = V(math.cos(a) * r * (1.0 if yy < 2 else .93), yy, math.sin(a) * r * (1.0 if yy < 2 else .93)); o.rotation_euler = Euler((0, 0 if up else pi, pi / 2 - a if up else -pi / 2 - a), 'XYZ')
        for k in range(5): lathe(0, .54 + sh * (.5 + k * .085), 0, [(r * .9, 0), (r * 1.03, .025), (r * .9, .05)], m, 40)
        box(0, y + .44, 0, r * 3, .12, r * 3, m, bevel=.02)
        for a in range(4): g = [box(math.cos(a * pi / 2) * r * 1.7, y + .56, math.sin(a * pi / 2) * r * 1.7, r * (2.2 if a % 2 == 0 else 1.1), .16, r * (1.1 if a % 2 == 0 else 2.2), m, bevel=.03)]
        box(0, y + .70, 0, r * 3.5, .2, r * 3.5, m, bevel=.02)
    return f
def ivy(px, py, pz, l, m, wall='z', seed=0, dens=46, sp=.16, sz=.055, stem=None):
    q = random.Random(seed); vs, fs = [], []; x, y, z = px, py, pz; pts = [(x, y, z)]
    for i in range(int(l / .12)):
        x += q.gauss(0, .045); y -= .12 * q.uniform(.7, 1.1); z += q.gauss(0, .02); pts.append((x, y, z)) if wall == 'z' else pts.append((px + (z - pz), y, pz + (x - px)))
        c = pts[-1]
        for k in range(int(dens * .12 * (1.2 - i * .12 / l))):
            o = [q.gauss(0, sp) if wall == 'z' else abs(q.gauss(0, .05)), q.gauss(0, .1), abs(q.gauss(0, .05)) if wall == 'z' else q.gauss(0, sp)]; n = Vector((q.gauss(0, .5), q.gauss(.35, .4), 1)) if wall == 'z' else Vector((1 if px < 0 else -1, q.gauss(.35, .4), q.gauss(0, .5))); n.normalize(); t = Vector((q.gauss(0, .5), -1, q.gauss(0, .3))); t = (t - n * t.dot(n)).normalized(); s = n.cross(t); p = Vector(c) + Vector(o); w = sz * q.uniform(.6, 1.5); i0 = len(vs)
            vs += [tuple(p), tuple(p + t * w * .7 + s * w * .75 + n * w * .12), tuple(p + t * w * 1.9), tuple(p + t * w * .7 - s * w * .75 + n * w * .12), tuple(p + t * w * .9 - n * w * .1)]; fs += [(i0, i0 + 1, i0 + 4), (i0 + 1, i0 + 2, i0 + 4), (i0 + 2, i0 + 3, i0 + 4), (i0 + 3, i0, i0 + 4)]
    if fs: mesh('ivy', vs, fs, m)
    if stem and len(pts) > 1: wire(pts, .008, stem)
def leaf(n, a, b):
    m = mat(n, a, .42, col2=b, nscale=1.3, lo=.3, hi=.7, coat=.15); m.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .15; return m
def fern(x, y, z, s, m, seed=0, k=13):
    q = random.Random(seed); vs, fs = [], []
    for i in range(k):
        a = 6.283 * i / k + q.uniform(-.2, .2); L_ = s * q.uniform(.7, 1.15); lift = q.uniform(.55, 1.1); P = [(math.cos(a) * L_ * t * (1 - .2 * t), L_ * (lift * t - 1.0 * t * t), math.sin(a) * L_ * t * (1 - .2 * t)) for t in [j / 16 for j in range(17)]]
        for j in range(1, 17):
            t = j / 16; w = s * .2 * math.sin(pi * min(1, .1 + .9 * t)) ** .8; p = P[j]; d = Vector(p) - Vector(P[j - 1]); 
            for g in (-1, 1): px, pz = -math.sin(a) * g, math.cos(a) * g; b = len(vs); vs += [(x + p[0], y + p[1], z + p[2]), (x + p[0] + d.x * .9, y + p[1] + d.y * .9, z + p[2] + d.z * .9), (x + p[0] + px * w + d.x * 1.2, y + p[1] - w * .25, z + p[2] + pz * w + d.z * 1.2)]; fs.append((b, b + 1, b + 2))
    mesh('fern', vs, fs, m)
def diya(x, y, z, m, on, s=1, light=0):
    lathe(x, y, z, [(0, 0), (.05 * s, 0), (.085 * s, .035 * s), (.09 * s, .05 * s), (.075 * s, .045 * s), (.0, .03 * s)], m, 20)
    if on:
        lathe(x, y + .045 * s, z, [(0, 0), (.017 * s, .02 * s), (.013 * s, .05 * s), (0, .095 * s)], glow('flame', '#ffa63d', 38), 12)
        if light: point(x, y + .16 * s, z, light, '#ff9a3c', .03)

# ---------- the parts every chamber shares ----------
def board(sl, sl2, inlay, edge):
    """7 x 7 slabs, 1 m each: smooth stone, thin metal lines, so the puzzle reads clearly"""
    for i in range(7):
        for j in range(7): box(i - 3, -.12, j - 3, .985, .12, .985, sl if (i + j) % 2 else sl2, bevel=.012)
    box(0, -.14, 0, 7.02, .128, 7.02, inlay, bevel=0)
    for s in (-1, 1): box(s * 3.67, -.12, 0, .3, .135, 7.64, edge, bevel=.02); box(0, -.12, s * 3.67, 7.02, .135, .3, edge, bevel=.02); box(s * 3.505, -.12, 0, .03, .125, 7.02, inlay, bevel=0); box(0, -.12, s * 3.505, 7.04, .125, .03, inlay, bevel=0)
    for i in range(7):
        for j in range(7): ring(i - 3, .0005, j - 3, .055, .075, inlay)
def ring(x, y, z, r0, r1, m, n=40, h=.002):
    vs, fs = [], []
    for k in range(n): a = 2 * pi * k / n; vs += [(x + math.cos(a) * r0, y + h, z + math.sin(a) * r0), (x + math.cos(a) * r1, y + h, z + math.sin(a) * r1)]
    fs = [(2 * k, 2 * k + 1, (2 * k + 3) % (2 * n), (2 * k + 2) % (2 * n)) for k in range(n)]; return mesh('ring', vs, fs, m)
def skirt(m, m2, y=-.45, w=7.64):
    """the raised edge of the platform"""
    for s in (-1, 1): box(s * (w / 2 + .1), y, 0, .36, -y - .1, w + .5, m, bevel=.02); box(0, y, s * (w / 2 + .1), w, -y - .1, .36, m, bevel=.02)
    petals(-w / 2, w / 2, y + .05, w / 2 + .28, m2, .26, -y - .2, .05); petals(-w / 2, w / 2, y + .05, w / 2 + .28, m2, .26, -y - .2, .05, pi / 2); petals(-w / 2, w / 2, y + .05, -w / 2 - .28, m2, .26, -y - .2, .05, -pi / 2)
def door(m, m2, gold, awake, leafm, warm='#ffbf66', power=1, lobes=9):
    z = DZ
    for k, (e, d) in enumerate([(.34, .16), (.62, .32), (.95, .5)]):      # stepped frame
        o = pointed(DW + e, DS + e * .5, DH + e * 1.15); h = pointed(DW + (e - .28 if k else 0), DS + (.5 * (e - .28) if k else 0), DH + ((e - .28) * 1.15 if k else 0)); panel(o, [], z + .1 + k * .001, .3, m, .01) if False else panel(o, [[(x, y + (.0 if y > 0 else -.001)) for x, y in h][::-1]], z + .34 - k * .1, .5, [m2, m, m2][k], .02)
    for s in (-1, 1):
        for k in range(13): o = petal(gold if k % 3 == 1 else m2, .2, .2, .04); o.location = V(s * (DW + .48), .2 + k * .2, z + .24)
    panel(rect(-2.95, -.4, 2.95, 4.95), [pointed(DW + .1, DS, DH + .1, 0, -.39)[::-1]], z - .03, .3, m, .01)
    # the two leaves
    if not awake:
        quad(-1.4, -.1, z - .3, 1.4, 3.6, z - .3, mat('shut', '#050403', 1))
        for s in (-1, 1): 
            out = [(x, y) for x, y in pointed(DW, DS, DH) if s * x >= -.001]; out = [(s * .012 if abs(x) < .02 else x, y) for x, y in out]; ys = min(out, key=lambda p: (abs(p[0]), p[1])); 
            pts = [(s * .012, 0)] + sorted([(p[0], p[1]) for p in pointed(DW, DS, DH) if s * p[0] > .02], key=lambda p: p[1]) + [(s * .012, DH - .02)]; panel(pts, [], z, .16, leafm, .01)
            for j in range(7):
                for i in range(4):
                    x, y = s * (.16 + i * .29), .22 + j * .36; 
                    if y < DS + .5 - i * .28: ball(x, y, z, .05, gold, 1, 1, .6, 14); ring_v(x, y, z + .004, .085, .105, gold)
            wire([(s * .1 + s * .11 * math.cos(a), 1.45 + .16 * math.sin(a), z + .05) for a in [2 * pi * k / 30 for k in range(31)]], .02, gold)
        # the sun seal across the middle, split in two when the door opens
        for r in (.42, .46): pass
    else:
        for i in range(6): box(0, -.12 + i * .16, z - .9 - i * .42, 3.4, .16, .44, m, bevel=.02)
        for s in (-1, 1): box(s * 1.9, -.2, z - 2.4, 1.0, 5, 4.2, m2, bevel=.02); 
        g = glow('beyond', warm, 9 * power); quad(-2.2, .5, z - 4.4, 2.2, 5, z - 4.4, g); area(0, 2.6, z - 3.8, (0, .6, 2), 2, 2.6, 420 * power, warm, spread=2.2)
    box(0, -.14, z - .1, 2.4, .13, .9, m2, bevel=.02)
def ring_v(x, y, z, r0, r1, m, n=28):
    vs = []
    for k in range(n): a = 2 * pi * k / n; vs += [(x + math.cos(a) * r0, y + math.sin(a) * r0, z), (x + math.cos(a) * r1, y + math.sin(a) * r1, z)]
    return mesh('ringv', vs, [(2 * k, 2 * k + 1, (2 * k + 3) % (2 * n), (2 * k + 2) % (2 * n)) for k in range(n)], m)
def sundisc(cx, cy, z, r, m, gold, mir, lit=None, rays=16):
    """carved sun over the door, set with bits of mirror"""
    panel(circle(cx, cy, r, 64), [], z + .1, .2, m, .03); ring_v(cx, cy, z + .105, r * .86, r * .93, gold, 64); core = lit or gold
    b = ball(cx, cy, z + .1, r * .34, core, 1, 1, .35, 40)
    for k in range(rays): a = 2 * pi * k / rays; o = petal(gold if k % 2 else mir, r * .19, r * .46, .035); o.location = V(cx + math.cos(a) * r * .37, cy + math.sin(a) * r * .37, z + .105); o.rotation_euler = Euler((0, pi / 2 - a, 0)) 
    for k in range(40): a = 2 * pi * k / 40; ball(cx + math.cos(a) * r * .965, cy + math.sin(a) * r * .965, z + .1, r * .026, gold, seg=10)

def beamstone(x, z0, z1, y, m, m2, w=.62):
    """stone beam lying on a row of columns"""
    box(x, y, (z0 + z1) / 2, w, .34, z1 - z0, m, bevel=.03); box(x, y + .34, (z0 + z1) / 2, w + .22, .10, z1 - z0 + .1, m2, bevel=.02)
    for s in (-1, 1): petals(z0, z1, y + .05, x + s * (w / 2 + .01), m2, .24, .24, .04, s * pi / 2)
    n = int((z1 - z0) / .55)
    for k in range(n): zz = z0 + (z1 - z0) * (k + .5) / n; o = petal(m2, .3, .34, .05); o.location = V(x, y + .445, zz + .17); o.rotation_euler = Euler((pi / 2 - .02, 0, 0))
exec(open(HERE + '/chambers.py').read())

# ---------- pictures ----------
def aces(x): return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
def srgb(x): return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
def webp(a, path, q):
    from PIL import Image
    d = np.random.default_rng(1).random(a.shape[:2] + (1,), np.float32) - .5; Image.fromarray((np.clip(a * 255 + .5 + d * .7, 0, 255)).astype(np.uint8)).save(path, quality=q, method=5)
def shoot(state, P):
    s = bpy.context.scene; setup(A.spp, 0); c = s.cycles; c.max_bounces = 8; c.diffuse_bounces = 5; c.transparent_max_bounces = 16; c.adaptive_threshold = .03; c.sample_clamp_indirect = 8; os.makedirs(A.tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True)
    vl = s.view_layers[0]; vl.use_pass_z = False; vl.use_pass_diffuse_color = vl.use_pass_normal = state == 'sleep'
    k = cam(); k.location = V(*EYE); k.rotation_euler = Euler((math.radians(90 + PITCH), 0, 0)); k.data.sensor_fit = 'HORIZONTAL'; k.data.angle = 2 * math.atan(TAN)
    W = A.w; s.render.resolution_x = s.render.resolution_y = W; s.render.resolution_percentage = 100; im = s.render.image_settings
    try: im.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; f = f'{A.tmp}/{PL}-{state}.exr'; s.render.filepath = f; print('render', PL, state, len(bpy.data.objects), '%.0fs' % (time.time() - T0), flush=True); bpy.ops.render.render(write_still=True); print('rendered %.0fs' % (time.time() - T0), flush=True)
    import OpenEXR; ch = {k: v for p in OpenEXR.File(f, separate_channels=True).parts for k, v in p.channels.items()}
    def get(p, c3):
        r = []
        for q in c3: n = next(n for n in ch if n.endswith(p + '.' + q)); r.append(ch[n].pixels.astype(np.float32))
        return np.stack(r, -1)
    a = get('Combined', 'RGB') * P['ex']; a = glare(np.ascontiguousarray(a), 1.4, P.get('glow', .07)); np.save(f'{A.tmp}/{PL}-{state}.npy', a.astype(np.float16)); webp(srgb(aces(a)), f'{A.out}/{PL}-{state}.webp', 82)
    if state == 'sleep':
        from PIL import Image; h = W // 2; al = get('Diffuse Color', 'RGB').reshape(h, 2, h, 2, 3).mean((1, 3)); webp(srgb(np.clip(al, 0, 1)), f'{A.out}/{PL}-colour.webp', 74); n = get('Normal', 'XYZ').reshape(h, 2, h, 2, 3).mean((1, 3)); n = np.stack([n[..., 0], n[..., 2], -n[..., 1]], -1); n /= np.maximum(1e-4, np.linalg.norm(n, axis=-1, keepdims=True)); webp(n * .5 + .5, f'{A.out}/{PL}-normal.webp', 80); grid(k)
    if not A.noenv:
        try: im.media_type = 'IMAGE'
        except Exception: pass
        k = cam(); k.data.type = 'PANO'
        try: k.data.panorama_type = 'EQUIRECTANGULAR'
        except Exception: k.data.cycles.panorama_type = 'EQUIRECTANGULAR'
        k.location = V(0, 1.1, 0); k.rotation_euler = Euler((pi / 2, 0, 0)); s.cycles.samples = 96; vl.use_pass_diffuse_color = vl.use_pass_normal = False; render(f'{A.tmp}/{PL}-{state}-e.exr', 512, 256); save(np.clip(pixels(f'{A.tmp}/{PL}-{state}-e.exr') * P['ex'], 0, 40), f'{A.out}/{PL}-{state}.hdr', 'HDR')
def grid(c):
    """how far away things are: 1/distance along the view axis on a 193 x 193 grid"""
    G = 193; s = bpy.context.scene; hide = [x for x in s.collection.objects if 'mist' in x or not x.visible_camera or x.type not in ('MESH', 'CURVE')]
    for x in hide: x.hide_viewport = True
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); M = c.matrix_world.copy(); Mi = M.inverted(); o = M.translation; out = np.zeros((G, G), np.float32)
    for j in range(G):
        for i in range(G):
            d = M.to_3x3() @ Vector(((i / (G - 1) * 2 - 1) * TAN, (1 - j / (G - 1) * 2) * TAN, -1)); hit, loc, *_ = s.ray_cast(dg, o, d.normalized(), distance=400); out[j, i] = 1 / max(.3, -(Mi @ loc).z) if hit else 1 / 90
    for x in hide: x.hide_viewport = False
    out.astype('<f2').tofile(f'{A.out}/{PL}.depth')
if __name__ == '__main__':
    for st_ in (['sleep', 'wake'] if A.state == 'both' else [A.state]):
        reset(); R.seed(11); s = bpy.context.scene; P = CHAMBERS[PL](st_ == 'wake'); shoot(st_, P)
