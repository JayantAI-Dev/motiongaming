"""The four places in Smash Adda, built and path-traced here, then used as the game's backdrop.
  python places.py club|roof|hill|arena --out ../img --people ../models [--w 4096 --spp 96] [--quick]"""
import argparse, sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scene_lib import *
import scene_lib as L
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='img'); ap.add_argument('--people', default='models'); ap.add_argument('--w', type=int, default=3072); ap.add_argument('--spp', type=int, default=24); ap.add_argument('--quick', action='store_true'); A = ap.parse_args()

def wood(n, a, b, rough=.45, coat=.15, s=1.6, st=(1, 1, .12)): return mat(n, a, rough, col2=b, kind='wave', nscale=s, stretch=st, lo=.1, hi=.9, coat=coat, bump=.12, bscale=60)
def plastic_chair(m):
    def f():
        box(0, .42, 0, .44, .03, .42, m, bevel=.012); box(0, .44, -.20, .42, .42, .025, m, rx=-.18, bevel=.01)
        for x in (-1, 1):
            for z in (-1, 1): cyl((x * .19, .43, z * .18), (x * .23, 0, z * .22), .018, m)
            box(x * .22, .62, 0, .03, .025, .40, m, bevel=.008); cyl((x * .22, .63, .17), (x * .22, .43, .19), .013, m)
    return f
def fan(x, y, z, a=.3, m=None):
    m = m or mat('fan', '#e9e2cf', .35, coat=.3); d = mat('fandk', '#5a3f28', .4); cyl((x, y, z), (x, y + .9, z), .012, d); lathe(x, y - .07, z, [(0, 0), (.09, .0), (.13, .04), (.13, .08), (.07, .12), (0, .13)], m)
    for k in range(3): 
        o = box(0, 0, .42, .13, .008, .56, m, rx=0, bevel=.002); r = a + k * 2.094; o.location = V(x + math.sin(r) * .42, y - .02, z + math.cos(r) * .42); o.rotation_euler = Euler((0, .16, r))
def plant(x, z, m_pot, leaf, n=16, h=.9, y=0, pr=.16, seed=1):
    r = random.Random(seed); lathe(x, y, z, [(pr * .65, 0), (pr * .7, 0), (pr, pr * 1.7), (pr * 1.08, pr * 1.7), (pr * 1.08, pr * 1.95), (pr * .9, pr * 1.95), (pr * .88, pr * 1.75), (0, pr * 1.75)], m_pot); vs = []; fs = []
    for k in range(n):
        a = r.uniform(0, 6.28); L_ = h * r.uniform(.6, 1.1); lean = r.uniform(.2, .8); wd = L_ * .10; ps = []
        for i in range(7):
            t = i / 6; d = lean * t ** 1.6 * L_; hh = L_ * (t - lean * .45 * t * t); w = wd * math.sin(math.pi * min(1, .12 + t * .88)) ** .8; ps.append((d, hh, w))
        b = len(vs)
        for d, hh, w in ps:
            for q, dy in ((-1, .25), (0, 0), (1, .25)): vs.append((x + math.cos(a) * d - math.sin(a) * w * q, y + pr * 1.7 + hh + abs(q) * w * dy, z + math.sin(a) * d + math.cos(a) * w * q))
        for i in range(6): 
            for q in range(2): fs.append((b + i * 3 + q, b + i * 3 + q + 1, b + i * 3 + q + 4, b + i * 3 + q + 3))
    mesh('leaf', vs, fs, leaf, True)
def trophy(x, y, z, s, m, base):
    box(x, y, z, .09 * s, .05 * s, .09 * s, base, bevel=.003); lathe(x, y + .05 * s, z, [(.03 * s, 0), (.012 * s, .03 * s), (.012 * s, .07 * s), (.05 * s, .11 * s), (.065 * s, .2 * s), (.06 * s, .2 * s), (.045 * s, .12 * s), (0, .1 * s)], m)
    for q in (-1, 1): wire([(x + q * (.055 + .03 * math.sin(t / 8 * math.pi)) * s, y + (.12 + .10 * t / 8) * s, z) for t in range(9)], .004 * s, m)

