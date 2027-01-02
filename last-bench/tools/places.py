"""The four rooms of Last Bench, modelled in code and path-traced with Blender's Cycles (pip install bpy).
Axes: x right, y up, z towards the player, metres. The desk top is y = 0 and its middle is the origin.
For each room: <place>.webp (what is behind the desk, seen from the player's eye), <place>-e.webp (all around, for reflections),
<place>-d.webp (the desk top with the room's light on it), and props.glb (things standing on the desk).
  python places.py class|canteen|library|office|props --fonts DIR --tmp DIR --out ../img [--w 3584] [--spp 64]"""
import sys, os, argparse, math, random; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE + '/../../smash-adda/tools']
ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--fonts', required=True); ap.add_argument('--tmp', default='/tmp/lb'); ap.add_argument('--out', default='../img'); ap.add_argument('--w', type=int, default=2304); ap.add_argument('--spp', type=int, default=64); ap.add_argument('--only', default='bde'); A = ap.parse_args(); sys.argv = sys.argv[:1]
from scene_lib import *
import scene_lib as L, desks
from PIL import Image, ImageDraw, ImageFont
os.makedirs(A.tmp, exist_ok=True); F = -.74; EYE = (0, .50, .74); DW, DD, DZ = 1.5, .85, -.02; LON, LAT = 105, (-62, 62); rnd = random.Random(5); fnt = lambda n: f'{A.fonts}/{n}.ttf'

def pic(name, im, rough=.8, emit=0, bump=None):
    if name in MATS: return MATS[name]
    m = mat(name, '#ffffff', rough); nt = m.node_tree; b = nt.nodes['Principled BSDF']; f = f'{A.tmp}/p_{name}.png'
    if isinstance(im, str): f = im
    else: im.save(f)
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if emit: nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    if bump: h = nt.nodes.new('ShaderNodeTexImage'); h.image = bpy.data.images.load(bump); h.image.colorspace_settings.name = 'Non-Color'; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .55; bp.inputs['Distance'].default_value = .0016; nt.links.new(h.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
def pane(p0, p1, p3, m):
    """a picture on a parallelogram: p0 = top left, p1 = top right, p3 = bottom left"""
    p2 = tuple(p1[i] + p3[i] - p0[i] for i in range(3)); o = mesh('pane', [p0, p1, p2, p3], [(3, 2, 1, 0)], m); uv = o.data.uv_layers.new(); W = {0: (0, 1), 1: (1, 1), 2: (1, 0), 3: (0, 0)}
    for li, l in enumerate(o.data.loops): uv.data[li].uv = W[l.vertex_index]
    return o
def board(w, h, bg, items):
    """items: (text, x, y, size, colour, font) in pixels"""
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    for t, x, y, s, c, f in items: d.text((x, y), t, font=ImageFont.truetype(fnt(f), s), fill=c)
    return im, d
def wall(x0, z0, x1, z1, m, y0=F, y1=2.3, holes=()):
    """a wall along x or z with rectangular openings (a, b, low, high) measured along it"""
    ln = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / ln, (z1 - z0) / ln; ry = -math.atan2(uz, ux)
    def seg(a, b, lo, hi):
        if b - a > .001 and hi - lo > .001: c = (a + b) / 2; box(x0 + ux * c, lo, z0 + uz * c, b - a, hi - lo, .16, m, ry=ry, bevel=0)
    a = 0
    for h in sorted(holes): seg(a, h[0], y0, y1); seg(h[0], h[1], y0, h[2]); seg(h[0], h[1], h[3], y1); a = h[1]
    seg(a, ln, y0, y1)
def chalk(im, n=90): # dusty smears on a blackboard
    import numpy as np; from PIL import ImageFilter; a = np.asarray(im, float); g = desks.noise(im.width, im.height, 7, 3, 4, 2)[..., None]; return Image.fromarray(np.clip(a + np.clip(g - .42, 0, 1) * n, 0, 255).astype(np.uint8))
def bench(x, z, top='#8f6038', ry=0, leg=True):
    w = mat('bw' + top, top, .5, col2='#7b4f2c', kind='wave', nscale=2.2, stretch=(.4, 5, 5), coat=.25); i = mat('iron', '#39424a', .5, .7)
    def f(): box(0, F + .68, 0, 1.3, .035, .42, w); box(0, F + .56, 0, 1.24, .02, .36, w); box(0, F + .42, .48, 1.3, .035, .28, w); box(0, F + .62, .64, 1.3, .22, .03, w); [(cyl((s * .58, F, -.16), (s * .58, F + .68, -.16), .018, i), cyl((s * .58, F, .58), (s * .58, F + .84, .62), .018, i), cyl((s * .58, F + .06, -.16), (s * .58, F + .06, .58), .014, i)) for s in (-1, 1)]
    g = group(f); copy(g, x, 0, z, ry); [bpy.data.objects.remove(o) for o in g]
def books(x, y, z, n, h=.23, ry=0, lay=False, wid=None):
    """a row of books along x; returns its length"""
    cols = ['#7d2b26', '#25435f', '#3c5a37', '#b98b3c', '#5a3a5e', '#d8cbb0', '#1f4a4a', '#8c4a22', '#31303a', '#a33b3b', '#2f6b8c', '#c9b27a']; t = 0
    while (t < wid if wid else n > 0):
        n -= 1; w = rnd.uniform(.018, .05); hh = h * rnd.uniform(.78, 1); c = rnd.choice(cols); m = mat('bk' + c, c, .65); g = mat('gilt', '#c9a14a', .35, .9); cx = x + math.cos(ry) * (t + w / 2); cz = z - math.sin(ry) * (t + w / 2)
        if lay: box(x, y + t, z, .15, w, .21, m, ry=ry + rnd.uniform(-.2, .2), bevel=.002)
        else:
            lean = rnd.uniform(.08, .2) if rnd.random() < .06 else 0; box(cx, y, cz, w, hh, .16, m, ry=ry, rz=lean, bevel=.002)
            if rnd.random() < .6: box(cx + math.sin(ry) * .0805, y + hh * .74, cz + math.cos(ry) * .0805, w * .92, .006, .002, g, ry=ry, bevel=0)
        t += w + .001
    return t
def tree(x, z, y, s=1, c='#3f7a2c', c2='#7fae3e'):
    b = mat('bark', '#4a3526', .95, bump=.8, bscale=12); lf = mat('leaf' + c, c, .6, col2=c2, nscale=3, lo=.3, hi=.7); lf.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .12; cyl((x, y, z), (x + .1 * s, y + 1.9 * s, z), .20 * s, b, .12 * s)
    for k in range(7): a = k * 2.4; cyl((x + .08 * s, y + 1.4 * s, z), (x + math.cos(a) * 1.1 * s, y + (2.3 + .3 * math.sin(k)) * s, z + math.sin(a) * 1.1 * s), .07 * s, b, .03 * s)
    vs, fs = [], []; r = random.Random(int(x * 10 + z))
    for k in range(5200):
        a, e, d = r.random() * 6.283, math.asin(r.uniform(-.5, 1)), r.random() ** .4; q = 1.5 * (1 + .22 * math.sin(a * 5) * math.cos(e * 4)); p = (x + math.cos(a) * math.cos(e) * q * d * s, y + (2.5 + math.sin(e) * q * .75 * d) * s, z + math.sin(a) * math.cos(e) * q * d * s); u = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); w = u.orthogonal().normalized(); l = .10 * s; n = len(vs); vs += [tuple(Vector(p) + u * l), tuple(Vector(p) + w * l * .5), tuple(Vector(p) - u * l), tuple(Vector(p) - w * l * .5)]; fs.append((n, n + 1, n + 2, n + 3))
    mesh('leaves', vs, fs, lf)
