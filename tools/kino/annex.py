"""Working rooms, alley, boarded entrances and the east service stair."""
from workshop import *
from palace import gate, flight, pillar, railing

def level(x,z):
    return H if x>8 and 7<=z<=21 else 0

def breach(f):
    # Model the exterior lane rather than hiding approaching actors behind a painted wall.
    for s in sides:
        f.b('Onyx',1.37*s,.2,1.44,.22,.46,2.88,.029)
        f.b('Oak',s*1.27,.38,1.42,.116,.11,2.59)
        for j in range(4):f.b('Iron',s*1.26,.443,.6+j*.5,.178,.04,.097)
    f.b('Brick',0,-.14,.193,2.62,.46,.386)
    f.b('Onyx',0,.15,.413,3.02,.83,.134,.025)
    f.b('Onyx',0,.11,2.684,3.31,.64,.21,.026)
    f.b('Bronze',0,.28,2.832,3.05,.24,.092)
    for x in [-1,-.5,0,.5,1]:f.b('Wire',x,.08,2.43,.032,.038,.35)
    f.b('Iron',0,.078,2.23,2.65,.058,.064)
    light(*f.p(0,-.71,2.54),cold,5,.36,.86)

def wall_with_windows(f,width,height,centers,mat):
    last=-width/2
    for u in sorted(centers):
        f.b(mat,(last+u-1.27)/2,-.149,height/2,u-1.27-last,.32,height)
        f.b(mat,u,-.149,(height+2.49)/2,2.54,.32,height-2.49)
        last=u+1.27
    if width/2>last:f.b(mat,(last+width/2)/2,-.149,height/2,width/2-last,.32,height)

def shell():
    group('Lobby')
    wall_with_windows(Face(0,25,0,0,-1),34,9.4,[-6,6],'Plaster')
    for s in sides:
        wainscot(Face(s*2.31,24.96,0,0,-1),4.52)
        wainscot(Face(s*12.13,24.96,0,0,-1),9.42)
    for i,(x,z,nx,nz,idx) in enumerate(cfg['windows']):
        group('Window'+str(i))
        breach(Face(x-nx*.91,z-nz*.91,level(x,z),nx,nz))
    for i,(x,z,nx,nz,cost,name) in enumerate(cfg['gates']):
        group('Portal'+str(i))
        f=Face(x,z,level(x,z),nx,nz)
        for side in sides:
            f.b('Onyx',side*2.04,0,1.55,.23,.88,3.1,.019)
            f.b('Brass',side*1.933,.411,1.5,.053,.091,2.97)
            f.b('Plaster',side*2.11,0,.23,.42,.97,.45,.04)
            sconce(f,side*2.24,2.19,i in [1,2,6])
        f.b('Mahogany',0,.028,3.098,4.67,.93,.31,.029)
        f.b('Bronze',0,.04,3.256,4.93,.99,.073,.013)
        f.b('Ebony',0,.49,3.32,3.4,.19,.53,.028)
        f.frame('Brass',0,.598,3.32,3.33,.494,.023,.026)
        f.type('Hot',['KELLER','HOF','MAGAZIN','BÜHNE','BALKON','FOYER','GARDEROBE','BÜHNE'][i],0,.625,3.32,2.12,.24,True)
        light(*f.p(0,.91,3),warm,2.78,.24,.83)
        group('Gate'+str(i))
        gate(f,4,3.0,'Gate'+str(i))
        f.b('Green',0,.246,2.16,1.84,.08,.527)
        f.frame('Bronze',0,.295,2.16,1.81,.49,.032,.047)
        f.type('White',str(cost),0,.327,2.16,1.08,.31)

