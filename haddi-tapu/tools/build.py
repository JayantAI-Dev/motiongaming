# writes the packed shapes that js/geo.js reads
import json,os,numpy as np,rig
OUT=''
def pack(name,lods,names,J,extra=None,col=False):
  blob=b'';h=dict(bones=names,parents=[(names.index(p) if (p:=rig.parent(b,names)) else -1) for b in names],J=np.round(J,4).tolist(),lods=[],**(extra or {}))
  def put(a):
    nonlocal blob
    while len(blob)%4:blob+=b'\0'
    o=len(blob);blob+=a.tobytes();return o
  for L in lods:
    v=L['v'];lo=v.min(0);sc=np.ptp(v,0).max()/65535;q=np.round((v-lo)/sc).astype(np.uint16);e=dict(n=len(v),lo=lo.tolist(),sc=float(sc),p=put(np.c_[q,np.zeros(len(q),np.uint16)].astype(np.uint16)),nr=put(np.c_[np.round(L['n']*127),np.round(np.clip(L.get('fur',np.zeros(len(v))),0,.12)/.12*127)].astype(np.int8)))
    if 'uv' in L:e['uv']=put(np.round(np.clip(L['uv'],0,1)*65535).astype(np.uint16))
    if 'col' in L:e['c']=put(np.c_[np.round(np.clip(L['col'],0,1)*255),np.full(len(v),255)].astype(np.uint8))
    if 'w' in L:
      i=np.argsort(-L['w'],1)[:,:4];x=np.take_along_axis(L['w'],i,1);x/=x.sum(1,keepdims=True);y=np.round(x*255).astype(int);y[:,0]+=255-y.sum(1);e['j']=put(i.astype(np.uint8));e['w']=put(y.astype(np.uint8))
    e['i']=put(L['f'].astype(np.uint16 if len(v)<65536 else np.uint32).ravel());e['ni']=int(L['f'].size);e['big']=int(len(v)>=65536);h['lods'].append(e)
  s=json.dumps(h,separators=(',',':')).encode();s+=b' '*(-len(s)%4);open(OUT+name+'.bin','wb').write(np.uint32(len(s)).tobytes()+s+blob);print('PACK',name,[(l['n'],l['ni']//3) for l in h['lods']],os.path.getsize(OUT+name+'.bin')//1024,'KB')
