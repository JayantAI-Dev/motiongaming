"""What stands in the ship, the hospital, the train, the mine and the haveli: python props2.py out_dir     writes props-<place>.bin
Same rules as props.py: foot at y = 0, back towards -z, front towards +z. Hanging things have y = 0 at the ceiling."""
import sys, numpy as np
from mesh import Mesh, write, rng
from props import P as HP, W, B, IR, ST, WH, RD, GR, DK, leg, panels, soft, shade, pframe, wheel
pi = np.pi; NV = '#26384a'; OR = '#b8501c'; YL = '#c89a28'; CR = '#c8bca0'; RU = '#7a4a30'; MI = '#8fa89a'; GL = '#4a5a56'
S = {k: {} for k in ('ship', 'ward', 'train', 'mine', 'haveli', 'park')}
def prop(*sets):
    def f(q):
        for s in sets: S[s][q.__name__] = q
        return q
    return f
def rod(m, a, b, r, c=IR, mat='metal', n=8): return m.tube(mat, [a, b], r, c, n)
def ring(m, R, r, c, x=0, y=0, z=0, ax='z', mat='metal', n=33, k=8):
    t = np.linspace(0, 2 * pi, n); a, b, o = np.cos(t) * R, np.sin(t) * R, 0 * t; q = dict(z=(a, b, o), y=(a, o, b), x=(o, a, b))[ax]; return m.tube(mat, np.stack(q, 1) + [x, y, z], r, c, k)
def rivets(m, x0, x1, y, z, n, c=IR): [m.lathe('metal', [(.014, 0), (.011, .008), (0, .010)], x, y, z, c, 6, rx=pi / 2) for x in np.linspace(x0, x1, n)]
# ------------------------------------------------ doors: hinge at x = 0, 0.98 wide
@prop('ship', 'mine', 'park')
def door_steel():
    m = Mesh(); m.box('metal', .98, 2.1, .05, .49, 0, 0, '#6a7a72', .02)
    for s in (-1, 1):
        for y in (.28, 1.2): m.box('metal', .78, .7, .02, .49, y, s * .03, '#5c6c66', .012)
        m.box('metal', .9, .05, .03, .49, 1.04, s * .035, IR); q = wheel(); m.put(q, .52, 1.08, s * .10); m.tube('metal', [(.52, 1.08, 0), (.52, 1.08, s * .1)], .018, IR); rivets(m, .06, .92, .1, s * .026 - (s < 0) * .01, 8); rivets(m, .06, .92, 1.98, s * .026 - (s < 0) * .01, 8)
        for y in (.5, 1.05, 1.6): m.box('metal', .16, .05, .035, .9, y, s * .035, IR)
    return m
@prop('ward')
def door_white():
    m = Mesh(); m.box('enamel', .98, 2.1, .045, .49, 0, 0, '#c4ccbe', .008)
    for s in (-1, 1): m.box('metal', .9, .28, .006, .49, .04, s * .026, ST); m.box('metal', .16, .3, .006, .88, 1.0, s * .026, ST); m.box('glass', .26, .42, .008, .49, 1.45, s * .022, '#1a2224'); [m.box('metal', w, h, .012, x, y, s * .024, IR) for w, h, x, y in ((.3, .02, .49, 1.44), (.3, .02, .49, 1.86), (.02, .44, .35, 1.44), (.02, .44, .63, 1.44))]; m.box('enamel', .3, .05, .003, .49, 1.3, s * .025, '#8a2420')
    return m
@prop('train')
def door_train():
    m = Mesh(); m.box('enamel', .98, 2.1, .04, .49, 0, 0, '#9aa4a0', .02)
    for s in (-1, 1): m.box('glass', .5, .7, .008, .49, 1.15, s * .02, '#141c20'); ring(m, .0001, .0001, IR); [m.box('metal', w, h, .014, x, y, s * .022, ST) for w, h, x, y in ((.56, .03, .49, 1.12), (.56, .03, .49, 1.85), (.03, .75, .23, 1.12), (.03, .75, .75, 1.12))]; m.tube('metal', [(.88, .9, s * .02), (.88, .92, s * .06), (.88, 1.16, s * .06), (.88, 1.18, s * .02)], .011, ST); m.box('metal', .9, .3, .006, .49, .05, s * .022, ST)
    return m
@prop('mine')
def door_plank():
    m = Mesh()
    for i in range(6): m.box(W, .158, 2.05 - rng.random() * .06, .035, .085 + i * .163, .01, 0, '#a89078', .006)
    for s in (-1, 1): [m.box(W, .94, .12, .025, .49, y, s * .03, '#8a7460') for y in (.25, 1.0, 1.75)]; m.box('metal', .3, .04, .012, .15, .29, s * .045, IR); m.box('metal', .3, .04, .012, .15, 1.79, s * .045, IR); ring(m, .05, .008, IR, .86, 1.05, s * .06)
    return m
@prop('haveli')
def door_carved():
    m = Mesh(); c = '#8a5a3c'; m.box(W, .98, 2.1, .05, .49, 0, 0, c, .01)
    for s in (-1, 1):
        for i in range(3):
            for j in range(5): m.box(W, .27, .36, .016, .17 + i * .32, .07 + j * .405, s * .03, c, .01); m.lathe('metal', [(.035, 0), (.03, .015), (.012, .03), (.004, .055), (0, .056)], .17 + i * .32, .25 + j * .405, s * .036, B, 10, rx=s * pi / 2)
        ring(m, .055, .008, B, .84, 1.02, s * .07); m.lathe('metal', [(.03, 0), (.02, .02), (0, .03)], .84, 1.08, s * .034, B, 12, rx=s * pi / 2)
    return m
# ------------------------------------------------ lamps
@prop('ship', 'mine')
def bulkhead():
    """round lamp in a cage, on a wall"""
    m = Mesh(); m.lathe('metal', [(.11, 0), (.11, .03), (.09, .045)], c=IR, n=20, rx=pi / 2); m.lathe('glow', [(.085, .03), (.08, .08), (.05, .115), (0, .125)], c='#ffcf90', n=18, rx=pi / 2)
    for a in (0, pi / 2): m.tube('metal', [(np.cos(a) * .1, np.sin(a) * .1, .03), (np.cos(a) * .09, np.sin(a) * .09, .1), (0, 0, .14), (-np.cos(a) * .09, -np.sin(a) * .09, .1), (-np.cos(a) * .1, -np.sin(a) * .1, .03)], .006, IR, 6)
    return m
@prop('ward', 'train')
def tube():
    """strip light on the ceiling"""
    m = Mesh(); m.box('enamel', 1.3, .05, .16, 0, -.05, 0, WH, .015); [m.tube('glow', [(-.6, -.075, z), (.6, -.075, z)], .016, '#f0f4dc', 10) for z in (-.045, .045)]; [m.box('enamel', .03, .05, .15, x, -.1, 0, WH) for x in (-.62, .62)]; return m
@prop('mine')
def lantern(): m = Mesh(); m.tube('metal', [(0, 0, 0), (0, -.34, 0)], .004, IR, 5); q = minelamp(); m.put(q, 0, -.66, 0); return m
@prop('mine')
def minelamp():
    """a miner's safety lamp, 32 cm"""
    m = Mesh(); m.lathe('metal', [(0, 0), (.055, 0), (.06, .02), (.06, .07), (.05, .085)], c=B, n=20); m.lathe('glow', [(.03, .09), (.035, .12), (.02, .16), (0, .17)], c='#ffb860', n=12); [m.tube('metal', [(np.cos(a) * .05, .085, np.sin(a) * .05), (np.cos(a) * .05, .19, np.sin(a) * .05)], .004, B, 5) for a in np.arange(5) * 2 * pi / 5]; m.lathe('metal', [(.052, .19), (.05, .2), (.038, .21), (.034, .27), (.02, .285), (0, .287)], c=IR, n=18); ring(m, .03, .003, IR, 0, .315, 0); return m
@prop('haveli')
def hanglamp():
    m = Mesh(); m.tube('metal', [(0, 0, 0), (0, -.8, 0)], .005, B, 5); m.lathe('metal', [(.01, -1.32), (.05, -1.28), (.12, -1.24), (.125, -1.22)], c=B, n=8); m.lathe('glow', [(.07, -1.2), (.075, -1.1), (.07, -.98)], c='#ffb050', n=8); [m.tube('metal', [(np.cos(a) * .12, -1.23, np.sin(a) * .12), (np.cos(a) * .12, -.96, np.sin(a) * .12)], .006, B, 5) for a in np.arange(8) * pi / 4]; m.lathe('metal', [(.13, -.97), (.12, -.94), (.06, -.88), (.03, -.8), (0, -.79)], c=B, n=8); return m
@prop('haveli')
def diya(): m = Mesh(); m.lathe('enamel', [(0, 0), (.03, 0), (.06, .02), (.075, .045), (.07, .046), (.05, .025), (0, .018)], c='#a85a34', n=20); m.tube('cloth', [(.03, .03, 0), (.066, .055, 0)], .004, CR, 5); return m
# ------------------------------------------------ hiding places (the front must stay free)
@prop('ship')
def locker():
    m = Mesh(); c = '#5a6c6c'; m.box('metal', .78, 1.95, .55, 0, .06, .28, c, .01); m.box('metal', .74, .06, .5, 0, 0, .28, IR); m.box('metal', .72, 1.86, .02, 0, .1, .565, c, .006)
    for i in range(6): m.box('metal', .4, .012, .02, 0, 1.55 + i * .045, .58, '#1a201e', .003)
    for i in range(3): m.box('metal', .4, .012, .02, 0, .25 + i * .045, .58, '#1a201e', .003)
    m.box('metal', .03, .16, .03, .28, 1.0, .59, ST, .005); m.box('enamel', .16, .07, .004, 0, 1.4, .578, YL); return m
