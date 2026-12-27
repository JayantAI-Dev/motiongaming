"""The people of Reel Raja: Bansi as a rigged model for the game, and the four faces of the story. Uses the character builders of
Smash Adda and Royal Archer (MakeHuman CC0 assets); the faces are rendered in Blender.
  python people.py /path/to/makehuman-data/package out_dir [name ...]      writes out_dir/models/bansi.glb and out_dir/img/p-*.webp"""
import sys, os, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]; tmp = '/tmp/faces'; os.makedirs(tmp, exist_ok=True)
src = open(here + '/../../royal-archer/tools/people.py').read().split('IND, EYE, R =')[0].replace('os.path.dirname(os.path.abspath(__file__))', repr(here + '/../../royal-archer/tools')).replace("g = [cz + hd + .40 * big]; J =", "g = [cz]; J =").replace('(.17, .24, .09), 10)', '(.01, .01, .01), 4)').replace('(.08, .11, .06), 8)]', '(.01, .01, .01), 4)]').replace('(.09, .13, .07), 8)', '(.01, .01, .01), 4)'); sys.argv = ['people.py', data, tmp]; X = {'__name__': 'x', '__file__': here}; exec(compile(src, 'people.py', 'exec'), X); H = X['H']
IND, EYE, R = H['IND'], H['EYE'], dict
def shirt(base, trim, stripe=None):
    """a kurta: placket down the chest, a band at the neck and the cuffs, thin stripes"""
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); x = P['x']; u = np.abs(x) / P['w']; fr = P['nz'] > 0; L = [((np.abs(x) < .10) & fr & (y > .30) & (y < .90), trim), ((y > .90) & (u < .55) & (np.abs(y - .93 - .10 * u) < .03), trim), ((u > 2.0), trim)]
        if stripe: L.insert(0, (np.sin(x * 14) > .86, stripe))
        return H['mix'](P, base, *L)
    return f
def vest(base, under, trim):
    """a field vest with pockets, open over a shirt"""
    def f(P):
        y = (P['y'] - P['hip']) / (P['sh'] - P['hip']); u = np.abs(P['x']) / P['w']; fr = P['nz'] > 0; o = (u < .20 + .12 * np.clip(y, 0, 1)) & fr; pk = fr & (u > .38) & (u < .78) & (((y > .18) & (y < .42)) | ((y > .60) & (y < .76))); ed = fr & (u > .36) & (u < .80) & (((np.abs(y - .42) < .02)) | (np.abs(y - .76) < .016))
        return H['mix'](P, base, (u > 1.12, under), (o, under), (pk, trim), (ed, '#3a3526'))
    return f
M4 = ['male_casualsuit04', 'shoes01']
PEOPLE = {
 'bansi': R(g=0, age=18, weight=-.25, muscle=.45, height=.05, race=IND, tone=.60, head=1.09, hair='short02', haircol='#15100e', clothes=['male_casualsuit06', 'shoes01'], top=shirt('#e0912a', '#8a2f1c', '#efb155'), bottom='#2f4a63', shoe='#6b4526', sari=1, turban=('#b8322a', '#f3e6cf'), tedge='#f3e6cf', tsize=.80, tailLen=2.6, gem='#b8322a', extra={**EYE, 'mouth/mouth-angles-up': .45}),
 'dadi': R(g=1, age=76, weight=.05, muscle=.1, height=-.2, race=IND, tone=.64, head=1.07, hair='Wig_bun_blonde', haircol='#d9d5cc', clothes=['female_casualsuit02', 'shoes05'], top='#f1e8d6', bottom='#f1e8d6', sari=1, bindi=1, veil=('#f4ecdc', '#a8241f') , extra={**EYE, 'mouth/mouth-angles-up': .6}),
 'ira': R(g=1, age=34, weight=-.05, muscle=.25, height=.1, race=IND, tone=.52, head=1.06, hair='ponytail01', haircol='#1b1310', clothes=['male_casualsuit04', 'shoes05'], top=vest('#8c8455', '#e9eef0', '#7a7248'), bottom='#4a4a3c', extra={**EYE, '*cheek/@-cheek-bones-out': .3, 'mouth/mouth-angles-up': .4}),
 'dhanraj': R(g=0, age=50, weight=.6, muscle=.4, height=.15, race=IND, tone=.42, head=1.04, hair='short04', haircol='#1c1614', clothes=['male_casualsuit06', 'shoes02'], top=shirt('#f4f4f6', '#1b2a4a'), bottom='#1b2a4a', moustache='#17110f', stubble=.10, extra={**EYE, 'head/head-square': .5}),
}
BG = dict(bansi=(.04, .26, .30), dadi=(.44, .16, .06), ira=(.05, .24, .16), dhanraj=(.03, .06, .16)); SIDE = dict(bansi=-.26, dadi=.22, ira=-.34, dhanraj=.38)
def shot(n):
    import bpy, mathutils; from PIL import Image
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{tmp}/{n}.glb'); sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in [o for o in sc.objects if o.type == 'MESH' and 'Ico' not in o.name]: m = o.evaluated_get(dg).to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    eye = next(o for o in sc.objects if o.type == 'ARMATURE'); e = [(eye.matrix_world @ eye.pose.bones[b].head) for b in ('eyeL', 'eyeR')]; t = (e[0] + e[1]) / 2 + mathutils.Vector((0, 0, -.045)); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 112; cam.location = t + mathutils.Vector((SIDE[n], -1.12, .02 if n != 'dhanraj' else -.10)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.0, -1.2, .8), 17, .5, (1, .86, .70)); light((1.2, .5, .5), 26, .5, (.70, .95, 1) if n != 'dadi' else (1, .72, .45)); light((1.3, -.8, -.1), 5, 1.2, (.6, .9, 1)); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.80, .86, .95, 1); b.inputs[1].default_value = .30; sc.render.film_transparent = True
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 288; sc.view_settings.exposure = .7; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{tmp}/{n}.png'; bpy.ops.render.render(write_still=True)
    y, x = np.mgrid[0:288, 0:288] / 287; k = np.clip(1.25 - 1.1 * y + .35 * x, 0, 2)[..., None]; bg = Image.fromarray((np.clip((np.array(BG[n]) * k) ** (1 / 2.2), 0, 1) * 255).astype('uint8')).convert('RGBA'); Image.alpha_composite(bg, Image.open(f'{tmp}/{n}.png').convert('RGBA')).convert('RGB').save(f'{out}/img/p-{n}.webp', quality=88)
for n in names or PEOPLE:
    H['build'](n, PEOPLE[n])
    if n == 'bansi': os.makedirs(out + '/models', exist_ok=True); open(f'{out}/models/bansi.glb', 'wb').write(open(f'{tmp}/bansi.glb', 'rb').read())
    shot(n)
