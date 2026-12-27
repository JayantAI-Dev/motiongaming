"""The four surroundings of Box Baazi, built and path-traced here (Blender's Cycles, pip install bpy).
The game shows them as one wide picture taken from the middle of the turf and thrown back onto a room-sized shell
(24 m to the sides, 50 m ahead, 30 m behind), so whatever stands at the shell keeps its place when the camera moves.
  python places.py roof|metro|rain|old|turf --out ../img [--w 8192 --spp 40] [--quick]"""
import argparse, sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../smash-adda/tools'))
from scene_lib import *
import scene_lib as L
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='img'); ap.add_argument('--w', type=int, default=8192); ap.add_argument('--spp', type=int, default=40); ap.add_argument('--quick', action='store_true'); ap.add_argument('--tmp', default='/tmp/bbr')
A = ap.parse_args(); R = random.Random(5); EYE = (0, 3, -10); X, ZF, ZB = 24, -50, 30; LAT = (-10, 47)
if A.quick: A.w, A.spp = 3072, 10
HERE = os.path.dirname(os.path.abspath(__file__)); FONTF = os.path.join(HERE, '../../strike-lane/tools/Shrikhand.ttf')
C = bpy.context
def glow(n, c, e): return mat(n, c, .6, emit=e)

# ---------- one piece out of many parts, so that thousands of copies stay cheap. Slot 0 is the wall and can differ per copy.
def fuse(fn, wall):
    objs = group(fn); vs = []; fs = []; ms = []; mi = []; sm = []; ms.append(wall)
    for o in objs:
        me = o.data if o.type == 'MESH' else o.to_mesh(); b = len(vs); M = o.matrix_world; vs += [tuple(M @ v.co) for v in me.vertices]; sl = [s.material for s in o.material_slots] or [wall]
        for s in sl:
            if s not in ms: ms.append(s)
        for p in me.polygons: fs.append([b + i for i in p.vertices]); mi.append(ms.index(sl[p.material_index])); sm.append(p.use_smooth)
    me = bpy.data.meshes.new('fused'); me.from_pydata(vs, [], fs); [me.materials.append(m) for m in ms]; me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', sm); me.update()
    for o in objs: bpy.data.objects.remove(o)
    return me
def put(me, x, y, z, ry=0, wall=None, s=(1, 1, 1)):
    o = bpy.data.objects.new('p', me); C.scene.collection.objects.link(o); o.location = V(x, y, z); o.rotation_euler = Euler((0, 0, ry)); o.scale = (s[0], s[2], s[1])
    if wall: o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = wall
    return o
def face(x, z, ry, u, d=0): return x + math.cos(ry) * u + math.sin(ry) * d, z - math.sin(ry) * u + math.cos(ry) * d      # u along the wall, d out of it

ROOM = [('#ffb765', 1.5), ('#ffd08a', 1.9), ('#ffe6c0', 1.7), ('#ff9a52', 1.0), ('#cfe2ff', 1.5), ('#ffc27a', .8), ('#86a8ff', .6)]
CURT = ['#c24a3a', '#d98f3a', '#3f7f8a', '#8a4a7a', '#c9b48a', '#4a6a3a']

# ---------- homes: a wall with a window or a balcony, a real little room behind the glass
def flat_bays(W=3.3, H=3.1):
    fr = mat('wframe', '#d9d4c8', .5); dkf = mat('wframe2', '#3a2f2a', .5); rail = mat('railm', '#22252c', .45, .6); slab = mat('slab', '#a49a90', .9, col2='#7d746c', nscale=2); ac = mat('acm', '#d5d6d2', .5); acd = mat('acd', '#3b3d40', .5); gl = mat('gdark', '#0a0d14', .06, spec=.9); wall = mat('wallp', '#888888', .9); pot = mat('potm', '#a0502c', .8); lf = mat('leafm', '#2c5a26', .6, col2='#4a7c34', nscale=9)
    out = {}
    def room(k, x0, x1, y0, y1, dep=2.2):
        c, e = ROOM[k]; r = random.Random(k * 7 + int(x0 * 10)); a = glow(f'rm{k}', c, e * .62); b = glow(f'rs{k}', c, e * .34); fl = glow(f'rf{k}', c, e * .16); cl = glow(f'rc{k}', c, e * 1.0)
        quad(x0, y0, -dep, x1, y1, -dep, a); quad(x0, y0, -dep, x0, y1, -.16, b); quad(x1, y0, -dep, x1, y1, -.16, b); quad(x0, y0, -dep, x1, y0, -.16, fl); quad(x0, y1, -dep, x1, y1, -.16, cl)
        d = mat('furn', '#2a1a14', .8); box(r.uniform(x0 + .3, x1 - .3), y0, -dep + .3, .8, r.uniform(.5, 1.3), .4, d, bevel=0)
        box(r.uniform(x0 + .2, x1 - .2), y0 + (y1 - y0) * .55, -dep + .05, .5, .35, .03, glow('pic', '#7ab0c8', .5), bevel=0); ball((x0 + x1) / 2, y1 - .22, -dep * .55, .11, glow('lampb', '#fff0cc', 9), seg=10)
    def curtain(x0, x1, y0, y1, k, e):
        vs = []; n = 26
        for i in range(n + 1): t = i / n; vs += [(x0 + (x1 - x0) * t, y0, -.22 + .035 * math.sin(t * 34)), (x0 + (x1 - x0) * t, y1, -.22 + .02 * math.sin(t * 34))]
        mesh('cur', vs, [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(n)], glow(f'cu{k}{int(e * 10)}', CURT[k % 6], e), True)
    def hole(x0, x1, y0, y1):       # wall with an opening, slab line on top
        t = .16
        for a, b, c, d in ((-W / 2, x0, 0, H), (x1, W / 2, 0, H), (x0, x1, 0, y0), (x0, x1, y1, H)):
            if b - a > .01 and d - c > .01: box((a + b) / 2, c, -t / 2, b - a, d - c, t, wall, bevel=0)
        box(0, H - .12, .04, W, .12, .10, slab, bevel=0)
    def frames(x0, x1, y0, y1, m, n=2):
        for k in range(n + 1): box(x0 + (x1 - x0) * k / n, y0, -.08, .05, y1 - y0, .06, m, bevel=0)
        for y in (y0, y1 - .05): box((x0 + x1) / 2, y, -.08, x1 - x0, .05, .06, m, bevel=0)
    def win(kind, k):
        def f():
            x0, x1, y0, y1 = -.85, .85, .95, 2.35; hole(x0, x1, y0, y1); box(0, y0 - .06, .06, x1 - x0 + .2, .06, .24, slab, bevel=0); box(0, y1 + .10, .22, x1 - x0 + .5, .06, .5, slab, bevel=0); frames(x0, x1, y0, y1, fr if k % 2 else dkf, 3)
            if k < 0: quad(x0, y0, -.10, x1, y1, -.10, gl); (k == -2) and curtain(x0, x1, y0, y1, 4, .02)
            else: 
                room(k, x0 - .5, x1 + .5, .1, 2.85)
                if k % 3 != 1: curtain(x0, x0 + .5, y0, y1, k, ROOM[k][1] * .28); curtain(x1 - .35, x1, y0, y1, k, ROOM[k][1] * .28)
                if k == 5: curtain(x0, x1, y0, y1, k, ROOM[k][1] * .5)
            if kind == 1: box(1.2, .5, .20, .72, .5, .30, ac, bevel=.02); cyl((1.12, .75, .35), (1.12, .75, .36), .19, acd)
            if kind == 2:
                for i in range(9): cyl((x0 + i * .2125, y0, .28), (x0 + i * .2125, y1, .28), .011, rail, n=5)
                for y in (y0, (y0 + y1) / 2, y1): cyl((x0, y, .28), (x1, y, .28), .014, rail, n=5)
                for i in range(3): lathe(x0 + .3 + i * .5, y0, .16, [(.08, 0), (.10, .16), (0, .16)], pot, 8); [ball(x0 + .3 + i * .5 + R.uniform(-.07, .07), y0 + .24 + R.uniform(0, .14), .16 + R.uniform(-.05, .05), .08, lf, seg=6) for _ in range(5)]
        return f
    def balc(k):
        def f():
            x0, x1, y0, y1 = -1.0, 1.0, .06, 2.3; hole(x0, x1, y0, y1); frames(x0, x1, y0, y1, fr, 3)
            if k < 0: quad(x0, y0, -.10, x1, y1, -.10, gl)
            else: room(k, x0 - .4, x1 + .4, .05, 2.85); curtain(x0, x0 + .7, y0, y1, k + 1, ROOM[k][1] * .3)
            box(0, -.14, .62, W - .3, .16, 1.24, slab, bevel=0)
            for i in range(15): cyl((-1.45 + i * .207, .02, 1.2), (-1.45 + i * .207, 1.0, 1.2), .012, rail, n=5)
            for a, b in (((-1.45, 1, 1.2), (1.45, 1, 1.2)), ((-1.45, 1, 0), (-1.45, 1, 1.2)), ((1.45, 1, 0), (1.45, 1, 1.2))): cyl(a, b, .022, rail, n=6)
            r = random.Random(k + 40)
            if k % 2 == 0:      # washing on a line
                wire([(-1.4, 1.95, .95), (1.4, 1.95, .95)], .006, rail)
                for i in range(5): h = r.uniform(.45, .95); box(-1.05 + i * .52, 1.95 - h, .95, r.uniform(.3, .46), h, .015, mat(f'wash{(i + k) % 6}', ['#c9d6e0', '#b5402f', '#2f6a9a', '#d8b04a', '#5f8a5a', '#a86a90'][(i + k) % 6], .9), bevel=0)
            else: [ball(-1.1 + i * .55, .28 + r.random() * .2, 1.0, r.uniform(.16, .26), lf, seg=8) for i in range(4)]; box(1.0, .02, .5, .5, .85, .45, mat('cup', '#6b4a35', .8), bevel=0)
            if k >= 0 and k % 3 == 0: ball(0, 2.5, .3, .07, glow('balb', '#ffdca0', 16), seg=8)
        return f
    lit = [fuse(win(i % 3, k), wall) for i, k in enumerate((0, 1, 2, 3, 4, 5, 6, 0, 2, 5))]; dark = [fuse(win(i, k), wall) for i, k in ((0, -1), (1, -2), (2, -1), (1, -1))]; bl = [fuse(balc(k), wall) for k in (0, 1, 2, 3, 4, 5)]; bd = [fuse(balc(k), wall) for k in (-1, -2)]
    blank = fuse(lambda: (box(0, 0, -.08, W, H, .16, wall, bevel=0), box(0, H - .12, .04, W, .12, .10, slab, bevel=0), cyl((1.3, 0, .1), (1.3, H, .1), .055, slab, n=8)), wall)
    return dict(lit=lit, dark=dark, bl=bl, bd=bd, blank=blank, W=W, H=H)
