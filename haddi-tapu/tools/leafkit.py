# Leaf sprays, grass and ferns for the plant cards, each leaf drawn on its own. 4x3 cells of 512.
import numpy as np
from numba import njit
from PIL import Image
S=512;AA=2;R=np.random.default_rng(5)
@njit(cache=True)
def leaf(img,a,cx,cy,ang,L,wd,shape,cr,cg,cb,shade,fold,curve):
  n=img.shape[0];c,s=np.cos(ang),np.sin(ang);r=L*1.05
  for y in range(max(0,int(cy-r)),min(n,int(cy+r)+1)):
    for x in range(max(0,int(cx-r)),min(n,int(cx+r)+1)):
      dx=x-cx;dy=y-cy;u=(dx*c+dy*s)/L;v=(-dx*s+dy*c)/L
      if u<0 or u>1:continue
      v-=curve*u*(1-u)
      if shape==0:w=wd*np.sin(np.pi*u**.8)**.75*(1-.25*u)      # ovate
      elif shape==1:w=wd*np.sin(np.pi*u**.55)**.9*(1-.5*u)   # lance
      elif shape==2:w=wd*(1-u)**.8                           # blade
      else:w=wd*np.sin(np.pi*min(1.,u*1.02))**.5             # round
      if abs(v)>w:continue
      t=v/(w+1e-6);k=1.+(fold if t>0 else -fold)*.5
      if shape!=2:
        k*=1+.045*np.cos((u*11+abs(t)*1.7)*6.283)*(abs(t)<.92)
        if abs(v)<.012+.012*(1-u):k*=1.35
      k*=1-.22*abs(t)**3
      k*=shade*(.82+.3*u)
      img[y,x,0]=cr*k;img[y,x,1]=cg*k;img[y,x,2]=cb*k;a[y,x]=1.
def new():return np.zeros((S*AA,S*AA,3)),np.zeros((S*AA,S*AA))
def line(img,a,p,q,w0,w1,col):
  p=np.array(p,float);q=np.array(q,float);n=int(np.hypot(*(q-p)))+1
  for i in range(n):
    t=i/n;c=p+(q-p)*t;w=max(1.,w0+(w1-w0)*t);x0,x1=int(c[0]-w/2),int(c[0]+w/2)+1;y0,y1=int(c[1]-w/2),int(c[1]+w/2)+1
    if x1<=0 or y1<=0:continue
    img[max(0,y0):y1,max(0,x0):x1]=np.array(col)*(.8+.4*R.random());a[max(0,y0):y1,max(0,x0):x1]=1
def green(b,v=.16):h=R.normal(0,1,2);return [b[0]*(1+v*h[0]+.10*h[1]),b[1]*(1+v*h[0]),b[2]*(1+v*h[0]-.1*h[1])]
def spray(base,n,L,wd,shape,spread=1.,twigs=7,old=0,oldc=(.55,.36,.12),droop=0.,center=(.5,.5),rad=.40,cl=1):
  im,a=new();N=S*AA;c=np.array(center)*N;tips=[]
  for i in range(twigs):
    g=i/twigs*2*np.pi+R.normal(0,.12);r=rad*N*R.uniform(.8,1.0);e=c+np.array([np.cos(g),np.sin(g)])*r;line(im,a,c,e,7,2,(.20,.15,.09));tips.append((c,e))
  LV=[]
  for k in range(n):
    p,e=tips[k%len(tips)];t=R.uniform(.02,1)**.8;pos=p+(e-p)*t+R.normal(0,.03*N,2);d=np.arctan2(*(e-p)[::-1])+R.normal(0,.75*spread);d=d+droop*np.sin(np.pi/2-d)*.6;LV.append((R.random(),pos,d))
  LV.sort(key=lambda q:q[0])
  for z,pos,d in LV:
    col=green(oldc if R.random()<old else base);leaf(im,a,pos[0],pos[1],d,L*N*R.uniform(.7,1.1),wd*R.uniform(.75,1.1),shape,*col,.45+.65*z,R.uniform(.1,.5)*R.choice([-1,1]),R.normal(0,.25))
  return im,a
def pinnate(base,n,L,lw,rows,old=0,center=(.5,.5)):
  im,a=new();N=S*AA;c=np.array(center)*N
  for k in range(n):
    z=k/n;g=R.uniform(0,2*np.pi);r=R.uniform(0,.12)*N;p=c+r*np.array([np.cos(g),np.sin(g)]);g+=R.normal(0,.3);T=R.uniform(.34,.46)*N;cv=R.normal(0,.5);col=green((.5,.42,.12) if R.random()<old else base)
    q=p.copy()
    for i in range(rows):
      t=i/rows;dr=g+cv*t;nq=q+T/rows*np.array([np.cos(dr),np.sin(dr)]);line(im,a,q,nq,3,2,(.26,.25,.10));q=nq
      for s in(-1,1):leaf(im,a,q[0],q[1],dr+s*(1.15-.35*t),L*N*(np.sin(np.pi*(.12+.85*t))**.6)*R.uniform(.9,1.1),lw,1,*col,.45+.6*z,.25*s,.1)
  return im,a
def tuft(cols,n,h=(.5,.95),wd=.012,lean=.35,heads=0,headc=(.62,.52,.33),width=.42):
  im,a=new();N=S*AA
  for k in range(n):
    z=k/n;x=N*(.5+R.normal(0,width*.33));H=N*R.uniform(*h)*(1-.35*abs(x/N-.5)*2);ln=R.normal(0,lean)+(x/N-.5)*1.1;b=green(cols[R.integers(len(cols))]);m=26;p=np.array([x,N-1.]);dr=-np.pi/2+ln*.25;bend=ln*1.3+R.normal(0,.2)
    for i in range(m):
      t=i/m;dr2=dr+bend*t*t;q=p+H/m*np.array([np.cos(dr2),np.sin(dr2)]);w=max(1.3,wd*N*(1-t)**.6*(2.0 if heads==0 else 1.2));sh=(.35+.75*t)*(.6+.5*z);line(im,a,p,q,w,w,[c*sh for c in b]);p=q
    if heads and R.random()<heads:
      for j in range(26):
        g=dr2+R.normal(0,.35);q=p-np.array([np.cos(dr2),np.sin(dr2)])*R.uniform(0,.13)*N;leaf(im,a,q[0],q[1],g,.035*N,.16,1,*green(headc),.7+.5*z,.1,0)
  return im,a
def flowers(im,a,n,col,L=.05,k=5):
  N=S*AA;ys,xs=np.nonzero(a[::8,::8]);i=R.integers(len(ys),size=n)
  for j in i:
    x,y=xs[j]*8,ys[j]*8
    for q in range(k):leaf(im,a,x,y,q/k*6.283+R.random(),L*N,.33,0,*green(col,.1),R.uniform(.8,1.15),.2,.2)
  return im,a
