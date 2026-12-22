"""Shared helpers for the four path-traced places (Blender's Cycles through `pip install bpy`).
Everything is written in the game's own axes: x right, y up, z towards the player's camera, metres."""
import bpy, math, random, sys, os, numpy as np
from mathutils import Vector, Matrix, Euler
R = random.Random(7)
TW, TL, TH = 1.525, 2.74, .76
def V(x, y, z): return Vector((x, -z, y))
MATS = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
def rgb(h):
    if not isinstance(h, str): return tuple(h)[:3]
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)

def mat(name, col='#888888', rough=.6, metal=0, emit=0, noise=None, bump=0, bscale=40, col2=None, nscale=3, ndetail=8, coat=0, trans=0, kind='noise', stretch=(1, 1, 1), lo=.35, hi=.65, spec=.5, sss=0, alpha=1, coords='Object'):
    """col/col2 mixed by a procedural texture; bump adds fine relief"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); MATS[name] = m; m.use_nodes = True; nt = m.node_tree; b = nt.nodes.get('Principled BSDF') or nt.nodes.new('ShaderNodeBsdfPrincipled')
    S = b.inputs; S['Base Color'].default_value = (*rgb(col), 1); S['Roughness'].default_value = rough; S['Metallic'].default_value = metal; S['Specular IOR Level'].default_value = spec
    if coat: S['Coat Weight'].default_value = coat; S['Coat Roughness'].default_value = .08
    if trans: S['Transmission Weight'].default_value = trans
    if alpha < 1: S['Alpha'].default_value = alpha
    if emit: S['Emission Color'].default_value = (*rgb(col), 1); S['Emission Strength'].default_value = emit
    if col2 or bump:
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; nt.links.new(tc.outputs[coords], mp.inputs[0])
    if col2:
        if kind == 'noise': t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = nscale; t.inputs['Detail'].default_value = ndetail; t.inputs['Roughness'].default_value = .62; o = t.outputs[0]
        elif kind == 'wave': t = nt.nodes.new('ShaderNodeTexWave'); t.inputs['Scale'].default_value = nscale; t.inputs['Distortion'].default_value = 7; t.inputs['Detail'].default_value = 4; t.inputs['Detail Scale'].default_value = 1.2; o = t.outputs[1]
        elif kind == 'voronoi': t = nt.nodes.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = nscale; o = t.outputs[0]
        elif kind == 'brick': t = nt.nodes.new('ShaderNodeTexBrick'); t.inputs['Scale'].default_value = nscale; o = t.outputs[1]
        nt.links.new(mp.outputs[0], t.inputs['Vector']); r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = lo; r.color_ramp.elements[1].position = hi
        r.color_ramp.elements[0].color = (*rgb(col), 1); r.color_ramp.elements[1].color = (*rgb(col2), 1); nt.links.new(o, r.inputs[0]); nt.links.new(r.outputs[0], S['Base Color'])
        if emit: nt.links.new(r.outputs[0], S['Emission Color'])
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bscale; n.inputs['Detail'].default_value = 6; nt.links.new(mp.outputs[0], n.inputs['Vector']); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02; nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], S['Normal'])
    return m

def haze(m, col, amt):
    """aerial perspective: mix a material towards the colour of the air"""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*rgb(col), 1); e.inputs[1].default_value = .95; x = nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = amt; nt.links.new(b.outputs[0], x.inputs[1]); nt.links.new(e.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], o.inputs[0]); return m
def mist(z, y0, y1, w, col, amt):
    """a soft bank of valley fog: a camera-only sheet that fades at top and bottom"""
    m = bpy.data.materials.new('mist'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; o = N('ShaderNodeOutputMaterial'); e = N('ShaderNodeEmission'); e.inputs[0].default_value = (*rgb(col), 1); t = N('ShaderNodeBsdfTransparent'); x = N('ShaderNodeMixShader'); g = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); r = N('ShaderNodeValToRGB'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 7; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (3, 1, .8); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; rr = N('ShaderNodeValToRGB'); rr.color_ramp.elements[0].position = .32; rr.color_ramp.elements[1].position = .62
    L = nt.links.new; L(g.outputs['Generated'], s.inputs[0]); L(s.outputs[2], r.inputs[0]); L(g.outputs['Generated'], mp.inputs[0]); L(mp.outputs[0], n.inputs['Vector']); L(n.outputs[0], rr.inputs[0]); E_ = r.color_ramp.elements; E_[0].position = 0; E_[0].color = (0, 0, 0, 1); E_[1].position = 1; E_[1].color = (0, 0, 0, 1); k = E_.new(.35); k.color = (amt, amt, amt, 1); L(r.outputs[0], mu.inputs[0]); L(rr.outputs[0], mu.inputs[1]); L(mu.outputs[0], x.inputs[0]); L(t.outputs[0], x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0])
    q = quad(-w / 2, y0, z, w / 2, y1, z, m); q.visible_shadow = False; q.visible_diffuse = False; q.visible_glossy = False; q['mist'] = 1; return q
def add(o, m=None, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    return o
def mesh(name, verts, faces, m=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([V(*v) for v in verts], [], faces); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return add(bpy.data.objects.new(name, me), m)
def box(x, y, z, w, h, d, m, ry=0, rx=0, rz=0, bevel=.006):
    """centre x,z; y = bottom"""
    import bmesh
    me = bpy.data.meshes.new('box'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); 
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h))
    if bevel and min(w, h, d) > bevel * 3: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES')
    bm.to_mesh(me); bm.free(); o = add(bpy.data.objects.new('box', me), m); o.location = V(x, y + h / 2, z); o.rotation_euler = Euler((rx, -rz, ry)); return o
def cyl(p, q, r, m, r2=None, n=20, smooth=True, caps=True):
    import bmesh
    a, b = V(*p), V(*q); L = (b - a).length; me = bpy.data.meshes.new('cyl'); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=L); bm.to_mesh(me); bm.free()
    if smooth: 
        for f in me.polygons: f.use_smooth = len(f.vertices) == 4
    o = add(bpy.data.objects.new('cyl', me), m); o.location = (a + b) / 2; o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler(); return o
def ball(x, y, z, r, m, sy=1, sx=1, sz=1, seg=24):
    import bmesh
    me = bpy.data.meshes.new('ball'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = add(bpy.data.objects.new('ball', me), m); o.location = V(x, y, z); o.scale = (sx, sz, sy); return o
def lathe(x, y, z, prof, m, n=32):
    vs = []; fs = []
    for r, h in prof:
        for k in range(n): a = 2 * math.pi * k / n; vs.append((x + math.cos(a) * r, y + h, z + math.sin(a) * r))
    for i in range(len(prof) - 1):
        for k in range(n): fs.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    return mesh('lathe', vs, fs, m, True)
def quad(x0, y0, z0, x1, y1, z1, m):
    """axis-aligned rectangle (one of the spans is zero)"""
    if y0 == y1: v = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]
    elif z0 == z1: v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)]
    else: v = [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)]
    return mesh('quad', v, [(0, 1, 2, 3)], m)
FONT = {}
def text(s, x, y, z, size, m, ry=0, font=None, ext=.004, align='CENTER'):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.extrude = ext; c.align_x = align; c.align_y = 'CENTER'
    f = font or os.environ.get('FONT')
    if f: FONT.setdefault(f, bpy.data.fonts.load(f)); c.font = FONT[f]
    o = add(bpy.data.objects.new('t', c), m); o.location = V(x, y, z); o.rotation_euler = Euler((math.pi / 2, 0, ry)); return o
def wire(pts, r, m):
    c = bpy.data.curves.new('w', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*V(*q), 1)
    return add(bpy.data.objects.new('w', c), m)
def sag(a, b, d, n=24):
    return [tuple(a[i] + (b[i] - a[i]) * t - (d * 4 * t * (1 - t) if i == 1 else 0) for i in range(3)) for t in [k / n for k in range(n + 1)]]
def sun(direction, strength, col, angle=.01):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.color = rgb(col); l.angle = angle; o = bpy.data.objects.new('sun', l); bpy.context.scene.collection.objects.link(o); o.rotation_euler = V(*direction).to_track_quat('-Z', 'Y').to_euler(); return o
def area(x, y, z, target, w, h, power, col='#ffffff', vis=False, spread=math.pi):
    l = bpy.data.lights.new('area', 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; l.energy = power; l.color = rgb(col); l.spread = spread; o = bpy.data.objects.new('area', l); bpy.context.scene.collection.objects.link(o); o.location = V(x, y, z); o.rotation_euler = (V(*target) - V(x, y, z)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = vis; return o
def spot(x, y, z, target, power, deg, col='#ffffff', blend=.4, size=.15):
    l = bpy.data.lights.new('spot', 'SPOT'); l.energy = power; l.spot_size = math.radians(deg); l.spot_blend = blend; l.color = rgb(col); l.shadow_soft_size = size; o = bpy.data.objects.new('spot', l); bpy.context.scene.collection.objects.link(o); o.location = V(x, y, z); o.rotation_euler = (V(*target) - V(x, y, z)).to_track_quat('-Z', 'Y').to_euler(); return o
def point(x, y, z, power, col='#ffffff', size=.05):
    l = bpy.data.lights.new('pt', 'POINT'); l.energy = power; l.color = rgb(col); l.shadow_soft_size = size; o = bpy.data.objects.new('pt', l); bpy.context.scene.collection.objects.link(o); o.location = V(x, y, z); o.visible_camera = False; return o
def copy(objs, x=0, y=0, z=0, ry=0, s=1):
    """linked copies moved by (x,y,z), turned about the group's own origin"""
    out = []; M = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Scale(s, 4)
    for o in objs:
        c = o.copy(); bpy.context.scene.collection.objects.link(c); c.matrix_world = M @ o.matrix_world; out.append(c)
    return out
