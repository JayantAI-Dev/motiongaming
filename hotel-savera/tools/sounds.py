"""Cuts and mixes the recorded sounds: python tools/sounds.py cache_dir out_dir [names]
All recordings are from freesound.org, given to the public domain (CC0), fetched through the FSD50K collection. The numbers are Freesound ids: freesound.org/s/<id>. Needs numpy, scipy, soundfile, ffmpeg."""
import os, subprocess, sys, urllib.request, numpy as np, soundfile as sf
from scipy.signal import resample_poly
SR = 44100; src, out, *only = sys.argv[1:]; os.makedirs(src, exist_ok=True); HUB = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/'
# name: seconds (minus = seamless loop), loudness, [(sound, from second or None = where it starts, gain, speed)], extra ffmpeg filter
MIX = dict(
  creak1=(2.6, .8, [(398919, None, 1, .85)]), creak2=(2.4, .8, [(390124, None, 1, .8)]), creak3=(1.8, .7, [(264154, None, 1, .75)]), slam=(1.6, 1, [(413274, None, 1, .8), (406197, None, .5, .7)]), knock=(2.2, .9, [(412858, None, 1, .9)]), bangdoor=(2.4, 1, [(389798, None, 1, .8)]),
  scr_babu=(1.9, 1, [(104030, None, 1, .9), (110140, None, .6, .7)]), scr_roshni=(2.3, 1, [(220814, None, 1, .92), (104030, None, .7, 1.1)]), scr_cook=(2.0, 1, [(410343, None, 1, .8), (169628, None, .7, .7)]), scr_pinto=(2.1, 1, [(110141, None, 1, .72), (410343, None, .6, .6)]),
  hit=(2.6, 1, [(431390, None, .5, .7), (406197, None, 1, .45), (104024, None, .8, .5)]), sing=(-9, .5, [(223848, 0, 1, .9)], 'aecho=.8:.6:90|210|330:.4|.3|.2'), sob=(-6, .5, [(364481, None, 1, .92)], 'aecho=.8:.6:70|160:.35|.25'), whisper=(3.2, .6, [(193812, None, 1, .8), (193808, None, .7, 1)], 'aecho=.8:.6:60|140:.4|.3'),
  laugh=(2.6, .7, [(368385, None, 1, .8)], 'aecho=.8:.6:90|200:.35|.25'), chuckle=(2.4, .8, [(405613, None, 1, .8)], 'aecho=.8:.6:70:.3'), breath=(-4, .5, [(434548, None, 1, 1)]), sniff=(2.6, .8, [(377337, None, 1, .8)]), moan=(3, .7, [(166124, None, 1, .7), (426229, None, .6, .8)], 'aecho=.8:.6:60|140:.35|.25'), gasp=(.8, .7, [(344415, None, 1, 1)]),
  drag=(2.6, .6, [(428981, None, 1, .9)]), knife=(1.8, .7, [(398396, None, 1, .85)]), chair=(1.6, .6, [(371023, None, 1, .8)]), piano=(3, .6, [(104024, None, 1, .8)], 'aecho=.8:.6:80|190:.3|.2'), glass=(1.8, .8, [(389793, None, 1, .95)]),
  wind=(-12, .5, [(393004, 1, 1, .85)]), rain=(-10, .4, [(398737, 1, 1, .9)]), drip=(-8, .5, [(389656, 0, 1, .8)], 'aecho=.8:.6:110|240:.4|.3'), thunder1=(6, 1, [(399327, None, 1, .8)]), thunder2=(6, 1, [(240791, None, 1, .85)]), crackle=(-6, .5, [(418274, 1, 1, .8)]),
  ring=(3.2, .8, [(432689, None, 1, .94)]), chime=(5, .7, [(388314, None, 1, .8)], 'aecho=.8:.6:90|200:.3|.2'), tick=(-4, .4, [(417593, None, 1, .8)]), roombell=(1.5, .7, [(425536, None, 1, 1)]), handbell=(1.8, .7, [(200318, None, 1, 1)]), dawnbell=(6, 1, [(426217, None, 1, .8)]),
  keys=(1, .7, [(412036, None, 1, 1)]), wind_up=(1.1, .7, [(336607, None, 1, 1)]), latch=(.8, .8, [(429144, None, 1, 1)]), switch=(.35, .6, [(249931, None, 1, .8)]), valve=(1.6, .8, [(109826, None, 1, .7), (394673, None, .4, .7)]), fuse=(1, .8, [(406197, None, .7, 1.4), (249931, None, .6, .6)]), match=(1.6, .7, [(423809, None, 1, 1)]), stove=(1.2, .7, [(411532, None, 1, 1)]), boiler=(3, .9, [(386162, None, 1, .8)]), lift=(3.4, .8, [(257908, None, 1, .8)]), scratch=(.9, .8, [(431779, None, 1, 1)]), pickup=(.6, .7, [(432913, None, .8, .9)]), page=(.7, .6, [(416286, None, 1, 1)]), wings=(1.8, .8, [(240469, None, 1, .8), (409643, None, .7, 1)]),
  st_wood=(.45, .6, [(405112, None, 1, 1)]), st_hard=(.45, .6, [(406674, None, .7, 1)]), st_water=(.8, .6, [(249911, None, 1, 1)]),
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
    mix *= .95 / max(1e-6, np.abs(mix).max()); g = np.clip(.11 / max(1e-4, np.sqrt((mix ** 2).mean())), 1, 6); mix = np.tanh(mix * g) * loud * .95; sf.write('/tmp/w/mix.wav', mix, SR); f = ['-af', fx[0]] if fx else []
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/w/mix.wav', *f, '-t', str(sec + (1.2 if fx and not loop else 0)), '-ar', '32000', '-ac', '1', '-b:a', '56k', f'{out}/{name}.mp3'], check=True); print(name, '%.1f' % sec, *info, 'rms %.3f' % np.sqrt((mix ** 2).mean()), flush=True)
