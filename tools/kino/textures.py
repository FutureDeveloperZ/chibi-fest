"""Generate a tileable 4-by-4 surface library. No downloaded material dependencies."""
from pathlib import Path
import numpy as np
import cv2
from PIL import Image
rng=np.random.default_rng(56175)
out=Path(__file__).resolve().parents[2]/'public/environment'
n=768
y,x=np.mgrid[:n,:n].astype(np.float32)/n
pi=np.pi
tau=2*pi
def noise(s,z=None):
    z=z or s
    grid=rng.normal(size=(z,s)).astype('f')
    return cv2.remap(grid,x*s,y*z,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
def fbm(s):return sum(noise(s*2**i)*.68**i for i in range(6))
def sm(x):return np.clip(x,0,1)
def line(t,w):
    d=abs((t+.5)%1-.5)
    return sm((w-d)*420)
def damage(count=40):
    im=np.zeros_like(x)
    for _ in range(count):
        p=rng.uniform(.11,.89,2)*n
        d=rng.normal(size=2)
        for j in range(rng.integers(6,25)):
            q=p+d*5+rng.normal(size=2)*3
            if q.min()<2 or q.max()>n-3:break
            cv2.line(im,np.int32(p),np.int32(q),float(rng.uniform(.25,.78)),1)
            p=q;d=d*.89+rng.normal(size=2)*.36
    return im
fine=noise(n)
rock=fbm(8)
patch=fbm(4)
dirt=sm((fbm(7)+fine*.17-1.37)*1.8)
grit=sm((fbm(18)-1.64)*2)
cracks=damage(66)
tiles=[]
def tile(a,r=1,g=1,b=1):
    tiles.append(np.uint8(sm(np.stack((a*r,a*g,a*b),2))*255))
# Cracked lime, quarter-sawn timber, woven velvet, tarnished brass.
tile(.86+.041*rock+.04*fine-.18*dirt-.066*grit-.49*cracks,1,1-.07*dirt,1-.16*dirt)
def timber(X,Y):
    w=Y+.013*noise(4,12)+.003*noise(8,21)
    return .8+.063*noise(5,85)+.052*noise(10,238)+.034*np.sin(132*tau*w)+.045*fine+.031*patch-.18*cracks
tile(timber(x,y))
tile(.86+.045*patch+.085*fine+.05*np.cos(x*tau*310)*np.cos(y*tau*310)-.095*dirt)
tile(.91+.044*rock+.034*fine-.24*grit-.18*dirt-.47*cracks,1,1-.18*grit,1-.25*grit)
# Worn two-color marble field with a small diamond at each corner.
def marble():
    return .88+.037*fbm(6)+.041*fine-.19*np.exp(-abs(np.sin(10*(y+x)+.73*rock+.6*patch))*16)-.075*dirt-cracks*.52
def grid(b):
    X=x*b;Y=y*b
    return X,Y,np.maximum(line(X,.011),line(Y,.011)),abs((X+.5)%1-.5)+abs((Y+.5)%1-.5)
X,Y,seam,diamond=grid(6)
tone=np.where((np.floor(X)+np.floor(Y))%2==0,.44,.94)
tone=np.where(diamond<.137,.27,tone)
tone=np.where((diamond<.17)&(diamond>=.137),.72,tone)
tile(marble()*tone*(1-.61*seam),1,1-.022*patch,1-.067*patch)
# Hand-laid, chipped clinker brick with exposed mortar.
Y=y*16+.024*rock+.009*fine
X=x*8+.5*(np.floor(Y)%2)+.02*rock
seam=np.maximum(line(X,.024),line(Y,.047))
v=rng.uniform(.58,.94,(16,8))[np.int32(np.floor(Y))%16,np.int32(np.floor(X))%8]
tile((v+.049*rock+.067*fine-.12*grit)*(1-seam)+seam*(.47+.05*fine),1,1+.27*seam,1+.46*seam)
# Scuffed planks. Offset end joints keep the stagger from forming a grid.
j=np.int32(y*16)
offset=rng.random(16)[j]
shade=rng.uniform(.76,1.12,(16,2))[j,np.int32(x*2+offset)%2]
tile(timber(x,y)*shade*(1-.59*np.maximum(line(y*16,.022),line(x*2+offset,.002))))
# Jacquard aisle runner.
X=x*8;Y=y*8
filigree=np.maximum(line(X+Y,.038),line(X-Y,.038))*.64
filigree+=.23*line(X+Y+.1,.017)+.23*line(X-Y+.1,.017)
tile(.77+.083*fine+.045*rock+filigree*.17-.14*grit,1,1+filigree*1.91,1+filigree*.35)
# Relief wallpaper with leaves and slender stems.
a=np.cos(tau*x*6);b=np.cos(tau*y*4)
motif=sm((np.sin(tau*(y*4+.3*a))**2+a*b-.44)*6)
tile(.74+.044*rock+.04*fine+motif*.14-.19*dirt-.27*cracks,1,1+.16*motif,1-.03*motif)
tile(.86+.054*rock+.059*fine-.071*dirt-.43*damage(29))
tile(marble())
tile(.78+.061*rock+.067*fine+.03*noise(7,450)-.084*grit-.23*dirt-.34*cracks,1,1-.17*dirt,1-.33*dirt)
# Columns of broken type, underlined headings and photographs for loose papers.
X,Y=x*3,y*56
ink=(line(Y,.28)*sm((X%1-.08)*88)*sm((.91-X%1)*88)*sm((noise(220,66)+1.4)*2))
ink=np.where((y>.8)&(y<.955)&(x>.36)&(x<.63),.72+.11*rock,ink)
tile(.91-.49*ink+.043*rock+.04*fine)
tile(.76+.062*rock+.048*patch+.071*fine-.14*grit-.66*cracks)
tile(.93+.02*rock+.038*fine-.24*grit-.093*dirt-.29*damage(43))
X,Y,seam,d=grid(16)
tile((.83+.06*fine+.043*rock-.22*grit-.13*dirt-.42*cracks)*(1-.51*seam))
atlas=np.concatenate([np.concatenate(tiles[i:i+4],axis=1) for i in range(0,16,4)],axis=0)
Image.fromarray(atlas).save(out/'kino-surfaces.webp',quality=89,method=5)
# Low frequency water damage, a separate peeling paint mask and oxidized edges.
# Shared with Airfield so both maps use the same material response to wear.
stains=fbm(4)*.52+fbm(16)*.19
lath=fbm(3)*.82+np.abs(noise(24,6))*.19+noise(180)*.069
grain=sm(.49+.19*rock+.07*fine)
fissure=sm(damage(115)+.4*damage(87))
wear=np.uint8(np.stack([sm(.5+stains*.26),sm(.49+lath*.21),sm(.24+.33*grain+.56*fissure)],2)*255)
Image.fromarray(wear).save(out/'patina.webp',quality=96,method=5)
