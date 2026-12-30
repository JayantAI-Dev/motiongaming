import sys,json,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;import rig,paint
from PIL import Image
from scipy.spatial import cKDTree
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/models/'
LB=dict(Coluna1='c1',Coluna2='c2',Coluna3='c3',Coluna4='c4',Pescoco1='n1',Pescoco2='n2',Pescoco3='n3',Cabeca='head',Maxilar='jaw',Orelha='ear',Clavicula='cl',Braco='ua',Antebraco='fa',Mao1='h1',Mao2='h2',Femur='fe',Canela='ti',Metatarso='mt',Pe='ft')
def lion():
  d=np.load(W+'lion.npz');v=MAP['lion'](d['v']);f=d['f'];names=[b for b in rig.ORDER if b[0]!='k'];w=np.zeros((len(v),len(names)),np.float32);J=np.zeros((len(names),3))
  for i,b in enumerate(d['bn']):
    if '_end' in b or b=='_rootJoint':continue
    q=b.rsplit('_',1)[0];s='';
    if q[-2:] in('.L','.R'):s=q[-1];q=q[:-2]
    c=LB.get(q);n=(c+s) if c else 't'+str(min(8,int(q[4:])));k=names.index(n);w[:,k]+=d['w'][:,i]
    if q not in('Rabo9','Rabo10'):J[k]=MAP['lion'](d['J'][i:i+1])[0]
  return d,v,f,w/np.maximum(w.sum(1,keepdims=True),1e-6),names,J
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
def lod(v,f,uv,w,targets,fur=None,flipfix=False):
  t=cKDTree(v);r=[]
  for k in targets:
    a,b,c=rig.decimate(v,f,uv,k) if k<len(f) else (v,f,uv);i=t.query(a)[1];L=dict(v=a,f=b,uv=c,n=normals(a,b),w=w[i])
    if fur is not None:L['fur']=fur[i]
    r.append(L)
  return r
def R(names,w):
  d={b:np.zeros(len(w)) for b in rig.ORDER};d.update({b:w[:,i] for i,b in enumerate(names)});return d
