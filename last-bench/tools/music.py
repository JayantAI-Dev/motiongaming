# The background tune, "Free period": a classical guitar, a soft bass, taps on a desk, and a flute on a track of its own, so the game can
# keep the flute for the menus and leave only the quiet part under a match.   python3 tools/music.py <folder with the samples> snd
# Samples (all CC0): npm @kition/resource-instruments-{guitar,flute,electric-bass,acoustic-drums}, unpacked as k_guitar, k_flute, ...
# Each file holds half a second of the loop's end, the loop, and half a second of its start: loop from .5 s and no seam is heard.
import glob, json, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; BPM = 88; B = 60 / BPM; BARS = 32; N = int(BARS * 4 * B * SR); R = np.random.RandomState(4); src, out = sys.argv[1:3]
def load(p):
    j = glob.glob(f'{src}/k_{p}/**/instruments/*/*.json', recursive=True)[0]; o = glob.glob(f'{src}/k_{p}/**/*.opus', recursive=True)[0]
    return json.load(open(j))['zones'], np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', o, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
GT, FL, BS, DR = load('guitar'), load('flute'), load('electric-bass'), load('acoustic-drums')
def filt(x, f, k='low', o=2): return sosfilt(butter(o, f, k, fs=SR, output='sos'), x)
def note(lib, n, s, vel=1., rel=.12):
    Z, a = lib; m = min(abs(z['root'] - n) for z in Z); C = [z for z in Z if abs(z['root'] - n) == m]; v = min((z['velocity'] for z in C), key=lambda q: abs(q - vel)); C = [z for z in C if z['velocity'] == v]; z = C[R.randint(len(C))]; r = 2 ** ((n - z['root']) / 12); x = a[z['start']:z['end']] * z['gain']; L = int((s + rel) * SR); i = np.arange(L) * r
    if 'loop' in z:                                     # a held note goes round its loop, the joint is blended
        l0, l1 = (q - z['start'] for q in z['loop']); ln = l1 - l0; f = 2400; x = x[:l1].copy(); w = np.linspace(0, 1, f); x[l1 - f:l1] = x[l1 - f:l1] * (1 - w) + x[l0 - f:l0] * w; i = np.where(i < l1, i, l0 + (i - l0) % ln)
    i = i[i < len(x) - 1]; y = np.interp(i, np.arange(len(x)), x); e = np.ones(len(y)); k = min(len(y), int(rel * SR)); e[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 2; return y * e
def drum(p, vel): C = [z for z in DR[0] if z.get('pitch', z['root']) == p]; v = min((z['velocity'] for z in C), key=lambda q: abs(q - vel)); C = [z for z in C if z['velocity'] == v]; z = C[R.randint(len(C))]; return DR[1][z['start']:z['end']] * z['gain']
def add(d, t, x, g=1., pan=0.):                         # wraps round
    i = int(t * SR) % N; x = x[:N]; j = (i + np.arange(len(x))) % N; a = (pan + 1) * np.pi / 4; d[0][j] += x * g * np.cos(a) * 1.41; d[1][j] += x * g * np.sin(a) * 1.41
def room(d, g, s=1.3):
    n = int(s * SR); o = []
    for c in d: ir = filt(R.randn(n) * np.exp(-np.arange(n) / SR * 5), 3800); ir /= np.sqrt((ir ** 2).sum()); o.append(c + g * fftconvolve(np.concatenate([c[-n:], c]), ir)[n:n + N])
    return np.array(o)
def save(name, d, lufs, ch, kb):
    h = SR // 2; d = np.concatenate([d[:, -h:], d, d[:, :h]], 1); d = d / np.abs(d).max() * .8; p = subprocess.run(['ffmpeg', '-v', 'info', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=d.T.astype(np.float32).tobytes(), capture_output=True); I = float(p.stderr.decode().rsplit('I:', 1)[1].split()[0])
    d = d * 10 ** ((lufs - I) / 20); print(name, 'loop', round(N / SR, 3), 's, was', I, 'LUFS, peak now', round(float(np.abs(d).max()), 2)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'alimiter=limit=.9:level=false', '-ac', str(ch), '-ar', '44100', '-b:a', f'{kb}k', f'{out}/{name}.mp3'], input=d.T.astype(np.float32).tobytes(), check=True)

