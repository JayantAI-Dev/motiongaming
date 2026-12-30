"""The four alleys in Strike Lane. Built and lit here in Blender (pip install bpy), the light is baked into pictures
(lightmaps), and the result is written as one GLB per place, so the camera can fly down the lane freely in the game.
  python places.py home|glow|palace|arena --out ../models [--size 2048 --spp 64] [--look]   (--look only renders a picture)"""
import argparse, sys, os; here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [here, here + '/../../smash-adda/tools']
from scene_lib import *
import scene_lib as L, textures, bmesh, time
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--out', default=here + '/../models'); ap.add_argument('--size', type=int, default=2048); ap.add_argument('--spp', type=int, default=64); ap.add_argument('--look', action='store_true'); ap.add_argument('--tex', default='/tmp/tex'); ap.add_argument('--only', default=''); A = ap.parse_args(); textures.make(A.tex); FT = here + '/Shrikhand.ttf'
LW = 1.0541; HW = LW / 2; GUT = .235; HEAD = -18.288; DECK = -19.32; P = 1.80; MZ = -17.5
box0 = box
def box(x, y, z, w, h, d, m, ry=0, rx=0, rz=0, bevel=0): return box0(x, y, z, w, h, d, m, ry, rx, rz, bevel)
def tm(name, img, scale=1.0, rough=.6, metal=0, glow=0, tint=None, along='z', coat=0):
    """picture material; scale = metres one tile covers (or (u, v)); glow = share of the picture that shines"""
    if name in MATS: return MATS[name]
    m = mat(name, tint or '#ffffff', rough, metal, coat=coat); nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{A.tex}/{img}.png', check_existing=True); uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UV0'; nt.links.new(uv.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if glow: nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow
    m['ts'] = scale if isinstance(scale, tuple) else (scale, scale); m['along'] = along; return m
def lamp(name, col, power): return mat(name, col, .5, emit=power)
def arc(cx, cy, z, r, a0, a1, rad, m, n=24, sx=1, sy=1): return tube([(cx + math.cos(a0 + (a1 - a0) * k / n) * r * sx, cy + math.sin(a0 + (a1 - a0) * k / n) * r * sy, z) for k in range(n + 1)], rad, m)
def tube(pts, r, m, n=6, closed=False):
    vs = []; fs = []; N = len(pts); Pv = [Vector(p) for p in pts]
    for i, p in enumerate(Pv):
        t = (Pv[(i + 1) % N] - Pv[i - 1]) if closed or 0 < i < N - 1 else (Pv[1] - Pv[0] if i == 0 else Pv[-1] - Pv[-2]); t.normalize(); u = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); w = t.cross(u)
        for k in range(n): a = 2 * math.pi * k / n; q = p + u * math.cos(a) * r + w * math.sin(a) * r; vs.append(tuple(q))
    for i in range(N if closed else N - 1):
        for k in range(n): fs.append((i * n + k, i * n + (k + 1) % n, ((i + 1) % N) * n + (k + 1) % n, ((i + 1) % N) * n + k))
    return mesh('tube', vs, fs, m, True)
def prism(pts, z0, z1, m):
    """flat outline in x,y pushed from z0 to z1"""
    n = len(pts); v = [(x, y, z1) for x, y in pts] + [(x, y, z0) for x, y in pts]; return mesh('prism', v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], m)
def word(s, x, y, z, size, m, ry=0, ext=.01, font=None):
    o = text(s, x, y, z, size, m, ry, font or FT, ext); o.data.resolution_u = 2; return o
def star(cx, cy, z, r, m, n=8, inner=.32, d=.02): prism([(cx + math.cos(k * math.pi / n + .2) * r * (1 if k % 2 == 0 else inner), cy + math.sin(k * math.pi / n + .2) * r * (1 if k % 2 == 0 else inner)) for k in range(2 * n)], z - d, z, m)
PINP = [(0, 0), (.0258, 0), (.0359, .019), (.0496, .0572), (.0605, .1143), (.0579, .1492), (.0470, .1842), (.0314, .2191), (.0228, .254), (.0266, .2985), (.0323, .3429), (.0287, .36), (.0196, .373), (0, .381)]
def pin(x, y, z, s=1, m=None):
    lathe(x, y, z, [(r * s, h * s) for r, h in PINP], m or mat('pin', '#f4efe4', .25), 10)
    for h, r in ((.262, .0236), (.284, .0252)): lathe(x, y, z, [((r + .0008) * s, (h - .006) * s), ((r + .0013) * s, (h + .006) * s)], mat('pinred', '#c51a1a', .35), 10)
BALLS = ['#c21f35', '#1f6fb2', '#e8a21c', '#1c8f74', '#7a35a8', '#14161c', '#e2589b', '#3a4bd0']
def bball(x, y, z, i, r=.108): ball(x, y, z, r, mat(f'ball{i % 8}', BALLS[i % 8], .12, coat=.6), seg=16)

def lanes(xs, lane, appr, cap, gutm, trim, pinlight='#fff3dc', pw=26, strip=None):
    """lanes at each x (0 is the player's), gutters, cappings, pin decks, side boards, pit"""
    dark = mat('pit', '#0a090c', .9); kick = mat('kick', '#2a2526', .7)
    for cx in xs:
        quad(cx - HW, 0, DECK, cx + HW, 0, 0, mat('LANE', '#ffffff') if False else lane if cx else LANE0)
        for s in (-1, 1):   # gutters: half a pipe
            c = cx + s * (HW + GUT / 2); n = 6; pr = [(c + math.cos(math.pi * (1 + k / n)) * GUT / 2, -.012 + math.sin(math.pi * (1 + k / n)) * .078) for k in range(n + 1)]; v = [(x, y, z) for z in (0, DECK) for x, y in pr]; mesh('gut', v, [(k, k + 1, k + n + 2, k + n + 1) for k in range(n)], gutm, True); box(cx + s * (HW + .004), -.012, DECK / 2, .008, .012, -DECK, gutm)
            box(cx + s * (HW + GUT + .03), -.09, -18.95, .06, .95, 2.9, kick)
        quad(cx - .9, -.30, -20.6, cx + .9, -.30, DECK, dark); quad(cx - .9, -.3, -20.45, cx + .9, 1.2, -20.45, mat('CURTAIN', '#2c2f36', .9)); quad(cx - HW, -.3, DECK, cx + HW, 0, DECK, dark); quad(cx - .9, 1.02, -20.6, cx + .9, 1.02, MZ - .25, dark)
        area(cx, .98, MZ - .3, (cx, .1, HEAD - .45), 1.0, .12, pw, pinlight); box(cx, .985, MZ - .34, 1.0, .02, .05, lamp('pinlamp', pinlight, 6))
    edge = sorted(xs); caps = [(edge[0] - P / 2 - .02, edge[0])] and []
    for a, b in zip(edge, edge[1:]):
        if b - a < P + .01: caps.append(((a + b) / 2, b - a - LW - 2 * GUT))
    caps += [(edge[0] - (HW + GUT + .065), .13), (edge[-1] + HW + GUT + .065, .13)]
    for x, w in caps:
        box(x, -.10, DECK / 2 + .7, w, .125, -DECK - 1.4, cap)
        if strip: box(x, .0255, DECK / 2 + .7, .03, .006, -DECK - 1.6, strip)
    x0, x1 = edge[0] - HW - GUT - .13, edge[-1] + HW + GUT + .13; quad(x0, 0, 0, x1, 0, 5, appr); box(0, .0005, .012, x1 - x0, .0015, .03, mat('foul', '#141014', .3)); return x0, x1
