"""The people of Push-Up Peak. Uses the character builder from Smash Adda (MakeHuman CC0 assets).
  python people.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]
src = src.replace("if px.name.startswith('shoes'):", "if px.name.startswith(('shoes', 'Winter', 'Ruck')):").replace("t = px.tex('diffuse').convert('RGB'); ", "t = (px.tex('diffuse') or px.tex('')).convert('RGB').resize((512, 512))").replace("if p.get('shoe'):", "if p.get(px.name, p.get('shoe')):").replace("l / 150", "l / max(24, np.percentile(l, 70))").replace("srgb(p['shoe'])", "srgb(p.get(px.name, p.get('shoe')))")
sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
one = H['posehands']
def both(v, grip): r, l = one(v, 'R'), one(v, 'L'); return np.where(v[:, :1] > 0, l, r)
H['posehands'] = both
srgb, KEEP, jpos = H['srgb'], H['KEEP'], H['jpos']
# climbing gloves are painted on the skin
skin0 = H['skin_tex']
def skin_tex(p, v, size=1024):
    im = skin0(p, v, size)
    if not p.get('sleeve'): return im
    im = np.asarray(im, float); body = H['F'][H['F'][:, 5] == 0]; q = body[:, 1:5]; w = H['FULLW']; hand = w[:, [KEEP.index('handL'), KEEP.index('handR')]].sum(1); wr = abs(jpos(v, 'wrist.L____head')[0]); tip = abs(jpos(v, 'finger3-3.L____head')[0])
    a, m = H['raster'](H['UV'][body[:, 6:10]], np.stack([np.abs(v[:, 0]), v[:, 1], v[:, 2], hand], 1)[q], size); x = a[..., 0]; k = m & (x > wr - .35); wv = 1 + H['rng'].normal(0, .035, (size, size, 1))
    arm = w[:, [KEEP.index(b) for b in ('foreL', 'foreR', 'armL', 'armR', 'claL', 'claR', 'handL', 'handR')]].sum(1); b2, _ = H['raster'](H['UV'][body[:, 6:10]], arm[:, None][q], size); fold = 1 + .10 * np.sin(x[..., None] * 9 + a[..., 1:2] * 5) * np.sin(a[..., 2:3] * 7 + 1); ks = m & (b2[..., 0] > .5); im[ks] = (srgb(p['sleeve']) * wv * fold)[ks]
    if not p.get('gloves'): return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
    im[k] = (srgb(p['gloves']) * wv)[k]; k2 = m & (x > wr - .35) & (x < wr - .05); im[k2] = (srgb(p['glove2']) * wv)[k2]; k3 = k & (a[..., 3] > .9) & (((x - wr) * 9 % 1) < .16) & (x > wr + .35); im[k3] = (srgb(p['gloves']) * .62 * wv)[k3]
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
H['skin_tex'] = skin_tex
mix = H['mix']; E, HILL, IND = H['EYE'], H['HILL'], H['IND']
def shell(c, yoke, zipc):         # a mountain jacket: coloured shoulders, a zip, quilted lines and a hem band
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; s = (np.abs((y * 7.5) % 1 - .5) > .46) & (y < .80); o = mix(P, c, (y > .74, yoke), ((np.abs(x) < .035) & (P['nz'] > 0), zipc), (np.abs(y - .74) < .014, zipc)); o = np.array(o, float); o[s] *= .70; return o
    return f
def pants(c, belt, loop):         # trousers with the climbing harness over them
    def f(P):
        d = P['hip'] - P['y']; a = np.abs(P['x'] / P['w']); o = np.array(mix(P, c, ((d > -.9) & (d < -.1), belt), ((d > 1.75 + .5 * (1 - a)) & (d < 2.25 + .5 * (1 - a)), loop), ((d > 4.6) & (d < 5.9) & (P['nz'] > .2), loop)), float); return o
    return f
R = dict; J = H['jersey']
W = ['female_casualsuit01', 'WinterBoots', 'Rucksack1']; M = ['male_casualsuit04', 'WinterBoots', 'Rucksack1']
PEOPLE = {
 'nima':   R(g=1, age=17, weight=-.15, muscle=.35, height=.15, race=HILL, tone=.34, head=1.08, hair='ponytail01', haircol='#120d0c', clothes=W, top=shell('#e2452c', '#f6b52e', '#22304a'), bottom=pants('#26364f', '#f6b52e', '#11182a'), WinterBoots='#3a2c26', Rucksack1='#f6b52e', sleeve='#f6b52e', gloves='#23262d', glove2='#e2452c', blush='#c4442f', extra={**E, 'mouth/mouth-angles-up': .3}),
 'tenzin': R(g=0, age=18, weight=-.1, muscle=.5, height=.1, race=HILL, tone=.38, head=1.08, hair='short02', haircol='#120d0c', clothes=M, top=shell('#1c8fa8', '#f6b52e', '#13202e'), bottom=pants('#2a2f3b', '#f6b52e', '#10141c'), WinterBoots='#3a2c26', Rucksack1='#f6b52e', sleeve='#f6b52e', gloves='#23262d', glove2='#1c8fa8', blush='#c4442f', extra={**E, 'mouth/mouth-angles-up': .3}),
 'vik':    R(g=0, age=27, weight=-.05, muscle=.9, height=.15, race=IND, tone=.34, head=1.05, hair='short04', haircol='#1a1210', clothes=M, top=shell('#e4e7ee', '#1b1e26', '#35d6ff'), bottom=pants('#15171d', '#5af0ff', '#2a2e38'), WinterBoots='#17181d', Rucksack1='#2b2f3a', sleeve='#1b1e26', gloves='#0e0f13', glove2='#5af0ff', stubble=.35, extra={**E, 'chin/chin-prominent-more': .4}),
 'dolma':  R(g=1, age=66, weight=.25, muscle=.2, height=-.15, race=HILL, tone=.40, head=1.09, hair='Wig_bun_blonde', haircol='#cfcac4', clothes=['female_casualsuit01', 'WinterBoots'], top=J('#6e1f33', '#e0a53a', '#e0a53a', 'hoops'), sleeve='#6e1f33', bottom=H['track']('#2b2536', '#e0a53a'), blush='#c4442f', extra={**E, 'mouth/mouth-angles-up': .5, 'head/head-round': .4}),
 'pemba':  R(g=0, age=9, weight=.15, height=0, race=HILL, tone=.36, head=1.10, hair='short01', haircol='#120d0c', clothes=['male_casualsuit04', 'shoes06'], top=J('#3f9a5a', '#f7e6b0', '#f7e6b0', 'chest'), sleeve='#3f9a5a', bottom=H['track']('#3a4a6a', '#f7e6b0'), blush='#d2452c', extra={**E, 'mouth/mouth-angles-up': .5}),
}
for n in names or PEOPLE: H['build'](n, PEOPLE[n])
