"""Paints the four skies with the sky painter made for Vallam Kali (scattering and ray-marched clouds).
  python skies.py out_dir [name ...]"""
import sys, os, importlib.util, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('vk', here + '/../../vallam-kali/tools/skies.py'); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K); S, A = K.S, K.A
P = dict(
 himadri=dict(sun=S(38, 12), turb=.9, sunC=A(1.7, 1.05, .62), ambT=A(.30, .42, .70), ambB=A(.60, .48, .50), B=3600., T=4900., cov=.46, sc=7600., ero=1.0, ext=.0030, far=90000., hazeC=A(1.10, .78, .58), haze=60000., skyMul=1.25, tint=A(1.10, .92, 1.0), over=0., night=0., seed=5000., exp=1.0),
 sea=dict(sun=S(-42, 46), turb=.5, sunC=A(1.75, 1.62, 1.4), ambT=A(.38, .56, .92), ambB=A(.60, .70, .82), B=2300., T=5600., cov=.44, sc=6800., ero=.92, ext=.0046, far=90000., hazeC=A(.78, .92, 1.02), haze=60000., skyMul=1.5, tint=A(1, 1, 1), over=0., night=0., seed=52000., exp=.80),
 rann=dict(sun=S(28, 6), turb=1.5, sunC=A(1.75, .74, .30), ambT=A(.34, .30, .52), ambB=A(.70, .34, .34), B=2600., T=3500., cov=.55, sc=6200., ero=1.0, ext=.0040, far=90000., hazeC=A(1.30, .56, .30), haze=46000., skyMul=1.25, tint=A(1.28, .78, .92), over=0., night=0., seed=77000., exp=.95),
 storm=dict(sun=S(-20, 27), turb=1., sunC=A(.34, .39, .52), ambT=A(.014, .030, .085), ambB=A(.050, .070, .130), B=500., T=7600., cov=.45, sc=17000., ero=.80, ext=.0040, far=60000., hazeC=A(.045, .075, .135), haze=36000., skyMul=1., tint=A(1, 1, 1), over=0., night=1., seed=14000., exp=1.35),
)
def go(n, out):
    p = dict(P[n]); e = p.pop('exp'); im = K.render(**p); x = K.tm(im * e * .62); x = np.where(x > .0031308, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - .055, 12.92 * x); x = x + (np.random.default_rng(1).random(x.shape) - .5) / 255
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/sky-{n}.webp', quality=88, method=6); print(n, flush=True)
if __name__ == '__main__':
    for n in (sys.argv[2:] or P): go(n, sys.argv[1])
