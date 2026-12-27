"""Ships, harbour machines and the bridge, one atlas.   python props.py out_models out_img"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from hard import *
O, I = sys.argv[1], sys.argv[2]; K = Kit()
def hull(L, W, H, D, mat, top, bow=1.0, sheer=2.0, rows=((0, .45), (.35, .85), (1, 1))):
    """a ship's hull along y, bow forward; water line at z = 0"""
    n = 15; Y = [(-.5 + i / (n - 1)) * L for i in range(n)]; bm = bmesh.new(); R = []
    for i, y in enumerate(Y):
        u = i / (n - 1); w = W / 2 * min(1, .78 + u * 1.6) * (max(0, 1 - max(0, (u - .62) / .38) ** 2.2)) ** .75; sh = sheer * max(0, (u - .45) / .55) ** 2 + sheer * .25 * max(0, (.25 - u) / .25); r = []
        for t, k in rows: r.append((w * k + (0 if u < .99 else .04), -D + (H + D + sh) * t + 0, y + bow * max(0, (u - .7) / .3) ** 2 * t * 2.2))
        pts = [(-x, yy, z) for x, z, yy in [(a[0], a[1], a[2]) for a in r[::-1]]] + [(x, yy, z) for x, z, yy in [(a[0], a[1], a[2]) for a in r]]; R.append([bm.verts.new(p) for p in pts])
    m = len(R[0])
    for a, b in zip(R[:-1], R[1:]):
        for k in range(m - 1): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        bm.faces.new((a[m - 1], a[0], b[0], b[m - 1]))
    bm.faces.new(R[0]); bm.faces.new(R[-1]); return K._add(bm, mat, .12)
# --- old cargo ship (also the crab's house). 84 m
K.part('cargo'); hull(84, 15, 7, 5, 'paintB', 0, 1.6, 3.4); K.box((14.4, 60, .6), (0, -3, 7.0), 'rust', .1); K.box((13, 13, 6), (0, -31, 10), 'paintC', .3); K.box((12, 11, 3.2), (0, -30, 14.4), 'paintC', .3); K.box((14.5, 7, 2.6), (0, -27.5, 17.3), 'paintC', .25); K.box((13.6, 6.2, 1.3), (0, -27.3, 17.6), 'glass', .1); K.cyl(2.3, 7, (0, -34.5, 18), 'paintA', n=18, r2=1.9); K.cyl(2.35, 1.4, (0, -34.5, 19.6), 'paintC', n=18, r2=2.2); [K.box((13.6, .3, 1.3), (0, -24.4, 9 + i * 2.6), 'glass', .05) for i in (0, 1)]
for i, y in enumerate((-15, 0, 15)): K.box((9.5, 11, 1.6), (0, y, 7.9), 'paintA', .3); K.cyl(.5, 13, (0, y + 7.4, 13), 'steel', n=10); K.tube([(0, y + 7.4, 10), (3.5, y + 1, 18.5)], .28, 'paintA', 6, 1); K.tube([(0, y + 7.4, 10), (-3.5, y + 14, 18)], .28, 'paintA', 6, 1)
K.rail([(5.6, 26, 9.2), (3.6, 33, 10.4), (0, 38, 11.4), (-3.6, 33, 10.4), (-5.6, 26, 9.2)]); K.box((3, 3, 1.4), (0, 31, 9.4), 'dark', .2); K.cyl(.3, 9, (0, 29, 13), 'steel', n=8)
for s in (1, -1): K.prism([(-1, -1.6), (1, -1.6), (.5, 1.6), (-.5, 1.6)], .5, (s * 5.9, 30, 3.6), 'dark', .1); K.box((1.6, 5, 1.6), (s * 6.6, -30, 13.4), 'hazard', .4)
# --- fishing trawler, 25 m, painted eyes on the bow
K.part('trawler'); hull(25, 7.4, 2.7, 1.9, 'paintA', 0, 1.2, 2.2); K.box((6.4, 17, .3), (0, -1.6, 2.5), 'rope', .05); K.box((4.4, 5.6, 2.9), (0, -5.4, 4.1), 'paintC', .2); K.box((4.6, 5.0, 1.0), (0, -5.3, 4.8), 'glass', .05); K.box((5.2, 6.6, .4), (0, -5.3, 5.8), 'paintB', .12); K.cyl(.16, 9, (0, 1.6, 6.6), 'steel', n=8); K.tube([(0, 1.6, 4), (0, -8.8, 9.2)], .13, 'steel', 6, 1); K.tube([(0, 1.6, 11), (0, 10.6, 4.4)], .05, 'rope', 4, 1); K.tube([(0, 1.6, 11), (0, -8.6, 9.2)], .05, 'rope', 4, 1); K.tube([(3.7, -10, 2.4), (3.8, -2, 2.4), (3.6, 4, 2.7), (2, 9.6, 3.8), (0, 11.6, 4.6), (-2, 9.6, 3.8), (-3.6, 4, 2.7), (-3.8, -2, 2.4), (-3.7, -10, 2.4)], .22, 'paintB', 6, 3); K.box((3.4, 3, 1.2), (0, 3.6, 3.2), 'hazard', .15); K.lathe([(0, .8), (1.7, .5), (2.1, -.3), (0, -.5)], (0, -1.2, 3.2), 'rope', n=14); [K.box((.6, .5, .5), (x, -5.3, 6.3), 'light', .1) for x in (-1.4, 1.4)]
for s in (1, -1): K.tyre((s * 3.75, -6, 1.6), .55, .22); K.tyre((s * 3.8, -1, 1.6), .55, .22)
# --- container, 12 m
K.part('container'); K.box((3.4, 12.2, 3.6), (0, 0, 0), 'paintA', .08); [K.box((3.56, .22, 3.2), (0, -5.6 + i * .7, 0), 'paintA', .04) for i in range(17)]; [K.box((.3, .3, 3.8), (x, y, 0), 'dark', .04) for x in (-1.65, 1.65) for y in (-6, 6)]; K.box((3.0, .2, 3.2), (0, 6.12, 0), 'paintC', .05); [K.tube([(x, 6.3, -1.6), (x, 6.3, 1.6)], .07, 'steel', 4, 1) for x in (-.9, -.3, .3, .9)]
# --- quay crane, 58 m tall
K.part('crane')
for x in (-9, 9):
    for y in (-8, 8): K.box((1.6, 1.6, 30), (x, y, 15), 'paintA', .2); K.box((2.6, 4, 2), (x, y, 1), 'dark', .3)
    K.box((1.3, 17, 1.4), (x, 0, 14), 'paintA', .15); K.tube([(x, -8, 2), (x, 8, 13)], .4, 'paintA', 6, 1)
