"""The four faces of the story. Uses the character builder from Smash Adda (MakeHuman CC0 assets), renders in Blender.
  python faces.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os, math, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]; tmp = '/tmp/faces'; os.makedirs(tmp, exist_ok=True)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]; sys.argv = ['humans.py', '--data', data, '--out', tmp]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
import bpy, mathutils
IND, EYE = H['IND'], H['EYE']
PEOPLE = {
 'anju': dict(g=1, age=19, weight=-.1, muscle=.4, height=0, race=IND, tone=.52, head=1.06, hair='ponytail01', haircol='#120d0b', clothes=['male_worksuit01', 'shoes02'], top='#d98a10', bottom='#c97c0c', extra={**EYE, 'mouth/mouth-angles-up': .75}),
 'ammamma': dict(g=1, age=82, weight=.2, muscle=0, height=-.2, race=IND, tone=.46, head=1.05, hair='Wig_bun_blonde', haircol='#c9c5bd', clothes=['male_casualsuit06', 'shoes02'], top='#a3211b', bottom='#5a1a18', extra={**EYE, 'mouth/mouth-angles-up': .8}),
 'farhan': dict(g=0, age=38, weight=-.15, muscle=.25, height=.1, race=IND, tone=.60, head=1.05, hair='short01', haircol='#1b1512', clothes=['male_casualsuit02', 'shoes02'], top='#dfe3e2', bottom='#26343c', stubble=.22, extra={**EYE, 'mouth/mouth-angles-up': .35}),
 'sethi': dict(g=0, age=57, weight=.55, muscle=.2, height=.05, race=IND, tone=.66, head=1.04, hair='short02', haircol='#8a8680', clothes=['male_elegantsuit01', 'shoes02'], top='#1c2026', bottom='#15181c', extra={**EYE, 'mouth/mouth-angles-up': -.3}),
}
BG = dict(anju=(.05, .24, .34), ammamma=(.50, .24, .05), farhan=(.03, .22, .24), sethi=(.10, .10, .12))
def shot(n):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{tmp}/{n}.glb'); sc = bpy.context.scene; ms = [o for o in sc.objects if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ms: e = o.evaluated_get(dg); m = e.to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    body = max(P, key=len); hd = body[body[:, 2] > body[:, 2].max() - .20]; hx, hy = ((hd.max(0) + hd.min(0)) / 2)[:2]; hz = body[:, 2].max() - .115; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 108; t = mathutils.Vector((hx, hy, hz - .055)); cam.location = t + mathutils.Vector(({'anju': -.30, 'ammamma': .24, 'farhan': .32, 'sethi': -.38}[n], -1.08, .03 if n != 'sethi' else -.10)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.0, -1.2, .8), 19, .5, (1, .88, .74)); light((1.2, .5, .5), 28, .5, (.75, .95, 1) if n != 'ammamma' else (1, .8, .55)); light((1.3, -.8, -.1), 5, 1.2, (.6, .9, 1)); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.80, .86, .95, 1); b.inputs[1].default_value = .32; sc.render.film_transparent = True
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 288; sc.view_settings.exposure = .75; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{tmp}/{n}.png'; bpy.ops.render.render(write_still=True); from PIL import Image
    y, x = np.mgrid[0:288, 0:288] / 287; k = np.clip(1.25 - 1.1 * y + .35 * x, 0, 2)[..., None]; bg = Image.fromarray((np.clip((np.array(BG[n]) * k) ** (1 / 2.2), 0, 1) * 255).astype('uint8')).convert('RGBA'); Image.alpha_composite(bg, Image.open(f'{tmp}/{n}.png').convert('RGBA')).convert('RGB').save(f'{out}/p-{n}.webp', quality=88)
for n in names or PEOPLE:
    if not os.path.exists(f'{tmp}/{n}.glb'): H['build'](n, PEOPLE[n])
    shot(n)
