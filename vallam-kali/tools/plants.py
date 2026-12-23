"""Path-traced plant pictures (Blender Cycles through `pip install bpy`): palm frond, leaf clump, banana leaf, reeds,
water hyacinth, lotus pads and the far tree line. Each is real leaf geometry, photographed with a clear background.
  python plants.py out_dir [name ...]"""
import bpy, math, random, sys, numpy as np
from mathutils import Vector, Matrix
from PIL import Image, ImageFilter
out = sys.argv[1]; want = sys.argv[2:]; R = random.Random(3)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = 40; c.use_denoising = False; c.max_bounces = 5; c.transparent_max_bounces = 8; s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'; s.render.threads_mode = 'AUTO'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.80, .90, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
def sun(rx, rz, e=3.2, ang=.12): d = bpy.data.lights.new('s', 'SUN'); d.energy = e; d.angle = ang; d.color = (1, .95, .84); o = bpy.data.objects.new('s', d); o.rotation_euler = (rx, 0, rz); bpy.context.scene.collection.objects.link(o)
def lin(h): return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def leafmat(n, a, b, tr=.35, rough=.38):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; N = t.nodes; L = t.links.new; p = N['Principled BSDF']; o = N['Material Output']; oi = N.new('ShaderNodeObjectInfo'); at = N.new('ShaderNodeAttribute'); at.attribute_name = 'k'; r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*lin(a), 1); r.color_ramp.elements[1].color = (*lin(b), 1); L(at.outputs['Fac'], r.inputs[0]); L(r.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; d = N.new('ShaderNodeBsdfTranslucent'); g = N.new('ShaderNodeHueSaturation'); g.inputs['Value'].default_value = 1.5; g.inputs['Hue'].default_value = .48; L(r.outputs[0], g.inputs['Color']); L(g.outputs[0], d.inputs[0]); x = N.new('ShaderNodeMixShader'); x.inputs[0].default_value = tr; L(p.outputs[0], x.inputs[1]); L(d.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0]); return m
def mesh(n, V, F, K, m, link=True):
    me = bpy.data.meshes.new(n); me.from_pydata(V, [], F); a = me.attributes.new('k', 'FLOAT', 'POINT'); a.data.foreach_set('value', K); me.materials.append(m); me.polygons.foreach_set('use_smooth', [True] * len(F)); 
    if link: o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); return o
    return me
class B:
    def __init__(s): s.V = []; s.F = []; s.K = []
    def blade(s, p, d, up, ln, w, k, n=6, droop=.3, fold=.25, prof=None):
        """a leaf from p along d; droops with gravity; folded along its middle"""
        d = Vector(d).normalized(); p = Vector(p); up = Vector(up); o = len(s.V)
        for i in range(n + 1):
            t = i / n; sd = d.cross(up).normalized(); nn = sd.cross(d).normalized(); ww = w * (prof(t) if prof else (min(1, t * 5 + .25) * (1 - t ** 2.2)) ** .8 + .002)
            s.V += [tuple(p - sd * ww + nn * fold * ww), tuple(p), tuple(p + sd * ww + nn * fold * ww)]; s.K += [k + .1 * t, k * .8, k + .1 * t]; p = p + d * (ln / n); d = (d + Vector((0, 0, -droop / n))).normalized()
        for i in range(n):
            a = o + i * 3; s.F += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    def tube(s, pts, r, k, n=6):
        o = len(s.V)
        for i, p in enumerate(pts):
            p = Vector(p); d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); rr = r[i] if isinstance(r, (list, tuple)) else r
            for j in range(n): q = j / n * 6.2832; s.V.append(tuple(p + a * math.cos(q) * rr + b * math.sin(q) * rr)); s.K.append(k)
        for i in range(len(pts) - 1):
            for j in range(n): a = o + i * n + j; b = o + i * n + (j + 1) % n; s.F.append((a, b, b + n, a + n))
    def obj(s, m, link=True): return mesh('x', s.V, s.F, s.K, m, link)
