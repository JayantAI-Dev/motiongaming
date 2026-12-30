"""The four places of Mind Mela, built and path-traced in Blender's Cycles (pip install bpy), then used as backdrops.
You stand at a stall: its counter (top at y = .9) and awning are in the picture, the props and the stall keeper are live 3D.
Helpers come from ../../smash-adda/tools/scene_lib.py.

  python places.py rann|bazaar|mirror|fog --out ../img --people ../models [--quick]"""
import argparse, sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE + '/../../smash-adda/tools']; os.environ.setdefault('FONT', HERE + '/Rakkas-Regular.ttf')
from scene_lib import *
import scene_lib as L, cloth as C
from mathutils import noise as N
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='../img'); ap.add_argument('--people', default='../models'); ap.add_argument('--w', type=int, default=3584); ap.add_argument('--spp', type=int, default=40); ap.add_argument('--quick', action='store_true'); A = ap.parse_args()
EYE = (0, 1.62, 2.05); PITCH = -6; HFOV = 100; ASPECT = 1.5; TOP = .90; rnd = R.uniform; tmp = '/tmp/rmm'; os.makedirs(tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True)
WARM = '#ffb45e'; COLS = ['#ff4f8b', '#ffb52e', '#2bd0c0', '#9a6bff', '#ff7a3d', '#fff0cc']

