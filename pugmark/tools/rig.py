# joints (metres, y up, z forward) and automatic weights; every animal shares the same bone names
import numpy as np
ORDER=['c1','c2','c3','c4','n1','n2','n3','head','jaw','earL','earR']+[a+s for s in 'LR' for a in('cl','ua','fa','h1','h2')]+[a+s for s in 'LR' for a in('fe','ti','mt','ft')]+[f't{i}' for i in range(1,9)]+[f'k{i}' for i in range(1,6)]
PAR=dict(c1=None,c2='c1',c3='c2',c4='c3',n1='c4',n2='n1',n3='n2',head='n3',jaw='head',earL='head',earR='head',t1='c1',k1='head')
for s in 'LR':PAR.update({'cl'+s:'c4','ua'+s:'cl'+s,'fa'+s:'ua'+s,'h1'+s:'fa'+s,'h2'+s:'h1'+s,'fe'+s:'c1','ti'+s:'fe'+s,'mt'+s:'ti'+s,'ft'+s:'mt'+s})
for i in range(2,9):PAR[f't{i}']=f't{i-1}'
for i in range(2,6):PAR[f'k{i}']=f'k{i-1}'
def parent(b,J):
  p=PAR[b]
  while p and p not in J:p=PAR[p]
  return p
def lr(d):
  o={}
  for k,p in d.items():
    if k.endswith('*'):o[k[:-1]+'L']=p;o[k[:-1]+'R']=(-p[0],)+tuple(p[1:])
    else:o[k]=p
  return o
