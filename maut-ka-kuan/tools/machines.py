"""The motorbike (frame, front end, wheel), the little car, and the riding helmet, all made from maths.
  python machines.py out_dir [bike] [car] [helmet]      (numpy, scipy, scikit-image, bpy for the painted shade)
Same file layout as Lehar Rush (../../lehar-rush/tools/shapes.py). Colour channels: r = light that reaches the spot, b = part * 25.
Parts: 0 paint, 1 rubber, 2 chrome, 3 cast metal, 4 black metal, 5 leather, 6 lamp glass, 7 tail lamp, 8 window glass, 9 white paint"""
import sys, os, math, importlib.util, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('sh', here + '/../../lehar-rush/tools/shapes.py'); S = importlib.util.module_from_spec(sp); sp.loader.exec_module(S)
mir, pch = S.mir, S.pch; pi = math.pi
class Mesh(S.Mesh):
    def ball(s, c, r, part, n=14, m=10): t = np.linspace(0, pi, m); p = np.linspace(0, 2 * pi, n, endpoint=False); s.grid([[[c[0] + r[0] * math.sin(a) * math.cos(b), c[1] + r[1] * math.cos(a), c[2] + r[2] * math.sin(a) * math.sin(b)] for b in p] for a in t], part, close=True)
OUT = sys.argv[1]
def save(M, name, crease=34, far=.5, **ex): V, N, P, G, F = M.out(crease); C = np.zeros((len(V), 4)); C[:, 0] = S.light(V, N, F, 32, far) * 255; C[:, 2] = P * 25; S.write(f'{OUT}/{name}.bin', V, N, C, F, ex)
def lathe(M, prof, part, c=(0, 0, 0), ax='x', n=28, a0=0., a1=2 * pi):
    """prof: [(along the axis, radius)]"""
    full = a1 - a0 > 6.28; t = np.linspace(a0, a1, n, endpoint=not full); R = []
    for h, r in prof: k = {'x': lambda q: (h, r * math.cos(q), r * math.sin(q)), 'y': lambda q: (r * math.sin(q), h, r * math.cos(q)), 'z': lambda q: (r * math.cos(q), r * math.sin(q), h)}[ax]; R.append([np.array(k(q)) + c for q in t])
    M.grid(R, part, close=full)
def bez(P, n=16):
    """smooth path through the points (Catmull-Rom)"""
    P = np.array(P, float); Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); out = []
    for i in range(1, len(Q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): a, b, c, d = Q[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3))
    return np.array(out + [P[-1]])
def box(M, c, s, part, r=.02, e=3, rot=0.):
    """box with rounded edges; rot turns it about the x axis"""
    c, s = np.array(c, float), np.array(s, float) / 2; r = min(r, *s); t = np.linspace(0, pi / 2, e + 1); sec = []
    for sx, sy, a in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 3 * pi / 2)): sec += [(sx * (s[0] - r) + r * math.cos(a + q), sy * (s[1] - r) + r * math.sin(a + q)) for q in t]
    sec = np.array(sec); R = []; zs = [(-s[2] + r - r * math.sin(q), 1 - (1 - math.cos(q)) * r / s[0], 1 - (1 - math.cos(q)) * r / s[1]) for q in t[::-1]] + [(s[2] - r + r * math.sin(q), 1 - (1 - math.cos(q)) * r / s[0], 1 - (1 - math.cos(q)) * r / s[1]) for q in t]
    R.append(np.array([[0, 0, zs[0][0]]] * len(sec)))
    for z, kx, ky in zs: R.append(np.column_stack([sec[:, 0] * kx, sec[:, 1] * ky, np.full(len(sec), z)]))
    R.append(np.array([[0, 0, zs[-1][0]]] * len(sec))); G = np.array(R); ca, sa = math.cos(rot), math.sin(rot); y, z = G[..., 1].copy(), G[..., 2].copy(); G[..., 1] = y * ca - z * sa; G[..., 2] = y * sa + z * ca; M.grid(G + c, part, close=True)