# ======================================================================== Mitali Sangha, the old para club, a monsoon afternoon
def club():
    W, Bk, Fr, Hh = 4.7, -6.3, 6.5, 4.3
    fl = mat('floor', '#4a1610', .19, col2='#66241a', nscale=1.4, coat=.5, bump=.02, bscale=5, lo=.3, hi=.7); bd = mat('border', '#17120f', .2, coat=.4)
    lime = mat('lime', '#6fa896', .82, col2='#8fbfa9', nscale=1.1, bump=.25, bscale=14, lo=.42, hi=.6); cream = mat('cream', '#e7d9b4', .85, col2='#cdb98c', nscale=.9, bump=.25, bscale=14, lo=.45, hi=.72)
    line = mat('line', '#7b2d1e', .6); wd = wood('teak', '#43240f', '#5e361b'); wd2 = wood('teak2', '#5b3419', '#8a5a30', .5); green = mat('shutter', '#1f5a46', .5, col2='#2c7058', nscale=6, bump=.1); white = mat('white2', '#e9e6dd', .5); ceil = mat('ceil', '#d8cdb0', .9, col2='#b7a884', nscale=.7, bump=.2, bscale=10)
    quad(-W, 0, Bk, W, 0, Fr, fl)
    for x in (-W + .35, W - .35): box(x, -.004, 0, .10, .006, 12.8, bd, bevel=0)
    box(0, -.004, Bk + .35, 2 * W - .7, .006, .10, bd, bevel=0); quad(-W, Hh, Bk, W, Hh, Fr, ceil)
    for z in (-5, -3, -1, 1, 3, 5): box(0, Hh - .22, z, 2 * W, .22, .16, wd)
    for x in (-2.6, 0, 2.6): box(x, Hh - .08, 0, .08, .08, 12.8, wd2)
    def wallseg(x0, x1, y0, y1, side, z=None):
        # side: 'b' back wall (spans x), 'l','r' side walls (spans z)
        for a, b, m in ((y0, min(y1, 1.35), lime), (max(y0, 1.35), y1, cream)):
            if b <= a: continue
            if side == 'b': box((x0 + x1) / 2, a, Bk - .15, x1 - x0, b - a, .3, m, bevel=0)
            else: box((-W - .15) if side == 'l' else (W + .15), a, (x0 + x1) / 2, .3, b - a, x1 - x0, m, bevel=0)
    def window(c, side, w=1.15, y0=.9, y1=3.2, op=1.25):
        hw = w / 2
        def at(u, d): return (c + u, Bk + d) if side == 'b' else ((-W - d * -1 if side == 'l' else W - d), c + u)
        def bx(u, y, d, wu, h, dd, m, turn=0):
            x, z = at(u, d); box(x, y, z, wu if side == 'b' else dd, h, dd if side == 'b' else wu, m, ry=turn)
        for u in (-hw - .04, hw + .04): bx(u, y0 - .05, -.02, .09, y1 - y0 + .1, .16, wd)
        bx(0, y1, -.02, w + .2, .10, .16, wd); bx(0, y0 - .10, .03, w + .3, .07, .26, wd); bx(0, (y0 + y1) / 2 + .35, -.08, w, .05, .06, wd)
        for k in range(1, 7): x, z = at(-hw + w * k / 7, -.1); cyl((x, y0, z), (x, y1, z), .009, mat('bar', '#2a2522', .4, .8))
        # louvred shutters swung open into the room
        for sd in (-1, 1):
            def leaf():
                L_ = hw - .01; box(L_ / 2, y0, 0, L_, .06, .035, green); box(L_ / 2, y1 - .06, 0, L_, .06, .035, green); box(L_ / 2, (y0 + y1) / 2, 0, L_, .06, .035, green)
                for u in (.025, L_ - .025): box(u, y0, 0, .05, y1 - y0, .035, green)
                n = int((y1 - y0) / .062)
                for i in range(1, n): box(L_ / 2, y0 + i * .062, 0, L_ - .09, .052, .008, green, rx=.6, bevel=0)
            g = group(leaf); x, z = at(sd * hw, .03); base = {'b': 0, 'l': -math.pi / 2 * -1, 'r': -math.pi / 2}[side]; ang = base + (sd > 0) * math.pi + sd * op * (1 if side != 'x' else 1)
            if side == 'b': ang = (math.pi - op if sd > 0 else op) * -1
            elif side == 'l': ang = (math.pi / 2 + (math.pi - op) if sd < 0 else math.pi / 2 + op) ; ang = (-math.pi / 2 + op) if sd < 0 else (math.pi / 2 - op)
            else: ang = (math.pi + math.pi / 2 - op) if sd < 0 else (math.pi / 2 + op)
            M = Matrix.Translation(V(x, 0, z)) @ Matrix.Rotation(ang, 4, 'Z')
            for o in g: o.matrix_world = M @ o.matrix_world
    wz = [-4.7, -2.2, .3, 2.8]
    e = [-6.6] + [q for c in wz for q in (c - .575, c + .575)] + [6.6]
    for i in range(0, len(e), 2): wallseg(e[i], e[i + 1], 0, Hh, 'l')
    for c in wz: wallseg(c - .575, c + .575, 0, .9, 'l'); wallseg(c - .575, c + .575, 3.2, Hh, 'l'); window(c, 'l')
    wallseg(-6.6, 6.6, 0, Hh, 'r')
    # back wall: a door out to the wet garden, and one window
    dx0, dx1 = 2.0, 3.3; wx = -2.55
    for a, b in ((-W - .3, wx - .575), (wx + .575, dx0), (dx1, W + .3)): wallseg(a, b, 0, Hh, 'b')
    wallseg(wx - .575, wx + .575, 0, .9, 'b'); wallseg(wx - .575, wx + .575, 3.2, Hh, 'b'); window(wx, 'b'); wallseg(dx0, dx1, 2.75, Hh, 'b')
    for x in (dx0, dx1): box(x, 0, Bk + .02, .10, 2.8, .2, wd)
    box((dx0 + dx1) / 2, 2.72, Bk + .02, 1.5, .12, .2, wd); box(3.34, .02, Bk + .60, .05, 2.68, 1.2, green, bevel=.004)
    for y in (.3, 1.05, 1.8): box(3.31, y, Bk + .60, .02, .55, .8, mat('shutter2', '#17483a', .5))
    for s in (-1, 1): box(s * (W - .03), 1.33, 0, .04, .05, 13, line, bevel=0)
    for a, b in ((-W, wx - .65), (wx + .65, dx0 - .05), (dx1 + .05, W)): box((a + b) / 2, 1.33, Bk + .02, b - a, .05, .04, line, bevel=0); box((a + b) / 2, 0, Bk + .02, b - a, .14, .03, bd, bevel=0)
    # club name painted on the back wall
    red = mat('paint', '#8e1f17', .7); text('MITALI SANGHA', -.25, 3.42, Bk + .01, .36, red, ext=.002); text('Shyambazar  ·  Estd. 1951', -.25, 3.10, Bk + .01, .15, mat('paint2', '#1f4d3f', .7), ext=.002)
    # honour board, photographs, clock
    box(.35, 1.72, Bk + .03, 1.25, 1.02, .05, wd); blk = mat('board', '#101614', .6); box(.35, 1.79, Bk + .055, 1.10, .88, .02, blk); gold = mat('gold', '#d9a840', .3, .9)
    text('CHAMPIONS', .35, 2.56, Bk + .07, .085, gold, ext=.001)
    for i, t in enumerate(('1968   S. BASU', '1971   MIRA SEN', '1972   MIRA SEN', '1974   MIRA SEN', '1983   A. GHOSH', '1996   P. DUTTA')): text(t, .35, 2.42 - i * .105, Bk + .07, .065, mat('chalk', '#efe8d2', .8), ext=.001)
    for i, (x, y, w, h) in enumerate(((-1.35, 2.25, .42, .52), (-.80, 2.35, .34, .28), (-.80, 1.95, .34, .30), (1.35, 2.35, .36, .44), (1.35, 1.88, .36, .3))):
        box(x, y - h / 2, Bk + .03, w, h, .03, wd2); box(x, y - h / 2 + .03, Bk + .048, w - .07, h - .06, .006, mat(f'ph{i}', '#cfc3a4', .25, col2='#3f362a', nscale=5, coat=.6, lo=.3, hi=.7)); 
    lathe(-3.72, 0, 0, [(0, 0), (.01, 0)], white); o = cyl((-3.75, 2.9, Bk), (-3.75, 2.9, Bk + .06), .2, wd); cyl((-3.75, 2.9, Bk + .06), (-3.75, 2.9, Bk + .065), .175, white); box(-3.75, 2.9, Bk + .07, .012, .13, .004, blk); box(-3.70, 2.89, Bk + .07, .10, .012, .004, blk)
    # trophy cupboard on the right wall
    box(W - .28, 0, -4.4, .5, 2.15, 1.7, wd); box(W - .52, .95, -4.4, .06, 1.1, 1.5, mat('dk', '#1a100a', .8))
    for y in (.95, 1.32, 1.69): box(W - .42, y, -4.4, .28, .025, 1.55, wd2)
    gl = [mat('gold'), mat('silver', '#c9ccd0', .22, 1), mat('brass', '#b0793a', .3, 1)]
    for y in (.975, 1.345, 1.715):
        for k in range(6): trophy(W - .42, y, -5.05 + k * .26, R.uniform(.9, 1.35), gl[R.randrange(3)], mat('dkbase', '#16110e', .3))
    area(W - .75, 2.10, -4.4, (W - .35, 1, -4.4), .2, 1.4, 16, '#ffcf8a')
    for q in (-5.2, -4.4, -3.6): box(W - .56, .9, q, .04, 1.2, .05, wd)
    # carrom table, stacked chairs, benches, bucket, plants, bicycle-ish clutter
    box(-3.35, .78, -4.9, .92, .07, .92, wd, ry=.25); box(-3.35, .84, -4.9, .80, .012, .80, mat('ply', '#d8b071', .35, col2='#caa05f', kind='wave', nscale=2, stretch=(1, .1, 1), coat=.5), ry=.25)
    for a in (.25, 1.82, 3.39, 4.96): cyl((-3.35 + math.cos(a + .78) * .5, .78, -4.9 + math.sin(a + .78) * .5), (-3.35 + math.cos(a + 1.1) * .45, 0, -4.9 + math.sin(a + 1.1) * .45), .022, wd2)
    for k in range(9): r_ = 0 if k == 0 else .045; cyl((-3.35 + math.cos(k) * r_, .853, -4.9 + math.sin(k) * r_), (-3.35 + math.cos(k) * r_, .862, -4.9 + math.sin(k) * r_), .016, white if k % 2 else blk)
    ch = group(plastic_chair(mat('redpl', '#b3231c', .35, coat=.2))); 
    for k in range(5): copy(ch, 4.0, k * .075, -2.5, -math.pi / 2 + .1)
    for (x, z, r_) in ((-4.0, -3.4, 1.4), (4.05, -1.4, -1.5)): copy(ch, x, 0, z, r_)
    for o in ch: bpy.data.objects.remove(o)
    for x, z in ((-4.15, -.95), (4.1, .7)):
        box(x, .42, z, .36, .05, 1.7, wd2); 
        for dz in (-.7, .7): box(x, 0, z + dz, .30, .42, .06, wd)
    terr = mat('terra', '#9c4a2a', .8, col2='#7c3820', nscale=5, bump=.15); leaf = mat('leaf', '#2f6b2a', .4, col2='#4f8f35', nscale=7, trans=0, coat=.2)
    plant(1.72, -5.9, terr, leaf, 18, .95, seed=3); plant(-4.2, -5.85, terr, leaf, 20, 1.1, seed=5); plant(4.2, -5.75, terr, leaf, 14, .8, seed=8)
    lathe(-1.75, 0, -5.55, [(.11, 0), (.15, .28), (.16, .28), (.155, .30), (.14, .28), (.1, .05), (0, .05)], mat('bucket', '#3f7fae', .35, coat=.2))
    # scoreboard on an easel
    box(-1.95, .78, -5.7, .72, .52, .03, wd, rx=-.12, ry=.2); box(-1.94, .81, -5.68, .64, .45, .03, blk, rx=-.12, ry=.2)
    for q in (-.3, .3): cyl((-1.95 + q, 1.35, -5.75), (-1.95 + q * 1.15, 0, -5.55), .018, wd2)
    text('5 - 3', -1.93, 1.05, -5.655, .2, mat('chalk'), ry=.2, ext=.001)
    # rubber mats of bunting (small paper flags) across the room
    fc = [mat(f'fl{i}', c, .8) for i, c in enumerate(('#d23b2e', '#f0b429', '#2d7fb8', '#3a9a5c', '#e9e2d0'))]
    for z, s_ in ((-3.9, .35), (-1.9, .30)):
        p = sag((-W, 3.75, z), (W, 3.75, z - .3), s_, 40); wire(p, .003, white)
        for k in range(1, 40): x, y, zz = p[k]; mesh('fl', [(x - .075, y, zz), (x + .075, y, zz), (x + .01, y - .17, zz + .02 * math.sin(k))], [(0, 1, 2)], fc[k % 5])
    fan(0, 3.15, -3.0, .5); fan(0, 3.15, 1.4, 1.2)
    for x in (-2.2, 2.2):
        tube = mat('tube', '#f4fbff', .5, emit=9); cyl((x - .6, 3.62, -5.0 + .0), (x + .6, 3.62, -5.0), .016, tube); box(x, 3.64, -5.0, 1.3, .05, .06, white); 
    # outside: wet garden seen through the openings
    g = mat('grass', '#25471c', .8, col2='#3f6a28', nscale=3, bump=.3); quad(-30, -.25, -30, 30, -.25, Bk - .3, g); quad(-30, -.25, -30, -W - .3, -.25, 30, g)
    hedge = mat('hedge', '#1d4a1d', .7, col2='#5d9440', nscale=5, bump=1, bscale=12, lo=.35, hi=.7)
    for k in range(26): ball(-9 - R.random() * 3, R.uniform(.3, 2.6), -9 + k * .75, R.uniform(.8, 1.5), hedge)
    for k in range(22): ball(-8 + k * .8, R.uniform(.2, 2.4), -12 - R.random() * 2.5, R.uniform(.8, 1.6), hedge)
    for k in range(5): plant(2.0 + k * .45, -8.2 - (k % 2) * .8, terr, leaf, 12, 2.6, y=-.25, pr=.1, seed=20 + k)
    yel = mat('oldhouse', '#c08a3e', .9, col2='#a87434', nscale=1.5); box(6, -.3, -19, 9, 8, 3, yel, bevel=0)
    sky('#93adc0', '#c3d2da', '#dfe6e6', 1.5); sun((.86, -.62, -.42), 13, '#ffd9a0', .02)
    for c in wz: area(-W - .2, 2.05, c, (0, 1, c), 1.1, 2.2, 46, '#dfeaf0')
    area(wx, 2.05, Bk - .2, (wx, 1, 0), 1.1, 2.2, 38, '#dfeaf0'); area((dx0 + dx1) / 2, 1.4, Bk - .2, (1, 1, 0), 1.2, 2.6, 46, '#dfeaf0'); area(0, 3.9, 3.8, (0, 0, -1), 3, 2, 46, '#fff0da')
    table(); setup(A.spp, .6); return dict(glow=.08)

