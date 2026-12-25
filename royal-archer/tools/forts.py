"""The four places of Royal Archer.   python forts.py village|court|lake|night out_dir [--quick]"""
import sys
from build import *
import build as B
OCH, SAND, ROSE, CREAM, WHT = '#e2a765', '#e8bd84', '#cf7f58', '#f6e4c0', '#fbf5e8'
GOLD = '#e8ab3a'
def wall(x0, x1, y, H, z, col, layer='stone', ry=0, **k): rect(x0, y, x1, y + H, z, col, layer, **k)

# ------------------------------------------------------------------------------------------------ the palace court
def court():
    sd = (-.55, .50, .52); suncol = (2.1, 1.55, .95)
    # ground: big flags, a strip of marble with rugs for the archers, water channels
    floor(-20, -60, 20, 18, 0, '#eec79c', 'pave', (20, 40), dens=1.0); floor(-1.7, -46, 1.7, 3.2, .035, '#fff3df', 'marble', (2, 20), dens=1.3)
    for s in (-1, 1): sheet([[(s * 1.7, 0, 3.2), (s * 1.7, 0, -46)], [(s * 1.7, .035, 3.2), (s * 1.7, .035, -46)]], WHT, 'marble', (s, 0, 0), dens=.4)
    floor(-1.25, -1.3, 1.25, 2.2, .05, '#ffffff', 'rug', uv=(1.15, 1.6))
    for s in (-1, 1):      # channels with a marble lip
        x = s * 3.4; box(x - .55, 0, -22, .16, .16, 36, WHT, 'marble'); box(x + .55, 0, -22, .16, .16, 36, WHT, 'marble'); [box(x, 0, z, 1.26, .16, .16, WHT, 'marble') for z in (-3.95, -40.05)]
        for k in range(9): lathe(x, .0, -6 - k * 4, [(.05, 0), (.10, .10), (.20, .16), (.22, .20), (.05, .19), (.02, .30)], WHT, 'marble', 8)
    S.marks['pool'] = [[-3.87, -40, -2.93, -4], [2.93, -40, 3.87, -4]]
    # side wings: two storeys of arches
    for s in (-1, 1):
        with at(s * 15, 0, -20, -s * pi / 2):       # local +z looks at the lane, x runs along it
            L = 60; n = 15; bay = 4; floor(-L / 2, -5, L / 2, .9, .45, '#f0cda4', 'pave', (10, 1)); rect(-L / 2, 0, L / 2, .45, .9, ROSE, 'stone')
            with at(0, .45, 0): archwall(n, bay, 4.3, 3.1, 2.15, 1.45, .5, OCH, 'stone', trim=CREAM)
            for i in range(n + 1): column(-L / 2 + i * bay, .45, .22, 2.2, .15, CREAM, 'plaster', 10)
            rect(-L / 2, .45, L / 2, 4.75, -5, '#ffffff', 'frieze', (15, 1), uv=(L / 3.6, 1.0)); floor(-L / 2, -5, L / 2, 0, 4.70, CREAM, 'plaster', (10, 1), face=-1)
            rect(-L / 2, 4.75, L / 2, 5.45, .02, '#ffffff', 'frieze', (10, 1), uv=(L / 2.4 / 1.4, .125)); eave(-L / 2, L / 2, 5.45, .02, 1.05, CREAM, .38, 1.0); floor(-L / 2, -5, L / 2, 0, 5.45, '#e9c299', 'pave')
            # upper wall, set back, with balconies and windows
            wall(-L / 2, L / 2, 5.45, 4.6, -1.0, '#efc08c', 'plaster', n=(20, 3)); rect(-L / 2, 9.55, L / 2, 10.05, -.97, ROSE, 'plaster')
            for i in range(n):
                x = -L / 2 + (i + .5) * bay
                if i % 3 == 1: jharokha(x, 6.5, -1.0, 2.1, 2.3, .95, '#e6b27a', CREAM, ('#fff4dc', '#f2d9a4')[i % 2])
                else: window(x, 6.6, -1.0, 1.25, 2.1, CREAM); rect(x - .9, 9.0, x + .9, 9.35, -.96, '#ffffff', 'frieze', uv=(.8, .125))
            eave(-L / 2, L / 2, 10.1, -1.0, .75, CREAM, .28, 1.3); merlons(-L / 2, L / 2, 10.15, -.9, 1.15, .95, OCH)
            for i in range(0, n + 1, 3): chhatri(-L / 2 + i * bay, 10.1, -2.6, 1.15, 1.9, SAND, WHT, 4 if i % 2 else 8)
            floor(-L / 2, -5, L / 2, -.9, 10.12, '#e9c299', 'pave')
            for i in range(n):      # cloth between the arches, lamps, garlands
                x = -L / 2 + (i + .5) * bay; c = ('#b8232f', '#e07a1f', '#1f7a6b', '#7c2a6d')[i % 4]
                garland((x - 1.9, 4.2, .12), (x, 4.62, .14), .22); garland((x, 4.62, .14), (x + 1.9, 4.2, .12), .22); drops((x - 1.9, 4.2, .12), (x + 1.9, 4.2, .12), 7, .45, .04)
                if i % 2 == 0: banner(x + 2, 6.0, .45, 1.0, 3.9, c)
            for i in range(26): people(-26 + i * 2.05 + rnd(-.4, .4), rnd(.05, .7), .45, rnd(-.3, .3))
            for i in range(28): people(-26 + i * 1.9 + rnd(-.4, .4), rnd(3.6, 4.4), 0, rnd(-.3, .3))
            for i in range(22): people(-26 + i * 2.4 + rnd(-.5, .5), rnd(-2.2, -.8), .45, rnd(-.3, .3))
            for i in range(13): x = -25 + i * 4.1; tube([(x, 0, 5.5), (x, 1.0, 5.5)], .035, GOLD, 'plaster', 6); lathe(x, 1.0, 5.5, [(.05, 0), (.07, .05), (.004, .12)], GOLD, 'plaster', 6); (tube(sag((x, .92, 5.5), (x + 4.1, .92, 5.5), .16, 8), .03, '#a3202c', 'plaster', 5) if i < 12 else 0)
    # the great gate at the far end
    with at(0, 0, -58):
        W = '#e6ac6c'; archwall(1, 13, 15, 6.4, 5.2, 3.6, 3.2, W, 'stone', trim=CREAM, back=False, seg=40, cusps=9); rect(-3.0, 0, 3.0, 9.4, -3.1, '#6b4426', 'wood', uv=(2.2, 3.4), dens=.8)
        for j in range(7):
            for i in range(9): lathe(-2.6 + i * .65, 1 + j * 1.15, -3.08, [(.09, 0), (.05, .06), (.002, .15)], GOLD, 'plaster', 5, dens=.3) if 0 else 0
        for s in (-1, 1):
            for j, y in enumerate((1.0, 5.0)): rect(s * 4.95 - 1.15, y, s * 4.95 + 1.15, y + 3.3, .03, '#ffffff', 'frieze', uv=(1, 1))
            jharokha(s * 4.95, 9.6, 0, 1.9, 2.5, 1.0, '#e6b27a', CREAM, '#fff4dc')
        rect(-6.5, 12.6, 6.5, 13.6, .04, '#ffffff', 'frieze', (8, 1), uv=(5.5, .125)); [window(x, 9.9, .02, 1.1, 1.9, CREAM) for x in (-1.5, 0, 1.5)]; eave(-6.7, 6.7, 14.6, 0, 1.2, CREAM, .45, 1.0); floor(-6.5, -5, 6.5, 0, 15, SAND, 'pave'); merlons(-6.5, 6.5, 15, .05, 1.3, 1.08, OCH)
        for x, r, h in ((-4.6, 1.2, 2.0), (0, 1.75, 2.8), (4.6, 1.2, 2.0)): chhatri(x, 15, -1.9, r, h, SAND, WHT, 8)
        for s in (-1, 1):
            with at(s * 9, 0, -.8):       # round towers
                lathe(0, 0, 0, [(3.1, 0), (2.8, 3), (2.6, 13), (2.75, 13.2), (2.75, 13.8), (2.6, 14), (2.6, 17)], '#dea060', 'stone', 24); 
                for k in range(3): lathe(0, 4.4 + k * 4.2, 0, [(2.80 - k * .06, 0), (2.92 - k * .06, .12), (2.92 - k * .06, .5), (2.78 - k * .06, .62)], CREAM, 'plaster', 24)
                for a in (-.8, 0, .8): 
                    with at(math.sin(a) * 2.62, 0, math.cos(a) * 2.62, a): window(0, 6, .05, .9, 1.7, CREAM); window(0, 10.2, .05, .9, 1.7, CREAM)
                lathe(0, 17, 0, [(3.5, -.35), (2.5, .05), (2.4, .1)], CREAM, 'stone', 24); lathe(0, 17, 0, [(2.4, -.1), (3.5, -.42)], '#caa27c', 'stone', 24); chhatri(0, 17, 0, 2.1, 2.7, SAND, WHT, 8)
            wall(min(s * 11.4, s * 20), max(s * 11.4, s * 20), 0, 11, .5, '#e9b47c', 'stone', n=(3, 3)); merlons(min(s * 11.4, s * 20), max(s * 11.4, s * 20), 11, .5, 1.2, 1, OCH)
        for s in (-1, 1): banner(s * 2.15, 9.2, .3, 1.2, 4.6, '#b8232f'); garland((s * 3.2, 5.4, .2), (0, 9.1, .2), .9, .10, 18)
        for i in range(24): people(rnd(-12, 12), rnd(3, 6), 0, rnd(-.3, .3)) if 0 else 0
    # behind the archer: the queen's pavilion on a marble terrace
    with at(0, 0, 13.5, pi):
        box(0, 0, 0, 15, 1.2, 9, WHT, 'marble', skip='bk'); stairs(0, 0, 4.5 + 1.6, 6, 4, .4, .3, WHT, 'marble')
        with at(0, 1.2, 2.6): archwall(3, 3.4, 4.2, 2.8, 2.0, 1.5, .5, WHT, 'marble', trim=GOLD); [column(-5.1 + i * 3.4, 0, .1, 2.1, .16, WHT, 'marble') for i in range(4)]; eave(-5.6, 5.6, 4.4, .1, 1.2, WHT, .4, 1.1, layer='marble'); merlons(-5.2, 5.2, 4.4, 0, .7, .65, WHT, layer='marble'); [chhatri(x, 4.4, -1.6, .9, 1.4, WHT, WHT, 4, 'marble') for x in (-4.3, 4.3)]; dome(0, 4.6, -2.4, 2.2, WHT, 'marble')
        rect(-5.1, 1.2, 5.1, 5.6, -1.6, '#ffffff', 'frieze', uv=(3, 1)); floor(-5.1, -1.6, 5.1, 2.2, 5.5, '#c4303a', 'cloth', face=-1); box(0, 1.2, -.7, 2.2, .5, 1.2, GOLD, 'plaster'); rect(-1.1, 1.7, 1.1, 3.2, -1.1, '#b8232f', 'cloth'); floor(-3, -1.2, 3, 2.4, 1.215, '#ffffff', 'rug', uv=(2.2, 1.5))
        for i in range(12): people((-1 if i % 2 else 1) * rnd(1.6, 6.8), rnd(-.6, 3.6) if i < 8 else rnd(3, 4.2), 1.2, rnd(-.2, .2))
    # over the lane
    C = ['#c9302c', '#f0a321', '#1f8a78', '#f7ead0', '#7c2a6d', '#e4622a']
    for i, z in enumerate((-9, -17, -25, -33, -41)): bunting((-14.9, 9.2 - (i % 2) * .8, z), (14.9, 9.2 - (i + 1) % 2 * .8, z + 1.5), 1.5, 44, C[i % 3:] + C[:i % 3], .42)
    for s in (-1, 1):
        for i, z in enumerate((-8, -20, -32)):
            with at(s * 7.2, 0, z): lathe(0, 0, 0, [(1.05, 0), (1.15, .1), (1.0, .2), (1.0, .55), (1.15, .65), (1.0, .66), (.95, .5), (.01, .5)], WHT, 'marble', 8); tree(0, .4, 0, 4.6, 1.9, '#a3b566', sun=sd, seed=i + 9 * (s > 0), cards=110, sunc=suncol, lean=.15, flat=.8)
    for s in (-1, 1): [flagpole(s * 5.4, 0, z, 6.5, c, 2.2, 1.2, 0) for z, c in ((-46, '#c9302c'), (-26, '#f0a321'), (2.5, '#c9302c'))]
    for s in (-1, 1): S.marks.setdefault('eleph', []).append([s * 8.2, 0, -39 if s < 0 else -37, -s * .9])
    haze = '#f2b98c'
    ridge(-420, -560, 560, 105, ('#a8875f', '#6d6a44'), haze, .42, 4, .010); X, Y, Z = ridge(-230, -420, 420, 62, ('#b08a5c', '#6f7043'), haze, .24, 9, .013)
    S.nolit = 1       # the long wall that climbs the ridge, with its watchtowers
    top = np.array([[x, y + 2.4 + (.9 if i % 2 else 0), z] for i, (x, y, z) in enumerate(zip(np.repeat(X, 3)[:-2] + np.tile([0, 3, 6], len(X))[:-2], np.repeat(Y, 3)[:-2], np.repeat(Z, 3)[:-2]))]); sheet(np.stack([top - [0, 7, 0], top]), rgb('#dca873') * .62, 'stone', (0, 0, 1))
    for i in range(6, 90, 9): x, y, z = X[i], Y[i], Z[i]; lathe(x, y - 4, z, [(4.2, 0), (3.6, 9), (4.2, 9.4), (4.2, 11), (.4, 13.6), (.1, 15)], rgb('#e0ae7a') * .60, 'stone', 10)
    S.nolit = 0
    return dict(sky=((.42, .55, .86), (1.05, .74, .55)), skyS=.95, sun=(sd, 6.2, '#ffd09a', .012))

