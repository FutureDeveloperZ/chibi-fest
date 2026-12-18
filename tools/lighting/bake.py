"""Bake Blender's evaluated geometry. Large planar surfaces use a lightmap, smaller
faces use diffuse vertex lighting. Materials are batched together per assembly in each map."""
import ctypes, json, struct, sys, subprocess
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

root=Path(__file__).resolve().parents[2]
name_arg=sys.argv[1]
if name_arg!='kino':raise ValueError('Expected kino')
cache=root/'.cache'/name_arg
out=root/'public/environment'
fast='--draft' in sys.argv
data=np.load(cache/'raw.npz')
verts,tri,faces,lights,palette,names=[data[k] for k in ('v','tri','face','lights','palette','nodes')]
area=faces[:,2]
across=faces[:,0]
starts=np.cumsum(across)-across
owner=np.repeat(np.arange(len(faces)),across)
base=verts[starts]
u,v=verts[starts+1]-base,verts[starts+across-1]-base
def length(a):return np.linalg.norm(a,axis=1)
normal=np.cross(u,v)
normal/=np.maximum(1e-10,length(normal)[:,None])
finish=palette[faces[:,1],3].astype(int)
# Pack only rectangular faces. Custom curtains are lit at each individual fold.
lu,lv=length(u),length(v)
rect=(across==4)&(np.abs((u*v).sum(1))<.0001)&(length(base+u+v-verts[starts+2])<.001)
large=rect&(lu*lv>.53)&(np.minimum(lu,lv)>.21)&(finish<16)

