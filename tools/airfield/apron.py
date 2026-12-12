"""Cargo gear, apron perimeter, lighting towers and horizon silhouettes."""
from kit import *

def cases():
    for i,(cx,cz,w,d,height) in enumerate(layout['cargo']):
        group('Flight cases %02d'%i)
        for k in range(round(height/1.02)):
            for u in range(round(w/1.45)):
                for v in range(round(d/1.4)):
                    x,z,y=cx-w/2+.725+u*1.45,cz-d/2+.7+v*1.4,k*1.02
                    box('Cases',x,z,y+.52,1.398,1.35,.95,.075)
                    box('Ink',x,z,y+.76,1.405,1.36,.046,.015)
                    box('Armor',x,z,y+.94,1.41,1.36,.16,.04)
                    for sign in [-1,1]:
                        a=x+sign*.692
                        box('Ink',a,z,y+.43,.04,.45,.18)
                        box('Alloy',a+sign*.03,z,y+.46,.055,.38,.044)
                        for side in [-1,1]:
                            b=z+side*.52
                            box('Gunmetal',a,b,y+.51,.066,.107,1.02,.018)
                            box('Alloy',a+sign*.036,b,y+.74,.042,.16,.19,.014)
                            for h in [.12,.92]:
                                box('Ink',x+.613*sign,z+.603*side,y+h,.21,.165,.165,.025)
                    for u2 in [-1,0,1]:
                        box('Hazard',x-.704,z-.28+u2*.125,y+.22,.015,.085,.18,rot=(-.45,0,0))
    group('Blast bags')
    for x,z,w,d,h in layout['barricades']:
        if x==5: continue
        for j in range(3):
            for i in range(4):
                a,b,y=x+rng.uniform(-.045,.045),z-1.13+i*.745,.145+.28*j
                box('Canvas',a,b,y,.92,.753,.322,.115,rot=(.04,.035,rng.uniform(-.08,.08)))
                box('Oak',a,b,y,.93,.75,.026,.011)
    group('Broken asphalt')
    for i in range(165):
        x,z=rng.choice([(-4,-1.6),(-4,9),(8,-2),(10,4),(13,8)])
        x+=rng.gauss(0,1.03)
        z+=rng.gauss(0,.85)
        r=rng.uniform(.025,.25)
        box(rng.choice(['Soot','Cement','Ink','Oak']),x,z,.023,r*1.35,r,r*.66,
            rot=(rng.uniform(-.4,.4),.18,rng.uniform(0,pi)))
    for x,z in [(8,-2),(8.8,2),(11,5),(12,8)]:
        for i in range(7):
            box('Soot',x+rng.uniform(-1.2,1.2),z+rng.uniform(-.62,.62),.012,
                rng.uniform(1,4),rng.uniform(.12,.38),.009,rot=(0,0,rng.uniform(-.35,.15)))

def fence(a,b):
    a,b=Vector(a),Vector(b)
    count=round((b-a).length/3)
    for i in range(count+1):
        x,z,_=a.lerp(b,i/count)
        rod('Gunmetal',(x,z,0),(x,z,3.24),.08)
        if i%3==0: rod('Alarm',(x,z,3.24),(x,z,3.37),.07)
    for h,r in [(.24,.22),(.49,.047),(2.8,.047),(3.02,.017),(3.19,.017)]:
        rod('Armor',a+Vector((0,0,h)),b+Vector((0,0,h)),r)
    length=(b-a).length
    axis=(b-a).normalized()
    for side in [-1,1]:
        for i in range(-10,int(length*5)+1):
            t=i*.2
            lo=max(t,0)
            hi=min(t+1.82,length)
            def spot(v):
                return a+axis*v+Vector((0,0,1.64+side*((v-t)*1.27-1.15)))
            if hi>lo: rod('Gunmetal',spot(lo),spot(hi),.009,3)