@prop('train')
def berths():
    """one bay of a sleeping car: two walls of three berths facing each other, 2 m wide, 1.95 deep"""
    m = Mesh(); 
    for s in (-1, 1):
        m.box('enamel', .03, 2.3, 1.95, s * .985, 0, .98, '#8a9488', .01)
        for y in (.42, 1.1, 1.72):
            m.box('metal', .66, .035, 1.86, s * .65, y, .98, ST); soft(m, .64, .085, 1.84, s * .65, y + .03, .98, '#274a66', lump=.004); m.tube('metal', [(s * .33, y - .02, .2), (s * .33, y - .02, 1.78)], .012, ST)
            if y > .5: [m.tube('metal', [(s * .35, y, z), (s * .95, y + .5, z)], .006, ST, 5) for z in (.15, 1.8)]
    m.box('enamel', .4, .03, .28, 0, .74, .16, '#8a9488'); return m
@prop('train')
def freeberth():
    """a berth with a torn blanket: room for one"""
    m = Mesh(); m.box('enamel', .9, 2.3, .03, 0, 0, .02, '#8a9488'); m.box('metal', .9, .04, .72, 0, .42, .38, ST); soft(m, .88, .09, .7, 0, .45, .38, '#274a66', lump=.004); m.box('metal', .9, .04, .72, 0, 1.55, .38, ST)
    def cu(u, v): x = (u - .5) * .92; return np.stack([x, .5 + v * 1.05, .76 + .03 * np.sin(u * 31) * (1 - v * .3) - .32 * np.exp(-((u - .5) / .14) ** 2) * (1 - v) * .4], -1)
    m.grid('cloth', cu, 40, 10, '#6a2a26', (1, 1), two=True); m.box('enamel', .2, .09, .01, 0, 1.62, .745, YL); return m
# ------------------------------------------------ ship
@prop('ship')
def bunk():
    m = Mesh(); 
    for x in (-.98, .98):
        for z in (.05, .8): m.tube('metal', [(x, 0, z), (x, 1.75, z)], .022, IR)
    for y in (.4, 1.2): m.box('metal', 1.96, .05, .76, 0, y, .43, IR); soft(m, 1.9, .13, .72, 0, y + .04, .43, '#9a9484', lump=.012); soft(m, .4, .1, .5, -.7, y + .15, .43, CR); 
    def bl(u, v): x = -.35 + u * 1.3; z = .06 + v * .82; e = np.clip(z - .76, 0, 1); return np.stack([x, 1.2 + .19 + .012 * np.sin(x * 14 + z * 9) - e * 5.5, z - e * .6], -1)
    m.grid('cloth', bl, 26, 16, '#3a4652', (1.3, .9), two=True, flip=True); return m
@prop('ship')
def engine():
    """marine diesel, 4.6 m long"""
    m = Mesh(); c = '#4c6256'; m.box('metal', 4.6, .5, 1.3, 0, 0, 0, IR, .03); m.box('metal', 4.3, .8, .95, 0, .5, 0, c, .05); m.box('metal', 4.2, .3, .7, 0, 1.3, 0, c, .04)
    for i in range(6):
        x = -1.75 + i * .7; m.box('metal', .55, .34, .62, x, 1.6, 0, '#7a8a80', .04); m.lathe('metal', [(.09, 0), (.09, .14), (.05, .17), (.05, .26), (0, .27)], x, 1.94, 0, ST, 14); m.tube('metal', [(x, 1.8, .3), (x, 1.9, .5), (x, 2.0, .62)], .055, RU, 12); m.tube('metal', [(x + .1, 2.1, 0), (x + .16, 1.9, .34), (x + .16, 1.2, .5)], .014, B, 6)
        for s in (-1, 1): m.box('metal', .44, .44, .03, x, .68, s * .49, '#3c4e46', .02); [m.lathe('metal', [(.018, 0), (.018, .012), (0, .015)], x + dx, y, s * .505, ST, 6, rx=s * pi / 2) for dx in (-.18, .18) for y in (.72, 1.07)]
    m.tube('metal', [(-2.2, 2.05, .65), (2.0, 2.05, .65), (2.35, 2.2, .6), (2.5, 2.8, .5), (2.5, 4.8, .5)], .13, RU, 14); m.lathe('metal', [(.0, 0), (.62, 0), (.62, .12), (.5, .14), (.18, .16), (0, .16)], 2.35, .85, 0, IR, 30, rz=-pi / 2); m.box('metal', .5, .5, .1, -2.4, 1.0, 0, '#1c2220', .02, ry=pi / 2); [m.lathe('enamel', [(.07, 0), (.065, .01), (0, .01)], -2.46, 1.25 + dy, dz, WH, 16, rz=pi / 2) for dy, dz in ((.1, -.13), (.1, .13), (-.1, 0))]
    for s in (-1, 1): m.tube('metal', [(-2.2, 1.0, s * .95), (2.2, 1.0, s * .95)], .018, YL); [m.tube('metal', [(x, 0, s * .95), (x, 1.0, s * .95)], .018, YL) for x in np.linspace(-2.2, 2.2, 5)]
    return m
@prop('ship', 'mine')
def generator():
    m = Mesh(); m.box('metal', 1.7, .1, .8, 0, 0, .5, IR); m.box('metal', .9, .75, .6, -.32, .1, .5, YL, .03); m.lathe('metal', [(0, 0), (.3, 0), (.32, .04), (.32, .6), (.28, .66), (0, .68)], .2, .45, .5, '#5a6a62', 26, rz=-pi / 2); m.box('metal', .55, .6, .16, -.35, .85, .3, '#38423e', .015); [m.lathe('enamel', [(.055, 0), (.05, .01), (0, .01)], x, 1.3, .385, WH, 16, rx=pi / 2) for x in (-.48, -.22)]; m.box('metal', .06, .2, .05, -.35, .95, .41, '#a8201c', .01); [m.box('metal', .5, .02, .012, -.32, .25 + i * .06, .805, '#1c1a18') for i in range(6)]; m.tube('metal', [(.1, .85, .4), (.1, 1.3, .35), (.1, 1.35, .1), (.1, 2.8, .1)], .04, RU, 10); return m
@prop('ship', 'mine')
def drum():
    m = Mesh(); c = ['#7a3020', '#3a5a6a', '#6a6a3a'][rng.integers(3)]; m.lathe('metal', [(0, .02), (.28, .02), (.29, 0), (.29, .03), (.285, .29), (.3, .3), (.285, .31), (.285, .58), (.3, .59), (.285, .6), (.285, .86), (.29, .88), (.29, .9), (.27, .9), (.27, .88), (0, .88)], c=c, n=28); m.lathe('metal', [(.03, 0), (.03, .02), (0, .02)], .16, .88, .05, ST, 10); return m
@prop('ship')
def lifebuoy(): m = Mesh(); ring(m, .3, .06, '#c8c0ac', 0, 0, .07, n=41, k=12, mat='cloth'); [ring(m, .058, .012, OR, np.cos(a) * .3, np.sin(a) * .3, .07) if 0 else m.put(Mesh().box('cloth', .1, .135, .135, .3, -.068, 0, OR, .05).turn(a, 'z'), 0, 0, .07) for a in (pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4)]; return m
@prop('ship')
def coil():
    m = Mesh(); t = np.linspace(0, 10 * pi, 180); m.tube('cloth', np.stack([np.cos(t) * (.32 - t * .001), .035 + t / (2 * pi) * .055, np.sin(t) * (.32 - t * .001)], 1), .032, '#a08a60', 8); m.tube('cloth', [(.3, .04, 0), (.6, .03, .2), (.9, .03, .1), (1.1, .03, .3)], .032, '#a08a60', 8); return m
@prop('ship')
def helm():
    m = Mesh(); m.lathe(W, [(.24, 0), (.24, .06), (.13, .12), (.11, .8), (.15, .95), (.15, 1.05), (0, 1.07)], c='#8a5a3c', n=22); q = Mesh(); ring(q, .33, .024, '#8a5a3c', mat=W, k=10); ring(q, .33, .012, B, 0, 0, .02)
    for i in range(8): a = i * pi / 4; q.tube(W, [(np.cos(a) * .05, np.sin(a) * .05, 0), (np.cos(a) * .33, np.sin(a) * .33, 0)], .013, '#8a5a3c'); q.put(Mesh().lathe(W, [(.012, 0), (.02, .03), (.013, .08), (.018, .11), (0, .125)], c='#8a5a3c', n=10).turn(a - pi / 2, 'z'), np.cos(a) * .34, np.sin(a) * .34, 0)
    q.lathe('metal', [(0, -.04), (.06, -.04), (.06, .03), (0, .045)], c=B, n=18, rx=pi / 2); m.put(q, 0, 1.02, .2); return m
@prop('ship')
def console():
    m = Mesh(); m.box('metal', 2.2, .9, .6, 0, 0, .3, '#4a5a56', .02); t = Mesh().box('metal', 2.2, .04, .62, 0, 0, .3, '#38443f', .01).turn(.35, 'x'); m.put(t, 0, 1.08, .02)
    for i in range(7): x = -.9 + i * .3; m.lathe('enamel', [(.09, 0), (.085, .015), (0, .015)], x, 1.12 - .06, .22, WH if i % 3 else '#1c2a22', 20, rx=.35); m.lathe('metal', [(.09, .0), (.105, .01), (.095, .022), (.09, .018)], x, 1.06, .22, B, 20, rx=.35)
    for i in range(9): m.box('metal', .02, .05, .02, -.8 + i * .2, .95, .46, '#a8201c' if i % 4 == 0 else ST); 
    return m