def halls():
    for s in sides:
        east=s>0
        group('Upper' if east else 'Lower')
        y=H if east else 0
        finish='Teal' if east else 'GreyBrick'
        box('Parquet' if east else 'Gravel',s*23,14,y-.12,12,14,.24)
        box('Ash',s*23,14,y+4.82,12,14,.24)
        box(finish,s*23,21.18,y+2.4,12,.36,4.81)
        wall_with_windows(Face(s*29,14,y,-s,0),14,4.8,[2*s],finish)
        box(finish,s*19,7,y+2.4,4,.58,4.8)
        box(finish,s*27,7,y+2.4,4,.58,4.8)
        box(finish,s*23,7,y+3.91,4,.58,1.82)
        box(finish,s*17,10,y+2.4,.61,6,4.8)
        f=Face(s*23,20.96,y,0,-1)
        if east:
            wainscot(f,11.53)
            wainscot(Face(28.928,11,y,-1,0),7.2)
            for v in [-3.44,3.44]:
                f.art(4 if v<0 else 5,v,.153,2.54,1.61,2.01)
                sconce(f,v*.59,2.1)
            box('Carpet',23,12.97,y+.008,3.58,11.89,.016)
            for a in [21.35,24.65]:box('Bronze',a,12.97,y+.022,.047,11.89,.012)
            # Hanging corporate pennants on the east gallery
            for u in [-4.3,4.3]:
                f=Face(23+u,7.33,y)
                hanging(f,0,.19,4.29,1.68,3.46)
        else:
            for i in range(4):
                x=-18.14-i*.32
                rod('Iron' if i%2 else 'Rust',(x,7.34,4.15),(x,20.72,4.15),.117,9)
                for z in [9.15,13.24,17.16]:rod('Tin',(x,z,4.15),(x,z+.083,4.15),.144)
            f.type('Paint','LAGER  02',.53,.046,2.74,3.91,.52)
            for j in range(6):
                f.b('Military',-1.92+j*.74,.37,1.12,.71,.73,2.23,.028)
                f.frame('Iron',-1.92+j*.74,.747,1.11,.67,2.16,.031,.044)
                for k in range(5):f.b('Carbon',-1.92+j*.74,.761,1.69+.063*k,.38,.033,.034)
                f.b('Tin',-1.72+j*.74,.785,1,.05,.053,.19)
            light(-23,19.42,2.61,cold,6,.54)
        for z in [8.61,13.93,18.89]:
            box('Timber',s*23,z,y+4.44,11.71,.26,.49,.019)
            pendant(s*23,z,y+4.43,y+3.68,.41,z==13.93)
        for j in [20.2,25.3]:
            box('Timber',s*j,14,y+4.4,.15,13.68,.27)
        for z in [8.31,19.7]:rubble(s*18.83,z,y,.73,14)
        litter(s*23,13.43,8,10,y,28)
        cable('Wire',(s*17.18,8.54,y+4.24),(s*27.88,13.83,y+4.42),1.54,.037)
    group('Foyer')
    box('Tile',23,-2,-.11,12,18,.22)
    box('Plaster',23,-2,8.04,12,18,.22)
    box('Teal',23,7,1.6,12,.6,3.2)
    box('Teal',17,-2,4,.61,18,8)
    wall_with_windows(Face(29,-2,0,-1,0),18,8,[-1],'Damask')
    wainscot(Face(17.32,-2,0,1,0),17.36)
    flight(23,.4,6.8,4)
    box('Oak',23,6.9,H-.071,4,.33,.15)
    for x in [20.93,25.07]:
        for j in range(8):
            box('Oak',x,.8+.8*j,(j+.6)*.2,.137,.8,(j+.6)*.4)
    for z in [-8.13,-1.8,5.36]:
        pillar(18.01,z,0,7.94,.28)
        box('Mahogany',23,z,7.63,12,.38,.56)
        pendant(23,z,7.5,6.44,.78,z==-1.8)
    f=Face(17.37,0,0,1,0)
    for j in [0,1,2]:
        f.art(j,6.12-j*4.13,.12,4.63,2.03,3.15)
    f=Face(28.85,0,0,-1,0)
    for j in [-8,1,5]:
        f.art(2 if j==1 else 3,j,.09,2.43,1.58,2.33)
        sconce(f,j-1.42,2.57)
    for x in [19,27]:hanging(Face(x,-10.64),0,.21,7.59,1.98,4.84)
    light(22,-3,3.41,warm,8,.83)
    litter(23,-4,9.67,8.14)
    rubble(27.39,-9.8,0,1.28,21)

