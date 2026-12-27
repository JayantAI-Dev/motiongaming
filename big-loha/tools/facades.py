"""Four house fronts for the city, two bays by two floors each, modelled and lit in Blender, seen straight on.
Colour in rgb (walls stay pale so the game can tint them; anything coloured keeps its colour), alpha: .5 = tint me, 0 = keep, 1 = window that lights up at night.
  python facades.py out_img"""
import sys, os, math, numpy as np, bpy
from PIL import Image
out = sys.argv[1]; S = 512; r = np.random.default_rng(4)
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.resolution_x = s.render.resolution_y = S; s.view_settings.view_transform = 'Standard'; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.86, .92, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75; l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 1.5; l.data.angle = .5; l.rotation_euler = (math.radians(38), 0, math.radians(24)); s.collection.objects.link(l); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.type = 'ORTHO'; c.data.ortho_scale = 8; c.location = (4, -20, 3.2 + .8); c.location.z = 4; c.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(c); s.camera = c; return s
M = {}
def mat(n, c, kind=0, rough=.7):
    k = (n, c)
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; m['kind'] = kind; return m
def box(x, y, z, w, d, h, m, bev=.02): bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = (w, d, h); o.data.materials.append(m); return o
def front(i):
    s = scene(); W = mat('wall', (.80, .78, .74), .5); T = mat('trim', (.86, .85, .82), .5); G = mat('glass', (.03, .05, .06), 1, .1); F = mat('frame', [(.30, .19, .10), (.75, .75, .73), (.10, .28, .30), (.2, .2, .22)][i]); D = mat('dark', (.05, .05, .05)); AC = mat('ac', (.72, .72, .70)); cl = [mat('c%d' % k, c) for k, c in enumerate([(.65, .10, .10), (.85, .55, .08), (.08, .30, .55), (.75, .75, .7), (.10, .42, .28)])]; B = 0
    for bx in range(-1, 3):
        for fl in range(-1, 3):
            x = bx * 4 + 2; z = fl * 4 + 2
            if i < 3: box(x, .5, z - 1.96, 4, 1.0 + .3, .18, T)
            ww, hh = [(1.5, 1.9), (2.6, 1.7), (1.2, 2.5), (3.5, 2.7)][i]; wz = z + [.15, .1, -.1, .1][i]
            for (dx, dz, sx, sz) in ((-(4 + ww) / 4, 0, (4 - ww) / 2, 4), ((4 + ww) / 4, 0, (4 - ww) / 2, 4)): box(x + dx, .5, z, sx, 1, sz, W)
            up = z + 2 - (wz + hh / 2); dn = (wz - hh / 2) - (z - 2); box(x, .5, z + 2 - up / 2, ww, 1, up, W); box(x, .5, z - 2 + dn / 2, ww, 1, dn, W); box(x, .75, wz, ww, .1, hh, G)
            n = [2, 3, 2, 3][i]; [box(x - ww / 2 + ww * k / n, .62, wz, .09, .16, hh, F) for k in range(n + 1)]; box(x, .62, wz + hh / 2 - .04, ww, .16, .1, F); box(x, .62, wz + hh * .18, ww, .14, .07, F); box(x, .62, wz - hh / 2 + .04, ww, .16, .1, F)
            k = (bx + fl) % 2
            if i == 0:
                box(x, -.25, wz + hh / 2 + .22, ww + .8, .75, .12, T); 
                if k: [box(x - .7 + j * .2, -.12, wz, .035, .035, hh + .1, D) for j in range(8)]; [box(x, -.12, wz - hh / 2 + .3 + j * .55, ww + .1, .04, .04, D) for j in range(4)]
                else: box(x + 1.4, -.25, wz - .9, .85, .55, .6, AC); box(x + 1.4, -.54, wz - .9, .5, .02, .45, D)
            if i == 1:
                box(x, -.55, z - 1.86, 3.7, 1.3, .16, T); [box(x - 1.8 + j * .24, -1.15, z - 1.3, .04, .04, 1.0, F) for j in range(16)]; box(x, -1.15, z - .8, 3.7, .07, .07, F)
                if k: [box(x - 1.3 + j * .52, -.9, z - .25, .40, .03, .7 + .2 * (j % 3), cl[(j + bx + fl * 2) % 5]) for j in range(6)]; box(x, -.9, z + .16, 3.4, .02, .02, D)
            if i == 2:
                box(x, .1, wz + hh / 2 + .2, ww + .5, .5, .24, T); [box(x + q * (ww / 2 + .36), -.05, wz, .62, .08, hh, F) for q in (-1, 1)]; [box(x + q * (ww / 2 + .36), -.11, wz - hh / 2 + .2 + j * .23, .52, .05, .05, D) for q in (-1, 1) for j in range(10)]; box(x, -.2, z - 1.72, 2.4, .7, .14, T); [box(x - 1.1 + j * .22, -.5, z - 1.4, .05, .05, .6, D) for j in range(11)]; box(x, -.5, z - 1.08, 2.3, .06, .06, D)
            if i == 3: box(x, -.1, z - 1.7, 4, .5, .5, T); box(x - 2, -.12, z, .22, .5, 4, T)
    P = '/tmp/w/f%d.exr' % i; s.render.image_settings.file_format = 'PNG'; s.render.filepath = '/tmp/w/f%d.png' % i; bpy.ops.render.render(write_still=True)
    for m in bpy.data.materials: N = m.node_tree.nodes; L = m.node_tree.links; e = N.new('ShaderNodeEmission'); v = m.get('kind', 0); e.inputs[0].default_value = (v, v, v, 1); L.new(e.outputs[0], N['Material Output'].inputs[0])
    s.view_settings.view_transform = 'Raw'; s.cycles.samples = 4; s.cycles.use_denoising = False; s.render.filepath = '/tmp/w/m%d.png' % i; bpy.ops.render.render(write_still=True); c = np.asarray(Image.open('/tmp/w/f%d.png' % i).convert('RGB')).astype('f4'); m = np.asarray(Image.open('/tmp/w/m%d.png' % i).convert('L')); g = np.random.default_rng(i).random((8, 8)); g = np.asarray(Image.fromarray((g * 255).astype('u1')).resize((S, S), 3)).astype('f4') / 255; c = c * (.90 + .16 * g[..., None]); return np.dstack([np.clip(c, 0, 255), m]).astype('u1')
A = np.concatenate([front(i) for i in range(4)], 1); Image.fromarray(A[..., :3]).save(out + '/front.webp', quality=86, method=6); Image.fromarray(A[..., 3]).save(out + '/front-m.webp', quality=80, method=6)
