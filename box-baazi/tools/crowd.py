# Mixes the crowd's cheers for sixes, fours and wickets: python3 tools/crowd.py <folder for the recordings> <out folder, e.g. snd/crowd>
# The recordings are real crowds from freesound.org, all given to the public domain by the people who made them (CC0),
# fetched from the FSD50K collection. Numbers below are Freesound sound ids: freesound.org/s/<id>.
# Needs numpy, scipy, soundfile and ffmpeg.
import os, subprocess, sys, urllib.request
import numpy as np, soundfile as sf
from scipy.signal import resample_poly

SR = 44100
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
HUB = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/'

# name: seconds, [(sound id, from second, loudness, speed, comes in after)]
MIX = {
    'six1': (4.6, [(264377, .1, 1, 1, 0), (353185, .35, .8, .94, 0), (397434, 1.6, .7, 1, .05), (400587, .9, .7, 1, .1)]),
    'six2': (4.4, [(139971, .35, 1, 1, 0), (264377, 12.2, .9, .96, 0), (353185, .6, .5, 1.06, .1), (365132, 1.2, .9, 1, 0)]),
    'out1': (3.9, [(353185, .4, 1, .92, 0), (333421, .1, .7, 1, 0), (346689, 2, .8, 1, 0), (264377, 5, .6, 1.05, .15)]),
    'out2': (4.0, [(264377, .1, 1, .94, 0), (346685, 2, 1, 1, 0), (333404, .1, .6, 1, .1), (353185, 2, .5, .95, .2)]),
    'four1': (3.1, [(365132, 1.2, 1, 1, 0), (403057, .3, .5, 1, 0), (353185, .5, .55, 1, 0)]),
    'four2': (3.0, [(139971, .4, 1, 1.04, 0), (430046, 1.2, .6, 1, 0), (264377, 16, .55, 1, 0)]),
}


def sound(i):
    p = f'{src}/{i}.wav'
    for part in ('dev', 'eval'):
        if not os.path.exists(p):
            try:
                urllib.request.urlretrieve(f'{HUB}{part}/{i}.wav', p)
            except urllib.error.HTTPError:
                pass
    x, r = sf.read(p, dtype='float32', always_2d=True)
    return np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2], r


for name, (sec, layers) in MIX.items():
    n, mix = int(SR * sec), 0
    for i, start, gain, speed, late in layers:
        x, r = sound(i)
        x = resample_poly(x[int(start * r):int((start + sec * speed + .1) * r)], int(SR / 100), int(r * speed / 100), axis=0)
        x = np.concatenate([np.zeros((int(late * SR), 2), np.float32), x * gain / (x.std() + 1e-6)])[:n]
        mix = mix + np.pad(x, ((0, n - len(x)), (0, 0)))
    t = np.arange(n) / SR
    mix = mix * (np.clip(t / .07, 0, 1) * np.clip((sec - t) / (sec * .55), 0, 1) ** 1.2)[:, None]
    mix = np.tanh(mix / mix.std() * .22)
    sf.write('/tmp/cheer.wav', mix / np.abs(mix).max() * .9, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/cheer.wav', '-af', 'highpass=f=150', '-b:a', '96k', f'{out}/{name}.mp3'], check=True)
    print(name, os.path.getsize(f'{out}/{name}.mp3') // 1024, 'KB', flush=True)
