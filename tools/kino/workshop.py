"""Theater workshop. Coordinates are x, z, elevation in game metres."""
import sys, json, math, random
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from kit import box, rod, add, cable, group, palette, material, collection, flush, root
import kit
from mathutils import Vector, Euler
from math import pi, cos, sin, atan2, hypot, sqrt
cfg=json.loads((root/'packages/simulation/kino.json').read_text())
H=cfg['gallery']
rng=random.Random(501)
sides=(-1,1)
tau=2*pi
# Surface keys match the finish tiles in textures.py.
def finishes():
    for tile,swatches in enumerate([
      'Plaster:cbb8a0 Ash:89918a Dust:958774 Cream:e3d6b0 Military:5b7065 Blue:45505a Carbon:21232a Ochre:a47540',
      'Oak:865239 Mahogany:5b2821 Birch:c18b58 Ebony:36242a Timber:66473b',
      'Velvet:ad1730 Wine:4b1a67 Plum:37154b Curtain:991b2a Cloth:9b8470',
      'Brass:e2a751 Bronze:956037 Iron:464143 Tin:b3ac96 Wire:23262a Rust:995339 Jade:338379',
      'Tile:f1eadd',
      'Brick:c47d5e GreyBrick:978678',
      'Parquet:ae7951',
      'Carpet:672393 Faded:554064',
      'Damask:aa8697 Teal:5b607d',
      'Leather:983238 LeatherDark:432a29',
      'Marble:ddc99e Onyx:564e4b',
      'Steel:888477 Petrol:385059 Oxide:6b4735',
      'Paper:dec595 Newspaper:b4a67d',
      'Gravel:b4a699',
      'Paint:ebe6c6 Red:ae1d24 Green:3c9963 Sky:2995ad Yellow:e7a633 Grape:684379 Iris:7637bc Ivory:dfdfed Slate:3d475e Night:202336 Black:242427',
      'Mosaic:ced6cc',
      'Violet:c198ff Bloom:9348ff GoldLight:ffc169 Hot:ffe5ab Frost:b6e7ff Signal:ff4927 Radium:4beaff White:fff5da Neon:76ffad Pink:fd81d7 Glass:78a2ae Deep:426478'
    ]):
        for word in swatches.split():
            name,color=word.split(':')
            material(name,color,.36 if tile in (3,4,10,11,14) else .82,.57 if tile in (3,11) else .02,2 if tile==16 else 0)
            palette[name]['tile']=tile

def light(x,z,y,color,power,size=.28,halo=0):
    # Store luminaire position and radiance with the editable Blender lights.
    data=bpy.data.lights.new('Practical','POINT')
    data.color=color
    data.energy=power*19
    data.shadow_soft_size=size
    ob=bpy.data.objects.new('Light '+kit.section,data)
    ob.location=(x,-z,y)
    ob['halo']=halo
    collection('Lighting').objects.link(ob)
    return ob
warm=(1,.51,.22)
cold=(.33,.63,1)
ivory=(1,.74,.45)
ice=(.16,.82,1)
red=(1,.08,.025)

def ring(mat,x,z,y,r,thick,h,n=32):
    # Small trim rings and repeated teleporter inlays sit well below eye level.
    if r<.25:n=min(n,8)
    elif r<.72:n=min(n,16)
    elif kit.section in ('LobbyPad','StagePad','Return'):n=min(n,32)
    # Hollow extrusion with a true inner wall.
    vs=[];fs=[]
    for j in range(n):
        a=j*tau/n
        for radius,level in [(r,y-h/2),(r,y+h/2),(r-thick,y+h/2),(r-thick,y-h/2)]:
            vs.append((x+radius*cos(a),z+radius*sin(a),level))
        for k in range(4):
            a=j*4;b=((j+1)%n)*4
            fs.append((a+k,b+k,b+(k+1)%4,a+(k+1)%4))
    add(mat,vs,fs)

