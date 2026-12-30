"""The fairground around the table in Marble Mela, built and path-traced in Blender's Cycles (pip install bpy).
Four times of the same fair: morning (tents going up), lane (toy stalls in the afternoon), wheel (blue hour), night (the last night).
Each one becomes a 360 degree picture seen from the toy maker's table, used as the backdrop, the light and what the glass marble reflects.
Helpers come from ../../smash-adda/tools/scene_lib.py; the visitors are the people of Smash Adda and Safe Hands.

  python mela.py morning|lane|wheel|night --out ../img [--quick]"""
import argparse, sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../../smash-adda/tools')
from scene_lib import *
import scene_lib as L
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='../img'); ap.add_argument('--w', type=int, default=3072); ap.add_argument('--spp', type=int, default=40); ap.add_argument('--quick', action='store_true'); A = ap.parse_args()
rnd = R.uniform; P = A.place; LIT = P in ('wheel', 'night'); reset()
RED, YEL, TEAL, PINK, BLUE, GRN, ORG, CRM = '#c8281e', '#f0ae1c', '#138a86', '#d8437f', '#23579e', '#2f8a45', '#e2691b', '#f1e6cc'
def bulb(c='#ffb65a', e=40): return mat('bulb' + c, c, .4, emit=e)
def cloth(c): return mat('cl' + c, c, .85, col2=tuple(x * .72 for x in rgb(c)), nscale=2.5, bump=.15, bscale=60)
wood = lambda: mat('wood', '#5d3a20', .6, col2='#8a5c34', kind='wave', nscale=1.6, stretch=(1, 1, .12), lo=.1, hi=.9)
steel = lambda: mat('steel', '#8d949c', .4, .8)

def drop(g): [bpy.data.objects.remove(o) for o in g]
def once(fn, places):
    g = group(fn); [copy(g, *p) for p in places]; drop(g)

def awning(w, d, y0, y1, c1, c2, n=12, val=.28):
    """striped cloth roof sloping to the front, with a scalloped edge"""
    for k in range(n):
        x0, x1 = -w / 2 + w * k / n, -w / 2 + w * (k + 1) / n; m = cloth(c1 if k % 2 else c2); vs = []; N_ = 6
        for i in range(N_ + 1):
            t = i / N_; y = y1 + (y0 - y1) * t - .12 * math.sin(math.pi * t); vs += [(x0, y, -d / 2 + d * t), (x1, y, -d / 2 + d * t)]
        fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(N_)]; b = len(vs); xm = (x0 + x1) / 2; z = d / 2
        vs += [(x0, y0, z), (x1, y0, z), (x1, y0 - val * .55, z + .02), (x1 - (x1 - x0) * .25, y0 - val * .9, z + .03), (xm, y0 - val, z + .03), (x0 + (x1 - x0) * .25, y0 - val * .9, z + .03), (x0, y0 - val * .55, z + .02)]; fs.append(tuple(range(b, b + 7))); mesh('awn', vs, fs, m)

def pinwheel(x, y, z, r, a, b, turn=0):
    for k in range(6):
        t = turn + k * math.pi / 3; u = lambda q, s: (x + math.cos(t + q) * r * s, y + math.sin(t + q) * r * s, z + (.05 if q else 0)); mesh('pw', [(x, y, z), u(0, 1), u(.5, .75)], [(0, 1, 2)], mat('pw' + (a if k % 2 else b), a if k % 2 else b, .3, coat=.4))
    ball(x, y, z + .03, r * .13, mat('pwc', YEL, .3), seg=8)
