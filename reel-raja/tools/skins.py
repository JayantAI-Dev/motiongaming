"""Paints the skin of every fish, one side, nose at the left and back at the top: colour (f-*.webp) and bumps (f-*-n.webp).
Scales are laid in staggered rows, each with its own shade; then come bars, blotches, the gill cover, the side line and the head.
  python skins.py out_dir [name ...]"""
import sys, numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
W, H = 1024, 512; y, x = np.mgrid[0:H, 0:W]; u = (x + .5) / W; v = (y + .5) / H
hx = lambda s: (np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255.) ** 2.2
ss = lambda a, b, t: (lambda q: q * q * (3 - 2 * q))(np.clip((t - a) / (b - a), 0, 1))
def noise(fx, fy, seed, o=4, g=.5):
    s = 0; a = 1; t = 0
    for i in range(o): L = np.random.default_rng(seed * 31 + i).random((int(fy * 2 ** i) + 3, int(fx * 2 ** i) + 3)); s = s + a * map_coordinates(L, [v * fy * 2 ** i + .5, u * fx * 2 ** i + .5], order=3); t += a; a *= g
    return s / t
def ramp(t, S): k = [s[0] for s in S]; C = np.array([hx(s[1]) for s in S]); return np.stack([np.interp(t, k, C[:, i]) for i in range(3)], -1)
def mix(C, c, m): c = hx(c) if isinstance(c, str) else c; return C * (1 - m[..., None]) + c * m[..., None]
# n = scales along the body, asp = how tall the painted side is against its length; col = back to belly; shine = pale centre of a scale, rim = dark edge
F = dict(
 rohu=dict(n=44, asp=.40, col=[(0, '#4a5038'), (.22, '#8a7a4c'), (.5, '#d8b47c'), (.78, '#f0dcc0'), (1, '#f6eee2')], rim='#6a3420', rk=.55, shine='#ffe9c4', gill=.235, eye=(.105, .42), head=[(0, '#5a5a3e'), (.45, '#a8935e'), (.8, '#eadcc0'), (1, '#f4ecdc')], blush='#d8603a'),
 catla=dict(n=38, asp=.48, col=[(0, '#30383c'), (.25, '#5c6a6e'), (.55, '#b4bcb8'), (.8, '#e6e4da'), (1, '#f4f0e6')], rim='#28343a', rk=.5, shine='#f4f8f4', gill=.30, eye=(.13, .50), head=[(0, '#363e42'), (.45, '#7a8684'), (.8, '#d8d8cc'), (1, '#ece8dc')], blush='#a87a62'),
 murrel=dict(n=60, asp=.26, col=[(0, '#1c2016'), (.35, '#3a3c24'), (.6, '#8a7a48'), (.8, '#d6c694'), (1, '#efe6c8')], rim='#12150c', rk=.6, shine='#a89a5e', gill=.28, eye=(.085, .30), head=[(0, '#20241a'), (.4, '#3c3c26'), (.75, '#b8a878'), (1, '#e6dcb8')], blot=('#0e110a', 13, .75), hs=1),
 mahseer=dict(n=27, asp=.36, col=[(0, '#4c4a22'), (.25, '#9a7c2c'), (.5, '#e0a83c'), (.75, '#f4d080'), (1, '#f8ecc8')], rim='#5c3a10', rk=.75, shine='#ffe08a', gill=.245, eye=(.115, .36), head=[(0, '#56522a'), (.4, '#a08434'), (.75, '#ecc878'), (1, '#f4e4bc')], blush='#c87a2c'),
 raja=dict(n=25, asp=.38, col=[(0, '#7a4a10'), (.25, '#d08a1c'), (.5, '#ffbe34'), (.75, '#ffdc80'), (1, '#fff2cc')], rim='#7a2c08', rk=.85, shine='#fff0a0', gill=.25, eye=(.115, .36), head=[(0, '#80500e'), (.4, '#d8962a'), (.75, '#ffd272'), (1, '#fff0c4')], blush='#e8601c'),
 wallago=dict(n=0, asp=.24, col=[(0, '#3c4644'), (.2, '#76847e'), (.45, '#c4ccc4'), (.7, '#ecece2'), (1, '#f8f4ec')], gill=.20, eye=(.10, .40), head=[(0, '#3e4846'), (.4, '#8c9890'), (.8, '#e4e4da'), (1, '#f4f0e8')], sheen=1),
 goonch=dict(n=0, asp=.24, col=[(0, '#241c12'), (.35, '#4c3a22'), (.65, '#866a40'), (.85, '#c4a878'), (1, '#dcc8a0')], gill=.24, eye=(.125, .16), head=[(0, '#2a2014'), (.45, '#54402a'), (.8, '#b09468'), (1, '#d4c098')], blot=('#120d07', 7, .85), leather=1),
 trevally=dict(n=90, asp=.42, col=[(0, '#2a3a44'), (.22, '#6c8088'), (.5, '#c8d2d4'), (.8, '#eef0ee'), (1, '#f8f8f4')], rim='#48606c', rk=.22, shine='#ffffff', gill=.27, eye=(.12, .36), head=[(0, '#2e3e48'), (.4, '#8a9aa0'), (.8, '#e6eae8'), (1, '#f4f4f0')], speck='#1c2a34', scutes=1),
 barracuda=dict(n=84, asp=.20, col=[(0, '#22343a'), (.28, '#5a727a'), (.5, '#c0ccd0'), (.8, '#eef2f2'), (1, '#f8faf8')], rim='#4a6068', rk=.25, shine='#ffffff', gill=.28, eye=(.155, .36), head=[(0, '#26383e'), (.4, '#748a92'), (.75, '#dce4e4'), (1, '#f2f4f2')], bars=(20, '#1a2a32', .55, .52), ink=1),
 sailfish=dict(n=0, asp=.24, col=[(0, '#081c4c'), (.28, '#123a86'), (.46, '#4a7cc0'), (.56, '#b8ccdc'), (.8, '#eef2f2'), (1, '#f8f8f4')], gill=.24, eye=(.115, .42), head=[(0, '#0a1e4e'), (.4, '#1e4a92'), (.6, '#a0b8cc'), (1, '#f0f2f0')], dots=(19, '#8ed0f4', .7), sheen=1),
 marlin=dict(n=0, asp=.30, col=[(0, '#060f26'), (.32, '#0e2450'), (.48, '#2c5a94'), (.58, '#a8bccc'), (.8, '#e6ecee'), (1, '#f6f6f2')], gill=.23, eye=(.105, .44), head=[(0, '#081228'), (.42, '#142e5c'), (.6, '#8ca6bc'), (1, '#eef0f0')], bars=(13, '#5cb0ea', .42, .62), sheen=1))
