"""The four places in Chai Rush, built and path-traced in Blender's Cycles (pip install bpy), then used as backdrops.
Each place is two pictures from the tea maker's own eyes: the street (without the stall) and the stall itself
(counter, stove, jars, canopy) cut out with an alpha channel, so the live customers can stand between them.
The counter's customer edge is near z = -0.15, customers stand at z = -0.5, the street runs towards -z. Helpers come from
../../smash-adda/tools/scene_lib.py; trees, scooters and the sky are the ones made for Safe Hands.

  python places.py chowk|station|ghat|mela --out ../img --people ../models [--view street,stall,env] [--quick]"""
import argparse, sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../../smash-adda/tools'); os.environ.setdefault('FONT', HERE + '/yatra.ttf')
from scene_lib import *
import scene_lib as L
from mathutils import noise as N
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='img'); ap.add_argument('--people', default='models'); ap.add_argument('--w', type=int, default=3072); ap.add_argument('--spp', type=int, default=24); ap.add_argument('--quick', action='store_true'); ap.add_argument('--view', default='street,stall,env'); A = ap.parse_args()
EYE = (0, 1.62, 1.15); PITCH = -12; HFOV = 116; ASPECT = 1.5; GW, GH = 321, 215
rnd = R.uniform

# ======================================================================== shared props
def leafmat(n, a, b): m = mat(n, a, .45, col2=b, nscale=.7, lo=.3, hi=.7, coat=.1); m.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .12; return m
def tree(h=6, r=3.4, seed=3, a='#1f4a1c', b='#4d7f2c', n=60):
    q = random.Random(seed); tr = mat('bark', '#4b3a2c', .95, col2='#6a5643', nscale=4, bump=.8, bscale=12); lf = leafmat('tl' + a, a, b)
    def f():
        cyl((0, 0, 0), (.1, h * .42, 0), .34, tr, .24)
        for k in range(7): an = k * .9; cyl((.1, h * .38, 0), (math.cos(an) * r * .6, h * q.uniform(.6, .85), math.sin(an) * r * .6), .15, tr, .05, n=8)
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
def scooter(c):
    b = mat('sc' + c, c, .25, coat=.8); k = mat('rub', '#121314', .7); ch = mat('chrome', '#c9ccd0', .15, 1); st = mat('seatb', '#1b1512', .5)
    def f():
        for z in (-.62, .62): cyl((-.05, .24, z), (.05, .24, z), .24, k); cyl((-.055, .24, z), (.055, .24, z), .12, ch)
        ball(0, .5, -.45, .3, b, sy=1.5, sx=.62); box(0, .27, .12, .34, .06, .75, b, bevel=.02); box(0, .3, .5, .42, .72, .05, b, rx=-.22, bevel=.02); box(0, .76, -.35, .26, .10, .72, st, bevel=.04); cyl((0, .3, .62), (0, 1.02, .42), .035, ch); cyl((-.32, 1.02, .40), (.32, 1.02, .40), .018, k); ball(0, .94, .50, .10, ch); ball(0, .5, .62, .17, b, sy=1.6, sx=.5)
    return f
def prism(prof, w, m, bevel=.03):
    """side profile [(z, y)] pulled out across x"""
    import bmesh
    n = len(prof); vs = [(-w / 2, y, z) for z, y in prof] + [(w / 2, y, z) for z, y in prof]; fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh('prism', vs, fs, m); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES')
    bm.to_mesh(o.data); bm.free(); return o
def auto(body='#1f7a3f', hood='#f2b91d'):
    """a three-wheeled auto-rickshaw, front towards +z"""
    b = mat('au' + body, body, .28, coat=.8); h = mat('ah' + hood, hood, .55, bump=.05, bscale=30); k = MATS.get('rub') or mat('rub', '#121314', .7); g = mat('wind', '#26343a', .06, coat=1); ch = MATS.get('chrome') or mat('chrome', '#c9ccd0', .15, 1); l = mat('lampy', '#fff0c8', .3, emit=2); st = MATS.get('seatb') or mat('seatb', '#1b1512', .5)
    def f():
        prism([(-1.25, .30), (.55, .30), (.80, .42), (1.02, .55), (1.02, .92), (.90, 1.02), (.60, 1.02), (.55, .46), (-.30, .46), (-.35, .85), (-1.25, .85)], 1.22, b); prism([(-1.28, .85), (-1.10, .85), (-1.06, 1.58), (.52, 1.60), (.60, 1.52), (.68, 1.58), (.55, 1.74), (-1.05, 1.74), (-1.24, 1.60)], 1.26, h)
        for s in (-1, 1): cyl((s * .58, 1.0, .92), (s * .57, 1.62, .60), .025, k); cyl((s * .60, .46, -.30), (s * .60, 1.62, -.32), .022, k); cyl((s * .52, .25, -.85), (s * .64, .25, -.85), .25, k); box(s * .69, 1.15, .82, .16, .12, .03, k, bevel=.01)
        mesh('ws', [(-.55, 1.02, .93), (.55, 1.02, .93), (.54, 1.60, .62), (-.54, 1.60, .62)], [(0, 1, 2, 3)], g); cyl((-.06, .22, .92), (.06, .22, .92), .22, k); ball(0, .46, .98, .24, b, sy=.55, sx=.7); cyl((0, .74, 1.0), (0, .74, 1.07), .10, ch); cyl((0, .74, 1.07), (0, .74, 1.08), .085, l)
        box(0, .55, -.70, 1.0, .16, .5, st, bevel=.04); box(0, .75, -.98, 1.0, .5, .12, st, bevel=.04); box(0, .60, 1.03, .42, .09, .012, mat('plate', '#f4d13a', .5), bevel=0); cyl((-.3, 1.0, .72), (.3, 1.0, .72), .018, k); box(0, 1.74, .30, .5, .06, .1, mat('plate2', '#f3ead2', .5))
    return f
