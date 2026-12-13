"""Airfield Gate 01 • storm shelter and maintenance corridor."""
from kit import *

def beacon(x,z,h):
    box('Ink',x,z,h,.22,.38,.7,.03)
    box('Alarm',x-.115,z,h,.16,.32,.59,.03)
    for i in range(5):
        box('Gunmetal',x-.135,z,h-.28+.14*i,.18,.37,.028)

def gate(index,x,z):
    group('Portal '+str(index))
    top=layout['roof' if index==1 else 'bayRoof']
    box('Gunmetal',x,z,(top+3.14)/2,.7,4,top-3.14)
    for side in [-1,1]:
        dz=z+side*2.04
        box('Ink',x,dz,1.74,.91,.22,3.48,.03)
        box('Hazard',x-.47,dz,1.68,.04,.077,3.31)
        beacon(x-.56,dz,2.84)
    box('Ink',x,z,3.39,1,4.35,.49,.03)
    box('Alarm',x-.52,z,3.42,.08,3.8,.105)
    for i in [-1,1]:
        box('Alloy',x-.57,z+i*1.67,3.42,.06,.06,.17)
    group('Gate'+str(index))
    for side,title in [(-1,'GATE'),(1,'0'+str(index))]:
        dz=z+side
        box('Armor',x,dz,1.57,.64,1.99,3.14,.034)
        box('Gunmetal',x-.33,dz,1.56,.04,1.84,2.96)
        for h in [.29,2.61]:
            box('Ink',x-.36,dz,h,.05,1.62,.4)
            for i in range(4):
                box('Armor',x-.4,dz,h-.15+i*.1,.07,1.61,.045,rot=(0,-.21,0))
        label('Paint',title,x-.36,dz,1.81,1.6 if side<0 else 1.18,.66)
        box('Ink',x-.358,dz,1.08,.02,1.8,.23)
        for i in range(5):
            a=dz-.77+i*.36
            add('Hazard',[(x-.376,a,.966),(x-.376,a+.185,.966),(x-.376,a+.31,1.194),(x-.376,a+.125,1.194)],[(0,1,2,3)])
    label('Lamp','ACCESS   /   1 000',x-.37,z,.7,1.82,.14)

def banner(x,a,b,h):
    cable('Ink',(x,a,h),(x,b,h),.54,.021)
    for i in range(9):
        t=(i+.5)/9
        z=a+(b-a)*t
        y=h-2.16*t*(1-t)
        d=(b-a)/21
        add('Rose' if i%3 else 'Paint',[(x,z-d,y),(x,z+d,y),(x+.14,z,y-.88)],[(0,1,2)])
        if i%3:
            rod('Paint',(x-.015,z,y-.33),(x+.025,z,y-.33),.135,10)
            for sign in [-1,1]:
                rod('Paint',(x,z+sign*.055,y-.28),(x,z+sign*.11,y-.075),.045)