def window(x, z0, z1, y0, y1, frame, bars=True, n=6):
    """frame and bars in a wall that runs along z at x"""
    zc, d = (z0 + z1) / 2, z1 - z0
    for yy in (y0, y1 - .05): box(x, yy, zc, .20, .05, d, frame)
    for zz in (z0 + .025, z1 - .025, zc): box(x, y0, zz, .20 if zz != zc else .08, y1 - y0, .05, frame)
    if bars: [cyl((x, y0, z0 + d * k / n), (x, y1, z0 + d * k / n), .008, mat('bar', '#46505a', .5, .6), n=8) for k in range(1, n)]; box(x, (y0 + y1) / 2, zc, .03, .03, d, mat('bar', '#46505a', .5, .6))
def fan(x, z, y=2.02):
    w = mat('fanw', '#e9e4d6', .4); cyl((x, 2.3, z), (x, y, z), .015, w); lathe(x, y - .08, z, [(0, 0), (.09, .01), (.11, .05), (.08, .10), (0, .11)], w)
    for k in range(3): a = k * 2.094 + .4; box(x + math.cos(a) * .36, y - .045, z + math.sin(a) * .36, .5, .008, .12, w, ry=-a, rx=.14)
def tube_light(x, z, ry=0, e=7): box(x, 2.14, z, 1.2, .03, .035, mat('tube', '#f2f7ff', .5, emit=e), ry=ry); box(x, 2.175, z, 1.24, .04, .07, mat('tubeh', '#e9e9e4', .5), ry=ry)
def clock(x, y, z, r=.17):
    im, d = board(512, 512, '#f6f1e4', []); [d.line((256 + math.sin(a) * 205, 256 - math.cos(a) * 205, 256 + math.sin(a) * 232, 256 - math.cos(a) * 232), fill='#222', width=10) for a in [k * math.pi / 6 for k in range(12)]]; d.line((256, 256, 256 - 95, 256 - 92), fill='#1a1a1a', width=16); d.line((256, 256, 256 - 172, 256 + 60), fill='#1a1a1a', width=10); d.line((256, 256, 300, 90), fill='#b02020', width=5); pane((x - r * .72, y + r * .72, z + .025), (x + r * .72, y + r * .72, z + .025), (x - r * .72, y - r * .72, z + .025), pic('clk', im)); cyl((x, y, z), (x, y, z + .02), r, mat('clkf', '#f6f1e4', .5), n=48); wire([(x + math.cos(k / 48 * 6.283) * r, y + math.sin(k / 48 * 6.283) * r, z + .02) for k in range(49)], .016, mat('clkr', '#7a2a20', .4))
def frame_pic(x, y, z, w, h, m, col='#5a3a1a', rw=.022): pane((x - w / 2, y + h / 2, z + .012), (x + w / 2, y + h / 2, z + .012), (x - w / 2, y - h / 2, z + .012), m); c = mat('fr' + col, col, .4, coat=.4); [box(x, y + s * h / 2 - rw / 2, z + .01, w + rw * 2, rw, .03, c) for s in (-1, 1)]; [box(x + s * (w / 2 + rw / 2), y - h / 2, z + .01, rw, h, .03, c) for s in (-1, 1)]

