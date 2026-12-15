"""Convert evaluated Blender geometry to a per-corner stream in engine coordinates."""
import json
import bpy
import numpy as np

def extract(root, map_name, identify, material):
    # Use the actual evaluated faces so bevels, edits and lettering all contribute to contact shadows.
    dg=bpy.context.evaluated_depsgraph_get()
    nodes=[];lights=[];art=[];pos=[];tri=[];face=[];count=0;uv=[]
    mats=list(bpy.data.materials)
    palette=[material(m) for m in mats]
    for ob in bpy.context.scene.objects:
        layer=identify(ob)
        if layer=='Studio':continue
        if ob.type=='LIGHT':
            x,z,h=ob.location
            lights.append([x,h,-z,*ob.data.color,ob.data.energy/19,ob.data.shadow_soft_size,ob.get('halo',0)])
            continue
        if 'print' in ob:
            x,z,h=ob.location
            art.append([layer,x,h,-z,*ob['print']])
            continue
        if ob.type not in ('MESH','FONT'):continue
        ev=ob.evaluated_get(dg)
        m=ev.to_mesh()
        if not m or not len(m.polygons):continue
        m.transform(ev.matrix_world)
        m.calc_loop_triangles()
        if layer not in nodes:nodes.append(layer)
        def read(seq,key,cols=1,dtype=np.int32):
            a=np.empty(len(seq)*cols,dtype=dtype)
            seq.foreach_get(key,a)
            return a.reshape(-1,cols)
        v=read(m.vertices,'co',3,np.float32)[:,[0,2,1]]
        v[:,2]*=-1
        loops=read(m.loops,'vertex_index')
        pos.append(v[loops.ravel()])
        uv.append(read(m.uv_layers.active.data,'uv',2,np.float32) if m.uv_layers.active else np.zeros((len(m.loops),2),np.float32))
        fp=read(m.polygons,'loop_total')
        matid=np.array([mats.index(bpy.data.materials[mat.name]) for mat in m.materials])[read(m.polygons,'material_index')]
        face.append(np.concatenate([fp,matid,np.full_like(fp,nodes.index(layer))],axis=1))
        tri.append(read(m.loop_triangles,'loops',3)+count)
        count+=len(m.loops)
        ev.to_mesh_clear()
    cache=root/'.cache'/map_name;cache.mkdir(parents=True,exist_ok=True)
    np.savez(cache/'raw.npz',uv=np.vstack(uv),v=np.vstack(pos),tri=np.vstack(tri),face=np.vstack(face),palette=palette,lights=lights,nodes=nodes)
    (cache/'props.json').write_text(json.dumps(dict(lights=lights,art=art)))
    print(f'Baker input: {len(nodes)} assemblies, {len(lights)} fixtures, {len(art)} prints, {count} corners')