def apron():
    group('Storm fence')
    for a,b in [(-4,12.7),(15.3,30)]:fence((a,22,0),(b,22,0))
    for a,b in [(-7.5,1.7),(4.3,22)]:fence((30,a,0),(30,b,0))
    group('Apron')
    # Split West tarmac slab around the Basement stairwell pit (x=-25.25..-22.35, z=-4.6..+5.4)
    for x,z,w,d in [
        (-27.625,0,4.75,44),(-21.675,0,1.35,44),(-23.8,-13.3,2.9,17.4),(-23.8,13.7,2.9,16.6),
        (6.5,0,47,44),(-19,-12,4,20),(-19,12,4,20),
    ]:
        box('Tarmac',x,z,-.125,w,d,.25)
    # Broad exterior airfield plain & runway skirt beyond the 60x44 fence (eliminates skybox void)
    group('Exterior Plain')
    for x,z,w,d in [(56,0,52,164),(-56,0,52,164),(0,52,60,60),(0,-52,60,60)]:
        box('Cement',x,z,-.26,w,d,.34)
    for i in range(9):
        box('Paint',36+i*4.6,8,.02,2.4,.22,.01)
        box('Paint',-16+i*6.5,31,.02,3.0,.24,.01)
    for x in (34,48):
        box('Hazard',x,-16,.02,.22,22,.01)
    group('Apron')
    for x in range(-28,30,4):
        if x not in (-24,-20):box('Ink',x,0,.001,.022,44,.002)
    for z in range(-20,22,4):
        if z:
            if -4.6<=z<=5.6:
                box('Ink',-27.7,z,.001,4.6,.022,.002)
                box('Ink',3.9,z,.001,52.2,.022,.002)
            else:
                box('Ink',0,z,.001,60,.022,.002)
    for z in [-1.3,7.7]:
        box('Hazard',-8,z,.005,17,.118,.004)
        box('Paint',-8,z+.17,.004,17,.04,.004)
    for i in range(12):
        box('Paint',-19+3.6*i,3.15,.004,1.7,.146,.007)
    for i in range(18):
        box('Hazard',-4.93,-1.34+.57*i,.008,.73,.32,.008,rot=(0,0,.48))
    for x in [1.1,1.46,19.45,19.81]:
        box('Paint',x,2.8,.005,.12,20,.007)
    for x in range(-3,22,3):
        for z in [-6.9,12.72]:
            box('Ink',x,z,.05,.49,.29,.1,.025)
            box('Ice',x,z,.11,.36,.17,.06)
    group('Airstrip horizon')
    for x,z in [(37,-5),(37,17),(-2,29),(16,-30),(-10,30)]:
        rod('Gunmetal',(x,z,0),(x,z,8.55),.19,8,.07)
        for k in range(2):
            for j in range(4):
                box('Ink',x,z+j*.5-.75,8+k*.44,.38,.485,.405)
                box('Lamp',x-.2,z+j*.5-.75,8+k*.44,.055,.37,.31)
    for i in range(38):
        a=2*pi*i/38
        x,z=58*math.cos(a),54*math.sin(a)
        h=rng.uniform(3,10)
        rod('Midnight',(x,z,-9),(x,z,h),12,7,1.1)
    x,z=36,-17
    rod('Gunmetal',(x,z,0),(x,z,10),2.3,10,1.4)
    for h,r,mat in [(10,3.1,'Ink'),(10.45,2.75,'Radar'),(11.45,3.25,'Gunmetal')]:
        rod(mat,(x,z,h),(x,z,h+(.99 if mat=='Radar' else .43)),r,10)
    rod('Armor',(x,z,11.9),(x,z,15),.085)
    rod('Alarm',(x,z,15),(x,z,15.3),.12)
    for i in range(10):
        a=i*pi/5
        rod('Ink',(x+2.76*math.cos(a),z+2.76*math.sin(a),10.4),
            (x+2.76*math.cos(a),z+2.76*math.sin(a),11.5),.09)
    for x,z in [(44,6),(36,29),(6,37),(-9,39)]:
        box('Gunmetal',x,z,1.6,9,16,3.3)
        rod('Armor',(x-4.6,z,3.1),(x+4.6,z,3.1),4.9,14)
        for i in range(6):
            box('Lamp',x-4.61,z-3+i*1.2,4,.05,.81,.28)

def skid():
    group('Impact trench')
    for sign in [-1,1]:
        for i in range(27):
            z=-2+i*.48
            x=8+(z+2)*.4167+sign*1.41
            r=rng.uniform(.24,.72)
            box('Soot',x,z,.024,r,.69,.033,rot=(0,0,-.38))
            box('Gunmetal' if i%4 else 'Ink',x,z,.068,r*.68,.46,rng.uniform(.08,.22),
                rot=(rng.uniform(-.45,.54),rng.uniform(-.45,.45),-.38))
            if i%5==0:
                box('Vermilion',x,z,.128,.14,.46,.048,rot=(.25,.1,-.32))
    # A detached piece of the striped wing torn from the port side.
    group('Spar')
    for x,z,h,w,d,t,mat in [(5,3.4,.51,.83,2.54,.15,'Alloy'),(5,3.95,.699,.86,.33,.17,'Vermilion'),
                             (5,4.34,.837,.88,.4,.16,'Gunmetal')]:
        box(mat,x,z,h,w,d,t,.03,(.336,0,0))
    for i in range(4):
        rod('Ink',(4.68+i*.205,4.31,.86),(4.65+i*.195,4.73,rng.uniform(.84,1.08)),.047)
