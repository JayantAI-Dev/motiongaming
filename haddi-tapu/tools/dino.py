# Turns the downloaded dinosaur models into game files: puts joints in them, straightens the pose, works out which skin
# follows which bone, paints the hide in more detail, makes three levels of detail and packs it all.
# usage: python3 dino.py <work folder with ext.py's output> rex raptor ...
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from kit import *;import rig
from PIL import Image
from scipy.spatial import cKDTree
W=sys.argv[1]+'/';OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
M=lambda v:np.c_[-v[:,0],v[:,2],-v[:,1]] # a mirror image, so the faces are turned round after it
def tail(z0,z1,y0,y1,n=8,bend=0):return {f't{i+1}':(y0+(y1-y0)*(i/n)+bend*np.sin(np.pi*i/n),z0+(z1-z0)*i/n) for i in range(n)},(y1,z1)
# every joint as (height, forward) in the model's own units; L and R apart where the animal was modelled in mid-stride. x is found from the shape.
D={
'rex':dict(id='1c726637',sc=.378,lod=(42000,15000,4500),jaw=(-.2,9.,-.62,.78),teeth={1:'jaw',2:'head',3:'jaw'},eye={},ball=(1.0,10.3,.42),
  j=dict(c1=(1.1,-3.6),c2=(1.2,-1.6),c3=(1.0,.6),c4=(.7,2.9),n1=(.7,5.),n2=(.9,6.4),n3=(1.0,7.6),head=(1.0,8.7),jaw=(-.2,9.),**tail(-5.6,-19.7,1.3,2.7)[0],
    uaL=(-.6,4.3),faL=(-1.6,4.6),h1L=(-1.8,5.3),feL=(.3,-3.),tiL=(-3.4,-1.5),mtL=(-6.0,-5.),ftL=(-7.5,-4.3),uaR=(-.6,4.3),faR=(-1.6,4.6),h1R=(-1.8,5.3),feR=(.3,-2.4),tiR=(-2.2,1.),mtR=(-6.0,-1.2),ftR=(-7.5,-.6)),
  e=dict(head=(.6,13.2),jaw=(-2.6,11.6),t8=(2.7,-19.7),h1L=(-2.2,6.),h1R=(-2.2,6.),ftL=(-7.9,-1.8),ftR=(-7.9,2.2)),sym=1),
'raptor':dict(id='b227da6c',sc=1.3,lod=(24000,9000,2800),jaw=(1.3,.355,-.09,.36),teeth={2:'jaw',4:'jaw',5:'head'},eye={},drop=[0],throat=3,
  j=dict(c1=(.80,-.5),c2=(.84,-.34),c3=(.85,-.16),c4=(.86,.0),n1=(.92,.12),n2=(1.08,.17),n3=(1.24,.18),head=(1.37,.25),jaw=(1.3,.355),**tail(-.68,-2.53,.82,.80)[0],
    **{'ua*':(.74,.08),'fa*':(.55,-.05),'h1*':(.44,.12),'h2*':(.30,.13),'fe*':(.74,-.45),'ti*':(.36,-.26),'mt*':(.06,-.62),'ft*':(-.17,-.46)}),
  e=dict(head=(1.38,.74),jaw=(1.2,.7),t8=(.80,-2.53),**{'h2*':(.12,.08),'ft*':(-.22,-.22)})),
'trike':dict(id='87527079',sc=1.72,lod=(12560,6000,2200),jaw=(.86,1.2,-.36,.70),teeth={},eye={},
  j=dict(c1=(1.12,-.6),c2=(1.2,-.3),c3=(1.2,.0),c4=(1.12,.3),n1=(1.08,.55),n2=(1.06,.75),head=(1.05,1.0),jaw=(.86,1.2),t1=(1.0,-.95),t2=(.86,-1.25),t3=(.72,-1.6),t4=(.6,-1.95),t5=(.52,-2.2),
    **{'cl*':(1.0,.35),'ua*':(.92,.42),'fa*':(.58,.32),'h1*':(.22,.46),'h2*':(.08,.5),'fe*':(1.05,-.45),'ti*':(.66,-.24),'mt*':(.24,-.46),'ft*':(.08,-.42)}),
  e=dict(head=(.8,1.9),jaw=(.55,1.8),t5=(.45,-2.5),**{'h2*':(.03,.68),'ft*':(.03,-.22)})),
'para':dict(id='5b305091',sc=1.0,lod=(26000,9000,2800),jaw=(1.35,3.95,-.12,.5),teeth={},eye={},
  j=dict(c1=(.55,-.2),c2=(.6,.5),c3=(.6,1.2),c4=(.55,1.9),n1=(.55,2.55),n2=(.75,3.05),n3=(1.05,3.45),head=(1.4,3.65),jaw=(1.35,3.95),**tail(-.75,-4.68,.5,.35,6)[0],
    **{'ua*':(.0,2.25),'fa*':(-.5,2.05),'h1*':(-.98,2.5),'h2*':(-1.2,2.65),'fe*':(.35,.2),'ti*':(-.35,.95),'mt*':(-1.2,.1),'ft*':(-1.75,.3)}),
  e=dict(head=(1.3,4.6),jaw=(1.1,4.4),t6=(.35,-4.68),**{'h2*':(-1.45,2.75),'ft*':(-1.95,.85)})),
'galli':dict(id='4993970a',sc=.152,lod=(20000,7500,2400),jaw=(15.6,16.4,-1.3,.95),teeth={},eye={0:'keep',1:'keep'},
  j=dict(c1=(10.6,-1.5),c2=(11,1.),c3=(10.8,4.),c4=(10.2,7.),n1=(10.2,9.6),n2=(11.4,12.),n3=(13.6,13.6),head=(15.6,15.6),jaw=(15.6,16.4),**tail(-4.5,-19,10.6,10.4,6)[0],
    **{'ua*':(9.4,8.1),'fa*':(7.7,6.1),'h1*':(5.4,6.5),'fe*':(10.4,-.6),'ti*':(6.3,.3),'mt*':(3.2,-2.7),'ft*':(.8,-2.)}),
  e=dict(head=(15.,17.8),jaw=(14.,17.),t6=(10.4,-19),**{'h1*':(3.6,6.9),'ft*':(.2,-.6)})),
'carno':dict(id='548c9a05',sc=1.05,lod=(48000,17000,5000),jaw=(2.47,1.72,-.08,.5),teeth={3:'head',4:'head',5:'jaw',6:'jaw',7:'head'},eye={},drop=[8],throat=6,straight=1,
  j=dict(c1=(2.8,-1.2),c2=(2.85,-.75),c3=(2.8,-.2),c4=(2.68,.35),n1=(2.65,.85),n2=(2.7,1.2),n3=(2.76,1.5),head=(2.82,1.75),jaw=(2.47,1.72),t1=(2.8,-1.75),t2=(2.75,-2.3),t3=(2.7,-2.85),t4=(2.62,-3.4),t5=(2.55,-3.95),t6=(2.42,-4.5),t7=(2.2,-4.95),t8=(1.95,-5.15),
    uaL=(2.2,.1),faL=(2.0,.05),h1L=(2.1,.3),feL=(2.75,-.95),tiL=(2.0,-.02),mtL=(1.32,-.58),ftL=(.8,-.38),uaR=(2.2,.1),faR=(2.0,.05),h1R=(2.1,.3),feR=(2.7,-1.05),tiR=(1.62,-.75),mtR=(1.08,-1.62),ftR=(.45,-1.98)),
  e=dict(head=(2.85,2.5),jaw=(2.0,2.2),t8=(1.42,-5.15),h1L=(2.15,.45),h1R=(2.15,.45),ftL=(.72,.2),ftR=(.12,-1.55)),
  # the pose to end in: both legs under the body, neck and tail straight
  to=dict(fe=(2.75,-1.0),ti=(1.8,-.35),mt=(1.05,-1.05),ft=(.35,-.92),fte=(.2,-.35),t=[(2.8,-1.75),(2.78,-2.3),(2.75,-2.85),(2.71,-3.4),(2.66,-3.95),(2.6,-4.5),(2.55,-5.05),(2.5,-5.5)],te=(2.45,-5.95))),
'stego':dict(id='b2545ed6',sc=1.12,lod=(20000,8000,2600),jaw=(.85,2.95,-.25,.55),teeth={},eye={},
  j=dict(c1=(1.3,-.75),c2=(1.5,-.3),c3=(1.5,.25),c4=(1.2,.8),n1=(1.0,1.35),n2=(.95,1.85),n3=(.98,2.35),head=(1.0,2.75),jaw=(.85,2.95),**tail(-1.2,-3.7,1.2,1.25,6)[0],
    **{'cl*':(.95,.85),'ua*':(.8,.9),'fa*':(.4,.75),'h1*':(.02,.9),'h2*':(-.22,.95),'fe*':(1.1,-.5),'ti*':(.45,-.4),'mt*':(.05,-.65),'ft*':(-.22,-.6)}),
  e=dict(head=(.8,3.45),jaw=(.62,3.3),t6=(1.25,-3.7),**{'h2*':(-.32,1.15),'ft*':(-.32,-.35)})),
'bronto':dict(id='d6f0c594',sc=2.7,lod=(104000,36000,12000),only=[3,4,5],paint=1,jaw=(2.82,2.98,-.2,.5),teeth={},eye={},
  j=dict(c1=(1.0,-.15),c2=(1.15,.15),c3=(1.2,.5),c4=(1.2,.85),n1=(1.35,1.2),n2=(1.75,1.65),n3=(2.3,2.3),head=(2.9,2.9),jaw=(2.82,2.98),t1=(.8,-.6),t2=(.55,-1.1),t3=(.33,-1.6),t4=(.18,-2.15),t5=(.02,-2.7),t6=(-.12,-3.2),t7=(-.24,-3.65),
    clL=(1.05,.75),clR=(1.05,.75),uaL=(.95,.8),faL=(.42,.75),h1L=(.12,1.05),h2L=(-.02,1.12),feL=(.9,-.1),tiL=(.2,-.15),mtL=(-.12,-.38),ftL=(-.45,-.4),
    uaR=(.95,.95),faR=(.42,.9),h1R=(.12,1.1),h2R=(-.02,1.18),feR=(.9,-.05),tiR=(.25,.28),mtR=(-.12,.3),ftR=(-.45,.3)),
  e=dict(head=(2.8,3.35),jaw=(2.7,3.3),t7=(-.38,-4.3),h2L=(-.08,1.28),h2R=(-.08,1.3),ftL=(-.55,-.2),ftR=(-.55,.46)),
  to=dict(fe=(.92,-.08),ti=(.2,.02),mt=(-.15,-.1),ft=(-.47,-.06),fte=(-.55,.12),ua=(.95,.88),fa=(.25,.82),h1=(-.22,.92),h2=(-.45,.94),h2e=(-.55,1.08),t=[(.85,-.6),(.72,-1.1),(.62,-1.6),(.54,-2.15),(.48,-2.7),(.43,-3.2),(.4,-3.65)],te=(.38,-4.3))),
'ptera':dict(id='7d7683df',sc=6.6,lod=(12000,5000,1800),jaw=(.062,.088,-.036,.07),teeth={},eye={},wing=1,
  j=dict(c1=(.045,-.03),c2=(.05,-.005),c3=(.052,.015),n1=(.055,.035),n2=(.058,.055),head=(.068,.075),jaw=(.062,.088),**{'fe*':(.035,-.05),'ti*':(.03,-.1)}),e=dict(head=(.06,.17),jaw=(.02,.155),**{'ti*':(.028,-.17)})),
}
GAIN=dict(rex=1.65,carno=2.1,trike=1.6,para=1.35,raptor=1.35,stego=1.5,galli=1.3)
def iris(s6,col=(.80,.48,.08),slit=.16):
  r_=np.linspace(-1,1,s6);X,Y_=np.meshgrid(r_,r_);R_=np.hypot(X,Y_);A=np.arctan2(Y_,X);b=np.array(col)*(1-.6*sm(.3,.62,R_))[...,None]*(1+.22*np.sin(A*23)+.14*np.sin(A*37+1))[...,None]
  pu=sm(.03,.0,np.abs(X)-slit*np.sqrt(np.clip(1-(Y_/.5)**2,0,1)))*(np.abs(Y_)<.5);b=b*(1-pu[...,None])+.01*pu[...,None];rim=sm(.6,.68,R_)[...,None];return Image.fromarray(((b*(1-rim)+np.array([.045,.03,.025])*rim).clip(0,1)*255).astype(np.uint8))
