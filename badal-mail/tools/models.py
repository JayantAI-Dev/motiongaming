"""The train of Badal Mail, built from curves and baked in Blender with the workshop made for Garuda Squadron.
  pip install bpy ; python models.py out_dir [name ...]
Front points to -z, y is up from the top of the rail, metres. Paint slots: 0 body, 1 cream, 2 red, 3 black, 4 glass, 5 glow, 6 steel, 7 hole, 8 brass, 9 wood, 10 seat."""
import sys, os, math, importlib.util, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); q = importlib.util.spec_from_file_location('gm', here + '/../../garuda-squadron/tools/models.py'); G = importlib.util.module_from_spec(q); q.loader.exec_module(G)
M, loft, cyl, box, ball, ring, rx, ry, rz = G.M, G.loft, G.cyl, G.box, G.ball, G.ring, G.rx, G.ry, G.rz
PRI, SEC, ACC, DARK, GLASS, GLOW, STEEL, HOLE, BRASS, WOOD, SEAT = range(11)
def parts(P, **meta): return dict(parts=P, meta=dict(engines=[], er=0, tip=[0, 0, 0], len=9, **meta))
def pipe(P, r, slot, m=8):
    o = M()
    for a, b in zip(P[:-1], P[1:]): o.join(cyl(a, b, r, r, slot, m)); o.join(ball(b, r * 1.02, slot, 8))
    return o
def wheel(R, x, w=.10, spokes=10, slot=ACC, weight=True):
    """one spoked wheel in the y-z plane at distance x from the middle, axle at the origin"""
    o = M(); s = 1 if x > 0 else -1; a = np.arange(40) / 40 * 2 * np.pi
    o.join(ring((x, 0, 0), R - .045, .045, STEEL, 40, 8, 'x', w / .09)); o.join(ring((x - s * w * .55, 0, 0), R - .015, .035, STEEL, 40, 6, 'x', .5)); o.join(ring((x, 0, 0), R - .11, .035, slot, 40, 6, 'x', 1.2)); o.join(cyl((x - w * .8, 0, 0), (x + w * .8, 0, 0), R * .2, R * .2, slot, 18)); o.join(cyl((x + s * w * .7, 0, 0), (x + s * w * 1.0, 0, 0), R * .10, R * .09, STEEL, 12))
    for i in range(spokes): t = i / spokes * 2 * math.pi; c, d = math.cos(t), math.sin(t); o.join(cyl((x, c * R * .16, d * R * .16), (x, c * (R - .09), d * (R - .09)), .034, .026, slot, 6))
    if weight: o.join(loft([(-.03, 0, .3 * R / .5, .13, .10, 2.6), (.03, 0, .3 * R / .5, .13, .10, 2.6)], slot, 18, 1), rot=ry(math.pi / 2) @ np.eye(3), at=(x + s * .01, -R * .62, 0))
    return o
def axle(R, spokes, weight=True, gx=.52):
    o = M(); o.join(wheel(R, gx, spokes=spokes, weight=weight)); o.join(wheel(R, -gx, spokes=spokes, weight=weight)); o.join(cyl((-gx, 0, 0), (gx, 0, 0), .06, .06, STEEL, 12))
    if weight:
        for s in (1, -1): o.join(cyl((s * gx, .19 * (1 if s > 0 else 0), .19 * (0 if s > 0 else 1)), (s * (gx + .21), .19 * (1 if s > 0 else 0), .19 * (0 if s > 0 else 1)), .05, .05, STEEL, 10))
    return o