def ballreturn(x, z, body, trim, seed=0):
    box(x, 0, z, .34, .42, 1.25, body); box(x, .42, z, .42, .05, 1.35, trim); box(x, .47, z - .55, .30, .22, .24, body); tube([(x - .19, .53, z - .62), (x - .19, .53, z + .66), (x + .19, .53, z + .66), (x + .19, .53, z - .62)], .014, mat('chrome', '#c8ccd2', .15, 1))
    for k in range(5): bball(x + (.085 if k % 2 else -.085), .575, z - .28 + k * .20, seed + k * 3)
def bench(x, z, w, m, base, ry=0, back=True):
    def f():
        box0(0, .24, 0, w, .20, .52, m, bevel=.05); box(0, 0, 0, w - .1, .24, .44, base)
        if back: box0(0, .44, .24, w, .46, .13, m, rx=-.12, bevel=.045)
    g = group(f); M = Matrix.Translation(V(x, 0, z)) @ Matrix.Rotation(ry, 4, 'Z')
    for o in g: o.matrix_world = M @ o.matrix_world
def screens(xs, y, z, frame, rod=1.0):
    """the score screens over the foul line; the game writes on the middle one"""
    for i, x in enumerate(xs):
        box(x, y, z, 1.30, .80, .07, frame); quad(x - .60, y + .06, z + .038, x + .60, y + .74, z + .038, mat('SCREEN' if x == 0 else 'screen2', '#17323a' if x else '#ffffff', .3, emit=.9)); cyl((x - .4, y + .8, z), (x - .4, y + .8 + rod, z), .012, frame, n=6); cyl((x + .4, y + .8, z), (x + .4, y + .8 + rod, z), .012, frame, n=6)
def shell(W, zf, zb, H, wall, ceil, floor, fz=5):
    quad(-W, 0, zb, -W, H, zf, wall); quad(W, 0, zb, W, H, zf, wall); quad(-W, 0, zf, W, H, zf, wall); quad(-W, H, zb, W, H, zf, ceil); quad(-W, 0, fz, W, 0, zf, floor); quad(-W, -.12, zb, W, -.12, fz, mat('under', '#100c10', .9))
def shoerack(x, y, z, w, rows, cols, wood, ry=0):
    C = ['#c21f35', '#1fb5a8', '#f1e4c8', '#23356b', '#e8a21c']
    def f():
        box(0, 0, -.16, w, rows * .24 + .04, .02, wood)
        for i in range(cols + 1): box(-w / 2 + i * w / cols, 0, 0, .02, rows * .24 + .04, .32, wood)
        for j in range(rows + 1): box(0, j * .24, 0, w, .02, .32, wood)
        for j in range(rows):
            for i in range(cols):
                for q in (-1, 1):
                    if R.random() < .88: xx = -w / 2 + (i + .5) * w / cols + q * w / cols * .2; k = R.randrange(5); box0(xx, j * .24 + .02, .03, w / cols * .30, .07, .22, mat(f'shoe{k}', C[k], .5), bevel=.02)
    g = group(f); M = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(ry, 4, 'Z')
    for o in g: o.matrix_world = M @ o.matrix_world
def poster(x, y, z, w, h, bg, fg, t, ry, frame, sub=''):
    def f():
        box(0, -h / 2, 0, w, h, .03, frame); box(0, -h / 2 + .03, .012, w - .06, h - .06, .015, bg); star(0, h * .13, .035, w * .33, fg, 10, .55, .008); pin(0, h * -.06, .05, w * .9 / .381 * .34); word(t, 0, -h * .30, .025, w * .19, fg, ext=.003); 
        if sub: word(sub, 0, -h * .41, .025, w * .09, fg, ext=.002)
    g = group(f); bpy.context.view_layer.update(); M = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(ry, 4, 'Z')
    for o in g: o.matrix_world = M @ o.matrix_world
LANE0 = None