@prop('ship')
def telegraph(): m = Mesh(); m.lathe('metal', [(.2, 0), (.2, .04), (.07, .08), (.06, .9), (.09, .95)], c=B, n=22); m.lathe('metal', [(0, -.08), (.2, -.08), (.21, 0), (.2, .08), (0, .08)], 0, 1.13, 0, B, 30, rz=pi / 2); [m.lathe('enamel', [(.17, 0), (0, .002)], s * .082, 1.13, 0, WH, 28, rz=-s * pi / 2) for s in (-1, 1)]; [m.tube('metal', [(s * .1, 1.13, 0), (s * .11, 1.4, .1)], .012, IR) for s in (-1, 1)]; return m
@prop('ship')
def ladder():
    m = Mesh(); 
    for x in (-.24, .24): m.tube('metal', [(x, 0, .12), (x, 3.0, .12)], .024, YL)
    for i in range(10): m.tube('metal', [(-.24, .25 + i * .29, .12), (.24, .25 + i * .29, .12)], .015, YL)
    return m
@prop('ship')
def lifeboat():
    """hangs outside the rail, 5 m long, along x"""
    m = Mesh(); 
    def hull(u, v): t = (u - .5) * 2; w = .85 * (1 - np.abs(t) ** 3.2) ** .7; a = (v - .5) * pi; return np.stack([t * 2.5 * (1 + .04 * np.cos(a * 2)), .95 - .85 * np.cos(a) ** .8 * (1 - .25 * np.abs(t) ** 3) + .22 * t * t, w * np.sin(a)], -1)
    m.grid(W, hull, 50, 18, OR, (5, 2), two=True, flip=True); m.grid('cloth', lambda u, v: np.stack([(u - .5) * 3.4 - .7, 1.05 + .2 * np.cos((v - .5) * pi) + .02 * np.sin(u * 40), (v - .5) * 1.5], -1), 40, 10, '#6a7268', (3.4, 1.5), two=True, flip=True)
    for x in (.9, 1.7): m.box(W, .25, .04, 1.4, x, .85, 0, '#b09070')
    for x in (-1.9, 1.9): m.tube('metal', [(x, 1.1, 0), (x, 2.6, 0), (x, 3.0, -.5), (x, 3.0, -1.2)], .03, IR); m.tube('cloth', [(x + .05, 1.0, 0), (x + .05, 2.6, 0)], .014, '#a08a60')
    return m
@prop('ship', 'mine')
def winch():
    m = Mesh(); m.box('metal', .9, .08, .6, 0, 0, .35, IR); [m.box('metal', .06, .75, .4, s * .38, .08, .35, '#5a6a62', .02) for s in (-1, 1)]; m.lathe('metal', [(.2, 0), (.2, .02), (.1, .04), (.1, .64), (.2, .66), (.2, .68)], -.34, .55, .35, IR, 24, rz=-pi / 2); t = np.linspace(0, 20 * pi, 200); m.tube('metal', np.stack([-.28 + t / (20 * pi) * .56, .55 + np.cos(t) * .118, .35 + np.sin(t) * .118], 1), .016, '#6a6258', 6); m.lathe('metal', [(.22, 0), (.22, .04), (0, .05)], .42, .55, .35, YL, 26, rz=-pi / 2); m.box('metal', .3, .4, .16, -.1, .08, .74, '#38423e', .02); m.box('metal', .04, .22, .04, -.1, .45, .78, '#a8201c', .01); return m
@prop('ship')
def logbook(): m = Mesh(); m.box('cloth', .34, .04, .25, 0, 0, 0, '#22344a', .006); [m.grid('enamel', lambda u, v: np.stack([s * u * .16, .042 + .02 * np.sin(np.clip(u * 1.15, 0, 1) * pi) ** .6, (v - .5) * .23], -1), 10, 2, '#d8c8a0', flip=s > 0) for s in (-1, 1)]; [m.box('enamel', .11, .001, .003, s * .08, .064, -.09 + j * .021, '#2a2030', .0004) for j in range(9) for s in (-1, 1)]; return m
@prop('ship')
def buoywall(): return S['ship']['lifebuoy']()
# ------------------------------------------------ hospital
@prop('ward')
def hbed():
    """iron hospital bed, 0.95 x 2, head at the wall"""
    m = Mesh(); c = CR
    for z, h in ((.05, 1.1), (1.98, .82)):
        m.tube('metal', [(-.46, 0, z), (-.46, h - .1, z), (-.4, h, z), (.4, h, z), (.46, h - .1, z), (.46, 0, z)], .018, c); [m.tube('metal', [(x, .42, z), (x, h, z)], .009, c, 6) for x in np.linspace(-.3, .3, 5)]; m.tube('metal', [(-.46, .42, z), (.46, .42, z)], .014, c)
    for x in (-.44, .44): m.tube('metal', [(x, .42, .05), (x, .42, 1.98)], .018, c)
    soft(m, .9, .16, 1.86, 0, .44, 1.02, '#b8b4a4', lump=.012); soft(m, .55, .11, .36, 0, .58, .3, WH, lump=.016)
    def bl(u, v): x = (u - .5) * 1.16; z = .75 + v * 1.2; e = np.clip(np.abs(x) - .44, 0, 1); return np.stack([np.sign(x) * np.minimum(np.abs(x), .47 + e * .2), .615 + .016 * np.sin(x * 9 + z * 6) + .01 * np.sin(x * 17 - z * 8) - e * 2.2, z], -1)
    m.grid('cloth', bl, 34, 26, '#8a968c', (1.2, 1.2), two=True, flip=True); m.box('enamel', .24, .3, .01, 0, .6, 2.0, WH); return m
@prop('ward')
def screen():
    m = Mesh(); 
    for i in range(3):
        a = [-.35, .35, -.35][i]; q = Mesh(); [q.tube('metal', [(x, .06, 0), (x, 1.75, 0)], .012, CR) for x in (0, .62)]; [q.tube('metal', [(0, y, 0), (.62, y, 0)], .01, CR) for y in (.3, 1.74)]; q.grid('cloth', lambda u, v: np.stack([.02 + u * .58, .34 + v * 1.38, .025 * np.sin(u * 40 + i)], -1), 36, 6, '#8fa296', (.6, 1.4), two=True); q.turn(a); m.put(q, -.93 + i * .6 * 1.0, 0, (.0, .21, .0)[i])
    return m
@prop('ward')
def wheelchair():
    m = Mesh()
    for s in (-1, 1):
        ring(m, .3, .014, '#141414', s * .3, .31, -.05, 'x'); ring(m, .26, .007, ST, s * .33, .31, -.05, 'x'); ring(m, .09, .012, '#141414', s * .25, .09, .42, 'x'); [m.tube('metal', [(s * .3, .31, -.05), (s * .3, .31 + np.cos(a) * .29, -.05 + np.sin(a) * .29)], .002, ST, 4) for a in np.arange(12) * pi / 6]
        m.tube('metal', [(s * .25, .1, .42), (s * .25, .5, .36), (s * .25, .5, -.18), (s * .25, .95, -.24), (s * .25, .97, -.36)], .012, ST); m.tube('metal', [(s * .25, .5, .3), (s * .25, .7, .28), (s * .25, .7, -.18)], .012, ST); m.box('metal', .13, .02, .2, s * .12, .09, .56, IR)
    soft(m, .46, .05, .46, 0, .47, .1, '#2a2622', lump=.004); m.grid('cloth', lambda u, v: np.stack([(u - .5) * .48, .52 + v * .4, -.2 - v * .05 - .04 * np.sin(u * pi)], -1), 10, 6, '#2a2622', two=True); return m
@prop('ward')
def drip(): m = Mesh(); [m.tube('metal', [(0, .08, 0), (np.cos(a) * .26, .03, np.sin(a) * .26)], .01, ST) for a in np.arange(5) * 2 * pi / 5]; m.tube('metal', [(0, .05, 0), (0, 1.95, 0)], .011, ST); m.tube('metal', [(-.12, 1.9, 0), (-.1, 1.95, 0), (.1, 1.95, 0), (.12, 1.9, 0)], .006, ST); soft(m, .13, .24, .05, .11, 1.64, 0, '#c8b8a0', lump=.003, mat='glass'); m.tube('cloth', [(.11, 1.64, 0), (.13, 1.2, .04), (.05, .9, .1), (.1, .7, .12)], .004, '#c8a890', 5); return m
@prop('ward')
def gurney():
    """somebody under a sheet"""
    m = Mesh(); 
    for x in (-.3, .3):
        for z in (-.8, .8): m.tube('metal', [(x, .08, z), (x, .72, z * .9)], .014, ST); ring(m, .06, .014, '#141414', x, .07, z, 'x')
    m.box('metal', .68, .04, 1.95, 0, .72, 0, ST, .01)
    def sh(u, v):
        x = (u - .5) * 1.15; z = (v - .5) * 2.1; e = np.clip(np.abs(x) - .33, 0, 1); b = np.where(z < -.72, .15 * np.exp(-((z + .84) / .1) ** 2 - (x / .1) ** 2), 0) + .14 * np.exp(-(x / .2) ** 4) * ((z > -.72) & (z < .1)) * (1 - .3 * ((z + .3) / .4) ** 2) + .09 * np.exp(-((np.abs(x) - .1) / .08) ** 2) * (z >= .1) * (z < .8) + .13 * np.exp(-((np.abs(x) - .09) / .05) ** 2 - ((z - .86) / .06) ** 2)
        from scipy.ndimage import gaussian_filter; b = gaussian_filter(b, 1.2); return np.stack([np.sign(x) * np.minimum(np.abs(x), .35 + e * .12), .78 + b - e * 1.9 + .01 * np.sin(x * 20 + z * 9), z], -1)
    m.grid('cloth', sh, 50, 70, '#b8b8a8', (1.2, 2.1), two=True, flip=True); return m
