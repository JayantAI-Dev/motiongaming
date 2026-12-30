"""The four faces on the radio, made with the face maker of Garuda Squadron (MakeHuman CC0 assets, Blender).
  python crew.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os
here = os.path.dirname(os.path.abspath(__file__)); src = open(here + '/../../garuda-squadron/tools/crew.py').read()
P = """PEOPLE = {
 'meher': dict(g=1, age=26, weight=-.05, muscle=.3, height=.1, race=IND, tone=.46, head=1.06, hair='ponytail01', haircol='#17100e', clothes=['male_worksuit01', 'shoes02'], top='#c8641e', bottom='#c8641e', extra={**EYE, 'mouth/mouth-angles-up': .5}, helm=('#1f8f3e', '#d8261c', '#f4c430')),
 'kaka': dict(g=0, age=63, weight=.3, muscle=.1, height=.0, race=IND, tone=.52, head=1.05, hair='short04', haircol='#b9b6b0', clothes=['male_casualsuit04', 'shoes02'], top='#5b6f86', bottom='#2a2f38', stubble=.3, extra={**EYE, 'mouth/mouth-angles-up': .5}),
 'savitri': dict(g=1, age=43, weight=.05, muscle=.2, height=.1, race=IND, tone=.50, head=1.05, hair='Wig_bun_blonde', haircol='#1d1613', clothes=['male_casualsuit06', 'shoes02'], top='#6c6a3c', bottom='#33351f', extra={**EYE, 'mouth/mouth-angles-up': .1}, headset=1),
 'rohan': dict(g=0, age=31, weight=.1, muscle=.4, height=.1, race=IND, tone=.42, head=1.05, hair='short02', haircol='#120d0c', clothes=['male_worksuit01', 'shoes02'], top='#274b7a', bottom='#274b7a', stubble=.2, extra={**EYE, 'mouth/mouth-angles-up': .3}, helm=('#e8edf2', '#1f5fae', '#f1ede2')),
}
BG = dict(meher=(.05, .20, .10), kaka=(.24, .15, .05), savitri=(.10, .17, .08), rohan=(.05, .12, .24))
"""
a = src.index('PEOPLE = {'); b = src.index('def srgb'); src = src[:a] + P + src[b:]; src = src.replace("{'tara': -.30, 'rao': .22, 'jojo': .30, 'cobra': -.42}", "{'meher': -.30, 'kaka': .24, 'savitri': .22, 'rohan': -.28}")
exec(compile(src, here + '/../../garuda-squadron/tools/crew.py', 'exec'), {'__name__': '__main__', '__file__': here + '/../../garuda-squadron/tools/crew.py'})
