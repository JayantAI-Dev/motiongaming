"""The people in Box Baazi. Uses the character builder made for Smash Adda (../../smash-adda/tools/humans.py, MakeHuman CC0
assets) and the shorts from Safe Hands. Cloth textures are neutral: red channel = shirt shading, blue channel = trouser shading.
The game paints team colours, slogans and numbers on top in a shader (js/kit.js), so one model can play for any team.

  python people.py --data /path/to/makehuman-data/package --out ../models [name ...]
"""
import os, importlib.util
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('sh', here + '/../../safe-hands/tools/people.py'); S = importlib.util.module_from_spec(sp); sp.loader.exec_module(S)
H = S.H; R = dict; IND, HILL, E = H.IND, H.HILL, H.EYE
M = ['male_casualsuit04', 'shoes06']; W = ['female_casualsuit01', 'shoes06']
K = R(top='#f00000', bottom='#0000f0')
ME = '#6e4a34'
PEOPLE = {
 # the Night Shift
 'zoya':   R(K, g=1, age=23, weight=-.12, muscle=.35, height=.18, race=IND, tone=.40, head=1.09, hair='ponytail01', haircol='#1b110e', clothes=W, shoe='#f4f4f0', long=1, extra={**E, 'mouth/mouth-angles-up': .3}),
 'kavya':  R(K, g=1, age=29, weight=-.05, muscle=.3, height=.10, race=IND, tone=.52, head=1.08, hair='Wig_bun_blonde', haircol='#15100f', clothes=W, shoe='#ff7a4d', long=1, extra={**E, '*cheek/@-cheek-bones-out': .3}),
 'reddy':  R(K, g=0, age=36, weight=.95, muscle=.2, height=.12, race=IND, tone=.56, head=1.06, hair='short04', haircol='#17110f', clothes=M, shoe='#dfe6ea', moustache='#17110f', extra={**E, 'head/head-round': .7, 'stomach/stomach-tone-decr': .7, '*cheek/@-cheek-volume-inflate': .5}),
 'bunny':  R(K, g=0, age=19, weight=-.45, height=.20, race=IND, tone=.38, head=1.10, hair='afro01', haircol='#191010', clothes=M, shoe='#d8ff3c', extra={**E, 'head/head-invertedtriangular': .3}),
 'sameer': R(K, g=0, age=27, weight=.0, muscle=.7, height=.18, race=IND, tone=.46, head=1.06, hair='short02', haircol='#17100f', clothes=M, shoe='#2b2f3a', long=1, stubble=.5, extra={**E, 'head/head-square': .3}),
 # the others
 'karan':  R(K, g=0, age=28, weight=-.08, muscle=.55, height=.16, race=IND, tone=.28, head=1.06, hair='short01', haircol='#2a1a12', clothes=M, shoe='#ffffff', long=1, extra={**E, 'chin/chin-prominent-more': .4}),
 'vani':   R(K, g=1, age=31, weight=.05, muscle=.6, height=.16, race=IND, tone=.60, head=1.06, hair='Braid01', haircol='#120c0c', clothes=W, shoe='#ffd23f', long=1, extra={**E}),
 'deepu':  R(K, g=0, age=41, weight=.55, muscle=.6, height=.02, race=IND, tone=.50, head=1.06, hair='short03', haircol='#1c1715', clothes=M, shoe='#30343a', moustache='#17110f', extra={**E, 'head/head-square': .6}),
 'sultan': R(K, g=0, age=30, weight=.18, muscle=.95, height=.30, race=IND, tone=.42, head=1.04, hair='short02', haircol='#120d0c', clothes=M, shoe='#d8b25a', long=1, stubble=.8, moustache='#120d0c', extra={**E, 'chin/chin-prominent-more': .4, 'head/head-rectangular': .4}),
 'tenzin': R(K, g=0, age=24, weight=-.1, muscle=.5, height=.06, race=HILL, tone=.28, head=1.09, hair='short04', haircol='#120d0c', clothes=M, shoe='#e9e4da', long=1, extra={**E}),
 'nikhat': R(K, g=1, age=22, weight=-.2, muscle=.4, height=.10, race=IND, tone=.34, head=1.08, hair='long01', haircol='#2a1710', clothes=W, shoe='#19c2d4', long=1, extra={**E, '*cheek/@-cheek-bones-out': .4}),
 'imran':  R(K, g=0, age=58, weight=.3, muscle=.1, height=.05, race=IND, tone=.48, head=1.07, hair='short04', haircol='#b9b4ac', clothes=M, shoe='#2a2320', moustache='#6f6a64', sat=.92, long=1, extra={**E, 'stomach/stomach-tone-decr': .4, 'mouth/mouth-angles-up': .2}),
 # for "My player": faces nobody in the story has. Light skin and mid-brown hair, because the game tints both darker (js/me.js)
 'me1':    R(K, g=1, age=24, weight=-.1, muscle=.45, height=.14, race=IND, tone=.24, head=1.09, hair='bob01', haircol=ME, clothes=W, shoe='#f4f4f0', long=1, extra={**E, 'head/head-oval': .5, 'mouth/mouth-angles-up': .2}),
 'me2':    R(K, g=1, age=27, weight=.12, muscle=.5, height=.10, race=IND, tone=.24, head=1.08, hair='curly2', haircol=ME, clothes=W, shoe='#ffffff', long=1, extra={**E, 'head/head-round': .6}),
 'me3':    R(K, g=1, age=20, weight=-.2, muscle=.5, height=.42, race=HILL, tone=.24, head=1.09, hair='ponytail01', haircol=ME, clothes=W, shoe='#ff7a4d', long=1, extra={**E, '*cheek/@-cheek-bones-out': .4}),
 'me4':    R(K, g=1, age=33, weight=.45, muscle=.3, height=.08, race=IND, tone=.24, head=1.07, hair='long01', haircol=ME, clothes=W, shoe='#d8ff3c', long=1, extra={**E, '*cheek/@-cheek-volume-inflate': .4}),
 'me5':    R(K, g=0, age=22, weight=-.2, muscle=.55, height=.18, race=IND, tone=.24, head=1.08, hair='Harvey_Hawk1', haircol=ME, clothes=M, shoe='#ffffff', long=1, extra={**E, 'head/head-oval': .4}),
 'me6':    R(K, g=0, age=29, weight=.02, muscle=.8, height=.18, race=IND, tone=.24, head=1.06, hair='short01', haircol=ME, clothes=M, shoe='#2b2f3a', long=1, stubble=.95, moustache='#2a1c14', extra={**E, 'head/head-square': .5}),
 'me7':    R(K, g=0, age=26, weight=.1, muscle=.4, height=.12, race=HILL, tone=.24, head=1.08, hair='short04', haircol=ME, clothes=M, shoe='#19c2d4', long=1, extra={**E, 'head/head-round': .4}),
 'me8':    R(K, g=0, age=35, weight=.7, muscle=.4, height=.14, race=IND, tone=.24, head=1.06, hair='short02', haircol=ME, clothes=M, shoe='#f4f4f0', long=1, stubble=.6, extra={**E, 'stomach/stomach-tone-decr': .5, '*cheek/@-cheek-volume-inflate': .3}),
}
# both hands closed: everyone here holds a bat, a ball or a fist
pose0 = H.posehands
def fists(v, grip): L, R_ = pose0(v, 'L'), pose0(v, 'R'); return H.np.where(v[:, :1] > 0, L, R_)
H.posehands = fists
if __name__ == '__main__':
    for n in H.A.names or PEOPLE:
        p = PEOPLE[n]; H.Proxy.C.clear()
        if not p.get('long'): S.shorts(H.Proxy('clothes', p['clothes'][0]), .36)
        S.lowshoe(H.Proxy('clothes', p['clothes'][1]))
        H.build(n, p)