# ======================================================================== Strike Lane, under the Galaxy cinema, Bengaluru
def home():
    global LANE0; W = 5.35; xs = [-2 * P, -P, 0, P, 2 * P]; LANE0 = tm('LANE', 'lane-home', (LW, 2.6), .2); ln = tm('lane2', 'lane-home', (LW, 2.6), .2); ap_ = tm('approach', 'oak', 1.5, .25); red = mat('coral', '#e0472f', .45); cream = mat('cream', '#f3e3c1', .55); teal = mat('tealp', '#178a80', .45); mus = mat('mustard', '#e9a72b', .5); wal = tm('walnut', 'walnut', 1.6, .4); chrome = mat('chrome', '#c8ccd2', .15, 1)
    x0, x1 = lanes(xs, ln, ap_, wal, mat('gutter', '#6d5a49', .4), chrome); plaster = tm('plaster', 'plaster', 2.4, .85); mint = tm('mint', 'mint', .9, .25); check = tm('check', 'check', 1.6, .18); ceil = mat('ceilp', '#e7d6b2', .9)
    shell(W, 9.6, -17.56, 3.7, plaster, ceil, check)
    for s in (-1, 1):
        box(s * (W - .03), 0, 5.0 - 5, .06, 1.15, 34.8 - 15.2, mint) if False else quad(s * (W - .02), 0, -17.4, s * (W - .02), 1.25, 9.6, mint); box(s * (W - .03), 1.25, -3.9, .07, .07, 27, wal); 
        for k, (m, y) in enumerate(((red, 1.72), (mus, 1.84), (teal, 1.96))): box(s * (W - .015), y, -3.9, .02, .09, 27, m)
        # wall lamps
        for z in (-14, -10, -6, -2, 2.2, 6.4): lathe(s * (W - .14), 2.32, z, [(.02, 0), (.10, .02), (.13, .16), (.10, .30), (.02, .32)], lamp('sconce', '#ffd08a', 5), 12); point(s * (W - .35), 2.5, z, 18, '#ffcf96', .12)
    quad(-W + .001, 0, 9.58, W, 1.25, 9.58, mint)
    # the ceiling over the lanes steps down towards the pins, each step hides a warm strip of light
    for i in range(6):
        z = -1.2 - i * 2.75; y = 3.42 - i * .15; box(0, y, z - 1.375, 2 * W, .06, 2.75, mat('ceil2', '#f0dfba', .85)); box(0, y - .10, z - .02, 2 * W, .16, .05, red if i % 2 else teal); area(0, y - .02, z - .35, (0, y - 1, z - 2.0), 2 * W - .4, .10, 44, '#ffe0b8'); box(0, y - .025, z - .10, 2 * W - .3, .02, .035, lamp('strip', '#ffd9a0', 7))
    # flying saucer lamps over the approach
    for x, z in ((-3.6, 2.2), (-1.5, 3.4), (1.5, 3.4), (3.6, 2.2), (-2.6, 7.2), (2.6, 7.2)):
        lathe(x, 2.72, z, [(0, .20), (.10, .20), (.42, .07), (.46, .045), (.42, .03)], red if abs(x) > 2 else mus, 24); lathe(x, 2.70, z, [(0, 0), (.16, .005), (.34, .035), (.40, .05)], lamp('bulb', '#fff0cc', 5), 20); cyl((x, 2.9, z), (x, 3.7, z), .01, chrome, n=6); area(x, 2.66, z, (x, 0, z), .6, .6, 74, '#ffe9cd')
    # the painted panel over the pins: rays from behind a big star
    z = MZ; base = mat('maskteal', '#0f6f69', .5); quad(-W, .72, z, W, 3.0, z, base); box(0, .70, z + .02, 2 * W, .07, .08, chrome)
    n = 26; 
    for k in range(n):
        a0 = math.pi * k / n; a1 = math.pi * (k + .5) / n; r = 9; pts = [(0, .80)]; 
        for a in (a0, a1):
            c, s_ = math.cos(a), math.sin(a); t = min((W - .02) / abs(c) if abs(c) > 1e-6 else 99, 2.16 / s_ if s_ > 1e-6 else 99); pts.append((c * t, .80 + s_ * t))
        prism(pts, z, z + .012, red if k % 2 else mus)
    prism([(math.cos(a) * 2.05, 1.86 + math.sin(a) * .80) for a in [k * math.pi / 24 for k in range(48)]], z, z + .03, cream); prism([(math.cos(a) * 1.96, 1.86 + math.sin(a) * .73) for a in [k * math.pi / 24 for k in range(48)]], z, z + .04, mat('maskred', '#c9301f', .4)); word('Strike Lane', 0, 1.88, z + .05, .62, lamp('sign', '#fff0cf', 1.6), ext=.012)
    for s in (-1, 1):
        for x in (2.75, 4.5): star(s * x, 2.05, z + .05, .42, cream, 5, .42); pin(s * (x - .86), 1.2, z + .06, 1.7, cream)
    for k in range(27): ball(-W + .2 + k * .396, 2.99, z + .06, .035, lamp('marq', '#ffd98a', 9), seg=8)
    for x in (-3.6, 0, 3.6): spot(x, 3.0, -14.2, (x * .9, 1.7, z), 260, 80, '#ffeacc')
    # near end: returns, benches, racks, counter, jukebox
    for x in (-P / 2 - P, P / 2 + P): ballreturn(x, 2.4, red, cream, int(x * 3))
    ballreturn(P / 2, 2.4, red, cream, 4); ballreturn(-P / 2, 2.4, red, cream, 1)
    vin = mat('vinyl', '#1a9c90', .3, coat=.4); vin2 = mat('vinyl2', '#e0472f', .3, coat=.4)
    for x in (-3.9, -1.95, 1.95, 3.9): bench(x, 6.0, 1.5, vin if abs(x) > 3 else vin2, wal, 0)
    for s in (-1, 1):
        box(s * (W - .25), .0, 3.4, .42, .06, 2.4, wal)
        for j in range(3):
            box(s * (W - .25), .32 + j * .36, 3.4, .42, .035, 2.4, wal)
            for k in range(8): bball(s * (W - .25), .465 + j * .36, 2.38 + k * .29, k * 3 + j * 5 + (s > 0))
        for q in (2.2, 4.6): box(s * (W - .25), 0, q, .42, 1.3, .04, wal)
    box(-2.2, 0, 8.7, 3.6, 1.08, .6, wal); box(-2.2, 1.08, 8.7, 3.8, .05, .74, cream); shoerack(-2.2, 1.35, 9.4, 3.8, 5, 13, wal, math.pi)
    # jukebox
    jx, jz = 2.2, 9.1; box0(jx, 0, jz, .95, 1.0, .6, wal, bevel=.03); arc(jx, 1.0, jz - .28, .44, 0, math.pi, .035, lamp('juke1', '#ff5fa2', 6)); arc(jx, 1.0, jz - .28, .36, 0, math.pi, .03, lamp('juke2', '#5ff0e0', 5)); prism([(jx + math.cos(a) * .47, 1 + math.sin(a) * .47) for a in [k * math.pi / 16 for k in range(17)]], jz - .25, jz + .3, wal); point(jx, 1.2, jz - .7, 10, '#ff8fb8')
    poster(W - .02, 2.75, 7.6, .75, 1.05, cream, red, 'Galaxy', math.pi / 2 * -1, wal, 'MIDNIGHT LEAGUE'); poster(-W + .02, 2.75, 7.6, .75, 1.05, mus, teal, 'Bowl!', math.pi / 2, wal, '1978'); poster(3.8, 2.55, 9.56, .9, 1.2, teal, cream, '299', math.pi, wal, 'SO CLOSE')
    screens(xs, 2.76, -.6, mat('scrfr', '#2a1a1e', .4), .2); sky('#201814', '#201814', '#201814', .3); return dict(env=(0, 1.5, 1.2), deck=(0, .5, -17.0))

