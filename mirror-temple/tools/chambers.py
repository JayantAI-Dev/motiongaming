# The four chambers. Loaded by places.py; every function returns the exposure settings of its picture.
WX = 9.2
def floor_blocks(x0, x1, z0, z1, y, mats, s=1.25, skip=lambda x, z: False, jit=.012, gap=.02, h=.3):
    z = z0; r = 0
    while z < z1:
        x = x0 - (r % 2) * s * .5
        while x < x1:
            l = s * rnd(.8, 1.35)
            if not skip(x + l / 2, z + s / 2): box(x + l / 2, y - h + rnd(-jit, jit), z + s / 2, l - gap, h, s - gap, R.choice(mats), bevel=.02, ry=rnd(-.006, .006))
            x += l
        z += s; r += 1
on_board = lambda x, z, m=4.0: abs(x) < m and abs(z) < m
def niche(cx, y, z, m, m2, w=.42, h=1.15, lamp=None, awake=False, gold=None):
    panel(rect(cx - w - .28, y - .2, cx + w + .28, y + h + .42), [cusped(w, y + h * .55, y + h, cx, y, 7)[::-1]], z + .14, .5, m, .015); box(cx, y - .30, z - .02, w * 2 + .8, .12, .62, m2, bevel=.02); petals(cx - w - .28, cx + w + .28, y + h + .42, z + .16, m2, .14, .13, .04)
    if lamp: diya(cx, y - .17, z + .12, lamp, awake, 1.5, 16 if awake else 0)
def gobo(y, m, n, r, ext, seed=1, c=(0, 0)):
    """leaves overhead, never seen: only their shadows"""
    q = random.Random(seed); vs, fs = [], []
    for k in range(n):
        x, z = c[0] + q.uniform(-ext, ext), c[1] + q.uniform(-ext, ext)
        if N.noise(Vector((x * .35, z * .35, seed))) < -.02: continue
        a = q.uniform(0, 6.28); s = r * q.uniform(.5, 1.4); i = len(vs); yy = y + q.uniform(0, 1.5); vs += [(x + math.cos(a + b) * s * w, yy, z + math.sin(a + b) * s * w) for b, w in ((0, 1.6), (pi / 2, .6), (pi, 1), (3 * pi / 2, .6))]; fs.append((i, i + 1, i + 2, i + 3))
    o = mesh('gobo', vs, fs, m); o.visible_camera = False; o['mist'] = 1; return o

