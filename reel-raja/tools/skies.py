"""Paints the four skies with the painters made for Lehar Rush (marched cumulus) and Vallam Kali (air, stars, moon).
Azimuth 0 is straight ahead of the angler.   python skies.py out_dir [name ...]"""
import sys, os, importlib.util
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('lr', here + '/../../lehar-rush/tools/skies.py'); L = importlib.util.module_from_spec(sp); sp.loader.exec_module(L); S, A, K = L.S, L.A, L.K
L.P = dict(
 lake=dict(air=dict(sun=S(26, 8), turb=1.0, sunC=A(1.8, .98, .52), ambT=A(.44, .46, .74), ambB=A(.82, .52, .50), hazeC=A(1.22, .70, .46), skyMul=1.3, tint=A(1.16, .88, 1.02)), cl=dict(sunC=A(2.9, 1.5, .80)), seed=5, n=6, tall=.8, exp=.92),
 gorge=dict(air=dict(sun=S(-52, 44), turb=.45, sunC=A(1.8, 1.66, 1.42), ambT=A(.38, .56, .92), ambB=A(.62, .72, .84), hazeC=A(.44, .72, .97), skyMul=1.4, tint=A(.86, 1, 1.08)), cl=dict(sunC=A(2.5, 2.35, 2.1)), seed=11, n=10, tall=1.2, exp=.80),
 sea=dict(air=dict(sun=S(34, 22), turb=.8, sunC=A(1.8, 1.32, .88), ambT=A(.38, .48, .76), ambB=A(.66, .60, .66), hazeC=A(.86, .76, .74), skyMul=1.3, tint=A(1.04, .96, 1.02)), cl=dict(sunC=A(2.7, 1.95, 1.35)), seed=17, n=13, tall=1.45, exp=.86))
N = dict(night=dict(sun=S(-13, 25), turb=1., sunC=A(.32, .36, .46), ambT=A(.016, .034, .095), ambB=A(.060, .085, .150), B=1600., T=2700., cov=.42, sc=4600., ero=.95, ext=.0045, far=60000., hazeC=A(.10, .14, .20), haze=26000., skyMul=1., tint=A(1, 1, 1), over=0., night=1., seed=47000., exp=1.45))
K.P = N; os.makedirs('/tmp/w', exist_ok=True)
if __name__ == '__main__':
    for n in (sys.argv[2:] or [*L.P, *N]): (K if n in N else L).go(n, sys.argv[1])
