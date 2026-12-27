"""The sea monsters.   python beasts.py out_dir [name ...]     (run several at once, one name each)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from sculpt import *
OUT = sys.argv[1]
barn = lambda s, h, seed=0, thr=.35: lambda p: -h * np.clip((thr - cells(p / s, seed)) / thr, 0, 1) ** .5 * (fbm(p / (s * 5), 2) > .52)      # barnacle patches
wart = lambda s, h, seed=0: lambda p: -h * np.clip((.42 - cells(p / s, seed)) / .42, 0, 1) ** 2
rough = lambda s, h: lambda p: (fbm(p / s, 3) - .5) * h
def seepahi():       # clam soldier. bones: rock foot, lower shell, lid. hinge at (0, 13, -9)
    H = A(0, 13, -9)
    def shell(sg):
        def f(p):
            q = (p - H) * A(1, sg, 1); ang = np.arctan2(q[..., 0], q[..., 2] + 2.5); r = np.hypot(q[..., 0], q[..., 2]); rib = np.cos(ang * 13); R = 21.5 + rib * .9; y = 8.2 * np.clip(1 - (r / R) ** 2.2, 0, 1) ** .62 * (1 + .10 * rib) ; grow = .35 * np.sin(r * 1.5 + fbm(p / 6, 2) * 3); d = np.maximum((q[..., 1] - y - grow * .6) * .62, (r - R) * .8); inner = np.maximum(-(q[..., 1] - y + 1.3) * .62, 0); return np.maximum(np.maximum(d, -(q[..., 1] - y + 1.5) * .62), -q[..., 1] - .4) + 0 * inner
        return f
    foot = Clay((-17, -16, -17), (17, 13, 15), 110, 3200).add(lambda p: cap(p, (0, -16, -1), (0, 5, -1), 12, 8.5), b=.1, a=.33).skin(rough(7, 4.5)).skin(barn(2.4, 1.0)); foot.add(lambda p: ell(p, (0, 8, -3), (8, 4, 6)), 3, b=.6)
    lo = Clay((-24, 2, -13), (24, 24, 15), 170, 7000).add(shell(-1), .2, b=lambda p: .35 + .5 * vn(p / 3.), a=.33).skin(barn(2.0, .8, 3)); lo.add(lambda p: ell(p, (0, 11.6, 1), (15, 3.2, 9.5)) + (fbm(p / 2.2, 2) - .5) * 1.0, .4, a=1.); lo.add(lambda p: L(p - A(0, 15.6, 3.4)) - 4.0, .15, g=1., a=.66)      # flesh and the pearl
    for s in (-1, 1): lo.add(lambda p, s=s: cap(p, (s * 8, 13, 5), (s * 8.6, 18, 7.4), 1.2, .9), .8, b=.8, a=0); lo.add(lambda p, s=s: L(p - A(s * 8.7, 19.2, 7.9)) - 2.0, .1, a=.66); lo.dent(lambda p, s=s: L(p - A(s * 8.8, 19.4, 10.0)) - .85, .1, a=1., b=1.)
    lid = Clay((-24, 11, -13), (24, 25, 15), 170, 6000).add(shell(1), .2, b=lambda p: .35 + .5 * vn(p / 3.), a=.33).skin(barn(2.0, .9, 9)); save(OUT + '/seepahi.bin', [foot.mesh(0), lo.mesh(1), lid.mesh(2)], ['foot', 'low', 'lid'], hinge=H.tolist())
def jhinga():        # leaping prawn, 26 m, swims towards +z. bones along the back
    J = [(0, 0, 13), (0, 2.2, 7), (0, 3.4, 1), (0, 2.6, -5), (0, -.6, -10), (0, -4.6, -12.5)]; rad = [1.2, 3.1, 3.5, 3.0, 2.2, 1.2]
    c = Clay((-7, -12, -17), (7, 9, 19), 190, 7000)
    for i in range(9):
        t = i / 8 * 4.6; k = int(t); u = t - k; q = np.array(J[k]) * (1 - u) + np.array(J[min(5, k + 1)]) * u; r = np.interp(t, range(6), rad); c.add(lambda p, q=q, r=r: ell(p, q, (r * 1.0, r * 1.05, 2.4)), .35, b=lambda p, i=i: np.full(p.shape[:-1], .25 + .5 * (i % 2)), a=.33)
    c.add(lambda p: cap(p, (0, 3.0, 11), (0, 5.4, 18.4), .9, .1), .5, b=1., a=.33); c.add(lambda p: ell(p, (0, -5.4, -13.6), (5.4, .7, 3.4)), .5, b=1., a=.33)
    for s in (-1, 1):
        c.add(lambda p, s=s: cap(p, (s * 1.6, 1.6, 12), (s * 2.9, 2.6, 13.4), .5), .3); c.add(lambda p, s=s: L(p - A(s * 3.3, 3.0, 13.8)) - 1.15, .05, a=.66, g=.55); c.add(lambda p, s=s: path(p, [(s * 1.6, -1.5, 8), (s * 4.6, -3.4, 11), (s * 3.6, -4.6, 15.4)], [.9, .7, 1.3]), .4, b=.9, a=.33); c.add(lambda p, s=s: path(p, [(s * 3.2, -4.4, 15.4), (s * 2.4, -4.4, 18.4)], [.6, .15]), .3, b=1., a=.33)
        for z in (5, 2, -1, -4): c.add(lambda p, s=s, z=z: path(p, [(s * 1.7, -.5, z), (s * 3.2, -3.4, z + 1), (s * 2.6, -6, z + .2)], [.55, .4, .15]), .3, b=.1)
    c.skin(rough(1.2, .22)); S = np.array([.0, .34, .68, 1.]); 
    def W(v): t = np.clip((13 - v[:, 2]) / 26, 0, 1); w = np.zeros((len(v), 64)); [w.__setitem__((slice(None), i), np.clip(1 - np.abs(t - S[i]) * 3, 0, 1) + 1e-5) for i in range(4)]; return w
    P = [c.mesh(weights=W)]; [P.append(tube([(s * (1 + 3.4 * t), 3.4 + 7 * t - 6.5 * t * t, 13 + 3 * math.sin(t * 3) - 14 * t * t) for t in np.linspace(0, 1, 12)], [.28, .06], n=5, b=1., weights=W)) for s in (-1, 1)]; save(OUT + '/jhinga.bin', P, ['b0', 'b1', 'b2', 'b3'], joints=[[0, 0, 11], [0, 3, 4], [0, 2, -5], [0, -4, -12]])
def phugga():        # the balloon that ticks. 7 m radius
    c = Clay((-11, -10, -11), (11, 10, 11), 170, 5200).add(lambda p: ell(p, (0, 0, 0), (7.2, 6.6, 7.0)), b=lambda p: np.clip(.5 + p[..., 1] / 8, 0, 1)); g = (1 + 5 ** .5) / 2; r = np.random.default_rng(2)
    for i in range(58): y = 1 - 2 * (i + .5) / 58; t = 2 * math.pi * i / g; q = math.sqrt(1 - y * y); d = np.array([q * math.cos(t), y, q * math.sin(t)]); c.add(lambda p, d=d: cap(p, d * 6.2, d * 9.6, .75, .08), .35, b=1., g=.7, a=.33) if d[2] < .72 else None
    c.add(lambda p: np.hypot(np.hypot(p[..., 0] / 1.35, p[..., 1] + 1.2) - 1.3, p[..., 2] - 6.9) - .62, .4, a=1.); c.dent(lambda p: ell(p, (0, -1.2, 7.4), (1.3, .8, 1.6)), .2)
    for s in (-1, 1): c.add(lambda p, s=s: L(p - A(s * 3.2, 2.2, 5.6)) - 1.75, .15, a=.66); c.dent(lambda p, s=s: L(p - A(s * 3.6, 2.3, 7.3)) - .8, .08, a=1., b=1.); c.add(lambda p, s=s: ell(p, (s * 8, -.4, .5), (2.6, 1.7, .4)), .4, b=.8)
    c.add(lambda p: ell(p, (0, .5, -8.4), (.45, 2.8, 2.4)), .5, b=.8).skin(rough(1.5, .25)); save(OUT + '/phugga.bin', [c.mesh(0)], ['b'])
def karkat():        # ship-wearing crab. parts at their joints
    B = ['body', 'eyeL', 'eyeR', 'uaL', 'clawL', 'pinL', 'uaR', 'clawR', 'pinR'] + [f'{k}{i}{s}' for s in 'LR' for i in range(3) for k in 'ts']; I = {b: i for i, b in enumerate(B)}; sk = lambda c: c.skin(wart(2.2, .55)).skin(barn(3.0, .9, 5)).skin(rough(4, .7))
    b = sk(Clay((-30, -14, -22), (30, 15, 23), 200, 11000)); b.add(lambda p: ell(p, (0, 0, 0), (26, 9.5, 17)), b=lambda p: np.clip(.45 + p[..., 1] / 14, 0, 1), a=.33); b.add(lambda p: ell(p, (0, -4, 2), (20, 8, 14)), 3, b=0., a=.33)
    for i in range(9): x = -22 + i * 5.5; b.add(lambda p, x=x: cap(p, (x * .9, 1.5, math.sqrt(max(0, 1 - (x / 27) ** 2)) * 15), (x * 1.0, 3.4, math.sqrt(max(0, 1 - (x / 27) ** 2)) * 20.5), 2.0, .3), 1.2, b=1., a=.33)
    for x in (-5.4, -1.9, 1.9, 5.4): b.add(lambda p, x=x: path(p, [(x, -3.0, 14.5), (x * 1.2, -6.5, 18), (x * .7, -10, 16.4)], [1.9, 1.3, .5]), .8, b=.6, a=.33)
    b.dent(lambda p: ell(p, (0, -4.6, 17), (6.2, 2.6, 4)), .8); b.add(lambda p: ell(p, (0, -4.4, 13.2), (4, 1.8, 2)), .3, g=.9, a=1.)
    P = [b.mesh(I['body'])]
    e = Clay((-3, -1.5, -3), (3, 11, 4), 70, 900).add(lambda p: cap(p, (0, -1, 0), (0, 6.4, .8), 1.5, 1.0), b=.7).add(lambda p: L(p - A(0, 8, 1)) - 2.5, .2, a=.66).dent(lambda p: ell(p, (0, 8.3, 3.6), (.6, 1.6, 1.0)), .1, a=1., b=1.).mesh(I['eyeR']); P += [e, flip(e, {I['eyeR']: I['eyeL']})]
    u = sk(Clay((-7, -7, -4), (9, 7, 22), 110, 2200)).add(lambda p: path(p, [(0, 0, 0), (2.5, 1.5, 9), (0, 0, 18)], [4.2, 4.8, 3.6]), b=.55, a=.33)
    for z in (5, 9, 13): u.add(lambda p, z=z: cap(p, (4, 3, z), (7.5, 6, z), 1.4, .2), .8, b=1., a=.33)
    c = sk(Clay((-10, -9, -4), (10, 12, 27), 150, 4600)).add(lambda p: ell(p, (0, 0, 9), (6.0, 7.6, 11)), b=lambda p: np.clip(.4 + p[..., 1] / 14, 0, 1), a=.33); c.add(lambda p: path(p, [(0, -3.4, 15), (0, -5.2, 21), (0, -2.0, 25.6)], [4.2, 3.0, .5]), 1.5, b=.9, a=.33)
    for z in (17, 19.8, 22.4): c.add(lambda p, z=z: ell(p, (0, -2.0 - (z - 17) * .1, z), (1.4, 1.5, 1.2)), .4, b=.0, a=.33)
    for z in (4, 9, 13): c.add(lambda p, z=z: cap(p, (0, 6, z), (0, 10.4, z + 1), 1.6, .2), .9, b=1., a=.33)
    n = sk(Clay((-5, -5, -4), (5, 9, 19), 110, 2200)).add(lambda p: path(p, [(0, 0, 0), (0, 3.6, 7), (0, .6, 16.6)], [3.4, 3.4, .4]), b=.95, a=.33)
    for z in (6, 9, 12): n.add(lambda p, z=z: ell(p, (0, .8, z), (1.3, 1.5, 1.2)), .4, b=.0, a=.33)
    for q, k in ((u, 'ua'), (c, 'claw'), (n, 'pin')): m = q.mesh(I[k + 'R']); P += [m, flip(m, {I[k + 'R']: I[k + 'L']})]
    t = sk(Clay((-4, -5, -5), (24, 7, 5), 90, 1100)).add(lambda p: path(p, [(0, 0, 0), (9, 2.4, 0), (20, 0, 0)], [3.2, 3.6, 2.4]), b=.5, a=.33).mesh(0); s = sk(Clay((-4, -29, -4), (6, 4, 4), 100, 1000)).add(lambda p: path(p, [(0, 0, 0), (2.4, -10, 0), (0, -27, 0)], [2.7, 2.5, .4]), b=.75, a=.33).mesh(0)
    for S in 'RL':
        for i in range(3):
            for m, k in ((t, 't'), (s, 's')): P.append(flip(m, {0: I[f'{k}{i}{S}']}) if S == 'L' else [m[0], m[1], m[2], m[3], np.roll(m[4], I[f'{k}{i}{S}'], 1)])
    save(OUT + '/karkat.bin', P, B)
def ashta():         # octopus: head, and one arm that is used eight times
    h = Clay((-24, -14, -34), (24, 52, 22), 200, 11000).add(lambda p: ell(rx(p, 18, (0, 22, -6)), (0, 27, -8), (17.5, 22, 19)), b=lambda p: np.clip(.25 + fbm(p / 7, 2) * .5 + p[..., 1] / 90, 0, 1)); h.add(lambda p: ell(p, (0, 5, 2), (14.5, 10, 13)), 7, b=.3); h.add(lambda p: ell(p, (0, -7, 0), (17, 7, 16)), 5, b=.2)
    for s in (-1, 1): h.add(lambda p, s=s: ell(p, (s * 9.6, 11, 9.5), (5.8, 5.6, 6)), 2.5, b=.7); h.add(lambda p, s=s: L(p - A(s * 10.4, 11.6, 12.4)) - 4.2, .3, a=.66, g=.5); h.dent(lambda p, s=s: box(rz(p, s * -14, (s * 10.6, 11.6, 16.6)), (s * 10.8, 11.6, 16.8), (2.9, .75, 1.6), .5), .15, a=1., b=1.); h.add(lambda p, s=s: ell(rz(p, s * -20, (s * 10, 16, 11)), (s * 10, 16.2, 11), (6.4, 1.9, 6.4)), 1.0, b=.9)
    h.add(lambda p: cap(p, (0, 2, 12), (0, -1, 20), 3.0, 2.2), 1.5, b=.6); h.dent(lambda p: L(p - A(0, -1.2, 22)) - 1.8, .4); h.skin(wart(3.4, 1.2)).skin(wart(1.5, .35, 7)).skin(rough(9, 1.8))
    NB, LEN = 10, 74.; r = lambda y: 6.0 * (1 - np.clip(y / LEN, 0, 1)) ** .82 + .5
    def arm(p): y = np.clip(p[..., 1], 0, LEN); return (np.hypot(p[..., 0], p[..., 2] * 1.12) - r(y)) * .9 + np.maximum(p[..., 1] - LEN, 0)
    t = Clay((-7.6, -2, -9), (7.6, 76, 9), 330, 6400).add(arm, b=lambda p: np.clip(.55 - p[..., 2] / 8 + (fbm(p / 5, 2) - .5), 0, 1))
    for i in range(22):
        y = 4 + 66 * (i / 21) ** .86; R = r(y)
        for s in (-1, 1): t.add(lambda p, y=y + s * .8, R=R, s=s: np.hypot(np.hypot(p[..., 0] - s * R * .42, p[..., 1] - y) - R * .20, p[..., 2] - R * .92) - R * .13, .12 * R ** .5, b=0., a=1.)
    t.skin(wart(2.0, .3, 3))
    def W(v): u = np.clip(v[:, 1] / LEN, 0, 1) * (NB - 1); w = np.zeros((len(v), 64)); [w.__setitem__((slice(None), i), np.clip(1 - np.abs(u - i) / 1.2, 0, 1) + 1e-6) for i in range(NB)]; return w
    save(OUT + '/ashta.bin', [h.mesh(0)], ['head']); save(OUT + '/ashta-arm.bin', [t.mesh(weights=W)], [f'b{i}' for i in range(NB)], len=LEN)
def vidyut():        # electric eel: head with jaw, and a long body that follows a path
    h = Clay((-11, -7, -16), (11, 13, 20), 190, 8000).add(lambda p: ell(p, (0, 1.5, 0), (7.4, 6.2, 13)), b=lambda p: np.clip(.5 + p[..., 1] / 9, 0, 1)); h.add(lambda p: ell(p, (0, 2.2, 11), (5.4, 3.0, 8.2)), 3, b=.6); h.dent(lambda p: ell(p, (0, -2.6, 12), (5.6, 3.6, 10)), .5)
    for i in range(8):
        for s in (-1, 1): z = 3.4 + i * 2.0; x = s * 4.7 * math.sqrt(max(.05, 1 - ((z - 8) / 11.6) ** 2)); h.add(lambda p, x=x, z=z, l=2.0 + (i % 3) * .9 + (i > 5) * 1.0: cap(p, (x, .6, z), (x * .92, .4 - l, z + .5), .62, .06), .15, b=0., a=.33)
    for s in (-1, 1):
        h.add(lambda p, s=s: L(p - A(s * 5.4, 4.4, 7.0)) - 1.7, .3, a=.66, g=1.); h.add(lambda p, s=s: ell(rz(p, s * 24, (s * 5, 6, 6.4)), (s * 5.0, 6.2, 6.0), (2.8, 1.0, 3.6)), .6, b=1.)
        for k in range(4): h.add(lambda p, s=s, k=k: path(p, [(s * 6, 3 - k * 1.6, -5), (s * (10 - k * .3), 7.5 - k * 3.6, -12)], [1.0, .2]), .8, b=1., g=.8); 
    for k in range(5): h.add(lambda p, k=k: cap(p, (0, 6.4 - abs(k - 2) * .4, 4 - k * 4), (0, 11.4 - abs(k - 2) * 1.0, 0 - k * 4), 1.1, .15), 1.0, b=1., g=.8)
    h.skin(wart(1.3, .22)).skin(rough(5, .9))
    j = Clay((-7, -6, -4), (7, 5, 20), 130, 2600).add(lambda p: ell(p, (0, -1.4, 8.4), (4.9, 2.3, 10.4)), b=.2); j.dent(lambda p: ell(p, (0, 1.6, 9.4), (4.0, 2.6, 9.0)), .3)
    for i in range(7):
        for s in (-1, 1): z = 4.4 + i * 2.0; x = s * 4.1 * math.sqrt(max(.05, 1 - ((z - 8.4) / 10.4) ** 2)); j.add(lambda p, x=x, z=z, l=1.7 + (i % 2) * .9: cap(p, (x, -.6, z), (x * .92, .2 + l, z + .3), .5, .05), .12, b=0., a=.33)
    NB, LEN = 16, 150.; r = lambda y: np.interp(y, [0, 12, 60, 110, 140, 150], [6.0, 6.8, 6.4, 4.6, 2.4, .6])
    def body(p): y = np.clip(p[..., 1], 0, LEN); return (np.hypot(p[..., 0], p[..., 2]) - r(y)) * .9 + np.maximum(p[..., 1] - LEN, 0)
    t = Clay((-9, -1, -13), (9, 151, 9), 420, 9000).add(body, b=lambda p: np.clip(.45 - p[..., 2] / 9, 0, 1)); t.add(lambda p: np.maximum(np.abs(p[..., 0]) - .7, np.maximum(-(p[..., 2] + r(np.clip(p[..., 1], 0, LEN)) + 3.2 + 1.2 * np.sin(p[..., 1] * .9)), p[..., 2])), 1.0, b=1., g=.7)
    for s in (-1, 1): t.add(lambda p, s=s: np.where(np.abs((p[..., 1] + s * .0) % 7.5 - 3.75) < 9, L(np.stack([(p[..., 0] - s * r(np.clip(p[..., 1], 0, LEN)) * .92) * 1.2, ((p[..., 1] % 7.5) - 3.75) * .62, p[..., 2] * .9], -1)) - .30 * r(np.clip(p[..., 1], 0, LEN)), 9), .4, g=1., a=.66)
    t.skin(wart(1.6, .22, 4))
    def W(v): u = np.clip(v[:, 1] / LEN, 0, 1) * (NB - 1); w = np.zeros((len(v), 64)); [w.__setitem__((slice(None), i), np.clip(1 - np.abs(u - i) / 1.2, 0, 1) + 1e-6) for i in range(NB)]; return w
    save(OUT + '/vidyut.bin', [h.mesh(0), j.mesh(1)], ['head', 'jaw']); save(OUT + '/vidyut-body.bin', [t.mesh(weights=W)], [f'b{i}' for i in range(NB)], len=LEN)
def kurma():         # the old mother: an island with a turtle under it
    s = Clay((-74, -14, -86), (74, 52, 62), 220, 14000); dome = lambda p: ell(p, (0, 0, -12), (66, 34, 70)); s.add(lambda p: np.maximum(dome(p), -p[..., 1] - 8), b=lambda p: np.clip((p[..., 1] - 13 + (fbm(p / 11, 3) - .5) * 26) / 9, 0, 1), a=.33)
    def scute(p): q = np.stack([p[..., 0] / 20 , p[..., 2] / 21 + .5 * (np.floor(p[..., 0] / 20 + .5) % 2), p[..., 0] * 0], -1); f = np.abs((q[..., :2] + .5) % 1 - .5); m = np.maximum(f[..., 0], f[..., 1]); return 3.4 * np.clip((m - .36) / .12, 0, 1) - 3.2 * np.clip(1 - m / .4, 0, 1)
    s.skin(scute).skin(rough(16, 9)).skin(rough(4, 1.8)); s.add(lambda p: np.hypot(np.hypot(p[..., 0] / 66, (p[..., 2] + 12) / 70) * 66 - 66, p[..., 1] + 3) - 4.8, 3, b=.0, a=.33)
    h = Clay((-15, -13, -12), (15, 16, 32), 170, 7000).add(lambda p: ell(p, (0, 1, 8), (11.5, 9.4, 15)), b=lambda p: np.clip(.4 + p[..., 1] / 16 + (fbm(p / 5, 2) - .5) * .8, 0, 1)); h.add(lambda p: ell(p, (0, -1.6, 21), (6.8, 5.6, 7.4)), 3, b=.35, a=.33); h.dent(lambda p: box(p, (0, -4.0 , 20), (11, .55, 13), .3), .3); h.add(lambda p: ell(p, (0, -6.4, 14), (8, 3, 11)), 1.4, b=.15)
    for q in (-1, 1): h.add(lambda p, q=q: ell(p, (q * 8.6, 4.2, 14.4), (3.4, 3.3, 3.6)), 1.6, b=.8); h.add(lambda p, q=q: L(p - A(q * 9.6, 4.2, 15.4)) - 2.7, .2, a=.66, g=.35); h.dent(lambda p, q=q: L(p - A(q * 12.2, 4.3, 16.8)) - 1.3, .1, a=1., b=1.); h.add(lambda p, q=q: ell(rz(p, q * 16, (q * 9, 7, 14)), (q * 9.0, 7.0, 14.4), (4.2, 1.5, 5)), .8, b=.9)
    h.add(lambda p: ell(p, (0, 0, -5), (9, 8, 9)), 3, b=.3); h.skin(wart(2.6, .6)).skin(rough(6, 1.6)).skin(lambda p: .35 * np.clip(ridge(p / 3.4) - .7, 0, 1) * 3)
    n = Clay((-11, -10, -30), (11, 10, 8), 110, 2600).add(lambda p: cap(p, (0, 0, -27), (0, 0, 4), 9.4, 7.8), b=.2).skin(lambda p: .7 * np.sin(p[..., 2] * 1.0 + 1.6 * fbm(p / 5, 2))).skin(wart(2.4, .5, 5))
    f = Clay((-6, -8, -16), (54, 8, 20), 170, 4200).add(lambda p: ell(rz(p, 0), (4, 0, 0), (12, 6, 10)), b=.4).add(lambda p: np.maximum(np.hypot((p[..., 0] - 26) / 27, (p[..., 2] - 3 + (p[..., 0] / 26) ** 2 * 3.0) / 11.5) * 11 - 11, np.abs(p[..., 1]) - 2.6 * np.clip(1.25 - p[..., 0] / 54, .2, 1)), 3, b=lambda p: np.clip(.3 + fbm(p / 4, 2) * .7, 0, 1), a=.33).skin(wart(3.2, .7, 2)).mesh(3)
    save(OUT + '/kurma.bin', [s.mesh(0), n.mesh(1), h.mesh(2), f, flip(f, {3: 4})], ['shell', 'neck', 'head', 'finR', 'finL'])
for n in sys.argv[2:] or ['seepahi', 'jhinga', 'phugga', 'karkat', 'ashta', 'vidyut', 'kurma']: globals()[n]()
