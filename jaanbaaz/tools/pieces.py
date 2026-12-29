"""What stands in the airport, the palace, the metro and the island fort.   python pieces.py out_dir     writes props-<place>.bin and gear.bin
Foot at y = 0, back towards -z, front towards +z. Hanging things have y = 0 at the ceiling. Materials: wood cloth metal enamel steel gold sign (printed, js lights the screens) screen glow glass."""
import sys, numpy as np
from mesh import Mesh, write, rng
import props, props2
from props2 import rod, ring
pi = np.pi; IR = '#3a3f42'; ST = '#c4c8c8'; BK = '#1b1d1f'; WH = '#eceae2'; YL = '#e8b020'; TE = '#0e6b70'; OR = '#e06a24'; OL = '#565c36'; SA = '#b7a57c'; RD = '#b3261e'; GD = '#d8a94a'; NV = '#1f3558'; WD = '#d8c0a0'
REG = dict(board=(0, 0, 1024, 512), way=(1024, 0, 1024, 128), gate3=(1024, 128, 512, 256), bag=(1536, 128, 512, 128), chai=(1536, 256, 512, 128), radar=(1024, 384, 256, 256), code=(1280, 384, 256, 256), map=(1536, 384, 512, 256), line=(0, 512, 1024, 256), name=(0, 768, 512, 128), exit=(512, 768, 512, 128), p0=(0, 896, 256, 384), p1=(256, 896, 256, 384), p2=(512, 896, 256, 384), p3=(768, 896, 256, 384), rack=(1024, 768, 256, 512), dash=(1280, 768, 512, 256), danger=(1280, 1024, 256, 256), keep=(1536, 1024, 256, 256), fire=(1792, 1024, 256, 256), pad=(1792, 768, 256, 256), scorp=(0, 1280, 512, 768), big=(512, 1280, 1024, 512), cctv=(1536, 1280, 512, 512), wed=(512, 1792, 1024, 256), med=(1536, 1792, 512, 256))
def pic(m, r, w, h, x=0, y=0, z=0, mat='sign', ry=0, rx=0, back=0):
    """a printed panel, centre at x, y, z, looking to +z"""
    a, b, c, d = REG[r]; e = 1.5; u0, v0, u1, v1 = (a + e) / 2048, (b + e) / 2048, (a + c - e) / 2048, (b + d - e) / 2048; q = Mesh().quad(mat, (-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0), [[u0, v1], [u1, v1], [u1, v0], [u0, v0]])
    if rx: q.turn(rx, 'x')
    if ry: q.turn(ry)
    m.put(q, x, y, z)
    if back: q = Mesh(); pic(q, r, w, h, mat=mat); m.put(q, x, y, z - back, pi)
    return m
S = {k: {} for k in ('air', 'mahal', 'metro', 'fort')}; ALL = {}
def prop(*sets):
    def f(q):
        for s in sets or S: S[s][q.__name__] = q
        ALL[q.__name__] = q; return q
    return f
def sm(m, mat, f, nu, nv, c, uv=(1, 1), **k): return m.grid(mat, f, nu, nv, c, uv, **k)
def pad(m, w, h, d, x, y, z, c, mat='cloth', p=4., rx=0, ry=0):
    """a soft cushion: a rounded box"""
    def f(u, v): a = u * 2 * pi; b = (v - .5) * pi; s = lambda t: np.sign(t) * np.abs(t) ** (2 / p); return np.stack([s(np.cos(b)) * s(np.cos(a)) * w / 2, s(np.sin(b)) * h / 2, -s(np.cos(b)) * s(np.sin(a)) * d / 2], -1)
    q = Mesh().grid(mat, f, 28, 12, c, (w * 2 + d * 2, h)); 
    if rx: q.turn(rx, 'x')
    if ry: q.turn(ry)
    return m.put(q, x, y + h / 2, z)
# ------------------------------------------------ doors: hinge at x = 0, 0.98 wide, 2.1 high
def door(c, trim, mat='enamel', win=1, sign=None):
    m = Mesh(); m.box(mat, .98, 2.1, .045, .49, 0, 0, c, .006)
    for s in (-1, 1):
        m.box('steel', .94, .24, .004, .49, .03, s * .0245, ST, .001); m.box('steel', .05, .26, .012, .90, .95, s * .028, ST, .003); m.lathe('steel', [(.011, 0), (.011, .05), (.015, .055), (.015, .06)], .90, 1.10, s * .02, ST, 14, rx=s * pi / 2); m.tube('steel', [(.90, 1.10, s * .072), (.82, 1.10, s * .076), (.76, 1.10, s * .072)], .010, ST, 10)
        if win: m.box('glass', .22, .62, .006, .72, 1.25, s * .024, '#ffffff', .001); [m.box('steel', w, h, .012, x, y, s * .026, ST, .003) for w, h, x, y in ((.26, .02, .72, 1.23), (.26, .02, .72, 1.87), (.02, .66, .60, 1.23), (.02, .66, .84, 1.23))]
        if sign: pic(m, sign, .26, .26, .34, 1.5, s * .0245, ry=0 if s > 0 else pi)
    for y in (.25, 1.05, 1.85): m.lathe('steel', [(.012, 0), (.012, .1)], .0, y, .02, ST, 10)
    m.box('steel', .30, .05, .05, .2, 2.02, .05, ST, .006); return m
@prop('air')
def leaf_air(): return door('#e4e6e2', ST)
@prop('metro')
def leaf_metro(): return door('#d88a2c', ST)
@prop('fort')
def leaf_fort(): 
    m = door('#4f5a4c', ST, 'metal', 0)
    for s in (-1, 1): [m.box('metal', .8, .05, .02, .49, y, s * .03, '#3d463b', .006) for y in (.5, 1.4, 1.9)]; [m.lathe('steel', [(.013, 0), (.009, .008), (0, .010)], x, y, s * .022, ST, 8, rx=s * pi / 2) for x in (.06, .92) for y in np.linspace(.35, 2.0, 8)]; m.box('metal', .2, .06, .014, .3, 1.62, s * .028, BK, .003)
    return m
@prop('mahal')
def leaf_mahal():
    m = Mesh(); c = '#7a4a26'; m.box('wood', .98, 2.1, .05, .49, 0, 0, '#c89468', .008)
    for s in (-1, 1):
        for y0, h in ((.12, .52), (.74, .52), (1.36, .62)):
            for x0 in (.09, .53): m.box('wood', .36, h, .02, x0 + .18, y0, s * .03, '#b07c50', .014); m.box('wood', .26, h - .1, .02, x0 + .18, y0 + .05, s * .04, '#d8a674', .018); m.lathe('gold', [(.036, 0), (.030, .012), (.012, .016), (.010, .026), (0, .03)], x0 + .18, y0 + h / 2, s * .05, GD, 16, rx=s * pi / 2)
        for y in (.05, .68, 1.30, 2.02): m.box('gold', .94, .035, .008, .49, y, s * .028, GD, .003); [m.lathe('gold', [(.011, 0), (.008, .007), (0, .009)], x, y + .018, s * .032, GD, 8, rx=s * pi / 2) for x in np.linspace(.06, .92, 9)]
        ring(m, .05, .009, GD, .88, 1.02, s * .07, mat='gold', n=25); m.lathe('gold', [(.03, 0), (.02, .02), (0, .026)], .88, 1.07, s * .03, GD, 14, rx=s * pi / 2)
    return m
# ------------------------------------------------ shared
@prop('air', 'metro', 'fort')
def crate(): 
    m = Mesh(); m.box('enamel', .9, .52, .6, 0, .02, 0, OL, .02); [m.box('enamel', .94, .05, .64, 0, y, 0, '#474c2c', .012) for y in (.0, .40, .53)]
    for x in (-.36, .36): m.box('steel', .05, .58, .015, x, 0, .325, '#8a8c84', .004); m.box('steel', .07, .1, .02, x, .36, .33, '#a8aaa2', .005)
    for s in (-1, 1): m.tube('steel', [(s * .47, .30, -.1), (s * .51, .27, -.08), (s * .51, .27, .08), (s * .47, .30, .1)], .009, '#8a8c84', 8)
    return pic(m, 'med', .40, .20, 0, .22, .302)
@prop('fort', 'metro')
def sandbags():
    m = Mesh(); r = np.random.default_rng(5)
    for j in range(5):
        n = 5 - (j > 3)
        for i in range(n): x = (i - (n - 1) / 2 + .25 * (j % 2) - .12) * .44; k = r.random(); pad(m, .47, .185, .33 + .04 * k, x, j * .155, r.normal(0, .012), ['#a89a72', '#9c8e68', '#b0a27c'][int(k * 3)], p=3.0, ry=r.normal(0, .05)); m.tube('cloth', [(x - .22, j * .155 + .09, .16), (x - .225, j * .155 + .10, 0), (x - .22, j * .155 + .09, -.16)], .012, '#8a7c58', 6)
    return m
