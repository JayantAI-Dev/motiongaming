"""The four grounds in Safe Hands, built and path-traced in Blender's Cycles (pip install bpy), then used as backdrops.
Each ground is rendered twice: from the keeper's eyes (k) and from behind the penalty spot looking at the goal (f).
Goal line is z = 0, the pitch runs towards -z. Helpers come from ../../smash-adda/tools/scene_lib.py.

  python places.py lane|beach|town|cup --out ../img --people ../models [--view k|f|env] [--quick]"""
import argparse, sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../../smash-adda/tools'); os.environ.setdefault('FONT', HERE + '/number.ttf')
from scene_lib import *
import scene_lib as L
from mathutils import noise as N
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='img'); ap.add_argument('--people', default='models'); ap.add_argument('--w', type=int, default=4096); ap.add_argument('--spp', type=int, default=24); ap.add_argument('--quick', action='store_true'); ap.add_argument('--view', default='all'); A = ap.parse_args()
SPOT = dict(lane=8.0, beach=8.5, town=10.0, cup=11.0); GOAL = dict(lane=(5.0, 2.1), beach=(5.4, 2.1), town=(6.4, 2.3), cup=(7.32, 2.44)); D = SPOT[A.place]; GW_, GH_ = GOAL[A.place]
rnd = R.uniform

def hidden(*o):
    for x in o: x['mist'] = 1       # left out of the depth grid
def field(m, x0=-70, x1=70, z0=-90, z1=40, amp=0, n=1): return quad(x0, 0, z0, x1, 0, z1, m)
def line(x0, z0, x1, z1, w=.09, m=None):
    m = m or mat('chalk', '#f3f1ea', .9, col2='#cfcabd', nscale=30, lo=.3, hi=.7); lx, lz = abs(x1 - x0), abs(z1 - z0); o = box((x0 + x1) / 2, .0005, (z0 + z1) / 2, max(lx, w), .006, max(lz, w), m, bevel=0); hidden(o)
def arcline(cx, cz, r, a0, a1, w=.09):
    m = MATS['chalk']; vs, fs = [], []; n = 60
    for i in range(n + 1): a = a0 + (a1 - a0) * i / n; vs += [(cx + math.cos(a) * (r - w / 2), .006, cz + math.sin(a) * (r - w / 2)), (cx + math.cos(a) * (r + w / 2), .006, cz + math.sin(a) * (r + w / 2))]
    fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]; hidden(mesh('arc', vs, fs, m))
def goal_shadow():
    m = mat('gp', '#f2f2f2', .5); o = [cyl((s * GW_ / 2, 0, 0), (s * GW_ / 2, GH_, 0), .06, m) for s in (-1, 1)] + [cyl((-GW_ / 2, GH_, 0), (GW_ / 2, GH_, 0), .06, m)]
    for x in o: x.visible_camera = False; x.visible_glossy = False
def tuft(n, size, h, m, seed=0, bend=.5, w=.005, soft=False):
    """one square of grass blades; copied about to cover the ground near the camera"""
    q = random.Random(seed); vs, fs = [], []
    for k in range(n):
        x, z = (q.gauss(0, size * .30), q.gauss(0, size * .30)) if soft else (q.uniform(-size / 2, size / 2), q.uniform(-size / 2, size / 2)); a = q.uniform(0, 6.28); hh = h * q.uniform(.5, 1.15); b = q.uniform(.1, 1) * bend * hh; ca, sa = math.cos(a), math.sin(a); wx, wz = -sa * w, ca * w; i = len(vs)
        vs += [(x - wx, 0, z - wz), (x + wx, 0, z + wz), (x + ca * b * .35 + wx * .8, hh * .6, z + sa * b * .35 + wz * .8), (x + ca * b * .35 - wx * .8, hh * .6, z + sa * b * .35 - wz * .8), (x + ca * b, hh, z + sa * b)]; fs += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    return mesh('tuft', vs, fs, m)
def grass(x0, x1, z0, z1, mats, h=.035, n=2600, size=1.0, keep=lambda x, z: 1, bend=.6, stripe=None, w=.005, soft=False):
    T = [[tuft(n, size * 1.06, h, m, i * 7 + s, bend, w, soft) for s in range(3)] for i, m in enumerate(mats)]; z = z0
    while z < z1:
        x = x0
        while x < x1:
            jx, jz = (rnd(-.4, .4) * size, rnd(-.4, .4) * size) if soft else (0, 0); k = keep(x + jx, z + jz)
            if R.random() < k:
                i = stripe(x, z) if stripe else R.randrange(len(mats)); hidden(*copy([T[i][R.randrange(3)]], x + jx, 0, z + jz, rnd(0, 6.28) if soft else R.randrange(4) * math.pi / 2, rnd(.8, 1.15) if soft else 1))
            x += size
        z += size
    for t in T:
        for o in t: bpy.data.objects.remove(o)
def leafmat(n, a, b): m = mat(n, a, .45, col2=b, nscale=.7, lo=.3, hi=.7, coat=.1); m.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .12; return m
def palm(h=8, lean=1.2, seed=1, fr=22):
    q = random.Random(seed); tr = mat('ptrunk', '#6b5a48', .9, col2='#94826b', kind='wave', nscale=3, stretch=(.1, .1, 1.2), bump=.6, bscale=20); lf = leafmat('pleaf', '#2f6a22', '#5f9434'); dry = leafmat('pdry', '#8a7434', '#a88f4a')
    def f():
        P = [(lean * (t / 12) ** 1.8, h * t / 12, 0) for t in range(13)]
        for i in range(12): cyl(P[i], P[i + 1], .17 - i * .006, tr, .165 - i * .006, n=12)
        cx, cy = P[-1][0], P[-1][1]
        for k in range(fr):
            a = 6.283 * k / fr + q.uniform(-.2, .2); up = q.uniform(-.25, 1.0); ln = q.uniform(2.6, 3.5); m = dry if up < -.1 and q.random() < .6 else lf; rac = []; n = 40
            for i in range(n + 1): t = i / n; d = ln * t * (1 - .18 * t); y = up * ln * .55 * t - 1.75 * t * t * (1.2 - up * .3); rac.append((cx + math.cos(a) * d, cy + y, math.sin(a) * d))
            wire(rac, .014, m); vs, fs = [], []
            for i in range(2, n + 1):
                t = i / n; w = .74 * math.sin(math.pi * min(1, .15 + t * .82)) ** .7; p = rac[i]
                for s_ in (-1, 1):
                    px, pz = -math.sin(a) * s_, math.cos(a) * s_; fx, fz = math.cos(a) * .3, math.sin(a) * .3; b = len(vs); dr = .30 * w + .1; vs += [(p[0] - math.cos(a) * .035, p[1], p[2] - math.sin(a) * .035), (p[0] + math.cos(a) * .045, p[1], p[2] + math.sin(a) * .045), (p[0] + (px + fx) * w, p[1] - dr, p[2] + (pz + fz) * w)]; fs.append((b, b + 1, b + 2))
            mesh('frond', vs, fs, m)
        for k in range(6): ball(cx + math.cos(k) * .24, cy - .2 - .1 * (k % 2), math.sin(k) * .24, .13, mat('coco', '#5f7a2a', .5), seg=10)
    return f
def tree(h=6, r=3.4, seed=3, a='#1f4a1c', b='#4d7f2c', n=60):
    q = random.Random(seed); tr = mat('bark', '#4b3a2c', .95, col2='#6a5643', nscale=4, bump=.8, bscale=12); lf = leafmat('tl' + a, a, b)
    def f():
        cyl((0, 0, 0), (.1, h * .42, 0), .34, tr, .24); 
        for k in range(7): an = k * .9; cyl((.1, h * .38, 0), (math.cos(an) * r * .6, h * q.uniform(.6, .85), math.sin(an) * r * .6), .15, tr, .05, n=8)
        cl = []
        def leaves():
            vs, fs = [], []
            for k in range(520):
                u = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized() * (q.random() ** .4) * .95; d = Vector((q.gauss(0, 1), q.gauss(0, .5) - .5, q.gauss(0, 1))).normalized() * .20; s_ = d.cross(Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1)))).normalized() * .045; i = len(vs); vs += [tuple(u), tuple(u + d * .5 + s_), tuple(u + d), tuple(u + d * .5 - s_)]; fs.append((i, i + 1, i + 2, i + 3))
            mesh('lv', vs, fs, lf)
        g = group(leaves)
        for k in range(n):
            u = Vector((q.gauss(0, 1), q.gauss(0, 1) * .75, q.gauss(0, 1))).normalized() * (q.random() ** .35); copy(g, u.x * r, h * .72 + u.y * h * .30, u.z * r, q.random() * 6, q.uniform(.8, 1.25))
        for o in g: bpy.data.objects.remove(o)
    return f