# ---------------------------------------------------------------- the rooms
def classroom():
    lo, hi = mat('wlo', '#5f9ea0', .7, col2='#558f92', nscale=3), mat('whi', '#efe3c4', .85, col2='#e2d2ac', nscale=2, bump=.1, bscale=8); fl = mat('floor', '#8d8172', .55, col2='#756a5d', kind='noise', nscale=5, coat=.2)
    quad(-1.5, F, -7.2, 5, F, 2.2, fl); quad(-1.5, 2.3, -7.2, 5, 2.3, 2.2, mat('ceil', '#f2ecdd', .9)); W = ((.5, 2.1, .18, 1.75), (2.7, 4.3, .18, 1.75), (4.9, 6.5, .18, 1.75), (7.1, 8.7, .18, 1.75))
    for a, b, lo_, hi_ in W:
        wall(-1.42, -7.2, -1.42, 2.2, hi, .30, 2.3, W); break
    wall(-1.42, -7.2, -1.42, 2.2, lo, F, .30, [(a, b, .18, .31) for a, b, _, _ in W]); wd = mat('wfr', '#4f7a5a', .5)
    for a, b, l0, h0 in W:
        window(-1.42, -7.2 + a, -7.2 + b, l0, h0, wd); [box(-1.62 - .24, l0, zz, .5, h0 - l0, .03, wd, ry=.35 * s) for zz, s in ((-7.2 + a - .05, 1), (-7.2 + b + .05, -1))]
    for x0, z0, x1, z1 in ((-1.5, -7.2, 5, -7.2), (5, -7.2, 5, 2.2), (-1.5, 2.2, 5, 2.2)): wall(x0, z0, x1, z1, hi, .30, 2.3, ((1.0, 1.9, .30, 1.4),) if x0 == 5 and z1 > 0 else ()); wall(x0, z0, x1, z1, lo, F, .30)
    # blackboard
    im, d = board(2048, 900, '#22382e', [('MATHS', 120, 60, 190, '#f2f0e2', 'PatrickHand-Regular'), ('(instead of games period)', 760, 130, 92, '#f0d98a', 'PatrickHand-Regular'), ('x² + 5x + 6 = 0', 150, 330, 130, '#e9ece0', 'PatrickHand-Regular'), ('(x + 2)(x + 3) = 0', 150, 480, 130, '#e9ece0', 'PatrickHand-Regular'), ('Talking:', 1480, 330, 90, '#f3b3a6', 'PatrickHand-Regular'), ('1. Lattu', 1500, 430, 90, '#f2f0e2', 'PatrickHand-Regular'), ('2. Lattu', 1500, 530, 90, '#f2f0e2', 'PatrickHand-Regular'), ('3. Jugnu', 1500, 630, 90, '#f2f0e2', 'PatrickHand-Regular'), ('Strength 42   Present 41', 150, 740, 80, '#cfd8cc', 'PatrickHand-Regular')]); d.line((120, 275, 640, 262), fill='#f2f0e2', width=7); d.ellipse((900, 400, 1260, 720), outline='#dfe6da', width=6); d.polygon([(1080, 400), (930, 655), (1240, 640)], outline='#f0d98a', width=6)
    pane((.0, 1.72, -7.05), (3.6, 1.72, -7.05), (.0, .25, -7.05), pic('bb', chalk(im), .75)); fr = mat('bbf', '#7a4b28', .5); [box(1.8, y, -7.06, 3.72, .06, .05, fr) for y in (1.72, .19)]; [box(x, .19, -7.06, .06, 1.58, .05, fr) for x in (-.03, 3.63)]; clock(4.3, 1.55, -7.1)
    box(3.2, F, -5.9, 1.3, .76, .6, mat('tdesk', '#7a4b28', .45, col2='#5b3318', kind='wave', nscale=2, stretch=(.4, 4, 4), coat=.3)); books(2.9, F + .76, -5.9, 5, lay=True); ball(3.55, F + .76 + .15, -5.9, .13, mat('globe', '#3b78a8', .35, col2='#7fa35a', nscale=6, lo=.5, hi=.52, coat=.5))
    im, d = board(700, 900, '#f4ecd2', [('SOLAR SYSTEM', 60, 40, 84, '#22345c', 'Mukta-ExtraBold')]); d.rectangle((40, 170, 660, 860), fill='#172348'); [d.ellipse((350 - r, 820 - r * 1.1, 350 + r, 820 + r * 1.1), outline='#6f82b8', width=3) for r in range(110, 640, 90)]; d.ellipse((280, 750, 420, 890), fill='#ffc93c'); [d.ellipse((350 + math.cos(a) * r - q, 820 - math.sin(a) * r * 1.1 - q, 350 + math.cos(a) * r + q, 820 - math.sin(a) * r * 1.1 + q), fill=c) for a, r, q, c in ((1, 110, 14, '#c9b9a0'), (2.1, 200, 20, '#e7b36a'), (.9, 290, 22, '#5fa8e0'), (1.7, 380, 18, '#d8603a'), (1.15, 470, 42, '#d9a878'), (1.9, 560, 36, '#e6cf94'))]; pane((-1.25, 1.5, -7.08), (-.45, 1.5, -7.08), (-1.25, .47, -7.08), pic('solar', im))
    im, d = board(700, 900, '#fbf7e9', [('HUMAN HAND', 90, 30, 84, '#8c2a22', 'Mukta-ExtraBold'), ('27 bones, 0 excuses', 120, 800, 60, '#333333', 'PatrickHand-Regular')]); [d.line((350 + k * 46, 640, 350 + k * 74, 250 - (2 - abs(k - .2)) * 42), fill='#d9c7a2', width=42) for k in (-2, -1, 0, 1)]; d.line((420, 690, 590, 470), fill='#d9c7a2', width=46); d.ellipse((230, 560, 470, 800), fill='#d9c7a2'); pane((4.9, 1.5, -4.6), (4.9, 1.5, -3.8), (4.9, .47, -4.6), pic('handch', im))
    [bench(x, z) for z in (-5.0, -3.85, -2.7) for x in (.1, 1.75, 3.4)]; bench(1.75, -1.35); bench(3.4, -1.35); bench(1.75, -.1); bench(3.4, -.1)
    for x, z, c in ((.45, -2.66, '#b3242f'), (1.5, -3.85, '#2456b0'), (3.6, -2.7, '#d99a14'), (2.05, -1.35, '#1f7a4d')): box(x, F + .44, z + .42, .30, .38, .16, mat('bag' + c, c, .8, bump=.2), bevel=.05); [wire(sag((x - .09 * s, F + .78, z + .50), (x - .09 * s, F + .5, z + .52), -.02), .012, mat('strap', '#22242a', .8)) for s in (-1, 1)]
    for x, z in ((.3, -3.9), (2.1, -2.75), (3.2, -3.9), (1.4, -1.35)): books(x, F + .715, z, 3, lay=True)
    fan(1.7, -1.9); fan(1.7, -4.9); tube_light(3, -3.4, 0, 3)
    # outside: the playground nobody may use
    quad(-40, F - .3, -40, -1.5, F - .3, 20, mat('ground', '#b98a55', .95, col2='#9a7a42', nscale=1.2)); tree(-5.2, -3.6, F - .3, 1.15); tree(-9.5, -9.5, F - .3, 1.5); tree(-8, .6, F - .3, 1.2); g = mat('gp', '#f3f3ee', .5); [cyl((-11, F - .3, z), (-11, F + 1.5, z), .05, g) for z in (-5.5, -2.5)]; cyl((-11, F + 1.5, -5.5), (-11, F + 1.5, -2.5), .05, g); wall(-18, -30, -18, 20, mat('bwall', '#d9a86a', .9), F - .3, 1.3)
    sky('#3f86d8', '#8fc0ee', '#e6eef2', 1.5); sun((.86, -.62, -.42), 11, '#ffe2b0', .012); area(1.2, 2.2, -.3, (.3, 0, -.5), 2.6, 1.6, 34, '#fff1dc'); area(2.2, 2.2, -4, (2.2, 0, -4), 3.5, 3, 60, '#fff1dc'); [area(-1.28, .97, -7.2 + (a + b) / 2, (2, -.4, -7.2 + (a + b) / 2), 1.5, 1.5, 44, '#dbe8ff') for a, b, _, _ in W]
