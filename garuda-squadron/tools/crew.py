"""The four faces on the radio. Uses the character builder from Smash Adda (MakeHuman CC0 assets), adds flying helmets, renders in Blender.
  python crew.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os, math, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]; tmp = '/tmp/crew'; os.makedirs(tmp, exist_ok=True)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]; sys.argv = ['humans.py', '--data', data, '--out', tmp]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
import bpy
J, IND, HILL, EYE = H['jersey'], H['IND'], H['HILL'], H['EYE']
PEOPLE = {
 'tara': dict(g=1, age=23, weight=-.15, muscle=.3, height=.1, race=IND, tone=.44, head=1.06, hair='ponytail01', haircol='#17100e', clothes=['male_worksuit01', 'shoes02'], top='#59654c', bottom='#59654c', extra={**EYE, 'mouth/mouth-angles-up': .35}, helm=('#e9e4d6', '#0f6f74', '#d8901a')),
 'rao': dict(g=1, age=56, weight=.1, muscle=.1, height=.1, race=IND, tone=.50, head=1.05, hair='Wig_bun_blonde', haircol='#8d8a86', clothes=['male_casualsuit06', 'shoes02'], top='#38506a', bottom='#1b2230', extra={**EYE, 'mouth/mouth-angles-up': .1}, headset=1),
 'jojo': dict(g=0, age=24, weight=.25, muscle=.3, height=.05, race=HILL, tone=.26, head=1.07, hair='short02', haircol='#120d0c', clothes=['male_worksuit01', 'shoes02'], top='#4a5a63', bottom='#4a5a63', extra={**EYE, 'head/head-round': .5, 'mouth/mouth-angles-up': .6}, helm=('#7f97a8', '#d8901a', '#f1ede2')),
 'cobra': dict(g=0, age=41, weight=-.1, muscle=.6, height=.15, race=IND, tone=.44, head=1.04, hair='short04', haircol='#1c1614', clothes=['male_worksuit01', 'shoes02'], top='#16191b', bottom='#101214', stubble=.12, extra={**EYE, 'head/head-square': .4, '*cheek/@-cheek-bones-out': .5}, helm=('#101314', '#8fb81f', '#c9e84a')),
}
BG = dict(tara=(.05, .20, .22), rao=(.10, .15, .24), jojo=(.24, .15, .05), cobra=(.06, .10, .02))
def srgb(h): return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)) + (1,)
def mat(c, rough=.35, metal=0, coat=.6):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; return m
def shot(n):
    p = PEOPLE[n]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{tmp}/{n}.glb'); sc = bpy.context.scene
    ms = [o for o in sc.objects if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ms: e = o.evaluated_get(dg); m = e.to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    A = np.concatenate(P); top = A[:, 2].max(); body = max(P, key=len); hd = body[body[:, 2] > body[:, 2].max() - .20]; hx, hy, hz = (hd.max(0) + hd.min(0)) / 2; hz = body[:, 2].max() - .115; w = np.ptp(hd[:, 0]) / 2; d = np.ptp(hd[:, 1]) / 2; print([k.material.name for o in ms for k in o.material_slots]); print(n, 'head', hx, hy, hz, w, d, top)
    if p.get('helm'):
        for o in ms:
            bad = {i for i, k in enumerate(o.material_slots) if k.material and any(w in k.material.name.lower() for w in ('hair', p['hair'].lower()))}
            if bad:
                import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in bad], context='FACES'); bm.to_mesh(o.data); bm.free()
        c1, c2, c3 = map(srgb, p['helm']); V, F = [], []; N, M = 72, 48; r = (w * 1.30, d * 1.24, .152)
        for j in range(M + 1):
            t = j / M * math.pi
            for i in range(N): a = i / N * 2 * math.pi; V.append((hx + r[0] * math.sin(t) * math.sin(a), hy - r[1] * math.sin(t) * math.cos(a) + .006, hz + .012 + r[2] * math.cos(t)))
        def open_(x, y, z): z = (z - hz) / .15; x = abs(x - hx) / r[0]; f = (hy - y) / r[1]; return z < -.80 or (f > -.05 and x < .86 and z < .36 - .16 * x * x and f > .25 - .5 * max(0, -z))
        for j in range(M):
            for i in range(N): q = (j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N); c = np.mean([V[k] for k in q], 0); (None if open_(*c) else F.append(q))
        me = bpy.data.meshes.new('h'); me.from_pydata(V, [], F); o = bpy.data.objects.new('h', me); sc.collection.objects.link(o); me.materials.append(mat(c1)); me.materials.append(mat(c2)); me.materials.append(mat(c3))
        for q in me.polygons: q.use_smooth = True; x = abs(q.center[0] - hx) / r[0]; z = (q.center[2] - hz) / .15; q.material_index = 2 if .16 < x < .22 and z > .3 else 1 if x < .16 or (x > .8 and z < .1) else 0
        s = o.modifiers.new('s', 'SMOOTH'); s.iterations = 3; s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; s.offset = 1; s = o.modifiers.new('b', 'SUBSURF'); s.render_levels = 2
        # visor pushed up on the brow
        V, F = [], []
        for j in range(9):
            t = math.radians(28 + j * 5)
            for i in range(41): a = math.radians(-68 + i * 3.4); V.append((hx + r[0] * 1.10 * math.sin(t) * math.sin(a), hy - r[1] * 1.12 * math.sin(t) * math.cos(a), hz + .014 + r[2] * 1.12 * math.cos(t)))
        for j in range(8):
            for i in range(40): F.append((j * 41 + i, j * 41 + 41 + i, j * 41 + 42 + i, j * 41 + 1 + i))
        me = bpy.data.meshes.new('v'); me.from_pydata(V, [], F); v = bpy.data.objects.new('v', me); sc.collection.objects.link(v); me.materials.append(mat((.012, .02, .025, 1) if n != 'cobra' else (.03, .06, .005, 1), .06, .3, 1)); [setattr(q, 'use_smooth', True) for q in me.polygons]; s = v.modifiers.new('s', 'SOLIDIFY'); s.thickness = .006
        for sx in (1, -1): bpy.ops.mesh.primitive_cylinder_add(radius=.030, depth=.022, location=(hx + sx * r[0] * 1.04, hy - .002, hz - .01), rotation=(0, math.pi / 2, 0)); bpy.context.object.data.materials.append(mat((.03, .03, .035, 1), .5)); bpy.context.object.modifiers.new('b', 'BEVEL').width = .004
    if p.get('headset'):
        k = mat((.02, .02, .025, 1), .4)
        for sx in (1, -1): bpy.ops.mesh.primitive_cylinder_add(radius=.034, depth=.026, location=(hx + sx * w * 1.05, hy + .005, hz - .018), rotation=(0, math.pi / 2, 0)); bpy.context.object.data.materials.append(k); bpy.context.object.modifiers.new('b', 'BEVEL').width = .008
        cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0032; s = cu.splines.new('POLY'); L = [(hx + w * 1.05, hy - .01, hz - .03), (hx + w * 1.0, hy - d * .7, hz - .066), (hx + w * .62, hy - d * 1.12, hz - .084), (hx + w * .42, hy - d * 1.18, hz - .085)]; s.points.add(len(L) - 1); [setattr(s.points[i], 'co', (*q, 1)) for i, q in enumerate(L)]; o = bpy.data.objects.new('c', cu); sc.collection.objects.link(o); cu.materials.append(k); bpy.ops.mesh.primitive_uv_sphere_add(radius=.010, location=L[-1]); bpy.context.object.data.materials.append(k)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 85; sx = {'tara': -.30, 'rao': .22, 'jojo': .30, 'cobra': -.42}[n]; import mathutils; t = mathutils.Vector((hx, hy, hz - .035)); cam.location = t + mathutils.Vector((sx, -1.05, .03 if n != 'cobra' else -.10)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.0, -1.2, .8), 16, .7, (1, .93, .84)); light((1.2, .5, .5), 26, .5, (.55, .85, 1) if n != 'cobra' else (.6, 1, .25)); light((1.3, -.8, -.1), 4, 1.2, (.7, .8, 1)); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*BG[n], 1); b.inputs[1].default_value = .7
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 288; sc.view_settings.exposure = .75; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{tmp}/{n}.png'; bpy.ops.render.render(write_still=True); from PIL import Image; Image.open(f'{tmp}/{n}.png').convert('RGB').save(f'{out}/p-{n}.webp', quality=88)
for n in names or PEOPLE:
    if not os.path.exists(f'{tmp}/{n}.glb'): H['build'](n, PEOPLE[n])
    shot(n)
