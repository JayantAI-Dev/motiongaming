"""The four skies over the fair. The painter (scattering, ray-marched clouds) is the one made for Vallam Kali.
  python skies.py out_dir [name ...]"""
import sys, os, importlib.util, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('vk', here + '/../../vallam-kali/tools/skies.py'); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K); S, A = K.S, K.A
P = dict(
 mela=dict(sun=S(38, 3.2), turb=1.2, sunC=A(1.9, .72, .34), ambT=A(.20, .20, .42), ambB=A(.62, .26, .30), B=1500., T=3000., cov=.50, sc=5000., ero=.95, ext=.0046, far=60000., hazeC=A(1.15, .46, .30), haze=30000., skyMul=.85, tint=A(1.15, .80, 1.12), over=0., night=0., seed=8000., exp=.80),
 barsaat=dict(sun=S(-30, 32), turb=1., sunC=A(.12, .15, .20), ambT=A(.030, .044, .075), ambB=A(.050, .055, .070), B=700., T=2700., cov=.66, sc=3400., ero=.85, ext=.0060, far=40000., hazeC=A(.085, .095, .115), haze=14000., skyMul=.10, tint=A(1, 1, 1), over=.85, night=0., seed=900., exp=1.0),
 shehar=dict(sun=S(-17, 26), turb=1., sunC=A(.20, .16, .26), ambT=A(.020, .020, .075), ambB=A(.23, .085, .14), B=1300., T=2500., cov=.52, sc=4200., ero=.95, ext=.0045, far=60000., hazeC=A(.42, .15, .20), haze=22000., skyMul=1., tint=A(1.2, .9, 1.1), over=0., night=1., seed=31000., exp=1.35),
 diwali=dict(sun=S(140, 40), turb=1., sunC=A(.30, .33, .46), ambT=A(.016, .026, .090), ambB=A(.10, .075, .12), B=1900., T=2700., cov=.38, sc=5200., ero=.95, ext=.0042, far=60000., hazeC=A(.32, .17, .09), haze=26000., skyMul=1., tint=A(1, 1, 1.1), over=0., night=1., seed=12000., exp=1.45),
)
for n in sys.argv[2:] or P:
    p = dict(P[n]); e = p.pop('exp'); im = K.render(**p).astype(float); x = K.tm(im * e * .62); x = np.where(x > .0031308, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - .055, 12.92 * x); x = x + (np.random.default_rng(1).random(x.shape) - .5) / 255
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).resize((2048, 1024), Image.LANCZOS).save(f'{sys.argv[1]}/sky-{n}.webp', quality=86, method=6); print(n, flush=True)
