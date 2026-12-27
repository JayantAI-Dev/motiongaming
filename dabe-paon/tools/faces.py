"""The faces of the story, rendered in Blender from the models of people.py.   python faces.py models_dir out_dir [name ...]  (name 'all' = a line-up to look at)"""
import sys, os, math, numpy as np, bpy, mathutils
from PIL import Image
src, out, *names = sys.argv[1:]; tmp = '/tmp/faces2'; os.makedirs(tmp, exist_ok=True); V3 = mathutils.Vector
BG = dict(billi=(.03, .07, .20), nani=(.40, .20, .05), pandu=(.10, .20, .16), thapar=(.05, .04, .10), seth=(.28, .03, .07)); OFF = dict(billi=-.32, nani=.24, pandu=.30, thapar=-.34, seth=.38); MOOD = dict(billi=1, nani=1, pandu=0, thapar=3, seth=1)
def start(): bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def light(sc, t, l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + V3(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
def finish(sc, w, h, spp, path, ex=.75):
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.70, .80, .98, 1); b.inputs[1].default_value = .25; sc.render.film_transparent = True; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.view_settings.exposure = ex; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
def shot(n):
    sc = start(); bpy.ops.import_scene.gltf(filepath=f'{src}/{n}.glb'); ms = [o for o in sc.objects if o.type == 'MESH']
    for o in ms:
        ks = o.data.shape_keys
        if ks and len(ks.key_blocks) > 4: ks.key_blocks[2 if MOOD[n] != 3 else 4].value = .45 if MOOD[n] else .1
    dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ms: e = o.evaluated_get(dg); m = e.to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    a = np.concatenate(P); hd = a[a[:, 2] > a[:, 2].max() - .16]; hx = 0; hy = np.median(hd[:, 1]); hz = a[:, 2].max() - .14; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 100; t = V3((hx, hy, hz - .05)); cam.location = t + V3((OFF[n], -1.12, .03 if n != 'seth' else -.10)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    warm = n in ('nani', 'seth'); light(sc, t, (-1, -1.2, .8), 17, .5, (1, .80, .58) if warm else (.86, .92, 1)); light(sc, t, (1.2, .5, .5), 30, .5, (.55, .75, 1) if not warm else (1, .72, .42)); light(sc, t, (1.3, -.8, -.1), 5, 1.2, (.6, .8, 1)); finish(sc, 288, 288, 48, f'{tmp}/{n}.png')
    y, x = np.mgrid[0:288, 0:288] / 287; k = np.clip(1.25 - 1.1 * y + .35 * x, 0, 2)[..., None]; bg = Image.fromarray((np.clip((np.array(BG[n]) * k) ** (1 / 2.2), 0, 1) * 255).astype('uint8')).convert('RGBA'); Image.alpha_composite(bg, Image.open(f'{tmp}/{n}.png').convert('RGBA')).convert('RGB').save(f'{out}/p-{n}.webp', quality=88)
if names == ['all']:
    sc = start(); L = ['billi', 'nani', 'pandu', 'gopi', 'chotu', 'bhim', 'chacha', 'thapar', 'seth']
    for i, n in enumerate(L):
        b4 = set(sc.objects); bpy.ops.import_scene.gltf(filepath=f'{src}/{n}.glb'); [setattr(o, 'location', o.location + V3((i * 1.05, 0, 0))) for o in set(sc.objects) - b4 if o.parent is None]
    t = V3((4.2, 0, 1.0)); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 9.8; cam.location = t + V3((0, -10, .4)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); light(sc, t, (-4, -7, 5), 900, 3, (1, .95, .9)); light(sc, t, (5, 4, 4), 500, 2, (.7, .8, 1)); finish(sc, 1500, 380, 12, '/tmp/people.png', .4); sys.exit()
for n in names or BG: shot(n)
