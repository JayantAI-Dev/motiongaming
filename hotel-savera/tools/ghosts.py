"""The four who never checked out, the six from the other stories, the guard's own hand, and the painted guests on the walls.
  python ghosts.py makehuman-data/package out_dir img_dir [bodies | names] [hand] [art]
Bodies come from Smash Adda's character builder (MakeHuman, CC0). Here they get dead skin, a jaw that opens too far, and teeth."""
import sys, os, numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter
here = os.path.dirname(os.path.abspath(__file__)); data, out, img, *what = sys.argv[1:]; tmp = '/tmp/ghosts'; os.makedirs(tmp, exist_ok=True)
src = open(here + '/../../smash-adda/tools/humans.py').read().split("if __name__ == '__main__'")[0]; sys.argv = ['humans.py', '--data', data, '--out', out]; H = {'__name__': 'humans', '__file__': here}; exec(compile(src, 'humans.py', 'exec'), H)
T, jpos, raster, srgb, F, UV = (H[k] for k in ('T', 'jpos', 'raster', 'srgb', 'F', 'UV')); IND, EYE = H['IND'], H['EYE']; rng = np.random.default_rng(3)
def fb(s, f):
    from scipy.ndimage import zoom
    a = 0; w = .5
    for i in range(5): n = f * 2 ** i; a = a + w * zoom(np.random.default_rng(s + i).random((n, n)), 1024 / n, order=3)[:1024, :1024]; w *= .5
    return a
old_skin = H['skin_tex']
def skin(p, v, size=1024):
    im = np.asarray(old_skin(p, v, size), float); d = p.get('dead')
    if not d: return Image.fromarray(im.astype('u1'))
    body = F[F[:, 5] == 0]; pos, m = raster(UV[body[:, 6:10]], v[body[:, 1:5]], size); eL, eR = jpos(v, 'eye.L____head'), jpos(v, 'eye.R____head'); s = eL[0] - eR[0]; ey = (eL[1] + eR[1]) / 2; X = pos[..., 0] / s; Y = (pos[..., 1] - ey) / s; Z = (pos[..., 2] - eL[2]) / s; face = m * np.clip((Z + .75) / .5, 0, 1)
    l = im.mean(2, keepdims=True); im = l + (im - l) * .28; im = im * srgb(d) / 255 * 1.25; n = fb(11, 6)[..., None]; im = im * (.62 + .75 * n); g = gaussian_filter(fb(40, 10), 1); vein = np.exp(-(np.abs(g - .5) / .006) ** 2) * (fb(60, 4) > .47); im = im * (1 - .42 * gaussian_filter(vein, .8)[..., None] * np.array([.8, 1, .7]))
    def dark(k, c, a): nonlocal im; k = (np.clip(k, 0, 1) * a)[..., None]; im = im * (1 - k) + srgb(c) * k
    for sx in (-.5, .5): r = np.hypot((X - sx) / .40, (Y + .04) / .33); dark((1.25 - r) * 1.3 * face, '#120a0c', .93); dark(np.exp(-((X - sx * 1.05) / .035) ** 2) * (Y < -.2) * (Y > -1.1 + .5 * abs(sx)) * (.4 + n[..., 0]) * face, '#160a0a', .55 * p.get('tears', 0))
    r = np.hypot(X / .36, (Y + 1.12) / .10); dark((1.35 - r) * 1.5 * face, '#1c0c0e', .7); dark((np.abs(X) - .72) * 2 * (Y > -1.1) * (Y < -.1) * face, '#1c1614', .5)
    return Image.fromarray(np.clip(im, 0, 255).astype('u1'))
H['skin_tex'] = skin
old_cloth = H['cloth_tex']
def cloth(px, fv, p, size=1024):
    im, nm = old_cloth(px, fv, p, size); a = np.asarray(im, float); n = fb(80, 5); g = np.clip((n - .38) * 3.2, 0, 1)[..., None]; a = a * (.35 + .75 * g)
    if p.get('blood'): k = np.clip((fb(95, 7) - .50) * 14, 0, 1)[..., None] * .85; a = a * (1 - k) + np.array([46, 9, 7]) * k
    return Image.fromarray(np.clip(a, 0, 255).astype('u1')), nm
