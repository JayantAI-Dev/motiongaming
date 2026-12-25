"""The people in Chai Rush: the queue at the stall, and Tara who pours.

Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0 assets).
Changes here: the right hand is closed loosely enough to hold a glass, saris come in other colours, and
some people wear a scarf-like gamcha or an apron painted on the shirt.

  python people.py --data /path/to/makehuman-data/package --out ../models [name ...]
"""
import os, importlib.util
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('humans', here + '/../../smash-adda/tools/humans.py'); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H)
srgb = H.srgb; mix = H.mix; jersey = H.jersey; checks = H.checks; track = H.track; IND = H.IND; HILL = H.HILL; EYE = H.EYE

# a glass is thicker than a racket handle: open the fist part of the way
hands0 = H.posehands
def posehands(v, grip):
    if not grip: return hands0(v, None)
    return hands0(v, None) * .26 + hands0(v, grip) * .74
H.posehands = posehands

def shirt(base, *, buttons=None, pocket=None, belt=None, shoulder=None, scarf=None, plaid=None, apron=None, stripes=None):
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; fr = P['nz'] > .1; out = plaid(P) if plaid else mix(P, base)
        def put(m, c): out[m] = srgb(c)
        if stripes: put(((P['x'] * 2.2) % 1) < stripes[1], stripes[0])
        if shoulder: put((np.abs(x) > .62) & (np.abs(x) < 1.0) & (y > .93), shoulder)
        if pocket: put((np.abs(np.abs(x) - .48) < .20) & (y > .56) & (y < .74) & fr, pocket); put((np.abs(np.abs(x) - .48) < .20) & (y > .70) & (y < .745) & fr, belt or pocket)
        if buttons: put((np.abs(x) < .018) & fr, buttons); put((np.hypot(x, ((y * 7) % 1 - .5) * .35) < .035) & fr, '#f3ecd8')
        if belt: put(y < .045, belt)
        if scarf: put((np.abs(np.abs(x) - .46 + (y - .5) * .12) < .15) & (y > .18), scarf[0]); put((np.abs(np.abs(x) - .46 + (y - .5) * .12) < .15) & (y > .18) & ((((P['y'] * 1.6) % 1) < .22)), scarf[1])
        if apron: put((np.abs(x) < .62) & (y < .72) & fr, apron)
        return out
    return f
def kurta(base, trim):
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; out = mix(P, base); fr = P['nz'] > .1
        out[(np.abs(x) < .13) & (y > .45) & fr] = srgb(trim); out[(np.abs(x) < .09) & (y > .48) & fr] = srgb(base)
        d = (((x * 5 + (np.floor(y * 9) % 2) * .5) % 1 - .5) ** 2 + ((y * 9) % 1 - .5) ** 2 < .012); out[d & (np.abs(x) > .16)] = srgb(trim); out[y < .06] = srgb(trim); return out
    return f