def flats(B, x, z, ry, cols, rows, walls, y=0, p=.5, depth=3, seed=0, top=True, core='#555555'):
    """a housing block whose front runs through (x,z) and looks along ry"""
    r = random.Random(seed); W, H = B['W'], B['H']; bal = [r.random() < .45 for _ in range(cols)]; wide = cols * W; w1 = r.choice(walls); w2 = r.choice(walls)
    def side(cx, cz, a, n, bb):
        for i in range(n):
            for j in range(rows):
                px, pz = face(cx, cz, a, (i + .5 - n / 2) * W); on = r.random() < p; me = r.choice(B['bl' if on else 'bd']) if bb[i] else r.choice(B['lit' if on else 'dark']) if r.random() < .93 else B['blank']; put(me, px, y + j * H, pz, a, w2 if bb[i] else w1)
    side(x, z, ry, cols, bal); dp = depth * W
    for s in (-1, 1): sx, sz = face(x, z, ry, s * wide / 2, -dp / 2); side(sx, sz, ry + s * math.pi / 2, depth, [False] * depth)
    cx, cz = face(x, z, ry, 0, -dp / 2 - .2); box(cx, y, cz, wide - 5, rows * H, dp - 5 if dp > 6 else dp * .3, mat('core', core, .9), ry=ry, bevel=0); h = y + rows * H; box(cx, h, cz, wide + .3, .2, dp + .3, w1, ry=ry, bevel=0)
    if top:
        for u, v, a, b in ((0, dp / 2, wide, .16), (0, -dp / 2, wide, .16), (-wide / 2, 0, .16, dp), (wide / 2, 0, .16, dp)): qx, qz = face(cx, cz, ry, u, v); box(qx, h, qz, a, 1.1, b, w2, ry=ry, bevel=0)
        for k in range(r.randint(1, 3)): qx, qz = face(cx, cz, ry, r.uniform(-.35, .35) * wide, r.uniform(-.1, .4) * dp); watertank(qx, h, qz, r.choice((0, 0, 1)))
        qx, qz = face(cx, cz, ry, r.uniform(-.3, .3) * wide, 0); box(qx, h, qz, 3.2, 2.7, 3.4, w2, ry=ry, bevel=0); cyl((qx, h + 2.6, qz), (qx, h + 7, qz), .05, mat('mast', '#30333a', .5, .6)); ball(qx, h + 7, qz, .16, glow('redl', '#ff2a1a', 40), seg=8)
def watertank(x, y, z, white=0, s=1):
    m = mat('tankw', '#d8d8d4', .5) if white else mat('tank', '#101114', .35, coat=.3); prof = [(0, 0), (.95, 0)]
    for i in range(6): prof += [(1.0, .12 + i * .26), (.94, .24 + i * .26)]
    prof += [(.6, 1.9), (.3, 2.05), (.3, 2.2), (0, 2.2)]; st = mat('stand', '#5c5f68', .6)
    for a in (-1, 1):
        for b in (-1, 1): box(x + a * .7, y, z + b * .7, .12, 1.0, .12, st, bevel=0)
    box(x, y + .95, z, 2, .1, 2, st, bevel=0); lathe(x, y + 1.05, z, [(a * s, b * s) for a, b in prof], m, 24)

# ---------- offices: glass, floor plates, ceiling lights, desks
def glass_bays(W=3.0, H=3.7):
    wall = mat('mull', '#2a3142', .35, .6); gl = mat('og', '#0b1220', .05, spec=1, coat=.6); O = []
    def f(k):
        def g():
            r = random.Random(k); box(0, H - .55, -.05, W, .55, .12, wall, bevel=0)
            for u in (-W / 2, 0): box(u, 0, .02, .07, H, .16, wall, bevel=0)
            box(0, 0, .02, W, .06, .12, wall, bevel=0)
            if k < 2: quad(-W / 2, .05, -.04, W / 2, H - .5, -.04, gl if k else mat('og2', '#101b30', .08, spec=1, coat=.4)); return
            c, e = [('#e9f1ff', 1.5), ('#fff0d2', 1.4), ('#d5e6ff', 1.0), ('#ffe2b4', .9), ('#dfeaff', .35), ('#7f9cff', .5), ('#ffd9a0', 1.7), ('#c8f0ff', 1.3)][k - 2]; D = 6
            quad(-W / 2, H - .56, -D, W / 2, H - .56, 0, glow(f'oc{k}', c, e * .30)); quad(-W / 2, .03, -D, W / 2, .03, 0, glow(f'of{k}', c, e * .12)); quad(-W / 2, 0, -D, W / 2, H, -D, glow(f'ow{k}', c, e * .36))
            for z in (-1.2, -2.8, -4.4): box(0, H - .60, z, W * .82, .03, .22, glow(f'ol{k}', c, e * 6), bevel=0)
            d = mat('desk', '#20242e', .7)
            for i in range(2): 
                q = -W / 4 + i * W / 2; box(q, 0, -1.4 - i, 1.2, .75, .7, d, bevel=0); box(q, .85, -1.5 - i, .55, .36, .03, glow('mon', '#8fc4ff', 1.6) if r.random() < .6 else d, bevel=0); box(q + .1, .3, -.8 - i, .45, .85, .1, d, bevel=0)
            if r.random() < .4: box(r.uniform(-1, 1), 0, -D + .3, .9, 2.1, .4, d, bevel=0)
            if k % 4 == 3: 
                for i in range(12): quad(-W / 2 + .05, 2.9 - i * .07, -.10, 0, 2.93 - i * .07, -.10, mat('blind', '#8a8f98', .8, emit=.25))
        return g
    return dict(on=[fuse(f(k), wall) for k in range(2, 10)], off=[fuse(f(k), wall) for k in (0, 1)], W=W, H=H)
def tower(G, x, z, ry, cols, rows, wall, y=0, p=.4, seed=0, depth=5, crown=None):
    r = random.Random(seed); W, H = G['W'], G['H']; wide = cols * W; dp = depth * W
    fl = [(r.random() < p, r.choice(G['on'])) for _ in range(rows)]
    def side(cx, cz, a, n):
        for j in range(rows):
            on, me = fl[j]; run = 0; cur = None
            for i in range(n):
                if run <= 0: run = r.randint(2, 6); cur = me if on and r.random() < .8 else (r.choice(G['on']) if r.random() < .10 else None)
                run -= 1; px, pz = face(cx, cz, a, (i + .5 - n / 2) * W); put(cur or r.choice(G['off']), px, y + j * H, pz, a, wall)
    side(x, z, ry, cols)
    for s in (-1, 1): sx, sz = face(x, z, ry, s * wide / 2, -dp / 2); side(sx, sz, ry + s * math.pi / 2, depth)
    cx, cz = face(x, z, ry, 0, -dp / 2); h = y + rows * H; box(cx, y, cz, max(1, wide - 13), h - y, max(.6, dp - 13), wall, ry=ry, bevel=0); box(cx, h, cz, wide + .4, 1.6, dp + .4, wall, ry=ry, bevel=0)
    if crown:
        for u, v, a, b in ((0, dp / 2 + .25, wide + .5, .12), (-wide / 2 - .25, 0, .12, dp + .5), (wide / 2 + .25, 0, .12, dp + .5)): qx, qz = face(cx, cz, ry, u, v); box(qx, h + 1.2, qz, a, .22, b, glow('cr' + crown, crown, 7), ry=ry, bevel=0)
    cyl((cx, h, cz), (cx, h + 9, cz), .12, mat('mast', '#30333a', .5, .6)); ball(cx, h + 9, cz, .35, glow('redl', '#ff2a1a', 40), seg=8)

