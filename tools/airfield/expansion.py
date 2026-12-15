"""Real perimeter cuts, inbound catwalks, cargo sectors and roll-up gates."""
from kit import *
from apron import fence
from vehicles import tactical_suv, tow_tug, fuel_bowser, cargo_truck

def lane(x,z,nx,nz,y):
    # Match entrance.ts. The last stretch starts in a screened side loading bay.
    path=layout['approach']
    half,run,bend=path['halfWidth'],path['run'],path['bend']
    side=math.copysign(1,x)*(-1 if z>=0 else 1)
    near,far=bend-half,bend+half
    end=run+1.36
    def block(mat,u,depth,h,w,d,t,bevel=0):
        a,b=x-nx*depth+nz*u*side,z-nz*depth-nx*u*side
        box(mat,a,b,y+h,d if nx else w,w if nx else d,t,bevel)
    group(('Helideck' if y>0 else 'Sublevel' if y<0 else 'Perimeter')+' Ingress')
    block('Gunmetal',0,far/2,-.125,2*half+.38,far,.25)
    block('Gunmetal',(half+end)/2+.095,bend,-.125,end-half-.19,2*half,.25)
    block('Armor',0,0,.17,2.64,.32,.34)
    block('Alloy',0,0,.37,2.82,.43,.09,.016)
    block('Ink',0,0,2.63,2.88,.38,.23)
    block('Ice',0,-.197,2.58,1.65,.02,.031)
    for s in [-1,1]:
        block('Armor',s*1.31,0,1.28,.18,.42,2.56,.02)
        block('Hazard',s*1.31,-.22,.36,.19,.025,.33)
        block('Alarm',s*1.31,-.22,2.26,.083,.04,.23)
        limit=near if s>0 else far
        block('Paint',s*1.29,limit/2,.011,.055,limit,.018)
        if y<0:
            block('Cement',s*(half+.08),limit/2,1.89,.22,limit,3.78)
        else:
            for h in (.27,1.09):block('Armor',s*half,near/2,h,.094,near,.09)
            for i in range(3):
                d=.64+i*2.06
                block('Ink',s*half,d,.58,.18,.16,1.16)
                block('Ice' if i%2 else 'Lamp',s*half,d,1.23,.15,.15,.14)
    # The U-shaped shelter is open on the inside of the bend. Its return wall
    # hides arrivals even from the adjacent windows and the roof above.
    block('Armor',-half-.075,bend,1.71,.19,2*half,3.42)
    block('Armor',(half+end)/2,near-.096,1.71,end-half,.192,3.42)
    block('Midnight',(end-half)/2,far+.08,1.71,end+half+.32,.16,3.42)
    block('Ink',end+.066,bend,1.71,.132,2*half,3.42)
    block('Gunmetal',(end-half)/2,bend,3.49,end+half+.42,2*half+.48,.22)
    if y<0:block('Cement',0,near/2,3.85,2*half+.42,near,.26)
    # Corrugated outside, lit ribbed interior and painted threshold.
    for i in range(10):
        block('Gunmetal',half+.15+i*.386,near-.196,1.64,.105,.07,3.27)
    for u in (-half,half):
        block('Ink',u,near,1.73,.186,.25,3.46)
        block('Hazard',u,near-.135,.88,.188,.034,1.76)
        for i in range(4):
            block('Ink',u,near-.16,.16+i*.44,.198,.035,.161)
        block('Lamp' if u>0 else 'Ice',u,near-.163,2.52,.087,.038,1.099)
    block('Ink',0,near,3.24,2*half,.26,.36)
    block('Ice',0,near,3.049,1.46,.21,.052)
    block('Ink',0,far-.086,1.62,3.14,.18,3.22)
    for j in range(13):
        block('Gunmetal',0,far-.25,.15+j*.201,2.96,.17,.13)
    block('Plasma',0,far-.21,2.94,2.53,.093,.052)
    for i in range(8):
        block('Hazard',-1.4+i*.39,near,.014,.19,.24,.022)


