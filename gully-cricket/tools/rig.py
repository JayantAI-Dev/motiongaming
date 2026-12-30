# Rigged kid models for the game: rest pose (arms and legs hanging straight down, facing +z in three),
# metaball sculpt from kids.py, skinned to 11 bones that all point straight up at rest (identity rotations),
# so three.js can turn them like plain joint groups: a limb hangs along -y from its bone.
import bpy, sys, os, math
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
import kids

out = sys.argv[1]
S = 1.0
def B(p): return Vector((p[0], -p[2], p[1]))
# rest joints (three coords), same proportions as the preview rig, height 1.5
ARM_A, ARM_B, LEG_A, LEG_B = .2, .3, .224, .476
SH, HIPX = .19, .09
J0 = {
  'body': [0, 0, 0, 1], 'bodyPts': [[0, y, 0] for y in (.78, .92, 1.06, 1.18, 1.27)], 'head': [0, 1.38, 0], 'headQ': [0, 0, 0, 1], 's': 1,
  'armL': [[SH, 1.18, 0], [SH, 1.18 - ARM_A, 0], [SH, 1.18 - ARM_A - ARM_B, 0], [SH, 1.18 - ARM_A - ARM_B, 1]],
  'armR': [[-SH, 1.18, 0], [-SH, 1.18 - ARM_A, 0], [-SH, 1.18 - ARM_A - ARM_B, 0], [-SH, 1.18 - ARM_A - ARM_B, 1]],
  'legL': [[HIPX, .72, 0], [HIPX, .72 - LEG_A, 0], [HIPX, .72 - LEG_A - LEG_B, 0], [HIPX, .72 - LEG_A - LEG_B, 1]],
  'legR': [[-HIPX, .72, 0], [-HIPX, .72 - LEG_A, 0], [-HIPX, .72 - LEG_A - LEG_B, 0], [-HIPX, .72 - LEG_A - LEG_B, 1]],
}
# arms hang slightly out so the sculpt doesn't fuse arm to body
for k, sx in (('armL', 1), ('armR', -1)):
    J0[k][1][0] += sx * .035; J0[k][2][0] += sx * .07; J0[k][3][0] += sx * .07
VARIANTS = {
  'boy':     dict(skin='#a36b45', shirt='#2bb3a3', shorts='#2a3350', hair='#15100c'),
  'boy2':    dict(skin='#8d5a3b', shirt='#4aa3df', shorts='#2a3350', hair='#120d0a'),
  'girl':    dict(skin='#b77d55', shirt='#e85d75', shorts='#2a3350', hair='#1a120d', girl=True),
  'girlcap': dict(skin='#b77d55', shirt='#f2f2f2', shorts='#16a394', hair='#1a120d', girl=True, cap='#16a394'),
  'capboy':  dict(skin='#7a4a2e', shirt='#c7354a', shorts='#1b1b22', hair='#0e0b08', cap='#1b1b22', wrist='#ffd23f'),
  'glasses': dict(skin='#6b4129', shirt='#ffd23f', shorts='#3c3c48', hair='#0e0b08', glasses=True),
  'dadi':    dict(skin='#b77d55', shirt='#b06ad9', shorts='#b06ad9', hair='#d8d8d8', girl=True, longSleeve=True),
}
# bone: (head position, parent)
BONES = {
  'hips': ((0, .74, 0), None), 'spine': ((0, .9, 0), 'hips'), 'head': ((0, 1.27, 0), 'spine'),
  'armL': (tuple(J0['armL'][0]), 'spine'), 'foreL': (tuple(J0['armL'][1]), 'armL'),
  'armR': (tuple(J0['armR'][0]), 'spine'), 'foreR': (tuple(J0['armR'][1]), 'armR'),
  'legL': (tuple(J0['legL'][0]), 'hips'), 'shinL': (tuple(J0['legL'][1]), 'legL'),
  'legR': (tuple(J0['legR'][0]), 'hips'), 'shinR': (tuple(J0['legR'][1]), 'legR'),
}
def P(p): return B(p)
# segments used for skin weights (blender coords)
SEG = {
  'hips': (P((0, .62, 0)), P((0, .84, 0))), 'spine': (P((0, .86, 0)), P((0, 1.24, 0))), 'head': (P((0, 1.3, 0)), P((0, 1.6, 0))),
  'armL': (P(J0['armL'][0]), P(J0['armL'][1])), 'foreL': (P(J0['armL'][1]), P(J0['armL'][2]) + Vector((0, 0, -.06))),
  'armR': (P(J0['armR'][0]), P(J0['armR'][1])), 'foreR': (P(J0['armR'][1]), P(J0['armR'][2]) + Vector((0, 0, -.06))),
  'legL': (P(J0['legL'][0]), P(J0['legL'][1])), 'shinL': (P(J0['legL'][1]), P(J0['legL'][2])),
  'legR': (P(J0['legR'][0]), P(J0['legR'][1])), 'shinR': (P(J0['legR'][1]), P(J0['legR'][2])),
}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / max(ab.length_squared, 1e-9))); return (a + ab * t - p).length

