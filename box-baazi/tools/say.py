# Records the commentary: python3 tools/say.py <hi|en> <voice sample.wav> [line ids]
# Needs pip chatterbox-tts, node and ffmpeg. The model (ResembleAI/chatterbox, about 3 GB) downloads itself.
# About ten seconds a line on a laptop. Listen to the result: a line that comes out badly is worth another SEED.
import json, os, subprocess, sys
import soundfile as sf, torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS

lang, voice, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
js = f"import {{ LINES, LESSONS }} from '{here}/js/commentary.js'; console.log(JSON.stringify([LINES, LESSONS]))"
events, lessons = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, check=True).stdout)
lines = {f'{e}{i + 1}': pair[lang == 'en'] for e, l in events.items() for i, pair in enumerate(l)}
lines.update({f't_{k}': l['say'][lang == 'en'] for k, l in lessons.items()})   # the camera school
out = f'{here}/snd/{lang}'
os.makedirs(out, exist_ok=True)
model = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
# high exaggeration and low cfg_weight: an excited voice that takes its own pace
TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse'
FX = f'{TRIM},{TRIM},highpass=f=110,acompressor=threshold=-18dB:ratio=3:attack=4:release=80,aecho=.9:.5:38:.10,loudnorm=I=-15:TP=-1.5'
for k in ids or lines:
    torch.manual_seed(int(os.environ.get('SEED', 1)))
    wav = model.generate(lines[k], language_id=lang, audio_prompt_path=voice, exaggeration=.85, cfg_weight=.35, temperature=.8)
    sf.write('/tmp/say.wav', wav.squeeze().numpy(), model.sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/say.wav', '-af', FX, '-ar', '24000', '-ac', '1', '-b:a', '56k', f'{out}/{k}.mp3'], check=True)
    print(k, flush=True)