def alley():
    group('Alley')
    box('Gravel',-23,-2,-.11,12.08,18,.22)
    wall_with_windows(Face(-29,-2,0,1,0),18,13,[1],'GreyBrick')
    box('Brick',-17,-2,5.73,.61,18,11.46)
    # A moonlit light well between rows of boarded apartments.
    for s in sides:
        side=-23+5.63*s
        f=Face(side,-2,0,-s,0)
        for y in [4.62,7.88,11]:
            f.b('Onyx',0,.04,y-1.21,18,.63,.17)
            for j in range(5):
                u=(j-2)*3.41
                f.b('Ebony',u,.132,y,1.83,.18,2.34)
                f.b(rng.choice(['Glass','Deep','Carbon','Carbon','GoldLight']),u,.24,y,1.55,.07,2.07)
                f.frame('Iron',u,.308,y,1.67,2.28,.114,.13)
                f.b('Iron',u,.364,y,.058,.105,2.21)
                f.b('Iron',u,.364,y+.31,1.66,.105,.067)
                f.b('Ash',u,.31,y-1.11,2,.5,.115)
                if rng.random()<.42:
                    for k in range(2):f.b('Timber',u,.47,y+.45*k,1.97,.082,.2,0,rng.uniform(-.43,.43))
        for z in [-9.08,4.35]:
            f.r('Iron',(z,0,.06),(z,0,11.32),.113)
        for j in range(3):
            x=-23+s*(2.1+j*.68)
            box('Brick',x,7.12,6.55,.51,1,3.67)
        light(-23+4*s,1.6,4.97,cold,21,1.23)
    for x in [-19.02,-26.98]:hanging(Face(x,-10.62),0,.38,9.39,2.02,5.91)
    for j in range(6):
        cable('Wire',(-28.72,-9+j*2.31,8.6),(-17.3,-7.82+j*2.31,7.44),rng.uniform(.8,2.43),.024)
    for z in [-9.72,5.71]:
        rubble(-26.57,z,0,1.03,37)
        rubble(-18.43,z,0,1.08,31)
    for z in [-6.43,-.49,4.9]:
        for j in range(9):
            box('Iron',-22.9+j*.077,z,.016,.041,1.24,.032)
    # Fire escape with steel catwalk and a broken ladder
    box('Iron',-18.47,-4.1,4.2,2.31,10.3,.13)
    railing(-19.62,-9.18,4.26,-19.62,1.02,4.26)
    for z in [-8.91,-6.37,-3.77,-1.21,.85]:
        rod('Iron',(-19.58,z,4.14),(-17.34,z,2.64),.08)
    for z in [-7.4,-6.56]:rod('Iron',(-19.64,z,2.51),(-19.64,z,5.34),.051)
    for j in range(9):rod('Iron',(-19.64,-7.4,2.68+j*.32),(-19.64,-6.56,2.68+j*.32),.038)
    for z in [-6.2,2.24]:
        light(-22.6,z,7.4,(.38,.65,1),59,1.5)
    for x,z in [(-27.43,5.91),(-18.16,-9.64)]:
        f=Face(x,z,0,1 if x<-22 else -1,0)
        f.b('Iron',0,.03,2.45,.5,.31,.34)
        f.b('GoldLight',0,.2,2.43,.32,.09,.235)
        light(*f.p(0,.49,2.43),warm,5,.25,2.5)
    litter(-23,-1,8,14,0,22)

def crate(x,z,y,size=1):
    box('Timber',x,z,y+size*.5,size,size,size,.023)
    for j in range(4):
        f=Face(x,z,y,round(sin(j*pi/2)),round(cos(j*pi/2)))
        f.frame('Oak',0,size*.52,size*.5,size,size,.094,.075)
        f.b('Birch',0,size*.522,size*.5,size*1.11,.054,.079,0,.77)
        for s in sides:f.b('Iron',size*.39*s,size*.548,size*.5,.035,.02,size)
    for u in [-.33,.33]:box('Iron',x+size*u,z,y+size+.009,.058,size,.022)

