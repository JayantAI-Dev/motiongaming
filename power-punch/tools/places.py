"""The four fight places in Power Punch, built and path-traced in Blender's Cycles (pip install bpy), then used as backdrops.
One picture per place, seen from the boxer's eyes inside the ring. The far ropes and the boxers are live 3D in the game.
The ring canvas is y = 0, the hall floor is y = -1.05, the opponent stands near the origin and the camera looks along -z.
Helpers come from ../../smash-adda/tools/scene_lib.py; the palm, crowd and sky helpers were first written for Safe Hands.

  python places.py ice|dock|talkies|arena --out ../img [--view k|env] [--quick]"""
import argparse, sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../../smash-adda/tools'); os.environ.setdefault('FONT', HERE + '/../../safe-hands/tools/number.ttf')
from scene_lib import *
import scene_lib as L
from mathutils import noise as N
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='img'); ap.add_argument('--people', default=HERE + '/../../safe-hands/models'); ap.add_argument('--w', type=int, default=4096); ap.add_argument('--spp', type=int, default=28); ap.add_argument('--quick', action='store_true'); ap.add_argument('--view', default='all'); A = ap.parse_args()
rnd = R.uniform

def hidden(*o):
    for x in o: x['mist'] = 1       # left out of the depth grid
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
def once(fn, places):
    g = group(fn)
    for p in places: copy(g, *p)
    for o in g: bpy.data.objects.remove(o)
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

# ---------- the ring: canvas and apron are in the picture; posts and ropes only cast shadows here
FL = -1.05; RC = -.75; RH = 3.05
def ring(top, top2, apron, logo, lc, corner=('#c2261f', '#1b4fa8')):
    cv = mat('canvas', top, .78, col2=top2, nscale=1.1, bump=.22, bscale=60, lo=.30, hi=.75); box(0, -.10, RC, 7.4, .10, 7.4, cv, bevel=.02)
    ap_ = mat('apron', apron, .8, col2=tuple(c * .7 for c in rgb(apron)), nscale=2)
    for x, z, w, d in ((0, RC - 3.68, 7.36, .04), (0, RC + 3.68, 7.36, .04), (-3.68, RC, .04, 7.36), (3.68, RC, .04, 7.36)): box(x, FL, z, w, -FL - .1, d, ap_, bevel=0)
    st = mat('stain', tuple(c * .62 for c in rgb(top)), .85, alpha=.16)
    for k in range(16):      # scuffs and old sweat
        a, r_ = rnd(0, 6.28), rnd(.3, 2.8); x, z = math.cos(a) * r_, RC + math.sin(a) * r_; s = rnd(.03, .12); vs = [(x, .0012, z)] + [(x + math.cos(i * .2618) * s * (1 + .5 * N.noise(Vector((math.cos(i * .2618) * 1.4 + k * 5, math.sin(i * .2618) * 1.4, 0)))), .0012, z + math.sin(i * .2618) * s * (1 + .5 * N.noise(Vector((math.cos(i * .2618) * 1.4 + k * 5, math.sin(i * .2618) * 1.4, 0))))) for i in range(24)]; hidden(mesh('st', vs, [(0, 1 + i, 1 + (i + 1) % 24) for i in range(24)], st))
    ink = mat('logo', lc, .8, col2=tuple(c * .8 for c in rgb(lc)), nscale=6, lo=.3, hi=.8)
    def flat(s, x, z, size, ry=0):
        o = text(s, x, .002, z, size, ink, ext=.0006); o.rotation_euler = Euler((0, 0, ry)); hidden(o)
    for i, s in enumerate(logo): flat(s, 0, RC - .55 + i * .95 - (len(logo) - 1) * .2, .95 if i == 0 else .62)
    rg = [(math.cos(a / 48 * 6.283) * q, .0018, RC + math.sin(a / 48 * 6.283) * q) for a in range(48) for q in (1.86, 1.93)]; hidden(mesh('rg', rg, [(2 * i, 2 * i + 1, (2 * i + 3) % 96, (2 * i + 2) % 96) for i in range(48)], ink))
    g = mat('ghost', '#888888', .5); o = []
    for x in (-RH, RH):
        for z in (RC - RH, RC + RH): o.append(cyl((x, 0, z), (x, 1.42, z), .06, g))
    for h in (.45, .78, 1.10, 1.38):
        for s in (-1, 1): o += [cyl((-RH, h, RC + s * RH), (RH, h, RC + s * RH), .022, g, n=8), cyl((s * RH, h, RC - RH), (s * RH, h, RC + RH), .022, g, n=8)]
    for x in o: x.visible_camera = False; x.visible_glossy = False
    # steps and a corner stool with a bucket on the far side
    stp = mat('stp', '#5a4632', .7); [box(-RH + .2, FL + i * .26, RC - RH - 1.35 + i * .3, .9, .26, .32, stp) for i in range(3)]
SMA = HERE + '/../../smash-adda/models'
ALL = ['bablu', 'ghosh', 'dida', 'riju', 'montu', 'tina', 'tamang', 'pema', 'norbu', 'anvi', 'mishti']
def bulb(x, y, z, p=16, c='#ffb45c', r=.055): ball(x, y, z, r, mat('bulb' + c, c, .4, emit=45), seg=10); point(x, y - .08, z, p, c, .05)