# joint positions; ends: where a last bone stops
J={}
J['deer']=(lr({'c1':(0,.85,-.42),'c2':(0,.87,-.2),'c3':(0,.86,.02),'c4':(0,.82,.2),'n1':(0,.86,.36),'n2':(0,1.0,.43),'n3':(0,1.13,.47),'head':(0,1.24,.51),'jaw':(0,1.2,.56),'ear*':(.06,1.31,.45),'cl*':(.05,.84,.24),'ua*':(.1,.7,.3),'fa*':(.1,.56,.18),'h1*':(.1,.33,.18),'h2*':(.1,.07,.17),'fe*':(.08,.78,-.42),'ti*':(.1,.58,-.3),'mt*':(.1,.42,-.49),'ft*':(.1,.08,-.42),'t1':(0,.86,-.57),'t2':(0,.78,-.6)}),lr({'head':(0,1.2,.74),'jaw':(0,1.15,.7),'ear*':(.15,1.38,.42),'h2*':(.1,.0,.25),'ft*':(.1,0,-.34),'t2':(0,.7,-.6)}))
J['eleph']=(lr({'c1':(0,1.6,-1.15),'c2':(0,1.7,-.6),'c3':(0,1.7,-.05),'c4':(0,1.65,.45),'n1':(0,1.75,.8),'head':(0,1.85,1.05),'jaw':(0,1.45,1.1),'ear*':(.36,2.0,1.02),'k1':(0,1.62,1.5),'k2':(0,1.3,1.62),'k3':(0,1.0,1.7),'k4':(0,.7,1.75),'k5':(0,.4,1.77),'cl*':(.22,1.6,.5),'ua*':(.42,1.35,.52),'fa*':(.42,.85,.5),'h1*':(.42,.36,.53),'h2*':(.42,.12,.56),'fe*':(.35,1.35,-1.1),'ti*':(.42,.85,-1.03),'mt*':(.42,.36,-1.13),'ft*':(.42,.12,-1.1),'t1':(0,1.75,-1.52),'t2':(0,1.3,-1.58),'t3':(0,.9,-1.6)}),lr({'head':(0,1.8,1.5),'jaw':(0,1.28,1.33),'ear*':(.64,1.85,.72),'k5':(0,.08,1.66),'h2*':(.42,0,.72),'ft*':(.42,0,-.94),'t3':(0,.5,-1.6)}))
J['boar']=(lr({'c1':(0,.65,-.5),'c2':(0,.66,-.28),'c3':(0,.66,-.05),'c4':(0,.64,.13),'n1':(0,.66,.28),'head':(0,.62,.4),'jaw':(0,.42,.42),'ear*':(.12,.78,.24),'cl*':(.08,.66,.12),'ua*':(.17,.54,.12),'fa*':(.18,.38,-.01),'h1*':(.18,.16,.1),'h2*':(.18,.06,.18),'fe*':(.12,.6,-.52),'ti*':(.17,.42,-.44),'mt*':(.18,.2,-.62),'ft*':(.18,.07,-.46),'t1':(0,.74,-.75),'t2':(0,.62,-.82)}),lr({'head':(0,.42,.83),'jaw':(0,.32,.7),'ear*':(.17,.95,.24),'h2*':(.18,0,.27),'ft*':(.18,0,-.36),'t2':(0,.46,-.82)}))
J['bear']=(lr({'c1':(0,.75,-.08),'c2':(0,.95,-.1),'c3':(0,1.15,-.1),'c4':(0,1.32,-.08),'n1':(0,1.5,-.0),'head':(0,1.68,.1),'jaw':(0,1.63,.2),'ear*':(.13,1.83,.1),'cl*':(.12,1.4,-.03),'ua*':(.27,1.38,-.02),'fa*':(.5,1.2,.05),'h1*':(.72,1.05,.12),'h2*':(.8,.98,.17),'fe*':(.15,.68,-.02),'ti*':(.2,.4,-.0),'mt*':(.2,.12,-.08),'ft*':(.2,.05,.02)}),lr({'head':(0,1.66,.5),'jaw':(0,1.55,.42),'ear*':(.17,1.9,.1),'h2*':(.86,.93,.2),'ft*':(.2,.03,.15)}))
J['croc']=(lr({'c1':(0,.26,-.35),'c2':(0,.28,-.1),'c3':(0,.28,.15),'c4':(0,.27,.35),'n1':(0,.26,.5),'head':(0,.26,.65),'jaw':(0,.19,.64),'cl*':(.08,.25,.42),'ua*':(.15,.2,.42),'fa*':(.24,.12,.4),'h1*':(.25,.05,.45),'fe*':(.1,.2,-.4),'ti*':(.2,.15,-.38),'mt*':(.25,.05,-.42),**{f't{i}':(0,.25-.008*i,-.42-.21*i) for i in range(1,9)}}),lr({'head':(0,.24,1.12),'jaw':(0,.16,1.08),'h1*':(.26,.02,.56),'mt*':(.26,.02,-.3),'t8':(0,.2,-2.26)}))
J['monkey']=(dict(c1=(0,.08,-.1),c2=(0,.2,-.09),c3=(0,.3,-.05),n1=(0,.4,.02),head=(0,.45,.05),t1=(0,.05,-.18),t2=(0,.04,-.24)),dict(head=(0,.45,.2),t2=(0,.04,-.3)))
def auto(v,f,name):
  import bpy
  JJ,E=J[name];bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
  q,inv=np.unique(np.round(v*2e4),axis=0,return_inverse=True);inv=inv.ravel();vv=np.zeros((len(q),3));vv[inv]=v;g=inv[f];g=g[(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2])]
  me=bpy.data.meshes.new('m');me.from_pydata([tuple(p) for p in vv*10],[],[tuple(int(i) for i in t) for t in g]);ob=bpy.data.objects.new('m',me);S.collection.objects.link(ob)
  ar=bpy.data.armatures.new('a');ao=bpy.data.objects.new('a',ar);S.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT');names=[b for b in ORDER if b in JJ]
  kid={};[kid.setdefault(parent(b,JJ),[]).append(b) for b in names]
  for b in names:
    e=ar.edit_bones.new(b);e.head=np.array(JJ[b])*10
    main=[k for k in kid.get(b,[]) if k[:2] in(b[0]+str(int(b[1])+1) if b[1:].isdigit() else '~',) or (b=='c4' and k=='n1') or (b[0]=='n' and k=='head') or b[:2] in('cl','ua','fa','h1','fe','ti','mt')]
    e.tail=np.array(E[b] if b in E else JJ[main[0]] if main else np.array(JJ[b])+[0,.05,0])*10
  bpy.ops.object.mode_set(mode='OBJECT');ao.select_set(True);ob.select_set(True);bpy.context.view_layer.objects.active=ao;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
  w=np.zeros((len(vv),len(names)),np.float32);gi={g.index:names.index(g.name) for g in ob.vertex_groups}
  for i,x in enumerate(me.vertices):
    for a in x.groups:w[i,gi[a.group]]=a.weight
  z=w.sum(1)<1e-4
  if z.any():
    from scipy.spatial import cKDTree
    if (~z).sum()==0:raise RuntimeError('heat failed '+name)
    w[z]=w[~z][cKDTree(vv[~z]).query(vv[z])[1]]
  print('RIG',name,'unweighted',int(z.sum()),'of',len(z));w/=w.sum(1,keepdims=True);return names,np.array([JJ[b] for b in names]),w[inv]
