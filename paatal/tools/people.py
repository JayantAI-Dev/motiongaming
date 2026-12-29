"""Veer, Tara, Dada and Bakshi. Uses the character builder from Smash Adda (MakeHuman CC0 assets).
  python people.py /path/to/makehuman-data/package out_dir [name ...]
  python people.py /path/to/makehuman-data/package out_dir faces img_dir   portraits, rendered from those files
Veer gets bones for his fingers, so that his hands can close round ropes, roots and ledges."""
import sys, os, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]; os.makedirs(out, exist_ok=True)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]
FI = ['fa', 'fb', 'fc', 'ta', 'tb']
def rep(a, b):
    global src; assert a in src, a; src = src.replace(a, b)
rep("'thighR', 'shinR', 'footR']", "'thighR', 'shinR', 'footR'] + [f + s for s in 'LR' for f in %r]" % FI)
rep("thighR='hips', shinR='thighR', footR='shinR')", "thighR='hips', shinR='thighR', footR='shinR'); PAR.update({k + s: v + s for s in 'LR' for k, v in dict(fa='hand', fb='fa', fc='fb', ta='hand', tb='ta').items()})")
rep("def reduce_name(n):", "for s in 'LR': JP.update({k + s: f'finger{v}.{s}____head' for k, v in dict(fa='3-1', fb='3-2', fc='3-3', ta='1-1', tb='1-2').items()})\ndef reduce_name(n):")
rep("    m = [('root', 'hips')", "    if b.startswith('finger') and s: f, k = b[6:].split('-'); return ({'1': 'ta', '2': 'tb', '3': 'tb'} if f == '1' else {'1': 'fa', '2': 'fb', '3': 'fc'})[k] + s\n    m = [('root', 'hips')")
rep("dele |= px.dele\n", "dele |= px.dele & ~BARE(v, nm)\n"); rep("        fv = px.fit(v, bs)\n        if px.name", "        fv = ROLL(px.fit(v, bs), v, px.name)\n        if px.name")
rep("palm=(off + pn * .018).tolist()", "hands=HANDS(v), palm=(off + pn * .018).tolist()")
sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
J, T, IND, EYE, jp = H['jersey'], H['track'], H['IND'], H['EYE'], H['jpos']; H['posehands'] = lambda v, g: v
def fore(x, v, s):       # how far down the forearm (0 elbow, 1 wrist), and distance from its axis
    a, b = jp(v, f'lowerarm01.{s}____head'), jp(v, f'wrist.{s}____head'); d = b - a; l = np.linalg.norm(d); d /= l; t = (x - a) @ d / l; c = a + np.outer(t * l, d); return t, c, a, d, l
CUT = .30
def BARE(v, nm):
    if nm != 'male_casualsuit01': return np.zeros(len(v), bool)
    m = np.zeros(len(v), bool)
    for s, g in (('L', 1), ('R', -1)): t, c, *_ = fore(v, v, s); m |= (t > CUT - .12) & (v[:, 0] * g > 0) & (np.linalg.norm(v - c, axis=1) < 1.6)
    return m
def ROLL(f, v, nm):       # sleeves rolled up: everything below the cut is folded back into three turns of cloth
    if nm != 'male_casualsuit01': return f
    f = f.copy()
    for s, g in (('L', 1), ('R', -1)):
        t, c, a, d, l = fore(f, v, s); k = (t > CUT) & (f[:, 0] * g > 0) & (np.linalg.norm(f - c, axis=1) < 1.6); e = np.clip((t[k] - CUT) / (1.02 - CUT), 0, 1); r = f[k] - c[k]; rl = np.linalg.norm(r, axis=1, keepdims=True); base = .56 * (1 - .0 * e)[:, None]; bulge = (.10 + .05 * np.abs(np.sin(e * np.pi * 3)))[:, None] * np.sin(np.clip(e, 0, 1) * np.pi)[:, None]; tt = CUT + np.where(e < .5, e * .28, .28 - e * .28); rr = np.maximum(rl, base * .9) * .5 + base * .5
        f[k] = a + np.outer(tt * l, d) + r / np.maximum(rl, 1e-6) * (rr + bulge)
    return f
def HANDS(v):
    o = {}
    for s in 'LR':
        P = lambda n, e='head': jp(v, f'{n}.{s}____{e}'); al = P('finger3-1') - P('wrist'); al /= np.linalg.norm(al); ax = P('finger5-1') - P('finger2-1'); ax -= al * (ax @ al); ax /= np.linalg.norm(ax); n = np.cross(al, ax); n /= np.linalg.norm(n); body = np.array([-1 if s == 'L' else 1, -.6, .2]); n = n if n @ body > 0 else -n; sg = 1.0 if np.cross(ax, al) @ n > 0 else -1.0
        o[s] = dict(al=al.tolist(), ax=(ax * sg).tolist(), n=n.tolist(), palm=((P('finger3-1') * .7 + P('wrist') * .3 - P('wrist')) * .1).tolist(), len=float(np.linalg.norm(P('finger3-3', 'tail') - P('wrist')) * .1), th=((P('finger1-2') - P('finger1-1')) / np.linalg.norm(P('finger1-2') - P('finger1-1'))).tolist())
    return o