# ---------- street things
def leafball(name, col, col2, n=4200, rad=1.0, leaf=.13, seed=1):
    r = random.Random(seed); m = mat(name, col, .55, col2=col2, nscale=1.6, spec=.3); vs = []; fs = []; blobs = [(r.gauss(0, .5), r.gauss(0, .30), r.gauss(0, .5), r.uniform(.42, .7)) for _ in range(15)]
    for i in range(n):
        bx, by, bz, br = r.choice(blobs); a = r.uniform(0, 6.283); q = r.uniform(-1, 1); s = math.sqrt(1 - q * q); d = br * r.uniform(.75, 1.05); p = Vector((bx + math.cos(a) * s * d, by + q * d, bz + math.sin(a) * s * d)) * rad
        n_ = (Vector((math.cos(a) * s, q, math.sin(a) * s)) + Vector((r.gauss(0, .5), r.gauss(0, .5) + .3, r.gauss(0, .5)))).normalized(); t = n_.cross(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)))).normalized(); u = n_.cross(t); L_ = leaf * r.uniform(.7, 1.3); b = len(vs)
        for e, g in ((-1, 0), (0, .42), (1, 0), (0, -.42)): vs.append(tuple(p + t * e * L_ + u * g * L_))
        fs.append((b, b + 1, b + 2, b + 3))
    o = mesh('leaves', vs, fs, m); me = o.data; bpy.data.objects.remove(o); return me
def tree(LB, x, z, h=6, s=2.6, y=0, seed=0):
    r = random.Random(seed); bk = mat('bark', '#3b2a1f', .95, col2='#5c4433', nscale=6, bump=.6, bscale=18); p = (x + r.uniform(-.3, .3), y + h * .62, z); cyl((x, y, z), p, .24, bk, .16, n=10)
    for k in range(5): a = k * 1.256 + r.random(); cyl(p, (p[0] + math.cos(a) * s * .6, y + h + r.uniform(-.4, .9), p[2] + math.sin(a) * s * .6), .11, bk, .04, n=7)
    for k in range(5): a = k * 1.256 + .4; put(LB, p[0] + math.cos(a) * s * .55, y + h + r.uniform(-.2, .7), p[2] + math.sin(a) * s * .55, r.uniform(0, 6), s=(s * .72,) * 3)
    put(LB, p[0], y + h + s * .45, p[2], r.uniform(0, 6), s=(s * .8,) * 3)
def streetlamp(x, z, ry=0, h=7, col='#ffb45a', e=260, y=0):
    m = mat('lpole', '#3a3d46', .5, .5); cyl((x, y, z), (x, y + h, z), .08, m, .05); tx, tz = face(x, z, ry, 0, 1.6); cyl((x, y + h, z), (tx, y + h + .35, tz), .045, m); box(tx, y + h + .27, tz, .28, .09, .6, m, ry=ry); box(tx, y + h + .24, tz, .2, .02, .46, glow('lh' + col, col, 60), ry=ry, bevel=0); point(tx, y + h - .05, tz, e, col, .22)
def car(col):
    def f():
        p = mat('paint' + col, col, .22, .3, coat=1); g = mat('cglass', '#07090d', .04, spec=1); t = mat('tyre', '#0c0c0d', .8); hub = mat('hub', '#a8acb2', .3, .9)
        prof = [(-2.0, .35), (-2.05, .75), (-1.85, .92), (-1.25, .98), (-.75, 1.46), (.65, 1.48), (1.25, 1.02), (1.95, .86), (2.08, .6), (2.02, .35)]; vs = []; fs = []; n = len(prof); W_ = [.80, .86, .84, .84, .66, .66, .84, .82, .82, .8]
        for s in (-1, 1): vs += [(s * W_[i], y, z) for i, (z, y) in enumerate(prof)]
        fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)] + [(n - 1, 0, n, 2 * n - 1)]; o = mesh('body', vs, fs, p); md = o.modifiers.new('b', 'BEVEL'); md.width = .05; md.segments = 3
        dg = C.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        for s in (-1, 1):
            mesh('gs', [(s * .80, 1.0, -1.1), (s * .80, 1.0, 1.05), (s * .685, 1.40, .60), (s * .685, 1.40, -.68)], [(0, 1, 2, 3)], g)
            for z in (-1.3, 1.3): cyl((s * .66, .33, z), (s * .87, .33, z), .33, t); cyl((s * .86, .33, z), (s * .885, .33, z), .19, hub)
            box(s * .6, .66, 2.03, .34, .13, .06, glow('hl', '#fff0cf', 14)); box(s * .62, .72, -2.03, .30, .12, .05, glow('tl', '#ff1c10', 7))
        mesh('ws', [(-.72, 1.06, 1.20), (.72, 1.06, 1.20), (.60, 1.43, .70), (-.60, 1.43, .70)], [(0, 1, 2, 3)], g); mesh('wb', [(-.72, 1.03, -1.24), (.72, 1.03, -1.24), (.60, 1.42, -.80), (-.60, 1.42, -.80)], [(0, 1, 2, 3)], g)
    return fuse(f, mat('uw', '#777777'))
def scooter(col):
    def f():
        p = mat('paint' + col, col, .25, coat=1); t = mat('tyre', '#0c0c0d', .8); k = mat('seat', '#15120f', .6)
        for z in (-.6, .62): cyl((-.05, .23, z), (.05, .23, z), .23, t)
        ball(0, .52, -.5, .30, p, 1.7, .75, 1.0); box(0, .78, -.42, .28, .09, .75, k, bevel=.03); box(0, .25, .1, .32, .06, .6, p, bevel=.02); box(0, .25, .46, .42, .72, .08, p, rx=.2, bevel=.03); cyl((0, .8, .5), (0, 1.08, .42), .03, k); cyl((-.33, 1.08, .40), (.33, 1.08, .40), .02, k); ball(0, 1.0, .5, .09, glow('schl', '#fff0cf', 3), seg=10)
    return fuse(f, mat('uw', '#777777'))
def rick():     # an auto rickshaw
    def f():
        y = mat('ry', '#e8b21c', .35, coat=.6); g = mat('rg', '#1f6a34', .4, coat=.5); k = mat('seat', '#15120f', .6); t = mat('tyre', '#0c0c0d', .8)
        box(0, .32, -.45, 1.25, .75, 1.35, g, bevel=.08); box(0, .32, .75, .8, .75, .7, g, bevel=.12); box(0, 1.62, -.2, 1.3, .14, 2.2, y, bevel=.05); box(0, 1.0, -1.1, 1.22, .66, .08, y, bevel=.02); mesh('w', [(-.52, 1.05, .98), (.52, 1.05, .98), (.52, 1.62, .82), (-.52, 1.62, .82)], [(0, 1, 2, 3)], mat('cglass', '#07090d', .04, spec=1))
        for s in (-1, 1): cyl((s * .6, 1.0, .85), (s * .6, 1.65, .8), .03, k); cyl((s * .6, 1.0, -.3), (s * .6, 1.65, -.3), .03, k); cyl((s * .5, .26, -.75), (s * .62, .26, -.75), .26, t)
        cyl((-.06, .26, .95), (.06, .26, .95), .26, t); ball(0, .82, 1.13, .11, glow('hl', '#fff0cf', 14), seg=10); box(0, .55, -.9, 1.0, .3, .5, k)
    return fuse(f, mat('uw', '#777777'))
def stall(col, col2, name, seed=0, light='#ffd08a', neon=None):
    """a food stall: counter, jars, striped awning, bulb, name board"""
    def f():
        r = random.Random(seed); wd = mat('stwood', '#5a3620', .7, col2='#7a4c2c', nscale=5, stretch=(1, .1, 1)); st = mat('sts', '#aab0b6', .3, .9); box(0, 0, 0, 3.0, .95, .9, mat('stf' + col, col, .6, col2=col2, kind='wave', nscale=1.2, stretch=(1, 0, 0), lo=.49, hi=.51)); box(0, .95, .05, 3.2, .06, 1.1, st)
        for s in (-1, 1): cyl((s * 1.5, 0, .5), (s * 1.5, 2.5, .5), .035, wd); cyl((s * 1.5, 0, -1.5), (s * 1.5, 2.9, -1.5), .035, wd)
        for i in range(12): a, b = -1.7 + i * .2833, -1.7 + (i + 1) * .2833; mesh('aw', [(a, 3.0, -1.6), (b, 3.0, -1.6), (b, 2.45, 1.1), (a, 2.45, 1.1), (b, 2.2, 1.15), (a, 2.2, 1.15)], [(0, 1, 2, 3), (3, 2, 4, 5)], mat('aw' + (col if i % 2 else col2), col if i % 2 else col2, .85))
        quad(-1.55, .0, -1.55, 1.55, 2.9, -1.55, mat('stb', '#7a5a44', .9))
        for j in range(3):
            box(0, 1.2 + j * .5, -1.4, 3.0, .04, .28, wd)
            for i in range(13): c = r.choice(['#d8402f', '#f0a72c', '#6fae3f', '#e8e0c8', '#3f8fb8', '#c25a9a']); (cyl((-1.35 + i * .225, 1.24 + j * .5, -1.4), (-1.35 + i * .225, 1.24 + j * .5 + r.uniform(.18, .34), -1.4), .075, mat('jar' + c, c, .25, coat=.5), n=10) if r.random() < .85 else 0)
        for i in range(6): lathe(-1.2 + i * .42, 1.01, .1 + r.uniform(-.2, .2), [(0, 0), (.13, 0), (.17, .10), (0, .16)], mat('food' + str(i % 3), ['#d98a2b', '#c4502a', '#8a9a3a'][i % 3], .6), 12)
        lathe(1.05, 1.01, -.2, [(.2, 0), (.24, .3), (.12, .4), (0, .42)], st, 18)
        for s in (-.8, .8): cyl((s, 2.55, .2), (s, 2.25, .2), .008, wd, n=5); ball(s, 2.2, .2, .065, glow('bulb' + light, light, 70), seg=10)
        c, d = neon or (col2, col); box(0, 2.62, 1.14, 3.2, .62, .06, mat('nb' + d, d, .6, emit=.12)); text(name, 0, 2.93, 1.19, .40, glow('nt' + c, c, 3.0), font=FONTF)
    m = fuse(f, mat('uw', '#777777')); return m