def group(fn):
    before = {o.name for o in bpy.data.objects}; fn(); bpy.context.view_layer.update(); return [o for o in bpy.data.objects if o.name not in before]

def sky(top, mid, low, strength=1, sunview=None):
    """gradient sky by elevation. stops: colours for zenith, middle, horizon"""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; bg.inputs[1].default_value = strength
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(sp.outputs[2], r.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*rgb(low), 1); e[1].position = .7; e[1].color = (*rgb(top), 1); k = e.new(.18); k.color = (*rgb(mid), 1); nt.links.new(r.outputs[0], bg.inputs[0]); return nt, r, bg

def person(path, x, y, z, ry=0, pose=None, s=1):
    """one of the game's own people, posed: pose = {bone: (rx, ry, rz)} in game axes"""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    for b, e in (pose or {}).items():
        pb = arm.pose.bones[b]; pb.rotation_mode = 'QUATERNION'; rest = pb.bone.matrix_local.to_3x3()
        g = Euler((e[0], -e[2], e[1])).to_matrix(); pb.rotation_quaternion = (rest.inverted() @ g @ rest).to_quaternion()
    arm.location = V(x, y, z); arm.rotation_mode = 'XYZ'; arm.rotation_euler = (0, 0, ry); arm.scale = (s, s, s); bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in new:
        if o.type == 'MESH' and o.parent == arm or (o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)):
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); c = add(bpy.data.objects.new('person', me)); c.matrix_world = o.matrix_world; out.append(c)
    for o in new: bpy.data.objects.remove(o)
    return out