def hangar():
    group('Shell')
    for x,z,w,d,h in layout['walls']:
        box('Cement',x,z,h/2,w,d,h)
        box('Gunmetal',x,z,.6,w+.045,d+.045,1.2)
        box('Paint',x,z,1.24,w+.05,d+.05,.086)
    for i,(x,z,*_) in enumerate(layout['gates'][:2],1): gate(i,x,z)
    group('Wayfinding')
    label('Paint','01',-4.37,-5.37,2.44,1.66,1.35)
    label('Hazard','AIRFIELD',-4.37,-3.35,2.49,2.06,.55)
    label('Paint','GROUND   OPERATIONS',-4.37,-3.35,2.03,2.04,.13)
    for z in [-7.49,-7.04,-6.59]:
        for sign in [-1,1]:
            box('Hazard',-4.37,z,2.45+.26*sign,.025,.24,.64,rot=(-sign*.52,0,0))
    label('Paint','01   /   ARRIVALS',-3.62,-4.68,2.82,5.1,.7,pi/2)
    group('Gallery')
    box('Ink',-5.01,-7.24,3.82,1.73,11.5,.28)
    for z in [-12.82+i*1.39 for i in range(9)]:
        box('Armor',-5.86,z,4.51,.11,.107,1.25)
        rod('Gunmetal',(-5.8,z,3.7),(-4.31,z,3.07),.098)
    for h in [4.4,5.09]:
        rod('Hazard',(-5.86,-13,h),(-5.86,-1.5,h),.045)
    for z in [-12,-9,-6,-3]:
        box('Gunmetal',-4.41,z,5.55,.15,2.88,2.68,.04)
        for i in range(10):
            box('Ink',-4.5,z-1.27+.28*i,5.57,.04,.09,2.48)
        box('Lamp',-5.1,z,6.32,.4,1.48,.13)
    group('Breach')
    box('Gunmetal',-4,3.75,6.68,.8,10.5,1.04)
    for z,s in [(-1.5,1),(9,-1)]:
        box('Ink',-4,z,3.22,1.1,.32,6.44,.04)
        box('Hazard',-4.56,z,3.2,.04,.115,6.4)
        beacon(-4.67,z,3.35)
        for h,angle,length in [(.54,.45,2.05),(1.53,-.44,1.55),(2.23,.63,1.92),(4.8,-1.13,1.93)]:
            box('Oak',-4.26,z+s*.12,h,.19,length,.23,.015,rot=(angle*s,0,0))
            rod('Alloy',(-4.41,z+s*.12,h),(-4.34,z+s*.12,h),.041)
        for i in range(7):
            box('Pine',-4.6+rng.uniform(-1,1),z+s*rng.uniform(0,1.54),.065,.18,rng.uniform(.62,1.6),.095,rot=(0,.04,rng.uniform(-1.5,1.5)))
        for i in range(10):
            box('Armor',-4.13,z+s*i*.51,6.24,.52,.46,rng.uniform(.22,1.5),rot=(rng.uniform(-.31,.31),0,0))
    group('Roof')
    for x in [-27,-23,-15,-11,-7]:
        for y in [6.12,6.99]:
            box('Gunmetal',x,0,y,.21,26,.23)
            box('Armor',x,0,y-.12,.37,26,.052)
        for i in range(26):
            box('Armor',x,i-12.5,6.56,.118,1.34,.12,rot=(.72*(-1)**i,0,0))
        for z in [-9,-4,4,9]:
            box('Ink',x,z,5.86,.81,1.9,.32,.06)
            box('Lamp',x,z,5.69,.62,1.65,.05)
    for z,r in [(-6,.41),(-5.18,.27),(8,.28),(8.6,.18)]:
        rod('Vermilion' if z<0 else 'Armor',(-22,z,5.49),(-4,z,5.49),r,16)
        for x in range(-21,-3,2):
            rod('Alloy',(x,z,5.49),(x+.1,z,5.49),r+.053,16)
    for i in range(8):
        x=rng.uniform(-9,-4.5)
        cable('Ink',(x,-5,6),(x+1.4,8,6),rng.uniform(.38,1.37),rng.uniform(.024,.069))
    banner(-8.5,-13,-5.8,4.9)
    banner(-8.5,4,13,4.82)

def cladding():
    group('Cladding')
    for i in range(6):
        z=-7.63+i*1.02
        box('Armor',-4.36,z,.57,.04,.98,.94,.019)
        for h in [.2,.95]:
            rod('Ink',(-4.4,z+.36,h),(-4.37,z+.36,h),.026)
        box('Gunmetal',-4.367,z-.51,2.49,.013,.017,2.32)
    for z in [-12.7,-8.19,-1.56,9.14,12.76]:
        box('Ink',-3.54,z,3.46,.24,.37,6.91,.023)
        for i in range(11):
            box('Alloy',-3.4,z,.43+i*.59,.08,.22,.057)
        box('Alarm',-3.39,z,4.08,.055,.156,.54)
    for z in [-10,-6.36,-3.35,11]:
        box('Gunmetal',-3.59,z,5.69,.18,2.71,1.25,.033)
        for i in range(6):
            box('Ink',-3.48,z,5.24+.18*i,.06,2.58,.081)
        box('Lamp',-3.48,z,4.86,.05,1.6,.095)
    for h in [6.56,6.89]:
        rod('Armor',(-3.39,-13,h),(-3.39,13,h),.12)
    box('Gunmetal',9,-7.21,.57,25.99,.04,.98)
    for i in range(9):
        box('Gunmetal',-2.45+i*2.92,-7.26,2.16,.21,.16,4.32)
        box('Ice',-2.45+i*2.92,-7.15,3.46,.12,.076,.26)
    for x in [10,17,26]:
        box('Armor',x,-10.2,5,3.1,2.28,1.12,.079)
        for i in range(7):
            box('Ink',x,-9.04,4.61+.129*i,2.84,.052,.071)
    group('Gallery')
    for z in [-10.4,-9.22,-4.2]:
        box('Gunmetal',-5.05,z,4.52,1.01,1.08,1.17,.068)
        for b in [-.35,.35]:
            box('Alloy',-5.05,z+b,4.52,1.035,.048,1.19)
    for i in range(22):
        z=-12.5+.49*i
        for s in [-1,1]:
            rod('Armor',(-5.86,z,4),(-5.86,z+s*.48,5.09),.016,5)