def byDistance(v,name,p=5):
  JJ,E=J[name];names=[b for b in ORDER if b in JJ];D=[]
  for b in names:
    a=np.array(JJ[b],float);k=[c for c in names if parent(c,JJ)==b and (c[0]==b[0] or c[:2] in('ti','mt','ua','fa','h1') or b[0]=='n')];e=np.array(E[b] if b in E else JJ[k[0]] if k else a+[0,.02,0],float)
    t=np.clip(((v-a)@(e-a))/((e-a)@(e-a)+1e-9),0,1);d=np.linalg.norm(v-(a+t[:,None]*(e-a)),axis=1)+.01
    if b[-1]=='L':d=d+np.where(v[:,0]<0,1,0)
    if b[-1]=='R':d=d+np.where(v[:,0]>0,1,0)
    if b[:2] in('cl','fe'):d=d*1.6
    if b=='jaw':d=d+np.where(v[:,1]>.185+.03*(v[:,2]-.7),.5,0)
    if b=='head':d=d+np.where(v[:,2]<.5,.2,0)
    D.append(d)
  w=1/np.array(D).T**p;return names,np.array([JJ[b] for b in names]),(w/w.sum(1,keepdims=True)).astype(np.float32)
def decimate(v,f,uv,target):
  import bpy
  bpy.ops.wm.read_factory_settings(use_empty=True);q,inv=np.unique(np.round(v*2e4),axis=0,return_inverse=True);inv=inv.ravel();vv=np.zeros((len(q),3));vv[inv]=v;g=inv[f];ok=(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2]);g=g[ok];U=uv[f[ok]].reshape(-1,2)
  me=bpy.data.meshes.new('m');me.vertices.add(len(vv));me.vertices.foreach_set('co',vv.ravel()*10);me.loops.add(len(g)*3);me.loops.foreach_set('vertex_index',g.ravel().astype(np.int32));me.polygons.add(len(g));me.polygons.foreach_set('loop_start',np.arange(0,len(g)*3,3,dtype=np.int32));me.update(calc_edges=True)
  l=me.uv_layers.new(name='u');l.data.foreach_set('uv',U.ravel().astype(np.float32));me.validate();ob=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(ob)
  m=ob.modifiers.new('d','DECIMATE');m.ratio=min(1,target/len(g));e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
  c=np.empty(len(e.vertices)*3);e.vertices.foreach_get('co',c);c=c.reshape(-1,3)/10;t=np.empty(len(e.loop_triangles)*3,np.int32);e.loop_triangles.foreach_get('loops',t);lv=np.empty(len(e.loops),np.int32);e.loops.foreach_get('vertex_index',lv);lu=np.empty(len(e.loops)*2,np.float32);e.uv_layers[0].data.foreach_get('uv',lu);lu=lu.reshape(-1,2)
  key,idx,back=np.unique(np.c_[lv,np.round(lu*8192).astype(int)],axis=0,return_index=True,return_inverse=True);return c[lv[idx]],back.ravel()[t].reshape(-1,3),lu[idx]
