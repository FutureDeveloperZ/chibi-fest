"""Offstage approaches for the eight breakable windows. The street is continuous
across both lobby windows. The others turn into lit cross passages."""
from workshop import *
from research import sign, trunk, plate, violet

lane=cfg['approach']
bend=lane['bend']
half=lane['halfWidth']
end=lane['run']+1
near,far=bend-half,bend+half

def passage(f,s,index):
    # Work outwards from the interaction point rather than the movable boards.
    top=3.36
    floor='Gravel' if index<5 else 'Mosaic'
    finish=['GreyBrick','Brick','Brick','Damask','Teal','GreyBrick'][index-2]
    beam='Rust' if index in (2,3,4) else 'Iron'
    lamp='Frost' if index%2 else 'Hot'
    tone=cold if index%2 else warm
    def slab(mat,lo,hi,a,b,y,h):
        f.b(mat,s*(lo+hi)/2,-(a+b)/2,y,hi-lo,b-a,h)
    for a,b in [(-half,half),(half,end)]:
        front=.99 if a<0 else near
        slab(floor,a,b,front,far,-.1,.2)
        slab('Ash',a,b,front,far,top+.102,.205)
    slab(finish,-half-.21,-half,1,far,top/2,top)
    slab(finish,half,half+.21,1,near,top/2,top)
    slab(finish,half,end,near-.22,near,top/2,top)
    slab(finish,-half-.22,end+.17,far,far+.19,top/2,top)
    slab('Black',end,end+.21,near,far,top/2,top)
    # Broken enamel stripe, skirting and one jamb on either side of the turn.
    for mat,y,h in [('Carbon',.099,.198),('Grape',.95,.243),('Paint',1.112,.04)]:
        slab(mat,-half,-half+.045,1,far,y,h)
        slab(mat,half-.045,half,1,near,y,h)
        slab(mat,-half,end,far-.044,far,y,h)
    for k in sides:
        d=near if k>0 else far
        f.b(beam,k*s*(half-.06),-d,top/2,.212,.266,top,.018)
        for h in [.193,.61,1.8,2.714]:
            f.b('Tin',k*s*(half-.06),-d,h,.238,.287,.077)
        f.b('Paint',k*(half-.319),-(1+d)/2,.009,.061,d-1,.016)
    # Shallow intake at the back of the turn with a visible edge-lit return.
    f.b('Night',0,-far+.093,1.217,2.43,.211,2.4)
    f.frame(beam,0,-far+.246,1.187,2.48,2.366,.141,.155)
    for j in range(13):
        f.b('Slate' if j%4 else 'Steel',0,-far+.247,.222+j*.158,2.151,.122,.093)
    sign(f,[4,7,8,3,6,5][index-2],0,-far+.341,2.468,2.27)
    for i in range(4):
        u=s*(.33+i*.47)
        for k in sides:
            f.b('Yellow',u,-far+.369,1.267+k*.127,.35,.052,.096,0,s*k*.93)
    f.b('Signal',s*1.535,-far+.125,2.41,.185,.162,.38,.023)
    light(*f.p(s*1.81,-far+.596,2.428),red,3,.24,1.38)
    for i in range(3):
        u=-s*(.8+.279*i)
        f.r('Rust' if i==0 else 'Iron',(u,-1.14,3.037),(u,-far,3.037),.091,8)
        for a in range(3):
            f.r('Tin',(u,-2.19-a*2,3.037),(u,-2.09-a*2,3.037),.112,8)
    for d in [2.81,6.275]:
        f.b('Wire',0,-d,2.858,1.627,.12,.121)
        for j in sides:f.b('Wire',j*.61,-d,3.128,.058,.096,.508)
        f.b('Carbon',0,-d,2.767,1.4,.305,.133)
        f.b(lamp,0,-d,2.681,1.19,.22,.053)
        light(*f.p(0,-d,2.448),tone,4.1,.38,.83)
    light(*f.p(s*2.73,-bend,1.08),violet,4.52,.61)
    for i in range(3):
        f.b('Violet',s*(2.43+i*.74),-far+.108,1.85,.123,.126,2.6)
    if index in (2,4,7):
        trunk(f,-s*.771,-far+.802,0,1.079)
    else:
        for j in range(3):
            f.b('Oak',-s*(1.13-j*.26),-far+.48,1.14,.24,.145,2.19,0,s*(.06+j*.118))
    x,z,y=f.p(-s*1.19,-3.33,0)
    litter(x,z,.51,1.21,y,7)