# ======================================================================== the terrace at night, Howrah bridge behind
def roof():
    fl = mat('rfloor', '#5a5550', .55, col2='#7a7168', nscale=.9, bump=.2, bscale=8, lo=.35, hi=.65, coat=.12); wall = mat('rwall', '#9c6552', .85, col2='#b98370', nscale=1.4, bump=.3, bscale=12); cap = mat('cap', '#d9cdb8', .8, col2='#b3a68e', nscale=2)
    quad(-7, 0, -7.5, 7, 0, 7, fl)
    for i in range(-6, 7): box(i, .001, 0, .012, .002, 14, mat('gap', '#2e2a28', .9), bevel=0)
    for i in range(-7, 7): box(0, .001, i, 14, .002, .012, mat('gap'), bevel=0)
    # parapet with jaali blocks
    for x0, z0, x1, z1 in ((-7, -7.5, 7, -7.5), (-7, -7.5, -7, 7), (7, -7.5, 7, 7)):
        n = int(math.hypot(x1 - x0, z1 - z0) / 1.75)
        for k in range(n):
            t = (k + .5) / n; x = x0 + (x1 - x0) * t; z = z0 + (z1 - z0) * t; hz = x0 != x1
            def b(du, y, w, h, m, d=.14): box(x + (du if hz else 0), y, z + (0 if hz else du), w if hz else d, h, d if hz else w, m, bevel=.004)
            s = (abs(x1 - x0) + abs(z1 - z0)) / n; b(0, 0, s, .30, wall); b(0, .84, s, .10, cap, .22); b(-s / 2 + .12, .3, .24, .54, wall)
            for c in range(5):
                for r_ in range(2): 
                    u = -s / 2 + .24 + (s - .24) * (c + .5) / 5; b(u, .3 + r_ * .27, .05, .27, wall, .08); b(u, .3 + r_ * .27 + .11, (s - .24) / 5, .05, wall, .08)
    # string lights
    bulb = mat('bulb', '#ffb04e', .4, emit=46); wirem = mat('wire', '#0c0c0c', .6); post = mat('post', '#2b2d30', .5, .7)
    posts = [(-3.6, -5.6), (3.6, -5.6), (-4.6, -1.2), (4.6, -1.2), (-4.6, 3.4), (4.6, 3.4)]
    for x, z in posts: cyl((x, 0, z), (x, 3.7, z), .03, post); cyl((x, 0, z), (x, .05, z), .16, post)
    def lights(a, b, s_, n):
        p = sag((a[0], 3.65, a[1]), (b[0], 3.65, b[1]), s_, n * 3); wire(p, .006, wirem)
        for k in range(1, n): x, y, z = p[k * 3]; cyl((x, y, z), (x, y - .05, z), .014, wirem); ball(x, y - .085, z, .034, bulb, seg=12); point(x, y - .09, z, 5.5, '#ffb45c', .035)
    lights(posts[0], posts[1], .45, 13); lights(posts[0], posts[3], .55, 15); lights(posts[2], posts[1], .55, 15); lights(posts[2], posts[5], .6, 15); lights(posts[4], posts[3], .6, 15); lights(posts[0], posts[2], .3, 7); lights(posts[1], posts[3], .3, 7)
    # water tanks, stair room, dish, washing line, sofa, plants
    tank = mat('tank', '#0d0e10', .35, coat=.2)
    for x, z, s_ in ((-5.4, -5.9, 1), (-6.2, -4.3, .85)):
        for q in (0, 1.57, 3.14, 4.71): cyl((x + math.cos(q) * .5, 0, z + math.sin(q) * .5), (x + math.cos(q) * .5, .7, z + math.sin(q) * .5), .04, post)
        prof = [(0, 0), (.62, 0)]; 
        for i in range(8): prof += [(.66, .06 + i * .15), (.62, .13 + i * .15)]
        prof += [(.5, 1.32), (.22, 1.42), (.22, 1.5), (0, 1.5)]; lathe(x, .7, z, [(a * s_, b * s_) for a, b in prof], tank)
    stair = mat('stair', '#2f6f73', .85, col2='#3f8a8b', nscale=1.2, bump=.3, bscale=12); box(5.6, 0, -5.9, 2.6, 2.75, 2.6, stair, bevel=.01); box(5.6, 2.75, -5.9, 2.9, .12, 2.9, cap); box(5.0, 0, -4.58, .86, 2.05, .05, mat('door', '#d9762b', .5)); box(5.95, 1.35, -4.585, .5, .55, .03, mat('win', '#ffd48a', .5, emit=5)); 
    for k in range(1, 4): box(5.95, 1.35 + k * .14, -4.56, .5, .015, .02, post)
    neon = mat('neon', '#ff3d7f', .4, emit=16); neon2 = mat('neon2', '#37e0d0', .4, emit=12)
    text('SMASH', 5.62, 2.98 + .28, -4.42, .52, neon, ext=.014); text('ADDA', 5.62, 2.44, -4.52, .40, neon2, ext=.012); box(5.62, 2.95, -4.46, 2.3, .62, .04, mat('nboard', '#15121c', .5))
    point(5.6, 2.3, -4.1, 26, '#ff4d88', .3)
    lathe(6.1, 2.87, -5.6, [(0, 0), (.03, 0), (.03, .3), (0, .3)], post); o = lathe(0, 0, 0, [(0, 0), (.2, .02), (.4, .08), (.5, .14)], mat('dish', '#c8ccd0', .4, .3)); o.location = V(6.1, 3.3, -5.6); o.rotation_euler = Euler((1.0, .3, 0))
    p = sag((-6.6, 2.1, -1.6), (-6.4, 2.1, 3.6), .15); wire(p, .004, wirem)
    for k, c in enumerate(('#e8e2d4', '#d94f3d', '#3f79b5', '#f0c24b', '#7fb59a')):
        z = -1.1 + k * .85; vs = []; n = 9
        for i in range(n): 
            for j in range(7): vs.append((-6.5 + .05 * math.sin(i * 1.3 + j * .5), 2.02 - j * .15, z + i * .08))
        mesh('cloth', vs, [(i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j) for i in range(n - 1) for j in range(6)], mat(f'cl{k}', c, .9), True)
    terr = mat('terra', '#9c4a2a', .8, col2='#7c3820', nscale=5, bump=.15); leaf = mat('leaf', '#2f6b2a', .4, col2='#4f8f35', nscale=7, coat=.2)
    for i, x in enumerate((-3.9, -3.2, -2.7, 2.5, 3.0, 3.6, 4.1)): plant(x, -6.95 + .2 * (i % 2), terr, leaf, 15, R.uniform(.55, 1.0), pr=R.uniform(.12, .17), seed=30 + i)
    for i, z in enumerate((-3.2, -2.5, 0.6)): plant(6.4, z, terr, leaf, 15, R.uniform(.6, 1.1), seed=50 + i)
    ch = group(plastic_chair(mat('bluepl', '#2166a6', .35, coat=.2)))
    for x, z, r_ in ((-4.4, -3.6, .9), (-3.6, -4.4, .45), (4.2, -3.3, -1.1), (4.7, -2.4, -1.4)): copy(ch, x, 0, z, r_)
    for o in ch: bpy.data.objects.remove(o)
    lathe(-4.05, 0, -3.95, [(0, .42), (.28, .42), (.28, .45), (0, .45)], mat('stool', '#8a5a30', .5)); cyl((-4.05, 0, -3.95), (-4.05, .42, -3.95), .03, post); lathe(-4.05, .45, -3.95, [(.05, 0), (.09, .06), (.08, .13), (.03, .16), (0, .17)], mat('kettle', '#b9bcc0', .25, 1))
    # the city
    lit = [mat(f'lw{i}', c, .5, emit=e) for i, (c, e) in enumerate((('#ffc873', 5), ('#ffe2b0', 4), ('#ff9d4a', 4), ('#9fd4ff', 2.6)))]; off = mat('dw', '#0c1018', .2)
    bc = [mat(f'bd{i}', a, .9, col2=b, nscale=.25) for i, (a, b) in enumerate((('#6b5568', '#8b6d74'), ('#4f5d78', '#66779a'), ('#8b6250', '#a87a60'), ('#5e6a5e', '#7a8878')))]
    vsL = {i: ([], []) for i in range(5)}
    def building(x, z, w, h, d, m):
        box(x, -14, z, w, 14 + h, d, bc[m], bevel=0); box(x, h, z, w + .3, .35, d + .3, bc[m], bevel=0); fz = z + d / 2 + .03; nx = max(2, int(w / 1.5)); ny = int((h + 6) / 2.6)
        for i in range(nx):
            for j in range(ny):
                k = R.randrange(4) if R.random() < .55 else 4; vs, fs = vsL[k]; cx = x - w / 2 + w * (i + .5) / nx; cy = h - 1.7 - j * 2.6; b = len(vs); vs += [(cx - .36, cy - .55, fz), (cx + .36, cy - .55, fz), (cx + .36, cy + .55, fz), (cx - .36, cy + .55, fz)]; fs.append((b, b + 1, b + 2, b + 3))
        fx = x - math.copysign(w / 2 + .03, x); nz = max(2, int(d / 1.6))
        for i in range(nz):
            for j in range(ny):
                k = R.randrange(4) if R.random() < .5 else 4; vs, fs = vsL[k]; cz = z - d / 2 + d * (i + .5) / nz; cy = h - 1.7 - j * 2.6; b = len(vs); vs += [(fx, cy - .55, cz - .36), (fx, cy - .55, cz + .36), (fx, cy + .55, cz + .36), (fx, cy + .55, cz - .36)]; fs.append((b, b + 1, b + 2, b + 3))
        if R.random() < .5: lathe(x + w * .2, h + .3, z, [(0, 0), (.6, 0), (.6, 1.1), (0, 1.3)], tank, 12)
        if R.random() < .5: cyl((x - w * .3, h, z), (x - w * .3, h + 2.4, z), .03, post)
    for k in range(9): 
        s_ = -1 if k % 2 else 1; building(s_ * R.uniform(12, 30), -16 - k * 2.6, R.uniform(5, 8), R.uniform(-1.5, 4.5), 6, R.randrange(4))
    for k in range(14): building(-46 + k * 7 + R.uniform(-1, 1), -44 - R.uniform(0, 8), R.uniform(5, 7), R.uniform(-6, -.5) if abs(-46 + k * 7) < 24 else R.uniform(0, 7), 6, R.randrange(4))
    for s_ in (-1, 1):
        for k in range(5): building(s_ * R.uniform(13, 17), 8 - k * 7, 6, R.uniform(0, 5), 5, R.randrange(4))
    for k in range(5): mesh('wins', *vsL[k], lit[k] if k < 4 else off)
    # river and the great cantilever bridge
    quad(-600, -15, -900, 600, -15, -52, mat('river', '#0a1626', .10, bump=.6, bscale=1.2, metal=.2, stretch=(1, 1, 1)))
    st = mat('steel', '#a7b6c6', .5, .4, emit=.35); gl = mat('brglow', '#ffb050', .5, emit=26); vio = mat('brglow2', '#a06bff', .5, emit=6); Z = -190
    def prof(x):
        a = abs(x)
        if a < 34: return 13 + (a / 34) ** 2 * 6
        if a < 62: t = (a - 34) / 28; return 19 + t ** 1.6 * 27
        t = (a - 62) / 62; return 46 * (1 - t) ** 1.5 + 9
    xs = [i * 6.2 for i in range(-20, 21)]; 
    for dz in (0, 14):
        for i in range(len(xs) - 1):
            x0, x1 = xs[i], xs[i + 1]; a, b = prof(x0), prof(x1); cyl((x0, a, Z - dz), (x1, b, Z - dz), .75, st, n=6); cyl((x0, 5, Z - dz), (x1, 5, Z - dz), .8, st, n=6); cyl((x0, 5, Z - dz), (x0, a, Z - dz), .42, st, n=6)
            up = (i % 2 == 0); cyl((x0, 5 if up else a, Z - dz), (x1, b if up else 5, Z - dz), .4, st, n=6)
            if dz == 0: cyl((x0, a + .9, Z + .6), (x1, b + .9, Z + .6), .22, vio, n=5)
    for s_ in (-1, 1):
        for dz in (0, 14): box(s_ * 62, -15, Z - dz, 3.4, 63, 3.4, st, bevel=0)
        ball(s_ * 62, 49, Z, 1.0, mat('redl', '#ff2a1a', .5, emit=30))
    for i in range(-42, 43): ball(i * 3, 7.2, Z + 1.5, .40, gl, seg=8)
    box(0, 3.4, Z - 7, 260, 1.4, 15, st, bevel=0)
    for k in range(120): ball(R.uniform(-420, 420), R.uniform(-13, 4), -330 - R.random() * 60, R.uniform(.5, 1.1), lit[R.randrange(3)], seg=6)
    for k in range(60): h = R.uniform(4, 26); box(-420 + k * 14, -15, -400, 11, 15 + h * .5, 6, mat('far', '#1b2740', .9, emit=.05), bevel=0)
    nt, r_, bg = sky('#0a1330', '#1c2b5e', '#6a4a78', .75)
    ball(-120, 175, -560, 12, mat('moon', '#fff3d8', .9, emit=3.2)); area(-6, 9, 3, (0, .7, -.5), 5, 5, 95, '#6f8cff'); area(0, 4.2, .8, (0, 0, -.4), 3, 4, 70, '#ffc27a')
    table('#1d6b52'); setup(A.spp, .55); return dict(glow=.085)

