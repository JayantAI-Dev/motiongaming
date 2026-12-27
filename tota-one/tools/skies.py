"""Paints the four skies of Tota One with the ray-marched clouds of Lehar Rush (three days) and the night sky of Vallam Kali.
  python skies.py out_dir [name ...]"""
import sys, os, importlib.util, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('lr', here + '/../../lehar-rush/tools/skies.py'); L = importlib.util.module_from_spec(sp); sp.loader.exec_module(L); K, S, A = L.K, L.S, L.A
L.P = dict(
 neelam=dict(air=dict(sun=S(-48, 32), turb=.5, sunC=A(1.8, 1.60, 1.32), ambT=A(.36, .52, .86), ambB=A(.60, .68, .78), hazeC=A(.58, .74, .92), skyMul=1.35, tint=A(.92, 1, 1.04)), cl=dict(sunC=A(2.5, 2.25, 1.95)), seed=31, n=9, tall=1.05, exp=.80),
 hathi=dict(air=dict(sun=S(62, 24), turb=1.0, sunC=A(1.8, 1.36, .92), ambT=A(.40, .48, .66), ambB=A(.66, .60, .58), hazeC=A(.98, .80, .62), skyMul=1.3, tint=A(1.08, .97, .96)), cl=dict(sunC=A(2.6, 1.95, 1.35)), seed=44, n=8, tall=.9, exp=.82),
 lal=dict(air=dict(sun=S(-70, 13), turb=1.1, sunC=A(1.9, 1.0, .52), ambT=A(.44, .40, .62), ambB=A(.78, .46, .42), hazeC=A(1.2, .62, .38), skyMul=1.3, tint=A(1.2, .85, 1.0)), cl=dict(sunC=A(3.1, 1.5, .72)), seed=57, n=10, tall=1.2, exp=.9))
if __name__ == '__main__':
    for n in (sys.argv[2:] or [*L.P, 'kaali']):
        if n == 'kaali': K.P['kaali'] = dict(sun=S(30, 42), turb=1., sunC=A(.34, .36, .44), ambT=A(.020, .034, .090), ambB=A(.075, .080, .140), B=1600., T=2700., cov=.40, sc=4600., ero=.95, ext=.0045, far=60000., hazeC=A(.17, .13, .16), haze=26000., skyMul=1., tint=A(1, 1, 1), over=0., night=1., seed=7100., exp=1.35); os.makedirs('/tmp/w', exist_ok=True); K.go('kaali', sys.argv[1])
        else: L.go(n, sys.argv[1])
