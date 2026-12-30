"""The four cliffs. Each is a height map over a sheet 13 m wide and 12 m tall that repeats upwards; saved as colour,
surface direction and a coarse height grid that the game bends round the buttress and shapes into real rock.
  python walls.py out_dir [name ...]"""
import sys, math, numpy as np
from numba import njit, prange
from PIL import Image
WX, WY = 13.0, 12.0; S = 2048; GX, GY = 209, 193
@njit(fastmath=True)
def h2(x, y, s): n = (x * 73856093) ^ (y * 19349663) ^ (s * 83492791); n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
@njit(fastmath=True)
def vn(x, y, py, s):
    a = math.floor(x); b = math.floor(y); x -= a; y -= b; i = int(a); j = int(b) % py; k = (j + 1) % py; x = x * x * x * (x * (x * 6 - 15) + 10); y = y * y * y * (y * (y * 6 - 15) + 10)
    return (h2(i, j, s) * (1 - x) + h2(i + 1, j, s) * x) * (1 - y) + (h2(i, k, s) * (1 - x) + h2(i + 1, k, s) * x) * y
@njit(fastmath=True)
def fbm(u, v, fx, py, o, s, g=.5):
    """u, v in 0..1 of the sheet; fx cells across, py cells up (whole number, so it repeats)"""
    r = 0.; a = 1.; t = 0.
    for i in range(o): r += a * vn(u * fx, v * py, py, s + i * 7); t += a; a *= g; fx *= 2; py *= 2
    return r / t
@njit(fastmath=True)
def blocks(u, v, fx, py, s, tilt, bias):
    """broken rock: flat faces, each leaning its own way. returns height, distance to the nearest crack, face id"""
    x = u * fx; y = v * py; a = math.floor(x); b = math.floor(y); d1 = d2 = 9.; bi = bj = 0; bx = by = 0.
    for j in range(-1, 2):
        for i in range(-1, 2):
            p = int(a) + i; q = int(b) + j; qq = q % py; cx = p + .1 + .8 * h2(p, qq, s); cy = q + .1 + .8 * h2(p, qq, s + 1); d = abs(x - cx) * .55 + abs(y - cy) * .55 + .45 * math.hypot(x - cx, y - cy)
            if d < d1: d2 = d1; d1 = d; bi = p; bj = qq; bx = x - cx; by = y - cy
            elif d < d2: d2 = d
    k = h2(bi, bj, s + 2); return (h2(bi, bj, s + 3) - .5) + bx * (h2(bi, bj, s + 4) - .5) * tilt + by * ((h2(bi, bj, s + 5) - .5) * tilt - bias), d2 - d1, k