def shell():
    group('Perimeter')
    def wall(a,b,fixed,vertical,top):
        cuts=sorted(z if vertical else x for x,z,*_ in layout['windows']
                    if (x if vertical else z)==fixed and a<(z if vertical else x)<b)
        def section(l,r,h,t):
            u=(l+r)/2
            x,z=(fixed,u) if vertical else (u,fixed)
            w,d=(.36,r-l) if vertical else (r-l,.36)
            box('Cement',x,z,h+t/2,w,d,t)
            if h==0:
                box('Gunmetal',x,z,.53,w+.04,d+.04,1.06)
                box('Hazard',x,z,1.1,w+.05,d+.05,.063)
                n=max(1,round((r-l)/3.9))
                for j in range(n):
                    v=l+(j+.5)*(r-l)/n
                    x,z=(fixed,v) if vertical else (v,fixed)
                    box('Ink',x,z,3.39,.54 if vertical else 2.65,2.65 if vertical else .54,.34)
                    box('Ice',x,z,3.39,.56 if vertical else 2.16,2.16 if vertical else .56,.057)
        for u in cuts:
            section(a,u-1.3,0,top)
            section(u-1.3,u+1.3,2.69,top-2.69)
            a=u+1.3
        section(a,b,0,top)
    # The west loading docks have open mesh between the two breakable sections.
    wall(-22,-13,-30,True,7.2)
    wall(13,22,-30,True,7.2)
    box('Gunmetal',-30,0,5.22,.36,26,3.96)
    box('Ink',-30,0,3.22,.57,26,.29)
    for a,b in [(-13,-10.3),(-7.7,5.7),(8.3,13)]:fence((-30,a,0),(-30,b,0))
    box('Cement',-35,0,-.17,10,26,.32)
    for z in [-9,7]:
        label('Lamp','INBOUND   /   '+('A' if z<0 else 'B'),-29.69,z,3.47,2.82,.24,pi/2)
        for j in [-1,1]:
            box('Armor',-30,z+1.46*j,1.61,.49,.13,3.22)
            box('Lamp',-29.72,z+1.46*j,1.51,.065,.048,.92)
    for z in [-12,-5,2,11]:
        rod('Gunmetal',(-40.1,z,0),(-40.1,z,5.4),.093)
        box('Ink',-37,z,5.36,.2,1.43,.61)
        for i in range(4):box('Ice',-39.99,z-.54+i*.36,5.36,.035,.29,.46)
    for z in [-3,1,3]:
        box('Cases',-34,z,.81,2,1.96,1.62,.05)
        box('Hazard',-34,z,1.41,2.02,1.98,.092)
    wall(-22,-7.5,30,True,4.4)
    wall(-30,-4,22,False,7.2)
    wall(-30,-4,-22,False,7.2)
    wall(-4,30,-22,False,4.4)
    group('Roof')
    # Motor Pool roof (south) solid; Radar roof (north) leaves an open hatch over the Rooftop staircase (x=-10.8..-4.0, z=-15.75..-13.0)
    box('Midnight',-17,17.5,7.29,26,9,.18)
    box('Midnight',-17,-18.9,7.29,26,6.2,.18)
    box('Midnight',-20.4,-14.4,7.29,19.2,2.8,.18)
    for s in [-1,1]:
        for h in (3.76,4.15):rod('Vermilion',(-30,13*s,h),(-4,13*s,h),.144)
        for x in range(-28,-4,4):
            if s<0 and x>=-10:
                box('Gunmetal',x,-18.9,6.93,.29,6.2,.52)
                box('Lamp',x,-19.1,6.64,.25,2.4,.08)
            else:
                box('Gunmetal',x,17.5*s,6.93,.29,9,.52)
                box('Lamp',x,17.5*s,6.64,.25,2.4,.08)
    box('Midnight',-26,0,7.29,8,26,.18)
    box('Armor',13,-14.75,4.51,34,14.5,.22)
    for x in range(-2,30,4):
        box('Ink',x,-14.75,4.29,.48,14.5,.22)
        for z in [-10,-15,-20]:box('Ice',x,z,4.15,.32,2.41,.07)
    for h in (3.6,3.97):rod('Armor',(-4,-8.1,h),(30,-8.1,h),.14)
    for row in approaches():lane(*row)

