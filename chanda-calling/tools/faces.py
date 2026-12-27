"""The three human faces on the radio. Uses the character builder from Smash Adda (MakeHuman CC0 assets), adds space suit caps and collars, renders in Blender.
  python faces.py /path/to/makehuman-data/package out_dir [name ...]"""
import sys, os, math, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); data, out, *names = sys.argv[1:]; tmp = '/tmp/faces-cc'; os.makedirs(tmp, exist_ok=True)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]; sys.argv = ['humans.py', '--data', data, '--out', tmp]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
import bpy
J, IND, HILL, EYE = H['jersey'], H['IND'], H['HILL'], H['EYE']
PEOPLE = {
 'aaru': dict(g=1, age=25, weight=-.12, muscle=.3, height=.1, race=IND, tone=.50, head=1.06, hair='ponytail01', haircol='#17100e', clothes=['male_worksuit01', 'shoes02'], top='#d9d7d0', bottom='#d9d7d0', extra={**EYE, 'mouth/mouth-angles-up': .55}, helm=('#e9e6de', '#23262c', '#d2622a')),
 'nani': dict(g=1, age=72, weight=.2, muscle=.05, height=-.1, race=IND, tone=.58, head=1.05, hair='Wig_bun_blonde', haircol='#b9b6b0', clothes=['male_casualsuit06', 'shoes02'], top='#8c2743', bottom='#1b2230', extra={**EYE, 'mouth/mouth-angles-up': .6}, headset=1, specs=1),
 'tashi': dict(g=0, age=28, weight=.2, muscle=.3, height=.05, race=HILL, tone=.30, head=1.07, hair='short02', haircol='#120d0c', clothes=['male_worksuit01', 'shoes02'], top='#d9d7d0', bottom='#d9d7d0', extra={**EYE, 'head/head-round': .5, 'mouth/mouth-angles-up': .8}, helm=('#e9e6de', '#23262c', '#2f7fb8')),
}
BG = dict(aaru=(.03, .04, .09), nani=(.30, .13, .04), tashi=(.03, .07, .12))
def srgb(h): return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)) + (1,)
def mat(c, rough=.35, metal=0, coat=.6):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; return m
def shot(n):
    p = PEOPLE[n]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{tmp}/{n}.glb'); sc = bpy.context.scene
    ms = [o for o in sc.objects if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ms: e = o.evaluated_get(dg); m = e.to_mesh(); P.append(np.array([(o.matrix_world @ v.co)[:] for v in m.vertices]))
    A = np.concatenate(P); top = A[:, 2].max(); body = max(P, key=len); hd = body[body[:, 2] > body[:, 2].max() - .20]; hx, hy, hz = (hd.max(0) + hd.min(0)) / 2; hz = body[:, 2].max() - .115; w = np.ptp(hd[:, 0]) / 2; d = np.ptp(hd[:, 1]) / 2; print([k.material.name for o in ms for k in o.material_slots]); print(n, 'head', hx, hy, hz, w, d, top)
    if p.get('helm'):   # a clear bubble on a metal ring
        c3 = srgb(p['helm'][2])
        for R, z, r, k in ((.158, -.150, .012, mat((.62, .63, .68, 1), .22, 1, 0)), (.166, -.172, .015, mat(c3, .4, 0, .3)), (.160, -.196, .013, mat((.5, .5, .55, 1), .3, 1, 0)), (.176, -.215, .020, mat((.62, .60, .56, 1), .85, 0, 0))): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=96, minor_segments=16, location=(hx, hy + .012, hz + z)); bpy.context.object.data.materials.append(k); [setattr(q, 'use_smooth', True) for q in bpy.context.object.data.polygons]
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.192, segments=96, ring_count=64, location=(hx, hy + .010, hz - .034)); g = bpy.context.object; [setattr(q, 'use_smooth', True) for q in g.data.polygons]; import bmesh; bm = bmesh.new(); bm.from_mesh(g.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.115], context='VERTS'); bm.to_mesh(g.data); bm.free()
        m = bpy.data.materials.new('glass'); m.use_nodes = True; T = m.node_tree; T.nodes.clear(); O = T.nodes.new('ShaderNodeOutputMaterial'); X = T.nodes.new('ShaderNodeMixShader'); A = T.nodes.new('ShaderNodeBsdfTransparent'); G = T.nodes.new('ShaderNodeBsdfGlossy'); G.inputs['Roughness'].default_value = .04; L = T.nodes.new('ShaderNodeLayerWeight'); L.inputs['Blend'].default_value = .12; T.links.new(L.outputs['Fresnel'], X.inputs[0]); T.links.new(A.outputs[0], X.inputs[1]); T.links.new(G.outputs[0], X.inputs[2]); T.links.new(X.outputs[0], O.inputs[0]); g.data.materials.append(m)
    if p.get('specs'):
        k = mat((.05, .02, .01, 1), .3)
        for sx in (1, -1):
            bpy.ops.mesh.primitive_torus_add(major_radius=.0265, minor_radius=.0022, major_segments=48, location=(hx + sx * .033, hy - d * 1.10, hz - .008), rotation=(math.pi / 2, 0, sx * .12)); bpy.context.object.data.materials.append(k)
            cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0018; q = cu.splines.new('POLY'); q.points.add(1); q.points[0].co = (hx + sx * .059, hy - d * 1.07, hz - .004, 1); q.points[1].co = (hx + sx * w * 1.02, hy + .01, hz - .002, 1); o = bpy.data.objects.new('c', cu); sc.collection.objects.link(o); cu.materials.append(k)
        cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .002; q = cu.splines.new('POLY'); q.points.add(1); q.points[0].co = (hx - .008, hy - d * 1.115, hz - .004, 1); q.points[1].co = (hx + .008, hy - d * 1.115, hz - .004, 1); o = bpy.data.objects.new('c', cu); sc.collection.objects.link(o); cu.materials.append(k)
    if p.get('headset'):
        k = mat((.02, .02, .025, 1), .4)
        for sx in (1, -1): bpy.ops.mesh.primitive_cylinder_add(radius=.034, depth=.026, location=(hx + sx * w * 1.05, hy + .005, hz - .018), rotation=(0, math.pi / 2, 0)); bpy.context.object.data.materials.append(k); bpy.context.object.modifiers.new('b', 'BEVEL').width = .008
        cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0032; s = cu.splines.new('POLY'); L = [(hx + w * 1.05, hy - .01, hz - .03), (hx + w * 1.0, hy - d * .7, hz - .066), (hx + w * .62, hy - d * 1.12, hz - .084), (hx + w * .42, hy - d * 1.18, hz - .085)]; s.points.add(len(L) - 1); [setattr(s.points[i], 'co', (*q, 1)) for i, q in enumerate(L)]; o = bpy.data.objects.new('c', cu); sc.collection.objects.link(o); cu.materials.append(k); bpy.ops.mesh.primitive_uv_sphere_add(radius=.010, location=L[-1]); bpy.context.object.data.materials.append(k)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 76 if p.get('helm') else 88; sx = {'aaru': -.30, 'nani': .22, 'tashi': .30}[n]; import mathutils; t = mathutils.Vector((hx, hy, hz - (.055 if p.get('helm') else .035))); cam.location = t + mathutils.Vector((sx, -1.05, .03)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.0, -1.2, .8), 21, .5, (1, .93, .84)); light((1.2, .5, .5), 26, .5, (.55, .85, 1)); light((1.3, -.8, -.1), 4, 1.2, (.7, .8, 1)); sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*BG[n], 1); b.inputs[1].default_value = .7
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 288; sc.view_settings.exposure = .75; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{tmp}/{n}.png'; bpy.ops.render.render(write_still=True); from PIL import Image; Image.open(f'{tmp}/{n}.png').convert('RGB').save(f'{out}/p-{n}.webp', quality=88)
for n in names or PEOPLE:
    if not os.path.exists(f'{tmp}/{n}.glb'): H['build'](n, PEOPLE[n])
    shot(n)
