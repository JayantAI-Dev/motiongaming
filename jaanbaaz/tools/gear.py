"""Rifles, helmets, vests and small gear.   python gear.py ../models   writes gear.bin
Guns point towards -z; y = 0 is the middle of the barrel, z = 0 the back of the pistol grip. Worn things are placed around the bone they hang on (chest, head), front towards +z."""
import sys, numpy as np
from mesh import Mesh, write
from pieces import pad, sm, chunks
from props2 import rod, ring
pi = np.pi; BK = '#1a1b1d'; GR = '#34373a'; SD = '#a8916a'; SD2 = '#8e7a58'; OL = '#575d3c'; OL2 = '#444a30'; OR = '#e0681e'; IR = '#54585c'
def rail(m, z0, z1, y, x=0, w=.021, side=0):
    n = int((z1 - z0) / .010); q = Mesh(); q.box('metal', w, .004, z1 - z0, 0, 0, (z0 + z1) / 2, BK, .001); [q.box('metal', w, .0045, .0052, 0, .0035, z0 + .005 + i * .010, BK, .0008) for i in range(n)]
    if side: q.turn(-side * pi / 2, 'z')
    m.put(q, x, y, 0)
def rifle():
    m = Mesh()
    # receiver, in two halves with pins and a magazine well
    m.box('metal', .036, .040, .200, 0, -.018, -.075, SD, .006); m.box('metal', .030, .030, .150, 0, -.046, -.060, SD, .006); m.box('metal', .034, .052, .070, 0, -.074, -.118, SD, .005, rx=-.05); m.box('metal', .012, .012, .090, .0165, -.004, -.090, BK, .002); m.box('steel', .003, .016, .052, .0185, -.008, -.092, '#8a8c8e', .001)
    for z in (-.150, .005): m.lathe('steel', [(0, 0), (.0042, 0), (.0042, .0370), (0, .0370)], .0185, -.032, z, IR, 12, rz=pi / 2)
    m.box('metal', .006, .010, .020, .0190, -.034, -.030, BK, .002); m.box('metal', .005, .006, .016, -.0190, -.022, .000, BK, .002, rx=.6); m.box('metal', .046, .008, .016, 0, .012, .020, BK, .003)
    # handguard: eight sided, with slots
    a = np.arange(8) * pi / 4 + pi / 8; R = .0235
    def hg(u, v): t = u * 2 * pi + pi / 8; k = np.floor(u * 8) * pi / 4 + pi / 4; r = R / np.cos((t - pi / 8) % (pi / 4) - pi / 8) * .985; return np.stack([r * np.cos(t), r * np.sin(t) - .002, -.175 - v * .215], -1)
    m.grid('metal', hg, 48, 2, SD, (.15, .22), flip=True); m.lathe('metal', [(.0215, 0), (.026, 0), (.026, .010), (.0215, .012)], 0, -.002, -.176, BK, 24, rx=-pi / 2); m.lathe('metal', [(0, 0), (.0238, 0), (.0238, .003), (.012, .003)], 0, -.002, -.389, SD2, 24, rx=-pi / 2)
    for s in (-1, 1):
        for i in range(5): m.box('metal', .003, .007, .026, s * .0236, -.0055, -.205 - i * .036, '#0c0d0e', .0014)
    for i in range(5): m.box('metal', .007, .003, .026, 0, -.0268, -.205 - i * .036, '#0c0d0e', .0014)
    rail(m, -.386, .018, .0205)
    # barrel, suppressor
    rod(m, (0, -.002, -.38), (0, -.002, -.425), .0085, BK, 'metal', 16); m.lathe('metal', [(.009, 0), (.0165, .002), (.0175, .006), (.0175, .118), (.0165, .124), (.006, .126), (.005, .110)], 0, -.002, -.415, BK, 28, rx=-pi / 2); [m.lathe('metal', [(.0177, 0), (.0186, .001), (.0186, .004), (.0177, .005)], 0, -.002, -.425 - i * .012, GR, 28, rx=-pi / 2) for i in range(3)]
    # grip, guard, trigger
    m.box('cloth', .030, .105, .042, 0, -.150, .012, BK, .012, rx=.34); [m.box('cloth', .0315, .004, .034, 0, -.132 + i * .012, .0055 + i * .0040 - .010, '#101112', .002, rx=.34) for i in range(6)]
    m.tube('metal', [(0, -.046, -.080), (0, -.070, -.074), (0, -.076, -.055), (0, -.074, -.028), (0, -.060, -.018)], .0034, SD, 8); m.tube('steel', [(0, -.040, -.044), (0, -.052, -.048), (0, -.064, -.044)], .0032, GR, 8)
    # stock
    rod(m, (0, -.004, .025), (0, -.004, .145), .0135, BK, 'metal', 18); m.box('metal', .034, .046, .110, 0, -.034, .165, SD, .010); m.box('metal', .030, .075, .050, 0, -.090, .195, SD, .010, rx=.18); m.box('cloth', .034, .125, .016, 0, -.106, .226, BK, .006); m.box('cloth', .030, .012, .100, 0, .010, .160, BK, .005)
    # red dot sight: a ring, two lenses, a knob
    m.box('metal', .030, .014, .056, 0, .025, -.070, BK, .003); m.box('metal', .024, .012, .040, 0, .038, -.070, BK, .003); m.lathe('metal', [(.0205, 0), (.0225, .001), (.0225, .060), (.0205, .061), (.0195, .055), (.0195, .006), (.0205, 0)], 0, .0665, -.040, BK, 32, rx=-pi / 2); m.lathe('metal', [(0, 0), (.0085, 0), (.0085, .010), (0, .011)], .021, .0665, -.074, GR, 16, rz=-pi / 2); m.lathe('metal', [(0, 0), (.0075, 0), (.0075, .008), (0, .009)], 0, .087, -.070, GR, 16)
    m.lathe('glass', [(0, 0), (.0195, 0)], 0, .0665, -.093, '#30383c', 24, rx=-pi / 2)
    # light on the left, small grip in front
    m.box('metal', .014, .014, .030, -.030, -.004, -.330, BK, .003); m.lathe('metal', [(0, 0), (.010, 0), (.010, .052), (.0135, .060), (.0135, .078), (.011, .078), (.009, .072), (0, .072)], -.044, .003, -.290, BK, 22, rx=-pi / 2)
    m.box('cloth', .024, .060, .030, 0, -.088, -.270, BK, .008, rx=-.12); m.box('metal', .022, .010, .040, 0, -.034, -.268, BK, .003)
    # sling loop and a strip of orange tape, so that the team knows its own rifles
    m.box('cloth', .0355, .047, .010, 0, -.0345, .150, OR, .003); ring(m, .008, .0018, IR, -.022, -.020, .120, 'x'); return m
