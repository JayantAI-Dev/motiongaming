"""The people in Strike Lane: bowlers in two-tone bowling shirts.

Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets).
  python people.py --data /path/to/makehuman-data/package --out ../models [name ...]
"""
import sys, os, importlib.util
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
srgb = H.srgb; R = dict; IND, HILL, E = H.IND, H.HILL, H.EYE; track = H.track

def bowling(base, panel, trim, kind='panels'):
    """a bowling shirt: a button line, contrast panels down the front, a back yoke and piping"""
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; ax = np.abs(x); fr = P['nz'] > 0; o = np.broadcast_to(srgb(base), P['x'].shape + (3,)).copy()
        def put(m, c): o[m] = srgb(c)
        if kind == 'panels': put(fr & (ax > .40) & (ax < .86), panel); put(fr & (np.abs(ax - .40) < .018), trim); put(fr & (np.abs(ax - .86) < .018), trim); put(~fr & (y > .72), panel); put(~fr & (np.abs(y - .72) < .012), trim)
        if kind == 'split': put(x > 0, panel); put(np.abs(x) < .02, trim)
        if kind == 'yoke': yy = .74 - .10 * np.cos(ax * 3); put(y > yy, panel); put(np.abs(y - yy) < .013, trim)
        if kind == 'band': d = np.abs(x + .42); put(fr & (d < .20), panel); put(fr & (np.abs(d - .20) < .016), trim); put(~fr & (np.abs(y - .55) < .10), panel)
        if kind == 'flame': z = .22 + .16 * np.abs(np.sin(x * 7.5)) + .10 * np.abs(np.sin(x * 13 + 1)); put(y < z, panel); put(np.abs(y - z) < .02, trim)
        if kind == 'gold': put((ax > .95) & (ax < 1.02), trim); put(~fr & (np.abs(np.hypot(x * .9, (y - .55) * 1.6) - .42) < .03), trim)
        if kind != 'split': put(fr & (np.abs(x) < .012), trim)
        for k in range(6): put(fr & (np.hypot(x * 1.0 - .035, (y - .1 - k * .15) * 1.5) < .022), '#f7f0e0')
        put((ax > 1.62) & (ax < 1.74), trim); return o
    return f
M = ['male_casualsuit04', 'shoes06']; W = ['female_casualsuit01', 'shoes06']; M2 = ['male_casualsuit06', 'shoes01']
PEOPLE = {
 'juhi':    R(g=1, age=16, weight=-.12, height=.1, race=IND, tone=.42, head=1.11, hair='ponytail01', haircol='#1b110e', clothes=W, top=bowling('#fff1dc', '#ff4f3a', '#1fb5a8'), bottom=track('#22305c', '#22305c'), shoe='#e0472f', extra={**E, 'mouth/mouth-angles-up': .3}),
 'appu':    R(g=0, age=17, weight=.85, height=.25, race=IND, tone=.46, head=1.08, hair='short02', haircol='#1c1412', clothes=M, top=bowling('#1fb5a8', '#ffc94d', '#fff1dc'), bottom=track('#3a2a20', '#3a2a20'), shoe='#ffc94d', extra={**E, 'head/head-round': .7, '*cheek/@-cheek-volume-inflate': .6, 'mouth/mouth-angles-up': .3}),
 'sunny':   R(g=0, age=54, weight=.5, muscle=-.1, height=-.1, race=IND, tone=.40, head=1.07, hair='short04', haircol='#4a4440', clothes=M2, top=bowling('#e9a72b', '#8a2f1c', '#fff1dc', 'band'), bottom='#5a4632', moustache='#3d3733', extra={**E, 'stomach/stomach-tone-decr': .5}),
 'meher':   R(g=1, age=19, weight=-.25, muscle=.2, height=.2, race=IND, tone=.32, head=1.09, hair='bob01', haircol='#5b1c3c', clothes=W, top=bowling('#7a3bd1', '#19c2d4', '#fff1dc', 'split'), bottom=track('#15151f', '#19c2d4'), shoe='#19c2d4', extra={**E, '*cheek/@-cheek-bones-out': .3}),
 'nikki':   R(g=1, age=23, weight=-.1, height=.05, race=IND, tone=.50, head=1.08, hair='long01', haircol='#c8327e', clothes=W, top=bowling('#15121f', '#ff2f8e', '#18e0ff', 'flame'), bottom=track('#15121f', '#ff2f8e'), shoe='#18e0ff', extra={**E}),
 'tango':   R(g=0, age=26, weight=-.3, muscle=.4, height=.25, race=IND, tone=.56, head=1.06, hair='afro01', haircol='#16100f', clothes=M, top=bowling('#ffd23a', '#2b1a66', '#ff2f8e', 'yoke'), bottom=track('#2b1a66', '#ffd23a'), shoe='#ffffff', stubble=.3, extra={**E, 'chin/chin-prominent-more': .3}),
 'bahadur': R(g=0, age=45, weight=.45, muscle=.9, height=.3, race=IND, tone=.60, head=1.04, hair='short04', haircol='#15100e', clothes=M2, top=bowling('#8c1f2b', '#e0ad4a', '#f3e6cc', 'yoke'), bottom='#efe3c8', moustache='#120d0c', extra={**E, 'head/head-square': .6}),
 'devika':  R(g=1, age=64, weight=.05, muscle=-.2, height=.05, race=IND, tone=.30, head=1.07, hair='Wig_bun_blonde', haircol='#d9d6d2', clothes=['female_casualsuit02', 'shoes05'], top='#0f6b5c', bottom='#efe6d2', sari=1, bindi=1, shoe='#d8b25a', extra={**E, '*cheek/@-cheek-bones-out': .4}),
 'iyer':    R(g=0, age=58, weight=-.15, muscle=.1, height=.15, race=IND, tone=.52, head=1.06, hair='short03', haircol='#8d8a86', clothes=M2, top=bowling('#23262f', '#5f6b80', '#e2b04a', 'band'), bottom='#23262f', moustache='#8d8a86', extra={**E, 'head/head-rectangular': .5}),
 'roy':     R(g=0, age=20, weight=-.1, muscle=.6, height=.2, race=IND, tone=.30, head=1.06, hair='short02', haircol='#2a1a12', clothes=M, top=bowling('#f7f7fa', '#f7f7fa', '#e2b04a', 'gold'), bottom=track('#f1f1f5', '#e2b04a'), shoe='#e2b04a', extra={**E, 'chin/chin-prominent-more': .4}),
}
if __name__ == '__main__':
    for n in H.A.names or PEOPLE: H.Proxy.C.clear(); H.build(n, PEOPLE[n])