@prop('ward')
def cabinet():
    """white medicine cupboard with glass doors"""
    m = Mesh(); m.box('enamel', .95, 1.8, .38, 0, .08, .2, '#b8c0b4', .012); m.box('glass', .8, .95, .01, 0, .85, .395, '#141c1c'); [m.box('metal', .84, .02, .015, 0, y, .4, ST) for y in (.84, 1.15, 1.48, 1.8)]; m.box('metal', .02, .97, .02, 0, .84, .4, ST); m.box('enamel', .8, .55, .012, 0, .18, .395, '#a8b2a6'); [m.lathe('metal', [(.012, 0), (.01, .02), (0, .022)], s * .06, y, .4, ST, 8, rx=pi / 2) for s in (-1, 1) for y in (.5, 1.3)]; m.box('enamel', .1, .3, .004, 0, 1.0, .413, '#a8201c'); m.box('enamel', .3, .1, .004, 0, 1.1, .413, '#a8201c'); return m
@prop('ward')
def filing():
    m = Mesh(); 
    for i in range(3): x = -.5 + i * .5; m.box('metal', .48, 1.35, .6, x, 0, .31, '#6a7468', .01); [(m.box('metal', .44, .3, .015, x, .04 + j * .325, .62, '#74806f', .008), m.box('metal', .12, .025, .025, x, .22 + j * .325, .635, ST), m.box('enamel', .12, .05, .006, x, .27 + j * .325, .628, WH)) for j in range(4)]
    m.box('metal', .44, .28, .4, .0, .37, .8, '#74806f'); [m.box('cloth', .38, .24, .012, 0, .42, .66 + k * .045, ['#b89a60', '#a8885a', '#c8ac78'][k % 3]) for k in range(7)]; return m
@prop('ward', 'mine', 'ship')
def table(): m = Mesh(); m.box(W, 1.5, .04, .75, 0, .74, 0, '#a89880', .01); m.box(W, 1.36, .08, .62, 0, .66, 0, '#98886f'); [m.box(W, .06, .74, .06, x, 0, z, '#98886f') for x in (-.68, .68) for z in (-.3, .3)]; return m
@prop('ward')
def optable():
    m = Mesh(); m.lathe('metal', [(.3, 0), (.3, .06), (.12, .1), (.1, .7), (.2, .75)], c=ST, n=22); m.box('metal', .6, .05, 1.95, 0, .78, 0, ST); soft(m, .58, .08, 1.9, 0, .82, 0, '#2c302c', lump=.003); [m.box('metal', .12, .02, .6, s * .52, .82, -.3, ST, ry=s * .5) for s in (-1, 1)]; [m.box('cloth', .64, .012, .05, 0, .895, z, '#6a4a30') for z in (-.35, .45)]; return m
@prop('ward')
def oplamp():
    m = Mesh(); m.lathe('metal', [(.12, 0), (.12, -.04), (.04, -.06)][::-1], c=ST, n=18); m.tube('metal', [(0, 0, 0), (0, -.55, 0), (.35, -.7, 0), (.35, -.85, 0)], .02, ST); m.lathe('enamel', [(.42, -1.12), (.44, -1.08), (.3, -.92), (.06, -.84), (0, -.84)], .35, 0, 0, '#a8b0a8', 32); [m.lathe('glow', [(.085, 0), (0, .002)], .35 + np.cos(a) * r, -1.1, np.sin(a) * r, '#e8f0dc', 16, rx=pi) for a, r in [(0, 0)] + [(k * pi / 3, .25) for k in range(6)]]; return m
@prop('ward')
def drawers():
    """mortuary wall, 3 x 3 doors, 2.4 m; the middle one stands open"""
    m = Mesh(); m.box('metal', 2.5, 2.2, .3, 0, 0, .15, '#7a8480', .01)
    for i in range(3):
        for j in range(3):
            x, y = -.8 + i * .8, .1 + j * .7
            if i == 1 and j == 1: m.box('metal', .7, .6, .02, x, y, .295, '#0a0c0c'); m.box('metal', .62, .03, 1.5, x, y + .12, 1.0, ST); [m.box('metal', .02, .08, 1.5, x + s * .31, y + .12, 1.0, ST) for s in (-1, 1)]; m.box('metal', .7, .62, .04, x - .56, y, .6, '#8a9490', .015, ry=1.4); continue
            m.box('metal', .74, .64, .05, x, y, .32, '#8a9490', .02); m.box('metal', .04, .2, .05, x + .28, y + .22, .36, ST, .012); m.box('enamel', .14, .08, .006, x - .05, y + .42, .347, WH)
    return m
@prop('ward')
def lightbox(): m = Mesh(); m.box('metal', 1.3, .6, .1, 0, 0, .05, IR, .01); m.box('glow', 1.2, .5, .01, 0, .05, .1, '#b8d0d8'); [m.box('glass', .34, .42, .006, x, .09, .108, '#0c1418') for x in (-.38, 0, .38)]; [m.box('enamel', .02 if k else .012, .012 if k else .3, .003, x + (0 if not k else 0), .14 + k * .035, .113, '#8aa4ac', .001) if not k else m.box('enamel', .2 - .012 * k, .009, .003, x, .14 + k * .034, .113, '#8aa4ac', .001) for x in (-.38, 0, .38) for k in range(8)]; return m
@prop('ward')
def xraymachine(): m = Mesh(); m.box('metal', .6, .1, .8, 0, 0, .5, IR); m.box('metal', .16, 2.2, .16, 0, .1, .25, ST); m.box('metal', .3, .35, .7, 0, 1.45, .55, CR, .03); m.lathe('metal', [(.1, 0), (.14, .2), (.15, .2)][::-1], 0, 1.25, .8, IR, 18); m.box('metal', .5, .8, .5, .75, 0, .3, CR, .02); [m.lathe('enamel', [(.05, 0), (.045, .01), (0, .01)], .6 + k * .15, .65, .55, WH, 14, rx=pi / 2) for k in range(3)]; m.tube('cloth', [(.7, .8, .3), (.4, 1.2, .25), (.1, 1.6, .3)], .02, '#1a1a1a'); return m
@prop('ward')
def rockhorse():
    m = Mesh(); c = '#b09078'; [m.tube(W, [(s * .14, .16, -.45), (s * .14, .04, -.25), (s * .14, 0.02, 0), (s * .14, .04, .25), (s * .14, .16, .45)], .022, RD) for s in (-1, 1)]; [m.tube(W, [(s * .14, .06, z), (s * .07, .42, z * .7)], .022, c) for s in (-1, 1) for z in (-.28, .28)]; soft(m, .2, .22, .55, 0, .38, 0, c, lump=.004, mat=W); soft(m, .11, .34, .14, 0, .5, .27, c, lump=.004, mat=W); soft(m, .1, .11, .26, 0, .74, .36, c, lump=.004, mat=W); m.tube('cloth', [(0, .5, -.27), (0, .5, -.36), (0, .3, -.4)], .022, '#2a1a14'); [m.lathe('enamel', [(.012, 0), (0, .01)], s * .048, .8, .38, '#0a0a0a', 10, rz=-s * pi / 2) for s in (-1, 1)]; m.box('cloth', .22, .05, .16, 0, .59, -.02, RD, .02); return m
@prop('ward')
def crib(): m = Mesh(); [m.tube('metal', [(x, 0, z), (x, .95, z)], .014, CR) for x in (-.32, .32) for z in (.05, 1.2)]; [m.tube('metal', [(x, y, .05), (x, y, 1.2)], .01, CR) for x in (-.32, .32) for y in (.4, .93)]; [m.tube('metal', [(-.32, y, z), (.32, y, z)], .01, CR) for z in (.05, 1.2) for y in (.4, .93)]; [m.tube('metal', [(x, .4, z), (x, .93, z)], .005, CR, 5) for x in (-.32, .32) for z in np.linspace(.15, 1.1, 9)]; soft(m, .58, .1, 1.1, 0, .41, .62, '#b8b4a4'); return m
@prop('ward')
def file(): m = Mesh(); m.box('cloth', .24, .016, .32, 0, 0, 0, '#b89a60', .003); m.box('enamel', .22, .006, .3, .006, .012, .004, WH, .001, ry=.03); m.box('cloth', .24, .004, .32, 0, .019, 0, '#c0a468', .001); m.box('enamel', .12, .001, .05, 0, .0235, -.06, '#a8201c', .0003); return m
@prop('ward')
def desk2(): m = Mesh(); m.box(W, 1.8, .05, .7, 0, .95, .35, '#a89880'); m.box(W, 1.76, .95, .05, 0, 0, .66, '#98a08e'); [m.box(W, .05, .95, .66, s * .87, 0, .33, '#98a08e') for s in (-1, 1)]; m.box('enamel', .5, .12, .01, 0, .6, .69, WH); return m
# ------------------------------------------------ train
@prop('train')
def seat2():
    """a pair of seats facing +z"""
    m = Mesh(); 
    for x in (-.26, .26): soft(m, .48, .13, .5, x, .36, .28, '#6a2430', lump=.004); b = Mesh(); soft(b, .48, .78, .12, 0, 0, 0, '#6a2430', lump=.004); b.turn(-.14, 'x'); m.put(b, x, .46, .02); soft(m, .3, .16, .1, x, 1.1, -.05, CR, lump=.002)
    m.box('metal', 1.0, .06, .5, 0, .3, .25, IR); [m.box('metal', .06, .32, .42, x, 0, .25, IR) for x in (-.4, .4)]; [m.box('enamel', .05, .06, .42, x, .62, .26, IR, .015) for x in (-.53, 0, .53)]; [m.box('metal', .03, .3, .03, x, .35, .1, IR) for x in (-.53, 0, .53)]; return m
