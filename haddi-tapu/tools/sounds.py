"""Cuts and mixes the recorded sounds: python tools/sounds.py cache_dir out_dir [names]
All recordings are from freesound.org, given to the public domain (CC0), fetched through the FSD50K collection. The numbers are Freesound ids: freesound.org/s/<id>. Needs numpy, scipy, soundfile, ffmpeg."""
import os, subprocess, sys, urllib.request, numpy as np, soundfile as sf
from scipy.signal import resample_poly
SR = 44100; src, out, *only = sys.argv[1:]; os.makedirs(src, exist_ok=True); HUB = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/'
# name: seconds (minus = seamless loop), loudness, [(sound, from second or None = where it starts, gain, speed)], extra ffmpeg filter
MIX = dict(
  # the animals
  roar1=(4.2, 1, [(401713, None, 1, .8), (410343, None, .8, .55), (431390, None, .4, .7)], 'aecho=.8:.5:180|420:.25|.15'), roar2=(3.6, 1, [(401715, None, 1, .75), (185069, None, .7, .7)], 'aecho=.8:.5:180|420:.25|.15'), kalia=(3.2, 1, [(401257, None, 1, .9), (429124, None, .8, .85)], 'aecho=.8:.5:150|380:.2|.12'),
  growl=(2.6, .8, [(154637, None, 1, .5), (185069, None, .5, .55)]), sniff=(2.2, .7, [(154642, None, 1, .6)]), chomp=(.7, 1, [(389692, None, .8, .6), (144890, None, .5, .7)]),
  r_growl=(1.8, .7, [(154637, None, 1, 1)]), r_hiss=(1.4, .8, [(154636, None, 1, 1)]), r_call=(1.3, .8, [(154636, None, .6, 1.3), (39338, None, 1, 1.2)]), ptera=(1.8, .9, [(39338, None, 1, .75), (252257, None, .35, .9)], 'aecho=.8:.5:160|340:.25|.15'), wings=(1.2, .7, [(164201, None, 1, .6)]),
  snort=(1.4, .8, [(397236, None, 1, .7)]), trike=(2.6, .9, [(350415, None, 1, .62), (397236, None, .5, .6)]), para=(3, .8, [(350415, None, .6, .9), (374056, None, .8, .5)], 'aecho=.8:.5:160|340:.3|.2'), bronto=(4.5, .9, [(350415, None, 1, .33), (429130, None, .7, .5)], 'aecho=.8:.5:220|480:.3|.2'), herd=(-7, .9, [(350425, 0, 1, .85)]),
  stomp=(1.3, 1, [(334228, None, 1, .8), (406197, None, .6, .4)]),
  # the island
  day=(-20, .45, [(151773, 1, 1, 1)]), night=(-14, .4, [(268955, 1, 1, .95)]), sea=(-14, .5, [(376796, 1, 1, .95)]), rain=(-10, .4, [(398737, 1, 1, .9)]), thunder=(6, 1, [(399327, None, 1, .8)]), rumble=(-8, .8, [(240791, .6, 1, .5), (399327, .6, .7, .55)]), boom=(3, 1, [(434430, None, 1, .7), (435414, None, .7, .6)]), rocks=(2.6, 1, [(431390, None, .6, .6), (419931, None, 1, .6)]), crash=(2, 1, [(109359, None, 1, .7), (413274, None, .7, .6)]), snap=(.7, .7, [(144890, None, 1, 1)]), branches=(1.4, .7, [(354099, None, 1, .9)]), tree=(3, 1, [(378292, None, 1, .6), (109359, None, .7, .5), (413274, None, .5, .5)]),
  # Ruku
  carstart=(3.2, .9, [(401554, None, 1, .95)]), engine=(-6, .7, [(186935, .5, 1, 1)]), starter=(1.0, .9, [(401554, None, 1, .85)]), boat=(-6, .7, [(55050, .5, 1, 1)]), gen=(-6, .7, [(234238, 0, 1, .8)]), skid=(1.2, .6, [(392055, None, .5, 1.1), (419931, None, .8, .8)]), metal=(1.4, 1, [(421134, None, 1, .5), (389798, None, .8, .7)]),
  flare=(1.6, .9, [(386385, None, 1, 1), (404434, None, .5, .8)]), burn=(-6, .5, [(418274, 1, 1, 1)]), hit=(1.4, 1, [(406197, None, 1, .6), (104024, None, .5, .5)]), gasp=(.8, .7, [(344415, None, 1, 1)]), pickup=(.6, .7, [(432913, None, .8, .9)]), latch=(.8, .8, [(429144, None, 1, 1)]), radio=(.4, .5, [(249931, None, 1, 1.1)]), stone=(.5, .8, [(419931, None, 1, 1)]),
  st_dirt=(.45, .6, [(422854, None, 1, 1)]), st_leaf=(.5, .6, [(179339, None, 1, 1)]), st_sand=(.45, .5, [(422758, None, 1, .9)]), st_water=(.8, .6, [(249911, None, 1, 1)]),
)
def sound(i):
    p = f'{src}/{i}.wav'
    for part in ('dev', 'eval'):
        if not os.path.exists(p):
            try: urllib.request.urlretrieve(f'{HUB}{part}/{i}.wav', p)
            except urllib.error.HTTPError: pass
    x, r = sf.read(p, dtype='float32', always_2d=True); return x.mean(1), r
for name, (sec, loud, layers, *fx) in MIX.items():
    if only and name not in only: continue
    loop = sec < 0; sec = abs(sec); n = int(SR * (sec + (1 if loop else 0))); mix = np.zeros(n); info = []
    for i, start, g, sp in layers:
        x, r = sound(i); e = np.convolve(np.abs(x), np.ones(r // 100) / (r // 100), 'same'); a = max(0, int(np.argmax(e > .18 * e.max())) - r // 60) if start is None else int(start * r); info.append('%d:%.1f/%.1fs' % (i, a / r, len(x) / r)); x = x[a:]; x = resample_poly(x, 200, int(200 * sp)) if sp != 1 else x; x = x / max(1e-6, np.abs(x).max())
        if loop and len(x) < n: x = np.tile(x, int(np.ceil(n / max(1, len(x)))))
        x = x[:n]; mix[:len(x)] += x * g
    if loop: k = SR; f = np.linspace(0, 1, k); body = mix[:n - k].copy(); body[:k] = body[:k] * np.sqrt(f) + mix[n - k:] * np.sqrt(1 - f); mix = body
    else: k = min(len(mix) // 3, int(SR * .4)); mix[-k:] *= np.linspace(1, 0, k) ** 1.5
    mix *= .95 / max(1e-6, np.abs(mix).max()); g = np.clip(.11 / max(1e-4, np.sqrt((mix ** 2).mean())), 1, 6); mix = np.tanh(mix * g) * loud * .95; sf.write(f'{src}/mix_{name}.wav', mix, SR); f = ['-af', fx[0]] if fx else []
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{src}/mix_{name}.wav', *f, '-t', str(sec + (1.2 if fx and not loop else 0)), '-ar', '32000', '-ac', '1', '-b:a', '56k', f'{out}/{name}.mp3'], check=True); print(name, '%.1f' % sec, *info, 'rms %.3f' % np.sqrt((mix ** 2).mean()), flush=True)