# ======================================================================== Glow Bowl, Mumbai, after midnight
def glow():
    global LANE0; W = 5.2; xs = [-2 * P, -P, 0, P, 2 * P]; LANE0 = tm('LANE', 'lane-glow', (LW, 2.6), .14); ln = tm('lane2', 'lane-glow', (LW, 2.6), .14); blk = mat('blk', '#14101f', .35); plum = tm('plum', 'plum', 2.4, .8); chrome = mat('chrome', '#aab0c4', .15, 1); pk = lamp('npink', '#ff2f8e', 9); cy = lamp('ncyan', '#18e0ff', 8); yl = lamp('nyel', '#ffd23a', 6); vi = lamp('nvio', '#7b3dff', 9); gr = lamp('nlime', '#8dff3a', 6)
    lanes(xs, ln, tm('approach', 'lane-glow', (LW, 2.6), .18), blk, mat('gutter', '#241a3d', .3), chrome, '#d9c8ff', 24, lamp('capl', '#ff2f8e', 3.0)); carp = tm('carpet', 'carpet', 2.2, .9, glow=.42); shell(W, 9.6, -17.4, 3.6, plum, mat('gc', '#0d0918', .9), carp)
    # arches of neon, one after another down the lanes
    cols = [(pk, '#ff2f8e'), (vi, '#7b3dff'), (cy, '#18e0ff'), (vi, '#7b3dff')]
    for i in range(8):
        z = -1.0 - i * 2.15; m, c = cols[i % 4]; w = W - .12; h = 3.25; pts = [(-w, .05, z), (-w, h - .8, z)] + [(-w + .8 - math.cos(a) * .8, h - .8 + math.sin(a) * .8, z) for a in [k * math.pi / 12 for k in range(1, 6)]] + [(-w + .8, h, z), (w - .8, h, z)] + [(w - .8 + math.sin(a) * .8, h - .8 + math.cos(a) * .8, z) for a in [k * math.pi / 12 for k in range(1, 6)]] + [(w, h - .8, z), (w, .05, z)]
        tube(pts, .022, m); area(0, h - .05, z, (0, 0, z), 8, .1, 34, c)
        for s in (-1, 1): area(s * (w - .05), 1.5, z, (0, 1.2, z), .1, 2.4, 15, c)
    # skyline cut in the side walls
    r = random.Random(5)
    for s in (-1, 1):
        z = 8.8
        while z > .4:
            w = r.uniform(.5, 1.0); h = r.uniform(.6, 1.75); box(s * (W - .02), 1.0, z - w / 2, .03, h, w - .05, mat('bld', '#1a1238', .6)); 
            for j in range(int(h / .16)):
                for k in range(int(w / .16)):
                    if r.random() < .5: box(s * (W - .038), 1.05 + j * .16, z - .10 - k * .15, .01, .07, .06, yl if r.random() < .6 else cy)
            z -= w
        tube([(s * (W - .05), .98, 9.3), (s * (W - .05), .98, .2)], .018, pk)
    for x, z, c in ((-3, 3, '#7b3dff'), (3, 3, '#ff2f8e'), (0, 7, '#18a8ff')): area(x, 3.4, z, (x * .5, 0, z), 1.6, 1.6, 90, c)
    area(0, 3.3, 3.6, (0, .6, 2.2), 2.2, .8, 44, '#ffe2cf')
    # mirror ball
    for i in range(1): ball(0, 2.95, 4.7, .26, mat('mirror', '#dfe6ff', .08, 1), seg=20); cyl((0, 3.2, 4.7), (0, 3.6, 4.7), .01, chrome, n=6)
    z = MZ; quad(-W, .72, z, W, 3.6, z, mat('gmask', '#150a2b', .35)); box(0, .69, z + .02, 2 * W, .05, .06, pk)
    word('Glow Bowl', 0, 1.86, z + .05, .82, lamp('sign', '#fff1a8', 3.2), ext=.02); word('Glow Bowl', 0, 1.86, z + .02, .845, pk, ext=.004)
    for s in (-1, 1):   # palms, moons and waves in tubes
        x = s * 3.35; tube([(x, .95, z + .05), (x + s * .05, 1.4, z + .05), (x + s * .18, 1.95, z + .05)], .02, yl)
        for k in range(6): a = .15 + k * .55; tube([(x + s * .18 + math.cos(a) * .72 * t, 1.95 + math.sin(a) * .5 * t - .42 * t * t, z + .05) for t in (0, .25, .5, .75, 1)], .018, gr)
        arc(s * 4.4, 2.35, z + .05, .32, 0, 6.283, .02, pk, 28); arc(s * 4.4, 2.35, z + .05, .22, 0, 6.283, .016, yl, 24)
        for j in range(2): tube([(s * (2.35 + k * .12), 1.0 + j * .14 + .05 * math.sin(k * 1.05), z + .05) for k in range(24)], .013, cy)
    for x in (-2.7, -.9, .9, 2.7): ballreturn(x, 2.4, blk, mat('trimv', '#5a2bd0', .3), int(x * 4))
    vin = mat('vinyl', '#6d2bd9', .25, coat=.5); vin2 = mat('vinyl2', '#e0267e', .25, coat=.5)
    for x in (-3.9, -1.95, 1.95, 3.9): bench(x, 6.0, 1.5, vin if abs(x) > 3 else vin2, blk); box(x, .22, 5.76, 1.4, .02, .02, cy)
    box(0, 0, 8.7, 5.4, 1.08, .6, blk); box(0, 1.08, 8.7, 5.5, .05, .74, mat('bar', '#2b1f55', .15, coat=.6)); box(0, 1.02, 8.36, 5.4, .02, .02, pk); word('TILL 4 AM', 0, 2.3, 9.5, .5, cy, math.pi, .012)
    for k in range(18): lathe(-2.3 + k * .27, 1.4 + (k % 2) * .32, 9.4, [(0, 0), (.035, 0), (.035, .14), (.012, .2), (.012, .26)], lamp(f'btl{k % 3}', ('#ff7ab8', '#6fe9ff', '#ffe27a')[k % 3], 1.0), 8)
    for j in (0, 1): box(0, 1.38 + j * .32, 9.42, 5.0, .02, .22, blk)
    screens(xs, 2.72, -.6, mat('scrfr', '#0b0716', .3), .2); sky('#0a0618', '#0a0618', '#0a0618', .5); return dict(env=(0, 1.5, 1.2), deck=(0, .5, -17.0))