def once(fn, places):
    g = group(fn)
    for p in places: copy(g, *p)
    for o in g: bpy.data.objects.remove(o)
def jungle(segs, a='#1d4420', b='#477a30', s=1.0):
    """a thick belt of trees and palms that closes the horizon"""
    T = [group(tree(8, 4.6, 40 + i, a, b, 46)) for i in range(2)] + [group(palm(12, 1.4, 60, 14))]
    for x0, z0, x1, z1 in segs:
        m = max(3, int(math.hypot(x1 - x0, z1 - z0) / 5.5))
        for k in range(m): t = (k + rnd(.2, .8)) / m; copy(T[2 if R.random() < .3 else R.randrange(2)], x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t + rnd(-2, 2), rnd(0, 6), s * rnd(.85, 1.35))
    for g in T: [bpy.data.objects.remove(o) for o in g]
SITT = dict(thighL=(-1.45, 0, 0), thighR=(-1.45, 0, 0), shinL=(1.5, 0, 0), shinR=(1.5, 0, 0)); DOWN = dict(armL=(0, 0, -.75), armR=(0, 0, .75))
POSE = dict(sit=dict(SITT, **DOWN, foreL=(-1.1, 0, 0), foreR=(-1.1, 0, 0)), situp=dict(SITT, armL=(-.2, 0, 1.0), armR=(-.2, 0, -1.0), foreL=(0, 0, .5), foreR=(0, 0, -.5)), sitclap=dict(SITT, armL=(-.7, 0, -.7), armR=(-.7, 0, .7), foreL=(-.9, -.6, 0), foreR=(-.9, .6, 0)),
            stand=dict(DOWN, foreL=(-.2, 0, 0), foreR=(-.2, 0, 0)), clap=dict(armL=(-.7, 0, -.7), armR=(-.7, 0, .7), foreL=(-.9, -.6, 0), foreR=(-.9, .6, 0)), up=dict(armL=(-.2, 0, 1.05), armR=(-.2, 0, -1.05), foreL=(0, 0, .45), foreR=(0, 0, -.45)), one=dict(armL=(0, 0, -.75), armR=(-.2, 0, -1.2), foreL=(-1.2, 0, 0), foreR=(0, 0, -.3)), hips=dict(armL=(.35, 0, -.55), armR=(.35, 0, .55), foreL=(-.4, -1.3, -.6), foreR=(-.4, 1.3, .6)), hold=dict(armL=(0, 0, -.75), armR=(-.5, 0, .7), foreL=(-.2, 0, 0), foreR=(-1.5, 0, 0)))
SA = HERE + '/../../smash-adda/models'
def folk(n, pose, x=0, y=0, z=0, ry=0, s=1, one=False):
    p = f'{A.people}/{n}.glb'; g = person(p if os.path.exists(p) else f'{SA}/{n}.glb', 0, 0, 0, 0, POSE[pose]); bpy.context.view_layer.update()
    if one or True:      # join into a single object, so a stand full of people stays light
        for o in bpy.context.selected_objects: o.select_set(False)
        for o in g: o.select_set(True)
        bpy.context.view_layer.objects.active = g[0]; bpy.ops.object.join(); g = [bpy.context.view_layer.objects.active]
    g[0].name = 'crowd'; g[0].matrix_world = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Scale(s, 4) @ g[0].matrix_world; return g