# ---------- the table: hidden from the camera (the game draws its own) but it still casts shadows and reflections ----------
def table(top='#1d5c8f', leg='#22262b'):
    t = mat('tabletop', top, .38); l = mat('tableleg', leg, .4, .6); o = [box(0, TH - .03, 0, TW, .03, TL, t, bevel=.002)]
    for sx in (-1, 1):
        for sz in (-1, 1): o.append(box(sx * .55, 0, sz * .95, .05, TH - .03, .05, l))
        o.append(box(sx * .55, .35, 0, .04, .04, 1.9, l))
    o.append(box(0, TH, 0, TW + .3, .1525, .01, mat('net', '#e8e8e8', .9, alpha=.35), bevel=0))
    for k in o: k.visible_camera = False
    return o

# ---------- renders ----------
EYE = (0, 1.62, 3.05); PITCH = -7; HFOV = 112; ASPECT = 1.6
def setup(samples, exposure=0, look='AgX - Medium High Contrast', clamp=6):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.transmission_bounces = 4; c.transparent_max_bounces = 12; c.sample_clamp_indirect = clamp; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True
    s.render.use_persistent_data = True; s.render.threads_mode = 'AUTO'
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.view_layers[0].use_pass_z = True
def cam(kind='PERSP'):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; c.clip_end = 5000; return o
import time
T0 = time.time()
def render(path, w, h):
    print('render', path, '%.0fs' % (time.time() - T0), len(bpy.data.objects), flush=True)
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.render.filepath = path; s.render.image_settings.file_format = 'OPEN_EXR'; bpy.ops.render.render(write_still=True)
def pixels(path):
    im = bpy.data.images.load(path, check_existing=False); a = np.empty(im.size[0] * im.size[1] * im.channels, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], im.channels); bpy.data.images.remove(im); return a      # bottom row first
def save(a, path, fmt, q=88, colorspace=None):
    h, w = a.shape[:2]; im = bpy.data.images.new('o', w, h, alpha=False, float_buffer=True); b = np.ones((h, w, 4), np.float32); b[..., :3] = a[..., :3]; im.pixels.foreach_set(b.ravel()); s = bpy.context.scene; s.render.image_settings.file_format = fmt
    if fmt in ('JPEG', 'WEBP'): s.render.image_settings.quality = q
    if fmt == 'HDR': im.filepath_raw = path; im.file_format = 'HDR'; im.save()
    else: s.render.image_settings.color_mode = 'RGB'; im.save_render(path, scene=s)
    bpy.data.images.remove(im)
def blur(a, r):
    for ax in (0, 1):
        for _ in range(3):
            p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(3)], 'edge'); c = np.cumsum(p, ax, dtype=np.float64); n = 2 * r + 1
            a = ((np.take(c, range(n, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - n), ax)) / n).astype(np.float32)
    return a
