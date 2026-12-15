"""Gate 01 high and low levels. Shared obstacle rows are x, z, width, depth, height."""
import json
from math import cos, sin, tau, pi
from random import Random

from kit import add, box, cable, group, label, material, rod, root, layout

ROOF, LAB = 7.4, -5.0


def rim(mat, x, z, y, r, width, n=48):
    """Flush inset band, avoiding the high face count of a torus."""
    verts = [(x+dist*cos(tau*i/n), z+dist*sin(tau*i/n), y)
             for i in range(n) for dist in (r, r+width)]
    faces = [(i*2, (i*2+2)%(n*2), (i*2+3)%(n*2), i*2+1) for i in range(n)]
    add(mat, verts, faces)


def egress(y):
    # Both doors open toward +X. The head jamb remains visible over other people.
    box('Ink', -22.21, 7, y+1.73, .6, 3.5, 3.46, .065)
    for sign in (-1, 1):
        z = 7+sign*.68
        box('Cases', -21.88, z, y+1.36, .18, 1.33, 2.72, .04)
        box('Ink', -21.77, z, y+1.8, .08, .84, .74, .035)
        box('Radar', -21.72, z, y+1.81, .035, .67, .57)
        box('Alloy', -21.72, z, y+1.01, .11, 1.12, .105, .017)
        box('Ice', -21.81, 7+sign*1.48, y+1.37, .16, .065, 2.64)
        for i in range(3):
            box('Ink', -21.77, z, y+.24+i*.113, .05, .91, .061)
    box('Gunmetal', -21.94, 7, y+2.99, .33, 3.16, .57, .03)
    label('Ice', 'RETURN  /  HANGAR', -21.75, 7, y+3, 2.77, .255, pi/2)
    for i in range(10):
        box('Hazard', -21.54, 5.65+i*.3, y+.015, .44, .18, .01, rot=(0,0,.42))


def casing(x, z, y, w, d, h, vent):
    """Reversible heat exchangers and lab power inverters."""
    span, depth = max(w,d), min(w,d)
    def part(mat, u, v, a, b, length, height, bevel=0):
        if w>d:
            box(mat, x+u, z+v, y+a, b, length, height, bevel)
        else:
            box(mat, x+v, z+u, y+a, length, b, height, bevel)
    part('Ink', 0, 0, h*.5, span-.11, depth-.11, h-.03, .055)
    part('Armor', 0, 0, h-.137, span, depth, .21, .029)
    part('Gunmetal', 0, 0, .16, span, depth, .27, .04)
    for side in (-1,1):
        for u in (-span*.45, 0, span*.45):
            part('Alloy', u, side*(depth/2-.06), h/2, .085, .12, h-.13)
        for i in range(6):
            part('Gunmetal', 0, side*(depth/2-.067), .39+i*(h-.89)/5, span-.18, .095, .072)
        part('Ice' if vent else 'Plasma', 0, side*(depth/2-.02), h-.315, span*.68, .024, .035)
        u = side*span*.247
        cx,cz = (x+u,z) if w>d else (x,z+u)
        r = depth*.346
        rod('Ink', (cx,cz,y+h-.04), (cx,cz,y+h), r, 18)
        if vent:
            for j in range(8):
                a=j*pi/4
                box('Gunmetal', cx+cos(a)*r*.5, cz+sin(a)*r*.5,
                    y+h+.011, r*.72, r*.23, .03, rot=(0,0,a+.25))
            rim('Alloy',cx,cz,y+h+.032,r,.04,20)
            rod('Armor',(cx,cz,y+h),(cx,cz,y+h+.055),r*.23,10)
        else:
            rim('Plasma',cx,cz,y+h+.006,r*.58,.03,16)
            part('Alloy', u, 0, h+.026, .12, depth*.8, .04)


def guard(a,b):
    x,z=a
    dx,dz=b[0]-x,b[1]-z
    n=round((abs(dx)+abs(dz))/2)
    for y,r in [(.15,.108),(.63,.029),(1.15,.044)]:
        rod('Hazard' if y>1 else 'Gunmetal',(x,z,ROOF+y),(x+dx,z+dz,ROOF+y),r,6)
    for i in range(n+1):
        cx,cz=x+dx*i/n,z+dz*i/n
        box('Gunmetal',cx,cz,ROOF+.6,.112,.112,1.2)
        if i%3==0:
            box('Alarm',cx,cz,ROOF+1.23,.12,.12,.075)