def lathe(mat,x,z,y,profile,n=16):
    vs=[];fs=[]
    for j,(r,h) in enumerate(profile):
        for i in range(n):
            a=tau*i/n
            vs.append((x+r*cos(a),z+r*sin(a),y+h))
            if j:
                a=(j-1)*n+i;b=(j-1)*n+(i+1)%n
                fs.append((a,b,b+n,a+n))
    fs.extend([tuple(range(n)),tuple(range(len(vs)-n,len(vs)))])
    add(mat,vs,fs)

def globe(mat,x,z,y,r,n=10,sy=1):
    if r<=.085:
        # A six-sided lamp with two latitude bands keeps the luminous silhouette.
        lathe(mat,x,z,y,[(r*.32,-r*sy),(r,0),(r*.32,r*sy)],min(n,6))
        return
    lathe(mat,x,z,y,[(r*cos(a),r*sy*sin(a)) for a in (-1.49,-.9,-.34,.34,.9,1.49)],n)

def arc(mat,cx,z,y,rx,ry,t,depth,start=0,end=pi,n=24):
    vs=[];fs=[]
    for j in range(n+1):
        a=start+(end-start)*j/n
        for r,d in [(0,-1),(0,1),(t,1),(t,-1)]:
            vs.append((cx+(rx+r)*cos(a),z+depth*d*.5,y+(ry+r)*sin(a)))
        if j:
            a=(j-1)*4
            for k in range(4): fs.append((a+k,a+(k+1)%4,a+4+(k+1)%4,a+4+k))
    fs.extend([(0,1,2,3),(4*n,4*n+1,4*n+2,4*n+3)])
    add(mat,vs,fs)

# An oriented footprint is recorded for every framed print and sconce. The
# authoring pass rejects intersecting wall fixtures before exporting anything.
mounts=[]
def mounted(kind,f,u,v,y,w,d,h):
    x,z,y=f.p(u,v,y)
    a,b=(d,w) if f.nx else (w,d)
    mounts.append((kind,(x,z,y),(a,b,h)))

def check_mounts():
    conflicts=[]
    for i,(kind,a,span) in enumerate(mounts):
        for other,b,size in mounts[i+1:]:
            if 'art' not in (kind,other):continue
            if all(abs(x-y)<(w+t)/2+.024 for x,y,w,t in zip(a,b,span,size)):
                conflicts.append(f'{kind} {a} and {other} {b}')
    if conflicts:raise ValueError('Framed artwork intersections:\n'+'\n'.join(conflicts))
    print('Checked',sum(k=='art' for k,_,_ in mounts),'frames against',len(mounts),'mounted fixtures')

