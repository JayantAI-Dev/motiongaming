"""The riders and their portraits. Uses the character builder from Smash Adda (MakeHuman CC0 assets).
  python people.py /path/to/makehuman-data/package out_dir [name ...]      then pack.py from Box Baazi shrinks the files
  python people.py /path/to/makehuman-data/package out_dir faces img_dir   portraits, rendered from those files"""
import sys, os, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]; os.makedirs(out, exist_ok=True)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]
sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
one = H['posehands']
def both(v, grip): r, l = one(v, 'R'), one(v, 'L'); return np.where(v[:, :1] > 0, l, r)      # both hands closed round a handlebar
H['posehands'] = both; J, T, IND, EYE = H['jersey'], H['track'], H['IND'], H['EYE']
def leather(base, a, b, back=True):       # riding jacket: zip, quilted shoulders, a band across chest and back, stripes on the sleeves
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; ax = np.abs(x); fr = P['nz'] > 0
        L = [((y > .58) & (y < .74) & (ax < 1.25), a), ((y > .755) & (y < .785) & (ax < 1.25), b), ((y > .535) & (y < .565) & (ax < 1.25), b), ((ax < .035) & fr, '#b9bcc2'), ((ax < .10) & (ax > .06) & fr, '#0c0c0e'), (((y * 26) % 1 < .16) & (y > .82) & (ax < 1.2), '#0c0c0e'), ((ax > 1.45) & (ax < 1.72), a), ((ax > 1.76) & (ax < 1.82), b), (y < .06, '#0c0c0e')]
        if back: L.append(((np.hypot(x * 1.1, (y - .36) * 1.5) < .24) & ~fr, a))
        return H['mix'](P, base, *L)
    return f
def khaki(P):
    y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; ax = np.abs(x); fr = P['nz'] > 0
    return H['mix'](P, '#a88a58', ((y < .11), '#3a2114'), ((y < .11) & (ax < .12) & fr, '#c9a24a'), ((np.abs(y - .35 - x * .5) < .045) & (ax < 1.2), '#3a2114'), ((ax < .03) & fr, '#8a6f42'), ((ax > .35) & (ax < .75) & (y > .6) & (y < .78) & fr, '#99794a'), ((y > .93) & (ax > .6) & (ax < 1.2), '#7c1a1a'))
C = dict(clothes=['male_casualsuit04', 'shoes02'])
PEOPLE = {
 'zoya':   dict(g=1, age=22, weight=-.15, muscle=.5, height=.10, race=IND, tone=.55, head=1.07, hair='ponytail01', haircol='#1a1210', shoe='#1a1412', top=leather('#7c1d18', '#f1e8d6', '#16110f'), bottom=T('#1e2430', '#7c1d18'), extra={**EYE, '*cheek/@-cheek-bones-out': .3, 'mouth/mouth-angles-up': .35}, **C),
 'gunda':  dict(g=0, age=31, weight=.35, muscle=.75, height=.15, race=IND, tone=.42, head=1.04, hair='short04', haircol='#0f0c0c', shoe='#101010', top=leather('#d9d6d0', '#5a5a5e', '#26262a'), bottom=T('#23262c', '#3a3d44'), stubble=.35, extra={**EYE, 'head/head-square': .5}, **C),
 'chhori': dict(g=1, age=27, weight=-.05, muscle=.55, height=.05, race=IND, tone=.50, head=1.06, hair='ponytail01', haircol='#2a1512', shoe='#101010', top=leather('#d9d6d0', '#5a5a5e', '#26262a'), bottom=T('#23262c', '#3a3d44'), extra={**EYE, '*cheek/@-cheek-bones-out': .5}, **C),
 'rudra':  dict(g=0, age=38, weight=.20, muscle=.95, height=.42, race=IND, tone=.36, head=1.03, hair='short04', haircol='#0c0a0a', shoe='#0c0c0c', top=leather('#141416', '#b8902c', '#8c1512'), bottom=T('#101114', '#b8902c'), moustache='#0d0a0a', stubble=.75, extra={**EYE, 'head/head-square': .7, 'chin/chin-prominent-more': .5}, **C),
 'damini': dict(g=1, age=41, weight=.05, muscle=.6, height=.18, race=IND, tone=.50, head=1.05, hair='ponytail01', haircol='#17110f', shoe='#3a2114', top=khaki, bottom='#a88a58', extra={**EYE, '*cheek/@-cheek-bones-out': .4}, **C),
 'mamu':   dict(g=0, age=60, weight=.50, muscle=.25, height=-.05, race=IND, tone=.52, head=1.07, hair='short04', haircol='#c4bfb8', shoe='#2a2018', top=H['checks']('#39506a', '#22303f', '#c9b98a'), bottom='#4a4438', moustache='#cdc8c0', extra={**EYE, 'head/head-round': .5, 'mouth/mouth-angles-up': .6}, **C),
}
BG = dict(zoya=(.05, .16, .22), rudra=(.30, .03, .02), damini=(.10, .13, .20), mamu=(.32, .20, .06), chhori=(.28, .04, .18), gunda=(.12, .20, .06))
def shot(n, img):
    import bpy, mathutils
    from PIL import Image
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{out}/{n}.glb'); sc = bpy.context.scene; ms = [o for o in sc.objects if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ms: e = o.evaluated_get(dg); m = e.to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    body = max(P, key=len); hd = body[body[:, 2] > body[:, 2].max() - .20]; hx, hy = ((hd.max(0) + hd.min(0)) / 2)[:2]; hz = body[:, 2].max() - .115; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 100; t = mathutils.Vector((hx, hy, hz - .06)); cam.location = t + mathutils.Vector(({'zoya': .34, 'rudra': -.36, 'damini': -.28}.get(n, .24), -1.08, -.12 if n == 'rudra' else .02)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.0, -1.2, .8), 19, .5, (1, .86, .70)); light((1.2, .5, .5), 34, .4, (1, .50, .25) if n != 'damini' else (.25, .45, 1)); light((1.3, -.8, -.1), 5, 1.2, (.7, .8, 1)); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.85, .88, .95, 1); b.inputs[1].default_value = .28; sc.render.film_transparent = True
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 288; sc.view_settings.exposure = .75; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'/tmp/face-{n}.png'; bpy.ops.render.render(write_still=True)
    y, x = np.mgrid[0:288, 0:288] / 287; k = np.clip(1.25 - 1.1 * y + .35 * x, 0, 2)[..., None]; bg = Image.fromarray((np.clip((np.array(BG[n]) * k) ** (1 / 2.2), 0, 1) * 255).astype('uint8')).convert('RGBA'); Image.alpha_composite(bg, Image.open(f'/tmp/face-{n}.png').convert('RGBA')).convert('RGB').save(f'{img}/p-{n}.webp', quality=88)
if __name__ == '__main__':
    if names[:1] == ['faces']:
        for n in names[2:] or PEOPLE: shot(n, names[1])
    else:
        for n in names or PEOPLE: H['build'](n, PEOPLE[n])