def loco():
    b = M(); by = 1.86; br = .60                                         # boiler axis and radius
    b.join(loft([(-2.62, by, br, br, br, 2), (.95, by, br + .02, br + .02, br + .02, 2)], PRI, 48, 1, (0, 0))); b.join(loft([(-3.62, by, .60, .60, .60, 2), (-3.58, by, .645, .645, .645, 2), (-2.62, by, .645, .645, .645, 2)], DARK, 48, 1, (1, 1)))
    b.join(loft([(-3.70, by, .20, .20, .20, 2), (-3.68, by, .44, .44, .44, 2), (-3.60, by, .50, .50, .50, 2)], DARK, 40, 1)); b.join(ring((0, by, -3.62), .52, .035, STEEL, 48, 8)); b.join(cyl((0, by, -3.70), (0, by, -3.80), .07, .05, BRASS, 14)); b.join(cyl((-.20, by, -3.78), (.20, by, -3.78), .018, .018, STEEL, 8)); b.join(cyl((0, by - .2, -3.76), (0, by + .2, -3.76), .018, .018, STEEL, 8)); b.join(box((.40, by, -3.66), (.30, .06, .05), STEEL, .01)); 
    for z in (-2.60, -1.72, -.84, .04): b.join(ring((0, by, z), br + .012, .022, BRASS, 48, 6, 'z', 1.5))
    b.join(loft([(-3.55, 1.06, .56, .22, .16, 4), (-2.7, 1.06, .56, .22, .16, 4)], DARK, 24, 1))                                                 # saddle
    # chimney, dome, sand box, safety valves, whistle
    c = [(0, .36), (.10, .27), (.22, .235), (.80, .225), (.92, .25), (1.02, .31), (1.10, .315), (1.13, .27)]
    for (h0, r0), (h1, r1) in zip(c[:-1], c[1:]): b.join(cyl((0, by + .56 + h0, -3.12), (0, by + .56 + h1, -3.12), r0, r1, BRASS if h0 > .9 else DARK, 28, False))
    b.join(cyl((0, by + 1.69, -3.12), (0, by + 1.45, -3.12), .27, .2, HOLE, 28))
    def dome(z, r, h, slot):
        o = M(); o.join(cyl((0, by + br - .10, z), (0, by + br + .04, z), r * 1.25, r * 1.02, slot, 32, False)); o.join(cyl((0, by + br + .04, z), (0, by + br + h, z), r, r * .98, slot, 32, False)); o.join(ball((0, by + br + h, z), r * .985, slot, 32, (1, .8, 1))); return o
    b.join(dome(-1.25, .29, .24, BRASS)); b.join(dome(-2.15, .22, .16, PRI)); 
    for s in (1, -1): b.join(cyl((s * .09, by + br - .05, -.30), (s * .09, by + br + .34, -.30), .055, .05, BRASS, 14)); b.join(ball((s * .09, by + br + .36, -.30), .055, BRASS, 12)); b.join(pipe([(s * .20, by + br + .02, -2.15), (s * .56, by + .30, -2.1), (s * .60, by - .3, -2.05), (s * .56, 1.05, -1.95)], .022, STEEL))
    b.join(cyl((.22, by + br - .1, .55), (.22, by + br + .34, .55), .035, .035, BRASS, 10)); b.join(cyl((.22, by + br + .30, .55), (.22, by + br + .52, .55), .06, .055, BRASS, 14)); b.join(ball((.22, by + br + .54, .55), .05, BRASS, 10))
    for s in (1, -1):                                                 # rails and pipes along the boiler
        b.join(cyl((s * .66, by + .26, -3.4), (s * .66, by + .26, .95), .018, .018, STEEL, 8)); [b.join(cyl((s * .60, by + .235, z), (s * .67, by + .26, z), .022, .022, BRASS, 8)) for z in (-3.3, -2.4, -1.5, -.6, .3)]; b.join(pipe([(s * .30, by + .55, .4), (s * .50, by + .40, -.2), (s * .52, by + .38, -1.6), (s * .66, by - .1, -1.75)], .028, BRASS))
        b.join(box((s * .86, 1.62, -.28), (.42, .98, 2.5), PRI, .05)); b.join(box((s * .86, 2.13, -.28), (.46, .05, 2.54), DARK, .01)); b.join(cyl((s * .86, 2.13, -1.1), (s * .86, 2.22, -1.1), .10, .10, BRASS, 16))          # side tanks
        for y, h in ((1.18, .02), (2.02, .02)): b.join(box((s * 1.075, y, -.28), (.012, h, 2.36), SEC, .003))
        for z in (-1.45, .89): b.join(box((s * 1.075, 1.60, z), (.012, .86, .02), SEC, .003))
        for z in np.linspace(-1.4, .85, 12):
            for y in (1.145, 2.085): b.join(ball((s * 1.07, y, z), .013, PRI, 6))
    # frame, running board, buffer beams, cowcatcher
    b.join(box((0, .74, -.25), (.86, .38, 7.0), DARK, .02)); b.join(box((0, 1.08, -.35), (2.16, .06, 6.6), DARK, .01))
    for s in (1, -1): b.join(box((s * 1.085, 1.05, -.35), (.03, .13, 6.6), ACC, .008)); b.join(box((s * .93, .62, -3.05 + .15), (.30, .05, .34), DARK, .01)); b.join(box((s * .93, .36, -2.9), (.30, .05, .34), DARK, .01)); b.join(box((s * .80, .68, -2.9), (.03, .7, .3), DARK, .01)); b.join(box((s * .98, .60, 2.35), (.26, .05, .4), DARK, .01)); b.join(box((s * .98, .32, 2.35), (.26, .05, .4), DARK, .01)); b.join(box((s * .87, .66, 2.35), (.03, .74, .36), DARK, .01))
    b.join(box((0, .92, -3.72), (2.16, .46, .10), ACC, .02)); b.join(box((0, .92, 3.28), (2.16, .46, .10), ACC, .02)); b.join(box((0, .92, -3.78), (1.96, .30, .02), SEC, .005)) if 0 else None
    for s in (1, -1):
        for z, d in ((-3.77, -1), (3.33, 1)): b.join(cyl((s * .72, .92, z), (s * .72, .92, z + d * .18), .09, .07, DARK, 16)); b.join(cyl((s * .72, .92, z + d * .18), (s * .72, .92, z + d * .30), .05, .05, STEEL, 12)); b.join(cyl((s * .72, .92, z + d * .30), (s * .72, .92, z + d * .34), .16, .15, STEEL, 22))
    b.join(cyl((0, .88, -3.77), (0, .88, -4.0), .06, .05, STEEL, 12)); b.join(ring((0, .82, -4.05), .07, .025, STEEL, 16, 6, 'x'))
    for i in range(-5, 6): x = i * .19; b.join(cyl((x, .66, -3.78), (x * 1.0, .12, -4.28 + abs(i) * .07), .026, .022, ACC if i % 2 else SEC, 7))
    b.join(cyl((-.98, .13, -3.93), (0, .13, -4.29), .035, .035, DARK, 8)); b.join(cyl((.98, .13, -3.93), (0, .13, -4.29), .035, .035, DARK, 8)); b.join(box((0, .66, -3.80), (2.0, .08, .06), DARK, .01))
    # headlamp, small lamps
    b.join(box((0, by + .74, -3.62), (.36, .06, .40), DARK, .01)); b.join(cyl((0, by + .95, -3.86), (0, by + .95, -3.46), .20, .17, DARK, 28)); b.join(ring((0, by + .95, -3.86), .19, .028, BRASS, 32, 8)); b.join(cyl((0, by + .95, -3.875), (0, by + .95, -3.84), .17, .17, GLOW, 28)); b.join(cyl((0, by + 1.13, -3.66), (0, by + 1.24, -3.66), .05, .07, DARK, 12))
    for s in (1, -1): b.join(box((s * .84, 1.24, -3.62), (.15, .2, .16), DARK, .02)); b.join(cyl((s * .84, 1.25, -3.72), (s * .84, 1.25, -3.69), .055, .055, GLOW, 14))
    # cylinders, slide bars, valve gear
    for s in (1, -1):
        b.join(cyl((s * .86, .60, -3.30), (s * .86, .60, -2.55), .235, .235, PRI, 28)); b.join(cyl((s * .86, .60, -3.36), (s * .86, .60, -3.29), .17, .245, STEEL, 28)); b.join(cyl((s * .86, .60, -2.56), (s * .86, .60, -2.50), .245, .17, STEEL, 28)); b.join(box((s * .84, .90, -2.92), (.34, .22, .7), DARK, .04)); b.join(cyl((s * .86, .93, -3.38), (s * .86, .93, -2.46), .07, .07, STEEL, 14))
        for y in (.52, .68): b.join(box((s * .86, y, -2.12), (.07, .03, .84), STEEL, .006))
        b.join(box((s * .86, .60, -1.68), (.10, .34, .05), DARK, .01))
    # cab: open sides, round windows ahead, a long curved roof
    for s in (1, -1):
        b.join(box((s * 1.06, 1.56, 1.62), (.045, .98, 1.32), PRI, .01)); b.join(box((s * 1.06, 1.56, 2.92), (.045, .98, .5), PRI, .01)); [b.join(box((s * 1.06, 2.50, z), (.06, .92, .07), PRI, .01)) for z in (1.0, 2.26, 3.14)]; b.join(box((s * 1.06, 2.92, 2.07), (.05, .10, 2.2), PRI, .01)); b.join(box((s * 1.09, 2.06, 1.62), (.10, .04, 1.32), WOOD, .01)); b.join(cyl((s * 1.12, 1.15, 2.28), (s * 1.12, 2.1, 2.28), .016, .016, BRASS, 8)); b.join(cyl((s * 1.12, 1.15, 2.66), (s * 1.12, 2.1, 2.66), .016, .016, BRASS, 8))
        b.join(box((s * 1.088, 1.56, 1.62), (.012, .62, .98), SEC, .003)); b.join(box((s * 1.092, 1.56, 1.62), (.014, .57, .93), PRI, .003)); b.join(cyl((s * .62, 2.50, .985), (s * .62, 2.50, .955), .17, .17, GLASS, 24)); b.join(ring((s * .62, 2.50, .955), .17, .02, BRASS, 28, 6)); b.join(cyl((s * .55, 2.5, 3.165), (s * .55, 2.5, 3.195), .16, .16, GLASS, 20)); b.join(ring((s * .55, 2.5, 3.195), .16, .02, BRASS, 24, 6))
    b.join(box((0, 2.0, 1.0), (2.14, 1.9, .05), PRI, .01)); b.join(box((0, 2.42, 3.15), (2.14, 1.1, .05), PRI, .01)); b.join(box((0, 1.12, 2.0), (2.1, .06, 2.3), WOOD, .01))
    b.join(loft([(.72, 2.98, 1.20, .30, .03, 2.3), (3.38, 2.98, 1.20, .30, .03, 2.3)], DARK, 40, 1)); b.join(box((0, 3.30, 2.0), (.6, .06, .8), DARK, .02)); [b.join(cyl((s * 1.19, 2.965, .72), (s * 1.19, 2.965, 3.38), .025, .025, BRASS, 8)) for s in (1, -1)]
    b.join(box((0, 1.65, 1.12), (.9, 1.0, .2), DARK, .04)); b.join(cyl((0, 1.55, 1.23), (0, 1.55, 1.26), .20, .20, GLOW, 20)); b.join(cyl((-.3, 2.25, 1.24), (-.3, 2.25, 1.27), .10, .10, SEC, 18)); b.join(cyl((.3, 2.25, 1.24), (.3, 2.25, 1.27), .10, .10, SEC, 18)); b.join(cyl((0, 2.3, 1.24), (0, 2.3, 1.27), .13, .13, SEC, 18)); b.join(pipe([(-.5, 2.0, 1.2), (.1, 2.0, 1.25), (.5, 2.1, 1.2)], .025, BRASS))
    b.join(box((0, 1.55, 2.98), (2.0, .95, .5), PRI, .03)); r = np.random.default_rng(3)
    for i in range(46): b.join(ball((r.uniform(-.85, .85), 2.05 + r.uniform(-.03, .10), 2.98 + r.uniform(-.17, .17)), r.uniform(.06, .12), HOLE, 5))
    R = .50; crank = .19; P = {'body': (b, [0, 0, 0]), 'drive': (axle(R, 12), [0, 0, 0]), 'small': (axle(.31, 9, False), [0, 0, 0])}
    rod = M(); rod.join(box((0, 0, 0), (.05, .085, 2.5), STEEL, .015)); [rod.join(cyl((-.045, 0, z), (.045, 0, z), .095, .095, STEEL, 18)) for z in (-1.2, 0, 1.2)]; P['rod'] = (rod, [0, 0, 0])
    con = M(); con.join(loft([(0, 0, .024, .05, .05, 4), (1.52, 0, .024, .065, .065, 4)], STEEL, 16, 1)); [con.join(cyl((-.04, 0, z), (.04, 0, z), r_, r_, BRASS, 18)) for z, r_ in ((0, .07), (1.52, .10))]; P['con'] = (con, [0, 0, 0])
    cr = M(); cr.join(cyl((0, 0, -1.05), (0, 0, 0), .035, .035, STEEL, 12)); cr.join(box((0, 0, .02), (.12, .15, .22), STEEL, .02)); P['cross'] = (cr, [0, 0, 0])
    pl = M()                                                            # the snow plough: two curved blades that meet in front
    for s in (1, -1):
        V, F = [], []
        for i in range(13):
            u = i / 12
            for j in range(9): v = j / 8; y = .08 + 1.5 * v; back = (1 - v) ** 2 * .55; V.append((s * (1.32 * u + .02), y, -5.0 + 1.35 * u ** .9 + .0 * v - back * .6 + .42 * v * v))
        for i in range(12):
            for j in range(8): k = i * 9 + j; f = (k, k + 9, k + 10, k + 1); F.append(f if s > 0 else f[::-1])
        n = len(V); V = V + [(x * .97, y, z + .05) for x, y, z in V]; F = F + [tuple(a + n for a in f[::-1]) for f in F]
        o = M(); o.add(V, F, ACC); pl.join(o); pl.join(cyl((s * .7, .8, -4.1), (s * .7, .9, -3.7), .05, .05, DARK, 8))
    pl.join(box((0, .84, -4.92), (.05, 1.5, .10), DARK, .02)); P['plough'] = (pl, [0, 0, 0])
    return parts(P, chimney=[0, by + 1.72, -3.12], whistle=[.22, by + br + .6, .55], valve=[0, by + br + .42, -.3], lamp=[0, by + .95, -3.9], drive=[-1.2, 0, 1.2], small=[-2.55, 2.45], R=R, crank=crank, cx=.73, front=-4.3, back=3.67, cyl=[.86, .60])