for y in (-8, 8): K.box((19, 1.5, 2), (0, y, 29), 'paintA', .2)
for x in (-3.4, 3.4): K.box((1.2, 74, 2.2), (x, 12, 32), 'paintA', .2); K.tube([(x, 0, 52), (x, 46, 33)], .25, 'steel', 6, 1); K.tube([(x, 0, 52), (x, 24, 33)], .25, 'steel', 6, 1); K.tube([(x, 0, 52), (x, -23, 33)], .25, 'steel', 6, 1); K.tube([(x, -8, 30), (x, 0, 53)], .5, 'paintA', 6, 1); K.tube([(x, 8, 30), (x, 0, 53)], .5, 'paintA', 6, 1)
for i in range(12): K.box((7, .5, .5), (0, -22 + i * 6.4, 32), 'paintA', .05)
K.box((6, 12, 5), (0, -14, 36), 'paintC', .3); K.box((3, 4, 3), (0, 22, 29.5), 'paintC', .2); K.box((2.6, .3, 1.6), (0, 24.1, 29.4), 'glass', .05); K.box((3.6, 12.4, .8), (0, 28, 19), 'hazard', .1); [K.tube([(x, y, 31), (x, y, 19)], .08, 'steel', 4, 1) for x in (-1.5, 1.5) for y in (24, 32)]; [K.box((.9, .9, .9), (x, 48, 33), 'light', .1) for x in (-3.4, 3.4)]
# --- lighthouse, 34 m
K.part('light'); [K.cyl(4.6 - i * .42, 4.4, (0, 0, 2.2 + i * 4.4), 'paintB' if i % 2 else 'paintC', n=24, r2=4.6 - (i + 1) * .42, bevel=0) for i in range(6)]; K.cyl(3.2, .7, (0, 0, 26.7), 'dark', n=24); K.rail([(3.0 * math.cos(a), 3.0 * math.sin(a), 27) for a in [i * math.pi / 6 for i in range(13)]]); K.cyl(1.7, 3.2, (0, 0, 28.6), 'light', n=16); K.lathe([(0, 2.6), (.3, 2.3), (1.0, 1.8), (2.3, 0), (0, 0)], (0, 0, 30.2), 'paintB', n=20)
# --- bridge deck, 40 m of it, along x. and the local train
K.part('deck'); K.box((40, 7.4, 1.2), (0, 0, 0), 'steel', .15)
for y in (-3.6, 3.6):
    for z in (0, 7.4): K.box((40, .7, .8), (0, y, z), 'paintB', .1)
    for i in range(6): x = -20 + i * 8; K.tube([(x, y, 0), (x + 4, y, 7.4)], .32, 'paintB', 6, 1); K.tube([(x + 4, y, 7.4), (x + 8, y, 0)], .32, 'paintB', 6, 1) if i < 5 else None
for i in range(5): K.box((.5, 7.4, .5), (-16 + i * 8, 0, 7.4), 'paintB', .05)
for y in (-.9, .9): K.box((40, .16, .24), (0, y, .75), 'steel', .02)
K.part('pier'); K.box((6, 11, 40), (0, 0, -20), 'moss', .5, taper=(.8, .85)); K.box((7, 12.4, 2.4), (0, 0, -.9), 'rust', .3)
K.part('train'); K.box((20, 3.5, 3.4), (0, 0, 2.9), 'paintA', .35, seg=2); K.box((19.4, 3.56, .9), (0, 0, 3.5), 'glass', .05); K.box((20.05, 3.6, .5), (0, 0, 2.0), 'paintC', .1); K.box((18, 2.6, .5), (0, 0, 4.7), 'dark', .15); K.box((18.6, 2.2, .8), (0, 0, .9), 'dark', .1); [K.cyl(.45, 2.6, (x, 0, .5), 'dark', 'y', 12) for x in (-7.6, -5.4, 5.4, 7.6)]; [K.box((1.3, 3.62, 2.3), (x, 0, 2.9), 'paintB', .05) for x in (-4.6, 4.6)]
# --- the egg
K.part('egg'); K.lathe([(5.2 * math.sin(t) * (1 + .16 * math.cos(t)), -6.8 * math.cos(t)) for t in [math.pi * i / 14 for i in range(15)]], (0, 0, 0), 'paintC', n=26)
# --- buoy that marks where to put boats down
K.part('buoy'); K.cyl(2.4, 1.6, (0, 0, .2), 'paintB', n=18); K.lathe([(1.7, 1), (.5, 5.4), (0, 5.5)], (0, 0, 0), 'paintA', n=14); K.box((.9, .9, .9), (0, 0, 5.9), 'light', .1)
if __name__ == '__main__': K.finish(O + '/props.bin', I + '/props.webp', 2048, 8, ao=6.)