@prop('air', 'metro', 'fort', 'mahal')
def tube(): m = Mesh(); m.box('metal', 1.28, .05, .16, 0, -.06, 0, WH, .01); m.box('glow', 1.2, .025, .11, 0, -.08, 0, '#fff6e4', .008); return m
@prop('air', 'metro', 'fort')
def extinguisher(): m = Mesh(); m.lathe('enamel', [(.0, .06), (.065, .06), (.07, .08), (.07, .46), (.05, .52), (.02, .54), (.02, .57)], 0, .5, .10, RD, 20); m.box('metal', .03, .03, .12, 0, 1.08, .12, BK, .005); m.tube('cloth', [(0, 1.08, .16), (.07, 1.0, .19), (.08, .8, .18), (.07, .68, .17)], .010, BK, 8); m.box('metal', .16, .03, .16, 0, .54, .08, IR, .005); return pic(m, 'fire', .24, .24, 0, 1.45, .012)
@prop('metro', 'fort')
def cabinet(): 
    m = Mesh(); m.box('enamel', .9, 1.95, .42, 0, .05, .21, '#7f8a88', .012); m.box('metal', .92, .05, .44, 0, 0, .21, BK)
    for x in (-.225, .225): m.box('enamel', .43, 1.82, .015, x, .11, .425, '#8d9896', .008); [m.box('metal', .3, .01, .006, x, .22 + i * .03, .434, BK, .002) for i in range(8)]; m.box('steel', .02, .16, .02, x * .16, 1.0, .44, ST, .004)
    return pic(m, 'danger', .22, .22, .225, 1.55, .435)
# ------------------------------------------------ airport
@prop('air', 'metro')
def seats():
    m = Mesh()
    for x in (-.95, .95): m.box('steel', .06, .36, .06, x, .03, .30, ST, .012); m.box('steel', .07, .03, .62, x, 0, .30, ST, .012)
    m.box('steel', 2.36, .06, .08, 0, .33, .28, ST, .02)
    for i in range(4):
        x = (i - 1.5) * .58; f = lambda u, v, x=x: np.stack([x + (u - .5) * .51 * (1 - .03 * np.cos(u * 2 * pi)), .43 + .035 * np.cos((v) * pi) + .48 * np.clip((v - .52) / .48, 0, 1) ** 1.15 + .02 * (2 * u - 1) ** 2, .56 - .50 * np.clip(v / .55, 0, 1) - .13 * np.clip((v - .5) / .5, 0, 1)], -1)
        sm(m, 'cloth', f, 10, 18, '#2a4a78' if i % 4 != 2 else OR, (.5, 1), flip=False); g = lambda u, v, f=f: f(u, v) + np.stack([0 * u, -.045 * np.ones_like(u) * (1 - np.clip((v - .5) / .5, 0, 1)), -.045 * np.clip((v - .4) / .4, 0, 1)], -1); sm(m, 'metal', g, 6, 12, IR, (.5, 1), flip=True)
        t = np.linspace(0, 1, 13); [m.tube('steel', f(np.full(13, k), t) + [0, -.02, -.012], .014, ST, 8) for k in (0., 1.)]
    for i in range(5): x = (i - 2) * .58; m.box('metal', .045, .025, .30, x, .62, .27, BK, .010); m.box('steel', .03, .2, .03, x, .42, .20, ST, .008)
    return m
@prop('air', 'metro', 'fort')
def planter():
    m = Mesh(); m.box('enamel', 1.5, .52, .5, 0, 0, 0, WH, .03); m.box('cloth', 1.4, .02, .4, 0, .49, 0, '#3a2c20'); r = np.random.default_rng(3)
    for i in range(46):
        x, z = r.uniform(-.62, .62), r.uniform(-.15, .15); L = r.uniform(.5, .95); a = r.uniform(0, 6.28); b = r.uniform(.25, .9); w = r.uniform(.03, .055); d = np.array([np.cos(a) * b, 1.15, np.sin(a) * b]); d /= np.linalg.norm(d); s = np.array([-np.sin(a), 0, np.cos(a)])
        f = lambda u, v: np.array([x, .5, z]) + v[..., None] * L * d + ((u - .5) * 2 * w * np.sin(np.pi * np.clip(v, .03, 1) ** .7))[..., None] * s + (v ** 2.2 * L * .5)[..., None] * np.array([np.cos(a) * b, -.8, np.sin(a) * b]) + (.015 * np.abs(u - .5) * 2)[..., None] * np.array([0, 1, 0])
        sm(m, 'cloth', f, 4, 9, ['#4c8a3e', '#3c7434', '#65a04a', '#2f6238'][i % 4], (.2, 1), two=True)
    return m
@prop('air')
def checkin():
    m = Mesh(); m.box('enamel', 1.9, 1.02, .62, 0, 0, 0, '#f0eee8', .02); m.box('wood', 1.96, .05, .74, 0, 1.02, .02, '#c49a6c', .012); m.box('enamel', 1.9, .12, .012, 0, .74, .312, OR, .004); m.box('metal', 1.86, .1, .58, 0, 0, .0, BK); m.box('glow', 1.7, .012, .01, 0, .10, .315, '#ffb45a', .003); m.box('metal', .30, .02, .2, .45, 1.07, -.05, BK); m.box('metal', .04, .2, .03, .45, 1.09, -.08, BK); m.box('metal', .52, .34, .035, .45, 1.22, -.07, BK, .01); pic(m, 'code', .48, .30, .45, 1.39, -.09, 'screen', ry=pi); m.box('metal', .40, .02, .15, .45, 1.07, -.25, BK, .006); m.box('enamel', .16, .14, .2, -.6, 1.07, 0, '#3a4046', .015); return m
@prop('air')
def boardA():
    m = Mesh(); [rod(m, (x, 0, 0), (x, -.7, 0), .014, IR) for x in (-1.5, 1.5)]; m.box('metal', 3.7, 1.92, .16, 0, -2.6, 0, BK, .02); pic(m, 'board', 3.56, 1.78, 0, -1.64, .082, 'screen', back=.164); return m
@prop('air')
def wayA():
    m = Mesh(); [rod(m, (x, 0, 0), (x, -.9, 0), .012, IR) for x in (-1.7, 1.7)]; m.box('metal', 4.1, .56, .14, 0, -1.45, 0, BK, .02); pic(m, 'way', 4.0, .5, 0, -1.17, .072, 'screen', back=.144); return m
@prop('air')
def gateA():
    m = Mesh(); [rod(m, (x, 0, 0), (x, -.9, 0), .012, IR) for x in (-.7, .7)]; m.box('metal', 1.86, .96, .16, 0, -1.84, 0, BK, .02); pic(m, 'gate3', 1.8, .9, 0, -1.36, .082, 'screen', back=.164); return m
@prop('air')
def bagsign(): m = Mesh(); m.box('metal', 1.86, .5, .06, 0, 0, .03, BK, .01); return pic(m, 'bag', 1.8, .45, 0, .25, .062, 'screen')
@prop('air')
def xray():
    m = Mesh(); m.box('enamel', 1.1, 1.0, 1.5, 0, .42, 0, '#dfe2de', .05); m.box('metal', .78, .52, 1.52, 0, .72, 0, BK, .02); m.box('enamel', 1.12, .12, 1.52, 0, 1.12, 0, NV, .03); m.box('metal', .92, .5, 3.6, 0, .08, 0, IR, .02); m.box('cloth', .70, .03, 3.7, 0, .74 - .02, 0, '#1c1c1e', .01); [m.box('steel', .05, .08, 3.7, s * .39, .72, 0, ST, .012) for s in (-1, 1)]
    for s in (-1, 1): 
        for i in range(8): m.box('cloth', .088, .42, .006, (i - 3.5) * .09, .77, s * .765, '#2a2a2c', .002, rx=s * .05 * (i % 3))
        m.lathe('steel', [(.045, 0), (.045, .72)], -.36, .70, s * 1.84, ST, 16, rz=-pi / 2)
    m.box('metal', .5, .36, .05, .45, 1.55, .2, BK, .012); pic(m, 'map', .46, .30, .45, 1.73, .228, 'screen'); m.box('metal', .04, .2, .04, .45, 1.4, .18, BK); m.lathe('glow', [(.05, 0), (.05, .07), (0, .09)], -.4, 1.54, 0, '#ff9a30', 14); return m
