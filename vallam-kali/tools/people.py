"""The people of Vallam Kali. Uses the character builder from Smash Adda (MakeHuman CC0 assets).
  python people.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]
sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
one = H['posehands']
def both(v, grip):          # both hands closed: they hold oars, not rackets
    r, l = one(v, 'R'), one(v, 'L'); return np.where(v[:, :1] > 0, l, r)
H['posehands'] = both
J, T, E, IND, EYE, build = H['jersey'], H['track'], H['EYE'], H['IND'], H['EYE'], H['build']
def sariC(base, bord, blouse):
    return lambda P: H['mix'](P, base, ((P['y'] < P['hip'] - 5.2), bord), ((np.abs(P['x'] / P['w'] * .9 - (P['y'] - P['hip']) / (P['sh'] - P['hip']) + .15) < .10) & (P['nz'] > 0), bord))
PEOPLE = {
 'ammu': dict(g=1, age=15, weight=-.15, height=.05, race=IND, tone=.50, head=1.10, hair='Braid01', haircol='#140d0b', clothes=['female_casualsuit01', 'shoes06'], top=J('#f4ecd6', '#0e7a5a', '#d6a02c', 'yoke'), bottom=T('#0e5f49', '#d6a02c'), extra={**EYE, 'mouth/mouth-angles-up': .3}),
 'appo': dict(g=0, age=70, weight=.0, muscle=-.2, height=-.1, race=IND, tone=.62, head=1.08, hair='short04', haircol='#e3dfd8', clothes=['male_casualsuit06', 'shoes01'], top='#f6f2e6', bottom='#f2ecda', moustache='#e6e2da', stubble=.0, extra={**EYE, '*eyes/@-eye-size-big': .5}),
 'varkey': dict(g=0, age=44, weight=.65, muscle=.5, height=.15, race=IND, tone=.50, head=1.06, hair='short01', haircol='#120d0c', clothes=['male_casualsuit06', 'shoes02'], top=J('#14151b', '#c9992e', '#c9992e', 'sash'), bottom=T('#101116', '#c9992e'), moustache='#120d0c', stubble=.25, extra={**EYE, 'head/head-square': .5, '*eyes/@-eye-size-big': .3}),
 'biju': dict(g=0, age=17, weight=.55, height=-.05, race=IND, tone=.60, head=1.10, hair='short02', haircol='#15100e', clothes=['male_casualsuit04', 'shoes06'], top=J('#ef8a1d', '#0e7a5a', '#ffffff', 'hoops'), bottom=T('#27406b', '#f2f2f2'), extra={**EYE, 'head/head-round': .7, 'mouth/mouth-angles-up': .4}),
 'rower': dict(g=0, age=26, weight=-.05, muscle=.75, height=0, race=IND, tone=.66, head=1.06, hair='short02', haircol='#120e0c', clothes=['male_casualsuit04'], top='#ffffff', bottom='#f3efe2', stubble=.2, extra=dict(EYE)),
 'woman': dict(g=1, age=30, weight=.15, height=-.1, race=IND, tone=.55, head=1.08, hair='ponytail01', haircol='#140d0b', clothes=['female_casualsuit02'], top='#ffffff', bottom='#ffffff', extra=dict(EYE)),
}
if __name__ == '__main__':
    for n in names or PEOPLE: build(n, PEOPLE[n])
