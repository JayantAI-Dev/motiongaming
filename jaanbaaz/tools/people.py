"""The people of Jaanbaaz, with the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets).
  python people.py --data /path/to/makehuman-data/package --out ../models [name ...]      then: python pack.py ../models"""
import sys, os, importlib.util
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
srgb = H.srgb; R = dict; IND, HILL, E = H.IND, H.HILL, H.EYE
def frame(P): return (P['y'] - P['hip']) / (P['sh'] - P['hip']), P['x'] / P['w'], P['nz'] > 0
def plain(base, band=None, tee=None, stripe=None, camo=None, buttons=None, dots=None, trim=None):
    """one garment, a few choices: arm band, open collar with a tee, stripes, camouflage, buttons, printed dots, trimmed edge"""
    def f(P):
        y, x, fr = frame(P); ax = np.abs(x); o = np.broadcast_to(srgb(base), P['x'].shape + (3,)).copy(); put = lambda m, c: o.__setitem__(m, srgb(c))
        if camo:
            for i, c in enumerate(camo): n = np.sin(x * (5.3 + i) + i * 2.1 + np.sin(y * 7 + i) * 1.3) + np.sin(y * (8.1 + i * 1.7) + np.sin(x * 6 + i * 3) * 1.5) + .5 * np.sin(x * 17 + y * 13 + i); put(n > .85 + .1 * i, c)
        if stripe: put((np.abs((y * 9) % 1 - .5) < .16), stripe)
        if dots: q = np.hypot(((x * 5) % 1) - .5, ((y * 6 + np.floor(x * 5) * .5) % 1) - .5); put(q < .2, dots)
        if tee: put(fr & (ax < .24 - .22 * (1 - y)) & (y > .1), tee)
        if buttons:
            put(fr & (ax < .010), '#00000a')
            for k in range(6): put(fr & (np.hypot(x, (y - .08 - k * .16) * 1.7) < .020), buttons)
        if trim: put(np.abs(y + .02) < .03, trim); put(fr & (ax < .06) & (y > .5), trim)
        if band: put((ax > 1.25) & (ax < 1.55), band)
        return o
    return f