@prop('air')
def arch():
    m = Mesh(); [m.box('enamel', .14, 2.1, .52, s * .47, 0, 0, '#e8eae6', .03) for s in (-1, 1)]; m.box('enamel', 1.08, .24, .52, 0, 2.06, 0, NV, .03); [m.box('glow', .012, 1.6, .02, s * .395, .25, .27, '#58ff9a', .003) for s in (-1, 1)]; m.box('glow', .3, .05, .01, 0, 2.15, .262, '#58ff9a', .003); return m
@prop('air')
def belt():
    """a length of baggage belt, 3 m along x"""
    m = Mesh(); m.box('steel', 3.0, .42, 1.0, 0, 0, 0, '#9aa0a0', .03); m.box('metal', 3.0, .1, .9, 0, 0, 0, BK); [m.box('steel', 3.0, .06, .10, 0, .42, s * .47, ST, .02) for s in (-1, 1)]
    for i in range(15): m.box('cloth', .195, .018, .84, -1.4 + i * .2, .44 + .006 * (i % 2), 0, '#202124', .006)
    m.box('enamel', 3.0, .05, .01, 0, .28, .505, YL, .002); m.box('enamel', 3.0, .05, .01, 0, .28, -.505, YL, .002); return m
def case(m, w, h, d, c, y=0): 
    pad(m, w, h, d, 0, y, 0, c, 'enamel', 9.); [m.box('enamel', w * .06, h * .84, d * 1.02, w * (i - 2) * .17, y + h * .08, 0, c, .01) for i in range(5)]; m.box('metal', w * 1.01, .012, d * 1.012, 0, y + h * .5, 0, IR, .003) if h < d else m.box('metal', .012, h * 1.004, d * .3, 0, y, 0, IR, .003); [m.lathe('metal', [(.028, 0), (.028, .02)], s * w * .36, y - .0, t * d * .3, BK, 12, rz=pi / 2) for s in (-1, 1) for t in (-1, 1)]; m.tube('metal', [(-w * .16, y + h, 0), (-w * .14, y + h + .035, 0), (w * .14, y + h + .035, 0), (w * .16, y + h, 0)], .010, BK, 8)
@prop('air')
def case0(): m = Mesh(); case(m, .46, .68, .27, '#c4312a', .03); return m
@prop('air')
def case1(): m = Mesh(); case(m, .42, .60, .24, '#2f7f86', .03); return m
@prop('air')
def case2(): m = Mesh(); case(m, .50, .74, .30, '#e0a02c', .03); return m
@prop('air')
def bags():
    m = Mesh(); r = np.random.default_rng(8)
    for i, (x, z, y, c) in enumerate(((-.6, .1, 0, '#30506e'), (.05, -.05, 0, '#8a2f28'), (.66, .08, 0, '#3a3d40'), (-.3, .0, .27, '#c07a2a'), (.36, .06, .27, '#4d6a4a'), (.02, 0, .53, '#6a3a5a'))): q = Mesh(); pad(q, .64, .28, .44, 0, 0, 0, c, 'enamel' if i % 2 else 'cloth', 7.); q.box('metal', .02, .284, .45, -.2, 0, 0, BK, .003); q.box('metal', .02, .284, .45, .2, 0, 0, BK, .003); m.put(q, x, y, z, r.normal(0, .2))
    return m
@prop('air')
def trolleyA():
    m = Mesh(); [m.tube('steel', [(s * .27, .12, .45), (s * .30, .12, -.4), (s * .30, .5, -.48), (s * .29, .98, -.55)], .016, ST, 10) for s in (-1, 1)]; m.tube('steel', [(-.29, .98, -.55), (.29, .98, -.55)], .02, ST, 10); m.box('enamel', .42, .05, .05, 0, .955, -.55, OR, .02); [m.tube('steel', [(x, .13, .45), (x, .13, -.4)], .008, ST, 6) for x in np.linspace(-.22, .22, 6)]; [m.tube('steel', [(-.29, y, -.42 - (y - .12) * .15), (.29, y, -.42 - (y - .12) * .15)], .009, ST, 6) for y in (.3, .5, .7)]; [m.lathe('metal', [(.05, 0), (.055, .01), (.055, .03), (.05, .04)], x, .055, z, BK, 16, rz=pi / 2) for x, z in ((-.24, -.36), (.28, -.36), (.0, .40))]; q = Mesh(); case(q, .5, .30, .62, '#5a6a7a', 0); m.put(q, 0, .15, 0); return m
@prop('air', 'metro')
def post():
    m = Mesh(); m.lathe('metal', [(0, 0), (.16, 0), (.16, .015), (.03, .035), (.028, .92), (.036, .93), (.036, 1.0), (0, 1.0)], 0, 0, 0, BK, 22); m.box('cloth', 1.4, .05, .003, .7, .93, 0, OR if 1 else RD, .001); return m
@prop('air', 'metro')
def vending():
    m = Mesh(); m.box('enamel', .95, 1.9, .8, 0, .04, .4, '#b3261e', .03); m.box('metal', .62, 1.2, .02, -.12, .56, .802, BK, .01); r = np.random.default_rng(2); pic(m, 'p2', .20, .30, .36, 1.5, .805)
    for j in range(5):
        for i in range(7): m.lathe('enamel', [(0, 0), (.028, 0), (.03, .01), (.03, .12), (.02, .14), (0, .14)], -.36 + i * .08, .62 + j * .23, .79, ['#e8b020', '#2f7f86', '#ecebe4', '#d8602a', '#4d8a3e'][(i * 3 + j) % 5], 10)
        m.box('steel', .60, .012, .10, -.12, .60 + j * .23, .77, ST, .002)
    m.box('glow', .56, .03, .02, -.12, 1.72, .80, '#fff2d8', .005); m.box('metal', .20, .30, .015, .36, .9, .804, BK, .006); m.box('metal', .5, .14, .02, -.12, .28, .803, BK, .01); return m
@prop('air')
def cafe():
    m = Mesh(); m.lathe('wood', [(0, .72), (.36, .72), (.37, .735), (.36, .75), (0, .75)], 0, 0, 0, WD, 32); m.lathe('steel', [(.24, 0), (.24, .015), (.03, .03), (.03, .72)], 0, 0, 0, ST, 20); [m.lathe('enamel', [(.025, 0), (.038, .07), (.036, .07), (.02, .01), (0, .01)], x, .75, z, WH, 16) for x, z in ((.12, .1), (-.14, -.06))]
    for a in (.4, 2.5, 4.4): q = Mesh(); f = lambda u, v: np.stack([(u - .5) * .42, .45 + .40 * np.clip((v - .5) * 2, 0, 1) ** 1.2 + .02 * (2 * u - 1) ** 2, .20 - .40 * np.clip(v * 2, 0, 1) - .08 * np.clip(v * 2 - 1, 0, 1)], -1); sm(q, 'enamel', f, 8, 14, OR, two=True); [q.tube('wood', [(sx * .12, .44, sz * .10), (sx * .20, 0, sz * .2)], .014, WD, 8) for sx in (-1, 1) for sz in (-1, 1)]; m.put(q, np.sin(a) * .72, 0, np.cos(a) * .72, a + pi)
    return m
@prop('air')
def cafebar():
    m = Mesh(); m.box('wood', 3.2, 1.05, .6, 0, 0, 0, '#a8764a', .02); [m.box('wood', .04, .9, .02, -1.5 + i * .15, .08, .305, '#8a5c36', .006) for i in range(21)]; m.box('enamel', 3.3, .05, .74, 0, 1.05, .02, '#2a2624', .012); m.box('steel', .7, .42, .45, -.9, 1.10, -.02, ST, .03); [m.lathe('steel', [(.03, 0), (.03, .06)], -1.1 + i * .2, 1.22, .24, ST, 12) for i in range(3)]; m.box('glass', 1.1, .38, .4, .6, 1.10, 0, WH, .01); [m.lathe('wood', [(0, 0), (.05, .01), (.055, .04), (.03, .06), (0, .06)], .2 + i * .16, 1.13, .02, '#d8a060', 12) for i in range(6)]; m.box('metal', 2.9, .54, .05, 0, 2.2, -.2, BK, .01); pic(m, 'chai', 1.9, .475, 0, 2.47, -.17, 'screen'); [rod(m, (x, 2.7, -.2), (x, 3.3, -.2), .01, IR) for x in (-1.2, 1.2)]; return m
