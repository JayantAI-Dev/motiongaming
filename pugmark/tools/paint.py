# colours painted from the resting shape: stripes, rosettes, spots
import numpy as np
from kit import noise,fbm,sm,mix
def srgb(*c):return np.array(c,float)/255
def poly(p,pts):
  d=np.full(len(p),9.)
  for a,b in zip(pts[:-1],pts[1:]):
    a=np.array(a,float);b=np.array(b,float);t=np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1);d=np.minimum(d,np.linalg.norm(p-(a+t[:,None]*(b-a)),axis=1))
  return d
def blob(P,c,r):return np.linalg.norm((P-np.array(c))/np.array(r),axis=1)
def cells(P,s,jit=.9):
  # distance to nearest and second random point
  q=P/s;b=np.floor(q);d1=np.full(len(P),9.);d2=d1.copy();h=np.zeros(len(P))
  for i in range(-1,2):
    for j in range(-1,2):
      for k in range(-1,2):
        c=b+[i,j,k];r=[(np.sin(c@np.array(m))*43758.5453)%1 for m in((127.1,311.7,74.7),(269.5,183.3,246.1),(113.5,271.9,124.6))]
        d=np.linalg.norm(c+.5+(np.stack(r,1)-.5)*jit-q,axis=1);n=d<d1;d2=np.where(n,d1,np.minimum(d2,d));h=np.where(n,r[0],h);d1=np.where(n,d,d1)
  return d1,d2,h
