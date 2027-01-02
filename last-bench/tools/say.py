# Records every voice: python3 tools/say.py [clip ids]       e.g. v/hand d/jugnu_0
# Needs pip kokoro chatterbox-tts soundfile, node and ffmpeg. Both models download themselves from Hugging Face.
# The short calls are Kokoro alone. Each person gets a made-up voice: a Kokoro Hindi voice reads a Hindi sentence, is moved up or down in pitch,
# and Chatterbox then speaks the English lines in that voice, which keeps the accent. No real person is copied.
import json, os, subprocess, sys
import numpy as np, soundfile as sf, torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); tmp = os.environ.get('TMPDIR', '/tmp') + '/lbsay'; os.makedirs(tmp, exist_ok=True)
LV = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import {{ LEVELS }} from '{here}/js/story.js'; console.log(JSON.stringify(LEVELS))"], capture_output=True, text=True, check=True).stdout)
#        voice, semitones, speed, exaggeration
VOICE = {'jugnu': ('hm_omega', 4, 1.05, .7), 'lattu': ('hm_psi', 5, .98, .6), 'tuktuk': ('hf_alpha', 2.5, 1.05, .7), 'sethi': ('hm_psi', 2, .95, .75), 'kaki': ('hf_beta', -2, .95, .7), 'rinku': ('hf_beta', 2.5, 1.1, .8),
         'patel': ('hm_omega', 5.5, 1.05, .4), 'dsouza': ('hf_alpha', -1, .92, .4), 'rathore': ('hm_psi', -2.5, 1.02, .95), 'zara': ('hf_beta', .8, 1, .5), 'bakshi': ('hm_omega', -2.5, .9, .5)}
HI = 'अरे सुनो, आज स्कूल के मैदान में बहुत मज़ा आया। हम सब मिलकर क्रिकेट खेल रहे थे, और आख़िरी गेंद पर छक्का लग गया। सब बच्चे ज़ोर से चिल्लाए, वाह, क्या शॉट है!'
SAY = {'hand': 'हैंड!', 'cricket': 'क्रिकेट!', 'show': 'शो!', 'out': 'आउट!', 'six': 'सिक्स!', 'four': 'फ़ोर!', 'stolen': 'चुरा लिया!', 'howzat': 'हाउज़ दैट!', 'double': 'दोनों हाथ!', **{f'n{i}': w + '!' for i, w in enumerate(['ज़ीरो', 'वन', 'टू', 'थ्री', 'फ़ोर', 'फ़ाइव', 'सिक्स'])}}
CHANT = [('hm_omega', 4, 0), ('hm_psi', 5, .012), ('hf_alpha', 3, .02)]       # the short calls: three of the class together, straight from Kokoro
L = {f'v/{k}': ('jugnu', t) for k, t in SAY.items()}
for l in LV:
    if l['id'] not in VOICE: continue                      # Noor never speaks
    for i, t in enumerate(l['say']): L[f"d/{l['id']}_{i}"] = (l['id'], t)
    L[f"d/{l['id']}_w"], L[f"d/{l['id']}_l"] = (l['id'], l['win']), (l['id'], l['lose'])
for i, w in enumerate(['One', 'Two', 'Three', 'Four', 'Five', 'Six']): L[f'd/rinku_{i + 1}'] = ('rinku', f'{w}. I will show {w.lower()}.')
fix = lambda t: t.replace('’', "'").replace('“', '').replace('”', '').replace('8-B', 'eight B').replace('V. Bakshi', 'V Bakshi').replace('1994', 'nineteen ninety four').replace('D\'Souza', 'D Souza').replace('scores 1.', 'scores one.').replace('Shh.', 'Shhh.')
KP = {}
def koko(text, v, st, sp, f, lang='h'):
    from kokoro import KPipeline
    if lang not in KP: KP[lang] = KPipeline(lang_code=lang, repo_id='hexgrad/Kokoro-82M')
    a = torch.cat([torch.as_tensor(x.audio) for x in KP[lang](text, voice=v, speed=sp)]); sf.write(f'{tmp}/r.wav', a.numpy(), 24000); k = 2 ** (st / 12)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/r.wav', '-af', f'asetrate={int(24000 * k)},aresample=24000,atempo={1 / k},silenceremove=start_periods=1:start_threshold=-40dB', f], check=True); return f
def ref(p):
    f = f'{tmp}/{p}.wav'; v, st, sp, _ = VOICE[p]
    return f if os.path.exists(f) else koko(HI, v, st, sp, f)
def chant(t):
    w = [np.pad(sf.read(koko(t, v, st, 1.1, f'{tmp}/c.wav'))[0], (int(d * 24000), 0)) for v, st, d in CHANT]; n = max(map(len, w)); return sum(np.pad(x, (0, n - len(x))) for x in w) / 3
TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse'
ids = sys.argv[1:] or [k for k in L if not os.path.exists(f'{here}/snd/{k}.mp3')]; [ref(p) for p in dict.fromkeys(L[k][0] for k in ids if k[0] == 'd')]
torch.set_num_threads(int(os.environ.get('THREADS', 3)))
M = None
for k in ids:
    p, t = L[k]; torch.manual_seed(int(os.environ.get('SEED', 1)))
    if k[0] == 'v': w, sr = chant(t), 24000
    elif os.environ.get('FAST'): v, st, sp, _ = VOICE[p]; w, sr = sf.read(koko(fix(t), v, st, sp, f'{tmp}/c.wav', 'b'))      # the same voices straight from Kokoro: a few seconds a line, a little flatter
    else:
        M = M or ChatterboxMultilingualTTS.from_pretrained(device='cpu'); w, sr = M.generate(fix(t), language_id='en', audio_prompt_path=ref(p), exaggeration=VOICE[p][3], cfg_weight=.35, temperature=.7).squeeze().numpy(), M.sr
    sf.write(f'{tmp}/s.wav', w, sr); out = f'{here}/snd/{k}.mp3'; os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/s.wav', '-af', f'{TRIM},{TRIM},highpass=f=100,acompressor=threshold=-18dB:ratio=3:attack=4:release=80,loudnorm=I=-15:TP=-1.5', '-ar', '24000', '-ac', '1', '-b:a', '48k', out], check=True); print(k, round(len(w) / sr, 1), flush=True)