def mag():
    m = Mesh()
    for i in range(6): t = i / 5; m.box('metal', .0235, .030, .058, 0, -.030 - i * .026, -.006 * t * t * 5, '#2a2c2e', .004, rx=.03 + .06 * t); m.box('metal', .0250, .003, .050, 0, -.016 - i * .026, -.006 * t * t * 5, '#1c1d1f', .001, rx=.03 + .06 * t)
    m.box('metal', .029, .009, .066, 0, -.170, -.030, BK, .003, rx=.09); m.lathe('gold', [(0, 0), (.0042, 0), (.0042, .024), (.0028, .034), (0, .040)], .003, .002, .014, '#c89a4a', 10, rx=-pi / 2); return m
def gunE():
    m = Mesh(); m.box('metal', .038, .060, .230, 0, -.040, -.090, GR, .008); m.box('metal', .030, .020, .200, 0, .014, -.085, BK, .008); rod(m, (0, -.006, -.2), (0, -.006, -.50), .0085, BK, 'metal', 12); rod(m, (0, .016, -.2), (0, .016, -.36), .008, BK, 'metal', 12); m.box('wood', .042, .044, .150, 0, -.030, -.270, '#a5673a', .012); m.box('wood', .036, .024, .120, 0, .006, -.265, '#a5673a', .010); m.box('metal', .012, .042, .012, 0, -.010, -.480, BK, .003); m.lathe('metal', [(.006, 0), (.013, .002), (.013, .036), (.006, .038)], 0, -.006, -.500, BK, 14, rx=-pi / 2)
    m.box('wood', .030, .100, .038, 0, -.150, .010, '#8e5530', .010, rx=.30); [m.box('metal', .026, .034, .060, 0, -.090 - i * .028, -.110 - .010 * i * i * .4, '#2a2622', .005, rx=.10 + i * .10) for i in range(6)]; m.box('wood', .034, .062, .180, 0, -.060, .135, '#a5673a', .012, rx=.10); m.box('metal', .036, .100, .012, 0, -.090, .228, BK, .004, rx=.10); m.tube('metal', [(0, -.066, -.066), (0, -.084, -.05), (0, -.080, -.02), (0, -.062, -.010)], .003, BK, 6); return m