def court(on):
    A_, B_ = '#b5834f', '#d9ae77'; s1 = stone('s1', A_, B_, .85, .55, .8); s2 = stone('s2', '#a5703f', '#cf9d64', .85, .6, .9); s3 = stone('s3', '#c39a68', '#e2bd8b', .8, .5, 1.1); red = stone('red', '#8f4630', '#b5654a', .85, .5, 1); sl = stone('sl', '#cdab7c', '#e6cda2', .6, .22, .7, var=.08); sl2 = stone('sl2', '#bd9766', '#d8b98a', .6, .22, .7, var=.08); brass = metal('brass', '#c08a34', '#8a5c1e'); mir = metal('mir', '#e8eef2', '#cdd8de', .08); moss = mat('moss', '#3c5a1f', .95, col2='#6d8433', nscale=14, bump=.9, bscale=60); lf = leaf('ivyl', '#24511d', '#6d9a35'); lf2 = leaf('fernl', '#2f6b26', '#7fb045'); bark = stone('bark', '#6d5842', '#a08a6d', .95, .9, 1.6, dirt='#241a10', var=.1, fine=14); terr = mat('terr', '#a4532c', .8, col2='#83401f')
    board(sl, sl2, brass, red); skirt(s2, s3); floor_blocks(-10.5, 10.5, -5.6, 10, -.45, [s1, s2, s1, s3], skip=lambda x, z: on_board(x, z, 3.3)); quad(-12, -.8, -8, 12, -.8, 12, mat('earth', '#4a3420', 1))
    dsk = lambda u, y: abs(u) < DW + 1.0 and y < DH + 1.0
    ashlar(-WX, WX, -.45, 9.5, DZ, [s1, s2, s3, s1], skip=dsk, h=.62); door(s1, s3, brass, on, red); sundisc(0, 5.55, DZ + .05, 1.05, s3, brass, mir)
    for s in (-1, 1): ashlar(-5.4, 11, -.45, 5.4, s * WX, [s1, s2, s3], 'x', face=-s); petals(-5, 11, 3.0, s * (WX - .06), s3, .34, .32, .08, -s * pi / 2); box(s * (WX - .1), 2.8, 3, .5, .2, 16, s3)
    petals(-WX, WX, 4.15, DZ + .1, s3, .3, .28, .08) if False else None
    box(0, 6.95, DZ + .05, 18.4, .2, .5, s3); petals(-WX, WX, 7.15, DZ + .1, s3, .34, .34, .08); petals(-WX, WX, 6.95, DZ + .1, s2, .34, .3, .08, up=False)
    spread(column(5.6, .36, s3, red), [(x, -.45, z, 0, 1) for x in (-5.6, 5.6) for z in (-3.9, .4, 4.7)] ); [beamstone(x, -4.9, 5.4, 5.23, s3, s2) for x in (-5.6, 5.6)]; box(0, 5.15, -4.35, 7.6, .42, .7, s3, bevel=.03) if False else None
    for x in (-4.3, 4.3, -7.3, 7.3): niche(x, .9, DZ, s2, s3, lamp=terr, awake=on)
    for z in (-2, 2, 6): 
        for s in (-1, 1): diya(s * (WX - .32), 3.0, z, terr, on, 1.6, 14 if on else 0)
    # roots of the banyan pouring down over the wall
    q = random.Random(4)
    for k in range(26):
        x = -9.0 + k * .19 + q.uniform(-.2, .2) if k < 17 else q.uniform(5.7, 8.8); P = []; y = 9.4; z = DZ + .22; r = q.uniform(.035, .15) * (1.2 if k < 17 else .7); end = q.uniform(-.4, 2.4)
        while y > end: P.append((x, y, z)); y -= .28; x += q.gauss(.012, .06); z = max(DZ + .1, min(DZ + .5, z + q.gauss(0, .03)))
        if end < .4:
            for j in range(12): x += q.uniform(-.05, .16); z += .16; y = max(-.42, y - .12); P.append((x, y, z))
        for a in range(0, len(P) - 1): wire(P[a:a + 2], max(.012, r * (1 - .55 * a / len(P))), bark)
    for k in range(20): x = q.choice([q.uniform(-8.8, -1.6), q.uniform(2, 8.8)]); ivy(x, q.uniform(5.5, 9.2), DZ + .16, q.uniform(1.8, 4.6), lf, seed=k, stem=bark)
    for k in range(18): s = q.choice((-1, 1)); ivy(s * (WX - .12), q.uniform(3.4, 5), q.uniform(-4.4, 7), q.uniform(1, 2.8), lf, 'x', seed=50 + k)
    for x, z, s in [(-6.9, -3.9, .9), (-4.6, 5.4, .8), (4.7, 4.9, .75), (7.6, -3.4, 1), (-8.3, 1.8, .9), (8.4, 3, .8), (-4.75, -4.3, .55), (4.6, -4.4, .6), (0.4, 7.2, .7), (-1.9, 8.4, .8), (2.6, 8.9, .7)]: fern(x, -.45, z, s, lf2, int(x * 10))
    tf = group(lambda: tuftg(lf2))
    for k in range(150):
        x, z = q.uniform(-9, 9), q.uniform(-4.8, 9.6)
        if on_board(x, z, 4.15): continue
        copy(tf, x, -.45, z, q.uniform(0, 6), q.uniform(.5, 1.3))
    for k in range(46):
        x, z = q.uniform(-9, 9), q.uniform(-4.8, 9.6)
        if on_board(x, z, 4.25): continue
        ball(x, -.45, z, q.uniform(.1, .34), moss, .07, 1, q.uniform(.4, 1.1), 14)
    clear(tf)
    for x, z, a, s in [(-7.4, 4.3, .4, .7), (-6.6, 3.9, 1.1, .45), (7.2, 6.4, .3, .8), (7.0, -.9, .9, .5), (-7.9, -1.2, .2, .55)]: box(x, -.45, z, s, s * .7, s * .8, R.choice([s1, s2]), ry=a, rx=.08, bevel=.05)
    for x in (-3.85, 3.85): lathe(x, -.45, 5.1, [(0, 0), (.2, 0), (.24, .04), (.16, .1), (.34, .3), (.4, .48), (.36, .64), (.22, .74), (.21, .8), (.3, .86), (.27, .87), (.0, .7)], terr, 40)
    if on: sky('#7fb2e8', '#ffe2b0', '#ffcf90', .55); sun((.62, -.92, -.30), 9.5, '#ffd9a0', .012); gobo(13, lf, 2600, .26, 11, 3, (-8, 4)); area(-3, 11, 6, (0, 0, 0), 9, 9, 260, '#ffe2b8')
    else: sky('#2a4f86', '#4f7bb0', '#6f97bb', .42); area(-6, 11, 3, (0, 0, -1), 6, 6, 170, '#6fa6ea'); area(0, 9, -3.0, (0, 1, -5), 2, 1, 60, '#8fc0f5')
    return dict(ex=.62 if on else 1.9, glow=.06)
