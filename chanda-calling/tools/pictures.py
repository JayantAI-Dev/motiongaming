"""Every picture that is not a face: moon dust, rock, crinkled foil, the Milky Way, and Earth.
  python pictures.py earth-blue-marble.jpg out_dir [dust] [rock] [foil] [milky] [earth]     (needs numpy, scipy, pillow)
The Earth photo is NASA's Blue Marble (public domain), shipped in the npm package three-globe. Its clouds and air are added here."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
src, out, *only = sys.argv[1:]; want = lambda n: not only or n in only
def spec(n, beta, seed, lo=1, hi=None):   # noise that repeats at the edges
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); a = np.where((k >= lo) & (k <= (hi or n)), np.maximum(k, 1e-6) ** -beta, 0); x = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * a).real; return x / x.std()
def normal(h, k): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k; q = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); return gx * q, gy * q
def norm01(h): a, b = np.percentile(h, [1, 99]); return np.clip((h - a) / (b - a), 0, 1)
def save(name, h, k, q=88): x, y = normal(h, k); Image.fromarray(np.uint8(np.clip(np.stack([x * .5 + .5, y * .5 + .5, norm01(h)], -1), 0, 1) * 255)).save(f'{out}/{name}.webp', quality=q, method=6)
def stamp(h, X, Y, r, f):                 # adds f(distance / r) around a point, wrapping round the edges
    n = len(h); e = int(r * 1.9) + 1; i = np.arange(-e, e + 1); xx, yy = np.meshgrid(i, i); d = np.hypot(xx, yy) / r; h[np.ix_((int(Y) + i) % n, (int(X) + i) % n)] += f(d)
if want('dust'):
    n = 1024; R = np.random.default_rng(4); h = spec(n, 1.25, 1) * 1.5 + spec(n, .5, 2, 40) * .34
    for i in range(1500):
        r = 2.2 + 46 * R.random() ** 7; old = R.random(); d = r * (.30 - .16 * old); stamp(h, R.random() * n, R.random() * n, r, lambda q: np.where(q < 1, d * (q ** 2.2 * 1.28 - 1), np.where(q < 1.9, d * .28 * np.clip((1.9 - q) / .9, 0, 1) ** 2, 0)))
    for i in range(2600): r = 1.2 + 6 * R.random() ** 6; stamp(h, R.random() * n, R.random() * n, r, lambda q: np.sqrt(np.clip(1 - q * q, 0, 1)) * r * .8)
    save('dust-n', h, .30)
if want('rock'):
    n = 1024; R = np.random.default_rng(8); y, x = np.mgrid[0:n, 0:n]; h = spec(n, 1.3, 11) * 5; pts = R.random((150, 2)) * n; d1 = np.full((n, n), 1e9); d2 = d1.copy(); idx = np.zeros((n, n), int); wx, wy = spec(n, 1.6, 12) * 14, spec(n, 1.6, 13) * 14
    for i, (px, py) in enumerate(pts): dx = np.abs((x + wx - px + n / 2) % n - n / 2); dy = np.abs((y + wy - py + n / 2) % n - n / 2); d = np.hypot(dx, dy * 1.5); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); idx = np.where(m, i, idx); d1 = np.where(m, d, d1)
    tilt = R.standard_normal((150, 3)); h += tilt[idx, 0] * 7 + (tilt[idx, 1] * ((x - pts[idx, 0] + n / 2) % n - n / 2) + tilt[idx, 2] * ((y - pts[idx, 1] + n / 2) % n - n / 2)) * .10 - 9 * np.exp(-(d2 - d1) / 4.) + spec(n, .8, 14, 20) * 1.1
    save('rock-n', gaussian_filter(h, .8, mode='wrap'), .17)
if want('foil'):                          # kitchen-foil creases: many flat facets
    n = 512; R = np.random.default_rng(3); y, x = np.mgrid[0:n, 0:n]; h = np.zeros((n, n))
    for lv, (c, a) in enumerate(((26, 1.), (110, .5), (380, .22))):
        p = R.random((c, 2)) * n; s = R.standard_normal((c, 2)); b = np.full((n, n), -1e9)
        for i in range(c): dx = (x - p[i, 0] + n / 2) % n - n / 2; dy = (y - p[i, 1] + n / 2) % n - n / 2; v = -np.hypot(dx, dy) + (s[i, 0] * dx + s[i, 1] * dy) * .25; b = np.maximum(b, v)
        h += b * a
    save('foil-n', gaussian_filter(h, .7, mode='wrap'), .34)
if want('milky'):
    W, H = 2048, 1024; v, u = np.mgrid[0:H, 0:W]; lon = (u + .5) / W * 2 * np.pi - np.pi; lat = np.pi / 2 - (v + .5) / H * np.pi; d = np.stack([np.cos(lat) * np.sin(lon), np.sin(lat), np.cos(lat) * np.cos(lon)], -1)
    L = np.random.default_rng(5).random((48, 48, 48)); 
    def noise(p, f, o=5):
        s = 0; a = 1; t = 0
        for i in range(o): q = (p * f + 7.3 * i) % 48; s = s + a * map_coordinates(L, [q[..., 0], q[..., 1], q[..., 2]], order=1, mode='grid-wrap'); t += a; a *= .55; f *= 2.07
        return s / t
    ax = np.array([.42, .62, -.66]); ax /= np.linalg.norm(ax); e = np.cross(ax, [0, 1, 0]); e /= np.linalg.norm(e); b = d @ ax; c = d @ e; w = noise(d, 3.1) - .5; band = np.exp(-((b + w * .16) / .20) ** 2); core = np.exp(-((b + w * .10) / .13) ** 2 - ((1 - c) / .75) ** 2); dark = np.clip((noise(d, 5.5, 6) - .47) * 5, 0, 1) * np.exp(-((b + w * .2) / .085) ** 2); cl = noise(d, 8, 6)
    I = (band * .34 + core * .9) * (.35 + 1.3 * cl) * (1 - .86 * dark); col = np.stack([I * (.74 + .5 * core), I * (.76 + .22 * core), I * (1.0 - .16 * core)], -1); neb = np.clip(noise(d, 6.5) - .60, 0, 1) * band; col += neb[..., None] * np.array([1.6, .45, .9]); Image.fromarray(np.uint8(np.clip(col * 1.0, 0, 1) ** (1 / 2.2) * 255)).resize((1536, 768), Image.LANCZOS).save(f'{out}/milky.webp', quality=78, method=6)
if want('earth'):                         # one good look at home: photo, clouds with shadows, a lit edge of air. India faces us
    S = 1280; tx = np.asarray(Image.open(src).convert('RGB'), float) / 255; tx = tx ** 2.2; th, tw = tx.shape[:2]; yy, xx = np.mgrid[0:S, 0:S]; R0 = .452; X = ((xx + .5) / S - .5) / R0; Y = (.5 - (yy + .5) / S) / R0; r = np.hypot(X, Y); Z = np.sqrt(np.clip(1 - r * r, 0, 1)); la, lo, ro = np.radians(14), np.radians(74), np.radians(-20)
    x1, y1 = X * np.cos(ro) - Y * np.sin(ro), X * np.sin(ro) + Y * np.cos(ro); py = y1 * np.cos(la) + Z * np.sin(la); pz = -y1 * np.sin(la) + Z * np.cos(la); lat = np.arcsin(np.clip(py, -1, 1)); lon = lo + np.arctan2(x1, pz); samp = lambda im, lt, ln: map_coordinates(im, [(.5 - lt / np.pi) * im.shape[0] - .5, ((ln / (2 * np.pi) + .5) % 1) * im.shape[1] - .5], order=1, mode='grid-wrap')
    c = np.stack([samp(tx[..., i], lat, lon) for i in range(3)], -1); sea = np.clip((c[..., 2] - c[..., 0] * 1.25) * 18, 0, 1); c = c * 1.15 + sea[..., None] * np.array([.002, .012, .030]); sun = np.array([-.70, .34, .63]); sun /= np.linalg.norm(sun); P = np.stack([X, Y, Z], -1); nl = P @ sun
    L = np.random.default_rng(9).random((64, 64, 64)); Q = lambda dx=0, dy=0: np.stack([np.cos(lat + dy) * np.sin(lon + dx), np.sin(lat + dy), np.cos(lat + dy) * np.cos(lon + dx)], -1)
    def fb(p, f, o):
        s = 0; a = 1; t = 0
        for i in range(o): q = p * f + 9.1 * i; s = s + a * map_coordinates(L, [q[..., 0] % 64, q[..., 1] % 64, q[..., 2] % 64], order=1, mode='grid-wrap'); t += a; a *= .56; f *= 2.05
        return s / t
    def clouds(p):   # swirled along the winds
        w = np.stack([fb(p + 3, 2.6, 4), fb(p + 11, 2.6, 4), fb(p + 23, 2.6, 4)], -1) - .5; q = p * np.array([1, 1.9, 1]) + w * .75; n = fb(q, 3.4, 8); k = .5 + .06 * np.cos(p[..., 1] * 9.5); return np.clip((n - k) * 6.2, 0, 1) ** 1.2 * (.55 + .8 * fb(q, 16, 5))
    cl = np.clip(clouds(Q()), 0, 1); sh = np.clip(clouds(Q(.012, -.010)), 0, 1); day = np.clip(nl * 1.08 + .03, 0, 1) ** .85; surf = c * (1 - .55 * sh[..., None]); hv = P + 0; hz = sun + np.array([0, 0, 1]); hz /= np.linalg.norm(hz); gl = np.clip(P @ hz, 0, 1) ** 60 * sea * .5; col = surf * 1.7 + gl[..., None] * np.array([1, .92, .78]); col = col * (1 - cl[..., None]) + cl[..., None] * np.array([.93, .95, .98]); tw_ = np.exp(-((nl - .02) / .09) ** 2); col = col * day[..., None] * (1 - .35 * tw_[..., None] * np.array([0, .45, .8])); rim = (1 - Z) ** 2.6; air = np.array([.20, .48, 1.0]); col = col * (1 - .55 * rim[..., None]) + air * (rim * 1.15 * np.clip(nl * 1.4 + .25, 0, 1))[..., None]; col += np.array([.0012, .002, .004])
    inside = np.clip((1 - r) * S * R0, 0, 1); halo = np.where(r > 1, np.exp(-(r - 1) / .020), 1) * np.clip((X * sun[0] + Y * sun[1]) / np.maximum(r, 1e-6) * .8 + .42, 0, 1); g = air * halo[..., None] * .75; rgb = col * inside[..., None] + g * (1 - inside[..., None]); a = np.maximum(inside, np.clip(halo * .75, 0, 1) * (r < 1.10)); rgb = rgb / np.maximum(a, 1e-4)[..., None]; im = np.uint8(np.clip(np.concatenate([np.clip(rgb, 0, 1) ** (1 / 2.2), a[..., None]], -1), 0, 1) * 255); Image.fromarray(im, 'RGBA').resize((896, 896), Image.LANCZOS).save(f'{out}/earth.webp', quality=90, method=6)
