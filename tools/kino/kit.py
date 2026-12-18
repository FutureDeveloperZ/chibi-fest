"""Modular Blender mesh tools. Author in (forward, right, height) metres."""
from pathlib import Path
from collections import defaultdict
import math
import bpy, bmesh
from mathutils import Vector, Euler

root = Path(__file__).resolve().parents[2]
pi = math.pi
palette = {}
batches = defaultdict(lambda: ([], []))
section = 'Hull'

def material(name, hexcode, rough=.66, metallic=.22, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    rgb = tuple((int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4)) + (1,)
    m.diffuse_color = rgb
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = rgb
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metallic
    if glow:
        shader.inputs['Emission Color'].default_value = rgb
        shader.inputs['Emission Strength'].default_value = glow
    palette[name] = m

def group(s):
    global section
    section = s

def collection(name):
    c = bpy.data.collections.get(name)
    if not c:
        c=bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c

def add(mat,verts,faces,bevel=0):
    vs,fs=batches[section,mat,bevel]
    offset=len(vs)
    vs.extend((x,-z,h) for x,z,h in verts)
    fs.extend(tuple(offset+i for i in f) for f in faces)

def box(mat,x,z,h,w,d,t,bevel=0,rot=None):
    v=[Vector((a*w/2,b*d/2,c*t/2)) for c in (-1,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    if rot:
        r=Euler(rot).to_matrix()
        v=[r@p for p in v]
    add(mat,[p+Vector((x,z,h)) for p in v],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],bevel)

def rod(mat,a,b,r,n=8,end=None):
    a,b=Vector(a),Vector(b)
    w=(b-a).normalized()
    u=w.orthogonal().normalized()
    v=w.cross(u)
    ring=[u*math.cos(2*pi*i/n)+v*math.sin(2*pi*i/n) for i in range(n)]
    add(mat,[a+r*p for p in ring]+[b+(r if end is None else end)*p for p in ring],
        [tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])

def cable(mat,a,b,sag,r):
    last=Vector(a)
    for i in range(1,17):
        t=i/16
        p=Vector(a).lerp(Vector(b),t)
        p.z-=4*t*(1-t)*sag
        rod(mat,last,p,r,6)
        last=p

def flush():
    for (name,mat,bevel),(verts,faces) in batches.items():
        mesh=bpy.data.meshes.new(name+' • '+mat)
        mesh.from_pydata(verts,[],faces)
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(palette[mat])
        obj=bpy.data.objects.new(mesh.name,mesh)
        collection(name).objects.link(obj)
        if bevel:
            mod=obj.modifiers.new('Rolled edges','BEVEL')
            mod.width=bevel
            mod.segments=2 if bevel>.035 else 1
            mod.harden_normals=True
            obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    batches.clear()