DOWN = dict(armL=(0, 0, -.75), armR=(0, 0, .75))
POSE = dict(stand=dict(DOWN, foreL=(-.2, 0, 0), foreR=(-.2, 0, 0)), walk=dict(armL=(.35, 0, -.75), armR=(-.35, 0, .75), foreL=(-.3, 0, 0), foreR=(-.5, 0, 0), thighL=(-.35, 0, 0), thighR=(.3, 0, 0), shinR=(.4, 0, 0), shinL=(.1, 0, 0)), one=dict(armL=(0, 0, -.75), armR=(-.2, 0, -1.2), foreL=(-1.2, 0, 0), foreR=(0, 0, -.3)), hold=dict(armL=(0, 0, -.75), armR=(-.5, 0, .7), foreL=(-.2, 0, 0), foreR=(-1.5, 0, 0)))
FOLK = {}
def folk(n, pose, x, z, ry=0, y=0):
    k = (n, pose)
    if k not in FOLK:
        g = person(f'{A.people}/{n}.glb', 0, 0, 0, 0, POSE[pose]); bpy.context.view_layer.update()
        for o in bpy.context.selected_objects: o.select_set(False)
        for o in g: o.select_set(True)
        bpy.context.view_layer.objects.active = g[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = 'folk'; FOLK[k] = o; o['m0'] = 1; FOLK[k, 'm'] = o.matrix_world.copy(); c = o
    else: c = FOLK[k].copy(); bpy.context.scene.collection.objects.link(c)
    c.matrix_world = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(ry, 4, 'Z') @ FOLK[k, 'm']
def cloud_sky(top, mid, low, c1, c2, strength=1, cover=.5, scale=2.2, soft=.18):
    nt, r, bg = sky(top, mid, low, strength); Nn = nt.nodes.new; Lk = nt.links.new; tc = Nn('ShaderNodeTexCoord'); s = Nn('ShaderNodeSeparateXYZ'); Lk(tc.outputs['Generated'], s.inputs[0])
    a = Nn('ShaderNodeMath'); a.operation = 'ADD'; a.inputs[1].default_value = .16; Lk(s.outputs[2], a.inputs[0]); dx = Nn('ShaderNodeMath'); dx.operation = 'DIVIDE'; Lk(s.outputs[0], dx.inputs[0]); Lk(a.outputs[0], dx.inputs[1]); dy = Nn('ShaderNodeMath'); dy.operation = 'DIVIDE'; Lk(s.outputs[1], dy.inputs[0]); Lk(a.outputs[0], dy.inputs[1]); cb = Nn('ShaderNodeCombineXYZ'); Lk(dx.outputs[0], cb.inputs[0]); Lk(dy.outputs[0], cb.inputs[1])
    n = Nn('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale * .35; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .58; n.inputs['Distortion'].default_value = .4; Lk(cb.outputs[0], n.inputs['Vector']); m = Nn('ShaderNodeValToRGB'); m.color_ramp.elements[0].position = cover; m.color_ramp.elements[1].position = cover + soft; Lk(n.outputs[0], m.inputs[0])
    shade = Nn('ShaderNodeValToRGB'); shade.color_ramp.elements[0].position = cover; shade.color_ramp.elements[0].color = (*rgb(c1), 1); shade.color_ramp.elements[1].position = min(1, cover + soft * 2); shade.color_ramp.elements[1].color = (*rgb(c2), 1); Lk(n.outputs[0], shade.inputs[0]); mx = Nn('ShaderNodeMix'); mx.data_type = 'RGBA'; Lk(m.outputs[0], mx.inputs[0]); Lk(r.outputs[0], mx.inputs[6]); Lk(shade.outputs[0], mx.inputs[7]); Lk(mx.outputs[2], bg.inputs[0])
def bulbs(a, b, d, n, m, r=.035, w=None, glow=0, col='#ffc070'):
    P = sag(a, b, d, n); wire(P, .006, w or mat('wire', '#15171a', .6))
    for i, p in enumerate(P[1:-1]):
        ball(p[0], p[1] - r * 1.1, p[2], r, m[i % len(m)] if isinstance(m, list) else m, seg=10)
        if glow and i % 4 == 1: point(p[0], p[1] - .12, p[2], glow, col, .06)
def bunting(a, b, d, n, cols):
    P = sag(a, b, d, n * 2); wire(P, .005, mat('wire', '#15171a', .6))
    for i in range(n):
        p, q = P[i * 2], P[i * 2 + 1]; m = mat('bn' + cols[i % len(cols)], cols[i % len(cols)], .8); mesh('bn', [p, q, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - .26, (p[2] + q[2]) / 2 + rnd(-.05, .05))], [(0, 1, 2)], m)

# ======================================================================== an old town house with a shop below
SIGNS = iter([('SHREE SWEETS', '#a51c1c', '#ffe08a'), ('NEW BHARAT TAILORS', '#184b7a', '#fff3cf'), ('LAXMI BOOK DEPOT', '#e9b62a', '#7a1b12'), ('PRAKASH RADIO', '#0f6b52', '#fff3cf'), ('ROSE STUDIO', '#8c2a6a', '#ffe9f2'), ('GANESH CYCLE MART', '#1d5c8f', '#ffd95a'), ('ANAND MEDICAL', '#f4f0e4', '#b3201c'), ('MODERN HAIR SALON', '#c4481c', '#fff3cf'), ('JAI HIND GENERAL', '#2a6b2a', '#fff3cf'), ('KIRAN BANGLES', '#7a2a8c', '#ffe08a'), ('MAHESH PRINTERS', '#23324a', '#ffd95a'), ('AMBA SNACKS', '#b3201c', '#fff3cf')])
def facade(w, floors, wall, trim, shut, seed=0, lit=.2, depth=5):
    q = random.Random(seed); wl = mat('fw' + wall, wall, .9, col2=tuple(c * .70 for c in rgb(wall)), nscale=.7, bump=.3, bscale=8, lo=.40, hi=.78); tm = mat('ft' + trim, trim, .75, col2=tuple(c * .8 for c in rgb(trim)), nscale=2); sh = mat('fs' + shut, shut, .5, col2=tuple(c * .7 for c in rgb(shut)), nscale=3); wd = mat('fwood', '#4a2c17', .6, col2='#2f1a0d', nscale=3); dk = mat('glassd', '#1b2226', .08, coat=1); lt = mat('glassl', '#ffb765', .4, emit=1.2); iron = mat('iron', '#22282b', .4, .6)
    fh = 3.1; h = 3.3 + floors * fh; nx = max(2, round(w / 1.7)); xs = [-w / 2 + w * (i + .5) / nx for i in range(nx)]; sg = next(SIGNS, ('SHOP', '#184b7a', '#fff3cf'))
    def f():
        box(0, 3.0, -depth / 2, w, h - 3.0, depth, wl, bevel=0); box(0, 0, -depth / 2 - .8, w, 3.0, depth - 1.6, wl, bevel=0)
        for s in (-1, 1): box(s * (w / 2 - .14), 0, -.8, .28, 3.0, 1.62, tm, bevel=0)
        # the shop: a lit cave full of goods, counter, half-open shutter, painted board, awning
        inside = mat('shopin' + str(seed), q.choice(('#b98a52', '#7f9a8a', '#a87a62')), .9); box(0, 0, -1.62, w - .56, 3, .04, inside, bevel=0); box(0, 0, -.45, w * .8, .92, .5, wd); area(0, 2.85, -.6, (0, 0, -.9), w * .7, .3, 26 * (1 + lit * 2), '#ffdfae')
        for r_ in range(4):
            box(0, .9 + r_ * .5, -1.45, w - .7, .03, .3, wd, bevel=0); x = -w / 2 + .5
            while x < w / 2 - .5: ww = q.uniform(.10, .24); c = q.choice(('#c4311f', '#f0b429', '#1f7a5a', '#2456a6', '#f1e7cf', '#d35d8a', '#7a3a1c', '#e2762b')); box(x, .93 + r_ * .5, -1.42, ww * .85, q.uniform(.18, .38), .2, mat('gd' + c, c, .6), bevel=.008); x += ww
        for k in range(9): x = -w * .36 + k * w * .09; box(x, 1.9 + q.uniform(-.2, .1), -.2, w * .06, .6, .03, mat('pk' + str(k % 5), ('#d9342b', '#f2c230', '#2f8f5b', '#2f6fd6', '#e8742c')[k % 5], .3, coat=.6), bevel=.004)
        box(0, 2.95, .06, w * .94, .72, .10, mat('sb' + sg[1], sg[1], .5, coat=.3)); text(sg[0], 0, 3.31, .125, min(.44, w * .94 / len(sg[0]) * 1.45), mat('st' + sg[2], sg[2], .6))
        cols = (trim, shut); n = 14; ww = w / n
        for k in range(n): mesh('awn', [(-w / 2 + k * ww, 2.9, .10), (-w / 2 + (k + 1) * ww, 2.9, .10), (-w / 2 + (k + 1) * ww, 2.45, 1.25), (-w / 2 + k * ww, 2.45, 1.25), (-w / 2 + (k + 1) * ww, 2.28, 1.26), (-w / 2 + (k + .5) * ww, 2.22, 1.26), (-w / 2 + k * ww, 2.28, 1.26)], [(0, 1, 2, 3), (3, 2, 4, 5, 6)], mat('aw' + cols[k % 2], cols[k % 2], .85))
        for fl in range(floors):
            y = 3.75 + fl * fh; bal = q.random() < .65
            if fl: box(0, y - .52, .04, w + .06, .13, .16, tm, bevel=0)
            for i, x in enumerate(xs):
                ww, hh = .95, 1.55; on = q.random() < lit; m = lt if on else dk; box(x, y - .1, .0, ww + .26, hh + .24, .12, tm); box(x, y, .045, ww, hh, .05, m, bevel=0); box(x, y, .075, .05, hh, .03, wd); box(x, y + hh * .62, .075, ww, .05, .03, wd); cyl((x, y + hh + .12, 0), (x, y + hh + .12, .07), ww / 2 + .10, tm, n=24)
                op = q.uniform(.15, .8)
                for s in (-1, 1):
                    def leaf():
                        box(.22, 0, 0, .44, hh, .035, sh, bevel=.004)
                        for k in range(9): box(.22, .08 + k * hh / 9.4, .022, .34, .03, .016, wd if k % 9 == 8 else sh, rx=.5, bevel=0)
                    g = group(leaf); M_ = Matrix.Translation(V(x + s * (ww / 2 + .02), y, .08)) @ Matrix.Rotation(-op if s > 0 else math.pi + op, 4, 'Z')
                    for o in g: o.matrix_world = M_ @ o.matrix_world
                if q.random() < .4: c = q.choice(('#c4311f', '#f0b429', '#2456a6', '#f1e7cf', '#d35d8a')); box(x + .1, y - .35, .92 if bal else .2, .5, .75, .02, mat('cl' + c, c, .9), rz=q.uniform(-.04, .04), bevel=0)
            if bal:
                box(0, y - .5, .5, w * .96, .10, .9, wd); nb = int(w * .96 / .16)
                for k in range(nb + 1): cyl((-w * .48 + k * w * .96 / nb, y - .4, .92), (-w * .48 + k * w * .96 / nb, y + .42, .92), .018, wd, n=6)
                box(0, y + .42, .92, w * .97, .06, .08, wd)
                for x in [-w * .47 + k * w * .94 / nx for k in range(nx + 1)]: box(x, y - .4, .92, .09, 2.35, .09, wd); box(x, y - .78, .45, .08, .28, .8, wd, rx=.3)
                for k in range(3): xx = q.uniform(-w * .4, w * .4); lathe(xx, y - .4, .72, [(.08, 0), (.12, .2), (.11, .22), (0, .2)], mat('pot', '#a4502c', .8)); ball(xx, y, .72, .2, leafmat('potl', '#2f6a22', '#5f9434'), sy=.9, seg=8)
        box(0, h, -.1, w + .3, .16, .7, tm); box(0, h + .16, -.05, w, .5, .12, wl)
        for k in range(int(w / .5)): box(-w / 2 + .25 + k * .5, h + .66, -.05, .22, .14, .14, tm)
        cyl((w * .3, h, -2), (w * .3, h + 1.3, -2), .55, mat('tank', '#15181a', .5)); cyl((-w * .42, .3, .03), (-w * .42, h, .03), .04, iron, n=8)
    return f
def row(items):
    """items: (x, z, ry, w, floors, wall, trim, shut, seed)"""
    for x, z, ry, w, fl, a, b, c, s in items:
        g = group(facade(w, fl, a, b, c, s, LIT)); M_ = Matrix.Translation(V(x, 0, z)) @ Matrix.Rotation(ry, 4, 'Z')
        for o in g: o.matrix_world = M_ @ o.matrix_world
LIT = .15
def wires(xs, z, h=6.5):
    p = mat('pole', '#5a5f60', .7, .3); w = mat('wire', '#15171a', .6)
    for x in xs: cyl((x, 0, z), (x, h + .6, z), .10, p, .07); box(x, h, z, 1.3, .08, .08, p); box(x, h - .4, z, .9, .07, .07, p)
    for a, b in zip(xs, xs[1:]):
        for o, y in ((-.55, .1), (0, .1), (.55, .1), (-.35, -.32), (.35, -.32)): wire(sag((a + o, h + y, z), (b + o, h + y, z + rnd(-.1, .1)), .5), .011, w)
def parapet(z, x0, x1, m, h=.8):
    box((x0 + x1) / 2, 0, z, x1 - x0, h, .4, m, bevel=.03); n = int((x1 - x0) / 1.6)
    for k in range(n + 1): box(x0 + (x1 - x0) * k / n, 0, z, .46, h + .16, .5, m, bevel=.04)

# ======================================================================== Peru Chowk: an old crossing, eight in the morning
def chowk():
    global LIT; LIT = .08
    road = mat('road', '#5c5852', .85, col2='#413e3a', nscale=1.2, bump=.35, bscale=30, lo=.35, hi=.7); pv = mat('pave', '#a2917b', .85, col2='#7e705f', kind='brick', nscale=1.6, bump=.2, bscale=20)
    quad(-60, 0, -80, 60, 0, 6, road); box(0, 0, -1.2, 30, .02, 3.0, pv, bevel=0); box(-13, 0, -11.6, 19, .16, 2.6, pv); box(13, 0, -11.6, 19, .16, 2.6, pv)
    row([(-5.9, -12.4, 0, 5.2, 2, '#e8c79a', '#f4ead2', '#2f7a6a', 1), (-11.4, -12.4, 0, 5.6, 1, '#cf7f5a', '#f0dfc0', '#24506e', 2), (-17.4, -12.4, 0, 6.2, 2, '#9fb9a2', '#efe6cd', '#8a3a24', 3), (6.0, -12.4, 0, 5.4, 2, '#8fb4c4', '#f4ead2', '#a5402a', 4), (11.8, -12.4, 0, 5.8, 1, '#e3b04a', '#f7efd8', '#1f5a46', 5), (18, -12.4, 0, 6.2, 2, '#d99a8a', '#f4ead2', '#2f5a7a', 6),
         (-3.4, -18, math.pi / 2, 6, 2, '#d9a65f', '#f4ead2', '#7a3a24', 7), (-3.4, -24.4, math.pi / 2, 6, 1, '#b7c4a0', '#efe6cd', '#2f5a7a', 8), (-3.4, -31, math.pi / 2, 6.6, 2, '#cf8f6a', '#f4ead2', '#1f5a46', 9), (3.4, -18, -math.pi / 2, 6, 1, '#e2cfa0', '#f7efd8', '#24506e', 10), (3.4, -24.4, -math.pi / 2, 6, 2, '#b98a9a', '#f4ead2', '#5a2f24', 11), (3.4, -31, -math.pi / 2, 6.6, 1, '#9fb4b9', '#efe6cd', '#8a3a24', 12)])
    # the temple at the end of the lane
    tp = mat('temple', '#e9a45a', .7, col2='#d07c38', nscale=2); wt = mat('tw', '#f6ecd2', .7); box(0, 0, -44, 7, 5, 6, wt); lathe(0, 5, -44, [(3.1, 0), (3.15, .5), (2.9, .6), (2.95, 1.6), (2.6, 1.75), (2.62, 2.7), (2.2, 2.85), (2.2, 3.8), (1.7, 3.95), (1.68, 4.8), (1.15, 5.0), (1.1, 5.8), (.7, 6.0), (.9, 6.4), (0, 6.5)], tp, 16); [box(x, 0, -40.9, .5, 4.2, .5, wt) for x in (-2.8, -1.2, 1.2, 2.8)]; box(0, 4.2, -40.9, 6.6, .6, .8, tp); lathe(0, 11.4, -44, [(1.0, 0), (1.2, .6), (.6, 1.4), (.2, 1.8), (.25, 2.1), (0, 2.6)], mat('gold', '#d9a840', .3, .9))
    g = group(tree(7.5, 4.0, 5, '#285a22', '#6a9a38', 70)); copy(g, 9.4, 0, -8.0, 0, 1); copy(g, -21, 0, -9, 2, 1.1); [bpy.data.objects.remove(o) for o in g]; box(9.4, 0, -8.0, 3.0, .55, 3.0, mat('ota', '#c9b79a', .85, col2='#a5927a', nscale=2), bevel=.06)
    once(auto(), [(-4.6, 0, -7.4, .9), (-7.3, 0, -8.2, .7)]); once(auto('#15181a', '#f2b91d'), [(4.9, 0, -9.2, -.9), (1.3, 0, -19, .1)])
    once(scooter('#c4311f'), [(-9.8, 0, -9.2, 1.1), (2.9, 0, -6.4, -.6)]); once(scooter('#2f7a8c'), [(3.8, 0, -6.9, -.7), (-2.6, 0, -14, .3)])
    wires([-14, -3.2, 3.6, 15], -10.2); bunting((-3.3, 6.2, -13), (3.3, 6.0, -13), .8, 14, ['#e2762b', '#f7efd8', '#2f8f5b', '#f0b429', '#c4311f']); bunting((-3.3, 6.2, -19), (3.3, 6.0, -19), .8, 14, ['#c4311f', '#f0b429', '#f7efd8', '#e2762b'])
    # fruit cart (guavas, of course: Peru Chowk)
    wd = MATS['fwood']; box(-1.9, .75, -7.6, 1.9, .10, 1.0, wd); [cyl((-1.9 + s * .8, .38, -7.6 + t * .45), (-1.9 + s * .8, .38, -7.6 + t * .5), .38, wd, n=24) for s in (-1, 1) for t in (-1, 1)]; gv = mat('guava', '#a8c24a', .45, col2='#d9d46a', nscale=6); q = random.Random(2)
    for k in range(150): a, r_ = q.random() * 6.28, q.random() ** .5; ball(-1.9 + math.cos(a) * r_ * .8, .9 + (1 - r_) * .34, -7.6 + math.sin(a) * r_ * .42, .058, gv, seg=8)
    cyl((-2.7, .8, -8.0), (-2.7, 2.3, -8.0), .02, wd); [mesh('umb', [(-2.4, 2.75, -7.7), (-2.4 + math.cos(a) * 1.25, 2.25, -7.7 + math.sin(a) * 1.25), (-2.4 + math.cos(a + .7854) * 1.25, 2.25, -7.7 + math.sin(a + .7854) * 1.25)], [(0, 1, 2)], mat('um' + str(i % 2), ('#e2762b', '#f7efd8')[i % 2], .8)) for i, a in enumerate([k * .7854 for k in range(8)])]
    for n, p, x, z, r_ in (('bhola', 'stand', -2.9, -8.5, .5), ('meena', 'walk', .7, -8.6, 2.6), ('iyer', 'stand', 8.0, -7.2, -.6), ('kabir', 'stand', 2.3, -10.6, .8), ('zoya', 'hold', 1.7, -10.8, .3), ('salim', 'stand', -5.9, -6.9, .8), ('maushi', 'walk', -8.4, -10.7, 1.5), ('dev', 'walk', -.9, -15, 0), ('rhea', 'walk', 5.8, -10.9, -1.4), ('pawar', 'stand', -.6, -11.6, .4)): folk(n, p, x, z, r_)
    sun((.62, -.62, -.72), 6.2, '#ffd9a0', .012); cloud_sky('#5f9fd6', '#a9cfe6', '#f6e3c4', '#f3ead8', '#ffffff', 1.05, .52)
    return dict(ex=.25, glow=.06, top='#1f5f7a', stripe=('#d9432f', '#f7efd8'), lamp=.35)

# ======================================================================== Chandrapeth Junction, platform 1, the hour the lamps come on
def station():
    fl = mat('plat', '#8d8577', .32, col2='#6f685c', kind='brick', nscale=1.1, bump=.06, bscale=30, coat=.25); yl = mat('tact', '#d9a92a', .7); ir = mat('steelg', '#2f5a4c', .45, .3); cr = mat('crm', '#e9dcb8', .7); blk = mat('blk', '#16181a', .5)
    quad(-60, 0, -6.2, 60, 0, 6, fl); box(0, .001, -5.3, 120, .012, .42, yl, bevel=0); quad(-60, -1.1, -60, 60, -1.1, -6.2, mat('ballast', '#4f4a44', .95, col2='#35322e', nscale=9, bump=.8, bscale=20)); quad(-60, -1.1, -6.2, 60, 0, -6.2, mat('pledge', '#6b6458', .9))
    # the train
    blue = mat('coach', '#1c4a86', .35, col2='#173d70', nscale=.6, coat=.4); st = mat('coachs', '#e9e2cf', .4, coat=.4); win = mat('cwin', '#ffcf86', .4, emit=3.2); dk = mat('under', '#1a1b1c', .8); bar = mat('bar', '#8a9096', .4, .8); z0 = -6.75
    for c in range(-2, 3):
        cx = c * 17.6 + 3.2; prof = [(z0, .1), (z0, 2.7), (z0 - .25, 3.05), (z0 - 1.0, 3.35), (z0 - 1.9, 3.35), (z0 - 2.65, 3.05), (z0 - 2.9, 2.7), (z0 - 2.9, .1)]; o = prism(prof, 17.1, blue, .04); o.location = V(cx, 0, 0); box(cx, 2.42, z0 + .012, 17.1, .20, .03, st, bevel=0); box(cx, .62, z0 + .012, 17.1, .12, .03, st, bevel=0); box(cx, -.9, z0 - 1.4, 15, .9, 2.2, dk); cyl((cx + 8.5, 1.6, z0 - 1.4), (cx + 9.1, 1.6, z0 - 1.4), 1.0, dk)
        for k in range(11):
            x = cx - 6.6 + k * 1.32
            box(x, 1.18, z0 + .02, .98, .92, .05, st); box(x, 1.24, z0 + .045, .86, .80, .03, win, bevel=0)
            for b in range(5): cyl((x - .42, 1.34 + b * .15, z0 + .075), (x + .42, 1.34 + b * .15, z0 + .075), .010, bar, n=6)
            if k % 3 == 1: ball(x + rnd(-.15, .15), 1.62, z0 + .055, .12, mat('head', '#6b3f28', .7), seg=12, sz=.4); box(x, 1.22, z0 + .05, .42, .28, .02, mat('bd' + str(k % 2), ('#a33a2a', '#d9a640')[k % 2], .8))
        for s in (-1, 1): box(cx + s * 7.9, .1, z0 + .02, .95, 2.25, .05, mat('door', '#143a6b', .4)); box(cx + s * 7.9, .1, z0 + .04, .75, 2.1, .03, win if s > 0 else dk, bevel=0); cyl((cx + s * 8.45, .5, z0 + .09), (cx + s * 8.45, 2.0, z0 + .09), .02, bar)
        text('CHANDRAPETH EXPRESS', cx, 2.52, z0 + .045, .17, mat('ctx', '#8f1f17', .6))
    # roof, columns, lamps
    tin = mat('tin', '#7e8a86', .5, .4, col2='#5d6764', nscale=2)
    for x in range(-33, 34, 6):
        cx = x + 1.6; cyl((cx, 0, -4.2), (cx, 4.4, -4.2), .11, ir); lathe(cx, 0, -4.2, [(.24, 0), (.24, .3), (.15, .5), (.12, .9)], cr); [wire([(cx + s * (1.5 * t / 8), 3.3 + 1.05 * math.sin(t / 8 * math.pi / 2), -4.2) for t in range(9)], .035, ir) for s in (-1, 1)]
        cyl((cx, 4.4, -6.1), (cx, 4.75, 2), .06, ir); [cyl((cx, 4.4 + .045 * (k + 6) / 1, -6 + k), (cx, 4.45, -5 + k), .025, ir, n=6) for k in range(7)]
    box(0, 4.6, -2.1, 70, .06, 8.2, tin, rx=.035, bevel=0); box(0, 4.35, -4.2, 70, .14, .14, ir)
    for k in range(47): mesh('val', [(-34 + k * 1.45, 4.42, -6.2), (-32.55 + k * 1.45, 4.42, -6.2), (-32.55 + k * 1.45, 4.12, -6.2), (-33.27 + k * 1.45, 3.92, -6.2), (-34 + k * 1.45, 4.12, -6.2)], [(0, 1, 2, 3, 4)], cr)
    tube = mat('tube', '#eef4ff', .3, emit=16)
    for x in range(-26, 27, 4): cyl((x - .6, 4.12, -3.0), (x + .6, 4.12, -3.0), .022, tube, n=10); box(x, 4.15, -3.0, 1.3, .06, .10, cr); area(x, 4.08, -3.0, (x, 0, -3.0), 1.2, .1, 38, '#e4eeff')
    # name board, clock, indicator
    yb = mat('nameb', '#f2c12e', .5); box(-3.6, 2.45, -4.0, 3.1, .85, .08, yb); box(-3.6, 2.42, -4.03, 3.2, .91, .05, blk); text('CHANDRAPETH JN', -3.6, 2.98, -3.95, .34, blk); text('PLATFORM 1', -3.6, 2.63, -3.95, .17, blk); [cyl((-3.6 + s * 1.4, 3.3, -4), (-3.6 + s * 1.4, 4.4, -4), .02, blk) for s in (-1, 1)]
    cyl((2.6, 3.35, -3.92), (2.6, 3.35, -4.12), .40, ir, n=40); face = mat('face', '#fdf6e0', .4, emit=.9); cyl((2.6, 3.35, -3.90), (2.6, 3.35, -3.915), .35, face, n=40); [cyl((2.6 + math.sin(a) * .29, 3.35 + math.cos(a) * .29, -3.895), (2.6 + math.sin(a) * .33, 3.35 + math.cos(a) * .33, -3.895), .010, blk, n=5) for a in [k * math.pi / 6 for k in range(12)]]; cyl((2.6, 3.35, -3.89), (2.6 + .13, 3.35 + .15, -3.89), .014, blk, n=6); cyl((2.6, 3.35, -3.89), (2.6 - .27, 3.35 + .04, -3.89), .010, blk, n=6); cyl((2.6, 3.75, -4.02), (2.6, 4.4, -4.02), .03, ir)
    led = mat('led', '#ff7a1c', .5, emit=5); box(6.9, 2.5, -4.05, 2.9, .75, .14, blk); text('12127  CITY EXP   18:40   PF 1', 6.9, 3.05, -3.97, .17, led); text('ON TIME     HAPPY JOURNEY', 6.9, 2.75, -3.97, .15, led); [cyl((6.9 + s * 1.2, 3.25, -4.05), (6.9 + s * 1.2, 4.4, -4.05), .02, blk) for s in (-1, 1)]
    # benches, trunks, a porter's trolley
    wd = mat('benchw', '#7a4a24', .55, col2='#5a3417', nscale=3)
    for bx in (-6.4, 5.2): [box(bx, .44 + k * .0, -3.55 - k * .11, 1.9, .035, .09, wd) for k in range(4)]; [box(bx, .62 + k * .13, -3.98, 1.9, .09, .03, wd) for k in range(3)]; [box(bx + s * .8, 0, -3.75, .06, .46, .45, ir) for s in (-1, 1)]
    def trunk(x, z, w, h, d, c, y=0, ry=0): box(x, y, z, w, h, d, mat('tk' + c, c, .5, coat=.2), ry, bevel=.03); [box(x + s * w * .3 * math.cos(ry), y - .002, z - s * w * .3 * math.sin(ry), .05, h + .006, d + .012, mat('strap', '#3a2417', .6), ry, bevel=0) for s in (-1, 1)]
    trunk(-1.8, -4.4, .8, .34, .45, '#a8301f'); trunk(-1.75, -4.42, .7, .28, .42, '#2f6a5a', .34, .1); trunk(-1.0, -4.5, .5, .62, .28, '#3a4f86', 0, -.2); trunk(3.7, -4.6, .75, .3, .45, '#7a5a2a'); trunk(3.7, -4.6, .62, .26, .4, '#b8892a', .3, .15); ball(4.3, .24, -4.4, .26, mat('bag', '#c9b48a', .95), sy=.9)
    for n, p, x, z, r_ in (('bhola', 'stand', -2.4, -4.2, .5), ('iyer', 'stand', -5.4, -3.2, .4), ('meena', 'walk', 1.2, -4.7, 1.6), ('kabir', 'walk', 4.7, -5.0, -1.4), ('zoya', 'stand', 5.9, -4.6, -.7), ('maushi', 'stand', 3.1, -4.5, -.5), ('pawar', 'stand', 8.4, -4.4, -.9), ('dev', 'walk', -8.2, -4.9, 1.5), ('salim', 'walk', -11, -4.6, 1.6), ('rhea', 'hold', .4, -5.0, .3), ('meena', 'stand', 11.5, -4.8, -1), ('kabir', 'stand', -4.4, -5.0, .2)): folk(n, p, x, z, r_)
    sun((-.8, -.16, .55), 2.2, '#ff9a58', .03); cloud_sky('#3b4f86', '#c98a86', '#ffb870', '#f59a72', '#ffcf9a', .62, .47)
    return dict(ex=.35, glow=.09, top='#7a1f2b', stripe=('#f0b429', '#7a1f2b'), lamp=1.0)

# ======================================================================== Tiger Ghat: a wet hill road above the clouds
def ghat():
    wet = mat('wetroad', '#33363a', .16, col2='#4a4d50', nscale=.7, bump=.10, bscale=22, lo=.38, hi=.62, coat=.5); pv = mat('stonef', '#6f6c64', .5, col2='#55534d', kind='brick', nscale=1.3, bump=.3, bscale=18, coat=.2); ston = mat('stone', '#8b877c', .8, col2='#5f6a52', nscale=2.4, bump=.6, bscale=10, lo=.35, hi=.7)
    quad(-40, 0, -7.2, 40, 0, 6, wet); box(0, 0, -1.2, 30, .02, 3, pv, bevel=0); box(0, .004, -4.0, 40, .004, .10, mat('lane', '#d9c86a', .6), bevel=0); parapet(-6.9, -26, 26, ston); wb = mat('wbk', '#e9e6da', .7); [box(x, .0, -6.9, .8, .82, .43, wb, bevel=.03) for x in range(-24, 25, 4)]
    def hills(z, base, amp, col, col2, hz, amt, seed, sx=.02, w=260, y0=-60):
        n = 150; dz = 26; mm = haze(mat('hl%d' % seed, col, .95, col2=col2, nscale=.09, bump=1, bscale=.8, lo=.35, hi=.65), hz, amt); vs = []; m_ = 26
        for j in range(m_):
            for i in range(n):
                x = (i / (n - 1) - .5) * w; t = j / (m_ - 1); top = base + amp * (N.noise(Vector((x * sx, seed, 0))) + .5 * N.noise(Vector((x * sx * 2.6, seed + 5, 0))) + .22 * N.noise(Vector((x * sx * 7, seed + 9, 0)))); y = y0 + (top - y0) * t ** .75; vs.append((x, y + 1.6 * N.noise(Vector((x * .16, y * .16, seed))) * (1 - t * .5), z + dz * (1 - t) + 5 * N.noise(Vector((x * .07, y * .05, seed + 3)))))
        mesh('hill', vs, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(m_ - 1) for i in range(n - 1)], mm, True); return vs, n, m_
    A_ = '#c9d6d4'
    fall = mat('fall', '#eef5f4', .5, emit=.75); A2 = '#bcd0d6'
    H = [hills(-62, 3, 20, '#2c6a22', '#5a9434', A2, .06, 1, .026), hills(-105, 13, 30, '#2f6f30', '#4f8a3c', A2, .24, 2, .020, 380), hills(-170, 34, 44, '#35703f', '#4f8a5a', A2, .48, 3, .014, 560), hills(-280, 66, 70, '#4a7a68', '#5f8f80', A2, .72, 4, .010, 900)]
    for z, y0, y1, w, amt in ((-46, -16, 1, 200, .5), (-86, -12, 9, 300, .5), (-140, -8, 24, 460, .55), (-230, 0, 48, 800, .6)): mist(z, y0, y1, w, '#dfe8e6', amt)
    # waterfalls run down the hill's own skin
    for h, x, w in ((0, -21, .35), (1, 30, .5), (1, -38, .6), (2, 14, .9), (2, -52, .9)):
        vs0, n, m_ = H[h]; i = min(range(n), key=lambda k: abs(vs0[(m_ - 1) * n + k][0] - x)); col = [vs0[j * n + i] for j in range(m_ - 2, 3, -1)]; vs = []
        for k, p in enumerate(col): ww = w * (.45 + .5 * k / len(col)) * (1 + .25 * math.sin(k * 1.7)); vs += [(p[0] - ww, p[1] + .2, p[2] + 1.6), (p[0] + ww, p[1] + .2, p[2] + 1.6)]
        mesh('fall', vs, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(col) - 1)], fall)
    g = group(tree(8, 3.6, 8, '#1d4a20', '#4a8030', 60)); [copy(g, x, y, z, r_, s) for x, y, z, r_, s in ((-10.5, -1.5, -9.2, 0, 1), (-15, -2, -8.6, 2, 1.15), (12.5, -2.5, -9.6, 1, 1.05), (17, -2, -8.8, 3, 1.2), (-6.8, -6.5, -11, 4, 1.0), (8.6, -7.2, -11.5, 5, 1.0), (-22, 0, -5, 1, 1.3), (24, 0, -5, 2, 1.3))]; [bpy.data.objects.remove(o) for o in g]
    gr = leafmat('fern', '#2f6a22', '#6aa03a'); q = random.Random(4)
    for k in range(90):
        x = q.uniform(-14, 14); vs, fs = [], []
        for b in range(9): a = q.random() * 6.28; ln = q.uniform(.2, .5); i = len(vs); c_, s_ = math.cos(a), math.sin(a); vs += [(x - s_ * .02, 0, -6.55 + c_ * .02), (x + s_ * .02, 0, -6.55 - c_ * .02), (x + c_ * ln * .5 + s_ * .03, ln * .8, -6.55 + s_ * ln * .4), (x + c_ * ln, ln * .7, -6.55 + s_ * ln * .6)]; fs.append((i, i + 1, i + 2, i + 3))
        mesh('fern', vs, fs, gr)
    gb = mat('gsign', '#1f5f3a', .5, coat=.3); wt = mat('wts', '#f4f1e4', .6); box(4.9, 1.45, -6.2, 2.7, 1.15, .06, gb); [cyl((4.9 + s * 1.1, 0, -6.24), (4.9 + s * 1.1, 2.6, -6.24), .04, mat('pst', '#9aa0a2', .4, .7)) for s in (-1, 1)]; text('TIGER GHAT', 4.9, 2.26, -6.16, .40, wt); text('VIEW POINT  3200 FT', 4.9, 1.9, -6.16, .19, wt); text('HOT CHAI  >>>', 4.9, 1.63, -6.16, .19, mat('ys', '#ffd84a', .6))
    once(scooter('#b3201c'), [(-3.6, 0, -5.6, 1.0), (-4.7, 0, -5.7, .9)]); once(scooter('#23324a'), [(-5.8, 0, -5.6, 1.0)])
    # a parked jeep with its lamps on
    jb = mat('jeep', '#5c6a3a', .3, coat=.6); k_ = mat('rub', '#121314', .7); lm = mat('hl', '#fff1c4', .3, emit=14)
    def jeep():
        prism([(-1.7, .45), (1.55, .45), (1.6, 1.0), (.55, 1.08), (.45, 1.05), (-1.7, 1.05)], 1.6, jb); prism([(-1.7, 1.05), (-1.65, 1.95), (.10, 1.95), (.50, 1.08), (.40, 1.08), (.05, 1.86), (-1.55, 1.86), (-1.6, 1.05)], 1.55, mat('jh', '#c2b48a', .9), .01); mesh('jw', [(-.7, 1.1, .5), (.7, 1.1, .5), (.68, 1.85, .10), (-.68, 1.85, .10)], [(0, 1, 2, 3)], mat('wind', '#26343a', .06, coat=1)); [cyl((s * .62, .38, z), (s * .86, .38, z), .38, k_) for s in (-1, 1) for z in (-1.1, 1.05)]; [cyl((s * .55, .80, 1.58), (s * .55, .80, 1.62), .12, lm) for s in (-1, 1)]; [box(k * .11, .62, 1.6, .04, .34, .02, k_, bevel=0) for k in range(-3, 4)]; box(0, .42, 1.68, 1.7, .14, .12, k_)
    once(jeep, [(8.6, 0, -4.9, -.75)]); spot(7.6, .8, -3.8, (3.5, .2, -.6), 160, 50, '#ffedc0')
    def umb(c):
        def f():
            cyl((0, 1.0, 0), (0, 2.15, 0), .012, k_); 
            for i in range(8):
                a, b = i * .7854, (i + 1) * .7854; e = [(math.cos(t) * .58, 1.92, math.sin(t) * .58) for t in (a, b)]; md = [(math.cos(t) * .34, 2.10, math.sin(t) * .34) for t in (a, b)]; mesh('u', [(0, 2.17, 0), *md, *e], [(0, 1, 2), (1, 3, 4, 2)], mat('u' + c, c, .5))
        return f
    for n, p, x, z, r_, c in (('zoya', 'hold', 1.7, -5.9, 2.9, '#e2482f'), ('kabir', 'hold', 2.5, -5.8, 3.3, '#f0b429'), ('meena', 'hold', -1.9, -5.9, .4, '#2f7a8c'), ('dev', 'stand', -4.2, -4.8, .8, None), ('rhea', 'hold', -9.2, -5.6, 2.5, '#d35d8a'), ('salim', 'stand', 7.0, -4.2, -.6, None)):
        folk(n, p, x, z, r_)
        if c: once(umb(c), [(x + .16 * math.cos(r_), 0, z + .2, 0)])
    sun((.5, -.7, -.45), 2.0, '#ffeccc', .25); cloud_sky('#6d8ba0', '#a9c1cb', '#e3e6d8', '#c9d6da', '#f6f4ec', 1.0, .42, 2.6, .3)
    return dict(ex=.2, glow=.05, top='#1f5a46', stripe=('#2f7a5a', '#f7efd8'), lamp=.9)