def shutters():
    group('Gate3')
    for j in range(21):
        z=-1.25+j*.5
        box('Gunmetal',-4,z,2.89,.14,.067,5.78)
        box('Hazard',-4,z,.63,.151,.072,.27)
    for h in [.27,2.24,4.8,5.72]:box('Armor',-4,3.75,h,.24,10.5,.13)
    box('Ink',-4.16,3.75,1.51,.18,2.7,.87,.046)
    label('Paint','FLIGHT LINE',-4.26,3.75,1.66,2.24,.3)
    label('Lamp','03    /    750  PT',-4.26,3.75,1.31,1.54,.18)
    for z in (2.46,5.04):box('Alarm',-4.26,z,1.5,.04,.043,.74)
    for i in (3,4):
        x,z,w,d,cost=layout['gates'][i]
        s=-1 if z>0 else 1
        angle=pi if z>0 else 0
        group('Portal '+str(i+1))
        box('Cement',x,z,5.25,4,.38,3.9)
        box('Ink',x,z,3.49,4.54,.67,.55,.05)
        for j in [-1,1]:
            box('Ink',x+2*j,z,1.65,.22,.68,3.31)
            box('Lamp',x+2*j,z+.36*s,2.78,.093,.05,.61)
        label('Ice',layout['gateNames'][i],x,z+s*.35,3.48,2.94,.29,angle)
        group('Gate'+str(i+1))
        box('Midnight',x,z,1.61,w,.26,3.22)
        for j in range(13):box('Armor',x,z,.138+.246*j,w,.38,.212,.016)
        box('Ink',x,z+s*.22,1.62,3.45,.08,1.24)
        label('Paint',layout['gateNames'][i],x,z+s*.27,1.81,2.87,.39,angle)
        label('Lamp','RELEASE   /   %i PT'%cost,x,z+s*.27,1.34,2,.19,angle)
        for j in range(12):box('Hazard',x-1.76+.32*j,z+s*.2,.32,.15,.025,.32,rot=(0,.43,0))

def equipment():
    for i,(x,z,w,d,h) in enumerate(layout['equipment']):
        group('Ground systems '+str(i))
        if i==2:
            tactical_suv(x,z,pi,'01')
        elif i==3:
            tow_tug(x,z,pi)
        elif i==6:
            fuel_bowser(x,z,pi)
        elif i==7:
            cargo_truck(x,z,-pi/2)
        elif i==5:
            for a,b,r,mat in ((0,.58,2,'Armor'),(.58,3.24,1.51,'Vermilion'),(3.24,3.81,2,'Gunmetal')):
                rod(mat,(x,z,a),(x,z,b),r,24)
            for a in [.66,1.42,2.29,3.16]:rod('Plasma',(x,z,a),(x,z,a+.08),1.55,24)
            for j in range(12):
                u=x+1.69*math.cos(j*pi/6)
                v=z+1.69*math.sin(j*pi/6)
                rod('Ink',(u,v,.48),(u,v,3.48),.112)
        else:
            box('Cases',x,z,h/2,w-.11,d-.11,h,.09)
            for s in [-1,1]:
                for j in range(8):
                    box('Gunmetal',x+s*(w/2-.05),z+(j-3.5)*d*.117,h/2,.1,d*.06,h-.22)
                    box('Gunmetal',x+(j-3.5)*w*.117,z+s*(d/2-.05),h/2,w*.06,.1,h-.22)
                for a in [.18,h-.18]:
                    box('Armor',x,z,a,w,d,.14)
                    box('Lamp' if i>5 else 'Ice',x+s*w*.38,z-d*.503,a,.32,.035,.057)
            if i==1:
                rod('Ink',(x,z,h),(x,z,h+.06),.99,32)
                for j in range(6):
                    radius=.94-j*.15
                    rod('Ice' if j%2==0 else 'Radar',(x,z,h+.06+j*.006),(x,z,h+.066+j*.006),radius,32)
                for j in [-1,1]:
                    box('Ink',x+j*1.42,z,h+.46,.83,.36,.95,.045)
                    box('Radar',x+j*1.42,z+.2,h+.5,.73,.065,.67)
    group('Radar Racks')
    for u in [-27,-9.25,-6]:
        box('Ink',u,-21.67,1.56,2.35,.48,3.12,.046)
        for k in range(9):
            box('Armor',u,-21.4,.27+.31*k,2.2,.1,.25)
            for j in [-1,1]:
                box('Ice' if (k+j)%3 else 'Lamp',u+j*.86,-21.33,.27+.31*k,.18,.03,.064)
    group('Garage Markings')
    for z in [15.2,19.9]:
        for x in [-10,-23]:
            for j in [-1,1]:
                box('Paint',x+j*2,z,.008,.098,4.25,.014)
    group('Wayfinding')
    for title,x,z,a in [('04   /   RADAR',-23,-12.77,0),('05   /   MOTOR POOL',-21,12.77,pi)]:
        label('Paint',title,x,z,3.35 if x==-23 else 2.34,4,.58,a)
    label('Ice','OPERATIONS',-19.5,-21.77,2.56,5.42,.48,0)

def expansion():
    shell()
    shutters()
    equipment()