def tiger(P,N,R,og,wet):
  x,y,z=P.T;ax=abs(x);g=lambda *k:sum(R[i] for i in k)
  head=g('head','jaw','earL','earR','n3');ear=g('earL','earR');tail=g(*[f't{i}' for i in range(1,9)]);lf=g('uaL','faL','h1L','h2L','uaR','faR','h1R','h2R');lh=g('tiL','mtL','ftL','tiR','mtR','ftR');body=np.clip(1-head-tail-lf-lh,0,1)
  n1=fbm(P,3,3);n2=fbm(P+9,9,3);n3=noise(P*60)
  o=mix(np.tile(srgb(202,138,78),(len(P),1)),srgb(172,102,48),sm(.75,1.05,y+.06*n1)*(1-head));o=mix(o,srgb(220,166,108),sm(.75,.55,y)*.6)
  # white underneath, inside the legs, on the cheeks
  under=sm(-.25,-.75,N[:,1]+.25*n2)*body*sm(.95,.75,y);inner=sm(.35,.8,-np.sign(x)*N[:,0]+.2*n2)*np.clip(lf+lh+g('feL','feR','clL','clR'),0,1)*sm(.85,.7,y)
  chest=sm(.45,.9,N[:,2]+.2*n2)*body*sm(.95,.8,y);w=np.clip(np.maximum.reduce([under,inner,chest]),0,1)
  hw=np.zeros(len(P))
  for c,r in [((.060,1.136,1.062),(.027,.017,.04)),((.105,1.0,.985),(.06,.07,.075)),((.0,.9,1.0),(.12,.07,.2)),((.045,1.0,1.17),(.032,.035,.05)),((.07,1.078,1.062),(.024,.011,.03))]:
    hw=np.maximum(hw,sm(1.15,.7,blob(np.c_[ax,y,z],c,r)+.18*n2))
  w=np.maximum(w,hw*sm(.4,.8,head));o=mix(o,srgb(238,230,214),np.clip(w,0,1))
  ey=blob(np.c_[ax,y,z],(.0622,1.1057,1.062),(1,1,1));o=mix(o,srgb(28,20,16),np.maximum(sm(.026,.019,ey),sm(.006,.003,poly(np.c_[ax,y],[(.052,1.1),(.036,1.082)]))*sm(1.02,1.05,z))*head)
  ins=sm(.1,.5,N[:,2])*ear*sm(1.17,1.19,y);o=mix(o,srgb(232,216,194),ins*.85)
  # stripes
  edge=lambda f,t,s=.16:sm(t-s,t+s,f)
  s=z+.05*n1+.018*n2+.10*(y-.8)+.03*np.sin(y*9+4*n1);ph=s/.083;f=np.sin(2*np.pi*ph)+.42*n2;br=noise(np.c_[z*11,y*4.2,x*4])
  double=np.sin(4*np.pi*ph+1.2)*sm(.0,.5,noise(np.c_[z*5,y*2.5,x*3+5]))
  t=.46+.5*sm(.15,.75,br)-.22*sm(.9,1.02,y)+.25*sm(.72,.55,y)
  b=np.maximum(edge(f,t),edge(double,.72)*.9)*body
  front=sm(.35,.5,z);b*=1-.75*front*sm(.97,.75,y)   # few on the shoulders
  s=y+.035*n1+.012*n2-.12*(z+.5)*np.sign(z);f=np.sin(2*np.pi*s/.072)+.5*n2
  a1=edge(f,.35+.35*sm(-.2,.6,noise(P*9)))*lh*sm(.1,.2,y);ins=sm(-.2,.5,-np.sign(x)*N[:,0]);a2=edge(f,.55+.3*noise(P*7+3))*lf*(.25+.75*ins)*sm(.14,.24,y)
  s=(-z)*.8+(1-y)*.75+.01*n2;a3=edge(np.sin(2*np.pi*s/.092)+.2*n2,.1)*tail;a3=np.maximum(a3,sm(-1.2,-1.24,z)*tail)
  q=np.hypot(ax*1.5,(y-1.045))+.25*(z-1.05)*0+.004*n2;fh=edge(np.sin(2*np.pi*q/.024)+.45*n2,.25)*sm(1.135,1.155,y)*sm(.1,.08,ax)*sm(1.12,1.07,z)*sm(.008,.014,ax)*(1-ear)
  r=np.sqrt(ax**2+(y-1.03)**2*1.2+(z-1.13)**2)+.006*n2;ck=edge(np.sin(2*np.pi*r/.043)+.35*n2,.42)*sm(.14,.165,r)*sm(.045,.075,ax)*sm(1.17,1.14,y)*(1-ear)
  nk=edge(np.sin(2*np.pi*(z+.35*y+.03*n1)/.07)+.45*n2,.45)*g('n1','n2','n3')*sm(.95,1.05,y)
  bolt=np.where(z>.98,sm(.0062,.0035,poly(np.c_[x,y],[(.014,1.212),(-.012,1.183),(.011,1.176),(-.007,1.14)])),0)*head
  st=np.maximum.reduce([b,a1,a2,a3,fh*head*(1-sm(.02,.012,ax)),ck*head,nk*(1-sm(.5,.9,n1)),bolt])*(1-.55*np.clip(w,0,1)*body)
  back=sm(.1,.5,-N[:,2])*ear;o=mix(o,srgb(24,18,15),back);o=mix(o,srgb(236,228,212),back*sm(1.0,.7,np.minimum(blob(P,(.115,1.215,.915),(.028,.03,.05)),blob(P,(-.115,1.215,.915),(.028,.03,.05)))))
  o=mix(o,srgb(23,17,14),np.clip(st,0,1));return o*(1+.09*n3[:,None]+.07*n2[:,None])
