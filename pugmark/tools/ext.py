import os
# glb -> npz in metres, y up, z forward
import bpy,sys,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from prep import load
def extract(k,skip=()):
  obs=load(k,skip);S=bpy.context.scene
  for a in bpy.data.armatures:a.pose_position='REST'
  dg=bpy.context.evaluated_depsgraph_get();V=[];F=[];U=[];M=[];W=[];off=0
  arm=next((o for o in S.objects if o.type=='ARMATURE'),None);bn=[b.name for b in arm.data.bones] if arm else [];J=np.array([arm.matrix_world@b.head_local for b in arm.data.bones]) if arm else np.zeros((0,3))
  for o in obs:
    e=o.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();n=len(me.vertices);v=np.empty(n*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3);m=np.array(o.matrix_world);v=v@m[:3,:3].T+m[:3,3]
    t=np.empty(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('loops',t);lv=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',lv)
    uv=np.zeros((len(me.loops),2))
    if me.uv_layers:
      q=np.empty(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',q);uv=q.reshape(-1,2)
    vu=np.zeros((n,2));vu[lv]=uv   # gltf import keeps one uv per vertex
    w=np.zeros((n,len(bn)),np.float32)
    if arm:
      gi={g.index:bn.index(g.name) for g in o.vertex_groups if g.name in bn}
      for i,vt in enumerate(o.data.vertices):
        for g in vt.groups:
          if g.group in gi:w[i,gi[g.group]]=g.weight
    V.append(v);U.append(vu);F.append(lv[t].reshape(-1,3)+off);M+=[obs.index(o)]*(len(t)//3);W.append(w);off+=n
  return dict(v=np.concatenate(V),f=np.concatenate(F),uv=np.concatenate(U),m=np.array(M),w=np.concatenate(W),J=J,bn=np.array(bn),on=np.array([o.name for o in obs]))
if __name__=='__main__':
  for a in sys.argv[1:]:
    k,name=a.split('=');d=extract(k);np.savez('/tmp/an/w/'+name,**d);print('OUT',name,d['v'].shape,d['f'].shape,d['v'].min(0).round(2),d['v'].max(0).round(2),d['uv'].min(0),d['uv'].max(0))