@prop('air')
def towerdesk():
    m = Mesh(); m.box('enamel', 3.0, .72, .7, 0, 0, 0, '#d4d6d2', .02); m.box('wood', 3.06, .04, .9, 0, .72, .05, '#8a6a4a', .01); m.box('metal', 3.0, .36, .3, 0, .76, -.24, IR, .02)
    for i, r in enumerate(('radar', 'code', 'radar', 'map')): x = -1.12 + i * .75; m.box('metal', .62, .46, .05, x, .92, -.1, BK, .015); pic(m, r, .56 if r != 'map' else .58, .40, x, 1.15, -.072, 'screen')
    for i in range(4): m.box('metal', .5, .02, .16, -1.12 + i * .75, .76, .22, BK, .006); [m.box('glow', .02, .012, .02, -1.32 + i * .75 + j * .06, .765, .36, c, .002) for j, c in enumerate(('#ff5a36', '#58ff9a', '#ffb43c', '#58ff9a', '#58c8ff'))]
    m.tube('metal', [(1.3, .76, .1), (1.3, 1.0, .12), (1.22, 1.1, .22)], .008, BK, 8); m.lathe('metal', [(.016, 0), (.018, .05), (0, .06)], 1.22, 1.08, .22, BK, 12); return m
@prop('air')
def pillarA(): m = Mesh(); m.lathe('enamel', [(.34, 0), (.34, 5.9)], 0, 0, 0, WH, 36); m.lathe('steel', [(.36, 0), (.36, .3), (.345, .31)], 0, 0, 0, ST, 36); m.lathe('steel', [(.352, 2.9), (.352, 2.96)], 0, 0, 0, ST, 36); return m
@prop('air')
def airliner():
    """parked outside gate 3, nose towards +x; 30 m long"""
    m = Mesh(); L, R = 30., 1.85; yy = 3.6
    def rad(t): return R * np.where(t > .86, np.sqrt(np.clip(1 - ((t - .86) / .14) ** 2.2, 0, 1)), np.where(t < .30, .16 + .84 * np.sin(np.clip(t / .30, 0, 1) * pi / 2) ** .9, 1))
    def lift(t): return np.where(t < .30, 1.35 * (1 - t / .30) ** 1.6, 0) - np.where(t > .86, .45 * ((t - .86) / .14) ** 2, 0)
    f = lambda u, v: np.stack([-15 + v * L, yy + lift(v) + np.sin(u * 2 * pi) * rad(v), np.cos(u * 2 * pi) * rad(v)], -1); u, v = np.meshgrid(np.linspace(0, 1, 49), np.linspace(0, 1, 91)); s = np.sin(u * 2 * pi); C = np.zeros((49 * 91, 4)); C[:] = [238, 238, 234, 255]; ss_ = s.ravel(); vv = v.ravel(); C[(ss_ < -.42)] = [150, 156, 160, 255]; bel = (ss_ > -.42) & (ss_ < -.30); C[bel] = [224, 106, 36, 255]; tl = (vv < .22) & (ss_ > -.42); C[tl] = [31, 53, 88, 255]
    m.grid('enamel', f, 48, 90, uv=(8, 20), C=C, flip=True)
    for s in (-1, 1):
        for i in range(40): x = -9.4 + i * .50; m.box('metal', .20, .30, .02, x, yy + .30, s * (np.sqrt(R * R - .45 ** 2) + .0), '#10161c', .009) 
        for x in (-10.6, 11.3): m.box('metal', .9, 1.7, .02, x, yy - .85, s * 1.835, '#c8ccca', .01)
        w = lambda u, v, s=s: np.stack([2.8 - v * 5.6 - (3.4 * (1 - v * .75)) * u + (0 if 1 else 0), 2.65 + v * 1.1 + .16 * np.sin(np.clip(u, 0, 1) * pi) * (1 - v * .7), s * (1.5 + v * 13.0)], -1); sm(m, 'enamel', w, 8, 20, '#c8ccca', (3, 12), two=True); m.box('enamel', 1.2, 1.5, .10, -5.2, 3.7, s * 14.6, '#1f3558', .05, rx=s * .15)
        q = Mesh(); q.lathe('enamel', [(.62, 0), (.80, .12), (.86, .7), (.80, 1.7), (.55, 2.5)], 0, 0, 0, '#1f3558', 36, rz=pi / 2); q.lathe('steel', [(.60, 0), (.68, -.04), (.79, .06), (.80, .14)], 0, 0, 0, ST, 36, rz=pi / 2); q.lathe('metal', [(.62, .25), (0, .25)], 0, 0, 0, BK, 24, rz=pi / 2); [q.box('metal', .02, .60, .10, -.2, 0, 0, '#6a7074', .004, rx=a) for a in np.arange(14) * 2 * pi / 14]; q.lathe('steel', [(0, .05), (.10, .16), (.15, .25)], 0, 0, 0, ST, 16, rz=pi / 2); m.put(q, 3.0, 1.75, s * 5.4); m.box('enamel', 1.8, .7, .16, 1.0, 2.35, s * 5.4, '#c8ccca', .06)
        t = lambda u, v, s=s: np.stack([-12.2 - v * 1.9 - 2.0 * (1 - v * .6) * u, 4.9 + v * .5 + .08 * np.sin(u * pi), s * (.5 + v * 4.6)], -1); sm(m, 'enamel', t, 6, 10, '#c8ccca', (2, 4), two=True)
        [m.lathe('metal', [(.34, 0), (.50, .03), (.52, .10), (.50, .30), (.34, .33)], x, .52, s * 2.4 + (z - .16), BK, 24, rx=pi / 2) for x, z in ((-.9, -.2), (-.9, .24), (-2.0, -.2), (-2.0, .24))]; rod(m, (-1.4, .5, s * 2.4), (-1.0, 2.6, s * 1.6), .13, ST, 'steel')
    fin = lambda u, v: np.stack([-11.0 - v * 3.2 - 3.6 * (1 - v * .62) * u, 5.2 + v * 4.6, .13 * np.sin(np.clip(u, 0, 1) * pi) * np.where(1, 1, 1)], -1); sm(m, 'enamel', fin, 8, 12, '#1f3558', (3, 4)); fin2 = lambda u, v: fin(u, v) * [1, 1, -1]; sm(m, 'enamel', fin2, 8, 12, '#1f3558', (3, 4), flip=True); m.lathe('enamel', [(0, 0), (.95, 0)], -13.7, 7.6, .16, OR, 28, rx=pi / 2); m.lathe('enamel', [(.95, 0), (0, 0)], -13.7, 7.6, -.16, OR, 28, rx=pi / 2)
    [m.box('metal', w, .42, .04, 13.2 + dx, yy + .42, dz, '#10161c', .01, ry=r) for w, dx, dz, r in ((.5, .35, .62, .9), (.5, .35, -.62, -.9))]; m.box('metal', .04, .42, .9, 13.75, yy + .40, 0, '#10161c', .01, rz=.5); [m.lathe('metal', [(.24, 0), (.33, .03), (.33, .17), (.24, .2)], 11.2, .33, z - .1, BK, 20, rx=pi / 2) for z in (-.2, .2)]; rod(m, (11.2, .4, 0), (11.2, 2.4, 0), .09, ST, 'steel'); return m
@prop('air')
def bus():
    m = Mesh(); m.box('enamel', 8.0, 2.35, 2.4, 0, .38, 0, WH, .12); m.box('enamel', 8.04, .45, 2.44, 0, .5, 0, OR, .06); m.box('metal', 7.6, .95, 2.43, 0, 1.45, 0, '#141a20', .06); m.box('metal', .04, 1.2, 2.1, 4.0, 1.25, 0, '#141a20', .015); [m.lathe('metal', [(.26, 0), (.44, .02), (.46, .1), (.44, .26), (.26, .28)], x, .46, z, BK, 28, rx=pi / 2) for x in (-2.6, 2.7) for z in (-1.22, .95)]; [m.box('steel', .04, 1.9, .02, x, .55, 1.225, ST, .005) for x in (-.65, 0, .65)]; [m.box('glow', .03, .14, .3, 4.02, .75, z, '#fff2d0', .005) for z in (-.85, .85)]; return m