@prop('train')
def rack():
    """luggage net, 2 m, on a wall; y = 0 is its shelf"""
    m = Mesh(); [m.tube('metal', [(-1, 0, z), (1, 0, z)], .009, ST, 6) for z in (.02, .12, .22, .32, .42)]; [m.tube('metal', [(x, -.18, .0), (x, 0, .1), (x, .0, .44), (x, .06, .46)], .009, ST, 6) for x in (-.9, 0, .9)]; m.tube('metal', [(-1, .06, .46), (1, .06, .46)], .009, ST, 6); k = rng.integers(3); 
    if k: m.box('cloth', .6, .24, .36, -.4, .01, .23, ['#5a3a22', '#2c3a4a'][k - 1], .03); m.box('cloth', .4, .2, .3, .35, .01, .22, '#3a3a2c', .04, ry=.15)
    return m
def shawl(m, c, sit=True):
    """a person asleep under a blanket: lathe of a slumped body"""
    def f(u, v):
        a = u * 2 * pi; y = v * .98; k = np.interp(v, [0, .12, .3, .5, .66, .74, .80, .88, .96, 1], [.33, .31, .28, .27, .23, .13, .115, .125, .085, .0]); r = k * (1 + .07 * np.sin(a * 5 + v * 9) * (v < .72) + .03 * np.sin(a * 11)); ln = np.interp(v, [0, .3, .66, .8, 1], [.12, .02, .04, .12, .16]); kn = .22 * np.exp(-((v - .22) / .16) ** 2) * np.clip(np.sin(a), 0, 1) ** .7
        return np.stack([np.cos(a) * r * 1.12, y, np.sin(a) * r * .9 + ln + kn], -1)
    m.grid('cloth', f, 40, 34, c, (1.4, 1), flip=True); return m
for i, c in enumerate(('#4a4a52', '#5a3a32', '#3c4a40')): S['train'][f'sleeper{i}'] = (lambda c: lambda: shawl(Mesh(), c).move(0, .44, .16))(c)
@prop('train')
def sleeperlie():
    """asleep on a berth under a blanket, 1.8 m along z"""
    def f(u, v): x = (u - .5) * .74; z = (v - .5) * 1.84; e = np.clip(np.abs(x) - .3, 0, 1); b = .2 * np.exp(-(x / .2) ** 4) * (1 - .35 * np.clip((z + .1) / 1.0, 0, 1)) * np.clip((.92 - np.abs(z)) * 8, 0, 1) - .09 * np.exp(-((z + .55) / .05) ** 2); return np.stack([x, .03 + b + .012 * np.sin(x * 24 + z * 11) * (b > .05) - e * .3, z], -1)
    return Mesh().grid('cloth', f, 30, 60, '#5c5648', (.8, 1.9), two=True, flip=True)