def save(img,path,q=86):Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save(OUT+path,quality=q,method=6)
def cat():
  d,v,f,w,names,J=lion();g=d['uv'].copy();side=v[f].mean(1)[:,0]<0
  # its two halves share one picture: give each its own so the stripes differ
  used=np.unique(f[side]);m=np.zeros(len(v),int);m[used]=np.arange(len(used))+len(v);f=f.copy();f[side]=m[f[side]];v=np.r_[v,v[used]];w=np.r_[w,w[used]];uv=np.r_[np.c_[g[:,0]/2,1-g[:,1]],np.c_[g[used,0]/2+.5,1-g[used,1]]]
  N=normals(v,f);obj=d['m'];glass=obj==1;fl,c=comps(v,f)
  H,WW=1536,3072;at=np.c_[v,N,w].astype(np.float32);r,cov=raster(uv,f[~glass],at,WW,H);og=np.asarray(Image.open(W+'lion_Image_0.png').convert('RGB').resize((WW//2,H),3),float)/255;og=np.concatenate([og,og],1);mr=np.asarray(Image.open(W+'lion_Image_1.png').convert('RGB').resize((WW//2,H),3),float)/255;mr=np.concatenate([mr,mr],1)
  k=cov>0;A=r[k].astype(float);P=A[:,:3];Nn=A[:,3:6];Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9;Rr=R(names,A[:,6:]);o=og[k];lum=o.mean(1);sat=(o.max(1)-o.min(1))/(o.max(1)+.01)
  # what is not fur: mouth, tongue, teeth, eyes, nose, pads, claws
  yy,xx=np.nonzero(k);u=(xx%(WW//2))/(WW//2);vv=yy/H;pink=sm(.02,.09,o[:,2]-o[:,1]);low=(vv>.78)|((vv>.68)&(vv<.79)&(u>.36)&(u<.47))|((u>.69)&(u<.8)&(vv>.13)&(vv<.36))|((u>.58)&(vv>.7));dark=sm(.17,.09,lum);keep=np.clip(np.maximum(pink,np.maximum(low*1.,dark*sm(1.0,1.03,P[:,2]))),0,1)
  for nm,fn in(('tiger',paint.tiger),('leopard',paint.leopard)):
    c=fn(P,Nn,Rr,o,0);shade=np.clip(.82+.18*(lum/.38),.6,1.06)[:,None];out=np.zeros((H,WW,3));base=o.copy();gl=base.mean(1,keepdims=True);pk=(pink>.4)&(P[:,2]>1.1);base[pk]=(gl*np.array([1.75,1.2,1.08])+.06)[pk];iris=(vv>.9)&(u<.08);base[iris]=base[iris]*[1.0,.98,.55]*1.15;out[k]=c*shade*(1-keep[:,None])+base*keep[:,None];save(dilate(out,cov),nm+'.webp',88)
  nrm=Image.open(W+'lion_Image_2.png').convert('RGB');nrm.save(OUT+'cat-n.webp',quality=82,method=6)
  Rv=R(names,w);x,y,z=v.T;ax=abs(x);hd=Rv['head']+Rv['jaw'];ear=Rv['earL']+Rv['earR'];nz=sm(1.12,1.2,z)
  fur=.016+.014*sm(-.2,-.8,N[:,1])+.012*(Rv['n1']+Rv['n2']+Rv['n3']);fur=fur*(1-hd)+hd*(.012+.045*sm(1.1,.6,paint.blob(np.c_[ax,y,z],(.12,.99,.95),(.06,.1,.08))));fur*=(1-.75*nz)*(1-.5*ear);feet=sm(.12,.03,y);fur*=1-.6*feet
  px=np.clip((uv[:,0]*WW).astype(int),0,WW-1);py=np.clip((uv[:,1]*H).astype(int),0,H-1);K=np.zeros((H,WW));K[k]=keep;from scipy.ndimage import maximum_filter;K=maximum_filter(K,7);fur*=1-np.clip(K[py,px]*1.4,0,1)
  part=np.zeros(len(v),bool);big=fl==np.argmax(c0:=np.bincount(fl));body=big;rest=~big&~glass
  # whiskers are thin loose tubes: drawn by the game instead
  thin=np.zeros(len(f),bool)
  for q in range(len(c0)):
    if q==np.argmax(c0):continue
    p=v[f[fl==q]].reshape(-1,3);e=np.ptp(p,0);thin[fl==q]=(len(p)<1500 and e.max()>.03 and p[:,2].min()>1.0)
  print('thin',thin.sum(),'rest',(rest&~thin).sum());ex=[]
  B=f[body]
  def mk(nb,nr):
    a=lod(v,B,uv,w,[nb],fur)[0]
    if nr:
      b=lod(v,f[rest&~thin],uv,w,[nr],fur*0)[0];n=len(a['v'])
      return {q:(np.r_[a[q],b[q]+(n if q=='f' else 0)]) for q in a}
    return a
  gl=lod(v,f[glass],uv,w,[500])[0];e=v[f[glass]].reshape(-1,3);R0=e[e[:,0]>0].mean(0);print('eye',R0)
  pack('cat',[mk(17000,3600),mk(6000,900),mk(1500,0)],names,J,dict(eye=np.round(R0,4).tolist(),tail=[0,.3,-1.27]))
def deer():
  d=np.load(W+'deer.npz');v=MAP['deer'](d['v']);f=d['f'];fl,c=comps(v,f);o=np.argsort(-c);z=np.load(W+'deer_w.npz');T=cKDTree(z['v']);names=[str(x) for x in z['names']];J=z['J']
  import bpy
  body=f[fl==o[0]];ant=f[fl==[i for i in o if 30000<c[i]<40000][0]];eyes=f[np.isin(fl,[i for i in o if 50000<c[i]<51000])]
  def part(F,k,ub):
    a,b,_=rig.decimate(v,F,np.zeros((len(v),2)),k);i=T.query(a)[1];w=z['w'][i].copy()
    if ub:w[:]=0;w[:,names.index('head')]=1
    return a,b,w
  A=[]
  for nb,na,ne in((13000,3000,500),(4200,900,100),(1100,260,0)):A.append((part(body,nb,0),part(ant,na,1),part(eyes,ne,1) if ne else None))
  # unwrap the best one, carry that map to the smaller ones
  def unwrap(a,b):
    bpy.ops.wm.read_factory_settings(use_empty=True);me=bpy.data.meshes.new('m');me.from_pydata([tuple(p) for p in a],[],[tuple(int(i) for i in t) for t in b]);ob=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.004);bpy.ops.object.mode_set(mode='OBJECT');u=np.empty(len(me.loops)*2,np.float32);me.uv_layers[0].data.foreach_get('uv',u);u=u.reshape(-1,2);lv=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',lv);key,idx,back=np.unique(np.c_[lv,np.round(u*8192).astype(int)],axis=0,return_index=True,return_inverse=True);return lv[idx],back.ravel().reshape(-1,3),u[idx]
  L={'stag':[],'doe':[]};first=None
  for (a,b,w),(aa,ab,aw),E in A:
    s,b2,u=unwrap(a,b);v2=a[s];w2=w[s];n2=normals(v2,b2)
    if first is None:first=(v2,b2,u,n2,w2)
    Rv=R(names,w2);fur=(.012+.01*(Rv['n1']+Rv['n2'])+.02*(Rv['t1']+Rv['t2']))*sm(.05,.2,v2[:,1])*(1-.8*sm(.62,.7,v2[:,2]))*(1-.5*(Rv['earL']+Rv['earR']))
    # colour in the vertices for the small ones would lose the spots, so each size keeps the picture of the first
    if v2 is not first[0]:
      # nearest triangle point of the first shape gives the place in the picture, per corner
      cen=first[0][first[1]].mean(1);tt=cKDTree(cen);q=tt.query(v2[b2].mean(1))[1];nv=[];nu=[];nf=[];nw=[];nn=[];nr=[]
      for t,(tri,k) in enumerate(zip(b2,q)):
        A0,A1,A2=first[0][first[1][k]];U=first[2][first[1][k]];M=np.c_[A1-A0,A2-A0]
        for c_ in tri:
          s_,*_=np.linalg.lstsq(M,v2[c_]-A0,rcond=None);nu.append(U[0]+(s_[0]*(U[1]-U[0])+s_[1]*(U[2]-U[0])));nv.append(v2[c_]);nw.append(w2[c_]);nn.append(n2[c_]);nr.append(fur[c_])
        nf.append([t*3,t*3+1,t*3+2])
      v2,b2,u,w2,n2,fur=map(np.array,(nv,nf,nu,nw,nn,nr))
    bd=dict(v=v2,f=b2,uv=u*[.9,1],n=n2,w=w2,fur=fur);ps={'doe':[bd],'stag':[bd]}
    if E:
      e=dict(v=E[0],f=E[1],n=normals(E[0],E[1]),w=E[2],uv=np.tile([.93,.05],(len(E[0]),1)),fur=np.zeros(len(E[0])));ps['doe'].append(e);ps['stag'].append(e)
    ps['stag'].append(dict(v=aa,f=ab,n=normals(aa,ab),w=aw,uv=np.c_[np.full(len(aa),.97),np.clip((aa[:,1]-1.25)/.42,.0,.98)*.8+.15],fur=np.zeros(len(aa))))
    for k in L:
      o_={q:[] for q in bd};n=0
      for p in ps[k]:
        for q in o_:o_[q].append(p[q]+n if q=='f' else p[q])
        n+=len(p['v'])
      L[k].append({q:np.concatenate(x) for q,x in o_.items()})
  S=1536;r,cov=raster(first[2]*[.9,1],first[1],np.c_[first[0],first[3],first[4]].astype(np.float32),S,S);k=cov>0;At=r[k].astype(float);Nn=At[:,3:6]/(np.linalg.norm(At[:,3:6],axis=1,keepdims=True)+1e-9)
  for nm,sb in(('chital',False),('sambar',True)):
    im=np.zeros((S,S,3));im[k]=paint.chital(At[:,:3],Nn,R(names,At[:,6:]),sb);im=dilate(im,cov);im[:,int(.905*S):]=np.array([14,10,8])/255;h=np.linspace(0,1,S)[:,None];im[:,int(.95*S):]=((np.array([92,70,50])*(1-h)+np.array([205,184,150])*h)/255)[:,None];im[:int(.12*S),int(.905*S):int(.95*S)]=np.array([12,9,8])/255;save(im,nm+'.webp',86)
  for k in L:pack(k,L[k],names,J)
def simple(n,tex,targets,size,tint,furf,keep=None,eyes=False):
  d=np.load(W+n+'.npz');v=MAP[n](d['v']);f=d['f'];fl,c=comps(v,f)
  if n=='eleph':f=f[fl==np.argmax(c)]
  if n=='bear':f=f[d['m']==0]
  if n=='croc':f=f[(d['m']==0)]
  z=np.load(W+n+'_w.npz');names=[str(x) for x in z['names']];i=cKDTree(z['v']).query(v)[1];w=z['w'][i];uv=d['uv'].copy();uv[:,1]=1-uv[:,1]
  if n=='croc':uv=np.clip(uv,0,1)
  N=normals(v,f);fur=furf(v,N,R(names,w)) if furf else None;im=np.asarray(Image.open(W+tex).convert('RGB').resize((size,size),3),float)/255;r,cov=raster(uv,f,np.c_[v,N].astype(np.float32),size,size);k=cov>0;im=im.copy();im[k]=tint(im[k],r[k][:,:3].astype(float),r[k][:,3:6].astype(float));save(dilate(im,cov),n+'.webp',85)
  if n=='bear':  # teeth and claws are many small parts: leave them out of the small sizes
    pass
  pack(n,lod(v,f,uv,w,targets,fur),names,z['J'])
def scan(n,mp,target,cut):
  d=np.load(W+n+'.npz');v=mp(d['v']);f=d['f'];im=np.asarray(Image.open(W+n+'_Image_0.png').convert('RGB'),float)/255;H,WW=im.shape[:2];u=d['uv'];c=im[np.clip(((1-u[:,1])*H).astype(int),0,H-1),np.clip((u[:,0]*WW).astype(int),0,WW-1)]
  f=f[cut(v[f].mean(1))];q,inv=np.unique(np.round(v*2e4),axis=0,return_inverse=True);inv=inv.ravel();C=np.zeros((len(q),3));m=np.bincount(inv)
  for k in range(3):C[:,k]=np.bincount(inv,c[:,k])/m
  L=[]
  for t in target:
    a,b,_=rig.decimate(v,f,np.zeros((len(v),2)),t);T=cKDTree(q/2e4);dd,ii=T.query(a,k=6);L.append(dict(v=a,f=b,n=normals(a,b),col=C[ii].mean(1)))
  print(n,L[0]['v'].min(0).round(3),L[0]['v'].max(0).round(3));pack(n,L,[],np.zeros((0,3)))
def lumtint(a,b,g=1.):
  def t(c,P,N):
    l=c.mean(1,keepdims=True);n=fbm(P,14,3)[:,None];return (np.array(a)*(1-l**g)+np.array(b)*l**g)/255*(1+.12*n)*.6+c*.4
  return t
if __name__=='__main__':
  j=sys.argv[1]
  if j=='cat':cat()
  if j=='deer':deer()
  if j=='eleph':
    def t(c,P,N):
      n=fbm(P,2.2,4);l=c.mean(1);o=c*np.array([.52,.5,.5])*(1+.16*n[:,None]);mud=sm(.75,.2,P[:,1]+.25*n)*.55;o=mix(o,np.array([112,78,52])/255*(.55+.6*l[:,None]),mud);return o
    simple('eleph','eleph_Image_0.png',[9992,4200,1300],1024,t,None)
  if j=='boar':simple('boar','boar_Image_0.png',[4046,1300],1024,lambda c,P,N:c*1.25,lambda v,N,r:(.012+.05*sm(.55,.95,N[:,1])*sm(.5,.8,v[:,1]))*sm(.12,.3,v[:,1])*(1-sm(.55,.75,v[:,2])))
  if j=='croc':simple('croc','croc_Image_0.png',[7000,2400,800],1024,lambda c,P,N:c*np.array([.85,.86,.68]),None)
  if j=='monkey':simple('monkey','monkey_Image_0.png',[15000,5000,1400],1024,lambda c,P,N:c*np.array([1.02,.98,.9]),lambda v,N,r:.012*sm(.03,.08,v[:,1])*(1-sm(.12,.17,v[:,2]))*np.ones(len(v)))
  if j=='bear':
    def t(c,P,N):
      n=noise(P*40);o=c*np.array([.42,.42,.44])*(1+.1*n[:,None]);q=np.c_[abs(P[:,0]),P[:,1]];v=sm(.04,.022,paint.poly(q,[(0,1.2),(.09,1.33),(.17,1.42)])+.008*noise(P*50))*(N[:,2]>.1);o=mix(o,np.array([222,205,170])/255,v);return mix(o,np.array([150,138,124])/255,sm(.36,.44,P[:,2])*(P[:,1]>1.5)*.8*(c.max(1)-c.min(1)<.25))
    simple('bear','bear_Image_0.png',[16000,5000,1400],1024,t,lambda v,N,r:(.03+.05*(r['n1']+r['head']*sm(.2,.05,v[:,2])+r['c4']))*sm(.05,.2,v[:,1])*(1-sm(.24,.34,v[:,2])*(v[:,1]>1.5))*(1-r['h2L']-r['h2R'])*(1-r['jaw']))
  if j=='king':scan('king',lambda v:np.c_[v[:,0]-0,v[:,2],-v[:,1]]*.00104,[14000,4000],lambda p:p[:,1]>.06)
  if j=='owl':scan('owl',lambda v:np.c_[v[:,0],v[:,2]+.23,-v[:,1]]*1.25,[14000,4000],lambda p:p[:,1]>-9)
  if j=='barn':scan('barn',lambda v:np.c_[v[:,0],v[:,2]+.08,-v[:,1]],[12000,3500],lambda p:p[:,1]>-9)
  if j=='termite':scan('termite',lambda v:np.c_[v[:,0],v[:,2]+.6,-v[:,1]]*.62,[12000,3500],lambda p:p[:,1]>-9)
  if j=='peacock':
    d=np.load(W+'peacock.npz');f=d['f'];cnt=np.bincount(d['m']);f=f[cnt[d['m']]>100];v=np.c_[-d['v'][:,0],d['v'][:,2],d['v'][:,1]]*.15;v[:,2]-=.12;uv=d['uv'].copy();uv[:,1]=1-uv[:,1];uv=np.clip(uv,0,1)
    f=f[(v[f][:,:,2]>-.6).all(1)];u=np.unique(f);m=np.zeros(len(v),int);m[u]=np.arange(len(u));f=m[f];v=v[u];uv=uv[u];print(len(f),v.min(0),v.max(0));L=[]
    for t in (13000,3600,900):
      a,b,c=rig.decimate(v,f,uv,t);L.append(dict(v=a,f=b,uv=c,n=normals(a,b)))
    pack('peacock',L,[],np.zeros((0,3)));Image.open(W+'peacock_Image_0.png').convert('RGB').save(OUT+'peacock.webp',quality=86)
    q=np.asarray(Image.open(W+'peacock_Image_1.png').convert('RGBA'))[:,40:470].astype(float)
    # spread the colour under the clear parts so edges do not go white
    a=q[...,3:]/255;from scipy.ndimage import gaussian_filter as G;b=np.stack([G(q[...,k]*a[...,0],6) for k in range(3)],-1)/(G(a[...,0],6)[...,None]+1e-3);q[...,:3]=q[...,:3]*a+b*(1-a);Image.fromarray(np.clip(q,0,255).astype(np.uint8)).resize((256,512),1).save(OUT+'feather.webp',quality=88)
