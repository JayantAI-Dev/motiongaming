"""Everything that stands in the hotel. Each function returns a Mesh with its foot at y = 0 and its back towards -z (against a wall), facing +z.
  python props.py out_dir     writes props.bin; dust sheets are draped by Blender's cloth simulation (pip install bpy)"""
import sys, numpy as np
from mesh import Mesh, write, rng
pi = np.pi; W = 'wood'; B = '#c9a24a'; IR = '#3c3a38'; DK = '#6a4a38'; RD = '#a8242c'; GR = '#2d5a44'; WH = '#e8e4d8'; ST = '#8d9296'
def leg(m, x, z, h, r=.03, y=0, c='#ffffff', mat=W): m.lathe(mat, [(r * .6, 0), (r * .8, .02), (r * .55, .06), (r, h * .35), (r * .7, h * .7), (r * 1.15, h * .82), (r * 1.15, h)], x, y, z, c, 10)
def panels(m, w, h, x, y, z, n=1, k=1, c='#ffffff', d=.012, mat=W):
    """raised panels on a front"""
    for i in range(n):
        for j in range(k):
            pw, ph = w / n, h / k; X, Y = x - w / 2 + (i + .5) * pw, y + j * ph; a = .05
            m.box(mat, pw - 2 * a, ph - 2 * a, d, X, Y + a, z, c, .006); 
            for s in (-1, 1): m.box(mat, .018, ph - 2 * a + .05, d * 1.8, X + s * (pw / 2 - a + .012), Y + a - .025, z, c, .006); m.box(mat, pw - 2 * a + .05, .018, d * 1.8, X, Y + ph / 2 + s * (ph / 2 - a + .012) - .009, z, c, .006)
def soft(m, w, h, d, x, y, z, c, r=.05, lump=.012, mat='cloth'):
    """a cushion: a box whose faces bulge"""
    ph = rng.random(3) * 6
    def f(u, v):
        a = (u - .5) * 2 * pi; b = (v - .5) * pi; e = .35; g = lambda t, p: np.sign(t) * np.abs(t) ** p; X = g(np.cos(b), e) * g(np.cos(a), e); Z = g(np.cos(b), e) * g(np.sin(a), e); Y = g(np.sin(b), e * 1.3); q = lump * (np.sin(X * 5 + ph[0]) * np.sin(Z * 4 + ph[1]) + .5 * np.sin(X * 11 + Z * 9 + ph[2])); return np.stack([X * w / 2, h / 2 + Y * h / 2 + q * (Y > 0), Z * d / 2], -1)
    b = Mesh().grid(mat, f, 28, 14, c, (w * 2, h * 2), flip=True); return m.put(b, x, y, z)
P = {}
def prop(f): P[f.__name__] = f; return f
@prop
def bed():
    m = Mesh(); w, l = 1.5, 2.05
    for s in (-1, 1): m.box(W, .09, .34, l, s * (w / 2 + .02), .18, l / 2); leg(m, s * w / 2, .06, 1.35, .045); leg(m, s * w / 2, l, .75, .045); m.lathe('metal', [(0, 0), (.045, .02), (.05, .05), (.03, .09), (0, .1)], s * w / 2, 1.35, .06, B, 12); m.lathe('metal', [(0, 0), (.045, .02), (.05, .05), (.03, .09), (0, .1)], s * w / 2, .75, l, B, 12)
    m.box(W, w, .75, .05, 0, .45, .05); panels(m, w, .7, 0, .47, .08, 3); m.box(W, w, .4, .05, 0, .2, l); panels(m, w, .36, 0, .22, l + .03, 3)
    def arch(u, v): x = (u - .5) * w; return np.stack([x, 1.2 + v * (.06 + .22 * np.cos(x / w * pi)), 0 * x + .076], -1)
    m.grid(W, arch, 24, 2, uv=(w, .2)); m.grid(W, lambda u, v: arch(u, v) - [0, 0, .05], 24, 2, uv=(w, .2), flip=True)
    soft(m, w - .04, .24, l - .1, 0, .38, l / 2, '#cfc8b8', lump=.01)
    for s in (-1, 1): soft(m, .6, .17, .42, s * .35, .6, .36, WH, lump=.02)
    # a blanket someone has just got out of
    def bl(u, v): x = (u - .5) * (w + .5); z = .75 + v * (l - .8); e = np.clip(np.abs(x) - w / 2 + .03, 0, .4); y = .66 - e * 1.35 + .022 * np.sin(x * 7 + z * 5) + .016 * np.sin(x * 15 - z * 9) + .11 * np.exp(-((v - .02) / .07) ** 2) * (1 + .4 * np.sin(x * 9)); return np.stack([np.sign(x) * np.minimum(np.abs(x), w / 2 + .03 + e * .22), y, z + .1 * np.sin(x * 3) * (1 - v)], -1)
    m.grid('cloth', bl, 40, 30, '#7d2a30', (2, 1.6), two=True, flip=True); return m
@prop
def nightstand():
    m = Mesh(); m.box(W, .46, .03, .4, 0, .55, .2); m.box(W, .42, .45, .36, 0, .1, .19); panels(m, .4, .2, 0, .12, .375); panels(m, .4, .18, 0, .34, .375)
    for y in (.22, .43): m.lathe('metal', [(0, 0), (.016, .006), (.012, .025), (0, .028)], 0, y, .385, B, 10, rx=pi / 2)
    for x in (-.18, .18):
        for z in (.05, .33): leg(m, x, z, .1, .025)
    return m
def shade(m, y, r0, r1, h, c='#c9a878'): m.lathe('cloth', [(r0, 0), (r1, h)], 0, y, 0, c, 24); m.lathe('cloth', [(r1 - .004, h), (r0 - .004, 0)], 0, y, 0, c, 24)
@prop
def lamp(): m = Mesh(); m.lathe('metal', [(0, 0), (.09, 0), (.09, .015), (.03, .04), (.018, .1), (.045, .17), (.05, .21), (.02, .27), (.012, .34)], c=B, n=18); shade(m, .3, .15, .09, .2); return m
@prop
def wardrobe():
    m = Mesh(); m.box(W, 1.3, 2.0, .55, 0, .1, .29); m.box(W, 1.4, .1, .62, 0, 2.08, .31, r=.03); m.box(W, 1.36, .12, .6, 0, 0, .3, r=.02)
    for s in (-1, 1): panels(m, .62, 1.85, s * .32, .16, .57, 1, 2); m.lathe('metal', [(0, 0), (.02, .008), (.014, .03), (0, .034)], s * .05, 1.05, .59, B, 10, rx=pi / 2)
    m.box(W, .012, 1.88, .01, 0, .15, .568, '#201510'); return m
