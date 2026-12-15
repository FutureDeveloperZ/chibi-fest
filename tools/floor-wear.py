"""World-space traffic and leak masks. Each texture spans a 64 m square.
The game combines these neutral intensity maps with detail in the surface shader."""
from pathlib import Path
import numpy as np
from PIL import Image
import cv2, math
root=Path(__file__).resolve().parents[1]
rng=np.random.default_rng(315)
S=32
N=S*64
def point(x,z):
    return int(N/2+x*S),int(N/2+z*S)
def path(a,b):
    x,z=a
    dx,dz=b[0]-x,b[1]-z
    length=math.hypot(dx,dz)
    dx/=length;dz/=length
    return (lambda u,v:point(x+dx*u-dz*v,z+dz*u+dx*v)),length

def prints(a,b):
    pos,length=path(a,b)
    for i,d in enumerate(np.arange(0,length,.632)):
        v=(-1)**i*.124+rng.normal(0,.034)
        u=d+rng.normal(0,.037)
        k=int(rng.uniform(98,201)*(1-d/(length*1.61)))
        # Separated heel, sole and tread ridges.
        for du,half,w in [(-.088,.047,3),(.014,.057,1),(.076,.069,1),(.118,.052,1)]:
            cv2.line(art,pos(u+du-.018,v-half),pos(u+du+.01,v+half),k,w,cv2.LINE_AA)

def tread(a,b,half,fade=1):
    pos,length=path(a,b)
    for s in [-1,1]:
        v=half*s
        for t in np.arange(0,length,.103):
            k=int(rng.uniform(74,167)*fade*(.64+.37*math.cos(t*.966)))
            for j in [-1,1]:
                cv2.line(art,pos(t,v),pos(t+.056,v+j*.145),k,2,cv2.LINE_AA)
        for z in [-.142,-.044,.044,.142]:
            cv2.line(art,pos(0,v+z),pos(length,v+z),int(54*fade),1,cv2.LINE_AA)

def leak(x,z,r,stain=1):
    for i in range(66):
        a,b=rng.normal(0,r*.43,2)
        d=math.hypot(a,b)
        rad=max(1,int(r*S*rng.uniform(.004,.46)*math.exp(-d/r*2)))
        k=int(stain*rng.uniform(69,202)*math.exp(-d/r))
        cv2.circle(art,point(x+a,z+b),rad,k,-1,cv2.LINE_AA)
    for _ in range(7):
        a,b=rng.normal(0,r*.18,2)
        cv2.circle(art,point(x+a,z+b),int(r*S*rng.uniform(.126,.329)),int(rng.uniform(114,212)*stain),-1,cv2.LINE_AA)

def save(name):
    grain=rng.uniform(.4,1,(N,N)).astype('f')
    marks=(art*.74+cv2.GaussianBlur(art,(5,5),1)*.26)*grain
    marks+=cv2.GaussianBlur(art,(39,39),7)*.36
    Image.fromarray(np.uint8(255-np.clip(marks,0,255))).save(root/'public/environment'/(name+'-wear.webp'),quality=94,method=5)

art=np.zeros((N,N),np.uint8)
for a,b in [((-5.9,24.63),(-3,20.41)),((-3,20.41),(-.61,14.1)),((5.8,24.79),(7.2,20.69)),((11.61,18.85),(6.42,23.6)),((16.62,15.62),(8.41,13.68)),((-16.62,15.19),(-10.4,19.93)),((.32,10.48),(-.72,.36)),((-.42,-9.75),(-7.52,-10.84)),((0,-19.38),(4.83,-21.22)),((25.71,-14.04),(19.53,-23.56)),((-17.44,-22.38),(-23.48,-18.64)),((-25.59,-2.38),(-22.88,-9.95)),((22.11,-10.66),(24.43,-3.21)),((19.64,10.38),(24.06,13.84)),((-28.18,16.48),(-22,13.63))]:prints(a,b)
tread((-26.15,2.49),(-25.41,-8.51),.94)
for x,z,r in [(-3.16,16.63,1.58),(2.62,19.25,1.43),(9.45,20.5,1.12),(-8.72,20.58,1.62),(3.85,11.92,1.17),(-1.13,19.476,.69),(6.61,24.48,1.67),(-6.47,24.53,1.97),(-26.38,1.96,2.4),(-22.7,-.71,1.5),(-17.56,-4.52,2.67),(-20.43,-10.4,1.98),(1.96,2.64,1.11),(-2.73,-6.34,1.62),(-10.06,-11.26,2.86),(9.67,-5.43,2.02),(4.36,-19.86,2.48),(-5.61,-22.44,1.89),(25.43,-12.13,1.59),(-21.58,-21.42,1.68),(-17.96,17.69,1.42),(27.89,-3.54,2.5),(-27.65,16.05,2.5),(27.82,16.25,1.91),(1.42,-29.96,.95)]:leak(x,z,r)
save('kino')
art[:]=0
for x,z,r in [(-10.51,-2.16,1.69),(-8.06,4.41,1.09),(-4.13,-1.06,2.87),(-3.81,7.73,3.18),(-23.45,17.31,3.71),(-10.51,15.81,2.63),(-17.89,-16.49,1.09),(8.51,5.12,3.62),(7.84,-.52,2.91),(11.23,3.78,3.62),(14.61,10.53,2.82),(21.65,12.03,1.83),(19.43,-12.26,2.49),(-16.87,.73,1.57),(-20.19,-9.15,.86)]:leak(x,z,r)
for a,b in [((-9,-.51),(5,1.68)),((-12.84,7.17),(4.41,5.71)),((-23.03,19.84),(-21.73,12.26)),((-10.41,19.8),(-11.93,8.11)),((-1.42,1.1),(26.97,1.18)),((8,10.42),(28,13.21))]:tread(a,b,.863)
for a,b in [((-17.04,-12.5),(-13.21,-2.33)),((-16.82,1.42),(-5.08,3.81)),((6.45,4.38),(.31,1.33)),((-28.57,7.27),(-22.63,9.61)),((11.05,-19.23),(15.07,-10.09)),((-13.62,13.14),(-8.63,6.31))]:prints(a,b)
save('airfield')
