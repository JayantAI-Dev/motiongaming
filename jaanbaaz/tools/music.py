# Two loops of the same length and beat (calm and fight, mixed live) and the short tune when everybody is home. Made here, no samples.  python3 tools/music.py snd
import numpy as np, subprocess, sys, soundfile as sf
from scipy.signal import butter, lfilter, fftconvolve
SR = 32000; BPM = 104; B = 60 / BPM; BARS = 16; N = int(BARS * 4 * B * SR); R = np.random.RandomState(7); hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def filt(x, f, k='low', o=2): b, a = butter(o, np.array(f) / (SR / 2), k); return lfilter(b, a, x)
def add(d, t, x, g=1.):  # wraps round, so the loop has no seam
    i = int(t * SR) % len(d); n = len(x)
    while n: k = min(n, len(d) - i); d[i:i + k] += x[:k] * g; x = x[k:]; n -= k; i = 0
T = lambda s: np.arange(int(s * SR)) / SR
def dhol(f=62, s=.42, a=1.): t = T(s); return a * (np.sin(2 * np.pi * (f * t + 26 * (1 - np.exp(-t * 26)) / 26 * 1.6)) * np.exp(-t * 9) + .25 * filt(R.randn(len(t)), 900) * np.exp(-t * 60))
def slap(s=.16): t = T(s); return (.7 * np.sin(2 * np.pi * 410 * t) + .4 * np.sin(2 * np.pi * 655 * t)) * np.exp(-t * 38) + .55 * filt(R.randn(len(t)), [1200, 6000], 'band') * np.exp(-t * 55)
def tick(s=.05): t = T(s); return filt(R.randn(len(t)), 7000, 'high') * np.exp(-t * 110)
def saw(f, s, cut, det=.006, q=1.):
    t = T(s); x = sum(((f * k * t + p) % 1) * 2 - 1 for k, p in ((1, .1), (1 + det, .5), (1 - det, .8))) / 3; e = np.minimum(1, t * 30) * np.minimum(1, (s - t) * 18); return filt(x * e, cut) * q
def pad(notes, s):
    t = T(s); e = np.minimum(1, t / 1.2) * np.minimum(1, (s - t) / 1.2 + .001); return sum(filt(sum(((hz(n) * d * t + R.rand()) % 1) * 2 - 1 for d in (.996, 1, 1.004)), 620) for n in notes) * e / 6
def bell(f, s=2.4): t = T(s); return sum(np.sin(2 * np.pi * f * r * t) * g * np.exp(-t * k) for r, g, k in ((1, 1, 2.4), (2.01, .4, 4), (3.02, .22, 6), (5.4, .1, 11)))
def room(d, g=.22): n = int(1.6 * SR); ir = R.randn(n) * np.exp(-np.arange(n) / SR * 4.2); ir = filt(ir, 4200); ir /= np.sqrt((ir ** 2).sum()); w = np.concatenate([d[-n:], d]); return d + g * fftconvolve(w, ir)[n:n + len(d)]
def save(n, d, k=.9, tail=False):
    d = np.tanh(d / np.percentile(np.abs(d), 99.7) * 1.0) * k; sf.write('/tmp/w/mus.wav', d, SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/w/mus.wav', '-ac', '1', '-b:a', '72k', f'{sys.argv[1]}/{n}.mp3'], check=True); print(n, round(len(d) / SR, 2))
ROOT = [38, 38, 36, 36, 34, 34, 41, 40] * 2; CH = [[50, 57, 62, 65], [50, 57, 62, 65], [48, 55, 60, 64], [48, 55, 60, 64], [46, 53, 58, 62], [46, 53, 58, 62], [53, 57, 60, 65], [52, 57, 61, 64]] * 2
calm = np.zeros(N); fight = np.zeros(N)
for b in range(BARS):
    t0 = b * 4 * B; add(calm, t0, pad(CH[b], 4 * B + .9), .8)
    for e in range(8): add(calm, t0 + e * B / 2, saw(hz(ROOT[b]), B * .42, 260 + 90 * (e % 2)), .55 if e % 4 else .8)
    add(calm, t0, dhol(48, .7), .55); add(calm, t0 + 2.5 * B, dhol(48, .5), .3)
    for e in range(16): add(calm, t0 + e * B / 4, tick(), .05 if e % 4 else .10)
    for i, q in enumerate([3, 9, 14]): add(fight, 0, np.zeros(1))
    for e in range(16):  # a galloping bass
        if e % 4 != 1: n = ROOT[b] + (12 if e in (6, 14) else 7 if e == 11 else 0); add(fight, t0 + e * B / 4, saw(hz(n), B * .22, 900 + 500 * (e % 4 == 0)), .62)
    for e, g in ((0, 1), (3, .55), (6, .8), (8, .9), (11, .55), (14, .7)): add(fight, t0 + e * B / 4, dhol(58, .36), g * 1.15)
    for e in (4, 12): add(fight, t0 + e * B / 4, slap(), .75)
    for e in (2, 7, 10, 13, 15): add(fight, t0 + e * B / 4, slap(.09), .22 + .12 * (e == 15))
    for e in range(16): add(fight, t0 + e * B / 4, tick(), .13 if e % 2 else .22)
    for k in CH[b][1:]: add(fight, t0, saw(hz(k), B * .8, 1800), .20); add(fight, t0 + 1.5 * B, saw(hz(k), B * .3, 1600), .15)
# a short call that comes twice: five notes going up, the fifth unanswered
for b0 in (4, 12):
    for i, (bt, n) in enumerate([(0, 74), (1, 77), (2, 81), (3, 79), (4.5, 76)]): add(calm, (b0 * 4 + bt * 2) * B, bell(hz(n), 2.8), .16)
for b0 in (0, 8):
    for bt, n, l in [(0, 62, 1.5), (1.5, 65, .5), (2, 69, 2), (4, 67, 1.5), (5.5, 64, .5), (6, 62, 2), (16, 65, 1.5), (17.5, 69, .5), (18, 74, 3), (21, 72, 1), (22, 69, 2)]: add(fight, (b0 * 4 + bt) * B, saw(hz(n), l * B, 2300, .009), .34)
save('m-calm', room(calm)); save('m-fight', room(fight, .14))
win = np.zeros(int(9 * SR))
for t, ns in ((0, [50, 57, 62, 66]), (1.15, [55, 59, 62, 67]), (2.3, [57, 61, 64, 69]), (3.45, [50, 57, 62, 66, 74])): x = pad(ns, 1.9 if t < 3 else 5); win[int(t * SR):int(t * SR) + len(x)] += x[:len(win) - int(t * SR)] * 1.0
for t, n in ((0, 74), (.38, 78), (.77, 81), (1.15, 83), (1.92, 81), (2.3, 85), (2.68, 81), (3.45, 86)): x = bell(hz(n), 3.2); i = int(t * SR); win[i:i + len(x)] += x[:len(win) - i] * .42
for t in (0, 1.15, 2.3, 3.45): x = dhol(52, .8); i = int(t * SR); win[i:i + len(x)] += x * .8
save('m-win', room(win * np.minimum(1, np.linspace(6, 0, len(win))), .3))