# ======================================================================== Rang Mahal, Jaipur: a maharaja's own lane, late sun
def cusped(w, h, n=5, y0=0):
    """a pointed arch with scallops: half width w, springing at y0, rise h; left to right"""
    pts = []
    for k in range(n):
        for t in (0, .25, .5, .75):
            u = (k + t) / n; a = u * math.pi / 2; r = 1 - .10 * math.sin(t * math.pi); pts.append((-w * math.cos(a) * r, y0 + h * (math.sin(a) ** 1.25) * r))
    pts.append((0, y0 + h * 1.10)); return pts + [(-x, y) for x, y in pts[-2::-1]]
def archwall(z, hw, ys, rise, X, top, m, d=.3, side=None):
    """a wall panel of half width X with a cusped opening; side = put it along z at that x"""
    c = cusped(hw, rise, 5, ys); n = len(c); half = n // 2; out = [(-X, 0), (-hw, 0)] + c[:half + 1]; Lp = [(-X, 0), (-hw, 0)] + c[:half + 1] + [(0, top), (-X, top)]; objs = []
    for sg in (1, -1):
        p = [(x * sg, y) for x, y in Lp]; objs.append(prism(p if sg < 0 else p[::-1], z - d / 2, z + d / 2, m))
    return objs
def palace():
    global LANE0; W = 4.3; LANE0 = tm('LANE', 'lane-palace', (LW, 2.6), .22); wh = tm('marble', 'marble', 2.4, .22); grn = tm('marbleg', 'marbleg', 1.6, .22); sand = tm('sand', 'sand', 2.0, .85); pnt = tm('painted', 'painted', 1.5, .8); gold = mat('gold', '#e0ad4a', .28, .95); ivory = mat('ivory', '#f3e6cc', .55); teak = tm('teak', 'teak', 1.4, .35); rose = mat('rose', '#c9523f', .7); vel = tm('velvet', 'velvet', .8, .8)
    for s in (-1, 1): box(s * 1.35, -.3, -19.1, .9, 1.6, 3.1, mat('pit', '#0a090c', .9))
    lanes([0], LANE0, tm('approach', 'teak', 1.4, .28), teak, mat('gutter', '#5e4630', .4), gold, '#fff0d2', 30); x0 = HW + GUT + .13
    for s in (-1, 1):
        a, b = sorted((s * x0, s * W)); quad(a, 0, -17.6, b, 0, 5, wh); 
        for z in range(-17, 5): box(s * (x0 + .16), .001, z + .1, .16, .002, .16, grn, ry=math.pi / 4)
        box(s * (x0 + .16), .0005, -6.3, .02, .002, 22.6, grn); box(s * (x0 + .34), .0005, -6.3, .02, .002, 22.6, grn); box(s * (x0 + .0), .0005, -6.3, .02, .002, 22.6, grn)
    quad(-W, 0, 5, W, 0, 9.6, wh); quad(-W - 1.6, 4.9, -17.6, W + 1.6, 4.9, 9.6, tm('ceilpaint', 'painted', 2.2, .85, tint='#ffffff'))
    # arcades: columns and cusped arches; windows with stone lattice behind on the right, painted niches on the left
    bays = [-16.1 + i * 2.9 for i in range(9)]
    for s in (-1, 1):
        for zc in bays:
            def bay():
                archwall(0, 1.08, 2.15, 1.05, 1.45, 4.0, sand, .34); archwall(.18, 1.12, 2.15, 1.10, 1.26, 3.75, rose, .015); tube([(x, y, .20) for x, y in cusped(1.10, 1.08, 5, 2.15)], .022, gold, 5)
            g = group(bay); M = Matrix.Translation(V(s * W, 0, zc)) @ Matrix.Rotation(-s * math.pi / 2, 4, 'Z')
            for o in g: o.matrix_world = M @ o.matrix_world
        for zc in [b - 1.45 for b in bays] + [bays[-1] + 1.45]:
            lathe(s * (W - .06), 0, zc, [(.27, 0), (.27, .10), (.21, .14), (.23, .22), (.16, .30), (.145, .5), (.125, 1.7), (.15, 1.85), (.13, 1.92), (.20, 2.08), (.26, 2.14), (.26, 2.2)], ivory, 16); lathe(s * (W - .06), 0, zc, [(.15, 1.0), (.152, 1.04), (.15, 1.08)], gold, 16)
        box(s * (W - .02), 4.0, -4.0, .5, .12, 27.2, ivory); box(s * (W - .04), 4.12, -4.0, .56, .05, 27.2, gold); quad(s * W, 4.17, -17.6, s * W, 4.9, 9.6, pnt); quad(s * (W + 1.6), 0, -17.6, s * (W + 1.6), 4.9, 9.6, pnt if s < 0 else sand) if s < 0 else None; a, b = sorted((s * W, s * (W + 1.6))); quad(a, 0, -17.6, b, 0, 9.6, wh)
    # jaali windows on the sun side: real holes, so the sun draws them on the floor
    ja = sand
    for zc in bays:
        x = W + 1.5; box(x, 0, zc, .16, .9, 2.9, ja); box(x, 3.4, zc, .16, 1.5, 2.9, ja)
        for sg in (-1, 1): box(x, .9, zc + sg * 1.25, .16, 2.5, .4, ja)
        for i in range(8):
            for q in (-1, 1): 
                y0, y1 = .9, 3.4; z0 = zc - 1.05 + i * .30; o = box(x, 2.15 - 1.7, zc - 1.05 + i * .30, .05, 3.4, .055, ja, rx=q * .6); 
        for k in range(8): box(x, .9 + .3 * k, zc, .05, .05, 2.1, ja)
    for zc in bays[::2]:   # inside the painted niches: brass lamps
        lathe(-W - .75, 0, zc, [(.22, 0), (.22, .05), (.05, .10), (.04, 1.0), (.10, 1.05), (.16, 1.12), (0, 1.14)], gold, 14); ball(-W - .75, 1.2, zc, .05, lamp('flame', '#ffb457', 30), seg=8); point(-W - .75, 1.4, zc, 14, '#ffa24a', .06)
    # chandeliers
    cg = lamp('candle', '#ffe0a6', 14)
    for zc in (2.6, -3.0, -8.6, -14.0):
        y = 3.35; cyl((0, y + .3, zc), (0, 4.9, zc), .012, gold, n=6); lathe(0, y - .15, zc, [(0, 0), (.05, .05), (.03, .15), (.09, .25), (.03, .4), (.03, .55)], gold, 12)
        for tier, (r_, n, yy) in enumerate(((.62, 10, 0), (.36, 6, .26))):
            tube([(math.cos(a) * r_, y + yy, zc + math.sin(a) * r_) for a in [k * 2 * math.pi / 24 for k in range(24)]], .012, gold, 5, True)
            for k in range(n): a = 2 * math.pi * k / n; X, Z_ = math.cos(a) * r_, zc + math.sin(a) * r_; lathe(X, y + yy, Z_, [(.03, 0), (.035, .03), (.012, .035), (.012, .10)], ivory, 8); ball(X, y + yy + .125, Z_, .017, cg, sy=1.7, seg=8); lathe(X, y + yy - .13, Z_, [(0, 0), (.018, .05), (0, .10)], mat('crystal', '#fff7e8', .05, 0, coat=1), 6)
        point(0, y - .3, zc, 60, '#ffe2bd', .35)
    # the end wall: three arches; pins stand in the middle one, peacocks either side
    z = MZ; prism([(-W, .72), (W, .72), (W, 4.9), (-W, 4.9)], z - .2, z, pnt); 
    for s in (-1, 1): box(s * (x0 + (W - x0) / 2 + .0), 0, z - .1, W - x0, .74, .2, grn)
    box(0, .70, z + .03, 2 * W, .08, .10, gold); prism([(-1.5, .80)] + [(x, y) for x, y in cusped(1.5, 1.5, 7, 1.6)] + [(1.5, .80)], z, z + .05, mat('niche', '#1f5d57', .5)); tube([(-1.5, .80, z + .06)] + [(x, y, z + .06) for x, y in cusped(1.5, 1.5, 7, 1.6)] + [(1.5, .80, z + .06)], .035, gold)
    word('Rang Mahal', 0, 1.98, z + .07, .44, gold, ext=.02); 
    for k in range(9): a = math.pi * (k + .5) / 9; prism([(math.cos(a + d) * r_, 2.32 + math.sin(a + d) * r_) for d, r_ in ((-.05, .1), (-.10, .40), (0, .47), (.10, .40), (.05, .1))], z + .05, z + .06, gold)
    for s in (-1, 1):
        cx = s * 2.95; prism([(cx - .95, .80)] + [(cx + x, y) for x, y in cusped(.95, 1.0, 5, 1.9)] + [(cx + .95, .80)], z, z + .03, ivory); tube([(cx - .95, .80, z + .04)] + [(cx + x, y, z + .04) for x, y in cusped(.95, 1.0, 5, 1.9)] + [(cx + .95, .80, z + .04)], .022, gold)
        # a peacock
        bl = mat('pea', '#14618f', .4); fg = mat('fan1', '#1d8a6b', .5)
        for k in range(13): a = math.pi * (.06 + .88 * k / 12); prism([(cx + math.cos(a + d) * r_, 1.35 + math.sin(a + d) * r_) for d, r_ in ((-.03, .1), (-.085, .72), (0, .82), (.085, .72), (.03, .1))], z + .03, z + .035 + k % 2 * .004, fg); ball(cx + math.cos(a) * .70, 1.35 + math.sin(a) * .70, z + .042, .045, gold, sz=.2, seg=10); ball(cx + math.cos(a) * .70, 1.35 + math.sin(a) * .70, z + .048, .026, bl, sz=.2, seg=10)
        ball(cx, 1.22, z + .05, .17, bl, sy=1.35, sz=.35, seg=14); tube([(cx, 1.35, z + .06), (cx - s * .05, 1.6, z + .07), (cx - s * .02, 1.78, z + .07)], .045, bl); ball(cx - s * .03, 1.82, z + .07, .062, bl, sz=.6, seg=10)
    area(0, 3.9, -15.6, (0, 2, z), 5, .3, 60, '#ffd9a0')
    ballreturn(1.35, 2.4, teak, gold, 2)
    for x in (-3.0, 3.0): bench(x, 6.3, 1.7, vel, teak)
    lathe(0, 0, 8.0, [(0, 0), (.45, 0), (.45, .06), (.1, .12), (.07, .6), (.5, .7), (.5, .74), (0, .74)], wh, 24); trophy_(0, .74, 8.0, 2.2, gold)
    prism([(-W - 1.6, 0), (W + 1.6, 0), (W + 1.6, 4.9), (-W - 1.6, 4.9)], 9.6, 9.8, pnt); quad(-2.0, .004, 5.4, 2.0, .004, 9.0, tm('rug', 'velvet', .8, .95)); [box(x, .003, 7.2, .06, .003, 3.6, gold) for x in (-1.9, 1.9)]; [box(0, .003, z_, 3.8, .003, .06, gold) for z_ in (5.5, 8.9)]
    screens([0], 2.95, -.6, gold, 1.2)
    sun((-1, -.62, -.28), 15, '#ffcf98', .012); sky('#8fb4dc', '#e6d9c4', '#ffe0b4', 1.5); return dict(env=(0, 1.5, 1.2), deck=(0, .5, -17.0))