@prop
def chair():
    m = Mesh(); 
    for x in (-.2, .2): leg(m, x, .42, .45, .026); m.box(W, .035, 1.02, .035, x, 0, .02, rx=-.06)
    m.box(W, .46, .045, .46, 0, .43, .24); soft(m, .42, .07, .42, 0, .46, .24, RD, lump=.004)
    for y in (.62, .76, .93): m.box(W, .4, .05 if y < .9 else .09, .02, 0, y, .02 - y * .055)
    for y in (.16, .22): m.box(W, .02, .02, .4, -.2, y, .22); m.box(W, .02, .02, .4, .2, y, .22)
    return m
@prop
def fallen(): return chair().turn(-pi / 2 + .03, 'x').move(0, .24, -.3)
@prop
def dtable():
    """dining table laid for six, cloth to the knees"""
    m = Mesh(); 
    for x in (-.8, .8):
        for z in (-.4, .4): leg(m, x, z, .73, .04)
    def cl(u, v):
        x, z = (u - .5) * 2.5, (v - .5) * 1.7; ex = np.clip(np.abs(x) - .95, 0, 1); ez = np.clip(np.abs(z) - .55, 0, 1); f = np.maximum(ex, ez); w = .028 * np.sin((x + z * 1.3) * 16) * np.clip(f * 6, 0, 1); return np.stack([np.sign(x) * (np.minimum(np.abs(x), .95) + ex * .1 + w * (ex > 0)), .765 - np.maximum(ex, ez) * 1.0, np.sign(z) * (np.minimum(np.abs(z), .55) + ez * .1 + w * (ez > 0))], -1)
    m.grid('cloth', cl, 64, 44, '#d8d0bf', (2.5, 1.7), two=True, flip=True)
    for x in (-.6, 0, .6):
        for z in (-.36, .36): m.lathe('enamel', [(0, 0), (.07, 0), (.125, .02), (.12, .018), (.07, .004), (0, .004)], x, .768, z, WH, 24); m.box('metal', .016, .004, .18, x + .17, .768, z, ST, .002); m.box('metal', .02, .004, .17, x - .17, .768, z, ST, .002)
    return m
@prop
def candelabra():
    m = Mesh(); m.lathe('metal', [(0, 0), (.075, 0), (.075, .012), (.02, .04), (.014, .16), (.028, .2), (.012, .24), (.012, .3)], c=B, n=16)
    for a in (-1, 0, 1):
        x = a * .13; 
        if a: m.tube('metal', [(0, .2, 0), (x * .5, .17, 0), (x * .9, .2, 0), (x, .27, 0)], .007, B)
        y = .3 if a == 0 else .27; m.lathe('metal', [(.008, 0), (.024, .008), (.026, .014), (.012, .012), (.012, .03)], x, y, 0, B, 12); m.lathe('cloth', [(.011, .02), (.011, .12), (.008, .126), (0, .124)], x, y, 0, '#efe3c0', 10); m.tube('metal', [(x, y + .122, 0), (x + .002, y + .136, 0)], .0015, '#181412', 5)
    return m
@prop
def desk():
    """hotel reception"""
    m = Mesh(); m.box(W, 3.4, 1.02, .62, 0, 0, .35); m.box(W, 3.6, .06, .85, 0, 1.05, .36, r=.02); m.box(W, 3.5, .14, .7, 0, 0, .35, r=.02); m.box(W, 3.5, .06, .7, 0, .97, .36, r=.02); panels(m, 3.36, .82, 0, .14, .665, 6)
    for i in range(7): m.box(W, .07, .84, .05, -1.68 + i * .56, .14, .67, r=.015)
    return m
@prop
def keyrack():
    m = Mesh(); m.box(W, 1.9, 1.15, .05, 0, 1.25, .03); m.box(W, 2.0, .07, .16, 0, 2.38, .08, r=.02); m.box(W, 2.0, .05, .14, 0, 1.22, .07, r=.015)
    for i in range(8): m.box(W, .018, 1.1, .11, -.94 + i * .2685, 1.26, .08, r=.004)
    for j in range(5): m.box(W, 1.88, .016, .11, 0, 1.45 + j * .2, .08, r=.004)
    for i in range(7):
        for j in range(5):
            if rng.random() < .55: x, y = -.806 + i * .2685, 1.4 + j * .2; m.lathe('metal', [(.0, 0), (.01, 0), (.01, .02), (0, .02)], x, y, .06, B, 6, rx=pi / 2); m.box('metal', .012, .06, .004, x, y - .06, .075, ST, .002); m.lathe('metal', [(0, 0), (.022, 0), (.022, .004), (0, .004)], x + .01, y - .085, .075, B, 12, rx=pi / 2)
    return m
@prop
def clock():
    m = Mesh(); m.box(W, .56, .5, .34, 0, 0, .18, r=.012); m.box(W, .62, .08, .38, 0, 0, .19, r=.02); panels(m, .5, .36, 0, .1, .355); m.box(W, .4, 1.05, .26, 0, .5, .16); m.box(W, .56, .5, .34, 0, 1.52, .18); m.box(W, .64, .07, .4, 0, 1.5, .19, r=.02); m.box(W, .66, .09, .42, 0, 2.0, .19, r=.03)
    for s in (-1, 1): m.lathe(W, [(.035, 0), (.05, .03), (.02, .06), (.02, .1), (.04, .14), (0, .2)], s * .26, 2.09, .3, n=12); m.lathe(W, [(.02, 0), (.02, .45)], s * .25, 1.55, .345, n=10)
    m.lathe('enamel', [(.17, 0), (0, .004)], 0, 1.78, .352, WH, 32, rx=pi / 2); m.lathe('metal', [(.165, 0), (.19, .01), (.17, .022), (.165, .015)], 0, 1.78, .35, B, 32, rx=pi / 2)
    for h in range(12): a = h * pi / 6; m.box('metal', .008, .03, .003, np.sin(a) * .135, 1.765 + np.cos(a) * .135, .36, '#14100c', .001, rz=-a)
    m.box('metal', .012, .1, .003, .035, 1.775, .363, '#14100c', .001, rz=-1.0); m.box('metal', .008, .14, .003, 0, 1.78, .366, '#14100c', .001)
    m.box('metal', .26, .8, .01, 0, .64, .29, '#120d0a'); m.lathe('metal', [(0, 0), (.07, .006), (0, .012)], 0, .8, .3, B, 24, rx=pi / 2); m.box('metal', .012, .55, .006, 0, .84, .3, B, .002)
    for s in (-1, 1): m.box(W, .06, .9, .02, s * .16, .58, .295); 
    return m
