# The island's plants, each leaf drawn on its own. 4 by 3 cells of 512: see the list at the end.
import os
from leafkit import *
from scipy.ndimage import distance_transform_edt
N=S*AA
def frond(base,rows,L,lw,arch=.0,sweep=.9,old=.0,sub=0,droop=.35,stalk=.06,wpow=.55):
  im,a=new();p=np.array([N*.5,N-2.]);T=N*.97;pts=[]
  for i in range(rows*3+1):t=i/(rows*3);pts.append(np.array([N*(.5+arch*t*t),N-2-T*t]))
  for i in range(rows*3):line(im,a,pts[i],pts[i+1],11*(1-i/rows/3)+2,11*(1-i/rows/3)+2,(.34,.33,.13))
  O=[(k,s) for k in range(rows) for s in(-1,1)];R.shuffle(O)
  for k,s in O:
    t=stalk+(1-stalk)*(k+R.uniform(0,.5))/rows;q=pts[min(len(pts)-1,int(t*rows*3))];ln=L*N*np.sin(np.pi*min(1,(.10+.86*t)))**wpow*R.uniform(.88,1.1);ang=-np.pi/2+s*(sweep*(1.25-.75*t)+R.normal(0,.05));col=green((.52,.42,.13) if R.random()<old else base,.10);z=R.random()
    if not sub:leaf(im,a,q[0],q[1],ang,ln,lw,1,*col,.55+.5*z,.22*s,droop*s*(.6+.8*R.random()))
    else:
      m=max(4,int(sub*ln/(L*N)));e=q+ln*np.array([np.cos(ang),np.sin(ang)]);line(im,a,q,e,3,1,(.28,.30,.10))
      for j in range(m):
        u=(j+.5)/m;c=q+(e-q)*u
        for r in(-1,1):leaf(im,a,c[0],c[1],ang+r*1.15,ln*.30*(1-u)**.6+3,.24,1,*col,.55+.5*z,.2*r,0)
  return im,a
def taro(base):
  im,a=new();line(im,a,(N*.5,N-2),(N*.5,N*.62),13,9,(.30,.40,.16));cy=.60*N
  yy,xx=np.mgrid[0:N,0:N];u=(cy+.10*N-yy)/(.66*N);v=(xx-N*.5)/N;w=.40*np.clip(np.sin(np.pi*np.clip(u,0,1)**.62),0,1)**.8*(1-.28*u);lobe=(u<.16)&(np.abs(v)<.035*(1-u/.16)*2.2);m=(u>0)&(u<1)&(np.abs(v)<w)&~lobe
  t=np.abs(v)/(w+1e-6);rib=np.exp(-(np.mod((u*1.15+t*.42)*8,1)-.5)**2*260)*(t<.95);mid=np.exp(-(v/.006)**2);sh=(.70+.32*u+.10*np.sin((u*1.15+t*.42)*8*6.283)*(1-t))*(1+.10*np.sign(v))*(1-.22*t**4);c=np.array(base)[None,None]*sh[...,None];c=c+(.25*rib+.5*mid)[...,None]*np.array([.30,.40,.18]);im[m]=c[m];a[m]=1
  for _ in range(9):
    x,y=N*R.uniform(.25,.75),N*R.uniform(.2,.6);r=N*R.uniform(.004,.014);h=(xx-x)**2+(yy-y)**2<r*r;h2=((xx-x)**2+(yy-y)**2<(r*1.7)**2)&(a>0);im[h2]=im[h2]*.6+np.array([.3,.24,.08])*.4;a[h]=0
  return im,a
G=(.17,.31,.09)
cells=[spray(G,130,.24,.30,0,twigs=9),spray((.22,.36,.09),120,.23,.28,0,twigs=8,old=.08),frond((.24,.38,.10),64,.44,.042,.03,.95,.05),spray((.13,.24,.09),520,.10,.09,1,twigs=9,spread=.55,rad=.44),
 spray((.13,.27,.08),300,.11,.33,0,twigs=11,rad=.42),pinnate((.15,.32,.08),17,.13,.13,20,center=(.5,.55)),frond((.17,.33,.08),34,.42,.05,-.02,1.0,.03,sub=17,stalk=.10,wpow=.7),flowers(*spray((.17,.30,.08),220,.12,.34,0,twigs=11),26,(.80,.13,.09),.045,6),
 tuft([(.20,.38,.09),(.26,.43,.12),(.31,.42,.13)],150,(.35,.85)),tuft([(.55,.48,.24),(.62,.54,.30),(.42,.42,.18)],150,(.4,.9),.009,.4,.2),tuft([(.27,.42,.13),(.33,.47,.16),(.42,.47,.20)],140,(.7,1.),.013,.2,.25,(.70,.60,.42)),taro((.13,.31,.10))]
W=np.zeros((3*S,4*S,4),np.float32)
for i,(im,a) in enumerate(cells):
  A=a.reshape(S,AA,S,AA).mean((1,3));C=(im*a[...,None]).reshape(S,AA,S,AA,3).sum((1,3))/np.maximum(a.reshape(S,AA,S,AA).sum((1,3)),1)[...,None];ix=distance_transform_edt(A<.3,return_distances=False,return_indices=True);C=C[ix[0],ix[1]];q,r=i//4,i%4;W[q*S:(q+1)*S,r*S:(r+1)*S]=np.dstack([np.clip(C,0,1)**.8,A])
im=(np.clip(W,0,1)*255).astype(np.uint8);Image.fromarray(im,'RGBA').save(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/img/plants.webp',quality=82,method=6,exact=True)