def canteen():
    tile = mat('tile', '#e9efe6', .25, col2='#dfe8dd', kind='brick', nscale=3.2, coat=.4); up = mat('cup', '#e8a23a', .8, col2='#dd9430', nscale=2); fl = mat('cfl', '#9a5d41', .4, col2='#7f4a33', kind='brick', nscale=2, coat=.25)
    quad(-6, F, -5.6, 4, F, 2.4, fl); quad(-6, 2.3, -5.6, 4, 2.3, 2.4, mat('cceil', '#dfeae6', .9)); wall(-6, -5.6, 4, -5.6, tile, F, .55, ((5.2, 9.2, .2, .56),)); wall(-6, -5.6, 4, -5.6, up, .55, 2.3, ((5.2, 9.2, .55, 1.5),)); wall(4, -5.6, 4, 2.4, tile, F, .55); wall(4, -5.6, 4, 2.4, up, .55, 2.3); wall(-6, 2.4, 4, 2.4, up)
    # serving hatch with the kitchen behind it
    kw = mat('kit', '#c9dcd6', .5); quad(-2, F, -8.4, 4.5, 2.3, -8.4, kw); quad(-2, F, -8.4, -2, 2.3, -5.6, kw); quad(-2, 2.3, -8.4, 4.5, 2.3, -5.6, kw); quad(-2, F, -8.4, 4.5, F, -5.6, fl); st = mat('steel', '#c9ced2', .22, 1); box(1.2, .14, -5.45, 4.1, .05, .7, st); box(1.2, F, -5.4, 4.0, .88, .5, mat('ctr', '#1f7f78', .5))
    for k, (c, r, h) in enumerate((('#c98a2e', .11, .28), ('#a4372a', .11, .26), ('#d9c07a', .11, .28), ('#6a3d1e', .11, .25), ('#e0a53a', .11, .28))): x = -.55 + k * .30; cyl((x, .19, -5.35), (x, .19 + h * .8, -5.35), r * .92, mat('sw' + c, c, .7, col2='#f3e3b0', nscale=40)); cyl((x, .19, -5.35), (x, .19 + h, -5.35), r, mat('glass', '#f4fbff', .03, trans=1)); cyl((x, .19 + h, -5.35), (x, .22 + h, -5.35), r * .8, mat('lid', '#c8322b', .4))
    def kettle(x, y, z, s=1, c='#c9ced2'): m = mat('ket' + c, c, .2, 1); lathe(x, y, z, [(0, 0), (.13 * s, 0), (.15 * s, .05 * s), (.14 * s, .13 * s), (.08 * s, .19 * s), (.03 * s, .21 * s), (.025 * s, .24 * s), (0, .25 * s)], m); cyl((x + .12 * s, y + .08 * s, z), (x + .25 * s, y + .20 * s, z), .025 * s, m, .014 * s); wire([(x + math.cos(t) * .12 * s, y + (.15 + math.sin(t) * .17) * s, z) for t in [k / 12 * math.pi for k in range(13)]], .009 * s, mat('blk', '#1c1c1e', .6))
    kettle(1.35, .19, -5.4, 1.3); kettle(.9, .30, -7.6, 1.5); box(.9, F, -7.7, 1.6, 1.0, .7, st); [cyl((x, .30, -7.75), (x, .52, -7.75), .18, mat('pot', '#b9bec2', .3, 1)) for x in (.35, 1.5)]; [box(1.3, y, -8.25, 3.4, .03, .26, mat('shelf', '#8c5a33', .6)) for y in (1.0, 1.4)]; [cyl((x, 1.03, -8.2), (x, 1.2, -8.2), .07, st) for x in [k * .18 - .2 for k in range(17)]]; [box(x, 1.43, -8.2, .13, .2, .13, mat('tin' + c, c, .4)) for x, c in [(k * .2 - .1, rnd.choice(('#c8322b', '#1f7f78', '#e8a23a', '#2456b0'))) for k in range(15)]]
    lathe(2.3, .19, -5.38, [(0, 0), (.20, .0), (.26, .025), (.27, .035)], st); [mesh('sam', [(x - .05, .215, z + .03), (x + .05, .215, z + .03), (x, .215, z - .05), (x, .30, z)], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], mat('sam', '#c8802e', .6, col2='#a8601e', nscale=18, bump=.3)) for x, z in [(2.3 + math.cos(a) * r, -5.38 + math.sin(a) * r) for r, n in ((.0, 1), (.10, 5), (.18, 9)) for a in [k / n * 6.283 for k in range(n)]]]
    im, d = board(1400, 700, '#1d2a2a', [('KAKI’S CANTEEN', 130, 30, 150, '#ffd35a', 'YatraOne-Regular'), ('Chai  10', 120, 250, 104, '#f5f2e6', 'PatrickHand-Regular'), ('Samosa  15', 120, 370, 104, '#f5f2e6', 'PatrickHand-Regular'), ('Vada pav  20', 120, 490, 104, '#f5f2e6', 'PatrickHand-Regular'), ('Credit  0', 760, 250, 104, '#f2a08f', 'PatrickHand-Regular'), ('Advice  free', 760, 370, 104, '#f5f2e6', 'PatrickHand-Regular'), ('Don’t ask Sethi', 760, 490, 104, '#9ad4c4', 'PatrickHand-Regular')]); pane((.15, 2.12, -5.50), (2.3, 2.12, -5.50), (.15, 1.58, -5.50), pic('menu', im.resize((1400, 700)))); [box(1.22, y, -5.5, 2.2, .03, .04, mat('mf', '#8c5a33', .5)) for y in (1.56, 2.12)]
    im, d = board(600, 800, '#fff6df', [('INTER HOUSE', 60, 30, 80, '#a3212a', 'Mukta-ExtraBold'), ('CRICKET', 100, 120, 120, '#a3212a', 'Mukta-ExtraBold')]); d.ellipse((180, 330, 420, 570), fill='#b8262b'); d.arc((200, 300, 340, 600), -70, 70, fill='#ffffff', width=8); d.line((30, 300, 570, 760), fill='#333333', width=26); d.text((60, 630), 'CANCELLED', font=ImageFont.truetype(fnt('Mukta-ExtraBold'), 92), fill='#333333'); pane((2.75, 1.45, -5.5), (3.45, 1.45, -5.5), (2.75, .55, -5.5), pic('canc', im))
    tb = mat('ttop', '#c8352c', .35, coat=.4); ir = mat('tleg', '#2d3a40', .5, .6)
    def table():
        box(0, F + .71, 0, 1.2, .03, .7, tb); [cyl((a * .52, F, b * .28), (a * .52, F + .71, b * .28), .016, ir) for a in (-1, 1) for b in (-1, 1)]; 
        for a, b in ((-.3, .6), (.3, .6), (-.3, -.6), (.3, -.6)): cyl((a, F + .44, b), (a, F + .47, b), .15, mat('stool', '#2a8c84', .4)); [cyl((a + math.cos(t) * .11, F, b + math.sin(t) * .11), (a + math.cos(t) * .09, F + .44, b + math.sin(t) * .09), .010, ir) for t in (.8, 2.4, 3.9, 5.5)]
        cyl((.2, F + .74, .05), (.2, F + .84, .05), .032, mat('glass', '#f4fbff', .03, trans=1)); cyl((.2, F + .745, .05), (.2, F + .81, .05), .029, mat('chai', '#b9773c', .2)); lathe(-.2, F + .74, -.05, [(0, 0), (.09, 0), (.12, .015)], mat('steel', '#c9ced2', .22, 1))
    g = group(table); [copy(g, x, 0, z, r) for x, z, r in ((-1.2, -3.3, .1), (1.3, -3.2, -.08), (-3.2, -2.1, .2), (2.5, -1.3, 0), (-3.4, -4.1, -.1))]; [bpy.data.objects.remove(o) for o in g]
    [(cyl((x, 2.3, z), (x, 1.75, z), .006, mat('blk', '#1c1c1e', .6)), lathe(x, 1.58, z, [(.20, 0), (.12, .09), (.03, .16)], mat('shade', '#1f7f78', .35, .3)), ball(x, 1.60, z, .045, mat('blb', '#ffd9a0', .4, emit=40)), point(x, 1.5, z, 14, '#ffc98a', .08)) for x, z in ((-1.2, -3.2), (1.3, -3.2), (-.0, -5.2), (2.4, -5.2))]; fan(-3.2, -2.2); area(1.2, 2.2, -7.0, (1.2, 0, -7), 2.5, 1.2, 60, '#fff0d8')
    # open side with arches onto the yard
    ar = mat('arch', '#f0d9a6', .85); [box(-6, F, z, .4, 3.1, .4, ar) for z in (-5.6, -3.6, -1.6, .4, 2.4)]; box(-6, 1.75, -1.6, .42, .6, 8.4, ar); box(-6, F, -1.6, .2, .5, 8, ar); quad(-45, F - .1, -40, -6, F - .1, 30, mat('yard', '#c79a62', .95, col2='#a98350', nscale=1)); tree(-10, -4.2, F - .1, 1.7); tree(-13, 1.5, F - .1, 1.6); tree(-17, -9, F - .1, 2); wall(-24, -30, -24, 30, mat('sch', '#e9cf9a', .9), F, 4, [(k * 3 + 1, k * 3 + 2.4, .5, 2) for k in range(18)]); quad(-25, F, -30, -25, 4, 30, mat('dark', '#3a4a52', .5))
    sky('#4a90dc', '#a5cdf0', '#f0efe6', 1.3); sun((.80, -.50, .32), 7, '#ffdfa8', .012); [area(-5.7, .7, z, (0, -.3, z), 1.8, 2, 70, '#dfeaff') for z in (-4.6, -2.6, -.6, 1.4)]; area(.5, 2.2, .9, (0, 0, -.3), 1.6, 1.0, 16, '#ffe3bd')