def bogie():
    o = M()
    for s in (1, -1):
        o.join(box((s * .70, .44, 0), (.06, .16, 1.7), DARK, .02)); [o.join(box((s * .74, .36, z), (.12, .2, .2), DARK, .03)) for z in (-.55, .55)]
        for z in (-.55, .55):
            for k in range(3): o.join(ring((s * .74, .50 + k * .05, z), .05, .016, STEEL, 12, 6, 'y'))
    o.join(box((0, .52, 0), (1.4, .10, .5), DARK, .02)); return o
def coach(kind='second'):
    """wooden hill coach, open verandahs at both ends, real window openings so you can see through"""
    b = M(); L = 8.8; h = L / 2; W = 1.10; f = .82; v = .85; hz = h - v; lo, hi, top = 1.52, 2.32, 2.62; n = 7; pitch = (2 * hz) / n
    b.join(box((0, f - .06, 0), (2.16, .12, L), DARK, .02)); [b.join(box((s * .95, f - .18, 0), (.08, .16, L - .3), DARK, .01)) for s in (1, -1)]; b.join(box((0, f - .30, .2), (.9, .28, 1.6), DARK, .03)); b.join(cyl((-.6, f - .30, -1.4), (.6, f - .30, -1.4), .17, .17, DARK, 18))
    for s in (1, -1):
        x = s * W; b.join(box((x, (f + lo) / 2, 0), (.05, lo - f, 2 * hz), PRI, .01)); b.join(box((x, (hi + top) / 2, 0), (.05, top - hi, 2 * hz), SEC, .01)); b.join(box((x * 1.012, lo, 0), (.07, .045, 2 * hz + .02), WOOD, .01)); b.join(box((x * 1.012, hi, 0), (.07, .04, 2 * hz + .02), WOOD, .01)); b.join(box((x * 1.02, f + .13, 0), (.02, .025, 2 * hz), SEC, .004)); b.join(box((x * 1.02, lo - .10, 0), (.02, .025, 2 * hz), SEC, .004))
        for i in range(n + 1):
            z = -hz + i * pitch; b.join(box((x, (lo + hi) / 2, z), (.055, hi - lo, .13), PRI, .012))
            if i < n: 
                b.join(box((x * .985, hi - .12, z + pitch / 2), (.02, .24, pitch - .13), WOOD if i % 3 else GLASS, .004)); 
                for q in range(3): b.join(box((x * 1.02, (f + lo) / 2 + .02, z + pitch * (q + .5) / 3), (.012, lo - f - .30, .012), DARK, .002))
        for z in (-hz, hz): b.join(box((s * .72, (f + top) / 2, z), (.78, top - f, .05), PRI, .01))
        for e in (1, -1):                                              # verandah: posts, rails, gate, steps
            z = e * (h - .05); b.join(cyl((s * 1.02, f, z), (s * 1.02, top + .05, z), .028, .028, BRASS, 10)); [b.join(cyl((s * .34, f + y, z), (s * 1.02, f + y, z), .018, .018, BRASS, 8)) for y in (.45, .9)]; [b.join(cyl((s * (.34 + k * .17), f, z), (s * (.34 + k * .17), f + .9, z), .012, .012, DARK, 6)) for k in range(5)]
            [b.join(box((s * 1.0, f - .22 - .2 * k, e * (h - .45)), (.28, .035, .6), WOOD, .008)) for k in range(2)]
    b.join(loft([(-h - .06, top + .01, 1.24, .42, .04, 2.25), (h + .06, top + .01, 1.24, .42, .04, 2.25)], SEC if kind == 'first' else DARK, 48, 1)); [b.join(cyl((0, top + .41, z), (0, top + .52, z), .10, .13, DARK, 14)) for z in np.linspace(-hz + .6, hz - .6, 5)]; [b.join(cyl((s * 1.235, top + .01, -h - .06), (s * 1.235, top + .01, h + .06), .026, .026, WOOD, 8)) for s in (1, -1)]
    b.join(box((0, f + .02, 0), (2.1, .03, 2 * hz), WOOD, .004)); [b.join(ball((0, top + .20, z), .085, GLOW, 12)) for z in np.linspace(-hz + pitch, hz - pitch, 4)]
    for i in range(n):                                                 # benches back to back
        z = -hz + (i + .5) * pitch
        for s in (1, -1): b.join(box((s * .66, f + .40, z), (.76, .07, .42), SEAT, .02)); b.join(box((s * .66, f + .70, z + .22), (.76, .60, .05), SEAT, .02)); b.join(box((s * .66, f + .2, z), (.6, .36, .06), WOOD, .01))
    ends(b, h, f)
    return parts({'body': (b, [0, 0, 0]), 'bogie': (bogie(), [0, 0, 0]), 'wheel': (axle(.31, 8, False), [0, 0, 0])}, L=L, seats=[[s * .74, f + .44, -hz + (i + .5) * pitch, 1] for i in range(n) for s in (1, -1)], bog=[-2.9, 2.9])
