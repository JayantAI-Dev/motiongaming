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
W, C2, C4, C5, C6 = (['male_worksuit01', 'shoes02'], ['male_casualsuit02', 'shoes02'], ['male_casualsuit04', 'shoes03'], ['male_casualsuit05', 'shoes03'], ['male_casualsuit06', 'shoes02']); BD = '#5a2f22'
def man(age, w, m, h, tone, hair='short04', hc='#120d0c', cl=C6, top='#24262a', bottom='#1c1e22', shoe='#14110f', race=IND, **k): x = k.pop('x', {}); return R(g=0, age=age, weight=w, muscle=m, height=h, race=race, tone=tone, head=1.02, hair=hair, haircol=hc, clothes=cl, top=top, bottom=bottom, shoe=shoe, extra={**E, **x}, **k)
def woman(age, w, h, tone, hair='Braid01', hc='#120c0d', cl=('female_casualsuit01', 'shoes05'), top='#a83a4a', bottom='#26304a', shoe='#2a1c18', race=IND, **k): x = k.pop('x', {}); return R(g=1, age=age, weight=w, muscle=k.pop('m', 0), height=h, race=race, tone=tone, head=1.03, hair=hair, haircol=hc, clothes=list(cl), top=top, bottom=bottom, shoe=shoe, extra={**E, **x}, **k)
PEOPLE = {
 'g1': man(31, .1, .5, .1, .48, cl=C6, top=plain('#2a2c2e', BD), bottom='#2b2a26', shoe='#17140f', stubble=.5, x={'head/head-square': .4}),
 'g2': man(29, -.15, .35, .15, .40, 'short02', cl=C6, top=plain('#4a4636', BD), bottom='#2a2c2a', shoe='#17140f', stubble=.5),
 'g3': man(39, .45, .7, .3, .56, cl=C6, top=plain('#3a3c2e', BD, camo=['#24261c', '#50503a', '#1a1b15']), bottom='#2c2d24', shoe='#17140f', moustache='#0f0b0a', stubble=.4, x={'head/head-square': .7}),
 'g4': man(33, .0, .4, .0, .36, 'short01', cl=C6, top=plain('#3d342b', BD), bottom='#26282a', shoe='#17140f', race=HILL, stubble=.3),
 'khanjar': man(38, -.1, .7, .4, .42, 'short02', cl=C6, top=plain('#1d1e21'), bottom='#2a2824', shoe='#14110e', stubble=.8, moustache='#0f0b0a', x={'head/head-rectangular': .7, '*cheek/@-cheek-bones-out': .7}),
 'dhamaka': man(46, .8, .8, .45, .58, 'short04', cl=C6, top=plain('#45432f', camo=['#2b2c1f', '#5a573f', '#1f2017']), bottom='#2a2b20', shoe='#17140f', moustache='#0c0908', stubble=.6, x={'head/head-square': .5}),
 'sannata': woman(35, -.3, .4, .38, 'short03', m=.6, cl=('male_casualsuit06', 'shoes02'), top=plain('#1c2024'), bottom='#1b1d20', shoe='#0c0c0e', x={'*cheek/@-cheek-bones-out': .7}),
 'ustad': man(60, 0, .6, .3, .44, 'short04', '#a9a6a0', cl=C6, top=plain('#33382b', buttons='#15170f'), bottom='#2a2d24', shoe='#17140f', moustache='#b4b0a8', stubble=.5, x={'*cheek/@-cheek-bones-out': .5}),
 'bhaloo': man(43, .55, .9, .5, .52, 'short04', cl=C6, top=plain('#474a36', camo=['#2c3024', '#5f5c44', '#1f2219']), bottom='#3f4232', shoe='#2a241c', moustache='#0f0b0a', stubble=.6, x={'head/head-square': .6}),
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