def picmat(name, im, mask=None, rough=.75, emit=0):
    """a painted picture as a material; white parts of the mask become mirror"""
    if name in MATS: return MATS[name]
    m = mat(name, '#ffffff', rough); nt = m.node_tree; b = nt.nodes['Principled BSDF']; f = f'{tmp}/{name}.png'; im.save(f); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if emit: nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    if mask:
        mask.save(f'{tmp}/{name}_m.png'); k = nt.nodes.new('ShaderNodeTexImage'); k.image = bpy.data.images.load(f'{tmp}/{name}_m.png'); k.image.colorspace_settings.name = 'Non-Color'; nt.links.new(k.outputs[0], b.inputs['Metallic']); r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value = rough; r.inputs[4].default_value = .07; nt.links.new(k.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Roughness'])
    return m
def sheet(fn, nu, nv, m, ru=1, rv=1, smooth=True):
    """a surface from fn(u, v) with matching picture coordinates"""
    vs = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; fs = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]; o = mesh('sheet', vs, fs, m, smooth); uv = o.data.uv_layers.new(); 
    for p in o.data.polygons:
        for li in p.loop_indices: k = o.data.loops[li].vertex_index; uv.data[li].uv = (k % (nu + 1) / nu * ru, k // (nu + 1) / nv * rv)
    return o
def bulbs(a, b, sagd, step=.32, cols=(WARM,), e=26, r=.022, lit=True):
    pts = sag(a, b, sagd, 40); wire(pts, .004, mat('wire', '#15121c', .7)); ln = math.dist(a, b); n = max(2, int(ln / step))
    for k in range(1, n): t = k / n; p = [a[i] + (b[i] - a[i]) * t - (sagd * 4 * t * (1 - t) if i == 1 else 0) for i in range(3)]; c = cols[k % len(cols)]; ball(p[0], p[1] - r * 1.4, p[2], r, mat('bulb' + c, c, .4, emit=e if lit else 0), seg=8)
def lamp(col, e=5, s=1.0):
    """a pierced metal and glass fair lantern, hung from its top at the origin"""
    def f():
        br = mat('brass', '#b98a3a', .28, 1); g = mat('gl' + col, col, .25, emit=e, col2=tuple(min(1, x * 1.2 + .06) for x in rgb(col)), nscale=6, kind='voronoi', lo=.2, hi=.8); wire([(0, 0, 0), (0, -.16 * s, 0)], .004, br); lathe(0, -.22 * s, 0, [(.004, .06 * s), (.05 * s, .045 * s), (.06 * s, 0), (.085 * s, -.02 * s)], br, 16); lathe(0, -.24 * s, 0, [(.085 * s, 0), (.13 * s, -.07 * s), (.135 * s, -.14 * s), (.09 * s, -.22 * s), (.05 * s, -.25 * s)], g, 16); lathe(0, -.49 * s, 0, [(.055 * s, .01 * s), (.035 * s, -.03 * s), (.012 * s, -.05 * s), (.002, -.10 * s)], br, 16)
        for k in range(8): a = k * math.pi / 4; wire([(math.cos(a) * q * s, y * s, math.sin(a) * q * s) for q, y in ((.088, -.24), (.134, -.31), (.139, -.38), (.093, -.46), (.053, -.49))], .004 * s, br)
    return f
def once(fn, places):
    g = group(fn); [copy(g, *p) for p in places]; [bpy.data.objects.remove(o) for o in g]
def post(x, z, h, cols=('#8d1450', '#ffb52e')):
    a, b = mat('pa' + cols[0], cols[0], .4, coat=.4), mat('pb' + cols[1], cols[1], .4, coat=.4); prof = [(.075, 0), (.075, .30), (.05, .34), (.062, .40), (.045, .46), (.045, 1.2), (.06, 1.25), (.045, 1.3), (.040, h - .5), (.06, h - .44), (.045, h - .38), (.05, h)]; lathe(x, 0, z, prof, a, 24)
    for y in (.36, 1.25, h - .44): lathe(x, y, z, [(.05, -.03), (.068, 0), (.05, .03)], b, 24)
def valance(z, w, y, key, drop=.30, n=13):
    im, mk = C.cloth(1024, 256, C.P[key][0], C.P[key][1], 128, False, True, 3); m = picmat('val' + key, im, mk); gold = mat('fr', C.P[key][1][1], .6); wn = w / n
    for k in range(n):
        x0 = -w / 2 + k * wn; o = sheet(lambda u, v: (x0 + u * wn, y - v * drop * (.55 + .45 * math.sin(math.pi * u) ** .7), z + .03 * math.sin(u * math.pi * 2 + k)), 14, 6, m, .25, 1); wire([(x0 + u * wn, y - drop * (.55 + .45 * math.sin(math.pi * u) ** .7), z + .03 * math.sin(u * math.pi * 2 + k)) for u in [i / 16 for i in range(17)]], .010, gold); cyl((x0 + wn / 2, y - drop, z), (x0 + wn / 2, y - drop - .10, z), .010, gold, .026, n=8)
def stall(key, dim=1, front=26):
    """the counter you stand at: walnut top with a brass line, embroidered cloth down the front, posts and an awning edge"""
    w = mat('walnut', '#2c150c', .32, col2='#4e2917', kind='wave', nscale=1.6, stretch=(.35, 5, 1), coat=.35, bump=.08, bscale=60); br = mat('brass', '#b98a3a', .28, 1)
    box(0, TOP - .05, -.15, 5.2, .05, 1.0, w, bevel=.012); quad(-2.5, TOP + .0006, -.56, 2.5, TOP + .0006, -.55, br); quad(-2.5, TOP + .0006, .25, 2.5, TOP + .0006, .26, br); im, mk = C.counter(key); m = picmat('cn' + key, im, mk)
    sheet(lambda u, v: (-2.6 + 5.2 * u, TOP - .012 - .90 * v, .358 + .022 * math.sin(u * 95) * v ** .6 + .03 * v), 420, 10, m, 1.15, -1); [post(s * 1.80, -.72, 2.75, (C.P[key][1][4], C.P[key][1][1])) for s in (-1, 1)]; valance(-.72, 5.4, 2.74, key); box(0, 2.72, -.72, 5.4, .06, .08, w)
    for s in (-1, 1): once(lamp((WARM, '#c9b8ff')[key == 'fog'], 5 * dim), [(s * 1.45, 2.52, -.62)]); point(s * 1.45, 2.05, -.55, 26 * dim, (WARM, '#b9a6ff')[key == 'fog'], .10)
    area(0, 2.75, 1.2, (0, .9, -.4), 2.4, .5, front * dim, ('#ffd2a0', '#c4b6ff')[key == 'fog'])
def hut(r=2.0, wall='#e9dfd0', trim='#8d1450', lit=True):
    """a round Kutch hut: painted clay wall, thatched cone, bright doorway"""
    def f():
        wl = mat('hw' + wall, wall, .9, col2=tuple(c * .8 for c in rgb(wall)), nscale=1.5); t = mat('ht' + trim, trim, .8); th = mat('thatch', '#8a6a3c', .95, col2='#4f3a20', nscale=30, stretch=(1, 1, .1), bump=.8, bscale=30); gl = mat('hgl', '#ffa040', .5, emit=1.7 if lit else .05); lathe(0, 0, 0, [(r, 0), (r, 1.9)], wl, 40)
        for y, h in ((.0, .3), (1.55, .10)): lathe(0, y, 0, [(r + .01, 0), (r + .01, h)], t, 40)
        for k in range(36): a = k / 36 * 6.283; q = r + .015; p = [(math.cos(a + s * .06) * q, y, math.sin(a + s * .06) * q) for s, y in ((0, 1.02), (1, 1.2), (0, 1.38), (-1, 1.2))]; mesh('dm', p, [(0, 1, 2, 3)], mat('hd%d' % (k % 3), COLS[k % 3], .8))
        lathe(0, 1.85, 0, [(r + .45, -.12), (r * .62, .78), (.12, 1.75), (.02, 1.9)], th, 40); sheet(lambda u, v: (math.sin((u - .5) * .55) * (r + .02), v * 1.5, math.cos((u - .5) * .55) * (r + .02)), 6, 1, gl); point(0, 1.0, r + .5, 20 if lit else 0, '#ffa850', .2)
        for a in (-.75, .75): sheet(lambda u, v: (math.sin(a + (u - .5) * .22) * (r + .02), .85 + v * .42, math.cos(a + (u - .5) * .22) * (r + .02)), 3, 1, gl)
    return f
def tent(r=1.8, a='#e8317a', b='#ffb52e', lit=True):
    def f():
        ms = [mat('tn' + c, c, .75, emit=.10 if lit else 0) for c in (a, b)]; n = 16
        for k in range(n):
            q0, q1 = k / n * 6.283, (k + 1) / n * 6.283; P = lambda q, rr, y: (math.cos(q) * rr, y, math.sin(q) * rr); m = ms[k % 2]; prof = [(r, 0), (r, 1.7), (r * 1.12, 1.74), (r * .55, 2.35), (r * .2, 3.0), (.03, 3.7)]
            for i in range(5): mesh('t', [P(q0, *prof[i]), P(q1, *prof[i]), P(q1, *prof[i + 1]), P(q0, *prof[i + 1])], [(0, 1, 2, 3)], m if i != 1 else ms[1 - k % 2])
        cyl((0, 3.6, 0), (0, 4.3, 0), .02, mat('brass', '#b98a3a', .28, 1)); mesh('fl', [(0, 4.3, 0), (.6, 4.15, .05), (0, 3.98, 0)], [(0, 1, 2)], ms[1]); 
        if lit: sheet(lambda u, v: ((u - .5) * 1.0 * (1 - v * .4), v * 1.5, r + .03), 2, 1, mat('tgl', '#ffb050', .5, emit=2.6)); point(0, 1.0, r + .6, 16, '#ffb060', .2)
    return f
def wheel(x, y, z, r, lit=1, ry=0, tilt=0, n=16):
    """the giant wheel, every spoke lined with bulbs"""
    def f():
        st = mat('wst', '#4a4458', .5, .6); 
        for dz in (-.6, .6):
            wire([(math.cos(k / 64 * 6.283) * r, math.sin(k / 64 * 6.283) * r, dz) for k in range(65)], .06, st); wire([(math.cos(k / 64 * 6.283) * r * .55, math.sin(k / 64 * 6.283) * r * .55, dz) for k in range(65)], .04, st)
            for k in range(n): a = k / n * 6.283 + tilt; cyl((0, 0, dz), (math.cos(a) * r, math.sin(a) * r, dz), .04, st, n=6)
        for k in range(n):
            a = k / n * 6.283 + tilt; c = COLS[k % 5]; px, py = math.cos(a) * r, math.sin(a) * r; box(px, py - 1.35, 0, 1.0, .75, 1.0, mat('cab' + c, c, .4, emit=.25 * lit)); lathe(px, py - .35, 0, [(.75, -.1), (.05, .3)], mat('cab' + COLS[(k + 1) % 5], COLS[(k + 1) % 5], .4, emit=.25 * lit), 12); [cyl((px + s * .45, py - .65, 0), (px + s * .45, py - .4, 0), .025, st, n=6) for s in (-1, 1)]
            if lit:
                m = mat('wb' + c, c, .4, emit=34); [ball(math.cos(a) * r * t, math.sin(a) * r * t, .72, .085, m, seg=8) for t in [q / 11 for q in range(1, 12)]]
        if lit: [ball(math.cos(k / 72 * 6.283) * r, math.sin(k / 72 * 6.283) * r, .72, .085, mat('bulb' + WARM, WARM, .4, emit=26), seg=8) for k in range(72)]
        for s in (-1, 1): [cyl((0, 0, dz), (s * r * .55, -y, dz * 2), .10, st, n=8) for dz in (-.9, .9)]
    g = group(f); copy(g, x, y, z, ry); [bpy.data.objects.remove(o) for o in g]
def stars(nt, bg, ramp, dens=.992, gain=9):
    """scattered stars and a pale milky band over the sky gradient"""
    Nn, Lk = nt.nodes.new, nt.links.new; tc = Nn('ShaderNodeTexCoord'); v = Nn('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 170; Lk(tc.outputs['Generated'], v.inputs['Vector']); r = Nn('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .0; r.color_ramp.elements[0].color = (gain, gain, gain * 1.1, 1); r.color_ramp.elements[1].position = .11; r.color_ramp.elements[1].color = (0, 0, 0, 1); Lk(v.outputs['Distance'], r.inputs[0])
    n = Nn('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 10; mp = Nn('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (.5, .7, .3); mp.inputs['Scale'].default_value = (.5, 2.4, .5); Lk(tc.outputs['Generated'], mp.inputs[0]); Lk(mp.outputs[0], n.inputs['Vector']); r2 = Nn('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .46; r2.color_ramp.elements[0].color = (.12, .12, .12, 1); r2.color_ramp.elements[1].position = .78; r2.color_ramp.elements[1].color = (1, 1, 1, 1); Lk(n.outputs[0], r2.inputs[0])
    m = Nn('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = 'MULTIPLY'; m.inputs[0].default_value = 1; Lk(r.outputs[0], m.inputs[6]); Lk(r2.outputs[0], m.inputs[7]); a = Nn('ShaderNodeMix'); a.data_type = 'RGBA'; a.blend_type = 'ADD'; a.inputs[0].default_value = 1; Lk(ramp.outputs[0], a.inputs[6]); Lk(m.outputs[2], a.inputs[7]); g = Nn('ShaderNodeMix'); g.data_type = 'RGBA'; g.blend_type = 'ADD'; g.inputs[0].default_value = .035; Lk(a.outputs[2], g.inputs[6]); Lk(r2.outputs[0], g.inputs[7]); Lk(g.outputs[2], bg.inputs[0])
def salt(col='#dfe4f2', col2='#aeb8d4', wet=.5):
    """a cracked salt crust: raised rims round every plate, wet in places"""
    m = mat('salt', col, .55, col2=col2, nscale=.35); nt = m.node_tree; b = nt.nodes['Principled BSDF']; Nn, Lk = nt.nodes.new, nt.links.new; tc = Nn('ShaderNodeTexCoord'); w = Nn('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.2; Lk(tc.outputs['Object'], w.inputs['Vector']); ad = Nn('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = (.5, .5, 0); Lk(w.outputs[1], ad.inputs[0]); Lk(tc.outputs['Object'], ad.inputs[2])
    v = Nn('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = .85; Lk(ad.outputs[0], v.inputs['Vector']); r = Nn('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .0; r.color_ramp.elements[0].color = (1, 1, 1, 1); r.color_ramp.elements[1].position = .09; r.color_ramp.elements[1].color = (0, 0, 0, 1); Lk(v.outputs[0], r.inputs[0]); f = Nn('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 22; f.inputs['Detail'].default_value = 8; Lk(tc.outputs['Object'], f.inputs['Vector']); s = Nn('ShaderNodeMath'); s.operation = 'MULTIPLY_ADD'; s.inputs[1].default_value = .22; Lk(f.outputs[0], s.inputs[0]); Lk(r.outputs[0], s.inputs[2]); bp = Nn('ShaderNodeBump'); bp.inputs['Strength'].default_value = .8; bp.inputs['Distance'].default_value = .05; Lk(s.outputs[0], bp.inputs['Height']); Lk(bp.outputs[0], b.inputs['Normal'])
    p = Nn('ShaderNodeTexNoise'); p.inputs['Scale'].default_value = .16; Lk(tc.outputs['Object'], p.inputs['Vector']); q = Nn('ShaderNodeMapRange'); q.inputs[1].default_value = .42; q.inputs[2].default_value = .60; q.inputs[3].default_value = .62; q.inputs[4].default_value = .62 - wet; Lk(p.outputs[0], q.inputs[0]); Lk(q.outputs[0], b.inputs['Roughness']); return m
def moon(az, el, d=900, r=34, e=5):
    x, y, z = math.sin(az) * math.cos(el) * d, math.sin(el) * d, -math.cos(az) * math.cos(el) * d; ball(x, y, z, r, mat('moon', '#fff2d6', 1, emit=e, col2='#d9c7ae', nscale=.035, ndetail=6, lo=.38, hi=.66), seg=48); return Vector((x, y, z)).normalized()
DOWN = dict(armL=(0, 0, -1.05), armR=(0, 0, 1.05), foreL=(-.25, 0, 0), foreR=(-.25, 0, 0)); POSES = [DOWN, dict(armL=(0, 0, -1.05), armR=(-.2, 0, -.9), foreL=(-.9, 0, 0), foreR=(0, 0, -.4)), dict(armL=(-.7, 0, -.8), armR=(-.7, 0, .8), foreL=(-.9, -.5, 0), foreR=(-.9, .5, 0)), dict(armL=(.2, 0, -.8), armR=(0, 0, 1.05), foreL=(-.5, -1.2, -.4), foreR=(-.3, 0, 0))]
FOLK = {}
def folk(items):
    for i, (n, x, z, ry) in enumerate(items):
        k = (n, i % 4)
        if k not in FOLK: FOLK[k] = person(f'{A.people}/{n}.glb', 0, 0, 0, 0, POSES[i % 4]); bpy.context.view_layer.update()
        copy(FOLK[k], x, 0, z, ry, rnd(.95, 1.04))
def endfolk():
    for g in FOLK.values(): [bpy.data.objects.remove(o) for o in g]
def board(t, x, y, z, w, col, fg, ry=0, h=.62, e=2.2):
    box(x, y, z, w, h, .07, mat('bd' + col, col, .5), ry=ry); [box(x + math.sin(ry) * .02, y + q, z + math.cos(ry) * .02, w + .08, .05, .08, mat('bdg', '#ffb52e', .4), ry=ry) for q in (-.03, h - .02)]
    if t: text(t, x + math.sin(ry) * .05, y + h * .47, z + math.cos(ry) * .05, h * .78, mat('bt' + fg, fg, .5, emit=e), ry=ry)

# ---------------------------------------------------------------- the fair on the white salt, full moon
def fair(alive=True):
    quad(-900, 0, -1200, 900, 0, 60, salt() if alive else salt('#8f93b4', '#5f6488', .52)); r = R
    wheel(-15, 10.5, -44, 9.6, 1 if alive else 0, .35, .1 if alive else .3)
    once(hut(lit=alive), [(-8.2, 0, -13, .75), (9.6, 0, -15, -.65)]); once(hut(2.2, '#d98f6a', '#17806f', alive), [(15.5, 0, -24, -.5), (-19, 0, -21, .7), (4.8, 0, -36, -.2)])
    once(tent(1.9, '#e8317a', '#ffb52e', alive), [(-3.9, 0, -21, .2), (22, 0, -36, 0)]); once(tent(1.8, '#17a093', '#fff0cc', alive), [(6.0, 0, -23, -.3), (-26, 0, -34, 0)]); once(tent(1.9, '#6b2bb0', '#ff7a3d', alive), [(1.4, 0, -29, 0), (12, 0, -37, 0), (-9, 0, -33, .2)])
    pole = mat('pole', '#e9dfd0', .6)
    P = [(-5.2, -7), (5.2, -7), (-5.8, -14), (6.4, -14), (-5, -24), (7.5, -27)]
    for i, (x, z) in enumerate(P): cyl((x, 0, z), (x, 4.3, z), .05, pole, n=10); sheet(lambda u, v: (x + u * .9, 4.3 - v * .45 * (1 - u) - u * .22, z + .08 * math.sin(u * 6 + i)), 10, 2, mat('pn%d' % (i % 5), COLS[i % 5], .7))
    for i in (0, 2, 4): a, b = P[i], P[i + 1]; bulbs((a[0], 4.2, a[1]), (b[0], 4.2, b[1]), .9, .42, COLS if alive else (WARM,), 26, .035, alive)
    for i in (0, 1, 2, 3): a, b = P[i], P[i + 2]; bulbs((a[0], 4.2, a[1]), (b[0], 4.2, b[1]), .7, .42, (WARM,), 26, .035, alive)
def rann():
    fair(); stall('rann'); folk([('rani', -2.7, -9.5, .5), ('moti', -1.8, -9.9, -.4), ('billu', 2.6, -8.6, -2.4), ('gulab', 3.4, -11.5, -.6), ('rani', 4.2, -12, -1), ('naani', -4.4, -12.5, 1.2), ('tara', -3.9, -12, -2.2), ('billu', 1.2, -16, 2.8), ('moti', -2.2, -17, .4), ('gulab', 6.4, -18, -1), ('rani', -7.4, -19, 1.6), ('tara', 7.6, -12.7, -.5)]); endfolk()
    # a fire with people round it
    for k in range(7): a = k * .9; cyl((-6.4 + math.cos(a) * .4, .05, -9.2 + math.sin(a) * .4), (-6.4, .5, -9.2), .05, mat('log', '#2a1810', .9), n=8)
    for k in range(12): ball(-6.4 + rnd(-.18, .18), .25 + rnd(0, .7), -9.2 + rnd(-.18, .18), rnd(.06, .17) , mat('fire', '#ff8a2a', .5, emit=22), sy=2.2, seg=10)
    point(-6.4, .8, -9.0, 260, '#ff8a3a', .3)
    d = moon(.33, .245, r=46, e=3.2); nt, rp, bg = sky('#0a0c33', '#27256e', '#8a5a9c', .62); stars(nt, bg, rp); sun((-d.x, d.y + .25, d.z), 6.5, '#ccd4ff', .01); area(-3, 7, 3, (0, 0, -9), 10, 6, 420, '#8f9cff'); return dict(ex=.55, glow=.16)
# ---------------------------------------------------------------- Lantern Lane
def bazaar():
    ground = mat('earth', '#4a2c20', .7, col2='#6d4632', nscale=1.1, bump=.5, bscale=12); quad(-60, 0, -90, 60, 0, 20, ground); pal = list(C.P); wd = mat('wood', '#5a3420', .6, col2='#3a2012', kind='wave', nscale=2, stretch=(.5, 3, 1)); ims = [C.cloth(1024, 512, *C.P[k], 170, True, True, i) for i, k in enumerate(pal[:3])]; cm = [picmat('st%d' % i, *im) for i, im in enumerate(ims)]
    names = [('BANGLES', 'KULFI', 'SPICES', 'TOYS', 'PUPPETS', 'SHAWLS'), ('SWEETS', 'KITES', 'BELLS', 'MIRRORS', 'CHAI', 'LAMPS')]; bc = ['#8d1450', '#17806f', '#241a63', '#b3401f', '#5a2a8c', '#0f5a8a']; brass = mat('brass', '#b98a3a', .28, 1)
    for si, s in enumerate((-1, 1)):
        for k in range(8):
            z = -4.6 - k * 3.9; x = s * (3.7 + .25 * (k % 2)); ry = -s * 1.25; m = cm[(k + si) % 3]
            box(x + s * .6, 0, z, 1.5, .85, 3.0, wd); sheet(lambda u, v: (x - s * .17, .84 - v * .82, z - 1.5 + 3.0 * (u if s < 0 else 1 - u)), 2, 2, m, 1, -1); sheet(lambda u, v: (x + s * 1.7, 3.25 * v, z - 1.62 + 3.24 * (u if s < 0 else 1 - u)), 1, 1, cm[(k + si + 1) % 3], 1, 2); [cyl((x - s * .15, 0, z + q), (x - s * .15, 2.7, z + q), .05, mat('pa', bc[(k + 2) % 6], .5), n=12) for q in (-1.5, 1.5)]
            for q in range(10): c = [mat('aw%d' % (q % 2) + str(k % 3), [('#e8317a', '#ffb52e'), ('#17a093', '#fff0cc'), ('#6b2bb0', '#ff7a3d')][k % 3][q % 2], .8)][0]; z0 = z - 1.65 + q * .33; mesh('aw', [(x + s * 1.7, 3.25, z0), (x + s * 1.7, 3.25, z0 + .33), (x - s * .75, 2.55, z0 + .33), (x - s * .75, 2.55, z0), (x - s * .76, 2.32, z0 + .165)], [(0, 1, 2, 3), (3, 2, 4)], c)
            board(names[si][k % 6], x - s * .42, 2.68, z, 2.1, bc[k % 6], '#ffe9b8', ry=-s * math.pi / 2 * .92, h=.46, e=3); point(x + s * .6, 2.3, z, 42, WARM, .12); 
            for q in range(16):      # goods
                gx, gz = x + s * rnd(.0, 1.1), z + rnd(-1.35, 1.35); t = (k + si) % 4; col = COLS[R.randrange(5)]
                if t == 0: ball(gx, .85 + .10, gz, rnd(.07, .13), mat('gd' + col, col, .3, coat=.6), seg=14)
                elif t == 1: lathe(gx, .85, gz, [(.05, 0), (.10, .05), (.11, .12), (.05, .2), (.07, .25)], brass, 16)
                elif t == 2: ball(gx, .87, gz, .14, mat('sp' + col, col, .95), sy=.8, seg=14)
                else: box(gx, .85, gz, .26, rnd(.1, .3), .2, mat('cl' + col, col, .85))
            for q in range(5): c = COLS[(q + k) % 5]; gz = z - 1.2 + q * .6; mesh('sc', [(x + s * .1, 2.45, gz), (x + s * .1, 2.45, gz + .34), (x + s * .1, 1.75, gz + .32), (x + s * .1, 1.75, gz + .03)], [(0, 1, 2, 3)], mat('sf' + c, c, .8))
    ls = [group(lamp(c, 4.5, 1.5)) for c in ('#ff5a92', '#ffb52e', '#2bd0c0', '#a27bff', '#ff7a3d', '#ffe3b0')]
    for k in range(13):
        z = -3.6 - k * 2.3; wire(sag((-3.4, 4.0, z), (3.4, 4.0, z), .35), .006, mat('wire', '#15121c', .7))
        for q in range(7): t = (q + .5 + .25 * (k % 2)) / 7.4; x = -3.4 + 6.8 * t; y = 4.0 - .35 * 4 * t * (1 - t); copy(ls[R.randrange(6)], x, y - rnd(0, .35), z, rnd(0, 3), rnd(.75, 1.25))
        if k % 2 == 0: point(rnd(-1.5, 1.5), 3.0, z, 55, COLS[k // 2 % 5], .3); point(rnd(-1, 1), 3.2, z - 1, 45, WARM, .3)
    [bpy.data.objects.remove(o) for g in ls for o in g]
    for k in range(3): z = -8 - 9 * k; [sheet(lambda u, v: (-4.6 + 9.2 * u, 5.3 - .7 * math.sin(math.pi * u) + .1 * math.sin(v * 9 + u * 7), z - 1.6 * v - 1.8 * q), 24, 8, mat('cn%d' % ((q + k) % 3), ['#c22a63', '#e08a1f', '#17857b'][(q + k) % 3], .85)) for q in range(3)]
    folk([('rani', -1.6, -5.5, .8), ('billu', 1.9, -6.2, -2.0), ('gulab', -2.2, -9, 1.7), ('moti', 2.3, -9.6, -1.6), ('naani', 1.5, -10.0, 1.4), ('tara', -1.0, -11.5, 2.9), ('rani', .8, -14, 0), ('billu', -1.7, -15, 1.2), ('moti', -.4, -18, 3.1), ('gulab', 1.6, -19, -1), ('rani', -1.4, -22, .2), ('naani', .5, -24, 0), ('tara', 1.9, -15.6, -2)]); endfolk()
    wheel(0, 11, -62, 10, 1, 0, .1); stall('bazaar', 1, 60); nt, rp, bg = sky('#0b0a2c', '#2b1c5c', '#a04f7c', .5); stars(nt, bg, rp); sun((.3, .8, .4), .25, '#aab6ff', .02); return dict(ex=.40, glow=.15)
# ---------------------------------------------------------------- the Mirror Tent
def mirror():
    N_ = 16; r = 9.0; cz = -6.2; im, mk = C.cloth(1024, 1536, '#5a1038', C.P['bazaar'][1], 170, True, True, 5); wm = picmat('wallA', im, mk, .6); im2, mk2 = C.cloth(1024, 1536, '#0f4a52', C.P['mirror'][1], 170, True, True, 6); wm2 = picmat('wallB', im2, mk2, .6); gold = mat('gold', '#d8a441', .22, 1); im3, mk3 = C.cloth(2048, 2048, '#6e1230', C.P['bazaar'][1], 256, True, False, 9); fl = picmat('rug', im3, None, .85); marble = mat('marble', '#2a1626', .08, col2='#45263c', nscale=1.2, coat=.6); quad(-14, 0, -18, 14, 0, 4, marble); sheet(lambda u, v: (-3.6 + 7.2 * u, .012, 1 - 11 * v), 2, 2, fl)
    for k in range(N_):
        a0, a1 = k / N_ * 6.283, (k + 1) / N_ * 6.283; p = lambda a, q, y: (math.sin(a) * q, y, cz + math.cos(a) * q); am = (a0 + a1) / 2
        if abs(math.sin(am)) < .2 and math.cos(am) > 0: continue
        m = (wm, wm2)[k % 2]; sheet(lambda u, v: tuple(p(a0, r, 0)[i] * (1 - u) + p(a1, r, 0)[i] * u + (0, v * 4.6, 0)[i] for i in range(3)), 1, 1, m); q = p(a0, r - .25, 0); lathe(q[0], 0, q[2], [(.26, 0), (.26, .2), (.17, .3), (.15, 3.6), (.24, 3.8), (.28, 4.0), (.16, 4.1), (.16, 4.6)], gold, 24)
        # scalloped arch and a niche of oil lamps
        c = p(am, r - .10, 0); wv = 6.283 * r / N_; ax, az = math.cos(am), -math.sin(am); arch = [(c[0] + ax * t * wv * .40, 1.0 + 2.7 * (1 - abs(t) ** 2.6) ** .5 - .10 * abs(math.sin(t * 9)), c[2] + az * t * wv * .40) for t in [i / 20 - 1 for i in range(41)]]; wire(arch, .05, gold)
        for i in range(-2, 3): bx, bz = c[0] + ax * i * .42 - math.sin(am) * .25, c[2] + az * i * .42 - math.cos(am) * .25; lathe(bx, 1.0, bz, [(.02, 0), (.10, .03), (.11, .06)], gold, 14); ball(bx, 1.13, bz, .035, mat('fl', '#ffb04a', .5, emit=60), sy=2, seg=8)
        o = box(c[0] - math.sin(am) * .25, .92, c[2] - math.cos(am) * .25, 2.3, .06, .3, gold, ry=am); point(c[0] - math.sin(am) * .5, 1.5, c[2] - math.cos(am) * .5, 16, '#ffae55', .15)
        top = (0, 9.2, cz)
        for h in range(2):
            b0, b1 = a0 + (a1 - a0) * h / 2, a0 + (a1 - a0) * (h + 1) / 2; sheet(lambda u, v: tuple((p(b0, r, 4.6)[i] * (1 - u) + p(b1, r, 4.6)[i] * u) * (1 - v) + top[i] * v - (0, 1.1 * math.sin(math.pi * v), 0)[i] for i in range(3)), 1, 14, mat('cel%d' % ((k * 2 + h) % 3), ['#a81f55', '#e59a25', '#14766e'][(k * 2 + h) % 3], .7))
        bulbs(p(a0, r - .3, 4.5), (0, 7.4, cz), 1.0, .5, (WARM,), 26, .03)
    # chandelier of glass drops
    gl = mat('crys', '#fff4e0', .04, metal=1); em = mat('candle', '#ffc277', .5, emit=70); 
    for q, y, n in ((1.75, 4.35, 22), (1.2, 4.9, 16), (.6, 5.35, 9)):
        wire([(math.cos(i / 40 * 6.283) * q, y, cz + math.sin(i / 40 * 6.283) * q) for i in range(41)], .035, gold)
        for i in range(n): a = i / n * 6.283; x, z = math.cos(a) * q, cz + math.sin(a) * q; ball(x, y + .16, z, .04, em, sy=2.2, seg=8); [ball(x, y - .10 - j * .11, z, .042 - .007 * j, gl, seg=8) for j in range(4)]
    cyl((0, 5.3, cz), (0, 8.2, cz), .03, gold); point(0, 4.4, cz, 420, '#ffc583', .8)
    ls = [group(lamp(c, 4.5, 1.6)) for c in ('#ff5a92', '#ffb52e', '#2bd0c0', '#a27bff')]; [copy(ls[k % 4], math.sin(k * .7) * (4.2 + k % 3), rnd(4.2, 5.0), cz + math.cos(k * .7) * (4.2 + k % 3), 0, rnd(.9, 1.3)) for k in range(9) if not (math.cos(k * .7) > .3)]; [bpy.data.objects.remove(o) for g in ls for o in g]
    for s in (-1, 1):       # big brass urns of marigolds
        for z in (-3.6, -7.4): lathe(s * 3.5, 0, z, [(.2, 0), (.34, .15), (.42, .5), (.25, .85), (.36, 1.0)], gold, 28); [ball(s * 3.5 + rnd(-.3, .3), 1.02 + rnd(0, .3), z + rnd(-.3, .3), .10, mat('mg%d' % (k % 2), ['#ff8a1a', '#ffc021'][k % 2], .9, bump=1, bscale=40), seg=12) for k in range(34)]
    folk([('gulab', -3.0, -9.4, .5), ('rani', 2.9, -9.8, -.6), ('moti', 4.6, -7.4, -1.1), ('naani', -4.9, -6.8, 1.2), ('billu', 1.2, -12, 0), ('tara', -1.4, -12.3, .3)]); endfolk()
    stall('mirror', 1, 50); sky('#120818', '#1c0d22', '#241028', .3); return dict(ex=.25, glow=.13)
# ---------------------------------------------------------------- the edge of the fair, where the signs have gone blank
def fog():
    fair(False); stall('fog', .75); d = moon(-.36, .23, r=40, e=2.2); nt, rp, bg = sky('#0c0a26', '#2c2358', '#6d5a96', .75); stars(nt, bg, rp, gain=4); sun((d.x * 1.0, d.y + .3, d.z), 1.3, '#b7a8ff', .02); area(3, 7, 2, (0, 0, -9), 10, 6, 240, '#7f6bd8')
    for x, y, z, w, ry in ((-2.6, 1.5, -7.6, 1.7, .25), (3.1, 1.2, -9, 1.9, -.4), (6.2, 1.8, -12, 2.2, -.5), (-6.3, 1.4, -11, 2.0, .5)): board('', x, y, z, w, '#8b83a6', '#ffffff', ry, .7); [cyl((x + s * w * .4 * math.cos(ry), 0, z - s * w * .4 * math.sin(ry)), (x + s * w * .4 * math.cos(ry), y + .1, z - s * w * .4 * math.sin(ry)), .04, mat('pole', '#e9dfd0', .6), n=8) for s in (-1, 1)]
    # one small cart nobody remembers, its lamp still lit
    cx, cz = 1.55, -7.2; wd = mat('cart', '#6f86c9', .5, col2='#55689f', nscale=4); box(cx, .55, cz, 1.3, .55, .7, wd); [cyl((cx + s * .6, 1.1, cz + q), (cx + s * .6, 2.1, cz + q), .025, mat('pole', '#e9dfd0', .6), n=8) for s in (-1, 1) for q in (-.3, .3)]; [mesh('rf', [(cx - .8 + k * .2, 2.1, cz + .5), (cx - .6 + k * .2, 2.1, cz + .5), (cx - .6 + k * .2, 2.35, cz), (cx - .8 + k * .2, 2.35, cz)], [(0, 1, 2, 3)], mat('rk%d' % (k % 2), ['#e8dff7', '#b0689f'][k % 2], .7)) for k in range(8)]
    for s in (-1, 1): wire([(cx + s * .45 + math.cos(i / 24 * 6.283) * .36, .37 + math.sin(i / 24 * 6.283) * .36, cz + .40) for i in range(25)], .025, mat('pole', '#e9dfd0', .6)); [wire([(cx + s * .45, .37, cz + .4), (cx + s * .45 + math.cos(i * .785) * .36, .37 + math.sin(i * .785) * .36, cz + .4)], .010, mat('pole', '#e9dfd0', .6)) for i in range(8)]
    board('', cx, 1.62, cz + .36, 1.1, '#d9d2ea', '#ffffff', 0, .34); once(lamp('#ffb45e', 14, 1.0), [(cx + .42, 2.05, cz + .42)]); point(cx + .42, 1.6, cz + .55, 90, '#ffb45e', .1); [lathe(cx - .35 + k * .25, 1.1, cz, [(.08, 0), (.10, .16), (.05, .22), (.01, .26)], mat('brass', '#b98a3a', .28, 1), 14) for k in range(3)]
    for z, y1, am in ((-9.5, .9, .35), (-13, 1.6, .5), (-18, 2.6, .55), (-26, 4.2, .6), (-40, 7, .6), (-60, 11, .6)): mist(z, -.2, y1 * 1.7, 160, '#8d7cc4', am * .75)
    return dict(ex=.75, glow=.18)

reset(); o = dict(rann=rann, bazaar=bazaar, mirror=mirror, fog=fog)[A.place](); print('built %.0fs' % (time.time() - L.T0), len(bpy.data.objects), flush=True)
def camera(): c = cam(); c.location = V(*EYE); c.rotation_euler = Euler((math.radians(90 + PITCH), 0, 0)); c.data.sensor_fit = 'HORIZONTAL'; c.data.angle = math.radians(HFOV); return c
def depthgrid(name, out):
    """inverse distance on a 321 x 215 grid: one tiny render where every surface glows with that number"""
    s = bpy.context.scene; cy = s.cycles; vl = bpy.context.view_layer
    for x in s.collection.objects:
        if x.type == 'MESH' and 'mist' in x: x.hide_render = True
    m = bpy.data.materials.new('grid'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); Nn, Lk = nt.nodes.new, nt.links.new; cd = Nn('ShaderNodeCameraData'); dv = Nn('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[0].default_value = 1; em = Nn('ShaderNodeEmission'); ou = Nn('ShaderNodeOutputMaterial'); co = Nn('ShaderNodeCombineColor'); Lk(cd.outputs['View Z Depth'], dv.inputs[1]); Lk(dv.outputs[0], co.inputs[0]); Lk(co.outputs[0], em.inputs[0]); Lk(em.outputs[0], ou.inputs[0])
    s.world = bpy.data.worlds.new('dark'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.view_settings.exposure = 0; vl.material_override = m; cy.samples = 1; cy.use_denoising = False; cy.pixel_filter_type = 'BOX'; cy.filter_width = .01; cy.sample_clamp_indirect = 0; render(f'{tmp}/{name}_g.exr', 321, 215); a = pixels(f'{tmp}/{name}_g.exr')[::-1]; np.clip(a[..., 0], 1 / 4000, 1 / .3).astype('<f2').tofile(f'{out}/{name}.depth')
w = 1200 if A.quick else A.w; setup(12 if A.quick else A.spp, o['ex'], clamp=o.get('clamp', 5)); s = bpy.context.scene
if not A.quick:
    c = cam(); c.data.type = 'PANO'
    try: c.data.panorama_type = 'EQUIRECTANGULAR'
    except Exception: c.data.cycles.panorama_type = 'EQUIRECTANGULAR'
    c.location = V(0, 1.35, .1); c.rotation_euler = Euler((math.pi / 2, 0, 0)); s.cycles.samples = 64; render(f'{tmp}/{A.place}_e.exr', 512, 256); save(np.clip(pixels(f'{tmp}/{A.place}_e.exr'), 0, 60), f'{A.out}/{A.place}.hdr', 'HDR'); s.cycles.samples = A.spp
camera(); render(f'{tmp}/{A.place}.exr', w, round(w / ASPECT)); a = glare(pixels(f'{tmp}/{A.place}.exr'), amt=o['glow'])
if A.quick: save(a, f'{tmp}/{A.place}_q.webp', 'WEBP', 84)
else:
    save(a, f'{A.out}/{A.place}.webp', 'WEBP', 82); depthgrid(A.place, A.out)
print('done %.0fs' % (time.time() - L.T0), flush=True)