@prop
def piano():
    m = Mesh(); c = '#4a3430'; m.box(W, 1.5, 1.25, .34, 0, 0, .19, c); m.box(W, 1.56, .04, .42, 0, 1.25, .2, c, .012); m.box(W, 1.5, .14, .32, 0, .6, .5, c); m.box(W, 1.5, .03, .06, 0, .74, .63, c); 
    for s in (-1, 1): m.box(W, .06, .3, .34, s * .72, .6, .5, c, .02); leg(m, s * .68, .6, .6, .05, c=c); m.tube('metal', [(s * .45, .95, .37), (s * .45, .97, .45), (s * .45, 1.02, .46)], .008, B)
    for i in range(36): m.box('enamel', .0355, .02, .15, -.66 + i * .0377, .74, .52, '#e6dcc0', .003)
    for i in range(36):
        if i % 7 not in (2, 6): m.box('enamel', .018, .02, .09, -.641 + i * .0377, .757, .49, '#0c0a0a', .003)
    panels(m, 1.4, .36, 0, .82, .365, 3, c=c); m.box(W, .5, .02, .03, 0, .95, .39, c); return m
@prop
def stool(): m = Mesh(); soft(m, .4, .09, .4, 0, .46, 0, RD, lump=.003); m.lathe('metal', [(.02, .1), (.02, .46)], c=IR, n=10); [m.tube('metal', [(0, .14, 0), (np.cos(a) * .16, .08, np.sin(a) * .16), (np.cos(a) * .22, 0, np.sin(a) * .22)], .014, IR) for a in (0, pi / 2, pi, 3 * pi / 2)]; return m
@prop
def gramophone():
    m = Mesh(); m.box(W, .42, .2, .42, 0, 0, 0, r=.012); m.box(W, .46, .025, .46, 0, 0, 0, r=.01); m.box(W, .46, .025, .46, 0, .2, 0, r=.01); m.lathe('enamel', [(0, .01), (.15, .012), (.15, .02), (0, .02)], 0, .222, 0, '#100e0e', 32); m.lathe('metal', [(0, 0), (.012, 0), (.012, .02), (0, .024)], 0, .24, 0, B, 8)
    pts = np.array([(.0, .3, -.24), (0, .5, -.26), (.0, .62, -.18), (.0, .7, -.02)]); m.tube('metal', pts, .016, B)
    prof = [(.018, 0), (.026, .1), (.045, .2), (.085, .3), (.16, .38), (.26, .42), (.275, .425)]; h = Mesh().lathe('metal', prof, c='#b88a3a', n=28).lathe('metal', prof[::-1], c='#5c1c1c', n=28); h.turn(.95, 'x').move(0, .66, -.08); m.put(h); m.tube('metal', [(.23, .12, 0), (.3, .12, 0), (.3, .04, 0), (.34, .04, 0)], .007, IR); return m
@prop
def trolley():
    m = Mesh()
    for x in (-.4, .4):
        for z in (-.25, .25): m.lathe('metal', [(.012, .08), (.012, .86)], x, 0, z, B, 8); m.lathe('metal', [(0, 0), (.04, 0), (.04, .025), (0, .025)], x, .042, z - .012, IR, 14, rx=pi / 2)
    for y in (.3, .82):
        m.box(W, .84, .02, .54, 0, y, 0)
        for s in (-1, 1): m.tube('metal', [(-.4, y + .06, s * .26), (.4, y + .06, s * .26)], .006, B); m.tube('metal', [(s * .41, y + .06, -.26), (s * .41, y + .06, .26)], .006, B)
    m.lathe('metal', [(.17, 0), (.17, .01), (.15, .07), (.1, .13), (.03, .16), (.012, .165), (.02, .19), (0, .2)], -.12, .84, 0, ST, 28); m.lathe('metal', [(.2, 0), (.21, .006), (0, .007)], -.12, .835, 0, ST, 28); m.lathe('enamel', [(.03, 0), (.045, .03), (.05, .08), (.045, .08), (.03, .02)], .22, .84, .08, WH, 16); return m
@prop
def suitcase():
    m = Mesh(); m.box('cloth', .7, .22, .45, 0, 0, 0, '#5a3a22', .03); m.box('cloth', .6, .16, .4, .04, .225, .01, '#3a2c24', .03, ry=.2)
    for x in (-.2, .2): m.box('cloth', .035, .226, .456, x, -.001, 0, '#2c1a10', .01); m.box('metal', .04, .03, .01, x, .1, .23, B, .003)
    return m
@prop
def phone():
    m = Mesh(); c = '#141212'
    m.grid('enamel', lambda u, v: np.stack([(u - .5) * (.2 - .07 * v), v * .095, .085 - .10 * v ** .8 + .0 * u], -1), 12, 8, c); m.box('enamel', .2, .02, .2, 0, 0, 0, c, .01); m.box('enamel', .15, .1, .12, 0, .0, -.03, c, .02); m.lathe('metal', [(.052, 0), (.05, .012), (0, .012)], 0, .055, .055, ST, 24, rx=.8); m.lathe('enamel', [(.03, .017), (0, .018)], 0, .055, .055, WH, 20, rx=.8)
    for i in range(10): a = i * .52 + .4; m.lathe('enamel', [(.007, .0145), (0, .015)], np.cos(a) * .039, .057 + np.sin(a) * .027, .056 - np.sin(a) * .027, '#0a0a0a', 8, rx=.8)
    m.tube('enamel', [(-.12, .14, -.03), (-.08, .155, -.03), (0, .16, -.03), (.08, .155, -.03), (.12, .14, -.03)], .014, c, 10)
    for s in (-1, 1): m.lathe('enamel', [(.0, 0), (.034, .002), (.03, .03), (.012, .045)], s * .12, .1, -.03, c, 16); m.box('enamel', .015, .04, .03, s * .05, .1, -.03, c)
    return m
@prop
def bell(): m = Mesh(); m.lathe('metal', [(0, 0), (.05, 0), (.052, .01), (.046, .014)], c=IR, n=20); m.lathe('metal', [(.045, .015), (.044, .03), (.03, .048), (.01, .055), (.006, .07), (0, .072)], c=B, n=24); return m
@prop
def frame():
    """picture frame; the painting goes on the art sheet"""
    return pframe(.6, .75, B)
def pframe(w, h, c, art=(0, 0, 1, 1), mat='art'):
    m = Mesh(); t = .07
    for a, b in ((.0, .035), (.028, .05), (.055, .03)):
        for s in (-1, 1): m.box('metal', w + 2 * (t - a), .03, b, 0, h / 2 + s * (h / 2 + t - a - .015) - .015, b / 2, c, .01); m.box('metal', .03, h + 2 * (t - a), b, s * (w / 2 + t - a - .015), -t + a, b / 2, c, .01)
    u0, v0, u1, v1 = art; m.quad(mat, (-w / 2, 0, .015), (w / 2, 0, .015), (w / 2, h, .015), (-w / 2, h, .015), [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]); return m