def cloud_sky(top, mid, low, c1, c2, strength=1, cover=.5, scale=2.2, soft=.18):
    """gradient sky with painted cloud banks (noise squeezed towards the horizon)"""
    nt, r, bg = sky(top, mid, low, strength); Nn = nt.nodes.new; Lk = nt.links.new; tc = Nn('ShaderNodeTexCoord'); s = Nn('ShaderNodeSeparateXYZ'); Lk(tc.outputs['Generated'], s.inputs[0]); 
    a = Nn('ShaderNodeMath'); a.operation = 'ADD'; a.inputs[1].default_value = .16; Lk(s.outputs[2], a.inputs[0]); dx = Nn('ShaderNodeMath'); dx.operation = 'DIVIDE'; Lk(s.outputs[0], dx.inputs[0]); Lk(a.outputs[0], dx.inputs[1]); dy = Nn('ShaderNodeMath'); dy.operation = 'DIVIDE'; Lk(s.outputs[1], dy.inputs[0]); Lk(a.outputs[0], dy.inputs[1]); cb = Nn('ShaderNodeCombineXYZ'); Lk(dx.outputs[0], cb.inputs[0]); Lk(dy.outputs[0], cb.inputs[1])
    n = Nn('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale * .35; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .58; n.inputs['Distortion'].default_value = .4; Lk(cb.outputs[0], n.inputs['Vector']); m = Nn('ShaderNodeValToRGB'); m.color_ramp.elements[0].position = cover; m.color_ramp.elements[1].position = cover + soft; Lk(n.outputs[0], m.inputs[0])
    shade = Nn('ShaderNodeValToRGB'); shade.color_ramp.elements[0].position = cover; shade.color_ramp.elements[0].color = (*rgb(c1), 1); shade.color_ramp.elements[1].position = min(1, cover + soft * 2); shade.color_ramp.elements[1].color = (*rgb(c2), 1); Lk(n.outputs[0], shade.inputs[0]); mx = Nn('ShaderNodeMix'); mx.data_type = 'RGBA'; Lk(m.outputs[0], mx.inputs[0]); Lk(r.outputs[0], mx.inputs[6]); Lk(shade.outputs[0], mx.inputs[7]); Lk(mx.outputs[2], bg.inputs[0])

# ======================================================================== Mango Lane: red earth between painted houses, six in the evening
def house(w, dp, h, wall, trim, shut, seed=0, two=False, porch=True):
    q = random.Random(seed); wl = mat('w' + wall, wall, .88, col2=tuple(c * .78 for c in rgb(wall)), nscale=.8, bump=.25, bscale=9, lo=.42, hi=.75); tm = mat('t' + trim, trim, .8, col2='#d9d2c0', nscale=2); sh = mat('s' + shut, shut, .5); tile = mat('tile', '#a2472a', .8, col2='#6e2f1f', nscale=1.4, bump=.3, bscale=14); dk = mat('glassd', '#1d262b', .08, coat=1); lt = mat('glassl', '#ffb765', .4, emit=.7)
    def f():
        box(0, 0, 0, w, h, dp, wl, bevel=0); box(0, 0, 0, w + .06, .5, dp + .06, mat('plinth', '#7a4a38', .9, col2='#5e382a', nscale=3), bevel=0); box(0, h - .12, 0, w + .2, .16, dp + .2, tm)
        for sx in (-1, 1): box(sx * (w / 2 - .12), .5, dp / 2, .26, h - .6, .08, tm, bevel=0)
        rh = dp * .30; ov = .55
        for s_ in (-1, 1):
            a = math.atan2(rh, dp / 2); ln = (dp / 2 + ov) / math.cos(a); o = box(0, 0, 0, w + 2 * ov, .07, ln, tile, bevel=0); mm = Matrix.Translation(V(0, h + rh - (ln / 2) * math.sin(a), s_ * (ln / 2) * math.cos(a))) @ Euler((-s_ * a if True else 0, 0, 0)).to_matrix().to_4x4(); o.matrix_world = mm
            nr = int((w + 2 * ov) / .19)
            for k in range(nr): x = -w / 2 - ov + .1 + k * .19; cyl((x, h + rh + .05, 0), (x, h + rh - ln * math.sin(a) + .05, s_ * ln * math.cos(a)), .06, tile, n=7)
        mesh('gable', [(-w / 2, h, -dp / 2), (-w / 2, h, dp / 2), (-w / 2, h + rh, 0), (w / 2, h, -dp / 2), (w / 2, h, dp / 2), (w / 2, h + rh, 0)], [(0, 1, 2), (3, 5, 4)], wl); cyl((-w / 2 - ov, h + rh + .07, 0), (w / 2 + ov, h + rh + .07, 0), .10, tile)
        def win(x, y, ww=.95, hh=1.35):
            z = dp / 2; box(x, y - .10, z, ww + .34, hh + .3, .10, tm); m = lt if q.random() < .3 else dk; box(x, y, z + .03, ww, hh, .06, m, bevel=0); cyl((x, y + hh, z - .01), (x, y + hh, z + .075), ww / 2 + .13, tm, n=28); cyl((x, y + hh, z), (x, y + hh, z + .085), ww / 2, m, n=28); box(x, y, z + .07, .05, hh + .4, .03, tm); box(x, y + hh * .55, z + .07, ww, .05, .03, tm)
            for s_ in (-1, 1):
                o = box(x + s_ * (ww / 2 + .30), y, z + .10, .48, hh, .04, sh, ry=s_ * .15)
                for k in range(8): box(x + s_ * (ww / 2 + .30), y + .1 + k * hh / 8.6, z + .125, .38, .035, .02, sh, rx=.5, bevel=0)
            box(x, y - .16, z + .05, ww + .5, .07, .22, tm)
        nx = max(2, int(w / 2.3)); xs = [-w / 2 + w * (i + .5) / nx for i in range(nx)]; mid = nx // 2
        for fl in range(2 if two else 1):
            for i, x in enumerate(xs):
                if fl == 0 and i == mid: continue
                win(x, 1.15 + fl * 3.05)
        x = xs[mid]; box(x, .3, dp / 2, 1.35, 2.35, .10, tm); box(x, .3, dp / 2 + .04, 1.05, 2.15, .07, sh); 
        if porch:
            for s_ in (-1, 1): cyl((x + s_ * 1.2, .3, dp / 2 + 1.7), (x + s_ * 1.2, 2.55, dp / 2 + 1.7), .13, tm); box(x + s_ * 1.2, .3, dp / 2 + .85, .3, .55, 1.6, tm)
            box(x, 0, dp / 2 + .95, 2.8, .3, 1.9, mat('step', '#8c3a2c', .5, coat=.2)); box(x, 0, dp / 2 + 2.1, 1.5, .16, .5, MATS['step']); o = box(x, 2.55, dp / 2 + .95, 3.1, .08, 2.3, tile, rx=.22)
            for k in range(16): cyl((x - 1.5 + k * .2, 2.93, dp / 2 - .1), (x - 1.5 + k * .2, 2.42, dp / 2 + 2.1), .06, tile, n=7)
        if two: box(0, h / 2 + .05, dp / 2 + .45, w * .55, .09, .9, tm); [cyl((k * .13 - w * .27, h / 2 + .1, dp / 2 + .86), (k * .13 - w * .27, h / 2 + .9, dp / 2 + .86), .018, mat('iron', '#1c2326', .4, .7), n=6) for k in range(int(w * .55 / .13) + 1)]; box(0, h / 2 + .9, dp / 2 + .86, w * .55, .05, .06, MATS['iron'])
    return f
def scooter(c):
    b = mat('sc' + c, c, .25, coat=.8); k = mat('rub', '#121314', .7); ch = mat('chrome', '#c9ccd0', .15, 1); st = mat('seatb', '#1b1512', .5)
    def f():
        for z in (-.62, .62): cyl((-.05, .24, z), (.05, .24, z), .24, k); cyl((-.055, .24, z), (.055, .24, z), .12, ch)
        ball(0, .5, -.45, .3, b, sy=1.5, sx=.62); box(0, .27, .12, .34, .06, .75, b, bevel=.02); o = box(0, .3, .5, .42, .72, .05, b, rx=-.22, bevel=.02); box(0, .76, -.35, .26, .10, .72, st, bevel=.04); cyl((0, .3, .62), (0, 1.02, .42), .035, ch); cyl((-.32, 1.02, .40), (.32, 1.02, .40), .018, k); ball(0, .94, .50, .10, ch); ball(0, .5, .62, .17, b, sy=1.6, sx=.5)
    return f
def lane():
    dirt = mat('dirt', '#7d4a30', .95, col2='#a8714a', nscale=.9, ndetail=12, bump=.55, bscale=7, lo=.32, hi=.7); field(dirt)
    st = [ball(0, 0, 0, 1, mat('stone', '#6d3a26', .95, col2='#94573a', nscale=2), sy=.7, seg=6)]
    for k in range(900): x, z = rnd(-14, 14), rnd(-22, 3); hidden(*copy(st, x, 0, z, rnd(0, 6), rnd(.006, .022)))
    bpy.data.objects.remove(st[0])
    g1, g2 = leafmat('ga', '#4d6b1f', '#7d8f33'), leafmat('gb', '#6d7a2a', '#a39a4a')
    def worn(x, z): 
        n = N.fractal(Vector((x * .22, z * .22, 2.2)), 1, 2, 4) + min(1, max(0, (abs(x) - 3.2) * .22)) - .05; return 0 if (abs(x) < 1.5 and z > -1.5) or math.hypot(x, z + D) < 1.2 else max(0, min(1, n * 2.2))
    grass(-22, 22, -34, 1.5, [g1, g2], .055, 150, .42, worn, 1.0, w=.005, soft=True); grass(-16, 16, 1.2, 9, [g1, g2], .06, 150, .5, lambda x, z: .6, 1.0, w=.005, soft=True)
    line(-13, 0, 13, 0, .10); line(-6.5, 0, -6.5, -5, .10); line(6.5, 0, 6.5, -5, .10); line(-6.5, -5, 6.5, -5, .10); arcline(0, -D, .07, 0, 6.283, .14); goal_shadow()
    # houses across the far side, one side lane, and behind the goal
    H = lambda f, p: once(f, [p])
    H(house(10, 6, 3.6, '#e9b23c', '#f6efe0', '#1f6a6a', 1), (-11.5, 0, -30, .22)); H(house(8, 6, 6.5, '#3f8fb5', '#f7f2e6', '#ffffff', 2, True), (3.4, 0, -33.5, -.05)); H(house(9.5, 6, 3.6, '#d2603f', '#fbf3e2', '#2f5c3a', 3), (14, 0, -30.5, -.25)); H(house(8, 5.5, 6.5, '#e7dcc0', '#b2412c', '#2b5f8a', 4, True, False), (-22, 0, -22, .9)); H(house(9, 6, 3.6, '#7fae7a', '#fbf6ea', '#7c2f24', 5), (22, 0, -20, -.95)); H(house(8, 5, 3.6, '#d98aa0', '#fff6ec', '#33535f', 6), (-22.5, 0, -7, 1.4))
    H(house(10, 6, 3.6, '#4aa39a', '#fbf4e4', '#8f3524', 7), (-9, 0, 17, math.pi - .1)); H(house(9, 6, 6.5, '#e8c566', '#ffffff', '#245a78', 8, True), (3.6, 0, 19.5, math.pi)); H(house(9, 6, 3.6, '#c9583f', '#fff3df', '#1d5b4d', 9), (14.5, 0, 16, math.pi + .3))
    # chapel far off between the roofs
    wh = mat('chap', '#f5efe2', .8, col2='#ddd2bc', nscale=1); cz = -46; box(-4.6, 0, cz, 7, 9, 8, wh, bevel=0); mesh('pd', [(-8.1, 9, cz + 4), (-1.1, 9, cz + 4), (-4.6, 12.6, cz + 4)], [(0, 1, 2)], wh)
    for s_ in (-1, 1): box(-4.6 + s_ * 4.3, 0, cz + 2.5, 2.1, 12, 2.6, wh, bevel=0); lathe(-4.6 + s_ * 4.3, 12, cz + 2.5, [(1.25, 0), (1.1, .9), (.5, 1.9), (.12, 2.6), (0, 2.7)], wh, 8); box(-4.6 + s_ * 4.3, 8.6, cz + 3.9, .8, 1.7, .1, mat('bell', '#2b3a48', .6))
    cyl((-4.6, 12.5, cz + 4), (-4.6, 14.4, cz + 4), .09, wh); cyl((-5.2, 13.7, cz + 4), (-4.0, 13.7, cz + 4), .09, wh); cyl((-4.6, 6.4, cz + 4), (-4.6, 6.4, cz + 4.1), .8, mat('rose', '#284a63', .2))
    # laterite wall with people on it, trees, palms, scooter, bicycle, washing, bunting
    lat = mat('lat', '#8c4129', .95, col2='#b5613d', kind='voronoi', nscale=3.2, bump=.9, bscale=10); capm = mat('lcap', '#c9b89a', .9)
    for x0, x1, z in ((-17, -4, -23.5), (4.5, 17, -23.5)): box((x0 + x1) / 2, 0, z, x1 - x0, .85, .4, lat); box((x0 + x1) / 2, .85, z, x1 - x0 + .1, .07, .5, capm)
    for s_ in (-1, 1): box(s_ * 15, 0, -13, .4, .85, 15, lat); box(s_ * 15, .85, -13, .5, .07, 15.1, capm)
    box(0, 0, 9.5, 30, .95, .4, lat); box(0, .95, 9.5, 30, .07, .5, capm)
    for n, p, x, z, ry in (('bablu', 'sit', -7.6, -23.4, .1), ('pema', 'sitclap', -6.9, -23.4, 0), ('mishti', 'situp', -10.2, -23.4, .1), ('ghosh', 'sit', 8.2, -23.4, -.1), ('riju', 'situp', 9.4, -23.4, 0)): folk(n, p, x, .92 - .50 + .0, z + .12, ry)
    for n, p, x, z, ry in (('dida', 'clap', -13.4, -14.5, 1.1), ('montu', 'hips', 13.2, -16, -1.0), ('tina', 'up', 12.6, -12.5, -1.2), ('tamang', 'stand', 5.4, -26.5, -.2), ('anvi', 'clap', -12.6, -11.4, 1.2)): folk(n, p, x, 0, z, ry)
    for n, p, x, z, ry in (('bablu', 'situp', -4.4, 9.4, 3.1), ('tina', 'sitclap', -3.5, 9.4, 3.2), ('pema', 'sit', 5.6, 9.4, 3.1)): folk(n, p, x, .52, z - .12, ry)
    for n, p, x, z, ry in (('ghosh', 'clap', 7.4, 8.2, 3.4), ('norbu', 'hips', -7, 8.3, 2.9)): folk(n, p, x, 0, z, ry)
    once(tree(8.5, 4.6, 3, n=90), [(-17.5, 0, -17, 0), (17.8, 0, -27, 2, .9), (11.5, 0, 12.5, 1, .85)]); mg = mat('mango', '#e8a020', .4, col2='#c9432a', nscale=6)
    for k in range(26): a = rnd(0, 6.28); ball(-17.5 + math.cos(a) * rnd(2, 4.4), rnd(4.2, 6), -17 + math.sin(a) * rnd(2, 4.4), .13, mg, sx=.8, seg=10)
    once(palm(9.5, 1.6, 1), [(-5.4, 0, -37, .5), (16.5, 0, -36, 2.4, 1.1), (-20, 0, 14, 1)]); once(palm(12, -1.2, 5), [(7, 0, -40, 0), (-15.5, 0, -36, 1.2), (9.6, 0, 22, .3), (-27, 0, -14, 2)]); once(palm(7.5, .9, 8), [(20, 0, -11, 3), (-3, 0, 25, 0)])
    once(scooter('#2aa6a0'), [(-10.6, 0, -21.6, 1.2)]); once(scooter('#e14b32'), [(9.8, 0, -27.0, -1.0), (9.4, 0, 8.2, 2.2)])
    p = sag((-14, 5.4, -25), (13, 5.8, -25.5), 1.1, 46); wire(p, .012, mat('string', '#e8e2d0', .8)); bc = [mat(f'bu{i}', c, .8) for i, c in enumerate(('#e8412f', '#ffc21f', '#1f8a5b', '#2f6fb5', '#f5efe0'))]
    for k in range(1, 46): x, y, z = p[k]; mesh('bun', [(x - .22, y, z), (x + .22, y, z), (x, y - .5, z + .06 * math.sin(k))], [(0, 1, 2)], bc[k % 5])
    p = sag((15, 3.2, -8), (15.5, 3.2, -15), .3); wire(p, .01, MATS['string'])
    jungle([(-60, -62, 60, -66), (-62, -60, -40, 20), (62, -60, 40, 20), (-50, 34, 50, 34), (-40, 27, 40, 28)])
    # painted sign on the blue house
    box(3.52, 2.72, -30.27, 5.2, .62, .06, mat('sg', '#f6efe0', .7)); text('PAO & CO. BAKERY', 3.52, 3.03, -30.22, .56, mat('sgt', '#b2312a', .6), ext=.004)
    cloud_sky('#3f6fae', '#8fb0cf', '#ffd9a0', '#c99a86', '#fff0d8', 1.0, .50, 2.0, .20); sun((.78, -.36, .10), 6.5, '#ffb066', .012); return dict(ex=.10, glow=.07)

# ======================================================================== Palmar beach at sundown
def beach():
    sand = mat('sand', '#b8925f', .95, col2='#d6b685', nscale=1.3, bump=.8, bscale=5, lo=.3, hi=.7); vs, fs = [], []; nx, nz = 260, 200
    for j in range(nz + 1):
        for i in range(nx + 1):
            x = -45 + 90 * i / nx; z = -30 + 60 * (j / nz); n = N.fractal(Vector((x * .9, z * .9, 0)), 1, 2, 3); edge = max(0, min(1, (-z - 15) / 7)); y = n * .018 * (1 - edge) - edge * .5 + max(0, z - 5) ** 1.3 * .03; vs.append((x, y, z))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    mesh('sand', vs, fs, sand, True)
    wet = mat('wetsand', '#7a5b3e', .09, col2='#8f6c4a', nscale=.5, coat=.6, bump=.03, bscale=3); vs, fs = [], []
    for i in range(121): x = -60 + i; vs += [(x, .012, -13.6 - 1.2 * N.noise(Vector((x * .13, 1, 0)))), (x, .012, -40)]
    mesh('wet', vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(120)], wet)
    sea = mat('sea', '#0f4a55', .07, bump=.75, bscale=.9, col2='#17606a', nscale=.3, stretch=(.5, 1.6, 1), spec=.6); vs, fs = [], []
    for j in range(240):
        z = -18 - (j / 239) ** 2.2 * 1500
        for i in range(161): t = i / 160 * 2 - 1; x = t * (60 + (-z) * 1.7); a = max(0, 1 + (z + 18) / 220) ; y = .05 + a * (.24 * math.sin(z * .62 + N.noise(Vector((x * .05, z * .02, 0))) * 5) + .10 * N.noise(Vector((x * .3, z * .3, 4)))); vs.append((x, y, z))
    for j in range(239):
        for i in range(160): a = j * 161 + i; fs.append((a, a + 1, a + 162, a + 161))
    mesh('sea', vs, fs, sea, True)
    foam = mat('foam', '#fff7ec', .8); 
    for zf, w, h in ((-17.2, .7, .05), (-20.5, .6, .26), (-26, .9, .34), (-34, 1.1, .36), (-46, 1.3, .36)):
        vs, fs = [], []
        for i in range(401): x = -70 + i * .35; n = N.fractal(Vector((x * .22, zf, 0)), 1, 2, 5); on = N.noise(Vector((x * .07, zf * 2, 3))) > (-.9 if h < .1 else -.05); ww = w * (.6 + n) * on; vs += [(x, h + .02, zf + n * 1.6 - ww), (x, h + .05, zf + n * 1.6), (x, h * .3 + .02, zf + n * 1.6 + ww)]
        for i in range(400): a = i * 3; fs += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        mesh('foam', vs, fs, foam, True)
    # lines scratched in the sand
    dk = mat('groove', '#8a6640', .95, bump=.5, bscale=12); MATS['chalk'] = dk; line(-9, 0, 9, 0, .13, dk); arcline(0, -D, .16, 0, 6.28, .06)
    FT = [(rnd(-8.6, 8.6), rnd(-13.5, 2.6), rnd(0, 3.14)) for k in range(520)]; gx, gz = 420, 390; import numpy as _n; X, Z = _n.meshgrid(_n.linspace(-9, 9, gx), _n.linspace(-14, 3, gz)); Y = _n.zeros_like(X)
    for x, z, a in FT:
        u, w = (X - x) * math.cos(a) + (Z - z) * math.sin(a), -(X - x) * math.sin(a) + (Z - z) * math.cos(a); d = (u / .045) ** 2 + (w / .11) ** 2; k = d < 9; Y[k] += -.030 * _n.exp(-d[k] ** 1.4) + .010 * _n.exp(-(_n.sqrt(d[k]) - 1.7) ** 2 * 5)
    Y += _n.array([[N.fractal(Vector((X[q, p] * 1.6, Z[q, p] * 1.6, 0)), 1, 2, 3) * .014 for p in range(gx)] for q in range(gz)]); ed = _n.minimum(_n.minimum(X + 9, 9 - X), _n.minimum(Z + 14, 3 - Z)); Y = Y * _n.clip(ed, 0, 1) + .012 - (1 - _n.clip(ed * 2, 0, 1)) * .06
    hidden(mesh('sand2', list(zip(X.ravel().tolist(), Y.ravel().tolist(), Z.ravel().tolist())), [(b * gx + a, b * gx + a + 1, (b + 1) * gx + a + 1, (b + 1) * gx + a) for b in range(gz - 1) for a in range(gx - 1)], sand, True))
    goal_shadow()
    # fishing boats on the sand
    def boat(c, c2):
        a, b, wd = mat('bt' + c, c, .5, col2=tuple(x * .7 for x in rgb(c)), nscale=3, bump=.2), mat('bt' + c2, c2, .5), mat('btw', '#6b4a2c', .8, col2='#8a6540', kind='wave', nscale=2)
        def f():
            n = 24; pr = []; 
            for i in range(n + 1): t = i / n * 2 - 1; w = .95 * (1 - abs(t) ** 2.6); y = .32 * abs(t) ** 3 * 1.6; pr.append((t * 3.6, w, y))
            for lay, (r0, h0, r1, h1, m) in enumerate(((.25, 0, .8, .42, a), (.8, .42, 1.0, .78, a), (1.0, .78, 1.04, .92, b), (1.04, .92, .92, .92, wd), (.92, .92, .6, .2, wd))):
                vs, fs = [], []
                for z, w, y in pr: vs += [(-w * r0, y + h0, z), (-w * r1, y + h1, z), (w * r0, y + h0, z), (w * r1, y + h1, z)]
                for i in range(n): k = i * 4; fs += [(k, k + 1, k + 5, k + 4), (k + 2, k + 6, k + 7, k + 3)]
                mesh('hull', vs, fs, m, True)
            for z in (-1.6, 0, 1.6): box(0, .7, z, 1.75, .05, .26, wd)
            cyl((-.95, .95, -3), (1.4, 1.1, 2.6), .035, wd)
        return f
    once(boat('#1f7fa8', '#ffd23f'), [(-11.0, 0, -13.2, .9)]); once(boat('#d8452e', '#f5efe0'), [(11.6, 0, -14, -.75), (-15, 0, 7, .5)]); once(boat('#2f8f5b', '#ffffff'), [(16.5, 0, -10.5, -.5)])
    # shack and palms behind the goal
    bam = mat('bam', '#a5813f', .6, col2='#c9a45c', nscale=4); th = mat('thatch', '#8f7440', .95, col2='#5d4a28', kind='wave', nscale=6, stretch=(3, .2, .2), bump=1, bscale=30); bulb = mat('bulb', '#ffb04e', .4, emit=40)
    def shack():
        for x in (-5, -1.7, 1.7, 5): 
            for z in (-2.4, 2.2): cyl((x, 0, z), (x, 2.7, z), .07, bam)
        for s_ in (-1, 1): mesh('th', [(-5.8, 2.45, s_ * 3.3), (5.8, 2.45, s_ * 3.3), (5.4, 4.5, 0), (-5.4, 4.5, 0)], [(0, 1, 2, 3)], th); [mesh('fr', [(-5.8 + k * .16, 2.5, s_ * 3.3), (-5.7 + k * .16, 2.5, s_ * 3.3), (-5.75 + k * .16, 2.12, s_ * 3.36)], [(0, 1, 2)], th) for k in range(72)]
        box(0, 0, -1.4, 7, 1.05, .5, mat('bar', '#1f6f78', .5, col2='#2a8a92', nscale=3)); box(0, 1.05, -1.4, 7.3, .07, .75, mat('barw', '#7a5230', .4, coat=.3)); box(0, 0, 2.2, 10, 2.5, .08, mat('shw', '#e9d3a2', .8)); 
        cols = ('#d9432f', '#f2b51f', '#2b8a57', '#e8e2cf', '#3a7fb5')
        for r_ in range(2):
            box(0, 1.2 + r_ * .5, 2.0, 6, .04, .3, MATS['barw'])
            for k in range(30): cyl((-2.8 + k * .19, 1.24 + r_ * .5, 2.0), (-2.8 + k * .19, 1.24 + r_ * .5 + .26, 2.0), .045, mat('bo' + cols[k * 7 % 5], cols[k * 7 % 5], .1, coat=1), .03, n=10)
        for k in range(12): x = -5.5 + k; ball(x, 2.35 - .12 * (k % 2), -3.2, .07, bulb, seg=10); point(x, 2.3, -3.3, 9, '#ffb45c', .05)
        box(0, 3.0, -2.75, 4.4, .72, .06, mat('shs', '#17383f', .6), rx=-.55); 
    once(shack, [(1.0, .25, 14, 0, 1.25)]); o = text('SUSEGAD SHACK', 1.0, 4.42, 10.25, .72, mat('sht', '#ffd98a', .5, emit=2.5), ry=math.pi, ext=.01)
    once(palm(8.5, 1.8, 1), [(-9, .2, 11, .4), (11.5, .3, 12, 2.6), (-14, .3, 17, 1.4, 1.1)]); once(palm(11.5, -1.6, 5), [(-5.8, .4, 19, .2), (8, .4, 20, .5), (17, .3, 16, 3), (-21, .3, 12, 0)]); once(palm(7, 1, 8), [(21, .3, 9, 1), (-11.5, .4, 21, 2), (3, .5, 24, 2.5), (14, .4, 25, 1)]); once(palm(9, 2.4, 11), [(-24, 0, -13, -.4), (25, 0, -14, 3.4)])
    once(tree(5, 5, 9, '#1d4520', '#3f6f2a', 80), [(-20, .5, 24, 0)]); jungle([(-60, 14, -24, 26), (24, 26, 60, 12), (-34, 30, 34, 30), (-44, 38, 44, 38)], s=1.1)
    for n, p, x, z, ry in (('tina', 'clap', 6.2, 9.8, 3.4), ('norbu', 'one', -4.4, 10.2, 2.9), ('anvi', 'up', -3.4, 10, 3.0), ('riju', 'hips', 7.4, 10.2, 3.5), ('montu', 'stand', 2, 11.2, 3.1), ('bablu', 'up', -9.8, -13.2, .6), ('pema', 'clap', -9.0, -13.8, .5), ('dida', 'stand', 10.8, -13.4, -.6), ('ghosh', 'hips', 9.9, -13.8, -.5), ('mishti', 'one', 10.0, -12.6, -.8)): folk(n, p, x, .15 if z > 0 else 0, z, ry)
    um = [mat('u1', '#e8412f', .8), mat('u2', '#fff3df', .8)]
    def umb():
        cyl((0, 0, 0), (0, 2.5, 0), .03, mat('white2', '#eeeeee', .5)); 
        for k in range(12): a, b = k * math.pi / 6, (k + 1) * math.pi / 6; mesh('um', [(0, 2.65, 0), (math.cos(a) * 1.5, 2.1, math.sin(a) * 1.5), (math.cos(b) * 1.5, 2.1, math.sin(b) * 1.5)], [(0, 1, 2)], um[k % 2])
    once(umb, [(-8.5, .1, 8.6, 0), (12.5, .1, 8.5, .2), (-17, 0, -8, .5)])
    hill_ = mat('hl', '#38445a', .95); vs = [(-400 + i * 8, 0, -700) for i in range(40)] + [(-400 + i * 8, 34 * math.sin(i / 39 * 3.14) ** .7 * (1 + .3 * N.noise(Vector((i * .3, 0, 0)))), -700) for i in range(40)]; mesh('hill', vs, [(i, i + 1, 41 + i, 40 + i) for i in range(39)], haze(hill_, '#e79a72', .55))
    ball(95, 72, -900, 24, mat('sunb', '#ffd28a', .5, emit=9), seg=32)
    cloud_sky('#2f5c96', '#d99a86', '#ffbe6a', '#8a5a68', '#ffcfa0', 1.05, .50, 2.4, .16); sun((-.10, -.12, .99), 4.6, '#ff9a55', .02); area(0, 9, 3, (0, 0, -5), 14, 8, 300, '#ffc9a0'); return dict(ex=.15, glow=.08)

