"""Records Mr Pinto's telephone calls and the whispers: python tools/voice.py out_dir [ids]
Needs pip chatterbox-tts, setuptools<81, node, ffmpeg. The voice is the model's own built-in one, pitched down, then squeezed through an old telephone line."""
import json, os, subprocess, sys, torch, soundfile as sf
from chatterbox.tts import ChatterboxTTS
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out, *ids = sys.argv[1:]
L = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import {{ CALLS, WHISPERS }} from '{here}/js/levels.js'; console.log(JSON.stringify({{ ...CALLS, ...WHISPERS }}))"], capture_output=True, text=True, check=True).stdout)
m = ChatterboxTTS.from_pretrained(device='cpu')
TEL = 'asetrate=24000*.86,aresample=24000,atempo=1.06,highpass=f=330,lowpass=f=3000,acompressor=threshold=-20dB:ratio=5,acrusher=bits=9:mode=log:mix=.25,loudnorm=I=-16:TP=-2'
WHI = 'asetrate=24000*.8,aresample=24000,highpass=f=900,aecho=.7:.5:60|130:.35|.22,loudnorm=I=-20:TP=-3'
for k in ids or L:
    p = f'{out}/{k}.wav'
    if not os.path.exists(p): torch.manual_seed(int(os.environ.get('SEED', 4))); w = m.generate(L[k], exaggeration=.42, cfg_weight=.3, temperature=.7); sf.write(p, w.squeeze().numpy(), m.sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-af', TEL if k[0] == 'c' else WHI, '-ar', '24000', '-ac', '1', '-b:a', '40k', f'{here}/snd/v-{k}.mp3'], check=True); print(k, flush=True)