for i in range(8): P[f'pic{i}'] = (lambda i: lambda: pframe(.62, .78, B if i % 2 else '#7a5a30', ((i % 4) / 4 + .002, (i // 4) / 2 * .9375 + .002, (i % 4 + 1) / 4 - .002, (i // 4 + 1) / 2 * .9375 - .002)))(i)
@prop
def dresser():
    m = Mesh(); m.box(W, 1.2, .75, .45, 0, 0, .24); m.box(W, 1.26, .04, .5, 0, .75, .25); panels(m, 1.16, .62, 0, .08, .47, 3, 2)
    for x in (-.4, 0, .4):
        for y in (.24, .55): m.lathe('metal', [(0, 0), (.014, .006), (0, .022)], x, y, .49, B, 8, rx=pi / 2)
    f = pframe(.7, .95, '#8a6a34', mat='glass'); m.put(f, 0, .88, .05); return m
@prop
def curtain():
    """a pair of heavy curtains for a 1.3 m window, 2.5 m high"""
    m = Mesh(); H = 2.55
    for s in (-1, 1):
        ph = rng.random() * 6
        def f(u, v): sp = .34 + .1 * v ** 2; x = s * (.86 - u * sp * 1.0); a = u * 11 * pi + ph; return np.stack([x, H * (1 - v), .1 + .045 * np.sin(a) * (.5 + .5 * v) + .015 * np.sin(a * 2.3 + v * 4)], -1)
        m.grid('cloth', f, 70, 14, '#6b1c26', (1.4, 2.5), two=True, flip=s > 0)
    m.tube('metal', [(-1.0, H + .02, .1), (1.0, H + .02, .1)], .016, B, 10)
    for s in (-1, 1): m.lathe('metal', [(0, 0), (.03, .01), (.035, .035), (.02, .06), (0, .07)], s * 1.0, H + .02, .1, B, 12, rz=-s * pi / 2)
    return m
@prop
def chandelier():
    """hangs from its top: y = 0 is the ceiling"""
    m = Mesh(); m.lathe('metal', [(0, -.02), (.09, -.02), (.09, 0)], c=B, n=20); m.tube('metal', [(0, 0, 0), (0, -.9, 0)], .01, B); m.lathe('metal', [(0, -1.62), (.05, -1.58), (.09, -1.5), (.04, -1.4), (.03, -1.25), (.08, -1.15), (.05, -1.02), (.012, -.9)], c=B, n=20)
    for k, (n, R, y) in enumerate(((10, .72, -1.38), (6, .42, -1.08))):
        for i in range(n):
            a = 2 * pi * i / n + k * .3; c, s = np.cos(a), np.sin(a); m.tube('metal', [(c * r, y + dy, s * r) for r, dy in ((.05, 0), (R * .35, -.12), (R * .75, -.12), (R, .02))], .009, B, 7); m.lathe('metal', [(.01, 0), (.045, .012), (.05, .022), (.014, .02), (.014, .04)], c * R, y + .02, s * R, B, 12); m.lathe('cloth', [(.012, .03), (.012, .12), (0, .125)], c * R, y + .02, s * R, '#efe3c0', 8)
            for j in range(3): m.lathe('glass', [(0, 0), (.011, .018), (.006, .04), (0, .045)], c * (R * (1 - j * .28)), y - .09 - .06 * (j > 0), s * (R * (1 - j * .28)), '#dfe8ea', 6)
    for i in range(24): a = 2 * pi * i / 24; m.lathe('glass', [(0, 0), (.011, .018), (.006, .04), (0, .045)], np.cos(a) * .1, -1.62, np.sin(a) * .1, '#dfe8ea', 6)
    return m
@prop
def sconce():
    m = Mesh(); m.lathe('metal', [(0, 0), (.05, 0), (.045, .015), (0, .02)], 0, 0, 0, B, 20, rx=pi / 2); m.tube('metal', [(0, 0, .015), (0, -.05, .07), (0, -.03, .12), (0, .02, .13)], .008, B); m.lathe('metal', [(.01, 0), (.035, .01), (.012, .02)], 0, .02, .13, B, 14); m.lathe('glow', [(.035, .0), (.06, .05), (.055, .1), (.035, .14)], 0, .035, .13, '#ffd9a0', 18); return m
@prop
def bulb():
    """caged emergency bulb; y = 0 is the ceiling"""
    m = Mesh(); m.lathe('metal', [(0, -.03), (.07, -.03), (.07, 0)], c=IR, n=18); m.lathe('glow', [(0, -.15), (.03, -.135), (.035, -.1), (.02, -.05), (.018, -.03)], c='#ffb070', n=14)
    for i in range(6): a = i * pi / 3; m.tube('metal', [(np.cos(a) * r, y, np.sin(a) * r) for r, y in ((.055, -.03), (.06, -.1), (.045, -.16), (0, -.18))], .003, IR, 5)
    return m
@prop
def exitsign(): m = Mesh(); m.box('metal', .42, .2, .07, 0, 0, .035, IR); m.quad('art', (-.18, .02, .072), (.18, .02, .072), (.18, .18, .072), (-.18, .18, .072), [[0, .999], [.125, .999], [.125, .94], [0, .94]]); return m
@prop
def boiler():
    m = Mesh(); c = '#4c5a50'; m.lathe('metal', [(0, .3), (.55, .3), (.6, .34), (.6, 2.0), (.5, 2.2), (.15, 2.3), (.15, 2.5)], 0, 0, .7, c, 36)
    for y in (.5, 1.15, 1.85): m.lathe('metal', [(.6, 0), (.625, .01), (.625, .05), (.6, .06)], 0, y, .7, IR, 36)
    for i in range(18):
        a = 2 * pi * i / 18
        for y in (.525, 1.175, 1.875): m.lathe('metal', [(.012, 0), (.012, .01), (0, .014)], np.sin(a) * .62, y, .7 + np.cos(a) * .62, IR, 6, rx=pi / 2, ry=a)
    m.box('metal', .5, .4, .1, 0, .62, 1.27, IR, .02); m.box('metal', .3, .06, .02, 0, .8, 1.325, '#ff5a20'); m.lathe('metal', [(.09, 0), (.1, .02), (.08, .04), (0, .035)], .0, 1.5, 1.28, B, 24, rx=pi / 2); m.lathe('enamel', [(.075, 0), (0, .001)], 0, 1.5, 1.316, WH, 24, rx=pi / 2)
    for s in (-1, 1): m.box('metal', .12, .32, .9, s * .35, 0, .7, IR); m.tube('metal', [(s * .5, 1.7, .55), (s * .8, 1.7, .4), (s * .85, 1.75, .2), (s * .85, 3.0, .15)], .05, '#6a4a3a', 12)
    return m
@prop
def valve():
    """a red wheel on a wall pipe"""
    m = Mesh(); m.tube('metal', [(0, 0, .1), (0, 3.1, .1)], .045, '#5a4a40', 14); m.lathe('metal', [(.06, 0), (.075, .02), (.075, .2), (.06, .22)], 0, 1.05, .1, IR, 16); m.tube('metal', [(0, 1.16, .1), (0, 1.16, .27)], .02, IR); m.put(wheel(), 0, 1.16, .27); return m
def wheel():
    m = Mesh(); t = np.linspace(0, 2 * pi, 33); m.tube('metal', np.stack([np.cos(t) * .15, np.sin(t) * .15, 0 * t], 1), .013, '#a8201c', 8)
    for i in range(5): a = i * 2 * pi / 5; m.tube('metal', [(0, 0, 0), (np.cos(a) * .15, np.sin(a) * .15, 0)], .009, '#a8201c', 6)
    m.lathe('metal', [(0, -.02), (.03, -.02), (.03, .02), (0, .025)], c='#a8201c', n=12, rx=pi / 2); return m
P['wheel'] = wheel
@prop
def stove():
    m = Mesh(); m.box('metal', 1.5, .84, .75, 0, .04, .4, '#2c2a2a', .015); m.box('metal', 1.56, .05, .8, 0, .88, .4, IR); m.box('metal', 1.5, .5, .04, 0, .93, .04, ST)
    for x in (-.38, .38): m.box('metal', .62, .5, .03, x, .16, .78, '#3a3836', .02); m.tube('metal', [(x - .22, .58, .82), (x + .22, .58, .82)], .012, ST)
    for x in (-.5, 0, .5):
        for z in (.22, .58): m.lathe('metal', [(.12, 0), (.12, .015), (.09, .015), (.09, 0)], x, .93, z, '#1c1a1a', 20)
        m.lathe('metal', [(0, 0), (.025, 0), (.02, .03), (0, .032)], x, .8, .785, '#1c1a1a', 12, rx=pi / 2)
    m.lathe('metal', [(0, .02), (.15, .02), (.15, .22), (.158, .225), (.145, .22), (.14, .03), (0, .03)], -.5, .945, .24, ST, 26); m.lathe('metal', [(0, .01), (.14, .01), (.17, .06), (.165, .06), (.13, .02), (0, .02)], .5, .945, .58, '#1c1a1a', 26); m.box('metal', .03, .015, .25, .5, 1.0, .85, '#1c1a1a'); return m
@prop
def worktop():
    m = Mesh(); m.box('metal', 2.0, .05, .8, 0, .86, 0, ST, .01); m.box('metal', 1.9, .03, .7, 0, .25, 0, ST)
    for x in (-.93, .93):
        for z in (-.34, .34): m.box('metal', .045, .86, .045, x, 0, z, ST)
    m.box(W, .5, .04, .32, -.5, .91, .05, '#c8b090', ry=.15); m.box('metal', .26, .06, .004, -.45, .955, .06, ST, .001, rx=pi / 2 - .1); m.box(W, .12, .025, .03, -.26, .955, .08, '#3a2418')
    for i, (x, z, r) in enumerate(((.3, -.1, .13), (.62, .1, .1), (.2, .2, .08))): m.lathe('metal', [(0, 0), (r, 0), (r, r * 1.1), (r + .006, r * 1.12), (r - .008, r * 1.1), (r - .008, .01), (0, .01)], x, .91, z, ['#a86a40', ST, '#a86a40'][i], 24)
    m.lathe('enamel', [(0, 0), (.1, 0), (.16, .07), (.155, .07), (.095, .01), (0, .01)], -.1, .28, 0, WH, 22); return m
@prop
def shelf():
    m = Mesh(); 
    for x in (-.7, .7):
        for z in (.05, .38): m.box('metal', .035, 1.95, .035, x, 0, z, IR)
    for j, y in enumerate((.2, .75, 1.3, 1.85)):
        m.box('metal', 1.45, .025, .4, 0, y, .21, IR); x = -.58
        while x < .58:
            r = rng.uniform(.05, .11); k = rng.integers(4)
            if rng.random() < .8:
                h = rng.uniform(.12, .3)
                if k == 0: m.lathe('enamel', [(0, 0), (r, 0), (r, h * .7), (r * .7, h * .85), (r * .7, h), (0, h)], x, y + .025, .2, ['#7a5a38', '#54614a', WH][rng.integers(3)], 16)
                elif k == 1: m.box(W, r * 2, h * .8, .26, x, y + .025, .2, '#a89070', ry=rng.uniform(-.15, .15))
                elif k == 2: m.lathe('metal', [(0, 0), (r, 0), (r, h), (r * 1.05, h), (0, h * 1.02)], x, y + .025, .2, ['#a86a40', ST][rng.integers(2)], 18)
                else: m.lathe('glass', [(0, 0), (r * .6, 0), (r * .6, h * .6), (r * .2, h * .8), (r * .2, h), (0, h)], x, y + .025, .2, ['#4a6a4a', '#6a4a2a'][rng.integers(2)], 14)
            x += r * 2 + .05
    return m
@prop
def washer():
    m = Mesh(); m.box('enamel', .8, 1.05, .8, 0, 0, .42, '#b8bcb4', .03); m.lathe('metal', [(.2, 0), (.27, .01), (.27, .04), (.22, .06), (.2, .03)], 0, .5, .82, ST, 32, rx=pi / 2); m.lathe('glass', [(.21, .02), (.12, .05), (0, .06)], 0, .5, .82, '#2a3236', 28, rx=pi / 2); m.box('metal', .76, .14, .02, 0, .88, .825, IR)
    for x in (-.28, -.18, .28): m.lathe('enamel', [(0, 0), (.03, 0), (.025, .025), (0, .026)], x, .95, .835, '#1a1a1a', 14, rx=pi / 2)
    return m
@prop
def bath():
    def f(k): return lambda u, v: np.stack([np.cos(u * 2 * pi) * (.36 - k) * (.72 + .28 * np.sin(v * pi / 2)) , .14 + k * .6 + v * (.44 - k * .6) + .0 * u, np.sin(u * 2 * pi) * (.8 - k) * (.72 + .28 * np.sin(v * pi / 2))], -1)
    m = Mesh(); m.grid('enamel', f(0), 40, 12, WH, flip=True); m.grid('enamel', f(.03), 40, 12, '#cfc6b0'); m.lathe('enamel', [(.98, 0), (1.03, .015), (1.0, .03), (.92, .02)], 0, .565, 0, WH, 40)
    L = m.p['enamel'][-1]; L[0][:, 0] *= .365; L[0][:, 2] *= .81; m.quad('enamel', (-.25, .18, .55), (.25, .18, .55), (.25, .18, -.55), (-.25, .18, -.55), c='#8a7a60')
    for x in (-.2, .2):
        for z in (-.5, .5): m.tube('metal', [(x, .2, z), (x * 1.3, .1, z * 1.05), (x * 1.2, .0, z * 1.05)], .03, B)
    m.tube('metal', [(0, .5, -.82), (0, .72, -.82), (0, .75, -.75), (0, .7, -.7)], .016, B); return m
@prop
def basin(): m = Mesh(); m.lathe('enamel', [(.08, 0), (.1, .02), (.06, .1), (.06, .7), (.1, .74)], 0, 0, .22, WH, 20); m.lathe('enamel', [(.08, .72), (.2, .78), (.27, .87), (.275, .88), (.25, .88), (.17, .8), (0, .78)], 0, 0, .27, WH, 32); m.tube('metal', [(0, .88, .05), (0, 1.0, .05), (0, 1.02, .12), (0, .98, .16)], .012, B); m.put(pframe(.45, .6, '#6a5a40', mat='glass'), 0, 1.3, .01); return m
@prop
def fusebox():
    m = Mesh(); m.box('metal', .6, .85, .04, 0, 1.0, .02, '#4a544c'); 
    for s in (-1, 1): m.box('metal', .03, .85, .14, s * .3, 1.0, .08, '#4a544c')
    for y in (.985, 1.835): m.box('metal', .63, .03, .14, 0, y, .08, '#4a544c')
    for i in range(3): m.box('enamel', .12, .22, .04, -.18 + i * .18, 1.45, .05, '#1c1a18'); [m.box('metal', .05, .03, .03, -.18 + i * .18, y, .075, '#a86a40') for y in (1.47, 1.62)]
    for i in range(6): m.box('enamel', .06, .1, .035, -.22 + i * .088, 1.2, .055, '#22201e'); m.box('enamel', .02, .04, .03, -.22 + i * .088, 1.25, .08, WH)
    m.box('metal', .03, .16, .03, .22, 1.05, .09, '#a8201c'); m.tube('metal', [(-.2, 1.85, .06), (-.2, 3.1, .06)], .018, IR); m.tube('metal', [(-.1, 1.85, .06), (-.1, 3.1, .06)], .018, IR)
    d = Mesh().box('metal', .6, .85, .02, .3, 0, 0, '#4a544c').turn(-2.1); m.put(d, -.31, 1.0, .15); return m
@prop
def fuse(): m = Mesh(); m.lathe('enamel', [(0, 0), (.022, 0), (.022, .09), (0, .09)], 0, .02, 0, WH, 16); m.lathe('metal', [(0, 0), (.026, 0), (.026, .025), (.02, .028)], c='#c8783c', n=16); m.lathe('metal', [(.02, 0), (.026, .003), (.026, .028), (0, .028)], 0, .1, 0, '#c8783c', 16); return m
@prop
def musicbox():
    m = Mesh(); m.box(W, .2, .1, .15, 0, 0, 0, '#a04030', .008); m.box('metal', .206, .012, .156, 0, .09, 0, B, .004); l = Mesh().box(W, .2, .03, .15, 0, 0, .075, '#a04030', .008).turn(-1.9, 'x'); m.put(l, 0, .11, -.075); m.lathe('metal', [(0, 0), (.02, 0), (.02, .004), (.004, .008), (.004, .02)], 0, .1, 0, B, 12)
    m.lathe('enamel', [(0, 0), (.022, .002), (.012, .02), (.006, .034), (.01, .048), (.004, .056), (.008, .066), (0, .076)], 0, .118, 0, '#f0c8c0', 14); m.tube('metal', [(.1, .05, 0), (.13, .05, 0), (.13, .03, 0)], .004, B); return m
@prop
def handbell(): m = Mesh(); m.lathe('metal', [(.062, 0), (.06, .008), (.045, .035), (.036, .07), (.02, .088), (0, .092)], c=B, n=26); m.lathe('metal', [(.0, .085), (.04, .06), (.056, .004)], c='#6a5020', n=26); m.lathe(W, [(.008, .09), (.016, .11), (.011, .15), (.017, .19), (0, .2)], c='#3a1c14', n=14); return m
@prop
def bangles():
    m = Mesh(); t = np.linspace(0, 2 * pi, 37)
    for i, c in enumerate(['#c01828', B, '#c01828', '#c01828', B]): m.tube('metal', np.stack([np.cos(t) * .034 + .004 * i, .006 + .009 * i + 0 * t, np.sin(t) * .034], 1), .0036, c, 6)
    return m
@prop
def specs():
    m = Mesh(); t = np.linspace(0, 2 * pi, 29)
    for s in (-1, 1): m.tube('metal', np.stack([s * .034 + np.cos(t) * .024, .03 + np.sin(t) * .024, 0 * t], 1), .002, B, 6); m.lathe('glass', [(.023, 0), (0, .002)], s * .034, .03, 0, '#cfe4ea', 20, rx=pi / 2); m.tube('metal', [(s * .058, .036, 0), (s * .062, .034, -.05), (s * .06, .02, -.11)], .0018, B, 5)
    m.tube('metal', [(-.011, .036, 0), (0, .04, .003), (.011, .036, 0)], .002, B, 5); return m
@prop
def register():
    m = Mesh(); m.box('cloth', .5, .012, .34, 0, 0, 0, '#5a1c1c', .004)
    for s in (-1, 1): m.grid('enamel', lambda u, v: np.stack([s * u * .235, .014 + .03 * np.sin(np.clip(u * 1.15, 0, 1) * pi) ** .6 * (1 - u * .4), (v - .5) * .31], -1), 14, 2, '#d8c8a0', flip=s > 0)
    for j in range(11):
        for s in (-1, 1): m.box('enamel', .16 if (j * 7 + s) % 3 else .11, .0012, .003, s * .12, .0385, -.125 + j * .024, '#2a2030', .0005)
    m.tube('metal', [(.1, .05, .1), (.2, .055, -.05)], .004, '#1a1414'); return m
@prop
def keys():
    m = Mesh(); t = np.linspace(0, 2 * pi, 25); m.tube('metal', np.stack([np.cos(t) * .045, .006 + 0 * t, np.sin(t) * .045], 1), .003, IR, 6)
    for a in (.2, .8, 1.5, 2.2): k = Mesh(); k.tube('metal', [(.045, .006, 0), (.13, .005, 0)], .0045, B, 6); k.box('metal', .02, .004, .022, .118, .003, .012, B, .001); m.put(k.turn(a))
    return m
@prop
def crate(): 
    m = Mesh(); m.box(W, .74, .5, .54, 0, .03, 0, '#7a6650', .004)
    for y in (.05, .24, .43): 
        for s in (-1, 1): m.box(W, .8, .1, .02, 0, y, s * .285, '#a08868'); m.box(W, .02, .1, .56, s * .39, y, 0, '#a08868')
    for x in (-.37, .37):
        for z in (-.28, .28): m.box(W, .05, .56, .05, x, 0, z, '#a08868')
    return m
@prop
def radiator():
    m = Mesh()
    for i in range(12): m.box('metal', .055, .6, .13, -.38 + i * .069, .1, .12, '#b0a898', .025)
    m.tube('metal', [(-.42, .18, .12), (.48, .18, .12), (.48, 0, .12)], .018, '#b0a898'); return m
@prop
def plant():
    m = Mesh(); m.lathe('enamel', [(0, 0), (.15, 0), (.2, .3), (.215, .31), (.215, .35), (.19, .35), (.18, .28), (0, .28)], c='#6a4030', n=26)
    for i in range(22):
        a, h, r = rng.random() * 7, rng.uniform(.5, 1.0), rng.uniform(.25, .6); c, s = np.cos(a), np.sin(a); w = .02
        def f(u, v): R = r * v ** 1.6; ww = w * np.sin(np.clip(v * .9 + .1, 0, 1) * pi) ** .7; return np.stack([c * R - s * (u - .5) * 2 * ww, .28 + h * np.sin(v * 2.0) * .8, s * R + c * (u - .5) * 2 * ww], -1)
        m.grid('cloth', f, 2, 9, ['#4a4226', '#5a4a2a', '#3a3a22'][i % 3], two=True)
    return m
@prop
def bucket(): m = Mesh(); m.lathe('metal', [(0, 0), (.11, 0), (.15, .28), (.156, .285), (.145, .28), (.106, .01), (0, .01)], c=ST, n=24); t = np.linspace(0, pi, 14); m.tube('metal', np.stack([np.cos(t) * .15, .28 + .02 * np.sin(t), np.sin(t) * .15], 1), .003, IR, 5); return m
@prop
def hooks():
    m = Mesh(); m.tube('metal', [(-1.2, 0, 0), (1.2, 0, 0)], .02, IR)
    for x in (-1.2, 1.2): m.tube('metal', [(x, 0, 0), (x, .6, 0)], .014, IR)
    for i in range(6): x = -1 + i * .4; m.tube('metal', [(x, 0, 0), (x, -.18, 0), (x, -.24, .03), (x, -.26, .07), (x, -.22, .1)], .006, ST, 6)
    soft(m, .3, .9, .26, -.6, -1.12, .05, '#b8a888', lump=.02); soft(m, .28, .75, .25, .6, -.98, .05, '#a89878', lump=.02); return m
@prop
def rope():
    """bell rope from the ceiling, y = 0 is the ceiling"""
    m = Mesh(); m.tube('cloth', [(0, 0, 0), (0, -2.9, 0)], .02, '#a88a58', 10); soft(m, .09, .3, .09, 0, -3.15, 0, '#8a2028', lump=.002); m.lathe('cloth', [(.05, -3.4), (.055, -3.3), (.03, -3.14)], c='#c9a24a', n=16); return m
@prop
def balus():
    """one metre of staircase that climbs away from you (towards -z), 1.6 m wide"""
    m = Mesh()
    for i in range(9): m.box(W, 1.7, .18 * (i + 1), .3, 0, 0, -.15 - i * .28, r=.012); m.box('cloth', .9, .012, .3, 0, .18 * (i + 1), -.14 - i * .28, '#8a1c24', .004); [leg(m, s * .8, -.15 - i * .28, .85, .022, .18 * (i + 1)) for s in (-1, 1)]
    for s in (-1, 1): m.tube(W, [(s * .8, 1.02, .05), (s * .8, 1.05, -.1), (s * .8, .87 + .18 * 9, -.15 - 8 * .28)], .035, n=12); m.box(W, .12, 1.15, .12, s * .8, 0, .06); m.lathe(W, [(.03, 0), (.075, .05), (.08, .1), (.04, .16), (0, .17)], s * .8, 1.15, .06, n=18)
    return m
@prop
def torch():
    """the guard's torch, lens at +z"""
    m = Mesh(); m.lathe('metal', [(0, -.17), (.019, -.17), (.02, -.165), (.02, -.03), (.021, -.02), (.032, .03), (.034, .035), (.034, .06), (.03, .062)], c=ST, n=28, rx=pi / 2)
    for z in np.arange(-.15, -.05, .012): m.lathe('metal', [(.02, 0), (.0215, .002), (.0215, .006), (.02, .008)], 0, 0, z, '#5a5e62', 24, rx=pi / 2)
    m.lathe('metal', [(.0, 0), (.006, .001), (.03, .028)], 0, 0, .03, WH, 24, rx=pi / 2); m.lathe('glow', [(.03, 0), (0, .001)], 0, 0, .058, '#fff2d8', 24, rx=pi / 2); m.box('enamel', .012, .008, .03, 0, .019, -.03, '#a8201c', .003); return m
@prop
def door():
    """one leaf, hinge at x = 0, 0.98 wide"""
    m = Mesh(); m.box(W, .98, 2.12, .045, .49, .005, 0)
    for z in (-1, 1):
        for y0, h in ((.16, .62), (.9, 1.08)): k = Mesh(); panels(k, .86, h, 0, y0, .023, 2 if h > 1 else 1); m.put(k if z > 0 else k.turn(pi), .49)
        m.lathe('metal', [(.028, 0), (.026, .006), (.01, .012), (.01, .04), (.026, .05), (.03, .064), (.02, .078), (0, .082)], .9, .98, z * .022, B, 18, rx=z * pi / 2); m.box('metal', .045, .2, .004, .9, .87, z * .024, B, .002)
    for y in (.25, 1.05, 1.85): m.lathe('metal', [(0, 0), (.011, 0), (.011, .1), (0, .1)], 0, y, .025, B, 10)
    return m
@prop
def crank(): m = Mesh(); m.tube('metal', [(0, .02, -.14), (0, .02, .1), (.0, .1, .13), (0, .12, .13), (.12, .12, .13)], .013, ST, 8); m.lathe(W, [(.018, 0), (.022, .05), (.018, .1), (0, .102)], .12, .12, .13, RD, 12, rz=-pi / 2); return m
@prop
def stairs():
    """the top of a fire stair: a railing round the well, steps that sink into the dark (the floor is flat, so they are painted darker and darker)"""
    m = Mesh()
    for i in range(8): v = int(118 * (1 - i / 8) ** 1.7) + 4; m.box('enamel', 1.06, .006, .27, 0, .002, .98 - i * .28, '#%02x%02x%02x' % (v, v, v), .001); m.box('metal', 1.06, .008, .03, 0, .003, 1.10 - i * .28, '#%02x%02x%02x' % ((min(255, v * 2 + 10),) * 3), .001)
    for x in (-.6, .6):
        m.tube('metal', [(x, .95, 1.15), (x, .95, -1.2)], .024, RD, 10); m.tube('metal', [(x, .5, 1.15), (x, .5, -1.2)], .012, IR, 8)
        for z in np.linspace(1.15, -1.2, 6): m.tube('metal', [(x, 0, z), (x, .95, z)], .014, IR, 8)
    m.tube('metal', [(-.6, .95, -1.2), (.6, .95, -1.2)], .024, RD, 10)
    return m
# ---- dust sheets: real cloth, dropped over the furniture
def draped(kind):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; V = []; F = []
    def b(w, h, d, x, y, z): o = len(V); V.extend([(x + sx * w / 2, -(z + sz * d / 2), y + sy * h) for sx in (-1, 1) for sy in (0, 1) for sz in (-1, 1)]); F.extend([[o + i for i in f] for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))])
    size, top = (2.6, 2.6), 1.6
    if kind == 'sofa': b(1.9, .42, .85, 0, 0, 0); b(1.9, .9, .25, 0, 0, -.32); b(.24, .64, .85, -.86, 0, 0); b(.24, .64, .85, .86, 0, 0); size, top = (3.5, 2.9), 1.0
    elif kind == 'arm': b(.85, .42, .8, 0, 0, 0); b(.8, 1.02, .22, 0, 0, -.3); b(.2, .64, .78, -.36, 0, 0); b(.2, .64, .78, .36, 0, 0); size, top = (2.5, 2.7), 1.1
    elif kind == 'table': b(1.1, .75, 1.1, 0, 0, 0); b(.25, .3, .25, .2, .75, .1); size, top = (2.5, 2.5), 1.15
    elif kind == 'car': b(1.56, .82, 4.0, 0, 0, 0); b(1.24, 1.44, 1.7, 0, 0, -.25); size, top = (3.9, 5.6), 1.5
    else:   # a shape under a sheet that could be a person: head and shoulders
        b(.46, 1.42, .28, 0, 0, 0); b(.2, .1, .2, 0, 1.42, 0); size, top = (2.9, 2.9), 1.78
    me = bpy.data.meshes.new('o'); me.from_pydata(V, [], F); o = bpy.data.objects.new('o', me); sc.collection.objects.link(o)
    if kind == 'figure': bpy.ops.mesh.primitive_uv_sphere_add(radius=.115, location=(0, 0, 1.58)); bpy.context.object.modifiers.new('c', 'COLLISION').settings.thickness_outer = .012
    o.modifiers.new('c', 'COLLISION').settings.thickness_outer = .015; o.collision.cloth_friction = 40
    bpy.ops.mesh.primitive_plane_add(size=9); bpy.context.object.modifiers.new('c', 'COLLISION').settings.thickness_outer = .01; n = 84
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=n, y_subdivisions=n, size=1, location=(.03, .02, top + .06), rotation=(0, 0, .13)); s = bpy.context.object; s.scale = (size[0], size[1], 1); bpy.ops.object.transform_apply(scale=True, rotation=True); c = s.modifiers.new('cl', 'CLOTH'); c.settings.quality = 7; c.settings.mass = .25; c.settings.tension_stiffness = 12; c.settings.bending_stiffness = .12; c.settings.air_damping = 1.5; c.collision_settings.distance_min = .008; c.collision_settings.use_self_collision = False; c.point_cache.frame_end = 85
    for f in range(1, 86): sc.frame_set(f)
    sub = s.modifiers.new('d', 'DECIMATE'); sub.ratio = .42; e = s.evaluated_get(bpy.context.evaluated_depsgraph_get()); M = e.to_mesh(); M.calc_loop_triangles(); v = np.array([x.co[:] for x in M.vertices]); nn = np.array([x.normal[:] for x in M.vertices]); f = np.array([t.vertices[:] for t in M.loop_triangles]); uv = v[:, :2].copy(); w = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); v = w(v); nn = w(nn)
    if nn[:, 1].mean() < 0: nn = -nn; f = f[:, ::-1]
    v[:, 1] = np.maximum(v[:, 1], .004); m = Mesh(); m.add('cloth', v, nn, uv, f, '#cfc9ba'); m.add('cloth', v - nn * .006, -nn, uv, f[:, ::-1], '#8a8578'); return m