# ======================================================================== the Municipal ground, semi-final, rain
def tower(h, lamps=12, col='#eaf2ff', e=60):
    dk = mat('tw', '#30363c', .5, .7); lm = mat('lamp' + col, col, .3, emit=e)
    def f():
        for sx in (-1, 1):
            for sz in (-1, 1): cyl((sx * .8, 0, sz * .8), (sx * .3, h, sz * .3), .07, dk, n=8)
        for k in range(int(h / 1.6)):
            t0, t1_ = k / (h / 1.6), (k + 1) / (h / 1.6); a, b = .8 - .5 * t0, .8 - .5 * t1_
            for s_ in (-1, 1): cyl((-a, h * t0, s_ * a), (b, h * t1_, s_ * b), .035, dk, n=6); cyl((s_ * a, h * t0, -a), (s_ * b, h * t1_, b), .035, dk, n=6)
        n = 4; box(0, h, .3, 3.6, 2.6, .12, dk)
        for i in range(lamps): x = (i % n - (n - 1) / 2) * .85; y = h + .45 + (i // n) * .82; cyl((x, y, .36), (x, y - .06, .62), .30, dk, .36, n=18); cyl((x, y - .06, .62), (x, y - .063, .635), .33, lm, n=18)
    return f
def boards(items, z, y=0, h=.9, ry=0, x0=0, w=5.0, e=.0):
    for i, (t, bg_, fg) in enumerate(items):
        u = (i - (len(items) - 1) / 2) * w; x, zz = x0 + u * math.cos(ry), z - u * math.sin(ry); box(x, y, zz, w - .06, h, .10, mat('bd' + bg_, bg_, .35, emit=e, coat=.2), ry=ry); off = .06; text(t, x + math.sin(ry) * off, y + h * .47, zz + math.cos(ry) * off, h * .82, mat('bf' + fg, fg, .5, emit=e * 1.3), ry=ry, ext=.004)
ADS = [('MONSOON CUP', '#17324d', '#ffc21f'), ('TIDE SODA', '#e8e4d8', '#c2331f'), ('SAFE HANDS', '#1f6b4a', '#ffffff'), ('PAO & CO.', '#c2331f', '#fff0d0'), ('SUSEGAD', '#f0b423', '#1b1b1b'), ('GOA FM 91', '#5a2f8a', '#ffffff')]
def crowd(names, poses):
    return [folk(n, poses[i % len(poses)]) for i, n in enumerate(names)] + [folk(n, poses[(i + 1) % len(poses)]) for i, n in enumerate(names)]
def stand(P, cx, cz, ry, rows, n, y0=.8, rise=.45, dep=.85, gap=.58, fill=.9, base='#3a3f47', seatc='#2a5a9a', stand_=False, gapat=None):
    c, s_ = math.cos(ry), math.sin(ry); cm = mat('sc' + base, base, .85, col2=tuple(x * .7 for x in rgb(base)), nscale=.7); se = mat('sb' + seatc, seatc, .5)
    for r_ in range(rows):
        d = r_ * dep; y = y0 + r_ * rise; o = box(0, 0, 0, n * gap + 1, y, dep + .02, cm, bevel=0); o.location = V(cx - d * s_, y / 2, cz - d * c); o.rotation_euler = Euler((0, 0, ry)); 
        if not stand_: o = box(0, 0, 0, n * gap, .40, .06, se, bevel=0); o.location = V(cx - (d + .32) * s_, y + .55, cz - (d + .32) * c); o.rotation_euler = Euler((0, 0, ry)); o = box(0, 0, 0, n * gap, .05, .42, se, bevel=0); o.location = V(cx - (d + .10) * s_, y + .40, cz - (d + .10) * c); o.rotation_euler = Euler((0, 0, ry))
        for k in range(n):
            u = (k - (n - 1) / 2) * gap
            if gapat and any(abs(u - g) < .75 for g in gapat): continue
            if R.random() > fill: continue
            i = R.randrange(len(P)); px, pz = cx + u * c - (d + .06) * s_, cz - u * s_ - (d + .06) * c; g = copy(P[i], px, y + (0 if stand_ else -.08), pz, ry + rnd(-.3, .3), rnd(.94, 1.05))
            for o in g: o.name = 'crowd'
def town():
    mud = mat('mud', '#3d3322', .16, col2='#4c4a2a', nscale=.55, ndetail=10, bump=.35, bscale=5, lo=.38, hi=.6, coat=.5); field(mud)
    water = mat('puddle', '#463a28', .03, bump=.14, bscale=9, spec=.7)
    for k in range(24):
        x, z = rnd(-13, 13), rnd(-26, -.8); r_ = rnd(.2, .8); vs = [(x, .010, z)]; n = 26
        for i in range(n): a = 6.283 * i / n; q = r_ * (1 + .55 * N.noise(Vector((math.cos(a) * 1.3 + k * 3, math.sin(a) * 1.3, 0)))); vs.append((x + math.cos(a) * q * 1.5, .010, z + math.sin(a) * q))
        hidden(mesh('pud', vs, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], water))
    g1, g2 = leafmat('ga', '#274f1c', '#4a7a2a'), leafmat('gb', '#365a22', '#5f8436')
    for m in (g1, g2): m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .22
    def worn(x, z): n = N.fractal(Vector((x * .20, z * .20, 7.2)), 1, 2, 4) + .42 - .75 * math.exp(-(x * x + (z + .4) ** 2) / 3.5) - .5 * math.exp(-(x * x + (z + D) ** 2) / 2); return max(0, min(1, n * 1.8))
    grass(-20, 20, -34, 7, [g1, g2], .045, 260, .42, worn, .8, w=.0045, soft=True)
    line(-22, 0, 22, 0, .11); 
    for s_ in (-1, 1): line(s_ * 7.5, 0, s_ * 7.5, -5, .11); line(s_ * 16, 0, s_ * 16, -15, .11)
    line(-7.5, -5, 7.5, -5, .11); line(-16, -15, 16, -15, .11); arcline(0, -D, .07, 0, 6.283, .14); goal_shadow()
    who = ['bablu', 'ghosh', 'dida', 'riju', 'montu', 'tina', 'tamang', 'pema', 'norbu', 'anvi', 'mishti'][:4 if A.quick else 11]; S1 = crowd(who, ['sit', 'sitclap', 'situp']); S2 = crowd(who, ['stand', 'clap', 'up', 'hold'])
    stand(S1, 0, -44, 0, 9, 66, 1.0, .5, .9, .62, .8, '#5c6066', '#b0472f', gapat=(-10, 10)); roofm = mat('tin', '#7b8a92', .35, .5, col2='#5a6870', kind='wave', nscale=5, stretch=(2, .1, .1))
    mesh('rf', [(-23, 8.6, -42), (23, 8.6, -42), (23, 7.4, -54), (-23, 7.4, -54)], [(0, 1, 2, 3)], roofm); [cyl((x, 0, -43.4), (x, 8.6, -43.4), .11, mat('pst', '#2f5f8a', .5)) for x in range(-22, 23, 11)]; box(0, 8.3, -41.95, 46, .7, .12, mat('fas', '#1d3f63', .5)); text('MUNICIPAL GROUND', 0, 8.65, -41.87, .85, mat('fast', '#ffe6b0', .5, emit=1.6), ext=.01)
    for k in range(7): x = -20 + k * 6.6; ball(x, 7.7, -44, .14, mat('tube', '#dfeaff', .4, emit=50), sx=3, seg=10); point(x, 7.4, -44, 420, '#dfeaff', .3)
    boards(ADS, -40, w=6.6, e=.16); boards(ADS[2:] + ADS[:2], -16, ry=math.pi / 2, x0=-24, w=6.4, e=.10); boards(ADS[3:] + ADS[:3], -16, ry=-math.pi / 2, x0=24, w=6.4, e=.10)
    # people under umbrellas along the rope, and behind the goal
    uc = ['#d8412f', '#1f5fa8', '#f0b423', '#1c1f24', '#2b8a57', '#e9e4da', '#7a3fa0', '#1c1f24']
    def umb(c):
        def f():
            cyl((0, .9, 0), (0, 2.12, 0), .012, mat('ush', '#222222', .4)); n = 8; m = mat('um' + c, c, .35, coat=.2); vs = [(0, 2.16, 0)]
            for r_, y in ((.35, 2.08), (.62, 1.90)): vs += [(math.cos(k * 6.283 / n) * r_, y, math.sin(k * 6.283 / n) * r_) for k in range(n)]
            mesh('u', vs, [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)] + [(1 + k, 9 + k, 9 + (k + 1) % n, 1 + (k + 1) % n) for k in range(n)], m)
        return f
    U = [group(umb(c)) for c in uc]
    def row(x0, z0, x1, z1, n, ry):
        for k in range(n):
            t = (k + rnd(.2, .8)) / n; x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t + rnd(-.35, .35); [setattr(o, 'name', 'crowd') for o in copy(S2[R.randrange(len(S2))], x, 0, z, ry + rnd(-.4, .4), rnd(.94, 1.04))]
            if R.random() < .62: copy(U[R.randrange(8)], x + rnd(-.1, .1), rnd(-.05, .08), z, rnd(0, 6), rnd(.95, 1.15))
    row(-25.5, -34, -25.5, 2, 44, math.pi / 2); row(25.5, -34, 25.5, 2, 44, -math.pi / 2); row(-22, 10.6, 22, 10.6, 60, math.pi); row(-22, 11.6, 22, 11.6, 50, math.pi); boards(ADS[1:] + ADS[:1], 9.4, ry=math.pi, w=6.6, e=.14)
    rope = mat('rope', '#d9cfae', .8); wire([(-24.5, .95, z) for z in (-36, 4)], .015, rope); wire([(24.5, .95, z) for z in (-36, 4)], .015, rope)
    for g in S1 + S2 + U: [bpy.data.objects.remove(o) for o in g]
    once(tower(17), [(-26, 0, -41, .7), (26, 0, -41, -.7), (-27, 0, 8, 2.3), (27, 0, 8, -2.3)])
    for x, z in ((-26, -41), (26, -41), (-27, 8), (27, 8)): spot(x * .96, 18, z * .95, (0, 0, -9), 52000, 62, '#e4eeff', .6, .9)
    once(palm(10, 1.4, 1), [(-31, 0, -46, 0), (30, 0, -48, 2), (-14, 0, 22, 1), (17, 0, 20, 2.5)]); once(palm(13, -1.5, 5), [(-34, 0, -30, 0), (35, 0, -33, 1), (4, 0, 25, 2), (-25, 0, 18, 0)]); once(tree(9, 5.5, 3, '#143016', '#2c5522', 90), [(-6, 0, 20, 0), (11, 0, 24, 2), (-20, 0, 24, 1), (26, 0, 22, 3), (-36, 0, -12, 2), (37, 0, -14, 4)])
    sh = [mat(f'hs{i}', c, .85, col2=tuple(x * .7 for x in rgb(c)), nscale=.5) for i, c in enumerate(('#8a7a5a', '#6a7f8a', '#94604a'))]; wl = mat('wl', '#ffc877', .5, emit=6)
    for k in range(9): x = -52 + k * 13; h = rnd(5, 9); box(x, 0, -68, 9, h, 7, sh[k % 3], bevel=0); [box(x - 3 + j * 2, h - 2.6, -64.45, .9, 1.1, .05, wl, bevel=0) for j in range(4) if R.random() < .6]
    for k in range(7): x = -36 + k * 12; h = rnd(4, 7); box(x, 0, 34, 8, h, 6, sh[(k + 1) % 3], bevel=0); [box(x - 3 + j * 2, h - 2.4, 30.95, .9, 1.1, .05, wl, bevel=0) for j in range(4) if R.random() < .6]
    hl = mat('nh', '#141c26', 1); vs = []; n = 80
    for i in range(n): vs.append((-420 + i * 10.6, -5, -260))
    for i in range(n): vs.append((-420 + i * 10.6, 26 + 22 * N.fractal(Vector((i * .07, 1.7, 0)), 1, 2, 5), -260))
    mesh('hill', vs, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], haze(hl, '#2a3a50', .4))
    cloud_sky('#0b1220', '#18263a', '#33455a', '#1a2434', '#3d4c60', .8, .42, 2.2, .3); return dict(ex=.35, glow=.22, clamp=5)

