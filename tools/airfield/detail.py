"""Secondary architecture. Mountings stay on existing walls, equipment and catwalks."""
from kit import *
from decks import rim

def bracket(x,z,height,span,sign=1):
    """Yellow cable saddle on the public side of an existing wall."""
    box('Ink',x,z,height,.14,span,.11)
    box('Hazard',x,z+sign*span*.43,height+.1,.18,.067,.27)
    rod('Gunmetal',(x,z-sign*span*.42,height-.42),(x,z+sign*span*.36,height),.048)

def louvers(x,z,y,w,h):
    box('Ink',x,z,y,w,.13,h,.018)
    count=max(3,round(h/.14))
    for j in range(count):
        box('Armor',x,z,y+(j-count*.5+.5)*(h-.06)/count,w-.13,.215,.052,rot=(.21,0,0))
    for side in (-1,1):box('Alloy',x+side*(w-.087)/2,z,y,.068,.23,h-.02)

def overhead():
    group('Roof Crane')
    # A bridge beam spans the grating. Services and hook are above head height.
    x=-6.7
    for h,w,t in ((4.83,.46,.105),(5.12,.175,.56),(5.42,.47,.13)):
        box('Hazard' if w<.2 else 'Gunmetal',x,3.7,h,w,10.1,t,.021)
    for z in (-1.19,8.5):
        box('Gunmetal',x,z,5.64,.46,.34,1.41)
        for j in (-1,1):
            rod('Armor',(x,z,5.18),(x+j*1.28,z,6.09),.074)
        box('Alarm',x-.29,z,5.13,.095,.23,.17)
    for j in range(19):
        z=-.83+j*.5
        box('Ink',x-.096,z,5.12,.026,.215,.57,rot=(-.46,0,0))
    box('Ink',x-.14,2.24,5.13,.14,3.07,.51)
    label('Paint','GROUND  HANDLING',x-.215,2.23,5.14,2.61,.201)
    for z in (.2,4.31,7.45):
        box('Gunmetal',x,z,4.731,.55,1.23,.13)
        box('Ice',x,z,4.66,.42,1.12,.034)
    z=6.21
    box('Vermilion',x,z,4.94,.79,1.04,.62,.043)
    rod('Ink',(x-.42,z,4.89),(x+.42,z,4.89),.244,16)
    for sign in (-1,1):
        rod('Alloy',(x-.46,z,4.89),(x-.42,z,4.89),.177,16)
        rod('Ink',(x,z+sign*.19,4.8),(x,z+sign*.075,3.62),.027)
    box('Hazard',x,z,3.65,.23,.37,.29,.036)
    for j in range(3):
        box('Ink',x-.12,z-.12+.124*j,3.65,.008,.047,.26,rot=(-.37,0,0))
    hook=[(0,3.52),(0,3.43),(.102,3.36),(.116,3.21),(.012,3.13),(-.097,3.15),(-.153,3.27)]
    for a,b in zip(hook,hook[1:]):
        rod('Alloy',(x,z+a[0],a[1]),(x,z+b[0],b[1]),.04)
    cable('Ink',(-6.71,-1,5.34),(-6.75,1.64,4.79),.46,.025)
    for x in [-20.84,-16.9,-12.7,-8.91]:
        for z in [-11.6,11.6]:
            box('Gunmetal',x,z,6.84,3.48,2.36,.37)
            for i in range(6):
                box('Ink',x-1.42+.57*i,z,6.64,.17,2.21,.068)
    group('Hangar Apron detailing')
    for z in (-12.66,12.66):
        sign=1 if z<0 else -1
        # Leave the paid doorways clear.
        for a,b in ([(-29.7,-19.32),(-14.68,-4.43)] if z<0 else [(-29.7,-14.33),(-9.67,-4.43)]):
            n=round((b-a)/3.1)
            for i in range(n+1):
                px=a+(b-a)*i/n
                box('Armor',px,z,4.87,.13,.145,4.29)
                box('Alloy',px,z+sign*.066,4.82,.086,.044,3.89)
            for i in range(n):
                px=a+(b-a)*(i+.5)/n
                louvers(px,z,5.74,(b-a)/n-.35,1.01)
                box('Ink',px,z,3.98,(b-a)/n-.4,.13,.29)
                box('Lamp',px,z+.07*sign,3.971,(b-a)/n-1.2,.067,.106)
    # Recessed gutter and joints at the hangar threshold.
    for x in (-5.53,.63):
        box('Ink',x,3.74,.008,.31,9.76,.014)
        for j in range(60):box('Armor',x,-1.04+j*.162,.017,.29,.062,.012)
        for sign in (-1,1):box('Alloy',x+sign*.17,3.74,.013,.026,9.76,.011)
    for z in (-.84,7.24):
        for k in range(5):
            x=-13.2+k*1.42
            for sign in (-1,1):
                box('Paint',x,z+sign*.176,.012,.51,.079,.011,rot=(0,0,-sign*.79))
    # Repair plates on the side that was hit. Keep the exit sightline open.
    for x,z in [(-4.57,10.68),(-4.57,11.89)]:
        box('Armor',x,z,1.78,.12,1.12,2.87,.03)
        for i in range(7):box('Ink',x-.072,z,.7+i*.103,.026,.87,.055)
        box('Hazard',x-.08,z,2.72,.043,.91,.188)
        box('Ink',x-.083,z,2.16,.042,.6,.41)
        for s in (-1,1):box('Lamp',x-.109,z+.19*s,2.16,.029,.092,.063)

