"""Surfaces: photo scans (CC0, from the MatSynth collection on Hugging Face: ambientCG, texture haven) mixed with patterns drawn here: damask wallpaper that peels off the plaster, a hotel carpet, stained ceilings.
  python textures.py scans_dir out_dir       scans_dir holds <name>.<basecolor|normal|roughness>.1024.png
Each surface becomes two pictures: colour, and normal x, normal y, roughness."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, distance_transform_edt as edt
S = 1024; src, out = sys.argv[1:3]; only = sys.argv[3:]
def rd(n, k): return np.asarray(Image.open(f'{src}/{n}.{k}.1024.png').convert('RGB' if k != 'roughness' else 'L'), float) / 255
def scan(n): return rd(n, 'basecolor') ** 2.2, rd(n, 'normal')[..., :2] * 2 - 1, rd(n, 'roughness')
def H(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2
def noise(seed, f, o=5):
    r = np.random.default_rng(seed); s = 0; a = 1; t = 0
    for i in range(o):
        n = f * 2 ** i
        if n > 256: break
        g = r.random((n, n)); g = np.pad(g, 3, mode='wrap'); k = S // n; z = zoom(g, S / n, order=3, mode='nearest', grid_mode=True)[3 * k:3 * k + S, 3 * k:3 * k + S]; s = s + a * z; t += a; a *= .52
    return s / t
def nm(h, k): return np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k], -1)
def mix(a, b, t): return a * (1 - t[..., None]) + b * t[..., None] if a.ndim == 3 else a * (1 - t) + b * t
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def save(n, c, N, r, size=1024, q=82):
    if only and n not in only: return
    f = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('u1')).resize((size, size), Image.LANCZOS)
    f(np.clip(c, 0, 1) ** (1 / 2.2)).save(f'{out}/t-{n}.webp', quality=q, method=6); f(np.dstack([N * .5 + .5, r])).save(f'{out}/t-{n}-n.webp', quality=q + 6, method=6); print(n, flush=True)
y, x = np.mgrid[0:S, 0:S] / S
def damask():
    """one ogee motif, mirrored, in a half-drop repeat (2 x 1 across the tile)"""
    def motif(u, v):       # u in -1..1, v in -1..1, returns distance-like field, > 0 inside
        u = np.abs(u); m = np.full(u.shape, -1.)
        def leaf(cx, cy, a, L, w):
            c, s = np.cos(a), np.sin(a); X = (u - cx) * c + (v - cy) * s; Y = -(u - cx) * s + (v - cy) * c; t = np.clip(X / L, 0, 1); return np.minimum(w * np.sin(np.pi * t ** .8) ** .8 - np.abs(Y - .06 * np.sin(t * 3)), .5 * np.minimum(X, L - X))
        for a, L, w in ((-1.571, .42, .075), (-1.15, .40, .065), (-.72, .36, .06), (-.28, .30, .05), (.2, .22, .045)): m = np.maximum(m, leaf(0, -.05, a, L, w))
        for a, L, w in ((1.571, .5, .05), (1.1, .34, .05), (.7, .26, .045)): m = np.maximum(m, leaf(0, .2, a, L, w))
        r = np.hypot(u, v - .08); m = np.maximum(m, .085 - r); m = np.where(r < .06, np.minimum(m, np.abs(r - .045) - .008), m); og = .72 * np.cos(v * np.pi / 2) ** 1.0; w = .035 + .02 * np.cos(v * 9); m = np.maximum(m, w - np.abs(u - og) * .8); m = np.maximum(m, .035 - np.abs(np.hypot(u - og, (np.abs(v) - .33) * 1.0) - .07) * .9)
        for vv in (-.62, .62, 0): m = np.maximum(m, .05 - np.hypot(u - .72 * np.cos(vv * np.pi / 2), v - vv))
        return m
    f = np.full((S, S), -1.)
    for ox, oy in ((.25, .5), (.75, 0), (.75, 1), (.25, -.5), (.25, 1.5)):
        u = (x - ox + .5) % 1 - .5; f = np.maximum(f, np.where((np.abs(u) < .25) & (np.abs(y - oy) < .5), motif(u / .25, (y - oy) / .5), -1))
    return gaussian_filter(ss(-.006, .006, f), .7, mode='wrap')
if __name__ == '__main__':
    D = damask(); D = np.tile(np.asarray(Image.fromarray(D.astype('f4')).resize((S // 2, S // 2), Image.LANCZOS)), (2, 2)); pl = scan('th_white_rough_plaster'); sm = scan('th_plastered_wall'); n1, n2, n3 = noise(1, 3), noise(2, 5), noise(3, 12, 4); drip = noise(4, 6); streak = zoom(np.pad(np.random.default_rng(5).random((4, 64)), ((3, 3), (3, 3)), mode='wrap'), (S / 4, 16), order=3, mode='nearest', grid_mode=True)[3 * 256:3 * 256 + S, 48:48 + S]
    for i, (name, a, b) in enumerate((('green', '#1d3b2c', '#6d7240'), ('rose', '#8a5a50', '#b58a6c'), ('red', '#5e1519', '#8e4a2c'), ('blue', '#16283c', '#6a6a58'))):
        k = np.roll(n1, i * 230, 1); g = np.roll(n2, i * 170, 0); torn = k * .75 + np.roll(n3, i * 90, 1) * .25; peel = ss(.70, .705, torn); edge = ss(.67, .70, torn) * (1 - peel); c = mix(np.ones((S, S, 3)) * H(a), np.ones((S, S, 3)) * H(b), D * (.75 + .25 * g)); c = c * (.55 + .75 * g)[..., None] * (1 - .35 * ss(.5, .8, streak) * ss(.4, .7, drip))[..., None]; c = mix(c, c * np.array([.55, .42, .3]), ss(.55, .75, np.roll(k, 300, 0)) * .8); c = mix(c, H('#b0a080') * .8 * np.ones((S, S, 3)), edge * .35); c = mix(c, pl[0] * np.array([.62, .56, .46]), peel)
        h = D * .25 + (1 - peel) * 1.3 + edge * 1.6 + n3 * .35; N = nm(gaussian_filter(h, .8, mode='wrap'), .55) + pl[1] * (.25 + .75 * peel)[..., None]; r = np.clip(mix(.62 - .2 * D + .2 * g, .92 * np.ones((S, S)), peel), .2, 1); save(name, c, N, r)
    # carpet: interlocked lozenges and small flowers, worn along the middle
    cp = scan('acg_carpet_013'); u, v = x * 4, y * 4; a = np.abs((u + v) % 1 - .5); b = np.abs((u - v) % 1 - .5); loz = np.minimum(a, b); mx = np.maximum(a, b); fu, fv = (u % 1) - .5, (v % 1) - .5; r_ = np.hypot(fu, fv); th = np.arctan2(fv, fu); fl = ss(0, .02, .16 + .05 * np.cos(th * 8) - r_); fl2 = ss(0, .02, .06 - r_); gu, gv = ((u + .5) % 1) - .5, ((v + .5) % 1) - .5; st = ss(0, .02, .10 + .05 * np.cos(4 * np.arctan2(gv, gu)) - np.hypot(gu, gv))
    c = np.ones((S, S, 3)) * H('#4a0f16'); c = mix(c, np.ones_like(c) * H('#c08a3c'), ss(.05, .03, loz)); c = mix(c, np.ones_like(c) * H('#1c1420'), ss(.028, .01, loz)); c = mix(c, np.ones_like(c) * H('#b8863e'), fl); c = mix(c, np.ones_like(c) * H('#3a0c14'), fl2); c = mix(c, np.ones_like(c) * H('#7a2a22'), st); l = cp[0].mean(2); l /= l.mean(); c = c * (.45 + .55 * l ** .8)[..., None] * (.6 + .7 * n2)[..., None]; c = mix(c, c * .35, ss(.62, .72, np.roll(n1, 400, 1))); save('carpet', c, cp[1] * 1.1, np.clip(cp[2] * .2 + .8, 0, 1))
    c, N, r = scan('acg_tiles_012'); dirt = ss(.45, .75, n2); c = c * np.array([1, .95, .84]) * (1 - .55 * dirt)[..., None] * (.75 + .4 * n3)[..., None]; save('checker', c, N * .7, np.clip(.16 + .1 * r + .55 * dirt * n3 + .12 * n3, 0, 1))
    c, N, r = scan('th_dark_wooden_planks'); save('plank', c * np.array([1.05, .78, .55]) * (.6 + .5 * n2)[..., None], N, np.clip(r * .8 - .05 + .25 * n3, 0, 1))
    c, N, r = scan('th_herringbone_parquet'); w = ss(.45, .75, n1); save('parquet', c * np.array([.72, .52, .38]) * (1 - .5 * w)[..., None], N, np.clip(.24 + .35 * w + .25 * (r - .5) + .1 * n3, 0, 1))
    c, N, r = scan('th_garage_floor'); save('concrete', c * np.array([.6, .62, .58]) * (.5 + .8 * n2)[..., None], N, np.clip(.45 + .4 * n2, 0, 1))
    c, N, r = sm; st_ = ss(.52, .60, n1); ring = ss(.50, .53, n1) * (1 - ss(.53, .58, n1)); cr = pl[0]; pe = ss(.70, .705, n1 * .7 + n3 * .3); c = c * np.array([.92, .88, .78]) * (.75 + .4 * n2)[..., None]; c = mix(c, c * np.array([.62, .46, .28]), st_ * .8); c = mix(c, c * np.array([.4, .25, .12]), ring * .7); save('plaster', c, N + pl[1] * .3, np.clip(r, .6, 1))
    c, N, r = pl; low = c * np.array([.62, .64, .58]) * (.4 + .9 * n2)[..., None]; low = mix(low, low * np.array([.32, .4, .28]), ss(.5, .7, n1)); save('brick', low, N, np.clip(.5 + .5 * r - .25 * ss(.5, .7, n1), 0, 1))
    c, N, r = scan('tc_tiles_084'); gr = ss(.75, .35, c.mean(2)); c = np.ones_like(c) * H('#b8bda8') * (.85 + .3 * n3)[..., None]; t = (x * 6 % 1, y * 6 % 1); e = np.minimum(np.minimum(t[0], 1 - t[0]), np.minimum(t[1], 1 - t[1])); gr = ss(.03, .018, e); c = mix(c, np.ones_like(c) * H('#3a3226'), gr); ds = ss(.45, .8, n2) * .85; c = mix(c, c * np.array([.42, .30, .16]), ds); c = mix(c, c * .5, ss(.6, .85, streak) * .7); cid = np.random.default_rng(8).random((6, 6)); cell = cid[(y * 6).astype(int), (x * 6).astype(int)]; miss = (cell > .93) & (gr < .5); c = np.where(miss[..., None], pl[0] * .35, c); h = ss(.018, .04, e) * 1.0 - miss * 1.0; N = nm(gaussian_filter(h, 1, mode='wrap'), .6) + pl[1] * miss[..., None]; rr = np.clip(.12 + .5 * gr + .45 * ds + .7 * miss, 0, 1); save('tile', c, N, rr); save('tilef', c * np.array([.75, .8, .85]), N, np.clip(rr + .06, 0, 1))
    c, N, r = scan('th_wood_table_001'); save('wood', c * np.array([1.15, .85, .7]) * (.6 + .55 * n2)[..., None], N, np.clip(.26 + .4 * r + .3 * (n2 - .4), 0, 1))
    # neutral ones, tinted by each part
    t = (np.sin(x * S * np.pi / 4) * .5 + np.sin(y * S * np.pi / 4) * .5); g = (.68 + .5 * n2 - .35 * ss(.6, .75, n1)); save('cloth', (g * (1 + .06 * t))[..., None] * np.array([1, .97, .92]), nm(t * .5 + n3 * 2, .25), .86 + .1 * n3, 512)
    sc_ = np.clip(noise(21, 24, 3), 0, 1); rust = ss(.56, .68, n1 * .6 + n3 * .4); g = np.ones((S, S, 3)) * (.75 + .4 * sc_)[..., None]; g = mix(g, np.ones_like(g) * np.array([.35, .17, .08]), rust * .75); save('metal', g, nm(n3 + rust * .8, .5), np.clip(.24 + .3 * sc_ + .45 * rust, 0, 1), 512)
    g = np.ones((S, S, 3)) * (.8 + .3 * n3)[..., None]; g = mix(g, g * np.array([.5, .38, .24]), ss(.5, .75, n2) * .8); save('enamel', g, nm(n3, .3), np.clip(.22 + .5 * ss(.5, .75, n2), 0, 1), 512)
    # moving air: soft tiling noise for dust and mist (three scales in three channels)
    if not only or 'air' in only: Image.fromarray((np.clip((np.dstack([noise(31, 4, 5), noise(32, 8, 4), noise(33, 16, 4)]) - .5) * 1.9 + .5, 0, 1) * 255).astype('u1')).resize((256, 256)).save(f'{out}/t-air.webp', quality=88)
