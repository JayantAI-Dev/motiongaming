"""The five faces of the story. Uses the character builder from Smash Adda (MakeHuman CC0 assets) and the camera of Lehar Rush's portraits.
  python faces.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os
here = os.path.dirname(os.path.abspath(__file__)); src = open(here + '/../../lehar-rush/tools/faces.py').read(); names = sys.argv[3:]; sys.argv = sys.argv[:3]; a, b = src.split('PEOPLE = {')[0], src.split('def shot(n):')[1].split('for n in names or PEOPLE:')[0]
exec(compile(a.replace('os.path.abspath(__file__)', repr(here + '/../../lehar-rush/tools/faces.py')), 'faces', 'exec'))
PEOPLE = {
 'meher': dict(g=1, age=22, weight=-.1, muscle=.35, height=.05, race=IND, tone=.46, head=1.07, hair='Braid01', haircol='#17100e', clothes=['male_worksuit01', 'shoes02'], top='#1d3f7a', bottom='#1d3f7a', extra={**EYE, 'mouth/mouth-angles-up': .5}),
 'babu': dict(g=0, age=66, weight=.3, muscle=.1, height=0, race=IND, tone=.52, head=1.06, hair='short04', haircol='#c9c5bd', clothes=['male_casualsuit06', 'shoes02'], top='#f2f0ea', bottom='#2a2a30', moustache='#bdb8b0', extra={**EYE, 'mouth/mouth-angles-up': .4}),
 'gopi': dict(g=0, age=19, weight=-.25, muscle=.4, height=.1, race=IND, tone=.62, head=1.09, hair='afro01', haircol='#15100f', clothes=['male_worksuit01', 'shoes02'], top='#8a2f1c', bottom='#2a2320', extra={**EYE, 'mouth/mouth-angles-up': .8}),
 'dolma': dict(g=1, age=38, weight=.05, muscle=.3, height=.05, race=H.get('HILL', IND), tone=.34, head=1.06, hair='ponytail01', haircol='#120d0c', clothes=['male_casualsuit06', 'shoes02'], top='#b8431f', bottom='#2a1a16', extra={**EYE, 'mouth/mouth-angles-up': .4}),
 'khanna': dict(g=0, age=47, weight=.35, muscle=.3, height=.15, race=IND, tone=.38, head=1.05, hair='short01', haircol='#1c1614', clothes=['male_casualsuit06', 'shoes02'], top='#20242c', bottom='#101214', extra={**EYE, 'head/head-square': .5}),
}
BG = dict(meher=(.10, .25, .46), babu=(.42, .24, .08), gopi=(.40, .14, .05), dolma=(.10, .32, .26), khanna=(.06, .07, .10)); SIDE = dict(meher=-.28, babu=.20, gopi=.30, dolma=-.36, khanna=.40)
exec(compile('def shot(n):' + b.replace("{'nila': -.28, 'mausi': .20, 'zubin': .30, 'kaveri': -.36, 'ranvir': .40}[n]", 'SIDE[n]').replace("'ranvir'", "'khanna'").replace("'mausi'", "'babu'"), 'shot', 'exec'))
for n in names or PEOPLE:
    if not os.path.exists(f'{tmp}/{n}.glb'): H['build'](n, PEOPLE[n])
    shot(n)