def radar():
    group('Radar Operations')
    # Steel frame and angled trim. The live plot is rendered over the dark inset.
    x=-19.5
    box('Gunmetal',x,-21.48,4.93,9.37,.46,3.29,.079)
    box('Ink',x,-21.246,4.93,8.86,.06,2.92)
    for s in (-1,1):
        box('Alloy',x,-21.20,4.93+s*1.4,8.86,.09,.062)
        box('Ice',x+s*4.53,-21.21,4.93,.058,.09,2.16)
        for j in range(3):
            box('Ink',x+s*4.51,-21.195,3.64+.07*j,.105,.13,.037)
    for x in (-26.89,-10,-6.2):
        louvers(x,-21.57,5.34,2.51,1.96)
        for i in range(3):
            a=x-.72+i*.62
            rod('Cases',(a,-21.51,3.07),(a,-21.51,4.39),.061)
            rod('Alloy',(a,-21.51,3.75),(a,-21.51,3.85),.079)
        cable('Ink',(x-1,-21.3,3.09),(x+.68,-21.51,4.35),.62,.058)
    for j in (-1,1):
        px=-17+j*1.42
        box('Ink',px,-16.77,1.256,.86,.35,.082,.017)
        for k in range(3):
            for i in range(8):
                box('Ice' if (k+i*2)%12==0 else 'Armor',px-.312+i*.09,-16.88+.099*k,1.304,.071,.071,.022)
        for k in range(8):
            box('Radar' if k%3==0 else 'Alloy',px-.29+k*.081,-16.476,.81,.05,.028,.046)
        box('Ink',px,-16.47,.592,.77,.072,.198)
        label('Paint','ATC · %02d'%(3+j),px,-16.43,.59,.581,.098,0)
        cable('Ink',(px,-17.61,1.6),(px+j*.35,-18.44,1.24),.21,.03)
    for x in (-28.5,-24.65,-15,-10,-5.3):
        for i in range(4):
            box('Armor',x,-21.62,.37+i*.447,.29,.31,.29)
    # Screened walk-through pattern; no geometry on the stair path.
    for z in [-19.36,-15.88]:
        box('Paint',-21.92,z,.017,11.52,.044,.012)
        for i in range(11):box('Ice',-26.86+i*.94,z,.026,.16,.048,.017)
    for y in [4.48,4.82,5.16]:
        rod('Gunmetal',(-29.63,-21.86,y),(-29.63,-13.22,y),.134)
    for z in [-21.43,-16.8,-13.46]:
        box('Alloy',-29.61,z,4.87,.43,.102,1.31)