def lantern(x,z):
    lathe('Onyx',x,z,0,[(.278,0),(.273,.149),(.164,.27),(.116,.68),(.063,.81),(.062,3.08),(.149,3.24)],10)
    lathe('Brass',x,z,3.21,[(.222,0),(.22,.075),(.173,.134)])
    lathe('Hot',x,z,3.31,[(.15,0),(.26,.49)],8)
    for j in range(4):
        a=pi*j/2
        rod('Wire',(x+.145*cos(a),z+.145*sin(a),3.32),(x+.268*cos(a),z+.268*sin(a),3.81),.021,6)
    lathe('Onyx',x,z,3.8,[(.321,0),(.314,.05),(.109,.181),(.041,.317)],8)
    light(x,z,3.078,ivory,13,.48,2.8)
    light(x,z,3.58,warm,1.34,.15,1.96)

def tram(x,z):
    """A derelict electric streetcar on the far track."""
    f=Face(x,z,0,0,-1)
    f.b('Wire',0,0,.39,8.6,2.03,.41)
    f.b('Wine',0,0,.806,9.29,2.43,.777,.128)
    f.b('Cream',0,0,2.11,9.23,2.41,1.935,.054)
    f.b('Onyx',0,0,3.162,9.41,2.51,.266,.121)
    f.b('Iron',0,0,3.364,5.72,1.97,.185)
    for i in range(6):
        u=i*1.166-2.916
        f.b('Night',u,1.222,2.315,1.069,.065,1.13)
        f.b('Deep' if i not in (2,3) else 'Glass',u,1.263,2.315,.946,.056,.98)
        f.b('Bronze',u,1.294,2.609,1,.046,.049)
    f.b('Iris',0,1.221,1.401,7.059,.084,.426)
    plate(f,0,0,1.277,1.372,1.763,.392)
    f.type('Paint','09',2.948,1.277,1.393,.352,.228)
    for k in sides:
        f.b('Oak',4*k,1.209,1.751,1.03,.072,2.572)
        for j in sides:
            f.b('Wire',4*k+j*.226,1.26,2.28,.371,.061,1.226)
            f.b('Iron',4*k+j*.226,1.26,1.037,.383,.071,.829)
        f.b('Tin',4*k,1.342,.361,1.09,.445,.113)
        f.b('Signal' if k<0 else 'GoldLight',k*4.492,1.238,.839,.168,.113,.148)
        for j in sides:
            u=2.7*k+j*.516
            f.r('Wire',(u,.823,.312),(u,1.152,.312),.354,14)
            f.dot('Steel',u,1.161,.312,.223,14)
        f.r('Iron',(0,.082,3.48),(k,.082,4.382),.037)
        f.r('Iron',(k,.082,4.382),(0,.082,5.28),.037)
    f.r('Wire',(0,-.69,5.28),(0,.69,5.28),.041)