def backstage():
    for s in sides:
        east=s>0
        group('Dressing' if east else 'Storage')
        mat='Teal' if east else 'Brick'
        box('Parquet' if east else 'Gravel',s*21,-18,-.1,16,14,.2)
        box('Ash',s*21,-18,5.66,16,14,.32)
        box(mat,s*21,-25.21,2.78,16,.42,5.56)
        wall_with_windows(Face(29*s,-18,0,-s,0),14,5.53,[s],mat)
        box(mat,s*17,-11,2.78,8,.6,5.56)
        box(mat,s*27,-11,2.78,4,.6,5.56)
        box(mat,s*23,-11,4.24,4,.6,2.59)
        box('Brick' if s<0 else 'Teal',s*23,-11,8.7,12,.63,6.41)
        if s<0:
            box('GreyBrick',-23,7,8.36,12,.61,7.28)
        for z in [-22.8,-18.4,-13.8]:
            box('Iron',21*s,z,5.2,16,.28,.48)
            pendant(21*s,z,5.07,4.16,.48,z==-18.4)
        for z in [-21.13,-14.7]:
            cable('Wire',(14*s,z,5.16),(28.41*s,z-.89,5.19),1.59,.034)
        for x in [14.72,27.71]:rubble(x*s,-23.4,0,.86,21)
        litter(s*21,-18,13.2,11.6,0,31)
    group('Dressing')
    wainscot(Face(21,-24.96),15.4)
    for j in range(3):
        x=15.46+j*2.98
        f=Face(x,-24.73)
        f.b('Mahogany',0,.45,.45,2.81,.87,.9,.023)
        f.b('Marble',0,.45,.951,2.97,1,.117,.029)
        f.b('Glass',0,.074,2.05,2.46,.137,2.02)
        f.frame('Brass',0,.197,2.05,2.49,2.02,.084,.114)
        for side in sides:
            for k in range(5):
                globe('Hot' if (j+k)%4 else 'Onyx',*f.p(side*1.13,.272,1.31+k*.36),.086,7)
            for k in range(3):
                f.b('Oak',side*.67,.906,.18+k*.27,1.26,.09,.24)
                f.dot('Brass',side*.67,.983,.18+k*.27,.041,7)
        for k in range(8):
            u=rng.uniform(-1.22,1.22)
            lathe(rng.choice(['Green','Grape','Tin','Red']),*f.p(u,.57,1.02),[(.071,0),(.071,.18),(.035,.21),(.035,.284)],7)
        light(x,-23.84,2.53,ivory,4,.45,1.42)
    for j in range(3):
        f=Face(28.92,-23.91+j*2.19,0,-1,0)
        f.art(j,0,.103,2.27,1.27,1.81)
    f=Face(17.37,-11.34,0,0,-1)
    # Garment rack with individually draped costume covers.
    f.r('Iron',(-3,.64,2.35),(2.19,.64,2.35),.046)
    for a in [-2.96,2.12]:f.r('Iron',(a,.64,0),(a,.64,2.35),.055)
    for j in range(12):
        u=-2.7+j*.39
        f.r('Bronze',(u,.64,2.35),(u,.64,2.15),.029)
        lathe(rng.choice(['Wine','Cloth','Blue','Plum','Military']),*f.p(u,.64,.24),[(.24,0),(.146,.91),(.234,1.66),(.082,1.92)],7)
    for j in [14.07,27.72]:sconce(Face(j,-11.34,0,0,-1),0,2.85)
    group('Storage')
    for x,z in [(-27,-23.6),(-26,-23.6),(-27,-22.6),(-19,-23.6),(-15,-23.6),(-14.45,-12.43),(-26.74,-12.39)]:
        crate(x,z,0,.98)
        if x in [-27,-15,-26.74]:crate(x,z,.98,.97)
    for x in [-24,-22.72,-21.44]:
        lathe('Petrol',x,-24,0,[(.52,0),(.57,.16),(.57,2.8),(.42,3),(.23,3.12),(.21,3.67)])
        for h in [.24,1.89,2.74]:ring('Rust',x,-24,h,.59,.08,.106,18)
        rod('Tin',(x,-24,3.56),(x,-24,5.44),.1)
    f=Face(-18,-24.76)
    light(-22.9,-22.35,1.56,red,6,.33,1.46)
    for x in [-27.9,-14.65]:
        for j in range(3):rod('Rust',(x,-24.84,4.46+.28*j),(x,-11.32,4.46+.28*j),.108,9)
        light(x,-16.41,3.4,cold,7,.41)

def booth():
    group('Booth')
    box('Parquet',0,-30,-.11,12,8,.22)
    box('Ash',0,-30,4.38,12,8,.26)
    box('Teal',0,-34.19,2.2,12,.38,4.4)
    box('Mahogany',0,-25.81,2.2,12,.38,4.4)
    for s in sides:
        box('Brick',s*6.18,-30,2.2,.36,8,4.4)
        wainscot(Face(s*5.96,-30,0,-s,0),8)
        f=Face(s*5.9,-30,0,-s,0)
        for j in range(3):f.art((j+1+s)%4,j*2.43-2.43,.087,2.41,1.21,1.76)
        pendant(3.1*s,-30,4.24,3.52,.35)
        # Period twin-reel projectors
        x=s*3.4
        box('Carbon',x,-27.85,.58,.96,1.57,1.16,.058)
        box('Iron',x,-27.94,1.51,.87,1.41,.72,.044)
        rod('Brass',(x,-27.37,1.62),(x,-26.67,1.62),.191,18,.28)
        rod('Frost',(x,-26.69,1.62),(x,-26.63,1.62),.23,18)
        for z in [-28.59,-27.27]:
            rod('Iron',(x,-27.82,1.68),(x,z,2.43),.076,8)
            for k in sides:
                f=Face(x+k*.18,z,2.42,k,0)
                f.dot('Tin',0,.013,0,.55,24)
                f.dot('Wire',0,.047,0,.5,24)
                f.dot('Brass',0,.075,0,.095,12)
                for j in range(6):
                    a=j*tau/6
                    f.r('Tin',(0,.073,0),(.51*sin(a),.073,.51*cos(a)),.032,5)
        box('Deep',x,-26.091,1.71,1.56,.21,.88)
        f=Face(x,-26.25,0,0,-1)
        f.frame('Brass',0,0,1.71,1.71,1.04,.063,.08)
        light(x,-26.4,1.64,cold,1.5,.18,1.07)
    litter(0,-30,8,6,0,25)

def build():
    shell()
    halls()
    alley()
    backstage()
    booth()