H.update(BARE=BARE, ROLL=ROLL, HANDS=HANDS)
rng = np.random.default_rng(2)
def shirt(P):            # sun-bleached cotton, dust at the hem and on the shoulders, braces of a rope-maker's boy
    y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); o = H['mix'](P, '#d6c59c'); g = H['srgb']; w = np.clip(1 - y * 2.2, 0, 1) * .35 + np.clip((np.abs(P['x'] / P['w']) - 1.0) * .5, 0, .3); w = w[..., None] * (.6 + .8 * rng.random(y.shape + (1,))); o = o * (1 - w) + g('#8d7448') * w; b = (y < .035); o[b] = g('#3a2415'); return o
def trous(P): y = P['y']; o = H['mix'](P, '#5a4a35'); k = np.clip(1 - (y + 8) / 5.5, 0, 1)[..., None] * .5; return o * (1 - k) + H['srgb']('#8a7550') * k
C = dict(clothes=['male_casualsuit04', 'shoes02'])
PEOPLE = {
 'veer':   dict(g=0, age=24, weight=-.12, muscle=.55, height=.22, race=IND, tone=.56, head=1.03, hair='short02', haircol='#15100e', clothes=['male_casualsuit01', 'shoes01'], shoe='#4a2e1a', top=shirt, bottom=trous, stubble=.30, mood=.15, extra={**EYE, 'chin/chin-prominent-more': .25, '*cheek/@-cheek-bones-out': .25}),
 'tara':   dict(g=1, age=21, weight=-.15, muscle=.2, height=0, race=IND, tone=.44, head=1.07, hair='Braid01', haircol='#17100e', top=J('#c2592b', '#f0d9a8', '#7a2c12', 'yoke'), bottom='#2a3340', bindi=1, mood=.4, extra={**EYE, 'mouth/mouth-angles-up': .3}, **C),
 'dada':   dict(g=0, age=70, weight=.05, muscle=-.2, height=0, race=IND, tone=.54, head=1.06, hair='short04', haircol='#d6d1c8', top='#e9e1cc', bottom='#6b6250', moustache='#e2ddd3', stubble=0, mood=.4, extra={**EYE, 'mouth/mouth-angles-up': .3}, clothes=['male_casualsuit06', 'shoes01']),
 'bakshi': dict(g=0, age=49, weight=.55, muscle=.3, height=.1, race=IND, tone=.34, head=1.05, hair='short04', haircol='#1a1512', top='orig', bottom='#26241f', moustache='#120d0c', mood=-.1, extra={**EYE, 'head/head-square': .6, '*cheek/@-cheek-volume-inflate': .5}, clothes=['male_casualsuit05', 'shoes03']),
}
BG = dict(veer=(.06, .20, .20), tara=(.36, .20, .05), dada=(.10, .22, .10), bakshi=(.30, .04, .02))
def shot(n, img):
    import bpy, mathutils
    from PIL import Image
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{out}/{n}.glb'); sc = bpy.context.scene; ms = [o for o in sc.objects if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ms: e = o.evaluated_get(dg); m = e.to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    body = max(P, key=len); hd = body[body[:, 2] > body[:, 2].max() - .20]; hx, hy = ((hd.max(0) + hd.min(0)) / 2)[:2]; hz = body[:, 2].max() - .115; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 100; t = mathutils.Vector((hx, hy, hz - .06)); cam.location = t + mathutils.Vector(({'veer': .34, 'bakshi': -.36, 'tara': -.28}.get(n, .24), -1.08, -.12 if n == 'bakshi' else .02)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.0, -1.2, .8), 19, .5, (1, .86, .70)); light((1.2, .5, .5), 34, .4, (1, .50, .25) if n != 'dada' else (.25, .45, 1)); light((1.3, -.8, -.1), 5, 1.2, (.7, .8, 1)); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.85, .88, .95, 1); b.inputs[1].default_value = .28; sc.render.film_transparent = True
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 288; sc.view_settings.exposure = .75; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'/tmp/face-{n}.png'; bpy.ops.render.render(write_still=True)
    y, x = np.mgrid[0:288, 0:288] / 287; k = np.clip(1.25 - 1.1 * y + .35 * x, 0, 2)[..., None]; bg = Image.fromarray((np.clip((np.array(BG[n]) * k) ** (1 / 2.2), 0, 1) * 255).astype('uint8')).convert('RGBA'); Image.alpha_composite(bg, Image.open(f'/tmp/face-{n}.png').convert('RGBA')).convert('RGB').save(f'{img}/f-{n}.webp', quality=88)
if __name__ == '__main__':
    if names[:1] == ['faces']:
        for n in names[2:] or PEOPLE: shot(n, names[1])
    else:
        for n in names or PEOPLE: H['build'](n, PEOPLE[n])
