"""Surfaces, from CC0 scans in the MatSynth collection (CGBookCase, ambientCG, Texture Haven), and the carved bands drawn here.
  python textures.py scans_dir out_img   writes s-a.webp / s-n.webp: four 1024 squares side by side: stone, moss, gold, wood (colour | normal x, normal y, roughness), carve.webp (normal x, y, shade)"""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt
src, out = sys.argv[1:3]; S = 1024; g = lambda a, r: gf(a, (r, r, 0) if a.ndim == 3 else r, mode='wrap')
rd = lambda n, k, m='RGB': np.asarray(Image.open(f'{src}/{n}.{k}.png').convert(m), float) / 255
def flat(c, k=.8, r=110): lo = g(c, r); return np.clip(c - lo * k + c.mean((0, 1)) * k, 0, 1)
A = []; N = []
# stone: grey, lichen and weather; the place gives the colour
c = flat(rd('cgbc_grunge_wall_003', 'basecolor')); r2 = flat(rd('th_large_sandstone_blocks_001', 'basecolor')); l = c.mean(2, keepdims=True); c = l + (c - l) * .75; c = c / c.mean((0, 1)) * .46; c = np.clip(.46 + (c - .46) * .80, 0, 1); n = rd('cgbc_grunge_wall_003', 'normal'); ro = rd('cgbc_grunge_wall_003', 'roughness', 'L'); h = rd('cgbc_grunge_wall_003', 'height', 'L'); hh = h - g(h, 10); nx = -(np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) * 2.2; ny = (np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) * 2.2
A.append(c); N.append(np.dstack([np.clip(n[..., 0] + nx, 0, 1), np.clip(n[..., 1] + ny, 0, 1), np.clip(ro * .5 + .42, 0, 1)]))
# moss: the green parts of a scan, spread over the whole tile
m = rd('ms_concrete_005__moss_002', 'basecolor'); mn = rd('ms_concrete_005__moss_002', 'normal'); ok = g(((m[..., 1] - m[..., 0]) > .10) * 1., 2) > .8
for sh in ((512, 0), (0, 512), (300, 700), (700, 200), (130, 420), (860, 560), (450, 900), (620, 330)): b = np.roll(ok, sh, (0, 1)) & ~ok; w = np.clip(g(b * 1., 3) * 1.4, 0, 1)[..., None] * (~ok)[..., None]; m = m * (1 - w) + np.roll(m, sh, (0, 1)) * w; mn = mn * (1 - w) + np.roll(mn, sh, (0, 1)) * w; ok = ok | b
m = flat(m, .7, 60); rng = np.random.default_rng(3); no = lambda r: (lambda q: (q - q.mean()) / q.std())(g(rng.normal(size=(S, S)), r)); v = no(22) * .5 + no(7) * .35; m = m * (1 + v * .22)[..., None]; m = np.clip(m * np.array([.98, .80, .62]) + np.clip(v, 0, 2)[..., None] * np.array([.05, .045, .0]), 0, 1); m *= .30 / m[..., 1].mean() * .92; hm = no(3) + no(1.4) * .6; mn = np.dstack([mn[..., 0] - np.gradient(hm, axis=1) * .16, mn[..., 1] + np.gradient(hm, axis=0) * .16]); A.append(np.clip(m, 0, 1)); N.append(np.dstack([np.clip(mn, 0, 1), np.full((S, S), .93)]))
q = flat(rd('cgbc_dirty_gold_001', 'basecolor'), .5); N3 = rd('cgbc_dirty_gold_001', 'normal'); rr = rd('cgbc_dirty_gold_001', 'roughness', 'L'); A.append(np.clip(q * np.array([1.25, 1.12, .82]), 0, 1)); N.append(np.dstack([N3[..., 0], N3[..., 1], np.clip(rr, .2, .8)]))
w = rd('th_medieval_wood', 'basecolor'); A.append(np.clip(flat(w, .4) * np.array([1.05, .82, .62]), 0, 1)); wn = rd('th_medieval_wood', 'normal'); N.append(np.dstack([wn[..., 0], wn[..., 1], rd('th_medieval_wood', 'roughness', 'L') * .4 + .5]))
sv = lambda a, n, q: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(f'{out}/{n}.webp', quality=q, method=6); sv(np.concatenate(A, 1), 's-a', 86); sv(np.concatenate(N, 1), 's-n', 88)
# ---- carved bands, 2048 wide and 256 high each, that repeat along their length: heights from drawings, then normals and shade
W, H = 2048, 256; y, x = np.mgrid[0:H, 0:W].astype(float); Z = []
rnd = lambda d, r: np.sqrt(np.clip(1 - np.clip(1 - d / r, 0, 1) ** 2, 0, 1))      # inside distance -> a rounded shoulder
def shape(draw, k=2):
    im = Image.new('L', (W * k * 3 // 1, H * k), 0); d = ImageDraw.Draw(im)
    for o in (0, W, 2 * W): draw(d, k, o)
    return np.asarray(im.crop((W * k, 0, 2 * W * k, H * k)).resize((W, H), Image.LANCZOS), float) / 255
def rel(m, r): d = edt(np.concatenate([m, m, m], 1) > .5)[:, W:2 * W]; return rnd(d, r)
frame = np.clip(np.minimum(y, H - 1 - y) / 5, 0, 1); rim = (np.minimum(y, H - 1 - y) < 20) * 1.; bead = lambda cy, p, r: np.sqrt(np.clip(1 - (((x % p) - p / 2) ** 2 + (y - cy) ** 2) / r ** 2, 0, 1))
# 1 lotus petals
t = np.zeros((H, W))
for off, s, lv in ((64, 1.0, .55), (0, 1.0, 1.)): u = ((x + off) % 128 - 64) / 58; v = (y - 24) / 200; prof = np.sin(np.clip(v, 0, 1) ** .62 * np.pi) ** .8; ins = np.clip(prof - np.abs(u), 0, 1) * (v > 0) * (v < 1); pet = rnd(ins, .32) * lv * (1 - .3 * np.exp(-(u / .07) ** 2) * (v < .85)) ; pet *= 1 - .25 * np.exp(-((ins - .16) / .03) ** 2); t = np.where((ins > 0) & (lv >= 1), np.maximum(pet, .25), np.maximum(t, pet))
Z.append(t * .9 + rim * .8 * frame)
# 2 a procession of elephants, the outline taken from the statue
def side(name, axis):
    import trimesh, struct, json
    b = open(f'{out}/../models/{name}.bin', 'rb').read(); hl = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + hl]); o = 4 + hl; p = np.frombuffer(b, '<u2', h['n'] * 4, o).reshape(-1, 4)[:, :3] / 65535; mn, mx = np.array(h['min']), np.array(h['max']); p = p * (mx - mn) + mn; o += h['n'] * 16; ix = np.frombuffer(b, '<u2', h['t'], o).reshape(-1, 3); T = trimesh.Trimesh(p, ix, process=False)
    e = 200; ex = (mx - mn); a = 2 if axis == 0 else 0; w_ = int(e * ex[a] / ex[1]); gy, gx = np.mgrid[0:e, 0:w_]; O = np.zeros((e * w_, 3)); O[:, a] = mn[a] + (gx.ravel() + .5) / w_ * ex[a]; O[:, 1] = mx[1] - (gy.ravel() + .5) / e * ex[1]; O[:, axis] = mx[axis] + 1; D = np.zeros_like(O); D[:, axis] = -1; loc, ri, _ = T.ray.intersects_location(O, D, multiple_hits=False); z = np.zeros(e * w_); z[ri] = np.clip((loc[:, axis] - (mn[axis] + ex[axis] * .35)) / (ex[axis] * .65), 0, 1) * .8 + .2; return z.reshape(e, w_)