# ======================================================================== the Monsoon Cup final
def cup():
    a, b = '#1f5a20', '#2f7a2b'; base = mat('turf', '#17401a', .8, col2='#1d4c1e', nscale=4, bump=.4, bscale=40); base2 = mat('turf2', '#2e6426', .8, col2='#396f2c', nscale=4, bump=.4, bscale=40); 
    quad(-60, -.004, -80, 60, -.004, 24, base)
    for k in range(-8, 2): quad(-36, 0, k * 11, 36, 0, k * 11 + 5.5, base2)
    g1, g2 = leafmat('ga', '#1c4a18', '#2d6320'), leafmat('gb', '#3c7328', '#588c38'); grass(-16, 16, -30, 3, [g1, g2], .032, 3000, 1.0, lambda x, z: 1, .5, lambda x, z: int(((z / 11) % 1) < .5), .004)
    line(-34, 0, 34, 0, .12)
    for s_ in (-1, 1): line(s_ * 9.16, 0, s_ * 9.16, -5.5, .12); line(s_ * 20.16, 0, s_ * 20.16, -16.5, .12)
    line(-9.16, -5.5, 9.16, -5.5, .12); line(-20.16, -16.5, 20.16, -16.5, .12); arcline(0, -D, .08, 0, 6.283, .16); arcline(0, -D, 9.15, math.pi + .925, 2 * math.pi - .925, .12); line(-34, -52, 34, -52, .12); arcline(0, -52, 9.15, 0, 6.283, .12); goal_shadow()
    who = ['bablu', 'ghosh', 'dida', 'riju', 'montu', 'tina', 'tamang', 'pema', 'norbu', 'anvi', 'mishti', 'savio', 'zelia', 'dodo'][:4 if A.quick else 14]; P = crowd(who, ['up', 'clap', 'stand', 'one']); rows = 8 if A.quick else 17; rows2 = 5 if A.quick else 13; n1 = 60 if A.quick else 128
    def end(cx, cz, ry, n):
        stand(P, cx, cz, ry, rows, n, 1.3, .48, .82, .60, .95, '#23272e', '#1d4f9a', True, [g * 14.0 for g in range(-6, 7)]); c, s_ = math.cos(ry), math.sin(ry); d = rows * .82 + 1.5
        o = box(0, 0, 0, n * .6 + 4, 1.1, .3, mat('rib', '#0b1530', .3), bevel=0); o.location = V(cx - d * s_, 11.2, cz - d * c); o.rotation_euler = Euler((0, 0, ry)); q = mat('ribl', '#ffb21f', .4, emit=5)
        for k in range(int(n * .6 / 9)): u = (k - (int(n * .6 / 9) - 1) / 2) * 9; text(('MONSOON CUP', 'THE FINAL')[k % 2], cx + u * c - (d - .2) * s_, 11.2, cz - u * s_ - (d - .2) * c, .95, q if k % 2 == 0 else mat('ribw', '#7fd8ff', .4, emit=5), ry=ry, ext=.002)
        stand(P, cx - d * s_, cz - d * c, ry, rows2, n, 11.9, .62, .82, .60, .93, '#1b1e25', '#1d4f9a', True, [g * 14.0 for g in range(-6, 7)])
        d2 = d + rows2 * .82; m = mat('roofd', '#1a1f28', .6, .3); 
        o = box(0, 0, 0, n * .6 + 10, .5, d2 * .62, m, bevel=0); o.location = V(cx - (d2 * .75) * s_, 25.5, cz - (d2 * .75) * c); o.rotation_euler = Euler((.06, 0, ry)); lm = mat('rl', '#f2f7ff', .3, emit=90)
        for k in range(int(n * .6 / 2.2)):
            u = (k - (int(n * .6 / 2.2) - 1) / 2) * 2.2
            if k % 6 in (4, 5): continue
            o = box(0, 0, 0, 1.5, .55, .12, lm, bevel=0); o.location = V(cx + u * c - (d2 * .43) * s_, 25.0, cz - u * s_ - (d2 * .43) * c); o.rotation_euler = Euler((0, 0, ry))
    end(0, -112, 0, n1); end(-42, -48, math.pi / 2, n1 + 30); end(42, -48, -math.pi / 2, n1 + 30); end(0, 13.5, math.pi, n1)
    for g in P: [bpy.data.objects.remove(o) for o in g]
    led = ADS; e = 1.3; boards([led[i % 6] for i in range(9)], -106, w=7.4, h=1.0, e=e); boards([led[(i + 1) % 6] for i in range(15)], -52, ry=math.pi / 2, x0=-38.5, w=7.2, h=1.0, e=e); boards([led[(i + 2) % 6] for i in range(15)], -52, ry=-math.pi / 2, x0=38.5, w=7.2, h=1.0, e=e); boards([led[(i + 4) % 6] for i in range(9)], 9.6, ry=math.pi, w=7.4, h=1.0, e=e)
    dk = mat('scrf', '#0c0f14', .5); 
    for z, ry in ((-140, 0), (39, math.pi)): c = math.cos(ry); box(0, 26.5, z, 25, 10.5, .8, dk, ry=ry); box(0, 27, z + .45 * c, 24, 9.5, .05, mat('scr', '#123a6a', .3, emit=.5, col2='#7a1f2a', nscale=.12), bevel=0); text('MONSOON CUP', 0, 33.6, z + .55 * c, 3.6, mat('st1', '#ffd23f', .4, emit=2.6), ry=ry, ext=.01); text('THE FINAL', 0, 29.9, z + .55 * c, 3.6, mat('st2', '#ffffff', .4, emit=2.2), ry=ry, ext=.01)
    for x, z in ((-40, -90), (40, -90), (-40, 6), (40, 6)): spot(x, 27, z, (0, 0, -16), 190000, 66, '#f3f7ff', .5, 1.4)
    for x, z in ((-20, -118), (20, -118), (-20, 20), (20, 20)): spot(x, 26, z, (x, 6, -122 if z < 0 else 26), 13000, 120, '#dfe8ff', .8, 1)
    for s_ in (-1, 1):
        for z in (-85, -48, -10): spot(s_ * 33, 26, z, (s_ * 54, 8, z), 16000, 110, '#dfe8ff', .8, 1)
    # flares and flags in the crowd
    for x, z, c in ((-17, 21, '#ff4a2a'), (15, 24, '#ffb020'), (-30, -118, '#ff4a2a'), (26, -121, '#ffb020')): ball(x, 7.5, z, .22, mat('fl' + c, c, .5, emit=160), seg=10); point(x, 8.2, z, 2600, c, .4)
    fc = ['#ffc21f', '#17324d', '#e8412f', '#1f8a5b', '#f4f1e6']
    for k in range(46):
        far = k % 3; x = rnd(-32, 32); z, y = ((17 + (k % 5) * 1.6, 5.2 + (k % 5) * .95) if far == 0 else (-115 - (k % 5) * 1.6, 5.2 + (k % 5) * .95)) if far < 2 else (rnd(-90, 0), 6.0); 
        if far == 2: x = (-1 if k % 2 else 1) * 46.5
        w = 1.9; nx = 8; vs = []; ry = 0 if far < 2 else math.pi / 2; q = rnd(0, 6)
        for i in range(nx + 1): u = i / nx * w; d = .16 * math.sin(i * .9 + q); vs += [(x + u * math.cos(ry) + d * math.sin(ry), y, z + d * math.cos(ry) + u * math.sin(ry)), (x + u * math.cos(ry) + d * math.sin(ry), y + 1.2, z + d * math.cos(ry) + u * math.sin(ry))]
        o = mesh('flag', vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(nx)], mat('fg' + fc[k % 5], fc[k % 5], .8), True); cyl((x, y - 1.6, z), (x, y + 1.3, z), .025, dk, n=6)
    cloud_sky('#04060c', '#0a1120', '#1a2436', '#0a0f1a', '#1b2434', .6, .45, 2, .3); return dict(ex=.05, glow=.20, clamp=4)