def ends(b, h, f):
    for e in (1, -1):
        b.join(box((0, f - .02, e * (h + .02)), (2.12, .26, .08), DARK, .015)); b.join(cyl((0, f - .06, e * h), (0, f - .06, e * (h + .28)), .055, .045, STEEL, 12))
        for s in (1, -1): b.join(cyl((s * .72, f, e * h), (s * .72, f, e * (h + .2)), .065, .05, DARK, 12)); b.join(cyl((s * .72, f, e * (h + .2)), (s * .72, f, e * (h + .24)), .14, .14, STEEL, 18))
def wagon():
    """open goods wagon with tea chests under ropes"""
    b = M(); L = 6.2; h = L / 2; f = .82; b.join(box((0, f - .06, 0), (2.1, .14, L), DARK, .02)); [b.join(box((s * .9, f - .2, 0), (.09, .18, L - .2), DARK, .01)) for s in (1, -1)]
    for s in (1, -1):
        for k in range(4): b.join(box((s * 1.03, f + .10 + k * .2, 0), (.05, .185, L - .06), WOOD, .012))
        for z in np.linspace(-h + .1, h - .1, 6): b.join(box((s * 1.075, f + .36, z), (.05, .86, .08), DARK, .01))
    for e in (1, -1): [b.join(box((0, f + .10 + k * .2, e * (h - .03)), (2.04, .185, .05), WOOD, .012)) for k in range(4)]; [b.join(box((s * .6, f + .36, e * h), (.08, .86, .05), DARK, .01)) for s in (1, -1)]
    r = np.random.default_rng(5)
    for y in (0, 1):
        for i in range(5 - y):
            for s in (1, -1):
                if y and r.random() < .15: continue
                x, z, a = s * .48 + r.uniform(-.03, .03), -2.3 + (i + y * .5) * 1.12, r.uniform(-.06, .06); q = M(); q.join(box((0, 0, 0), (.84, .8, .96), SEAT, .02)); [q.join(box((0, k, 0), (.87, .06, .99), WOOD, .01)) for k in (-.33, .33)]; [q.join(box((k, 0, 0), (.06, .82, .99), WOOD, .01)) for k in (-.38, .38)]; b.join(q, rot=ry(a), at=(x, f + .45 + y * .83, z))
    ends(b, h, f); return parts({'body': (b, [0, 0, 0]), 'bogie': (bogie(), [0, 0, 0]), 'wheel': (axle(.31, 8, False), [0, 0, 0])}, L=L, seats=[], bog=[-1.85, 1.85])