# ======================================================================== the Ice House: an old ice factory by the harbour, seven in the morning
def ice():
    con = mat('con', '#4a4a48', .5, col2='#6d6a62', nscale=.7, ndetail=12, bump=.35, bscale=6, coat=.25); quad(-16, FL, -18, 16, FL, 10, con)
    wall = mat('wall', '#2f8a86', .9, col2='#d8cba8', nscale=.55, ndetail=14, bump=.5, bscale=9, lo=.50, hi=.56); up = mat('wallu', '#e2d6b8', .9, col2='#a88f6a', nscale=.4, ndetail=13, bump=.4, bscale=8, lo=.45, hi=.72); br = mat('brick', '#8a4530', .95, col2='#5e2d20', kind='brick', nscale=2.6, bump=.5, bscale=16)
    B = -15.0; X = 12.5
    # back wall with a big arched ice door, side walls with windows
    box(0, FL, B - .2, 2 * X, 2.6, .4, wall, bevel=0); box(0, FL + 2.6, B - .2, 2 * X, 6.6, .4, up, bevel=0); box(0, FL + 2.55, B + .02, 2 * X, .10, .06, mat('band', '#c94a2c', .8), bevel=0)
    for k, (x, y, w, h) in enumerate(((-10.9, 2.35, .8, .5), (10.6, 2.2, 1.0, .5), (-5.0, 6.0, .7, .3))): 
        vs = [(x, y, B + .012)]; n = 60; [vs.append((x + math.cos(i / n * 6.283) * w * (1 + .5 * N.fractal(Vector((math.cos(i / 60 * 6.283) * 2, math.sin(i / 60 * 6.283) * 2, k * 3)), 1, 2, 5)), y + math.sin(i / n * 6.283) * h * (1 + .5 * N.fractal(Vector((math.cos(i / 60 * 6.283) * 2, math.sin(i / 60 * 6.283) * 2, k * 3)), 1, 2, 5)), B + .012)) for i in range(n)]; mesh('br', vs, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], br)
    glow = mat('winl', '#fff0cf', .4, emit=9); fr = mat('wfr', '#27413f', .6)
    for s in (-1, 1):
        box(s * (X + .2), FL, -4, .4, 2.6, 24, wall, bevel=0); box(s * (X + .2), FL + 2.6, -4, .4, 6.6, 24, up, bevel=0)
        for z in (-12.2, -8.4, -4.6, -.8):
            y0 = 2.3; e = glow if s < 0 else mat('winr', '#b9d6e6', .4, emit=2.2); box(s * (X - .02), y0, z, .05, 2.7, 2.1, e, bevel=0); cyl((s * (X + .0), y0 + 2.7, z), (s * (X - .045), y0 + 2.7, z), 1.05, e, n=32)
            for k in range(5): box(s * (X - .06), y0, z - 1.05 + k * .525, .05, 3.4 if k in (1, 2, 3) else 2.7, .05, fr, bevel=0)
            for k in range(5): box(s * (X - .06), y0 + k * .68, z, .05, .05, 2.1, fr, bevel=0)
            box(s * (X - .1), y0 - .12, z, .3, .12, 2.5, mat('sill', '#cfc3a4', .8))
    # roof trusses and corrugated sheets
    tin = mat('tin', '#5f6b6b', .45, .4, col2='#8a4b2c', nscale=.9, ndetail=10, lo=.45, hi=.7, bump=.2, bscale=20); w = mat('truss', '#33261c', .8, col2='#4b382a', nscale=2)
    for s in (-1, 1): mesh('rf', [(0, 9.6, -16), (0, 9.6, 9), (s * 13.2, 6.6, 9), (s * 13.2, 6.6, -16)], [(0, 1, 2, 3)], tin); [cyl((0, 9.52, -15.8 + k * .35), (s * 13, 6.6, -15.8 + k * .35), .045, tin, n=6) for k in range(70)]
    for z in (-13.6, -10.2, -6.8, -3.4, 0):
        box(0, 6.45, z, 25, .26, .18, w); [cyl((0, 9.3, z), (s * 12.6, 6.6, z), .11, w, n=8) for s in (-1, 1)]; box(0, 6.6, z, .16, 2.8, .16, w); [cyl((s * 6.2, 8.0, z), (s * 2.4, 6.6, z), .07, w, n=8) for s in (-1, 1)]
    mesh('skyl', [(-2.2, 9.05, -9), (-6.4, 8.08, -9), (-6.4, 8.08, -5), (-2.2, 9.05, -5)], [(0, 1, 2, 3)], mat('skl', '#eaf4ff', .4, emit=7))
    # the ice door and stacked ice, still in use
    dw = mat('dwood', '#6d4a2c', .7, col2='#8f673e', kind='wave', nscale=1.4, stretch=(4, .3, .3), bump=.4, bscale=20); ir = mat('iron', '#23282b', .45, .8)
    ic = mat('iceb', '#cfeeff', .06, trans=.75, col2='#ffffff', nscale=1.6, bump=.25, bscale=5, coat=.5); box(-7.4, FL, B + .15, 3.6, 3.3, .2, mat('dark', '#0d1a22', .5), bevel=0)
    for sx in (-1, 1): box(-7.4 + sx * 2.9, FL, B + .32, 1.7, 3.25, .16, dw); [box(-7.4 + sx * 2.9, FL + h, B + .42, 1.6, .12, .05, ir) for h in (.5, 2.6)]
    for r_, n in ((0, 5), (1, 4), (2, 3)):
        for k in range(n): box(-7.4 - (n - 1) * .36 + k * .72, FL + r_ * .52, B + .95 + rnd(-.05, .05), .66, .50, .85, ic, ry=rnd(-.05, .05), bevel=.03)
    area(-7.4, 1.6, B + .5, (-7.4, 0, B + 3), 3, 1.5, 60, '#9fdcff'); [box(-10.3 + k * .9, FL, B + 1.3 + (k % 2) * .5, .60, .50, .80, ic, ry=.2 * k, bevel=.03) for k in range(2)]
    # lettering painted on the wall
    sg = mat('sgn', '#17303a', .9, col2='#2a4a50', nscale=5, lo=.4, hi=.8); rd = mat('sgr', '#b8301f', .9, col2='#c9573c', nscale=5, lo=.4, hi=.8)
    text('ICE HOUSE', 1.2, 5.1, B + .03, 2.5, sg, ext=.002); text('BOXING CLUB', 1.2, 3.35, B + .03, 1.55, rd, ext=.002); text('KASIMEDU HARBOUR', 1.2, 2.3, B + .03, .62, sg, ext=.002)
    # posters and photographs
    pc = ['#d9a441', '#c2452d', '#2f6f8a', '#e8dcc0', '#5a7a3a', '#8a3a5a']
    for k in range(13): x = -3.4 + k * .92; h = rnd(.62, .95); y = .55 + rnd(-.08, .08); box(x, y, B + .02, .66, h, .015, mat('ps' + pc[k % 6], pc[k % 6], .8, col2=pc[(k + 2) % 6], nscale=1.7, lo=.42, hi=.52), rz=rnd(-.04, .04), bevel=0); box(x, y + .05, B + .035, .3, h * .55, .005, mat('fig', '#2a1d18', .9), bevel=0)
    # heavy bags on chains, a speed bag, mirror, lockers, tyres, bench, skipping ropes
    lea = [mat('bg0', '#7a2118', .42, col2='#4b130f', nscale=2, bump=.2, bscale=20, coat=.2), mat('bg1', '#22262b', .45, col2='#3a3d40', nscale=2, bump=.2, bscale=20, coat=.2), mat('bg2', '#94602e', .5, col2='#6d431e', nscale=2, bump=.2, bscale=20)]; tape = mat('tape', '#d8d2c2', .7)
    def bag(m, r_=.21, h=1.25):
        def f():
            lathe(0, .1, 0, [(0, 0), (r_ * .7, .01), (r_ * .97, .06), (r_, .15), (r_ * 1.03, h * .4), (r_, h - .1), (r_ * .8, h), (0, h + .01)], m, 28); cyl((0, .55, 0), (0, .78, 0), r_ * 1.045, tape, n=28, caps=False)
            for a in range(4): cyl((math.cos(a * 1.571) * r_ * .85, h + .1, math.sin(a * 1.571) * r_ * .85), (0, h + .62, 0), .010, ir, n=6)
            cyl((0, h + .6, 0), (0, 6.5, 0), .013, ir, n=6)
        return f
    once(bag(lea[0]), [(-6.0, 0, -8.6), (8.4, 0, -10.2)]); once(bag(lea[1], .19, 1.4), [(-8.6, -.1, -6.8), (5.6, 0, -11.6)]); once(bag(lea[2], .25, 1.0), [(10.2, 0, -6.8), (-4.0, .1, -11.8)])
    box(9.9, FL, B + .7, 3.6, 2.0, .55, mat('lock', '#3a5f6a', .4, .3, col2='#2c4750', nscale=3), bevel=.01); [box(8.3 + k * .6, FL + .1, B + .99, .55, 1.8, .02, mat('lkd' + str(k % 3), ('#3f6a78', '#46737f', '#8a4a35')[k % 3], .4, .3), bevel=0) for k in range(6)]
    tr = mat('tyre', '#121212', .8, bump=.4, bscale=30)
    def tyre():
        vs, fs = [], []; n, m_ = 36, 12
        for i in range(n):
            for j in range(m_): a, b = i / n * 6.283, j / m_ * 6.283; q = .42 + math.cos(b) * .15; vs.append((math.cos(a) * q, .13 + math.sin(b) * .13, math.sin(a) * q))
        for i in range(n):
            for j in range(m_): fs.append((i * m_ + j, i * m_ + (j + 1) % m_, (i + 1) % n * m_ + (j + 1) % m_, (i + 1) % n * m_ + j))
        mesh('ty', vs, fs, tr, True)
    once(tyre, [(-10.6, FL + k * .26, -10.5, k) for k in range(4)] + [(-10.8, FL + k * .26, -9.2, k) for k in range(2)])
    box(3.0, FL + .42, B + 1.1, 5, .08, .5, dw); [box(3.0 + s * 2.2, FL, B + 1.1, .1, .42, .4, dw) for s in (-1, 1)]; gl = mat('gl', '#b8241c', .35, coat=.6)
    for x in (1.4, 1.75, 4.6): ball(x, FL + .60, B + 1.1, .12, gl, sx=.85, sz=1.2)
    cyl((5.0, FL, B + 1.4), (5.0, FL + .32, B + 1.4), .16, mat('buck', '#2f7fb5', .4), .19)
    net = mat('net_', '#2f6a5a', .95, alpha=.7)
    for k in range(9): a = sag((X - .3, 5.6 - k * .22, -13), (X - .3, 5.6 - k * .22, -5), .9 + k * .05); wire(a, .02, net)
    # lamps, helpers, people
    for x, z in ((-3, -9), (3, -9), (0, -4)): cyl((x, 6.4, z), (x, 4.9, z), .012, ir, n=6); lathe(x, 4.62, z, [(.34, 0), (.30, .10), (.10, .24), (.05, .30)], mat('shade', '#1f5a52', .4, .3)); ball(x, 4.66, z, .09, mat('lb', '#ffd9a0', .4, emit=60), seg=12); spot(x, 4.7, z, (x, 0, z), 260, 110, '#ffd2a0', .8, .1)
    for n, p, x, y, z, ry in (('bablu', 'sit', 1.9, FL + .02, B + 1.1, 0), ('pema', 'sitclap', 2.7, FL + .02, B + 1.1, .1), ('mishti', 'stand', -3.3, FL, -8.2, .35), ('tina', 'hips', -2.4, FL, -8.6, .2), ('montu', 'one', 4.3, FL, -8.0, -.45), ('ghosh', 'stand', 5.3, FL, -8.3, -.5), ('norbu', 'hips', 7.4, FL, -7.0, -.8), ('riju', 'hips', -6.6, FL, -5.4, .9), ('anvi', 'one', -7.3, FL, -4.6, 1.1)): folk(n, p, x, y, z, ry)
    ring('#c9bd9e', '#a8977a', '#1f4f55', ('ICE HOUSE',), '#b8301f')
    sun((.80, -.52, -.28), 5, '#ffdca8', .01); [area(-X + .4, 4.0, z, (0, -1, z + .5), 2.0, 3.0, 330, '#ffe2b6') for z in (-12.2, -8.4, -4.6, -.8)]; [area(X - .4, 4.0, z, (0, 0, z), 2.0, 3.0, 70, '#bcdcf5') for z in (-8.4, -.8)]; area(0, 6, 4, (0, .5, -2), 5, 3, 170, '#fff0dc')
    sky('#7fb0dd', '#bcd6ea', '#fff0d8', .7); return dict(ex=.35, glow=.10)