H['cloth_tex'] = cloth
def expr(p):
    e = 'expression/units/caucasian/'; s = lambda *l: sum(T(e + n) * w for n, w in l)
    return [s(('eye-left-closure', 1), ('eye-right-closure', 1)), s(('mouth-corner-puller', 1.25), ('mouth-parling', .8), ('mouth-elevation', .4)), s(('mouth-open', 1.4), ('mouth-depression', .5), ('eyebrows-left-up', .5), ('eyebrows-right-up', .5), ('eye-left-opened-up', .8), ('eye-right-opened-up', .8)), s(('eyebrows-left-down', 1), ('eyebrows-right-down', 1), ('mouth-depression', .7))]
if what: H['expr'] = expr
# teeth ride along with the face
old_prim = H['primitive']; SELF = {}
def prim(G, v, q, uq, uv, bw, mat, morphs=None, zero=None):
    return old_prim(G, v, q, uq, uv, bw, mat, morphs, zero)
def teeth_build(name, p):
    s = src.split('def build(name, p):')[1].split('\ndef sari(')[0]
    s = s.replace("    px = Proxy('eyes', 'Low-Poly')", "    tp = Proxy('teeth', 'Teeth_Base'); prims.append(primitive(G, sc(tshrink(tp.fit(v, hs))), tp.q, tp.uq, tp.uv, tp.bw(), G.material('teeth', G.image(tp.tex('').convert('RGB').resize((256, 256))), .35), [(m[tp.ref] * tp.w[:, :, None]).sum(1) * k * hsz for m in ms]))\n    px = Proxy('eyes', 'Low-Poly')")
    H['tshrink'] = lambda q: q.mean(0) + (q - q.mean(0)) * [.80, .92, .86]; exec(compile('def build(name, p):' + s, 'build', 'exec'), H); H['build'](name, p)