# ======================================================================== the Chai Mela: a riverside fair at night
def mela():
    gr = mat('dirt', '#5a4634', .75, col2='#3e3024', nscale=1.4, bump=.4, bscale=16, lo=.35, hi=.7); quad(-80, 0, -120, 80, 0, 6, gr); q = random.Random(9)
    W = mat('bw', '#ffd08a', .4, emit=28); cs = ['#ff5a3c', '#ffc23d', '#3fd9a0', '#4aa8ff', '#ff6fb5']; C = [mat('bc' + c, c, .4, emit=16) for c in cs]
    def tent(w, d, a, b, sign, sb, sc, seed):
        ma, mb = mat('tn' + a, a, .85), mat('tn' + b, b, .85); wd = mat('fwood', '#4a2c17', .6)
        def f():
            n = 12; hh = 2.5
            for k in range(n):
                m = (ma, mb)[k % 2]; x0, x1 = -w / 2 + k * w / n, -w / 2 + (k + 1) * w / n; mesh('t', [(x0, hh, .5), (x1, hh, .5), (x1, hh + 1.15, -d / 2), (x0, hh + 1.15, -d / 2)], [(0, 1, 2, 3)], m); mesh('t', [(x0, hh, -d), (x1, hh, -d), (x1, hh + 1.15, -d / 2), (x0, hh + 1.15, -d / 2)], [(0, 1, 2, 3)], m); mesh('v', [(x0, hh, .5), (x1, hh, .5), (x1, hh - .22, .52), ((x0 + x1) / 2, hh - .36, .52), (x0, hh - .22, .52)], [(0, 1, 2, 3, 4)], m); mesh('bk', [(x0, 0, -d), (x1, 0, -d), (x1, hh, -d), (x0, hh, -d)], [(0, 1, 2, 3)], m)
            for s in (-1, 1): cyl((s * w / 2, 0, .45), (s * w / 2, hh, .45), .05, wd); mesh('sd', [(s * w / 2, 0, 0), (s * w / 2, 0, -d), (s * w / 2, hh, -d), (s * w / 2, hh, 0)], [(0, 1, 2, 3)], ma)
            box(0, 0, 0, w * .94, .95, .5, mat('ctr' + sb, sb, .6)); box(0, hh + .1, .56, w * .8, .5, .07, mat('sb' + sb, sb, .5)); text(sign, 0, hh + .35, .61, min(.36, w * .8 / len(sign) * 1.5), mat('se' + sc, sc, .5, emit=2.4))
            for k in range(int(w * 5)): c = q.choice(('#c4311f', '#f0b429', '#1f7a5a', '#2456a6', '#f1e7cf', '#d35d8a', '#e2762b')); x = q.uniform(-w * .43, w * .43); (ball(x, 1.05, q.uniform(-.15, .15), .09, mat('gd' + c, c, .5), seg=10) if q.random() < .6 else box(x, .95, q.uniform(-.15, .15), .16, q.uniform(.12, .3), .14, mat('gd' + c, c, .5)))
            for k in range(3): x = (k - 1) * w * .3; ball(x, 2.25, -.1, .075, W, seg=12); point(x, 2.1, -.1, 38, '#ffc27a', .07)
            bulbs((-w / 2, hh + .02, .56), (w / 2, hh + .02, .56), .0, int(w * 4), C, .03)
        return f
    T = [(-6.3, -8.2, .55, 4.2, '#c4311f', '#f7efd8', 'JALEBI HOUSE', '#7a1b12', '#ffd95a'), (6.4, -8.6, -.55, 4.4, '#1f7a8c', '#f7efd8', 'BANGLE BAZAAR', '#173a5a', '#ffe08a'), (-5.2, -14, .9, 4.2, '#e2a12b', '#8c2a6a', 'RING TOSS', '#4c2468', '#ffe08a'), (5.3, -14.4, -.9, 4.2, '#2f8f5b', '#f7efd8', 'KULFI', '#1f5a46', '#fff3cf'), (-5.4, -20, 1.0, 4.4, '#2f5fd6', '#f7efd8', 'TOYS', '#173a7a', '#ffe08a'), (5.4, -20.5, -1.0, 4.4, '#c4311f', '#f0b429', 'CHAAT', '#7a1b12', '#ffe08a'), (-11.4, -9.5, .5, 4.6, '#7a3bd1', '#f7efd8', 'MAGIC SHOW', '#3a1a6a', '#ffe08a'), (11.6, -10, -.5, 4.6, '#d35d8a', '#f7efd8', 'PHOTO STALL', '#8c2a5a', '#fff3cf')]
    for i, (x, z, ry, w, a, b, s, sb, sc) in enumerate(T):
        g = group(tent(w, 2.6, a, b, s, sb, sc, i)); M_ = Matrix.Translation(V(x, 0, z)) @ Matrix.Rotation(ry, 4, 'Z')
        for o in g: o.matrix_world = M_ @ o.matrix_world
    # the wheel
    cx, cy, cz, r_ = 6.5, 10.6, -36, 9.2; ir = mat('whl', '#d9dde2', .4, .5); 
    for s in (-1, 1):
        ring = [(cx + math.cos(a) * r_, cy + math.sin(a) * r_, cz + s * .8) for a in [k * math.pi / 32 for k in range(65)]]; wire(ring, .09, ir); wire([(cx + (p[0] - cx) * .6, cy + (p[1] - cy) * .6, p[2]) for p in ring], .06, ir); [cyl((cx, cy, cz + s * 1.6), (cx + t * 4.6, 0, cz + s * 2.4), .20, ir) for t in (-1, 1)]
        for k in range(64): a = k * math.pi / 32; ball(cx + math.cos(a) * r_, cy + math.sin(a) * r_, cz + s * .8 + .12, .15, C[k // 4 % 5], seg=8); 
        for k in range(16):
            a = k * math.pi / 8; cyl((cx, cy, cz + s * .8), (cx + math.cos(a) * r_, cy + math.sin(a) * r_, cz + s * .8), .05, ir, n=6); 
            if s > 0: [ball(cx + math.cos(a) * r_ * t, cy + math.sin(a) * r_ * t, cz + .95, .10, W, seg=8) for t in (.2, .35, .5, .65, .8, .92)]
    for k in range(16): a = k * math.pi / 8 + .1; x, y = cx + math.cos(a) * r_, cy + math.sin(a) * r_; c = cs[k % 5]; box(x, y - 1.3, cz, 1.1, .7, 1.1, mat('gon' + c, c, .5, emit=.35), bevel=.08); lathe(x, y - .35, cz, [(.75, 0), (.4, .25), (0, .38)], mat('gon' + c, c, .5)); [cyl((x + s * .5, y - .7, cz), (x + s * .5, y - .3, cz), .03, ir, n=5) for s in (-1, 1)]
    point(cx, cy, cz + 5, 2400, '#ffb890', 1)
    # the gate of the fair
    gt = mat('gate', '#8f1f3a', .6); gd = mat('gold', '#d9a840', .3, .9)
    for s in (-1, 1): box(s * 3.3, 0, -11.2, .5, 4.4, .5, gt, bevel=.04); lathe(s * 3.3, 4.4, -11.2, [(.42, 0), (.5, .25), (.2, .6), (0, .9)], gd); bulbs((s * 3.3 - .27, .3, -10.92), (s * 3.3 - .27, 4.3, -10.92), 0, 22, W, .03); bulbs((s * 3.3 + .27, .3, -10.92), (s * 3.3 + .27, 4.3, -10.92), 0, 22, W, .03)
    arch = [(-3.3 + 6.6 * t / 24, 4.1 + 1.1 * math.sin(math.pi * t / 24), -11.2) for t in range(25)]; wire(arch, .10, gt); wire([(p[0], p[1] + .9, p[2]) for p in arch], .08, gt); [ball(p[0], p[1] + .9, p[2] + .1, .05, W, seg=8) for p in arch]; [ball(p[0], p[1], p[2] + .12, .05, C[i % 5], seg=8) for i, p in enumerate(arch)]; box(0, 4.75, -11.2, 5.0, .95, .10, gt); text('CHAI MELA', 0, 5.23, -11.12, .82, mat('gs', '#ffd98a', .5, emit=2.2))
    for z, d in ((-3.4, .7), (-5.6, .9), (-8.4, 1.0), (-16, 1.0), (-21, 1.0), (-27, 1.2)): bulbs((-9, 5.6, z), (9, 5.4, z - 1.6), d, 46, W, .042, glow=32)
    for x in (-9, 9):
        for z in (-3.4, -8.4, -16, -21, -27): cyl((x, 0, z - (1.6 if x > 0 else 0)), (x, 5.7, z - (1.6 if x > 0 else 0)), .06, mat('fwood', '#4a2c17', .6))
    # QuikCup's machine: the other side of the story
    tq = mat('qc', '#0fc7c7', .4, emit=7); dkm = mat('qd', '#10181c', .25, .3, coat=.6); box(-2.5, 0, -7.6, 1.5, 2.3, .8, dkm, ry=.35, bevel=.04); g = group(lambda: (box(0, 1.35, .42, 1.15, .7, .02, mat('qs', '#7fe9f2', .3, emit=1.1)), text('QuikCup', 0, 1.7, .45, .30, dkm), box(0, .62, .42, .7, .42, .02, mat('qh', '#062a30', .4)), box(0, 2.08, .42, 1.3, .05, .03, tq), box(0, .3, .42, 1.3, .05, .03, tq), text('TEA IN 4 SECONDS', 0, 1.2, .43, .10, tq))); M_ = Matrix.Translation(V(-2.5, 0, -7.6)) @ Matrix.Rotation(.35, 4, 'Z'); [setattr(o, 'matrix_world', M_ @ o.matrix_world) for o in g]; point(-2.2, 1.4, -6.7, 30, '#5ff0ff', .2)
    names = ['salim', 'iyer', 'zoya', 'kabir', 'bhola', 'rhea', 'meena', 'dev', 'maushi', 'pawar']; ps = ['stand', 'walk', 'hold']
    for k in range(34):
        z = q.uniform(-26, -7.2); x = q.uniform(-4.2, 4.2) * (1 if z < -11 else 1.1)
        if abs(x + 2.5) < 1.1 and z > -9: x += 2.6
        folk(names[k % 10], ps[k % 3], x, z, q.uniform(0, 6.28))
    folk('sethi', 'stand', -3.75, -7.3, .5)
    lan = [mat('lan' + c, c, .5, emit=5) for c in ('#ff8a3c', '#ffd25a', '#ff5a6e')]
    for k in range(16): x = q.uniform(-34, 34); y = q.uniform(10, 26); z = q.uniform(-70, -40); lathe(x, y, z, [(.35, 0), (.55, .5), (.45, 1.1), (0, 1.3)], lan[k % 3], 12)
    sky('#070a1f', '#1a1a48', '#6a3a5c', .55)
    return dict(ex=.35, glow=.10, top='#8f1f3a', stripe=('#f0b429', '#8f1f3a'), lamp=1.3)

# ======================================================================== the stall, seen from behind the counter
def stall(o):
    TOPY = .92; wd = mat('cw', '#6b3f20', .42, col2='#8a5630', kind='wave', nscale=1.7, stretch=(.12, 1, 1), lo=.1, hi=.9, coat=.25, bump=.12, bscale=60); st = mat('zinc', '#c9c4bb', .34, 1, col2='#9c968c', nscale=5, bump=.05, bscale=90, lo=.3, hi=.75); al = mat('alum', '#cfd2d3', .24, 1, bump=.04, bscale=70); pa = mat('ptop', o['top'], .45, coat=.35, col2=tuple(c * .7 for c in rgb(o['top'])), nscale=3); br = mat('brass', '#d9a441', .22, 1); dk = mat('dkm', '#1a1917', .6)
    # counter: a sheet of zinc on planks, painted edge
    box(0, TOPY - .06, .24, 4.4, .055, .86, wd, bevel=.008); box(0, TOPY - .006, .25, 4.2, .008, .74, st, bevel=.003); box(0, TOPY - .10, -.205, 4.4, .125, .03, pa, bevel=.006); box(0, 0, -.12, 4.4, .82, .04, pa, bevel=0)
    for x in [k * .16 for k in range(-13, 14)]: ball(x, TOPY + .001, -.10, .006, br, seg=8, sy=.5)
    # stove, the big pot of milky chai, its flame
    sx, sz = -1.16, .17; box(sx, TOPY, sz, .50, .10, .44, mat('stv', '#2d3a3f', .35, .5), bevel=.015); [cyl((sx + math.cos(a) * .09, TOPY + .10, sz + math.sin(a) * .09), (sx + math.cos(a) * .17, TOPY + .135, sz + math.sin(a) * .17), .010, dk, n=8) for a in [k * 1.5708 + .4 for k in range(4)]]; fl = mat('flame', '#4aa0ff', .4, emit=9)
    for k in range(18): a = k * .349; cyl((sx + math.cos(a) * .10, TOPY + .10, sz + math.sin(a) * .10), (sx + math.cos(a) * .12, TOPY + .135, sz + math.sin(a) * .12), .008, fl, .001, n=6)
    y = TOPY + .14; lathe(sx, y, sz, [(0, 0), (.17, 0), (.195, .02), (.205, .06), (.205, .20), (.232, .205), (.232, .212), (.198, .212), (.198, .06), (.16, .015)], al, 48); cyl((sx, y + .150, sz), (sx, y + .152, sz), .199, mat('chaipot', '#b06a35', .25, col2='#d39a62', nscale=9, coat=.5, lo=.4, hi=.7), n=48); [ball(sx + math.cos(k * 2.4) * .19 * (k / 40) ** .5, y + .152, sz + math.sin(k * 2.4) * .19 * (k / 40) ** .5, .008 + .008 * ((k * 7) % 3), mat('foam', '#e3bd8c', .3, coat=.6), seg=8, sy=.6) for k in range(40)]
    for s in (-1, 1): wire([(sx + s * (.205 + .05 * math.sin(t / 8 * math.pi)), y + .16, sz - .05 + .10 * t / 8) for t in range(9)], .007, al)
    cyl((sx + .03, y + .13, sz + .03), (sx + .30, y + .40, sz + .20), .007, al); ball(sx + .02, y + .13, sz + .02, .04, al, seg=14)
    # glass jars full of biscuits, tins of spice, upside-down glasses
    gl = mat('jarg', '#e8f4f2', .04, alpha=.28, spec=1, coat=1); lid = mat('jlid', o['stripe'][0], .4, coat=.4); q = random.Random(5)
    for j, (x, z, bc) in enumerate(((.98, .02, ('#c98a45', '#a86a2e')), (1.24, -.01, ('#e0b46a', '#c28f45')), (1.50, .02, ('#7a4524', '#5e3218')))):
        lathe(x, TOPY, z, [(0, .004), (.098, .004), (.104, .02), (.104, .23), (.080, .262), (.080, .275)], gl, 40); lathe(x, TOPY + .268, z, [(0, .035), (.086, .03), (.09, .01), (.09, -.008), (0, -.008)], lid, 32)
        for k in range(46): a = q.random() * 6.28; r_ = .068 * q.random() ** .5; o_ = cyl((x + math.cos(a) * r_, TOPY + .02 + k * .0044, z + math.sin(a) * r_), (x + math.cos(a) * r_, TOPY + .029 + k * .0044, z + math.sin(a) * r_), .030, mat('bis' + bc[k % 2], bc[k % 2], .8, bump=.2, bscale=60), n=16); o_.rotation_euler = (q.uniform(-.6, .6), q.uniform(-.6, .6), 0)
    for i, (x, z, c, t) in enumerate(((.92, .28, '#c4311f', 'ELAICHI'), (1.10, .30, '#e0a92a', 'ADRAK'), (1.28, .28, '#1f6f5c', 'MASALA'))): lathe(x, TOPY, z, [(0, 0), (.066, 0), (.068, .005), (.068, .125), (.072, .127), (.072, .15), (.066, .156), (0, .158)], mat('tin' + c, c, .35, .2, coat=.5), 32); lathe(x, TOPY + .035, z, [(.0688, 0), (.0688, .055)], mat('lab', '#f7efd8', .6), 32)
    for x, z, y_ in ((-.80, .30, 0), (-.80, .30, .10), (-.72, .20, 0), (-.72, .20, .10), (-.80, .10, 0), (1.52, .30, 0), (1.52, .30, .10), (1.62, .22, 0)): lathe(x, TOPY + y_, z, [(.041, 0), (.041, .012), (.031, .095), (0, .1)], gl, 20)
    # ginger, cardamom, a brass mortar
    lathe(-.79, TOPY, .47, [(0, .0), (.05, 0), (.045, .02), (.06, .05), (.068, .10), (.060, .10), (.05, .05), (0, .03)], br, 32); cyl((-.79, TOPY + .05, .47), (-.74, TOPY + .20, .44), .012, br, .016); gi = mat('ginger', '#c9a064', .8, col2='#a87f48', nscale=14, bump=.4, bscale=40)
    for k in range(7): ball(.86 + q.uniform(-.06, .06), TOPY + .018, .47 + q.uniform(-.04, .04), .022, gi, sx=1.7, seg=10)
    for k in range(26): ball(1.10 + q.uniform(-.07, .07), TOPY + .006, .48 + q.uniform(-.045, .045), .007, mat('card', '#7f9a3e', .7), sx=1.5, seg=8)
    # posts, beam, canopy
    a, b = mat('ps' + o['stripe'][0], o['stripe'][0], .5), mat('ps' + o['stripe'][1], o['stripe'][1], .5)
    for s in (-1, 1):
        for k in range(24): cyl((s * 1.78, k * .1, -.20), (s * 1.78, k * .1 + .1, -.20), .032, (a, b)[k // 1 % 2], n=16)
    box(0, 2.36, -.22, 4.3, .09, .07, wd); box(0, 2.36, 1.3, 4.3, .09, .07, wd); n = 22
    for k in range(n): x0, x1 = -2.15 + k * 4.3 / n, -2.15 + (k + 1) * 4.3 / n; m = (a, b)[k % 2]; mesh('can', [(x0, 2.46, -.30), (x1, 2.46, -.30), (x1, 2.70, 1.9), (x0, 2.70, 1.9)], [(0, 1, 2, 3)], m); mesh('canv', [(x0, 2.46, -.30), (x1, 2.46, -.30), (x1, 2.33, -.31), ((x0 + x1) / 2, 2.27, -.31), (x0, 2.33, -.31)], [(0, 1, 2, 3, 4)], m)
    # marigolds along the beam, lemon and chillies against bad luck, warm bulbs, strips of packets
    M1, M2 = mat('mg1', '#ff8c12', .8, bump=.9, bscale=70), mat('mg2', '#ffc21f', .8, bump=.9, bscale=70)
    for s in range(6):
        for i, p in enumerate(sag((-1.74 + s * .58, 2.36, -.17), (-1.16 + s * .58, 2.36, -.17), .10, 15)): ball(p[0], p[1], p[2], .021, (M1, M2)[i // 3 % 2], seg=10, sy=.85)
        for k in range(5): ball(-1.74 + s * .58, 2.33 - k * .034, -.165, .019, (M2, M1)[k % 2], seg=10)
    wire([(.0, 2.36, -.16), (.0, 2.05, -.16)], .002, dk); ball(0, 2.13, -.16, .021, mat('lem', '#f4dc3a', .4), sy=1.2, seg=16); [cyl((math.cos(k * 1.05) * .008, 2.10 - k * .012, -.16 + math.sin(k * 1.05) * .008), (math.cos(k * 1.05) * .05, 2.075 - k * .012, -.16 + math.sin(k * 1.05) * .03), .006, mat('chl', '#3f8a2a', .35, coat=.4), .001, n=8) for k in range(5)]
    blb = mat('blb', '#ffd9a0', .3, emit=26)
    for x in (-1.32, -.62, .62, 1.32): cyl((x, 2.36, -.02), (x, 2.17, -.02), .004, dk, n=6); cyl((x, 2.17, -.02), (x, 2.13, -.02), .016, dk); ball(x, 2.10, -.02, .034, blb, seg=16, sy=1.15); point(x, 2.04, .0, 3.2 * o['lamp'], '#ffc684', .05)
    pk = [mat('pkt' + c, c, .25, coat=.8) for c in ('#d9342b', '#f2c230', '#2f8f5b', '#2f6fd6', '#d35d8a')]
    for i, x in enumerate((-1.60, -1.48, 1.46, 1.58, 1.70)):
        for k in range(7): box(x, 2.26 - k * .115, -.12, .085, .105, .012, pk[i], rz=q.uniform(-.05, .05), bevel=.003); box(x, 2.30 - k * .115, -.112, .06, .03, .002, mat('lab', '#f7efd8', .6), bevel=0)

# ======================================================================== pictures
def camera():
    c = cam(); c.location = V(*EYE); c.rotation_euler = Euler((math.radians(90 + PITCH), 0, 0)); c.data.sensor_fit = 'HORIZONTAL'; c.data.angle = math.radians(HFOV); c.data.clip_start = .02; return c
def see(objs, v):
    for o in objs: o.visible_camera = v and not o.get('nocam', 0)
def grid(name, hide):
    """inverse distance on a 321 x 215 grid: one tiny render where every surface glows with that number"""
    s = bpy.context.scene; vl = bpy.context.view_layer; cy = s.cycles; hid = []; old = (cy.samples, cy.use_denoising, cy.pixel_filter_type, cy.filter_width, s.world, cy.sample_clamp_indirect, cy.sample_clamp_direct, s.view_settings.exposure, s.render.film_transparent, cy.use_adaptive_sampling)
    for x in s.collection.objects:
        if x.type == 'LIGHT' or (x.type != 'CAMERA' and ('mist' in x or x in hide)):
            if not x.hide_render: x.hide_render = True; hid.append(x)
    m = bpy.data.materials.get('grid') or bpy.data.materials.new('grid'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); Nn = nt.nodes.new; cd = Nn('ShaderNodeCameraData'); dv = Nn('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[0].default_value = 1; em = Nn('ShaderNodeEmission'); ou = Nn('ShaderNodeOutputMaterial'); Lk = nt.links.new; Lk(cd.outputs['View Z Depth'], dv.inputs[1]); Lk(dv.outputs[0], em.inputs[0]); Lk(em.outputs[0], ou.inputs[0])
    s.world = bpy.data.worlds.new('dark'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.view_settings.exposure = 0; s.render.film_transparent = False; vl.material_override = m; cy.samples = 1; cy.use_denoising = False; cy.pixel_filter_type = 'BOX'; cy.filter_width = .01; cy.sample_clamp_indirect = cy.sample_clamp_direct = 0
    f = f'{tmp}/{name}_grid.exr'; render(f, GW, GH); a = pixels(f)[::-1]; np.clip(a[..., 0], 0, 1 / .2).astype('<f2').tofile(f'{A.out}/{name}.depth')
    for x in hid: x.hide_render = False
    vl.material_override = None; cy.samples, cy.use_denoising, cy.pixel_filter_type, cy.filter_width, s.world, cy.sample_clamp_indirect, cy.sample_clamp_direct, s.view_settings.exposure, s.render.film_transparent, cy.use_adaptive_sampling = old
if __name__ == '__main__':
    tmp = '/tmp/rcr'; os.makedirs(tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True); reset(); o = dict(chowk=chowk, station=station, ghat=ghat, mela=mela)[A.place](); street = [x for x in bpy.context.scene.collection.objects if x.type != 'LIGHT']
    front = [x for x in group(lambda: stall(o)) if x.type != 'LIGHT']; print('built %.0fs' % (time.time() - L.T0), len(bpy.data.objects), flush=True)
    s = bpy.context.scene; setup(10 if A.quick else A.spp, o['ex'], clamp=4); s.cycles.transmission_bounces = 6; w = 1100 if A.quick else A.w
    for v in A.view.split(','):
        if v == 'env':
            see(street, True); see(front, True); c = cam(); c.data.type = 'PANO'
            try: c.data.panorama_type = 'EQUIRECTANGULAR'
            except Exception: c.data.cycles.panorama_type = 'EQUIRECTANGULAR'
            c.location = V(0, 1.25, -.35); c.rotation_euler = Euler((math.pi / 2, 0, 0)); s.cycles.samples = 48; render(f'{tmp}/{A.place}_e.exr', 512, 256); save(np.clip(pixels(f'{tmp}/{A.place}_e.exr'), 0, 60), f'{A.out}/{A.place}.hdr', 'HDR'); continue
        c = camera(); f = f'{tmp}/{A.place}_{v}.exr'
        if v == 'street':
            see(front, False); see(street, True); c.data.dof.use_dof = True; c.data.dof.focus_distance = 6.0; c.data.dof.aperture_fstop = 1.4; c.data.lens_unit = 'FOV'; ww = w if A.quick else int(w * .84) // 8 * 8; render(f, ww, int(ww / ASPECT)); a = pixels(f); save(glare(a, amt=o['glow']), f'{A.out}/{A.place}-street.webp', 'WEBP', 84); grid(f'{A.place}-street', set(front))
        else:
            see(front, True); see(street, False); s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; render(f, w, int(w / ASPECT)); s.render.film_transparent = False; a = pixels(f); al = np.clip(a[..., 3:4], 0, 1); rgbp = a[..., :3] / np.maximum(al, 1e-3); s.render.image_settings.color_mode = 'RGB'; save(np.clip(rgbp, 0, 200), f'{tmp}/{A.place}_s.png', 'PNG')
            from PIL import Image; im = Image.open(f'{tmp}/{A.place}_s.png').convert('RGB'); im.putalpha(Image.fromarray((al[::-1, :, 0] * 255).astype(np.uint8))); im.save(f'{A.out}/{A.place}-stall.webp', quality=88, method=5); grid(f'{A.place}-stall', set(street))
    print('done %.0fs' % (time.time() - L.T0), flush=True)