# ======================================================================== Harbour night: a ring on the quay between the trawlers
def trawler(c, c2, seed=0):
    q = random.Random(seed); a, b = mat('tb' + c, c, .4, col2=tuple(x * .6 for x in rgb(c)), nscale=1.6, lo=.4, hi=.8, coat=.2), mat('tb' + c2, c2, .45); wd = mat('tdeck', '#7a5a3a', .8, col2='#5d4228', kind='wave', nscale=2); wh = mat('tcab', '#e9e2d0', .5, col2='#b9b09a', nscale=1.2, lo=.45, hi=.8); wn = mat('tw', '#ffce85', .3, emit=5); ir = mat('tir', '#3a3d40', .5, .6)
    def f():      # bow towards +z, waterline at y = 0
        n = 30; pr = []
        for i in range(n + 1): t = i / n; w = 1.9 * min(1, (1 - max(0, (t - .55) / .45) ** 2.1)) * (.88 + .12 * min(1, t * 6)); y = 1.5 + 1.5 * max(0, t - .45) ** 1.6 * 1.9; pr.append((t * 12 - 6, max(.02, w), y))
        for r0, h0, r1, h1, m in ((.55, -.6, .88, .55, b), (.88, .55, 1.0, 1.0, a), (1.0, .82, 1.03, .92, mat('trim', '#f4c22b', .5)), (1.02, .92, 1.04, 1.0, b)):
            vs, fs = [], []
            for z, w, y in pr:
                Y = lambda h: h * y if h > 0 else h
                vs += [(-w * r0, Y(h0), z), (-w * r1, Y(h1), z), (w * r0, Y(h0), z), (w * r1, Y(h1), z)]
            for i in range(n): k = i * 4; fs += [(k, k + 1, k + 5, k + 4), (k + 2, k + 6, k + 7, k + 3)]
            mesh('hull', vs, fs, m, True)
        mesh('deck', [(-1.75, 1.1, -6), (1.75, 1.1, -6), (1.75, 1.15, 2), (0, 1.6, 5.4), (-1.75, 1.15, 2)], [(0, 1, 2, 3, 4)], wd); mesh('tran', [(-1.68, 1.5, -6), (1.68, 1.5, -6), (1.0, -.6, -6), (-1.0, -.6, -6)], [(0, 1, 2, 3)], a)
        box(0, 1.1, -3.0, 2.3, 2.1, 2.6, wh, bevel=.03); box(0, 3.2, -3.0, 2.7, .12, 3.1, b); box(0, 3.3, -3.3, 1.7, 1.3, 1.7, wh, bevel=.03); box(0, 4.6, -3.3, 2.0, .1, 2.1, a)
        for x in (-.7, 0, .7): box(x, 2.2, -1.69, .5, .6, .03, wn, bevel=0); box(x * .75, 3.75, -2.44, .42, .5, .03, wn, bevel=0)
        for s in (-1, 1): [box(s * 1.16, 2.2, z, .03, .55, .6, wn, bevel=0) for z in (-3.7, -2.6)]
        cyl((0, 4.6, -3.4), (0, 8.4, -3.4), .07, ir, .04); cyl((0, 4.9, -3.3), (0, 6.8, 1.8), .05, ir); cyl((0, 1.4, 2.6), (0, 4.6, 2.6), .06, ir); cyl((-1.4, 6.8, -3.4), (1.4, 6.8, -3.4), .035, ir)
        for s in (-1, 1): wire(sag((0, 8.3, -3.4), (s * .3, 3.0, 5.6), .3), .012, ir); wire(sag((0, 8.3, -3.4), (s * 1.6, 1.8, -5.8), .1), .012, ir)
        fl = ['#e8412f', '#ffc21f', '#1f8a5b', '#2f6fb5', '#f5efe0']; p = sag((0, 8.2, -3.4), (0, 3.0, 5.7), .5, 22)
        for k in range(1, 22): x, y, z = p[k]; mesh('fl', [(x, y, z - .14), (x, y, z + .14), (x + .07, y - .34, z)], [(0, 1, 2)], mat('fl' + fl[k % 5], fl[k % 5], .7))
        for k in range(9): t = k / 8; s = 1 if k % 2 else -1; ball(s * 1.96, 1.0, -5 + t * 7.5, .20, mat('fend' + str(k % 2), ('#e06a1f', '#17191c')[k % 2], .6), sy=1.4, seg=12)
        nt = mat('fnet', '#1f7a66', .95, col2='#2f9c84', nscale=20, bump=1, bscale=60); ball(.2, 1.35, .6, .8, nt, sy=.45, sz=1.3)
        ball(0, 8.45, -3.4, .09, mat('mast', '#ffffff', .4, emit=80), seg=8); ball(-1.4, 6.85, -3.4, .07, mat('red', '#ff3b2a', .4, emit=60), seg=8); ball(1.4, 6.85, -3.4, .07, mat('grn', '#2dff7a', .4, emit=40), seg=8); point(0, 2.95, -1.0, 45, '#ffc98a', .1); point(0, 6.2, -1.0, 60, '#ffe2bd', .1)
    return f