GAUNT = {**EYE, '*cheek/@-cheek-bones-out': .9, '*cheek/@-cheek-volume-decr': 1.0, 'head/head-age-incr': .4}
def ok(ex): return {k: v for k, v in ex.items() if all(('data/targets/' + k.lstrip('*').replace('@', s) + '.target') in H['TI'] for s in ('lr' if k[0] == '*' else 'l'))}
BODIES = {
 'babu': dict(g=0, age=21, weight=-.7, muscle=-.3, height=-.1, race=IND, tone=.4, head=1.0, hair='short01', haircol='#0c0a0a', clothes=['male_elegantsuit01', 'shoes02'], top='#7a1018', bottom='#17141c', dead='#b8c4b8', mood=0, extra=GAUNT),
 'roshni': dict(g=1, age=25, weight=-.6, muscle=-.3, height=.1, race=IND, tone=.3, head=1.0, hair='long01', haircol='#0a0808', clothes=['female_casualsuit02', 'shoes05'], top='#7a0f1a', bottom='#7a0f1a', sari=1, dead='#c4ccd0', tears=1, mood=0, extra=GAUNT),
 'cook': dict(g=0, age=52, weight=.75, muscle=.6, height=.35, race=IND, tone=.5, head=1.0, hair=None, clothes=['male_worksuit01', 'shoes02'], top='#8a8676', bottom='#4a463e', stubble=.3, dead='#a8aca0', blood=1, mood=0, extra=ok({**EYE, 'head/head-square': .5})),
 'pinto': dict(g=0, age=64, weight=-.8, muscle=-.4, height=.9, race=IND, tone=.3, head=1.0, hair='short04', haircol='#3a3836', clothes=['male_elegantsuit01', 'shoes02'], top='#0c0c10', bottom='#0c0c10', moustache='#1c1a1a', dead='#b4b8c0', mood=0, extra=GAUNT),
 'captain': dict(g=0, age=66, weight=.55, muscle=.4, height=.55, race=IND, tone=.2, head=1.0, hair='short04', haircol='#b8bab0', clothes=['male_elegantsuit01', 'shoes02'], top='#101c30', bottom='#0c1420', moustache='#a8aaa0', stubble=1.6, dead='#86a89c', blood=0, mood=0, extra=GAUNT),
 'sister': dict(g=1, age=44, weight=-.75, muscle=-.4, height=.75, race=IND, tone=.12, head=1.0, hair='bob02', haircol='#0c0a0a', clothes=['female_elegantsuit01', 'shoes02'], top='#c8ccc4', bottom='#c8ccc4', blood=1, dead='#c8ccc8', tears=1, mood=0, extra=GAUNT),
 'tc': dict(g=0, age=58, weight=-.85, muscle=-.5, height=1.0, race=IND, tone=.35, head=1.0, hair='short02', haircol='#1a1816', clothes=['male_elegantsuit01', 'shoes02'], top='#14161c', bottom='#c0bcae', moustache='#14100e', dead='#a8b0a4', mood=0, extra=GAUNT),
 'passenger': dict(g=1, age=70, weight=-.6, muscle=-.5, height=-.3, race=IND, tone=.35, head=1.0, hair='long01', haircol='#a8a69c', clothes=['female_casualsuit02', 'shoes05'], top='#5a5648', bottom='#46423a', sari=2, dead='#b0b0a0', mood=0, extra=GAUNT),
 'miner': dict(g=0, age=55, weight=-.35, muscle=.9, height=.45, race=IND, tone=.7, head=1.0, hair=None, clothes=['male_worksuit01', 'shoes02'], top='#2c2a28', bottom='#1c1a1a', stubble=1.2, dead='#5c5852', blood=0, mood=0, extra=GAUNT),
 'churail': dict(g=1, age=27, weight=-.9, muscle=-.5, height=.95, race=IND, tone=.6, head=1.0, hair='long01', haircol='#060505', clothes=['female_casualsuit02', 'shoes05'], top='#1a1416', bottom='#1a1416', sari=3, dead='#8c8a8c', tears=1, mood=0, extra=GAUNT),
}
SARI = {1: ('#efe6d2', '#a5161f', '#d9a441'), 2: ('#8a8478', '#5a5a50', '#6a6458'), 3: ('#7a1418', '#c08a30', '#d8a040')}
for b in BODIES.values(): b['extra'] = ok(b['extra'])
for n, p in BODIES.items():
    if 'bodies' in what or n in what:
        H['srgb'] = (lambda k: lambda h: srgb({'#efe6d2': SARI[k][0], '#a5161f': SARI[k][1], '#d9a441': SARI[k][2]}.get(h, h)))(p['sari']) if p.get('sari', 1) > 1 else srgb; teeth_build(n, dict(p))
