"""The public rooms, gallery and stage."""
from workshop import *

def newel(x,z,y,large=False):
    r=.147 if large else .098
    box('Ebony',x,z,y+.49,r*1.7,r*1.7,.99,.018)
    for h,m,s in [(.10,'Oak',2.12),(.24,'Brass',1.83),(.85,'Bronze',1.84),(.96,'Oak',2.06),(1.022,'Brass',2.17)]:
        box(m,x,z,y+h,r*s,r*s,.063,.009)
    if large:
        lathe('Brass',x,z,y+1.04,[(.12,0),(.11,.06),(.067,.09),(.082,.14)])
        globe('Hot',x,z,y+1.30,.154,12)
        light(x,z,y+1.58,ivory,1.45,.18,1.36)

def railing(x,z,y,X,Z,Y):
    for h,m,r in [(.095,'Mahogany',.055),(.30,'Bronze',.018),(.825,'Bronze',.018),(.932,'Mahogany',.062),(.975,'Brass',.026)]:
        rod(m,(x,z,y+h),(X,Z,Y+h),r,8)
    n=max(2,round(hypot(X-x,Z-z)/.29))
    for j in range(1,n):
        k=j/n
        a=x+(X-x)*k;b=z+(Z-z)*k;c=y+(Y-y)*k
        rod('Iron',(a,b,c+.09),(a,b,c+.93),.024,6)
        if j%2:
            lathe('Bronze',a,b,c,[(.022,.36),(.066,.55),(.022,.73)],5)

def flight(x,start,end,w,lower=0):
    n=20
    for i in range(n):
        d=(end-start)/n
        z=start+(i+.5)*d;h=(i+1)*H/n
        box('Oak',x,z,lower+h/2,w,abs(d)+.001,h)
        box('Mahogany',x,z,lower+h-.032,w+.036,abs(d)+.054,.061,.01)
        box('Carpet',x,z,lower+h-.083,w-.79,abs(d)+.067,.19)
        for sign in sides:
            box('Brass',x+sign*(w/2-.5),z,lower+h+.015,.043,abs(d)+.05,.009)
        rod('Bronze',(x-w*.39,z+d*.34,lower+h+.024),(x+w*.39,z+d*.34,lower+h+.024),.019,6)
    for sign in sides:
        a=x+sign*w*.5
        newel(a,start,lower,True);newel(a,end,lower+H,True)
        railing(a,start,lower+.11,a,end,lower+H)
        rod('Oak',(a,start,lower+.045),(a,end,lower+H+.02),.104,8)

def chandelier(x,z,y,top,scale=1):
    rod('Bronze',(x,z,top),(x,z,y),.054,10)
    lathe('Brass',x,z,y,[(.07,-.42),(.27,-.15),(.12,.17),(.29,.5),(.127,1.01),(.21,1.15)])
    for row,(r,h,count) in enumerate([(1.42,.06,18),(.94,.58,12),(.52,1,8)]):
        r*=scale
        ring('Bronze',x,z,y+h,r,.09,.16)
        ring('Brass',x,z,y+h+.08,r+.028,.12,.034)
        for j in range(count):
            a=tau*j/count
            px=x+r*cos(a);pz=z+r*sin(a)
            if j%3==0:
                rod('Brass',(x,z,y+h+.68),(px,pz,y+h),.027,6)
            rod('Brass',(px,pz,y+h),(px,pz,y+h+.2),.044,8,.086)
            globe('Hot' if (j+row)%5 else 'Bronze',px,pz,y+h+.264,.069,6,1.66)
            rod('GoldLight' if j%3==0 else 'Brass',(px,pz,y+h-.09),(px,pz,y+h-.31),.043,5,.006)
    light(x,z,y-.46,warm,32,.85,4.2)
    light(x,z,y+1.46,ivory,13,.6)