def dock():
    con = mat('quay', '#3d3b38', .28, col2='#5b564e', nscale=.5, ndetail=12, bump=.4, bscale=6, coat=.5); quad(-40, FL, -11.4, 40, FL, 20, con); box(0, FL - 1.7, -11.5, 80, 1.75, .3, mat('qedge', '#6d675c', .8, col2='#3f3a33', nscale=1), bevel=0)
    for k in range(80):
        if k % 2: box(-40 + k, FL, -11.2, .98, .012, .34, mat('ylw', '#e0a51f', .7, col2='#8a6a22', nscale=4, lo=.4, hi=.8), bevel=0)
    sea = mat('sea', '#06141c', .05, bump=.55, bscale=1.6, col2='#0a2230', nscale=.3, stretch=(.6, 1.6, 1), spec=.6); quad(-400, FL - 1.0, -900, 400, FL - 1.0, -11.5, sea)
    T = [('#1f86a8', '#d8412f', -9.6, -16.6, .50), ('#d3482a', '#17508a', -3.4, -17.6, .16), ('#2a9a6a', '#e6b32a', 3.0, -17.2, -.12), ('#e2b02f', '#1d6f7f', 9.4, -16.8, -.45), ('#7a3fa0', '#e8e0cc', 16.4, -18.0, -.7), ('#e8e0cc', '#c2331f', -16.6, -18.0, .75)]
    for i, (c, c2, x, z, ry) in enumerate(T): once(trawler(c, c2, i), [(x, FL - .9, z, ry, 1.0)])
    once(trawler('#2f6fb5', '#e8e0cc', 9), [(-24, FL - .9, -34, 1.2, 1.2), (12, FL - .9, -40, -1.0, 1.2), (28, FL - .9, -30, 1.4, 1.1)])
    # far side: lighthouse, cranes, town lights
    wh = mat('lh', '#e9e4d8', .7); rd = mat('lhr', '#c2331f', .7); lx, lz = -13, -92
    for k in range(6): cyl((lx, k * 3.6, lz), (lx, (k + 1) * 3.6, lz), 2.2 - k * .17, rd if k % 2 else wh, 2.03 - k * .17, n=28)
    cyl((lx, 21.6, lz), (lx, 24, lz), 1.0, mat('lhl', '#fff2c4', .3, emit=40)); lathe(lx, 24, lz, [(1.5, 0), (1.0, .9), (0, 1.7)], rd); point(lx, 23, lz + 2, 9000, '#fff0c0', 1)
    cr = mat('crane', '#1b2a38', .8, emit=0); 
    for x, z in ((34, -130), (52, -138), (-56, -140)):
        for s in (-1, 1): box(x + s * 5, 0, z, 1.1, 24, 1.1, cr, bevel=0); 
        box(x, 23, z, 12, 1.4, 1.4, cr, bevel=0); box(x - 6, 26, z, 42, 1.3, 1.3, cr, bevel=0); cyl((x, 36, z), (x - 26, 27, z), .16, cr); cyl((x, 36, z), (x + 14, 27, z), .16, cr); box(x, 24, z, 1.2, 12, 1.2, cr, bevel=0); [ball(x - 26 + k * 13, 26, z + 1, .35, mat('red', '#ff3b2a', .4, emit=60), seg=8) for k in range(4)]
    tl = [mat('tl0', '#ffc070', .4, emit=14), mat('tl1', '#ffe9c8', .4, emit=14), mat('tl2', '#8fd0ff', .4, emit=10)]; bl = mat('twn', '#0e1622', 1)
    for k in range(70):
        x = -170 + k * 4.9; h = rnd(4, 17); box(x, -2, -165, 4.6, h, 6, bl, bevel=0)
        for j in range(int(h * .8)): 
            if R.random() < .7: box(x + rnd(-1.9, 1.9), rnd(-.5, h - 3), -161.9, rnd(.3, .7), .5, .05, tl[R.randrange(3)], bevel=0)
    # crowd round the ring, some on fish crates, some on the boats
    who = ['bablu', 'ghosh', 'dida', 'riju', 'montu', 'tina', 'tamang', 'pema', 'norbu', 'anvi', 'mishti'][:4 if A.quick else 11]; S2 = crowd(who, ['stand', 'clap', 'up', 'one', 'hips']); ct = [mat('ct' + c, c, .5, col2=tuple(x * .8 for x in rgb(c)), nscale=3) for c in ('#2f7fb5', '#d8542a', '#2f9c6a', '#e8b02a')]
    def crate():
        for s in (-1, 1): box(s * .38, 0, 0, .03, .30, .5, ct[0], bevel=0); box(0, 0, s * .25, .78, .30, .03, ct[0], bevel=0)
        box(0, 0, 0, .76, .04, .5, ct[0], bevel=0)
    def row(x0, z0, x1, z1, n, ry, y=FL):
        for k in range(n):
            t = (k + rnd(.25, .75)) / n; x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t + rnd(-.18, .18); [setattr(o, 'name', 'crowd') for o in copy(S2[R.randrange(len(S2))], x, y, z, ry + rnd(-.35, .35), rnd(.94, 1.04))]
    row(-7.2, -6.4, 7.2, -6.4, 19, 0); row(-8, -7.3, 8, -7.3, 20, 0, FL + .32); row(-9, -8.3, 9, -8.3, 21, 0, FL + .72); row(-5.4, -6.0, -5.4, 4, 15, 1.571); row(-6.4, -7.0, -6.4, 4, 16, 1.571, FL + .3); row(5.4, 4, 5.4, -6.0, 15, -1.571); row(6.4, 4, 6.4, -7, 16, -1.571, FL + .3)
    box(0, FL, -7.3, 17, .32, .8, mat('plank', '#6d5236', .8, col2='#4b3722', nscale=2)); box(0, FL, -8.3, 19, .72, .8, MATS['plank']); [box(s * 6.4, FL, -1.5, .8, .3, 11.5, MATS['plank']) for s in (-1, 1)]
    row(-11.0, -13.2, -8.6, -13.8, 3, .4, .35); row(-4.2, -14.8, -2.6, -14.8, 2, .1, .35); row(2.4, -14.6, 3.8, -14.6, 2, 0, .35)
    for g in S2: [bpy.data.objects.remove(o) for o in g]
    for k in range(16): c = ct[k % 4]; x = (-1 if k % 2 else 1) * rnd(9.4, 11.5); z = -9.6 + (k // 4) * .7; box(x, FL + (k % 4 // 2) * .42, z, .8, .38, .55, c, ry=rnd(-.2, .2))
    # bamboo masts with strings of bulbs over the ring
    bam = mat('bam', '#9a7a3c', .6, col2='#c9a45c', nscale=4); P = [(-5.0, -5.4), (5.0, -5.4), (-5.0, 3.6), (5.0, 3.6)]
    for x, z in P: cyl((x, FL, z), (x, 5.2, z), .07, bam)
    st = mat('strg', '#17191c', .8)
    for a, b in (((-5.0, 5.1, -5.4), (5.0, 5.1, -5.4)), ((-5.0, 5.1, -5.4), (5.0, 5.1, 3.6)), ((5.0, 5.1, -5.4), (-5.0, 5.1, 3.6)), ((-5.0, 5.1, -5.4), (-5.0, 5.1, 3.6)), ((5.0, 5.1, -5.4), (5.0, 5.1, 3.6)), ((-5, 5.1, -5.4), (-14, 6, -12)), ((5, 5.1, -5.4), (14, 6, -12))):
        p = sag(a, b, .75, 26); wire(p, .010, st)
        for k in range(1, 26, 2): bulb(p[k][0], p[k][1] - .07, p[k][2], 9, ('#ffb45c', '#ffcf8a')[k // 2 % 2])
    box(0, 2.95, -5.7, 6.4, 1.05, .06, mat('ban', '#a81f1a', .8, col2='#8a1712', nscale=2)); text('HARBOUR FIGHT NIGHT', 0, 3.48, -5.65, .74, mat('bant', '#ffe2a0', .7, emit=.5), ext=.003)
    ring('#2f6a78', '#24525e', '#a81f1a', ('HARBOUR', 'NIGHT'), '#f0dfb4')
    spot(-4.6, 5.4, 2.8, (0, .6, -.8), 950, 60, '#ffe3bd', .6, .25); spot(4.6, 5.4, 2.8, (0, .6, -.8), 750, 60, '#ffd7a4', .6, .25); spot(-6.5, 6.5, -7, (0, 0, -1), 700, 60, '#8fd0ff', .7, .3); spot(6.5, 6.5, -7, (0, 0, -1), 700, 60, '#ff9a5a', .7, .3); area(0, 5.5, -3, (0, FL, -8), 9, 2, 160, '#ffcf96')
    mn = ball(120, 150, -520, 20, mat('moon', '#fff3d2', .5, emit=7), seg=32); cloud_sky('#070d1c', '#13233c', '#3a4a66', '#1a2740', '#4c5c7a', .75, .47, 2.0, .25); sun((-.2, -.5, .5), .25, '#a8c4ff', .02); return dict(ex=.30, glow=.24, clamp=5)

# ======================================================================== Chandra Talkies: an old single-screen cinema, sold out for one night
def talkies():
    red = mat('carpet', '#5a1216', .95, col2='#3d0b10', nscale=3, bump=.3, bscale=60); quad(-20, FL, -30, 20, FL, 14, red)
    gold = mat('gold', '#d9a441', .28, .85, col2='#a8742a', nscale=3); cream = mat('plast', '#dcc79c', .75, col2='#b89a68', nscale=1.1, lo=.4, hi=.8, bump=.15, bscale=14); teal = mat('teal', '#135055', .7, col2='#0d3b41', nscale=1.4); vel = mat('velvet', '#9a1420', .75, col2='#5e0a14', nscale=1.5); dk = mat('dk', '#120d10', .8)
    B = -19.0; PW, PH = 8.2, 8.6; SY = FL + 1.2
    box(0, FL, B + 1.4, 24, 1.2, 4.0, mat('stage', '#4b2e1c', .35, col2='#6d4628', kind='wave', nscale=1.2, coat=.4)); 
    # pleated curtain, drawn up like a fan at both sides, with the screen behind
    def curtain(x0, x1, z, amp, m, y0=SY, y1=PH, gather=0):
        nx, ny = 260, 26; vs, fs = [], []
        for j in range(ny + 1):
            v = j / ny
            for i in range(nx + 1):
                u = i / nx; x = x0 + (x1 - x0) * u
                if gather: g = 1 - .62 * math.exp(-((v - .36) / .30) ** 2); x = x0 + (x1 - x0) * u * g
                vs.append((x, y0 + (y1 - y0) * v, z + math.sin(u * abs(x1 - x0) * 9.5) * amp + math.sin(u * abs(x1 - x0) * 23) * amp * .25))
        for j in range(ny):
            for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
        return mesh('cur', vs, fs, m, True)
    curtain(-PW + .2, -PW + 5.4, B + .6, .16, vel, gather=1); curtain(PW - .2, PW - 5.4, B + .6, .16, vel, gather=1); quad(-7.4, SY + .5, B, 7.4, PH - .6, B, mat('screen', '#f1dcae', .8, emit=.9, col2='#caa46c', nscale=.25)); [box(s * 4.15, SY + 2.5, B + .85, .85, .20, .25, gold) for s in (-1, 1)]
    text('SOLD OUT', 0, 4.6, B + .03, 1.75, mat('scrt', '#7a2018', .8, emit=.25), ext=.002); text('ONE NIGHT ONLY', 0, 3.2, B + .03, .74, mat('scrt2', '#3a2418', .8, emit=.1), ext=.002)
    n = 30; vs, fs = [], []      # swagged pelmet
    for k in range(7):
        c = curtain(-PW + k * 2.343, -PW + (k + 1) * 2.343, B + .95, .05, vel, PH - 1.5, PH + .1)
        for v in c.data.vertices:
            u = (v.co.x + PW) / 2.343 - k; t = (v.co.z - (PH - 1.5)) / 1.6; v.co.z += (1 - t) * (1 - math.sin(max(0, min(1, u)) * math.pi)) * .95
        fr = [(-PW + (k + i / 24) * 2.343, PH - 1.5 + (1 - math.sin(i / 24 * math.pi)) * .95, B + 1.02) for i in range(25)]; wire(fr, .07, gold)
    # stepped deco arch with rows of bulbs
    for i in range(4):
        w, h, z = PW + .2 + i * .62, PH + .15 + i * .55, B + 1.5 + i * .55; m = (gold, cream, teal, cream)[i]
        for s in (-1, 1): box(s * (w + .3), FL, z, .62, h - FL, .6, m, bevel=.03)
        box(0, h, z, 2 * w + 1.24, .55, .6, m, bevel=.03)
        if i in (1, 3):
            for k in range(int((h - SY) / .55)): [ball(s * (w + .3), SY + .4 + k * .55, z + .33, .075, mat('dbulb', '#ffcf7a', .4, emit=26), seg=8) for s in (-1, 1)]
            for k in range(int(2 * w / .6) + 1): ball(-w + k * .6, h + .28, z + .33, .075, MATS['dbulb'], seg=8)
    # sunburst crest
    for k in range(17): a = math.pi * k / 16; r1 = 2.6 if k % 2 == 0 else 1.9; cy = PH + 1.85; mesh('ray', [(math.cos(a - .07) * .7, cy + math.sin(a - .07) * .7, B + 3.55), (math.cos(a + .07) * .7, cy + math.sin(a + .07) * .7, B + 3.55), (math.cos(a) * r1, cy + math.sin(a) * r1, B + 3.6)], [(0, 1, 2)], gold)
    cyl((0, PH + 1.85, B + 3.4), (0, PH + 1.85, B + 3.62), .75, gold, n=40); text('C', 0, PH + 2.0, B + 3.66, .9, teal, ext=.02)
    # side walls: fluted pilasters, sconces, two boxes and a curved balcony each side
    X = 11.8
    for s in (-1, 1):
        box(s * (X + .2), FL, -5, .4, 14, 30, teal, bevel=0)
        for z in (-14.5, -10.0, -5.5, -1.0, 3.5):
            box(s * (X - .15), FL, z, .5, 13, 1.1, cream, bevel=.03); [cyl((s * (X - .42), FL + .5, z - .4 + k * .2), (s * (X - .42), 11, z - .4 + k * .2), .07, cream, n=8) for k in range(5)]; box(s * (X - .3), 2.6, z, .8, .25, 1.3, gold)
            o = lathe(s * (X - .55), 3.6, z, [(.05, 0), (.30, .25), (.42, .75), (.40, .78), (.1, .3)], mat('sco', '#ffd38a', .4, emit=6)); point(s * (X - 1.0), 4.5, z, 75, '#ffbe6a', .15)
        bx = X - 2.1; box(s * (X - .9), 3.0, -5.2, 2.4, .35, 20.5, cream, bevel=.05); box(s * bx, 3.2, -5.2, .22, .85, 20.5, cream, bevel=.04); box(s * bx, 4.05, -5.2, .34, .10, 20.6, gold); [box(s * (bx - .10), 3.35, -14.6 + k * 1.05, .10, .52, .72, gold if k % 2 else mat('panel', '#7a1720', .6), bevel=.03) for k in range(19)]
        [ball(s * (bx - .14), 3.12, -15 + k * .7, .06, MATS['dbulb'], seg=8) for k in range(29)]
    # ceiling dome, chandelier
    ce = mat('ceil', '#1b3f46', .8, col2='#12313a', nscale=1); box(0, 13, -5, 26, .3, 32, ce, bevel=0)
    for k in range(5): 
        r_ = 6.2 - k * 1.1; vs = [(math.cos(i / 64 * 6.283) * q, 12.9 - k * .10, -8 + math.sin(i / 64 * 6.283) * q) for i in range(64) for q in (r_ - .28, r_)]; mesh('rng', vs, [(2 * i, 2 * i + 1, (2 * i + 3) % 128, (2 * i + 2) % 128) for i in range(64)], gold if k % 2 == 0 else cream)
    cry = mat('cry', '#ffe6b8', .1, emit=9)
    for r_, y, m_ in ((1.35, 9.4, 30), (.95, 8.9, 22), (.5, 8.4, 12)):
        wire([(math.cos(i / 40 * 6.283) * r_, y, -8 + math.sin(i / 40 * 6.283) * r_) for i in range(41)], .05, gold)
        for i in range(m_): a = i / m_ * 6.283; cyl((math.cos(a) * r_, y, -8 + math.sin(a) * r_), (math.cos(a) * r_ * .97, y - .42, -8 + math.sin(a) * r_ * .97), .035, cry, .012, n=6)
    cyl((0, 9.4, -8), (0, 13, -8), .05, gold); point(0, 9.2, -8, 1500, '#ffd9a0', .8)
    # audience: stalls in red seats facing the ring, and the balconies
    who = ALL[:4 if A.quick else 11]; S1 = crowd(who, ['sit', 'sitclap', 'situp']); S2 = crowd(who, ['stand', 'clap', 'up'])
    stand(S1, 0, -6.2, 0, 7, 30, .10, .20, 1.0, .62, .92, '#4b1015', '#a81c26', gapat=(-6.5, 6.5)) if False else None
    for r_ in range(8):
        y, z = FL + r_ * .17, -6.0 - r_ * .98; box(0, FL, z - .3, 22, .05 + r_ * .17, 1.0, MATS['carpet'], bevel=0)
        for k in range(33):
            x = (k - 16) * .62
            if abs(abs(x) - 6.6) < .62: continue
            box(x, y + .38, z - .02, .52, .10, .46, vel, bevel=.03); box(x, y + .42, z - .28, .52, .62, .10, vel, bevel=.04); box(x + .29, y + .2, z - .05, .05, .46, .42, dk)
            if R.random() < .93: [setattr(o, 'name', 'crowd') for o in copy(S1[R.randrange(len(S1))], x, y + .02, z - .10, rnd(-.25, .25), rnd(.94, 1.03))]
    for s in (-1, 1):
        for k in range(30): [setattr(o, 'name', 'crowd') for o in copy(S2[R.randrange(len(S2))], s * (X - 1.6 + (k % 2) * .5), 3.36, -14.6 + k * .62, -s * 1.571 + rnd(-.4, .4), rnd(.94, 1.04))]
        for r_ in range(3):
            for k in range(14): [setattr(o, 'name', 'crowd') for o in copy(S1[R.randrange(len(S1))], s * (5.6 + r_ * .9), FL + r_ * .15, -4.6 + k * .62, -s * 1.571 + rnd(-.3, .3), rnd(.94, 1.03))]
    for g in S1 + S2: [bpy.data.objects.remove(o) for o in g]
    ring('#d8c9a2', '#bda97c', '#7a1720', ('CHANDRA', 'TALKIES'), '#0f5a5f')
    rig = mat('rig', '#1a1a1d', .5, .5); [box(0, 6.6, z, 7.4, .12, .12, rig) for z in (-3.9, 2.4)]; [box(s * 3.7, 6.6, -.75, .12, .12, 6.4, rig) for s in (-1, 1)]
    for x in (-3, -1, 1, 3): 
        for z in (-3.9, 2.4): cyl((x, 6.55, z), (x * .95, 6.15, z * .92), .16, rig, .20); spot(x * .95, 6.1, z * .92, (x * .3, 0, -.75), 620, 52, '#ffe9c8', .5, .15)
    for s in (-1, 1): spot(s * 7, 9, 2, (s * 2.5, 4, B), 2400, 60, '#ffb070', .8, .4)
    for k in range(17): x = -7.6 + k * .95; ball(x, SY + .10, B + 3.2, .09, MATS['dbulb'], seg=8); point(x, SY + .3, B + 2.9, 22, '#ffb860', .1)
    area(0, 7, -6, (0, FL, -9), 14, 6, 220, '#ffcf9a'); sky('#0a0708', '#120b0c', '#1a1011', .3); return dict(ex=.25, glow=.18, clamp=5)

# ======================================================================== the National Arena
def arena():
    quad(-60, FL, -60, 60, FL, 30, mat('afl', '#0f1218', .25, col2='#1a1f28', nscale=.4, coat=.4)); dk = mat('adk', '#0c0f15', .5, .3); who = ALL[:4 if A.quick else 11]; P = crowd(who, ['up', 'clap', 'stand', 'one']); S1 = crowd(who, ['sit', 'sitclap', 'situp']); q = A.quick
    # floor seats, then raked stands on three sides and an upper tier
    for r_ in range(5):
        for k in range(36): x = (k - 17.5) * .60; copy(S1[R.randrange(len(S1))], x, FL + .02, -6.6 - r_ * .95, rnd(-.25, .25), rnd(.94, 1.03)); box(x, FL + .40, -6.6 - r_ * .95, .46, .06, .44, dk, bevel=0)
        for s in (-1, 1):
            for k in range(18): copy(S1[R.randrange(len(S1))], s * (5.8 + r_ * .95), FL + .02, -5.6 + k * .60, -s * 1.571 + rnd(-.25, .25), rnd(.94, 1.03))
    for o in bpy.data.objects:
        if o.name.startswith('person') or o.name.startswith('crowd'): o.name = 'crowd'
    rows, rows2 = (6, 4) if q else (13, 11)
    def end(cx, cz, ry, n):
        c, s = math.cos(ry), math.sin(ry); stand(P, cx, cz, ry, rows, n, .6, .45, .84, .60, .95, '#1c212b', '#22406a', True, [g * 9.6 for g in range(-6, 7)]); d = rows * .84 + 1.2
        o = box(0, 0, 0, n * .6 + 4, 1.0, .3, mat('rib', '#101a33', .3), bevel=0); o.location = V(cx - d * s, 7.6, cz - d * c); o.rotation_euler = Euler((0, 0, ry))
        for k in range(int(n * .6 / 7.6)): u = (k - (int(n * .6 / 7.6) - 1) / 2) * 7.6; text(('NATIONAL FINAL', 'POWER PUNCH')[k % 2], cx + u * c - (d - .2) * s, 7.6, cz - u * s - (d - .2) * c, .74, mat('ribl' + str(k % 2), ('#ffb21f', '#ff5a36')[k % 2], .4, emit=5), ry=ry, ext=.002)
        stand(P, cx - d * s, cz - d * c, ry, rows2, n, 8.3, .60, .84, .60, .93, '#161a22', '#22406a', True, [g * 9.6 for g in range(-6, 7)])
    end(0, -15, 0, 60 if q else 92); end(-15.5, -4, math.pi / 2, 40 if q else 66); end(15.5, -4, -math.pi / 2, 40 if q else 66)
    # phone lights in the stands
    ph = mat('phl', '#eaf4ff', .4, emit=90)
    for k in range(150): s = R.randrange(3); a = rnd(0, 1); y = 1.6 + a * 13.5 + 1.4; d = a * 19; x, z = (rnd(-24, 24), -14.8 - d) if s == 0 else ((-15.3 - d, rnd(-20, 8)) if s == 1 else (15.3 + d, rnd(-20, 8))); ball(x, y, z, .05, ph, seg=6)
    for g in P + S1: [bpy.data.objects.remove(o) for o in g]
    # lighting truss over the ring, hanging screens, beams of light
    tr = mat('truss', '#8a9098', .3, .9); H = 7.2; W = 5.2
    def truss(a, b):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); up = Vector((0, 1, 0)); sd = d.cross(up).normalized() * .2; u = up * .2; n = int((b - a).length / .5); C = [a + sd + u, a - sd + u, a + sd - u, a - sd - u]
        for c in C: cyl(tuple(c), tuple(c + (b - a)), .03, tr, n=8)
        for k in range(n): p0, p1 = a + d * (k * .5), a + d * (k * .5 + .5); cyl(tuple(p0 + sd + u), tuple(p1 + sd - u), .015, tr, n=6); cyl(tuple(p0 - sd - u), tuple(p1 - sd + u), .015, tr, n=6); cyl(tuple(p0 - sd + u), tuple(p1 + sd + u), .015, tr, n=6)
    for a, b in (((-W, H, -W - .7), (W, H, -W - .7)), ((-W, H, W - .7), (W, H, W - .7)), ((-W, H, -W - .7), (-W, H, W - .7)), ((W, H, -W - .7), (W, H, W - .7)), ((-14, 13.4, -13), (14, 13.4, -13))): truss(a, b)
    can = mat('can', '#111318', .4, .5); lens = mat('lens', '#fff4df', .3, emit=120)
    def lamp(x, y, z, t, p, deg, c='#fff1dc'):
        a = Vector((x, y, z)); d = (Vector(t) - a).normalized(); cyl(tuple(a), tuple(a + d * .42), .13, can, .17); cyl(tuple(a + d * .42), tuple(a + d * .425), .15, lens if c == '#fff1dc' else mat('lens' + c, c, .3, emit=90)); e = a + d * .5; spot(*e, t, p, deg, c, .5, .12)
    for k in range(6): x = -4.5 + k * 1.8; lamp(x, H - .3, -W - .7, (x * .2, 0, -.75), 190, 46); lamp(x, H - .3, W - .7, (x * .2, .3, -.75), 210, 46)
    for s in (-1, 1): [lamp(s * W, H - .3, -4.4 + k * 1.9, (0, 0, -.75), 130, 46) for k in range(4)]
    for k, c in enumerate(('#ff6a3a', '#3a8aff', '#ffb23a', '#3a8aff', '#ff6a3a')): lamp(-10 + k * 5, 13.0, -13, (-12 + k * 6, 4, -24), 9000, 60, c)
    for s in (-1, 1):
        for z in (-12, -2): spot(s * 12, 13, z, (s * 24, 5, z), 9000, 90, '#5f8fff' if z < -5 else '#ff8a5a', .8, .5)
    scr = mat('ascr', '#d8341c', .3, emit=1.6, col2='#ff9a2a', nscale=.35, lo=.35, hi=.65); 
    for s in (-1, 1): box(s * 9.6, 6.6, -14.0, 6.6, 3.7, .3, dk, ry=-s * .25); o = box(s * 9.6 - s * -.05, 6.72, -13.82, 6.3, 3.46, .02, scr, ry=-s * .25, bevel=0); text('FINAL', s * 9.6 + s * -.06, 8.75, -13.78, 1.7, mat('astx', '#fff4dc', .4, emit=5), ry=-s * .25); text('NEW DELHI', s * 9.6 + s * -.06, 7.3, -13.78, .8, MATS['astx'], ry=-s * .25)
    box(0, 7.4, -14.2, 8.6, 4.4, .3, dk); box(0, 7.55, -14.03, 8.3, 4.1, .02, mat('ascr2', '#12244a', .3, emit=1.0, col2='#2a4c9a', nscale=.3), bevel=0); text('POWER', 0, 10.45, -13.98, 1.75, mat('astg', '#ffc02a', .4, emit=6)); text('PUNCH', 0, 8.7, -13.98, 1.75, MATS['astg'])
    for x in (-10, -3, 3, 10): cyl((x, 11, -14.1), (x, 22, -14.1), .03, can, n=6)
    # ringside tables, cameras
    for x in (-2.6, 0, 2.6): box(x, FL, -5.25, 2.3, .78, .6, mat('tbl', '#16305a', .6)); [box(x + d, FL + .78, -5.2, .42, .26, .03, mat('mon', '#9fd0ff', .3, emit=1.4), bevel=0) for d in (-.6, .5)]
    ring('#2b5288', '#234472', '#14305c', ('NATIONAL', 'FINAL'), '#f2ead8'); sky('#05060a', '#080b14', '#0b0f1a', .4); area(0, 9, -9, (0, FL, -11), 20, 6, 500, '#8fb0ff'); return dict(ex=.10, glow=.24, clamp=4)

# ---------- camera: the boxer's eyes
def camera():
    c = cam(); c.location = V(0, 1.55, 1.25); c.rotation_euler = Euler((math.radians(90 - 5), 0, 0)); c.data.sensor_fit = 'HORIZONTAL'; c.data.angle = math.radians(HFOV); return c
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
    np.clip(a[..., 0], 1 / 4000, 1 / .3).astype('<f2').tofile(f'{out}/{name}.depth'); ((a[..., 1] > .5) * 255).astype(np.uint8).tofile(f'{out}/{name}.crowd')
    for x in hid: x.hide_render = False
    vl.material_override = None; cy.samples, cy.use_denoising, cy.pixel_filter_type, cy.filter_width, s.world, cy.sample_clamp_indirect, cy.sample_clamp_direct = old; s.view_settings.exposure = ex; cy.film_exposure = fe
reset(); o = dict(ice=ice, dock=dock, talkies=talkies, arena=arena)[A.place](); tmp = '/tmp/rpp'; os.makedirs(tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True)
print('built %.0fs' % (time.time() - L.T0), len(bpy.data.objects), flush=True)
w = 1200 if A.quick else A.w; setup(12 if A.quick else A.spp, o.get('ex', 0), clamp=o.get('clamp', 6))
for v in (['k', 'env'] if A.view == 'all' else A.view.split(',')):
    if v == 'env':
        c = cam(); c.data.type = 'PANO'
        try: c.data.panorama_type = 'EQUIRECTANGULAR'
        except Exception: c.data.cycles.panorama_type = 'EQUIRECTANGULAR'
        c.location = V(0, 1.3, -.1); c.rotation_euler = Euler((math.pi / 2, 0, 0)); bpy.context.scene.cycles.samples = 48; render(f'{tmp}/{A.place}_e.exr', 512, 256); save(np.clip(pixels(f'{tmp}/{A.place}_e.exr'), 0, 60), f'{A.out}/{A.place}.hdr', 'HDR'); continue
    camera(); render(f'{tmp}/{A.place}_{v}.exr', w, int(w / ASPECT)); a = pixels(f'{tmp}/{A.place}_{v}.exr'); save(glare(a, amt=o['glow']), f'{A.out}/{A.place}.webp', 'WEBP', 84)
    if not A.quick: grid(A.place, v, A.out)
print('done %.0fs' % (time.time() - L.T0), flush=True)