def lookout(x,z,w,d,h):
    """Octagonal watch room, swept panes, rooftop comms array."""
    group('Helideck Control')
    for y,height,base,top,mat in [
        (0,.37,1.95,1.95,'Ink'), (.37,2.17,1.86,1.67,'Armor'),
        (2.54,.57,1.7,2.4,'Gunmetal'), (3.11,.16,2.45,2.45,'Hazard'),
        (3.27,1.43,2.17,2.49,'Sonde'), (4.7,.36,2.68,2.56,'Gunmetal'),
        (5.06,.13,2.54,2.49,'Alloy'), (5.19,.42,1.7,1.24,'Ink'),
    ]:
        rod(mat,(x,z,ROOF+y),(x,z,ROOF+y+height),base,8,top)
    for i in range(8):
        a=i*pi/4
        rod('Ink',(x+2.18*cos(a),z+2.18*sin(a),ROOF+3.2),
            (x+2.49*cos(a),z+2.49*sin(a),ROOF+4.76),.086,6)
        b=a+pi/4
        for y,r,tint in [(3.39,2.219,'Gunmetal'),(4.44,2.457,'Gunmetal'),(4.58,2.488,'Lamp' if i%4==3 else 'Radar')]:
            rod(tint,(x+r*cos(a),z+r*sin(a),ROOF+y),(x+r*cos(b),z+r*sin(b),ROOF+y),.044,6)
        if i%2==0:
            box('Alarm',x+2.43*cos(a),z+2.43*sin(a),ROOF+5.23,.14,.14,.15)
    box('Ink',x-w/2+.02,z,ROOF+1.21,.14,1.78,2.42,.06)
    box('Cases',x-w/2-.07,z,ROOF+1.16,.08,1.53,2.22,.03)
    label('Paint','ATC',x-w/2-.12,z,ROOF+1.65,1.21,.42)
    for i in range(4):
        box('Ink',x-w/2-.12,z,ROOF+.3+.17*i,.06,1.24,.07)
    for i in range(3):
        end=ROOF+h+i*.72
        rod('Gunmetal',(x,z+i*.29,ROOF+5.5),(x,z+i*.29,end),.045)
        rod('Alarm',(x,z+i*.29,end),(x,z+i*.29,end+.17),.051)
    box('Alloy',x,z+.58,ROOF+h+.77,2.45,.1,.09)


def antenna(x,z,w,d,h):
    group('Helideck Relay')
    box('Ink',x,z,ROOF+.47,w,d,.94,.082)
    box('Hazard',x,z,ROOF+.85,w+.03,d+.03,.095)
    rod('Armor',(x,z,ROOF+.94),(x,z,ROOF+2.8),.71,10,.35)
    # Shallow concentric dish, tilted towards the hangar skyline.
    def point(r,theta):
        return (x+.62*r*cos(theta)+.784*r*r*.23,z+r*sin(theta),
                ROOF+2.76-.784*r*cos(theta)+.62*r*r*.23)
    for i in range(18):
        a,b=tau*i/18,tau*(i+1)/18
        add('Paint' if i%3 else 'Alloy',
            [point(.08,a),point(.08,b),point(1.7,b),point(1.7,a)],[(0,1,2,3)])
        rod('Gunmetal',point(1.7,a),point(1.7,b),.043,5)
        if i%6==0:
            rod('Gunmetal',point(1.45,a),(x+1.42,z,ROOF+3.89),.035,5)
    rod('Vermilion',(x+1.33,z,ROOF+3.82),(x+1.56,z,ROOF+4),.14)