def tenement(x,z,w,stories,mat,shop):
    f=Face(x,z,0,0,-1)
    h=3.81+3.06*stories
    f.b(mat,0,-3,h/2,w,6,h)
    f.b('Iron',0,-3,h+.126,w+.312,6.354,.318)
    f.b('Onyx',0,.021,1.77,w,.12,3.64)
    f.b('Iron',0,.315,3.54,w+.15,.713,.18)
    for i in sides:
        u=i*w*.243
        f.b('Night',u,.17,1.427,w*.431,.15,2.57)
        for j in range(4):
            a=u+w*(j-1.5)*.1
            f.b('Deep' if shop==1 else 'Slate',a,.265,1.39,w*.091,.057,2.4)
        if shop!=1:
            for j in range(11):f.b('Iron',u,.36,.211+.182*j,w*.416,.112,.113)
    f.b('Night',0,.161,3.027,w-.84,.321,.778)
    f.type(('Hot','Violet','GoldLight','Frost')[shop],['BAHNHOF','MISSILIS','APOTHEKE','ARK  OST'][shop],0,.345,3, w*.69,.423,shop in (0,2))
    f.b('Grape' if shop==1 else 'Rust',0,.251,2.601,w-.57,.651,.134)
    if shop==1:
        for s in sides:hanging(f,3.252*s,.64,9.484,1.271,5.52)
    for j in range(stories):
        y=5.28+j*3.06
        f.b('Dust',0,.112,y-1.28,w,.285,.155)
        count=int(w/2.11)
        for i in range(count):
            u=w*((i+.5)/count-.5)
            f.b('Wire',u,.054,y,1.466,.19,2.17)
            f.b(rng.choice(['Night','Night','Deep','Glass','Black','GoldLight','Night']),u,.15,y,1.22,.074,1.913)
            f.b('Iron',u,.215,y,.065,.082,1.981)
            f.b('Iron',u,.215,y+.365,1.27,.082,.064)
            f.b('Dust',u,.219,y-1.025,1.64,.51,.147)
    for k in sides:
        f.r('Iron',(k*(w/2-.23),.25,.18),(k*(w/2-.23),.25,h),.084)
        f.b('Brick',k*w*.27,-.58,h+.841,.737,.867,1.738)
    light(x,z-1.2,3.27,violet if shop==1 else warm,14,.65,1.74)