def pillar(x,z,y,h,r=.3):
    for signed in [0,1]:
        b=y+signed*(h-.48)
        for off,thick,width,mat in [(0,.15,2.65,'Onyx'),(.15,.09,2.45,'Marble'),(.24,.06,2.37,'Brass'),(.30,.18,2.18,'Onyx')]:
            box(mat,x,z,b+off+thick/2,r*width,r*width,thick,.014)
    rod('Marble',(x,z,y+.38),(x,z,y+h-.38),r,16)
    for a in range(12):
        xx=x+r*cos(a*pi/6);zz=z+r*sin(a*pi/6)
        rod('Onyx',(xx,zz,y+.55),(xx,zz,y+h-.55),.026,5)
    for a in [.51,.63,h-.55]:
        rod('Brass',(x,z,y+a-.035),(x,z,y+a+.035),r*1.1,16)

def gate(f,w,h,prefix=None,braces=None):
    for side in sides:
        if prefix:group(prefix+('L' if side<0 else 'R'))
        a=side*w*.25
        f.b('Ebony',a,0,h*.5,w*.5-.025,.24,h)
        for sign in sides:
            for level,height in [(.53,.82),((h+1)/2,h-1.13)]:
                f.b('Mahogany',a,.133*sign,level,w*.5-.17,.06,height)
                f.frame('Oak',a,.179*sign,level,w*.5-.26,height-.08,.068,.044)
                f.frame('Bronze',a,.196*sign,level,w*.5-.40,height-.21,.025,.038)
            for x in [a-.36*w*.5,a+.36*w*.5]:
                f.b('Bronze',x,.185*sign,h*.5,.056,.048,h-.2)
            f.b('Brass',side*.14,.19*sign,1.25,.15,.08,.58,.01)
            f.r('Bronze',(side*.14,.26*sign,1.11),(side*.14,.26*sign,1.46),.047)
            for level in [.3,h-.3]:
                f.b('Iron',side*(w/2-.21),.194*sign,level,.37,.052,.08)
    # Splintered cross braces, aged enamel route plate and a central lock
    if braces:group(braces)
    elif prefix:group(prefix)
    for j in sides:
        f.b('Timber',.06*j,.25+.035*j,1.24,w*.87,.061,.17,.009,.27*j)
        for k in sides:
            f.dot('Tin',w*.37*k,.29+.035*j,1.24-.27*j*k*w*.37,.023,6)
    f.b('Iron',0,.305,1.3,.27,.10,.31,.016)
    f.dot('Brass',0,.369,1.33,.052)