# ------------------------------------------------ palace
@prop('mahal')
def pillarM():
    m = Mesh(); m.box('cloth', .62, .16, .62, 0, 0, 0, '#d8a07c', .02); m.box('cloth', .54, .34, .54, 0, .16, 0, '#c98a68', .02); n = 16
    def f(u, v): a = u * 2 * pi; r = .205 * (1 - .10 * v) * (1 + .055 * np.abs(np.cos(a * n / 4))) + .05 * np.exp(-((v - .03) / .03) ** 2) + .03 * np.exp(-((v - .5) / .015) ** 2) + .06 * np.exp(-((v - .97) / .03) ** 2); return np.stack([np.cos(a) * r, .5 + v * 2.45, -np.sin(a) * r], -1)
    sm(m, 'cloth', f, 64, 40, '#e0ac88', (1.3, 2.4)); m.lathe('gold', [(.27, 0), (.275, .02), (.27, .04)], 0, 2.84, 0, GD, 28); m.box('cloth', .58, .14, .58, 0, 2.95, 0, '#d8a07c', .03); m.box('cloth', .72, .10, .72, 0, 3.09, 0, '#c98a68', .02)
    for a in range(4):
        q = Mesh(); t = np.linspace(0, 1, 9); q.tube('cloth', [(0, 2.92 + .22 * np.sin(k * pi / 2), .28 + .34 * (1 - np.cos(k * pi / 2))) for k in t], .055, '#d8a07c', 8); m.put(q, 0, 0, 0, a * pi / 2)
    return m
@prop('mahal')
def garland2():
    """marigold strings across 3 m, hung from the top"""
    m = Mesh(); r = np.random.default_rng(4); P = [(x, -.5 * (1 - (((x + 1.5) % 1.0) * 2 - 1) ** 2) - .02, 0) for x in np.linspace(-1.5, 1.5, 73)]
    for i in range(4): P += [(-1.5 + i, -y, 0) for y in np.linspace(.03, 1.15 if i in (0, 3) else .8, 26)]
    for i, p in enumerate(P): R_ = .034 + r.random() * .008; c = ['#f0a01c', '#e8761a', '#f4b83a'][int(r.random() * 3)]; sm(m, 'cloth', lambda u, v: np.stack([np.cos(u * 2 * pi) * np.sin(v * pi) * (1 + .12 * np.cos(u * 2 * pi * 4)), np.cos(v * pi) * .8, -np.sin(u * 2 * pi) * np.sin(v * pi) * (1 + .12 * np.cos(u * 2 * pi * 4))], -1) * R_ + np.array(p) + r.normal(0, .004, 3), 8, 4, c, (.2, .1))
    return m
@prop('mahal')
def mandap():
    """the wedding canopy, 3.4 m square"""
    m = Mesh(); a = 1.6; m.box('cloth', 3.7, .14, 3.7, 0, 0, 0, '#8c1f2a', .02); m.box('gold', 3.74, .03, 3.74, 0, .12, 0, GD, .01)
    for sx in (-1, 1):
        for sz in (-1, 1): m.lathe('gold', [(.13, 0), (.14, .06), (.08, .12), (.07, .3), (.10, .36), (.065, .42), (.06, 2.5), (.10, 2.56), (.11, 2.62)], sx * a, .14, sz * a, GD, 20); [m.lathe('cloth', [(.03, 0), (.085, .05), (.03, .10)], sx * a, .55 + k * .1, sz * a, ['#f0a01c', '#e8761a', '#f3ead2'][k % 3], 14) for k in range(20)]
    for k in range(4):
        q = Mesh(); f = lambda u, v: np.stack([(u - .5) * 3.3, 2.78 - .42 * v * (.35 + .65 * np.abs(np.cos(u * pi * 3))) + .02 * np.sin(u * 60), a + .06 + .05 * np.sin(u * 40) * v], -1); sm(q, 'cloth', f, 60, 8, '#c4312a' if k % 2 else '#e0a02c', (3.3, .5), two=True); q.tube('gold', [((t - .5) * 3.3, 2.78 - .42 * (.35 + .65 * np.abs(np.cos(t * pi * 3))), a + .07) for t in np.linspace(0, 1, 61)], .012, GD, 6); q.box('gold', 3.4, .08, .08, 0, 2.76, a, GD, .02); m.put(q, 0, 0, 0, k * pi / 2)
    top = lambda u, v: np.stack([(u - .5) * 3.2, 2.84 + .75 * (1 - np.maximum(np.abs(u - .5), np.abs(v - .5)) * 2) ** 1.4 + .015 * np.sin((np.abs(u - .5) + np.abs(v - .5)) * 60), (v - .5) * -3.2], -1); sm(m, 'cloth', top, 28, 28, '#a8202c', (3, 3), two=True); m.lathe('gold', [(.10, 0), (.13, .05), (.05, .12), (.09, .2), (.02, .32), (0, .44)], 0, 3.52, 0, GD, 20)
    m.box('cloth', .7, .22, .7, 0, .14, 0, '#c98a68', .02); m.box('metal', .52, .06, .52, 0, .34, 0, BK, .01); [m.box('wood', .36, .05, .06, 0, .38 + i * .04, 0, '#7a5a40', .01, ry=i * 1.1) for i in range(4)]; [pad(m, .62, .12, .62, x, .14, -.75, '#e0a02c') for x in (-.45, .45)]; return m
@prop('mahal')
def throne():
    m = Mesh(); pad(m, 1.5, .26, .72, 0, .34, .06, '#8c1f2a'); m.box('gold', 1.66, .10, .78, 0, .26, .04, GD, .03); [m.lathe('gold', [(.03, 0), (.05, .04), (.03, .14), (.055, .26)], sx * .74, 0, z, GD, 14) for sx in (-1, 1) for z in (-.25, .34)]
    bk = lambda u, v: np.stack([(u - .5) * 1.7, .5 + v * (.62 + .36 * np.sin(u * pi) ** 1.5), -.30 - .10 * v - .03 * np.sin(u * pi) * np.sin(v * pi)], -1); sm(m, 'cloth', lambda u, v: bk(u, v) + [0, 0, .035], 24, 12, '#a8202c', (1.6, .9)); sm(m, 'gold', bk, 24, 12, GD, (1.6, .9), flip=True); t = np.linspace(0, 1, 33); m.tube('gold', bk(t, 0 * t + 1) + [0, 0, .015], .035, GD, 10); [m.tube('gold', bk(0 * t + k, t) + [0, 0, .015], .03, GD, 10) for k in (0., 1.)]
    [m.tube('gold', [(s * .82, .52, -.30), (s * .84, .80, -.1), (s * .82, .82, .25), (s * .80, .70, .38), (s * .80, .36, .36)], .035, GD, 10) for s in (-1, 1)]; m.lathe('gold', [(.10, 0), (.12, .02), (.05, .06), (0, .16)], 0, 1.48, -.38, GD, 18); [m.lathe('gold', [(.016, 0), (.01, .008), (0, .01)], x, .72 + y * .2, -.29 - .02 * y, GD, 8, rx=pi / 2) for x in (-.5, -.25, 0, .25, .5) for y in (0, 1, 2)]; return m
@prop('mahal')
def feast():
    m = Mesh(); cl = lambda u, v: None; m.box('wood', 2.3, .05, .9, 0, .74, 0, WD, .01); P = 96
    def f(u, v): a = u * 2 * pi; k = 6.; s = lambda t: np.sign(t) * np.abs(t) ** (2 / k); fl = .035 * np.sin(u * P) * v; return np.stack([s(np.cos(a)) * (1.18 + fl + .05 * v), .795 - v * .78, -s(np.sin(a)) * (.48 + fl + .05 * v)], -1)
    sm(m, 'cloth', f, 192, 8, '#f0e6d2', (6, .8)); m.box('cloth', 2.36, .008, .96, 0, .793, 0, '#f0e6d2', .003); m.box('cloth', 2.0, .006, .32, 0, .800, 0, '#a8202c', .002)
    for i, x in enumerate((-.86, -.43, .0, .43, .86)): m.lathe('gold' if i % 2 else 'steel', [(.0, .01), (.12, .012), (.17, .05), (.165, .05), (.12, .02)], x, .80, 0, GD if i % 2 else ST, 26); m.lathe('cloth', [(.15, .03), (.10, .07), (.03, .10), (0, .10)], x, .80, 0, ['#d8a03a', '#c4562a', '#e8dcc0', '#6a8a3a', '#e0b030'][i], 16)
    for x in (-1.0, -.62, -.2, .22, .66, 1.0):
        for z in (-.34, .34): m.lathe('steel', [(0, 0), (.10, .002), (.115, .012), (.10, .008)], x, .80, z, ST, 20)
    return m