def glare(a, thr=1.2, amt=.10):
    """soft camera glow round bright things, worked out at quarter size"""
    h, w = a.shape[:2]; s = 4; q = a[:h // s * s, :w // s * s, :3].reshape(h // s, s, w // s, s, 3).mean((1, 3)); b = np.maximum(q - thr, 0); b = np.minimum(b, 12); g = blur(b, max(1, w // 700)) * .5 + blur(b, max(1, w // 220)) * .3 + blur(b, max(1, w // 80)) * .2
    g = np.repeat(np.repeat(g, s, 0), s, 1); g = blur(g, 2); o = a.copy(); o[:g.shape[0], :g.shape[1], :3] += g * amt * 4; return o

def bake(name, out, w=4096, spp=96, env=True, tabletop=True, back=True, envat=(0, 1.15, -1.7), glow=.10, tmp='/tmp/r'):
    os.makedirs(tmp, exist_ok=True); os.makedirs(out, exist_ok=True); s = bpy.context.scene
    if back:
        c = cam(); c.location = V(*EYE); c.rotation_euler = Euler((math.radians(90 + PITCH), 0, 0)); c.data.sensor_fit = 'HORIZONTAL'; c.data.angle = math.radians(HFOV)
        render(f'{tmp}/{name}.exr', w, int(w / ASPECT)); a = pixels(f'{tmp}/{name}.exr'); save(glare(a, amt=glow), f'{out}/{name}.webp', 'WEBP', 84)
        # depth for the parallax mesh
        from_nodes = depth(name, tmp); D = from_nodes[::-1]; D.astype('<f2').tofile(f'{out}/{name}.depth')
    s.view_layers[0].use_pass_z = True
    if tabletop:
        # light falling on the table, looked at from straight above on a plain white surface
        old = {}
        T = next(o for o in s.collection.objects if o.name.startswith('box') and o.data.materials and o.data.materials[0].name == 'tabletop'); m = T.data.materials[0]; T.data.materials[0] = mat('white', '#cccccc', 1, spec=0); T.visible_camera = True
        c = cam(); c.data.type = 'ORTHO'; c.data.ortho_scale = TL; c.location = V(0, TH + .1, 0); c.data.clip_end = .5; c.data.clip_start = .01; c.rotation_euler = Euler((0, 0, 0)); c.data.sensor_fit = 'VERTICAL'
        s.cycles.samples = max(64, spp); render(f'{tmp}/{name}_t.exr', 288, 512); a = pixels(f'{tmp}/{name}_t.exr')[..., :3] / .6038; T.data.materials[0] = m; T.visible_camera = False
        print('table light mean', a.mean((0, 1))); save(np.clip(a / TABLEMAX, 0, 1), f'{tmp}/{name}_t.png', 'PNG'); np.save(f'{tmp}/{name}_t.npy', a)
        import io; from PIL import Image
        mx = float(np.percentile(a, 99.8)); Image.fromarray((np.clip(a[::-1] / mx, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(f'{out}/{name}-table.webp', quality=90); open(f'{out}/{name}.txt', 'w').write(f'{mx:.4f}')
    if env:
        c = cam(); c.data.type = 'PANO'; 
        try: c.data.panorama_type = 'EQUIRECTANGULAR'
        except Exception: c.data.cycles.panorama_type = 'EQUIRECTANGULAR'
        c.location = V(*envat); c.rotation_euler = Euler((math.pi / 2, 0, 0)); s.cycles.samples = 48; render(f'{tmp}/{name}_e.exr', 512, 256); a = pixels(f'{tmp}/{name}_e.exr'); save(np.clip(a, 0, 60), f'{out}/{name}.hdr', 'HDR')
TABLEMAX = 1
def depth(name, tmp):
    """inverse distance along the view axis on a 320x200 grid (nearest thing wins in each cell)"""
    # ray cast instead of reading the pass: works for every bpy version
    dg = bpy.context.evaluated_depsgraph_get(); s = bpy.context.scene; W, H = 321, 201; c = s.camera; M = c.matrix_world; o = M.translation; t = math.tan(math.radians(HFOV / 2)); out = np.zeros((H, W), np.float32); hide = [x for x in s.collection.objects if x.type == 'MESH' and (not x.visible_camera or 'mist' in x)]
    for x in hide: x.hide_viewport = True
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for j in range(H):
        for i in range(W):
            d = Vector(((i / (W - 1) * 2 - 1) * t, (j / (H - 1) * 2 - 1) * t / ASPECT, -1)); wd = (M.to_3x3() @ d).normalized(); hit, loc, *_ = s.ray_cast(dg, o, wd, distance=4000); out[j, i] = 1 / max(.3, -(M.inverted() @ loc).z) if hit else 1 / 4000
    for x in hide: x.hide_viewport = False
    return out