M = dict(clothes=['male_casualsuit04', 'shoes06']); S = dict(clothes=['male_casualsuit06', 'shoes01']); W = dict(clothes=['female_casualsuit01', 'shoes05'])
PEOPLE = {
 'tara':   dict(g=1, age=17, weight=-.1, height=0, race=IND, tone=.44, head=1.08, hair='Braid01', haircol='#1b110e', **W, top=shirt('#d9432f', apron='#1f6f5c'), bottom=track('#22304a', '#ffcf3f'), extra=dict(EYE)),
 'salim':  dict(g=0, age=39, weight=.35, muscle=.1, height=.05, race=IND, tone=.55, head=1.06, hair='short04', haircol='#17110f', **S, top=shirt('#a88a57', buttons='#8a6f42', pocket='#9a7d4c'), bottom='#5d5546', moustache='#17110f', stubble=.5, extra={**EYE, 'head/head-square': .3}),
 'pawar':  dict(g=0, age=47, weight=.85, muscle=.4, height=.15, race=IND, tone=.50, head=1.05, hair='short04', haircol='#1a1412', **S, top=shirt('#b3935c', buttons='#97794a', pocket='#a3844f', belt='#4a2412', shoulder='#7c1d1a'), bottom='#a08250', moustache='#120d0c', extra={**EYE, 'head/head-square': .6, 'stomach/stomach-tone-decr': .8}),
 'iyer':   dict(g=0, age=69, weight=0, muscle=-.5, height=0, race=IND, tone=.48, head=1.08, hair='short04', haircol='#d9d5cc', **S, top=shirt('#e9e4d4', buttons='#cfc8b2', scarf=('#8d3b2f', '#e0b04c')), bottom='#ded6c0', moustache='#d8d3c9', extra=dict(EYE)),
 'maushi': dict(g=1, age=54, weight=.5, muscle=-.2, height=-.3, race=IND, tone=.46, head=1.08, hair='ponytail01', haircol='#2a201d', clothes=['female_casualsuit02', 'shoes05'], top='#c9871f', bottom='#4c2468', sari=('#4c2468', '#1f7a5a', '#e3b04a'), bindi=1, extra={**EYE, 'mouth/mouth-angles-up': .3}),
 'zoya':   dict(g=1, age=20, weight=-.2, height=.05, race=IND, tone=.34, head=1.09, hair='long01', haircol='#24130f', **W, top=kurta('#f0b429', '#c4337a'), bottom=track('#c4337a', '#f0b429'), extra={**EYE, 'mouth/mouth-angles-up': .3}),
 'kabir':  dict(g=0, age=21, weight=-.3, height=.2, race=IND, tone=.42, head=1.09, hair='short01', haircol='#17100f', **M, top=jersey('#2f6fd6', '#f5efe0', '#ff7a3a', 'chest'), jeans=(.6, .65, .8), extra={**EYE, 'head/head-oval': .4}),
 'bhola':  dict(g=0, age=52, weight=-.25, muscle=.6, height=-.1, race=IND, tone=.72, head=1.06, hair='short04', haircol='#8f8a83', **S, top=shirt('#c2261d', buttons='#9a1a14', pocket='#ad1f18', scarf=('#efe6d2', '#c2261d')), bottom='#e2d8c0', moustache='#8f8a83', stubble=.35, extra=dict(EYE)),
 'rhea':   dict(g=1, age=24, weight=-.3, height=.15, race=IND, tone=.28, head=1.08, hair='bob01', haircol='#5b2a1c', **W, top=jersey('#ff5fa2', '#ffffff', '#35d0ba', 'yoke'), bottom=track('#17181d', '#ff5fa2'), blush='#d2514a', extra={**EYE, '*cheek/@-cheek-bones-out': .4}),
 'meena':  dict(g=1, age=34, weight=.1, height=0, race=IND, tone=.40, head=1.07, hair='long_alpha7', haircol='#1d1210', clothes=['female_casualsuit01', 'shoes05'], top=kurta('#0f8f8a', '#f2e6c8'), bottom='#20303a', bindi=1, extra=dict(EYE)),
 'dev':    dict(g=0, age=29, weight=.1, muscle=.6, height=.25, race=HILL, tone=.30, head=1.06, hair='short02', haircol='#1a1210', clothes=['male_casualsuit05', 'shoes03'], top=shirt('#2f3a2e', stripes=('#374536', .5), pocket='#e2762b'), bottom='#2a2c30', stubble=.7, extra={**EYE, 'chin/chin-prominent-more': .3}),
 'sethi':  dict(g=0, age=46, weight=.2, muscle=.1, height=.2, race=IND, tone=.30, head=1.05, hair='short02', haircol='#0f0b0b', clothes=['male_elegantsuit01', 'shoes02'], top='orig', bottom='jeans', moustache='#0f0b0b', extra={**EYE, 'head/head-invertedtriangular': .5, 'chin/chin-prominent-more': .4}),
}
if __name__ == '__main__':
    os.makedirs(H.A.out, exist_ok=True); srgb0 = H.srgb
    for n in (H.A.names or PEOPLE):
        p = PEOPLE[n]; H.Proxy.C.clear()
        if isinstance(p.get('sari'), tuple):      # the builder paints a white sari with a red and gold border; swap its three colours
            a, b, c = p['sari']; m = {'#efe6d2': a, '#a5161f': b, '#d9a441': c}; H.srgb = lambda h, m=m: srgb0(m.get(h, h))
        else: H.srgb = srgb0
        try: H.build(n, p)
        except Exception as e: print('FAILED', n, repr(e))