def motor():
    group('Garage Service')
    for k,x in enumerate((-23,-10)):
        # Roller doors are scenery on the existing southern wall.
        box('Ink',x,21.56,2.53,7.65,.38,5.06)
        for j in range(25):
            box('Armor' if j%7 else 'Gunmetal',x,21.33,.099+j*.179,6.72,.09,.161)
        for i in range(8):
            box('Ink',x-2.82+i*.805,21.23,3.34,.726,.16,.345,.037)
            box('Sonde',x-2.82+i*.805,21.14,3.34,.592,.05,.226)
        for s in [-1,1]:
            px=x+s*3.56
            box('Gunmetal',px,21.39,2.65,.31,.31,5.3)
            box('Hazard',px,21.198,1.08,.244,.091,2.16)
            for j in range(6):
                box('Ink',px,21.147,.121+j*.386,.269,.041,.17,rot=(0,s*.43,0))
            box('Ink',px,21.203,3.36,.24,.157,1.91)
            box('Lamp',px,21.107,3.36,.105,.083,1.59)
        box('Ink',x,21.21,4.92,7.55,.38,.86,.045)
        label('Paint',('01   /   SERVICE' if not k else '02   /   TOW BAY'),x,21.007,4.96,4.03,.453,pi)
        box('Lamp',x,21.058,4.39,3.81,.26,.061)
        for j in range(3):
            z=17.56+j*.48
            box('Gunmetal',x,z,5.47,4.38,.36,.184)
            box('Lamp',x,z,5.36,4.17,.246,.065)
            for s in (-1,1):rod('Ink',(x+s*1.87,z,5.48),(x+s*1.87,z,7.18),.031)
        for s in (-1,1):
            for j in range(11):
                box('Hazard',x+s*2.32,14.53+j*.53,.019,.37,.16,.024,rot=(0,0,s*.65))
    for x in (-28.29,-18.18,-5.21):
        # Wall-mounted tool boards and status switches.
        box('Vermilion',x,21.65,1.07,1.47,.205,2.14,.055)
        for i in range(7):
            box('Ink',x,21.537,.19+i*.218,1.33,.054,.162)
            box('Alloy',x,21.483,.24+i*.218,.78,.061,.03)
        box('Midnight',x,21.514,1.86,1.24,.039,.264)
        box('Ice',x-.38,21.477,1.86,.27,.044,.085)
    for y in (5.76,6.09):rod('Vermilion',(-29.54,21.03,y),(-4.69,21.03,y),.12,12)
    for x in range(-28,-4,4):
        bracket(x,21.18,5.59,1.16,-1)
        for y in (5.76,6.09):rod('Alloy',(x-.088,21.03,y),(x+.088,21.03,y),.156,10)
    for s in (-1,1):
        angle=pi/2 if s<0 else -pi/2
        x=-29.69 if s<0 else -4.51
        box('Ink',x,17.56,2.89,.082,6.21,1.85)
        label('Paint','MOTOR POOL',x-.046*s,17.56,3.086,5.35,.608,angle)
        label('Lamp','MAINTENANCE    /    05',x-.046*s,17.56,2.41,3.32,.26,angle)
        for i in range(10):
            box('Armor',x,14.76+i*.62,5.33,.119,.23,2.38)