# ---------- cameras: k = the keeper's eyes, f = behind the ball, facing the goal
EY = dict(k=((0, 1.5, .55), 0, -5), f=((0, 1.75, -D - 2.8), 180, -3))
def camera(v):
    p, yaw, pit = EY[v]; c = cam(); c.location = V(*p); c.rotation_euler = Euler((math.radians(90 + pit), 0, math.radians(yaw))); c.data.sensor_fit = 'HORIZONTAL'; c.data.angle = math.radians(HFOV); return c
def grid(name, v, out):
    """inverse distance and a 'this is a person in the crowd' flag, on a 321 x 201 grid: one tiny render where every surface glows with those two numbers"""
    s = bpy.context.scene; W, Hh = 321, 201; vl = bpy.context.view_layer; cy = s.cycles; hid = []; old = (cy.samples, cy.use_denoising, cy.pixel_filter_type, cy.filter_width, s.world, cy.sample_clamp_indirect, cy.sample_clamp_direct)
    for x in s.collection.objects:
        if x.type == 'MESH' and 'mist' in x and not x.hide_render: x.hide_render = True; hid.append(x)
        x.pass_index = 1 if x.name.startswith('crowd') else 0
    m = bpy.data.materials.new('grid'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; cd = N('ShaderNodeCameraData'); dv = N('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[0].default_value = 1; oi = N('ShaderNodeObjectInfo'); co = N('ShaderNodeCombineColor'); em = N('ShaderNodeEmission'); ou = N('ShaderNodeOutputMaterial'); L_ = nt.links.new
    L_(cd.outputs['View Z Depth'], dv.inputs[1]); L_(dv.outputs[0], co.inputs[0]); L_(oi.outputs['Object Index'], co.inputs[1]); L_(co.outputs[0], em.inputs[0]); L_(em.outputs[0], ou.inputs[0])
    s.world = bpy.data.worlds.new('dark'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; ex = s.view_settings.exposure; s.view_settings.exposure = 0; fe = cy.film_exposure; cy.film_exposure = 1
    vl.material_override = m; cy.samples = 1; cy.use_denoising = False; cy.pixel_filter_type = 'BOX'; cy.filter_width = .01; cy.sample_clamp_indirect = cy.sample_clamp_direct = 0; f = f'{tmp}/{name}_{v}_grid.exr'; render(f, W, Hh); a = pixels(f)[::-1]
    np.clip(a[..., 0], 1 / 4000, 1 / .3).astype('<f2').tofile(f'{out}/{name}-{v}.depth'); ((a[..., 1] > .5) * 255).astype(np.uint8).tofile(f'{out}/{name}-{v}.crowd')
    for x in hid: x.hide_render = False
    vl.material_override = None; cy.samples, cy.use_denoising, cy.pixel_filter_type, cy.filter_width, s.world, cy.sample_clamp_indirect, cy.sample_clamp_direct = old; s.view_settings.exposure = ex; cy.film_exposure = fe
reset(); o = dict(lane=lane, beach=beach, town=town, cup=cup)[A.place](); tmp = '/tmp/rsh'; os.makedirs(tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True)
print('built %.0fs' % (time.time() - L.T0), len(bpy.data.objects), flush=True)
w = 1100 if A.quick else A.w; setup(12 if A.quick else A.spp, o.get('ex', 0), clamp=o.get('clamp', 6)); views = ['k', 'f', 'env'] if A.view == 'all' else A.view.split(',')
for v in views:
    if v == 'env':
        c = cam(); c.data.type = 'PANO'
        try: c.data.panorama_type = 'EQUIRECTANGULAR'
        except Exception: c.data.cycles.panorama_type = 'EQUIRECTANGULAR'
        c.location = V(0, 1.2, -1.0); c.rotation_euler = Euler((math.pi / 2, 0, 0)); bpy.context.scene.cycles.samples = 48; render(f'{tmp}/{A.place}_e.exr', 512, 256); save(np.clip(pixels(f'{tmp}/{A.place}_e.exr'), 0, 60), f'{A.out}/{A.place}.hdr', 'HDR'); continue
    camera(v); ww = w if v == 'k' or A.quick else int(w * .85) // 16 * 16; render(f'{tmp}/{A.place}_{v}.exr', ww, int(ww / ASPECT)); a = pixels(f'{tmp}/{A.place}_{v}.exr'); save(glare(a, amt=o['glow']), f'{A.out}/{A.place}-{v}.webp', 'WEBP', 84)
    if not A.quick: grid(A.place, v, A.out)
print('done %.0fs' % (time.time() - L.T0), flush=True)