density=8 if fast else 13
width=2048
border=3
def layout():
    packed=[]
    x=y=row=0
    sizes=np.ceil(np.stack([lu,lv],1)*density).astype(int)+1
    for f in np.where(large)[0][np.argsort(-sizes[large].min(1))]:
        w,h=sorted(sizes[f],reverse=True)
        if x+w+border*2>width:
            y+=row+border*2;x=row=0
        packed.append((f,x+border,y+border,w,h))
        x+=w+2*border
        row=max(row,h)
    return packed,int((y+row+2*border+15)//16*16)
charts,height=layout()
while height>4096:
    density-=1
    charts,height=layout()
print('Lightmap:',width,height,'density',density,'islands',len(charts),flush=True)
uv=np.zeros((len(verts),2),np.float32)
# Inset each corner sample toward the face centroid to stay clear of adjoining walls.
center=np.add.reduceat(verts,starts)/across[:,None]
delta=center[owner]-verts
sample=verts+delta*np.minimum(.29,.047/np.maximum(.00001,length(delta)))[:,None]
flat=np.where(~large[owner]&(finish[owner]!=16))[0]
chunks=[np.column_stack([sample[flat],normal[owner[flat]]]).astype(np.float32)]
for f,x,y,w,h in charts:
    trans=lu[f]<lv[f]
    origin=base[f]
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    a,b=(v[f],u[f]) if trans else (u[f],v[f])
    xs=np.clip(xx.ravel()/(w-1),.014/length(a[None])[0],1-.014/length(a[None])[0])
    ys=np.clip(yy.ravel()/(h-1),.014/length(b[None])[0],1-.014/length(b[None])[0])
    chunk=np.empty((w*h,6),np.float32)
    chunk[:,:3]=origin+a*xs[:,None]+b*ys[:,None];chunk[:,3:]=normal[f]
    chunks.append(chunk)
    coords=np.array([[x,y],[x+w-1,y],[x+w-1,y+h-1],[x,y+h-1]])
    uv[starts[f]:starts[f]+4]=(coords[[0,3,2,1]] if trans else coords)+.5
uv/=np.array([width,height])
cloth=finish[owner]>=17
uv[cloth]=data['uv'][cloth]
uv[cloth,1]=1-uv[cloth,1]
pts=np.ascontiguousarray(np.vstack(chunks),np.float32)
del chunks
# Moving leaves and gameplay-only objects must not imprint a permanent shadow.
dynamic=('MainDoors','Gate','Curtain','Mystery','Board')
exclude=[i for i,name in enumerate(names) if name.startswith(dynamic)]
indices=np.ascontiguousarray(tri[~np.isin(area[owner[tri[:,0]]],exclude)],np.uint32)
light=np.ascontiguousarray(lights,np.float32)
xyz=np.ascontiguousarray(verts,np.float32)
radiance=np.zeros((len(pts),3),np.float32)
print(f'Tracing {len(pts):,} samples against {len(indices):,} triangles',flush=True)
lib=cache/'light.so'
subprocess.run(['g++','-std=c++17','-O3','-fopenmp','-shared','-fPIC',str(Path(__file__).with_name('light.cpp')),'-o',str(lib),'-lembree4'],check=True)
bake=ctypes.CDLL(str(lib)).bake
ptr=ctypes.c_void_p
bake.argtypes=[ptr,ctypes.c_int]*4+[ptr,ctypes.c_int,ctypes.c_int]
bake.restype=None
bake(xyz.ctypes.data,len(xyz),indices.ctypes.data,len(indices),light.ctypes.data,len(light),pts.ctypes.data,len(pts),radiance.ctypes.data,1 if fast else 4,0)
def pack(x):return (np.sqrt(np.clip(x,0,1))*255+.5).astype(np.uint8)
def unorm(x):return (x*65535+.5).astype('<u2')
tex=np.zeros((height,width,3),np.uint8)
offset=len(flat)
for f,x,y,w,h in charts:
    im=radiance[offset:offset+w*h].reshape(h,w,3)
    offset+=w*h
    im=gaussian_filter(im,(.72,.72,0),mode='nearest')
    tex[y-border:y+h+border,x-border:x+w+border]=np.pad(pack(im/4),((border,border),(border,border),(0,0)),mode='edge')
Image.fromarray(tex).save(out/(name_arg+'-light.webp'),quality=94,method=4)
color=palette[faces[owner,1],:3].copy()
color[flat]*=radiance[:len(flat)]/4.
rgba=np.column_stack([pack(color),finish[owner].astype(np.uint8)])
# One compact interleaved buffer per assembly. COLOR_0.a selects a finish in
# the texture array, UV=(0,0) selects prelit vertex colors in the shader.
doc={'asset':{'version':'2.0','generator':'Blender / '+'Nino Theater'},'scene':0,'scenes':[{'nodes':[]}],
     'meshes':[],'nodes':[],'materials':[{'doubleSided':True,'name':'Theater'}],
     'accessors':[],'bufferViews':[],'buffers':[]}
payload=bytearray()
def view(arr,target,stride=0):
    while len(payload)%4:payload.append(0)
    info=dict(buffer=0,byteOffset=len(payload),byteLength=arr.nbytes,target=target)
    if stride:info['byteStride']=stride
    doc['bufferViews'].append(info)
    payload.extend(arr.tobytes())
    return len(doc['bufferViews'])-1
def acc(view,offset,count,kind,component,**opts):
    doc['accessors'].append(dict(bufferView=view,byteOffset=offset,count=count,type=kind,componentType=component,**opts))
    return len(doc['accessors'])-1
# Partition static assemblies on face boundaries, after lighting. Keep the
# complete corner stream (including chart seams) and all moving pivots intact.
static={'Lobby','House','Street','Stage','Arch','Storage','Dressing','Alley','Foyer','Seats','Lower','Upper'}
def batches():
    layers=area[owner[tri[:,0]]]
    for i,name in enumerate(names):
        ids=tri[layers==i]
        if name not in static:
            yield name,ids
            continue
        x,y,z=center[owner[ids[:,0]]].T
        size=8 if name in {'Street','Lower','Upper','Foyer','Alley'} else 6
        cell=np.floor((x+size/2)/size)+100*np.floor((z+1)/size)
        if name=='Lobby':cell+=10000*(y>3.3)
        for j,k in enumerate(np.unique(cell)):
            yield name if not j else f'{name}__{j}',ids[cell==k]

for i,(name,ids) in enumerate(batches()):
    keys,index=np.unique(ids.ravel(),return_inverse=True)
    n=len(keys)
    buf=np.empty((n,20),np.uint8)
    buf[:,:12]=verts[keys].copy().view(np.uint8).reshape(n,12)
    buf[:,12:16]=rgba[keys]
    buf[:,16:]=unorm(uv[keys]).view(np.uint8).reshape(n,4)
    vb=view(buf,34962,20)
    attrs=dict(POSITION=acc(vb,0,n,'VEC3',5126,min=verts[keys].min(0).tolist(),max=verts[keys].max(0).tolist()),
        COLOR_0=acc(vb,12,n,'VEC4',5121,normalized=True),TEXCOORD_0=acc(vb,16,n,'VEC2',5123,normalized=True))
    ib=view(index.astype('<u2' if n<65536 else '<u4'),34963)
    idx=acc(ib,0,len(index),'SCALAR',5123 if n<65536 else 5125)
    doc['scenes'][0]['nodes'].append(i)
    doc['nodes'].append(dict(name=str(name),mesh=i))
    doc['meshes'].append(dict(name=str(name),primitives=[dict(attributes=attrs,indices=idx,material=0)]))
while len(payload)%4:payload.append(0)
doc['buffers'].append({'byteLength':len(payload)})
raw=json.dumps(doc,separators=(',',':')).encode()
raw+=b' '*(-len(raw)%4)
with (out/(name_arg+'.glb')).open('wb') as file:
    file.write(struct.pack('<4sIIII',b'glTF',2,28+len(raw)+len(payload),len(raw),0x4e4f534a))
    file.write(raw)
    file.write(struct.pack('<I4s',len(payload),b'BIN\0'));file.write(payload)
props=json.loads((cache/'props.json').read_text())
rounded=lambda x:[round(float(v),4) for v in x]
meta={'art':[[a[0],*rounded(a[1:])] for a in props['art']],'lights':[rounded(l) for l in props['lights'] if l[8]>0]}
# Use the actual opaque rectangular faces as occluders. Never approximate
# doorways by a room bounding box or include animated leaves and fabric.
walls=[[],[]]
fixed=np.isin(area,[i for i,name in enumerate(names) if name in static-{'Street'}])
for f in np.flatnonzero(rect & fixed & (finish<16) & (np.minimum(lu,lv)>2.9)):
    points=verts[starts[f]:starts[f]+4]
    lo,hi=points.min(0),points.max(0)
    for i,(axis,side) in enumerate([(2,0),(0,2)]):
        if hi[axis]-lo[axis]>.0001 or hi[1]-lo[1]<3:continue
        # Reject rotated quads in the wall plane. Inset for quantization.
        if abs((hi[1]-lo[1])*(hi[side]-lo[side])-lu[f]*lv[f])>.001:continue
        walls[i].append(rounded([lo[axis],lo[side],hi[side],hi[1],lo[1]]))
# Join adjacent coplanar sections with identical heights before insetting.
for i,spans in enumerate(walls):
    merged=[]
    for plane,left,right,top,bottom in sorted(spans,key=lambda w:(w[0],w[3],w[4],w[1])):
        if merged and merged[-1][0]==plane and merged[-1][3:]==[top,bottom] and left<=merged[-1][2]:
            merged[-1][2]=max(merged[-1][2],right)
        else:merged.append([plane,left,right,top,bottom])
    walls[i]=[rounded([p,l+.02,r-.02,t-.02,b+.02]) for p,l,r,t,b in merged]
meta['walls']=walls
(out/'kino.json').write_text(json.dumps(meta,separators=(',',':')))
print('Exported',len(tri),'triangles,',len(names),'assemblies,',len(payload),'bytes')
