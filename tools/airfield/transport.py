"""Airfield-specific light placement, shader finish indices and batching."""
from kit import *
from lighting.extract import extract

def illumination():
    """Local emitters mounted just outside their housings, in metres."""
    def light(name,x,z,y,tint,energy,radius=.43):
        emit=bpy.data.lights.new(name,'POINT')
        emit.color=tint
        emit.energy=energy*19
        emit.shadow_soft_size=radius
        ob=bpy.data.objects.new(name,emit)
        ob.location=(x,-z,y)
        collection('Practical lights').objects.link(ob)
    cool=(.19,.69,1)
    blue=(.24,.4,1)
    amber=(1,.48,.19)
    warm=(1,.72,.47)
    red=(1,.025,.035)
    violet=(.77,.14,1)
    for x in [-27,-23,-15,-11,-7]:
        for z in [-9,-4,4,9]:
            light('Hangar flood',x,z,5.37,warm if z<0 else (.45,.68,1),5.85,.88)
    for i,(x,z,*_) in enumerate(layout['gates']):
        if i<2:
            for sign in (-1,1):
                light('Blast door',x-.96,z+sign*1.88,2.89,red,4.7)
            light('Header',x-.88,z,3.16,red,4,.68)
        elif i==2:
            for v in (-1.48,8.94):light('Flight line',x-1.04,v,3.39,red,6.7)
            light('Moonlight',x+.66,z,4.59,blue,14,1.3)
        elif i<5:
            light('Roller',x,z+(-.94 if z>0 else .94),2.87,cool,5.5)
        else:light('Stair gate',x-.48,z-.51,2.65,amber,4.2)
    for z in (-4.57,-2.48):
        light('Apron stencil',-5.34,z,3.44,warm,2.14,.41)
    for z in (-10,-6,-2,2,6,10):
        light('Arrival lamps',-31.5,z,3.22,cool,8.42)
    for z in (-9,7):
        light('Inbound',-29.5,z+1.76,1.94,amber,3.47)
    for s in (-1,1):
        for j in range(5):
            z=-3.8+j*2.1
            light('Basement steps',-23.8+s*1.11,z,1.48-(z+4.6)*.5,cool if not j%2 else warm,1.38,.18)
    for i in range(5):
        x=-13.8+i*2.15
        light('Roof steps',x,-15.14,1.65+(x+14.8)*7.4/10.4,warm if i%2 else cool,2.1,.2)
    for z in (-17.5,17.5):
        for x in (-28,-24,-20,-16,-12,-8):
            light('Overhead rail',x,z,6.17,cool if z<0 else warm,6.2,.81)
    for x in (-27,-21,-16.5,-10,-6):
        light('Station',x,-20.91,2.85,cool,4.8)
    light('Radar screen',-17,-16.32,1.84,cool,5.72)
    light('Telemetry',-18.8,-20.54,4.71,cool,7.68,1.05)
    for x in (-23,-10):
        for s in (-1,1):light('Service rail',x+s*2.7,20.85,2.03,amber,6.89,.6)
        light('Inspection',x,18.35,4.98,(1,.71,.4),10,.84)
    for x in range(-2,30,4):
        for z in (-10,-15,-20):
            light('Clean room',x,z,3.86,(.51,.89,1) if x<6 else (.38,.56,1),5.43,.84)
    for x in [1,10,16,22,28]:
        light('Monitor',x,-8.46,2.18,cool if x<6 else violet,2.68)
    for x,z,tint,power in [(-23,-11.06,cool,6.92),(12,-20,violet,11.2),(19,-15.7,violet,7),
            (16.82,-15.72,violet,4.69),(21.19,-15.72,violet,4.69),(19,-17.86,violet,3.7),
            (19,-13.54,violet,3.7),(-1,-20.46,amber,4.5),(18,20.61,cool,3.5)]:
        light('Process',x,z,1.83,tint,power)
    for z in (-6.58,12.35):
        for x in range(-3,22,3):
            light('Taxi',x,z,.36,cool,.74,.26)
    for x,z,dx,dz,y in approaches():
        light('Breach',x+dx*.64,z+dz*.64,y+2.24,cool,2.7)
        light('Catwalk',x-dx*3.8,z-dz*3.8,y+2.44,blue,3.72)
        bend=layout['approach']['bend']
        side=math.copysign(1,x)*(-1 if z>=0 else 1)
        light('Dock',x-dx*bend+dz*side,z-dz*bend-dx*side,y+2.71,violet,4.7)
    for x,z in [(37,-5),(37,17),(-2,29),(16,-30),(-10,30)]:
        light('Tower',x-1,z,7.72,warm,41.2,1.32)
    for x,z,h,p in [(8.64,5.03,1.62,10.7),(9.5,6.15,1.4,5.86),(7.41,4.43,.41,3.24)]:
        light('Airframe fire',x,z,h,(1,.161,.024),p)
    for x in (-14,-8,-2,4):
        for z in (-6,0,6):
            light('B1 luminaire',x,z,-1.27,cool if z else violet,7.53,.72)
    for x in (-11.65,-4.35):
        for z in (-4.5,4.5):
            tint=red if x>-6 and z<0 else violet
            light('Quarantine tube',x,z,-2.82,tint,7.02)
            light('Sample tray',x,z,-4.22,cool,3.76,.57)
    for z in (-11,-8,-5,5,8,11):
        light('Pressure lock',5.12,z,-2.48,red,2.85)
    for z in (-12.64,12.64):
        for x in (-19,-10,-3,4):light('Egress',x,z,-2.89,cool,2.05)
    for y in (0,-5,7.4):
        light('Lift',-16.12,0,y+2.54,cool,6.78)
        light('Shaft',-18.98,0,y+2.35,warm,4)
    for i in range(8):
        a=pi*i/4
        light('Landing light',-8+5.28*math.cos(a),5.28*math.sin(a),7.62,cool,1.58,.12)
    light('Control tower',.04,-6.48,10.1,cool,6.49)