CH = {'D': (50, 57, 62, 66, 69), 'G': (43, 55, 59, 62, 67), 'Em': (40, 55, 59, 62, 67), 'A': (45, 57, 61, 64, 69), 'Bm': (47, 54, 59, 62, 66), 'F#m': (42, 54, 57, 61, 66), 'D2': (50, 57, 62, 64, 69), 'A4': (45, 57, 62, 64, 69)}
A1 = ['D', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'A4']; A2 = ['D', 'G', 'D', 'A', 'Bm', 'G', 'A', 'D2']; MID = ['G', 'A', 'F#m', 'Bm', 'G', 'D', 'Em', 'A']
PICK = [[0, 2, 3, 1, 4, 2, 3, 1], [0, 2, 3, 4, 1, 3, 2, 3], [0, 1, 3, 2, 4, 3, 1, 2]]
# the flute: bar, beat, length in beats, note. D major without its 4th and 7th, apart from two passing notes
T1 = [(0, 0, 1.5, 78), (0, 1.5, .5, 76), (0, 2, 1.8, 74), (1, .5, .5, 71), (1, 1, 1, 74), (1, 2, 1.7, 76), (2, 0, 1, 78), (2, 1, .5, 81), (2, 1.5, 2.2, 78), (3, 1, .5, 76), (3, 1.5, .5, 74), (3, 2, 1.8, 76), (4, 0, 1.5, 74), (4, 1.5, .5, 71), (4, 2, 1.8, 74), (5, .5, .5, 71), (5, 1, .5, 69), (5, 1.5, 2.2, 71)]
E1 = [(6, 0, 1, 67), (6, 1, 1, 71), (6, 2, 1.8, 74), (7, 0, 3.2, 76)]; E2 = [(6, 0, 1, 76), (6, 1, .5, 78), (6, 1.5, .5, 76), (6, 2, 1.8, 73), (7, 0, 3.4, 74)]
M1 = [(0, 0, 1.5, 79), (0, 1.5, .5, 78), (0, 2, 1.8, 74), (1, 0, 1.5, 81), (1, 1.5, .5, 79), (1, 2, 1.8, 76), (2, 0, 1, 78), (2, 1, 1, 81), (2, 2, 1.8, 85), (3, 0, 2.8, 83), (4, 0, 1, 83), (4, 1, .5, 81), (4, 1.5, .5, 78), (4, 2, 1.8, 79), (5, 0, 1.5, 78), (5, 1.5, .5, 76), (5, 2, 1.8, 74), (6, .5, .5, 71), (6, 1, .5, 74), (6, 1.5, .5, 76), (6, 2, 1.8, 79), (7, 0, 3.2, 76)]
g, b, p, f = (np.zeros((2, N)) for _ in range(4)); sw = lambda e: e * B / 2 + (B * .055 if e % 2 else 0); hum = lambda s=.007: R.randn() * s
for k, bars in enumerate([A1, A2, MID, A2]):
    for i, c in enumerate(bars):
        t0 = (k * 8 + i) * 4 * B; v = CH[c]; pk = PICK[(i + k) % 3]
        for e, s in enumerate(pk): add(g, t0 + sw(e) + .01 + hum(), note(GT, v[s], B * (2.6 if s == 0 else 1.5), 1, .35), (.95 if e == 0 else .62 if e == 4 else .48) * (1 + .12 * R.randn()), -.22)
        root = v[0] - 12 if v[0] > 45 else v[0]; root += 12 if root < 28 else 0; fifth = root + 7
        for bt, n, l, q in ((0, root, 1.4, 1), (1.5, root, .45, .6), (2, fifth if i % 2 else root, 1.2, .85), (3.5, fifth, .4, .5)) if k or i > 3 else ((0, root, 1.8, .9), (2, root, 1.6, .7)): add(b, t0 + bt * B + hum(.004), filt(note(BS, n, l * B, .65, .08), 900), q * .8)
        if k or i > 3:
            for e, q in ((0, .9), (3, .45), (5, .7), (6, .35)): add(p, t0 + sw(e) + hum(.004), filt(drum(36, .25), 2500), q * .5, .1)                                # the heel of a hand on the desk
            for e, q in ((2, .7), (6, .8), (7, .3)): add(p, t0 + sw(e) + hum(.004), drum(37, .25), q * .34, .22)                                                       # and a knuckle
            if k != 2 or i % 2:
                for e in range(8): add(p, t0 + sw(e) + hum(.003), filt(drum(42, .25), 3000, 'high'), (.16 if e % 2 else .09) * (1 + .2 * R.randn()), .35)
    for br, bt, l, n in {0: T1 + E1, 1: T1 + E2, 2: M1, 3: T1 + E2}[k]:
        t = ((k * 8 + br) * 4 + bt) * B + .012 + hum(.008); s = l * B * .94; x = note(FL, n, s, 1, .14); u = np.arange(len(x)) / SR; x = x * np.minimum(1, u / .045) * (.86 + .14 * np.sin(np.pi * np.minimum(1, u / max(.3, s))))
        if l >= 1.5 and R.rand() < .6: add(f, t - .07, note(FL, n + (-2 if n % 12 in (2, 9) else -1 if n % 12 in (7, 1) else -2), .06, 1, .05), .28, .18)            # a small slide into long notes
        add(f, t, x, .9, .18)
bed = room(g, .20) + b * .62 + room(p, .10); save('m-bed', bed, -20, 2, 80); save('m-flute', room(f, .34), -22, 1, 56)
