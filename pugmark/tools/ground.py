import os
# ground, bark and stone pictures, from CC0 scans plus painted dry leaves
import numpy as np,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import re
from leafkit import *
from scipy.ndimage import gaussian_filter as gf,distance_transform_edt
O=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/img/';ld=lambda n,m='basecolor',s=1024:np.asarray(Image.open(f'/tmp/ms/{n}.{m}.png').convert('RGB').resize((s,s),3),float)/255
def save(a,n,q=84,s=None):
  i=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8));i=i.resize((s,s),3) if s else i;i.save(O+n+'.webp',quality=q,method=6)
wrap=lambda x,s:gf(x,s,mode='wrap')
def grade(a,mean,con=1.,sat=1.):
  l=a.mean(2,keepdims=True);a=l+(a-l)*sat;return np.clip((a-a.mean((0,1)))*con+np.array(mean),0,1)
b=ld('ms_ground_067__grass_001');n=ld('ms_ground_067__grass_001','normal');gr=b[...,1]-b[...,0]>.0;gr=wrap(gr*1.,6)>.25
# take the green out: fill from a shifted copy
for sh in((310,120),(520,430),(150,700)):
  r=np.roll(b,sh,(0,1));rn=np.roll(n,sh,(0,1));g2=np.roll(gr,sh,(0,1));m=wrap((gr&~g2)*1.,4)[...,None];b=b*(1-m)+r*m;n=n*(1-m)+rn*m;gr=gr&g2
b=b-np.stack([wrap(b[...,i],90) for i in range(3)],2)*.8+b.mean((0,1))*.8;b=grade(b,(.30,.215,.135),.95,.8)
N=1024;P=3*N;im=np.tile(b,(3,3,1));a=np.zeros((P,P));H=np.zeros((P,P))
for k in range(430):
  z=k/430;x,y=R.uniform(0,N,2);col=green([(.50,.31,.15),(.42,.26,.14),(.58,.40,.21),(.36,.22,.13),(.47,.36,.2)][R.integers(5)],.16);L=R.uniform(50,96);an=R.uniform(0,6.28);w=R.uniform(.17,.27);f=R.uniform(.1,.5)*R.choice([-1,1]);cv=R.normal(0,.3)
  for ox in(0,1,2):
    for oy in(0,1,2):
      cx,cy=x+ox*N,y+oy*N
      if cx<N-110 or cx>2*N+110 or cy<N-110 or cy>2*N+110:continue
      # soft shadow under every leaf
      t=np.zeros((240,240));q=np.zeros((240,240,3));X,Y=int(cx)-120,int(cy)-120;leaf(q,t,120+cx%1,120+cy%1,an,L,w,0,1.,1.,1.,1.,f,cv);sl=(slice(Y,Y+240),slice(X,X+240));sh=gf(np.roll(t,(5,6),(0,1)),5);im[sl]*=1-.55*(sh*(1-t))[...,None];im[sl]=np.where(t[...,None]>0,np.array(col)*q*(.5+.5*z)*(.92+.16*b[:240,:240].mean(2,keepdims=True)/.2),im[sl]);H[sl]=np.where(t>0,.35+.55*z+.25*(q[...,0]-.8),H[sl]*(1-.3*sh))
c=slice(N,2*N);im=im[c,c];H=H[c,c];gy,gx=np.gradient(wrap(H,1.2));nn=np.dstack([n[...,0]*2-1-gx*9*(H>0)-gx*3,n[...,1]*2-1+gy*9*(H>0)+gy*3,n[...,2]*2-1]);nn/=np.linalg.norm(nn,axis=2,keepdims=True)
save(im,'g-litter',84);save(nn*.5+.5,'g-litter-n',80)
def hp(a,k=.85):return a-np.stack([wrap(a[...,i],80) for i in range(3)],2)*k+a.mean((0,1))*k
save(grade(hp(ld('th_red_laterite_soil_stones')),(.52,.40,.27),1.1,.55),'g-track',84);save(ld('th_red_laterite_soil_stones','normal'),'g-track-n',80)
save(grade(hp(ld('ms_ground_062_l__aerial_grass_rock')),(.27,.27,.125),.8,.55),'g-grass',84);save(ld('ms_ground_062_l__aerial_grass_rock','normal'),'g-grass-n',80,512)
save(grade(hp(ld('acg_bark_007'),.5),(.30,.255,.205),1.15,.45),'bark0',84,768);save(ld('acg_bark_007','normal'),'bark0-n',80,768)
save(grade(hp(ld('th_japanese_hackberry_bark'),.5),(.33,.29,.215),.95,.6),'bark1',84,768);save(ld('th_japanese_hackberry_bark','normal'),'bark1-n',80,768)
save(grade(ld('th_mossy_sandstone'),(.44,.345,.22),1.15,.8),'stone',84);save(ld('th_mossy_sandstone','normal'),'stone-n',80)
save(grade(hp(ld('th_rock_boulder_dry'),.4),(.40,.36,.31),1.,.7),'rock',84);save(ld('th_rock_boulder_dry','normal'),'rock-n',80)