def signal():
    """semaphore: the arm turns on its own pivot"""
    o = M(); o.join(cyl((0, -.6, 0), (0, 6.6, 0), .10, .07, SEC, 14)); o.join(ball((0, 6.7, 0), .10, ACC, 12)); o.join(cyl((0, 0, 0), (0, .5, 0), .16, .13, DARK, 14)); o.join(box((0, 5.86, .10), (.26, .30, .22), DARK, .03))
    for i in range(16): o.join(cyl((-.17, .7 + i * .33, .16), (.17, .7 + i * .33, .16), .014, .014, DARK, 6))
    for s in (1, -1): o.join(cyl((s * .17, .3, .16), (s * .17, 6.0, .12), .016, .016, DARK, 6))
    a = M(); a.join(box((.62, 0, -.10), (1.24, .24, .035), ACC, .008)); a.join(box((.98, 0, -.12), (.10, .242, .02), SEC, .004)); a.join(cyl((0, 0, .1), (0, 0, -.16), .06, .06, DARK, 12)); a.join(ring((-.20, .02, -.08), .13, .022, DARK, 20, 6)); a.join(box((-.08, 0, -.08), (.2, .10, .04), DARK, .01)); return parts({'body': (o, [0, 0, 0]), 'arm': (a, [0, 0, 0])}, pivot=[0, 6.05, 0])
MODELS = dict(loco=loco, coach=coach, first=lambda: coach('first'), wagon=wagon, signal=signal)
if __name__ == '__main__':
    for n in sys.argv[2:] or MODELS: b, t = G.bake(MODELS[n](), n); open(f'{sys.argv[1]}/{n}.bin', 'wb').write(b); print(n, t, 'triangles', len(b) // 1024, 'KB', flush=True)
