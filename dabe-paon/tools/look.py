"""A quick look at things from props.py.  python look.py out.png name name ...   (t:name for treasures)"""
import sys, os, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, mathutils; bpy.ops.wm.read_factory_settings(use_empty=True)
import props as P; from kit import *
def mesh(name, g):
    V, N, A, F = g.arrays(); me = bpy.data.meshes.new(name); me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], F.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    c = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([A[:, :3], A[:, 3:4]], 1).ravel().astype('f4')); q = me.color_attributes.new('mr', 'FLOAT_COLOR', 'POINT'); q.data.foreach_set('color', np.concatenate([A[:, 4:5], A[:, 6:7], A[:, :1] * 0, A[:, :1] * 0 + 1], 1).ravel().astype('f4')); me.materials.append(mat()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def mat():
    m = bpy.data.materials.get('v') 
    if m: return m
    m = bpy.data.materials.new('v'); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; a = n.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'col'; n.links.new(a.outputs[0], b.inputs['Base Color']); n.links.new(a.outputs[1], b.inputs['Roughness']); q = n.nodes.new('ShaderNodeVertexColor'); q.layer_name = 'mr'; s = n.nodes.new('ShaderNodeSeparateColor'); n.links.new(q.outputs[0], s.inputs[0]); n.links.new(s.outputs[0], b.inputs['Metallic']); n.links.new(a.outputs[0], b.inputs['Emission Color']); n.links.new(s.outputs[1], b.inputs['Emission Strength']); return m
if __name__ == '__main__':
    out, *names = sys.argv[1:]; x = 0; tris = 0; sc = bpy.context.scene; tiny = names[0].startswith('t:'); top = 0
    for n in names:
        g = P.PRIZE[n[2:]]() if n.startswith('t:') else P.MAKE[n](); V = g.arrays()[0]; w = (V[:, 0].max() - V[:, 0].min()) ; o = mesh(n, g); o.location.x = x - V[:, 0].min(); x += w + (.08 if tiny else .5); t = len(g.arrays()[3]); tris += t; top = max(top, V[:, 1].max()); print(n, t, 'tris', len(V), 'verts', np.round(V.min(0), 2), np.round(V.max(0), 2))
    me = bpy.data.meshes.new('f'); s = 50; me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); f = bpy.data.objects.new('f', me); sc.collection.objects.link(f); fm = bpy.data.materials.new('fm'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.12, .13, .15, 1); me.materials.append(fm)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; t = mathutils.Vector((x / 2, 0, top * .45)); D = max(x * 1.0, top * 1.7); c.location = t + mathutils.Vector((-.25, -1, .42)).normalized() * D * 1.35; c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = .75
    for l, e, col in (((-1, -1, 1.4), 1, (1, .9, .78)), ((1.2, .6, 1), 1.3, (.6, .75, 1)), ((.6, -1.4, .5), .35, (1, 1, 1))): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e * D * D * 26; o.data.size = D * .5; o.data.color = col; o.location = t + mathutils.Vector(l) * D; o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = .25; sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.use_denoising = True; sc.render.resolution_x = 1500; sc.render.resolution_y = 560; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True); print('all', tris)