@prop('mahal')
def fountain():
    m = Mesh(); m.lathe('enamel', [(1.35, 0), (1.42, .06), (1.36, .12), (1.36, .44), (1.46, .50), (1.46, .56), (1.26, .56), (1.24, .40)], 0, 0, 0, '#efe6d6', 48); m.lathe('water', [(1.26, .47), (0, .47)], 0, 0, 0, '#2f6a70', 32); m.lathe('enamel', [(.22, .3), (.14, .5), (.11, .95), (.18, 1.02), (.55, 1.14), (.60, 1.18), (.52, 1.16), (.08, 1.10), (.06, 1.45), (.24, 1.54), (.22, 1.55), (.03, 1.52), (.02, 1.66), (0, 1.68)], 0, 0, 0, '#efe6d6', 40); r = np.random.default_rng(1)
    for i in range(90): a, q = r.random() * 6.28, 1.2 * r.random() ** .5; m.lathe('cloth', [(.03, 0), (.045, .008), (.01, .018)], np.cos(a) * q, .472, np.sin(a) * q, ['#f0a01c', '#e8761a', '#c4312a'][i % 3], 7)
    return m
@prop('mahal')
def diyas(): 
    m = Mesh(); [(m.lathe('cloth', [(.02, 0), (.05, .02), (.052, .03), (.03, .022), (0, .02)], x, 0, z, '#b8643a', 14), m.lathe('glow', [(.004, 0), (.011, .014), (.006, .034), (0, .05)], x + .03, .025, z, '#ffc060', 8)) for x, z in ((-.5, 0), (-.25, .06), (0, 0), (.25, .06), (.5, 0))]; return m
@prop('mahal')
def lampM():
    m = Mesh(); rod(m, (0, 0, 0), (0, -.9, 0), .008, GD, 'gold'); q = lambda u, v: np.stack([np.cos(u * 2 * pi) * (.17 * np.sin(v * pi * .92 + .12) ** .8), -.9 - v * .42, -np.sin(u * 2 * pi) * (.17 * np.sin(v * pi * .92 + .12) ** .8)], -1); sm(m, 'glow', q, 24, 10, '#ffb860', flip=True); [m.tube('gold', q(np.full(11, k), np.linspace(0, 1, 11)) * [1.03, 1, 1.03], .005, GD, 5) for k in np.arange(12) / 12]; [ring(m, .17 * np.sin(v * pi * .92 + .12) ** .8 * 1.03, .005, GD, 0, -.9 - v * .42, 0, 'y', 'gold', 25, 5) for v in (.2, .5, .8)]; m.lathe('gold', [(.07, 0), (.09, .03), (.02, .08)], 0, -.94, 0, GD, 18); m.lathe('gold', [(0, 0), (.02, .03), (.05, .06)], 0, -1.38, 0, GD, 14); return m
@prop('mahal')
def wedsign(): m = Mesh(); m.box('gold', 3.3, .92, .05, 0, -.46, 0, GD, .02); pic(m, 'wed', 3.2, .8, 0, 0, .03, back=.06); [rod(m, (x, .44, 0), (x, 1.5, 0), .01, GD, 'gold') for x in (-1.3, 1.3)]; return m
@prop('mahal')
def drape():
    m = Mesh(); f = lambda u, v: np.stack([(u - .5) * 1.1 * (1 - .45 * np.exp(-((v - .62) / .16) ** 2)), 3.4 * (1 - v), .06 + .05 * np.sin(u * 38 + v * 2)], -1); sm(m, 'cloth', f, 50, 24, '#a8202c', (1.6, 3.2), two=True); ring(m, .20, .022, GD, 0, 1.3, .06, 'y', 'gold', 25, 8); m.box('gold', 1.25, .05, .05, 0, 3.4, .05, GD, .02); return m
@prop('mahal')
def gifts():
    m = Mesh(); r = np.random.default_rng(9)
    for x, y, z, w, h, d, c, k in ((-.4, 0, 0, .55, .32, .45, '#1f6a6a', 0), (.3, 0, .05, .6, .4, .5, '#8c1f2a', .2), (-.1, .32, 0, .4, .22, .36, '#e0a02c', .4), (.35, .40, 0, .34, .2, .3, '#5a2a5a', -.3), (-.1, .54, 0, .24, .14, .22, '#c4562a', .7)): q = Mesh(); q.box('enamel', w, h, d, 0, 0, 0, c, .008); q.box('gold', w * 1.01, h * 1.01, .05, 0, 0, 0, GD, .002); q.box('gold', .05, h * 1.01, d * 1.01, 0, 0, 0, GD, .002); [q.lathe('gold', [(.012, 0), (.05, .03), (.04, .055), (.008, .03)], s * .035, h, 0, GD, 12, rz=-s * .8) for s in (-1, 1)]; m.put(q, x, y, z, k)
    return m
@prop('mahal')
def bomb():
    m = Mesh(); m.box('metal', .46, .20, .32, 0, 0, 0, '#2c3034', .02); m.box('metal', .30, .012, .16, 0, .20, .04, '#4a4f54', .004); m.box('metal', .18, .07, .02, 0, .16, -.10, BK, .004, rx=-.3); m.box('glow', .15, .045, .005, 0, .172, -.088, '#ff3020', .001, rx=-.3); [m.tube('cloth', [(-.15 + i * .1, .20, .10), (-.16 + i * .1, .27, .04), (-.13 + i * .09, .26, -.04), (-.12 + i * .08, .20, -.09)], .008, c, 8) for i, c in enumerate(('#d8302a', '#3f8ae0', '#e8c030', '#46a850'))]; [m.lathe('enamel', [(0, 0), (.035, 0), (.035, .26), (0, .26)], -.12 + i * .08, .07, .20, '#a83a2a', 14, rz=pi / 2) for i in (1, 2)]; return m
# ------------------------------------------------ metro
@prop('metro')
def gateT():
    """a row of three ticket gates"""
    m = Mesh()
    for i in range(4): x = (i - 1.5) * .95; m.box('steel', .26, .96, 1.5, x, .02, 0, '#b8bcbc', .05); m.box('metal', .27, .06, 1.52, x, 0, 0, BK, .02); m.box('enamel', .20, .015, 1.3, x, .98, 0, BK, .005); m.box('glow', .10, .01, .14, x, .992, .52, '#58c8ff', .002); m.lathe('glow', [(.05, 0), (0, .004)], x, .72, .752, '#58ff9a', 18, rx=pi / 2)
    for i in range(3):
        for s in (-1, 1): m.box('enamel', .30, .58, .02, (i - 1) * .95 + s * .20, .28, 0, '#e06a24', .008)
    return m
@prop('metro')
def ticketm():
    m = Mesh(); m.box('enamel', .85, 1.8, .55, 0, .0, .275, TE, .02); m.box('metal', .55, .4, .02, 0, 1.15, .552, BK, .01); pic(m, 'line', .50, .125, 0, 1.44, .565, 'screen'); pic(m, 'code', .24, .2, -.12, 1.27, .565, 'screen'); m.box('steel', .5, .2, .06, 0, .55, .56, ST, .02); m.box('metal', .4, .12, .02, 0, .59, .585, BK, .01); m.box('steel', .16, .22, .03, .16, .85, .555, ST, .01); pic(m, 'name', .8, .2, 0, 1.68, .556, 'screen'); return m
@prop('metro')
def pillarT(): m = Mesh(); m.box('enamel', .7, 5.0, .7, 0, 0, 0, '#e9e2cf', .06); m.box('steel', .74, .22, .74, 0, 0, 0, ST, .05); m.box('enamel', .72, .5, .72, 0, 2.3, 0, TE, .05); [pic(m, 'name', .66, .165, *q) for q in ((0, 2.55, .362, 'sign', 0), (.362, 2.55, 0, 'sign', pi / 2), (0, 2.55, -.362, 'sign', pi), (-.362, 2.55, 0, 'sign', -pi / 2))]; return m
@prop('metro')
def nameT(): m = Mesh(); m.box('steel', 2.1, .56, .05, 0, 0, .025, ST, .015); return pic(m, 'name', 2.0, .5, 0, .28, .052)
@prop('metro')
def lineT(): m = Mesh(); m.box('steel', 3.0, .78, .05, 0, 0, .025, ST, .015); return pic(m, 'line', 2.9, .725, 0, .39, .052)
@prop('metro')
def exitT(): m = Mesh(); [rod(m, (x, 0, 0), (x, -.5, 0), .012, IR) for x in (-.8, .8)]; m.box('metal', 2.0, .52, .12, 0, -1.0, 0, BK, .02); return pic(m, 'exit', 1.92, .48, 0, -.74, .062, 'screen', back=.124)
def poster(k):
    def f(): m = Mesh(); m.box('steel', 1.1, 1.6, .06, 0, 0, .03, ST, .015); return pic(m, f'p{k}', 1.0, 1.5, 0, .8, .064, 'screen')
    f.__name__ = f'post{k}'; return f
