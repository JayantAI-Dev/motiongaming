"""Lights the inside of the well with Blender Cycles (lamps, coloured bulbs, sky, tent, crowd in the way, light bouncing off the
wood) and stores the result as one unrolled picture per place: across = round the well, up = from the middle of the floor to the rim.
  python bake.py out_dir [place ...]"""
import sys, math, numpy as np, bpy
from PIL import Image
from scipy.ndimage import gaussian_filter
out = sys.argv[1]; pi = math.pi; W, H = 1024, 320
# the shape of the well: keep in step with js/well.js
RHO, SL, LS, R, TOP = 1.2, math.radians(50), 1.4, 8., 9.
R0 = R - RHO * math.sin(SL) - LS * math.cos(SL) - RHO * (1 - math.sin(SL)); A1, A2 = RHO * SL, RHO * (pi / 2 - SL); Y1 = RHO * (1 - math.cos(SL)); Y2 = Y1 + LS * math.sin(SL); Y3 = Y2 + RHO * math.cos(SL); SM = R0 + A1 + LS + A2 + TOP - Y3
def prof(s):
    if s < R0: return s, 0.
    s -= R0
    if s < A1: a = s / RHO; return R0 + RHO * math.sin(a), RHO * (1 - math.cos(a))
    s -= A1; r = R0 + RHO * math.sin(SL)
    if s < LS: return r + s * math.cos(SL), Y1 + s * math.sin(SL)
    s -= LS; r += LS * math.cos(SL)
    if s < A2: a = SL + s / RHO; return r + RHO * (math.sin(a) - math.sin(SL)), Y2 + RHO * (math.cos(SL) - math.cos(a))
    return R, Y3 + s - A2
PL = dict(
 mela=dict(sky=(.62, .42, .62), sk=.22, n=14, lamp=[(1, .78, .56)], e=300, bulb=[(1, .55, .2)], be=16, cloth=((.75, .10, .06), (.85, .72, .5))),
 barsaat=dict(sky=(.20, .32, .48), sk=.22, n=10, lamp=[(1, .74, .42), (1, .74, .42), (.55, .78, 1)], e=300, bulb=[(1, .6, .25)], be=9, cloth=((.05, .20, .45), (.35, .45, .5)), dead=(3, 7)),
 shehar=dict(sky=(.45, .16, .34), sk=.16, n=12, lamp=[(1, .18, .55), (.10, .80, 1), (1, .62, .25)], e=330, bulb=[(1, .12, .5), (.05, .7, 1)], be=20, cloth=((.10, .05, .25), (.05, .35, .45))),
 diwali=dict(sky=(.12, .14, .34), sk=.16, n=16, lamp=[(1, .74, .46), (1, .62, .36)], e=330, bulb=[(1, .5, .1), (1, .2, .3), (.2, .9, .4), (1, .6, .1)], be=30, cloth=((.85, .32, .02), (.75, .05, .18))),
)
def P3(r, y, th): return (r * math.cos(th), r * math.sin(th), y)      # blender: z up; game z = -blender y
def go(n):
    p = PL[n]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.max_bounces = 6; sc.cycles.use_denoising = False
    def mat(c, e=0, name='m'):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = .1
        if e: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
        return m
    def rings(prs, m, nu=128, name='o'):
        V = [P3(r, y, i / nu * 2 * pi) for r, y in prs for i in range(nu)]; F = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(len(prs) - 1) for i in range(nu)]; me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); o = bpy.data.objects.new(name, me); col.objects.link(o)
        for q in (m if isinstance(m, list) else [m]): me.materials.append(q)
        return o
    ns = 80; ss = [i / ns * SM for i in range(ns + 1)]; ss[0] = .02; nu = 160; w = rings([prof(s) for s in ss], mat((.38, .28, .19), name='wood'), nu, 'well'); uv = w.data.uv_layers.new(name='u')
    for f in w.data.polygons:
        j, i = divmod(f.index, nu)
        for li, (du, dv) in zip(f.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[li].uv = ((i + du) / nu, (j + dv) / ns)
    w.data.polygons.foreach_set('use_smooth', [True] * len(w.data.polygons))
    rings([(8., 9.), (8.12, 9.), (8.14, 8.05), (8.8, 8.05), (8.8, 8.4), (9.6, 8.4), (9.6, 8.8), (10.6, 8.8), (10.6, 9.4)], mat((.25, .16, .1)))
    r = np.random.default_rng(4); ppl = [mat(c) for c in ((.5, .3, .2), (.6, .15, .1), (.2, .3, .5), (.6, .5, .35))]      # the crowd, as blocks of colour
    for row, (rr, y0) in enumerate(((8.42, 8.05), (9.2, 8.4), (10.1, 8.8))):
        k = int(2 * pi * rr / .55)
        for i in range(k): bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=1, location=P3(rr, y0 + .8, (i + r.uniform(-.2, .2)) / k * 2 * pi), scale=(.2, .2, .82)); bpy.context.object.data.materials.append(ppl[int(r.integers(4))])
    c = rings([(7.6, 13.1), (13.2, 11.6)], [mat(p['cloth'][0]), mat(p['cloth'][1])], 48)
    for f in c.data.polygons: f.material_index = (f.index // 2) % 2
    for i in range(p['n']):
        if i in p.get('dead', ()): continue
        a = (i + .5) / p['n'] * 2 * pi; l = bpy.data.lights.new('l', 'SPOT'); l.energy = p['e']; l.color = p['lamp'][i % len(p['lamp'])]; l.spot_size = 1.02; l.spot_blend = .75; l.shadow_soft_size = .12; o = bpy.data.objects.new('l', l); col.objects.link(o); o.location = P3(5.9, 11.6, a); import mathutils; o.rotation_euler = (mathutils.Vector(P3(8., 5.4, a)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    for i in range(64): bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=.05, location=P3(7.7, 12.6 - .25 * abs(math.sin(i / 64 * pi * p['n'])), i / 64 * 2 * pi)); bpy.context.object.data.materials.append(mat(p['bulb'][i % len(p['bulb'])], p['be'] * 5))
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*p['sky'], 1); b.inputs[1].default_value = p['sk']
    im = bpy.data.images.new('bake', W, H, float_buffer=True); m = w.data.materials[0]; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; bpy.ops.object.select_all(action='DESELECT'); w.select_set(True); bpy.context.view_layer.objects.active = w
    # light must reach the painted side: faces look into the well
    w.data.flip_normals(); bk = sc.render.bake; bk.use_pass_direct = bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 2; bpy.ops.object.bake(type='DIFFUSE')
    a = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[:, :, :3]; a = np.stack([gaussian_filter(np.minimum(a[..., k], np.percentile(a, 99.9)), (2.2, 3.2), mode=('nearest', 'wrap')) for k in range(3)], -1); mx = float(a.max()); print(n, 'scale', round(mx, 3), 'mean', a.mean((0, 1)).round(3), flush=True)
    Image.fromarray((np.clip(a[::-1] / mx, 0, 1) ** (1 / 2.2) * 255 + .5).astype('uint8')).save(f'{out}/light-{n}.webp', quality=90, method=6)
for n in sys.argv[2:] or PL: go(n)
