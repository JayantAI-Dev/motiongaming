"""Records every spoken line: python tools/voice.py MODEL_DIR WAV_DIR [ids]
Runs on this computer alone (mlx_audio with a Qwen3-TTS model). The five speakers copy the manner of five made-up voices from Jaanbaaz, never a real person's.
Needs lines.json in WAV_DIR: { id: [who, words] } from js/levels.js."""
import json, os, sys
import numpy as np, soundfile as sf
from scipy import signal as S
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); jb = os.path.join(os.path.dirname(here), 'jaanbaaz', 'snd'); model, out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); L = json.load(open(out + '/lines.json'))
REF = dict(dorje=('k4a', 'Rangmahal palace. Two hundred guests inside, and the gunmen came in as waiters. Check every target.'), revati=('l3f', 'Thank you. Now give me that radio. My plane is still circling with two hundred people.'), nafisa=('m5e', 'They took Kabir to the guest room. They said they would kill him first. Please hurry.'), broker=('d6a', 'Captain Baaz. Three devices, one timer each. Let us see how many of your two hundred guests you can save.'), par=('s8b', 'I hear your boots, Baaz. He told me you count the people. I only count to one.'))
SR = 24000; m = None
def fx(a, who):
    a = a - a.mean(); i = np.flatnonzero(np.abs(a) > .012 * np.abs(a).max() * 2); a = a[max(0, i[0] - 900): i[-1] + 2400]
    lo, hi = dict(dorje=(260, 4200), nafisa=(260, 4600), broker=(200, 4000), par=(140, 5200), revati=(80, 10500))[who]; a = S.sosfilt(S.butter(3, [lo, hi], 'band', fs=SR, output='sos'), a)
    e = np.sqrt(S.lfilter([.004], [1, -.996], a * a) + 1e-9); a = a * np.minimum(4, (e / e.max() + .05) ** -.35)
    if who == 'par':
        b = np.zeros(len(a) + SR // 2); b[:len(a)] = a
        for d, g in ((.11, .34), (.23, .24), (.37, .14)): k = int(d * SR); b[k:k + len(a)] += a * g
        a = b
    if who in ('dorje', 'broker', 'nafisa'): a = np.tanh(a / np.abs(a).max() * 1.7) + np.random.default_rng(1).normal(0, .0035, len(a))
    r = np.sqrt(np.mean(a[np.abs(a) > .05 * np.abs(a).max()] ** 2)); a = np.tanh(a / r * .17 * 1.1); f = np.ones(len(a)); f[:240] = np.linspace(0, 1, 240); f[-900:] = np.linspace(1, 0, 900); return a * f
for k in ids or L:
    who, text = L[k]; p = f'{out}/{k}.wav'
    if not os.path.exists(p):
        import mlx.core as mx
        from mlx_audio.tts.utils import load_model
        if m is None:
            m = load_model(model)
            for n, (r, t) in REF.items(): a, sr = sf.read(f'{jb}/v-{r}.mp3'); sf.write(f'{out}/ref-{n}.wav', a if a.ndim == 1 else a.mean(1), sr)
        want = len(text.split()) / 2.6 + .5; best = None
        for seed in (int(os.environ.get('SEED', 5)), 11, 23):   # a take that is far too long or short has gone wrong: once more
            mx.random.seed(seed); a = np.concatenate([np.array(g.audio) for g in m.generate(text=text, lang_code='english', ref_audio=f'{out}/ref-{who}.wav', ref_text=REF[who][1], max_tokens=260)]); q = abs(np.log(len(a) / SR / want))
            if best is None or q < best[0]: best = (q, a)
            if q < .45: break
        sf.write(p, best[1], SR)
    a, _ = sf.read(p); a = fx(a, who); sf.write(f'{here}/snd/v-{k}.mp3', a, SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='CONSTANT', compression_level=.88); print(k, who, round(len(a) / SR, 2), flush=True)