for k in range(4): prop('metro', 'air')(poster(k))
@prop('metro')
def bench(): m = Mesh(); [m.box('wood', 1.9, .035, .085, 0, .42, .06 + i * .10, WD, .012) for i in range(5)]; [m.box('steel', .06, .42, .44, x, 0, .26, ST, .02) for x in (-.75, .75)]; return m
@prop('metro')
def traincar():
    """inside: seats along both sides, poles and straps. Centre of a 6 m length; floor at 0, room 3.2 wide"""
    m = Mesh()
    for s in (-1, 1):
        for x0 in (-1.55, 1.55):
            f = lambda u, v, s=s, x0=x0: np.stack([x0 + (u - .5) * 1.7, .44 + .45 * np.clip(v * 2 - 1, 0, 1) - .02 * np.sin(np.clip(v * 2, 0, 1) * pi), s * (1.02 + .40 * np.clip(v * 2, 0, 1) + .06 * np.clip(v * 2 - 1, 0, 1))], -1); sm(m, 'enamel', f, 20, 14, TE if s > 0 else '#d88a2c', (1.7, 1), two=True); m.box('steel', 1.7, .40, .30, x0, .02, s * 1.32, ST, .02); [m.tube('steel', [(x0 + k, .45, s * 1.02), (x0 + k, 2.42, s * 1.02)], .016, ST, 10) for k in (-.88, .88)]
        m.tube('steel', [(-3, 1.95, s * .72), (3, 1.95, s * .72)], .016, ST, 10); [(m.box('cloth', .03, .14, .005, -2.7 + i * .45, 1.80, s * .72, BK, .001), ring(m, .05, .008, OR, -2.7 + i * .45, 1.75, s * .72, 'x', 'enamel', 19, 6)) for i in range(13)]
    m.tube('steel', [(0, 0, 0), (0, 2.42, 0)], .018, ST, 12); [m.box('glow', 5.6, .02, .14, 0, 2.40, s * .45, '#fff4e0', .006) for s in (-1, 1)]; return m
@prop('metro')
def pipes():
    m = Mesh(); [m.tube('metal', [(x, y, .12 + .02 * i) for x in np.linspace(-1.5, 1.5, 3)], r, c, 12) for i, (y, r, c) in enumerate(((2.5, .08, '#a83a2a'), (2.25, .05, '#6a7478'), (2.08, .04, '#c79a4c')))]; [m.box('metal', .04, .7, .14, x, 1.95, .07, IR, .006) for x in (-1.2, 0, 1.2)]; return m
@prop('metro')
def rails():
    m = Mesh(); [m.box('steel', 3.0, .10, .07, 0, .03, z, '#a8a8a4', .015) for z in (-.72, .72)]; [m.box('metal', .24, .05, 2.2, -1.25 + i * .625, 0, 0, '#5a5650', .012) for i in range(5)]; return m
@prop('metro', 'fort')
def desk():
    m = Mesh(); m.box('enamel', 2.2, .74, .8, 0, 0, 0, '#8a9290', .02); m.box('metal', 2.26, .04, .9, 0, .74, .0, '#2a2e30', .01); m.box('metal', 2.2, .30, .06, 0, .78, -.35, IR, .01)
    for i, r in enumerate(('dash', 'cctv', 'code')): x = -.7 + i * .7; w = .60 if r == 'dash' else .5; m.box('metal', w + .06, .44, .05, x, .92, -.26, BK, .012); pic(m, r, w, .38 if r != 'dash' else .30, x, 1.14, -.233, 'screen'); m.box('metal', .10, .16, .05, x, .78, -.28, BK)
    m.box('metal', .46, .02, .16, -.1, .78, .15, BK, .005); m.lathe('enamel', [(.035, 0), (.04, .09), (.036, .09), (.03, .01), (0, .01)], .75, .78, .15, WH, 16); [m.lathe('glow', [(.015, 0), (0, .008)], .4 + i * .06, .782, .28, c, 10) for i, c in enumerate(('#ff5a36', '#ffb43c', '#58ff9a'))]; return m
@prop('air', 'metro', 'fort')
def chairO():
    m = Mesh(); [m.box('metal', .30, .03, .05, np.sin(a) * .14, .05, np.cos(a) * .14, BK, .01, ry=a + pi / 2) for a in np.arange(5) * 2 * pi / 5]; [m.lathe('metal', [(0, 0), (.026, .0), (.03, .025), (0, .05)], np.sin(a) * .28, 0, np.cos(a) * .28, BK, 10) for a in np.arange(5) * 2 * pi / 5]; rod(m, (0, .06, 0), (0, .44, 0), .025, ST, 'steel'); pad(m, .50, .10, .48, 0, .43, .02, '#2a3540'); pad(m, .46, .60, .09, 0, .58, -.25, '#2a3540', rx=-.12); [m.tube('metal', [(s * .26, .47, 0), (s * .30, .66, -.02), (s * .30, .68, .16)], .016, BK, 8) for s in (-1, 1)]; return m
# ------------------------------------------------ fort
@prop('fort')
def rack():
    m = Mesh(); m.box('metal', .68, 2.05, .9, 0, 0, .45, BK, .012); pic(m, 'rack', .58, 1.90, 0, 1.03, .902, 'screen'); [m.box('steel', .03, 1.98, .02, s * .32, .04, .905, '#6a7074', .004) for s in (-1, 1)]; m.box('steel', .02, .2, .03, .29, 1.0, .92, ST, .004); return m
@prop('fort')
def bigscreen(): m = Mesh(); m.box('metal', 5.2, 2.7, .10, 0, 0, .05, BK, .02); return pic(m, 'big', 5.0, 2.5, 0, 1.35, .104, 'screen')
@prop('fort')
def cctvwall(): m = Mesh(); m.box('metal', 2.4, 2.4, .10, 0, 0, .05, BK, .02); [m.box('metal', .03, 2.3, .02, x, .05, .11, BK, .003) for x in (0,)]; return pic(m, 'cctv', 2.28, 2.28, 0, 1.2, .104, 'screen')
@prop('fort')
def maptable():
    m = Mesh(); m.box('metal', 3.0, .78, 1.5, 0, 0, 0, '#3a413c', .04); m.box('metal', 2.4, .5, 1.52, 0, .12, 0, '#2c322e', .02); m.box('steel', 3.1, .06, 1.6, 0, .78, 0, '#7a807c', .02); pic(m, 'big', 2.7, 1.3, 0, .845, 0, 'screen', rx=-pi / 2); m.box('glow', 3.0, .012, .012, 0, .70, .756, '#ff7a40', .003); m.box('glow', 3.0, .012, .012, 0, .70, -.756, '#ff7a40', .003); return m
@prop('fort')
def banner(): m = Mesh(); f = lambda u, v: np.stack([(u - .5) * 1.6, 2.5 * (1 - v), .04 + .02 * np.sin(u * 14 + v * 3)], -1); a, b, c, d = REG['scorp']; n = 13; u, v = np.meshgrid(np.linspace(0, 1, 17), np.linspace(0, 1, 13)); q = Mesh().grid('sign', f, 16, 12); V, N, U, C, F = q.p['sign'][0]; q.p['sign'][0] = (V, -N if N[:, 2].mean() < 0 else N, np.stack([(a + 2 + u.ravel() * (c - 4)) / 2048, (b + 2 + v.ravel() * (d - 4)) / 2048], 1), C, F[:, ::-1] if N[:, 2].mean() < 0 else F); m.put(q); m.tube('metal', [(-.86, 2.52, .05), (.86, 2.52, .05)], .02, IR, 10); return m
@prop('fort')
def barrel(): m = Mesh(); m.lathe('enamel', [(0, 0), (.285, 0), (.30, .015), (.29, .03), (.29, .29), (.305, .305), (.29, .32), (.29, .56), (.305, .575), (.29, .59), (.29, .85), (.30, .87), (.28, .88), (.27, .86), (0, .86)], 0, 0, 0, '#a83a24', 32); m.lathe('steel', [(.03, 0), (.03, .02), (0, .02)], .15, .86, 0, ST, 12); return m
@prop('fort')
def genset():
    m = Mesh(); m.box('enamel', 2.6, 1.35, 1.1, 0, .15, 0, YL, .04); m.box('metal', 2.7, .16, 1.2, 0, 0, 0, BK, .02); [m.box('metal', .9, .02, .01, .65, .4 + i * .06, .555, BK, .003) for i in range(14)]; m.box('metal', .6, .5, .02, -.75, .75, .555, IR, .01); [m.lathe('glow', [(.02, 0), (0, .01)], -.95 + i * .1, 1.1, .57, c, 10, rx=pi / 2) for i, c in enumerate(('#ff5a36', '#58ff9a', '#ffb43c'))]; m.tube('metal', [(.9, 1.5, 0), (.9, 2.1, 0), (.9, 2.4, -.3), (.9, 3.2, -.35)], .09, '#6a6460', 14); pic(m, 'danger', .3, .3, -.75, .45, .558); return m