def pad():
    group('Roof Helideck')
    for x,z,w,d in [(-8,-7.5,28,11),(-8,7.5,28,11),(-21.5,0,1,4),(-5.5,0,23,4)]:
        box('Gunmetal',x,z,ROOF-.10,w,d,.2)
    group('Helideck Runway')
    # North guardrail with 2.6m stairwell opening at x=-4.4..-1.8 into Radar stairs
    # Route the inbound gangway west of the open stair shaft.
    hatch=layout['northRoofWindow']
    guard((-22,-13),(hatch-1.42,-13))
    guard((hatch+1.42,-13),(-4.4,-13))
    guard((-1.8,-13),(6,-13))
    # South guardrail
    guard((-22,13),(-9.42,13))
    guard((-6.58,13),(6,13))
    for z in (-13,13):
        box('Ink',1,z,ROOF+1.33,3.74,.142,2.66,.042)
        box('Lamp',1,z,ROOF+2.68,3.52,.15,.06)
    guard((6,-13),(6,13))
    guard((-22,-13),(-22,13))
    for z in (-11.55,-5.7,5.7,11.55):
        box('Hazard',-8,z,ROOF+.007,27,.085,.01)
    for x in (-14,-1):
        box('Paint',x,0,ROOF+.007,.086,26,.01)
    rod('Cases',(-8,0,ROOF),(-8,0,ROOF+.032),5.37,48)
    for r,width,mat in [(5,.18,'Paint'),(4.77,.067,'Hazard'),(2.95,.14,'Paint')]:
        rim(mat,-8,0,ROOF+.04,r,width)
    for i in range(24):
        a=i*pi/12
        box('Ice' if i%3==0 else 'Ink',-8+5.26*cos(a),5.26*sin(a),ROOF+.048,
            .10,.46,.027,rot=(0,0,a))
    for z in [-1.25,1.25]:
        box('Paint',-8,z,ROOF+.04,3.9,.55,.01)
    box('Paint',-8,0,ROOF+.04,.55,2,.01)
    for i in range(4):
        for s in (-1,1):
            box('Hazard',-16.37+i*.77,s*1.34,ROOF+.014,.26,.86,.012,rot=(0,0,s*.4))


def pod(x,z,w,d,h,idx):
    """Open cage with a brightly backlit floating crystalline specimen."""
    group('Sublevel Specimen '+str(idx+1))
    glow='Plasma' if idx!=2 else 'Alarm'
    for base,top,r,tint in [(0,.25,1.16,'Ink'),(.25,.53,1.1,'Alloy'),(.53,.69,1.09,'Cases'),
                           (.69,.745,.95,'Ice'),(3.43,3.55,.88,'Ice'),(3.55,3.76,1.1,'Ink'),
                           (3.76,4.1,1.08,'Armor'),(4.1,h,.68,'Cases')]:
        rod(tint,(x,z,LAB+base),(x,z,LAB+top),r,16)
    for i in range(8):
        a=i*pi/4+pi/8
        px,pz=x+cos(a),z+sin(a)
        rod('Gunmetal',(px,pz,LAB+.5),(px,pz,LAB+3.65),.062,6)
        rod('Hazard',(px,pz,LAB+3.09),(px,pz,LAB+3.32),.072,6)
    for y,r in [(.97,.59),(3.23,.44)]:
        rim(glow,x,z,LAB+y,r,.052,20)
    for i in range(5):
        a=i*tau/5+idx
        px,pz=x+.63*cos(a),z+.63*sin(a)
        head=(px,pz,LAB+2.56+.38*sin(2*a))
        rod('Midnight',(x,z,LAB+.98),head,.152,5,.034)
        rod(glow,head,(px+.08,pz,head[2]+.17),.052,5,.009)
    for y,end,wide,narrow in [(1.03,2.26,.015,.45),(2.26,2.97,.45,.03)]:
        rod(glow,(x,z,LAB+y),(x,z,LAB+end),wide,6,narrow)
    for i in range(12):
        a=i*tau/12
        rod('Ink',(x+.52*cos(a),z+.52*sin(a),LAB+2.12+.24*cos(a)),
            (x+.52*cos(a+pi/6),z+.52*sin(a+pi/6),LAB+2.12+.24*cos(a+pi/6)),.06,5)