def board(x, y, z, w, h, ry, bg, fg, t, sub='', e=.8, legs=0):
    box(x, y, z, w, h, .18, mat('bbk', '#1a1c22', .6), ry=ry); qx, qz = face(x, z, ry, 0, .10); box(qx, y + .12, qz, w - .24, h - .24, .02, glow('bg' + bg, bg, e), ry=ry, bevel=0); qx, qz = face(x, z, ry, 0, .13); f = glow('fg' + fg, fg, e * 1.9)
    s = min(h * .42, (w * 1.45) / max(1, len(t))); text(t, qx, y + h * (.60 if sub else .5), qz, s, f, ry=ry, font=FONTF, ext=.01)
    if sub: text(sub, qx, y + h * .24, qz, min(h * .15, w * 1.5 / len(sub)), f, ry=ry, ext=.006)
    for k in range(3): u = (k - 1) * w * .32; a = face(x, z, ry, u, .9); b = face(x, z, ry, u, .1); cyl((b[0], y + h, b[1]), (a[0], y + h + .25, a[1]), .025, mat('mast', '#30333a', .5, .6), n=6)
    if legs:
        for u in (-w * .35, w * .35): a = face(x, z, ry, u, -.2); cyl((a[0], y - legs, a[1]), (a[0], y + h * .5, a[1]), .13, mat('mast', '#30333a', .5, .6))
def neon(t, x, y, z, size, col, ry=0, e=14): text(t, x, y, z, size, glow('ne' + col, col, e), ry=ry, font=FONTF, ext=.03); point(*[q for q in (face(x, z, ry, 0, 1.2)[0], y, face(x, z, ry, 0, 1.2)[1])], 60 * size, col, .5)
def cables(a, b, n=4, d=1.2):
    for k in range(n): wire(sag((a[0], a[1] - k * .22, a[2]), (b[0], b[1] - k * .25, b[2]), d + k * .2), .018, mat('cable', '#08080a', .7))
def bulbs(a, b, n, d, cols, r=.075, e=16):
    p = sag(a, b, d, n); wire(p, .010, mat('cable', '#08080a', .7))
    for i, q in enumerate(p): ball(q[0], q[1] - .08, q[2], r, glow('fb' + cols[i % len(cols)], cols[i % len(cols)], e), seg=6)
def cagelights(col='#eef3ff', k=1.0):
    """the turf's own eight floodlights: they light the ground picture and spill over the neighbours"""
    for x in (-9.5, 9.5):
        for i in (0, 2, 4, 6): z = -28 + 34.5 * i / 6; spot(x * .97, 9.3, z, (-x * .12, 0, z * .86 - 1.6), 5200 * k, 118, col, .55, .35)
def ground(m): quad(-150, 0, -200, 150, 0, 150, m)
def sidewalk(x0, z0, x1, z1, m): box((x0 + x1) / 2, 0, (z0 + z1) / 2, abs(x1 - x0), .14, abs(z1 - z0), m, bevel=.02)

# ======================================================================== the office roof, 21 floors up
def roof():
    G = glass_bays(); ws = [mat(f'tw{i}', c, .35, .5) for i, c in enumerate(('#2c3a5c', '#3a3050', '#22455a', '#40485c'))]; tl = mat('rooftile', '#5b5a64', .8, col2='#44434e', nscale=.5, bump=.3, bscale=6)
    box(0, -.5, -10, 47, .5, 79, tl, bevel=0); par = mat('parapet', '#8a8593', .85, col2='#6b6674', nscale=.8, bump=.2)
    for x in (-23.6, 23.6): box(x, 0, -10, .3, 1.1, 79, par); box(x, 1.1, -10, .5, .08, 79, mat('cap', '#b0abb8', .7)); [cyl((x, 1.18, -49 + i * 3), (x, 2.1, -49 + i * 3), .03, mat('mast', '#30333a', .5, .6), n=6) for i in range(27)]; cyl((x, 2.1, -49), (x, 2.1, 29), .035, mat('mast', '#30333a', .5, .6))
    for z in (-49.4, 29.4): box(0, 0, z, 47, 1.1, .3, par); box(0, 1.1, z, 47, .08, .5, mat('cap', '#b0abb8', .7))
    warm = [(-1, '#fff0d2'), (1, '#e9f1ff')]
    # towers all round. Their feet are 75 m below
    k = 0
    for x, z, a, c, r_, p, cr in ((-15, -78, .10, 9, 34, .42, '#37d8ff'), (17, -84, -.12, 10, 40, .36, None), (-47, -74, .5, 9, 30, .34, '#ff5fa8'), (50, -70, -.55, 9, 33, .45, '#ffb23a'), (0, -128, 0, 12, 46, .3, '#8f7bff'), (-64, -30, 1.3, 11, 36, .4, None), (66, -24, -1.35, 11, 31, .38, '#37d8ff'), (-60, 14, 1.75, 9, 28, .36, '#ffb23a'), (62, 22, -1.8, 10, 37, .42, None), (-22, 60, 2.9, 10, 33, .4, None), (20, 64, 3.3, 9, 38, .36, '#ff5fa8'), (-85, -100, .7, 11, 44, .3, None), (88, -96, -.7, 11, 42, .3, '#37d8ff'), (60, 78, 3.9, 11, 40, .3, None), (-66, 74, 2.4, 11, 36, .3, None)):
        k += 1; tower(G, x, z, a, c, r_, ws[k % 4], y=-75, p=p, seed=k, crown=cr)
    for i in range(46): a = i / 46 * 6.283 + R.uniform(-.05, .05); d = R.uniform(170, 330); w = R.uniform(14, 26); h = R.uniform(60, 135); m = i % 4; put(FAR[R.randrange(len(FAR))], math.sin(a) * d, -75, -10 + math.cos(a) * d, a + math.pi, s=(w, h, w))
    # own roof: machines, tanks, canteen hut, dishes, plants
    acm = mat('acu', '#aeb2b8', .5, .3); dk = mat('acd', '#3b3d40', .5); pipe = mat('pipe', '#c0c3c8', .35, .8)
    for i in range(7):
        for s in (-1, 1):
            if s > 0 and 1 < i < 4: continue
            x, z = s * 21.4, -44 + i * 9.5; box(x, .3, z, 2.0, 1.5, 3.4, acm, bevel=.05); [lathe(x, 1.8, z + q, [(0, .02), (.62, .02), (.70, .16), (.74, .16), (.74, 0)], dk, 24) for q in (-.85, .85)]; [box(x - s * 1.01, .5 + j * .16, z, .03, .05, 3.0, dk, bevel=0) for j in range(7)]; cyl((x, .2, z + 1.7), (x, .2, z + 7.8), .13, pipe)
    for x, z, w in ((-15, -46, 0), (-12, -46.8, 0), (14, -46, 1), (17, -46.5, 1), (-20, 24, 0)): watertank(x, 0, z, w, 1.2)
    hut = mat('hut', '#7f5a78', .85, col2='#6a4a68', nscale=1, bump=.2); box(21, 0, -20, 4.5, 3.3, 9, hut); box(21, 3.3, -20, 5.4, .16, 10, mat('cap', '#b0abb8', .7)); quad(18.72, .9, -23.4, 18.72, 2.5, -16.6, glow('hutw', '#ffc67a', 2.6)); [box(18.7, .9, -23.4 + i * 1.7, .06, 1.6, .07, dk, bevel=0) for i in range(5)]; box(18.4, .85, -20, .7, .07, 7.2, mat('sts', '#aab0b6', .3, .9)); point(17.6, 2.6, -20, 160, '#ffb870', .4); neon('Night Canteen', 18.6, 4.0, -20, 1.15, '#ff5fa8', -math.pi / 2, 9)
    for x in (-7.5, 7.5): cyl((x, 0, -47.6), (x, 13.8, -47.6), .16, mat('mast', '#30333a', .5, .6)); 
    for y in (9.6, 13.4): cyl((-9, y, -47.6), (9, y, -47.6), .12, mat('mast', '#30333a', .5, .6))
    for i in range(12): cyl((-9 + i * 1.5, 9.6, -47.6), (-7.5 + i * 1.5, 13.4, -47.6), .05, mat('mast', '#30333a', .5, .6), n=6)
    neon('BytePe', 0, 11.4, -47.2, 4.2, '#37d8ff', 0, 9)
    lf = leafball('rl', '#2f5a28', '#5a8a3a', 1800, .8, .10)
    for i, (x, z) in enumerate(((-18, -47), (-9, -47.5), (9, -47.3), (19.5, -47), (-22, -30), (-22, -8), (-22, 12), (22, 2), (22, 14), (22, -36))): lathe(x, 0, z, [(.35, 0), (.5, .7), (.44, .7), (0, .66)], mat('potw', '#c9c4bc', .7), 16); put(lf, x, 1.35, z, i)
    bulbs((-23.4, 3.6, -49), (23.4, 3.6, -49), 60, 1.0, ['#ffd08a'], .08, 14); [bulbs((s * 23.3, 3.4, -49 + i * 13), (s * 23.3, 3.4, -36 + i * 13), 18, .6, ['#ffd08a'], .08, 14) for s in (-1, 1) for i in range(6)]
    sky('#040718', '#17194a', '#6a3a78', .55); return dict(fog='#3a2a62', fd=430, ex=1)