def identify(ob):
    name=ob.users_collection[0].name
    prefix=name.split()[0]
    if ob.name.startswith('Wreck '):return 'Airfield_Wreck'
    if prefix.startswith(('Gate','Door','Cabin')):return prefix+'_Armor'
    if prefix=='Studio':return prefix
    if prefix in ('Helideck','Sublevel','Roof','Exterior'):
        return prefix+'_'+(name.split()[1] if ' ' in name else 'Structure')
    if prefix=='Apron':return 'Airfield_Tarmac'
    if prefix=='Vehicle':
        return 'Airfield_'+('Garage' if 'SUV' in name or 'Tug' in name else 'Trucks')
    if name.startswith('Ground systems'):return 'Airfield_Unit'+name.split()[-1]
    if prefix=='Flight':
        x,z,*_=layout['cargo'][int(name.split()[-1])]
        if z<-13 and x<-4:return 'Airfield_Radar'
        if z<-7.5 and x>=-4:return 'Airfield_Research'
        return 'Airfield_Cases' if x<-4 else 'Airfield_ApronCases'
    if prefix=='Stairwell':return 'Airfield_'+name.split()[1]
    return 'Airfield_'+prefix

def finish(mat):
    color=mat.diffuse_color[:3]
    name=mat.name
    if mat.use_nodes:
        b=mat.node_tree.nodes.get('Principled BSDF')
        if b and b.inputs['Emission Strength'].default_value>0 and max(b.inputs['Emission Color'].default_value[:3]):
            power=b.inputs['Emission Strength'].default_value
            return [*[min(1.0,c*power) for c in b.inputs['Emission Color'].default_value[:3]],16]
    surface={'Cement':0,'Tarmac':2,'Paint':3,'Hazard':3,'Wreck Airframe':4,'Wreck Markings':3,
        'Wreck Bare alloy':4,'Wreck Rescue orange':3,'Wreck Underside':4,'Pine':5,'Oak':5,
        'Canvas':6,'Wreck Smoked glass':7,'Cab glass':7,'Brine':8,'Mural':9}.get(name,1)
    return [*color,surface]

def export():
    extract(root,'airfield',identify,finish)