if 'hand' in what:
    sys.path.insert(0, here); from mesh import Mesh, write
    p = dict(BODIES['babu'], g=0, age=30, dead=None, weight=0, muscle=.4, tone=.45, extra={}); v = H['shape'](p); v0 = v; v = H['posehands'](v, 'R'); k = .1; KEEP = H['KEEP']; W = H['FULLW']; w = W[:, KEEP.index('handR')] + W[:, KEEP.index('foreR')]; body = F[F[:, 5] == 0]; f = body[(w[body[:, 1:5]] > .6).all(1)]
    kn = jpos(v0, 'finger2-1.R____head') - jpos(v0, 'finger5-1.R____head'); kn /= np.linalg.norm(kn); al = jpos(v0, 'finger3-1.R____head') - jpos(v0, 'wrist.R____head'); al -= kn * (al @ kn); al /= np.linalg.norm(al); pn = np.cross(al, kn)
    if pn[1] > 0: pn = -pn
    o = jpos(v, 'finger3-1.R____head') * .62 + jpos(v, 'wrist.R____head') * .38 + pn * .24; tex = np.asarray(old_skin(p, v0), float); N = H['vnormals'](v, body[:, 1:5]); M = np.stack([-al, -pn, kn]); M = M if np.linalg.det(M) > 0 else np.stack([al, -pn, kn])    # torch along +z = towards the index finger, back of the hand up
    vi = f[:, 1:5].ravel(); ui = f[:, 6:10].ravel(); P = (v[vi] - o) @ M.T * k; n = N[vi] @ M.T; uv = UV[ui]; c = tex[((1 - uv[:, 1]) * 1023).astype(int) % 1024, (uv[:, 0] * 1023).astype(int) % 1024]; q = np.arange(len(vi)).reshape(-1, 4); tri = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); u, inv = np.unique(np.round(np.c_[P, n], 4), axis=0, return_inverse=True); inv = inv.ravel(); first = np.zeros(len(u), int); first[inv] = np.arange(len(inv)); tri = inv[tri]; P, n, c = P[first], n[first], c[first]; m = Mesh(); fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); tri = tri if (fn * n[tri[:, 0]]).sum() > 0 else tri[:, ::-1]
    m.add('skin', P, n, P[:, :2] * 4, tri, C=np.c_[c, np.full(len(c), 255.)]); wr = (jpos(v, 'wrist.R____head') - o) @ M.T * k; el = (jpos(v, 'lowerarm01.R____head') - o) @ M.T * k; d = el - wr; L = np.linalg.norm(d); d /= L; a = np.cross(d, [0, 0, 1.]); a /= np.linalg.norm(a); b = np.cross(d, a)
    def sl(u, t): q = t * L * 1.3 + .015; th = u * 2 * np.pi; r = .037 + .022 * t + .003 * np.sin(t * 60 + np.sin(th * 2)) * (t > .1) + .004 * (t < .09); return wr + d * q[..., None] + (np.cos(th) * r)[..., None] * a + (np.sin(th) * r)[..., None] * b
    m.grid('cloth', sl, 28, 40, '#7a6a48', (.3, .6), two=True); write(out + '/hand.bin', [dict(n='hand', m=k_, **dict(zip('VNUCF', m.get(k_)))) for k_ in m.p], dict(wrist=wr.tolist()))
# ---------- the paintings: who stayed here, once with living eyes and once without
GUESTS = [
 dict(BODIES['babu'], dead=None, weight=-.1), dict(BODIES['roshni'], dead=None, weight=0, tears=0, hair='ponytail01'), dict(BODIES['cook'], dead=None), dict(BODIES['pinto'], dead=None, weight=-.3),
 dict(g=1, age=62, weight=.3, muscle=0, height=0, race=dict(caucasian=1), tone=.02, head=1.0, hair='Wig_bun_blonde', haircol='#a09a90', clothes=['female_elegantsuit01', 'shoes02'], top='#2a2340', bottom='#2a2340', extra=EYE),
 dict(g=0, age=58, weight=.3, muscle=.3, height=.2, race=dict(caucasian=1), tone=.05, head=1.0, hair='short03', haircol='#8a7a68', moustache='#6a5a48', clothes=['male_elegantsuit01', 'shoes02'], top='#5a3a1c', bottom='#2a2a2a', extra=EYE),
 dict(g=1, age=34, weight=.1, muscle=0, height=0, race=IND, tone=.35, head=1.0, hair='bob01', haircol='#120c0a', clothes=['female_elegantsuit01', 'shoes02'], top='#1c4a40', bottom='#1c4a40', bindi=1, extra=EYE),
 dict(g=0, age=70, weight=-.2, muscle=0, height=0, race=IND, tone=.5, head=1.0, hair='short04', haircol='#c8c4bc', moustache='#d0ccc4', clothes=['male_elegantsuit01', 'shoes02'], top='#d8ccb0', bottom='#d8ccb0', extra=EYE)]
