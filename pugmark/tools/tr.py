import os
import sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;import rig
n=sys.argv[1];d=np.load(W+n+'.npz');v=MAP[n](d['v']);f=d['f'];fl,c=comps(v,f)
if n=='eleph':f=f[fl==np.argmax(c)]
if n=='bear':f=f[(d['m']==0)]
if n in('bear','deer','croc'):big=[np.argmax(c)];f=f[np.isin(comps(v,f)[0],[np.argmax(comps(v,f)[1])])]
u=np.unique(f);r=np.zeros(len(v),int);r[u]=np.arange(len(u));names,J,w=rig.byDistance(v[u],n) if n=='croc' else rig.auto(v[u],r[f],n);print(names,(w>.3).sum(0));np.savez(W+n+'_w.npz',v=v[u],w=w,names=np.array(names),J=J)