def ball_uv(v,q,fwd=.42,up=.08,zoom=1.):
  U=np.zeros((len(v),2))
  for sd in(1,-1):
    qq=q&(np.sign(v[:,0])==sd)
    if not qq.any():continue
    c=(v[qq].min(0)+v[qq].max(0))/2;e=v[qq]-c;rr=np.linalg.norm(e,axis=1).max();dr=np.array([sd*.9,up,fwd]);dr/=np.linalg.norm(dr);rt=np.cross([0,1,0],dr);rt/=np.linalg.norm(rt);u_=np.cross(dr,rt);px=np.c_[e@rt,-(e@u_)]/(rr*zoom);bk=e@dr<0;px[bk]=px[bk]/np.maximum(np.linalg.norm(px[bk],axis=1),1e-6)[:,None];U[qq]=.5+px.clip(-.98,.98)*.5
  return U
def lrx(d):
  o={}
  for k,p in d.items():
    if k.endswith('*'):o[k[:-1]+'L']=p;o[k[:-1]+'R']=p
    else:o[k]=p
  return o
def main(n):
  K=D[n];d=np.load(W+f"w/{K['id']}.npz",allow_pickle=True);v=M(d['v']);f=d['f'][:,::-1];o=d['o'];uv=np.c_[d['uv'][:,0],1-d['uv'][:,1]] if 0 else d['uv'].copy()
  keep=np.ones(len(f),bool)
  if 'only' in K:keep=np.isin(o,K['only'])
  if K.get('drop'):keep&=~np.isin(o,K['drop'])
  f=f[keep];o=o[keep];mt=d['m'][keep]
  used,f=np.unique(f,return_inverse=True);f=f.reshape(-1,3);v=v[used];uv=uv[used];vo=np.zeros(len(v),int);vm=np.zeros(len(v),int)
  for k in range(3):vo[f[:,k]]=o;vm[f[:,k]]=mt
  body=np.bincount(o).argmax() if 'only' not in K else -1;B=(vo==body) if body>=0 else np.ones(len(v),bool)
  cx=(v[:,0].min()+v[:,0].max())/2 if n in('stego','bronto') else 0
  if n=='bronto':cx=np.mean(v[np.abs(v[:,2]-.2)<.2][:,0])
  v=v-[cx,0,0]
  # find x: the middle of the skin near each joint
  sz=np.ptp(v[:,2]);J={};E={};jj=lrx(K['j']);ee=lrx(K['e'])
  if K.get('wing'):
    for s,m in(('L',1),('R',-1)):
      for b,p in(('ua',(.055*m,.062,.02)),('fa',(.13*m,.092,.0)),('h1',(.25*m,.138,.02)),('h2',(.37*m,.15,-.03))):J[b+s]=np.array(p)
      E['h2'+s]=np.array([.485*m,.155,-.09])
  def x(b,p,r):
    s=b[-1] if b[:2] in('ua','fa','h1','h2','cl','fe','ti','mt','ft') else '';q=B&(np.hypot(v[:,1]-p[0],v[:,2]-p[1])<r)
    if s:
      q&=(v[:,0]>.012*sz) if s=='L' else (v[:,0]<-.012*sz)
      if b[:2] in('ua','cl','fe'):q&=np.abs(v[:,0])<.2*sz
    elif not K.get('straight'):return 0.
    if q.sum()<3:return x(b,p,r*1.5)
    a=v[q,0];return (a.min()+a.max())/2
  rad=.022*sz
  for b,p in jj.items():J[b]=np.array([x(b,p,rad),*p])
  for b,p in ee.items():E[b]=np.array([x(b,p,rad*.8),*p])
  # hips and shoulders sit a little inside the thigh
  for s in'LR':
    for a,c in(('fe','ti'),('ua','fa')):
      if a+s in J and not K.get('wing'):J[a+s][0]=J[c+s][0]*(.86 if a=='fe' else .9)
    if 'cl'+s in J:J['cl'+s][0]=J['ua'+s][0]*.6
  names=[b for b in rig.ORDER if b in J];sk=1/ (sz/2)
  # weights: heat from the bones on a thinned body, carried over to the full skin
  bi=np.unique(f[(o==body)] if body>=0 else f);mp=-np.ones(len(v),int);mp[bi]=np.arange(len(bi));bf=mp[f[o==body] if body>=0 else f];bv=v[bi]
  tv,tf,_=rig.decimate(bv*sk,bf,uv[bi],14000) if len(bf)>16000 else (bv*sk,bf,None)
  rig.J['x']=({b:tuple(J[b]*sk) for b in names},{b:tuple(p*sk) for b,p in E.items()})
  _,_,tw=rig.auto(tv,tf,'x')
  dist,ii=cKDTree(tv).query(v*sk,k=4);ww=1/(dist+1e-4)**2;w=(tw[ii]*ww[...,None]).sum(1);w/=w.sum(1,keepdims=True)
  I={b:i for i,b in enumerate(names)}
  # head and jaw: split along the line of the mouth
  hy,hz,dy,dz=K['jaw'];dl=np.hypot(dy,dz);dy/=dl;dz/=dl;L=abs(E['head'][2]-J['head'][2]);hj=w[:,I['head']]+w[:,I['jaw']];Y=v[:,1]-hy;Z=v[:,2]-hz
  # forward along the mouth, and below it
  if K.get('straight'):
    hd=E['head']-J['head'];hd[1]=0;hd/=np.linalg.norm(hd);Z=((v-np.array([J['jaw'][0],0,hz]))@hd)
  t=Y*dy+Z*dz;s=-(Y*dz-Z*dy);front=sm(-.02*L,.12*L,t)*sm(-.3*L,.05*L,Z);near=sm(1.7*L,1.35*L,np.linalg.norm(v-J['jaw'],axis=1));w[:,I['head']]*=near;w[:,I['jaw']]*=near;hj=hj*near;hj=np.maximum(hj,front*near);below=sm(-.025*L,.025*L,s);jw=below*sm(-.22*L,.10*L,t+.15*s)
  oth=np.delete(np.arange(len(names)),[I['head'],I['jaw']]);r=w[:,oth].sum(1);w[:,oth]*=((1-hj)/np.maximum(r,1e-6))[:,None];w[:,I['head']]=hj*(1-jw);w[:,I['jaw']]=hj*jw
  for a,b in K['teeth'].items():
    q=vo==a;w[q]=0;w[q,I[b]]=1
  for a in K['eye']:
    q=vo==a;w[q]=0;w[q,I['head']]=1
  if n=='raptor':
    for a in(1,3):q=vo==a;w[q]=0;w[q,I['head']]=1
    q=(vo==3)&(s>0);w[q]=0;w[q,I['jaw']]=1
  if n=='raptor' or n=='carno' or n=='rex': # small claws and horns: whole pieces follow one bone where they touch
    pass
  w/=w.sum(1,keepdims=True)
  # a leg only moves skin on its own side; then even out the joins
  X_=v[:,0]/sz
  if not K.get('straight') or 1:
    for i,b in enumerate(names):
      if b[:2] in('fe','ti','mt','ft') and not K.get('wing'):w[:,i]*=sm(-.004,.022,X_*(1 if b[-1]=='L' else -1)-(0 if n!='carno' else 0))
  if n in('raptor','rex','para','galli'):
    for i,b in enumerate(names):
      if b[:2] in('ua','fa','h1','h2'):q=v[:,0]*(1 if b[-1]=='L' else -1)/abs(J[b][0]);p_=E.get(b,J.get(dict(ua='fa',fa='h1',h1='h2').get(b[:2],'')+b[-1]));a_=J[b];ab=p_-a_;tt=((v-a_)@ab/(ab@ab)).clip(0,1);ds=np.linalg.norm(v-(a_+tt[:,None]*ab),axis=1)/sz;R0=dict(raptor=.030,rex=.026,para=.042,galli=.026)[n]*(1.5 if b[0]=='u' else 1);w[:,i]*=sm(R0*1.5,R0,ds)*sm(.3,.6,q)
      if b[:2] in('fe','ti'):q=v[:,0]*(1 if b[-1]=='L' else -1)/abs(J['ti'+b[-1]][0]);p_=J[dict(fe='ti',ti='mt')[b[:2]]+b[-1]];a_=J[b];ab=p_-a_;tt=((v-a_)@ab/(ab@ab)).clip(0,1);ds=np.linalg.norm(v-(a_+tt[:,None]*ab),axis=1)/sz;R0=dict(raptor=.052,rex=.060,para=.085,galli=.05)[n]*(1 if b[0]=='f' else .62);w[:,i]*=sm(R0*1.5,R0*.9,ds)*sm(.15,.7,q)
  w[w.sum(1)<1e-3,I['c1']]=1;w/=w.sum(1,keepdims=True)
  _,gi=np.unique(np.round(v/sz*2e4),axis=0,return_inverse=True);gi=gi.ravel();G=gi.max()+1
  from scipy.sparse import coo_matrix
  e=np.concatenate([gi[f[:,[0,1]]],gi[f[:,[1,2]]],gi[f[:,[2,0]]]]);A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(G,G)).tocsr();A.data[:]=1;dg=np.maximum(np.asarray(A.sum(1)).ravel(),1);wg=np.zeros((G,len(names)));wg[gi]=w;hold=(wg[:,I['head']]+wg[:,I['jaw']]>.5)
  for _ in range(14):q=wg*.4+.6*(A@wg)/dg[:,None];q[hold]=wg[hold];wg=q
  w=wg[gi]
  if 'throat' in K:
    q=(vo==K['throat'])&(t<.10*L);bad=q[f].any(1);f=f[~bad]
  # straighten into a neutral stance
  T={b:J[b].copy() for b in names};TE={b:p.copy() for b,p in E.items()};to=K.get('to',{})
  if K.get('sym'):
    for a in('ua','fa','h1','fe','ti','mt','ft'):
      m=(J[a+'L']*[1,1,1]+J[a+'R']*[-1,1,1])/2;T[a+'L']=m;T[a+'R']=m*[-1,1,1]
    for a in('h1','ft'):m=(E[a+'L']+E[a+'R']*[-1,1,1])/2;TE[a+'L']=m;TE[a+'R']=m*[-1,1,1]
  for a in('fe','ti','mt','ft','ua','fa','h1','h2'):
    if a in to:
      X=(abs(J[a+'L'][0])+abs(J[a+'R'][0]))/2
      if a!='fe':X=X*.5+.5*(abs(J['feL'][0])+abs(J['feR'][0]))/2*1.05
      T[a+'L']=np.array([X,*to[a]]);T[a+'R']=np.array([-X,*to[a]])
  for a in('ft','h2'):
    if a+'e' in to:X=T[a+'L'][0];TE[a+'L']=np.array([X,*to[a+'e']]);TE[a+'R']=np.array([-X,*to[a+'e']])
  if 't' in to:
    for i,p in enumerate(to['t']):T[f't{i+1}']=np.array([0,*p])
    TE[f"t{len(to['t'])}"]=np.array([0,*to['te']])
  if K.get('straight'):
    for b in('c1','c2','c3','c4','n1','n2','n3'):T[b][0]=0
    k=J['head']-J['n3'];T['head']=T['n3']+[0,k[1],np.hypot(k[0],k[2])];k=J['jaw']-J['head'];hh=E['head']-J['head'];hh[1]=0;hh/=np.linalg.norm(hh);T['jaw']=T['head']+[0,k[1],k@hh]
    k=E['head']-J['head'];TE['head']=T['head']+[0,k[1],np.hypot(k[0],k[2])];k=E['jaw']-J['jaw'];TE['jaw']=T['jaw']+[0,k[1],np.hypot(k[0],k[2])]
    for s,m in(('L',1),('R',-1)):
      for a in('ua','fa','h1'):q=(np.abs(J[a+'L'][0]-J['c4'][0])+np.abs(J[a+'R'][0]-J['c4'][0]))/2;T[a+s]=np.array([q*m,*J[a+s][1:]])
      TE['h1'+s]=T['h1'+s]+[0,.02,.15]
  if to or K.get('sym') or K.get('straight'):
    main_={'c1':'c2','c2':'c3','c3':'c4','c4':'n1','n1':'n2','n2':'n3','n3':'head'}
    for i in range(1,8):main_[f't{i}']=f't{i+1}'
    for s in'LR':
      for a,c in(('fe','ti'),('ti','mt'),('mt','ft'),('ua','fa'),('fa','h1'),('h1','h2'),('cl','ua')):main_[a+s]=c+s
    out=np.zeros_like(v)
    for b in names:
      c=main_.get(b);a0=(J[c] if c in J else E[b])-J[b];a1=(T[c] if c in J else TE[b])-T[b];l0,l1=np.linalg.norm(a0),np.linalg.norm(a1);a0=a0/l0;a1=a1/l1
      if b in('head','jaw') and K.get('straight'):a0=a0*[1,0,1];a1=a1*[1,0,1];a0/=np.linalg.norm(a0);a1/=np.linalg.norm(a1)
      vx=np.cross(a0,a1);c_=a0@a1;S=np.array([[0,-vx[2],vx[1]],[vx[2],0,-vx[0]],[-vx[1],vx[0],0]]);R=np.eye(3)+S+S@S/(1+c_);q=v-J[b]
      # let a bone that must change length stretch along itself
      st=l1/l0 if b[:2] in('fe','ti','mt','ua','fa') else 1;q=q+np.outer(q@a0,a0)*(st-1);out+=w[:,I[b]][:,None]*(q@R.T+T[b])
    v=out;J=T;E=TE
  sc=K['sc'];g=min(v[:,1].min(),1e9) if not K.get('wing') else 0;v=(v-[0,g,0])*sc;JJ=np.array([(J[b]-[0,g,0])*sc for b in names])
  hx=np.abs(v[w[:,I['head']]>.9][:,0]).max()
  # ---- the hide
  T2=2048;nm=None;tag=np.zeros(len(v))
  if not K.get('paint'):
    col=Image.open(W+f"w/{K['id']}_Image_0.png").convert('RGB');tiles=[]
    if n=='carno':tiles=[(1,3),(2,6),(3,9),(4,12),(5,15),(6,18)]
    if n=='galli':tiles=[(0,3)]
    # uv: v downwards in the file, as three reads it with flipY off
    U=np.c_[uv[:,0],1-uv[:,1]];strip=0;H=T2
    if n=='rex':strip=1;tiles=[('t',),('g',)]
    if tiles:strip=1;H=T2+T2//4
    img=Image.new('RGB',(T2,H));img.paste(col.resize((T2,T2),3),(0,0));nn=Image.new('RGB',(T2//2,H//2),(128,128,255));nn.paste(Image.open(W+f"w/{K['id']}_Image_2.png").convert('RGB'),(0,0))
    bodyq=np.ones(len(v),bool)
    for i,tl in enumerate(tiles):
      s4=T2//4;s6=s4 if len(tiles)<5 else T2//6
      if n=='rex':
        q=(vm==1) if i==0 else (vm==2);bodyq&=~q
        if i==0:
          P=v[q];U[q]=np.c_[.5+.0*P[:,0],.5+0*P[:,0]];g_=np.zeros((s6,s6,3));g_[:]=np.array([.80,.72,.55]);g_+=(np.random.default_rng(1).random((s6,1,1))-.5)*.12;im=Image.fromarray((g_*255).clip(0,255).astype(np.uint8))
          for r_ in(1,2):
            qq=vo==r_;bs=v[qq];jl=I[K['teeth'][r_]];U[qq]=np.c_[(bs[:,2]*3)%1*.9+.05,np.clip((bs[:,1]-bs[:,1].min())/np.ptp(bs[:,1]),.02,.98)]
        else:
          im=Image.fromarray(((np.array([.52,.20,.18])*(1+.25*(np.random.default_rng(2).random((s6,s6,1))-.5))).clip(0,1)*255).astype(np.uint8));U[q]=np.c_[(v[q][:,2]*2)%1*.9+.05,(v[q][:,0]*2)%1*.9+.05]
        U[q]=np.c_[(i*s6+4+U[q][:,0]*(s6-8))/T2,(T2+4+U[q][:,1]*(s6-8))/H]
      else:
        m_,k_=tl;q=vm==m_;bodyq&=~q;im=Image.open(W+f"w/{K['id']}_Image_{k_}.png").convert('RGB').resize((s6,s6),3);eye=(n,m_) in(('carno',2),('galli',0));im=iris(s6) if eye else im;U[q]=ball_uv(v,q)[q] if eye else U[q];U[q]=np.c_[(i*s6+2+(U[q][:,0]%1.0001)*(s6-4))/T2,(T2+2+(U[q][:,1]%1.0001)*(s6-4))/H]
        if (n,m_) in(('carno',2),('galli',0)):tag[q]=1
      img.paste(im,(i*s6,T2))
    if n=='raptor':tag[vo==1]=1
    if strip:U[bodyq,1]=U[bodyq,1].clip(0,1)*T2/H
    # more detail in the hide: mottling and fine wrinkles in three dimensions, so it has no seams
    a=np.asarray(img,float)/255;ff=f[bodyq[f].all(1)];r,cov=raster(U,ff,np.c_[v,normals(v,f)].astype(np.float32),T2,H);k=cov>0;P=r[k][:,:3].astype(float);N=r[k][:,3:6].astype(float);S=np.ptp(v[:,2])
    c=a[k];lum=c.mean(1,keepdims=True)
    m1=fbm(P,9/S*2,4);m2=fbm(P+7,46/S*2,4);fine=fbm(P+3,240/S*2,3);c=c*(1+.20*m1+.20*m2+.16*fine)[:,None]
    if n=='trike':
      yy,xx=np.nonzero(k);e_=(xx<.21*T2)&(yy<.21*T2);c[e_]=c[e_]*[.42,.30,.16]
    c=TINT.get(n,lambda c,P,N,S,m1,m2:c)(c,P,N,S,m1,m2)*GAIN.get(n,1.2);c=c*(1-.18*sm(.2,-.9,N[:,1]))[:,None];a[k]=c;big=np.zeros((H,T2),np.uint8);big[k]=1
    if strip:big[T2:]=1
    a=dilate(a,big);Image.fromarray((a.clip(0,1)*255+.5).astype(np.uint8)).save(OUT+f'img/{n}.webp',quality=86,method=6);nn.save(OUT+f'img/{n}-n.webp',quality=84,method=6)
    Uu=U
  else:
    # too many small patches in its own picture: colour per point instead
    c0=np.asarray(Image.open(W+f"w/{K['id']}_Image_0.png").convert('RGB'),float)/255;Uu=uv;P=v;N=normals(v,f);S=np.ptp(v[:,2]);m1=fbm(P,9/S*2,4);m2=fbm(P+7,46/S*2,4);bk=sm(-.35,.55,N[:,1]+.25*m1)[:,None];c=np.array([.50,.45,.36])*(1-bk)+np.array([.235,.215,.175])*bk;st_=sm(.1,.5,np.sin(P[:,2]*2.6+2.2*m1)+.35*m2)[:,None]*bk;c=c*(1-.35*st_);c=1.35*c*(1+.3*m1+.35*m2)[:,None]
  if 'ball' in K:
    y_,z_,r_=K['ball'];h_=(v/sc)+[0,g,0];tag[(np.hypot(h_[:,1]-y_,h_[:,2]-z_)<r_)&(np.abs(h_[:,0])>.6)&(w[:,I['head']]>.9)]=0
  # ---- levels of detail
  t=cKDTree(v);lods=[]
  for k in K['lod']:
    a,b,c_=rig.decimate(v/ (S/2),f,Uu,k) if k<len(f) else (v/(S/2),f,Uu);a=a*(S/2);i=t.query(a)[1]
    # where halves of the skin meet, take the point of the same picture
    Lo=dict(v=a,f=b,n=normals(a,b),w=w[i],fur=tag[i]*.12)
    if K.get('paint'):Lo['col']=c[i]
    else:Lo['uv']=c_
    lods.append(Lo)
  import build;build.OUT=OUT+'models/';build.pack(n,lods,names,JJ,dict(end={b:(np.array(E[b]-[0,g,0])*sc).round(3).tolist() for b in E}))
  np.savez(W+f'dbg_{n}.npz',v=lods[0]['v'],f=lods[0]['f'],w=lods[0]['w'],J=JJ,names=np.array(names))
def tone(c,col,k):l=c.mean(1,keepdims=True);return c*(1-k)+l/max(.05,l.mean())*np.array(col)*k
def t_rex(c,P,N,S,a,b):
  bk=sm(-.2,.75,N[:,1]+.3*a)[:,None];c=tone(c,[.40,.31,.22],.55);dk=tone(c,[.16,.135,.11],.8);c=c*(1-bk*.8)+dk*bk*.8;st=(sm(.25,.7,np.sin(P[:,2]*3.4+2.4*a+P[:,1])+.4*b)*sm(-.5,.4,N[:,1])*sm(5.5,3.2,P[:,2]))[:,None];return c*(1-.42*st)
def t_raptor(c,P,N,S,a,b):return tone(c,[.36,.28,.20],.45)
def t_trike(c,P,N,S,a,b):return tone(c*1.7,[.36,.30,.23],.45)
def t_para(c,P,N,S,a,b):
  c=tone(c,[.36,.33,.24],.5)
  bk=sm(-.3,.6,N[:,1]+.3*a)[:,None];g=tone(c,[.33,.30,.16],.55)*1.25;st=sm(.1,.6,np.sin(P[:,2]*7+2.5*a)+.3*b)[:,None]*bk;g=g*(1-.4*st);q=((P[:,1]>3.35)&(P[:,2]<4.1)&(P[:,2]>2.2))[:,None]*sm(3.3,3.6,P[:,1])[:,None];return g*(1-q*.75)+np.array([.55,.17,.06])*(1+.3*b)[:,None]*q*.75
def t_galli(c,P,N,S,a,b):
  bk=sm(-.2,.6,N[:,1]+.4*a)[:,None];st=sm(0,.5,np.sin(P[:,2]*11+3*a)+.4*b)[:,None];return tone(c,[.48,.38,.26],.4)*(1-.55*bk*st)
def t_carno(c,P,N,S,a,b):
  l=c.mean(1,keepdims=True);bk=sm(-.3,.6,N[:,1]+.3*a)[:,None];r=tone(c,[.27,.155,.105],.72)*.9;return r*(1-.6*bk)
def t_stego(c,P,N,S,a,b):
  pl=sm(2.55,2.95,P[:,1]+.0*a)[:,None];g=tone(c*1.5,[.30,.28,.19],.6);return g*(1-pl*.7)+np.array([.50,.22,.10])*(c.mean(1,keepdims=True)*4).clip(.4,1.5)*pl*.7
TINT=dict(rex=t_rex,raptor=t_raptor,trike=t_trike,para=t_para,galli=t_galli,carno=t_carno,stego=t_stego)
if __name__=='__main__':
  for n in sys.argv[2:]:main(n)
