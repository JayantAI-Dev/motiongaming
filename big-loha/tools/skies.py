"""Paints the four skies. Dawn and day: scattering plus ray-marched cumulus (painter from Lehar Rush).
Storm and night: the layered cloud painter from Vallam Kali.
  python skies.py out_dir [name ...]"""
import sys, os, importlib.util, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('lr', here + '/../../lehar-rush/tools/skies.py'); L = importlib.util.module_from_spec(sp); sp.loader.exec_module(L); K, S, A = L.K, L.S, L.A
L.P.update(
 dawn=dict(air=dict(sun=S(24, 9), turb=1.0, sunC=A(1.9, 1.06, .56), ambT=A(.40, .44, .72), ambB=A(.86, .56, .56), hazeC=A(1.22, .72, .50), skyMul=1.3, tint=A(1.18, .88, 1.04)), cl=dict(sunC=A(3.0, 1.6, .85)), seed=31, n=10, tall=1.2, exp=.90),
 day=dict(air=dict(sun=S(128, 42), turb=.5, sunC=A(1.8, 1.66, 1.42), ambT=A(.38, .56, .92), ambB=A(.62, .72, .84), hazeC=A(.44, .72, .96), skyMul=1.45, tint=A(.88, 1, 1.07)), cl=dict(sunC=A(2.6, 2.42, 2.15)), seed=44, n=14, tall=1.5, exp=.80))
LAYER = dict(
 storm=dict(sun=S(-32, 24), turb=1., sunC=A(1.15, .98, .80), ambT=A(.13, .17, .22), ambB=A(.10, .14, .17), B=700., T=2900., cov=.68, sc=3300., ero=.95, ext=.0075, far=42000., hazeC=A(.46, .50, .46), haze=17000., skyMul=.6, tint=A(1, 1, 1), over=.85, night=0., seed=4100., exp=.86),
 night=dict(sun=S(20, 21), turb=1., sunC=A(.42, .50, .66), ambT=A(.012, .030, .078), ambB=A(.050, .085, .15), B=1500., T=2900., cov=.47, sc=4300., ero=.98, ext=.0050, far=60000., hazeC=A(.085, .155, .22), haze=30000., skyMul=1., tint=A(1, 1, 1), over=0., night=1., seed=61000., exp=1.5))
def layer(n, out):
    p = dict(LAYER[n]); e = p.pop('exp'); x = K.tm(K.render(**p) * e * .62); x = np.where(x > .0031308, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - .055, 12.92 * x); x = x + (np.random.default_rng(1).random(x.shape) - .5) / 255
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/sky-{n}.webp', quality=88, method=6); print(n, flush=True)
if __name__ == '__main__':
    for n in sys.argv[2:] or ['dawn', 'day', 'storm', 'night']: layer(n, sys.argv[1]) if n in LAYER else L.go(n, sys.argv[1])