def public_entry():
    group('Lobby')
    z=11.31
    for sign in sides:
        box('Damask',10*sign,11,4.7,14,.6,9.4)
        box('Ebony',sign*3.04,z+.08,1.49,.33,.31,3.01,.031)
        pillar(sign*3.53,13.64,0,3.07,.254)
        pillar(sign*3.53,11.55,0,3.07,.227)
        sconce(Face(sign*3.53,11.79),0,2.12)
        wainscot(Face(sign*3.625,z),1.25)
    box('Plaster',0,11,6.19,6,.6,6.42)
    box('Oak',0,11.35,2.907,6,.26,.15)
    box('Brass',0,11.52,2.975,6.2,.12,.075)
    group('MainDoors')
    gate(Face(0,11),6,2.91,'MainDoor','MainDoors')
    f=Face(0,11)
    f.b('Black',0,.227,2.26,3.38,.08,.48)
    f.frame('Brass',0,.28,2.26,3.37,.476,.026,.023)
    f.type('GoldLight','S T R O M',0,.304,2.26,1.87,.224)
    for sign in sides:
        for a,b in [((-.14,.17),(.04,.03)),((.04,.03),(-.055,-.01)),((-.055,-.01),(.13,-.19))]:
            f.r('Signal',(sign*1.31+a[0],.31,2.26+a[1]),(sign*1.31+b[0],.31,2.26+b[1]),.023,5)
    group('Lobby')
    # Theater gallery over the center doors, with a coffered soffit and brass fretwork.
    box('Onyx',0,12.5,H-.155,16.4,2.64,.31)
    box('Parquet',0,12.5,H-.022,16.22,2.65,.048)
    box('Mahogany',0,13.74,H-.168,16.52,.3,.34,.028)
    for y in [2.91,3.15]:
        box('Brass',0,13.91,y,16.48,.058,.046)
    for x in [-2.5,-1.25,0,1.25,2.5]:
        box('Hot',x,13.79,2.86,.15,.15,.075,.018)
    light(0,13.1,2.68,warm,6,.39)
    light(0,11.97,1.58,(.95,.33,.11),1.4,.24)
    for sign in sides:
        flight(sign*6.15,cfg['foot'],cfg['landing'],4)
        # paneled stair cheeks
        for side in sides:
            x=sign*6.15+side*2
            for i in range(8):
                t=(i+.5)/8
                z=20.2-6.4*t
                h=3.2*t
                box('Ebony',x,z,h*.5,.18,.8,h+.04)
                if h>.42:
                    f=Face(x+.102*side,z,0,side,0)
                    f.b('Mahogany',0,0,h*.44,.69,.042,h-.28)
                    f.frame('Bronze',0,.025,h*.44,.57,h-.37,.025,.025)
        # Tall windows in the gallery behind the stairs
        f=Face(sign*6.15,11.35,H)
        wainscot(f,4,.95)
        f.art(4 if sign<0 else 5,0,.12,2.76,2.08,2.94)
        for side in sides:
            sconce(f,side*1.54,2.17)
        for x in [3.71,8.39,15.86]:
            base=0 if sign<0 and x==15.86 else H
            pillar(sign*x,11.82,base,9.18-base,.265)
    # Continuous lower passage behind the two flights. The oak paneling
    # marks the actual back of the stairs and leaves a clear route at z=12.6.
    for side in sides:
        x=side*6.15
        f=Face(x,13.83,0,0,-1)
        wainscot(f,3.99,2.63)
        for i in [-1,1]:f.b('Brass',i*.99,.121,1.404,.048,.039,2.23)
        box('Iron',x,12.509,2.837,1.644,.329,.098,.021)
        box('Hot',x,12.509,2.771,1.48,.211,.047)
        light(x,12.5,2.612,ivory,3.8,.39)
        f=Face(x,11.329)
        wainscot(f,4.04,1.1)
        f.b('Slate',0,.077,1.96,3.02,.111,.61)
        f.frame('Bronze',0,.14,1.96,3.09,.664,.045,.061)
        f.type('Paint','LOWER HALL' if side<0 else 'RECEPTION',0,.154,1.96,2.09,.224)
    f=Face(8.138,12.546,0,-1,0)
    f.b('Mahogany',0,0,1.452,2.501,.183,2.9)
    f.frame('Oak',0,.12,1.41,2.32,2.68,.083,.071)
    railing(-4.15,13.81,H,4.15,13.81,H)
    for x in [-2.92,0,2.92]:newel(x,13.81,H)
    # The tall gallery rail now returns around both stair wells.
    # Art deco relief with radial bronze ribs framing the central theater sign.
    f=Face(0,11.34,H)
    f.b('Wine',0,.064,2.73,6.5,.15,5.43)
    f.frame('Brass',0,.167,2.73,6.42,5.32,.052,.06)
    for i in range(31):
        a=pi*i/30
        f.r('Bronze',(.9*cos(a),.19,1.56+.9*sin(a)),(3.08*cos(a),.19,1.56+3.25*sin(a)),.045 if i%3 else .093,6,.017)
    for r in [2.43,2.59,2.96]:
        arc('Brass',0,11.57,H+1.56,r,r,.045,.084)
    f.b('Ebony',0,.279,2.56,5.35,.24,1.24,.078)
    f.frame('Brass',0,.415,2.56,5.25,1.23,.08,.067)
    f.type('GoldLight','N I N O',0,.47,2.56,3.71,.71,True)
    for a in sides:
        for j in range(23):f.dot('Hot' if j%9!=2 else 'Bronze',(j-11)*.214,.467,2.56+a*.51,.032,6)
    light(0,12.58,5.9,warm,8,.61,1.3)

