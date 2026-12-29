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
def decimate(v,f,uv,target):
  import bpy
  bpy.ops.wm.read_factory_settings(use_empty=True);q,inv=np.unique(np.round(v*2e4),axis=0,return_inverse=True);inv=inv.ravel();vv=np.zeros((len(q),3));vv[inv]=v;g=inv[f];ok=(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2]);g=g[ok];U=uv[f[ok]].reshape(-1,2)
  me=bpy.data.meshes.new('m');me.vertices.add(len(vv));me.vertices.foreach_set('co',vv.ravel()*10);me.loops.add(len(g)*3);me.loops.foreach_set('vertex_index',g.ravel().astype(np.int32));me.polygons.add(len(g));me.polygons.foreach_set('loop_start',np.arange(0,len(g)*3,3,dtype=np.int32));me.update(calc_edges=True)
  l=me.uv_layers.new(name='u');l.data.foreach_set('uv',U.ravel().astype(np.float32));me.validate();ob=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(ob)
  m=ob.modifiers.new('d','DECIMATE');m.ratio=min(1,target/len(g));e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
  c=np.empty(len(e.vertices)*3);e.vertices.foreach_get('co',c);c=c.reshape(-1,3)/10;t=np.empty(len(e.loop_triangles)*3,np.int32);e.loop_triangles.foreach_get('loops',t);lv=np.empty(len(e.loops),np.int32);e.loops.foreach_get('vertex_index',lv);lu=np.empty(len(e.loops)*2,np.float32);e.uv_layers[0].data.foreach_get('uv',lu);lu=lu.reshape(-1,2)
  key,idx,back=np.unique(np.c_[lv,np.round(lu*8192).astype(int)],axis=0,return_index=True,return_inverse=True);return c[lv[idx]],back.ravel()[t].reshape(-1,3),lu[idx]
