"""The riders and their portraits. Uses the character builder from Smash Adda (MakeHuman CC0 assets).
  python people.py /path/to/makehuman-data/package out_dir [name ...]      then pack.py from Box Baazi shrinks the files
  python people.py /path/to/makehuman-data/package out_dir faces img_dir   portraits, rendered from those files"""
import sys, os, math, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]; os.makedirs(out, exist_ok=True)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]
sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
one = H['posehands']
def both(v, grip): r, l = one(v, 'R'), one(v, 'L'); return np.where(v[:, :1] > 0, l, r)      # both hands closed round a handlebar
H['posehands'] = both
J, T, IND, EYE = H['jersey'], H['track'], H['IND'], H['EYE']
def show(base, a, b):       # a stage jacket: broad chest arrows, a bright hem, studs down the sleeves
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x'] / P['w']; ax = np.abs(x); v = y - .34 - ax * .34; L = [((v > 0) & (v < .10) & (ax < 1.25), a), ((v > .14) & (v < .175) & (ax < 1.25), b), ((v > .215) & (v < .315) & (ax < 1.25), a), (y < .07, a), ((y > .07) & (y < .095), b), ((ax > 1.5) & (ax < 1.75), a), ((ax > 1.78) & (ax < 1.83), b), (((y * 16) % 1 < .32) & (ax < .05) & (P['nz'] > 0), b)]
        return H['mix'](P, base, *L)
    return f
PEOPLE = {
 'billu':   dict(g=0, age=19, weight=-.25, muscle=.45, height=.05, race=IND, tone=.52, head=1.07, hair='short02', haircol='#17100e', clothes=['male_casualsuit04', 'shoes02'], shoe='#4a2a18', top=show('#1f4fa8', '#f2a51c', '#fff3d6'), bottom=T('#23252e', '#f2a51c'), stubble=.12, extra={**EYE, 'head/head-invertedtriangular': .25, 'mouth/mouth-angles-up': .55}),
 'shabnam': dict(g=1, age=47, weight=.18, muscle=.5, height=.10, race=IND, tone=.50, head=1.05, hair='ponytail01', haircol='#2b211e', clothes=['male_casualsuit04', 'shoes02'], shoe='#2a1713', top=show('#b3123c', '#f6c945', '#ffffff'), bottom=T('#2a1230', '#f6c945'), extra={**EYE, '*cheek/@-cheek-bones-out': .4, 'mouth/mouth-angles-up': .3}),
 'tony':    dict(g=0, age=34, weight=.05, muscle=.8, height=.25, race=IND, tone=.36, head=1.04, hair='short04', haircol='#0f0c0c', clothes=['male_casualsuit04', 'shoes02'], shoe='#101114', top=show('#15161c', '#12c7c1', '#e8f6ff'), bottom=T('#101116', '#12c7c1'), moustache='#120d0c', stubble=.3, extra={**EYE, 'head/head-square': .5, 'chin/chin-prominent-more': .4}),
 'chacha':  dict(g=0, age=61, weight=.55, muscle=.1, height=-.1, race=IND, tone=.58, head=1.07, hair='short04', haircol='#cfcac2', clothes=['male_casualsuit04', 'shoes02'], shoe='#3a2a1e', top=H['checks']('#e8dfc8', '#2f7d5b', '#c23b25'), bottom='#5b5142', moustache='#d8d3ca', extra={**EYE, 'head/head-round': .6, 'mouth/mouth-angles-up': .6}),
}
BG = dict(billu=(.42, .16, .02), shabnam=(.05, .20, .24), tony=(.30, .02, .10), chacha=(.10, .22, .06))
def shot(n, img):
    import bpy, mathutils
    from PIL import Image
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{out}/{n}.glb'); sc = bpy.context.scene; ms = [o for o in sc.objects if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ms: e = o.evaluated_get(dg); m = e.to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    body = max(P, key=len); hd = body[body[:, 2] > body[:, 2].max() - .20]; hx, hy = ((hd.max(0) + hd.min(0)) / 2)[:2]; hz = body[:, 2].max() - .115; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 100; t = mathutils.Vector((hx, hy, hz - .06)); cam.location = t + mathutils.Vector(({'billu': .30, 'shabnam': -.30, 'tony': -.38, 'chacha': .22}[n], -1.08, .02 if n != 'tony' else -.12)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.0, -1.2, .8), 19, .5, (1, .84, .66)); light((1.2, .5, .5), 34, .4, (1, .45, .30) if n != 'tony' else (.2, .9, 1)); light((1.3, -.8, -.1), 5, 1.2, (.7, .8, 1)); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.95, .85, .80, 1); b.inputs[1].default_value = .28; sc.render.film_transparent = True
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 288; sc.view_settings.exposure = .75; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'/tmp/face-{n}.png'; bpy.ops.render.render(write_still=True)
    y, x = np.mgrid[0:288, 0:288] / 287; k = np.clip(1.25 - 1.1 * y + .35 * x, 0, 2)[..., None]; bg = Image.fromarray((np.clip((np.array(BG[n]) * k) ** (1 / 2.2), 0, 1) * 255).astype('uint8')).convert('RGBA'); Image.alpha_composite(bg, Image.open(f'/tmp/face-{n}.png').convert('RGBA')).convert('RGB').save(f'{img}/p-{n}.webp', quality=88)
if __name__ == '__main__':
    if names[:1] == ['faces']:
        for n in names[2:] or PEOPLE: shot(n, names[1])
    else:
        for n in names or PEOPLE: H['build'](n, PEOPLE[n])