def trophy_(x, y, z, s, m): lathe(x, y, z, [(.10 * s, 0), (.10 * s, .03 * s), (.03 * s, .06 * s), (.02 * s, .12 * s), (.07 * s, .18 * s), (.10 * s, .32 * s), (.095 * s, .32 * s), (.05 * s, .18 * s), (0, .17 * s)], m, 20)

# ======================================================================== the final: Roy Arena, Delhi
def arena():
    global LANE0; W = 9.5; xs = [-P, 0, P]; LANE0 = tm('LANE', 'lane-arena', (LW, 2.6), .16); ln = tm('lane2', 'lane-arena', (LW, 2.6), .16); blk = mat('blk', '#11141d', .35); dk = tm('dark', 'dark', 2.0, .8); gold = mat('gold', '#e2b04a', .25, .95); chrome = mat('chrome', '#aab0c4', .15, 1); blue = lamp('ledb', '#2f7bff', 9); am = lamp('ledg', '#ffb52e', 7); navy = tm('navy', 'navy', 1.0, .9)
    x0, x1 = lanes(xs, ln, tm('approach', 'lane-arena', (LW, 2.6), .2), blk, mat('gutter', '#20242f', .3), chrome, '#ffffff', 40, blue); shell(W, 11.5, -19.5, 7.2, dk, mat('ac', '#08090e', .9), navy); quad(-W, -.002, -17.4, x0, -.002, 5, dk); quad(x1, -.002, -17.4, W, -.002, 5, dk)
    for s in (-1, 1):   # stands
        for k in range(5):
            x = s * (4.6 + k * .95); h = .35 + k * .42; box(x, 0, -5.0, .95, h, 21, dk); box(x - s * .47, h - .05, -5.0, .03, .03, 21, blue if k % 2 == 0 else am)
        box(s * 4.05, 0, -5.0, .05, .95, 21, blk); box(s * 4.02, .95, -5.0, .05, .03, 21, gold)
        for z in range(-14, 6, 4): word('ROY ARENA' if (z // 4) % 2 else 'MIDNIGHT LEAGUE', s * 4.02, .55, z, .24, am, -s * math.pi / 2, .004)
        for z in (0, -5, -10, -15): area(s * 6.6, 6.2, z, (s * 6.6, 0, z), 3, 1.2, 60, '#5b7dff')
    # rig: a truss with lamps, and light on the lane
    def truss(z):
        for y in (5.6, 5.95):
            for d in (-.17, .17): cyl((-5.5, y, z + d), (5.5, y, z + d), .025, chrome, n=6)
        for i in range(22): x = -5.5 + i * .5; cyl((x, 5.6, z - .17), (x + .5, 5.95, z - .17), .012, chrome, n=5); cyl((x, 5.6, z + .17), (x + .5, 5.95, z + .17), .012, chrome, n=5)
        for i in range(8): x = -4.6 + i * 1.31; lathe(x, 5.18, z, [(.0, .02), (.13, .02), (.15, 0), (.13, .24), (.06, .34), (0, .35)], blk, 12); lathe(x, 5.185, z, [(0, 0), (.12, 0)], lamp('rig', '#fff2da', 30), 12)
    for z in (3.4, -2.2, -7.8, -13.4): truss(z); spot(0, 5.4, z, (0, 0, z - 1.6), 620, 62, '#ffeccd', .6); [spot(s * 4, 5.4, z, (s * .5, 0, z - 3), 240, 40, '#6f98ff', .7) for s in (-1, 1)]
    spot(0, 5.4, 5.0, (0, .8, 1.5), 480, 50, '#fff0da', .6)
    # a wall of light over the pins
    z = MZ; quad(-W, .72, z, W, 6.6, z, blk); quad(-W, 0, z, -x1 - .0, .72, z, blk); quad(x1, 0, z, W, .72, z, blk); box(0, .69, z + .02, 2 * x1, .05, .06, gold)
    quad(-4.6, 1.0, z + .03, 4.6, 5.0, z + .03, mat('WALL', '#ffffff', .4, emit=1.4)); 
    for x in (-4.66, 4.66): box(x, .95, z + .03, .08, 4.1, .06, am)
    for y in (.95, 5.0): box(0, y, z + .03, 9.4, .06, .06, am)
    area(0, 3, z + .2, (0, 1.2, -8), 8, 3.4, 170, '#6d8cff')
    for s in (-1, 1):
        for k in range(7): x = s * (5.4 + k * .62); box(x, 1.0, z + .03, .10, 2.2 + 1.5 * math.sin(k * 1.1 + 1) ** 2, .05, blue if k % 2 else am)
    for x in (-P / 2, P / 2): ballreturn(x, 2.4, blk, gold, int(x * 5))
    for x in (-2.4, 2.4): bench(x, 6.4, 1.8, mat('vinyl', '#152a63', .3, coat=.4), blk)
    lathe(0, 0, 8.6, [(0, 0), (.5, 0), (.5, .5), (.42, .5), (.42, 1.0), (0, 1.0)], blk, 24); trophy_(0, 1.0, 8.6, 2.4, gold); pin(0, 1.42, 8.6, 1.6, gold); spot(0, 6, 7.4, (0, 1.2, 8.6), 300, 24, '#ffdf9a')
    screens([0], 3.4, -.6, blk, 1.4); sky('#05060c', '#05060c', '#05060c', .4); return dict(env=(0, 1.5, 1.2), deck=(0, .5, -17.0))

# ======================================================================== join, unwrap, bake, write
def uv_box(o):
    """UV0: world-size box projection, scaled per material; planks run along their own axis"""
    me = o.data; uv = me.uv_layers.new(name='UV0'); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); out = np.zeros((len(me.loops), 2), np.float32)
    ls = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', ls); c = co[ls]; X, Y, Z_ = c[:, 0], c[:, 2], -c[:, 1]
    for p in me.polygons:
        n = p.normal; m = me.materials[p.material_index]; su, sv = m.get('ts', (1, 1)); r = range(p.loop_start, p.loop_start + p.loop_total); r = np.array(r); ax = max(range(3), key=lambda i: abs(n[i]))
        if ax == 2: u, v = X[r], -Z_[r]
        elif ax == 0: u, v = Z_[r], Y[r]
        else: u, v = X[r], Y[r]
        if 'lane' in m.name.lower(): u = u + .52705
        out[r, 0] = u / su; out[r, 1] = v / sv
    uv.data.foreach_set('uv', out.ravel())
def joined(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); objs = list(bpy.context.selected_objects); bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.make_single_user(object=True, obdata=True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join()
    else: bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o = bpy.context.view_layer.objects.active; o.name = name
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    return o
def face_room(objs):
    """single sheets (walls, floors, posters) are lit on one side only when baked: turn them to the player"""
    import bmesh
    eye = V(0, 1.6, 1.0)
    for o in objs:
        if o.type != 'MESH': continue
        me = o.data; up = o.name.startswith('gut')
        if len(me.polygons) != 1 and not up:
            if me.users == 1 or not me.get('ok'): b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); me['ok'] = 1
            continue
        R3 = o.matrix_world.to_3x3()
        if up: bad = sum((R3 @ p.normal).z for p in me.polygons) < 0
        else: p = me.polygons[0]; bad = (R3 @ p.normal).dot(eye - o.matrix_world @ p.center) < 0
        if bad: me.flip_normals()
def cut(o, zs, xs):
    """long strips waste the light picture: cut them into pieces that pack well"""
    import bmesh
    b = bmesh.new(); b.from_mesh(o.data)
    for ax, vals in ((2, zs), (0, xs)):
        for v in vals:
            no = Vector((0, 1, 0)) if ax == 2 else Vector((1, 0, 0)); co = Vector((0, -v, 0)) if ax == 2 else Vector((v, 0, 0))
            big = [f for f in b.faces if max((l.vert.co - co).dot(no) for l in f.loops) > .6 and min((l.vert.co - co).dot(no) for l in f.loops) < -.6]
            g = set(big) | {e for f in big for e in f.edges} | {w for f in big for w in f.verts}
            if big: r = bmesh.ops.bisect_plane(b, geom=list(g), plane_co=co, plane_no=no, dist=1e-5); bmesh.ops.split_edges(b, edges=[e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    b.to_mesh(o.data); b.free(); o.data.update()
def unwrap(o, margin, big):
    lm = o.data.uv_layers.new(name='LM'); o.data.uv_layers.active = lm; bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=margin, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
def bake_lm(o, size, spp, path):
    q = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['LM'].data.foreach_get('uv', q); print('uv', o.name, q.reshape(-1, 2).min(0), q.reshape(-1, 2).max(0), [l.name for l in o.data.uv_layers], o.hide_render, o.visible_get())
    s = bpy.context.scene; im = bpy.data.images.new(o.name + '_lm', size, size, float_buffer=True, alpha=False); s.cycles.samples = spp; s.render.bake.use_pass_direct = s.render.bake.use_pass_indirect = True; s.render.bake.use_pass_color = False; s.render.bake.margin = 6
    for m in o.data.materials:
        nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.name = 'BAKE'; uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'LM'; nt.links.new(uv.outputs[0], t.inputs[0]); 
        for n in nt.nodes: n.select = False
        t.select = True; nt.nodes.active = t
    o.data.uv_layers.active = o.data.uv_layers['LM']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; print('bake', o.name, len(o.data.polygons), '%.0fs' % (time.time() - L.T0), flush=True); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True)
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[::-1, :, :3]; np.save(path + '.npy', a)
    for m in o.data.materials: nt = m.node_tree; [nt.nodes.remove(n) for n in [n for n in nt.nodes if n.name.startswith('BAKE') or (n.type == 'UVMAP' and n.uv_map == 'LM')]]
    return a
def denoise(a):
    """Intel's open denoiser (pip install pyoidn) made for light maps; the empty space between islands is filled first"""
    import pyoidn as D
    a = np.ascontiguousarray(a, np.float32); m = (a.max(2) > 0)
    for k in range(8):
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            q = np.roll(a, d, ax); f = ~m & np.roll(m, d, ax); a[f] = q[f]; m |= f
    out = np.zeros_like(a)
    with D.Device() as dev:
        dev.commit()
        with D.Filter(dev, D.OIDN_FILTER_TYPE_RT_LIGHTMAP) as f: f.set_image('color', a, D.OIDN_FORMAT_FLOAT3, a.shape[1], a.shape[0]); f.set_image('output', out, D.OIDN_FORMAT_FLOAT3, a.shape[1], a.shape[0]); f.commit(); f.execute(); e = dev.get_error(); print('denoise', e)
    return np.maximum(out, 0)
def finish(info):
    s = bpy.context.scene; bpy.context.view_layer.update(); name = A.place; setup(A.spp, clamp=8); s.cycles.max_bounces = 6; s.view_settings.look = 'AgX - Base Contrast' if False else s.view_settings.look
    if A.look:
        o = joined('all', [o for o in s.collection.objects if o.type in ('MESH', 'FONT', 'CURVE')]); uv_box(o); s.cycles.use_adaptive_sampling = True
        s.render.image_settings.file_format = 'PNG'; s.cycles.samples = 12
        for i, (eye, to, fov) in enumerate((((0, 2.4, 6.6), (0, .7, -8), 52), ((-.6, .95, -13.6), (0, .8, -18), 62), ((.5, 1.5, -2.6), (0, 1.35, 5), 70))):
            c = cam(); c.location = V(*eye); c.rotation_euler = (V(*to) - V(*eye)).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = math.radians(fov); s.render.resolution_x = 800; s.render.resolution_y = 450; s.render.filepath = f'/tmp/look/{name}{i}.png'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_depth = '8'; bpy.ops.render.render(write_still=True)
        return
    os.makedirs(A.out, exist_ok=True)
    # what the metal, the ball and the pins mirror
    for tag, at in (('env', info['env']), ('deck', info['deck'])):
        if A.only and 'env' not in A.only: break
        c = cam(); c.data.type = 'PANO'; c.data.panorama_type = 'EQUIRECTANGULAR'; c.location = V(*at); c.rotation_euler = Euler((math.pi / 2, 0, 0)); s.cycles.samples = 64; render(f'/tmp/{name}_{tag}.exr', 512, 256); save(np.clip(pixels(f'/tmp/{name}_{tag}.exr'), 0, 40), f'{A.out}/../img/{name}-{tag}.hdr', 'HDR')
    s.render.use_persistent_data = False
    ms = [o for o in s.collection.objects if o.type in ('MESH', 'FONT', 'CURVE')]; face_room(ms)
    def near(o): 
        b = [o.matrix_world @ Vector(c) for c in o.bound_box]; x = [q.x for q in b]; z = [-q.y for q in b]; return max(map(abs, x)) < 1.95 and max(z) < 5.1
    bpy.context.view_layer.update(); g1 = [o for o in ms if near(o)]; g2 = [o for o in ms if o not in g1]; objs = [joined('near', g1), joined('room', g2)]; mx = {}
    for o in objs:
        cut(o, [-2.5, -5, -7.5, -10, -12.5, -15, -17.5, 2.5], [-3, 3] if o.name == 'room' else []); uv_box(o); unwrap(o, .0012 if o.name == 'near' else .0010, 0); a = denoise(bake_lm(o, A.size, A.spp, f'/tmp/{name}_{o.name}')); m = float(np.percentile(a, 99.7)); m = min(m, 12); mx[o.name] = m
        Image.fromarray((np.clip(a / m, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(f'{A.out}/../img/{name}-{o.name}.webp', quality=88, method=6)
    for l in list(s.collection.objects):
        if l not in objs: bpy.data.objects.remove(l)
    for o in objs: o['lm'] = mx[o.name]; o.data.uv_layers.active = o.data.uv_layers['UV0']; o.data.uv_layers['UV0'].active_render = True; print(o.name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'light', mx[o.name])
    # textures are shared files next to the model, not copied into every place
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree
        for n in [n for n in nt.nodes if n.type == 'TEX_IMAGE']: m['tex'] = os.path.basename(n.image.filepath).split('.')[0]; nt.nodes.remove(n)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.ops.export_scene.gltf(filepath=f'{A.out}/place-{name}.glb', use_selection=True, export_format='GLB', export_extras=True, export_yup=True, export_animations=False, export_attributes=False); print('done', name, os.path.getsize(f'{A.out}/place-{name}.glb') // 1024, 'KB', '%.0fs' % (time.time() - L.T0))
reset(); os.makedirs('/tmp/look', exist_ok=True); finish(globals()[A.place]())