@njit(parallel=True, fastmath=True)
def rock(kind, sd):
    H = np.zeros((S, S)); CR = np.zeros((S, S)); ID = np.zeros((S, S)); ST = np.zeros((S, S))
    for j in prange(S):
        v = 1 - (j + .5) / S
        for i in range(S):
            u = (i + .5) / S; w1 = (fbm(u, v, 5, 5, 4, sd + 50) - .5); w2 = (fbm(u, v, 5, 5, 4, sd + 90) - .5); f1 = (fbm(u, v, 40, 37, 4, sd + 150) - .5); f2 = (fbm(u, v, 40, 37, 4, sd + 190) - .5)
            a = u + w1 * .07 + f1 * .006; b = v + w2 * .06 + f2 * .006
            if kind == 0:       # grey gneiss: big leaning blocks and level shelves
                h1, c1, k1 = blocks(a, b, 4.5, 4, sd, .9, .35); h2_, c2, k2 = blocks(a + .3, b, 11, 13, sd + 11, .9, .40); h3, c3, k3 = blocks(a, b + .1, 30, 36, sd + 23, .9, .3)
                st = math.sin((b * 12 + w1 * 1.2) * 2 * math.pi * 1.0); h = h1 * .50 + h2_ * .20 + h3 * .055 + .035 * st + (fbm(u, v, 90, 83, 5, sd + 3, .62) - .5) * .045
            elif kind == 1:     # red towers: upright columns, long cracks
                h1, c1, k1 = blocks(a, b, 6.5, 2, sd, .9, .10); h2_, c2, k2 = blocks(a + .3, b, 17, 7, sd + 11, .8, .30); h3, c3, k3 = blocks(a, b + .1, 38, 30, sd + 23, .9, .3)
                st = math.sin((b * 22 + w1 * 1.5) * 2 * math.pi); h = h1 * .52 + h2_ * .17 + h3 * .042 + .012 * st + (fbm(u, v, 110, 101, 5, sd + 3, .60) - .5) * .032
            elif kind == 2:     # ice: hanging curtains, bulges and organ pipes
                p = fbm(u + w2 * .03, v, 26, 2, 4, sd + 5, .5); q = fbm(u + w1 * .05, v, 9, 3, 3, sd + 8); rp = 1 - abs(2 * p - 1); bu = fbm(u, v, 7, 8, 2, sd + 4); h1, c1, k1 = blocks(a, b, 5, 4, sd, .9, .5)
                h = rp * .20 + (q - .5) * .55 + math.sqrt(max(bu, 0.)) * .28 + h1 * .16 + (fbm(u, v, 34, 60, 4, sd + 3) - .5) * .06 + (fbm(u + f1 * .02, v, 90, 23, 3, sd + 33) - .5) * .03; c2 = c1; c3 = 1.; k2 = p; k3 = .5; st = q
            else:               # the summit ridge: black rock under old snow
                h1, c1, k1 = blocks(a, b, 5, 5, sd, 1., .45); h2_, c2, k2 = blocks(a + .3, b, 13, 12, sd + 11, 1., .4); h3, c3, k3 = blocks(a, b + .1, 34, 34, sd + 23, .9, .3)
                st = w1; h = h1 * .48 + h2_ * .22 + h3 * .06 + (fbm(u, v, 90, 83, 5, sd + 3, .6) - .5) * .045
            g = min(1., c1 * 16); g2 = min(1., c2 * 9); cr = (1 - g) * .10 + (1 - g2) * .035 if kind != 2 else (1 - g) * .03
            H[j, i] = h - cr; CR[j, i] = min(g, .4 + .6 * g2); ID[j, i] = k1 * .5 + k2 * .3 + k3 * .2; ST[j, i] = st
    return H, CR, ID, ST
def blur(a, r):       # wraps up and down only
    from scipy.ndimage import gaussian_filter1d as g
    return g(g(a, r, 0, mode='wrap'), r, 1, mode='nearest')
def noise(fx, py, o, s):
    return _n(fx, py, o, s)
@njit(parallel=True)
def _n(fx, py, o, s):
    r = np.zeros((S, S))
    for j in prange(S):
        for i in range(S): r[j, i] = fbm((i + .5) / S, 1 - (j + .5) / S, fx, py, o, s)
    return r
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, k: a * (1 - k[..., None]) + np.asarray(b, float) * k[..., None]
def snowfill(H, NY, amt, soft):
    """snow lies on every shelf and rounds it off"""
    lay = ss(.30, .62, NY); d = blur(lay, soft); k = ss(.16, .5, d) * amt; H2 = np.maximum(H, blur(H, soft * 1.4) + .035) ; return H * (1 - k) + H2 * k, k