def loft(M, zs, half, part, n=11, pw=.62):
    """body stretched over sections: half(i) -> width, bottom, top; pw = how square"""
    R = []
    for i, z in enumerate(zs):
        w, lo, hi = half(i); m, h = (lo + hi) / 2, (hi - lo) / 2; t = np.linspace(0, pi, n); R.append([[w * math.sin(q) ** pw, m + h * math.copysign(abs(math.cos(q)) ** pw, math.cos(q)), z] for q in t])
    M.grid(mir(R), part, flip=True)
def bike():
    FA, RA, HD = np.array([0, .32, .70]), np.array([0, .32, -.66]), np.array([0, .88, .40])
    for lod in (0, 1):
        q = lod == 0; M = Mesh(); n = 9 if q else 5
        # frame
        T = lambda p, r, part, k=6, m=n: M.tube(bez(p, k if q else 2), r, part, m)
        T([HD, [0, .60, .30], [0, .24, .24]], .019, 4); T([HD + [0, .0, -.03], [0, .80, .05], [0, .74, -.24], [0, .70, -.36]], .019, 4)
        for s in (1, -1):
            T([[s * .03, .24, .24], [s * .10, .17, .12], [s * .11, .17, -.20], [s * .10, .30, -.32], [s * .10, .68, -.34]], .014, 4); T([[s * .10, .33, -.30], [s * .085, .32, -.50], RA + [s * .085, 0, 0]], .017, 4); T([[s * .09, .70, -.30], [s * .105, .72, -.62], [s * .10, .70, -.80]], .013, 4)
            # rear springs
            a, b = np.array([s * .125, .69, -.52]), RA + [s * .115, .02, .02]; M.tube([a, b], .013, 2, 7)
            if q: t = np.linspace(.12, .78, 90); M.tube([a + (b - a) * u + [.030 * math.cos(u * 62), .008 * math.sin(u * 62), .030 * math.sin(u * 62)] for u in t], .0065, 2, 5)
            else: M.tube([a + (b - a) * .1, a + (b - a) * .8], .032, 2, 6)
            M.tube([[s * .12, .235, .02], [s * .25, .235, .02]], .017, 1, 8 if q else 5)      # foot pegs
        # engine: two cases, a finned barrel leaning forward, head, carburettor
        lathe(M, [(-.105, .001), (-.105, .06), (-.10, .105), (-.085, .118), (.085, .118), (.10, .105), (.105, .06), (.105, .001)], 3, (0, .29, .10), n=30 if q else 14); lathe(M, [(-.10, .001), (-.10, .05), (-.09, .085), (.09, .085), (.10, .05), (.10, .001)], 3, (0, .29, -.13), n=24 if q else 12); box(M, [0, .29, -.02], [.15, .17, .30], 3, .02, 2 if q else 1)
        for s in (1, -1): lathe(M, [(s * .104, .001), (s * .112, .045), (s * .104, .062)][::s], 2, (0, .29, .10), n=20 if q else 10)
        ax = np.array([0, math.cos(.18), math.sin(.18)]); nf = 11 if q else 5
        for i in range(nf): k = i / (nf - 1); box(M, np.array([0, .405, .125]) + ax * (.02 + k * .19), [.185 if k < .72 else .205, .0085 if q else .02, .185 if k < .72 else .205], 3, .004, 1, .18)
        box(M, np.array([0, .405, .125]) + ax * .11, [.12, .22, .12], 3, .01, 1, .18); box(M, np.array([0, .405, .125]) + ax * .235, [.13, .045, .17], 3, .015, 2 if q else 1, .18); M.tube([[0, .55, .09], [0, .56, -.02], [0, .56, -.05]], [.03, .03, .035], 3, 10 if q else 6); lathe(M, [(-.03, .001), (-.03, .05), (.03, .05), (.03, .001)], 2, (0, .56, -.09), 'z', 16 if q else 8)
        # exhaust: pipe round the front, long open megaphone (a well bike has no silencer)
        T([[-.03, .57, .22], [-.06, .56, .31], [-.10, .42, .34], [-.125, .22, .27], [-.135, .17, .08], [-.15, .19, -.20]], .021, 2, 8, 12 if q else 6); M.tube([[-.15, .19, -.20], [-.155, .22, -.42], [-.165, .275, -.86], [-.166, .28, -.90]], [.024, .036, .052, .050], 2, 16 if q else 7); M.tube([[-.166, .279, -.895], [-.166, .280, -.902]], [.043, .043], 1, 12 if q else 6)
        # tank, seat, side boxes, rear guard
        z = np.linspace(-.13, .37, 22 if q else 9); w = pch([-.13, -.09, .02, .2, .32, .37], [.015, .085, .125, .148, .115, .015], z); hi = pch([-.13, -.08, .05, .2, .31, .37], [.80, .845, .90, .925, .90, .835], z); lo = pch([-.13, 0, .2, .37], [.765, .755, .745, .79], z); loft(M, z, lambda i: (w[i], lo[i], hi[i]), 0, 17 if q else 9, .7); lathe(M, [(.0, .030), (.02, .030), (.026, .022), (.026, .001)], 2, (0, .912, .14), 'y', 18 if q else 8)
        z = np.linspace(-.74, -.10, 24 if q else 9); w = pch([-.74, -.70, -.5, -.2, -.10], [.02, .10, .135, .10, .05], z); hi = pch([-.74, -.68, -.5, -.3, -.10], [.79, .835, .82, .80, .82], z); lo = pch([-.74, -.5, -.10], [.745, .735, .75], z); loft(M, z, lambda i: (w[i], lo[i], hi[i]), 5, 15 if q else 8, .55)
        for s in (1, -1): box(M, [s * .115, .56, -.20], [.05, .20, .24], 0, .025, 3 if q else 1)
        def guard(c, a0, a1, R, w, part): t = np.linspace(a0, a1, 26 if q else 9); u = np.linspace(-1, 1, 9 if q else 5); M.grid([[[w * k, c[1] + (R - .028 * k * k) * math.sin(a), c[2] + (R - .028 * k * k) * math.cos(a)] for k in u] for a in t], part); M.grid([[[w * k, c[1] + (R - .034 - .028 * k * k) * math.sin(a), c[2] + (R - .034 - .028 * k * k) * math.cos(a)] for k in u] for a in t], part, flip=True)
        guard(RA, 1.05, 3.05, .385, .075, 0); box(M, [0, .62, -.985], [.07, .05, .03], 7, .012, 2); box(M, [0, .53, -1.03], [.17, .11, .008], 9, .003, 1)
        T([[.095, .30, -.10], [.10, .345, -.30], [.095, .37, -.62], [.09, .33, -.72]], .016, 4)      # chain guard
        save(M, f'bike{lod}', steer=dict(p=HD.tolist(), a=((HD - FA) / np.linalg.norm(HD - FA)).tolist()), front=FA.tolist(), rear=RA.tolist(), r=.32)
        # front end, turns with the bar
        M = Mesh(); ax = (HD - FA) / np.linalg.norm(HD - FA); fw = np.array([0, .10, .045])
        for s in (1, -1):
            a = FA + [s * .085, 0, 0]; b = HD + [s * .085, .06, .035]; M.tube([a + (b - a) * -.03, a + (b - a) * .50], .025, 3, 10 if q else 6); M.tube([a + (b - a) * .45, b], .017, 2, 9 if q else 5)
            M.tube(bez([[0, .985, .405], [s * .10, .99, .41], [s * .17, 1.06, .37], [s * .30, 1.075, .30], [s * .36, 1.07, .26]], 5 if q else 2), .0125, 2, 8 if q else 5); M.tube([[s * .27, 1.076, .315], [s * .395, 1.068, .238]], .0185, 1, 10 if q else 6); M.tube([[s * .25, 1.07, .35], [s * .37, 1.06, .305]], .006, 2, 5)
            if q: lathe(M, [(s * .10, .001), (s * .10, .032), (s * .115, .032), (s * .122, .001)][::s], 2, (0, .32, .70), n=14)
        for k in (.02, -.10): box(M, HD + ax * k + [0, .02, .03], [.21, .028, .07], 3, .012, 2 if q else 1, -.5)
        c = (0, .865, .535); lathe(M, [(-.12, .001), (-.115, .03), (-.08, .066), (-.03, .086), (.03, .092), (.045, .094)], 0, c, 'z', 28 if q else 12); lathe(M, [(.043, .096), (.056, .096), (.056, .083)], 2, c, 'z', 28 if q else 12); lathe(M, [(.048, .086), (.062, .06), (.070, .001)], 6, c, 'z', 24 if q else 10); lathe(M, [(0, .045), (.02, .045), (.024, .001)], 9, (0, .955, .45), 'y', 18 if q else 8); guard(FA, .35, 2.55, .375, .055, 0)
        for s in (1, -1): M.tube([FA + [s * .07, 0, 0], FA + [s * .058, .36 * math.sin(1.9), .36 * math.cos(1.9)]], .006, 2, 5)
        save(M, f'fork{lod}')
        # wheel: tyre with blocks cut in it, rim, spokes, hub
        M = Mesh(); nt = 120 if q else 26; a = np.linspace(0, 2 * pi, nt, endpoint=False); u = np.linspace(-2.35, 2.35, 15 if q else 7); G = []
        for i, t in enumerate(a):
            row = []
            for k in u: tread = (.006 if (i // 2 + (1 if k > 0 else 0)) % 2 else 0) * (abs(k) < 1.25) * (abs(k) > .12) if q else 0; r = .046 - tread; row.append([r * math.sin(k) * .96, (.274 + r * math.cos(k)) * math.sin(t), (.274 + r * math.cos(k)) * math.cos(t)])
            G.append(row)
        G.append(G[0]); M.grid(G, 1); lathe(M, [(-.036, .248), (-.030, .236), (-.012, .226), (.012, .226), (.030, .236), (.036, .248), (.030, .253), (.0, .240), (-.030, .253), (-.036, .248)], 2, n=60 if q else 24); lathe(M, [(-.06, .001), (-.06, .055), (-.05, .062), (-.02, .034), (.02, .034), (.045, .075), (.06, .075), (.06, .001)], 3, n=26 if q else 10)
        ns = 36 if q else 12
        for i in range(ns): s = 1 if i % 2 else -1; b = i / ns * 2 * pi; c = b + (.42 if i % 4 < 2 else -.42); M.tube([[s * .048, .055 * math.sin(c), .055 * math.cos(c)], [s * .008, .230 * math.sin(b), .230 * math.cos(b)]], .0026 if q else .005, 2, 4 if q else 3, False)
        save(M, f'wheel{lod}', far=.2)
def car():
    M = Mesh(); L = 1.62; z = np.linspace(-L, L, 60); wd = pch([-1.62, -1.5, -1, 0, 1, 1.45, 1.62], [.60, .68, .71, .72, .70, .66, .56], z); sill = pch([-1.62, -1.45, -1.2, 1.2, 1.45, 1.62], [.34, .24, .20, .20, .25, .36], z); belt = pch([-1.62, -1.5, -1.2, -.3, .55, .8, 1.35, 1.55, 1.62], [.70, .82, .86, .85, .84, .83, .74, .66, .56], z)
    rows = []
    for i in range(len(z)):
        w, a, b = wd[i], sill[i], belt[i]; rows.append(S.dense(np.array([[0, a, z[i]], [w - .06, a, z[i]], [w - .01, a + .05, z[i]], [w, a + (b - a) * .55, z[i]], [w - .015, a + (b - a) * .62, z[i]], [w - .045, b - .025, z[i]], [w - .08, b, z[i]]]), (2, 2, 4, 1, 3, 2)))
    M.grid(mir(rows), 0)
    top = lambda i, xi: [[x, belt[i] + .035 * (1 - (x / wd[i]) ** 2) if xi == 0 else belt[i], z[i]] for x in np.linspace(0, wd[i] - .08, 8)]
    ho = [i for i in range(len(z)) if z[i] > .60]; tr = [i for i in range(len(z)) if z[i] < -1.28]; M.grid(mir([top(i, 0) for i in ho]), 0, flip=True); M.grid(mir([top(i, 0) for i in tr]), 0, flip=True)
    for e, i in ((1, -1), (-1, 0)): r = np.array(mir([rows[i]])[0]); cen = np.array([0, (sill[i] + belt[i]) / 2, z[i] + e * .02]); M.grid(np.stack([r, r * .5 + cen * .5 + [0, 0, e * .012], np.tile(cen, (len(r), 1))]), 0, flip=e < 0)
    # inside: tub, seats, dash, wheel
    box(M, [0, .32, -.32], [1.26, .06, 1.9], 4, .02, 1); box(M, [0, .62, .58], [1.24, .36, .12], 4, .03, 2); box(M, [0, .58, -1.24], [1.22, .5, .10], 4, .03, 2)
    for s in (1, -1): box(M, [s * .33, .48, -.28], [.46, .20, .48], 5, .06, 3); box(M, [s * .33, .82, -.56], [.44, .62, .14], 5, .06, 3, -.18); box(M, [s * .625, .56, -.35], [.03, .50, 1.75], 4, .01, 1)
    a = np.linspace(0, 2 * pi, 25); M.tube([[-.33 + .17 * math.cos(t), .86 + .15 * math.sin(t), .33 - .08 * math.sin(t)] for t in a], .014, 1, 7, False); M.tube([[-.33, .86, .33], [-.33, .74, .52]], .02, 1, 6)
    # roof and pillars, open side windows
    rz = np.linspace(-1.12, .26, 16); rx = np.linspace(0, 1, 9); ry = pch([-1.12, -.9, -.4, .1, .26], [1.29, 1.335, 1.36, 1.34, 1.30], rz); rw = pch([-1.12, -.4, .26], [.51, .545, .515], rz); M.grid(mir([[[rw[i] * k, ry[i] + .03 * (1 - k ** 3), rz[i]] for k in rx] for i in range(16)]), 0, flip=True); M.grid(mir([[[rw[i] * k, ry[i] - .025, rz[i]] for k in rx] for i in range(16)]), 4)
    for s in (1, -1):
        M.tube([[s * rw[i], ry[i], rz[i]] for i in range(16)], .026, 0, 8); M.tube([[s * .625, .84, .72], [s * .515, 1.30, .26]], .030, 0, 8); M.tube([[s * .64, .86, -1.36], [s * .51, 1.29, -1.12]], .042, 0, 8); M.tube([[s * .655, .86, -.42], [s * .545, 1.345, -.42]], .026, 4, 8)
        M.tube(bez([[s * .66, .855, .74], [s * .665, .862, 0], [s * .665, .865, -.7], [s * .655, .86, -1.36]], 6), .014, 2, 6)
        box(M, [s * .70, .60, -.42], [.02, .02, .10], 2, .008, 1); M.tube([[s * .62, .87, .56], [s * .74, .92, .55]], .010, 2, 5); M.ball([s * .77, .93, .55], [.055, .045, .035], 0, 12, 8)
        for zc in (1.02, -.98):      # wheel arches
            t = np.linspace(-.12, pi + .12, 22); y = lambda q: .29 + .335 * math.sin(q); M.tube([[s * (.712 if zc < 0 else .702), y(q), zc + .335 * math.cos(q)] for q in t], .020, 0, 7); x = s * (.722 if zc < 0 else .712); M.grid([[[x, .20 + (y(q) - .20) * k, zc + .33 * math.cos(q) * (1 if k else 1)] for k in (0, .5, 1)] for q in t], 1, flip=s > 0)
        for zz, p, r in ((1.585, 6, .088), (-1.615, 7, .055)): e = 1 if zz > 0 else -1; c = (s * .43, .60, zz - e * (.02 if e > 0 else 0)); lathe(M, [(0, r * 1.16), (e * .035, r * 1.12), (e * .04, r)][::e], 2, c, 'z', 22); lathe(M, [(e * .02, r), (e * .055, r * .7), (e * .065, .001)][::e], p, c, 'z', 20)
    M.grid([[[-.60, .855, .71], [.60, .855, .71]], [[-.50, 1.30, .27], [.50, 1.30, .27]]], 8); M.grid([[[-.62, .87, -1.34], [.62, .87, -1.34]], [[-.49, 1.29, -1.13], [.49, 1.29, -1.13]]], 8, flip=True)
    box(M, [0, .62, 1.60], [.56, .13, .03], 1, .01, 1)
    for i in range(4): box(M, [0, .575 + i * .03, 1.617], [.54, .009, .012], 2, .003, 1)
    for e in (1, -1): M.tube(bez([[-.66, .40, e * 1.50], [-.5, .40, e * 1.66], [0, .40, e * 1.69], [.5, .40, e * 1.66], [.66, .40, e * 1.50]], 6), .042, 2, 10); box(M, [0, .47, e * 1.70], [.36, .10, .008], 9, .002, 1)
    for k in (-.9, -.35, .1): M.tube([[-.50, 1.43, k], [.50, 1.43, k]], .013, 2, 6)
    for s in (1, -1): M.tube([[s * .5, 1.43, .12], [s * .5, 1.43, -.92]], .013, 2, 6); [M.tube([[s * .5, 1.34, k], [s * .5, 1.43, k]], .010, 2, 5) for k in (-.8, 0)]
    for x in (-.36, -.12, .12, .36): lathe(M, [(-.05, .001), (-.04, .05), (.0, .068), (.012, .070)], 2, (x, 1.46, .16), 'z', 18); lathe(M, [(.0, .064), (.02, .04), (.026, .001)], 6, (x, 1.46, .16), 'z', 16)
    save(M, 'car', 32, .7, wheels=[[.63, .29, 1.02], [.63, .29, -.98]])
    M = Mesh(); lathe(M, [(-.075, .001), (-.075, .15), (-.08, .19), (-.085, .235), (-.075, .275), (-.05, .29), (.05, .29), (.075, .275), (.085, .235), (.08, .19), (.07, .185)], 1, n=48); lathe(M, [(.066, .19), (.074, .188), (.055, .165), (.045, .10), (.06, .07), (.085, .05), (.088, .001)], 2, n=36); [lathe(M, [(.05, .022), (.058, .020), (.058, .001)], 4, (0, .13 * math.sin(k * pi / 4), .13 * math.cos(k * pi / 4)), n=10) for k in range(8)]; save(M, 'cwheel', far=.2)
def helmet():
    M = Mesh(); a = np.linspace(-pi, pi, 45); R = []       # shell: open at the face, down over the ears
    for k in np.linspace(0, 1, 18):
        row = []
        for t in a: f = max(0, math.cos(t)); face = 1 / (1 + math.exp(-(f - .52) * 14)); el = pi / 2 - k * (pi / 2 + .55 - face * (.55 + pi / 2 - .98)); row.append([math.cos(el) * math.sin(t), math.sin(el), math.cos(el) * math.cos(t)])
        R.append(row)
    R = np.array(R); s = np.array([.125, .142, .147]); M.grid(R * s, 0, flip=True); M.grid(R * s * .93, 5); e = R[-1] * s * .97; M.tube(list(e[:-1]) + [e[0]], .008, 1, 6, False)
    g = [[.118 * math.sin(t), .030 + .012 * math.cos(t * 6) * 0, .128 * math.cos(t) + .008] for t in np.linspace(-1.25, 1.25, 20)]      # goggles pushed up on the shell
    t = np.linspace(-pi, pi, 40); M.tube([[.130 * math.sin(q), .062 - .028 * math.cos(q) * -1, .152 * math.cos(q)] for q in t], .010, 1, 6, False)
    for s_ in (1, -1): lathe(M, [(0, .040), (.022, .038), (.026, .031)], 2, (s_ * .043, .088, .128), 'z', 20); lathe(M, [(.014, .034), (.024, .02), (.027, .001)], 8, (s_ * .043, .088, .128), 'z', 18)
    save(M, 'helmet', 40, .1)
if __name__ == '__main__':
    for f in sys.argv[2:] or ['bike', 'car', 'helmet']: globals()[f]()