def lobby():
    public_entry()
    box('Tile',0,18,-.115,34,14,.23)
    box('Carpet',0,18,.004,5.25,13.8,.012)
    for sign in sides:
        for a,w in [(2.53,.051),(2.36,.024)]:
            box('Bronze',sign*a,18,.014,w,13.8,.008)
        f=Face(sign*16.68,18,0,-sign,0)
        base=H if sign>0 else 0
        box('Damask',sign*17,20.98,4.7,.6,8,9.4)
        box('Plaster',sign*17,12,4.7,.6,2,9.4)
        box('Damask',sign*17,15,(9.4+base+3.0)*.5,.6,4,9.4-base-3)
        wainscot(Face(sign*16.67,21,0,-sign,0),8)
        poster=sign*2.85
        f.art(0 if sign<0 else 1,poster,.102,2.61,1.51,2.15)
        for s in sides:
            sconce(f,poster+s*1.4,2.56)
        hanging(Face(sign*10.69,11.49),0,.45,8.63,2.48,4.83)
        light(sign*10.68,13.43,6.36,(.79,.64,1),9,.46)
        hanging(Face(sign*16.6,21.34,0,-sign,0),0,.41,8.49,2.11,4.45)
        if sign<0:Face(-9.69,11.32).art(2,0,.11,2.061,.82,1.154)
        f=Face(sign*13.57,11.32,base)
        f.art(3,0,.11,2.53,1.46,2)
        sconce(f,sign*1.32,2.27)
        wainscot(Face(12.4*sign,11.32,base),8.32)
        for x in [10,14]:
            pillar(sign*x,24.43,0,9.12,.33)
        pillar(sign*15.9,18.27,0,9.15,.32)
        for x in [2.7,9,13,15.6]:
            sconce(Face(x*sign,24.94,0,0,-1),0,2.47)
        # Tall stained-glass windows above the lobby entrance
        for x in [0.97,4.02,7.07,10.12,13.17]:
            f=Face(x*sign,24.89,3.84,0,-1)
            f.b('Deep',0,0,2.1,2.21,.12,3.66)
            f.frame('Mahogany',0,.06,2.1,2.52,3.93,.18,.14)
            for j in range(-2,3):
                f.b('Bronze',j*.389,.09,2.1,.05,.09,3.72)
                for k in range(4):
                    if (k+j+int(x))%3==0:f.b('Glass',j*.389,.064,.75+k*.9,.36,.02,.84)
            for k in range(3):f.b('Ebony',0,.098,1.2+k*.9,2.25,.09,.077)
            for s in sides:f.b('Timber',s*.24,.168,2.3,2.93,.086,.16,0,s*.63)
        light(sign*6,23.12,5.55,cold,61,1.1)
        light(sign*14.41,20,4.3,cold,27,1.15)
        rubble(sign*8.87,19.73,0,.87,23)
        rubble(sign*3.38,15.41,0,.62,14)
        litter(sign*6,21.9,9.6,3.67,0,24)
    # The western stair opens onto a walkable, cantilevered overlook. Keep its
    # outer rails and supporting cornice in line with the upper navigation layer.
    edge,front,inner=cfg['overlookLeft'],cfg['overlookFront'],-cfg['outer']
    x=(edge+inner)*.5;z=(front+11.27)*.5
    width=inner-edge;depth=front-11.27
    box('Onyx',x,z,H-.162,width,depth,.318)
    box('Parquet',x,z,H-.022,width,depth,.048)
    box('Mahogany',edge,z,H-.166,.263,depth,.341,.027)
    box('Mahogany',x,front,H-.166,width,.263,.341,.027)
    for y in [H-.277,H-.047]:
        box('Brass',edge-.126,z,y,.055,depth,.038)
        box('Brass',x,front+.126,y,width,.055,.038)
    for u in [edge,inner]:
        newel(u,front,H,True)
        railing(u,front,H,u,11.55 if u==edge else cfg['landing'],H)
    newel(edge,11.55,H)
    railing(edge,front,H,inner,front,H)
    for h in [H+.021,H+.046]:
        box('Brass',edge+.214,z,h,.058,depth,.023)
        box('Brass',x,front-.214,h,width,.056,.023)
    # The rear of the west flight is open. A shallow, boxed soffit spans the
    # whole landing, with every band seated against the slab above it.
    for dx in [edge+.215,inner-.143]:
        box('Oak',dx,z,H-.345,.125,depth,.068)
        box('Brass',dx,z,H-.382,.046,depth,.009)
    for dz in [11.47,13.71,front-.191]:
        box('Oak',x+.036,dz,H-.345,width-.48,.125,.068)
        box('Brass',x+.036,dz,H-.382,width-.356,.046,.009)
    for dz in [12.58,14.604]:
        lathe('Bronze',x,dz,H-.398,[(.153,0),(.213,.04),(.213,.089)],16)
        lathe('Hot',x,dz,H-.417,[(.111,0),(.139,.02)],16)
        light(x,dz,H-.54,ivory,1.43,.23,.82)
    # Upper east landing. A boarded, closed ticket office occupies the void below.
    box('Onyx',12.58,14.36,H-.16,8.84,6.59,.32)
    box('Parquet',12.58,14.35,H-.022,8.81,6.58,.05)
    box('Mahogany',12.52,14.36,1.5,8.7,6.52,3)
    railing(8.16,17.65,H,16.63,17.65,H)
    railing(cfg['outer'],cfg['landing'],H,cfg['outer'],cfg['balconyEdge'],H)
    for x in [8.16,12.48,16.6]:newel(x,17.65,H,True)
    f=Face(12.4,17.638)
    f.b('Ebony',0,.06,1.6,6.02,.13,1.76)
    f.frame('Brass',0,.15,1.6,6.02,1.77,.065,.07)
    f.b('Oak',0,.19,.91,6.51,.41,.122,.024)
    for i in range(21):f.b('Bronze',(i-10)*.276,.15,1.6,.032,.08,1.6)
    for s in sides:
        f.b('Timber',1.47*s,.228,1.52,3.18,.08,.22,0,s*.32)
        sconce(f,3.51*s,1.87)
    f.type('Violet','R E C E P T I O N',0,.15,2.721,3.74,.253)
    box('Onyx',0,18,9.51,34,14,.32)
    for x in [-15.99,-8.46,-3.77,3.77,8.46,15.99]:
        box('Mahogany',x,18,9.08,.39,14,.54,.038)
        box('Bronze',x,18,8.814,.445,14,.037)
    for z in [11.64,15.07,20.99,24.65]:
        box('Oak',0,z,9.13,34,.36,.42)
    for r in [1.98,2.18,2.77]:
        ring('Bronze',0,17.92,9.16,r,.082,.23,40)
    chandelier(0,17.92,5.94,9.41,1.17)
    for sign in sides:
        chandelier(sign*11.94,16.39,6.68,9.38,.71)
        cable('Wire',(sign*8.36,14,8.94),(sign*15.72,18.22,8.91),1.5,.042)
        cable('Wire',(sign*8.36,14,8.94),(sign*15.72,18.22,8.91),2.05,.021)
    light(-1,19,4.1,cold,9,1.6)
    litter(0,18.5,6.5,10.8,0,31)

