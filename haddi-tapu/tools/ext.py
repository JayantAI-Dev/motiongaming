import bpy,sys,numpy as np,os
def run(p):
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'glb/{p}.glb');S=bpy.context.scene
  for a in bpy.data.armatures:a.pose_position='REST'
  dg=bpy.context.evaluated_depsgraph_get();V=[];F=[];U=[];M=[];O=[];N=[];off=0;mats=[]
  for o in S.objects:
    if o.type!='MESH' or o.name.startswith('Icosphere'):continue
    e=o.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();n=len(me.vertices)
    if not len(me.loop_triangles):continue
    v=np.empty(n*3);me.vertices.foreach_get('co',v);m=np.array(o.matrix_world);v=v.reshape(-1,3)@m[:3,:3].T+m[:3,3]
    k=len(me.loop_triangles);lt=np.empty(k*3,int);me.loop_triangles.foreach_get('loops',lt);lv=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',lv);mi=np.empty(k,int);me.loop_triangles.foreach_get('material_index',mi)
    if np.linalg.det(m[:3,:3])<0:lt=lt.reshape(-1,3)[:,::-1].ravel()
    uv=np.zeros((len(me.loops),2))
    if me.uv_layers:q=np.empty(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',q);uv=q.reshape(-1,2)
    key=np.c_[lv,np.round(uv*16384)].astype(np.int64);_,idx,back=np.unique(key,axis=0,return_index=True,return_inverse=True);back=back.ravel()
    V.append(v[lv[idx]]);U.append(uv[idx]);F.append(back[lt].reshape(-1,3)+off);off+=len(idx)
    for s in range(max(1,len(o.material_slots))):
      mt=o.material_slots[s].material if len(o.material_slots) else None;nm=mt.name if mt else '-'
      if nm not in mats:mats.append(nm)
    sl=[mats.index(s.material.name) if s.material else 0 for s in o.material_slots] or [0];M.append(np.array(sl)[np.clip(mi,0,len(sl)-1)]);O.append(np.full(k,len(N)));N.append(o.name);print(p,o.name,k,nm,v.min(0).round(2),v.max(0).round(2))
  info={}
  for mt in mats:
    m=bpy.data.materials.get(mt);im=[]
    if m and m.use_nodes:
      b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
      for inp in('Base Color','Roughness','Normal'):
        if b is None:continue
        nd=b.inputs[inp];seen=0
        while nd.is_linked and seen<6:
          x=nd.links[0].from_node;seen+=1
          if x.type=='TEX_IMAGE':
            f=f'w/{p}_{x.image.name.replace("/","_").replace(" ","_")}.png'
            if not os.path.exists(f):
              x.image.filepath_raw=f;x.image.file_format='PNG'
              try:x.image.save()
              except Exception as e:print('img',e)
            im.append((inp,f,tuple(x.image.size)));break
          c=[i for i in x.inputs if i.is_linked]
          if not c:break
          nd=c[0]
        else:
          if inp=='Base Color' and not nd.is_linked:im.append(('col',tuple(round(q,3) for q in nd.default_value)))
    info[mt]=im;print('  mat',mt,im)
  np.savez(f'w/{p}.npz',v=np.concatenate(V),f=np.concatenate(F),uv=np.concatenate(U),m=np.concatenate(M),o=np.concatenate(O),on=np.array(N),mats=np.array(mats))
for p in sys.argv[1:]:run(p)
