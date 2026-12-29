# The jeep in parts (body, glass, wheel, lever, tyre), mirrored so that the steering wheel is on the right, as in India.
# usage: python3 jeep.py <work folder>
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np;from PIL import Image,ImageEnhance
from kit import normals
import build
W=sys.argv[1]+'/';OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
d=np.load(W+'w/8dd9a0b3.npz',allow_pickle=True);v=np.c_[-d['v'][:,0],d['v'][:,2]+.06,-d['v'][:,1]];f=d['f'][:,::-1];uv=np.c_[d['uv'][:,0],1-d['uv'][:,1]];on=list(d['on'])
L=[];info=[]
def part(n,keep,c=None):
  q=f[np.isin(d['o'],[i for i,x in enumerate(on) if keep(x)])];u,i=np.unique(q,return_inverse=True);p=v[u];c=np.array(c if c is not None else [0,0,0.]);L.append(dict(v=p-c,f=i.reshape(-1,3),uv=uv[u],n=normals(p,i.reshape(-1,3))));info.append(dict(name=n,at=c.round(4).tolist()))
part('body',lambda x:x.startswith(('body','axle','susp')))
part('glass',lambda x:x.startswith('glass'))
q=v[np.unique(f[d['o']==on.index('steeringwheel_jeep_0')])];rim=q[q[:,1]>1.18] # the rim lies in a tilted plane: find its middle and its axis
c=(rim.min(0)+rim.max(0))/2;_,_,vt=np.linalg.svd(rim-rim.mean(0));ax=vt[2]*np.sign(vt[2][1]);print('wheel',c,ax)
part('wheel',lambda x:x.startswith('steer'),c);info[-1]['axis']=ax.round(4).tolist()
part('lever',lambda x:x.startswith('poke'),[0,.86,.18])
part('tyre',lambda x:x.startswith('tireFrontRight'),[.805,.415,1.345])
build.OUT=OUT+'models/';build.pack('jeep',L,['c1'],np.zeros((1,3)),dict(parts=info))
for k,n in(('2','jeep'),('6','tyre')):
  im=Image.open(W+f'w/8dd9a0b3_Image_{k}.png').convert('RGB')
  if n=='jeep':
    a=np.asarray(im,float)/255;l=a.mean(2,keepdims=True);a=np.clip((a*.55+l*.45*np.array([1.05,1.12,.86]))*1.75,0,1);im=Image.fromarray((a*255).astype(np.uint8))
  im.resize((2048,2048) if n=='jeep' else (1024,1024),3).save(OUT+f'img/{n}.webp',quality=86,method=6)
for k,n in(('5','jeep-n'),('8','tyre-n')):Image.open(W+f'w/8dd9a0b3_Image_{k}.png').convert('RGB').save(OUT+f'img/{n}.webp',quality=84,method=6)