# ======================================================================== Meghpur, a toy-train station in the hills, at sunrise
def hill():
    fl = mat('plat', '#77706a', .6, col2='#938a80', nscale=1.2, bump=.35, bscale=9, coat=.12); edge = mat('edge', '#e6b52c', .6); wd = wood('hw', '#5b2f1a', '#8a5230', .5); white = mat('hwhite', '#ece6d8', .6, col2='#d6cdb9', nscale=3); grn = mat('hgreen', '#1f5a4a', .5); roofm = mat('hroof', '#8b2a22', .5, col2='#a23a2c', nscale=2, bump=.1); dark = mat('hdk', '#1a1c1e', .5, .6)
    box(0, -.9, 1, 9.4, .9, 17, fl, bevel=.02); box(-4.45, .001, 1, .16, .004, 17, edge, bevel=0)
    for z in range(-7, 8): box(0, .0005, z, 9.2, .002, .014, mat('gap2', '#4a4540', .9), bevel=0)
    for x in (-3, -1.5, 0, 1.5, 3): box(x, .0005, 1, .014, .002, 17, mat('gap2'), bevel=0)
    # awning on the right side on carved posts, so the left and middle stay open to the view
    for z in (-5.6, -2.4, .8, 4):
        cyl((2.75, 0, z), (2.75, 3.1, z), .055, grn); lathe(2.75, 0, z, [(.12, 0), (.12, .25), (.08, .32), (.055, .4)], grn, 16)
        for s_ in (-1, 1): wire([(2.75 + s_ * .75 * math.sin(t / 10 * 1.57), 2.4 + .7 * (1 - math.cos(t / 10 * 1.57)), z) for t in range(11)], .022, grn)
    mesh('aw', [(1.7, 3.0, -6.6), (1.7, 3.0, 7), (5.4, 4.15, 7), (5.4, 4.15, -6.6)], [(0, 1, 2, 3)], roofm); mesh('aw2', [(1.7, 2.96, -6.6), (1.7, 2.96, 7), (5.4, 4.11, 7), (5.4, 4.11, -6.6)], [(0, 1, 2, 3)], wd)
    for k in range(68): z = -6.5 + k * .2; mesh('vl', [(1.69, 3.02, z - .09), (1.69, 3.02, z + .09), (1.69, 2.84, z + .09), (1.69, 2.76, z), (1.69, 2.84, z - .09)], [(0, 1, 2, 3, 4)], white)
    # station house on the right
    box(5.6, 0, -1, 1.6, 4.1, 13.5, white, bevel=0); box(4.78, 0, -1, .06, .9, 13.5, grn, bevel=0)
    for z in (-6, -3.6, .2, 2.6): box(4.76, 1.05, z, .06, 1.35, 1.0, wd); box(4.735, 1.13, z, .04, 1.19, .84, mat('hwin', '#ffd59a', .15, emit=1.7)); box(4.71, 1.7, z, .04, .04, .84, white); box(4.71, 1.13, z, .04, 1.19, .04, white)
    box(4.76, 0, -1.7, .06, 2.15, 1.0, grn); 
    lamp = mat('hlamp', '#ffd08a', .4, emit=22)
    for z in (-4.0, -.8, 2.4): cyl((2.75, 2.75, z), (2.75, 2.6, z), .01, dark); lathe(2.75, 2.42, z, [(.02, .18), (.14, .06), (.14, .05), (0, .05)], grn, 16); ball(2.75, 2.42, z, .055, lamp, seg=12); point(2.75, 2.36, z, 16, '#ffc27a', .06)
    # name board
    for x in (-1.9, .3): cyl((x, 0, -6.6), (x, 2.55, -6.6), .05, dark)
    box(-.8, 1.45, -6.6, 2.7, 1.0, .06, mat('ybrd', '#f0b81e', .5)); blk = mat('hblk', '#141414', .6); text('MEGHPUR', -.8, 2.12, -6.56, .42, blk, ext=.003); text('Alt. 7,218 ft', -.8, 1.70, -6.56, .20, blk, ext=.003)
    # flower boxes, luggage, bench
    terr = mat('terra', '#9c4a2a', .8, col2='#7c3820', nscale=5, bump=.15); leaf = mat('leaf', '#2f6b2a', .4, col2='#4f8f35', nscale=7, coat=.2); pet = [mat(f'pt{i}', c, .6) for i, c in enumerate(('#e0344f', '#f7b32b', '#f4f0ea', '#d85ca8', '#8a5bd6'))]
    def flowers(x, z, n=36, w=.5, h=.45, y=.3, seed=0):
        q = random.Random(seed); vs, fs = [], []
        for k in range(n * 4):
            a, b, c = x + q.uniform(-w, w), y + q.uniform(0, h * .8), z + q.uniform(-.14, .14); s_ = .05; i = len(vs); an = q.uniform(0, 6); vs += [(a, b, c), (a + math.cos(an) * s_, b + .03, c + math.sin(an) * s_), (a + math.cos(an) * s_ * 2, b, c + math.sin(an) * s_ * 2), (a + math.cos(an + .6) * s_, b - .01, c + math.sin(an + .6) * s_)]; fs.append((i, i + 1, i + 2, i + 3))
        mesh('lv', vs, fs, leaf)
        for k in range(n): ball(x + q.uniform(-w, w), y + h * q.uniform(.45, 1), z + q.uniform(-.13, .16), q.uniform(.025, .045), pet[q.randrange(5)], sy=.6, seg=8)
    for i, x in enumerate((-3.6, -2.45, 1.3, 2.35)): box(x, 0, -6.55, 1.05, .32, .34, wd); flowers(x, -6.55, seed=i)
    for i, z in enumerate((-4.9, -1.9)): box(4.35, 0, z, .34, .32, 1.0, wd); [flowers(4.35, z + d, 14, .14, seed=20 + i * 3 + int(d * 9)) for d in (-.35, 0, .35)]
    for i, (x, y, z, w, h, d, c) in enumerate(((3.7, 0, -4.2, .34, .5, .75, '#7a3b1e'), (3.72, .5, -4.2, .30, .22, .6, '#2f5d50'), (3.55, 0, -3.45, .30, .38, .55, '#a4442c'))): box(x, y, z, w, h, d, mat(f'lug{i}', c, .45, bump=.2, coat=.2), bevel=.025); box(x, y, z, w + .01, h + .008, .04, dark, bevel=0)
    box(3.95, .42, .6, .42, .05, 1.9, wd); box(4.18, .5, .6, .05, .45, 1.9, wd); [box(3.95, 0, z, .38, .42, .06, dark) for z in (-.2, 1.4)]
    # track and the little blue train
    bal = mat('ballast', '#5d5650', .95, col2='#7b736a', kind='voronoi', nscale=16, bump=1, bscale=30); quad(-9, -.9, -60, -4.7, -.9, 14, bal); rail = mat('rail', '#8a8f96', .25, 1); slp = mat('slp', '#33251b', .9)
    for k in range(90): box(-6.1, -.89, -46 + k * .62, 1.5, .09, .2, slp, bevel=0)
    for x in (-6.42, -5.78): box(x, -.80, -20, .05, .09, 66, rail, bevel=0)
    blue = mat('tblue', '#1c4f9c', .28, coat=.6, col2='#225aa9', nscale=2); crm = mat('tcream', '#efe3c4', .35, coat=.4); tw = mat('twin', '#1b2733', .05, coat=1)
    def coach(z, L_=5.6):
        box(-6.1, -.42, z, 1.55, 1.05, L_, blue, bevel=.03); box(-6.1, .62, z, 1.56, .14, L_, crm, bevel=0); box(-6.1, .76, z, 1.55, .85, L_, blue, bevel=.02); box(-6.1, 1.6, z, 1.6, .10, L_ + .1, crm, bevel=.03); lathe(0, 0, 0, [(0, 0), (.01, 0)], crm)
        o = box(-6.1, 1.66, z, 1.4, .16, L_ + .05, crm, bevel=.07)
        for k in range(5): zz = z - L_ / 2 + L_ * (k + .5) / 5; box(-5.315, .84, zz, .02, .66, .80, tw, bevel=.004); box(-5.31, .82, zz, .025, .03, .88, crm); box(-5.31, 1.5, zz, .025, .03, .88, crm)
        for d in (-L_ * .33, L_ * .33):
            for x in (-6.5, -5.7): cyl((x - .04, -.62, z + d), (x + .04, -.62, z + d), .2, dark)
            box(-6.1, -.66, z + d, 1.2, .16, 1.1, dark)
    coach(-4.6); coach(-10.5); coach(-16.4); text('MHR', -5.29, .25, -4.6, .3, crm, ry=math.pi / 2, ext=.004)
    def loco(z):
        cyl((-6.1, .35, z - 2.2), (-6.1, .35, z + .7), .52, blue, n=32); cyl((-6.1, .35, z + .7), (-6.1, .35, z + .82), .54, dark, n=32); box(-6.1, -.5, z - .6, 1.5, .35, 3.6, dark); box(-6.1, -.2, z - 2.3, 1.55, 1.75, 1.2, blue); box(-6.1, 1.55, z - 2.3, 1.75, .09, 1.5, dark); lathe(-6.1, .8, z + .3, [(.11, 0), (.11, .5), (.16, .62), (.14, .62), (0, .5)], dark, 20); lathe(-6.1, .82, z - .7, [(.2, 0), (.2, .22), (.1, .34), (0, .36)], mat('brs', '#c79a45', .22, 1), 24); ball(-6.1, .95, z + .78, .10, mat('hl', '#ffe6b0', .3, emit=14)); box(-6.1, -.5, z + .95, 1.5, .3, .12, mat('buf', '#b3231c', .4))
        for d in (-1.3, -.3): 
            for x in (-6.55, -5.65): cyl((x - .05, -.48, z + d), (x + .05, -.48, z + d), .33, dark)
    # valley: layered ridges with mist between them, snow peaks catching the first sun
    from mathutils import noise as N
    def ridge(z, w, base, amp, f, seed, m, n=260, depth=60, d2=10, sharp=1.0, tex=0.0):
        vs, fs = [], []
        for j in range(d2 + 1):
            t = j / d2
            for i in range(n + 1):
                x = -w / 2 + w * i / n; h = N.fractal(Vector((x * f + seed, seed * 2.7, 0)), 1.0, 2.1, 6); h = (1 - abs(h) * 1.6) if sharp > 1 else h * .5 + .5; hh = base + amp * h
                y = -260 + (hh + 260) * (1 - (1 - t) ** 1.0) ; xx = x + N.noise(Vector((x * f * 5, t * 6, seed))) * tex; zz = z + (1 - t) * depth + N.fractal(Vector((x * f * 6, t * 8, seed)), 1, 2, 4) * depth * .22 * (1 - t * .5); vs.append((xx, y + N.fractal(Vector((x * f * 8, t * 9, seed + 5)), 1, 2, 4) * amp * .10, zz))
        for j in range(d2):
            for i in range(n): a = j * (n + 1) + i; fs.append((a, a + 1, a + n + 2, a + n + 1))
        return mesh('ridge', vs, fs, m, True)
    snow = mat('snow', '#4a5570', .9, col2='#ffffff', nscale=.006, ndetail=10, lo=.38, hi=.50, bump=.6, bscale=.03, stretch=(1, 1, 2.6)); 
    ridge(-2600, 5200, 330, 620, .0014, 3.1, snow, 420, 900, 60, 2)
    for i, (z, b, a, c, c2) in enumerate(((-1300, 40, 190, '#4a5f86', '#5a7096'), (-760, -50, 150, '#38517a', '#46608a'), (-430, -75, 95, '#29473f', '#38594c'), (-230, -62, 48, '#1d3c26', '#31592f'))): ridge(z, 2600 if i < 2 else 1300, b, a, .0032 * (1 + i * .8), 7.7 + i * 3, mat(f'rdg{i}', c, .95, col2=c2, nscale=.03 * (i + 1), bump=.8, bscale=.12 * (i + 1)), 320, 120, 14)
    HZ = '#f3cfae'
    for n, a in (('snow', .30), ('rdg0', .62), ('rdg1', .46), ('rdg2', .26), ('rdg3', .10)): haze(MATS[n], HZ if n != 'snow' else '#c9cfe0', a)
    for z, y0, y1, a in ((-1500, -60, 300, .95), (-1000, -90, 130, .85), (-560, -110, 40, .75), (-310, -80, -6, .6)): mist(z, y0, y1, 5000, '#ffe2c6', a)
    tree = mat('pine', '#1f4a30', .85, col2='#477a4c', nscale=1.5, bump=.8, bscale=6); trunk = mat('trunk', '#35231a', .9)
    def pine(h):
        def f():
            cyl((0, 0, 0), (0, h * .3, 0), h * .022, trunk, n=8); vs, fs = [], []; q = random.Random(int(h * 10)); n = 15
            for l in range(11):
                t = l / 11; y = h * (.16 + .82 * t); r = h * .19 * (1 - t) ** .85 + .05; b = len(vs); vs.append((0, y + h * .13, 0))
                for k in range(n * 2): a = math.pi * k / n; rr = r * (1 if k % 2 else .52) * q.uniform(.8, 1.15); vs.append((math.cos(a) * rr, y - rr * .28, math.sin(a) * rr))
                for k in range(n * 2): fs.append((b, b + 1 + k, b + 1 + (k + 1) % (n * 2)))
            mesh('pine', vs, fs, tree)
        return f
    ps = [group(pine(h)) for h in (9, 12, 15)]
    slope = mat('slope', '#233f1f', .9, col2='#3f6430', nscale=.6, bump=.6, bscale=3); mesh('sl', [(-60, -3, -9), (60, -3, -9), (90, -40, -90), (-90, -40, -90)], [(0, 1, 2, 3)], slope); mesh('sl2', [(-9, -.95, 14), (-9, -.95, -40), (-40, 3.5, -60), (-40, 5.5, 14)], [(0, 1, 2, 3)], slope)
    for k in range(40): x = R.uniform(-60, 60); z = R.uniform(-75, -22); y = -3 - (-z - 9) * .457 - .5; copy(ps[R.randrange(3)], x, y, z, R.random() * 6, R.uniform(.7, 1.05) * (.62 if abs(x + 4) < 14 else 1))
    for k in range(22): z = R.uniform(-40, 8); x = R.uniform(-30, -12); t = (-9 - x) / 31; copy(ps[R.randrange(3)], x, -.95 + 5.5 * t - .5, z, R.random() * 6, R.uniform(.45, .8))
    for g in ps: [bpy.data.objects.remove(o) for o in g]
    # tea terraces on the near slope read as rows of round bushes
    tea = mat('tea', '#3c7a2c', .7, col2='#6aa63f', nscale=2, bump=.6, bscale=8); t0 = ball(0, 0, 0, .55, tea, sy=.7, seg=10)
    for r_ in range(9):
        for k in range(30): copy([t0], -17 + k * 1.05 + (r_ % 2) * .5, -3.3 - r_ * .75, -10.5 - r_ * 1.6)
    bpy.data.objects.remove(t0)
    # prayer flags
    pf = [mat(f'pf{i}', c, .9) for i, c in enumerate(('#2b62c4', '#f1eee6', '#c9302c', '#2f8f4e', '#f0b92e'))]
    for a, b, s_ in (((-4.6, 3.6, -7.2), (2.75, 3.0, -5.6), .55), ((-4.4, 3.9, -7), (1.7, 3.1, -2.4), .7)):
        p = sag(a, b, s_, 30); wire(p, .004, white)
        for k in range(1, 30): 
            x, y, z = p[k]; q = p[min(30, k + 1)]; dx, dz = (q[0] - x) * .82, (q[2] - z) * .82; s2 = .05 * math.sin(k * 1.7); mesh('pf', [(x, y, z), (x + dx, y - .01, z + dz), (x + dx * 1.0, y - .24, z + dz + s2), (x, y - .23, z + s2 * .6)], [(0, 1, 2, 3)], pf[k % 5])
    cyl((-4.5, 0, -7.1), (-4.5, 4, -7.1), .04, wd)
    nt, r_, bg = sky('#4d78b8', '#a9bfd8', '#ffcf9e', 1.0); L.HAZE = True
    sun((.80, -.36, -.46), 7.5, '#ffbf80', .012); area(1.0, 6, 5, (0, .5, -1), 6, 5, 130, '#ffe3c4')
    table('#2a4fa0'); setup(A.spp, .25); return dict(glow=.06, haze=[(70, 3500, (.93, .74, .60), .80)])