def shoot(name, w, h, cam, rot, ortho=None, fov=None, spp=40, post=None, q=90):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; o.location = cam; o.rotation_euler = rot
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    c.clip_end = 900; s.render.resolution_x = w; s.render.resolution_y = h; s.cycles.samples = spp; s.render.filepath = f'/tmp/w/{name}.png'; bpy.ops.render.render(write_still=True)
    im = Image.open(f'/tmp/w/{name}.png').convert('RGBA'); a = np.asarray(im, float); al = a[..., 3:] / 255; rgb = a[..., :3]
    # carry leaf colour out under the clear pixels so edges never show a dark or white fringe
    acc = rgb * al; wt = al.copy()
    for r in (2, 5, 12, 30):
        bl = lambda x: np.stack([np.asarray(Image.fromarray(np.clip(x[..., i], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float) for i in range(x.shape[2])], 2)
        f = bl(acc) ; g = bl(wt * 255) / 255; m = (wt < .5); acc = np.where(m, f / np.maximum(g, .004), acc); wt = np.where(m, np.minimum(1, g * 60), wt)
    im = Image.fromarray(np.concatenate([np.clip(np.where(al > .5, rgb, acc), 0, 255), a[..., 3:]], 2).astype(np.uint8)); im.save(f'{out}/{name}.webp', quality=q, method=6, exact=True, alpha_quality=90); print(name, flush=True)
def frondB(b, base, dirv, ln, droop, k, leaf=.95, n=46, seg=5, wid=.030):
    p = Vector(base); d = Vector(dirv).normalized(); pts = [tuple(p)]; st = ln / n
    for i in range(n):
        t = i / n; up = Vector((0, 0, 1)); sd = d.cross(up).normalized(); 
        if t > .14:
            l = leaf * math.sin(min(1, (t - .10) * 2.6) * math.pi / 2) * (1 - max(0, t - .55) * 1.55) * R.uniform(.88, 1.08)
            for s in (-1, 1): b.blade(p, sd * s * (1.0 - t * .35) + d * (.55 + t * .75) + Vector((0, 0, .10)), sd.cross(d), max(.12, l), wid * (1 - t * .3), min(.95, max(0, k + R.uniform(-.16, .16) + t * .12)), seg, R.uniform(.45, .95), .35)
        p = p + d * st; d = (d + Vector((0, 0, -droop / n))).normalized(); pts.append(tuple(p))
    b.tube(pts[::4] + [pts[-1]], [.045 * (1 - .8 * i / (len(pts) // 4 + 1)) for i in range(len(pts[::4]) + 1)], .9, 5)
def palm(h, lean, seed, nf=26):
    R.seed(seed); b = B(); az = R.uniform(0, 6.28); top = Vector((math.cos(az) * lean, math.sin(az) * lean, h)); 
    for i in range(nf): a = i * 2.39996; e = 1.05 - 1.55 * (i / nf) ** .9; frondB(b, top, (math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)), R.uniform(4.2, 5.2), R.uniform(1.0, 1.5), .15 + .5 * i / nf, 1.0, 26, 3, .05)
    t = B(); pts = [(top.x * (u ** 1.8), top.y * (u ** 1.8), h * u) for u in [i / 8 for i in range(9)]]; t.tube(pts, [.22 - .09 * i / 8 for i in range(9)], .5, 7); c = B()
    for i in range(9): a = R.uniform(0, 6.28); q = top + Vector((math.cos(a) * .32, math.sin(a) * .32, -.35 - R.uniform(0, .25))); c.tube([q + Vector((0, 0, z)) for z in (-.16, -.1, 0, .1, .15)], [.03, .11, .14, .10, .03], R.uniform(0, 1), 7)
    return b, t, c
def clump(b, c, r, n, ln, w, k0=0, k1=1):
    for i in range(n):
        u = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); q = Vector(c) + Vector((u.x * r[0], u.y * r[1], u.z * r[2])) * R.uniform(.45, 1) ** .5; d = (u + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.6, .5)))).normalized(); b.blade(q, d, Vector((0, 0, 1)) + u * .3, ln * R.uniform(.7, 1.2), w, R.uniform(k0, k1), 3, .5, .2)
G = lambda: leafmat('palm', '#2f5a1c', '#8fa93a', .38)
def frond():
    reset(); sun(.5, .6); b = B(); frondB(b, (0, 0, 0), (1, 0, .0), 5., .0, .30, .98, 92, 5, .027); b.obj(G()); shoot('frond', 1024, 384, (2.62, 0, 10), (0, 0, 0), 5.35, q=88)
def leaf():
    reset(); sun(.7, .5); m = leafmat('m', '#1f4a18', '#7fa437', .4); b = B(); R.seed(5); clump(b, (0, 0, 0), (.92, .5, .72), 900, .30, .055); t = leafmat('t', '#4a3626', '#4a3626', 0); w = B(); w.tube([(0, 0, -1), (.05, 0, -.4), (.2, 0, .3)], [.05, .035, .01], .5); w.obj(t); b.obj(m); shoot('leaf', 512, 512, (0, -10, 0), (math.pi / 2, 0, 0), 2.5)
def banana():
    reset(); sun(.5, .4); m = leafmat('m', '#4f8a22', '#a9c64a', .45, .3); R.seed(2); b = B(); L = 2.6
    for s in (-1, 1):
        x = .25
        while x < L - .05:
            w = R.uniform(.06, .22); u = x / L; W = .40 * (min(1, u * 4.2) * (1 - max(0, u - .55) ** 2 * 3.6)) ** .7; b.blade((x + w / 2, 0, 0), (.30 + u * .4, s, .05), (0, 0, 1), W * R.uniform(.93, 1.04), w * .52, R.uniform(.1, .7), 3, .12, .1, lambda t: 1 - .15 * t); x += w
    b.tube([(0, 0, .01), (1.3, 0, .02), (2.55, 0, .01)], [.035, .022, .006], 1.2); b.obj(m); shoot('banana', 512, 192, (1.3, 0, 10), (0, 0, 0), 2.7)
def reeds():
    reset(); sun(.8, .5); m = leafmat('m', '#3c6a22', '#b4bf5a', .4); b = B(); R.seed(8)
    for i in range(150): x = R.uniform(-1.02, 1.02); b.blade((x, R.uniform(-.2, .2), 0), (R.uniform(-.28, .28), R.uniform(-.2, .2), 1), (0, 1, .1), R.uniform(.45, 1.1) * (1.1 - .3 * abs(x)), .014, R.uniform(0, 1), 6, R.uniform(.1, .9), .2)
    b.obj(m); shoot('reeds', 512, 256, (0, -10, .56), (math.pi / 2, 0, 0), 2.3)
def hyacinth():
    """seen from above at a slant, as you meet it from a boat"""
    reset(); sun(.6, .7); m = leafmat('m', '#2f6a22', '#8fbc45', .3, .22); b = B(); f = B(); R.seed(4)
    for i in range(210):
        a = R.uniform(0, 6.28); r = math.sqrt(R.random()) * 1.0; x, y = r * math.cos(a), r * math.sin(a); 
        for j in range(3): q = R.uniform(0, 6.28); b.blade((x, y, R.uniform(0, .05)), (math.cos(q), math.sin(q), R.uniform(.5, 1.6)), (0, 0, 1), R.uniform(.13, .2), .055, R.uniform(0, 1), 4, .8, .3, lambda t: math.sin(min(1, .12 + t) * 2.9) ** .6 if t < .95 else .1)
    for i in range(15):
        a = R.uniform(0, 6.28); r = math.sqrt(R.random()) * .8; x, y = r * math.cos(a), r * math.sin(a)
        for j in range(16): q = R.uniform(0, 6.28); h = .16 + .012 * j; f.blade((x, y, h), (math.cos(q), math.sin(q), .4), (0, 0, 1), .05, .018, R.random(), 2, .3)
    b.obj(m); f.obj(leafmat('f', '#8c6fd0', '#d9c8f5', .3)); shoot('hyacinth', 512, 512, (0, 0, 10), (0, 0, 0), 2.3)
def lotus():
    reset(); sun(.6, .7); m = leafmat('m', '#2c6b35', '#79a94b', .15, .2); b = B(); f = B(); R.seed(6)
    pads = []
    for i in range(400):
        r = R.uniform(.14, .27); x, y = R.uniform(-.85, .85), R.uniform(-.85, .85)
        if math.hypot(x, y) > .95 or any(math.hypot(x - p[0], y - p[1]) < (r + p[2]) * .93 for p in pads): continue
        pads.append((x, y, r)); o = len(b.V); b.V.append((x, y, .02)); b.K.append(.9); q0 = R.uniform(0, 6.28); k = R.uniform(.05, .7)
        for ring in (.5, 1):
            for j in range(25): q = q0 + .18 + (6.283 - .36) * j / 24; b.V.append((x + math.cos(q) * r * ring, y + math.sin(q) * r * ring, .03 + .02 * ring * (.5 + .5 * math.sin(q * 9)))); b.K.append(k + (.25 if j % 3 == 0 else 0))
        for j in range(24): b.F += [(o, o + 1 + j, o + 2 + j), (o + 1 + j, o + 26 + j, o + 27 + j, o + 2 + j)]
    for (x, y, r) in pads[2:20:3]:
        for ring, n, e, l in ((0, 9, .35, .13), (1, 8, .9, .12), (2, 6, 1.8, .10)):
            for j in range(n): q = j / n * 6.28 + ring * .4; f.blade((x + r * .6, y, .07), (math.cos(q), math.sin(q), e), (0, 0, 1), l, .028, .2 + .25 * ring, 4, -.5, .5)
    b.obj(m); f.obj(leafmat('f', '#e0568f', '#ffe3ee', .35)); shoot('lotus', 512, 512, (0, 0, 10), (0, 0, 0), 2.05)
def treeline():
    reset(); sun(.95, .7, 3.0); m = G(); tr = leafmat('tr', '#6d5a45', '#8a7760', 0, .9); co = leafmat('co', '#7f9a35', '#c98a35', .1); lib = []
    for i in range(5): b, t, c = palm(R.uniform(10, 15), R.uniform(.5, 3.2), 20 + i); lib.append((b.obj(m, False), t.obj(tr, False), c.obj(co, False)))
    lm = leafmat('lm', '#1c4416', '#6f962f', .35); cl = []
    for i in range(3): R.seed(40 + i); b = B(); clump(b, (0, 0, 0), (2.6, 2.6, 2.2), 1500, .55, .13); cl.append(b.obj(lm, False))
    R.seed(77); S = bpy.context.scene.collection; Wd = 128.
    def put(me, x, y, z, s, r):
        for k in (-Wd, 0, Wd):
            if -Wd * .62 < x + k < Wd * .62: o = bpy.data.objects.new('i', me); o.location = (x + k, y, z); o.scale = (s, s, s); o.rotation_euler = (0, 0, r); S.objects.link(o)
    for i in range(170): x = R.uniform(-64, 64); s = R.uniform(.7, 1.5); put(R.choice(cl), x, R.uniform(0, 22), 1.6 * s + R.uniform(0, 3), s, R.uniform(0, 6))
    for i in range(62): 
        g = R.choice(lib); x, y, s, r = R.uniform(-64, 64), R.uniform(-3, 20), R.uniform(.72, 1.18), R.uniform(0, 6)
        for me in g: put(me, x, y, 0, s, r)
    shoot('treeline', 2048, 320, (0, -200, 9.7), (math.pi / 2, 0, 0), 128., spp=20, q=86)
A = dict(frond=frond, leaf=leaf, banana=banana, reeds=reeds, hyacinth=hyacinth, lotus=lotus, treeline=treeline)
for n in want or A: A[n]()