def lab():
    group('Research Clean room')
    for x in (-1.62,3.36,8.65,13.73,18.79,23.87,28.3):
        # Laminated observation panes on the wall opposite the benches.
        w=4.62 if x<28 else 3.14
        box('Gunmetal',x,-7.829,2.18,w,.18,1.73,.043)
        box('Ink',x,-7.932,2.18,w-.125,.038,1.55)
        for j in (-1,0,1):
            a=x+j*w*.306
            box('Sonde',a,-7.968,2.18,w*.291,.05,1.28)
            for k in (-1,1):
                box('Armor',a+k*w*.142,-8.017,2.17,.058,.068,1.38)
            box('Ice' if x<5 else 'Plasma',a,-8.002,2.73,w*.244,.036,.029)
            for i in range(4):
                box('Armor',a-w*.082+i*w*.046,-8.009,1.89,.072,.038,.68-i*.073)
            box('Ink',a,-8.035,1.91,w*.29,.03,.081)
        box('Ink',x,-8.03,1.352,w+.02,.21,.118,.02)
        box('Alloy',x,-8.07,3.01,w+.02,.188,.083)
    for x in [1,18]:
        box('Ink',x,-8.128,2.079,4.14,.05,.68)
        label('Paint','01    /    RESEARCH' if x==1 else '02    /    FORGE',x,-8.16,2.09,3.56,.38,pi)
    # The pressure capsule, suspended plumbing and recessed glass.
    x,z=1,-16
    for s in (-1,1):
        box('Ink',x,z+s*1.252,1.56,2.94,.072,1.76)
        for j in (-1,0,1):
            box('Sonde',x+j*.87,z+s*1.298,1.509,.76,.045,1.42)
            box('Ice',x+j*.87,z+s*1.328,2.128,.68,.024,.054)
            for i in (-1,1):
                rod('Alloy',(x+j*.87+.22*i,z+s*1.343,1.1),(x+j*.87+.22*i,z+s*1.343,1.94),.04)
        box('Gunmetal',x,z+s*1.374,1.32,2.88,.088,.38)
        label('Paint','SPECIMEN   /   A-03',x,z+s*1.426,1.32,2.04,.182,0 if s>0 else pi)
        for j in range(4):
            a=x+.4*s
            b=z-.59+j*.38
            rod('Cases' if j%2 else 'Alloy',(a,b,2.81),(a,b,4.38),.117,10)
            rod('Ink',(a,b,3.14),(a,b,3.38),.139,10)
        for j in range(5):
            box('Hazard',x+.49*j-.98,z+1.64*s,.023,.22,.29,.023,rot=(0,0,.45))
    for j in range(3):
        a=14.71+j*.42
        rod('Armor',(a,-21.59,3.71),(a,-15.24,3.71),.117)
        rod('Vermilion',(a,-21.55,.25),(a,-21.55,3.71),.117)
        rod('Armor',(a,-15.24,3.71),(19,-15.24,3.71),.117)
        for b in (-20.91,-18.54,-16.25):
            rod('Alloy',(a,b,3.71),(a,b+.12,3.71),.155)
    for x in (-1.94,4.18,8.58,16.99,20.13,27.51):
        # Keep the perimeter windows and the overclock machine free.
        if x>0:louvers(x,-21.59,2.36,2.39,1.39)
        for j in (-1,1):
            box('Armor',x+1.28*j,-21.653,2.14,.124,.21,4.27)
            box('Ice',x+1.28*j,-21.536,2.5,.041,.053,1.16)
    for x in (19,):
        rim('Ink',x,-15.7,.018,2.13,.44,48)
        rim('Plasma',x,-15.7,.032,2.19,.038,48)
        for j in range(36):
            a=j*pi/18
            box('Alloy',x+2.41*math.cos(a),-15.7+2.41*math.sin(a),.029,.176,.09,.028,rot=(0,0,a))
        for s in (-1,1):
            box('Ink',x,-15.7+2.015*s,.31,1.94,.064,.302)
            label('Paint','02    /    INDUCTION',x,-15.7+2.052*s,.31,1.65,.133,0 if s>0 else pi)
    group('Sublevel Services')
    for y in (-1.07,-.72):
        for z in (-6.78,6.78):
            rod('Gunmetal',(-21.94,z,y),(5.84,z,y),.151,12)
            for i in range(9):
                px=-21.2+i*3.18
                rod('Vermilion',(px,z,y),(px+.12,z,y),.166)
    for k,(x,z) in enumerate([(-11.65,-4.5),(-11.65,4.5),(-4.35,-4.5),(-4.35,4.5)]):
        s=-1 if z>0 else 1
        for h in (-4.12,-1.75):
            rim('Alloy',x,z,h,.96,.095,28)
        box('Ink',x,z+s*1.09,-1.154,1.046,.136,.417,.024)
        label('Paint','C  /  0'+str(k+1),x,z+s*1.166,-1.152,.75,.185,0 if s>0 else pi)
        for j in (-1,1):
            cable('Ink',(x+j*.32,z,-.89),(x+j*1.17,z-s*2.31,-.58),.41,.045)
    for z in (-12.73,12.73):
        for x in (-18.98,-15.04,-11.22,-.28,2.29):
            louvers(x,z,-2.68,2.07,1.58)
            for j in (-1,1):box('Alloy',x+.71*j,z,-1.15,.097,.23,1.789)
    group('Helideck Markings')
    for s in (-1,1):
        for j in range(19):
            box('Alloy',-20.87+1.41*j,10.82*s,7.414,.682,.096,.019)
        for z in (-10.23,-5.08,1,6.7,10.29):
            box('Ink',4.87,z,7.425,.36,.667,.05)
            box('Lamp',4.87,z,7.467,.19,.48,.047)
        for j in range(18):
            box('Ink',-8.02+5.38*s,-5.73+j*.66,7.413,.04,.409,.021)
    for i in range(7):
        z=-12.56+i*3.61
        for j in range(3):
            box('Hazard',5.57,z+j*.41,7.422,.56,.184,.025,rot=(0,0,-.6))
    for x,z in ((-5.89,-11.78),(4.89,11.59),(-19.64,11.59),(-20.76,-12.18)):
        # Small surface-mounted obstruction lights on existing rail lines.
        z=math.copysign(13,z)
        box('Gunmetal',x,z,8.32,.134,.129,1.82)
        box('Ink',x,z,9.17,.531,.185,.311)
        box('Lamp',x,z-math.copysign(.106,z),9.17,.456,.099,.22)