def flash():
    m = Mesh(); m.lathe('metal', [(0, -.060), (.018, -.060), (.0205, -.056), (.0205, .040), (.018, .046), (.010, .048), (.010, .056), (.007, .060), (0, .060)], 0, 0, 0, '#3e4246', 22); [m.lathe('metal', [(.0207, y), (.0218, y + .001), (.0218, y + .006), (.0207, y + .007)], 0, 0, 0, OR if i == 2 else BK, 22) for i, y in enumerate((-.045, -.030, .022))]
    for y in (-.012, .006):
        for i in range(6): a = i * pi / 3; m.box('metal', .007, .012, .003, .0200 * np.sin(a), y, .0200 * np.cos(a), '#0d0e0f', .001, ry=a)
    m.box('metal', .012, .010, .024, 0, .056, .006, BK, .002); m.box('metal', .010, .090, .003, 0, -.030, .027, '#9a9c98', .001, rx=.06); ring(m, .010, .0014, IR, -.016, .062, 0, 'x'); return m
# worn: around the chest bone (y = 0 about at the breast bone's foot)
def torso(m, mat, c, w, d, y0, y1, g=0, p=2.7, neck=1):
    def f(u, v): a = u * 2 * pi; s = lambda t: np.sign(t) * np.abs(t) ** (2 / p); k = 1 - .16 * v ** 3 * neck - .05 * (1 - v); return np.stack([s(np.cos(a)) * (w / 2 + g) * k, y0 + (y1 - y0) * v, -s(np.sin(a)) * (d / 2 + g) * (1 - .10 * v ** 2)], -1)
    return m.grid(mat, f, 40, 8, c, ((w + d) * 1.6, y1 - y0))
def vest(c='#23262a', c2='#17191c', mark=OR):
    m = Mesh(); torso(m, 'cloth', c, .37, .285, -.185, .165); [m.box('cloth', .075, .14, .028, x, .10, .110, c, .012, rx=-.35) for x in (-.10, .10)]; [m.box('cloth', .075, .12, .028, x, .13, -.098, c, .012, rx=.40) for x in (-.10, .10)]; m.box('cloth', .25, .235, .030, 0, -.09, .142, c, .012); m.box('cloth', .27, .29, .032, 0, -.12, -.146, c, .014)
    for i in range(3): x = -.084 + i * .084; m.box('cloth', .070, .115, .036, x, -.125, .170, c2, .010); m.box('cloth', .066, .030, .040, x, -.020, .171, c2, .007); m.box('metal', .054, .034, .022, x, -.006, .168, '#101113', .004)
    m.box('cloth', .11, .070, .028, -.065, .055, .160, c2, .010); m.box('cloth', .075, .034, .008, .070, .085, .158, mark, .003); m.box('metal', .030, .075, .026, .135, .030, .128, BK, .006, ry=.5); rod(m, (.142, .10, .124), (.150, .20, .108), .003, BK)
    for s in (-1, 1): m.box('cloth', .030, .11, .15, s * .182, -.15, 0, c2, .012)
    for y in (-.05, .02, .09): m.box('cloth', .25, .008, .006, 0, y - .04, -.164, c2, .002)
    m.box('cloth', .17, .19, .07, 0, -.07, -.185, c2, .022); m.box('cloth', .14, .07, .04, 0, -.06, -.232, c2, .014); return m
def vestB(): return vest('#575d3c', '#454b31', '#d8d2be')
# worn on the head: y = 0 at the bone, skull centre about y .10, z .015
def shell(m, mat, c, rx, ry, rz, y, z, cut=.0, brow=.02):
    def f(u, v): a = u * 2 * pi; b = v * (pi / 2 + cut + .28 * np.clip(-np.sin(a), -1, 1) * 0); fr = -np.sin(a); b = v * (pi / 2 + cut - brow * 10 * np.clip(fr, 0, 1) * .5 + .30 * np.clip(-fr, 0, 1)); return np.stack([np.sin(b) * np.cos(a) * rx, y + np.cos(b) * ry, z - np.sin(b) * np.sin(a) * rz], -1)
    m.grid(mat, f, 40, 14, c, (.6, .3), flip=True); return m
