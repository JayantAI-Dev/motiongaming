"""The five skies of Badal Mail, painted with the cloud marchers from Lehar Rush (heaped clouds) and Vallam Kali (cloud decks, night).
  python skies.py out_dir [name ...]        the sun stands where tools/land.py put it"""
import sys, os, importlib.util, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); q = importlib.util.spec_from_file_location('ls', here + '/../../lehar-rush/tools/skies.py'); L = importlib.util.module_from_spec(q); q.loader.exec_module(L); K, S, A = L.K, L.S, L.A
os.makedirs('/tmp/w', exist_ok=True)
L.P.clear(); L.P.update(
 chai=dict(air=dict(sun=S(-52, 33), turb=.6, sunC=A(1.8, 1.58, 1.28), ambT=A(.38, .55, .90), ambB=A(.62, .70, .80), hazeC=A(.62, .78, .92), skyMul=1.4, tint=A(.94, 1, 1.04)), cl=dict(sunC=A(2.5, 2.2, 1.85)), seed=5, n=9, tall=1.0, exp=.84),
 deodar=dict(air=dict(sun=S(118, 15), turb=.9, sunC=A(1.9, 1.12, .62), ambT=A(.44, .46, .74), ambB=A(.80, .56, .52), hazeC=A(1.12, .70, .48), skyMul=1.3, tint=A(1.12, .90, 1.02)), cl=dict(sunC=A(3.0, 1.7, .95)), seed=12, n=11, tall=1.15, exp=.92),
 snow=dict(air=dict(sun=S(-30, 24), turb=.35, sunC=A(1.8, 1.66, 1.5), ambT=A(.34, .52, .92), ambB=A(.60, .70, .86), hazeC=A(.58, .76, .98), skyMul=1.35, tint=A(.86, .97, 1.1)), cl=dict(sunC=A(2.4, 2.2, 2.05)), seed=17, n=5, tall=.7, exp=.80))
K.P.clear(); K.P.update(
 ghats=dict(sun=S(40, 48), turb=1., sunC=A(1.15, 1.14, 1.05), ambT=A(.24, .29, .34), ambB=A(.22, .27, .30), B=900., T=2800., cov=.62, sc=3400., ero=.88, ext=.0058, far=42000., hazeC=A(.66, .76, .78), haze=15000., skyMul=.75, tint=A(1, 1, 1), over=.7, night=0., seed=1900., exp=.86),
 night=dict(sun=S(-30, 24), turb=1., sunC=A(.30, .33, .42), ambT=A(.016, .030, .088), ambB=A(.070, .085, .165), B=1700., T=2600., cov=.36, sc=4600., ero=.95, ext=.0045, far=60000., hazeC=A(.10, .13, .22), haze=26000., skyMul=1., tint=A(1, 1, 1), over=0., night=1., seed=8000., exp=1.35))
for n in sys.argv[2:] or [*L.P, *K.P]: (L.go if n in L.P else K.go)(n, sys.argv[1])
