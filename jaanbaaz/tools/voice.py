"""Records every spoken line: python tools/voice.py wav_dir [ids]
Needs pip chatterbox-tts, setuptools<81, node, ffmpeg. The voice is the model's own built-in one; each speaker is that voice at another pitch, through a radio or in the room."""
import json, os, subprocess, sys
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True)
L = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import {{ LINES }} from '{here}/js/lines.js'; console.log(JSON.stringify(LINES))"], capture_output=True, text=True, check=True).stdout)
P = lambda k, t: f'asetrate=24000*{k},aresample=24000,atempo={t},'; N = ',loudnorm=I=-16:TP=-2'; RAD = 'highpass=f=380,lowpass=f=3400,acompressor=threshold=-22dB:ratio=6,acrusher=bits=9:mode=log:mix=.22'; ROOM = 'highpass=f=90,acompressor=threshold=-20dB:ratio=4,aecho=.9:.3:38|70:.12|.08'
FX = dict(k=P(.84, 1.10) + RAD + N, p=P(1.30, .84) + RAD + N, b=P(.74, 1.24) + ROOM + ',bass=g=5:f=130' + N, l=P(1.20, .88) + ROOM + N, m=P(1.26, .84) + ROOM + N, d=P(.80, 1.14) + 'highpass=f=320,lowpass=f=4200,acompressor=threshold=-24dB:ratio=8,aecho=.8:.6:90|190:.35|.25' + N, j=P(.94, 1.06) + 'highpass=f=420,lowpass=f=3000,acrusher=bits=8:mode=log:mix=.3' + N, s=P(1.12, .86) + 'highpass=f=200,aecho=.8:.7:130|290|430:.45|.35|.25' + N, u=P(.86, 1.0) + 'highpass=f=140,aecho=.8:.6:80|180:.3|.2,bass=g=3:f=120' + N, x=P(1.30, .84) + ROOM + N, a=P(1.18, .9) + ROOM + N, h=P(1.22, .9) + ROOM + N, g=P(.90, 1.10) + 'highpass=f=160,acompressor=threshold=-24dB:ratio=6,aecho=.85:.5:60|140:.28|.18' + N)
m = None
for k in ids or L:
    p = f'{out}/{k}.wav'
    if not os.path.exists(p):
        import torch, soundfile as sf
        from chatterbox.tts import ChatterboxTTS
        m = m or ChatterboxTTS.from_pretrained(device='cpu'); torch.manual_seed(int(os.environ.get('SEED', 4))); hot = L[k].endswith('!'); slow = k[0] in 'us'; w = m.generate(L[k], exaggeration=.8 if hot else .35 if slow else .5, cfg_weight=.3, temperature=.7); sf.write(p, w.squeeze().numpy(), m.sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-af', FX[k[0]], '-ar', '24000', '-ac', '1', '-b:a', '40k', f'{here}/snd/v-{k}.mp3'], check=True); print(k, flush=True)