def street():
    group('Street')
    # Ticket portico, with a lateral passage behind each return.
    box('Gravel',0,28.63,-.111,47,7.37,.222)
    box('Onyx',0,36.81,-.273,47,9.02,.394)
    box('Gravel',0,43.88,-.142,47,5.16,.284)
    for z in [32.24,41.38]:
        for i in range(27):box('Dust',(i-13)*1.68,z,-.111,1.645,.32,.241)
    for z in [34.49,35.97,38.36,39.84]:
        box('Wire',0,z,-.073,47,.157,.032)
        box('Steel',0,z,-.057,47,.067,.035)
    for i in range(19):box('Paint',(i-9)*2.42,36.98,-.062,1.17,.097,.018)
    for j in range(13):box('Paint',-6.41,32.79+.65*j,-.057,2.85,.29,.023)
    box('GreyBrick',0,26.88,1.83,5.83,3.535,3.66)
    box('Onyx',0,26.88,3.717,6.22,3.99,.24)
    for s in sides:
        x=6*s
        box('GreyBrick',s*11.44,27.501,1.742,6.51,2.32,3.49)
        box('Iron',s*11.44,27.511,3.572,6.855,2.642,.261)
        box('GreyBrick',s*15.418,30.51,2.12,1.71,10.7,4.24)
        box('Onyx',s*12.17,29.902,3.574,6.28,3.64,.312)
        box('GreyBrick',s*12.73,32.05,1.715,4.029,.236,3.43)
        f=Face(s*8.17,27.456,0,-s,0)
        f.b('Grape',0,.052,1.128,2.313,.115,.464)
        for j in range(3):
            f.b('Paint',(j-1)*.269,.134,1.124,.135,.047,.406,0,s*.394)
        for z in [26.392,28.491]:
            f=Face(8.119*s,z,0,-s,0)
            f.b('Onyx',0,.012,1.731,.273,.264,3.489)
            for y in [.32,2.921]:f.b('Brass',0,.017,y,.288,.281,.133)
        for xx in [3.01,8.149]:
            box('Iron',xx*s,28.291,2.23,.32,.425,.86)
            box('GoldLight',xx*s,28.025,2.23,.23,.132,.735)
            light(xx*s,27.68,2.239,warm,3.7,.256,1.77)
        for j in range(7):
            u=x+s*(j-3)*.648
            box('Ash',u,27.35,.006,.603,4.403,.012)
        light(x,30.97,7.38,cold,114,1.46)
        light(s*10.63,30.68,2.81,violet,8,.77)
        light(x,26.1,2.754,cold,5,.42)
        lantern(3.385*s,31.817)
        lantern(9.79*s,41.88)
        for j in range(5):
            a=s*(1.35+.784*j)
            lathe('Iron',a,32.02,0,[(.125,0),(.139,.122),(.077,.173),(.077,.763),(.112,.807),(.11,.932),(.05,1)])
            ring('Paint',a,32.02,.63,.085,.023,.083,12)
            if j<4:cable('Wire',(a,32.02,.82),(a+s*.784,32.02,.82),.17,.026)
        trunk(Face(s*9.64,31.782,0,0,-1),0,0,0)
        rubble(s*7.21,28.02,0,.541,18)
        litter(s*6.21,29.936,5.851,3.84,0,20)
        for z in [34.72,39.01]:
            x=s*16.28
            rod('Iron',(x,z,0),(x,z,6.81),.089)
            box('Iron',x,z,5.268,.139,2.16,.143)
            rod('Iron',(x,z-.85,5.34),(x,z,6.261),.056)
    tram(5.129,39.121)
    for z in [35.23,39.04]:
        rod('Wire',(-17,z,5.28),(17,z,5.28),.022)
        cable('Wire',(-16.28,z,6.84),(16.28,z,6.84),.98,.021)
    for k in sides:
        for j in range(2):
            cable('Wire',(k*14,27.2,5.63+j*.61),(k*14,43,6.43),1.272+j*.24,.027)
    for x,z,w,n,mat,shop in [(-16.41,42.67,9.25,4,'Brick',3),(-6.63,44.25,9.61,2,'GreyBrick',0),
                              (3.24,42.92,9.65,3,'Brick',1),(14.17,44.1,11.95,3,'GreyBrick',2)]:
        tenement(x,z,w,n,mat,shop)
    # The tram stop, including its glass roof and a spilled stack of freight.
    for x in [-10.987,-6.626]:
        box('Iron',x,41.84,1.44,.117,.117,2.88)
        box('Iron',x,41.898,2.892,.121,1.891,.171)
    box('Onyx',-8.8,41.88,3.012,4.95,2.023,.16)
    f=Face(-8.83,40.895,0,0,-1)
    f.b('Night',0,0,3.058,4.438,.188,.508)
    f.type('Hot','U    NINOPLATZ',0,.103,3.065,3.367,.308)
    light(-8.82,40.061,2.567,warm,15,.71,2.18)
    light(4.56,36.184,3.44,cold,29,.64)
    for x in [-8.611,-9.93]:trunk(Face(x,42.064,0,0,-1),0,0,0,1.152)
    for x in [-11.1,-10.34,-9.58]:
        box('Onyx',x,33.23,.54,.651,1.337,1.2,.042)
        box('Yellow',x,33.23,.744,.661,1.349,.127)
    for j in range(27):
        x=(j-13)*1.64
        h=rng.uniform(10,20)
        box('Blue',x,54-rng.random()*3,h*.5,3.705,4.15,h)
        if j%4==0:
            rod('Iron',(x,52,h),(x,52,h+3.862),.081)
            globe('Signal',x,52,h+3.863,.137,6)

def build():
    for i,(x,z,nx,nz,idx) in enumerate(cfg['windows'][2:],2):
        group('Window'+str(i))
        s=(1 if x>0 else -1)*(1 if z<0 else -1)
        passage(Face(x,z,H if x>0 and z>=7 else 0,nx,nz),s,i)
    street()