def goods(w, seed):
    """a counter full of lacquered toys"""
    q = random.Random(seed); cols = [RED, YEL, TEAL, PINK, BLUE, GRN, ORG]; lac = lambda c: mat('lac' + c, c, .22, coat=.8)
    n = int(w / .2)
    for r_ in range(3):
        for k in range(n):
            x = -w / 2 + .15 + (w - .3) * k / n + q.uniform(-.03, .03); z = .12 - r_ * .2; y = .92 + r_ * .13; c = lac(q.choice(cols)); c2 = lac(q.choice(cols)); t = q.randrange(4); s = q.uniform(.8, 1.2)
            if t == 0: lathe(x, y, z, [(0, 0), (.05 * s, .06 * s), (.075 * s, .11 * s), (.03 * s, .14 * s), (.012, .2 * s), (0, .2 * s)], c, 12)
            elif t == 1: ball(x, y + .07 * s, z, .07 * s, c, seg=12)
            elif t == 2: lathe(x, y, z, [(.06 * s, 0), (.07 * s, .08 * s), (.03 * s, .12 * s)], c, 12); ball(x, y + .16 * s, z, .05 * s, c2, seg=10)
            else:
                for i in range(4): lathe(x, y + i * .04, z, [(0, 0), (.075 - i * .015, 0), (.075 - i * .015, .036), (0, .036)], [c, c2][i % 2], 12)
def stall(w, c1, c2, seed, things=True):
    def f():
        d = 1.9; wd = wood()
        for sx in (-1, 1): cyl((sx * (w / 2 - .06), 0, d / 2 - .1), (sx * (w / 2 - .06), 2.42, d / 2 - .1), .035, wd, n=8); cyl((sx * (w / 2 - .06), 0, -d / 2 + .1), (sx * (w / 2 - .06), 2.95, -d / 2 + .1), .035, wd, n=8)
        awning(w + .3, d + .5, 2.35, 3.0, c1, c2, max(8, int(w * 4))); box(0, 0, .35, w - .1, .88, .8, cloth(c1), bevel=.02); box(0, .88, .35, w, .035, .9, wd); box(0, 0, -d / 2, w, 2.7, .03, cloth('#5a2c3a' if seed % 2 else '#24485a'), bevel=0)
        for k in range(int(w * 5)): x = -w / 2 + (k + .5) / 5; box(x, .02, .755, .012, .82, .01, cloth(c2), bevel=0)
        if things: goods(w - .2, seed); [box(0, 1.05 + i * .2, .2 - i * .2 - .2, w - .2, .02, .2, wd) for i in range(3)]
        q = random.Random(seed)
        for k in range(int(w / .32)):
            x = -w / 2 + .3 + k * .32; t = q.randrange(3); y = q.uniform(1.75, 1.95); c = q.choice([RED, YEL, TEAL, PINK, BLUE, GRN]); cyl((x, 2.4, .7), (x, y, .7), .004, wd, n=4)
            if t == 0: pinwheel(x, y, .72, .13, c, CRM, q.random() * 2)
            elif t == 1: ball(x, y - .08, .7, .085, mat('lac' + c, c, .22, coat=.8), seg=12)
            else: lathe(x, y - .2, .7, [(0, 0), (.09, .03), (.10, .12), (.05, .2), (0, .2)], mat('lac' + c, c, .22, coat=.8), 12)
        if LIT:
            for k in range(int(w / .45)): x = -w / 2 + .25 + k * .45; ball(x, 2.27, d / 2 + .12, .035, bulb(), seg=8)
            point(0, 2.1, .5, 60, '#ffb65e', .15); area(0, 2.3, 1.0, (0, 1, .3), w * .8, .3, 45, '#ffc070')
    return f