def go(a):
    n, out = a; p = F[n]; r = np.random.default_rng(len(n) * 7 + ord(n[0])); wob = (noise(9, 5, 3) - .5); C = ramp(np.clip(v + wob * .10, 0, 1), p['col']); hgt = np.zeros((H, W)); body = ss(p['gill'] - .015, p['gill'] + .035, u + .05 * np.cos((v - .5) * 2.6) - .04); fine = noise(160, 90, 8, 2)
    if p.get('blot'):      # dark clouds and saddles
        c, k, s = p['blot']; q = noise(k, 4, 5, 4, .6); C = mix(C, c, ss(.50, .60, q + .10 * (1 - v) - .04) * s * ss(1.02, .72, v)); C = mix(C, c, ss(.62, .68, noise(k * 5, 14, 6, 3)) * .5)
    if p.get('bars'):
        k, c, s, lo = p['bars']; w = u * k + 1.3 * (v - .3) + 1.4 * (noise(5, 3, 4) - .5); m = ss(.22, .42, np.abs((w % 1) - .5)); C = mix(C, c, (m if p.get('ink') else ss(.36, .47, np.abs((w % 1) - .5))) * s * ss(lo + .12, lo - .08, v) * body)
    if p.get('dots'):
        k, c, s = p['dots']; w = u * k; d = np.hypot((w % 1) - .5, ((v * 15) % 1 - .5) * .9); C = mix(C, c, ss(.34, .16, d) * s * ss(.62, .50, v) * body)
    if p.get('ink'): q = noise(26, 9, 14, 2); C = mix(C, '#10181c', ss(.70, .75, q) * ss(.55, .62, v) * ss(.90, .8, v) * ss(.45, .6, u) * .9)
    if p.get('speck'): q = noise(70, 34, 12, 2); C = mix(C, p['speck'], ss(.71, .76, q) * .8 * ss(.95, .7, v) * body)
    if p['n']:
        rows = p['n'] * p['asp']; X = u * p['n'] * 1.06; Y = v * rows * 1.55; best = np.full((H, W), -1.); S = np.zeros((H, W)); E = np.zeros((H, W)); lit = r.random((400, 400))
        for dj in (0, 1, 2):         # each scale is a disc that covers the one behind it
            j = np.floor(Y) + dj - 1
            for di in (0, 1):
                i = np.floor(X + .5 * (j % 2)) + di; cx = i - .5 * (j % 2) - .32; cy = j + .5; dx = (X - cx); dy = (Y - cy) / 1.02; d = np.hypot(np.where(dx > 0, dx * .80, dx * .9), dy); on = d < .86; pr = i * 1. + 50; z = np.where(on, 1000 - pr, -1); m = z > best; best = np.where(m, z, best); S = np.where(m, lit[(j.astype(int) % 400), (i.astype(int) % 400)], S); E = np.where(m, d, E)
        fade = body * ss(1.0, .93, u); edge = ss(.60, .84, E); C = C * (1 + (S - .5) * .30 * fade)[..., None]; C = mix(C, p['shine'], ss(.62, .1, E) * .34 * fade * ss(1.0, .3, v)); C = mix(C, p['rim'], edge * p['rk'] * fade * ss(1.05, .55, v)); hgt += (np.sqrt(np.clip(1 - (E / .9) ** 2, 0, 1)) * .8 + S * .1) * fade * (1.7 if p['n'] < 50 else .9)
    if p.get('sheen'): C = C * (1 + .16 * (noise(90, 26, 9, 2) - .5))[..., None]; hgt += noise(120, 40, 10, 2) * .10
    if p.get('leather'): hgt += noise(60, 40, 10, 4, .6) * 1.5; C = C * (.80 + .4 * noise(60, 40, 10, 4, .6))[..., None]
    # head: plates, gill cover, cheek, nostril
    hd = 1 - body; hc = ramp(np.clip(v + wob * .14, 0, 1), p['head']); hc = hc * (.90 + .2 * noise(30, 22, 11, 4))[..., None]
    if p.get('blot'): hc = mix(hc, p['blot'][0], ss(.5, .62, noise(16, 9, 15)) * .65 * ss(1, .7, v))
    if p.get('hs'): q = noise(26, 16, 17, 1); hgt += hd * ss(.4, .6, q) * .6
    C = C * body[..., None] + hc * hd[..., None]; g = p['gill']; arc = lambda o: u - (g - o - .19 * np.abs(v - .52) ** 1.9 * 1.8); ln = lambda d, w: np.exp(-(d / w) ** 2)
    on = ss(.10, .2, v) * ss(.98, .9, v); C = mix(C, '#20100a', ln(arc(0), .0042) * .8 * on); hgt += ss(.010, -.012, arc(0)) * 2.2 * ss(-.12, 0, arc(0)) * on; C = mix(C, '#ffffff', ln(arc(.010), .006) * .07 * on); C = mix(C, '#2a1a10', ln(arc(.062), .004) * .4 * ss(.3, .45, v) * ss(.95, .8, v)); hgt += ss(.006, -.006, arc(.062)) * .7 * ss(-.05, 0, arc(.062)) * on
    if p.get('blush'): C = mix(C, p['blush'], ln(arc(.032), .03) * .30 * ss(.25, .5, v) * ss(.95, .7, v))
    ex, ey = p['eye']; de = np.hypot((u - ex) / .034, (v - ey) / (.034 / p['asp'] * .62)); C = mix(C, '#1a120a', ss(1.45, 1.0, de) * .55); C = mix(C, '#1a1410', ss(1, .5, np.hypot((u - ex * .42) / .006, (v - ey * .72) / .012)) * .9); C = mix(C, '#3a2014', ss(.016, .0, u) * .3)
    ll = .40 + .16 * ss(.25, .6, u) - .06 * ss(.6, 1, u); tk = (u * (p['n'] or 70) * 1.06) % 1; C = mix(C, '#2a2418', ln(v - ll, .006) * ss(.25, .4, tk) * ss(.75, .6, tk) * .75 * body)
    if p.get('scutes'): m = ss(.62, .72, u) * ln(v - .50, .035); C = mix(C, '#1c2a30', m * (np.abs(((u * 60) % 1) - .5) < .32) * .75); hgt += m * np.abs(((u * 60) % 1) - .5) * 3
    C = C * (.95 + .10 * fine)[..., None]; hgt += fine * .12; h = gf(hgt, .9); gx = np.gradient(h, axis=1) * 2.6; gy = np.gradient(h, axis=0) * 2.6; l = 1 / np.sqrt(gx * gx + gy * gy + 1); N = np.stack([.5 - .5 * gx * l, .5 + .5 * gy * l, .5 + .5 * l], -1); C = np.clip(C, 0, 1) ** (1 / 2.2)
    for a, s, q in ((C, '', 86), (N, '-n', 82)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(f'{out}/f-{n}{s}.webp', quality=q, method=5)
    return n
if __name__ == '__main__':
    with Pool(4) as P:
        for n in P.imap(go, [(n, sys.argv[1]) for n in sys.argv[2:] or F]): print(n, flush=True)