RIGID_HEAD = ('eyeW', 'iris', 'shine', 'brow', 'lip', 'hair', 'cap', 'glass', 'head')
def post(J):
    name = J['id']
    arm = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    for o in bpy.context.scene.objects: o.select_set(o == rig)
    bpy.ops.object.mode_set(mode='EDIT'); eb = {}
    for n, (p, par) in BONES.items():
        b = arm.edit_bones.new(n); b.head = P(p); b.tail = P(p) + Vector((0, 0, .06)); b.roll = 0; eb[n] = b
    for n, (p, par) in BONES.items():
        if par: eb[n].parent = eb[par]; eb[n].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in meshes:
        bpy.context.view_layer.objects.active = o
        for x in bpy.context.scene.objects: x.select_set(x == o)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        groups = {n: o.vertex_groups.new(name=n) for n in BONES}
        nm = o.name
        rigid = None
        if nm.startswith(RIGID_HEAD): rigid = 'head'
        elif nm.startswith('band'): rigid = 'foreR'
        elif nm.startswith('skirt'): rigid = 'hips'
        for v in o.data.vertices:
            p = o.matrix_world @ v.co
            if rigid: groups[rigid].add([v.index], 1.0, 'REPLACE'); continue
            side = nm.split('.')[0].split('_')[-1][-1] if '_' in nm else ''
            if nm.startswith(('shoe_', 'sole_')):
                groups['shin' + side].add([v.index], 1.0, 'REPLACE'); continue
            if nm.startswith('skin_arm'): cand = ['arm' + side, 'fore' + side]
            elif nm.startswith('sleeve_'): cand = ['arm' + side, 'fore' + side] if 'dadi' in name else ['arm' + side]
            elif nm.startswith('skin_leg'): cand = ['leg' + side, 'shin' + side]
            elif nm.startswith('shorts_'): cand = ['leg' + side, 'hips']
            elif nm.startswith('shorts'): cand = ['hips']
            elif nm.startswith('shirt'): cand = ['hips', 'spine']
            else: cand = [n for n in ('hips', 'spine', 'head') if n != 'head' or p.z > 1.24]
            ds = sorted((segd(p, *SEG[n]), n) for n in cand)
            d0 = ds[0][0]; ws = []
            for d, n in ds[:3]:
                w = math.exp(-((d - d0) / .022) ** 2)
                if w > .02: ws.append((n, w))
            # arms never pull torso skin far: limit shoulder blending to near the shoulder
            tot = sum(w for _, w in ws)
            for n, w in ws: groups[n].add([v.index], w / tot, 'REPLACE')
        o.parent = rig; md = o.modifiers.new('arm', 'ARMATURE'); md.object = rig
    for o in bpy.context.scene.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), export_format='GLB', use_selection=True,
                              export_skins=True, export_animations=False, export_apply=False)

os.makedirs(out, exist_ok=True)
only = sys.argv[2:] or list(VARIANTS)
for k in only:
    J = dict(J0); J['id'] = k; J['o'] = dict(h=1.5, **VARIANTS[k])
    kids.build(J, out, post=post, ratio=float(os.environ.get('RATIO', '.22')))
    print('rigged', k, os.path.getsize(os.path.join(out, k + '.glb')) // 1024, 'KB', flush=True)
