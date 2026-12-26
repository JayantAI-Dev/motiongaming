# Records the commentary: python3 tools/say.py <folder with model.onnx, tokenizer.json, hm_psi.bin> [line ids]
# Files: huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX. Needs pip onnxruntime soundfile espeakng-loader phonemizer-fork, and ffmpeg.
import json, os, re, subprocess, sys
import espeakng_loader, numpy as np, onnxruntime as ort, soundfile as sf
from phonemizer.backend.espeak.wrapper import EspeakWrapper
from phonemizer import phonemize

EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src, ids = sys.argv[1], sys.argv[2:]
vocab = json.load(open(f'{src}/tokenizer.json'))['model']['vocab']
net = ort.InferenceSession(f'{src}/model.onnx', providers=['CPUExecutionProvider'])
style = np.fromfile(f'{src}/hm_psi.bin', dtype=np.float32).reshape(-1, 1, 256)
lines = dict(re.findall(r"(\w+): \['([^']+)'", open(f'{here}/js/commentary.js').read()))
os.makedirs(f'{here}/snd', exist_ok=True)


def sounds(text):
    out = []
    for p in re.findall(r'[^!,.]+[!,.]?', text):
        s = phonemize(p.strip(' !,.'), language='hi', backend='espeak', strip=True, with_stress=True)
        out.append(s.replace('r.', 'ɽ') + (p[-1] if p[-1] in '!,.' else ''))
    return ' '.join(out)


for k in ids or lines:
    t = [vocab[c] for c in sounds(lines[k]) if c in vocab]
    a = net.run(None, {'input_ids': [[0, *t, 0]], 'style': style[len(t)], 'speed': np.array([1.12], np.float32)})[0].squeeze()
    loud = np.where(np.abs(a) > .012)[0]
    a = a[max(0, loud[0] - 600):loud[-1] + 2400]
    sf.write('/tmp/say.wav', a, 24000)
    fx = 'highpass=f=110,acompressor=threshold=-18dB:ratio=3:attack=4:release=80,aecho=.9:.5:38:.10,loudnorm=I=-15:TP=-1.5'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/say.wav', '-af', fx, '-ar', '24000', '-ac', '1', '-b:a', '56k', f'{here}/snd/{k}.mp3'], check=True)
    print(k, round(len(a) / 24000, 2), 's')
