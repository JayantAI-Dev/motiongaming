"""The five skies of Takkar, painted with the cloud marchers from Lehar Rush (heaped clouds) and Vallam Kali (cloud decks, night).
  python skies.py out_dir [name ...]        the sun stands where tools/land.py put it"""
import sys, os, importlib.util
here = os.path.dirname(os.path.abspath(__file__)); q = importlib.util.spec_from_file_location('ls', here + '/../../lehar-rush/tools/skies.py'); L = importlib.util.module_from_spec(q); q.loader.exec_module(L); K, S, A = L.K, L.S, L.A
os.makedirs('/tmp/w', exist_ok=True)
L.P.clear(); L.P.update(
 konkan=dict(air=dict(sun=S(-58, 30), turb=.5, sunC=A(1.8, 1.6, 1.32), ambT=A(.32, .54, .92), ambB=A(.58, .72, .84), hazeC=A(.56, .78, .94), skyMul=1.4, tint=A(.88, 1, 1.06)), cl=dict(sunC=A(2.5, 2.25, 1.9)), seed=23, n=10, tall=1.1, exp=.84),
 thar=dict(air=dict(sun=S(118, 11), turb=1.3, sunC=A(2.0, .98, .46), ambT=A(.42, .36, .62), ambB=A(.92, .50, .42), hazeC=A(1.30, .70, .40), skyMul=1.25, tint=A(1.18, .88, .98)), cl=dict(sunC=A(3.2, 1.5, .75)), seed=31, n=6, tall=.6, exp=.92),
 ladakh=dict(air=dict(sun=S(-34, 21), turb=.25, sunC=A(1.8, 1.62, 1.42), ambT=A(.24, .44, .92), ambB=A(.56, .66, .84), hazeC=A(.52, .72, .98), skyMul=1.25, tint=A(.76, .94, 1.14)), cl=dict(sunC=A(2.5, 2.2, 2.0)), seed=44, n=5, tall=.6, exp=.80))
K.P.clear(); K.P.update(
 ghats=dict(sun=S(40, 48), turb=1., sunC=A(1.15, 1.14, 1.05), ambT=A(.20, .25, .31), ambB=A(.22, .27, .30), B=800., T=2900., cov=.66, sc=3000., ero=.92, ext=.0062, far=42000., hazeC=A(.60, .70, .73), haze=14000., skyMul=.75, tint=A(1, 1, 1), over=.7, night=0., seed=5200., exp=.84),
 night=dict(sun=S(118, 24), turb=1., sunC=A(.30, .33, .42), ambT=A(.014, .026, .080), ambB=A(.085, .080, .150), B=1900., T=2600., cov=.33, sc=5200., ero=.95, ext=.0042, far=60000., hazeC=A(.12, .11, .19), haze=26000., skyMul=1., tint=A(1, 1, 1), over=0., night=1., seed=15500., exp=1.35))
for n in sys.argv[2:] or [*L.P, *K.P]: (L.go if n in L.P else K.go)(n, sys.argv[1])