def curtain(x,z,w,h,phase=0,drop=0):
    steps=round(w*9)
    rows=8
    vs=[];fs=[]
    for j in range(rows+1):
        t=j/rows
        for i in range(steps+1):
            u=i/steps
            a=u*round(w*1.65)*tau+phase
            y=.039+.061*cos(a)*.43+.034*sin(a*.34)
            y+=(h-y)*t
            vs.append((x+w*(u-.5),z+(.17*sin(a)+.049*sin(a*2.0))*(1.16-t*.33)+.092*cos(u*13+t*2),y+drop))
            k=len(vs)-1
            if i and j:fs.append((k-steps-2,k-steps-1,k,k-1))
    add('Curtain',vs,fs)
    for i in range(steps):
        a,b=vs[i],vs[i+1]
        rod('Bronze',(a[0],a[1]+.014,a[2]+.105),(b[0],b[1]+.014,b[2]+.105),.023,5)

def seat(x,z,j):
    # Cast-iron standards, curved velvet back, folding seat and exposed timber arms.
    angle=rng.uniform(-.06,.08) if j else .25
    for side in sides:
        a=x+side*.422
        box('Iron',a,z,.29,.058,.62,.57)
        box('Bronze',a,z,.062,.137,.69,.077)
        box('Oak',a,z,.613,.102,.67,.083,.018)
    box('Mahogany',x,z+.283,.713,.864,.141,.79,.044,(-.16,0,angle))
    box('Leather',x,z+.222,.757,.769,.157,.736,.05,(-.16,0,angle))
    box('Brass',x,z+.39,.896,.145,.028,.067,.008)
    if j:
        box('Leather',x,z-.093,.424,.76,.585,.157,.043)
    else:
        box('LeatherDark',x,z+.08,.52,.76,.59,.12,.022,(1.13,0,0))

