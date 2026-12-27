"""Builds one wing of the museum from js/places.js, lights it in Blender Cycles (moon and lamps apart) and writes what the game loads.
  python build.py moorti [--spp 128] [--look x,z]      models/NAME.bin, img/NAME-{fm,fl,wm,wl,env}.webp, places/NAME.lux
  python build.py kit                                   models/kit.bin (doors, grilles, treasures: things that move)"""
import sys, os, math, json, struct, subprocess, time, warnings; warnings.filterwarnings('ignore'); here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); sys.path.insert(0, here + '/../../smash-adda/tools')
import numpy as np, bpy, mathutils
from PIL import Image
import props as P; from kit import *
import argparse; ap = argparse.ArgumentParser(); ap.add_argument('place'); ap.add_argument('--spp', type=int, default=128); ap.add_argument('--look', default=''); ap.add_argument('--dry', action='store_true'); A = ap.parse_args(); ROOT_ = here + '/../'; T0 = time.time(); log = lambda *a: print('%4.0fs' % (time.time() - T0), *a, flush=True)
def q8(x): return np.clip(np.round(x * 255), 0, 255).astype('u1')
def part(name, V, N, F, cols, extra=None):
    """positions u16x3+pad, normals i8x4, then each 4-byte column, then indices"""
    mn, mx = V.min(0), V.max(0); b = np.zeros((len(V), 4), '<u2'); b[:, :3] = np.round((V - mn) / np.maximum(mx - mn, 1e-9) * 65535); out = b.tobytes(); n = np.zeros((len(V), 4), 'i1'); n[:, :3] = np.round(np.clip(N[:, :3], -1, 1) * 127); n[:, 3] = N[:, 3] if N.shape[1] > 3 else 0; out += n.tobytes()
    for k, c in cols: out += c.tobytes()
    big = len(V) > 65535; out += F.astype('<u4' if big else '<u2').tobytes(); out += b'\0' * (-len(out) % 4); return dict(name=name, v=len(V), t=len(F), min=np.round(mn, 4).tolist(), max=np.round(mx, 4).tolist(), cols=[k for k, _ in cols], big=big, size=len(out), **(extra or {})), out
