"""Mechanical stage equipment. All game-facing placements come from kino.json."""
from workshop import *
from annex import level

def vendor(i,x,z,nx,nz,name,cost):
    group('Vendor'+str(i))
    f=Face(x-.37*nx,z-.37*nz,level(x,z),nx,nz)
    color=['Sky','Red','Yellow','Green','Grape'][i]
    face=['Radium','Signal','GoldLight','Neon','Pink'][i]
    f.b('Carbon',0,0,.124,1.32,.87,.23,.045)
    f.b(color,0,0,1.19,1.27,.84,2.15,.09)
    f.b('Cream',0,.42,1.68,1.19,.045,.86,.021)
    f.b('Black',0,.48,1.74,1.06,.075,.56,.032)
    f.frame('Brass',0,.527,1.74,1.03,.534,.033,.043)
    title=name.split()
    for j,line in enumerate(title):
        f.type(face,line.upper(),0,.551,1.74+(.111-j*.219 if len(title)==2 else 0),.85,.155 if len(title)>1 else .18,True)
    for h in [.24,.39,1.284,2.1]:
        f.b('Tin',0,.014,h,1.29,.88,.041,.009)
    for sign in sides:
        f.b('Tin',sign*.537,.427,.84,.057,.067,.82)
        f.b(face,sign*.419,.43,.87,.027,.036,.65)
    f.b('Wire',-.078,.437,.826,.54,.044,.506,.02)
    f.frame('Tin',-.078,.463,.826,.54,.503,.039,.067)
    f.b('Tin',.28,.465,1.05,.116,.095,.21,.013)
    f.b('Black',.28,.536,1.075,.058,.027,.021)
    for j in range(5):f.b('Iron',0,.454,.213+j*.043,.83,.043,.018)
    f.r('Brass',(0,0,2.08),(0,0,2.63),.074)
    f.r('Bronze',(0,-.11,2.59),(0,.12,2.59),.4,24)
    f.dot(face,0,.13,2.59,.35,24)
    f.dot(color,0,.154,2.59,.292,24)
    if i in (0,1):
        for k in sides:f.b('White',0,.183,2.59,.378 if k==1 else .104,.043,.104 if k==1 else .378)
    else:f.type('White',str(i+1),0,.179,2.59,.231,.33,True)
    light(*f.p(0,.94,1.81),[ice,red,warm,(.14,1,.39),(.8,.33,1)][i],1.8,.3,1.63)

def chest(i,x,z,nx,nz):
    group('Mystery'+str(i))
    y=H if i==8 else level(x,z)
    f=Face(x,z,y,nx,nz)
    f.b('Ebony',0,0,.426,2.21,.91,.78,.034)
    f.b('Oak',0,0,.859,2.31,.99,.201,.031)
    for j in range(4):
        f.b('Timber',0,.469,.171+j*.153,2.175,.045,.142)
    for a in [-1.02,-.73,.73,1.02]:
        f.b('Iron',a,0,.507,.113,1.021,.934,.018)
        for k in range(4):f.dot('Brass',a,.526,.156+.231*k,.026,6)
    f.b('GoldLight',0,.489,.75,2.23,.024,.038)
    for j in sides:
        f.type('Hot','?',.367*j,.517,.443,.26,.421,True)
        f.b('Brass',j*.079,.525,.706,.096,.074,.213)
    f.b('Iron',0,.54,.688,.157,.09,.178,.018)

def pad(name,x,z,r):
    group(name)
    rod('Iron',(x,z,.009),(x,z,.051),r,48)
    for i in range(6):
        ring(['Tin','Iron','Bronze','Iron','Brass','Steel'][i],x,z,.064,r*(1-i*.142),r*.119,.042,48)
    for s in [.41,.83]:ring('Radium',x,z,.094,r*s,.028,.014,48)
    for j in range(16):
        a=tau*j/16
        box('Bronze',x+cos(a)*r*.69,z+sin(a)*r*.69,.085,r*.57,.066,.042,0,(0,0,a))
        box('Frost',x+cos(a)*r*.927,z+sin(a)*r*.927,.097,.054,.136,.012,0,(0,0,a))
    rod('Brass',(x,z,.065),(x,z,.097),r*.235,24)
    ring('Frost',x,z,.1,r*.165,.034,.011,24)
    if name=='StagePad':
        for j in range(4):
            a=pi/4+j*pi/2
            px=x+cos(a)*r;pz=z+sin(a)*r
            lathe('Iron',px,pz,0,[(.26,.03),(.26,.29),(.16,.39),(.16,2.1),(.246,2.23),(.23,2.48),(.13,2.62)])
            for k in range(9):
                ring('Bronze',px,pz,1.03+k*.132,.218,.082,.048,12)
                ring('Radium',px,pz,1.09+k*.132,.166,.035,.034,12)
            globe('Frost',px,pz,2.74,.15)
            rod('Brass',(px,pz,2.66),(px,pz,3.23),.09)
            light(px,pz,2.87,ice,2,.24,1.49)
        for rad,y,mat in [(r+.21,3.27,'Iron'),(r+.06,3.11,'Bronze'),(r+.07,3,'Radium'),(r-.04,3.46,'Steel')]:
            ring(mat,x,z,y,rad,.19,.13,48)
        for i in range(3):
            cable('Wire',(x-1.53,z-.68+i*.68,3.42),(x-7.56-i*.52,z-1.48,5.42+i*.49),1.36,.063)
        light(x,z,2.41,ice,5,.68,2.17)
    light(x,z,.43,ice,1.36,.42,.88)

