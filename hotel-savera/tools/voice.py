"""Records every line of the stories: python tools/voice.py out_dir [ids]
Needs pip chatterbox-tts, setuptools<81, node, ffmpeg. The voice is the model's own built-in one. Each speaker is the same voice through another machine: radio studio, telephone, walkie-talkie, loudspeaker."""
import json, os, subprocess, sys
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True)
L = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import {{ LINES, WHISPERS }} from '{here}/js/lines.js'; console.log(JSON.stringify({{ ...LINES, ...WHISPERS }}))"], capture_output=True, text=True, check=True).stdout)
P = lambda k, t: f'asetrate=24000*{k},aresample=24000,atempo={t},'; N = ',loudnorm=I=-16:TP=-2'
FX = dict(
  n=P(.90, 1.04) + 'highpass=f=90,lowpass=f=6500,bass=g=4:f=140,acompressor=threshold=-20dB:ratio=4,aecho=.9:.3:28:.12' + N,
  tel=P(.86, 1.06) + 'highpass=f=330,lowpass=f=3000,acompressor=threshold=-20dB:ratio=5,acrusher=bits=9:mode=log:mix=.25' + N,
  s=P(.98, 1.02) + 'highpass=f=480,lowpass=f=2700,acompressor=threshold=-24dB:ratio=8,acrusher=bits=7:mode=log:mix=.4' + N,
  w=P(.94, 1.0) + 'highpass=f=420,lowpass=f=3600,acompressor=threshold=-20dB:ratio=5,aecho=.8:.6:90|210|380:.42|.3|.2' + N,
  t=P(.92, .98) + 'highpass=f=380,lowpass=f=3300,acrusher=bits=8:mode=log:mix=.25,aecho=.8:.5:45|95:.35|.2' + N,
  m=P(.90, 1.05) + 'highpass=f=520,lowpass=f=2500,acompressor=threshold=-24dB:ratio=8,acrusher=bits=6:mode=log:mix=.35,aecho=.8:.4:70:.2' + N,
  whi=P(.8, 1) + 'highpass=f=900,aecho=.7:.5:60|130:.35|.22,loudnorm=I=-20:TP=-3', bride=P(1.42, .74) + 'highpass=f=500,aecho=.7:.6:70|150|260:.4|.3|.2,loudnorm=I=-18:TP=-3')
def fx(k): return FX['n' if k[2:] in ('0', '9') and k[1] == '_' else {'h': 'tel', 'v': 'tel', 'r': 'tel'}.get(k[0], k[0]) if k[1] == '_' else 'bride' if k[0] == 'c' else 'whi']
m = None
for k in ids or L:
    p = f'{out}/{k}.wav'
    if not os.path.exists(p):
        import torch, soundfile as sf
        from chatterbox.tts import ChatterboxTTS
        m = m or ChatterboxTTS.from_pretrained(device='cpu'); torch.manual_seed(int(os.environ.get('SEED', 4))); end = k[-2:] == '_0' or k[-2:] == '_9'; hot = L[k].endswith('!'); w = m.generate(L[k], exaggeration=.75 if hot else .42, cfg_weight=.35 if end else .3, temperature=.7); sf.write(p, w.squeeze().numpy(), m.sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-af', fx(k), '-ar', '24000', '-ac', '1', '-b:a', '40k', f'{here}/snd/v-{k}.mp3'], check=True); print(k, flush=True)