def auditorium():
    group('House')
    box('Parquet',0,-1,-.1,26,24,.2)
    box('Carpet',0,-1,.006,3.06,24,.012)
    for s in sides:
        box('Brass',s*1.44,-1,.017,.036,24,.006)
        box('Damask',s*13,-1,5.95,.6,24,11.9)
        box('Faded',s*10.83,-1,.006,2.85,24,.012)
        f=Face(s*12.68,-1,0,-s,0)
        wainscot(f,23.4,1.36)
        for z in [-10.52,-4.92,.68,6.28,10]:
            pillar(s*12.17,z,0,11.51,.335)
            sconce(Face(s*11.79,z,0,-s,0),0,2.71)
        for z in [-7.74,-2.14,3.46,8.29]:
            f=Face(s*12.53,z,0,-s,0)
            f.b('Ebony',0,0,6.35,4.72,.31,4.62)
            f.b('Wine',0,.18,6.52,4.41,.074,4.04)
            f.frame('Brass',0,.27,6.52,4.51,4.12,.065,.086)
            # Private boxes cantilevered over the perimeter aisle.
            f.b('Mahogany',0,.97,4.39,4.76,2.21,.43,.065)
            f.b('Brass',0,2.06,4.28,4.76,.132,.074)
            f.b('Velvet',0,1.99,4.95,4.63,.16,.84)
            f.b('Brass',0,1.99,5.38,4.75,.26,.085)
            for j in range(-3,4):f.b('Bronze',j*.64,2.089,4.96,.052,.063,.79)
            for a in sides:
                f.b('Mahogany',a*2.24,1.07,4.95,.17,2.05,.85)
                for j in range(4):
                    f.r('Curtain',(a*(1.44+j*.19),.51,4.57),(a*(1.84+j*.13),.45,8.77),.14,7,.169)
            for m in [-1,1]:
                f.r('Brass',(0,2.18,4.67),(m*.28,2.18,4.96),.034)
                f.r('Brass',(0,2.18,5.24),(m*.28,2.18,4.96),.034)
            light(*f.p(0,1.44,6.28),warm,5,.54,1.44)
        for z in [-7.74,3.46]:
            hanging(Face(s*10.23,z,0,-s,0),0,.22,8.91,2.25,5.57)
            light(s*8.7,z,6.55,(.74,.56,1),6,.4)
        for z in [-10.1,-4.5,1.1,6.7]:
            box('Brass',s*12.29,z,9,1.2,.42,1.21)
        group('Seats')
        for j in range(6):
            for i in range(7):
                x=s*(2.03+i*1.069+rng.uniform(-.058,.058))
                z=-7+j*1.65+rng.uniform(-.065,.065)
                if (i,j,s) in [(5,4,-1),(1,3,1),(0,5,-1),(3,2,1)]:
                    rubble(x,z,0,.42,10)
                    box('Leather',x,z,.21,.76,.68,.21,.025,(.2,.18,.63))
                else:seat(x,z,rng.random()>.23)
        group('House')
        for z in [-9.6,-4.68,.67,6.47]:
            rubble(s*rng.uniform(9.23,11.69),z,0,.98,19)
        litter(s*5,2.8,9.57,7.52,0,39)
        f=Face(s*7.93,10.68,0,0,-1)
        wainscot(f,9.37)
        f.art(6 if s<0 else 7,0,.104,2.59,1.51,2.18)
        for k in sides:sconce(f,k*2.15,2.44)
    # Rear projection gallery and upper architrave
    box('Damask',0,10.973,10.61,26,.53,2.76)
    box('Mahogany',0,9.71,4.326,25.2,2.02,.43)
    box('Brass',0,8.67,4.22,25.3,.13,.052)
    railing(-12.3,8.79,4.51,12.3,8.79,4.51)
    for x in [-8,-4,0,4,8]:newel(x,8.79,4.51)
    for x in [-2.6,0,2.6]:
        f=Face(x,10.57,6.12,0,-1)
        f.b('Carbon',0,0,0,1.66,.32,1.02)
        f.frame('Bronze',0,.17,0,1.64,1.02)
        f.dot('Frost' if x==0 else 'Glass',0,.28,0,.28 if x==0 else .16,18)
    light(0,9.8,6.12,cold,9,.36,2.5)
    box('Onyx',0,-1,12.1,26,24,.36)
    for z in [-12,-7.8,-3.6,.6,4.8,9]:
        box('Mahogany',0,z,11.56,26,.6,.72,.028)
        box('Brass',0,z,11.17,26,.68,.085)
    for x in [-10,-5.2,5.2,10]:
        box('Oak',x,-1,11.58,.45,24,.74)
    for z in [-5.6,3.18]:
        chandelier(0,z,8.06,11.9,.99)
        light(0,z,4.61,cold,23,1.3)
    for x in [-7.6,7.6]:
        for z in [-7,4]:
            pendant(x,z,11.68,7.27,.44,True)
            light(x,z,5.6,cold,16,.8)
    cable('Wire',(-12,1.2,9.8),(7.8,6.02,10.51),4.52,.043)
    cable('Wire',(-12,1.5,9.8),(7.9,6.12,10.61),4.14,.023)