class Face:
    """Local coordinates are right, out from the wall, up."""
    def __init__(self,x,z,y=0,nx=0,nz=1):
        self.x,self.z,self.y,self.nx,self.nz=x,z,y,nx,nz
        self.angle=atan2(nx,nz)
    def p(self,u,v,h):
        return self.x+u*self.nz+v*self.nx,self.z-u*self.nx+v*self.nz,self.y+h
    def b(self,mat,u,v,h,w,d,t,bevel=0,tilt=0):
        box(mat,*self.p(u,v,h),w,d,t,bevel,(0,tilt,-self.angle))
    def r(self,mat,a,b,r,n=8,end=None):
        rod(mat,self.p(*a),self.p(*b),r,n,end)
    def dot(self,mat,u,v,h,r,n=10):
        self.r(mat,(u,v-.02,h),(u,v+.02,h),r,n)
    def type(self,mat,title,u,v,h,w,t,serif=False):
        font=bpy.data.curves.new(title,'FONT')
        font.body=title
        font.align_x='CENTER';font.align_y='CENTER'
        font.resolution_u=3
        path=Path('/usr/share/fonts/TTF/DejaVu'+('Serif' if serif else 'Sans')+'Condensed-Bold.ttf')
        if path.exists():font.font=bpy.data.fonts.load(str(path),check_existing=True)
        font.materials.append(palette[mat])
        ob=bpy.data.objects.new(title,font)
        collection(kit.section).objects.link(ob)
        x,z,y=self.p(u,v,h)
        ob.location=(x,-z,y)
        bpy.context.view_layer.update()
        ob.scale=(w/max(.001,ob.dimensions.x),t/max(.001,ob.dimensions.y),1)
        ob.rotation_euler=(pi/2,0,self.angle)
        return ob
    def frame(self,mat,u,v,h,w,t,r=.06,d=.08):
        for s in sides:
            self.b(mat,u+s*(w-r)*.5,v,h,r,d,t)
            self.b(mat,u,v,h+s*(t-r)*.5,w-2*r,d,r)
    def art(self,index,u,v,h,w,t):
        mounted('art',self,u,v+.038,h,w+.22,.196,t+.22)
        self.b('Ebony',u,v,h,w+.22,.11,t+.22)
        self.frame('Brass',u,v+.052,h,w+.19,t+.19,.075,.08)
        self.frame('Bronze',u,v+.075,h,w+.05,t+.05,.024,.05)
        # A full-bleed detail plane is rendered with the original gallery atlas.
        mesh=bpy.data.meshes.new('Gallery canvas')
        mesh.from_pydata([(-w/2,0,-t/2),(w/2,0,-t/2),(w/2,0,t/2),(-w/2,0,t/2)],[],[(0,1,2,3)])
        uv=mesh.uv_layers.new()
        cols=4 if index<4 else 2
        for i,(a,b) in enumerate([(0,0),(1,0),(1,1),(0,1)]):
            uv.data[i].uv=((index%cols+.009+.982*a)/cols,(1-index%4//cols+.009+.982*b)/2)
        mesh.materials.append(artwork('kino-gallery' if index<4 else 'kino-portraits'))
        ob=bpy.data.objects.new('Print %02d'%index,mesh)
        ob.rotation_euler.z=self.angle
        collection(kit.section).objects.link(ob)
        x,z,y=self.p(u,v+.079,h);ob.location=(x,-z,y)
        ob['print']=[index,w,t,self.angle]
        ob.empty_display_size=.1

def sconce(face,u,y,blue=False):
    mounted('sconce',face,u,.15,y,.31,.315,.83)
    face.b('Bronze',u,.05,y,.31,.14,.83,.035)
    face.b('Brass',u,.125,y,.23,.08,.65)
    face.b('Frost' if blue else 'Hot',u,.201,y,.22,.16,.54,.035)
    for j in (-1,0,1):
        face.b('Brass',u+j*.092,.284,y,.019,.022,.59)
    for s in sides:
        face.b('Bronze',u,.18,y+s*.285,.29,.29,.07,.016)
        face.b('Brass',u,.18,y+s*.35,.21,.23,.058,.014)
    light(*face.p(u,.43,y),cold if blue else warm,2.45,.21,1.8)

def pendant(x,z,top,h,r=.43,blue=False):
    rod('Wire',(x,z,top),(x,z,h+.16),.022,6)
    lathe('Iron',x,z,h,[(r,0),(r,.045),(r*.42,.21),(.08,.24),(.08,.34)])
    lathe('Frost' if blue else 'Hot',x,z,h,[(.08,-.085),(r*.83,-.03),(r*.83,0)])
    light(x,z,h-.2,cold if blue else warm,8,.31,2.2)

def wainscot(f,w,height=1.22):
    mounted('wall trim',f,0,.14,height+.04,w,.28,.086)
    f.b('Ebony',0,.026,height/2,w,.1,height)
    count=max(1,round(w/1.37))
    for i in range(count):
        a=(i+.5)*w/count-w/2
        f.b('Mahogany',a,.08,height/2,w/count-.07,.028,height-.23)
        f.frame('Oak',a,.102,height/2,w/count-.2,height-.41,.044,.039)
    for y,h,mat,d in [(.08,.16,'Ebony',.25),(.19,.03,'Bronze',.26),(height-.12,.06,'Oak',.19),(height,.11,'Mahogany',.28),(height+.07,.024,'Brass',.26)]:
        f.b(mat,0,d*.5,y,w,d,h)

def rubble(x,z,y=0,r=1,count=16):
    for i in range(count):
        a=rng.random()*tau; d=rng.random()*r
        xx=x+cos(a)*d;zz=z+sin(a)*d
        size=rng.uniform(.045,.24)*(1-.6*d/r)
        pts=[]
        for j in range(5):
            q=tau*j/5;s=size*rng.uniform(.43,1.08)
            pts.append((xx+s*cos(q),zz+s*sin(q),y+.003))
        pts.append((xx,zz,y+size*rng.uniform(.36,.91)))
        add(rng.choice(['Ash','Dust','Cream','Timber','Brick']),pts,[(0,1,2,3,4)]+[(k,(k+1)%5,5) for k in range(5)])
    for i in range(3):
        box('Timber',x+rng.uniform(-r,r),z+rng.uniform(-r,r),y+.045,rng.uniform(.23,.87),rng.uniform(.04,.13),.064,0,(0,.048,rng.random()*pi))

def litter(x,z,w,d,y=0,count=24):
    for i in range(count):
        a=rng.random()*pi
        t=rng.uniform(.1,.28)
        box('Newspaper' if i%3 else 'Paper',x+rng.uniform(-w,w)/2,z+rng.uniform(-d,d)/2,y+rng.uniform(.006,.016),t,t*1.33,.002,0,(.01,0,a))

def artwork(file):
    if file in bpy.data.materials:return bpy.data.materials[file]
    m=bpy.data.materials.new(file)
    m.use_nodes=True
    node=m.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=bpy.data.images.load(str(root/'public/environment'/(file+'.webp')),check_existing=True)
    node.location=(-470,160)
    m.node_tree.links.new(node.outputs['Color'],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    m['tile']=18 if file=='kino-industry' else 17
    return m

def hanging(f,u,v,h,w,t):
    """A torn, pleated textile. UVs and attachment bar remain editable in Blender."""
    mounted('pennant',f,u,v,h-t/2,w,.18,t)
    f.r('Brass',(u-w*.61,v,h),(u+w*.61,v,h),.048)
    for k in sides:globe('Brass',*f.p(u+k*w*.615,v,h),.087,8)
    vs=[];fs=[];uv=[]
    cols,rows=36,12
    phase=rng.random()*2
    tears=[rng.uniform(0,.061)+(rng.uniform(.07,.2) if rng.random()<.12 else 0) for _ in range(cols+1)]
    for j in range(rows+1):
        for i in range(cols+1):
            a=i/cols;b=j/rows
            rip=tears[i]*max(0,(b-.75)*4)
            pleat=1-.68*math.exp(-((b-.49)/.13)**2)
            fold=w*(pleat*(.024*sin(26*a+.38*b+phase)+.006*cos(a*53-b*2))+.048*b*b+.017*sin(a*6+b*3))
            x,z,y=f.p(u+(a-.5)*w+.055*b*sin(b*3+phase),v+fold,h-(b-rip)*t-.09*sin(a*pi))
            vs.append((x,-z,y));uv.append((a,1-b+rip))
            k=len(vs)-1
            if i and j:fs.append((k-cols-2,k-1,k,k-cols-1))
    mesh=bpy.data.meshes.new('Missilis • woven silk')
    mesh.from_pydata(vs,[],fs)
    coords=mesh.uv_layers.new()
    for loop in mesh.loops:coords.data[loop.index].uv=uv[loop.vertex_index]
    mesh.materials.append(artwork('missilis'))
    ob=bpy.data.objects.new(mesh.name,mesh)
    collection(kit.section).objects.link(ob)