def giant_wheel(x, z, r, ry=0, spin=.1, n=12):
    def f():
        s = steel(); white = mat('wsteel', '#d9d4c8', .4, .2); cy = r + 1.6; cg = [RED, YEL, TEAL, PINK, BLUE, ORG]
        for dz in (-.7, .7):
            ring = [(math.cos(a) * r, cy + math.sin(a) * r, dz) for a in [i / 72 * 2 * math.pi for i in range(73)]]; wire(ring, .07, white); wire([(a * .62, cy + (b - cy) * .62, c) for a, b, c in ring], .045, white)
            for k in range(n * 2):
                a = spin + k * math.pi / n; cyl((0, cy, dz * .6), (math.cos(a) * r, cy + math.sin(a) * r, dz), .035, white, n=6)
                if k % 2 == 0: a2 = a + math.pi / n; cyl((math.cos(a) * r * .62, cy + math.sin(a) * r * .62, dz), (math.cos(a2) * r, cy + math.sin(a2) * r, dz), .025, white, n=5)
            for sx in (-1, 1): cyl((sx * r * .52, 0, dz * 2.4), (0, cy, dz * 1.4), .13, mat('wleg', RED if sx < 0 else RED, .45, .1), n=10)
        cyl((0, cy, -1.3), (0, cy, 1.3), .28, s); ball(0, cy, 1.25, .75, mat('hub', YEL, .3, emit=2.5 if LIT else 0), sz=.35)
        for k in range(n):
            a = spin + k * 2 * math.pi / n; gx, gy = math.cos(a) * r, cy + math.sin(a) * r; c = cg[k % 6]; m = mat('gon' + c, c, .35, coat=.4); cyl((gx, gy, -.75), (gx, gy, .75), .05, s, n=6)
            lathe(gx, gy - 1.55, 0, [(0, 0), (.45, .02), (.66, .2), (.70, .62), (.66, .62), (.6, .2), (0, .1)], m, 20); [cyl((gx + q * .6, gy - .95, 0), (gx + q * .2, gy - .1, 0), .02, s, n=5) for q in (-1, 1)]; lathe(gx, gy - .32, 0, [(.82, 0), (.45, .2), (0, .38)], mat('gonr' + c, CRM, .5), 20)
        if LIT:
            bc = [bulb('#ffb347', 46), bulb('#ff4f7d', 36), bulb('#35d8d0', 34), bulb('#ffe08a', 46)]
            for dz in (-.8, .8):
                for k in range(96): a = k / 96 * 2 * math.pi; ball(math.cos(a) * r, cy + math.sin(a) * r, dz, .085, bc[k // 8 % 4], seg=6)
                for k in range(n):
                    a = spin + k * 2 * math.pi / n
                    for i in range(1, 13): ball(math.cos(a) * r * i / 13, cy + math.sin(a) * r * i / 13, dz, .06, bc[(k + (i > 7)) % 4], seg=6)
            for k in range(6): a = k * math.pi / 3; point(math.cos(a) * r * .7, cy + math.sin(a) * r * .7, 2.4, 900, ['#ffb347', '#ff6a8d', '#53d8d0'][k % 3], .8)
    g = group(f); copy(g, x, 0, z, ry); drop(g)

def carousel(x, z, r=4.2):
    def f():
        n = 16; box(0, 0, 0, .1, .1, .1, wood()); lathe(0, 0, 0, [(0, .0), (r, 0), (r, .4), (0, .4)], mat('cbase', RED, .4, coat=.3), 48); lathe(0, .4, 0, [(.7, 0), (.6, 3.2), (0, 3.2)], mat('ccore', YEL, .35, coat=.4), 24)
        for k in range(n):
            a0, a1 = k / n * 2 * math.pi, (k + 1) / n * 2 * math.pi; m = cloth([RED, CRM][k % 2]); q = lambda a, rr, y: (math.cos(a) * rr, y, math.sin(a) * rr); mesh('ct', [q(a0, r + .3, 3.5), q(a1, r + .3, 3.5), q(a1, .3, 5.6), q(a0, .3, 5.6)], [(0, 1, 2, 3)], m); am = (a0 + a1) / 2; mesh('cv', [q(a0, r + .3, 3.5), q(a1, r + .3, 3.5), q(a1, r + .32, 3.2), q(am, r + .32, 3.0), q(a0, r + .32, 3.2)], [(0, 1, 2, 3, 4)], cloth([YEL, TEAL][k % 2]))
            if LIT: ball(*q(a0, r + .36, 3.52), .07, bulb(), seg=6); ball(*q(am, r + .36, 3.52), .07, bulb('#ff5f86', 34), seg=6)
        for k in range(10):
            a = k / 10 * 2 * math.pi; rr = r * .78; hx, hz = math.cos(a) * rr, math.sin(a) * rr; y = 1.35 + .3 * math.sin(k * 2.2); c = [CRM, PINK, TEAL, YEL, BLUE][k % 5]; m = mat('hr' + c, c, .3, coat=.6); tx, tz = -math.sin(a), math.cos(a); cyl((hx, .4, hz), (hx, 3.5, hz), .03, mat('brass', '#d3a03c', .25, 1), n=8)
            ball(hx, y, hz, .3, m, sy=.8, sx=1 + abs(tx) * .7, sz=1 + abs(tz) * .7, seg=14); cyl((hx + tx * .4, y + .1, hz + tz * .4), (hx + tx * .62, y + .62, hz + tz * .62), .14, m, .1, n=10); cyl((hx + tx * .58, y + .62, hz + tz * .58), (hx + tx * .9, y + .48, hz + tz * .9), .12, m, .07, n=10)
            for s_ in (-1, 1):
                for u in (-.35, .35): cyl((hx + tx * u + math.cos(a) * s_ * .15, y - .1, hz + tz * u + math.sin(a) * s_ * .15), (hx + tx * (u + .2) + math.cos(a) * s_ * .15, y - .65, hz + tz * (u + .2) + math.sin(a) * s_ * .15), .05, m, n=6)
        lathe(0, 5.55, 0, [(.35, 0), (.2, .3), (.08, .5), (0, 1.0)], mat('brass'), 16)
        if LIT: [point(math.cos(k * 1.26) * 2.4, 3.1, math.sin(k * 1.26) * 2.4, 130, '#ffb65e', .3) for k in range(5)]
    g = group(f); copy(g, x, 0, z, .3); drop(g)

def tent(x, z, r, h, c1, c2, n=20):
    for k in range(n):
        a0, a1 = k / n * 2 * math.pi, (k + 1) / n * 2 * math.pi; m = cloth(c1 if k % 2 else c2); pr = [(r, 0), (r * 1.0, h * .42), (r * .55, h * .62), (r * .2, h * .85), (.05, h)]; vs = [(x + math.cos(a) * rr, y, z + math.sin(a) * rr) for rr, y in pr for a in (a0, a1)]; mesh('tent', vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(4)], m, False)
    cyl((x, h, z), (x, h + 1.6, z), .04, wood(), n=6); mesh('fl', [(x, h + 1.6, z), (x, h + 1.0, z), (x + 1.2, h + 1.25, z + .2)], [(0, 1, 2)], cloth(YEL))
    if LIT: [ball(x + math.cos(k / 40 * 6.283) * (r + .05), h * .43, z + math.sin(k / 40 * 6.283) * (r + .05), .09, bulb(['#ffb347', '#ff4f7d', '#35d8d0'][k % 3], 36), seg=6) for k in range(40)]

def bunting(a, b, s=.6, n=26):
    p = sag(a, b, s, n); wire(p, .006, mat('str', '#e8e0cc', .8)); cs = [RED, YEL, TEAL, PINK, BLUE, ORG]
    for k in range(1, n): x, y, z = p[k]; dx, dz = (p[k][0] - p[k - 1][0]) * .42, (p[k][2] - p[k - 1][2]) * .42; mesh('bf', [(x - dx, y, z - dz), (x + dx, y, z + dz), (x + .02, y - .3, z + .04)], [(0, 1, 2)], cloth(cs[k % 6]))
def lights(a, b, s=.7, n=22, cs=('#ffb347',), e=44):
    p = sag(a, b, s, n * 2); wire(p, .008, mat('wirek', '#111111', .7)); [ball(p[k][0], p[k][1] - .07, p[k][2], .05, bulb(cs[k // 2 % len(cs)], e), seg=8) for k in range(1, n * 2, 2)]
def balloons(x, z, seed=1, n=26, h=2.5):
    q = random.Random(seed); cyl((x, 0, z), (x, h, z), .02, wood(), n=6); cs = [RED, YEL, TEAL, PINK, BLUE, GRN, ORG]
    for k in range(n):
        u = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized() * q.uniform(.35, .75); c = q.choice(cs); bx, by, bz = x + u.x, h + .55 + u.y * .9, z + u.z; ball(bx, by, bz, .19, mat('bal' + c, c, .12, coat=.6, trans=.12), sy=1.18, seg=16); cyl((bx, by - .22, bz), (x, h - .2, z), .003, mat('str'), n=3)

DOWN = dict(armL=(0, 0, -.75), armR=(0, 0, .75))
POSE = dict(stand=dict(DOWN, foreL=(-.2, 0, 0), foreR=(-.2, 0, 0)), clap=dict(armL=(-.7, 0, -.7), armR=(-.7, 0, .7), foreL=(-.9, -.6, 0), foreR=(-.9, .6, 0)), hips=dict(armL=(.35, 0, -.55), armR=(.35, 0, .55), foreL=(-.4, -1.3, -.6), foreR=(-.4, 1.3, .6)), hold=dict(armL=(0, 0, -.75), armR=(-.5, 0, .7), foreL=(-.2, 0, 0), foreR=(-1.5, 0, 0)), walk=dict(DOWN, thighL=(-.38, 0, 0), shinL=(.1, 0, 0), thighR=(.3, 0, 0), shinR=(.45, 0, 0), foreL=(-.3, 0, 0), foreR=(-.3, 0, 0)))
def folk(n, pose):
    p = next(q for q in (f'{HERE}/../../smash-adda/models/{n}.glb', f'{HERE}/../../safe-hands/models/{n}.glb') if os.path.exists(q)); g = person(p, 0, 0, 0, 0, POSE[pose])
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in g: o.select_set(True)
    bpy.context.view_layer.objects.active = g[0]; bpy.ops.object.join(); return [bpy.context.view_layer.objects.active]
def visitors(n, zone, seed=3):
    names = ['dida', 'ghosh', 'mishti', 'riju', 'tina', 'montu', 'anvi', 'norbu', 'tino', 'bablu', 'zelia', 'tamang'][:3 if A.quick else 12]; ps = list(POSE); G = [folk(k, ps[i % 5]) for i, k in enumerate(names)] + [folk(k, ps[(i + 3) % 5]) for i, k in enumerate(names)]; q = random.Random(seed); got = []
    for _ in range(n * 20):
        if len(got) >= n: break
        x, z, ry = zone(q)
        if math.hypot(x, z) < 4.5 or any(math.hypot(x - a, z - b) < .55 for a, b in got): continue
        got.append((x, z)); copy(q.choice(G), x, 0, z, ry, q.uniform(.93, 1.05))
    for g in G: drop(g)

def ground(a, b, wet=False):
    m = mat('ground', a, .9 if not wet else .45, col2=b, nscale=.35, bump=.5, bscale=9, coat=.0 if not wet else .35, lo=.3, hi=.7); quad(-160, 0, -160, 160, 0, 160, m)
    q = random.Random(4); cs = [mat('lit' + c, c, .9) for c in (CRM, PINK, YEL, '#8a6a3e')]
    for k in range(700): x, z = q.gauss(0, 11), q.gauss(-3, 11); s = q.uniform(.015, .05); a_ = q.random() * 6; mesh('bit', [(x, .006, z), (x + math.cos(a_) * s * 2, .008, z + math.sin(a_) * s * 2), (x + math.cos(a_ + 1) * s, .012, z + math.sin(a_ + 1) * s)], [(0, 1, 2)], cs[3 if q.random() < .7 else q.randrange(3)])
def horizon(c1, c2, seed=5, h=1.0):
    """a far line of trees and roofs"""
    q = random.Random(seed); m = mat('far', c1, .95, col2=c2, nscale=.3, bump=.6, bscale=3)
    for k in range(190): a = k / 190 * 6.283 + q.uniform(-.01, .01); d = q.uniform(75, 95); s = q.uniform(2.4, 5.6) * h; ball(math.cos(a) * d, s * .45, math.sin(a) * d, s, m, sy=q.uniform(.7, 1.25), seg=10)
def clouds(top, mid, low, c1, c2, strength, cover=.5, soft=.2):
    nt, r, bg = sky(top, mid, low, strength); Nn = nt.nodes.new; Lk = nt.links.new; tc = Nn('ShaderNodeTexCoord'); mp = Nn('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 3.6); Lk(tc.outputs['Generated'], mp.inputs[0]); n = Nn('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.3; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = .5; Lk(mp.outputs[0], n.inputs['Vector']); m = Nn('ShaderNodeValToRGB'); m.color_ramp.elements[0].position = cover; m.color_ramp.elements[1].position = cover + soft; Lk(n.outputs[0], m.inputs[0])
    sh = Nn('ShaderNodeValToRGB'); sh.color_ramp.elements[0].position = cover; sh.color_ramp.elements[0].color = (*rgb(c1), 1); sh.color_ramp.elements[1].position = min(1, cover + soft * 2); sh.color_ramp.elements[1].color = (*rgb(c2), 1); Lk(n.outputs[0], sh.inputs[0]); mx = Nn('ShaderNodeMix'); mx.data_type = 'RGBA'; Lk(m.outputs[0], mx.inputs[0]); Lk(r.outputs[0], mx.inputs[6]); Lk(sh.outputs[0], mx.inputs[7]); Lk(mx.outputs[2], bg.inputs[0])
def stalls(rows, seed=1):
    prs = [(RED, CRM), (TEAL, YEL), (PINK, CRM), (BLUE, YEL), (ORG, CRM), (GRN, CRM)]; G = [group(stall(2.9, *prs[i], i + seed)) for i in range(2 if A.quick else 6)]
    for i, (x, z, ry) in enumerate(rows): copy(G[i % len(G)], x, 0, z, ry)
    for g in G: drop(g)
def posts(ps, h=4.2):
    for x, z in ps: cyl((x, 0, z), (x, h, z), .05, wood(), n=8)
rowsL = [(-5.2, -4.2 - k * 3.3, math.pi / 2) for k in range(7)] + [(5.2, -4.2 - k * 3.3, -math.pi / 2) for k in range(7)]; back = [(-4.8 + k * 3.2, 7.5, math.pi) for k in range(4)]
pl = [(s * 3.35, z) for z in (2.5, -4, -10, -17, -24) for s in (-1, 1)]

def morning():
    ground('#8a6f4c', '#a98c63'); horizon('#4f6a55', '#7c9277', h=1.1); giant_wheel(4, -30, 10, .35); tent(-15, -30, 7.5, 9, RED, CRM); tent(18, -20, 5.5, 7.5, TEAL, CRM); tent(-20, -12, 5, 6.5, PINK, YEL); tent(-30, 6, 7, 8, YEL, CRM); tent(20, 24, 7, 8, PINK, CRM); carousel(-7, -14.5)
    stalls([(5.6, -6.4, -1.0), (8.2, -9.6, -.9), (8.6, -3, -1.4), (-8.2, -5.2, 1.1), (-9.4, -1.4, 1.4), (12, 2, -1.7), (-11, 4, 1.7), (3, 13, math.pi), (-4, 12, math.pi)], 1); [bunting((a[0], 4.1, a[1]), (b[0], 4.1, b[1]), .7) for a, b in (((-6, -9), (5, -11)), ((5, -11), (11, -6)), ((-6, -9), (-9, 1)), ((-7, 6), (6, 8)))]; posts([(-6, -9), (5, -11), (11, -6), (-9, 1), (-7, 6), (6, 8)]); balloons(3.7, -7.2, 2)
    for k in range(9): box(-2.6 + (k % 3) * .8 - 1, .0 + (k // 3) * .42, -7.6 - (k % 2) * .1, .7, .42, .5, wood(), ry=rnd(-.2, .2))
    visitors(8 if A.quick else 60, lambda q: ((lambda r, a: (math.sin(a) * r, -math.cos(a) * r, q.random() * 6))(q.uniform(5.2, 15), q.uniform(-1.7, 1.7))))
    clouds('#3f78b8', '#e8b48a', '#ffd2a0', '#d98a7a', '#ffe9d2', .95, .5, .24); sun((-.72, -.30, .52), 5.5, '#ffb877', .03); return dict(ex=.1, glow=.06)
def lane():
    ground('#9a7448', '#bb9364'); horizon('#3f6238', '#6d8a4a'); stalls(rowsL + back + [(-12, 2, 1.5), (12, 1, -1.6)], 2); giant_wheel(-15, -48, 10, -.2); tent(16, -46, 9, 10, PINK, CRM)
    posts(pl); [bunting((-3.35, 4.1, z), (3.35, 4.1, z2), .55, 22) for z, z2 in ((2.5, -4), (-4, -4), (-4, -10), (-10, -10), (-10, -17), (-17, -24))]; [bunting((-3.35, 4.1, z), (3.35, 4.1, z2), .55, 22) for z, z2 in ((-4, 2.5), (-10, -4), (-17, -10))]; balloons(-2.9, -6.3, 3, 30); balloons(2.7, -12.5, 7, 30); balloons(3.1, 4.6, 9)
    visitors(10 if A.quick else 60, lambda q: (q.uniform(-3.3, 3.3), -q.uniform(5, 30) if q.random() < .8 else q.uniform(4.6, 6), q.choice((0, math.pi, 1.2, -1.2)) + q.uniform(-.5, .5)))
    clouds('#2f74c0', '#8fbce0', '#e2dcc6', '#c9cfd8', '#ffffff', 1.15, .56, .16); sun((.52, -.72, .30), 11, '#ffdca8', .02); return dict(ex=.05, glow=.05)
def wheel():
    ground('#5a4433', '#77593e'); horizon('#101a2c', '#1c2942'); giant_wheel(1.5, -22.5, 10.5, .10); carousel(-12.5, -15); tent(15, -24, 6.5, 8.5, RED, CRM); tent(-26, -30, 7, 9, YEL, CRM); stalls([(8.0, -7.5, -.95), (10, -3.5, -1.4), (10, 1, -1.6), (-9, -4.5, 1.2), (-10, .5, 1.6)] + back, 3)
    ps = [(-5.5, -7), (5.5, -8), (-7, 3), (7, 4), (-6, -15), (9, -14)]; posts(ps); c = ('#ffb347', '#ff5f86', '#35d8d0', '#ffe08a'); [lights((a[0], 4.1, a[1]), (b[0], 4.1, b[1]), .8, 20, c if i % 2 else c[:1]) for i, (a, b) in enumerate(((ps[0], ps[1]), (ps[0], ps[2]), (ps[1], ps[3]), (ps[4], ps[5]), (ps[4], ps[0]), (ps[2], ps[3]), (ps[1], ps[5])))]; balloons(4.3, -6.2, 5)
    visitors(10 if A.quick else 70, lambda q: ((lambda r, a: (math.sin(a) * r, -math.cos(a) * r, q.random() * 6))(q.uniform(5, 14), q.uniform(-1.9, 1.9))))
    clouds('#0d1f4f', '#3d4f95', '#ff8f5e', '#5a4080', '#ff9d7a', .62, .5, .25); area(-5, 9, 8, (0, 0, -6), 8, 8, 260, '#7f93e0'); return dict(ex=.35, glow=.11)
def night():
    ground('#3b2f2b', '#54423a', True); horizon('#080c18', '#0f1626'); giant_wheel(-9, -30, 11, .2, .22); carousel(11, -17); tent(26, -34, 8, 10, BLUE, CRM); tent(-30, -14, 7, 9, RED, CRM); stalls([(-7.5, -7.5, 1.0), (-9.5, -3.6, 1.35), (-9.5, .6, 1.6), (8.6, -5.5, -1.1), (9.6, -1.4, -1.5)] + back, 4)
    ps = [(-5, -6.5), (5.5, -7), (-6.5, 3), (6.5, 4), (-3, -16), (6, -14)]; posts(ps, 4.6); c = ('#ffb347', '#ff4f7d', '#35d8d0', '#ffe08a', '#9a6bff'); [lights((a[0], 4.5, a[1]), (b[0], 4.5, b[1]), .8, 24, c) for a, b in ((ps[0], ps[1]), (ps[0], ps[2]), (ps[1], ps[3]), (ps[4], ps[5]), (ps[4], ps[0]), (ps[2], ps[3]), (ps[1], ps[5]), (ps[0], ps[3]))]
    q = random.Random(8)
    for k in range(46):      # paper lanterns let go into the sky
        a = q.uniform(-1.5, 1.5); d = q.uniform(16, 50); y = q.uniform(8, 40); s = q.uniform(.9, 1.5); lathe(math.sin(a) * d, y, -math.cos(a) * d, [(.34 * s, 0), (.5 * s, .5 * s), (.42 * s, 1.0 * s), (0, 1.15 * s)], mat('sl', '#ff9a3c', .8, emit=7), 12)
    for x, y, z, c, r in ((-34, 44, -78, '#ff4f7d', 13), (24, 50, -80, '#ffc04a', 15), (4, 62, -90, '#35d8d0', 10), (52, 34, -60, '#b58aff', 9)):      # fireworks
        for k in range(170):
            u = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized(); r0 = r * q.uniform(.5, .62); r1 = r * q.uniform(.85, 1.05); f = lambda t: (x + u.x * t, y + u.y * t - (t / r) ** 2 * 1.6, z + u.z * t); wire([f(r0 + (r1 - r0) * i / 4) for i in range(5)], .06, bulb(c, 9)); ball(*f(r1), .16, bulb(c, 40), seg=6)
    visitors(10 if A.quick else 74, lambda q: ((lambda r, a: (math.sin(a) * r, -math.cos(a) * r, q.random() * 6))(q.uniform(5, 14), q.uniform(-1.9, 1.9))))
    sky('#050914', '#0c1433', '#2a2350', .8); area(5, 9, 8, (0, 0, -6), 8, 8, 170, '#6f7fe0'); return dict(ex=.35, glow=.13)

o = globals()[P](); print('built %.0fs' % (time.time() - L.T0), len(bpy.data.objects), flush=True); os.makedirs(A.out, exist_ok=True)
setup(10 if A.quick else A.spp, o['ex'], clamp=4); s = bpy.context.scene; s.view_layers[0].use_pass_z = False
c = cam(); c.data.type = 'PANO'
try: c.data.panorama_type = 'EQUIRECTANGULAR'
except Exception: c.data.cycles.panorama_type = 'EQUIRECTANGULAR'
c.location = V(0, 1.35, 0); c.rotation_euler = Euler((math.pi / 2, 0, 0)); w = 1200 if A.quick else A.w; f = f'/tmp/mm_{P}.exr'; render(f, w, w // 2); a = pixels(f)
save(glare(a, amt=o['glow']), f'{A.out}/{P}.webp', 'WEBP', 82)
k = w // 512; h = a[:k * 256, :k * 512, :3].reshape(256, k, 512, k, 3).mean((1, 3)); save(np.clip(h * 2 ** o['ex'], 0, 50), f'{A.out}/{P}.hdr', 'HDR'); print('done %.0fs' % (time.time() - L.T0), flush=True)