def helmet(c='#2a2d31', c2=BK):
    m = Mesh(); shell(m, 'enamel', c, .112, .118, .132, .108, .004, .42, .05); m.box('metal', .012, .030, .110, .112, .100, .0, c2, .004); m.box('metal', .012, .030, .110, -.112, .100, .0, c2, .004); m.box('metal', .040, .034, .010, 0, .170, .114, c2, .003, rx=-.50); [pad(m, .034, .072, .060, s * .100, .030, .008, c2, 'cloth') for s in (-1, 1)]
    m.tube('cloth', [(-.098, .06, .02), (-.075, -.01, .055), (-.03, -.038, .085), (.03, -.038, .085), (.075, -.01, .055), (.098, .06, .02)], .0045, c2, 6); ring(m, .0, .001, c2); return m
def helmetB(): m = helmet('#5a6040', '#2a2d22'); m.box('cloth', .05, .026, .006, 0, .196, -.112, OR, .002, rx=-.5); return m
def beanie():
    m = Mesh(); shell(m, 'cloth', '#1d1f23', .101, .116, .122, .112, .002, .18, .04); m.lathe('cloth', [(.100, 0), (.106, .004), (.106, .030), (.099, .034)], 0, .104, .003, '#15171a', 36, rx=-.12); return m.xf(lambda V: V * [1, 1, 1], lambda N: N)
def scarf():
    """tied over nose and mouth: orange, so that one always knows whom one is looking at"""
    def f(u, v): a = (u - .5) * 3.7; r = .098 + .010 * np.sin(v * pi) + .006 * np.sin(u * 40) * v; nose = .026 * np.exp(-(a / .28) ** 2) * (1 - v) ** .7; return np.stack([np.sin(a) * r * .84, .078 - v * .125 - .030 * np.exp(-(a / .5) ** 2) * v, .012 + np.cos(a) * (r + nose) * 1.04], -1)
    m = Mesh().grid('cloth', f, 44, 8, '#c65a1c', (.5, .12), two=True, flip=True); m.box('cloth', .034, .026, .022, 0, .015, -.094, '#a84a16', .008); m.box('cloth', .016, .09, .008, .014, -.07, -.100, '#c65a1c', .003, rz=.25); m.box('cloth', .016, .08, .008, -.014, -.06, -.100, '#c65a1c', .003, rz=-.2); return m
def headset():
    m = Mesh(); a = np.linspace(-.1, pi + .1, 18); m.tube('metal', np.stack([np.cos(a) * .096, .085 + np.sin(a) * .122, 0 * a - .004], 1), .006, BK, 8)
    for s in (-1, 1): m.lathe('cloth', [(0, 0), (.034, 0), (.037, .008), (.034, .020), (.02, .026), (0, .026)], s * .080, .085, .004, OL2, 20, rz=-s * pi / 2)
    m.tube('metal', [(-.098, .07, .012), (-.090, .035, .060), (-.055, .015, .098), (-.028, .012, .108)], .0028, BK, 6); m.box('cloth', .018, .012, .010, -.022, .006, .110, BK, .004); return m
def zip(): m = Mesh(); ring(m, .034, .0035, '#f0efe8', 0, 0, .036, 'y', 'enamel'); ring(m, .034, .0035, '#f0efe8', 0, 0, -.036, 'y', 'enamel'); return m
def shell_(): return Mesh().lathe('gold', [(0, -.012), (.0045, -.012), (.0045, .010), (.0034, .013), (0, .013)], 0, 0, 0, '#c89a4a', 8)
def helo_band(): m = Mesh(); m.box('cloth', .10, .06, .10, 0, 0, 0, OR, .03); return m
if __name__ == '__main__':
    L = []
    for n, f in dict(rifle=rifle, mag=mag, gunE=gunE, flash=flash, vest=vest, vestB=vestB, helmet=helmet, helmetB=helmetB, beanie=beanie, scarf=scarf, headset=headset, zip=zip, shell=shell_).items():
        g = f(); 
        for p in g.p: pass
        L += chunks(n, g)
    write(sys.argv[1] + '/gear.bin', L)
