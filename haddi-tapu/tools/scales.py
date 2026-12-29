# pebbled dinosaur hide that repeats: red and green = slope, blue = how deep in the groove
import numpy as np,os
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
N=1024;r=np.random.default_rng(3);H=np.zeros((N,N));yy,xx=np.mgrid[0:N,0:N];P=np.c_[xx.ravel(),yy.ravel()]
def cells(n,j):
  g=int(n**.5);a=(np.stack(np.meshgrid(np.arange(g),np.arange(g)),-1).reshape(-1,2).astype(float));a[:,0]+=.5*(a[:,1]%2);a+=r.normal(0,j,a.shape);return (a%g)/g*N
def wor(p):
  q=np.concatenate([p+[i*N,j*N] for i in(-1,0,1) for j in(-1,0,1)]);d,i=cKDTree(q).query(P,k=2,workers=-1);return (d[:,1]-d[:,0]).reshape(N,N),i[:,0].reshape(N,N)%len(p)
a,ia=wor(cells(1100,.22));b,_=wor(cells(5200,.25));hb=r.random(4000)[ia]
big=np.clip(a/12,0,1)**.55;sm=np.clip(b/6,0,1)**.6;H=big*(.75+.5*hb)+.28*sm*big
def bl(x,s):return gaussian_filter(x,s,mode='wrap')
H=bl(H,1.1);wr=bl(r.normal(size=(N,N)),(3,26));wr/=np.abs(wr).max();H+=wr*.35
gx=(np.roll(H,-1,1)-np.roll(H,1,1))*2.6;gy=(np.roll(H,-1,0)-np.roll(H,1,0))*2.6;c=np.clip(H/H.max()*1.25,0,1)
o=np.stack([.5-gx*.5,.5-gy*.5,c],-1).clip(0,1);Image.fromarray((o*255).astype(np.uint8)).save(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/img/scales-n.webp',quality=92,method=6)