W, C2, C4, C5, C6 = (['male_worksuit01', 'shoes02'], ['male_casualsuit02', 'shoes02'], ['male_casualsuit04', 'shoes03'], ['male_casualsuit05', 'shoes03'], ['male_casualsuit06', 'shoes02']); OR = '#d8641c'
def man(age, w, m, h, tone, hair='short04', hc='#120d0c', cl=C6, top='#24262a', bottom='#1c1e22', shoe='#14110f', race=IND, **k): x = k.pop('x', {}); return R(g=0, age=age, weight=w, muscle=m, height=h, race=race, tone=tone, head=1.02, hair=hair, haircol=hc, clothes=cl, top=top, bottom=bottom, shoe=shoe, extra={**E, **x}, **k)
def woman(age, w, h, tone, hair='Braid01', hc='#120c0d', cl=('female_casualsuit01', 'shoes05'), top='#a83a4a', bottom='#26304a', shoe='#2a1c18', race=IND, **k): x = k.pop('x', {}); return R(g=1, age=age, weight=w, muscle=k.pop('m', 0), height=h, race=race, tone=tone, head=1.03, hair=hair, haircol=hc, clothes=list(cl), top=top, bottom=bottom, shoe=shoe, extra={**E, **x}, **k)
PEOPLE = {
 'g1': man(31, .1, .5, .1, .48, cl=C6, top=plain('#23262b', OR, buttons='#0c0d10'), bottom='#17191d', stubble=.5, x={'head/head-square': .4}),
 'g2': man(24, -.35, .2, .25, .40, 'short02', cl=C5, top=plain('#3a3d34', OR, tee='#15171a'), bottom='#20242b', stubble=.25),
 'g3': man(39, .5, .7, .3, .56, cl=C6, top=plain('#2c3126', OR, camo=['#1a1e18', '#474b36']), bottom='#1a1d18', moustache='#0f0b0a', stubble=.4, x={'head/head-square': .7}),
 'g4': man(28, .0, .3, -.2, .32, 'short01', cl=C6, top=plain('#4a2a22', OR, buttons='#1a100c'), bottom='#1b1c20', race=HILL),
 'khanjar': man(36, -.2, .6, .4, .42, 'short02', cl=C4, top=plain('#6e1f1a', tee='#111214'), bottom='#121317', stubble=.7, moustache='#0f0b0a', x={'head/head-rectangular': .7, '*cheek/@-cheek-bones-out': .7}),
 'dhamaka': man(44, .9, .8, .45, .58, 'short04', cl=C6, top=plain('#4d4a2e', OR, camo=['#2b2c1c', '#6d6540']), bottom='#23241c', moustache='#0c0908', stubble=.5, x={'head/head-round': .5, 'stomach/stomach-tone-decr': .5}),
 'sannata': woman(33, -.3, .4, .38, 'short03', m=.6, cl=('male_casualsuit06', 'shoes02'), top=plain('#1c2028', OR), bottom='#14161b', shoe='#0c0c0e', x={'*cheek/@-cheek-bones-out': .7}),
 'ustad': man(58, 0, .6, .3, .44, 'short04', '#b9b6b0', cl=C6, top=plain('#39402c', buttons='#15170f'), bottom='#272c20', moustache='#c4c0b8', stubble=.3, x={'*cheek/@-cheek-bones-out': .5}),
 'bhaloo': man(43, .75, 1.0, .6, .52, 'short04', cl=C6, top=plain('#4b5136', camo=['#2c3222', '#6d6a48', '#1d2118']), bottom='#3c4230', shoe='#1a1610', moustache='#0f0b0a', stubble=.45, x={'head/head-square': .6}),
 'asha': woman(34, .1, 0, .42, top=plain('#d49a2a', trim='#8a2a40'), bottom='#5e2032', bindi=1, cl=('male_casualsuit06', 'shoes02')),
 'dev': man(67, .1, -.4, -.2, .34, 'short04', '#cfcbc4', cl=C6, top=plain('#c9c1ae', buttons='#7a6f5a'), bottom='#5a5146', glasses=1, moustache='#d8d4cc'),
 'imran': man(37, .3, .4, .2, .40, cl=C2, top=plain('#2f7a52', stripe='#e8e2d0'), bottom='#2a3040', stubble=.8),
 'pilot': woman(41, -.1, .2, .34, 'Wig_bun_blonde', '#241a1c', cl=('male_casualsuit06', 'shoes02'), top=plain('#e9eaec', buttons='#c8a040', trim='#c8a040'), bottom='#151a2a', shoe='#0c0c0e'),
 'meera': woman(26, -.2, .05, .36, 'Wig_bun_blonde', '#160e10', cl=('male_casualsuit06', 'shoes02'), top=plain('#b3142c', dots='#d8a93c', trim='#e2b850'), bottom='#c41f34', sari=1, bindi=1, shoe='#d8b25a'),
 'kabir': man(28, -.1, .3, .25, .38, 'short02', cl=C6, top=plain('#efe2c2', dots='#dcc182', buttons='#b8862e', trim='#b8862e'), bottom='#efe6d2', shoe='#6a2a1c', stubble=.35),
 'tara': woman(30, .2, 0, .46, 'long01', cl=('male_casualsuit06', 'shoes02'), top=plain('#1d6e78', dots='#e8b84a', trim='#e8b84a'), bottom='#123f58', bindi=1),
 'uncle': man(54, 1.0, -.2, -.1, .46, 'short04', '#2a2422', cl=C6, top=plain('#a82a5e', dots='#e8a83a', buttons='#e8c060'), bottom='#ece2cc', shoe='#4a2a1c', moustache='#1c1412', x={'stomach/stomach-tone-decr': .8, '*cheek/@-cheek-volume-inflate': .6, 'head/head-round': .5}),
 'nisha': woman(29, 0, -.1, .50, 'ponytail01', top='#5fa8b8', bottom='#3a6a7a', shoe='#e8e8e8'),
 'joseph': man(48, .4, .2, .1, .60, 'short04', '#2c2826', cl=W, top=plain('#2a4a7a'), bottom='#2a4a7a', shoe='#1a1610', moustache='#2a2624'),
 'pixel': man(23, -.5, -.2, .1, .36, 'afro01', '#17100f', cl=C5, top=plain('#d8652a', tee='#e8e4d8'), bottom='#34405a', shoe='#dcdcdc', glasses=1),
}
if __name__ == '__main__':
    for n in H.A.names or PEOPLE: H.Proxy.C.clear(); H.build(n, PEOPLE[n])
