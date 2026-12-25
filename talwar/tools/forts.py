"""The four places in Talwar, built and path-traced in Blender Cycles (`pip install bpy`), then used as the game's backdrop.
Scene helpers are shared with Smash Adda (../../smash-adda/tools/scene_lib.py).
  python forts.py court|sheesh|lake|rampart --out ../img --people ../models [--w 3840 --spp 24] [--quick]"""
import argparse, sys, os; here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here + '/../../smash-adda/tools')
from scene_lib import *
import scene_lib as L
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default='img'); ap.add_argument('--people', default='models'); ap.add_argument('--w', type=int, default=3840); ap.add_argument('--spp', type=int, default=24); ap.add_argument('--quick', action='store_true'); A = ap.parse_args()
pi, sin, cos = math.pi, math.sin, math.cos

# ---------- building blocks of a Rajput palace ----------
def plate(splines, depth, m, bevel=0, res=1):
    """flat shape with holes, given as closed outlines in x,y; thickness runs along z"""
    c = bpy.data.curves.new('pl', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = depth / 2 - bevel; c.bevel_depth = bevel; c.bevel_resolution = res
    for pts in splines:
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, pts): p.co = (q[0], q[1], 0, 1)
    o = add(bpy.data.objects.new('pl', c), m); return o
def put(o, x, y, z, ry=0, s=1):
    o.location = V(x, y, z); o.rotation_euler = Euler((pi / 2, 0, ry)); o.scale = (s, s, s); return o
def arch(w, spring, rise, n=4, lobe=.09, step=9):
    """outline of a cusped arch opening, from the floor up: scalloped, with a point on top"""
    L_ = []
    for i in range(n * step + 1):
        t = i / (n * step); a = t * pi / 2; x = -w / 2 * cos(a) ** .86; y = spring + rise * sin(a) ** 1.05; nx, ny = -cos(a) / 1, sin(a) * w / 2 / rise; d = math.hypot(nx, ny); k = lobe * w * abs(sin(pi * n * t)) ** .7 * (1 if t < .999 else 0); L_.append((x + nx / d * k * -0 + nx / d * k, y + ny / d * k))
    L_[-1] = (0, spring + rise * 1.13); R_ = [(-x, y) for x, y in L_[-2::-1]]; return [(-w / 2, 0)] + L_ + R_ + [(w / 2, 0)]
def lintel(W, y0, top, w, spring, rise, n=4, lobe=.06):
    """the wall over an arch, cut off at height y0"""
    return [[(-W / 2, y0), (-W / 2, top), (W / 2, top), (W / 2, y0)] + [q for q in arch(w, spring, rise, n, lobe)[::-1] if q[1] >= y0]]
def shift(p, dx, dy=0, s=1): return [(x * s + dx, y * s + dy) for x, y in p]
def column(x, z, h, r, m, m2=None, y=0, n=12):
    m2 = m2 or m; box(x, y, z, r * 3.1, r * .9, r * 3.1, m2, bevel=.012); lathe(x, y + r * .9, z, [(r * 1.42, 0), (r * 1.5, r * .3), (r * 1.15, r * .7), (r * .95, r * 1.0), (r * 1.25, r * 1.7), (r * 1.3, r * 2.3), (r * 1.0, r * 3.2), (r * .92, r * 3.6), (r * 1.02, r * 3.75)], m2, n=24)
    o = lathe(x, y, z, [(r * .98, r * 4.6), (r * .80, h - r * 3.6)], m, n=n); 
    for p in o.data.polygons: p.use_smooth = False
    lathe(x, y + h - r * 3.7, z, [(r * .84, 0), (r * 1.02, r * .15), (r * .9, r * .4), (r * 1.1, r * .9), (r * 1.55, r * 1.6), (r * 1.62, r * 1.9), (r * 1.2, r * 2.1)], m2, n=24); box(x, y + h - r * 1.6, z, r * 3.4, r * 1.6, r * 3.4, m2, bevel=.012)
def dome(x, y, z, r, m, gold, ribs=16, h=1.12):
    pr = [(r * 1.04, 0), (r * 1.10, r * .05), (r * 1.04, r * .12), (r * 1.0, r * .16)] + [(r * (cos(a) ** .82) * (1 + .10 * sin(a * 2) ** 2), r * .16 + r * h * (sin(a) ** 1.12)) for a in [k / 14 * pi / 2 for k in range(1, 14)]] + [(.02, r * (.20 + h))]
    n = ribs * 4; vs = []; fs = []
    for rr, hh in pr:
        for k in range(n): a = 2 * pi * k / n; q = rr * (1 + .022 * abs(sin(a * ribs / 2)) * (1 if hh > r * .16 else 0)); vs.append((x + cos(a) * q, y + hh, z + sin(a) * q))
    for i in range(len(pr) - 1):
        for k in range(n): fs.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    mesh('dome', vs, fs, m, True); t = y + r * (.16 + h); lathe(x, t, z, [(r * .22, -r * .02), (r * .26, r * .03), (r * .08, r * .10), (r * .05, r * .16), (r * .13, r * .24), (r * .05, r * .33), (r * .08, r * .40), (.012, r * .5), (0, r * .75)], gold, n=16)
def chajja(x, y, z, r0, r1, m, n=8, drop=.35, a0=None):
    """sloping stone eave round a pavilion"""
    a0 = pi / n if a0 is None else a0; vs = []; fs = []
    for rr, yy in ((r0, y + drop), (r1, y), (r1, y - .05), (r0, y + drop - .09)):
        for k in range(n): a = a0 + 2 * pi * k / n; vs.append((x + sin(a) * rr, yy, z + cos(a) * rr))
    for i in range(3):
        for k in range(n): fs.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    mesh('chajja', vs, fs, m)
def chhatri(x, y, z, r, h, m, dm, gold, n=6, rail=None):
    for k in range(n):
        a = pi / n + 2 * pi * k / n; column(x + sin(a) * r, z + cos(a) * r, h, r * .075, m, y=y, n=8)
    lathe(x, y - .12, z, [(0, .12), (r * 1.22, .12), (r * 1.22, 0), (0, 0)], m, n=n * 2)
    w = 2 * r * sin(pi / n)
    for k in range(n):
        a = 2 * pi * k / n; d = r * cos(pi / n); o = plate(lintel(w, h * .55, h, w * .84, h * .56, h * .30, 3, .06), r * .06, m); put(o, x + sin(a) * d, y, z + cos(a) * d, a)
    chajja(x, y + h, z, r * 1.08, r * 1.55, m, n, r * .26); lathe(x, y + h + r * .2, z, [(r * 1.08, 0), (r * 1.08, r * .16), (r * .98, r * .2), (0, r * .2)], m, n=n * 4); dome(x, y + h + r * .34, z, r * .92, dm, gold)
def merlon(w, h, d, m):
    o = plate([[(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .42, h * .74), (w * .22, h * .9), (0, h), (-w * .22, h * .9), (-w * .42, h * .74), (-w / 2, h * .55)]], d, m, .012); return o