# ------------------------------------------------------------------------------------------------ the potters' village
def hut(x, z, r, ry, col='#d99a63', deco='#fbf1dc', h=2.1, seed=0):
    with at(x, 0, z, ry):
        lathe(0, 0, 0, [(r * 1.05, 0), (r * 1.0, .5), (r * .97, h)], col, 'mud', 22); lathe(0, .0, 0, [(r * 1.07, 0), (r * 1.06, .42)], '#a5502f', 'mud', 22); lathe(0, .42, 0, [(r * 1.045, 0), (r * 1.043, .07)], deco, 'plaster', 22, dens=.7)
        n = 26; k = np.linspace(0, 1, 7); prof = [(r * 1.42 * (1 - t) ** .92 + .02, h - .28 + t * r * 1.15) for t in k]; lathe(0, 0, 0, prof, '#f0d49a', 'thatch', n, rot=.1); lathe(0, 0, 0, [(r * .9, h - .05), (r * 1.42, h - .30)], '#7c6240', 'thatch', n); lathe(0, h - .28 + r * 1.06, 0, [(.16, 0), (.12, .14), (.2, .2), (.02, .5)], '#b9824a', 'thatch', 8)
        def on(a, y, w, hh, c, layer='plaster', d=.03, uv=None): A = np.linspace(a - w / 2 / r, a + w / 2 / r, 5); q = r * .985 + d; sheet([[(math.sin(b) * q, y, math.cos(b) * q) for b in A], [(math.sin(b) * q * .995, y + hh, math.cos(b) * q * .995) for b in A]], c, layer, (math.sin(a), 0, math.cos(a)), uv=uv)
        on(0, 0, 1.0, 1.72, '#2a1810'); on(0, 1.72, 1.3, .12, '#6b4528', 'wood', .08); [on(s * .62 / r, 0, .13, 1.75, deco, d=.05) for s in (-1, 1)]
        q = random.Random(seed)            # white rice-paste drawings
        for a in (-1.25, 1.25, 2.3, -2.3):
            for i in range(9): b = a + (i - 4) * .085; on(b, .62, .055, .10 + .10 * (1 - abs(i - 4) / 4), deco)
            on(a, 1.05, .42, .05, deco); on(a, 1.42, .42, .05, deco); on(a - .20 / r, 1.05, .05, .42, deco); on(a + .20 / r, 1.05, .05, .42, deco); on(a, 1.17, .18, .18, '#a5502f'); on(a, 1.21, .08, .10, deco); [on(a + s * .40 / r, 1.1 + .16 * i, .07, .07, deco) for s in (-1, 1) for i in range(3)]