def chamber():
    group('Sublevel Quarantine')
    box('Gunmetal',-8,0,LAB-.15,28,26,.3)
    # East Basement wall is solid; West Basement wall (-22.15) has a real 3.2m stairwell archway at z=5.4..8.6
    box('Cases',6.15,0,LAB+2.375,.30,26,4.75)
    box('Cases',-22.15,-3.8,LAB+2.375,.30,18.4,4.75)
    box('Cases',-22.15,10.8,LAB+2.375,.30,4.4,4.75)
    box('Cases',-22.15,7.0,LAB+3.95,.30,3.2,1.6)
    for sign in [-1,1]:
        z=13.15*sign
        for cx in [-15.65,-.35]:
            box('Cement',cx,z,LAB+2.375,12.7,.3,4.75)
            box('Cases',cx,z,LAB+.46,12.7,.38,.92)
            box('Hazard',cx,z,LAB+.99,12.7,.39,.1)
        box('Gunmetal',-8,z,LAB+3.725,2.6,.30,2.05)
        for cx in [-21,-17,-13,-3,4]:
            box('Ink',cx,sign*12.91,LAB+2.375,.31,.28,4.75)
            box('Ice',cx,sign*12.76,LAB+2.12,.112,.05,1.13)
        for i in range(3):
            oz=sign*(9.52+.41*i)
            col=['Cases','Gunmetal','Vermilion'][i]
            rod(col,(-22,oz,LAB+4),(6,oz,LAB+4),.173,10)
            for k in range(7):
                cx=-20+4*k
                rod('Alloy',(cx,oz,LAB+4),(cx+.09,oz,LAB+4),.205)
    box('Ink',5.89,0,LAB+2.37,.19,11.8,4.65)
    label('Ice','B1',5.77,-3.77,LAB+2.43,2.45,1.57)
    label('Paint','CONTAINMENT',5.77,1.62,LAB+2.63,7.26,.84)
    label('Alarm','LOCKDOWN   /   SECTOR  04',5.77,1.58,LAB+1.77,7.12,.32)
    for z in [-11,-8,-5,5,8,11]:
        box('Gunmetal',5.68,z,LAB+2.35,.42,.41,4.7)
        box('Alarm',5.43,z,LAB+2.55,.14,.22,.83)
    for x in [-14,-8,-2,4]:
        box('Ink',x,0,LAB+4.54,.41,26,.34)
        for z in [-6,0,6]:
            box('Armor',x,z,LAB+4.22,.62,2.34,.34,.059)
            box('Ice' if z else 'Plasma',x,z,LAB+4.013,.42,2.16,.09)
    for z in [-3.7,3.7,-7.4,7.4]:
        cable('Ink',(-14,z,LAB+4.4),(-2,z,LAB+4.4),1.12,.049)


def sluice():
    """Inlaid flood channels and drainage grilles stay flush with the walking surface."""
    group('Sublevel Drainage')
    rand=Random(6004)
    for z in [-2.52,2.52]:
        box('Ink',-8,z,LAB+.008,27.9,.93,.016)
        box('Brine',-8,z,LAB+.019,27.9,.75,.008)
        for j in range(56):
            box('Armor',-21.75+j*.5,z,LAB+.037,.09,.93,.041)
        for j in range(15):
            box('Ice',-21.5+j*1.91,z,LAB+.028,.18,.12,.006)
    for x in [-13.74,-8,-2.26]:
        box('Hazard',x,0,LAB+.011,.081,25.8,.015)
    for x in [-11.65,-4.35]:
        for z in [-4.5,4.5]:
            rim('Hazard',x,z,LAB+.027,1.47,.078,22)
            rim('Ink',x,z,LAB+.025,1.32,.145,22)
    for k in range(17):
        x,z=rand.uniform(-20,4),rand.uniform(-11,11)
        points=[(x,z,LAB+.003)]
        for i in range(20):
            a=tau*i/20
            r=rand.uniform(.61,1.23)
            points.append((x+cos(a)*r*1.41,z+sin(a)*r,LAB+.003))
        add('Brine',points,[(0,(i+1)%20+1,i+1) for i in range(20)])
        if k%3==0:
            for radius in [.13,.29,.46]:
                rim('Cases',x,z,LAB+.006,radius,.012,18)


def decks():
    rows=json.loads((root/'packages/simulation/decks.json').read_text())
    material('Brine','204352',.13,.21)
    pad()
    lookout(*rows['roof'][0])
    antenna(*rows['roof'][1])
    group('Helideck Exchangers')
    for i,(x,z,w,d,h) in enumerate(rows['roof'][2:]):
        casing(x,z,ROOF,w,d,h,i<3)
    chamber()
    sluice()
    for i,row in enumerate(rows['basement'][:4]):
        pod(*row,i)
    group('Sublevel Inverters')
    for x,z,w,d,h in rows['basement'][4:]:
        casing(x,z,LAB,w,d,h,False)