def library():
    wp = mat('lw', '#3e5a4c', .8, col2='#35503f', nscale=2); pan = mat('lp', '#4b2815', .4, col2='#321808', kind='wave', nscale=1.5, stretch=(4, 4, .4), coat=.35); fl = mat('lf', '#6a4022', .4, col2='#553018', kind='brick', nscale=1.6, stretch=(1, 2.2, 1), coat=.3)
    quad(-3.4, F, -6.4, 3.4, F, 2.4, fl); quad(-3.4, 3.0, -6.4, 3.4, 3.0, 2.4, mat('lc', '#cdbf9f', .9)); wall(-3.4, -6.4, 3.4, -6.4, wp, F, 3.0, ((2.5, 4.3, .1, 2.3),)); wall(3.4, -6.4, 3.4, 2.4, wp, F, 3); wall(-3.4, -6.4, -3.4, 2.4, wp, F, 3); wall(-3.4, 2.4, 3.4, 2.4, wp, F, 3)
    # tall rain-grey window at the end of the aisle
    wf = mat('lwf', '#e8e2d2', .5); [box(x, .1, -6.4, .05, 2.2, .1, wf) for x in (-.88, -.3, .3, .88)]; [box(0, y, -6.4, 1.8, .05, .1, wf) for y in (.1, .8, 1.5, 2.27)]; quad(-.9, .1, -6.45, .9, 2.3, -6.45, mat('rain', '#dfe9f2', .05, trans=1, bump=.35, bscale=26)); box(0, F, -6.2, 2.0, .80, .3, pan)
    def shelf(w=1.5, h=2.9):
        d = .30; [box(s * w / 2, F, 0, .035, h, d, pan) for s in (-1, 1)]; box(0, F + h, 0, w + .1, .06, d + .05, pan); box(0, F, -.14, w, h, .02, pan); n = 8
        for k in range(n): y = F + .08 + k * (h - .1) / n; box(0, y, 0, w, .025, d, pan); books(-w / 2 + .03, y + .025, .04, 0, .29, wid=w - rnd.choice((.08, .08, .3)))
    for k, (x, z, r) in enumerate([(-2.35, -5.6, .0), (2.35, -5.6, .0), (-3.15, -4.5, math.pi / 2), (-3.15, -2.9, math.pi / 2), (-3.15, -1.3, math.pi / 2), (3.15, -4.5, -math.pi / 2), (3.15, -2.9, -math.pi / 2), (3.15, -1.3, -math.pi / 2), (-1.75, -3.6, 0.0), (1.75, -3.6, 0.0)]): g = group(lambda: shelf()); copy(g, x, 0, z, r); [bpy.data.objects.remove(o) for o in g]
    for x in (-1.75, 1.75): box(x, F + 2.55, -3.43, .5, .16, .02, mat('brass', '#b98a3a', .3, 1)); text({-1.75: 'MATHS', 1.75: 'GHOSTS'}[x], x, F + 2.63, -3.415, .09, mat('ink', '#1a120c', .6), font=fnt('Mukta-ExtraBold'))
    def lamp(x, y, z, e=1): br = mat('brass', '#b98a3a', .3, 1); cyl((x, y, z), (x, y + .02, z), .08, br); cyl((x, y, z), (x, y + .30, z), .009, br); lathe(x, y + .25, z, [(.13, 0), (.12, .04), (.07, .09), (.02, .11)], mat('grn', '#1d7a4e', .15, emit=.9 * e, coat=.6)); ball(x, y + .26, z, .03, mat('lb', '#ffdba0', .4, emit=60 * e)); point(x, y + .22, z, 26 * e, '#ffcf8c', .05)
    lt = mat('lt', '#4b2815', .3, col2='#351a0b', kind='wave', nscale=2, stretch=(.4, 5, 5), coat=.5)
    for x, z in ((0, -2.5), (0, -4.6)): box(x, F + .70, z, 1.7, .04, .8, lt); [box(x + a * .75, F, z + b * .3, .07, .7, .07, lt) for a in (-1, 1) for b in (-1, 1)]; lamp(x - .5, F + .74, z); lamp(x + .5, F + .74, z); books(x - .1, F + .74, z + .1, 5, lay=True)
    for x, z, r in ((-.5, -1.85, .1), (.45, -1.9, -.15), (-.45, -3.95, 0), (.5, -3.95, 0)): box(x, F + .44, z, .42, .04, .40, lt, ry=r); box(x, F + .46, z + .19, .40, .46, .03, lt, ry=r); [cyl((x + a * .18, F, z + b * .17), (x + a * .18, F + .45, z + b * .17), .018, lt) for a in (-1, 1) for b in (-1, 1)]
    l = mat('ladder', '#8a5a2c', .5); [cyl((2.5 + s * .2, F, -2.7), (2.5 + s * .2, F + 2.7, -3.3), .02, l) for s in (-1, 1)]; [cyl((2.3, F + .3 * k, -2.7 - .6 * k / 9), (2.7, F + .3 * k, -2.7 - .6 * k / 9), .014, l) for k in range(1, 9)]
    im, _ = board(900, 300, '#f2e9d2', [('SILENCE', 130, 10, 170, '#7a1f22', 'YatraOne-Regular'), ('(hand cricket is silent)', 190, 190, 74, '#2a2a44', 'PatrickHand-Regular')]); frame_pic(0, 2.55, -6.3, 1.0, .34, pic('sil', im)); [(cyl((x, 3, -1.6), (x, 2.0, -1.6), .005, mat('blk', '#1c1c1e', .6)), lathe(x, 1.86, -1.6, [(.22, 0), (.14, .10), (.03, .17)], mat('grn2', '#15543a', .3)), ball(x, 1.88, -1.6, .05, mat('lb', '#ffdba0', .4, emit=60)), spot(x, 1.84, -1.6, (x * .5, -.7, -1.0), 260, 120, '#ffcf8c')) for x in (-1.2, 1.2)]
    tree(-3, -12, F - 1, 1.6, '#2f5a33', '#4b7a44'); tree(3.5, -14, F - 1, 1.8, '#2f5a33', '#4b7a44'); quad(-30, F - 1, -40, 30, F - 1, -6.6, mat('wet', '#5a6a5a', .3)); sky('#8fa3b8', '#b4c3d0', '#cfd9e0', 1.1); area(0, 1.2, -6.2, (0, -.4, 0), 1.7, 2.1, 420, '#d5e4f6'); spot(.55, 2.3, .1, (0, 0, -.02), 190, 70, '#ffdcaa', .8, .10); area(0, 2.9, -3, (0, 0, -3), 5, 6, 330, '#ffdfb0'); area(0, 2.9, .9, (0, 0, .2), 4, 1.5, 90, '#ffe2b8')