# ======================================================================== under the metro line
def metro():
    B = flat_bays(); ws = [mat(f'fw{i}', a, .9, col2=b, nscale=.7, bump=.15, bscale=10) for i, (a, b) in enumerate((('#a8745a', '#8a5a48'), ('#c79a6a', '#a87c54'), ('#7a6a86', '#62546e'), ('#5f7f86', '#4c686e'), ('#b8a890', '#968870')))]
    asph = mat('asph', '#2a2a30', .62, col2='#1b1b20', nscale=.6, bump=.25, bscale=30); pav = mat('pav', '#7d756e', .85, col2='#645d58', nscale=1.5, bump=.2, bscale=14); ground(asph); sidewalk(-21, -48.5, 21, -32, pav); sidewalk(-23.5, -49, -13, 30, pav)
    for i, (x, z, a, c, r_) in enumerate(((-20, -53, .04, 5, 7), (-3.5, -54, 0, 4, 9), (12.5, -53, -.02, 5, 6), (-28.5, -42, 1.45, 5, 8), (-28, -22, 1.57, 5, 6), (-28, -2, 1.6, 5, 9), (-29, 18, 1.62, 6, 7), (-14, 38, 3.1, 5, 7), (4, 39, 3.14, 5, 9), (21, 38, 3.2, 4, 6), (46, -46, -1.2, 6, 10), (47, -18, -1.57, 7, 8), (47, 8, -1.6, 6, 11), (45, 32, -1.9, 6, 8), (34, -62, -.4, 5, 11), (-44, -66, .6, 6, 14), (-10, -82, 0, 7, 15), (18, -84, -.1, 7, 13))): flats(B, x, z, a, c, r_, ws, p=.56, seed=i + 3)
    for i in range(46): a = i / 46 * 6.283; d = R.uniform(110, 260); w = R.uniform(12, 22); put(FAR[R.randrange(len(FAR))], math.sin(a) * d, 0, -10 + math.cos(a) * d, a + math.pi, s=(w, R.uniform(26, 85), w))
    # shops along the street under the flats
    shop = [('Gupta Sweets', '#c4302a', '#ffe08a'), ('Royal Tailors', '#1f3f8a', '#ffffff'), ('Pillar 114 Chai', '#f0b020', '#5a1a10'), ('Mobile Doctor', '#0f7a6a', '#ffffff'), ('Lucky Medical', '#e8f0ea', '#1a8a3a'), ('Biryani Junction', '#7a1230', '#ffcf4a'), ('Book Baba', '#2a5a30', '#fff0c0'), ('Salon Style', '#a83a8a', '#ffffff')]
    def shopf(x, z, a, k):
        t, bg, fg = shop[k % 8]; c = face(x, z, a, 0, .5); box(c[0], 0, c[1], 4.6, 3.2, 1.0, mat('shf', '#4a4240', .8), ry=a, bevel=0); q = face(x, z, a, 0, 1.02); e = ROOM[k % 5]; box(q[0], .15, q[1], 3.9, 2.35, .02, glow(f'shw{k % 5}', e[0], 2.0), ry=a, bevel=0); r = random.Random(k)
        for i in range(16): s = face(x, z, a, -1.7 + (i % 8) * .48, 1.08); box(s[0], .15 + (i // 8) * .85, s[1], .36, r.uniform(.3, .75), .10, mat(f'goods{i % 6}', ['#c4402a', '#e0a030', '#3f7f4a', '#2f5f9a', '#d8d0c0', '#8a4a80'][i % 6], .6), ry=a, bevel=0)
        s = face(x, z, a, 0, 1.15); board(s[0], 2.7, s[1], 4.7, 1.0, a, bg, fg, t, e=.9); p = face(x, z, a, 0, 2.2); point(p[0], 2.2, p[1], 110, e[0], .3)
    for i in range(8): shopf(-18.5 + i * 5.0, -51.9 - (.9 if 3 < i < 6 else 0), 0, i)
    for i in range(12): shopf(-26.6, -44 + i * 5.6, 1.57, i + 3)
    # the viaduct on the right, the reason for the name
    conc = mat('conc', '#8d8780', .85, col2='#6d6862', nscale=.6, bump=.25, bscale=8); cd = mat('concd', '#55514e', .9)
    box(28, 10.6, -10, 9, 1.5, 260, conc, bevel=.1); mesh('soffit', [(23.8, 10.6, -140), (32.2, 10.6, -140), (30, 9.5, -140), (26, 9.5, -140), (23.8, 10.6, 120), (32.2, 10.6, 120), (30, 9.5, 120), (26, 9.5, 120)], [(0, 1, 2, 3), (4, 5, 6, 7), (3, 2, 6, 7), (0, 3, 7, 4), (1, 2, 6, 5)], conc)
    for x in (23.7, 32.3): box(x, 12.1, -10, .25, 1.1, 260, conc, bevel=0); [box(x - .02, 12.2, z, .3, .9, .06, cd, bevel=0) for z in range(-136, 118, 4)]
    for i in range(-5, 6):
        z = i * 19 - 6; cyl((28, 0, z), (28, 8.4, z), 1.1, conc, n=28); mesh('cap', [(26.9, 8.0, z - 1.1), (29.1, 8.0, z - 1.1), (32, 9.5, z - 1.1), (24, 9.5, z - 1.1), (26.9, 8.0, z + 1.1), (29.1, 8.0, z + 1.1), (32, 9.5, z + 1.1), (24, 9.5, z + 1.1)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], conc)
        for q in range(3): cyl((28, .2 + q * .5, z), (28, .45 + q * .5, z), 1.112, mat('py', '#e8b21c', .6) if q % 2 == 0 else mat('pk', '#141414', .6), n=28)
        text(str(116 + i), 26.86, 4.2, z, 1.1, mat('num', '#f4ead0', .7), ry=-math.pi / 2); box(24.4, 9.35, z + 9.5, .3, .08, 1.4, glow('vl', '#ffd9a0', 50)); point(24.4, 9.1, z + 9.5, 300, '#ffc88a', .4)
    neon('Metro', 23.3, 13.9, -26, 2.2, '#ffb01f', -math.pi / 2, 9)
    cs = [car(c) for c in ('#b8221e', '#d8d8dc', '#1f3f7a', '#d89a1c', '#1c1f26')]; sc = [scooter(c) for c in ('#c83a2a', '#2a6a9a', '#e0c040', '#4a4a52')]; rk = rick()
    for i in range(9): put(rk if i % 3 == 1 else cs[i % 5], 20.6 + (i % 2) * 3.6 if i % 2 == 0 else 24.2, 0, -46 + i * 8.4, 0 if i % 2 else math.pi)
    for i in range(16): put(sc[i % 4], -14.6 + R.uniform(-.1, .1), .14, -40 + i * 1.1 + (18 if i > 7 else 0), 1.4 + R.uniform(-.15, .15))
    for i in range(7): put(sc[(i + 1) % 4], -12 + i * 1.0, .14, -46.8, .2)
    st = [stall('#d8402f', '#fff0d0', 'Vada Pav', 1), stall('#1f8a7a', '#ffe08a', 'Pani Puri', 2), stall('#e09a1c', '#7a1a10', 'Chai 2 AM', 3), stall('#5a3a9a', '#ffd0e8', 'Kulfi', 4)]
    for i in range(4): put(st[i], -18.4, .14, -30 + i * 5.2, 1.57); p = face(-18.4, -30 + i * 5.2, 1.57, 0, 1.6); point(p[0], 2.2, p[1], 90, '#ffc27a', .2)
    lf = leafball('ml', '#2c5a2a', '#5f8f3c', 5200)
    for i, (x, z) in enumerate(((-19, -40), (-8.5, -44.5), (5.5, -45), (16, -44.5), (-19.5, -4), (-19.5, 9), (-20, 22), (-6, 29), (10, 30))): tree(lf, x, z, 6.4 + (i % 3) * .7, 2.7, seed=i)
    for i in range(6): streetlamp(-14.2, -38 + i * 12, 1.2, e=420)
    for x in (-14, 0, 14): streetlamp(x, -40.5, 3.14, e=420)
    cables((-23, 8.6, -48), (-23, 8.2, 28)); cables((-21, 8.8, -48.5), (21, 9.2, -48.5)); board(9.5, 9, -47, 9, 3.6, -.05, '#d8401c', '#ffe9a0', 'Shaadi Band', '24 x 7. Even for box cricket', legs=9)
    sky('#070820', '#33204e', '#c05a3c', .60); return dict(fog='#5a3448', fd=230, ex=1)
# ======================================================================== the society turf in the monsoon
def rain():
    B = flat_bays(); ws = [mat(f'sw{i}', a, .7, col2=b, nscale=.5, bump=.12, bscale=9) for i, (a, b) in enumerate((('#8f9ba4', '#6f7b86'), ('#a89a84', '#857a68'), ('#5f7f8a', '#4a6670')))]
    wet = mat('wetg', '#1a222a', .13, col2='#2b343c', nscale=.35, bump=.05, bscale=3, spec=.8, coat=.7, lo=.45, hi=.6); ground(wet); pav = mat('pavw', '#5a6068', .22, col2='#454b53', nscale=.8, bump=.1, bscale=14, coat=.5); sidewalk(-23, -49, 23, -33, pav); sidewalk(-23, -33, -13.5, 30, pav)
    k = 0
    for x, z, a, c, r_ in ((-16, -53, 0, 5, 17), (2, -55, 0, 5, 19), (20, -53, 0, 5, 16), (-28, -38, 1.57, 5, 18), (-28.5, -17, 1.57, 5, 15), (-28, 4, 1.57, 5, 19), (-28, 24, 1.57, 5, 16), (28, -40, -1.57, 5, 16), (28.5, -19, -1.57, 5, 19), (28, 2, -1.57, 5, 15), (28, 23, -1.57, 5, 18), (-13, 35, 3.14, 5, 17), (6, 36, 3.14, 5, 19), (23, 36, 3.14, 4, 16)): k += 1; flats(B, x, z, a, c, r_, ws, p=.5, seed=k + 60)
    for i in range(20): a = i / 20 * 6.283; d = R.uniform(120, 200); w = R.uniform(14, 22); put(FAR[R.randrange(len(FAR))], math.sin(a) * d, 0, -10 + math.cos(a) * d, a + math.pi, s=(w, R.uniform(60, 110), w))
    # stilt parking and entrance porches
    cs = [car(c) for c in ('#b8221e', '#d8d8dc', '#1f3f7a', '#d89a1c', '#1c1f26')]; sc = [scooter(c) for c in ('#c83a2a', '#2a6a9a', '#e0c040', '#4a4a52')]
    for i in range(9): put(cs[i % 5], 21.0, 0, -45 + i * 7.6, -1.57 + R.uniform(-.04, .04))
    for i in range(12): put(sc[i % 4], -21.3, .14, -42 + i * 1.15 + (25 if i > 5 else 0), 1.4)
    por = mat('porch', '#c9c2b4', .6)
    for x, z, a, t in ((2, -52.5, 0, 'Tower C'), (-25.8, -17, 1.57, 'Tower B'), (25.8, -19, -1.57, 'Tower D')):
        c = face(x, z, a, 0, 1.2); box(c[0], 3.3, c[1], 7, .35, 3.4, por, ry=a); [cyl((face(x, z, a, u, 2.6)[0], 0, face(x, z, a, u, 2.6)[1]), (face(x, z, a, u, 2.6)[0], 3.3, face(x, z, a, u, 2.6)[1]), .2, por) for u in (-3, 3)]; q = face(x, z, a, 0, .1); box(q[0], .1, q[1], 4.2, 2.7, .05, glow('ent', '#ffd9a0', 1.8), ry=a, bevel=0); [box(face(x, z, a, u, .16)[0], .1, face(x, z, a, u, .16)[1], .08, 2.7, .06, mat('wframe2', '#3a2f2a', .5), ry=a, bevel=0) for u in (-2, -.7, .7, 2)]; p = face(x, z, a, 0, 2); point(p[0], 2.9, p[1], 420, '#ffc88a', .5); s = face(x, z, a, 0, 3.0); neon(t, s[0], 4.4, s[1], 1.5, '#ff7ab8' if t[-1] == 'C' else '#6fe0ff', a, 8)
    lf = leafball('rl', '#1f4a2a', '#4a7f3c', 5200)
    for i, (x, z) in enumerate(((-19, -45), (-9, -46), (10, -45.5), (18.5, -46), (-18, -26), (-18.5, -6), (-18, 13), (-9, 29), (12, 30), (17.6, -8), (17.5, 16))): tree(lf, x, z, 6.2 + (i % 3) * .8, 2.8, seed=i + 20)
    hed = mat('hedge', '#234a26', .7, col2='#3f7034', nscale=8, bump=.8, bscale=30); [box(x, .1, -48.8, 7, 1.0, 1.1, hed, bevel=.2) for x in (-15, -7.5, 11, 19)]
    for i in range(5): streetlamp(-14.8, -40 + i * 15, 1.4, col='#ffd6a0', e=520)
    for i in range(5): streetlamp(17.6, -36 + i * 15, -1.4, col='#ffd6a0', e=520)
    for x in (-13, 6): streetlamp(x, -41, 3.14, col='#ffd6a0', e=520)
    sky('#04080f', '#10202e', '#2b4350', .55); return dict(fog='#33505f', fd=95, ex=1)
# ======================================================================== the old city, cup night
def old():
    st = mat('lime', '#caa070', .9, col2='#9a7650', nscale=.5, bump=.35, bscale=9); st2 = mat('lime2', '#dcb888', .85, col2='#b48c60', nscale=1.0, bump=.2, bscale=12); gold = mat('goldp', '#e8b04a', .35, .7); wd = mat('oldwood', '#3c2415', .7, col2='#5a3822', nscale=4, stretch=(1, .1, 1)); green = mat('gshut', '#2a6a5a', .6, col2='#1f5246', nscale=5); rail = mat('railm', '#22252c', .45, .6)
    ws = [mat(f'ow{i}', a, .92, col2=b, nscale=.6, bump=.4, bscale=9, lo=.3, hi=.7) for i, (a, b) in enumerate((('#b8683c', '#8a4c30'), ('#c89a5c', '#a07440'), ('#7f8f86', '#5e6e66'), ('#a85a5a', '#7e4040'), ('#d0b48c', '#a68c68')))]; wall = mat('wallp', '#888888', .9); W, H = 3.2, 3.6
    def arch(w, ys, rise, n=9):     # pointed arch outline, left foot to right foot
        l = [(-w / 2, 0), (-w / 2, ys)] + [(-w / 2 + (w / 2) * (1 - math.cos(t / n * math.pi / 2)) ** .85, ys + rise * math.sin(t / n * math.pi / 2)) for t in range(1, n + 1)]; return l + [(-x, y) for x, y in l[::-1][1:]]
    def plate(w, h, pts, y0, z0, z1, m):    # a wall with that arch cut out
        P = [(x, y + y0) for x, y in pts]; n = len(P); vs = [(x, y, z) for z in (z1, z0) for x, y in P]; fs = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]; b = len(vs); T_ = [(-w / 2 + w * i / (n - 1), h) for i in range(n)]; vs += [(x, y, z1) for x, y in T_]; fs += [(i, b + i, b + i + 1, i + 1) for i in range(n - 1)]
        b2 = len(vs); vs += [(-w / 2, 0, z1), (w / 2, 0, z1), (P[0][0], 0, z1), (P[-1][0], 0, z1)]; fs += [(b2, b, 0, b2 + 2), (n - 1, b + n - 1, b2 + 1, b2 + 3)]
        if y0 > 0: vs += []; fs += [(b2 + 2, 0, n - 1, b2 + 3)]
        return mesh('plate', vs, fs, m)
    def bay(k, kind):
        def f():
            pts = arch(1.3, 1.25, .62); plate(W, H, pts, .8, -.3, 0, wall); c, e = ROOM[abs(k)]; on = k >= 0
            a = glow(f'rm{k}', c, e * .8) if on else mat('gdark', '#0a0d14', .06, spec=.9); quad(-.9, .6, -.32 if not on else -1.4, .9, 2.8, -.32 if not on else -1.4, a)
            if on: s = glow(f'rs{k}', c, e * .4); quad(-.9, .6, -1.4, -.9, 2.8, -.3, s); quad(.9, .6, -1.4, .9, 2.8, -.3, s); quad(-.9, 2.8, -1.4, .9, 2.8, -.3, s); quad(-.9, .6, -1.4, .9, .6, -.3, s); ball(0, 2.3, -.8, .12, glow('lampb', '#fff0cc', 9), seg=10)
            for x in (-.33, 0, .33): box(x, .8, -.2, .04, 1.8, .05, wd, bevel=0)
            box(0, 2.0, -.2, 1.3, .05, .05, wd, bevel=0); p2 = [(x * 1.18, y * 1.06) for x, y in pts]; wire([(x, y + .78, .03) for x, y in p2], .05, st2); box(0, H - .30, .10, W, .14, .30, st2, bevel=.02); box(0, H - .16, .16, W, .10, .44, st2, bevel=.02); box(-W / 2, 0, .05, .26, H, .14, st2, bevel=.01)
            if kind == 1:   # shutters open
                for s in (-1, 1): box(s * .98, .8, .22, .05, 1.5, .55, green, bevel=0); [box(s * .955, .9 + j * .17, .22, .03, .04, .46, wd, bevel=0) for j in range(8)]
            if kind == 2:   # a carved wooden balcony
                box(0, .45, .55, 2.5, .14, 1.1, wd); [cyl((-1.15 + i * .2875, .59, 1.0), (-1.15 + i * .2875, 1.35, 1.0), .03, wd, n=8) for i in range(9)]; box(0, 1.35, 1.0, 2.5, .08, .12, wd); [cyl((s * 1.15, .59, 1.0), (s * 1.15, 2.9, 1.0), .05, wd) for s in (-1, 1)]; mesh('chajja', [(-1.45, 2.85, 1.35), (1.45, 2.85, 1.35), (1.3, 3.2, 0), (-1.3, 3.2, 0)], [(0, 1, 2, 3)], wd); [mesh('br', [(s * .9, .45, 1.0), (s * .9, .45, 0), (s * .9, -.3, 0)], [(0, 1, 2)], wd) for s in (-1, 1)]; bulbs((-1.15, 2.75, 1.05), (1.15, 2.75, 1.05), 8, .15, ['#ffb84a'], .05, 18)
        return f
    ON = [fuse(bay(k, i % 3), wall) for i, k in enumerate((0, 1, 2, 3, 5, 0, 1, 3, 2))]; OFF = [fuse(bay(-k, i), wall) for i, k in ((0, 1), (1, 2), (2, 3))]
    def house(x, z, a, cols, rows, seed, y=0):
        r = random.Random(seed); m = r.choice(ws); wide = cols * W
        for i in range(cols):
            for j in range(rows): px, pz = face(x, z, a, (i + .5 - cols / 2) * W); put(r.choice(ON if r.random() < .6 else OFF), px, y + 3.6 + j * H, pz, a, m)
        c = face(x, z, a, 0, -4.4); box(c[0], y, c[1], wide, 3.6 + rows * H, 8, m, ry=a, bevel=0); h = y + 3.6 + rows * H; c2 = face(x, z, a, 0, -.1)
        for i in range(int(wide / .8)): q = face(x, z, a, -wide / 2 + .4 + i * .8, -.1); box(q[0], h, q[1], .56, .9, .22, m, ry=a, bevel=.04)
        if r.random() < .5: q = face(x, z, a, r.uniform(-.25, .25) * wide, -4); watertank(q[0], h, q[1], 0)
        if r.random() < .45: q = face(x, z, a, r.uniform(-.2, .2) * wide, -3); lathe(q[0], h, q[1], [(1.6, 0), (1.6, 1.5), (1.75, 1.6), (1.6, 1.7), (1.72, 2.4), (1.35, 3.3), (.6, 4.0), (.12, 4.4), (.08, 5.2), (0, 5.3)], st2, 28)
    pave = mat('cobble', '#6f5d50', .8, col2='#4c3f38', nscale=1.4, bump=.6, bscale=10); ground(pave)
    shops = [('Raat Bazaar', '#8a1230', '#ffd34d'), ('Bangles', '#c0307a', '#fff0c0'), ('Attar House', '#1a5a4a', '#ffe08a'), ('Kebab Corner', '#b83a18', '#fff0c0'), ('Paan Mahal', '#1f6a2a', '#fff3a0'), ('Pearl Palace', '#2a3a8a', '#ffffff'), ('Irani Chai', '#5b2a12', '#ffe6b0')]
    def shopf(x, z, a, k):
        t, bg, fg = shops[k % 7]; r = random.Random(k); q = face(x, z, a, 0, .10); e = ROOM[(k * 2) % 4]; box(q[0], .3, q[1], 4.0, 2.7, .05, glow(f'shw{(k * 2) % 4}', e[0], 1.7), ry=a, bevel=0)
        for i in range(24): s = face(x, z, a, -1.75 + (i % 8) * .5, .22 + .10 * (2 - i // 8)); c = ['#c4402a', '#e0a030', '#2f8a6a', '#c03a7a', '#e8d8b0', '#4a5fae'][r.randrange(6)]; box(s[0], .3 + (i // 8) * .75, s[1], .38, r.uniform(.25, .62), .12, mat('goods' + c, c, .5), ry=a, bevel=0)
        s = face(x, z, a, 0, 1.1); g = [(-2.2, 3.3, 0), (2.2, 3.3, 0), (2.3, 2.7, 1.8), (-2.3, 2.7, 1.8)]; vs = [(*[face(x, z, a, u, d)[0]], y, face(x, z, a, u, d)[1]) for u, y, d in g]; mesh('aw', vs, [(0, 1, 2, 3)], mat('awn' + bg, bg, .85)); board(*[face(x, z, a, 0, .3)[0], 3.35, face(x, z, a, 0, .3)[1]], 4.2, .95, a, bg, fg, t, e=1.0); p = face(x, z, a, 0, 1.5); point(p[0], 2.3, p[1], 150, '#ffb45c', .25)
    i = 0
    for z in (-44, -33.6, -23.2, -12.8, -2.4, 8, 18.4, 28.8):
        for s in (-1, 1): i += 1; a = s * -math.pi / 2; house(s * 25.5, z, a, 3, 2 + i * 7 % 3, i); [shopf(s * 25.4, z + q, a, i * 2 + (q > 0)) for q in (-2.4, 2.4)]
    for x in (-25, -15.4, 15.4, 25): i += 1; house(x, -51.5, 0, 3, 2 + i % 2, i); [shopf(x + q, -51.4, 0, i * 2 + (q > 0)) for q in (-2.4, 2.4)]
    for x in (-20, -10, 0, 10, 20): i += 1; house(x, 32, math.pi, 3, 2 + i % 3, i); [shopf(x + q, 31.9, math.pi, i * 2 + (q > 0)) for q in (-2.4, 2.4)]
    for k in range(60): a = k / 60 * 6.283; d = R.uniform(56, 120); (abs(math.sin(a) * d) < 26 and math.cos(a) < 0) or house(math.sin(a) * d, -10 + math.cos(a) * d, a + math.pi, 4, R.randint(2, 4), 100 + k)
    # the great gate at the end of the turf, washed in light (a made-up monument)
    gx, gz = 0, -60; Wd = 15; base = mat('gate', '#e2c08a', .8, col2='#b98f5c', nscale=.35, bump=.3, bscale=6)
    def gatewall():
        plate(Wd, 17.5, arch(8.2, 6.6, 5.2, 14), 0, -1.4, 0, base)
        for r_, m_ in ((1.10, st2), (1.2, base), (1.27, st2)): wire([(x * r_, y * (1 + (r_ - 1) * .6), .08) for x, y in arch(8.2, 6.6, 5.2, 14)], .16, m_)
        for k in range(9): q = arch(1.05, 1.0, .5, 5); wire([(x - 6 + k * 1.5, y + 13.2, .06) for x, y in q], .07, st2); mesh('nk', [(x - 6 + k * 1.5, y + 13.2, .03) for x, y in q], [tuple(range(len(q)))], glow('niche', '#ff9a3c', 1.6))
        for y, h in ((12.6, .35), (15.6, .5), (17.3, .4)): box(0, y, .15, Wd, h, .6, st2, bevel=.05)
        for k in range(16): box(-7.0 + k * .93, 17.7, .1, .62, 1.1, .35, base, bevel=.08)
        for s in (-1, 1):
            for j in range(4): box(s * 5.7, 1.0 + j * 2.9, .05, 1.9, 2.3, .12, st2, bevel=.05); box(s * 5.7, 1.2 + j * 2.9, .10, 1.5, 1.9, .08, base, bevel=.03)
    gw = fuse(gatewall, base)
    for k in range(4): a = k * math.pi / 2; p = face(gx, gz, a, 0, Wd / 2); put(gw, p[0], 0, p[1], a)
    for a in (-1, 1):
        for b in (-1, 1):
            x, z = gx + a * Wd / 2, gz + b * Wd / 2; prof = [(1.9, 0), (1.9, .8), (1.65, 1)]
            for y0, r_ in ((9, 1.55), (17.5, 1.45), (24, 1.35), (30, 1.25)): prof += [(r_, y0 - 1), (r_ + .15, y0 - .8), (r_ + .75, y0 - .1), (r_ + .75, y0 + .15), (r_ - .02, y0 + .16)]
            prof += [(1.2, 31.5), (1.45, 32), (1.62, 33), (1.35, 34.4), (.6, 35.6), (.14, 36.2), (.1, 38), (0, 38.1)]; lathe(x, 0, z, prof, base, 40)
            for y0, r_ in ((9.2, 2.25), (17.7, 2.15), (24.2, 2.05), (30.2, 1.95)):
                for k in range(18): q = k / 18 * 6.283; cyl((x + math.cos(q) * r_, y0, z + math.sin(q) * r_), (x + math.cos(q) * r_, y0 + .85, z + math.sin(q) * r_), .05, st2, n=6)
                wire([(x + math.cos(k / 24 * 6.283) * r_, y0 + .88, z + math.sin(k / 24 * 6.283) * r_) for k in range(25)], .07, gold)
                for k in range(8): q = k / 8 * 6.283; pp = (x + math.cos(q) * 2.0, y0 + .3, z + math.sin(q) * 2.0); (k % 2 == 0) and point(*pp, 170, '#ffa040', .2)
    for x in (-10.5, -5, 5, 10.5): spot(x, .6, -47.5, (x * .75, 14, -53), 5200, 70, '#ffb060', .8, .4)
    spot(0, .5, -58, (0, 12, -61), 2600, 110, '#ff8a3c', .8, .4); spot(-7, .6, -46, (-7, 34, -53), 9000, 26, '#ffc070', .8, .3); spot(7, .6, -46, (7, 34, -53), 9000, 26, '#ffc070', .8, .3)
    cl = ['#ffc14a', '#ff5a3a', '#4ac8ff', '#ff5ab8', '#8aff5a']
    for z in range(-46, 30, 9): bulbs((-25, 8.6, z), (25, 8.8, z + 3), 70, 1.6, cl, .09, 16)
    for s in (-1, 1): [bulbs((s * 24.8, 6.9, -48 + k * 11), (s * 24.8, 6.9, -37 + k * 11), 26, .9, ['#ffc14a'], .08, 18) for k in range(7)]
    bulbs((-24, 9.5, -50), (24, 9.5, -50), 90, 1.5, ['#ffc14a', '#ff5a3a'], .10, 18)
    stl = [stall('#c4302a', '#ffe9b0', 'Haleem', 1), stall('#1f7a6a', '#ffe08a', 'Falooda', 2), stall('#e09a1c', '#7a1a10', 'Jalebi', 3), stall('#7a2f9a', '#ffd0e8', 'Bangles', 4)]
    for k in range(6):
        for s in (-1, 1): put(stl[(k + (s > 0)) % 4], s * 20.6, 0, -38 + k * 10.5, -s * 1.57); point(s * 19, 2.3, -38 + k * 10.5, 110, '#ffc27a', .2)
    rk = rick(); sc = [scooter(c) for c in ('#c83a2a', '#2a6a9a', '#e0c040', '#4a4a52')]
    for k in range(5): put(rk, -13 + k * 6.4 if k != 2 else 13, 0, -47.6, R.uniform(-.6, .6)); 
    for k in range(9): put(sc[k % 4], -21 + R.uniform(-.2, .2), 0, -33 + k * 1.1, 1.3)
    ball(-150, 150, -420, 17, glow('moon', '#fff0cc', 2.4)); sky('#070618', '#2c1646', '#a04a3a', .55); return dict(fog='#6a3a38', fd=210, ex=1)

# ---------- a sheet of artificial grass seen from straight above; copies meet at the edges
def turf():
    S = .5; r = random.Random(3); vs = []; fs = []; cs = [mat(f'bl{i}', c, .55, spec=.25) for i, c in enumerate(('#8a8a8a', '#a8a8a8', '#c4c4c4', '#6e6e6e'))]; quad(-S, -.001, -S, S, -.001, S, mat('back', '#2a2a2a', 1)); groups = [([], []) for _ in cs]
    for i in range(15000):
        x, z, a = r.uniform(0, S), r.uniform(0, S), r.uniform(0, 6.283); ln = r.uniform(.016, .036); w = r.uniform(.0011, .0019); k = r.choices(range(4), (4, 4, 1.4, 2))[0]; vs, fs = groups[k]; lean = r.uniform(.4, 1.0); c, s = math.cos(a), math.sin(a); pts = [(ln * lean * (t / 4) ** 1.4, .020 * math.sin(min(1, t / 4 * 1.2) * 1.5) * (1.15 - lean * .4), w * (1 - (t / 4) ** 3 * .8)) for t in range(5)]
        for ox in (-S, 0, S):
            for oz in (-S, 0, S):
                X_, Z_ = x + ox - S / 2, z + oz - S / 2
                if abs(X_) > S / 2 + .04 or abs(Z_) > S / 2 + .04: continue
                b = len(vs)
                for d, h, q in pts: vs += [(X_ + c * d - s * q, h, Z_ + s * d + c * q), (X_ + c * d + s * q, h, Z_ + s * d - c * q)]
                fs += [(b + t * 2, b + t * 2 + 1, b + t * 2 + 3, b + t * 2 + 2) for t in range(4)]
    for m, (v, f) in zip(cs, groups): mesh('blades', v, f, m)
    sky('#ffffff', '#ffffff', '#ffffff', .75); sun((-.35, -1, -.25), 2.2, '#ffffff', .1); c = cam(); c.data.type = 'ORTHO'; c.data.ortho_scale = S; c.location = V(0, 1, 0); c.rotation_euler = Euler((0, 0, 0)); setup(64); s = C.scene; s.view_layers[0].use_pass_normal = True
    os.makedirs(A.tmp, exist_ok=True); s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.resolution_x = s.render.resolution_y = 1024; s.render.filepath = f'{A.tmp}/turf.exr'; bpy.ops.render.render(write_still=True)

def far_blocks():
    """simple lit towers for the skyline, unit sized"""
    out = []
    for k in range(6):
        m = bpy.data.materials.new(f'far{k}'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*rgb(['#1c2340', '#2a2238', '#1b2c3a', '#33283a', '#20304a', '#2b2b38'][k]), 1); b.inputs['Roughness'].default_value = .5
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (13 + k * 2, 13 + k * 2, 30 + k * 5); sn = nt.nodes.new('ShaderNodeVectorMath'); sn.operation = 'FLOOR'; fr_ = nt.nodes.new('ShaderNodeVectorMath'); fr_.operation = 'FRACTION'; wn = nt.nodes.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '3D'; oi = nt.nodes.new('ShaderNodeObjectInfo'); ad = nt.nodes.new('ShaderNodeVectorMath'); ad.operation = 'ADD'
        K = nt.links.new; K(tc.outputs['Generated'], mp.inputs[0]); K(mp.outputs[0], sn.inputs[0]); K(mp.outputs[0], fr_.inputs[0]); K(sn.outputs[0], ad.inputs[0]); K(oi.outputs['Random'], ad.inputs[1]); K(ad.outputs[0], wn.inputs[0]); r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .60; e[0].color = (0, 0, 0, 1); e[1].position = 1; e[1].color = (1, 1, 1, 1); K(wn.outputs['Value'], r.inputs[0])
        sp = nt.nodes.new('ShaderNodeSeparateXYZ'); K(fr_.outputs[0], sp.inputs[0]); g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .42; K(sp.outputs[2], g.inputs[0]); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; K(g.outputs[0], mu.inputs[0]); K(r.outputs[0], mu.inputs[1]); m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; m2.inputs[1].default_value = 1.5; K(mu.outputs[0], m2.inputs[0])
        cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].color = (*rgb('#ffb35c'), 1); e[1].color = (*rgb('#bcd4ff'), 1); e.new(.5).color = (*rgb('#ffe2b0'), 1); K(wn.outputs['Color'], cr.inputs[0]); K(cr.outputs[0], b.inputs['Emission Color']); K(m2.outputs[0], b.inputs['Emission Strength'])
        o = box(0, 0, 0, 1, 1, 1, m, bevel=0); me = o.data
        for v in me.vertices: v.co.z += .5
        bpy.data.objects.remove(o); out.append(me)
    return out

def pano(name, info):
    from PIL import Image
    s = C.scene; os.makedirs(A.tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True); setup(A.spp, clamp=5); s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 2; s.cycles.adaptive_threshold = .06; s.cycles.use_light_tree = True
    c = cam(); c.data.type = 'PANO'; c.location = V(*EYE); c.rotation_euler = Euler((math.pi / 2, 0, 0)); q = c.data
    q.panorama_type = 'EQUIRECTANGULAR'; q.latitude_min = math.radians(LAT[0]); q.latitude_max = math.radians(LAT[1]); q.longitude_min = -math.pi; q.longitude_max = math.pi
    h = int(A.w * (LAT[1] - LAT[0]) / 360) // 2 * 2; s.view_layers[0].use_pass_z = True; s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    s.render.resolution_x = A.w; s.render.resolution_y = h; s.render.filepath = f'{A.tmp}/{name}.exr'; print('render', name, A.w, h, len(bpy.data.objects), flush=True); bpy.ops.render.render(write_still=True); print('done %.0fs' % (time.time() - T0), flush=True)
def floorlight(name, col):
    """what falls on the turf, seen from straight above on white: pools of the floodlights, the shade of boards and poles"""
    s = C.scene
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' or o.type == 'MESH' and not o.name.startswith('keep'): bpy.data.objects.remove(o)
    w = mat('white', '#cccccc', 1, spec=0); quad(-9.5, 0, -28, 9.5, 0, 6.5, w); bd = mat('bdw', '#6a5a80', .8)
    for x in (-9.56, 9.56): box(x, 0, -10.75, .12, 1.15, 34.5, bd, bevel=0)
    for z in (-28.06, 6.56): box(0, 0, z, 19.2, 1.15, .12, bd, bevel=0)
    for i in range(7):
        for x in (-9.5, 9.5): cyl((x, 0, -28 + 34.5 * i / 6), (x, 8.2, -28 + 34.5 * i / 6), .065, bd)
    cagelights(col); sky('#26304a', '#3a3a5a', '#4a4a6a', .35); s.render.image_settings.media_type = 'IMAGE'; setup(256, clamp=0); s.view_layers[0].use_pass_z = False
    c = cam(); c.data.type = 'ORTHO'; c.data.ortho_scale = 34.5; c.location = V(0, 9, -10.75); c.data.clip_end = 20; c.data.clip_start = 8.0; c.rotation_euler = Euler((0, 0, 0)); c.data.sensor_fit = 'VERTICAL'; s.render.image_settings.media_type = 'IMAGE'; L.render(f'{A.tmp}/{name}_f.exr', 282, 512)

if __name__ == '__main__':
    reset(); L.T0 = time.time()
    if A.place == 'turf': turf(); sys.exit()
    if A.place == 'floor': floorlight('floor', '#ffffff'); sys.exit()
    FAR = far_blocks(); info = globals()[A.place](); cagelights({'roof': '#eaf2ff', 'metro': '#fff0d8', 'rain': '#dff0ff', 'old': '#fff2d6'}[A.place], .55); pano(A.place, info); import json; json.dump(info, open(f'{A.tmp}/{A.place}.json', 'w'))