def write(path, parts, meta):
    h = json.dumps(dict(parts=[p[0] for p in parts], **meta), separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(path, 'wb').write(struct.pack('<I', len(h)) + h + b''.join(p[1] for p in parts)); log(os.path.basename(path), os.path.getsize(path) // 1024, 'KB', [(p[0]['name'], p[0]['v']) for p in parts][:8])
def solidpart(name, g, moon=None, lamp=None, mk=1, lk=1, cut=()):
    V, N, At, F = g.arrays(); At = At.copy()
    for a, b in cut: At[a:b, 5] += 16      # parts of the building: the game cuts them open together with the walls
    z = np.zeros((len(V), 3)); m = q8(np.sqrt(np.clip((z if moon is None else moon) / mk, 0, 1))); l = q8(np.sqrt(np.clip((z if lamp is None else lamp) / lk, 0, 1)))
    return part(name, V, np.concatenate([N, At[:, 5:6]], 1), F, [('alb', np.concatenate([q8(np.sqrt(At[:, :3])), q8(At[:, 3:4])], 1)), ('moon', np.concatenate([m, q8(At[:, 4:5])], 1)), ('lamp', np.concatenate([l, q8(At[:, 6:7])], 1))])
if A.place == 'kit':
    parts = [solidpart('door', P.doorleaf(2., 2.9, 'wood')), solidpart('sdoor', P.doorleaf(2., 2.9, 'steel')), solidpart('grille', P.grille(2., 2.9))] + [solidpart('t_' + k, f()) for k, f in P.PRIZE.items()]
    # a watching camera (looks along +z), a laser post, a fuse box (faces +z), a coin, a page, the torch, a cap, the big vault door (round, faces -x)
    g = Geo(); g.box(0, -.07, .05, .13, .13, .30, WHITE, .02); g.lathe(0, 0, 0, [(0, 0), (.02, 0), (.02, .14), (0, .14)], GUN, 10); T = np.linspace(0, 2 * np.pi, 20, endpoint=False); g.sheet([[[r * math.cos(t), r * math.sin(t) - .005, z] for t in T] for r, z in ((.05, .19), (.05, .24), (.042, .24), (.036, .205), (0, .20))], RUBBER, True, smooth=30); g.ball(.045, .045, .20, .010, Mat('#ff2a1a', .3, 0, GLOW, 1), 8, 6); parts.append(solidpart('cam', g))
    g = Geo(); g.box(0, 0, 0, .16, .04, .16, GUN, .01); g.box(0, .04, 0, .07, 1.3, .07, STEEL, .012); [g.box(0, y, .0, .085, .05, .085, Mat('#ff2a1a', .3, 0, GLOW, 1), .01) for y in (.18, .62, 1.06)]; g.box(0, 1.34, 0, .10, .04, .10, GUN, .012); parts.append(solidpart('post', g))
    g = Geo(); g.box(0, 1.0, 0, .50, .70, .14, Mat('#7d8880', .5, .3, METAL), .015); g.box(0, 1.05, .07, .42, .60, .012, Mat('#66726a', .5, .3, METAL), .01); g.box(.16, 1.30, .085, .03, .10, .03, RUBBER, .008); g.box(0, 1.48, .078, .16, .10, .004, Mat('#f0c030', .5), .001); g.tube([[0, 1.7, 0], [0, 4, 0]], .025, STEEL, 8); g.ball(-.15, 1.58, .08, .014, Mat('#4dff8a', .3, 0, GLOW, 1), 8, 6); parts.append(solidpart('fuse', g))
    g = Geo(); g.lathe(0, 0, 0, [(0, 0), (.022, 0), (.024, .003), (.022, .006), (0, .006)], GOLD, 20); parts.append(solidpart('coin', g)); g = Geo(); g.box(0, 0, 0, .20, .004, .27, PAPER, .001); [g.box(0, .004, -.09 + i * .03, .13, .001, .005, NAVY, .0002) for i in range(6)]; parts.append(solidpart('page', g))
    g = Geo(); g.tube([[0, 0, -.12], [0, 0, .08], [0, 0, .10], [0, 0, .14]], [.017, .017, .028, .030], RUBBER, 14); g.ball(0, 0, .142, (.026, .026, .006), Mat('#fff2d0', .2, 0, GLOW, 1), 12, 6); parts.append(solidpart('torch', g))
    kh = Mat('#6b5a35', .85, 0, CLOTH); g = Geo(); g.lathe(0, 0, 0, [(.098, 0), (.102, .045), (.125, .085), (.120, .10), (.06, .108), (0, .108)], kh, 28, 50, 1.12); g.lathe(0, .004, 0, [(.101, 0), (.104, .032)], RUBBER, 28); g.slab([(math.sin(a) * .10, math.cos(a) * .112 + (.055 * math.cos(a * .9) if abs(a) < 1.5 else 0)) for a in np.linspace(-1.35, 1.35, 15)], .0, .008, RUBBER); g.ball(0, .058, .125, (.02, .022, .008), BRASS, 10, 8); parts.append(solidpart('cap', g))
    g = Geo(); T = np.linspace(0, 2 * np.pi, 72, endpoint=False); disc = lambda L, m, sm=30: g.sheet([[[x, 1.42 + r * math.cos(t), r * math.sin(t)] for t in T] for r, x in L], m, True, smooth=sm); disc([(0, .30), (1.30, .30), (1.36, .26), (1.36, -.10), (1.30, -.14), (1.06, -.14), (1.02, -.20), (.30, -.20), (0, -.20)], STEEL); disc([(1.04, -.145), (1.04, -.165), (.98, -.215), (.96, -.205)], BRASS)
    for i in range(20): a = i * np.pi / 10; g.ball(-.15, 1.42 + 1.19 * math.cos(a), 1.19 * math.sin(a), (.03, .045, .045), GUN, 12, 8)
    for i in range(12): a = (i + .5) * np.pi / 6; g.tube([[.12, 1.42 + 1.30 * math.cos(a), 1.30 * math.sin(a)], [.12, 1.42 + 1.44 * math.cos(a), 1.44 * math.sin(a)]], .07, SILVER, 14)
    g.tube([[-.42, 1.42 + math.cos(t) * .42, .42 + math.sin(t) * .42] for t in T[::2]], .024, BRASS, 8, close=True); [g.tube([[-.38, 1.42, .42], [-.42, 1.42 + math.cos(a) * .42, .42 + math.sin(a) * .42]], [.024, .016], STEEL, 8) for a in np.arange(5) * 2 * np.pi / 5]; g.tube([[-.18, 1.42, .42], [-.44, 1.42, .42]], [.07, .05], STEEL, 16); parts.append(solidpart('vdoor', g)); write(ROOT_ + 'models/kit.bin', parts, {}); sys.exit()

places = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import {PLACES} from '%sjs/places.js';console.log(JSON.stringify(PLACES))" % os.path.abspath(ROOT_ + '.').replace('\\', '/').rstrip('/').__add__('/')])); PL = places[A.place]; W, D = PL['size']; H = PL['wallH']; DH = 2.9; steelish = A.place == 'tijori'
TINT = dict(cream='#d9c9a8', terra='#a8553a', green='#2f5746', navy='#2c4163', red='#8c1f2a', rose='#c07a72', mirror='#ffffff', steel='#ffffff', boxes='#ffffff'); WTEX = dict(mirror='mirror', steel='panels', boxes='boxes'); avg = lambda n: (np.asarray(Image.open(f'{ROOT_}img/t-{n}.webp').convert('RGB'), float) / 255).reshape(-1, 3).mean(0) ** 2.2
TRIM = dict(cream=IVORY, terra=IVORY, green=TEAK, navy=TEAK, red=GOLD, rose=IVORY, mirror=GOLD, steel=GUN, boxes=GUN)
sol = Geo(); walls = []      # walls: dict(p0, u, n, L, y0, y1, tex, tint)
def seg(x0, z0, x1, z1, n, y0, y1, w): walls.append(dict(a=(x0, z0), b=(x1, z1), n=n, y0=y0, y1=y1, w=w))
def strip(x0, z0, x1, z1, n, prof, m):
    """a moulding along a wall: prof = (out from the wall, height)"""
    L = math.hypot(x1 - x0, z1 - z0); k = max(1, math.ceil(L / .5)); G = [[[x0 + (x1 - x0) * t + n[0] * o, y, z0 + (z1 - z0) * t + n[1] * o] for t in np.linspace(0, 1, k + 1)] for o, y in prof]; sol.sheet(G, m, flip=((x1 - x0) * n[1] - (z1 - z0) * n[0]) > 0, smooth=30)
def frame(d, wall, face, n):
    """an arch in the opening, seen from one room; face = coordinate of the wall plane"""
    m = TRIM[wall]; w = d['w'] / 2; ax = d['a']; C_ = d['x'] if ax == 'z' else d['z']; nn = 1 if n > 0 else -1; put = lambda s, y, o: [C_ + s, y, face + nn * o] if ax == 'z' else [face + nn * o, y, C_ + s]; flip = (nn > 0) == (ax == 'z')
    if steelish or d.get('vault'): curve = [(-w, 0), (-w, DH - .3), (-w + .3, DH), (w - .3, DH), (w, DH - .3), (w, 0)]
    else: t = np.linspace(0, 1, 13); L = [(-w + w * (1 - math.cos(q * math.pi / 2)) , 1.95 + (DH - .12 - 1.95) * math.sin(q * math.pi / 2) ** .92) for q in t]; curve = [(-w, 0), (-w, 1.0)] + L + [(-a, b) for a, b in L[::-1][1:]] + [(w, 1.0), (w, 0)]
    c = np.array(curve); 
    # spandrels: from the curve up to the flat top of the hole
    up = c[(c[:, 1] > .99)]; sol.sheet([[put(s, y, .0) for s, y in up], [put(s, DH, .0) for s, y in up]], Mat(TINT[wall] if wall in ('cream', 'terra', 'green', 'navy', 'red', 'rose') else '#7a6a4a' if wall == 'mirror' else '#59636b', .7), flip=flip, smooth=10)
    # moulded edge around the arch, and the inside of the passage (half the wall each)
    tn = np.gradient(c, axis=0); nr = np.stack([-tn[:, 1], tn[:, 0]], 1); nr /= np.linalg.norm(nr, axis=1, keepdims=True); mid = np.array([0, 1.2]); nr = np.where(((c - mid) * nr).sum(1, keepdims=True) < 0, -nr, nr); q = lambda o, k: [put(*(c[i] + nr[i] * k), o) for i in range(len(c))]; sol.sheet([q(-.25, 0), q(.05, 0), q(.07, .03), q(.07, .11), q(.03, .15), q(.0, .15)], m, flip=not flip, smooth=30)
fl = []      # floors: (x0, z0, x1, z1, kind)
for r in PL['rooms']:
    x0, z0, x1, z1 = r['r']; fl.append((x0, z0, x1, z1, r['floor'])); w = r['wall']
    for ax, face, a, b, n, bx in (('z', z0, x0, x1, 1, -1), ('z', z1, x0, x1, -1, 1), ('x', x0, z0, z1, 1, -1), ('x', x1, z0, z1, -1, 1)):
        ds = sorted([d for d in PL['doors'] if d['a'] == ax and abs((d['z'] if ax == 'z' else d['x']) - face - bx * .25) < .35 and a < (d['x'] if ax == 'z' else d['z']) < b], key=lambda d: d['x'] if ax == 'z' else d['z']); cuts = [a]; P2 = lambda s: (s, face) if ax == 'z' else (face, s); nn = (0, n) if ax == 'z' else (n, 0)
        for d in ds: c = d['x'] if ax == 'z' else d['z']; cuts += [c - d['w'] / 2, c + d['w'] / 2]; seg(*P2(c - d['w'] / 2), *P2(c + d['w'] / 2), nn, DH, H, w); frame(d, w, face, n)
        cuts.append(b); strip(*P2(a), *P2(b), nn, [(0, H - .34), (.03, H - .34), (.05, H - .26), (.05, H - .20), (.13, H - .08), (.13, H), (0, H)], TRIM[w])
        for s, e in zip(cuts[::2], cuts[1::2]):
            if e - s < .02: continue
            for q in np.arange(math.ceil((e - s) / 5)): k = math.ceil((e - s) / 5); seg(*P2(s + (e - s) * q / k), *P2(s + (e - s) * (q + 1) / k), nn, 0, H, w)
            strip(*P2(s), *P2(e), nn, [(.0, .20), (.018, .20), (.03, .17), (.03, .0)], TRIM[w])
            if not steelish and w != 'mirror': strip(*P2(s), *P2(e), nn, [(0, 1.08), (.02, 1.07), (.032, 1.03), (.02, .99), (0, .98)], TRIM[w])
for d in PL['doors']:
    x, z, w = d['x'], d['z'], d['w'] / 2
    if d.get('out'): k = .5 if d['a'] == 'x' and d['x'] > 9 or d['a'] == 'z' and d['z'] > 9 else -.5; fl.append(((x - abs(k) if d['a'] == 'x' else x - w), (z - abs(k) if d['a'] == 'z' else z - w), (x + abs(k) if d['a'] == 'x' else x + w), (z + abs(k) if d['a'] == 'z' else z + w), 'step'))
    else: fl.append((x - .25, z - w, x + .25, z + w, 'step') if d['a'] == 'x' else (x - w, z - .25, x + w, z + .25, 'step'))
    if d.get('out'):
        g = P.doorleaf(d['w'], DH, 'steel' if steelish else 'wood'); off = .20 * (1 if (x if d['a'] == 'x' else z) > 9 else -1); sol.put(g, x + (off if d['a'] == 'x' else 0), 0, z + (off if d['a'] == 'z' else 0), math.pi / 2 if d['a'] == 'x' else 0)
        inw = -.55 * (1 if off > 0 else -1); sol.box(x + (inw if d['a'] == 'x' else 0), DH + .16, z + (inw if d['a'] == 'z' else 0), .5 if d['a'] == 'z' else .07, .16, .07 if d['a'] == 'z' else .5, Mat('#3dff9a', .4, 0, GLOW, .7), .01)
cutr = [(0, sol.n)]; log('walls', len(walls)); glass = []
for p in PL['props']:
    g = P.MAKE[p['k']](); b0 = sol.n; sol.put(g, p['x'], 0, p['z'], p['r'] * math.pi / 2)
    if p['k'] == 'column': cutr.append((b0, sol.n))
    if p['k'] in P.GLASS: w, d = P.GLASS[p['k']]; glass.append([p['x'], p['z'], *((w, d) if p['r'] % 2 == 0 else (d, w))])
b0 = sol.n
for x, z, w, h, i in PL['art']:      # frames; the canvases are drawn by the game
    for sx in (-1, 1): sol.box(x + sx * (w / 2 + .05), 1.55 - .1, z + .03, .10, h + .20, .07, GOLD, .02, .4)
    for y in (1.55 - .1, 1.55 + h): sol.box(x, y, z + .03, w + .2, .10, .07, GOLD, .02, .4)
    sol.box(x, 1.55 + h + .22, z + .14, .5, .05, .05, BRASS, .01); sol.tube([[x, 1.55 + h + .1, z + .04], [x, 1.55 + h + .24, z + .12]], .010, BRASS, 6)
for r in PL['rooms']:
    if r.get('open'): 
        for x, z in r['lamps']: g = Geo(); g.lathe(0, 0, 0, [(0, 0), (.13, 0), (.13, .05), (.03, .1), (.022, 1.5), (.05, 1.56), (.11, 1.62), (0, 1.64)], BRASS, 16); g.ball(0, 1.74, 0, (.10, .13, .10), Mat('#ffdfa8', .3, 0, GLOW, 1), 14, 10); sol.put(g, x, 0, z)
        continue
    for x, z in r['lamps']: sol.put(P.lamp('steel' if steelish else 'brass', H - 3.05 if not steelish else .95), x, 3.05, z)
    for x0, z0, x1, z1 in r['sky']:      # skylight frames
        nx, nz = max(2, round((x1 - x0) / .9)), max(2, round((z1 - z0) / .9)); [sol.box(x0 + (x1 - x0) * i / nx, H + .02, (z0 + z1) / 2, .07, .12, z1 - z0, GUN, .01, 1) for i in range(nx + 1)]; [sol.box((x0 + x1) / 2, H + .02, z0 + (z1 - z0) * i / nz, x1 - x0, .12, .07, GUN, .01, 1) for i in range(nz + 1)]
cutr.append((b0, sol.n))
if PL.get('pool'):
    x0, z0, x1, z1 = PL['pool']
    for a in ((x0 - .14, z0 - .14, x1 + .14, z0), (x0 - .14, z1, x1 + .14, z1 + .14), (x0 - .14, z0, x0, z1), (x1, z0, x1 + .14, z1)): sol.box((a[0] + a[2]) / 2, 0, (a[1] + a[3]) / 2, a[2] - a[0], .07, a[3] - a[1], IVORY, .015, .4)
V, N, At, F = sol.arrays(); log('solid', len(V), 'verts', len(F), 'tris')
# ---------------------------------------------------------------- to Blender
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; B3 = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
def mesh(name, V, F, N=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', B3(np.asarray(V, float)).astype('f4').ravel()); F = np.asarray(F); k = F.shape[1]; me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype('i4')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype='i4')); me.update(calc_edges=True)
    if N is not None: me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set_from_vertices(B3(N).tolist())
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def matt(name, col=None, attr=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); d = n.nodes.new('ShaderNodeBsdfDiffuse'); o = n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(d.outputs[0], o.inputs[0])
    if attr: a = n.nodes.new('ShaderNodeVertexColor'); a.layer_name = attr; n.links.new(a.outputs[0], d.inputs[0])
    else: d.inputs[0].default_value = (*col, 1)
    return m
so = mesh('solid', V, F, N); c = so.data.color_attributes.new('alb', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([At[:, :3] * (1 - .35 * At[:, 4:5]) * (At[:, 6:7] < .1), np.ones((len(V), 1))], 1).astype('f4').ravel()); so.data.materials.append(matt('solid', attr='alb')); bk = so.data.color_attributes.new('bake', 'FLOAT_COLOR', 'POINT')
# walls and their light picture
def pack(ppm, AW=1024):
    x = y = 2; rowh = 0; out = {}
    for i in sorted(range(len(walls)), key=lambda i: -(walls[i]['y1'] - walls[i]['y0'])):
        s = walls[i]; L = math.dist(s['a'], s['b']); w, h = max(2, round(L * ppm)), max(2, round((s['y1'] - s['y0']) * ppm))
        if x + w + 2 > AW: x = 2; y += rowh + 3; rowh = 0
        out[i] = (x, y, w, h); x += w + 3; rowh = max(rowh, h)
    return out, y + rowh + 2
lo, hi = 6, 40
for _ in range(20): m = (lo + hi) / 2; lo, hi = (m, hi) if pack(m)[1] <= 1024 else (lo, m)
rect, ah = pack(lo); AH = 1024; log('walls at', round(lo, 1), 'px/m'); WV = []; WN = []; WUV = []; WT = []; WF = {}; n = 0; wq = []; wm = []; mats = {}; wuv2 = []
for i, s in enumerate(walls):
    (xa, za), (xb, zb) = s['a'], s['b']; nx, nz = s['n']
    if (xb - xa) * nz - (zb - za) * nx < 0: xa, za, xb, zb = xb, zb, xa, za      # left to right as seen from the room
    L = math.dist((xa, za), (xb, zb)); rx, ry, rw, rh = rect[i]; u0 = (za if nx else xa) * (1 if nz > 0 or nx < 0 else -1); w = s['w']; tex = WTEX.get(w, 'plaster')
    for (px, pz, u) in ((xa, za, 0), (xb, zb, 1)):
        for y in (s['y0'], s['y1']): v = 0 if y == s['y0'] else 1; WV.append((px, y, pz)); WN.append((nx, 0, nz)); WUV.append((u0 + u * L, y)); wuv2.append(((rx + .5 + u * (rw - 1)) / 1024, (ry + .5 + v * (rh - 1)) / AH)); WT.append([*np.sqrt(lin(TINT[w])), 1])
    WF.setdefault(tex, []).extend([(n, n + 2, n + 3), (n, n + 3, n + 1)]); wq.append((n, n + 2, n + 3, n + 1)); mats.setdefault(w, len(mats)); wm.append(mats[w]); n += 4
WV, WN, WUV, WT, UV2 = (np.array(x, float) for x in (WV, WN, WUV, WT, wuv2)); wo = mesh('walls', WV, wq); wo.data.polygons.foreach_set('material_index', np.array(wm, 'i4'))
for w in mats: t = WTEX.get(w, 'plaster'); wo.data.materials.append(matt('w' + w, avg(t) * (lin(TINT[w]) * 1.35 if t == 'plaster' else 1)))
lay = wo.data.uv_layers.new(name='LM'); lay.data.foreach_set('uv', UV2[np.array(wq).ravel()].astype('f4').ravel())
# floor: one sheet for the whole wing, coloured per room, lit as one picture seen from above
FP = 24; FWd, FHt = int(W * FP), int(D * FP); fv = []; fq = []; fmi = []; fm = {}
for x0, z0, x1, z1, k in fl: b = len(fv); fv += [(x0, 0, z0), (x0, 0, z1), (x1, 0, z1), (x1, 0, z0)]; fq.append((b, b + 1, b + 2, b + 3)); fm.setdefault(k, len(fm)); fmi.append(fm[k])
fv = np.array(fv, float); fo = mesh('floor', fv, fq); fo.data.polygons.foreach_set('material_index', np.array(fmi, 'i4')); [fo.data.materials.append(matt('f' + k, avg(k) if k != 'step' else lin('#6f655a'))) for k in fm]; lay = fo.data.uv_layers.new(name='LM'); lay.data.foreach_set('uv', np.stack([fv[:, 0] / W, 1 - fv[:, 2] / D], 1)[np.array(fq).ravel()].astype('f4').ravel())
for k in PL['rugs']: pass
# ceiling with holes; only for the light
cv = []; cq = []
for r in PL['rooms']:
    if r.get('open'): continue
    x0, z0, x1, z1 = r['r']; xs = sorted({x0 - .3, x1 + .3, *[v for s in r['sky'] for v in (s[0], s[2])]}); zs = sorted({z0 - .3, z1 + .3, *[v for s in r['sky'] for v in (s[1], s[3])]})
    for a, b in zip(xs[:-1], xs[1:]):
        for c_, d in zip(zs[:-1], zs[1:]):
            mx, mz = (a + b) / 2, (c_ + d) / 2
            if any(s[0] < mx < s[2] and s[1] < mz < s[3] for s in r['sky']): continue
            b0 = len(cv); cv += [(a, H + .01, c_), (b, H + .01, c_), (b, H + .01, d), (a, H + .01, d)]; cq.append((b0, b0 + 1, b0 + 2, b0 + 3))
co = mesh('ceil', cv, cq); co.data.materials.append(matt('ceil', lin('#b9ae9c') if not steelish else lin('#4d555b')))
lk = mesh('lids', *(lambda q: ([p for a in q for p in a], [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(len(q))]))([[(d['x'] - (.3 if d['a'] == 'x' else d['w'] / 2), DH + .0, d['z'] - (.3 if d['a'] == 'z' else d['w'] / 2)), (d['x'] + (.3 if d['a'] == 'x' else d['w'] / 2), DH, d['z'] - (.3 if d['a'] == 'z' else d['w'] / 2)), (d['x'] + (.3 if d['a'] == 'x' else d['w'] / 2), DH, d['z'] + (.3 if d['a'] == 'z' else d['w'] / 2)), (d['x'] - (.3 if d['a'] == 'x' else d['w'] / 2), DH, d['z'] + (.3 if d['a'] == 'z' else d['w'] / 2))] for d in PL['doors']])); lk.data.materials.append(matt('lid', (.2, .2, .2)))
# lights
sun = bpy.data.objects.new('moon', bpy.data.lights.new('moon', 'SUN')); sc.collection.objects.link(sun); m = PL['moon']; d = mathutils.Vector((m[0], -m[2], m[1])); sun.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sun.data.energy = 3.6; sun.data.angle = .012; sun.data.color = (.62, .78, 1.0); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.30, .50, 1, 1); lamps = []
for r in PL['rooms']:
    for x, z in r['lamps']:
        l = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', 'AREA' if steelish else 'POINT')); l.data.energy = 62 if steelish else 88; l.data.color = (.80, .93, 1) if steelish else (1, .70, .38)
        if steelish: l.data.shape = 'RECTANGLE'; l.data.size = 1.2; l.data.size_y = .15
        else: l.data.shadow_soft_size = .22
        l.location = (x, -z, 2.98 if not r.get('open') else 2.05); sc.collection.objects.link(l); lamps.append(l)
def lights(moon): sun.hide_render = not moon; bg.inputs[1].default_value = .11 if moon else 0; [setattr(l, 'hide_render', moon) for l in lamps]
sc.render.engine = 'CYCLES'; sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 6; sc.cycles.sample_clamp_indirect = 6; sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False; sc.render.bake.margin = 3; sc.cycles.use_denoising = False
if A.look:
    lx, lz = map(float, A.look.split(',')); lights(True); [setattr(l, 'hide_render', False) for l in lamps]; [setattr(l.data, 'energy', l.data.energy * .12) for l in lamps]; co.visible_camera = False; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; t = mathutils.Vector((lx, -lz, .6)); cam.location = t + mathutils.Vector((0, -9.5, 10.5)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = .95; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.resolution_x = 1280; sc.render.resolution_y = 720; sc.view_settings.exposure = 1.6; sc.render.filepath = '/tmp/look-%s.png' % A.place; bpy.ops.render.render(write_still=True); log('look'); sys.exit()
def select(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); bpy.context.view_layer.objects.active = o
def bake_img(o, w, h, spp):
    im = bpy.data.images.new('b', w, h, float_buffer=True, alpha=False)
    for m in o.data.materials: nt = m.node_tree; t = nt.nodes.get('BK') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'BK'; t.image = im; nt.nodes.active = t
    select(o); sc.cycles.samples = spp; sc.render.bake.target = 'IMAGE_TEXTURES'; bpy.ops.object.bake(type='DIFFUSE'); a = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(a); bpy.data.images.remove(im); a = a.reshape(h, w, 4)[::-1, :, :3].copy(); return a
def bake_v(o, spp): select(o); o.data.color_attributes.active_color = o.data.color_attributes['bake']; sc.cycles.samples = spp; sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='DIFFUSE'); a = np.empty(len(V) * 4, 'f4'); o.data.color_attributes['bake'].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3].copy()
import pyoidn as OD
def clean(a):
    a = np.ascontiguousarray(a, 'f4'); out = np.zeros_like(a)
    with OD.Device() as dev:
        dev.commit()
        with OD.Filter(dev, OD.OIDN_FILTER_TYPE_RT_LIGHTMAP) as f: f.set_image('color', a, OD.OIDN_FORMAT_FLOAT3, a.shape[1], a.shape[0]); f.set_image('output', out, OD.OIDN_FORMAT_FLOAT3, a.shape[1], a.shape[0]); f.commit(); f.execute()
    return np.maximum(out, 0)
res = {}
for tag, moon in (('m', True), ('l', False)):
    lights(moon); f_ = clean(bake_img(fo, FWd, FHt, A.spp)); log('floor', tag); w_ = clean(bake_img(wo, 1024, AH, A.spp)); log('walls', tag); s_ = bake_v(so, A.spp); log('solid', tag); res[tag] = (f_, w_, s_)
meta = dict(glass=glass, atlas=[1024, AH]); mx = {}
for tag in 'ml':
    f_, w_, s_ = res[tag]; k = float(max(np.percentile(f_, 99.7), 1e-4)) * 1.05; mx[tag] = k; meta['k' + tag] = round(k, 4)
    for nm, a in (('f', f_), ('w', w_)): Image.fromarray(q8(np.sqrt(np.clip(a / k, 0, 1)))).save(f'{ROOT_}img/{A.place}-{nm}{tag}.webp', quality=90, method=6)
# how lit is the floor, for the guards
def lux(a, k): L = (a * [.35, .5, .25]).sum(2) if False else a.mean(2); s = FP // 2; q = L[:D * 2 * s, :W * 2 * s].reshape(D * 2, s, W * 2, s).mean((1, 3)); return q
lm, ll = lux(res['m'][0], 0), lux(res['l'][0], 0); lm = np.clip(lm / np.percentile(lm, 99) , 0, 1) ** .55; ll = np.clip(ll / np.percentile(ll, 97), 0, 1) ** .6; open(f'{ROOT_}places/{A.place}.lux', 'wb').write(struct.pack('<HH', W * 2, D * 2) + q8(lm).tobytes() + q8(ll).tobytes()); log('lux moon', np.round(np.percentile(lm, [5, 25, 50, 75, 95]), 2), 'lamp', np.round(np.percentile(ll, [5, 25, 50, 75, 95]), 2))
parts = [solidpart('solid', sol, res['m'][2], res['l'][2], mx['m'], mx['l'], cutr)]
for t, f in WF.items():
    f = np.array(f); u, inv = np.unique(f, return_inverse=True); parts.append(part('wall-' + t, WV[u], WN[u], inv.reshape(-1, 3), [('uv', WUV[u].astype('<f4')), ('uv2', np.round(np.clip(UV2[u], 0, 1) * 65535).astype('<u2')), ('tint', q8(WT[u]))]))
write(f'{ROOT_}models/{A.place}.bin', parts, meta)
# what shiny things mirror: the wing seen from its middle
lights(True); [setattr(l, 'hide_render', False) for l in lamps]; [setattr(l.data, 'energy', l.data.energy * .35) for l in lamps]; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'PANO'; cam.data.panorama_type = 'EQUIRECTANGULAR'; r = max(PL['rooms'], key=lambda r: (r['r'][2] - r['r'][0]) * (r['r'][3] - r['r'][1]))['r']; cam.location = (r[0] * .55 + r[2] * .45, -(r[1] * .3 + r[3] * .7), 1.9); cam.rotation_euler = (math.pi / 2, 0, 0); sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.render.resolution_x = 512; sc.render.resolution_y = 256; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.filepath = f'/tmp/{A.place}-env.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(sc.render.filepath); a = np.empty(512 * 256 * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(256, 512, 4)[::-1, :, :3]; Image.fromarray(q8(np.sqrt(np.clip(a / 2, 0, 1)))).save(f'{ROOT_}img/{A.place}-env.webp', quality=88, method=6); log('done')