def battlement(x0, z0, x1, z1, y, m, w=.72, h=.95, d=.34, gap=.16, base=.45):
    n = max(1, int(math.hypot(x1 - x0, z1 - z0) / (w + gap))); ry = math.atan2(-(z1 - z0), x1 - x0); L_ = math.hypot(x1 - x0, z1 - z0); box((x0 + x1) / 2, y, (z0 + z1) / 2, L_, base, d * 1.15, m, ry=ry, bevel=.02); p0 = merlon(w, h, d, m)
    for i in range(n):
        t = (i + .5) / n; o = p0 if i == 0 else p0.copy()
        if i: bpy.context.scene.collection.objects.link(o)
        put(o, x0 + (x1 - x0) * t, y + base, z0 + (z1 - z0) * t, ry)
def jali(w, h, m, nx=9, d=.05, frame=.05):
    """pierced stone screen: a lattice of six-pointed holes"""
    s = (w - 2 * frame) / nx; sp = [[(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]]; r = s * .44; j = 0; y = frame + r
    while y + r < h - frame * .6:
        for i in range(nx - (j % 2)): cx = -w / 2 + frame + s * (i + .5 + (j % 2) * .5); sp.append([(cx + cos(a * pi / 6 + pi / 2) * r * (1 if a % 2 == 0 else .62), y + sin(a * pi / 6 + pi / 2) * r * (1 if a % 2 == 0 else .62)) for a in range(12)])
        y += s * .80; j += 1
    return plate(sp, d, m)
def medallion(r, stones, y=.004, n=16, x=0, z=0):
    """the duelling ring: a lotus of inlaid stone set in the floor"""
    k = 0
    def ring(a, b, m, yy, seg=96): vs = [(x + cos(t) * q, yy, z + sin(t) * q) for q in (a, b) for t in [2 * pi * i / seg for i in range(seg)]]; mesh('ring', vs, [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)], m)
    def petals(r0, r1, num, m, yy, off=0, fat=.5):
        vs = []; fs = []
        for i in range(num):
            a = 2 * pi * (i + off) / num; b = len(vs); hw = pi / num * fat * 2; N = 26; pts = []
            for j in range(N + 1): t = j / N; pts.append((r0 + (r1 - r0) * t, hw * (r0 + r1) / 2 * sin(pi * min(1, t * .86 + .10)) ** .8 / 1.0 * (1 - t ** 5)))
            poly = [(q, s) for q, s in pts] + [(q, -s) for q, s in pts[::-1]]
            for q, s in poly: vs.append((x + cos(a) * q - sin(a) * s, yy, z + sin(a) * q + cos(a) * s))
            fs.append(tuple(range(b, len(vs))))
        mesh('petal', vs, fs, m)
    a, b, c, d = stones; ring(0.01, r, b, y); ring(r * .955, r, a, y + .001); ring(r * .90, r * .925, d, y + .001); petals(r * .50, r * .89, n, a, y + .001, 0, .48); petals(r * .56, r * .84, n, c, y + .002, 0, .34); petals(r * .60, r * .88, n, d, y + .0005, .5, .16); ring(r * .455, r * .485, d, y + .001); petals(r * .16, r * .45, n // 2, c, y + .001, 0, .46); petals(r * .20, r * .42, n // 2, a, y + .002, 0, .30); ring(.01, r * .15, d, y + .001); ring(.01, r * .115, a, y + .002)
def paving(x0, z0, x1, z1, s, mats, y=0, joint=.012, off=.5, seed=2):
    """stone slabs with real joints"""
    r = random.Random(seed); gr = {i: ([], []) for i in range(len(mats))}; j = 0; z = z0; quad(x0, y - .03, z0, x1, y - .03, z1, mats[0])
    while z < z1:
        x = x0 - (s * 1.5 * off if j % 2 else 0)
        while x < x1:
            vs, fs = gr[r.randrange(len(mats))]; a, b, c, d = max(x + joint / 2, x0), min(x + s * 1.5 - joint / 2, x1), z + joint / 2, min(z + s - joint / 2, z1); h = y + r.uniform(-.0015, .0015); e = .008
            if b > a and d > c: i = len(vs); vs += [(a, y - .03, c), (b, y - .03, c), (b, y - .03, d), (a, y - .03, d), (a, h - e, c), (b, h - e, c), (b, h - e, d), (a, h - e, d), (a + e, h, c + e), (b - e, h, c + e), (b - e, h, d - e), (a + e, h, d - e)]; fs += [(i + 8, i + 11, i + 10, i + 9)] + [(i + p, i + (p + 1) % 4, i + (p + 1) % 4 + 4, i + p + 4) for p in range(4)] + [(i + 4 + p, i + 4 + (p + 1) % 4, i + 8 + (p + 1) % 4, i + 8 + p) for p in range(4)]
            x += s * 1.5
        z += s; j += 1
    for i, (vs, fs) in gr.items(): mesh('slab', vs, fs, mats[i])
def hang(x, y, z, w, h, m, gold, ry=0, tails=1, wave=.05):
    """a long banner with a swallow tail"""
    vs = []; fs = []; N, M_ = 16, 8; c, s = cos(ry), sin(ry)
    for i in range(N + 1):
        for j in range(M_ + 1): u = j / M_ - .5; v_ = i / N; yy = y - v_ * h - (tails * h * .10 * (1 - abs(u) * 2) * -1 if i == N else 0); d = wave * sin(v_ * 7 + u * 4) * v_; vs.append((x + u * w * c + d * s, yy, z - u * w * s + d * c))
    for i in range(N):
        for j in range(M_): a = i * (M_ + 1) + j; fs.append((a, a + 1, a + M_ + 2, a + M_ + 1))
    mesh('ban', vs, fs, m, True); cyl((x - w * .56 * c, y, z + w * .56 * s), (x + w * .56 * c, y, z - w * .56 * s), .022, gold)
def flame(x, y, z, s=1, power=30, col='#ff9a3c', light=True):
    m = mat('flame', '#ff8a24', .5, emit=26); m2 = mat('flame2', '#ffd58a', .5, emit=60); lathe(x, y, z, [(0, 0), (.05 * s, .03 * s), (.065 * s, .09 * s), (.04 * s, .19 * s), (.014 * s, .29 * s), (0, .36 * s)], m, n=12); lathe(x, y + .01 * s, z, [(0, 0), (.03 * s, .02 * s), (.036 * s, .07 * s), (.018 * s, .14 * s), (0, .20 * s)], m2, n=10)
    if light: point(x, y + .15 * s, z, power, col, .06 * s)
def torch(x, y, z, wood_, iron, ry=0, s=1, power=60):
    dx, dz = sin(ry), cos(ry); cyl((x, y - .55 * s, z), (x + dx * .28 * s, y, z + dz * .28 * s), .028 * s, wood_, .04 * s); lathe(x + dx * .28 * s, y - .02, z + dz * .28 * s, [(.03 * s, -.05 * s), (.075 * s, 0), (.095 * s, .10 * s), (.085 * s, .10 * s), (.05 * s, .02 * s)], iron, n=14); box(x - dx * .01, y - .42 * s, z - dz * .01, .10 * s, .10 * s, .06 * s, iron, ry=ry); flame(x + dx * .28 * s, y + .05 * s, z + dz * .28 * s, 1.5 * s, power)
def garland(a, b, d, m1, m2, step=.055):
    p = sag(a, b, d, int(math.dist(a, b) / step)); proto = {}
    for i, q in enumerate(p[:-1]):
        k = (i // 5) % 2
        if k not in proto: proto[k] = ball(0, 0, 0, .034, (m1, m2)[k], seg=8)
        o = proto[k].copy(); bpy.context.scene.collection.objects.link(o); o.location = V(*q); o.rotation_euler = (R.random() * 3, R.random() * 3, 0)
    for o in proto.values(): bpy.data.objects.remove(o)
STAND = dict(armL=(0, 0, -.85), armR=(0, 0, .85), foreL=(-.25, 0, 0), foreR=(-.25, 0, 0)); FOLD = dict(armL=(-.45, 0, -.80), armR=(-.45, 0, .80), foreL=(-1.2, -.9, 0), foreR=(-1.2, .9, 0)); CHEER = dict(armL=(-.3, 0, 1.0), armR=(0, 0, .8), foreL=(0, 0, .5), foreR=(-.6, 0, 0)); CLAP = dict(armL=(-.7, 0, -.7), armR=(-.7, 0, .7), foreL=(-.9, -.6, 0), foreR=(-.9, .6, 0))
def people(spots):
    if A.quick: spots = spots[:3]
    for n, x, y, z, ry, ps in spots: person(f'{A.people}/{n}.glb', x, y, z, ry, dict(ps, head=(0, R.uniform(-.2, .2), 0)))
def urn(x, y, z, s, m, y2=None): lathe(x, y, z, [(0, 0), (.16 * s, 0), (.17 * s, .03 * s), (.08 * s, .08 * s), (.10 * s, .12 * s), (.26 * s, .30 * s), (.29 * s, .44 * s), (.22 * s, .58 * s), (.11 * s, .66 * s), (.11 * s, .72 * s), (.17 * s, .77 * s), (.15 * s, .77 * s), (.09 * s, .71 * s), (0, .5 * s)], m, n=40)

# ======================================================================== the fort courtyard, an hour after sunrise
def court():
    st = mat('stone', '#c98a5c', .82, col2='#b87048', nscale=1.3, bump=.35, bscale=22, lo=.35, hi=.7); st2 = mat('stone2', '#dba673', .8, col2='#c98b58', nscale=2, bump=.25, bscale=26); pale = mat('pale', '#efd9b4', .75, col2='#dfbf92', nscale=1.6, bump=.18, bscale=30); red = mat('redst', '#9c4a30', .8, col2='#83381f', nscale=2, bump=.2); gold = mat('gold', '#d9a441', .25, 1); dark = mat('dark', '#7a4a30', .9); teal = mat('teal', '#1f6f73', .5, coat=.3); brass = mat('brass', '#c98d2f', .22, 1, bump=.05, bscale=30)
    slabs = [mat('s1', '#c79a72', .62, col2='#b58358', nscale=1.4, bump=.12, bscale=36, coat=.12), mat('s2', '#d2a880', .60, col2='#bf8f66', nscale=1.7, bump=.12, bscale=36, coat=.12), mat('s3', '#bb8860', .64, col2='#a97650', nscale=1.5, bump=.12, bscale=36, coat=.12)]
    paving(-14, -14, 14, 7, .74, slabs); medallion(2.75, (mat('m1', '#efe0c2', .35, coat=.3, col2='#e0cba4', nscale=4), mat('m2', '#8f3b26', .38, coat=.3, col2='#7a2e1c', nscale=4), mat('m3', '#1f5f63', .32, coat=.35, col2='#2a7377', nscale=4), mat('m4', '#d9a24a', .35, coat=.3)), z=-.35)
    def facade(w, nb, floors, m, ry=0, bay=2.7, fh=3.3):
        """a wall of cusped arches, storey over storey"""
        for f in range(floors):
            for i in range(nb):
                x = (i - (nb - 1) / 2) * bay; aw = bay * .70; H_ = fh
                o = plate([[(-bay / 2, 0), (bay / 2, 0), (bay / 2, H_), (-bay / 2, H_)], arch(aw, H_ * .42, H_ * .30, 4)], .42, m); put(o, x, f * fh, 0)
                fr = plate([[(-aw / 2 - .16, .02), (aw / 2 + .16, .02), (aw / 2 + .16, H_ * .90), (-aw / 2 - .16, H_ * .90)], [(-aw / 2 - .10, .02), (aw / 2 + .10, .02), (aw / 2 + .10, H_ * .865), (-aw / 2 - .10, H_ * .865)]], .06, pale); put(fr, x, f * fh, .23)
                for sg in (-1, 1): lathe(x + sg * aw * .36, f * fh + H_ * .80, .23, [(0, -.02), (.09, 0), (.09, .001)], pale, n=12); ball(x + sg * aw * .38, f * fh + H_ * .79, .22, .085, pale, sz=.35, seg=14)
                if f: jj = jali(aw * .98, .80, pale, 10); put(jj, x, f * fh + .02, .12)
                for sg in (-1, 1): column(x + sg * (bay / 2 - .0), .30, H_ - .12, .085, pale, st2, y=f * fh)
            box(0, (f + 1) * fh - .10, .32, w + .5, .10, .95, pale, bevel=.02); cj = mesh('cj', [(-w / 2 - .4, (f + 1) * fh - .12, .3), (w / 2 + .4, (f + 1) * fh - .12, .3), (w / 2 + .5, (f + 1) * fh - .34, 1.02), (-w / 2 - .5, (f + 1) * fh - .34, 1.02)], [(0, 1, 2, 3)], st2)
            for i in range(int(w / .45)): box(-w / 2 + .22 + i * .45, (f + 1) * fh - .42, .42, .07, .26, .34, st, bevel=.012)
        box(0, 0, -1.9, w, fh * floors, .2, dark, bevel=0); 
        for f in range(floors): box(0, (f + 1) * fh - .15, -1, w, .12, 1.9, st, bevel=0)
    g = group(lambda: facade(5 * 2.7, 5, 2, st)); copy(g, 0, 0, -9.2); 
    side = group(lambda: facade(6 * 2.7, 6, 1, st2)); copy(side, -7.6, 0, -2.2, pi / 2); copy(side, 7.6, 0, -2.2, -pi / 2)
    for q in (g, side):
        for o in q: bpy.data.objects.remove(o)
    battlement(-7.6, -9.2, 7.6, -9.2, 6.6, st2); battlement(-7.7, 5.8, -7.7, -8.8, 3.3, st2); battlement(7.7, -8.8, 7.7, 5.8, 3.3, st2)
    # the queen's balcony over the middle arch
    box(0, 3.15, -8.3, 2.5, .22, 1.5, pale, bevel=.03); 
    for i in range(5): box(-1.0 + i * .5, 2.72, -8.35, .13, .45, 1.05, st, bevel=.02)
    for sx in (-1, 1):
        for zz in (-7.75, -8.9): column(sx * 1.05, zz, 2.1, .075, pale, y=3.37)
    o = jali(2.1, .62, pale, 12); put(o, 0, 3.37, -7.72); o = plate(lintel(2.3, 1.2, 2.1, 1.85, 1.22, .52, 4), .08, pale); put(o, 0, 3.37, -7.72); chajja(0, 5.46, -8.3, 1.3, 1.95, pale, 4, .30, pi / 4); dome(0, 5.70, -8.3, 1.0, pale, gold, 14, .95)
    for x in (-6.4, 6.4): chhatri(x, 6.75, -9.6, .95, 1.55, pale, st2, gold)
    chhatri(-8.3, 3.55, -6.0, .85, 1.45, pale, pale, gold); chhatri(8.3, 3.55, -6.0, .85, 1.45, pale, pale, gold)
    # far palace and hill behind the roofs
    hz = haze(mat('far', '#c08a66', .9, col2='#a87350', nscale=.4), '#f4cfa6', .45); box(-15, 0, -34, 12, 15, 6, hz); box(13, 0, -40, 18, 12, 6, hz)
    for x, y, z, r in ((-19, 15, -33, 2.0), (-11, 15, -33, 2.0), (-15, 15, -34, 3.0), (8, 12, -39, 2.0), (18, 12, -39, 2.2)): lathe(x, y, z, [(r, 0), (r, r * .8), (r * 1.4, r * .75), (r, r * 1.0)], hz, n=20); dome(x, y + r, z, r * .9, hz, hz)
    # weapons rack, drums, urns, banners
    wd = mat('wd', '#4a2612', .45, col2='#6b3a1d', kind='wave', nscale=1.6, stretch=(1, 1, .12), coat=.2); steel = mat('steel', '#c5cad2', .18, 1); cr = mat('crim', '#a3172a', .75, col2='#8c1022', nscale=3, bump=.08); saf = mat('saf', '#ef9a1a', .75, col2='#d98312', nscale=3, bump=.08)
    for z in (-5.0, -3.4): box(-5.9, 0, z, .08, 1.9, .08, wd)
    for y in (.7, 1.6): box(-5.9, y, -4.2, .07, .07, 1.7, wd)
    for i in range(5): z = -4.85 + i * .32; cyl((-5.75, .08, z), (-5.92, 2.45, z), .016, wd); lathe(-5.925, 2.45, z, [(.02, 0), (.055, .08), (.03, .2), (0, .34)], steel, n=8)
    for z, r in ((-6.4, .34), (-2.6, .30)): lathe(-5.95, 1.5, z, [(0, 0)], brass) if 0 else None
    for x, z, s in ((5.7, -5.2, 1.25), (6.1, -4.3, .9), (-5.9, -6.3, 1.2)): urn(x, 0, z, s, brass)
    for sx in (-1, 1): ball(sx * 2.15, .46, -7.5, .48, brass, sy=.86); lathe(sx * 2.15, .80, -7.5, [(.47, 0), (.50, .02), (.49, .06), (0, .07)], mat('skin', '#e8d3a8', .7), n=36)
    for sx in (-1, 1): hang(sx * 2.7, 6.2, -8.72, .95, 3.4, cr if sx < 0 else saf, gold); hang(sx * 5.4, 6.2, -8.72, .95, 3.4, saf if sx < 0 else cr, gold)
    for x in (-5.4, -2.7, 0, 2.7, 5.4): point(x, 2.2, -10.2, 26, '#ffc27a', .3)
    for sx in (-1, 1):
        for z in (-8, -5.3, -2.6, 0): point(sx * 8.7, 2.2, z, 22, '#ffc27a', .3)
    mg, mo = mat('mari', '#f59a0c', .8), mat('mari2', '#ffc928', .8)
    for a, b in (((-7.1, 3.0, -7.2), (-2.7, 5.9, -8.6)), ((7.1, 3.0, -7.2), (2.7, 5.9, -8.6))): garland(a, b, .8, mg, mo)
    for i in range(4): garland((-6.65, 2.85, -7.0 + i * 2.7), (-6.65, 2.85, -4.3 + i * 2.7), .45, mg, mo); garland((6.65, 2.85, -7.0 + i * 2.7), (6.65, 2.85, -4.3 + i * 2.7), .45, mg, mo)
    pf = [('devika', -.35, 3.37, -8.5, .1, STAND), ('noor', .55, 3.37, -8.45, -.1, CLAP), ('mirza', -4.4, 0, -7.7, .4, FOLD), ('bir', 4.3, 0, -7.6, -.4, FOLD), ('bhola', -6.5, 0, -1.6, 1.3, CHEER), ('kesari', 6.4, 0, -2.6, -1.3, STAND), ('gajraj', 6.55, 0, -6.6, -.9, CLAP)]; people(pf)
    sky('#5f93cf', '#b9d0e2', '#ffdcae', 1.05); sun((.62, -.56, -.55), 6.5, '#ffd09a', .012); setup(A.spp, .12); return dict(glow=.05)

# ======================================================================== the hall of mirrors, night
def mirrorwork(name, tint, scale=26, rough=.05, amp=.55, gold='#c9912f'):
    """thousands of little hand-set mirrors, each tilted its own way"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; N = nt.nodes.new; tc = N('ShaderNodeTexCoord'); vo = N('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = scale; ed = N('ShaderNodeTexVoronoi'); ed.feature = 'DISTANCE_TO_EDGE'; ed.inputs['Scale'].default_value = scale; Lk = nt.links.new; Lk(tc.outputs['Object'], vo.inputs['Vector']); Lk(tc.outputs['Object'], ed.inputs['Vector'])
    ge = N('ShaderNodeNewGeometry'); sub = N('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = (.5, .5, .5); Lk(vo.outputs['Color'], sub.inputs[0]); sc = N('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = amp; Lk(sub.outputs[0], sc.inputs[0]); ad = N('ShaderNodeVectorMath'); Lk(ge.outputs['Normal'], ad.inputs[0]); Lk(sc.outputs[0], ad.inputs[1]); nz = N('ShaderNodeVectorMath'); nz.operation = 'NORMALIZE'; Lk(ad.outputs[0], nz.inputs[0]); Lk(nz.outputs[0], b.inputs['Normal'])
    cr = N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .035; cr.color_ramp.elements[1].position = .06; cr.color_ramp.elements[0].color = (*rgb(gold), 1); cr.color_ramp.elements[1].color = (*rgb(tint), 1); Lk(ed.outputs[0], cr.inputs[0]); Lk(cr.outputs[0], b.inputs['Base Color']); b.inputs['Metallic'].default_value = 1; rr = N('ShaderNodeValToRGB'); rr.color_ramp.elements[0].position = .035; rr.color_ramp.elements[1].position = .06; rr.color_ramp.elements[0].color = (.5, .5, .5, 1); rr.color_ramp.elements[1].color = (rough,) * 3 + (1,); Lk(ed.outputs[0], rr.inputs[0]); Lk(rr.outputs[0], b.inputs['Roughness']); return m
def sheesh():
    mw = mirrorwork('mw', '#8fa6dc', 20, .10, .5); mg_ = mirrorwork('mg_', '#6c86cc', 20, .12, .38, '#7d6a3a'); mb = mirrorwork('mb', '#2f5cc8', 16); mr = mirrorwork('mr', '#c8344a', 16); gold = mat('gold', '#d9a441', .22, 1); gm = mat('gm', '#b57f2c', .35, .9, col2='#d9a441', nscale=9, bump=.35, bscale=60); marble = mat('mar', '#e9dfd0', .22, col2='#d5c5b0', nscale=1.2, coat=.4, lo=.45, hi=.62); navy = mat('navy', '#101a3c', .3, coat=.4, col2='#16244f', nscale=3); ruby = mat('ruby', '#5c0f1e', .35, coat=.4, col2='#741629', nscale=3)
    fl = [mat('f1', '#1d1a26', .10, coat=.6, col2='#2b2636', nscale=2.2), mat('f2', '#241f2d', .10, coat=.6, col2='#1b1824', nscale=2.4)]; paving(-9, -12, 9, 6, .9, fl, joint=.006, off=0)
    medallion(2.75, (mat('m1', '#e9dfd0', .12, coat=.5), mat('m2', '#141a38', .10, coat=.6), mat('m3', '#7a1428', .12, coat=.5), mat('m4', '#d0a04a', .2, .7)), z=-.35)
    Hh = 5.0
    def bay(w, h, back):
        def f():
            aw = w * .74; o = plate([[(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], arch(aw, h * .46, h * .24, 5, .07)], .30, mw); put(o, 0, 0, 0)
            o = plate([arch(aw + .26, h * .46, h * .245, 5, .07), arch(aw, h * .46, h * .24, 5, .07)], .36, gold); put(o, 0, 0, 0)
            for sg in (-1, 1): ball(sg * aw * .40, h * .80, .15, .17, mr, sz=.3); ball(sg * aw * .40, h * .80, .17, .08, gold, sz=.5)
            box(0, h * .90, .02, w, .10, .40, gold, bevel=.01); box(0, h * .92, .0, w, h * .08, .34, mb, bevel=0)
            for sg in (-1, 1): column(sg * w / 2, .12, h * .9, .13, gm, gold, n=16)
        return group(f)
    b1 = bay(3.0, Hh, None)
    for i in range(-2, 3): copy(b1, i * 3.0, 0, -7.4)
    for i in range(5): copy(b1, -5.9, 0, -5.9 + i * 3.0, pi / 2); copy(b1, 5.9, 0, -5.9 + i * 3.0, -pi / 2)
    for o in b1: bpy.data.objects.remove(o)
    # behind the arches: a mirrored gallery with niches full of lamps
    box(0, 0, -10.2, 18, Hh, .2, mg_, bevel=0); box(-8.3, 0, 0, .2, Hh, 22, mb, bevel=0); box(8.3, 0, 0, .2, Hh, 22, mb, bevel=0); 
    dy = mat('diya', '#a5673a', .5); wax = mat('wax', '#fff2cf', .5, emit=1.5)
    def lamp(x, y, z, s=1): lathe(x, y, z, [(0, 0), (.035 * s, 0), (.075 * s, .035 * s), (.07 * s, .04 * s), (0, .025 * s)], gold, n=14); flame(x, y + .03 * s, z, .42 * s, 0, light=False)
    for i in range(5):
        x = -6 + i * 3
        for k in range(3): o = plate([arch(.62, .5, .30, 3), ], .05, navy); put(o, x + (k - 1) * .82, 1.35, -10.07); o = plate([arch(.72, .5, .33, 3), arch(.62, .5, .30, 3)], .10, gold); put(o, x + (k - 1) * .82, 1.35, -10.05); box(x + (k - 1) * .82, 1.28, -9.98, .72, .07, .22, gold); lamp(x + (k - 1) * .82 - .15, 1.35, -9.95, 1.3); lamp(x + (k - 1) * .82 + .15, 1.35, -9.95, 1.3)
        point(x, 2.0, -9.3, 15, '#ffb45e', .25)
    for sx in (-1, 1):
        for i in range(11): lamp(sx * 5.35, .0, -6.6 + i * .95, 1.6)
        for i in range(5): point(sx * 7.1, 1.9, -5.9 + i * 3, 14, '#ffb45e', .25); 
        for i in range(5):
            for k in range(3): lamp(sx * 8.1, .9 + k * .55, -5.9 + i * 3 + (k - 1) * .35, 1.5)
    for i in range(13): 
        if abs(-5.1 + i * .85) > .5: lamp(-5.1 + i * .85, 0, -6.75, 1.6)
    # ceiling: a shallow mirrored vault with a rosette, and chandeliers
    vs = []; fs = []; NX, NZ = 24, 20
    for j in range(NZ + 1):
        for i in range(NX + 1): x = -6 + 12 * i / NX; z = -7.5 + 15 * j / NZ; vs.append((x, Hh + 1.25 * (1 - (x / 6) ** 2) ** .5, z))
    for j in range(NZ):
        for i in range(NX): a = j * (NX + 1) + i; fs.append((a, a + 1, a + NX + 2, a + NX + 1))
    mesh('vault', vs, fs, mw); o = plate([[(-6, 0)] + [(-6 + 12 * i / 40, 1.25 * (1 - (-1 + i / 20) ** 2) ** .5) for i in range(41)] + [(6, 0)]], .1, mr); put(o, 0, Hh, -7.45)
    for z in (-6, -3, 0, 3): 
        p = [(-6 + 12 * i / 30, Hh + 1.24 * max(0, 1 - (-1 + i / 15) ** 2) ** .5 - .03, z) for i in range(31)]; wire(p, .07, gold)
    glass = mat('glass', '#fff4e0', .05, trans=.9); 
    def chand(x, y, z, s):
        cyl((x, y + .2 * s, z), (x, Hh + 1.2, z), .014, gold)
        for r, dyy, n in ((.62, 0, 14), (.40, .28, 10), (.2, .5, 6)):
            wire([(x + cos(2 * pi * i / 40) * r * s, y + dyy * s, z + sin(2 * pi * i / 40) * r * s) for i in range(41)], .018 * s, gold)
            for i in range(n): a = 2 * pi * i / n; px, pz = x + cos(a) * r * s, z + sin(a) * r * s; cyl((px, y + dyy * s, pz), (px, y + dyy * s + .13 * s, pz), .014 * s, wax, n=8); flame(px, y + (dyy + .13) * s, pz, .30 * s, 0, light=False); ball(px, y + (dyy - .09) * s, pz, .026 * s, glass, sy=1.7, seg=8)
        point(x, y + .25 * s, z, 105 * s, '#ffc88a', .4)
    chand(0, 3.55, -4.6, 1.15); chand(-3.0, 3.75, -2.2, .85); chand(3.0, 3.75, -2.2, .85); chand(0, 4.1, 1.2, .9)
    cr = mat('crim', '#8c1022', .65, col2='#6e0b19', nscale=3, bump=.1)
    for sx in (-1, 1):   # gathered curtains in the middle arch
        vs = []; fs = []
        for i in range(17):
            for j in range(13): v_ = i / 16; u = j / 12; w = .62 - .34 * sin(v_ * pi) ** 1.5 * (1 if v_ < .8 else 1); vs.append((sx * (1.12 - u * w * (1 - .2 * v_)), 3.3 - v_ * 3.28, -7.55 + .06 * sin(u * 22)))
        for i in range(16):
            for j in range(12): a = i * 13 + j; fs.append((a, a + 1, a + 14, a + 13))
        mesh('cur', vs, fs, cr, True)
    # throne dais in the middle arch
    box(0, 0, -8.6, 2.3, .28, 1.6, marble, bevel=.02); box(0, .28, -8.8, 1.5, .22, 1.0, ruby, bevel=.05); o = plate([arch(1.3, .75, .45, 3)], .1, gold); put(o, 0, .5, -9.25); o = plate([arch(1.08, .70, .38, 3)], .14, cr); put(o, 0, .5, -9.23)
    people([('devika', -4.6, 0, -6.6, .5, FOLD), ('mirza', 4.7, 0, -6.5, -.5, STAND), ('kesari', 1.65, 0, -8.0, -.2, STAND), ('bir', -1.65, 0, -8.0, .2, FOLD)])
    sky('#070b1c', '#0a1024', '#0c1228', .3); area(0, 4.9, 2.5, (0, .8, -1.5), 6, 4, 260, '#7fa2ff').visible_glossy = False; [setattr(area(sx * 5.6, 3.6, -1.5, (0, .6, -3), 2, 5, 90, '#6f93ff'), 'visible_glossy', False) for sx in (-1, 1)]; setup(A.spp, .55, clamp=4); return dict(glow=.13)

# ======================================================================== the lake palace, sunset
def lake():
    mb = mat('mb', '#efe6da', .28, col2='#d8c9b8', nscale=.9, coat=.25, lo=.42, hi=.62, bump=.03, bscale=20); mb2 = mat('mb2', '#f4ece2', .3, col2='#e3d6c6', nscale=1.3, coat=.2); gold = mat('gold', '#d9a441', .22, 1); fl = [mat('f1', '#e6dacb', .14, coat=.5, col2='#d3c3b2', nscale=1.2, lo=.4, hi=.62), mat('f2', '#ddd0c0', .14, coat=.5, col2='#c9b8a6', nscale=1.1, lo=.4, hi=.62)]
    paving(-7.5, -5.4, 7.5, 6, 1.0, fl, joint=.006, off=0); medallion(2.75, (mat('m1', '#f3eadf', .12, coat=.5), mat('m2', '#2c5a54', .12, coat=.5, col2='#37685f', nscale=3), mat('m3', '#c0705a', .14, coat=.5), mat('m4', '#c9973f', .2, .6)), z=-.35)
    box(0, -1.2, .3, 15.4, 1.17, 11.6, mb, bevel=.02); box(0, -.9, -5.75, 15.8, .3, .6, mb2)
    # water
    w = bpy.data.materials.new('water'); w.use_nodes = True; nt = w.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.012, .035, .045, 1); b.inputs['Roughness'].default_value = .03; b.inputs['Specular IOR Level'].default_value = .6; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.55, 1.6, 1); n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1.1; n1.inputs['Detail'].default_value = 5; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .09; Lk = nt.links.new; Lk(tc.outputs['Object'], mp.inputs[0]); Lk(mp.outputs[0], n1.inputs['Vector']); Lk(n1.outputs[0], bp.inputs['Height']); Lk(bp.outputs[0], b.inputs['Normal']); quad(-900, -1.0, -1600, 900, -1.0, 30, w)
    # railing of pierced marble
    for sg in (-1, 1):
        for i in range(3): j = jali(1.95, .78, mb2, 11, .07); put(j, sg * (1.75 + i * 2.15), 0, -5.2); box(sg * (.70 + i * 2.15), 0, -5.2, .17, .98, .17, mb); ball(sg * (.70 + i * 2.15), 1.05, -5.2, .10, mb2, seg=16)
        for i in range(3): j = jali(1.95, .78, mb2, 11, .07); put(j, sg * 7.2, 0, -4.1 + i * 2.15, pi / 2); box(sg * 7.2, 0, -5.2 + i * 2.15, .17, .98, .17, mb)
        for i in range(3): box(sg * (1.75 + i * 2.15), .78, -5.2, 2.1, .07, .16, mb2)
    for i in range(6): box(0, -.17 * (i + 1), -5.5 - .32 * i, 1.35, .17, .34, mb2)      # steps down to the boats
    for sx in (-1, 1): chhatri(sx * 5.9, .35, -7.4, 1.45, 2.35, mb2, mb2, gold, 8); lathe(sx * 5.9, -1.2, -7.4, [(2.1, 0), (2.1, 1.45), (1.95, 1.55), (0, 1.55)], mb, n=8); point(sx * 5.9, 2.2, -7.4, 60, '#ffb45e', .3)
    for sx in (-1, 1): point(sx * 5.9, 1.2, -6.0, 14, '#ffb45e', .2)
    # palace on its island
    hz = haze(mat('isl', '#e2b793', .8, col2='#cf9f7c', nscale=.3), '#ffb98a', .30); dz = haze(mat('isd', '#5a3a3a', .9), '#ff9f7a', .35); lit = mat('lit', '#ffc873', .5, emit=9); X, Z_ = 13, -62
    box(X, -1, Z_, 34, 3.2, 12, hz, bevel=.1); box(X, 2.2, Z_, 28, 4.6, 9, hz, bevel=.05); box(X - 2, 6.8, Z_, 14, 4.2, 7, hz, bevel=.05)
    for i in range(12): o = plate([arch(1.35, 1.4, .8, 3)], .1, dz if i % 3 else lit); put(o, X - 12.6 + i * 2.3, 2.6, Z_ + 4.55); 
    for i in range(6): o = plate([arch(1.3, 1.5, .8, 3)], .1, dz if i % 2 else lit); put(o, X - 7.7 + i * 2.3, 7.4, Z_ + 3.55)
    for x, y, r in ((-14, 6.8, 1.7), (14, 6.8, 1.7), (-9, 11, 1.5), (5, 11, 1.5), (-2, 11, 2.8), (-16.5, 2.2, 1.3), (16.5, 2.2, 1.3)):
        for k in range(6): a = 2 * pi * k / 6; cyl((X + x + cos(a) * r * .85, y, Z_ + sin(a) * r * .85), (X + x + cos(a) * r * .85, y + r * 1.3, Z_ + sin(a) * r * .85), r * .08, hz, n=8)
        chajja(X + x, y + r * 1.3, Z_, r, r * 1.45, hz, 8, r * .25); dome(X + x, y + r * 1.5, Z_, r * .95, hz, gold)
    # hills
    for k, (z, h, col, am) in enumerate(((-170, 26, '#6f4b57', .42), (-300, 52, '#7c5563', .60), (-520, 84, '#8a6270', .74))):
        r = random.Random(k + 5); vs = []; fs = []; N = 90
        for i in range(N + 1): x = (-1 + 2 * i / N) * (-z) * 2.0; y = h * (.42 + .30 * sin(i * .17 + k * 2) + .20 * sin(i * .41 + k) + .07 * r.random()); vs += [(x, -1, z), (x, y, z - h)]
        for i in range(N): fs.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
        mesh('hill', vs, fs, haze(mat(f'hl{k}', col, .95, col2='#4e3440', nscale=.05), '#ff9d73', am), True)
    # boats, floating lamps, garlands
    wd = mat('wd', '#3a1f12', .5)
    for x, z, ry in ((-9, -17, .5), (4.5, -26, -.6)):
        vs = []; fs = []
        for i in range(13):
            t = -1 + i / 6; ww = .55 * (1 - abs(t) ** 2.4); hh = .30 + .75 * abs(t) ** 3
            for q, yy in ((-ww, hh), (-ww * .6, .05), (ww * .6, .05), (ww, hh)): lx, lz = t * 2.6, q; vs.append((x + lx * cos(ry) + lz * sin(ry), -1.0 + yy, z - lx * sin(ry) + lz * cos(ry)))
        for i in range(12):
            for q in range(3): a = i * 4 + q; fs.append((a, a + 1, a + 5, a + 4))
        mesh('boat', vs, fs, wd, True); flame(x, -.6, z, 1.4, 25)
    r = random.Random(3)
    for i in range(70): x, z = r.uniform(-26, 22), r.uniform(-9, -48); lathe(x, -1.0, z, [(0, 0), (.09, 0), (.13, .05), (0, .04)], wd, n=8); flame(x, -.95, z, .85, 0, light=False)
    dyb = mat('gold2', '#c98d2f', .3, 1)
    for sg in (-1, 1):
        for i in range(7): x = sg * (1.0 + i * .95); lathe(x, .85, -5.2, [(0, 0), (.04, 0), (.08, .035), (0, .025)], dyb, n=12); flame(x, .88, -5.2, .42, 5 if i % 3 == 0 else 0, light=i % 3 == 0)
    mg, mo = mat('mari', '#f59a0c', .8), mat('mari2', '#fff0d0', .8)
    for sx in (-1, 1):
        for z in (-5.0,): cyl((sx * 3.55, 0, z), (sx * 3.55, 3.9, z), .045, gold); ball(sx * 3.55, 3.98, z, .10, gold)
    for a, b in (((-3.55, 3.8, -5.0), (-5.0, 2.9, -6.4)), ((3.55, 3.8, -5.0), (5.0, 2.9, -6.4))): garland(a, b, .5, mg, mo)
    si = mat('silk', '#c7405e', .6, col2='#a82c4a', nscale=3, bump=.05)
    for sx in (-1, 1): hang(sx * 3.55 + sx * .50, 3.7, -4.96, .85, 2.5, si, gold, 0, 1, .16)
    people([('ustad', -4.9, 0, -4.5, .8, STAND), ('noor', 5.0, 0, -4.5, -.7, CLAP), ('bhola', -6.3, 0, -3.1, 1.1, CHEER), ('gajraj', 6.2, 0, -2.9, -1.1, FOLD)])
    nt, r_, bg = sky('#2f4a86', '#e58a6a', '#ffc27a', 1.0); sun((.42, -.20, .88), 5.0, '#ff9a55', .02); area(0, 5.5, 5, (0, 1, -1), 6, 4, 170, '#ffd9b8').visible_glossy = False; s_ = ball(-150, 38, -420, 15, mat('sunb', '#ffd9a0', .5, emit=16)); s_.visible_diffuse = False
    setup(A.spp, .15); return dict(glow=.09)

# ======================================================================== the ramparts in a storm, midnight
def rampart():
    st = mat('st', '#4b4a52', .62, col2='#33323a', nscale=1.4, bump=.5, bscale=16, coat=.15); st2 = mat('st2', '#5d5a60', .6, col2='#403d45', nscale=1.7, bump=.4, bscale=18, coat=.15); iron = mat('iron', '#23242a', .35, .9, bump=.1); bronze = mat('bronze', '#6e5230', .3, 1, col2='#3f5b4c', nscale=4, bump=.12, bscale=30); wd = mat('wd', '#2c1a10', .6); gold = mat('gold', '#b98533', .3, 1)
    fl = [mat('f1', '#3b3a42', .30, col2='#2b2a31', nscale=1.5, bump=.25, bscale=20, coat=.55), mat('f2', '#45434b', .28, col2='#33313a', nscale=1.3, bump=.25, bscale=20, coat=.55), mat('f3', '#33323a', .22, col2='#28272e', nscale=1.7, bump=.18, bscale=20, coat=.7)]; paving(-9, -8.2, 9, 6, .82, fl, joint=.02)
    medallion(2.75, (mat('m1', '#8d8790', .2, coat=.6, col2='#75707a', nscale=4), mat('m2', '#26161c', .16, coat=.6), mat('m3', '#5c1420', .18, coat=.6), mat('m4', '#9a7430', .25, .7)), z=-.35)
    box(0, -30, -1, 18, 29.95, 15, st, bevel=0); battlement(-9, -8.0, 9, -8.0, 0, st2, 1.0, 1.35, .5, .22, .62); battlement(-8.9, 6, -8.9, -8, 0, st2, 1.0, 1.35, .5, .22, .62); battlement(8.9, -8, 8.9, 6, 0, st2, 1.0, 1.35, .5, .22, .62)
    # round corner bastions with pavilions
    for sx in (-1, 1): lathe(sx * 10.4, -30, -10.0, [(3.9, 0), (3.3, 29), (3.55, 30.2), (3.55, 31.0), (0, 31.0)], st, n=40); chhatri(sx * 10.4, 1.05, -10.0, 1.9, 2.6, st2, st, gold, 8); 
    for sx in (-1, 1):
        for k in range(12): a = 2 * pi * k / 12; o = merlon(1.1, 1.1, .4, st2); put(o, sx * 10.4 + sin(a) * 3.3, 1.0, -10.0 + cos(a) * 3.3, a)
    # the great gate tower behind
    tw = haze(mat('tw', '#3a3942', .8, col2='#2a2932', nscale=.5, bump=.3, bscale=4), '#5b6a8a', .10); lit = mat('lit', '#ff9d3c', .5, emit=10); box(-1.5, -20, -27, 13, 30, 6, tw, bevel=.1); battlement(-8, -24, 5, -24, 10, tw, 1.3, 1.6, .5, .3, .6); 
    for x in (-7.5, 4.5): lathe(x, -20, -25, [(2.6, 0), (2.2, 32), (2.5, 33.4), (0, 33.4)], tw, n=30); chhatri(x, 13.5, -25, 1.7, 2.4, tw, tw, gold)
    chhatri(-1.5, 10.6, -27, 2.6, 3.2, tw, tw, gold, 8)
    for i in range(4): 
        for f in range(2): o = plate([arch(1.0, 1.1, .7, 3)], .1, lit if (i + f) % 2 == 0 else mat('dk', '#0c0c12', .9)); put(o, -5.6 + i * 2.7, 2.4 + f * 3.9, -23.95)
    # the sleeping city far below
    r = random.Random(11); ct = haze(mat('city', '#26272f', .9), '#3b4866', .25)
    for i in range(260): 
        a = r.uniform(-1.05, 1.05); d = r.uniform(45, 210); x, z = sin(a) * d, -cos(a) * d; w = r.uniform(2.5, 6); h = r.uniform(3, 8); box(x, -34, z, w, h, w * r.uniform(.7, 1.2), ct, ry=r.uniform(0, 1), bevel=0)
        for q in range(r.randrange(0, 4)): box(x + r.uniform(-w, w) * .45, -34 + h * r.uniform(.2, .8), z + w * .62, .32, .5, .06, lit, bevel=0)
    quad(-900, -34, -900, 900, -34, 60, ct)
    for k, (z, h, am) in enumerate(((-260, 46, .55), (-420, 90, .72))):
        vs = []; fs = []; N = 70
        for i in range(N + 1): x = (-1 + 2 * i / N) * (-z) * 1.9; y = -34 + h * (.62 + .3 * sin(i * .23 + k * 3) + .14 * sin(i * .57)); vs += [(x, -34, z), (x, y, z - 40)]
        for i in range(N): fs.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
        mesh('hill', vs, fs, haze(mat(f'hl{k}', '#1c1f2b', .95), '#46557a', am), True)
    # the cannon
    def cannon():
        cyl((0, .95, .9), (0, 1.12, -1.9), .30, bronze, .20, 32); cyl((0, 1.12, -1.9), (0, 1.135, -2.12), .27, bronze, .25, 32); ball(0, .93, 1.0, .29, bronze); ball(0, .91, 1.33, .10, bronze)
        for z in (-1.3, -.6, .1, .7): y = 1.0 - z * .06; cyl((0, y, z - .05), (0, y, z + .05), .335 - .035 * (1 - z) / 2, bronze, n=32)
        for sx in (-1, 1): box(sx * .38, .25, .45, .13, .5, 2.3, wd, bevel=.02); lathe(0, 0, 0, [(0, 0)], wd) if 0 else None; cyl((sx * .52, .5, .3), (sx * .64, .5, .3), .5, wd, n=28); cyl((sx * .50, .5, .3), (sx * .66, .5, .3), .13, iron, n=16)
    cg = group(cannon); copy(cg, -6.2, 0, -4.6, .5); copy(cg, 6.6, 0, -5.0, -.45)
    for o in cg: bpy.data.objects.remove(o)
    for x, z in ((-4.9, -6.6), (-4.6, -6.35), (-4.75, -6.5)): pass
    for i in range(10): ball(5.0 + (i % 4) * .27 + (.13 if i > 6 else 0), .13 + (.22 if i > 6 else 0), -6.6 + (.0 if i < 4 else .24), .135, iron, seg=16)
    # braziers and torches
    def brazier(x, z, s=1): 
        for k in range(3): a = 2 * pi * k / 3; cyl((x + sin(a) * .34 * s, 0, z + cos(a) * .34 * s), (x + sin(a) * .20 * s, 1.0 * s, z + cos(a) * .20 * s), .02 * s, iron)
        lathe(x, .92 * s, z, [(.05 * s, 0), (.30 * s, .12 * s), (.38 * s, .30 * s), (.35 * s, .30 * s), (.25 * s, .16 * s), (0, .12 * s)], iron, n=24)
        for k in range(6): a = k * 1.05; flame(x + sin(a) * .14 * s, 1.08 * s, z + cos(a) * .14 * s, (1.5 + .7 * (k % 3) / 2) * s, 0, light=False)
        point(x, 1.7 * s, z, 330 * s, '#ff8f3c', .22)
    brazier(-3.7, -5.9, 1.1); brazier(3.7, -5.9, 1.1); brazier(-7.2, -1.2, 1.1); brazier(7.2, -1.2, 1.1)
    cr = mat('crim', '#6e0d18', .7, col2='#50070f', nscale=3, bump=.1)
    for sx in (-1, 1): cyl((sx * 2.0, 0, -7.4), (sx * 2.0, 5.6, -7.4), .05, wd); hang(sx * 2.0 + sx * .62, 5.4, -7.35, 1.15, 3.6, cr, gold, 0, 1, .20); em = lathe(sx * 2.62, 0, 0, [(0, 0)], gold) if 0 else None
    for sx in (-1, 1):   # the sun of Suryagarh on each banner
        pts = [(cos(a * pi / 12) * (.34 if a % 2 == 0 else .22), sin(a * pi / 12) * (.34 if a % 2 == 0 else .22)) for a in range(24)]; o = plate([pts], .01, gold); put(o, sx * 2.62, 4.35, -7.28)
    people([('shamsher', -5.4, 0, -6.9, .5, STAND), ('kesari', 5.0, 0, -7.0 + .3, -.5, FOLD), ('chhaya', -7.9, 0, -3.6, 1.1, FOLD)])
    # storm sky: torn clouds lit from behind by the moon
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; N = nt.nodes.new; Lk = nt.links.new; tc = N('ShaderNodeTexCoord'); sp = N('ShaderNodeSeparateXYZ'); Lk(tc.outputs['Generated'], sp.inputs[0]); dv = N('ShaderNodeVectorMath'); dv.operation = 'DIVIDE'; ad = N('ShaderNodeMath'); ad.inputs[1].default_value = .22; Lk(sp.outputs[2], ad.inputs[0]); cb = N('ShaderNodeCombineXYZ'); [Lk(ad.outputs[0], cb.inputs[i]) for i in (0, 1)]; cb.inputs[2].default_value = 1; Lk(tc.outputs['Generated'], dv.inputs[0]); Lk(cb.outputs[0], dv.inputs[1]); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.5; no.inputs['Detail'].default_value = 10; no.inputs['Roughness'].default_value = .60; no.inputs['Distortion'].default_value = .5; Lk(dv.outputs[0], no.inputs['Vector']); cr_ = N('ShaderNodeValToRGB'); e = cr_.color_ramp.elements; e[0].position = .34; e[0].color = (*rgb('#0a0e1a'), 1); e[1].position = .70; e[1].color = (*rgb('#7d93b8'), 1); k = e.new(.5); k.color = (*rgb('#25304a'), 1); Lk(no.outputs[0], cr_.inputs[0])
    md = V(-.36, .42, -.83).normalized(); dt = N('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = md; Lk(tc.outputs['Generated'], dt.inputs[0]); pw = N('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 26; pw.use_clamp = True; Lk(dt.outputs['Value'], pw.inputs[0]); ml = N('ShaderNodeMath'); ml.operation = 'MULTIPLY_ADD'; ml.inputs[1].default_value = 3.2; ml.inputs[2].default_value = .55; Lk(pw.outputs[0], ml.inputs[0]); Lk(cr_.outputs[0], bg.inputs[0]); Lk(ml.outputs[0], bg.inputs[1])
    mo = ball(-.36 * 800, .42 * 800, -.83 * 800, 24, mat('moon', '#e8f0ff', .5, emit=7)); mo.visible_diffuse = False
    sun((.36, -.62, .60), .9, '#a9c4ff', .01); area(-3, 6, 4, (0, 1, -1), 5, 5, 140, '#9db8ff').visible_glossy = False; setup(A.spp, .60, clamp=5); return dict(glow=.12)

reset(); opt = {'court': court, 'sheesh': sheesh, 'lake': lake, 'rampart': rampart}[A.place]()
if A.quick: L.bake(A.place, A.out, 1000, 10, env=False, tabletop=False, glow=opt.get('glow', .1), tmp='/tmp/rq')
else: L.bake(A.place, A.out, A.w, A.spp, tabletop=False, envat=(0, 1.25, -.2), glow=opt.get('glow', .1))
print('done', A.place, flush=True)