def office():
    pan = mat('op', '#6b3a1e', .35, col2='#4a2410', kind='wave', nscale=1.4, stretch=(4, 4, .35), coat=.4); up = mat('ou', '#d9c49a', .85, col2='#ceb787', nscale=2); fl = mat('of', '#5a2a2a', .95, col2='#472022', nscale=30)
    quad(-3.2, F, -4.0, 3.4, F, 2.4, fl); quad(-3.2, 2.5, -4.0, 3.4, 2.5, 2.4, mat('oc', '#efe6d2', .9)); W = ((.9, 2.6, .05, 1.9), (3.4, 5.1, .05, 1.9))
    for x0, z0, x1, z1, h in ((-3.2, -4, 3.4, -4, ()), (3.4, -4, 3.4, 2.4, W), (-3.2, -4, -3.2, 2.4, ()), (-3.2, 2.4, 3.4, 2.4, ())): wall(x0, z0, x1, z1, up, .35, 2.5, [(a, b, max(c, .35), d) for a, b, c, d in h]); wall(x0, z0, x1, z1, pan, F, .35, [(a, b, c, .351) for a, b, c, d in h])
    [box(x, F, -3.90, .05, 1.07, .04, pan) for x in [k * .55 - 3.0 for k in range(12)]]; box(.1, .33, -3.89, 6.6, .05, .06, pan)
    wf = mat('owf', '#f1e7d0', .5)
    for a, b, l0, h0 in W:
        window(3.4, -4 + a, -4 + b, l0, h0, wf, False); cu = mat('curt', '#8c2a2a', .9, col2='#741f20', nscale=2)
        for s, z in ((-1, -4 + a - .05), (1, -4 + b + .05)): pts = [(3.22 + .035 * math.sin(k * 1.1), z + s * (-.26 + k * .035)) for k in range(16)]; mesh('cu', [(x, y, zz) for x, zz in pts for y in (F + .05, 2.1)], [(k * 2, k * 2 + 1, k * 2 + 3, k * 2 + 2) for k in range(15)], cu, True)
        cyl((3.2, 2.12, -4 + a - .4), (3.2, 2.12, -4 + b + .4), .018, mat('brass', '#b98a3a', .3, 1))
    # trophy cabinet, left of the chair; portrait and honours board above
    box(-1.9, F, -3.72, 1.8, .9, .42, pan); gold, sil = mat('gold', '#d9a93a', .18, 1), mat('sil', '#cfd4d8', .16, 1)
    for x0, y0, wd in ((-1.9, .16, 1.7), (-1.9, .62, 1.7), (-1.9, 1.08, 1.7)): box(x0, y0, -3.78, wd, .025, .26, pan)
    def cup(x, y, z, s, m): lathe(x, y, z, [(.05 * s, 0), (.05 * s, .02 * s), (.02 * s, .04 * s), (.015 * s, .10 * s), (.03 * s, .12 * s), (.065 * s, .17 * s), (.08 * s, .26 * s), (.085 * s, .27 * s), (.07 * s, .262 * s), (.0, .2 * s)], m); [wire([(x + q * (.07 + .045 * math.sin(t)) * s, y + (.16 + .09 * t / math.pi) * s, z) for t in [k / 10 * math.pi for k in range(11)]], .006 * s, m) for q in (-1, 1)]; box(x, y - .0, z, .12 * s, .03 * s, .12 * s, mat('base', '#1d1512', .3))
    for k in range(6): cup(-2.6 + k * .28, .185, -3.76, rnd.uniform(.8, 1.2), rnd.choice((gold, sil))); cup(-2.6 + k * .28, .645, -3.76, rnd.uniform(.8, 1.15), rnd.choice((gold, gold, sil)))
    for k in range(4): cup(-2.5 + k * .4, 1.105, -3.76, 1.25, gold)
    im, d = board(900, 1100, '#22140c', [('HAND CRICKET', 110, 40, 104, '#e3bd5c', 'Mukta-ExtraBold'), ('CHAMPIONS', 190, 150, 104, '#e3bd5c', 'Mukta-ExtraBold')] + [(f'{1994 + k}   V. Bakshi', 190, 300 + k * 84, 76, '#e3bd5c', 'PatrickHand-Regular') for k in range(8)] + [('2027   ________', 190, 980, 76, '#f6e3ae', 'PatrickHand-Regular')]); frame_pic(.62, 1.42, -3.90, .95, 1.16, pic('hon', im, .4), '#b98a3a')
    im, d = board(600, 760, '#8fb0a8', []); d.rectangle((0, 560, 600, 760), fill='#c99b5a'); d.line((180, 600, 180, 330), fill='#e8d9b0', width=10); d.line((210, 600, 210, 330), fill='#e8d9b0', width=10); d.line((240, 600, 240, 330), fill='#e8d9b0', width=10); d.ellipse((370, 250, 440, 320), fill='#8a5636'); d.rectangle((360, 320, 450, 480), fill='#f4f0e4'); d.line((380, 480, 370, 640), fill='#39435c', width=26); d.line((430, 480, 446, 640), fill='#39435c', width=26); d.line((370, 350, 290, 470), fill='#8a5636', width=16); d.line((300, 440, 262, 620), fill='#d9a95a', width=22); frame_pic(1.72, 1.38, -3.90, .56, .70, pic('old94', im.resize((600, 760)), .4), '#4b2815'); im, _ = board(560, 90, '#c79a3e', [('8-B, 1994', 130, 2, 68, '#20140a', 'PatrickHand-Regular')]); pane((1.5, .92, -3.88), (1.94, .92, -3.88), (1.5, .85, -3.88), pic('pl', im, .4))
    clock(2.6, 1.6, -3.92, .19); box(2.35, F, -3.6, 1.0, 1.0, .5, pan); ball(2.35, F + 1.0 + .22, -3.6, .19, mat('gl2', '#c9b27a', .3, col2='#7a8a5a', nscale=5, lo=.5, hi=.53, coat=.6)); lathe(2.35, F + 1.0, -3.6, [(.1, 0), (.1, .02), (.02, .04)], mat('brass', '#b98a3a', .3, 1)); books(1.9, F + 1.0, -3.6, 4, lay=True)
    # the big leather chair behind the rival
    le = mat('le', '#3a1512', .35, col2='#2a0d0b', nscale=14, bump=.15, bscale=50, coat=.3); box(0, -.30, -1.14, .78, 1.12, .14, le, bevel=.06); [box(s * .40, -.3, -1.06, .10, .9, .22, le, bevel=.04) for s in (-1, 1)]; [ball(x, y, -1.065, .012, mat('brass', '#b98a3a', .3, 1), seg=10) for x in (-.24, -.08, .08, .24) for y in (.05, .25, .45, .65)]; box(0, F, -1.0, .7, .44, .6, le, bevel=.05)
    for x, z in ((-2.3, -1.2), (-2.3, -.2)): box(x, F + .42, z, .6, .1, .56, le, bevel=.04); box(x - .28, F + .5, z, .10, .55, .56, le, bevel=.04); [box(x, F, z + s * .24, .5, .42, .05, pan) for s in (-1, 1)]
    quad(5, F - 3, -40, 60, F - 3, 40, mat('og', '#a9763c', .95, col2='#8a6a34', nscale=1)); tree(8.5, -2.2, F - 3, 2.2, '#5a6a24', '#c99a34'); tree(10, 2, F - 3, 2.0, '#5a6a24', '#c99a34'); tree(15, -5, F - 3, 2.6, '#5a6a24', '#c99a34')
    sky('#5b86c8', '#e9c49a', '#ffe0b4', 1.3); sun((-.90, -.40, .26), 8, '#ffc27c', .014); [area(3.2, .95, -4 + (a + b) / 2, (-1, -.3, -4 + (a + b) / 2), 1.6, 1.8, 60, '#ffe3c4') for a, b, _, _ in W]; area(0, 2.35, -.3, (0, 0, -.4), 2.2, 1.4, 60, '#fff0da'); area(0, 2.35, -2.9, (0, .6, -3.9), 4, .6, 40, '#ffe9c8')