def stage():
    group('Stage')
    box('Parquet',0,-19,-.1,26,12,.2)
    box('Carbon',0,-19,11.9,26,12,.35)
    box('Ash',0,-25.21,5.98,26,.43,11.96)
    for sign in sides:
        box('Brick',13*sign,-23,5.95,.6,4,11.9)
        box('Brick',13*sign,-15,5.95,.6,4,11.9)
        box('Brick',13*sign,-19,7.42,.6,4,8.95)
        for x in [9.06,11.77]:
            box('Iron',sign*x,-22.45,5.82,.19,.21,11.68)
        for j in range(6):
            x=sign*(8.35+j*.59)
            cable('Wire',(x,-24.51,10),(x+sign*.7,-14.83,11.42),rng.uniform(2.17,5),.044)
        for z in [-22.5,-18,-14.7]:
            pendant(8.79*sign,z,11.64,5.22,.39,z!=-18)
            light(8.7*sign,z,4.18,cold if z!=-18 else warm,12,.5)
        f=Face(9.32*sign,-24.94)
        f.type('Paint','B Ü H N E',0,.1,3.18,2.95,.38)
        for j in range(5):
            f.b('Iron',.46*j,.16,1.26,.092,.142,2.52)
        rubble(sign*11.3,-21.68,0,.74,27)
        litter(sign*6.82,-19.85,7.58,8.54,0,34)
    for z in [-23,-18,-15]:
        for h in [8.39,9.21]:
            rod('Iron',(-12.7,z,h),(12.7,z,h),.094)
        for i in range(30):
            x=-12.6+i*.84
            rod('Tin',(x,z,8.4 if i%2 else 9.19),(x+.84,z,9.19 if i%2 else 8.4),.033,6)
    # Fabric projection screen, stained lath backing, control cables
    f=Face(0,-24.94)
    f.b('Ebony',0,.08,6.02,15.38,.26,6.52)
    f.b('Cream',0,.21,6.02,14.94,.085,6.11)
    f.frame('Bronze',0,.24,6.02,15.24,6.42,.12,.13)
    for x in [-5,0,5]:
        light(x,-21.38,6.48,(.68,.83,1),23,.94)
    for sign in sides:
        for i in range(4):
            cable('Wire',(sign*(1.2+i*.23),-24.61,.19),(sign*(7.74+i*.39),-23.51,3.87),.87,.027)
    # Deep proscenium, cut velvet legs and a swagged border.
    group('Arch')
    box('Plaster',0,-13,10.42,26,.62,3.44)
    for sign in sides:
        box('Wine',sign*10.15,-13,4.4,5.7,.58,8.8)
        for x in [7.59,8.38,11.79]:
            pillar(x*sign,-12.15,0,10.47,.34 if x!=8.38 else .24)
        curtain(sign*10,-12.19,2.38,9.69)
        hanging(Face(sign*10,-11.48),0,.28,9.11,2.62,6.89)
        light(sign*10,-9.41,6.18,(.72,.55,1),10,.66)
        for y in [.42,8.73,9.33]:
            box('Brass',sign*10,-11.91,y,2.59,.31,.137,.025)
        for z in [-11.42,-13.72]:
            light(sign*9.97,z,2.61,(1,.22,.088),8,.42,1.5)
        light(sign*5.5,-10.8,1.14,ivory,14,.47)
        light(sign*5,-10.7,6.95,warm,16,.44)
        for i in range(7):
            x=sign*(1.81+i*.77)
            rod('Iron',(x,-12.36,8.24),(x,-11.84,7.85),.122,9,.23)
            rod('Hot',(x,-11.84,7.85),(x,-11.82,7.83),.192,10)
    for y,mat,h in [(8.71,'Mahogany',.27),(8.92,'Brass',.12),(9.2,'Onyx',.37),(9.44,'Brass',.14)]:
        box(mat,0,-12.12,y,24.3,1.43,h,.024)
    for i in range(5):
        x=(i-2)*3.27
        for j in range(3):
            arc('Brass' if j==2 else 'Velvet',x,-11.51,8.71,1.625,.85+j*.31,.052 if j==2 else .31,.23,pi,tau)
    arc('Brass',0,-11.87,9.44,5.47,1.71,.18,.21)
    for j in range(27):
        a=j*pi/26
        globe('GoldLight',5.38*cos(a),-11.64,9.44+1.66*sin(a),.065,6)
    f=Face(0,-11.79)
    light(0,-10.74,9.57,warm,6,.53)
    for sign in sides:
        group('CurtainL' if sign<0 else 'CurtainR')
        curtain(sign*3.73,-13,7.51,8.83,sign*.8)
