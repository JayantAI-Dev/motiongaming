import numpy as np
from numba import njit,prange
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
W='/tmp/an/w/'
# axis maps to: x left(+)  y up  z forward
MAP={'lion':lambda v:np.c_[v[:,0],v[:,1]-8909.6,v[:,2]+3975]*.0108,
 'deer':lambda v:np.c_[-(v[:,1]+1.1),v[:,2]+1.9,-(v[:,0]+10)]*.0121,
 'eleph':lambda v:np.c_[v[:,0],v[:,2]+.02,-v[:,1]]*.47,
 'boar':lambda v:np.c_[v[:,0],v[:,2]+1.35,-v[:,1]-1.8]*.36,
 'croc':lambda v:np.c_[-v[:,1]*-1,v[:,2]+.68,v[:,0]]*.36,
 'bear':lambda v:np.c_[v[:,0],v[:,2]-2,-(v[:,1]-14.7)]*.78,
 'monkey':lambda v:np.c_[v[:,0],v[:,2]+.18,-(v[:,1]+.25)]*1.15}
def comps(v,f):
  _,inv=np.unique(np.round(v/np.ptp(v,0).max()*2e4),axis=0,return_inverse=True);g=inv.ravel()[f];k=g.max()+1
  c,l=connected_components(coo_matrix((np.ones(len(g)*2),(np.r_[g[:,0],g[:,1]],np.r_[g[:,1],g[:,2]])),(k,k)),directed=False)
  fl=l[g[:,0]];return fl,np.bincount(fl,minlength=c)
@njit(cache=True)
def _h(x,y,z):
  n=(x*374761393+y*668265263+z*1274126177)&0xffffffff;n=((n^(n>>13))*1274126177)&0xffffffff;return ((n^(n>>16))&0xffff)/32767.5-1
@njit(parallel=True,cache=True)
def noise(p):
  o=np.zeros(len(p))
  for i in prange(len(p)):
    a=np.floor(p[i]);f=p[i]-a;u=f*f*f*(f*(f*6-15)+10);X=int(a[0]);Y=int(a[1]);Z=int(a[2]);s=0.
    for dx in range(2):
      for dy in range(2):
        for dz in range(2):
          s+=_h(X+dx,Y+dy,Z+dz)*(u[0] if dx else 1-u[0])*(u[1] if dy else 1-u[1])*(u[2] if dz else 1-u[2])
    o[i]=s*1.5
  return o
def fbm(p,f,n=3):
  s=0;a=1;t=0
  for i in range(n):s=s+a*noise(p*f+i*17.3);t+=a;a*=.5;f*=2.03
  return s/t
@njit(cache=True)
def raster(uv,f,attr,W,H):
  o=np.zeros((H,W,attr.shape[1]),np.float32);cov=np.zeros((H,W),np.uint8)
  for t in range(len(f)):
    a,b,c=f[t];x0,y0=uv[a,0]*W-.5,uv[a,1]*H-.5;x1,y1=uv[b,0]*W-.5,uv[b,1]*H-.5;x2,y2=uv[c,0]*W-.5,uv[c,1]*H-.5
    d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
    if abs(d)<1e-9:continue
    for y in range(max(0,int(np.floor(min(y0,y1,y2)))),min(H,int(np.ceil(max(y0,y1,y2)))+1)):
      for x in range(max(0,int(np.floor(min(x0,x1,x2)))),min(W,int(np.ceil(max(x0,x1,x2)))+1)):
        w1=((x-x0)*(y2-y0)-(x2-x0)*(y-y0))/d;w2=((x1-x0)*(y-y0)-(x-x0)*(y1-y0))/d;w0=1-w1-w2
        if w0>-.02 and w1>-.02 and w2>-.02:
          o[y,x]=attr[a]*w0+attr[b]*w1+attr[c]*w2;cov[y,x]=1
  return o,cov
def sm(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t):return a*(1-t[...,None])+b*t[...,None]
def dilate(img,cov,n=8):
  from scipy.ndimage import distance_transform_edt
  i=distance_transform_edt(cov==0,return_distances=False,return_indices=True);return img[i[0],i[1]]
def normals(v,f):
  _,inv=np.unique(np.round(v*2e4),axis=0,return_inverse=True);inv=inv.ravel();n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);s=np.zeros((inv.max()+1,3))
  for k in range(3):np.add.at(s,inv[f[:,k]],n)
  s/=np.linalg.norm(s,axis=1,keepdims=True)+1e-12;return s[inv]