ROOMS = {'class': classroom, 'canteen': canteen, 'library': library, 'office': office}

# ---------------------------------------------------------------- things on the desk: (x, z) kept clear of the field and of the rival's arms
def prop_books(): [box(-.60 + dx, y, -.20 + dz, .17, h, .235, mat('pb' + c, c, .6), ry=r, bevel=.003) or box(-.60 + dx + .003, y + .003, -.20 + dz, .168, h - .006, .229, mat('page', '#efe6cf', .9), ry=r, bevel=0) for y, h, c, r, dx, dz in ((0, .032, '#b3242f', .12, 0, 0), (.032, .026, '#2456b0', .02, .006, .004), (.058, .036, '#d99a14', .22, -.004, .002))]
def prop_tiffin():
    s = mat('tif', '#cfd5da', .16, 1)
    for k in range(3): lathe(.615, k * .052, -.255, [(0, .001), (.060, .001), (.064, .006), (.064, .046), (.067, .048), (.067, .052)], s, 48)
    lathe(.615, .156, -.255, [(.067, 0), (.067, .010), (.055, .020), (.0, .024)], s, 48); [box(.615 + q * .073, .0, -.255, .006, .19, .014, s, bevel=.002) for q in (-1, 1)]; wire([(.615 + .073 * math.cos(t), .185 + .035 * math.sin(t), -.255) for t in [k / 14 * math.pi for k in range(15)]], .004, s)
def prop_geo():
    y = mat('geo', '#f0c419', .32, .35); box(.60, 0, .22, .19, .016, .085, y, ry=-.25, bevel=.006); box(.60, .0165, .22, .186, .003, .081, mat('geo2', '#e3b310', .3, .35), ry=-.25, bevel=.001)
def prop_pens():
    for x, z, r, c in ((-.63, .16, .5, '#d8342c'), (-.60, .21, .36, '#f0c419'), (-.58, .11, .74, '#2f8f4e')):
        a, b = math.cos(r), -math.sin(r); p = lambda t: (x + a * t, .0042, z + b * t); cyl(p(-.07), p(.055), .0042, mat('pen' + c, c, .35, coat=.4), n=6, smooth=False); cyl(p(.055), p(.071), .0042, mat('raw', '#e6c08e', .8), .0012, n=12); cyl(p(.071), p(.076), .0012, mat('lead', '#26262a', .5), .0002, n=8); cyl(p(-.07), p(-.078), .0042, mat('fer', '#c9ced2', .3, 1), n=12); cyl(p(-.078), p(-.087), .004, mat('rub', '#e88a8f', .8), n=12)
def prop_glass(x=.66, z=-.02): cyl((x, .0, z), (x, .068, z), .0245, mat('chai', '#b9713a', .15, coat=.6), .029, n=32); lathe(x, 0, z, [(0, .0005), (.027, .0005), (.0265, .006), (.0325, .088), (.034, .089), (.031, .088)], mat('cglass', '#e9f4f2', .05, alpha=.28), 32)
def prop_samosa():
    lathe(-.62, 0, .19, [(0, .002), (.075, .002), (.10, .012), (.105, .014)], mat('tif', '#cfd5da', .16, 1), 48)
    for dx, dz, r in ((-.03, .01, .3), (.035, -.02, 1.9), (.01, .045, 3.4)): c, s_ = math.cos(r), math.sin(r); P = [(-.034, .004, .02), (.034, .004, .02), (0, .004, -.036), (0, .052, 0)]; mesh('sam', [(-.62 + dx + a * c - d * s_, b, .19 + dz + a * s_ + d * c) for a, b, d in P], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], mat('sam2', '#c27a2c', .6))
def prop_bell(): br = mat('brass2', '#c9973a', .2, 1); cyl((.60, 0, .20), (.60, .012, .20), .045, mat('bb', '#1d1512', .4), n=40); lathe(.60, .012, .20, [(.046, 0), (.044, .012), (.030, .030), (.010, .038), (.0, .039)], br, 48); cyl((.60, .048, .20), (.60, .058, .20), .005, br)
def prop_inkstand(): br = mat('brass2', '#c9973a', .2, 1); box(-.62, 0, -.22, .22, .018, .11, mat('bb', '#1d1512', .4)); [cyl((-.67 + k * .1, .018, -.22), (-.67 + k * .1, .055, -.22), .022, mat('inkg', '#1b2a66', .05, coat=.8), n=32) for k in (0, 1)]; [cyl((-.67 + k * .1, .055, -.22), (-.67 + k * .1, .066, -.22), .016, br, n=32) for k in (0, 1)]; cyl((-.62, .02, -.18), (-.56, .16, -.30), .004, mat('quill', '#2a1a12', .4), .002, n=10)
PROPS = {'class': (prop_books, prop_tiffin, prop_geo, prop_pens), 'canteen': (prop_tiffin, prop_glass, prop_samosa), 'library': (prop_books, prop_pens, prop_geo), 'office': (prop_inkstand, prop_bell)}