def airport():
    """Continue the apron through the mesh fence. No walkable cover is added."""
    r=random.Random(734)
    group('Exterior Terminal')
    for i in range(7):
        z=-15+i*5.39
        h=5.87 if i not in (0,6) else 7.29
        box('Armor',48,z,h/2-.07,9.8,5.39,h)
        box('Ink',42.87,z,h-2.11,.57,5.28,2.65)
        for j in range(5):
            a=z-2+j
            box('Lamp' if i%3==1 and j!=2 else 'Sonde',42.56,a,h-2.18,.106,.89,1.78)
            box('Gunmetal',42.49,a,h-2.21,.11,.942,.163)
        box('Gunmetal',42.44,z,h-.47,2.02,5.39,.46)
        box('Ice',41.404,z,h-.57,.08,5.27,.093)
        box('Gunmetal',42.09,z+2.54,h*.49,.69,.32,h+.18)
        box('Ink',42.86,z,1.35,.62,4.74,2.7)
        box('Cases',42.53,z,1.32,.17,4.52,2.4)
        for j in range(7):box('Armor',42.431,z,.3+.33*j,.062,4.5,.093)
    box('Ink',44.72,-.51,7.09,1.84,14.32,2.19)
    label('Ice','ARK    /    TERMINAL    01',43.783,-.51,7.11,12.68,.981)
    for i in range(3):
        a=-11.92+14.17*i
        box('Ink',46,a,6.5,4.27,2.42,1.67)
        rod('Alloy',(45.32,a,6.8),(45.32,a,10.91),.08)
        rod('Alarm',(45.32,a,10.91),(45.32,a,11.18),.127)
    for i in range(28):
        z=-38+i*2.91
        for x in (32.71,39.62):
            box('Ice' if i%7 else 'Lamp',x,z,.006,.23,.53,.118)
        if i%2:box('Paint',35.98,z,-.05,.28,3.11,.019)
        box('Lamp' if i%5 else 'Ice',z,27.64,.025,.47,.33,.16)
    # Stop a clear distance from inbound paths and the plane.
    for x,z in [(34.55,-8.3),(35.44,12.18),(23.19,25.44),(-45.42,-1.72),(-38.76,14.81),(-37.71,-15.38)]:
        for k in (0,1):
            a=x+k*2.59
            box('Cases' if k else 'Vermilion',a,z,1.21,2.47,5.56,2.58)
            for sign in (-1,1):
                for j in range(13):
                    box('Gunmetal',a+sign*1.244,z-2.57+j*.42,1.21,.112,.147,2.52)
                box('Hazard',a+sign*1.284,z,2.26,.094,5.13,.119)
    for x in [-3.8,5.1,12,21.4,29.42]:
        box('Armor',x,-7.213,2.357,.091,.158,4.13)
    for x in (3.84,10.76,18.21,26.01):
        louvers(x,-7.21,2.54,2.378,1.13)
    group('Exterior Skyline')
    for i in range(61):
        a=2*pi*i/61
        x,z=r.uniform(53,68)*math.cos(a),r.uniform(45,64)*math.sin(a)
        w,d=r.uniform(3.18,7.83),r.uniform(3.46,8.61)
        h=r.uniform(7.46,22.73)
        # Leave the moon and the runway edge visible.
        if x>0 and -6<z<30:h*=.54
        box(r.choice(['Gunmetal','Midnight','Ink']),x,z,h*.5-1,w,d,h+2)
        box('Gunmetal',x,z,h+.59,w*.58,d*.67,1.38)
        nx,nz=(-math.copysign(1,x),0) if abs(x)>abs(z) else (0,-math.copysign(1,z))
        u=x+nx*(w/2+.036)
        v=z+nz*(d/2+.036)
        for k in range(4,int(h)):
            if r.random()<.32:continue
            tint=r.choice(['Sonde','Sonde','Radar','Lamp'])
            for j in (-1,0,1):
                if r.random()<.34:continue
                box(tint,u+nz*j*w*.284,v+nx*j*d*.284,k,.12 if nx else w*.216,.12 if nz else d*.216,.26)
        # A mix of service spines, stepped setbacks and antenna arrays breaks
        # up the silhouette. Small detail stays on the camera-facing side.
        if i%4==0:
            size=min(w,d)*.39
            box('Midnight',x,z,h+1.89,size,size,2.1)
            box('Alloy',x,z,h+2.98,size+.14,size+.14,.128)
            box('Radar',x,z,h+2.85,size+.11,size+.11,.145)
        if i%3==1:
            sx=x+nx*(w*.45)-nz*w*.41
            sz=z+nz*(d*.45)-nx*d*.41
            box('Gunmetal',sx,sz,h*.53,1.12,1.52,h*1.07)
            box('Sonde',sx+nx*.57,sz+nz*.77,h*.61,.136,.16,h*.79)
            for j in (0,1):
                box('Alarm',sx,sz,h*1.07-j*.33,1.16,1.56,.084)
        if i%5==2:
            for j in (-1,1):
                box('Armor',x+.29*w*j,z,h+.9,w*.32,d*.71,1.72)
                rod('Ink',(x+.29*w*j,z,h+1.69),(x+.29*w*j,z,h+3.61),.135,6)
        if i%3:continue
        rod('Ink',(x,z,h+1),(x,z,h+4.4),.097)
        rod('Alarm',(x,z,h+4.4),(x,z,h+4.76),.159)
    for x,z in [(37,-27),(36,34),(-19,36),(-37,-18)]:
        for s in (-1,1):
            for j in (-1,1):rod('Armor',(x+s*1.8,z+j*1.8,0),(x+s*.28,z+j*.28,19.52),.109)
            for n in range(8):
                a=1.8-.19*n
                for j in (-1,1):rod('Vermilion' if n>5 else 'Gunmetal',(x+s*a,z+j*a,n*2.44),
                        (x-s*(a-.19),z+j*(a-.19),n*2.44+2.44),.068,5)
        for k in range(3):box('Armor',x,z,15.41+k*1.16,.29,3.57,.16)
        box('Alarm',x,z,19.63,.53,.52,.28)
    # Beacon-lined maintenance cut under the tower roofs.
    for a,b in [((-37,-18,15.41),(37,-27,15.41)),((36,34,15.41),(-19,36,15.41))]:
        for i in range(3):
            cable('Ink',(a[0],a[1],a[2]+1.16*i),(b[0],b[1],b[2]+1.16*i),4.13,.051)

def build():
    overhead()
    radar()
    motor()
    lab()
    airport()