@prop('train')
def urn(): m = Mesh(); m.lathe('metal', [(.16, 0), (.17, .02), (.17, .5), (.14, .56), (.05, .6), (.02, .64), (0, .645)], c=ST, n=28); m.tube('metal', [(0, .08, .17), (0, .08, .23), (0, .04, .235)], .012, B); [m.lathe('enamel', [(0, 0), (.028, 0), (.038, .08), (.034, .08), (.026, .008), (0, .008)], .3 + (k % 3) * .1, 0, -.1 + k // 3 * .1, WH, 14) for k in range(6)]; return m
@prop('train')
def counter(): m = Mesh(); m.box('metal', 2.4, .9, .6, 0, 0, .32, '#8a9490', .01); m.box('metal', 2.46, .04, .68, 0, .9, .33, ST); [m.box('metal', .55, .74, .015, -.9 + i * .6, .08, .625, '#7c8682') for i in range(4)]; [m.box('metal', .2, .02, .025, -.9 + i * .6, .72, .64, ST) for i in range(4)]; return m
@prop('train')
def trunkpile(): m = Mesh(); m.box('metal', 1.0, .5, .6, 0, 0, .35, '#3a4a5a', .015); [m.box('metal', .04, .52, .62, x, -.0, .35, B) for x in (-.3, .3)]; m.box('cloth', .75, .24, .5, -.05, .5, .36, '#5a3a22', .03); m.box('cloth', .6, .18, .4, .05, .74, .34, '#3a2c24', .03, ry=.2); return m
@prop('train')
def sacks(): m = Mesh(); [soft(m, .62, .3, .42, x, y, z, c, lump=.02) for x, y, z, c in ((-.3, 0, .3, '#a08a68'), (.36, 0, .34, '#94805e'), (.02, .27, .3, '#a8926e'), (-.36, .0, .75, '#8c7858'))]; return m
@prop('train')
def cab():
    """the driver's desk: brake wheel, gauges, a dead man's handle"""
    m = Mesh(); m.box('metal', 2.4, .85, .55, 0, 0, .3, '#4a5e58', .02); q = Mesh().box('metal', 2.4, .5, .05, 0, 0, 0, '#34423e', .01); q.turn(-.5, 'x'); m.put(q, 0, .85, .42); [(m.lathe('enamel', [(.085, 0), (.08, .012), (0, .012)], -.9 + i * .3, 1.05, .345, WH, 22, rx=pi / 2 - .5), m.lathe('metal', [(.085, 0), (.1, .008), (.088, .02)], -.9 + i * .3, 1.05, .345, B, 22, rx=pi / 2 - .5)) for i in range(4)]; m.tube('metal', [(.5, .86, .5), (.5, 1.0, .5)], .03, IR); m.tube('metal', [(.5, 1.0, .5), (.72, 1.04, .56)], .014, B); m.lathe('enamel', [(.02, 0), (.028, .03), (0, .055)], .72, 1.03, .56, '#141414', 12); return m
@prop('train')
def brake(): m = Mesh(); m.lathe('metal', [(.1, 0), (.1, .03), (.04, .06), (.035, .95)], c=IR, n=16); q = wheel(); q.xf(lambda V: V * 1.5, lambda N: N); q.turn(-pi / 2, 'x'); m.put(q, 0, .97, 0); return m
@prop('train')
def ticket(): m = Mesh(); m.box('cloth', .1, .003, .06, 0, 0, 0, '#c8a868', .001); [m.box('enamel', .07, .0006, .004, 0, .003, -.016 + k * .01, '#3a2a20', .0002) for k in range(4)]; m.box('cloth', .1, .0032, .008, 0, .0, .024, '#a8302c', .001); return m
@prop('train')
def coat(): 
    m = Mesh(); m.lathe('metal', [(.02, 0), (.012, .05), (0, .055)], 0, 1.72, .02, B, 10, rx=pi / 2); m.grid('cloth', lambda u, v: np.stack([(u - .5) * (.34 + .16 * v), 1.7 - v * 1.1, .07 + .07 * np.sin(u * pi) + .015 * np.sin(u * 25 + v * 3) * v], -1), 30, 14, '#16181e', (.5, 1.1), two=True, flip=True); [m.lathe('metal', [(.012, 0), (0, .006)], .0, 1.45 - k * .14, .145, B, 10, rx=pi / 2) for k in range(5)]; return m
# ------------------------------------------------ mine
@prop('mine')
def timber():
    """pit props and a cross beam for a 2.6 m tunnel; stands across x, 2.5 m high"""
    m = Mesh(); c = '#a08a70'; [m.tube(W, [(s * 1.12, 0, 0), (s * 1.06, 1.2, .01), (s * 1.0, 2.32, 0)], .095, c, 12) for s in (-1, 1)]; m.tube(W, [(-1.25, 2.4, 0), (0, 2.37, .02), (1.25, 2.41, 0)], .1, c, 12); [m.box(W, .3, .06, .16, s * 1.0, 2.27, 0, c) for s in (-1, 1)]; [m.box(W, .6, .03, .14, x, 2.49, .0, '#8a7660', rz=.05) for x in (-.6, .5)]; return m
@prop('mine')
def rails(): 
    m = Mesh(); [m.box('metal', .05, .07, 2.0, s * .3, .05, 0, '#6a4a38', .008) for s in (-1, 1)]; [m.box(W, .95, .07, .16, 0, -.02, z, '#6a5a4a', ry=rng.uniform(-.05, .05)) for z in (-.75, -.25, .25, .75)]; return m
@prop('mine')
def cart():
    m = Mesh(); [ring(m, .14, .03, IR, s * .3, .2, z, 'x') for s in (-1, 1) for z in (-.35, .35)]; [m.lathe('metal', [(.13, 0), (.13, .02), (0, .03)], s * .3, .2, z, IR, 18, rz=-s * pi / 2) for s in (-1, 1) for z in (-.35, .35)]; m.box('metal', .5, .08, 1.2, 0, .3, 0, IR)
    for s in (-1, 1): m.box('metal', .03, .62, 1.24, s * .42, .38, 0, RU, .01, rz=-s * .16); m.box('metal', .8, .62, .03, 0, .38, s * .62, RU, .01)
    m.grid(W, lambda u, v: np.stack([(u - .5) * .9, .9 + .12 * np.sin(u * pi) * np.sin(v * pi) + .05 * np.sin(u * 23 + v * 9) * np.sin(v * 19), (v - .5) * 1.2], -1), 24, 24, '#1a1614', (.9, 1.2), flip=True); return m
def rockball(m, x, y, z, r, c, mat='cloth'):
    ph = rng.random(6) * 6
    def f(u, v): a = u * 2 * pi; b = (v - .5) * pi; n = np.stack([np.cos(b) * np.cos(a), np.sin(b), np.cos(b) * np.sin(a)], -1); k = 1 + .22 * np.sin(n[..., 0] * 3 + ph[0]) * np.sin(n[..., 1] * 4 + ph[1]) + .12 * np.sin(n[..., 2] * 7 + ph[2]) * np.sin(n[..., 0] * 6 + ph[3]); return n * (r * k)[..., None] * [1, .8, 1] + [x, y, z]
    return m.grid(mat, f, 12, 8, c, (r * 4, r * 2), flip=True)
@prop('mine')
def rubble():
    m = Mesh(); [rockball(m, rng.uniform(-1.1, 1.1), rng.uniform(.0, 1.0) * (1 - k / 40), rng.uniform(.1, .8), rng.uniform(.18, .42), ['#4a4440', '#3a3634', '#5a5048'][k % 3], 'cloth') for k in range(24)]; m.tube(W, [(-1.0, .1, 1.0), (.4, 1.5, .3)], .09, '#a08a70', 10); return m
@prop('mine')
def tools(): m = Mesh(); q = Mesh(); q.tube(W, [(0, 0, 0), (0, .95, 0)], .016, '#a88a60'); q.tube('metal', [(-.3, .86, 0), (-.12, .94, 0), (.12, .94, 0), (.3, .86, 0)], .017, IR); q.turn(-.18, 'x'); m.put(q, -.25, 0, .22); q = Mesh(); q.tube(W, [(0, .25, 0), (0, 1.1, 0)], .016, '#a88a60'); q.box('metal', .22, .3, .012, 0, 0, 0, IR, .005); q.turn(-.18, 'x'); m.put(q, .2, 0, .24); m.box(W, .5, .35, .3, .75, 0, .22, '#8a7a60'); m.box('enamel', .2, .1, .004, .75, .14, .374, '#a8201c'); return m
@prop('mine')
def helmets(): 
    m = Mesh(); m.box(W, 1.6, .05, .1, 0, 1.6, .06, '#8a7660')
    for i in range(5):
        x = -.64 + i * .32; m.tube('metal', [(x, 1.6, .08), (x, 1.56, .14)], .008, IR, 5)
        if i == 2: continue
        m.lathe('enamel', [(.15, 0), (.13, .01), (.125, .05), (.09, .11), (0, .13)], x, 1.4, .15, ['#a8842c', '#8a3a28', '#a8a08c'][i % 3], 20); m.lathe('metal', [(.03, 0), (.028, .02), (0, .02)], x, 1.46, .265, ST, 12, rx=pi / 2)
    return m
@prop('mine')
def cage():
    """the lift cage, 2 x 2 m, open towards +z"""
    m = Mesh(); c = YL; [m.tube('metal', [(x, 0, z), (x, 2.5, z)], .04, c) for x in (-1, 1) for z in (-1, 1)]; [m.tube('metal', [(-1, y, -1), (1, y, -1)], .025, c) for y in (.1, 1.1, 2.45)]; [m.tube('metal', [(s, y, -1), (s, y, 1)], .025, c) for s in (-1, 1) for y in (.1, 1.1, 2.45)]; [m.tube('metal', [(-1 + i * .25, 0, -1), (-1 + i * .25, 2.45, -1)], .008, IR, 5) for i in range(1, 8)]; [m.tube('metal', [(s, 0, -1 + i * .25), (s, 2.45, -1 + i * .25)], .008, IR, 5) for s in (-1, 1) for i in range(1, 8)]; m.box('metal', 2.06, .05, 2.06, 0, 0, 0, IR); m.box('metal', 2.06, .05, 2.06, 0, 2.48, 0, IR); m.tube('metal', [(0, 2.5, 0), (0, 3.4, 0)], .035, IR); return m
@prop('mine')
def bellpull(): m = Mesh(); m.box(W, .25, .4, .03, 0, 1.3, .015, '#8a7660'); m.lathe('metal', [(.1, 0), (.095, .03), (.06, .06), (0, .07)], 0, 1.55, .04, B, 22, rx=pi / 2); m.tube('metal', [(0, 1.42, .03), (0, 1.42, .14), (0, 1.3, .16)], .012, IR); m.box('enamel', .22, .1, .005, 0, 1.75, .02, WH); return m
@prop('mine')
def shrine(): m = Mesh(); m.box(W, .7, .8, .4, 0, 0, .22, '#8a5a3c'); m.box(W, .8, .05, .5, 0, .8, .25, '#8a5a3c'); [m.box('cloth', .5, .004, .3, 0, .851, .25, '#a8302c')]; [m.lathe('enamel', [(0, 0), (.025, 0), (.05, .03), (.045, .03), (0, .012)], x, .855, .3, '#a85a34', 14) for x in (-.2, 0, .2)]; m.put(pframe(.3, .4, B, (.0, .0, .25, .468)), 0, .95, .05); t = np.linspace(0, pi, 18); m.tube('cloth', np.stack([np.cos(t) * .22, 1.36 - np.sin(t) * .42, .1 + 0 * t], 1), .025, '#c8781c', 7); return m
# ------------------------------------------------ haveli
@prop('haveli')
def pillar():
    m = Mesh(); c = '#b89a78'; m.box('cloth', .5, .3, .5, 0, 0, 0, c, .02); m.lathe('cloth', [(.2, .3), (.22, .36), (.17, .42), (.16, .5), (.18, 1.1), (.15, 1.9), (.13, 2.5), (.17, 2.56), (.2, 2.62), (.17, 2.68)], c=c, n=16); m.box('cloth', .5, .14, .5, 0, 2.68, 0, c, .03); m.box('cloth', .7, .2, .36, 0, 2.82, 0, c, .05); return m
@prop('haveli')
def swing():
    """a brass-chained swing seat hanging from a frame"""
    m = Mesh(); m.box(W, 1.6, .06, .6, 0, .48, 0, '#8a5a3c', .02); [m.tube('metal', [(x, .5, z), (x * .98, 2.6, 0)], .011, B, 6) for x in (-.74, .74) for z in (-.25, .25)]; m.tube(W, [(-1.05, 2.62, 0), (1.05, 2.62, 0)], .06, '#6a4028', 12); [m.tube(W, [(s * 1.0, 0, z), (s * .98, 2.62, 0)], .05, '#6a4028', 10) for s in (-1, 1) for z in (-.55, .55)]; soft(m, 1.5, .09, .5, 0, .54, 0, RD); [m.put(Mesh().lathe('cloth', [(0, 0), (.09, .03), (.1, .1), (.1, .4), (.09, .47), (0, .5)], c='#b8862c', n=18, rz=pi / 2), .25 + s * .72 - s * .1, .72, 0) for s in (-1,)]; return m
@prop('haveli')
def charpai():
    m = Mesh(); [m.lathe(W, [(.035, 0), (.045, .1), (.03, .2), (.05, .4), (.035, .5), (0, .52)], x, 0, z, '#8a5a3c', 12) for x in (-.5, .5) for z in (.05, 1.9)]; [m.tube(W, a, .035, '#8a5a3c') for a in ([(-.5, .42, .05), (-.5, .42, 1.9)], [(.5, .42, .05), (.5, .42, 1.9)], [(-.5, .42, .05), (.5, .42, .05)], [(-.5, .42, 1.9), (.5, .42, 1.9)])]
    for i in range(16): z = .1 + i * .115; m.tube('cloth', [(-.5, .44, z), (0, .39, z + .03), (.5, .44, z + .06)], .012, CR, 5)
    for i in range(9): x = -.44 + i * .11; m.tube('cloth', [(x, .45, .06), (x, .395, .95), (x, .45, 1.88)], .012, '#a8302c' if i % 3 == 0 else CR, 5)
    return m
@prop('haveli')
def bridebed():
    m = Mesh(); c = '#6a3420'; [m.lathe(W, [(.05, 0), (.06, .1), (.035, .3), (.055, .5), (.03, 1.2), (.05, 1.6), (.03, 2.1), (.045, 2.2), (0, 2.25)], x, 0, z, c, 14) for x in (-.85, .85) for z in (.08, 2.05)]; m.box(W, 1.7, .25, 1.95, 0, .3, 1.05, c); soft(m, 1.64, .2, 1.9, 0, .52, 1.06, '#8a1c24'); [m.lathe('cloth', [(0, 0), (.1, .03), (.11, .1), (.11, .5), (.1, .57), (0, .6)], .38 + s * .42 + .22, .84, .3, '#c8962c', 18, rz=pi / 2) for s in (-1, 1)]
    [m.tube(W, a, .03, c) for a in ([(-.85, 2.1, .08), (.85, 2.1, .08)], [(-.85, 2.1, 2.05), (.85, 2.1, 2.05)], [(-.85, 2.1, .08), (-.85, 2.1, 2.05)], [(.85, 2.1, .08), (.85, 2.1, 2.05)])]
    for s in (-1, 1): m.grid('cloth', lambda u, v: np.stack([s * .86 + .03 * np.sin(u * 50), 2.1 - v * (1.7 - .7 * np.sin(u * pi)), .1 + u * 1.93], -1), 50, 8, '#7a1420', (2, 1.6), two=True, flip=s > 0)
    for i in range(14): t = np.linspace(0, 1, 9); x = -.8 + i * .123; m.tube('cloth', np.stack([0 * t + x, 2.08 - t * (.3 + .5 * rng.random()), .1 + 0 * t], 1), .013, '#c8781c' if i % 2 else '#d8d0b8', 5)
    return m
@prop('haveli')
def bigmirror(): m = pframe(1.0, 1.7, B, mat='glass'); m.move(0, .35, .02); m.lathe('metal', [(.0, 0), (.2, .02), (.12, .12), (.04, .2), (0, .22)], 0, 2.1, .04, B, 14); return m
@prop('haveli')
def matka(): m = Mesh(); [m.lathe('enamel', [(0, 0), (r * .5, 0), (r, r * .8), (r * .9, r * 1.4), (r * .45, r * 1.75), (r * .55, r * 1.95), (r * .48, r * 1.95), (r * .4, r * 1.75), (0, r * 1.7)], x, y, z, c, 24) for x, y, z, r, c in ((0, 0, .25, .24, '#8a4a30'), (.02, .46, .25, .17, '#9a5636'), (.45, 0, .3, .2, '#7a4028'))]; return m
@prop('haveli')
def chest(): m = Mesh(); c = '#6a3c24'; m.box(W, 1.1, .5, .55, 0, .06, .32, c); m.box(W, 1.16, .08, .6, 0, .56, .32, c, .03); [m.box('metal', .05, .6, .59, x, .05, .32, B) for x in (-.4, .4)]; m.lathe('metal', [(.06, 0), (.05, .015), (0, .02)], 0, .45, .6, B, 16, rx=pi / 2); [m.lathe('metal', [(.015, 0), (.01, .012), (0, .014)], -.3 + i * .1, .2, .597, B, 8, rx=pi / 2) for i in range(7)]; return m
@prop('haveli')
def tripod(): 
    """the photographer's own camera"""
    m = Mesh(); [m.tube('metal', [(0, 1.35, 0), (np.cos(a) * .42, 0, np.sin(a) * .42)], .013, '#1a1a1a') for a in (pi / 2, pi / 2 + 2.09, pi / 2 - 2.09)]; m.box('metal', .16, .11, .08, 0, 1.4, 0, '#141414', .012); m.lathe('metal', [(.038, 0), (.042, .08), (.036, .1), (0, .085)], 0, 1.45, .03, '#1c1c1c', 20, rx=pi / 2); m.box('metal', .06, .045, .05, 0, 1.51, 0, '#141414', .008); m.box('glow', .06, .035, .002, 0, 1.435, -.041, '#7a9ab0'); return m
@prop('haveli')
def tulsi(): m = Mesh(); m.box('cloth', .9, .12, .9, 0, 0, 0, '#a8886a', .02); m.box('cloth', .6, .75, .6, 0, .12, 0, '#b89a78', .03); m.box('cloth', .72, .1, .72, 0, .87, 0, '#b89a78', .03); q = HP['plant'](); q.xf(lambda V: V * .8, lambda N: N); m.put(q, 0, .72, 0); return m
@prop('haveli')
def dhol(): m = Mesh(); m.lathe(W, [(.0, 0), (.15, 0), (.17, .04), (.2, .25), (.17, .46), (.15, .5), (0, .5)], -.25, .2, .3, '#a8502c', 24, rz=-pi / 2); [ring(m, .165, .014, CR, x, .2, .3, 'x') for x in (-.21, .21)]; [m.tube('cloth', [(-.21, .2 + np.sin(a) * .17, .3 + np.cos(a) * .17), (0, .2 + np.sin(a + .15) * .205, .3 + np.cos(a + .15) * .205), (.21, .2 + np.sin(a + .3) * .17, .3 + np.cos(a + .3) * .17)], .005, CR, 4) for a in np.arange(12) * pi / 6]; return m
@prop('haveli')
def garland():
    """marigolds over an opening, 2 m wide; y = 0 is where it is tied"""
    m = Mesh(); t = np.linspace(0, 1, 60)
    for k in range(3): m.tube('cloth', np.stack([-.95 + k * .633 + t * .633, -.42 * np.sin(t * pi) * (.7 + .3 * k % 2), .06 + 0 * t], 1), .028 + 0, '#b86a18' if k % 2 else '#a88420', 7)
    for k in range(4): m.tube('cloth', [(-.95 + k * .633, 0, .06), (-.95 + k * .633, -.75 - .2 * (k % 3), .07)], .026, '#8a4a18', 7)
    return m
@prop('haveli')
def rug(): m = Mesh(); m.box('cloth', 2.6, .012, 1.7, 0, 0, 0, '#5a1a1c', .004); [m.box('cloth', 2.6 - k, .0135 + k * .001, 1.7 - k, 0, 0, 0, c, .004) for k, c in ((.16, '#a88438'), (.24, '#38141a'), (.7, '#a88438'), (.76, '#5a1a1c'))]; return m
# ------------------------------------------------ the car park
def tyre(m, x, z, y=.31, r=.31, w=.19, c='#1c1c1c'):
    k = Mesh(); k.lathe('cloth', [(r * .62, 0), (r * .94, .01), (r, .05), (r, w - .05), (r * .94, w - .01), (r * .62, w)], 0, -w / 2, 0, c, 26, rz=pi / 2); k.lathe('metal', [(r * .64, .02), (r * .58, .035), (r * .34, .03), (r * .30, .06), (0, .075)], w / 2 - .055, 0, 0, ST, 22, rz=-pi / 2); k.lathe('metal', [(r * .64, .02), (r * .58, .035), (r * .34, .03), (r * .30, .06), (0, .075)], -w / 2 + .055, 0, 0, ST, 22, rz=pi / 2); m.put(k, x, y, z)
def auto(paint, box=5.0, L=4.1, hood=.90, roof=1.47, nose=.62, fin=0, cab=(-1.22, .72), plate=None):
    """a saloon of the sixties, front at +z: a rounded shell, a cabin of dark glass, chrome"""
    m = Mesh(); h = L / 2; e = lambda t, p: np.sign(t) * np.abs(t) ** p
    def shell(u, v):
        z = (v * 2 - 1) * h; q = np.clip((h - np.abs(z)) / .34, 0, 1); rd = np.sqrt(1 - (1 - q) ** 2); fr = z > 0; low = np.where(fr, nose, .60); top = low + (hood - low) * np.clip((h - np.abs(z)) / .95, 0, 1) ** .5; top = np.where(rd < 1, .34 + (top - .34) * (.35 + .65 * rd), top); w = (.70 + .09 * np.clip((h - np.abs(z)) / .7, 0, 1) ** .7) * (.72 + .28 * rd); a = pi * u; return np.stack([w * e(np.cos(a), 2 / box), .30 + (top - .30) * np.abs(np.sin(a)) ** (2 / box) , z], -1)
    m.grid('enamel', shell, 30, 44, paint, (2.4, L), flip=False)
    for s_ in (0, 1): z = (s_ * 2 - 1) * (h - .001); m.box('enamel', .96, .28, .03, 0, .31, z, paint, .01)
    m.box('enamel', 1.36, .09, L - .5, 0, .24, 0, DK, .02)
    z0, z1 = cab; zc, zl = (z0 + z1) / 2, (z1 - z0) / 2
    def cabin(k, y0, y1, g):
        def f(u, v): a = pi * u; q = (v - .5) * pi; t = e(np.sin(q), 2 / 7); y = y0 + (y1 - y0) * np.abs(np.sin(a)) ** .42; up = np.clip((y - .86) / (roof - .86), 0, 1); wr = np.abs(np.cos(q)) ** .34; z = zc + t * zl * (1 - .30 * up) - .10 * up; return np.stack([(.68 - .13 * up + g) * e(np.cos(a), .42) * wr, y, z], -1)
        return f
    m.grid('glass', cabin('g', .80, roof - .05, 0), 30, 34, '#11181a', (2, 2)); ro = cabin('r', .80, roof, .012)
    m.grid('enamel', lambda u, v: ro(.245 + u * .51, v), 24, 30, paint, (1.2, 1.8))
    for x in (-1, 1):
        for zb, zt, r, k_ in ((z1 - .05, z1 - zl * .30 - .15, .032, .93), (zc + .02, zc - .06, .026, 1), (z0 + .07, z0 + zl * .30 - .04, .05, .93)): m.tube('enamel', [(x * .695 * k_, .86, zb), (x * .625 * k_, 1.18, zb + (zt - zb) * .52), (x * .555 * k_, roof - .07, zt)], r, paint, 8)
        m.tube('metal', [(x * .79, .74, z) for z in np.linspace(-h + .55, h - .65, 6)], .009, ST, 6); m.tube('metal', [(x * .705, .875, z) for z in np.linspace(z0 + .05, z1 - .05, 6)], .012, ST, 6)
        for z in (zc + .28, zc - .62): m.box('metal', .03, .022, .13, x * .795, .79, z, ST, .008)
        for z in (z1 - .12, zc, z0 + .22): m.box('enamel', .006, .46, .008, x * .787, .36, z, DK, .001)
        for z in (h - .86, -h + .84): k = Mesh(); k.lathe('enamel', [(0, 0), (.37, 0), (.375, .012), (0, .013)], 0, 0, 0, '#0c0c0c', 26, rz=-pi / 2); m.put(k if x > 0 else k.turn(pi), x * .776, .36, z); tyre(m, x * .70, z); ring(m, .375, .016, paint, x * .782, .36, z, 'x', 'enamel')
        m.lathe('metal', [(.12, 0), (.125, .03), (.105, .045)], x * .53, nose + .02, h - .13, ST, 24, rx=pi / 2); m.lathe('enamel', [(.105, 0), (.09, .025), (0, .04)], x * .53, nose + .02, h - .09, '#e8e4d0', 24, rx=pi / 2); m.lathe('enamel', [(.035, 0), (.03, .02), (0, .03)], x * .53, nose - .19, h - .07, OR, 14, rx=pi / 2)
        m.box('enamel', .09, .19 + fin, .05, x * .51, .50, -h + .05, '#7a1410', .02); m.box('metal', .11, .02, .06, x * .51, .49, -h + .05, ST, .005)
        m.tube('metal', [(x * .70, .88, z1 - .10), (x * .80, .97, z1 - .12)], .008, ST, 6); m.box('metal', .13, .085, .03, x * .84, .95, z1 - .12, ST, .012)
    for z, y in ((h + .05, .36), (-h - .05, .36)): m.tube('metal', [(-.76, y, z - np.sign(z) * .28), (-.72, y, z - np.sign(z) * .05), (-.4, y, z), (.4, y, z), (.72, y, z - np.sign(z) * .05), (.76, y, z - np.sign(z) * .28)], .045, ST, 10)
    m.box('metal', .66, .19, .03, 0, nose - .11, h - .045, IR, .02); [m.box('metal', .62, .012, .02, 0, nose - .08 + i * .04, h - .02, ST, .003) for i in range(4)]; ring(m, .035, .008, B, 0, nose + .15, h - .22)
    for z, r in ((h + .10, 0), (-h - .10, pi)): m.box('enamel', .46, .11, .012, 0, .31, z, plate or '#d8d0b8', .003); [m.box('enamel', .035, .06, .004, -.17 + i * .057, .335, z + np.sign(z) * .007, '#17150f' if not plate else '#1a1a1a', .001) for i in range(7) if i != 3]
    for x in (-.24, .18): m.tube('metal', [(x, .90, z1 + .02), (x + .30, 1.05, z1 - .09)], .006, IR, 5)
    return m
@prop('park')
def mycar(): return auto('#b0241c', plate='#e8c23a')
@prop('park')
def car0(): return auto('#b9b29a', 4.2, 4.25, .96, 1.55, .68, cab=(-1.30, .66))
@prop('park')
def car1(): return auto('#5d7a80', 6.5, 3.85, .87, 1.40, .60, .05, cab=(-1.12, .68))
@prop('park')
def car2(): return auto('#46543c', 4.2, 4.25, .96, 1.55, .68, cab=(-1.30, .66))
@prop('park')
def sheetcar():
    from props import draped
    return draped('car')
@prop('park')
def column():
    m = Mesh(); m.box('enamel', .44, 2.9, .44, 0, 0, 0, '#a8a49a', .03)
    for i in range(6): m.box('enamel', .452, .10, .452, 0, .12 + i * .2, 0, '#c8981e' if i % 2 else '#1c1b18', .03)
    return m
@prop('park')
def bay():
    """the painted lines of one parking place, open at +z"""
    m = Mesh(); [m.box('enamel', .09, .005, 4.6, x, .001, 0, '#c9c6b8', .001) for x in (-1.35, 1.35)]; return m
@prop('park')
def flecha():
    """an arrow painted on the floor, pointing to +z: this way out"""
    m = Mesh(); m.box('enamel', .16, .005, 1.1, 0, .001, -.35, '#d8c890', .001); m.add('enamel', [(-.36, .006, .2), (.36, .006, .2), (0, .006, .95)], [(0, 1, 0)] * 3, [(0, 0), (.7, 0), (.35, .7)], [[0, 1, 2]], '#d8c890'); return m
@prop('park')
def grille():
    """the rolling gate: bars one can see the night through. 4.2 wide, 2.75 high"""
    m = Mesh()
    for i in range(22): x = -2.1 + i * .2; m.tube('metal', [(x, .02, 0), (x, 2.75, 0)], .011, ST, 6)
    for j in range(12): m.box('metal', 4.2, .022, .03, 0, .02 + j * .245, 0, IR, .005)
    m.box('metal', 4.2, .09, .06, 0, 0, 0, '#c8981e', .01); m.box('metal', .3, .22, .09, 0, .75, .03, IR, .02); m.lathe('metal', [(.045, 0), (.045, .03), (0, .035)], 0, .86, .07, B, 16, rx=pi / 2); return m
@prop('park')
def gateframe(): m = Mesh(); [m.box('metal', .12, 3.0, .16, x, 0, 0, '#c8981e', .01) for x in (-2.14, 2.14)]; m.lathe('metal', [(.24, 0), (.24, 4.3), (0, 4.3)], 2.15, 3.02, 0, IR, 18, rz=pi / 2); return m
@prop('park')
def gateswitch():
    m = Mesh(); m.box('metal', .42, .62, .16, 0, 0, .08, '#5a6660', .015); m.box('enamel', .34, .12, .01, 0, .46, .165, '#c8981e', .004); m.box('metal', .06, .24, .06, 0, .12, .18, IR, .01); m.lathe('enamel', [(.035, 0), (.035, .05), (0, .055)], 0, .34, .2, '#b01c14', 14, rx=pi / 2); m.lathe('glow', [(.02, 0), (0, .02)], .13, .1, .165, '#ff5030', 10, rx=pi / 2); m.tube('metal', [(.1, .62, .08), (.1, 1.6, .05)], .018, ST, 8); return m
@prop('park')
def tyres(): m = Mesh(); [m.lathe('cloth', [(.19, 0), (.29, .01), (.31, .05), (.31, .14), (.29, .18), (.19, .19)], .012 * (i % 3), i * .195, .01 * (i % 2), '#1e1e1e', 26) for i in range(4)]; return m
@prop('park')
def scooter():
    m = Mesh(); tyre(m, 0, .62, .22, .22, .09); tyre(m, 0, -.52, .22, .22, .09); c = '#6f9a8c'
    m.grid('enamel', lambda u, v: np.stack([np.cos(u * pi) * (.24 * np.sin(np.clip(v, .02, .98) * pi) ** .5), .30 + .42 * np.sin(u * pi) ** .7 * np.sin(np.clip(v, .05, .95) * pi) ** .35, -.92 + v * .85], -1), 16, 16, c, (1, 1), two=True); m.box('enamel', .30, .04, .5, 0, .26, .12, c, .015); m.box('enamel', .46, .56, .04, 0, .28, .40, c, .02, rx=-.18); m.tube('metal', [(0, .26, .62), (0, .62, .5), (0, .96, .40)], .028, ST, 10); m.tube('metal', [(-.30, 1.0, .34), (-.12, 1.0, .40), (.12, 1.0, .40), (.30, 1.0, .34)], .015, ST, 8); m.lathe('metal', [(.08, 0), (.075, .05), (.05, .09)], 0, .96, .42, c, 16, rx=pi / 2); m.lathe('enamel', [(.07, 0), (0, .02)], 0, .96, .505, '#e8e4d0', 16, rx=pi / 2); soft(m, .26, .09, .62, 0, .72, -.48, DK); return m
@prop('park')
def dash():
    """seen from the driver's seat (right-hand drive, eye at the origin, front at -z)"""
    m = Mesh(); m.grid('enamel', lambda u, v: np.stack([-1.05 + u * 1.5, -.30 - .13 * v ** 2, -.95 + v * .42], -1), 16, 8, '#5a120e', (1.5, .5), flip=True); m.box('enamel', 1.5, .22, .05, -.3, -.60, -.55, '#5a120e', .02); m.box('metal', 1.5, .012, .012, -.3, -.42, -.52, ST, .003)
    for x in (-.06, .10): m.lathe('metal', [(.07, 0), (.07, .015), (.06, .02)], x, -.49, -.52, ST, 24, rx=pi / 2); m.lathe('glow', [(.058, 0), (0, .001)], x, -.49, -.508, '#6a4a20', 24, rx=pi / 2); m.box('enamel', .004, .045, .003, x + .012, -.49, -.504, '#b01c14', .001, rz=-.5)
    k = Mesh(); ring(k, .19, .013, '#17130f', mat='enamel', n=41); [k.tube('metal', [(0, 0, -.03), (np.cos(a) * .19, np.sin(a) * .19, 0)], .007, ST, 6) for a in (pi / 2 * 3, pi * .12, pi * .88)]; k.lathe('metal', [(.04, 0), (.035, .02), (0, .025)], 0, 0, -.03, ST, 16, rx=pi / 2); k.turn(-.45, 'x'); m.put(k, 0, -.34, -.42)
    for x0, x1 in ((.40, .33), (-1.08, -1.0)): m.tube('enamel', [(x0, -.34, -.92), ((x0 + x1) / 2, 0, -.80), (x1, .30, -.62)], .035, '#7a1814', 8)
    m.tube('enamel', [(-1.02, .30, -.62), (.35, .30, -.62)], .04, '#7a1814', 8); m.box('metal', .24, .06, .02, -.32, .19, -.60, IR, .01)
    m.grid('enamel', lambda u, v: np.stack([-1.0 + u * 1.32, -.42 - .16 * (v - .3) ** 2 - .1 * (u * 2 - 1) ** 4, -2.1 + v * 1.1], -1), 18, 10, '#b0241c', (1.4, 1), flip=True); return m
# hiding places and shared things borrowed from the hotel
BORROW = dict(ship='crank valve wheel crate table bucket chair fallen bed nightstand lamp wardrobe dresser shelf bulb worktop stove fusebox radiator sheet_table suitcase piano stool candelabra dtable sconce chandelier clock hooks plant keys fuse gramophone basin exitsign sheet_sofa sheet_arm sheet_figure phone pic2 pic4 pic5 pic6',
  ward='chair fallen basin bucket radiator shelf plant suitcase stool phone sheet_figure keys fuse nightstand curtain exitsign clock crate pic1 pic3 pic7',
  train='crank suitcase bucket crate stool worktop keys phone shelf bed nightstand lamp sconce curtain exitsign fusebox basin stove',
  park='crate shelf bucket chair fallen stool worktop fusebox exitsign tube drum table keys phone keyrack clock coil radiator suitcase nightstand lamp sheet_figure bulb',
  mine='crate shelf bucket worktop bulb valve wheel fusebox chair fallen stool keys fuse hooks clock',
  haveli='bed chair fallen stool dresser wardrobe curtain rug plant suitcase crate shelf stove worktop bucket chandelier candelabra sheet_figure sheet_sofa sheet_table sheet_arm bangles musicbox pic0 pic1 pic2 pic3 pic4 pic5 pic6 pic7 trolley nightstand lamp keys')
if __name__ == '__main__':
    out = sys.argv[1]; from rd import read; old = read(out + '/props.bin')[1]; by = {}
    for c in old: by.setdefault(c['n'], []).append(c)
    for s, D in S.items():
        if sys.argv[2:] and s not in sys.argv[2:]: continue
        L = []; D = {**{n: f for o in S.values() for n, f in o.items() if n in BORROW[s].split() and n not in by}, **D}
        for n in BORROW[s].split() + ['torch']:
            if n not in D: L += [dict(n=n, m=c['m'], V=c['V'], N=c['N'], U=c['U'], C=c['C'], F=c['F']) for c in by[n]] if n in by else print('no', n) or []
        for n, f in D.items(): m = f(); L += [dict(n=n, m=k, **dict(zip('VNUCF', m.get(k)))) for k in m.p]
        write(f'{out}/props-{s}.bin', L)