@prop('fort')
def bars():
    """a cell front, 3 m wide, 2.6 high; stands in an arch"""
    m = Mesh(); [m.tube('steel', [(-1.45 + i * .145, .05, 0), (-1.45 + i * .145, 2.55, 0)], .012, '#6a7074', 8) for i in range(21)]; [m.box('metal', 3.0, .06, .05, 0, y, 0, IR, .01) for y in (.03, 1.2, 2.52)]; return m
@prop('fort')
def bunkF():
    m = Mesh(); [m.box('metal', .05, 1.6, .05, x, 0, z, OL, .01) for x in (-.95, .95) for z in (.05, .75)]
    for y in (.38, 1.18): m.box('metal', 1.95, .05, .75, 0, y, .4, OL, .01); pad(m, 1.86, .14, .70, 0, y + .04, .4, '#8a8468'); pad(m, .34, .10, .5, -.74, y + .17, .4, '#d8d2c0'); pad(m, 1.1, .08, .73, .36, y + .13, .4, '#4c5230', p=6.)
    return m
@prop('fort')
def gunrack():
    m = Mesh(); m.box('metal', 1.8, 1.9, .06, 0, .1, .03, '#3d463b', .01); m.box('metal', 1.8, .06, .26, 0, .5, .15, IR, .01); m.box('metal', 1.8, .05, .12, 0, 1.3, .1, IR, .01)
    for i in range(6): x = -.72 + i * .29; m.box('metal', .035, .42, .06, x, .56, .16, BK, .008); m.box('wood', .04, .30, .05, x, .88, .16, '#9a6a40', .01); rod(m, (x, 1.1, .16), (x, 1.62, .15), .010, BK); m.box('metal', .03, .2, .04, x, .74, .22, BK, .006, rx=-.3)
    return m
@prop('fort')
def heli():
    """nose towards +x"""
    m = Mesh(); c = '#4a5136'
    def f(u, v): a = u * 2 * pi; t = v; x = 3.1 - t * 5.2; r = np.where(t < .35, np.sin(np.clip(t / .35, 0.0, 1) * pi / 2) ** .62, np.where(t < .72, 1, 1 - .72 * np.clip((t - .72) / .28, 0, 1) ** 1.3)); k = 3.2; s = lambda q: np.sign(q) * np.abs(q) ** (2 / k); return np.stack([x, 1.65 + .35 * np.clip((t - .72) / .28, 0, 1) + s(np.sin(a)) * .95 * r, s(np.cos(a)) * .92 * r], -1)
    u, v = np.meshgrid(np.linspace(0, 1, 41), np.linspace(0, 1, 49)); C = np.zeros((41 * 49, 4)); C[:] = [74, 81, 54, 255]; sn = np.sin(u * 2 * pi).ravel(); vv = v.ravel(); C[(vv < .26) & (sn > -.05) & (vv > .02)] = [16, 24, 30, 255]; m.grid('enamel', f, 40, 48, uv=(5, 5), C=C, flip=False)
    for s in (-1, 1): m.box('metal', 1.5, 1.25, .03, .0, 1.05, s * .915, '#22282a', .02); m.box('enamel', 1.3, 1.25, .04, -1.35, 1.05, s * .94, c, .04); m.box('metal', .6, .4, .045, -1.3, 1.65, s * .945, '#10181e', .02); m.tube('metal', [(1.7, .10, s * 1.0), (1.4, .05, s * 1.05), (-1.8, .05, s * 1.05)], .05, IR, 10); [rod(m, (x, .06, s * 1.05), (x * .9, .85, s * .7), .035, IR) for x in (1.1, -1.2)]
    m.tube('enamel', [(-1.9, 2.0, 0), (-3.4, 2.15, 0), (-5.6, 2.45, 0)], .26, c, 18); m.box('enamel', .7, 1.4, .08, -5.7, 2.2, 0, c, .03, rz=.45); m.box('enamel', .5, .05, 1.5, -4.9, 2.4, 0, c, .02); m.lathe('metal', [(.05, 0), (.05, .12)], -5.75, 2.9, .06, IR, 12, rx=pi / 2); [m.box('metal', .10, 1.3, .02, -5.75, 2.25, .16, BK, .006, rz=a) for a in (.3, 1.87)]; m.box('enamel', 1.9, .45, .8, -.3, 2.5, 0, c, .12); m.lathe('steel', [(.07, 0), (.07, .5), (.18, .5), (.18, .62), (0, .66)], -.2, 2.9, 0, IR, 16); return m
@prop('fort')
def rotor(): m = Mesh(); [m.box('metal', 5.2, .025, .24, 2.7 * np.cos(a), 0, -2.7 * np.sin(a), '#22252a', .008, ry=a) for a in np.arange(4) * pi / 2]; return m
@prop('fort')
def padH(): m = Mesh(); return pic(m, 'pad', 5.0, 5.0, 0, .012, 0, rx=-pi / 2)
@prop('fort')
def beacon(): m = Mesh(); m.box('metal', .2, .04, .2, 0, -.04, 0, IR, .01); m.lathe('glow2', [(0, -.2), (.06, -.19), (.075, -.04), (0, -.04)], 0, 0, 0, '#ff3a20', 18); return m
S['metro']['beacon'] = S['air']['beacon'] = S['mahal']['beacon'] = beacon
@prop('air', 'fort')
def lampA(): m = Mesh(); rod(m, (0, 0, 0), (0, -.55, 0), .006, BK); m.lathe('metal', [(.20, 0), (.19, .06), (.10, .16), (.03, .20), (.02, .24)], 0, -.80, 0, '#2a2624', 28); m.lathe('gold', [(.185, .004), (.18, .06), (.09, .155)], 0, -.80, 0, GD, 28); m.lathe('glow', [(0, 0), (.05, .02), (.06, .06), (.03, .10), (0, .11)], 0, -.78, 0, '#ffdca0', 16); return m
S['metro']['checkinM'] = checkin; S['metro']['barrelM'] = barrel
@prop('fort')
def feastF(): m = Mesh(); m.box('wood', 2.4, .05, .85, 0, .72, 0, WD, .01); [m.box('metal', .06, .72, .7, x, 0, 0, IR, .01) for x in (-1, 1)]; [(m.box('wood', 2.2, .04, .28, 0, .42, z, WD, .01), [m.box('metal', .05, .42, .24, x, 0, z, IR, .01) for x in (-.9, .9)]) for z in (-.72, .72)]; [m.lathe('steel', [(0, 0), (.10, .002), (.115, .02), (.10, .012)], x, .77, z, ST, 20) for x, z in ((-.7, .2), (.1, -.2), (.7, .16))]; return m
# ------------------------------------------------ borrowed from the hotel, cleaned up by the new materials
BOR = dict(air=['desk2', 'filing'], mahal=['swing', 'rug', 'dhol', 'bridebed', 'bigmirror', 'chest', 'plant', 'chandelier', 'candelabra', 'dresser', 'worktop', 'stove', 'shelf', 'crate', 'hanglamp', 'suitcase'], metro=['shelf', 'tyres', 'worktop'], fort=['shelf', 'worktop', 'table', 'chair', 'rug', 'desk2', 'chest', 'filing', 'stove'])
def chunks(n, m, **k): return [dict(n=n, m=q, **k, **dict(zip('VNUCF', m.get(q)))) for q in m.p]
if __name__ == '__main__':
    out = sys.argv[1]; from rd import read; import glob; by = {}
    for p in sorted(glob.glob(out + '/../../hotel-savera/models/props*.bin')):
        q = {}
        for c in read(p)[1]: q.setdefault(c['n'], []).append(c)
        for n, L in q.items(): by.setdefault(n, L)
    for s, D in S.items():
        if sys.argv[2:] and s not in sys.argv[2:]: continue
        from plan import P; D = {**D, **{p[0]: ALL[p[0]] for p in P[s]['props'] if p[0] in ALL}}; L = []
        for n, f in D.items(): L += chunks(n, f())
        for n in BOR[s]:
            if n not in by: print('no', n); continue
            for c in by[n]: C = c['C'].astype(float).copy(); C[:, :3] = 255 * (C[:, :3] / 255) ** .72; L.append(dict(n=n, m=c['m'] if c['m'] != 'art' else 'enamel', V=c['V'], N=c['N'], U=c['U'], C=C, F=c['F']))
        write(f'{out}/props-{s}.bin', L)