def grid():
    group('Switch')
    f=Face(0,-24.62)
    f.b('Iron',0,0,1.41,1.78,.52,2.82,.052)
    f.b('Military',0,.294,1.46,1.68,.16,2.56,.03)
    f.frame('Bronze',0,.407,1.46,1.59,2.51,.05,.045)
    f.b('Carbon',0,.407,1.59,1.24,.104,1.41)
    for side in sides:
        f.dot('Cream',side*.33,.482,2.009,.163,14)
        f.r('Iron',(side*.33,.515,2.01),(side*.33-.05,.515,2.12),.014)
        f.r('Brass',(side*.34,.507,1.45),(side*.34,.839,1.044),.043)
        for i in range(4):f.b('Carbon',side*.32,.399,.36+i*.09,.58,.054,.044)
    f.r('Red',(-.44,.839,1.044),(.44,.839,1.044),.089,12)
    f.type('GoldLight','S T R O M',0,.452,2.483,1.26,.193)
    light(0,-23.51,2.21,warm,3,.41)
    group('Bench')
    f=Face(0,-33.34)
    f.b('Iron',0,0,1.13,2.73,1.13,2.26,.169)
    f.b('Jade',0,.37,1.14,2.51,.61,2.13,.113)
    f.b('Tin',0,.06,.13,2.77,1.37,.24,.06)
    f.b('Cream',0,.668,1.64,2.31,.32,1.12,.061)
    f.b('Carbon',0,.834,1.51,1.93,.1,.58,.034)
    f.b('Radium',0,.909,1.73,1.74,.081,.056)
    f.b('Iron',0,.89,1.09,2.26,.66,.12,.033)
    for i in range(-8,9):f.b('Tin',.1*i,.76,.61,.055,.063,.524)
    for s in sides:
        for j in range(7):
            f.b('Brass',1.27*s,.37,1.33+j*.112,.234,.72,.051,.011)
        f.r('Iron',(s*.76,0,2.12),(s*.76,0,2.7),.079)
    f.b('Jade',0,.12,2.54,3.03,.44,.69,.149)
    f.type('White','PACK-A-PUNCH',0,.36,2.59,2.64,.29,True)
    light(0,-32,1.66,ice,3.4,.33,1.92)

def build():
    for i,info in enumerate(cfg['perks']):vendor(i,*info)
    for i,info in enumerate(cfg['boxes']):chest(i,*info)
    pad('LobbyPad',0,15,1.66)
    pad('StagePad',0,-17,1.96)
    pad('Return',0,-27,1.035)
    grid()
    for i,(x,z) in enumerate(cfg['traps']):
        group('Trap'+str(i))
        y=level(x,z)
        for r in [.46,.63]:
            ring('Iron',x,z,y+.026,r,.104,.042,16)
        for j in range(8):
            a=tau*j/8
            box('Signal' if i==4 else 'Frost',x+.55*cos(a),z+.55*sin(a),y+.055,.19,.062,.018,0,(0,0,a))
        for j in range(-3,4):box('Iron',x+j*.096,z,y+.032,.054,.638,.031)
        # The live effect uses this socket, leaving the crossing clear.
    for i,(x,z) in enumerate(cfg['turrets']):
        group('Sentinel'+str(i))
        lathe('Iron',x,z,0,[(.36,0),(.36,.13),(.18,.19),(.13,.76),(.32,.89),(.32,1.1)])
        ring('Signal',x,z,.98,.337,.05,.079,18)
        globe('Military',x,z,1.27,.427,16)
        for j in sides:
            rod('Iron',(x+.246*j,z,1.24),(x+.514*j,z,1.24),.257,14)
            rod('Brass',(x+.478*j,z,1.24),(x+.53*j,z,1.24),.144,14)
        rod('Signal',(x,z+.38,1.29),(x,z+.46,1.29),.127,12)
