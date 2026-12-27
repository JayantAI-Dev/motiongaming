"""The four places in Chhoo Mantar, built and path-traced in Blender Cycles (`pip install bpy OpenEXR`).
Building blocks come from Talwar's forts (../../talwar/tools/forts.py) and Smash Adda's scene helpers.
Each place gives the game five things: the light that reaches the camera as real (HDR) values squeezed into a webp, the bare colour of
every surface and the way it faces (so spells can light the place up live), its depth, and a small picture of all the light around you.
  python places.py baoli|yantra|bargad|mahal --out ../img --people ../models [--w 4096 --spp 40] [--quick]"""
import sys, os; here = os.path.dirname(os.path.abspath(__file__))
FORTS = here + '/../../talwar/tools/forts.py'; __file__ = FORTS; exec(open(FORTS).read().split('# ====')[0].replace("ap.parse_args()", "ap.parse_args()"))
import OpenEXR
from PIL import Image
TAU = 2 * pi

# ---------- shared materials and props ----------
def nodes(m): return m.node_tree, m.node_tree.nodes.new, m.node_tree.links.new, m.node_tree.nodes['Principled BSDF']
def dust(m, col, lo=.55, hi=.8, amt=1, rough=.9, nscale=1.5):
    """snow or moss: lies on whatever faces up"""
    nt, N, L, b = nodes(m); g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Normal'], s.inputs[0]); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = nscale; n.inputs['Detail'].default_value = 6; tc = N('ShaderNodeTexCoord'); L(g.outputs['Position'], n.inputs['Vector'])
    a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = .5; a.inputs[2].default_value = -.25; L(n.outputs[0], a.inputs[0]); d = N('ShaderNodeMath'); L(a.outputs[0], d.inputs[0]); L(s.outputs[2], d.inputs[1]); r = N('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; r.inputs[4].default_value = amt; L(d.outputs[0], r.inputs[0])
    for key, val in (('Base Color', (*rgb(col), 1)), ('Roughness', rough), ('Metallic', 0)):
        sock = b.inputs[key]; mx = N('ShaderNodeMix'); mx.data_type = 'RGBA' if key == 'Base Color' else 'FLOAT'; i = (6, 7, 2) if key == 'Base Color' else (2, 3, 0); L(r.outputs[0], mx.inputs[0])
        if sock.is_linked: L(sock.links[0].from_socket, mx.inputs[i[0]])
        else: mx.inputs[i[0]].default_value = sock.default_value
        mx.inputs[i[1]].default_value = val; L(mx.outputs[i[2]], sock)
    return m
def stains(m, col='#2a2a20', amt=.6, scale=.8):
    """dark weather streaks that run down old walls"""
    nt, N, L, b = nodes(m); g = N('ShaderNodeNewGeometry'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.2 * scale, 2.2 * scale, .22 * scale); L(g.outputs['Position'], mp.inputs[0]); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; L(mp.outputs[0], n.inputs['Vector']); r = N('ShaderNodeMapRange'); r.inputs[1].default_value = .46; r.inputs[2].default_value = .68; r.inputs[4].default_value = amt; L(n.outputs[0], r.inputs[0]); s = b.inputs['Base Color']; mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; L(r.outputs[0], mx.inputs[0])
    if s.is_linked: L(s.links[0].from_socket, mx.inputs[6])
    else: mx.inputs[6].default_value = s.default_value
    mx.inputs[7].default_value = (*rgb(col), 1); L(mx.outputs[2], s); return m
def water(y, x0, z0, x1, z1, col='#06262c', rough=.02, bump=.10, scale=2.2):
    m = mat('water', col, rough, bump=bump, bscale=scale, spec=.6, coat=0); nt, N, L, b = nodes(m); b.inputs['IOR'].default_value = 1.33; return quad(x0, y, z0, x1, y, z1, m)
DIYA = {}
def diya(x, y, z, s=1, power=0, col='#ff9a3c'):
    """a clay lamp with a flame; one shape, copied hundreds of times"""
    if not DIYA:
        clay = mat('clay', '#a4552c', .7, col2='#7d3c1c', nscale=20); oil = mat('oil', '#3a1c08', .1); fl = mat('dflame', '#ff8a24', .5, emit=55); f2 = mat('dflame2', '#ffd58a', .5, emit=120)
        DIYA['p'] = group(lambda: (lathe(0, 0, 0, [(0, 0), (.035, 0), (.072, .032), (.066, .036), (.05, .026), (0, .024)], clay, n=20), lathe(0, .024, -.045, [(0, 0), (.012, .012), (.017, .034), (.011, .066), (.004, .094), (0, .112)], fl, n=10), lathe(0, .027, -.045, [(0, 0), (.008, .010), (.010, .026), (.005, .05), (0, .068)], f2, n=8)))
        for o in DIYA['p']: o.location.z -= 500
    M = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(R.random() * TAU, 4, 'Z') @ Matrix.Scale(s, 4)
    for o in DIYA['p']:
        c = o.copy(); bpy.context.scene.collection.objects.link(c); L0 = o.location.copy(); L0.z += 500; c.matrix_world = M @ Matrix.Translation(L0)
    if power: point(x, y + .13 * s, z, power, col, .05)
def lantern(x, y, z, s, glass, frame, power, col, rope=None):
    """a hanging lantern: metal cage, glowing glass"""
    lathe(x, y, z, [(0, -.30 * s), (.05 * s, -.27 * s), (.13 * s, -.20 * s), (.14 * s, -.17 * s), (0, -.17 * s)], frame, n=8); lathe(x, y, z, [(.105 * s, -.17 * s), (.15 * s, 0), (.105 * s, .15 * s)], glass, n=8); lathe(x, y, z, [(.16 * s, .15 * s), (.13 * s, .19 * s), (.05 * s, .27 * s), (.02 * s, .34 * s), (0, .36 * s)], frame, n=8)
    for k in range(8): a = TAU * k / 8; cyl((x + sin(a) * .108 * s, y - .17 * s, z + cos(a) * .108 * s), (x + sin(a) * .155 * s, y, z + cos(a) * .155 * s), .007 * s, frame, n=6); cyl((x + sin(a) * .155 * s, y, z + cos(a) * .155 * s), (x + sin(a) * .108 * s, y + .15 * s, z + cos(a) * .108 * s), .007 * s, frame, n=6)
    if rope: cyl((x, y + .35 * s, z), (x, rope, z), .006 * s, frame, n=6)
    if power: point(x, y - .32 * s, z, power, col, .12 * s)
def ringplate(r0, r1, h, y, m, x=0, z=0, seg=96): return lathe(x, y, z, [(r0, 0), (r0, h), (r1, h), (r1, 0)], m, n=seg)
def starsky(top, mid, low, strength, dens=1, milky=None, moon=None, glow=None):
    """night: gradient, stars, the Milky Way, a moon with its halo"""
    nt, r, bg = sky(top, mid, low, strength); N = nt.nodes.new; L = nt.links.new; tc = N('ShaderNodeTexCoord'); base = r.outputs[0]; bg.inputs[1].default_value = 1; vm = N('ShaderNodeVectorMath'); vm.operation = 'SCALE'; vm.inputs['Scale'].default_value = strength; L(base, vm.inputs[0]); tot = vm.outputs[0]
    def plus(a, b): v = N('ShaderNodeVectorMath'); L(a, v.inputs[0]); L(b, v.inputs[1]); return v.outputs[0]
    def scale(col, k): v = N('ShaderNodeVectorMath'); v.operation = 'SCALE'; v.inputs[0].default_value = col; L(k, v.inputs['Scale']); return v.outputs[0]
    def math_(op, a, b=0, c=0):
        m = N('ShaderNodeMath'); m.operation = op
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'links') or not isinstance(v, (int, float)): L(v, m.inputs[i])
            else: m.inputs[i].default_value = v
        return m.outputs[0]
    for sc_, th, k in ((70, .030, 5 * dens), (150, .045, 2.2 * dens), (260, .06, 1.2 * dens)):
        v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = sc_; L(tc.outputs['Generated'], v.inputs['Vector']); s = N('ShaderNodeSeparateColor'); L(v.outputs['Color'], s.inputs[0]); d = math_('MULTIPLY_ADD', v.outputs['Distance'], -1 / th, 1); d = math_('MAXIMUM', d, 0); b = math_('POWER', s.outputs[0], 5); q = math_('MULTIPLY', math_('MULTIPLY', d, b), k); cm = N('ShaderNodeMix'); cm.data_type = 'RGBA'; L(s.outputs[1], cm.inputs[0]); cm.inputs[6].default_value = (1, .78, .55, 1); cm.inputs[7].default_value = (.62, .78, 1, 1); w = N('ShaderNodeVectorMath'); w.operation = 'SCALE'; L(cm.outputs[2], w.inputs[0]); L(q, w.inputs['Scale']); tot = plus(tot, w.outputs[0])
    if milky:
        ax, k, c1, c2 = milky; dt = N('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = V(*ax).normalized(); L(tc.outputs['Generated'], dt.inputs[0]); a = math_('ABSOLUTE', dt.outputs['Value']); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 12; n.inputs['Roughness'].default_value = .66; n.inputs['Distortion'].default_value = .6; L(tc.outputs['Generated'], n.inputs['Vector']); a = math_('MULTIPLY_ADD', n.outputs[0], .34, math_('SUBTRACT', a, .17)); g = math_('EXPONENT', math_('MULTIPLY', math_('MULTIPLY', a, a), -46)); n2 = N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 9; n2.inputs['Detail'].default_value = 12; n2.inputs['Roughness'].default_value = .7; L(tc.outputs['Generated'], n2.inputs['Vector']); g = math_('MULTIPLY', g, math_('POWER', math_('MULTIPLY', n2.outputs[0], 1.75), 5)); tot = plus(tot, scale([c * k for c in rgb(c1)], g)); tot = plus(tot, scale([c * k for c in rgb(c2)], math_('MULTIPLY', g, g)))
    for d in (moon, glow):
        if not d: continue
        dr, pw, k, col = d; dt = N('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = V(*dr).normalized(); L(tc.outputs['Generated'], dt.inputs[0]); tot = plus(tot, scale([c * k for c in rgb(col)], math_('POWER', math_('MAXIMUM', dt.outputs['Value'], 0), pw)))
    L(tot, bg.inputs[0]); return nt
def moonball(d, r, e, col='#eaf0ff'):
    d = Vector(d).normalized(); m = mat('moonm', col, .9, emit=e, col2='#9fb0cc', nscale=.028, lo=.42, hi=.62); o = ball(d.x * 800, d.y * 800, d.z * 800, r, m, seg=64); o.visible_diffuse = False; o.visible_shadow = False; return o
def rubble(x, z, y, n, sp, sz, m):
    for i in range(n): s = sz * (.4 + R.random()); box(x + R.uniform(-sp, sp), y, z + R.uniform(-sp, sp), s, s * R.uniform(.4, .8), s * R.uniform(.6, 1.2), m, ry=R.random() * 3, rz=R.uniform(-.2, .2), bevel=s * .12)

# ================================================================ Chand Kund: a stepwell by moonlight
def baoli():
    st = stains(mat('stone', '#b98a5e', .82, col2='#8f6440', nscale=1.1, bump=.4, bscale=18, lo=.3, hi=.72), '#3a3026', .7); st2 = stains(mat('stone2', '#c79c6d', .78, col2='#a3774c', nscale=1.7, bump=.3, bscale=24), '#4a3c2c', .55); pale = mat('pale', '#e0c79c', .7, col2='#c3a273', nscale=1.7, bump=.2, bscale=26); gold = mat('gold', '#d9a441', .25, 1); wet = mat('wet', '#5f4733', .28, col2='#46332a', nscale=1.6, bump=.25, bscale=20, coat=.3)
    H_, D_, W_ = 1.62, 1.02, 3.05; n = 7
    def unit():      # a pair of flights that climb to one small landing: the zigzag of a stepwell
        for k in range(n):
            h = H_ * (k + 1) / n; w = W_ * (1 - (k + .15) / n) ; box(0, 0, .30, w, h, .62, st2 if k % 2 else st, bevel=.014)
        for sg in (-1, 1): pass
    U = group(unit); niche = group(lambda: (put(plate([arch(.44, .42, .24, 3)], .05, mat('dk', '#2a1a12', .95)), 0, .30, .012), put(plate([arch(.60, .42, .30, 3), arch(.44, .42, .24, 3)], .08, pale), 0, .30, .03)))
    tiers = 8; back = -9.6; side = 9.0
    for t in range(tiers):
        y = -.35 + t * H_; zb = back - t * D_; xs = side + t * D_; w = 2 * xs + 8
        box(0, y, zb - 4, w, H_, 8, st, bevel=.02); box(0, y + H_ - .07, zb - 3.96, w, .07, 8.06, pale if t % 2 else st2, bevel=.012)
        for sg in (-1, 1): box(sg * (xs + 4), y, -4, 8, H_, 26, st, bevel=.02); box(sg * (xs + 3.96), y + H_ - .07, -4, 8.06, .07, 26, pale if t % 2 else st2, bevel=.012)
        m = int(xs / W_) + 1
        for i in range(-m, m + 1):
            x = (i + (.5 if t % 2 else 0)) * W_
            if abs(x) > xs - 1.2: continue
            if t == 0 and abs(x) < 2.0: continue
            copy(U, x, y, zb); copy(niche, x + W_ / 2, y, zb) if abs(x + W_ / 2) < xs - .5 else 0
        for i in range(-1, 6):
            z = zb + 1.9 + (i + (.5 if t % 2 else 0)) * W_
            if z > 8: continue
            for sg in (-1, 1): copy(U, sg * xs, y, z, -sg * pi / 2); copy(niche, sg * xs, y, z + W_ / 2, -sg * pi / 2)
    for o in U + niche: o.hide_render = True; o.location.z -= 300
    # the pavilion at the top, and small domed kiosks along the rim
    yt = -.35 + tiers * H_; zt = back - tiers * D_ - 1.2; lit = []
    def bay(w, h):
        o = plate([[(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], arch(w * .70, h * .44, h * .28, 4)], .4, st2); put(o, 0, 0, 0)
        for sg in (-1, 1): column(sg * w / 2, .28, h * .94, .10, pale)
    for f, (bw, nb, hh) in enumerate(((2.9, 7, 3.4), (2.9, 5, 3.0))):
        B = group(lambda: bay(bw, hh)); yy = yt + (0 if f == 0 else 3.7)
        for i in range(nb): copy(B, (i - (nb - 1) / 2) * bw, yy, zt - f * .8); point((i - (nb - 1) / 2) * bw, yy + 1.4, zt - f * .8 - 1.3, 95, '#ff9440', .3)
        for o in B: bpy.data.objects.remove(o)
        box(0, yy, zt - 3.6 - f * .8, nb * bw, hh, .3, st, bevel=0); box(0, yy + hh, zt - 1.6 - f * .8, nb * bw + .8, .3, 4.4, pale, bevel=.02); mesh('cj', [(-nb * bw / 2 - .6, yy + hh + .1, zt + .3 - f * .8), (nb * bw / 2 + .6, yy + hh + .1, zt + .3 - f * .8), (nb * bw / 2 + .9, yy + hh - .22, zt + 1.1 - f * .8), (-nb * bw / 2 - .9, yy + hh - .22, zt + 1.1 - f * .8)], [(0, 1, 2, 3)], st2)
    yy = yt + 7.0; dome(0, yy, zt - 2.4, 2.1, pale, gold, 18)
    for sx in (-1, 1): chhatri(sx * 5.6, yy, zt - 1.8, .95, 1.6, pale, pale, gold); chhatri(sx * 8.8, yt + 3.7, zt - .9, .95, 1.6, pale, pale, gold); point(sx * 8.8, yt + 4.6, zt - .9, 60, '#ff9440', .2)
    for sx in (-1, 1):
        for z in (-14, -7): chhatri(sx * (side + tiers * D_ + 1.4), yt, z, 1.1, 1.9, pale, pale, gold); point(sx * (side + tiers * D_ + 1.4), yt + 1.1, z, 90, '#ff9440', .2)
    # water, the duelling stone in the middle and stepping stones out to it
    water(-.35, -9.0, -9.6, 9.0, 1.15); box(0, -3.4, -4, 24, 3, 20, mat('deep', '#05181c', .9), bevel=0)
    lathe(0, -.6, -4.4, [(0, .60), (1.95, .60), (2.02, .585), (2.05, .55), (2.05, .47), (1.95, .42), (1.92, .30), (2.10, .22), (2.14, 0)], wet, n=8 * 8); medallion(1.80, (pale, mat('m2', '#7a3a26', .4, coat=.25, col2='#5e2a1c', nscale=4), mat('m3', '#2a5a5e', .35, coat=.3, col2='#1d4448', nscale=4), mat('m4', '#d9a24a', .3, .6)), y=.004, z=-4.4)
    for k in range(4): lathe((-.35, .35, -.25, .3)[k], -.62, -9.0 + k * .85, [(0, .50), (.36, .50), (.40, .46), (.40, 0)], wet, n=28)
    fl = [mat('p1', '#6b513b', .38, col2='#4f3a2b', nscale=1.5, bump=.3, bscale=20, coat=.25), mat('p2', '#745a42', .36, col2='#594231', nscale=1.7, bump=.3, bscale=20, coat=.25)]; paving(-9, 1.15, 9, 6, .72, fl); box(0, -.45, 1.55, 18, .42, .8, wet, bevel=.03)
    # hundreds of small lamps: on the steps, on the water
    for t in range(5):
        y = -.35 + (t + 1) * H_; zb = back - t * D_
        for i in range(int((side + t * D_) * 2 / .78)):
            x = -(side + t * D_) + .4 + i * .78
            if R.random() < .60: diya(x + R.uniform(-.1, .1), y, zb - .16, 1.15)
        for sg in (-1, 1):
            for i in range(14):
                if R.random() < .55: diya(sg * (side + t * D_ + .16), y, -9 + i * .82 + R.uniform(-.1, .1), 1.15)
        for x in range(-3, 4): point(x * (2.6 + t * .2), y + .3, zb + .25, 4.6, '#ff8f35', .12)
        for sg in (-1, 1):
            for z in (-8, -5, -2, 1): point(sg * (side + t * D_ - .25), y + .3, z, 4.6, '#ff8f35', .12)
    for i in range(58):
        for _ in range(30):
            x, z = R.uniform(-7.6, 7.6), R.uniform(-9.0, .6)
            if math.hypot(x, z + 4.4) > 2.5 and not (abs(x) < .9 and z < -5): break
        s = R.uniform(.9, 1.3); lathe(x, -.352, z, [(0, .008), (.11 * s, .012), (.13 * s, .03), (.135 * s, .032), (.12 * s, 0)], mat('leaf', '#2f5a24', .5, col2='#47722c', nscale=9), n=9); diya(x, -.335, z, s, 5 if i % 3 == 0 else 0)
    for k in range(10): a = TAU * k / 10 + .3; diya(sin(a) * 1.86, 0, -4.4 + cos(a) * 1.86, 1.2, 7 if k % 2 else 0)
    for sx in (-1, 1):
        for i in range(6): diya(sx * (1.9 + i * .62), 0, 1.35, 1.2, 6 if i % 2 == 0 else 0)
    # banyan-orange marigold strings between the kiosk posts
    mg, mo = mat('mari', '#e8860a', .8), mat('mari2', '#ffb41e', .8)
    for i in range(5): garland((-7 + i * 2.8, yt + 2.9, zt + .55), (-4.2 + i * 2.8, yt + 2.9, zt + .55), .5, mg, mo, .09)
    md = (-.30, .62, -.72); starsky('#0a1230', '#152250', '#26336a', .55, 1.0, moon=(md, 60, .7, '#8fb0ff')); sun((.30, -.62, -.40), 2.0, '#9db9ff', .02); area(-6, 20, 4, (0, 0, -7), 9, 9, 1500, '#8fb0ff').visible_glossy = False; return dict(exp=.55, key=(-.3, .62, -.72))

# ================================================================ Taara Yantra: a stone observatory under the Milky Way
def yantra():
    st = stains(mat('stone', '#d58f68', .8, col2='#b86f4c', nscale=1.0, bump=.3, bscale=20, lo=.3, hi=.7), '#5a3324', .5); iv = stains(mat('ivory', '#efe0c4', .6, col2='#d8c09a', nscale=1.4, bump=.18, bscale=26), '#8a7458', .45); br = mat('brass', '#c98d2f', .22, 1, col2='#a06a1f', nscale=5, bump=.05); dk = mat('dkst', '#1f2a4a', .16, col2='#141c36', nscale=2.2, coat=.5); gold = mat('gold', '#e2ab3f', .2, 1); ink = mat('ink', '#3a2418', .8)
    fl = [mat('f1', '#5e4a4c', .24, coat=.4, col2='#4a393f', nscale=1.6, bump=.06), mat('f2', '#6a5452', .24, coat=.4, col2='#54424a', nscale=1.8, bump=.06)]; paving(-26, -30, 26, 7, 1.15, fl, joint=.01)
    # the star chart in the floor
    cz = -3.2; lathe(0, 0, cz, [(0, .004), (4.35, .004), (4.35, 0)], dk, n=128)
    for r0, r1 in ((4.18, 4.30), (3.62, 3.66), (2.5, 2.54), (1.30, 1.36)): ringplate(r0, r1, .008, 0, gold, 0, cz)
    for k in range(72): a = TAU * k / 72; L_ = .34 if k % 6 == 0 else .16; o = box(sin(a) * (4.16 - L_ / 2), .002, cz + cos(a) * (4.16 - L_ / 2), .022, .006, L_, gold, ry=a, bevel=0)
    for k in range(12): a = TAU * (k + .5) / 12; box(sin(a) * 3.08, .002, cz + cos(a) * 3.08, .014, .006, 1.06, gold, ry=a, bevel=0)
    rr = random.Random(5)
    for k in range(12):      # a small made-up constellation in every house
        a = TAU * k / 12; pts = []
        for i in range(5): q = a + rr.uniform(-.2, .2); d = rr.uniform(2.65, 3.5); pts.append((sin(q) * d, cz + cos(q) * d)); lathe(pts[-1][0], .003, pts[-1][1], [(0, .008), (.04 if i % 2 else .028, .006), (.045, 0)], gold, n=10)
        for p, q in zip(pts, pts[1:]): cyl((p[0], .006, p[1]), (q[0], .006, q[1]), .006, gold, n=5)
    # compass star
    for k in range(16): a = TAU * k / 16; L_ = 1.22 if k % 4 == 0 else .95 if k % 2 == 0 else .62; mesh('ray', [(sin(a) * L_, .009, cz + cos(a) * L_), (sin(a + .2) * .3, .009, cz + cos(a + .2) * .3), (0, .012, cz), (sin(a - .2) * .3, .009, cz + cos(a - .2) * .3)], [(0, 1, 2, 3)], gold if k % 2 == 0 else br)
    # the great sundial: a ramp of steps that points at the pole star, with curved wings
    def gnomon():
        L_, Hh, w = 15.5, 10.2, 1.5
        for sg in (-1, 1):
            c = [(0, 0), (L_, 0), (L_, Hh), (L_ - .9, Hh), (0, .55)]; holes = []
            for i, (cx, s) in enumerate(((5.2, .62), (7.7, .9), (10.4, 1.22), (13.2, 1.5))): holes.append([(x * s + cx, y * s + .02) for x, y in arch(1.55, 1.25, .8, 4)])
            for i, (cx, s) in enumerate(((10.9, .62), (13.3, .78))): holes.append([(x * s + cx, y * s + 3.9 + i * .3) for x, y in arch(1.5, 1.1, .75, 4)])
            o = plate([c] + holes, .38, st); put(o, sg * w / 2, 0, 0, pi / 2); o2 = plate([[(0, .55), (L_ - .9, Hh), (L_ - .9, Hh + .16), (-.1, .71)]], .50, iv, .01); put(o2, sg * w / 2, 0, 0, pi / 2)
        for i in range(48): t = i / 48; box(0, 0, -(t * (L_ - .9) + .16), w - .3, .55 + (Hh - .55) * t, .31, iv, bevel=.01)
        for i in range(60): t = (i + .5) / 60; box(w / 2 + .20, .30 + (Hh - .55) * t, -(t * (L_ - .9)), .04, .16 if i % 5 else .34, .03, ink, bevel=0)
        chhatri(0, Hh, -L_ + .6, .95, 1.6, iv, iv, gold)
    g = group(gnomon); copy(g, 3.6, 0, -9.6, -.42)
    def wing():
        vs = []; fs = []; N = 40; r0, r1 = 6.2, 7.0
        for i in range(N + 1):
            a = -pi / 2 + (i / N) * pi * .5
            for rr_, zz in ((r0, -.9), (r1, -.9), (r1, .9), (r0, .9)): vs.append((cos(a) * rr_, sin(a) * rr_ + 6.3, zz))
        for i in range(N):
            for k in range(4): a, b = i * 4 + k, i * 4 + (k + 1) % 4; fs.append((a, b, b + 4, a + 4))
        mesh('wing', vs, fs, iv)
        for i in range(46): a = -pi / 2 + (i / 45) * pi * .5; q = Vector((cos(a) * 6.19, sin(a) * 6.19 + 6.3)); cyl((q.x, q.y, .9 if i % 5 else .95), (q.x, q.y, .55 if i % 5 else .1), .018, ink, n=6)
    w_ = group(wing); copy(w_, 4.5, 0, -14.2, -.42); copy(w_, 2.7, 0, -14.9, pi - .42)
    for o in g + w_: bpy.data.objects.remove(o)
    # the pillared ring
    def ram(r, h):
        for k in range(14): a = TAU * k / 14; column(sin(a) * r, cos(a) * r, h, .17, st, iv)
        for k in range(14):
            a = TAU * (k + .5) / 14; w = 2 * r * sin(pi / 14); o = plate(lintel(w, h * .62, h, w * .72, h * .6, h * .24, 4, .06), .3, st); put(o, sin(a) * r * cos(pi / 14), 0, cos(a) * r * cos(pi / 14), a)
        lathe(0, h, 0, [(r - .35, 0), (r + .42, 0), (r + .55, .16), (r + .42, .24), (r + .30, .24), (r + .30, .9), (r - .2, .9), (r - .35, .24)], iv, n=84)
        cyl((0, 0, 0), (0, h * 1.25, 0), .13, br); lathe(0, h * 1.25, 0, [(.13, 0), (.24, .08), (.1, .2), (.16, .34), (0, .6)], gold, n=20)
    g = group(lambda: ram(3.3, 4.4)); copy(g, -9.2, 0, -12.5); copy(g, 13.8, 0, -7.6, 0, .85)
    for o in g: bpy.data.objects.remove(o)
    for a in range(5): point(-9.2 + sin(a * 1.26) * 2.3, 1.0, -12.5 + cos(a * 1.26) * 2.3, 150, '#ff9440', .25)
    point(13.8, 1.0, -7.6, 260, '#ff9440', .3)
    # the great armillary sphere behind the duel
    def arm(r):
        def ringo(rad, w, t, M):
            o = lathe(0, 0, 0, [(rad - t, -w / 2), (rad, -w / 2), (rad, w / 2), (rad - t, w / 2), (rad - t, -w / 2)], br, n=96); o.matrix_world = M @ o.matrix_world
        Rm = lambda x, y, z: Euler((x, y, z)).to_matrix().to_4x4()
        for M, rad, w in ((Rm(pi / 2, 0, 0), r, .16), (Rm(pi / 2, 0, pi / 2), r * .985, .12), (Rm(.42, 0, 0), r * .97, .22), (Rm(.9, .3, .4), r * .95, .10), (Rm(-.35, .5, 0), r * .80, .10), (Rm(1.2, -.5, .4), r * .66, .08), (Rm(.1, .9, .3), r * .50, .07)): ringo(rad, w, .05, M)
        ball(0, 0, 0, r * .17, mat('orb', '#ffb54a', .4, emit=16)); cyl((0, -r * .7, r * .7), (0, r * .7, -r * .7), .03, gold)
        for k in range(5): a = k * 1.3; q = r * (.5 + .1 * k); ball(sin(a) * q * .8, sin(a * 2) * q * .35, cos(a) * q * .8, r * (.035 + .012 * (k % 3)), (gold, dk, iv, br, dk)[k])
    g = group(lambda: arm(1.75)); copy(g, -3.4, 2.75, -9.4, .3)
    for o in g: bpy.data.objects.remove(o)
    lathe(-3.4, 0, -9.4, [(1.25, 0), (1.25, .28), (1.0, .34), (1.0, .55), (.5, .62), (.34, .8), (.30, .98), (0, .98)], iv, n=8); point(-3.4, 2.75, -9.4, 420, '#ffa54a', .3)
    for k in range(4): a = TAU * k / 4 + .4; cyl((-3.4 + sin(a) * .25, .9, -9.4 + cos(a) * .25), (-3.4 + sin(a) * 1.05, 1.5, -9.4 + cos(a) * 1.05), .05, br)
    # low wall, star-lamps on posts, books and scrolls, a brass telescope
    for sx in (-1, 1):
        for i in range(5):
            x, z = sx * (5.3 + i * .25), 1.2 - i * 2.6; lathe(x, 0, z, [(.26, 0), (.26, .12), (.12, .2), (.075, .4), (.06, 1.7), (.13, 1.78), (.05, 1.86), (.04, 2.0)], br, n=16); ball(x, 2.18, z, .17, mat('lampg', '#ffb765', .4, emit=15)); lathe(x, 2.18, z, [(.20, -.03), (.215, 0), (.20, .03)], gold, n=24); point(x, 2.18, z, 100, '#ffa24a', .18)
    def scope():
        cyl((0, 1.5, .8), (0, 2.45, -.9), .12, br, .16, 28); cyl((0, 1.38, 1.02), (0, 1.5, .8), .07, gold, .08, 24)
        for t in (.0, .5, 1): p = (0, 1.5 + .95 * t, .8 - 1.7 * t); q = (0, p[1] + .035, p[2] - .063); cyl(p, q, .14 + .04 * t, gold, n=28)
        for k in range(3): a = TAU * k / 3; cyl((0, 1.85, 0), (sin(a) * .7, 0, cos(a) * .7), .03, mat('wd', '#4a2612', .45, col2='#6b3a1d', kind='wave', nscale=2, coat=.2), .022)
    g = group(scope); copy(g, -5.9, 0, -5.9, .5)
    for o in g: bpy.data.objects.remove(o)
    cols = [mat(f'bk{i}', c, .7) for i, c in enumerate(('#7a1f2e', '#1f4a5e', '#a8762a', '#3a5a34', '#4b2a5e'))]; pp = mat('paper', '#eadbb8', .9)
    for x, z, n_ in ((5.0, -6.4, 7), (5.5, -6.1, 4), (-5.1, -7.2, 5)):
        y = 0
        for i in range(n_): h = R.uniform(.05, .09); ry = R.uniform(-.4, .4); box(x, y, z, .42, h, .32, cols[R.randrange(5)], ry=ry, bevel=.008); box(x + .012, y + .008, z, .41, h - .016, .30, pp, ry=ry, bevel=0); y += h
    for i in range(26): diya(R.choice((-1, 1)) * R.uniform(4.5, 5.2), 0, R.uniform(-8, 1.4), 1.2, 4 if i % 4 == 0 else 0)
    # the wall and hills beyond
    battlement(-26, -24, 26, -24, 0, st, base=2.2)
    for k, (z, h, c, am) in enumerate(((-90, 14, '#1c1830', .55), (-150, 26, '#2a2348', .7))):
        vs = []; fs = []; N = 90
        for i in range(N + 1): x = (-1 + 2 * i / N) * 300; y = h * (.5 + .3 * sin(i * .21 + k * 2) + .2 * sin(i * .53)); vs += [(x, -2, z), (x, y, z - 10)]
        for i in range(N): fs.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
        mesh('hill', vs, fs, haze(mat(f'hl{k}', '#241c30', .95), '#4a3a72', am), True)
    starsky('#080a24', '#1a1c52', '#5a3a72', .50, 1.8, milky=((.60, .52, .38), .34, '#8f8fe8', '#ffd0b0'), glow=((.35, .02, -1), 12, .26, '#ff7a4a')); sun((-.45, -.6, -.55), .8, '#a7b4ff', .02); area(5, 9, 5, (0, 0, -4), 6, 6, 260, '#a9b4ff').visible_glossy = False; return dict(exp=.55)

# ================================================================ Bargad Van: under the oldest banyan, before dawn
def bargad():
    rr = random.Random(11); bark = dust(mat('bark', '#6b5744', .88, col2='#3f3127', nscale=2.2, bump=1.0, bscale=9, stretch=(3, 3, .5), lo=.35, hi=.65), '#3f5a24', .50, .95, .85, nscale=1.8); root = dust(mat('root', '#7a6650', .85, col2='#4c3c2e', nscale=3, bump=.8, bscale=14, stretch=(3, 3, .5)), '#46642a', .45, .9, .8, nscale=2.4); earth = mat('earth', '#3a3324', .95, col2='#2c3a1c', nscale=.9, bump=.9, bscale=7, lo=.38, hi=.6)
    ston = dust(stains(mat('ston', '#8a8470', .7, col2='#6a6454', nscale=1.4, bump=.4, bscale=16), '#2c3022', .7), '#3d5a26', 1.0, 1.07, .8, nscale=4.5); wet = mat('wet', '#4d4a3e', .22, col2='#39382f', nscale=1.5, bump=.25, bscale=18, coat=.4)
    # ground with gentle humps, roots break through it
    N = 110; vs = []; fs = []; hgt = lambda x, z: -.10 + (.10 * sin(x * .7 + z * .4) + .08 * sin(x * 1.7 - z * 1.1) + .05 * sin(x * 3.1 + z * 2.3)) * min(1, max(0, (math.hypot(x, z + 1.6) - 3.6) / 3)) + max(0, (math.hypot(x, z + 3) - 9)) * .10
    for j in range(N + 1):
        for i in range(N + 1): x = -22 + 44 * i / N; z = -36 + 43 * j / N; vs.append((x, hgt(x, z) + rr.uniform(-.012, .012), z))
    for j in range(N):
        for i in range(N): a = j * (N + 1) + i; fs.append((a, a + 1, a + N + 2, a + N + 1))
    mesh('ground', vs, fs, earth, True)
    # the old round platform
    for k, (r0, r1, n_) in enumerate(((.0, 1.0, 1), (1.02, 1.9, 9), (1.92, 2.8, 14), (2.82, 3.7, 19), (3.72, 4.7, 24))):
        for i in range(n_):
            a0 = TAU * i / n_ + k * .3; a1 = a0 + TAU / n_ - (.012 / max(.5, r1) if n_ > 1 else 0); M_ = 64 if n_ == 1 else 6; y = rr.uniform(-.012, .012); ps = [(sin(a0 + (a1 - a0) * t / M_), cos(a0 + (a1 - a0) * t / M_)) for t in range(M_ + 1)]
            if k == 4 and rr.random() < .22: continue
            top = [(p[0] * r1, y, -1.6 + p[1] * r1) for p in ps] + ([(p[0] * r0, y, -1.6 + p[1] * r0) for p in ps[::-1]] if n_ > 1 else []); m = len(top); mesh('slab', top + [(p[0], y - .16, p[2]) for p in top], [tuple(range(m))] + [(q, (q + 1) % m, m + (q + 1) % m, m + q) for q in range(m)], wet if rr.random() < .55 else ston)
    # trunk: many stems grown into one
    def limb(pts, r0, r1, m, n_=14, wob=.0):
        c = bpy.data.curves.new('limb', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 3; c.resolution_u = 5; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 4
        for i, (p, q) in enumerate(zip(s.points, pts)): t = i / (len(pts) - 1); p.co = (*V(*q), 1); p.radius = (r0 + (r1 - r0) * t ** .8) * (1 + rr.uniform(-wob, wob))
        return add(bpy.data.objects.new('limb', c), m)
    tx, tz = .6, -11.5
    for i in range(34):
        a = TAU * i / 34 + rr.uniform(-.1, .1); rb = rr.uniform(1.6, 2.5); tw = rr.uniform(.5, 1.3); pts = []
        for k in range(8): t = k / 7; r = rb * (1.35 - 1.0 * min(1, t * 3.2)) if t < .3 else rb * (.40 + .18 * sin(t * 5 + i)) + t * .5; b = a + tw * t; pts.append((tx + sin(b) * r * 1.35 + rr.uniform(-.08, .08), -.3 + t * 8.2, tz + cos(b) * r + rr.uniform(-.08, .08)))
        pts = [(tx + sin(a) * rb * rr.uniform(1.7, 2.6), -.3, tz + cos(a) * rb * rr.uniform(1.5, 2.2))] + pts; limb(pts, rr.uniform(.22, .42), rr.uniform(.16, .30), bark, wob=.12)
    lathe(tx, -.3, tz, [(1.6, 0), (1.15, 2), (1.05, 5), (1.6, 8)], bark, n=20)
    tips = []
    for i in range(17):          # great branches, reaching out over the clearing
        a = TAU * i / 17 + rr.uniform(-.15, .15); L_ = rr.uniform(9, 15); y0 = rr.uniform(4.6, 7.6); pts = []
        for k in range(8): t = k / 7; b = a + .25 * sin(t * 3 + i); pts.append((tx + sin(b) * (.6 + L_ * t), y0 + 2.6 * sin(t * 2.2) + rr.uniform(-.25, .25), tz + cos(b) * (.5 + L_ * t)))
        limb(pts, .58, .12, bark, wob=.1); tips += pts[2:]
    for i in range(130):         # roots that hang from the branches; the old ones have reached the ground and thickened
        p = rr.choice(tips); x, y, z = p[0] + rr.uniform(-.8, .8), p[1], p[2] + rr.uniform(-.8, .8)
        if z > 1.2 or (abs(x) < 3.0 and z > -8.2) or (abs(x) < 4.2 and z > -3): continue
        thick = rr.random() < .45; yb = hgt(x, z) - .2 if thick else rr.uniform(1.8, 4.5); pts = [(x + rr.uniform(-.14, .14) * min(1, k), y + (yb - y) * k / 6, z + rr.uniform(-.14, .14) * min(1, k)) for k in range(7)]; r = rr.uniform(.05, .17) if thick else rr.uniform(.012, .03); limb(pts, r * .8, r * (1.5 if thick else .5), root, wob=.18)
        if thick:
            for q in range(3): b = rr.random() * TAU; limb([(x, yb + .7, z), (x + sin(b) * .2, yb + .25, z + cos(b) * .2), (x + sin(b) * .8, yb + .08, z + cos(b) * .8)], r * .7, r * .2, root)
        else:
            for q in range(4): limb([pts[-1 - (q > 1)], (x + rr.uniform(-.12, .12), yb - .4, z + rr.uniform(-.12, .12)), (x + rr.uniform(-.2, .2), yb - rr.uniform(.6, 1.1), z + rr.uniform(-.2, .2))], .012, .004, root)
    for i in range(16):          # surface roots
        a = TAU * i / 16 + rr.uniform(-.2, .2); pts = [(tx + sin(a + .12 * sin(k + i)) * (2 + k * 1.0), max(-.12, .42 - k * .11) + (.05 if k % 2 else 0), tz + cos(a + .12 * sin(k + i)) * (1.8 + k * 1.0)) for k in range(8)]; limb([p for p in pts if math.hypot(p[0], p[2] + 1.6) > 4.7][:8] or pts[:2], .30, .05, bark, wob=.2)
    # leaves: clumps of real leaf shapes, copied through the crown
    lm = [mat(f'lf{i}', c, .45, col2=d, nscale=8, spec=.4, trans=0) for i, (c, d) in enumerate((('#2f5a24', '#1f4218'), ('#47722c', '#2f5520'), ('#6a8434', '#46662a')))]
    def clump(seed):
        q = random.Random(seed); vs = []; fs = []
        for i in range(70):
            c = Vector((q.gauss(0, .42), q.gauss(0, .24), q.gauss(0, .42))); e = Euler((q.uniform(-.9, .9), q.uniform(0, TAU), q.uniform(-.9, .9))).to_matrix(); s = q.uniform(.12, .20); b = len(vs)
            for u, w, h in ((-1, 0, 0), (-.5, .42, .06), (.2, .46, .08), (.8, .16, .02), (1.15, 0, -.06), (.8, -.16, .02), (.2, -.46, .08), (-.5, -.42, .06)): v = c + e @ Vector((u * s, h * s, w * s)); vs.append(tuple(v))
            fs += [(b, b + 1, b + 2, b + 6, b + 7), (b + 2, b + 3, b + 4, b + 5, b + 6)]
        o = mesh('clump', vs, fs, lm[seed % 3]); return o
    C = [clump(s) for s in range(9)]
    for i in range(2600 if not A.quick else 1500):
        p = rr.choice(tips); o = rr.choice(C).copy(); bpy.context.scene.collection.objects.link(o); x, y, z = p[0] + rr.gauss(0, 1.5), p[1] + rr.uniform(.1, 2.4), p[2] + rr.gauss(0, 1.5)
        if y < 4.2: continue
        o.location = V(x, y, z); o.rotation_euler = Euler((rr.uniform(-.4, .4), rr.uniform(-.4, .4), rr.random() * TAU)); o.scale = (rr.uniform(.9, 1.7),) * 3
    # ferns and grass
    gm = [mat('gr1', '#3a5a22', .6, col2='#26421a', nscale=6), mat('gr2', '#4f6e2a', .6, col2='#35511f', nscale=6)]
    def tuft(seed, fern):
        q = random.Random(seed); vs = []; fs = []
        for i in range(12 if fern else 34):
            a = q.random() * TAU; L_ = q.uniform(.35, .75) if fern else q.uniform(.12, .38); bend = q.uniform(.4, 1.1); w = .012 if not fern else 0; px = (0 if fern else q.gauss(0, .16), 0 if fern else q.gauss(0, .16)); K_ = 9 if fern else 4; prev = None
            for k in range(K_ + 1):
                t = k / K_; d = L_ * sin(bend * t) ; h = L_ * (1 - (t * bend) ** 2 * .45) * t; c = (px[0] + sin(a) * d, h, px[1] + cos(a) * d); ww = (.16 * sin(pi * min(1, t * .9 + .12)) * L_ if fern else w * (1 - t)); s = (cos(a) * ww, 0, -sin(a) * ww)
                if fern and 0 < k < K_:
                    for sg in (-1, 1): b = len(vs); nx = L_ / K_ * .5; vs += [c, (c[0] + sg * s[0] * .6 + sin(a) * nx * .9, c[1] + .012, c[2] + sg * s[2] * .6 + cos(a) * nx * .9), (c[0] + sg * s[0] * 1.3 + sin(a) * nx * .7, c[1] - .02, c[2] + sg * s[2] * 1.3 + cos(a) * nx * .7), (c[0] + sg * s[0] * .6 - sin(a) * nx * .4, c[1], c[2] + sg * s[2] * .6 - cos(a) * nx * .4)]; fs.append((b, b + 1, b + 2, b + 3))
                elif not fern:
                    b = len(vs); vs += [(c[0] - s[0], c[1], c[2] - s[2]), (c[0] + s[0], c[1], c[2] + s[2])]
                    if prev is not None: fs.append((prev, prev + 1, b + 1, b))
                    prev = b
        return mesh('tuft', vs, fs, gm[seed % 2])
    Tf = [tuft(s, True) for s in range(4)]; Tg = [tuft(s, False) for s in range(5)]
    for i in range(2300):
        x, z = rr.uniform(-15, 15), rr.uniform(-20, 3); d = math.hypot(x, z + 1.6)
        if d < 4.4: continue
        fern = rr.random() < .22; o = rr.choice(Tf if fern else Tg).copy(); bpy.context.scene.collection.objects.link(o); o.location = V(x, hgt(x, z) - .02, z); o.rotation_euler = Euler((0, 0, rr.random() * TAU)); o.scale = (rr.uniform(.8, 1.6),) * 3
    for o in C + Tf + Tg: o.hide_render = True; o.location.z -= 300
    # a small shrine in the trunk, bells, red threads, hanging lanterns
    gold = mat('gold', '#d9a441', .28, 1); red = mat('thr', '#a3172a', .8); br = mat('brass', '#b9822f', .3, 1)
    sx, sz = -4.9, -7.9; box(sx, -.1, sz, 1.9, .5, 1.5, ston, bevel=.04); chhatri(sx, .4, sz, .62, 1.15, ston, ston, gold, 4); 
    for i in range(26): diya(sx + rr.uniform(-.85, .85), .4, sz + rr.uniform(.35, .72), 1.2)
    for i in range(18): diya(sx + rr.uniform(-1.5, 1.5), hgt(sx, sz + 1.3) + .06, sz + rr.uniform(.9, 1.7), 1.2)
    point(sx, .85, sz + .75, 60, '#ff9440', .2); point(sx, 1.0, sz, 24, '#ff9440', .2)
    for i in range(34): p = (tx + rr.uniform(-2.3, 2.3), rr.uniform(1.1, 2.9), tz + 2.05); wire(sag((tx - 2.5, 1.2 + i * .05, tz + 1.4), (tx + 2.5, 1.25 + i * .05 + rr.uniform(-.1, .1), tz + 1.4), -.0), .008, red) if i < 1 else 0
    gl = [mat('lg0', '#ffb45c', .4, emit=14), mat('lg1', '#7dffc0', .4, emit=9), mat('lg2', '#ff8a4c', .4, emit=14)]
    for i, (x, y, z, s) in enumerate(((-3.3, 3.1, -5.6, 1.3), (3.5, 3.5, -6.2, 1.4), (-6.3, 3.9, -4.2, 1.5), (6.4, 3.2, -4.6, 1.4), (1.7, 4.6, -8.2, 1.5), (-1.8, 4.9, -7.6, 1.2), (8.8, 4.4, -9.5, 1.7), (-8.9, 4.2, -9.8, 1.7), (4.9, 4.9, -10.4, 1.3))): k = (0, 2, 1)[i % 3]; lantern(x, y, z, s, gl[k], br, (70, 60, 38)[i % 3] * s, ('#ff9f4a', '#ff8440', '#5effb4')[i % 3], rope=9)
    for i in range(12): x, z = rr.uniform(-7, 7), rr.uniform(-10, -5.5); y = rr.uniform(2.6, 4.2); lathe(x, y, z, [(0, .16), (.05, .14), (.07, .04), (.10, 0), (.085, 0), (0, .1)], br, n=16); cyl((x, y + .16, z), (x, 8, z), .005, br, n=5)
    rubble(4.7, -5.4, 0, 6, .6, .5, ston); rubble(-5.6, -2.2, 0, 5, .5, .45, ston); rubble(6.3, -1.0, 0, 4, .4, .5, ston)
    # the wood beyond: dark trunks fading into green mist
    for i in range(60):
        x = rr.uniform(-26, 26); z = rr.uniform(-34, -17); am = min(.9, (-z - 10) / 26); m = haze(mat(f'ft{int(am * 6)}', '#2c2a20', .95), '#3f7a68', int(am * 6) / 6 * .9); limb([(x + rr.uniform(-.3, .3), -.5 + k * 3 + max(0, -z - 9) * .05, z) for k in range(5)], rr.uniform(.2, .6), rr.uniform(.15, .4), m, wob=.2)
    for z, amt in ((-13.8, .10), (-17, .26), (-22, .45), (-29, .6)): mist(z, -.8, 7, 70, '#4f9a80', amt)
    starsky('#0c2a30', '#1f5a52', '#8fd0a0', .55, .15, glow=((.25, .30, -1), 9, 1.3, '#e8ffb8')); sun((-.32, -.55, .77), 4.2, '#d8ffc0', .03); area(-4, 9, 3, (0, 0, -6), 8, 8, 900, '#8fe0c0').visible_glossy = False; return dict(exp=.8)

# ================================================================ Khamosh Mahal: a palace of snow where nothing makes a sound
def mahal():
    sn = '#e8f0ff'; ice = mat('ice', '#3a5f86', .06, col2='#1d3a5e', nscale=.9, coat=.8, spec=.7, bump=.05, bscale=3); st = dust(stains(mat('mst', '#8f9dbc', .6, col2='#6d7ba0', nscale=1.4, bump=.25, bscale=20), '#3a4260', .5), sn, .42, .62); iv = dust(mat('miv', '#c6cfe6', .5, col2='#a3afd0', nscale=1.6, bump=.18, bscale=24), sn, .42, .62); snow = mat('snow', '#eef4ff', .85, col2='#d5e2fa', nscale=.8, bump=.35, bscale=5, sss=.1); silver = mat('silver', '#b9c4da', .25, 1, col2='#8f9bb8', nscale=4, bump=.05); br = mat('bell', '#8a6a3a', .32, 1, col2='#4f5a5a', nscale=2.2, bump=.12, bscale=12); dkm = mat('dk', '#141a30', .9); gold = mat('gold', '#c9a45a', .3, 1)
    # frozen court with cracks
    quad(-9.5, 0, -11.5, 9.5, 0, 7, ice); cr = mat('crack', '#a9c4e8', .5); q = random.Random(4)
    for i in range(30):
        x, z = q.uniform(-6, 6), q.uniform(-9, -1.0); a = q.random() * TAU; pts = [(x, .003, z)]
        for k in range(q.randrange(6, 20)): a += q.uniform(-.8, .8); x += sin(a) * .2; z += cos(a) * .2; pts.append((x, .003, z))
        wire(pts, .0022, cr)
    N = 90
    def drift(x0, x1, z0, z1, f, res=70):
        vs = []; fs = []
        for j in range(res + 1):
            for i in range(res + 1): x = x0 + (x1 - x0) * i / res; z = z0 + (z1 - z0) * j / res; vs.append((x, f(x, z), z))
        for j in range(res):
            for i in range(res): a = j * (res + 1) + i; fs.append((a, a + 1, a + res + 2, a + res + 1))
        mesh('drift', vs, fs, snow, True)
    hum = lambda x, z: .10 * sin(x * 1.3 + z * .6) + .07 * sin(x * .6 - z * 1.9) + .03 * sin(x * 4 + z * 3)
    drift(-12, 12, -12.5, 7.5, lambda x, z: -.10 + .62 * max(0, (math.hypot(x / 6.4, (z + 3.4) / 6.1) - .93)) ** .8 * 2.0 + hum(x, z) * min(1, max(0, math.hypot(x / 6.4, (z + 3.4) / 6.1) - .9) * 5), 120)
    # colonnades left and right, open to the mountains behind
    def bay(w=3.1, h=5.4):
        o = plate([[(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], arch(w * .72, h * .46, h * .25, 5, .07)], .5, st); put(o, 0, 0, 0); o = plate([arch(w * .72 + .24, h * .46, h * .255, 5, .07), arch(w * .72, h * .46, h * .25, 5, .07)], .58, silver); put(o, 0, 0, 0)
        for sg in (-1, 1): column(sg * w / 2, .34, h * .9, .15, iv)
        o = plate([[(-w / 2, 0), (w / 2, 0), (w / 2, .34), (-w / 2, .34)]], .9, iv, .03); put(o, 0, h, .1); jj = jali(w * .7, 1.0, iv, 12); put(jj, 0, .02, -.1)
        for i in range(9): x = -w / 2 + w * (i + .5) / 9 + R.uniform(-.1, .1); L_ = R.uniform(.15, .65); lathe(x, h - .02, .52, [(0, -L_), (.012, -L_ * .7), (.035, 0), (0, .01)], mat('icicle', '#cfe6ff', .08, trans=.6, spec=.8), n=7)
    B = group(bay)
    for i in range(6): copy(B, -7.8, 0, -10.4 + i * 3.1, pi / 2); copy(B, 7.8, 0, -10.4 + i * 3.1, -pi / 2)
    for sx in (-1, 1): copy(B, sx * 6.25, 0, -11.9)
    for o in B: bpy.data.objects.remove(o)
    lm = mat('blueglass', '#8fd0ff', .3, emit=9)
    for sx in (-1, 1):
        box(sx * 9.0, 5.74, -3, 3.2, .3, 20, iv, bevel=.05); box(sx * 10.6, 0, -3, .4, 5.8, 20, dkm, bevel=0)
        for i in range(6): lantern(sx * 7.75, 3.0, -10.4 + i * 3.1, 1.25, lm, silver, 42, '#7dc4ff', rope=4.6); point(sx * 9.2, 1.6, -10.4 + i * 3.1, 46, '#5a8cff', .4)
        for z in (-8.9, -2.7): chhatri(sx * 8.3, 6.1, z, .95, 1.6, iv, iv, gold)
    # the great gate at the end of the court, hung with a bell nobody rings
    o = plate([[(-4.7, 0), (4.7, 0), (4.7, 9.4), (-4.7, 9.4)], arch(5.6, 4.2, 2.9, 6, .05)], 1.1, st); put(o, 0, 0, -12.4); o = plate([arch(6.0, 4.25, 2.95, 6, .05), arch(5.6, 4.2, 2.9, 6, .05)], 1.3, silver); put(o, 0, 0, -12.4)
    for sx in (-1, 1): column(sx * 3.55, -11.7, 8.0, .26, iv); column(sx * 4.6, -11.7, 8.8, .24, iv); chhatri(sx * 4.0, 9.7, -12.4, 1.0, 1.7, iv, iv, gold)
    box(0, 9.4, -12.4, 10.0, .35, 1.9, iv, bevel=.05); o = plate([arch(3.6, 0, 0.01, 2)] if 0 else [[(-1.9, 0), (1.9, 0), (1.9, 1.3), (0, 2.1), (-1.9, 1.3)]], .7, st); put(o, 0, 9.75, -12.4); dome(0, 10.9, -12.4, 1.5, iv, gold, 16)
    def bell(s): lathe(0, 0, 0, [(0, 1.0 * s), (.16 * s, .99 * s), (.36 * s, .90 * s), (.45 * s, .74 * s), (.50 * s, .45 * s), (.58 * s, .20 * s), (.74 * s, .03 * s), (.78 * s, 0), (.74 * s, 0), (.52 * s, .2 * s), (.44 * s, .5 * s), (0, .85 * s)], br, n=56); [lathe(0, h * s, 0, [(r * s, 0), (r * s + .025 * s, .02 * s), (r * s, .04 * s)], br, n=56) for h, r in ((.12, .63), (.17, .60), (.62, .475), (.68, .465))]; lathe(0, 1.0 * s, 0, [(.0, .3 * s), (.05 * s, .28 * s), (.09 * s, .14 * s), (.05 * s, 0)], br, n=16)
    def hangbell(x, y, z, s, top): g = group(lambda: bell(s)); copy(g, x, y, z); [bpy.data.objects.remove(k) for k in g]; cyl((x, y + 1.2 * s, z), (x, top, z), .03 * s + .01, silver)
    hangbell(0, 3.7, -12.4, 1.75, 7.0); ball(0, 4.55, -12.4, .01, br)
    for x, y, z, s in ((-3.9, 4.2, -8.6, .8), (3.8, 4.7, -9.3, .95), (-5.4, 3.7, -4.9, .62), (5.6, 3.9, -4.2, .66), (-2.4, 5.9, -10.2, .6), (2.3, 6.1, -8.0, .5), (5.2, 5.3, -6.7, .5), (-5.0, 5.4, -7.0, .55)): hangbell(x, y, z, s, 13)
    for z, y in ((-9.0, 7.4), (-5.0, 7.4)): cyl((-8, y - 1.4, z), (8, y - 1.4, z), .07, silver) if 0 else 0
    # shrine lamps along the ice
    for sx in (-1, 1):
        for i in range(7): lathe(sx * 5.7, .02, -9.6 + i * 1.7, [(.17, 0), (.15, .1), (.06, .16), (.05, .5), (.13, .58), (.15, .64), (0, .62)], iv, n=10); ball(sx * 5.7, .73, -9.6 + i * 1.7, .075, lm); point(sx * 5.7, .8, -9.6 + i * 1.7, 15, '#8fd0ff', .08)
    # mountains and a floor of cloud
    def ridge(z, h, seed, m, w=1.35, base=-30, N=420, M_=40):
        g = random.Random(seed); ph = [(g.uniform(.012, .035) * 1.9 ** o, g.random() * 9, .55 ** o) for o in range(7)]; vs = []; fs = []
        def f(x, t): return sum(a * (1 - abs(sin(x * k * 2.2 + p + 0))) for k, p, a in ph) / 2.0
        for j in range(M_ + 1):
            t = j / M_
            for i in range(N + 1): x = (-1 + 2 * i / N) * -z * w; k = 1 - t; vs.append((x, base + (h * f(x * 60 / -z, 0) ** 1.4 * 1.5 - base) * t ** .85 - abs(sin(x * .9 * 60 / -z + t * 9)) * h * .05 * k * t * 3, z + k * h * 1.5))
        for j in range(M_):
            for i in range(N): a = j * (N + 1) + i; fs.append((a, a + 1, a + N + 2, a + N + 1))
        mesh('ridge', vs, fs, m, False)
    rk = lambda n_, hz, am: haze(dust(mat(n_, '#2f3a5c', .9, col2='#4a5880', nscale=.05, bump=.6, bscale=.3), '#dfe9ff', .10, .52, nscale=.09), hz, am); ridge(-90, 34, 3, rk('r1', '#40539a', .16)); ridge(-170, 82, 8, rk('r2', '#4d62ad', .34)); ridge(-300, 150, 21, rk('r3', '#6b80cc', .52))
    for z, y0, y1, amt in ((-40, -12, 3, .5), (-75, -22, 7, .62), (-140, -35, 16, .6), (-240, -50, 26, .5)): mist(z, y0, y1, -z * 3.2, '#8fa6e6', amt)
    md = (.34, .50, -.80); starsky('#070d2a', '#14245c', '#4a62b0', .62, 1.2, milky=((-.72, .55, .2), .55, '#7f8fe8', '#dfe6ff'), moon=(md, 40, .8, '#a9c0ff')); moonball(md, 26, 7); sun((-.34, -.50, .80), 2.6, '#b4ccff', .015); area(3, 11, 2, (0, 0, -5), 8, 8, 700, '#9dbcff').visible_glossy = False; point(0, 6.4, -14.6, 700, '#b07cff', .8); return dict(exp=.45)

# ---------- the camera, and what the game needs from it ----------
def halo(a, thr=2.0):
    h, w = a.shape[:2]; s = 4; q = a[:h // s * s, :w // s * s].reshape(h // s, s, w // s, s, 3).mean((1, 3)); b = np.minimum(np.maximum(q - thr, 0), 14); g = blur(b, max(1, w // 420)) * .6 + blur(b, max(1, w // 130)) * .4; g = blur(np.repeat(np.repeat(g, s, 0), s, 1), 2); o = a.copy(); o[:g.shape[0], :g.shape[1]] += g * .22; return o
def srgb8(x): return Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8))
def bake(name, opt, w, spp, quick):
    tmp = '/tmp/r'; os.makedirs(tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True); s = bpy.context.scene; setup(spp, 0, clamp=5); s.cycles.max_bounces = 6; vl = s.view_layers[0]; vl.use_pass_z = True; vl.use_pass_normal = True; vl.use_pass_diffuse_color = True; vl.use_pass_glossy_color = True
    c = cam(); c.location = V(*EYE); c.rotation_euler = Euler((math.radians(90 + PITCH), 0, 0)); c.data.sensor_fit = 'HORIZONTAL'; c.data.angle = math.radians(HFOV); h = int(w / ASPECT); s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; im = s.render.image_settings
    try: im.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; f = f'{tmp}/{name}{"q" if quick else ""}.exr'; s.render.filepath = f; print('render', name, w, len(bpy.data.objects), flush=True); t0 = time.time(); bpy.ops.render.render(write_still=True); print('took %.0fs' % (time.time() - t0), flush=True)
    ch = {}
    for p in OpenEXR.File(f).parts:
        for k, v in p.channels.items(): ch[k] = v.pixels
    def get(n):
        k = [k for k in ch if n in k]; a = ch[k[0]]; return np.asarray(a if a.ndim == 3 else np.stack([ch[[q for q in k if q.endswith(e)][0]] for e in 'RGB' if any(q.endswith(e) for q in k)] or [ch[[q for q in k if q.endswith(e)][0]] for e in 'XYZ'], 2), np.float32)
    print(sorted(ch)); col = get('Combined')[..., :3]; nor = get('Normal')[..., :3]; dc = get('Diffuse Color' if any('Diffuse Color' in k for k in ch) else 'DiffCol')[..., :3]; gc = get('Glossy Color' if any('Glossy Color' in k for k in ch) else 'GlossCol')[..., :3]; zk = next(k for k in ch if 'Depth' in k or k.endswith('.Z') or k.endswith('.V')); z = np.asarray(ch[zk], np.float32); z = z[..., 0] if z.ndim == 3 else z
    col = np.nan_to_num(col[::-1])[::-1] * 2 ** opt['exp']; col = halo(col)
    # x -> x/(1+x), then a gamma: dark tones keep their steps, lamps stay brighter than white
    k = 1.0; e = (np.clip(col, 0, 60) * k); e = (e / (1 + e)) ** (1 / 2.2); srgb8(e).save(f'{A.out}/{name}.webp', quality=88, method=6)
    sm = lambda a, W: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((W, int(W / ASPECT)), Image.LANCZOS)); alb = np.clip(dc + gc * .35, 0, 1) ** (1 / 2.2); W2 = min(w, 2048); Image.fromarray(sm(alb, W2)).save(f'{A.out}/{name}-a.webp', quality=80, method=6)
    n = np.stack([nor[..., 0], nor[..., 2], -nor[..., 1]], 2); Image.fromarray(sm(n * .5 + .5, W2)).save(f'{A.out}/{name}-n.webp', quality=84, method=6)
    jj = np.linspace(0, h - 1, 201).astype(int); ii = np.linspace(0, w - 1, 321).astype(int); d = 1 / np.clip(z[jj][:, ii], .3, 4000); d.astype('<f2').tofile(f'{A.out}/{name}.depth')
    aces = lambda x: np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); pv = Image.fromarray(sm(aces(col * .9), 1100)); pv.crop((110, 0, 990, 626)).save(f'{A.out}/{name}-s.webp', quality=82, method=6); pv.save(f'{tmp}/{name}-pv.jpg', quality=90)
    if not quick:
        try: im.media_type = 'IMAGE'
        except Exception: pass
        c = cam(); c.data.type = 'PANO'
        try: c.data.panorama_type = 'EQUIRECTANGULAR'
        except Exception: c.data.cycles.panorama_type = 'EQUIRECTANGULAR'
        c.location = V(0, 1.4, -1.2); c.rotation_euler = Euler((pi / 2, 0, 0)); s.cycles.samples = 64; render(f'{tmp}/{name}_e.exr', 512, 256); a = pixels(f'{tmp}/{name}_e.exr') * 2 ** opt['exp']; save(np.clip(a, 0, 60), f'{A.out}/{name}.hdr', 'HDR')
if __name__ == '__main__' or True:
    reset(); o = {'baoli': baoli, 'yantra': yantra, 'bargad': bargad, 'mahal': mahal}[A.place](); bake(A.place, o, 1200 if A.quick else A.w, 12 if A.quick else A.spp, A.quick); print('done', A.place, flush=True)