def tuftg(m):
    q = random.Random(5); vs, fs = [], []
    for k in range(34):
        x, z = q.gauss(0, .07), q.gauss(0, .07); a = q.uniform(0, 6.28); h = q.uniform(.1, .3); b = q.uniform(.2, .8) * h; w = .006; ca, sa = math.cos(a), math.sin(a); i = len(vs); vs += [(x - sa * w, 0, z + ca * w), (x + sa * w, 0, z - ca * w), (x + ca * b * .4 + sa * w, h * .65, z + sa * b * .4 - ca * w), (x + ca * b * .4 - sa * w, h * .65, z + sa * b * .4 + ca * w), (x + ca * b, h, z + sa * b)]; fs += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    mesh('tuftg', vs, fs, m)

def well(on):
    s1 = stone('w1', '#8d8a78', '#b9b299', .8, .5, .9, dirt='#1d2620', dk=.8); s2 = stone('w2', '#7b7d70', '#a6a48f', .85, .55, 1, dirt='#1b2822', dk=.85); s3 = stone('w3', '#a8a089', '#cdc3a5', .75, .45, 1, dirt='#26302a'); sl = stone('wsl', '#b9b7a6', '#d8d4c0', .5, .2, .7, var=.07); sl2 = stone('wsl2', '#a3a598', '#c6c6b4', .5, .2, .7, var=.07); brass = metal('brass', '#c39a4a', '#8c6426'); mir = metal('mir', '#e8eef2', '#cdd8de', .08); teal = stone('teal', '#1f5a5c', '#3b8583', .5, .3, 1.2, dirt='#0c2224'); terr = mat('terr', '#a4532c', .8, col2='#83401f'); pad = leaf('pad', '#1f5a34', '#4d8f4a'); pink = mat('lotus', '#f3a7c0', .5, col2='#fde3ea', nscale=8); lf = leaf('ivyl', '#1c4a2a', '#4f8a48')
    board(sl, sl2, brass, teal); skirt(s2, s3, -.62)
    WY = -.58; w = quad(-14, WY, -8, 14, WY, 13, watermat('water', '#0b5553', .02, .10, 1.7)); quad(-14, -2.4, -8, 14, -2.4, 13, mat('deep', '#06201f', 1))
    # the stepwell: pairs of little stairs that make diamonds, terrace above terrace
    def flight(m, m3):
        n = 6; H = 1.44; W2 = 1.5
        for s in (-1, 1):
            for i in range(n): box(s * (W2 - (i + .5) * W2 / n), 0, .24, W2 / n + .004, H * (i + 1) / n, .48, m if (i + (s > 0)) % 2 else m3, bevel=.012)
        panel(pointed(.17, .3, .52, 0, .12), [], .5, .02, mat('dark', '#0b0f0d', 1), .004)
    F = group(lambda: flight(s1, s3)); T = 1.44
    def terr_(k): return DZ + .3 - .5 * k
    for k in range(6):
        y = -.62 + k * T - .3; z = terr_(k)
        for i in range(-5, 6):
            x = i * 3.0 + (0 if k % 2 else 1.5)
            if abs(x) < 3.0 + (0 if y > 4.2 else .4) and y < 4.4: 
                continue
            copy(F, x, y, z - .5, 0, 1)
        for a, b in ([(-15, -2.6), (2.6, 15)] if y < 4.0 else [(-15, 15)]): box((a + b) / 2, y - .5, z - .75, b - a, T + .5, .5, s2, bevel=.02); box((a + b) / 2, y + T - .07, z - .45, b - a, .08, 1.0, s3, bevel=.02)
        for s in (-1, 1):
            X = s * (WX - .3 + .5 * k)
            if k < 4:
                for i in range(-2, 5): copy(F, X + s * .5, y, i * 3.0 + (0 if k % 2 else 1.5) - .6, -s * pi / 2, 1)
                box(X + s * .75, y - .5, 3, .5, T + .5, 17, s2, bevel=.02); box(X + s * .45, y + T - .07, 3, 1.0, .08, 17, s3, bevel=.02)
    clear(F)
    # pavilion round the door
    ashlar(-2.6, 2.6, -.9, 4.9, DZ, [s1, s3, s2], skip=lambda u, y: abs(u) < DW + 1.0 and y < DH + 1.0, h=.5); door(s1, s3, brass, on, teal, '#ffd9a0'); spread(column(5.0, .26, s3, teal), [(x, -.6, DZ + .75, 0, 1) for x in (-2.35, 2.35)]); box(0, 4.4, DZ + .35, 5.7, .22, 1.5, s3, bevel=.03); petals(-2.8, 2.8, 4.62, DZ + 1.05, s3, .28, .26, .07); petals(-2.8, 2.8, 4.4, DZ + 1.05, s1, .28, .24, .07, up=False)
    sundisc(0, 5.65, DZ + .35, .82, s3, brass, mir); panel(cusped(1.25, 5.2, 7.1, 0, 4.6, 9), [], DZ + .25, .5, s2, .03); petals(-1.3, 1.3, 4.72, DZ + .27, s3, .2, .2, .05)
    for x in (-2.35, 2.35): lathe(x, 4.62, DZ + .5, [(.42, 0), (.5, .05), (.52, .2), (.44, .42), (.24, .62), (.08, .74), (.05, .8), (.09, .86), (.0, 1.05)], s3, 40)
    for i in range(5): box(0, -.62 + i * .0, 0, .01, .01, .01, s1)
    box(0, -.62, -4.35, 2.6, .5, 1.1, s3, bevel=.02)
    q = random.Random(8); spots = []
    def free(x, z, r):
        if on_board(x, z, 4.3 + r) or z < -4.0 + r and abs(x) < 2.0: return False
        if any(math.dist((x, z), p[:2]) < r + p[2] for p in spots): return False
        spots.append((x, z, r)); return True
    def lily(x, z, r, a):
        n = 34; vs = [(x, WY + .012, z)] + [(x + math.cos(a + .18 + t * (6.283 - .36) / n) * r, WY + .012 + .02 * math.sin(t * 1.7) * r, z + math.sin(a + .18 + t * (6.283 - .36) / n) * r) for t in range(n + 1)]; mesh('lily', vs, [(0, i, i + 1) for i in range(1, n + 1)], pad)
    def lot(x, z, s):
        for lay, (c, r, h) in enumerate([(9, .16, .12), (8, .12, .17), (6, .07, .19)]):
            for k in range(c): a = 6.283 * k / c + lay * .3; o = petal(pink, .12 * s, h * 1.5 * s, .03 * s); o.location = V(x + math.cos(a) * r * .4 * s, WY + .03, z + math.sin(a) * r * .4 * s); o.rotation_euler = Euler((-(1.05 - lay * .38), 0, pi / 2 - a), 'XYZ')
        ball(x, WY + .06, z, .035 * s, brass)
    for k in range(260):
        x, z, r = q.uniform(-8.6, 8.6), q.uniform(-4, 10), q.uniform(.16, .42)
        if N.noise(Vector((x * .3, z * .3, 2))) > -.05 and free(x, z, r): lily(x, z, r, q.uniform(0, 6)); (q.random() < .28) and lot(x + r * .3, z, q.uniform(1.0, 1.7))
    for k in range(120):
        x, z = q.uniform(-8.6, 8.6), q.uniform(-4.2, 10)
        if free(x, z, .13): diya(x, WY + .004, z, terr, on, 1.25, 9 if on and k % 3 == 0 else 0)
    for k in range(5):
        for i in range(-5, 6):
            for g in (0, 1.5):
                x = i * 3.0 + g + (0 if k % 2 else 1.5); y = -.62 + k * T + T - .3
                if abs(x) > (3.4 if y < 4.4 else 0) and k: diya(x, y, terr_(k) - .12, terr, on, 1.4, 12 if on and (i + k) % 2 == 0 and abs(x) < 9 else 0)
    for k in range(14): s = q.choice((-1, 1)); ivy(s * q.uniform(3.4, 8.6), q.uniform(3.5, 8), DZ + .3, q.uniform(1, 2.4), lf, seed=k + 90)
    if on: sky('#1a2f5c', '#4a5f8e', '#c98a6a', .32); spot(-5, 16, 6, (0, 0, -1), 5200, 58, '#bfe0ff', .5, .3); area(0, 12, 0, (0, 0, -1), 10, 10, 300, '#6fa8d8'); area(5, 7, 7, (2, 0, -1), 5, 5, 260, '#ffb870')
    else: sky('#12244a', '#1f3f66', '#2c5a72', .34); spot(-7, 15, 3, (.4, 0, -1.6), 1500, 50, '#a8cdf5', .7, .4); area(5, 11, 6, (0, 0, -1), 7, 7, 120, '#5aa0b8')
    return dict(ex=1.0 if on else 3.4, glow=.09)

