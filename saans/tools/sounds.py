"""Makes the two loops of music and the sounds that no other game here had: python tools/sounds.py (needs numpy, scipy, soundfile with mp3)
Both loops are 48 seconds, 80 beats a minute, in D, so that they can run on top of each other."""
import os, numpy as np, soundfile as sf
from scipy import signal as S
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'snd'); SR = 44100; R = np.random.default_rng(4); L = 48 * SR; B = .75
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def save(n, a, q=.55): a = a / np.abs(a).max() * .82; sf.write(f'{out}/{n}.mp3', a, SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=q); print(n, round(len(a) / SR, 1), os.path.getsize(f'{out}/{n}.mp3') // 1024, 'kB')
bp = lambda a, lo, hi, o=2: S.sosfilt(S.butter(o, [lo, hi], 'band', fs=SR, output='sos'), a, axis=0)
lp = lambda a, f, o=2: S.sosfilt(S.butter(o, f, 'low', fs=SR, output='sos'), a, axis=0)
def room(a, sec=2.6, k=.35, dark=2600, loop=True):
    n = int(sec * SR); ir = np.stack([lp(R.normal(size=n), dark) for _ in range(2)], 1) * (np.exp(-np.linspace(0, 6.5, n)) * np.minimum(1, np.arange(n) / 600))[:, None]; ir /= np.sqrt((ir ** 2).sum(0)); a = a if a.ndim == 2 else np.stack([a, a], 1); w = S.fftconvolve(a, ir, axes=0)
    if loop: w[:n] += w[len(a):len(a) + n][:n] if len(w) >= len(a) + n else np.pad(w[len(a):], ((0, n - (len(w) - len(a))), (0, 0))); return a + w[:len(a)] * k
    return np.pad(a, ((0, n - 1), (0, 0))) + w * k
def put(T, t, a, v=2, pan=0): i = (int(t * SR) + np.arange(len(a))) % len(T); np.add.at(T[:, 0], i, a * v * np.cos((pan + 1) * np.pi / 4)); np.add.at(T[:, 1], i, a * v * np.sin((pan + 1) * np.pi / 4))
def pluck(f, sec=2.6, br=.5):   # a struck string
    n = int(sec * SR); t = np.arange(n) / SR; return sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + .0004 * k * k) * t + k) * br ** (k - 1) * np.exp(-t * (1.3 + k * .9)) for k in range(1, 9) if f * k < 14000) * np.minimum(1, t * 500)
def drum(f=52, sec=.9, dr=60, d=5.5, sk=.12): n = int(sec * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(f + dr * np.exp(-t * 34)) / SR) * np.exp(-t * d) + lp(R.normal(size=n), 900) * np.exp(-t * 60) * sk * 6
def bow(f, sec, v=.5, br=900):   # low strings
    n = int(sec * SR); t = np.arange(n) / SR; a = sum(S.sawtooth(2 * np.pi * f * (1 + d) * t + p) for d, p in ((0, 0), (.0035, 1), (-.004, 2))) / 3; return lp(a, br, 3) * np.minimum(1, t / (.18 * sec)) * np.minimum(1, (sec - t) / (.3 * sec)) * v
T = np.zeros((L, 2)); tt = np.arange(L) / SR
for f, v, p in ((hz(26), .5, 0), (hz(38), .28, -.3), (hz(45), .16, .4), (hz(50), .10, -.5)):   # the drone, tuned so that it closes on itself
    f = round(f * 48) / 48; m = 1 + .35 * np.sin(2 * np.pi * tt / 12 + p * 5); a = sum(np.sin(2 * np.pi * f * k * tt + k * p) / k ** 1.5 for k in range(1, 7)) * m; T += np.stack([a * (1 - p) / 2, a * (1 + p) / 2], 1) * v * .5