for k in ('sofa', 'arm', 'table', 'figure'): P['sheet_' + k] = (lambda k: lambda: draped(k))(k)

def occlude(m, base=True):
    """soft shade in corners: rays against the prop's own triangles, stored in colour alpha"""
    import bpy; from mathutils.bvhtree import BVHTree
    V = []; F = []; o = 0
    for L in m.p.values():
        for v, *_, f in L: V.append(v); F.append(f + o); o += len(v)
    V = np.concatenate(V); F = np.concatenate(F); t = BVHTree.FromPolygons(V.tolist(), F.tolist()); d = rng.normal(size=(14, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); R = min(.5, np.ptp(V, axis=0).max() * .6); floor = V[:, 1].min() if base else -1e9; up = V[:, 1].max() > .3
    for k, L in m.p.items():
        for i, (v, n, u, c, f) in enumerate(L):
            c = c.copy(); a = np.zeros(len(v)); key = {}
            for j in range(len(v)):
                q = tuple(np.round(np.r_[v[j], n[j] * .3], 2))
                if q not in key:
                    hit = 0
                    for e in d:
                        e = e if e @ n[j] > 0 else -e; h = t.ray_cast((v[j] + n[j] * .006).tolist(), e.tolist(), R)
                        if h[0] is not None: hit += 1 - h[3] / R
                        elif up and e[1] < 0 and v[j][1] + e[1] * R < floor: hit += .7 * (1 - (v[j][1] - floor) / max(-e[1] * R, 1e-3))
                    key[q] = 1 - hit / len(d)
                a[j] = key[q]
            c[:, 3] = 255 * np.clip(a, .1, 1); L[i] = (v, n, u, c, f)
    return m
if __name__ == '__main__':
    out = sys.argv[1]; only = sys.argv[2:]; ch = []; import time
    for n, f in P.items():
        if only and n not in only: continue
        t0 = time.time(); m = occlude(f(), n not in ('chandelier', 'bulb', 'rope', 'hooks', 'torch', 'sconce', 'wheel'))
        for k in m.p: V, N, U, C, F = m.get(k); ch.append(dict(n=n, m=k, V=V, N=N, U=U, C=C, F=F))
        print(n, m.ntris(), 'tris %.1fs' % (time.time() - t0), flush=True)
    write(out + '/props.bin', ch)