KIND = dict(gorge=(0, 3), towers=(1, 40), ice=(2, 77), bell=(3, 120))
def go(n, out):
    kind, sd = KIND[n]; H, CR, ID, ST = rock(kind, sd); px = WX / S; py = WY / S; H = blur(H, .8)
    def nrm(h): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gx[:, 0] = gx[:, 1]; gx[:, -1] = gx[:, -2]; gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * py); L = np.sqrt(gx * gx + gy * gy + 1); return -gx / L, -gy / L, 1 / L
    nx, ny, nz = nrm(H); up = blur(ny, 5); snow = np.zeros_like(H)
    if n == 'bell': H, snow = snowfill(H, up, 1., 11); H = H + snow * (noise(30, 28, 4, 9) - .5) * .03
    if n == 'ice': H, snow = snowfill(H, up, .9, 14)
    nx, ny, nz = nrm(H); ao = np.zeros_like(H); t = 0
    for r, w in ((3, .8), (9, 1.), (26, 1.2), (70, 1.2)): d = (blur(H, r) - H) / (r * px); ao += w * np.clip(d * 1.5, -.35, 1.2); t += w
    ao = np.clip(1 - ao / t * 1.35, .16, 1.12); f = noise(24, 23, 6, 5); m = noise(5, 5, 4, 8); g = noise(160, 151, 4, 2); drip = noise(60, 4, 4, 14)
    c = np.zeros((S, S, 3))
    if n == 'gorge':
        c[:] = (.30, .285, .265); c = mix(c, (.42, .395, .36), ss(.35, .75, ID)); c = mix(c, (.20, .20, .205), ss(.55, .8, m) * .7); c = mix(c, (.46, .34, .21), ss(.58, .72, f) * .45); c = mix(c, (.12, .12, .12), ss(.56, .70, drip) * .55)
        li = ss(.60, .68, noise(38, 35, 5, 61)) * ss(.42, .6, m); c = mix(c, (.50, .52, .36), li * .6); li = ss(.66, .70, noise(52, 49, 4, 66)); c = mix(c, (.62, .40, .10), li * .55)
        mo = ss(.10, .42, blur(ny, 6)) * ss(.36, .56, noise(16, 15, 5, 71)); mo = np.maximum(mo, (1 - CR) * ss(.5, .62, m) * .7); c = mix(c, np.stack([.085 + .08 * g, .125 + .10 * g, .03 + .02 * g], 2), np.clip(mo * 1.1, 0, .95)); H = H + mo * (g - .4) * .035
    elif n == 'towers':
        c[:] = (.50, .255, .145); c = mix(c, (.66, .39, .235), ss(.40, .75, ID)); c = mix(c, (.36, .155, .095), ss(.52, .78, m) * .8); band = .5 + .5 * ST; c = mix(c, (.72, .50, .33), band * .28 * ss(.4, .6, f)); c = mix(c, (.13, .085, .075), ss(.56, .74, drip) * .62); c = mix(c, (.60, .56, .38), ss(.67, .71, noise(46, 43, 4, 61)) * .5)
    elif n == 'ice':
        dp = np.clip((blur(H, 60) - H) * 3.2 + .45, 0, 1); c[:] = (.60, .80, .90); c = mix(c, (.12, .42, .60), dp * .9); c = mix(c, (.80, .90, .95), ss(.52, .7, f) * .5); c = mix(c, (.30, .29, .29), ss(.70, .76, m) * .75); bub = ss(.62, .72, noise(120, 60, 3, 31)); c = mix(c, (.88, .95, .98), bub * .4); c = mix(c, (.90, .93, .97), snow)
    else:
        c[:] = (.165, .160, .175); c = mix(c, (.27, .25, .25), ss(.38, .75, ID)); c = mix(c, (.34, .22, .16), ss(.58, .74, f) * .4); fr = ss(.52, .66, noise(44, 41, 5, 17)) * .5; c = mix(c, (.62, .66, .74), fr * (1 - snow)); c = mix(c, (.88, .91, .97), snow)
    c *= (.80 + .40 * g[..., None]) if n != 'ice' else (.93 + .14 * g[..., None]); c *= np.clip(.62 + .5 * CR, 0, 1.05)[..., None]; c = np.clip(c, 0, 1) 
    nx, ny, nz = nrm(H); k = ao[..., None]; warm = np.array([1.06, 1.0, .92]) if n != 'ice' else np.array([.85, 1., 1.1]); c = c * (k * (1 - k) * warm * .6 + k * k + .0) if False else c * np.clip(k, 0, 1.1) ** (1.1 if n != 'ice' else .6)
    x = np.clip(c, 0, 1); x = np.where(x > .0031308, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - .055, 12.92 * x); Image.fromarray((x * 255 + .5).astype(np.uint8)).save(f'{out}/img/wall-{n}.webp', quality=82, method=5)
    N = np.stack([nx, ny, nz], 2) * .5 + .5; Image.fromarray((N * 255 + .5).astype(np.uint8)).save(f'{out}/img/wall-{n}-n.webp', quality=84, method=5)
    h = blur(H, 4.5); gx = np.linspace(0, S - 1, GX).round().astype(int); gy = np.linspace(0, S, GY).round().astype(int) % S; g_ = h[S - 1 - gy][:, gx]; print(n, 'relief', g_.min().round(3), g_.max().round(3), flush=True); np.round((g_ + 1) * 20000).astype('<u2').tofile(f'{out}/data/wall-{n}.bin')
if __name__ == '__main__':
    for n in (sys.argv[2:] or KIND): go(n, sys.argv[1])