for b in range(0, 64, 4): put(T, b * B, drum(46, 1.2, 40, 4.5, .03), .75); put(T, b * B + .28, drum(44, 1, 30, 6, .02), .45)
for b, n, v in ((2, 74, .3), (7, 75, .2), (10.5, 69, .28), (19, 74, .3), (22, 77, .2), (26.5, 75, .24), (35, 81, .2), (38, 74, .3), (43, 70, .24), (46.5, 69, .28), (52, 74, .24), (55, 75, .22), (59.5, 62, .34)): put(T, b * B, pluck(hz(n), 3.5, .42), v, (n % 5 - 2) / 3)
for b, n in ((0, 38), (16, 39), (32, 38), (48, 34)): put(T, b * B, bow(hz(n), 12.5, .20, 500), 1, -.2); put(T, b * B, bow(hz(n + 7), 12.5, .12, 600), 1, .3)
low = room(T, 3, .5); save('m-low', np.concatenate([low, low[:SR]]))
T = np.zeros((L, 2)); RT = [38, 38, 39, 38, 38, 38, 34, 36] * 2
for bar in range(16):
    r = RT[bar]; pat = [0, 0, 12, 0, 1, 0, 12, 7]
    for i in range(8): put(T, (bar * 4 + i * .5) * B, bow(hz(r + pat[i]), .34, .5 if i % 4 else .75, 1300), 1, -.25)
    for i, v in ((0, 1), (1.5, .55), (2, .8), (3, .5), (3.5, .7)): put(T, (bar * 4 + i) * B, drum(58, .7, 90, 8, .16), v)
    if bar % 4 == 3:
        for i in range(6): put(T, (bar * 4 + 2.5 + i * .25) * B, drum(92 + i * 6, .35, 120, 14, .2), .3 + i * .07, (i % 3 - 1) / 2)
    for i in range(16): n = int(.05 * SR); put(T, (bar * 4 + i * .25) * B, bp(R.normal(size=n), 5000, 12000) * np.exp(-np.arange(n) / SR * 90), .16 if i % 4 else .3, .45)
    put(T, bar * 4 * B, bow(hz(r + 24), 3.1, .15, 1800), 1, .35); put(T, bar * 4 * B, bow(hz(r + (31 if bar % 4 < 2 else 30)), 3.1, .13, 1900), 1, -.5)
hot = room(T, 1.8, .28); save('m-hot', np.concatenate([hot, hot[:SR]]))
n = int(2.4 * SR); t = np.arange(n) / SR; e = np.minimum(1, t / .09) * np.minimum(1, (2.4 - t) / .3); a = sum(S.sawtooth(2 * np.pi * f * t * (1 - .012 * np.exp(-t * 7))) for f in (277, 330, 415)) * e; save('horn', room(lp(bp(a, 220, 1900), 1500), 2.6, .7, 1500, False), .8)
n = int(1.6 * SR); t = np.arange(n) / SR; a = drum(48, 1.6, 90, 4, .5) + lp(R.normal(size=n), 700) * np.exp(-t * 6) * 1.6; save('burst', room(a, 2.4, .8, 1200, False), .8)
n = int(1.5 * SR); a = np.zeros(n)
for _ in range(150): i = int(R.random() ** .8 * (n - 900)); a[i:i + 900] += R.normal(size=900) * np.exp(-np.arange(900) / 90) * R.random() * (1 - i / n)
save('crackle', room(bp(a, 1500, 9000), 1.5, .5, 4000, False), .8)
n = int(.5 * SR); t = np.arange(n) / SR; a = R.normal(size=n) * np.exp(-((t - .12) / .07) ** 2); a = bp(a, 900, 5000) + np.sin(2 * np.pi * np.cumsum(2400 - 1500 * S.windows.hann(2 * n)[:n] * 1.2) / SR) * np.exp(-((t - .13) / .06) ** 2) * .3; save('whizz', np.stack([a * (1 - t * 1.6), a * np.minimum(1, t * 5)], 1), .8)
