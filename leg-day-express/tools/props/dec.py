# Decimate the CAD props for the game: collapse to a triangle budget per node, smooth by angle, export.
import bpy, sys, json
src, dst, budget = sys.argv[-3], sys.argv[-2], json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in list(bpy.context.scene.objects):
    if o.type != 'MESH': continue
    me = o.data
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0008); bpy.ops.object.mode_set(mode='OBJECT')
    n = len(me.polygons); prop = o.name.split('_')[0]
    tgt = budget.get(o.name, budget.get(prop, 2000) * 0.25)
    if n > tgt:
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = max(0.02, tgt / n); md.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d')
    try: bpy.ops.object.shade_auto_smooth(angle=0.75)
    except Exception: bpy.ops.object.shade_smooth_by_angle(angle=0.75)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
    print(o.name, n, '->', len(me.polygons))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True, export_apply=True)
