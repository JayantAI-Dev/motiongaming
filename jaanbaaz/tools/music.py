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
# calm: hardly music, a low room tone that breathes, a pulse far below, metal somewhere behind a wall. fight: drums and one bass note that will not let go
def drone(f, s, cut, sway): t = T(s); x = sum(np.sin(2 * np.pi * f * k * t + p + .6 * np.sin(2 * np.pi * sway * t + p)) / k for k, p in ((1, 0), (2.003, 1), (2.997, 2), (4.01, .5), (5.02, 3))) + .5 * (((f * t) % 1) * 2 - 1); return filt(x, cut) * np.minimum(1, t / 2.5) * np.minimum(1, (s - t) / 2.5 + .0001)
def boom(f=41, s=1.4): t = T(s); return np.sin(2 * np.pi * (f * t + 30 * (1 - np.exp(-t * 22)) / 22)) * np.exp(-t * 3.4) + .3 * filt(R.randn(len(t)), 500) * np.exp(-t * 26)
def metal(f, s=4.): t = T(s); return sum(np.sin(2 * np.pi * f * r * t + r) * g * np.exp(-t * k) for r, g, k in ((1, 1, 1.1), (1.483, .7, 1.4), (2.17, .5, 2.2), (3.31, .3, 3.5), (4.73, .15, 5))) * np.minimum(1, t * 12)
def scrape(s=3.): t = T(s); return filt(R.randn(len(t)), [500, 1500], 'band') * np.sin(np.pi * t / s) ** 2 * (.6 + .4 * np.sin(2 * np.pi * 5.3 * t))
calm = np.zeros(N); fight = np.zeros(N); BAR = 4 * B
for b in range(0, BARS, 4): add(calm, b * BAR, drone(hz([26, 26, 25, 27][b // 4]), 4 * BAR + 2.5, 240, .11), .55); add(calm, b * BAR, drone(hz([38, 45, 37, 39][b // 4]), 4 * BAR + 2.5, 420, .07), .22)
for b in range(BARS):
    t0 = b * BAR; add(calm, t0, boom(36), .42); add(calm, t0 + .5 * B, boom(34, .9), .22)
    for e in range(16):
        g = (1, 0, .42, .5, 0, .42, .8, 0, .45, 0, .62, .42, .9, 0, .42, .55)[e]
        if g: add(fight, t0 + e * B / 4, saw(hz(26 + (1 if b % 8 in (6, 7) else 0)), B * .23, 330 + 300 * g), .85 * g)
    for e, g in ((0, 1.2), (6, .8), (10, .95), (13, .45)) if b % 2 == 0 else ((0, 1.2), (3, .5), (6, .8), (10, .95), (12, .7), (14, .8), (15, .6)): add(fight, t0 + e * B / 4, boom(50, .6), g)
    for e in (4, 12): add(fight, t0 + e * B / 4, filt(R.randn(int(.3 * SR)), [700, 3200], 'band') * np.exp(-T(.3) * 16), .55)
    for e in range(0, 16, 2): add(fight, t0 + e * B / 4, tick(), .10)
    if b % 4 == 0: add(fight, t0, drone(hz(38), 4 * BAR, 700, .3), .26); add(fight, t0, drone(hz(39 if b % 8 else 44), 4 * BAR, 620, .23), .14)
for b, f in ((2, 196), (6.5, 147), (10.25, 208), (14, 139)): add(calm, b * BAR, metal(f), .10)
for b in (4.5, 12.5): add(calm, b * BAR, scrape(), .5); add(fight, b * BAR + BAR * 1.5, scrape(), .9)
save('m-calm', room(calm, .4)); save('m-fight', room(fight, .14))
win = np.zeros(int(9 * SR))  # the end of a mission: one long breath out
for t, ns, g in ((0, [38, 45, 50], 1), (2.2, [38, 46, 53], .9), (4.4, [36, 45, 52, 57], 1)): x = pad(ns, 3.2 if t < 4 else 4.5); i = int(t * SR); win[i:i + len(x)] += x[:len(win) - i] * g
for t in (0, 2.2, 4.4): x = boom(38, 1.8); i = int(t * SR); win[i:i + len(x)] += x * .6
save('m-win', room(win * np.minimum(1, np.linspace(5, 0, len(win))), .4))