def hall(on):
    GLASS[0] = .9 if on else .16
    m1 = stone('m1', '#e6ddd4', '#f7f1ea', .35, .12, .6, dirt='#8a7466', dk=.55, var=.05, vein='#a99a94', coat=.15); m2 = stone('m2', '#d8c9be', '#efe5da', .35, .14, .7, dirt='#7c6456', dk=.6, var=.06, vein='#a18d86', coat=.1); rose = stone('rose', '#b56f6b', '#d99a92', .35, .15, 1, dirt='#5c2f2e', var=.08, coat=.15); sl = stone('msl', '#efe6dc', '#fbf6ef', .22, .06, .5, dirt='#a08f84', var=.03, vein='#c7b9b2', coat=.2); sl2 = stone('msl2', '#d9c4bb', '#eadbd2', .22, .06, .5, dirt='#907a72', var=.03, vein='#b39d97', coat=.2); gold = metal('gold', '#dba63c', '#b57c22', .22); mir = metal('mir', '#eef2f5', '#d5dee4', .05); green = stone('green', '#1d6b58', '#3f9a80', .25, .1, 2, var=.1, coat=.3); blue = stone('blue', '#1e3f86', '#3a64b4', .25, .1, 2, var=.1, coat=.3); brassd = gold; mari = mat('mari', '#f39a16', .8, col2='#e2660c', nscale=30); lf = leaf('ivyl', '#24511d', '#6d9a35')
    G = [tinted('g' + c, h) for c, h in (('r', '#ff2a3a'), ('o', '#ff9a1a'), ('g', '#19d67a'), ('b', '#2f6bff'), ('p', '#c23bff'), ('t', '#18d6e0'))]
    board(sl, sl2, gold, green); skirt(m2, m1); floor_blocks(-10.5, 10.5, -5.6, 10, -.45, [sl, sl2], 1.5, jit=.002, gap=.008, skip=lambda x, z: on_board(x, z, 3.3)); quad(-12, -.8, -8, 12, -.8, 12, m2)
    def flower(x, y, z, r, c, c2, wall=True):
        for k in range(8):
            a = k * pi / 4; o = petal(c, r * .42, r * .72, .012); 
            if wall: o.location = V(x + math.cos(a) * r * .16, y + math.sin(a) * r * .16, z); o.rotation_euler = Euler((0, pi / 2 - a, 0))
            else: o.location = V(x + math.cos(a) * r * .16, y, z + math.sin(a) * r * .16); o.rotation_euler = Euler((-pi / 2, 0, pi / 2 - a), 'XYZ')
        ball(x, y, z, r * .16, c2, 1 if wall else .4, 1, .4 if wall else 1)
    def vine(x, y0, y1, z, seed):
        q = random.Random(seed); P = [(x + .13 * math.sin((y - y0) * 5.2), y, z) for y in np.arange(y0, y1, .05)]; wire(P, .012, green)
        for i in range(4, len(P) - 3, 5): s = 1 if (i // 5) % 2 else -1; o = petal(green, .09, .17, .012); o.location = V(*P[i]); o.rotation_euler = Euler((0, s * 1.0, 0)); (i // 5) % 2 and flower(P[i][0] - s * .16, P[i][1] + .1, z, .10, [rose, blue, gold][(i // 10) % 3], gold)
    z = DZ
    outer = rect(-WX, -.45, WX, 9.4); holes = [pointed(DW + .9, DS + .5, DH + 1.0, 0, -.40)[::-1]]
    wins = [(-4.35, 1.05), (4.35, 1.05), (-7.25, 1.05), (7.25, 1.05)]
    for x, y in wins: holes.append(cusped(.82, y + 1.35, y + 2.5, x, y, 9)[::-1])
    for x in (-4.35, 4.35, -7.25, 7.25): holes.append(circle(x, 5.7, .72, 40)[::-1])
    panel(outer, holes, z, .5, m1, .02)
    def screen(cx, y0, w, h, zz, ax='z', at=0):
        """jali: a star lattice with coloured glass behind it"""
        hs = []; st_ = .28; ny = int(h / st_); nx = int(2 * w / st_)
        for j in range(ny + 1):
            for i in range(nx + 1): hs.append(star(cx - w + st_ * (i + .5 * (j % 2)), y0 + st_ * (j + .5), .125, .07, 6, pi / 6)[::-1])
        panel(rect(cx - w - .3, y0 - .3, cx + w + .3, y0 + h + .3), hs, zz, .06, m1, .006, ax, at)
        for j in range(6):
            for i in range(4): a, b = cx - w + 2 * w * i / 4, y0 + h * j / 6; g = G[(i * 2 + j * 5 + (i * j) % 3) % 6]; quad(a, b, zz - .12, a + w / 2, b + h / 6, zz - .12, g) if ax == 'z' else quad(at * 1.014, b, a, at * 1.014, b + h / 6, a + w / 2, g)
    for x, y in wins: screen(x, y, .85, 2.7, z - .2); petals(x - .95, x + .95, y - .16, z + .04, m2, .2, .16, .05); [vine(x + s * 1.12, y, y + 2.5, z + .012, int(x)) for s in (-1, 1) if abs(x + s * 1.12) < 8.8 and abs(x + s * 1.12) > 2.6]
    for x in (-4.35, 4.35, -7.25, 7.25): screen(x, 5.0, .75, 1.45, z - .2); ring_v(x, 5.7, z + .012, .76, .84, gold, 48)
    door(m1, m2, gold, on, rose, '#ffc27a', .9); sundisc(0, 5.75, z + .02, 1.12, m2, gold, mir, rays=20)
    for y, m in ((4.75, m2), (7.15, m2)): box(0, y, z + .06, 18.4, .14, .4, m); 
    petals(-WX, -2.0, 4.89, z + .12, m2, .24, .2, .06); petals(2.0, WX, 4.89, z + .12, m2, .24, .2, .06); petals(-WX, WX, 7.29, z + .12, rose, .24, .22, .06)
    for i in range(30): flower(-8.7 + i * .6, 7.75, z + .01, .17, [rose, blue, green, gold][i % 4], gold)
    for s in (-1, 1):
        at = s * WX; zs = [-2.6, .6, 3.8, 7.0]; panel(rect(-5.2, -.45, 11, 6), [cusped(1.0, 1.9, 3.2, c, .75, 9)[::-1] for c in zs], 0, .5, m1, .02, 'x', at)
        for c in zs: screen(c, .7, 1.05, 3.3, 0, 'x', at + s * .2)
    spread(column(6.2, .32, m1, rose, 12), [(x, -.45, zz, 0, 1) for x in (-5.75, 5.75) for zz in (-3.9, .4, 4.7)]); [beamstone(x, -4.9, 5.4, 5.83, m1, m2, .56) for x in (-5.75, 5.75)]
    # marigold strings between the columns
    fl = group(lambda: ball(0, 0, 0, .055, mari, seg=8))
    for s in (-1, 1):
        for a, b in ((-3.9, .4), (.4, 4.7)):
            for p in sag((s * 5.4, 4.2, a), (s * 5.4, 4.2, b), 1.0, 60): copy(fl, *p, 0, 1)
        for k in range(34): copy(fl, s * 1.98, 3.3 - k * .075, z + .45)
    clear(fl)
    for x, zz in [(-7.3, -3.7), (7.3, -3.7), (-7.4, 2.4), (7.4, 2.4), (-4.4, 6.3), (4.4, 6.3)]:        # tall brass lamp stands
        lathe(x, -.45, zz, [(0, 0), (.34, 0), (.36, .05), (.2, .12), (.06, .2), (.05, .6), (.09, .66), (.05, .72), (.05, 1.3), (.1, 1.36), (.05, 1.42), (.05, 1.7), (.3, 1.78), (.32, 1.82), (0, 1.76)], gold, 40)
        for k in range(5): a = 6.283 * k / 5; diya(x + math.cos(a) * .22, 1.34, zz + math.sin(a) * .22, gold, on, 1.0, 12 if on and k == 0 else 0)
    for x, zz, r in [(-7.0, 5.2, .5), (7.1, 5.6, .5), (0, 6.9, .62)]: lathe(x, -.45, zz, [(0, 0), (r * .7, 0), (r * .75, .06), (r * .5, .12), (r, .3), (r * 1.05, .36), (r * .94, .34), (r * .7, .24), (0, .2)], m2, 48); [ball(x + R.gauss(0, r * .3), -.45 + .27, zz + R.gauss(0, r * .3), .06, mari if k % 3 else rose, 1, 1, .7, 10) for k in range(40)]
    if on: sky('#ffcf9a', '#ff9e7a', '#ff8a6a', .55); sun((.18, -.80, .86), 7, '#ffb98c', .006); sun((-.95, -.80, .10), 5, '#ffb09a', .006); r_ = box(0, 9.4, 2.5, 19, .3, 16, m1); r_.visible_camera = False; r_['mist'] = 1; r_.hide_render = True; area(0, 9, 3, (0, 0, -1), 8, 7, 150, '#ffc4c0')
    else: sky('#4f5a94', '#6f6aa4', '#a07a9c', .34); area(-4, 11, 5, (0, 0, -1), 7, 7, 150, '#a8a4e0'); area(0, 3, -8, (0, 1, 0), 14, 6, 60, '#b48ac8')
    return dict(ex=.60 if on else 1.0, glow=.06)

def starry(on):
    b1 = stone('b1', '#20242f', '#3c4252', .5, .45, .9, dirt='#07080c', var=.25, coat=.1); b2 = stone('b2', '#2a2e3c', '#4b5166', .5, .4, 1, dirt='#090a0f', var=.2, coat=.1); b3 = stone('b3', '#38405a', '#5c6684', .4, .35, 1, dirt='#0b0d14', var=.15, coat=.15); sl = stone('ssl', '#4d5673', '#727ea0', .28, .1, .7, var=.06, vein='#8f9cc4', coat=.3, dirt='#12151f'); sl2 = stone('ssl2', '#3b435d', '#5b6686', .28, .1, .7, var=.06, vein='#7c89b0', coat=.3, dirt='#10131c'); gold = metal('gold', '#d9a441', '#9c6a1e', .25); mir = metal('mir', '#e9eff5', '#c9d6e2', .05); lapis = stone('lapis', '#132a6b', '#2b4fa6', .25, .12, 2.4, vein='#c79a3a', coat=.4, dirt='#060b1c'); st = glow('starg', '#bfe0ff', 13 if on else 3.0); sg = glow('sung', '#ffca6a', 16) if on else gold
    board(sl, sl2, gold, lapis); skirt(b2, b3); floor_blocks(-10.5, 10.5, -5.6, 10, -.45, [b1, b2, b1], 1.4, jit=.004, gap=.012, skip=lambda x, z: on_board(x, z, 3.3)); quad(-12, -.8, -8, 12, -.8, 12, b1)
    dsk = lambda u, y: abs(u) < DW + 1.0 and y < DH + 1.0
    ashlar(-WX, WX, -.45, 9.5, DZ - .06, [b1, b2, b1], skip=dsk, h=.75, lens=(1, 1.9)); door(b2, b3, gold, on, lapis, '#ffd58a', 1.2); q = random.Random(12)
    for s in (-1, 1): ashlar(-5.4, 11, -.45, 5.6, s * WX, [b1, b2], 'x', face=-s, h=.75, lens=(1, 1.9)); box(s * (WX - .1), 3.3, 3, .5, .16, 16, b3); petals(-5, 11, 3.46, s * (WX - .1), b3, .34, .3, .08, -s * pi / 2)
    # the sun wheel over the door, with planets on their rings
    cy = 6.0
    for r, w in ((1.75, .035), (2.35, .03), (3.0, .035), (3.7, .025)): wire([(math.cos(a) * r, cy + math.sin(a) * r, DZ + .16) for a in np.linspace(-.6 if r > 2.9 else 0, pi + .6 if r > 2.9 else 2 * pi, 90)], w, gold)
    sundisc(0, cy, DZ + .05, 1.15, lapis, gold, mir, sg, 24)
    for r, a, s, m in ((1.75, .5, .13, lapis), (1.75, 2.9, .1, gold), (2.35, 1.35, .17, b3), (2.35, 3.6, .12, mir), (3.0, .25, .2, gold), (3.0, 2.2, .15, lapis), (3.7, 1.0, .2, mir), (3.7, 2.55, .17, gold)): ball(math.cos(a) * r, cy + math.sin(a) * r, DZ + .24, s, m, seg=28)
    def lines(P, E, f, r=.034):
        for i, p in enumerate(P): ball(*f(*p), r * (1.5 if i % 4 == 0 else 1), st, seg=12)
        for a, b in E: wire([f(*P[a]), f(*P[b])], .008, gold)
    dipper = ([(0, .2), (.5, .45), (.95, .4), (1.4, .1), (1.5, -.4), (2.2, -.45), (2.3, .1)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 3)]); orion = ([(0, 1.2), (.9, 1.1), (.35, .55), (.5, .5), (.65, .45), (.05, -.2), (1.0, -.25), (.45, 1.6)], [(0, 1), (0, 2), (1, 4), (2, 3), (3, 4), (2, 5), (4, 6), (0, 7), (1, 7)]); swan = ([(0, 0), (.6, .3), (1.2, .6), (1.8, .9), (.9, 1.2), (1.5, -.1)], [(0, 1), (1, 2), (2, 3), (4, 2), (2, 5)])
    for (P, E), x, y, s in ((dipper, -8.2, 2.4, 1.0), (orion, 5.0, 1.7, 1.15), (swan, 6.9, 1.2, .8), (swan, -5.2, 1.0, .85), (dipper, 4.2, 4.9, 1), (orion, -5.6, 4.2, 1)): lines(P, E, lambda a, b, x=x, y=y, s=s: (x + a * s, y + b * s, DZ + .06))
    for s in (-1, 1):
        for (P, E), zz, y, k in ((orion, -3, 1.2, 1), (dipper, .6, 1.8, 1.1), (swan, 5, 1, 1)): lines(P, E, lambda a, b, zz=zz, y=y, k=k, s=s: (s * (WX - .06), y + b * k, zz + a * k))
    for k in range(260): x, y = q.uniform(-9, 9), q.uniform(.3, 9.2); (abs(x) > 2.4 or y > 7) and ball(x, y, DZ + .04, q.uniform(.008, .018), st, seg=6)
    # brass rings let into the floor round the platform
    for r, w in ((5.35, .05), (5.6, .02), (7.6, .04)): ring(0, -.445, .2, r, r + w, gold, 120, .003)
    for k in range(72): a = k * pi / 36; l = .22 if k % 6 else .5; x, zz = math.cos(a) * 5.75, .2 + math.sin(a) * 5.75; box(x + math.cos(a) * l / 2, -.452, zz + math.sin(a) * l / 2, l, .012, .02, gold, ry=-a, bevel=0)
    for k in range(80): a, r = q.uniform(0, 6.28), q.uniform(5.9, 9); x, zz = math.cos(a) * r, math.sin(a) * r; ball(x, -.45, zz, q.uniform(.01, .022), st, seg=8)
    spread(column(6.4, .34, b3, gold, 8), [(x, -.45, zz, 0, 1) for x in (-5.75, 5.75) for zz in (-3.9, 4.9)])
    def orrery(x, zz, s, a0):
        lathe(x, -.45, zz, [(0, 0), (.62 * s, 0), (.64 * s, .08), (.4 * s, .16), (.16 * s, .26), (.12 * s, .7), (.2 * s, .78), (.1 * s, .86), (0, .9)], b3, 48); c = (x, -.45 + .9 + .95 * s, zz); ball(*c, .2 * s, sg if on else gold, seg=40); cyl((x, .4, zz), (x, c[1], zz), .025, gold)
        for i, (r, t, u) in enumerate(((.95, .25, 0), (.86, 1.35, .5), (.76, .8, 1.6), (.64, 1.1, 2.6), (.5, .4, .9))):
            M = Euler((t, 0, u + a0)).to_matrix(); P = [tuple(Vector(c) + M @ Vector((math.cos(k * pi / 40) * r * s, math.sin(k * pi / 40) * r * s, 0))) for k in range(81)]; wire(P, .022 * s, gold); ball(*P[int(i * 17 + 5)], .06 * s, [mir, lapis, gold, b3, mir][i], seg=20)
    orrery(-7.35, .4, 1.15, 0); orrery(7.35, .4, 1.15, 1.1); orrery(-4.6, 6.6, .8, 2); orrery(4.7, 6.7, .8, .4)
    for x, zz in [(-7.6, -3.6), (7.6, -3.6), (-7.8, 4.2), (7.8, 4.2), (0, 7.3)]:
        lathe(x, -.45, zz, [(0, 0), (.3, 0), (.32, .06), (.12, .14), (.09, .5), (.36, .7), (.42, .86), (.38, .85), (0, .74)], b3, 40)
        if on: [diya(x + math.cos(a) * .2, .33, zz + math.sin(a) * .2, gold, True, 1.3, 14 if a == 0 else 0) for a in (0, 2.1, 4.2)]
        else: ball(x, .42, zz, .2, mir, seg=30)
    if on: sky('#16235a', '#2c3f8a', '#6a5fae', .55); area(0, 12, 1, (0, 0, -1), 6, 6, 900, '#ffd9a0', spread=1.6); area(-7, 10, 6, (0, 1, -3), 5, 5, 260, '#7f9dff'); area(0, 6, -2, (0, 6, -5), 3, 3, 90, '#ffd9a0')
    else: sky('#1c2440', '#35456e', '#56648c', .55); area(-5, 12, 2, (0, 0, -1), 5, 5, 420, '#a9bbe6', spread=2); area(6, 9, 6, (1, 1, -4), 4, 4, 130, '#a294d0')
    return dict(ex=1.25 if on else 1.5, glow=.1)
CHAMBERS = dict(court=court, well=well, hall=hall, star=starry)
