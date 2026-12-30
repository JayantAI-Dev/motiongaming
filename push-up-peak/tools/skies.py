"""The four skies, painted with the sky painter made for Vallam Kali (../../vallam-kali/tools/skies.py).
  python skies.py out_dir [name ...]"""
import sys, os, importlib.util
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs('/tmp/w', exist_ok=True)
sp = importlib.util.spec_from_file_location('sk', here + '/../../vallam-kali/tools/skies.py'); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K); S, A = K.S, K.A
K.P = dict(
 gorge=dict(sun=S(-128, 13), turb=.9, sunC=A(1.7, 1.05, .65), ambT=A(.36, .46, .70), ambB=A(.62, .50, .50), B=2200., T=3600., cov=.44, sc=6200., ero=.95, ext=.0045, far=70000., hazeC=A(1.05, .78, .58), haze=36000., skyMul=1.35, tint=A(1.10, .92, 1.0), over=0., night=0., seed=5200., exp=.95),
 towers=dict(sun=S(-118, 27), turb=.55, sunC=A(1.8, 1.5, 1.15), ambT=A(.38, .54, .88), ambB=A(.62, .64, .70), B=2600., T=5200., cov=.47, sc=5400., ero=.92, ext=.0052, far=70000., hazeC=A(.86, .88, .88), haze=42000., skyMul=1.5, tint=A(1, 1, 1), over=0., night=0., seed=41000., exp=.8),
 ice=dict(sun=S(-105, 34), turb=1., sunC=A(1.05, 1.1, 1.2), ambT=A(.26, .33, .46), ambB=A(.26, .33, .42), B=1500., T=3900., cov=.60, sc=4600., ero=.88, ext=.0060, far=50000., hazeC=A(.60, .72, .84), haze=22000., skyMul=.9, tint=A(.95, 1, 1.05), over=.45, night=0., seed=900., exp=.85),
 bell=dict(sun=S(-92, 5), turb=1.0, sunC=A(1.7, .72, .42), ambT=A(.20, .24, .50), ambB=A(.62, .34, .42), B=2600., T=3900., cov=.42, sc=6500., ero=.95, ext=.0045, far=70000., hazeC=A(1.10, .55, .42), haze=38000., skyMul=1.0, tint=A(1.12, .80, 1.08), over=0., night=0., seed=61000., exp=1.0),
)
if __name__ == '__main__':
    for n in (sys.argv[2:] or K.P): K.go(n, sys.argv[1])