t = np.zeros((H, W))
try: E_ = side('elephant', 0)
except Exception as ex: print('no statues yet', ex); E_ = np.zeros((200, 236))
n_ = 6; st_ = W / n_                                       # six elephants, a lotus between each two
E_ = np.asarray(Image.fromarray(E_).resize((236, 200)))
for i in range(n_):
    a_ = int(i * st_ + 8); t[28:228, a_:a_ + 236] = E_; cx_ = i * st_ + st_ - 48; u_ = x - cx_; v_ = y - 100; r_ = np.hypot(u_, v_); q_ = np.clip(40 * (.66 + .34 * np.abs(np.cos(np.arctan2(v_, u_) * 4))) - r_, 0, 99); t = np.maximum(t, rnd(q_, 10) * (r_ > 9) * .8 + rnd(np.clip(10 - r_, 0, 99), 8) * .8); t = np.maximum(t, (np.abs(u_) < 4) * (v_ > 36) * (v_ < 128) * .6)
Z.append(gf(t, 1) * 1.1 + rim * .8 * frame + bead(236, 32, 9) * .5)
# 3 rosettes in diamonds
u = (x % 256) - 128; v = y - 128; r = np.hypot(u, v); a = np.arctan2(v, u); pet = np.clip(70 * (.62 + .38 * np.abs(np.cos(a * 4))) - r, 0, 99); ro_ = rnd(pet, 16) * (r > 16) + rnd(np.clip(18 - r, 0, 99), 12); dm = np.abs(np.abs(u) + np.abs(v) - 118); Z.append(ro_ * .9 + rnd(np.clip(9 - dm, 0, 9), 8) * .8 * (np.abs(v) < 108) + rnd(np.clip(30 - np.hypot(np.abs(u) - 128, np.abs(v) - 70), 0, 99), 16) * .8 + rim * .8 * frame)
# 4 a running vine with leaves
def vine(d, k, o):
    P = [((o + i * 8) * k, (128 + 58 * np.sin(i * 8 / 256 * 2 * np.pi)) * k) for i in range(W // 8 + 1)]; d.line(P, fill=255, width=13 * k, joint='curve')
    for i in range(16):
        cx = o + 64 + i * 128; s = 1 if i % 2 == 0 else -1; cy = 128 - s * 22
        Q = [((cx + (6 + 46 * (1 - j / 46)) * np.cos(j * .24 * s) * .95) * k, (cy + (6 + 46 * (1 - j / 46)) * np.sin(j * .24 * s) * .95) * k) for j in range(44)]; d.line(Q, fill=255, width=11 * k, joint='curve'); d.ellipse([(cx - 13) * k, (cy - 13) * k, (cx + 13) * k, (cy + 13) * k], fill=255)
        for b in (-.9, 0, .9): lx, ly = cx + 58 * np.sin(b), cy - s * 62 * np.cos(b) * -1; d.ellipse([(lx - 13) * k, (ly - 10) * k, (lx + 13) * k, (ly + 10) * k], fill=255)
Z.append(rel(shape(vine), 7) * .95 + rim * .8 * frame)
hgt = np.concatenate(Z, 0); rng = np.random.default_rng(8); ero = gf(rng.normal(size=hgt.shape), 14, mode='wrap'); ero /= ero.std(); hgt = hgt * np.clip(1 + ero * .10, .5, 1.1) + gf(rng.normal(size=hgt.shape), 1.6, mode='wrap') * .10; hgt = gf(hgt, 1.0, mode=('nearest', 'wrap')); K = 7.; gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * K; gy = np.gradient(hgt, axis=0) * 2 * K; nz = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); lo = gf(hgt, 9, mode=('nearest', 'wrap')); sh = np.clip(.95 + (hgt - lo) * 1.1, .25, 1); sv(np.dstack([.5 - gx * nz * .5, .5 + gy * nz * .5, sh]), 'carve', 90); print('done')