def leopard(P,N,R,og,wet):
  x,y,z=P.T;ax=abs(x);g=lambda *k:sum(R[i] for i in k);head=g('head','jaw','n3','earL','earR');ear=g('earL','earR');legs=g(*[a+s for s in 'LR' for a in('ua','fa','h1','h2','ti','mt','ft')]);tail=g(*[f't{i}' for i in range(1,9)])
  n1=fbm(P,3,3);n2=fbm(P+9,9,3);n3=noise(P*60);o=mix(np.tile(srgb(206,164,108),(len(P),1)),srgb(186,136,78),sm(.8,1.05,y))
  w=np.maximum(sm(-.3,-.8,N[:,1]+.25*n2)*sm(.95,.75,y),sm(.4,.85,-np.sign(x)*N[:,0]+.2*n2)*np.clip(legs,0,1)*.8);w=np.maximum(w,sm(1.1,.7,blob(np.c_[ax,y,z],(.05,.95,1.08),(.09,.07,.13)))*head);o=mix(o,srgb(236,226,204),w)
  W=P+.012*np.c_[n2,fbm(P+3,9,2),fbm(P+5,9,2)];d1,d2,h=cells(W,.078,.75);ring=sm(.24,.31,d1)*sm(.5,.43,d1)*sm(-.45,-.2,noise(P*26+h[:,None]*40));o=mix(o,srgb(160,96,40),sm(.34,.26,d1)*(1-legs)*(1-head)*.75)
  e1,_,_=cells(W,.047,.8);e2,_,_=cells(W,.026,.8);spot=sm(.42,.33,e1);sp2=sm(.42,.32,e2);k=np.clip(legs+tail*.9+w*.8,0,1)
  ey=blob(np.c_[ax,y,z],(.0622,1.1057,1.062),(1,1,1));o=mix(o,srgb(28,20,16),sm(.026,.019,ey)*head);o=mix(o,srgb(226,206,176),sm(.1,.5,N[:,2])*ear*sm(1.17,1.19,y)*.8)
  o=mix(o,srgb(24,18,14),np.clip(ring*(1-k)*(1-head)+spot*k*(1-head)+sp2*head*(1-ear)*sm(1.16,1.1,z),0,1));o=mix(o,srgb(26,20,16),sm(.1,.5,-N[:,2])*ear);return o*(1+.09*n3[:,None]+.06*n2[:,None])
def chital(P,N,R,sambar=False):
  x,y,z=P.T;ax=abs(x);g=lambda *k:sum(R[i] for i in k);n1=fbm(P,3,3);n2=fbm(P+9,10,3);n3=noise(P*70);legs=g(*[a+s for s in 'LR' for a in('fa','h1','h2','mt','ft')]);head=g('head','jaw','n3')
  if sambar:
    o=mix(np.tile(srgb(98,72,50),(len(P),1)),srgb(66,48,35),sm(.6,.95,y+.1*n1));o=mix(o,srgb(132,106,78),sm(-.4,-.9,N[:,1])*.8);o=mix(o,srgb(48,36,28),g('n1','n2','n3')*.5)
  else:
    o=mix(np.tile(srgb(172,122,80),(len(P),1)),srgb(140,92,58),sm(.65,.95,y+.08*n1));under=np.maximum(sm(-.25,-.7,N[:,1]+.2*n2)*sm(.75,.6,y),sm(.3,.8,-np.sign(x)*N[:,0])*sm(.62,.5,y)*.9);o=mix(o,srgb(240,232,216),np.maximum(under,sm(.9,.7,blob(P,(0,1.1,.56),(.05,.09,.05)))*(N[:,2]>-.1)))
    sp=0
    # rows of spots along the flank
    u=(z+.012*n2)/.056;v=(y-.045*np.cos((z+.1)*2.2)+.01*n1)/.052;row=np.floor(v);uu=u+.5*(row%2)+.3*np.sin(row*7.7);cu=np.floor(uu);j=lambda a,b:((np.sin(cu*a+row*b)*43758.5)%1-.5)*.38
    d=np.hypot((uu-cu-.5-j(12.9,78.2)),(v-row-.5-j(39.3,11.1)));sp=sm(.27,.19,d+.05*n3)*sm(.5,.56,y)*sm(1.1,.98,y)*sm(.42,.33,z)*(1-legs)*sm(.02,.05,ax)*(N[:,1]<.93)
    o=mix(o,srgb(246,238,222),np.clip(sp,0,1)*(1-under));o=mix(o,srgb(70,42,26),sm(.022,.01,ax)*sm(.5,.9,N[:,1])*(1-head)*.8)
  o=mix(o,srgb(34,26,22),np.maximum(sm(.715,.735,z),sm(.035,.02,y)));o=mix(o,srgb(66,46,34),sm(.66,.72,z)*.8);e=g('earL','earR');o=mix(o,srgb(226,206,184),e*sm(.2,.6,N[:,2])*.8);return o*(1+.08*n3[:,None]+.06*n2[:,None])
