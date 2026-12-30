"""Cuts and mixes the recorded sounds: python tools/sounds.py cache_dir out_dir [names]
The sounds that come from Savera (thunder, rain, wind, steps, doors) are listed in ../hotel-savera/tools/sounds.py. All recordings are from freesound.org, given to the public domain (CC0), fetched through the FSD50K collection. The numbers are Freesound ids: freesound.org/s/<id>. Needs numpy, scipy, soundfile, ffmpeg."""
import os, subprocess, sys, urllib.request, numpy as np, soundfile as sf
from scipy.signal import resample_poly
SR = 44100; src, out, *only = sys.argv[1:]; os.makedirs(src, exist_ok=True); HUB = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/'
# name: seconds (minus = seamless loop), loudness, [(sound, from second or None = where it starts, gain, speed)], extra ffmpeg filter
MIX = dict(
  shot=(1.1, 1, [(396326, None, 1, 1.05), (427598, None, .55, .9), (406197, None, .22, 1.6)], 'highpass=f=60,acompressor=threshold=-16dB:ratio=5:attack=1:release=60'), shot2=(1.1, 1, [(396325, None, 1, 1.08), (427598, None, .5, .95)], 'highpass=f=60,acompressor=threshold=-16dB:ratio=5:attack=1:release=60'), shotE=(1.3, 1, [(388054, None, 1, .95), (386842, None, .4, 1)]), shotE2=(1.3, 1, [(386845, None, 1, .9), (396327, None, .4, .9)]), shotS=(1.8, 1, [(163455, None, 1, .95), (257963, None, .6, .9)]), sniper=(2.4, 1, [(386842, None, 1, .8), (396316, None, .7, .8)], 'aecho=.8:.6:120|280:.35|.25'),
  boom=(3.5, 1, [(434431, None, 1, .9), (435414, None, .7, .7)]), bang=(2.6, 1, [(435414, None, 1, 1.3), (266105, None, .5, 1.2)], 'aecho=.8:.6:60|130:.3|.2'), kick=(1.6, 1, [(332058, None, 1, .8), (413274, None, .9, .8), (389798, None, .5, .9)]), ricochet=(.9, .6, [(389692, None, 1, 1.6), (386124, None, .3, 1.8)]), thud=(.5, .7, [(406278, None, 1, .8)]),
  magout=(.55, .8, [(145209, None, .0, 1), (429144, None, 1, 1.25), (67605, None, .7, .8)]), magin=(.6, .9, [(67605, None, 1, .7), (429144, None, .9, .9)]), bolt=(.5, .8, [(253734, 1.2, .0, 1), (67605, None, 1, 1.1), (431533, None, .5, .9)]), casing=(.6, .4, [(340523, None, 1, 1.9)]), pin=(.5, .7, [(431533, None, 1, 1.4)]), tink=(.35, .6, [(389692, None, 1, 1.1)]),
  fall=(1.3, .8, [(346694, None, 1, .9)]), fall2=(1.3, .8, [(346692, None, 1, .95)]), snip=(.7, .8, [(426819, None, 1, .9)]), ziptie=(.7, .7, [(393457, None, 1, 1.5)]), velcro=(.8, .5, [(240475, None, 1, 1.1)]), hurt=(.8, .8, [(166124, None, 1, 1.15)]), pain=(1.0, .7, [(171758, None, 1, .95)]),
  alarm=(-6, .5, [(389509, 0, 1, .85)]), heli=(-8, .8, [(187681, .5, 1, .9)]), jet=(-12, .5, [(251967, 5, 1, .9)]), hall=(-14, .4, [(421168, 1, 1, .8)], 'lowpass=f=1500,aecho=.8:.7:140|320:.4|.3'), crickets=(-12, .4, [(134953, 1, 1, 1)]), hum=(-8, .4, [(434344, .5, 1, .8)]), train=(-10, .8, [(187304, 4, 1, .95)]), arrive=(9, 1, [(187313, 0, 1, 1)]), doors=(3, .8, [(418494, 0, 1, 1)]), cheer=(5, .8, [(397434, .4, 1, 1)]), buzzer=(.8, .7, [(387537, None, 1, 1)]), spark=(.8, .6, [(341609, None, 1, 1)]), siren=(-6, .6, [(423141, 0, 1, .8)]), breath=(1.6, .5, [(434548, None, 1, 1)]),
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