def cactus(x, z, h, seed=0):
    q = random.Random(seed); c = '#7f9a5a'
    for i in range(7): a = q.uniform(0, 6.28); d = q.uniform(.1, .5); hh = h * q.uniform(.5, 1); tube([(x + math.cos(a) * d * .4, -.1, z + math.sin(a) * d * .4), (x + math.cos(a) * d, hh * .5, z + math.sin(a) * d), (x + math.cos(a) * d * 1.3, hh, z + math.sin(a) * d * 1.3)], [.09, .10, .04], c, 'mud', 6, dens=.6)
def village():
    sd = (.62, .42, .48); sc = (2.1, 1.7, 1.15)
    def gh(X, Z): lane = np.clip((np.abs(X) - 9) / 14, 0, 1) + np.clip((-Z - 44) / 14, 0, 1); return np.clip(lane, 0, 1) ** 1.6 * (fbm(X, Z, .035, 4, 2) * 5.0 - 1.2 + np.maximum(0, np.abs(X) - 26) * .10 + np.maximum(0, -Z - 60) * .07) + (fbm(X, Z, .22, 4, 5) - .5) * .16
    B.GH = gh; S.marks['dunes'] = 1; floor(-22, -56, 22, 20, 0, '#f0c88c', 'sand', (60, 100), gh); 
    for a, b, c, d, n in ((-160, -190, -22, 60, (40, 60)), (22, -190, 160, 60, (40, 60)), (-22, -190, 22, -56, (14, 34))): floor(a, b, c, d, 0, '#f0c48a', 'sand', n, gh, dens=.6, tile=14)
    floor(-1.2, -1.2, 1.2, 2.0, .06, '#ffffff', 'rug', (6, 8), lambda X, Z: gh(X, Z), uv=(1.1, 1.5)); [box(s * 2.0, float(gh(np.array(s * 2.0), np.array(z))) - .1, z, .16, .42, .16, '#fbf1dc', 'mud') for s in (-1, 1) for z in (-5, -10, -20, -25, -30, -35)]
    # huts, walls, the kiln
    hut(-9.5, -17, 2.3, .9, seed=1); hut(-13.8, -25, 2.8, 1.0, '#e0a56c', seed=2); hut(10.4, -20, 2.5, -.95, '#e0a068', seed=3); hut(14.6, -11.5, 2.4, -1.3, seed=4); hut(-14.5, -8.5, 2.5, 1.3, '#d3915b', seed=5); hut(12.6, -31, 2.6, -.7, seed=6); hut(-9.6, -34, 2.3, .6, '#e0a56c', seed=7); hut(-10, 7.5, 2.6, 2.2, seed=8); hut(9.5, 8.5, 2.5, -2.3, seed=9)
    def mw(pts, h=.95, c='#dba06a', t=.32):
        P = np.array(pts, float); g = [];
        for i, (x, z) in enumerate(P):
            a = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; a /= np.linalg.norm(a); n = np.array([-a[1], a[0]]) * t / 2; hh = h * (1 + .05 * math.sin(i * 1.7)); g.append([(x - n[0] * 1.2, -.2, z - n[1] * 1.2), (x - n[0], hh * .85, z - n[1]), (x - n[0] * .4, hh, z - n[1] * .4), (x + n[0] * .4, hh, z + n[1] * .4), (x + n[0], hh * .85, z + n[1]), (x + n[0] * 1.2, -.2, z + n[1] * 1.2)])
        sheet(g, c, 'mud', None, swap=True)
        m = np.mean([p[2] for p in g], 0); 
    mw([(-4.6 + i * .84, -15.6 + .12 * math.sin(i * .9)) for i in range(12)]); S.marks['wall'] = [-15.6, .95]; mw([(-20, -30), (-17, -30.8), (-13, -30.2), (-10, -31)], 1.2); mw([(8, -26), (12, -26.6), (16, -25.5), (20, -26.2)], 1.2); mw([(-7, -11), (-8.6, -12.6), (-9.6, -13.6)], .7)
    lathe(6.9, 0, -13.6, [(1.25, 0), (1.3, .6), (1.15, 1.1), (.7, 1.45), (.45, 1.5), (.40, 1.42)], '#b96f45', 'mud', 18); rect(6.35, .05, 7.0, .65, -12.26, '#1c0e08', 'plaster')
    q = random.Random(8); PC = ['#b9623a', '#a9532f', '#c97a4c', '#8f4328', '#d2905e']
    for cx, cz, n, sp in ((5.4, -11.4, 26, 1.1), (-6.8, -13.8, 22, 1.0), (7.9, -16.8, 16, .9), (-5.6, 1.8, 14, .8), (-11.5, -20.5, 16, .9), (9.0, -23.6, 14, .9)):
        for i in range(n): x, z = cx + q.gauss(0, sp * .5), cz + q.gauss(0, sp * .5); r = q.uniform(.12, .26); pot(x, 0, z, r, q.choice(PC), 10, q.random() < .6)
    for i in range(7): pot(-6.6 + i * .33, .72, -11.5 - i * .30, .13, q.choice(PC), 10)
    # potter's wheel, charpoy cot, cart, awnings with pots for sale
    lathe(4.3, 0, -8.6, [(.75, .05), (.78, .12), (.74, .2), (.01, .2)], '#cfa77c', 'mud', 20); pot(4.3, .2, -8.6, .17, '#8a5236')
    for i, (x, z, ry, a, b) in enumerate(((-7.8, -6.2, .5, '#d9482f', '#fbeccb'), (7.6, -6.8, -.55, '#1f7f78', '#fbeccb'))): 
        awning(x, 0, z, 3.4, 2.6, a, b, ry, 2.3, .4)
        with at(x, 0, z, ry): floor(-1.4, -.9, 1.4, .9, .03, '#ffffff', 'rug', uv=(1.3, .8)); [pot(-1.1 + (k % 5) * .55, .04, -.6 + (k // 5) * .5, q.uniform(.14, .22), q.choice(PC), 10) for k in range(13)]
    with at(-6.2, 0, -21.5, .7):
        for s in (-1, 1): [sheet([[(s * .72 + .05, .62 + math.sin(a) * r, math.cos(a) * r) for a in np.linspace(0, 2 * pi, 19)] for r in (.50, .62)], '#8a5f38', 'wood', (s, 0, 0)), sheet([[(s * .72 + d, .62 + math.sin(a) * .62, math.cos(a) * .62) for a in np.linspace(0, 2 * pi, 19)] for d in (-.05, .05)], '#8a5f38', 'wood', None)]; [tube([(s * .72, .62, 0), (s * .72, .62 + math.sin(a) * .52, math.cos(a) * .52)], .03, '#8a5f38', 'wood', 4) for a in np.linspace(0, 2 * pi, 9)[:-1]]
        box(0, .75, 0, 1.2, .1, 2.4, '#a9794a', 'wood', skip=''); [box(s * .58, .85, 0, .05, .3, 2.4, '#a9794a', 'wood') for s in (-1, 1)]; tube([(0, .75, 1.2), (0, .45, 2.4), (0, .12, 3.4)], .06, '#8a5f38'); lathe(0, .85, -.2, [(.55, 0), (.6, .25), (.4, .55), (.01, .7)], '#ecd08c', 'thatch', 12)
    # a well with a stone rim
    lathe(-3.9, 0, -24.5, [(1.3, 0), (1.3, .75), (1.25, .85), (.95, .85), (.92, .7), (.9, -.2)], '#dcae7c', 'stone', 18); [column(-3.9 + s * 1.15, .8, -24.5, 1.7, .11, '#dcae7c') for s in (-1, 1)]; tube([(-5.2, 2.45, -24.5), (-2.6, 2.45, -24.5)], .06, '#7a4a22'); lathe(-3.9, .35, -24.5, [(.94, 0), (.01, 0)], '#22333a', 'plaster', 16)
    for x, z, h, r, sd2 in ((-6.9, -28.5, 5.6, 3.0, 1), (8.3, -14.2, 5.2, 2.7, 2), (-18, -15, 6.5, 3.4, 3), (19, -22, 6.6, 3.5, 4), (16, -4, 6, 3.2, 5), (-17, 2, 6, 3.2, 6), (5.6, -38, 5.4, 2.9, 7), (-22, -40, 6.6, 3.6, 8), (24, -42, 6.4, 3.5, 9), (-7, 11, 6, 3.2, 10)): tree(x, float(gh(np.array(x), np.array(z))), z, h, r, '#93a05c', '#8a7052', sd, sd2, 120, .46, sc, (.42, .46, .50), .7, 7, 1.35)
    for i in range(16): x = q.choice([-1, 1]) * q.uniform(12, 40); z = q.uniform(-60, 6); y = float(gh(np.array(x), np.array(z))); 
    for i in range(12):
        x = q.choice([-1, 1]) * q.uniform(10, 22); z = q.uniform(-50, 8)
        if y > -1: cactus(x, z, q.uniform(.8, 1.9), i)
    for s, z, c in ((-1, -13, '#d9482f'), (1, -28, '#f0a321')): flagpole(s * 5.2, 0, z, 4.6, c, 1.7, .8)
    bunting((-9, 2.6, -16.5), (8.3, 3.2, -14.4), .5, 26, ['#d9482f', '#f0a321', '#1f8a78', '#fbf1dc'], .28)
    for i in range(16): s = -1 if i % 2 else 1; people(s * rnd(4.6, 6.4), -1.5 - i * .62 + rnd(-.2, .2), 0, -s * (1.1 + rnd(-.2, .2)))
    for i in range(12): s = -1 if i % 2 else 1; people(s * rnd(5.0, 8.2), -18 - i * 1.6, 0, -s * (1.0 + rnd(-.3, .3)))
    S.marks['camels'] = [[-7.6, 0, -40, 1.1], [9.6, 0, -43, -.9], [6.4, 0, -46.5, -1.3]]
    haze = '#f6cfa0'; ridge(-520, -700, 700, 60, ('#c9a274', '#a08a5a'), haze, .52, 2, .006)
    # the fort of Amargarh on its rock
    with at(70, 0, -330, -.15):
        S.nolit = 1; X, V = np.meshgrid(np.linspace(-120, 120, 60), np.linspace(0, 1, 8)); r = fbm(X, V * 60, .06, 4, 3); top = 46 * np.exp(-(X / 86) ** 4) * (.9 + .2 * fbm(X, X * 0, .05, 3, 8)); Y = -8 + (top + 8) * V ** .55; c = rgb('#c08a58')[None, None] * np.clip(.55 + r * .9, 0, 1.3)[..., None]; sheet(np.stack([X, Y, 30 - V * 34 + (r - .5) * 12], 2), '#ffffff', 'sand', (0, 0, 1), vcol=(c * .74 + rgb(haze) * .26) / 2.5 * 1.35, tile=50)
        q = random.Random(4); W = lambda k: (rgb('#e6b27c') * .8 * k + rgb(haze) * .22) * .62; xx = -88.
        while xx < 88:
            w = q.uniform(9, 20); h = q.uniform(14, 30) + 14 * math.exp(-(xx / 40) ** 2); y = 38; box(xx + w / 2, y - 10, -4 - q.uniform(0, 8), w, h, 12, W(1), 'stone', tile=16); [rect(xx + 2 + i * 2.6, y + h - 17 + j * 4.5, xx + 3.2 + i * 2.6, y + h - 14.4 + j * 4.5, 2.2, W(.45), 'plaster') for i in range(int((w - 3) / 2.6)) for j in range(2)]; 
            if q.random() < .5: lathe(xx + w / 2, y + h - 10, -8, [(3.4, 0), (3.4, 3.5), (4.3, 3.6), (3.1, 4.6), (2.9, 6), (1.6, 7.6), (.2, 8.6), (.05, 10)], W(1.1), 'plaster', 10)
            xx += w * .92
        for i in range(9): x = -100 + i * 25; lathe(x, 18, 4, [(8, 0), (6.6, 26), (7.2, 27), (7.2, 30), (0.1, 30)], W(.92), 'stone', 12, tile=16); (box(x + 12.5, 18, 3, 20, 24, 3, W(.86), 'stone', tile=16) if i < 8 else 0)
        S.nolit = 0
    return dict(sky=((.40, .58, .95), (1.1, .84, .62)), skyS=1.0, sun=(sd, 6.4, '#ffdcae', .012))

# ------------------------------------------------------------------------------------------------ the lake palace
def lake():
    sd = (-.70, .30, -.42); sc = (2.3, 1.45, .85); M = 'marble'
    # the ghat you stand on
    floor(-16, -2.6, 16, 14, 0, '#fff4e2', M, (14, 8)); 
    for i in range(6): rect(-16, -.22 * (i + 1), 16, -.22 * i, -2.6 - i * .42 if i else -2.6, '#f2e2cb', M); floor(-16, -2.6 - (i + 1) * .42, 16, -2.6 - i * .42, -.22 * (i + 1), '#fff1dc', M)
    floor(-1.3, -1.5, 1.3, 2.0, .015, '#ffffff', 'rug', uv=(1.15, 1.6))
    for s in (-1, 1):
        chhatri(s * 5.4, 0, -1.0, 1.25, 2.3, WHT, WHT, 8, M); box(s * 3.4, 0, -2.35, .5, .75, .5, WHT, M); lathe(s * 3.4, .75, -2.35, [(.16, 0), (.20, .05), (.12, .12), (.27, .26), (.33, .44), (.30, .58), (.36, .64), (.30, .62), (.02, .50)], GOLD, 'plaster', 20); drops((s * 3.4 - .2, .74, -2.08), (s * 3.4 + .2, .74, -2.08), 4, .35, .035)
        with at(s * 16, 0, -14, -s * pi / 2):       # palace wings that run out along the water
            L = 44; rect(-L / 2, -2.5, L / 2, 0, 1.8, '#f0dcc0', M, (8, 1)); floor(-L / 2, -1, L / 2, 1.8, 0, '#fff4e2', M, (8, 1)); archwall(11, 4, 4.4, 3.1, 2.1, 1.5, .5, WHT, M, trim='#f3dca6'); [column(-L / 2 + i * 4, 0, .2, 2.2, .15, WHT, M) for i in range(12)]; rect(-L / 2, 0, L / 2, 4.4, -4, '#ffffff', 'frieze', uv=(12, 1)); floor(-L / 2, -4, L / 2, 0, 0, '#fff0dc', M); floor(-L / 2, -4, L / 2, 0, 4.35, WHT, 'plaster', face=-1); eave(-L / 2, L / 2, 4.7, .02, 1.0, WHT, .34, 1.0, layer=M)
            wall(-L / 2, L / 2, 4.7, 4.4, -.8, WHT, 'plaster', n=(12, 2)); [jharokha(-L / 2 + (i + .5) * 4, 5.7, -.8, 2.0, 2.2, .9, WHT, WHT, '#f3e6cc', 'plaster') if i % 3 == 1 else window(-L / 2 + (i + .5) * 4, 5.8, -.8, 1.2, 2.0, '#fff0d4') for i in range(11)]; eave(-L / 2, L / 2, 9.2, -.8, .7, WHT, .25, 1.3, layer='plaster'); merlons(-L / 2, L / 2, 9.2, -.7, 1.0, .9, WHT, layer='plaster'); [chhatri(-L / 2 + 2 + i * 8, 9.2, -2.4, 1.2, 1.9, WHT, WHT, 8, 'plaster') for i in range(6)]; floor(-L / 2, -4, L / 2, -.8, 9.2, WHT, 'plaster')
            for i in range(11): banner(-L / 2 + 4 * i + 2, 1.4 + 4.3, .35, .9, 3.2, ('#c9302c', '#e98a1f', '#1f7f86')[i % 3]) if i % 2 == 0 else 0
            for i in range(34): people(-20 + i * 1.2 + rnd(-.3, .3), rnd(.5, 1.4), 0, rnd(-.3, .3))
    for i in range(22): s = -1 if i % 2 else 1; people(s * rnd(6.8, 14.5), rnd(-1.8, 1.2), 0, -s * .5 + rnd(-.3, .3))
    # wall and gate behind
    with at(0, 0, 11.5, pi): archwall(5, 5, 6, 3.6, 2.8, 2.0, .6, WHT, M, trim='#f3dca6'); rect(-12.5, 0, 12.5, 6, -3, '#ffffff', 'frieze', uv=(6, 1)); eave(-12.6, 12.6, 6.4, 0, 1.1, WHT, .4, 1.1, layer=M); merlons(-12.5, 12.5, 6.4, 0, 1, .9, WHT, layer=M); [chhatri(x, 6.4, -1.8, 1.4, 2.2, WHT, WHT, 8, M) for x in (-10, 0, 10)]
    # the palace in the middle of the lake
    with at(0, 0, -78):
        P_ = '#f7d9a8'; box(0, -3, 0, 46, 3.6, 34, '#e9c795', 'stone', skip='bk'); box(0, .6, 0, 41, 5.2, 28, P_, 'plaster', skip='bkf')
        with at(0, .6, 14): archwall(11, 3.72, 5.2, 2.7, 2.3, 1.6, .5, P_, 'plaster', trim=WHT, back=False); rect(-20.5, 0, 20.5, 5.2, -2.6, '#c98f5c', 'plaster'); floor(-20.5, -2.6, 20.5, 0, .02, WHT, M); eave(-21, 21, 5.4, 0, 1.4, WHT, .5, 1.3, layer='plaster'); merlons(-20.5, 20.5, 5.2, .1, .9, .9, P_, layer='plaster'); stairs(0, -2.4, 5.6, 7, 6, .5, .4, '#f0d3a4', 'stone')
        floor(-20.5, -14, 20.5, 14, 5.8, '#efcf9d', 'pave')
        for sx in (-1, 1):
            for sz in (-1, 1): chhatri(sx * 18.6, 5.8, sz * 12.2, 2.0, 2.7, P_, WHT, 8, 'plaster')
        box(0, 5.8, -4, 24, 5.4, 15, WHT, 'plaster', skip='bk')
        with at(0, 5.8, 3.55): [window(-10 + i * 2.5, 1.0, 0, 1.3, 2.8, '#f3dca6') if i != 4 else jharokha(0, 1.1, 0, 3.2, 2.9, 1.2, WHT, WHT, '#f3e0b8', 'plaster') for i in range(9)]; eave(-12.3, 12.3, 5.3, 0, 1.1, WHT, .4, 1.4, layer='plaster'); merlons(-12, 12, 5.4, .1, .9, .85, WHT, layer='plaster')
        dome(0, 11.2, -4, 4.3, WHT, M, 24); [chhatri(sx * 10, 11.2, sz, 1.5, 2.1, WHT, WHT, 8, 'plaster') for sx in (-1, 1) for sz in (2, -9)]; [chhatri(x, 11.2, 2, 1.0, 1.5, WHT, WHT, 4, 'plaster') for x in (-5, 5)]
        for i, (x, z) in enumerate(((-15, 4), (15, 4), (-15.5, -5), (15.5, -5), (-14, 9), (14, 9))): tree(x, 5.6, z, 6.5, 2.8, '#8a9f50', sun=sd, seed=i + 20, cards=80, sunc=sc, size=1.6)
        for s in (-1, 1): [flagpole(s * (4 + 5 * k), .6, 16.4, 6, ('#c9302c', '#f0a321')[k % 2], 2, 1.1) for k in range(3)]
    S.marks['palace'] = [-62, .62]; haze = '#f3a97c'
    ridge(-620, -900, 900, 170, ('#8d6f62', '#5f5a4c'), haze, .60, 14, .006, d=160); ridge(-400, -700, 700, 104, ('#8d6d50', '#565a38'), haze, .40, 21, .009, d=130); ridge(-250, -520, -60, 58, ('#94704a', '#5c6136'), haze, .22, 31, .014, d=80); ridge(-250, 70, 520, 66, ('#94704a', '#5c6136'), haze, .22, 37, .014, d=80)
    with at(-150, 8, -238, .3):       # a white palace on the far shore
        S.nolit = 1; W = lambda k: (rgb('#fff2dc') * k * .8 + rgb(haze) * .28) * .62; q = random.Random(2)
        for i in range(14): x = -56 + i * 8; h = q.uniform(9, 19); box(x, -10, 0, 8.6, h + 10, 12, W(1), 'plaster', tile=20); [rect(x - 3 + a * 2.2, h - 3 - b * 3.4, x - 1.9 + a * 2.2, h - 1.2 - b * 3.4, 6.1, W(.4), 'plaster') for a in range(3) for b in range(3)]; (lathe(x, h, 1, [(1.9, 0), (1.9, 2.4), (2.5, 2.5), (1.8, 3.2), (1.6, 4.2), (.7, 5.2), (.05, 6.4)], W(1.08), 'plaster', 9) if i % 2 else 0)
        S.nolit = 0
    return dict(sky=((.40, .44, .74), (1.35, .72, .42)), skyS=.95, sun=(sd, 6.4, '#ffb36e', .015))

# ------------------------------------------------------------------------------------------------ the ramparts on Diwali night
def diya(x, y, z, r=.05, l=0): lathe(x, y, z, [(r * .5, 0), (r, r * .5), (r * .9, r * .42), (.005, r * .3)], '#b9623a', 'mud', 7, dens=.4); S.marks.setdefault('flames', []).append([round(float(v), 2) for v in world((x, y + r * .55, z))] + [r * 2.2])
def torch(x, y, z, h=2.2, p=60, g=0): tube([(x, y, z), (x, y + h, z)], [.05, .04], '#6b4528', 'wood', 6); lathe(x, y + h, z, [(.05, 0), (.17, .16), (.19, .26), (.13, .24), (.01, .18)], GOLD, 'plaster', 10); S.marks.setdefault('fires', []).append([round(float(v), 2) for v in world((x, y + h + .22, z))] + [.42]); light(x, y + h + .55, z, p, '#ffb673', .16)
def night():
    ST = '#d9a06c'; S.group = 0
    floor(-7.5, -72, 7.5, 9, 0, '#d8ad80', 'pave', (10, 46)); floor(-1.25, -1.3, 1.25, 2.2, .02, '#ffffff', 'rug', uv=(1.15, 1.6))
    for s in (-1, 1):
        X = s * 7.5
        with at(X, 0, -31.5, -s * pi / 2): 
            L = 81; box(0, 0, -.45, L, 1.05, .9, ST, 'stone', skip='b'); merlons(-L / 2, L / 2, 1.05, -.45, 1.35, 1.25, ST, .4); rect(-L / 2, -30, L / 2, 1.05, -.9, shade(ST, .9), 'stone', (10, 4), face=-1, dens=.5)
            for i in range(80): diya(-L / 2 + .5 + i * 1.01, 1.05, -.20)
            for i in range(9): u = -36 + i * 9; torch(u, 0, .9, 2.3, 85); light(u + 4.5, 1.25, -.05, 14, '#ffb068', .3)
            for i in range(8): u = -31.5 + i * 9; banner(u, .0 + 1.0, .75, 1.0, 2.6, ('#b8232f', '#d9701c', '#7c2a6d', '#1f7a6b')[i % 4], pole=1); [tube([(u + e * .62, 0, .75), (u + e * .62, 3.65, .75)], .03, GOLD, 'plaster', 6, dens=.4) for e in (-1, 1)]
            for i in range(44): people(-36 + i * 1.6 + rnd(-.4, .4), rnd(.5, 1.5), 0, rnd(-.3, .3))
        for i, z in enumerate((-14, -44)):       # round bastions standing out from the wall
            lathe(X + s * 2.6, -30, z, [(5.2, 0), (4.0, 29), (4.3, 30), (4.3, 31), (4.1, 31), (4.1, 30), (.01, 30)], ST, 'stone', 24, dens=.6); chhatri(X + s * 3.2, 0, z, 1.9, 2.8, ST, '#f2dcb4', 8); light(X + s * 3.2, 2.6, z, 130, '#ffc27c', .3); [diya(X + s * 3.2 + math.sin(a) * 2.1, .32, z + math.cos(a) * 2.1) for a in np.linspace(0, 2 * pi, 17)[:-1]]
    for z in (-10, -24, -38, -52): garland((-7, 5.0, z), (7, 5.0, z), 1.0, .09, 26); [tube([(s * 7, 0, z), (s * 7, 5.1, z)], .05, GOLD, 'plaster', 6) for s in (-1, 1)]; 
    # palace face behind the archer
    with at(0, 0, 9, pi):
        archwall(3, 5, 6.2, 3.5, 2.8, 2.1, 1.0, '#e6b880', 'stone', trim=CREAM); rect(-7.5, 0, 7.5, 6.2, -3.4, '#ffffff', 'frieze', uv=(4, 1)); eave(-7.6, 7.6, 6.6, 0, 1.2, CREAM, .4, 1.1); wall(-7.5, 7.5, 6.6, 5, -.6, '#e6b880', 'plaster'); jharokha(0, 7.6, -.6, 3, 2.8, 1.2, '#e6b880', CREAM, win='#ffb95a'); [window(x, 7.8, -.6, 1.4, 2.4, CREAM) for x in (-4.6, 4.6)]; merlons(-7.5, 7.5, 11.6, -.5, 1.2, 1.1, ST); [chhatri(x, 11.6, -2, 1.5, 2.2, ST, '#f2dcb4', 8) for x in (-5, 5)]; [light(x, 3.6, -1.7, 240, '#ffc27c', .3) for x in (-5, 0, 5)]; [light(x, 4.5, 3.6, 90, '#ffb673', .3) for x in (-5, 5)]
    # the end of the walk: gate, then the Lamp Tower on its own rock
    with at(0, 0, -72):
        with at(0, 0, 0): archwall(1, 15, 7.5, 5.0, 3.0, 2.8, 1.6, ST, 'stone', trim=CREAM, back=False, seg=30, cusps=9); merlons(-7.5, 7.5, 7.5, 0, 1.3, 1.25, ST, .4); [rect(s * 4.9 - 1.1, 1.2, s * 4.9 + 1.1, 4.6, .03, '#ffffff', 'frieze', uv=(1, 1)) for s in (-1, 1)]; floor(-7.5, -1.6, 7.5, 0, 7.5, ST, 'pave'); [chhatri(s * 6, 7.5, -.9, 1.1, 1.7, ST, '#f2dcb4', 8) for s in (-1, 1)]; [torch(s * 3.1, 0, .8, 2.6, 120) for s in (-1, 1)]; [diya(-7 + i * .7, 7.52, .02, .07) for i in range(21)]
    with at(0, 0, -100):
        lathe(0, -34, 0, [(17, 0), (13, 14), (9.5, 26), (8.2, 31), (7.6, 33.5), (.01, 33.6)], '#8a6a50', 'sand', 20, dens=.4); r = 3.6
        for k in range(5):        # Lamp Tower: five storeys of balconies
            y = -.4 + k * 5.2; q = r - k * .42; lathe(0, y, 0, [(q, 0), (q * .97, 4.4)], '#e2b27c', 'stone', 8, rot=pi / 8, dens=.9); lathe(0, y + 4.4, 0, [(q * .97, 0), (q * 1.45, .35), (q * 1.45, .5), (q * .9, .8)], CREAM, 'stone', 16)
            for a in range(8):
                with at(0, y, 0, a * pi / 4): d = q * math.cos(pi / 8) * .985; window(0, 1.1, d + .02, .9 - k * .05, 2.2, CREAM, jali=0, dark='#ffb050'); [diya(e * .5, 4.92, q * 1.36, .10) for e in (-1, 1)]
            light(0, y + 2.4, q + 2.0, 200, '#ffba70', .5); light(q + 2, y + 2.4, 1, 90, '#ffba70', .5); light(-q - 2, y + 2.4, 1, 90, '#ffba70', .5)
        y = 25.6; lathe(0, y, 0, [(2.3, 0), (2.3, .5), (1.5, .6), (.9, 1.0), (.8, 1.6), (1.9, 2.3), (2.15, 3.0), (2.0, 3.0), (1.6, 2.6), (.01, 2.4)], GOLD, 'plaster', 24); S.marks['lamp'] = [0, round(y + 2.9, 2), -100]
        S.group = 1; light(0, y + 5, 0, 26000, '#ffc27c', .8); light(0, y + 4, 12, 9000, '#ffc27c', .8); S.group = 0
    S.group = 1
    for z in (-6, -22, -38, -54): light(0, 9, z, 900, '#ffc480', .8)
    S.group = 0
    # the blue city below, windows lit
    q = random.Random(12); S.nolit = 1
    for s in (-1, 1):
        for i in range(330):
            x = s * (16 + abs(q.gauss(0, 1)) * 60); z = q.uniform(-230, 25); w, d = q.uniform(5, 11), q.uniform(5, 11); h = q.uniform(4, 11); y = -30 + max(0, abs(x) - 26) * .30 + max(0, -z - 90) * .05; far = min(1, math.hypot(x, z) / 230); c = q.choice(['#4d74c9', '#3f63b8', '#6b8fd8', '#7f8fc4', '#c9b79a']); L0 = rgb(c) * .105 * (1 - far * .3) + rgb('#2b2f55') * .05 * far
            if abs(x) < 20 and z > -80: continue
            for f, k in ((('k', 't', 'l', 'r'), 1.0), (('k', 't', 'f'), .62), (('f', 'k', 'l', 'r'), .8)): box(x, y - 4, z, w, h + 4, d, L0 * k, 'plaster', skip='b' + ''.join(f), tile=8)
            for _ in range(q.randrange(2, 6)): a, b = x + q.uniform(-.38, .38) * w, y + q.uniform(.25, .85) * h; e = rgb(q.choice(['#ffb14a', '#ffcf7a', '#ff8f3a'])); rect(a - .32, b - .45, a + .32, b + .45, z + d / 2 + .05, e * .4, 'plaster', emit=1)
            if q.random() < .8: n = int(w / 1.1); [S.marks.setdefault('glow', []).append([round(x - w / 2 + (j + .5) * w / n, 1), round(y + h + .15, 1), round(z + d / 2, 1)]) for j in range(n)]
        floor(min(s * 10, s * 300), -320, max(s * 10, s * 300), 60, -31, rgb('#20264a') * .10, 'sand', (24, 8), lambda X, Z: np.maximum(0, np.abs(X) - 26) * .30 + np.maximum(0, -Z - 90) * .05, tile=30)
    floor(-60, -420, 60, -72, -31.1, rgb('#20264a') * .10, 'sand', tile=30); S.nolit = 0
    for k, (z0, h, a, sd2) in enumerate(((-520, 120, .5, 4), (-330, 62, .25, 9))): ridge(z0, -800, 800, h, (rgb('#6b6a9a') * .10, rgb('#46507c') * .10), rgb('#2b2f55') * .16, a, sd2, .008, base=-34, d=90)
    return dict(size=2048, sky=((.030, .042, .105), (.075, .060, .085)), skyS=1.0, sun=((-.386, .407, -.828), .22, '#aebcff', .02), groups=(0, 1), spp=128)

if __name__ == '__main__':
    n, out = sys.argv[1:3]; k = {'village': village, 'court': court, 'lake': lake, 'night': night}[n]()
    if '--quick' in sys.argv: k.update(size=1024, spp=16)
    print(n, 'built', len(S.P), 'sheets %.0fs' % (time.time() - T0), flush=True); bake(n, out, **k)
