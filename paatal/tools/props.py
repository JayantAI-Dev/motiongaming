"""Statues and rocks: scans from Objaverse (Sketchfab, credits in the README), thinned out, with the fine carving kept in a normal map.
  python props.py dir_with_glbs out_models out_img [name ...]        writes <name>.bin and p-<name>.webp (normal x, normal y, shade)"""
import bpy, sys, json, struct, numpy as np, mathutils, os
from PIL import Image
src, om, oi, *only = sys.argv[1:]
# name: file, triangles, height (or longest side) in metres, turn about y so that it looks along +z, picture size, cut (keep above this share of the height)
P = dict(lion=('535bcbb6', 5200, 2.2, 0, 1024), singha=('2bb7891b', 5200, 2.6, 0, 1024), elephant=('700fbe02', 5600, 2.6, 0, 1024), drum=('937a401d', 7000, 1.6, 0, 1024), sphinx=('bc868596', 4200, 1.7, 0, 768),
         boulder=('d25c7784', 1600, 1.0, 0, 512), rock=('54cef477', 1400, 1.0, 0, 512), rubble=('0d654a6e', 2200, 1.0, 0, 512), roots=('bd60213e', 6000, 2.4, 0, 1024), bell=('fd30810e', 2600, 1.6, 0, 512))
for n in only or P:
    f, tris, size, turn, px = P[n]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{src}/{f}.glb'); sc = bpy.context.scene; V = []; F = []; o_ = 0; dg = bpy.context.evaluated_depsgraph_get()
    for o in list(sc.objects):
        if o.type != 'MESH': continue
        e = o.evaluated_get(dg); m = e.to_mesh(); m.calc_loop_triangles(); v = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); M = np.array(o.matrix_world); v = v @ M[:3, :3].T + M[:3, 3]; t = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('vertices', t); V.append(v); F.append(t.reshape(-1, 3) + o_); o_ += len(v)
    V = np.concatenate(V); F = np.concatenate(F); lo, hi = V.min(0), V.max(0); V = (V - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * size / ((hi - lo).max() if n in ('boulder', 'rock', 'rubble', 'roots') else (hi - lo)[2])
    if n in ('boulder', 'rock'): V[:, 2] -= V[:, 2].max() / 2
    if n in ('roots', 'sphinx', 'lion') and 0: pass
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    def mk(name, V, F): me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
    H = mk('hi', V, F); bpy.context.view_layer.objects.active = H; H.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=size * .0004); bpy.ops.object.mode_set(mode='OBJECT'); H.data.polygons.foreach_set('use_smooth', [True] * len(H.data.polygons))
    L = H.copy(); L.data = H.data.copy(); sc.collection.objects.link(L); H.select_set(False); L.select_set(True); bpy.context.view_layer.objects.active = L; d = L.modifiers.new('d', 'DECIMATE'); L.data.calc_loop_triangles(); d.ratio = min(1, tris / len(L.data.loop_triangles)); bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT'); L.data.polygons.foreach_set('use_smooth', [True] * len(L.data.polygons))
    im = bpy.data.images.new('n', px, px, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; mt = bpy.data.materials.new('m'); mt.use_nodes = True; nd = mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; mt.node_tree.nodes.active = nd; L.data.materials.append(mt); H.data.materials.append(bpy.data.materials.new('h'))
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; H.select_set(True); L.select_set(True); bpy.context.view_layer.objects.active = L; b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = size * .03; b.max_ray_distance = size * .06; b.margin = 6
    bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=size * .03, max_ray_distance=size * .06, margin=6); N = np.array(im.pixels[:], 'f4').reshape(px, px, 4)[::-1, :, :3]
    # the shader builds its frame from the way the picture lies on the surface, so the tangent normals are used as they are
    sc.cycles.samples = 24; W = bpy.data.worlds.new('w'); sc.world = W; W.light_settings.distance = size * .35; bpy.ops.object.bake(type='AO', use_selected_to_active=True, cage_extrusion=size * .03, max_ray_distance=size * .06, margin=6); A = np.array(im.pixels[:], 'f4').reshape(px, px, 4)[::-1, :, 0]
    Image.fromarray((np.clip(np.dstack([N[..., 0], N[..., 1], A]), 0, 1) * 255).astype('u1')).save(f'{oi}/p-{n}.webp', quality=86, method=6)
    m = L.data; m.calc_loop_triangles(); nl = len(m.loops); vi = np.empty(nl, int); m.loops.foreach_get('vertex_index', vi); uv = np.empty(nl * 2); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vn = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3); t = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('loops', t)
    k = np.c_[vi, np.round(uv * 65535).astype(int)]; u, ix = np.unique(k, axis=0, return_inverse=True); ix = ix.ravel(); yup = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1); p = yup(co)[u[:, 0]]; q = yup(vn)[u[:, 0]]; mn, mx = p.min(0), p.max(0)
    h = json.dumps(dict(n=len(u), t=len(t), min=mn.round(4).tolist(), max=mx.round(4).tolist())).encode(); h += b' ' * (-len(h) % 4); open(f'{om}/{n}.bin', 'wb').write(struct.pack('<I', len(h)) + h + np.c_[np.round((p - mn) / (mx - mn) * 65535), np.zeros(len(p))].astype('<u2').tobytes() + np.c_[u[:, 1], 65535 - u[:, 2]].astype('<u2').tobytes() + np.c_[np.round(q * 127), np.zeros(len(q))].astype('i1').tobytes() + ix[t].astype('<u2').tobytes()); print('OUT', n, len(u), len(t) // 3, mn.round(2), mx.round(2), flush=True)