def paint(i, odd):
    import bpy, mathutils
    n = f'g{i}{"x" if odd else ""}'; p = dict(GUESTS[i]); 
    if odd: p.update(dead='#b0b4b0', mood=0)
    if not os.path.exists(f'{tmp}/{n}.glb'): H['A'].out = tmp; teeth_build(n, p)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{tmp}/{n}.glb'); sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); ms = [o for o in sc.objects if o.type == 'MESH']
    if odd:
        for m in bpy.data.materials:
            if m.name.startswith('eyes'): b = m.node_tree.nodes['Principled BSDF']; [m.node_tree.links.remove(l) for l in list(b.inputs['Base Color'].links)]; b.inputs['Base Color'].default_value = (.002, .002, .002, 1); b.inputs['Roughness'].default_value = .08
        for o in ms:
            if o.data.shape_keys: o.data.shape_keys.key_blocks['smile'].value = 1.15; o.data.shape_keys.key_blocks['frown'].value = .5
    P = []
    for o in ms: e = o.evaluated_get(dg); me = e.to_mesh(); P.append(np.array([(o.matrix_world @ q.co)[:] for q in me.vertices]))
    body = max(P, key=len); top = body[:, 2].max(); hd = body[body[:, 2] > top - .2]; hx, hy = ((hd.max(0) + hd.min(0)) / 2)[:2]; t = mathutils.Vector((hx, hy, top - .205)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 85; side = -.3 if i % 2 else .3; cam.location = t + mathutils.Vector((side if not odd else side * .3, -1.75, .0)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def light(l, e, s, c): o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); o.data.energy = e; o.data.size = s; o.data.color = c; sc.collection.objects.link(o); o.location = t + mathutils.Vector(l); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    light((-1.1 * np.sign(side), -1.2, 1.0), 26, .5, (1, .86, .66)); light((1.2 * np.sign(side), .3, .5), 7, .6, (1, .7, .45)); sc.world = bpy.data.worlds.new('w'); sc.render.film_transparent = True; sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = True; sc.render.resolution_x = 256; sc.render.resolution_y = 320; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .4; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{tmp}/{n}.png'; bpy.ops.render.render(write_still=True)
def canvas(i, odd):
    n = f'{tmp}/g{i}{"x" if odd else ""}.png'; a = np.asarray(Image.open(n).convert('RGBA'), float) / 255; y, x = np.mgrid[0:320, 0:256] / np.array([320, 256]).reshape(2, 1, 1); bgc = np.array([[.16, .10, .05], [.10, .12, .08], [.14, .07, .06], [.07, .08, .10]][i % 4]); g = np.clip(1.5 - 1.6 * np.hypot(x - .5, y - .38), .15, 2)[..., None]; r = np.random.default_rng(i + 9); st = gaussian_filter(r.random((320, 256)), (1, 6)); st = (st - st.mean()) / st.std(); bg = np.sqrt(bgc * g) * (1 + .10 * st[..., None]); im = bg * (1 - a[..., 3:]) + a[..., :3] * a[..., 3:]
    ang = gaussian_filter(r.random((320, 256)), 9); q = np.asarray(Image.fromarray((np.clip(im, 0, 1) * 255).astype('u1')).filter(ImageFilter.ModeFilter(5)), float) / 255; im = q * .7 + im * .3; im = im * np.array([1.05, .93, .72]) * (1 + .05 * st[..., None]); c = gaussian_filter(r.random((320, 256)), 2.2); c = (c - c.mean()) / c.std(); im *= (1 - .45 * np.exp(-(np.abs(c) / .045) ** 2))[..., None]; v = np.clip(1.25 - 1.0 * np.hypot((x - .5) * 1.1, y - .45), .3, 1)[..., None]; return Image.fromarray((np.clip(im * v, 0, 1) * 255).astype('u1'))
if 'art' in what:
    for odd in (0, 1):
        A = Image.new('RGB', (1024, 683), (20, 16, 12))
        for i in range(8):
            if not os.path.exists(f'{tmp}/g{i}{"x" if odd else ""}.png'): paint(i, odd)
            A.paste(canvas(i, odd), (i % 4 * 256, i // 4 * 320))
        d = ImageDraw.Draw(A); d.rectangle((0, 641, 128, 683), fill=(120, 8, 6)); import glob; f = ImageFont.load_default(26); d.text((64, 662), 'EXIT', font=f, fill=(255, 210, 190), anchor='mm'); A.save(f'{img}/art{odd}.webp', quality=86, method=6)