def desk(name, seen):
    desks.make(name, A.fonts, A.tmp); rough = {'class': .48, 'canteen': .6, 'library': .3, 'office': .5}[name]; m = pic('desk', f'{A.tmp}/{name}_c.png', rough, bump=f'{A.tmp}/{name}_h.png'); x, z0, z1 = DW / 2, DZ - DD / 2, DZ + DD / 2
    o = [pane((-x, 0, z0), (x, 0, z0), (-x, 0, z1), m), box(0, -.034, DZ, DW, .0335, DD, mat('dside', {'class': '#8a5a33', 'canteen': '#c8352c', 'library': '#3c1d0e', 'office': '#3a1a0c'}[name], .5))]; [box(a * .68, F, DZ + b * .36, .06, .71, .06, mat('dleg', '#5a3820', .5)) for a in (-1, 1) for b in (-1, 1)]
    im = Image.open(f'{A.tmp}/field.png'); bg = Image.new('RGBA', im.size, '#4f9a3f'); f = pic('field', Image.alpha_composite(bg, im).convert('RGB'), .92); al = im.split()[3]; n = 180; vs, uv = [(0, .0012, 0)], [(.5, .5)]; W_, H_ = .70, .70 * .74
    for k in range(n): # the cut edge lifts a little off the desk
        t = k / n * 6.283; e = 1 - .010 * (math.sin(t * 13) * .5 + math.sin(t * 29 + 1) * .3 + math.sin(t * 7 + 2) * .6) - .012
        for q, y in ((.90, .0012), (1, .0022 + .0016 * math.sin(t * 3 + 1))): vs.append((math.cos(t) * W_ / 2 * e * q, y, math.sin(t) * H_ / 2 * e * q)); uv.append((.5 + math.cos(t) * e * q / 2, .5 - math.sin(t) * e * q / 2))
    fs = [(0, 1 + (k + 1) % n * 2, 1 + k * 2) for k in range(n)] + [(1 + k * 2, 1 + (k + 1) % n * 2, 2 + (k + 1) % n * 2, 2 + k * 2) for k in range(n)]; p = mesh('field', vs, fs, f); u = p.data.uv_layers.new(); [setattr(u.data[i], 'uv', uv[l.vertex_index]) for i, l in enumerate(p.data.loops)]; o.append(p)
    ps = group(lambda: [f() for f in PROPS[name]])
    for q in ps + ([] if seen else o): q.visible_camera = False
    return o
def encode(path, w=None, q=90, size=None):
    """linear light -> (x / (1 + x)) ^ (1 / 2.2), so windows and lamps stay brighter than paper"""
    import numpy as np; i = bpy.data.images.load(path); a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a); a = a.reshape(i.size[1], i.size[0], -1)[::-1, :, :3]; bpy.data.images.remove(i); a = np.nan_to_num(a); e = np.clip(a / (1 + np.maximum(a, 0)), 0, 1) ** (1 / 2.2); im = Image.fromarray((e * 255 + .5).astype(np.uint8)); im = im.resize(size, Image.LANCZOS) if size else im; im.save(f'{A.out}/{w}.webp', quality=q, method=6); t = np.clip(a * .9, 0, None); t = t * (2.51 * t + .03) / (t * (2.43 * t + .59) + .14); Image.fromarray((np.clip(t, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize((1400, int(1400 * a.shape[0] / a.shape[1]))).save(f'{A.tmp}/{w}_view.jpg'); print(w, a.shape, os.path.getsize(f'{A.out}/{w}.webp') // 1024, 'KB', 'mean %.3f' % a.mean(), flush=True)
def camera(t, at, rot): c = bpy.data.cameras.new('c'); c.clip_start = .01; o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; c.type = t; o.location = V(*at); o.rotation_euler = Euler(rot); return c
def shoot(f, w, h): s = bpy.context.scene; s.render.image_settings.media_type = 'IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.resolution_x, s.render.resolution_y = w, h; s.render.filepath = f; bpy.ops.render.render(write_still=True)
def pano(c, lon, lat): c.panorama_type = 'EQUIRECTANGULAR'; c.longitude_min, c.longitude_max = -math.radians(lon), math.radians(lon); c.latitude_min, c.latitude_max = map(math.radians, lat)
if __name__ == '__main__':
    import time; reset(); T = time.time(); os.makedirs(A.out, exist_ok=True)
    if A.place == 'props':                                                # one file, one node per room
        for n, fs in PROPS.items():
            g = group(lambda: [f() for f in fs]); e = bpy.data.objects.new(n, None); bpy.context.scene.collection.objects.link(e)
            for o in g: o.parent = e
        bpy.ops.export_scene.gltf(filepath=os.path.abspath(f'{A.out}/../models/props.glb'), export_format='GLB', export_apply=True, export_yup=True); sys.exit()
    ROOMS[A.place](); d = desk(A.place, False); setup(A.spp, clamp=5); s = bpy.context.scene; s.cycles.use_light_tree = True; s.cycles.adaptive_threshold = .05; print('built', len(bpy.data.objects), '%.0fs' % (time.time() - T), flush=True)
    if 'b' in A.only: c = camera('PANO', EYE, (math.pi / 2, 0, 0)); pano(c, LON, LAT); shoot(f'{A.tmp}/{A.place}.exr', A.w, round(A.w * (LAT[1] - LAT[0]) / (2 * LON))); encode(f'{A.tmp}/{A.place}.exr', A.place, 86); print('room %.0fs' % (time.time() - T), flush=True)
    if 'e' in A.only: s.cycles.samples = 48; c = camera('PANO', (0, .25, .05), (math.pi / 2, 0, 0)); pano(c, 180, (-90, 90)); shoot(f'{A.tmp}/{A.place}-e.exr', 512, 256); encode(f'{A.tmp}/{A.place}-e.exr', A.place + '-e', 90)
    if 'd' in A.only:
        for o in d: o.visible_camera = True
        for o in bpy.data.objects:
            if o.type in ('MESH', 'CURVE', 'FONT') and o not in d: o.visible_camera = False
        for m in bpy.data.materials: # the game adds its own moving highlights, so keep the baked top matt
            if m.name in ('desk', 'field'): m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .08
        s.cycles.samples = A.spp * 2; c = camera('ORTHO', (0, 2, DZ), (0, 0, 0)); c.ortho_scale = DW; w = min(2560, A.w * 2560 // 2304); shoot(f'{A.tmp}/{A.place}-d.exr', w, round(w * DD / DW)); encode(f'{A.tmp}/{A.place}-d.exr', A.place + '-d', 90)
    print('done %.0fs' % (time.time() - T), flush=True)