# ======================================================================== the City Cup final under the lights
def arena():
    mt = mat('taraflex', '#a81f2d', .42, col2='#b32534', nscale=3, coat=.10, bump=.05, bscale=80); outer = mat('outer', '#10141f', .28, coat=.3); quad(-30, -.01, -30, 30, -.01, 20, outer); box(0, -.008, -.2, 8.6, .012, 15.4, mt, bevel=0)
    wl = mat('awhite', '#eef1f5', .5); navy = mat('navy', '#0e1c45', .4, coat=.2, col2='#12245a', nscale=2)
    def barrier(x, z, w, ry=0, t=''):
        o = box(x, 0, z, w - .03, .74, .05, navy, ry=ry, bevel=.012); box(x, .70, z, w - .03, .03, .06, mat('trim', '#f3b62b', .4, emit=.5), ry=ry, bevel=0)
        n = V(math.sin(-ry) * -1, 0, math.cos(ry)); off = .035; text(t, x + math.sin(ry) * off, .37, z + math.cos(ry) * off, .27, mat('btext', '#ffffff', .5, emit=.6), ry=ry, ext=.002)
    names = ['SMASH ADDA', 'CITY CUP', 'KOLKATA', 'SMASH ADDA', 'CITY CUP', 'KOLKATA', 'SMASH ADDA']
    for i in range(4): barrier(-3.3 + i * 2.2, -6.6, 2.2, 0, names[i])
    for i in range(6):
        barrier(-4.4, -5.5 + i * 2.2, 2.2, math.pi / 2, names[(i + 1) % 7]); barrier(4.4, -5.5 + i * 2.2, 2.2, -math.pi / 2, names[(i + 2) % 7])
    # umpire chair + score unit
    dk = mat('adk', '#15171c', .4, .4); box(-3.4, 0, -.1, .5, .5, .5, dk); box(-3.4, .5, -.1, .46, .06, .46, navy)
    # stands with the crowd: the game's own people, seated and cheering
    seat = mat('seat', '#1d3f8f', .45, coat=.1); conc = mat('conc', '#23262e', .8); 
    sit = dict(thighL=(-1.45, 0, 0), thighR=(-1.45, 0, 0), shinL=(1.5, 0, 0), shinR=(1.5, 0, 0), armL=(.0, 0, -.75), armR=(0, 0, .75), foreL=(-1.1, 0, 0), foreR=(-1.1, 0, 0)); up = dict(sit, armL=(-.2, 0, 1.0), armR=(-.2, 0, -1.0), foreL=(0, 0, .5), foreR=(0, 0, -.5)); clap = dict(sit, armL=(-.7, 0, -.7), armR=(-.7, 0, .7), foreL=(-.9, -.6, 0), foreR=(-.9, .6, 0))
    P = []
    who = ['bablu', 'ghosh', 'dida', 'riju', 'montu', 'tina', 'tamang', 'pema', 'norbu', 'anvi', 'mishti']
    if A.quick: who = who[:4]
    for i, n in enumerate(who):
        for ps in (sit, (up, clap)[i % 2]): P.append(person(f'{A.people}/{n}.glb', 0, 0, 0, 0, ps))
    st = group(lambda: (box(0, 0, 0, .46, .05, .42, seat, bevel=.015), box(0, .05, -.21, .46, .42, .05, seat, rx=-.12, bevel=.015)))
    def stand(cx, cz, ry, rows, n, y0=1.0, gap=.56):
        c, s_ = math.cos(ry), math.sin(ry)
        for r_ in range(rows):
            d = r_ * .82; y = y0 + r_ * .42
            o = box(0, 0, 0, n * gap + .6, y + .0, .84, conc, bevel=0); X, Z_ = 0, -d; o.location = V(cx + X * c + Z_ * s_, y / 2, cz - X * s_ + Z_ * c); o.rotation_euler = Euler((0, 0, ry))
            for k in range(n):
                u = (k - (n - 1) / 2) * gap
                if abs(u) < .5 and n > 14: continue
                px, pz = cx + u * c + (-d) * s_, cz - u * s_ + (-d) * c; copy(st, px, y + .40, pz - 0, ry)
                if R.random() < .86: g = P[R.randrange(len(P))]; h = .42; copy(g, px + .02 * R.random(), y + .42 - .50 * 1.0 + .0, pz, ry + R.uniform(-.25, .25), 1)
    rows = 5 if A.quick else 11
    stand(0, -10.2, 0, rows, 30); stand(-8.3, -2.0, math.pi / 2, rows, 26); stand(8.3, -2.0, -math.pi / 2, rows, 26)
    for g in P + [st]:
        for o in g: bpy.data.objects.remove(o)
    # led ribbon and the big screen
    led = mat('led', '#12b8ff', .4, emit=3.2); 
    for (x, z, ry, w) in ((0, -9.7, 0, 17), (-7.8, -2, math.pi / 2, 15), (7.8, -2, -math.pi / 2, 15)):
        box(x, .02, z, w, .92, .06, mat('ledb', '#07102a', .3, emit=.4, col2='#0c1f58', nscale=1), ry=ry, bevel=0); box(x, .92, z, w, .04, .08, led, ry=ry, bevel=0)
        for k in range(int(w / 3.6)): u = (k - (int(w / 3.6) - 1) / 2) * 3.6; text(('SMASH ADDA', 'CITY CUP FINAL')[k % 2], x + u * math.cos(ry) + .05 * math.sin(ry), .5, z - u * math.sin(ry) + .05 * math.cos(ry), .42, mat('ledt', '#ffd23f', .4, emit=3) if k % 2 else mat('ledt2', '#6fe9ff', .4, emit=3), ry=ry, ext=.001)
    box(0, 6.3, -18.2, 8.6, 3.5, .2, dk, bevel=.02); box(0, 6.42, -18.08, 8.3, 3.25, .04, mat('scr', '#0b1a4a', .3, emit=1.4, col2='#3a1a6a', nscale=.6), bevel=0); text('CITY CUP', 0, 8.55, -18.02, 1.05, mat('scrt', '#ffd23f', .4, emit=5), ext=.001); text('FINAL', 0, 7.35, -18.02, .9, mat('scrt2', '#ffffff', .4, emit=4), ext=.001)
    # truss and spotlights
    tr = mat('truss', '#5b6068', .35, .9)
    def truss(a, b):
        A_, B_ = Vector(a), Vector(b); n = int((B_ - A_).length / .5); side = Vector((0, 0, .32)) if abs(a[0] - b[0]) > 1 else Vector((.32, 0, 0)); L4 = [Vector((0, 0, 0)), side, Vector((0, .32, 0)), side + Vector((0, .32, 0))]
        for o in L4: cyl(tuple(A_ + o), tuple(B_ + o), .022, tr, n=8)
        for k in range(n): p = A_.lerp(B_, k / n); q = A_.lerp(B_, (k + 1) / n); i = k % 2; cyl(tuple(p + L4[i]), tuple(q + L4[1 - i]), .011, tr, n=5); cyl(tuple(p + L4[2 * i]), tuple(q + L4[2 - 2 * i]), .011, tr, n=5)
    truss((-6, 6.6, -5.2), (6, 6.6, -5.2)); truss((-6, 6.6, 1.5), (6, 6.6, 1.5)); truss((-5, 6.6, -9), (-5, 6.6, 6)); truss((5, 6.6, -9), (5, 6.6, 6))
    lens = mat('lens', '#fff6e4', .3, emit=130)
    for z in (-5.2, 1.5):
        for x in (-4.2, -2.5, -.85, .85, 2.5, 4.2): 
            t = (x * .25, .5, -.5 + (z + 2) * .1); a = Vector((x, 6.4, z + .16)); d = (Vector(t) - a).normalized(); cyl(tuple(a), tuple(a + d * .42), .13, dk, .17, n=16); e = a + d * .425; cyl(tuple(e), tuple(e + d * .012), .15, lens, n=20); spot(*(e + d * .05), t, 700, 44, '#fff1dc', .5, .16)
    cs = ('#2f7bff', '#ff3d8a', '#25d9c8', '#8a4dff')
    for i in range(14): 
        x = -13 + i * 2; ball(x, 9.2, -13, .16, mat(f'cl{i % 4}', cs[i % 4], .4, emit=60), seg=12); spot(x, 9, -13, (x * .6, 2, -14 - (i % 3)), 900, 40, cs[i % 4], .7, .1)
    for s_ in (-1, 1):
        for i in range(5): spot(s_ * 8, 9, -9 + i * 3, (s_ * 12, 2, -9 + i * 3), 750, 60, cs[(i + (s_ > 0)) % 4], .7, .2)
    sky('#04050a', '#060812', '#0a0d1c', .5)
    table('#14407e'); setup(A.spp, .15, clamp=4); return dict(glow=.16)

reset(); opt = {'club': club, 'roof': roof, 'hill': hill, 'arena': arena}[A.place]()
if A.quick: L.bake(A.place, A.out, 1200, 20, env=False, tabletop=False, glow=opt.get('glow', .1), tmp='/tmp/rq')
else: L.bake(A.place, A.out, A.w, A.spp, glow=opt.get('glow', .1))
print('done', A.place, flush=True)
