"""The people of Dabe Paon, with the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets).
  python people.py --data /path/to/makehuman-data/package --out ../models [name ...]"""
import sys, os, importlib.util
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
srgb = H.srgb; R = dict; IND, HILL, E = H.IND, H.HILL, H.EYE
def frame(P): return (P['y'] - P['hip']) / (P['sh'] - P['hip']), P['x'] / P['w'], P['nz'] > 0
def khaki(base='#8a7346', tie=None, medals=0):
    """a guard's shirt: button line, two flap pockets, dark belt, red shoulder tabs, whistle cord, a brass badge"""
    def f(P):
        y, x, fr = frame(P); ax = np.abs(x); o = np.broadcast_to(srgb(base), P['x'].shape + (3,)).copy(); put = lambda m, c: o.__setitem__(m, srgb(c))
        put(np.abs(y - .02) < .055, '#2a1c14'); put(fr & (np.abs(y - .02) < .045) & (ax < .10), '#d9b04a'); put(fr & (ax < .014) & (y > .06), '#6d5a34')
        pk = fr & (np.abs(ax - .47) < .22) & (y > .52) & (y < .74); ed = pk & ((np.abs(ax - .47) > .20) | (y < .533) | (np.abs(y - .69) < .008)); put(ed, '#6d5a34'); put(fr & (np.hypot(ax - .47, (y - .665) * 1.7) < .028), '#d9b04a')
        for k in range(5): put(fr & (np.hypot(x, (y - .14 - k * .16) * 1.7) < .026), '#d9b04a')
        put((ax > .86) & (ax < 1.10) & (y > .93), '#8c1f2a'); put(fr & (np.hypot(x - .47, (y - .80) * 1.7) < .055), '#d9b04a'); d = np.abs(y - .98 + (x + .9) * .42); put(fr & (x < -.25) & (x > -.95) & (d < .012), '#b3202c')
        if tie: put(fr & (ax < .075 - .03 * np.abs(y - .55)) & (y > .30), tie)
        if medals: [put(fr & (np.abs(x - .30 - i * .13) < .05) & (np.abs(y - .80) < .030), c) for i, c in enumerate(('#c0392b', '#2f6ea5', '#e2b04a'))]
        return o
    return f
def night(P):
    """Billi: midnight blue, a deep red sash and a thin gold line"""
    y, x, fr = frame(P); o = np.broadcast_to(srgb('#232c4e'), P['x'].shape + (3,)).copy(); put = lambda m, c: o.__setitem__(m, srgb(c)); put(np.abs(y - .05) < .10, '#c4213a'); put(np.abs(np.abs(y - .05) - .105) < .010, '#e8b84a'); d = np.abs(y - .50 - x * .42); put(d < .040, '#c4213a'); put(np.abs(d - .048) < .008, '#e8b84a'); put((np.abs(x) > 1.62) & (np.abs(x) < 1.80), '#c4213a'); return o
def bandhgala(P):
    y, x, fr = frame(P); o = np.broadcast_to(srgb('#5b1230'), P['x'].shape + (3,)).copy(); put = lambda m, c: o.__setitem__(m, srgb(c)); put(fr & (np.abs(x) < .05), '#d8a93c'); put(y > 1.06, '#d8a93c'); q = np.hypot(((x * 5) % 1) - .5, ((y * 6 + np.floor(x * 5) * .5) % 1) - .5); put((q < .17) & (np.abs(x) > .09), '#a5662a'); put(fr & (np.hypot(x - .5, (y - .72) * 1.7) < .06), '#e6322f'); return o
G1 = ['male_worksuit01', 'shoes02']; G2 = ['male_casualsuit06', 'shoes02']; trousers = '#5c4c2e'
PEOPLE = {
 'billi':  R(g=1, age=19, weight=-.35, muscle=.35, height=.10, race=IND, tone=.40, head=1.12, hair='Braid01', haircol='#150d10', clothes=['female_casualsuit01', 'shoes05'], top=night, bottom=H.track('#1a2140', '#1a2140'), shoe='#6d1422', bindi=1, extra={**E, '*cheek/@-cheek-bones-out': .3, 'mouth/mouth-angles-up': .3}),
 'pandu':  R(g=0, age=46, weight=.9, muscle=-.1, height=-.05, race=IND, tone=.52, head=1.09, hair='short04', haircol='#1a1412', clothes=G2, top=khaki(), bottom=trousers, shoe='#1d1410', moustache='#17100e', extra={**E, 'stomach/stomach-tone-decr': .8, '*cheek/@-cheek-volume-inflate': .6, 'head/head-round': .6}),
 'gopi':   R(g=0, age=27, weight=-.45, muscle=-.1, height=.35, race=IND, tone=.44, head=1.08, hair='short02', haircol='#16100f', clothes=G2, top=khaki('#947c4c'), bottom=trousers, shoe='#1d1410', stubble=.2, extra={**E, 'head/head-rectangular': .5}),
 'chotu':  R(g=0, age=20, weight=.1, muscle=.1, height=-.35, race=HILL, tone=.34, head=1.12, hair='short01', haircol='#171110', clothes=G2, top=khaki('#947c4c'), bottom=trousers, shoe='#1d1410', extra={**E, '*cheek/@-cheek-volume-inflate': .4}),
 'bhim':   R(g=0, age=36, weight=.45, muscle=.95, height=.55, race=IND, tone=.62, head=1.03, hair='short04', haircol='#120d0c', clothes=G2, top=khaki('#846c3e'), bottom=trousers, shoe='#1d1410', moustache='#0f0b0a', stubble=.3, extra={**E, 'head/head-square': .7}),
 'chacha': R(g=0, age=68, weight=.2, muscle=-.4, height=-.15, race=IND, tone=.42, head=1.08, hair='short04', haircol='#c9c5be', clothes=G2, top=khaki('#947c4c'), bottom=trousers, shoe='#1d1410', moustache='#d8d4cc', glasses=1, extra={**E}),
 'thapar': R(g=1, age=42, weight=-.15, muscle=.4, height=.35, race=IND, tone=.36, head=1.06, hair='Wig_bun_blonde', haircol='#241a1c', clothes=G2, top=khaki('#27365c', '#8c1f2a', 1), bottom='#1a2340', shoe='#14100f', extra={**E, '*cheek/@-cheek-bones-out': .6}),
 'nani':   R(g=1, age=70, weight=.2, muscle=-.3, height=-.4, race=IND, tone=.38, head=1.11, hair='Wig_bun_blonde', haircol='#dcd8d2', clothes=['female_casualsuit02', 'shoes05'], top='#1d6e6a', bottom='#efe6d2', sari=1, bindi=1, glasses=1, shoe='#d8b25a', extra={**E, 'mouth/mouth-angles-up': .4, '*cheek/@-cheek-volume-inflate': .3}),
 'seth':   R(g=0, age=57, weight=.7, muscle=-.2, height=0, race=IND, tone=.32, head=1.08, hair='short04', haircol='#221a18', clothes=['male_casualsuit06', 'shoes01'], top=bandhgala, bottom='#efe3c8', shoe='#2a1c14', moustache='#1c1412', extra={**E, 'stomach/stomach-tone-decr': .7, 'head/head-round': .4}),
}
if __name__ == '__main__':
    for n in H.A.names or PEOPLE: H.Proxy.C.clear(); H.build(n, PEOPLE[n])
