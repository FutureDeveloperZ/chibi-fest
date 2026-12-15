"""The second life of the cinema. A Missilis transit demonstration facility was
installed over the original millwork, then abruptly closed and left in place."""
from workshop import *

violet=(.45,.115,1)
lavender=(.66,.41,1)

def plate(f,index,u,v,h,w,t=None):
    """Print one cell of the enamel atlas onto an oriented sign face."""
    t=t or w*.25
    mesh=bpy.data.meshes.new('Missilis • plate')
    mesh.from_pydata([(-w/2,0,-t/2),(w/2,0,-t/2),(w/2,0,t/2),(-w/2,0,t/2)],[],[(0,1,2,3)])
    uv=mesh.uv_layers.new()
    for i,(a,b) in enumerate([(0,0),(1,0),(1,1),(0,1)]):
        uv.data[i].uv=((index%2+.006+.988*a)/2,1-(index//2+.985-.97*b)/8)
    mesh.materials.append(artwork('kino-industry'))
    ob=bpy.data.objects.new('Sign %02d'%index,mesh)
    ob.rotation_euler.z=f.angle
    collection(kit.section).objects.link(ob)
    x,z,y=f.p(u,v,h)
    ob.location=(x,-z,y)
    return ob

def sign(f,index,u,v,h,w):
    t=w/4
    mounted('plate',f,u,v,h,w+.19,.19,t+.124)
    f.b('Night',u,v,h,w+.126,.132,t+.124,.029)
    f.frame('Tin',u,v+.073,h,w+.071,t+.069,.037,.041)
    plate(f,index,u,v+.082,h,w)
    for s in sides:
        f.b('Iris',u+s*(w/2+.087),v+.042,h,.073,.096,t*.65,.012)

def faceplate(f,u,v,h,w,t,side,mat):
    """Clipped corner enamel fairing."""
    points=[(-.5,-.5),(.28,-.5),(.5,-.26),(.5,.5),(-.36,.5),(-.5,.34)]
    vs=[f.p(u+a*w*side,v+b,h+c*t) for b in [0,.054] for a,c in points]
    add(mat,vs,[tuple(range(6)),tuple(range(6,12))]+[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)])

def trunk(f,u,v,h,w=1.41):
    f.b('Night',u,v,h+.412,w,.73,.814,.055)
    f.b('Slate',u,v,h+.44,w+.017,.76,.63,.037)
    f.b('Ivory',u,v,h+.738,w+.032,.809,.163,.028)
    f.b('Iris',u,v+.392,h+.504,w-.083,.051,.104)
    for s in sides:
        for k in sides:f.b('Iron',u+s*(w*.5-.131),v+.391*k,h+.418,.136,.084,.81,.02)
        f.b('Tin',u+s*(w*.5-.131),v+.45,h+.636,.077,.041,.178)
        f.b('Carbon',u+s*(w*.5+.027),v,h+.507,.063,.37,.083)
    plate(f,10,u,v+.427,h+.302,w*.51)

def console(f,u,v,h,w=1.25,live=True):
    f.b('Slate',u,v,h+.257,.152,.146,.514)
    f.b('Night',u,v,h+.078,w*.6,.38,.08,.021)
    f.b('Iron',u,v,h+.524,w,.208,w*.493,.025)
    f.b('Night',u,v+.11,h+.537,w*.95,.043,w*.414)
    if live:
        plate(f,14 if live==1 else 15,u,v+.135,h+.535,w*.88,w*.355)
        light(*f.p(u,v+.42,h+.48),violet,.55,.31)
    f.b('Violet' if live else 'Signal',u+w*.41,v+.119,h+w*.246,.041,.019,.017)
    f.b('Night',u,v+.394,h+.032,w*.72,.293,.057,.012)
    for k in range(3):f.b('Steel',u,v+.315+k*.079,h+.068,w*.67,.052,.016)

def reader(f,u,v,y):
    f.b('Carbon',u,v,y+.68,.356,.312,1.36,.022)
    f.b('Ivory',u,v+.139,y+.67,.31,.076,1.14)
    f.b('Iris',u,v,y+1.07,.367,.37,.186)
    f.b('Night',u,v+.088,y+1.32,.423,.281,.43,.025)
    for k in range(3):
        f.b('Tin',u,v+.242,y+1.32-.039*k,.18,.022,.017)
    f.b('Signal',u,v+.24,y+1.437,.25,.026,.058)

def reception():
    group('Lobby')
    # The marquee is still visible above the bolted-on corporate wordmark.
    f=Face(0,13.97)
    sign(f,0,0,.053,3.598,4.52)
    for s in sides:
        f.b('Iris',s*3.16,0,3.54,1.61,.151,.25)
        f.b('Violet',s*3.16,.083,3.47,1.59,.035,.034)
        light(*f.p(1.78*s,.43,3.8),violet,1.44,.51)
        f.b('Tin',s*2.47,.095,3.54,.089,.078,.43)
        if s>0:reader(Face(3.65,16.97),0,0,0)
        else:
            # Sheared access reader with a snapped pedestal and exposed conductors.
            box('Night',-3.65,16.97,.174,.33,.352,.35,.017)
            box('Slate',-3.43,17.641,.205,.32,1.21,.323,.02,(.116,0,-.27))
            box('Iris',-3.31,18.015,.231,.361,.161,.371,.019,(.116,0,-.27))
            box('Night',-3.22,18.23,.251,.444,.473,.424,.032,(.331,0,-.27))
            for i in range(4):
                rod('Wire' if i%2 else 'Red',(-3.75+i*.05,16.97,.328),(-3.76+.11*i,16.85+.052*i,.452+.052*(i%3)),.014,6)
            rubble(-3.47,17.37,0,1.02,27)
        # Comms wiring pinned onto the stair cheeks, with one loose loop on the tiles.
        for j in range(3):
            x=s*(3.95-j*.068)
            rod('Iris' if j==0 else 'Wire',(x,17.02,.138),(x,13.88,.138),.034)
            rod('Wire',(x,13.88,.138),(x,13.88,2.89),.037)
            cable('Wire',(x,13.88,2.82),(s*(2.11+j*.17),13.92,3.17),.31,.028)
        for j in range(11):
            a=j*.42;b=a+.42
            rod('Wire',(s*(3.51+.41*cos(a)),17.49+.65*sin(a),.041),
                (s*(3.51+.41*cos(b)),17.49+.65*sin(b),.041),.028,6)
        light(3.17*s,16.33,.59,violet,1.12,.59)
        # Old directional plaques outside the twin stairs.
        sign(Face(11.91*s,24.69,0,0,-1),3 if s==-1 else 6,0,.021,3.28,3.11)
        for i in range(3):
            x=s*(1.64+i*.16)
            box('Brass',x,18.45+i*.151,.022,.061,1.03,.009,0,(0,0,s*.74))
    for radius in [1.79,1.87]:ring('Brass',0,15,.026,radius,.032,.017,48)
    # Reception in front of the shuttered ticket office.
    f=Face(12.34,18.2)
    f.b('Night',0,0,.47,5.4,.93,.94,.04)
    f.b('Slate',0,.443,.52,5.23,.114,.79)
    f.b('Ivory',0,0,.972,5.57,1.08,.097,.025)
    sign(f,2,0,.535,.533,2.54)
    for s in sides:
        faceplate(f,s*2.028,.51,.545,1.24,.79,s,'Ivory')
        f.b('Iris',s*2.077,.585,.55,1.29,.073,.149)
        f.b('Bloom',s*2.09,.588,.214,1.21,.052,.038)
        console(f,s*1.39,-.18,1.021,1.16,s==1)
    for i in range(8):
        box('Paper',12.14+.08*cos(i*1.34),18.35,1.032+.014*i,.26,.39,.012,0,(0,0,.15*i))
    light(12.32,19.33,1.56,lavender,2.8,.42)
    litter(12.4,19.66,5.08,1.67,0,45)
    f=Face(-12.46,12.05)
    trunk(f,0,0,0)
    trunk(f,-1.54,0,0)
    trunk(f,-1.46,0,.829)
    sign(Face(-13.56,11.43),12,0,.6,1.06,1.84)
    # Braced steel panels partially cover the old auditorium doors.
    f=Face(0,11)
    for s in sides:
        group('MainDoor'+('L' if s<0 else 'R'))
        f.b('Slate',s*1.41,.32,1.366,2.72,.081,2.664)
        faceplate(f,s*1.431,.368,1.41,2.57,2.409,s,'Ivory')
        faceplate(f,s*1.426,.43,1.436,2.33,2.13,s,'Slate')
        f.b('Iris',s*1.431,.501,1.53,2.76,.047,.434)
        f.b('Night',s*.176,.53,1.49,.242,.06,2.61)
        f.b('Signal',s*.229,.571,1.53,.036,.035,.59)
        for k in range(5):f.b('Night',s*1.969,.515,.51+k*.061,.82,.06,.03)
        for k in range(3):f.b('Ivory',s*(2.45-k*.19),.534,1.53,.092,.036,.325,0,s*.48)
        for k in range(2):f.b('Iron',s*2.67,.548,.54+k*1.75,.62,.148,.182)
        if s<0:
            plate(f,12,-1.48,.56,1.38,1.64).rotation_euler.y=-.167
        else:
            for i in range(3):
                cable('Wire',f.p(1.63,.421,2.89),f.p(2.8,.73,.127),.83+i*.27,.029)
    group('MainDoors')
    sign(f,9,0,.571,2.21,2.53)
    f.b('Night',0,.597,1.41,.572,.183,.498,.026)
    for i in range(3):f.b('Signal',0,.701,1.284+i*.115,.338,.02,.04)

def rack(f,u,v=0,height=2.84):
    f.b('Night',u,v,height/2,1.105,.721,height,.049)
    f.b('Slate',u,v+.361,height*.5,1,.064,height-.172)
    f.b('Iris',u,v+.399,height-.234,.998,.021,.183)
    for s in sides:f.b('Tin',u+s*.488,v+.399,height*.48,.047,.056,height-.537)
    for j in range(10):
        y=.261+j*(height-.85)/9
        f.b('Wire',u,v+.427,y,.872,.069,.179)
        f.b('Steel',u-.103,v+.47,y,.594,.022,.047)
        for k in [0,1]:
            f.b(['Iris','Violet','Neon','Signal','Iron'][(k+j*2)%5],u+.258+k*.093,v+.471,y,.045,.02,.036)
    for i in range(2):
        cable('Wire',f.p(u-.4+i*.13,v+.501,height-.32),f.p(u+.32,v+.577,1.063),.78+i*.41,.02)

def capsule(f,u,v=0,number='01'):
    # Empty segmented transit vessels with a door seam and exposed hoses.
    x,z,h=f.p(u,v,0)
    lathe('Night',x,z,h,[(.82,.02),(.82,.182),(.691,.34),(.68,2.95),(.747,3.19),(.55,3.413),(.42,3.54)],12)
    lathe('Iris',x,z,h,[(.687,.68),(.695,.82),(.695,2.75),(.68,2.92)],12)
    for r,y,t,m in [(.84,.23,.135,'Slate'),(.799,.51,.376,'Ivory'),(.782,.71,.062,'Bloom'),(.77,2.75,.047,'Violet'),(.797,2.928,.258,'Ivory'),(.84,3.18,.15,'Slate')]:
        ring(m,x,z,h+y,r,.208,t,12)
    for i in range(6):
        a=pi*i/3
        f.r('Tin',(u+.71*cos(a),v+.71*sin(a),.49),(u+.71*cos(a),v+.71*sin(a),3.15),.067,6)
    f.b('Night',u,v+.641,1.729,.998,.218,2.134,.093)
    f.b('Deep',u,v+.743,1.75,.731,.094,1.842,.042)
    f.b('Wire',u,v+.801,1.747,.056,.034,1.89)
    for s in sides:
        f.b('Violet',u+s*.427,v+.761,1.77,.041,.043,1.793)
        f.b('Ivory',u+s*.588,v+.574,1.769,.174,.148,2.38)
    f.type('White',number,u,v+.819,1.898,.448,.29)
    plate(f,10,u,v+.819,.513,.738)
    y=4.89
    f.b('Slate',u,v-.89,y,1.75,.91,.24,.035)
    f.b('Iris',u,v-.45,y,1.43,.039,.086)
    for j in [-1,1]:
        f.r('Iron',(u+j*.53,v-.92,y),(u+j*.53,v-.92,5.55),.138,8)
        cable('Wire',f.p(u+j*.23,v,3.39),f.p(u+j*.59,v-.67,y),.4,.083)
    light(*f.p(u,v+1.07,1.63),violet,2.83,.39,1.12)

def stage_lab():
    group('Stage')
    for s in sides:
        f=Face(s*4.64,-23.58)
        capsule(f,.88*s,0,'0'+str(2+s))
        for k in [-1,1]:f.r('Iron',(.88*s+k*.53,-.92,5.54),(.88*s+k*.53,-.92,11.77),.137,8)
        rack(f,-.88*s,0)
        for i in range(3):
            cable('Wire',f.p(-.74*s,0,2.77),f.p(-1.66*s,-1.01,3.31),.48+i*.25,.045)
        f.b('Night',0,-1.16,2.73,4.49,.12,.619)
        f.b('Iris',0,-1.077,2.73,4.49,.084,.321)
        light(*f.p(0,1.51,3.38),cold,4.26,.48)
        for i in range(2):
            a=2.53+i*.16
            rod('Iris' if i==0 else 'Wire',(s*a,-23.51,.05),(s*a,-17.11,.05),.05)
            rod('Wire',(s*a,-17.11,.05),(s*1.81,-16.43,.05),.048)
    sign(Face(0,-24),5,0,0,2.94,2.23)
    for x in [-.78,.78]:box('Iron',x,-24.268,2.68,.054,.574,.712)
    group('Arch')
    sign(Face(0,-11.425),13,0,0,10.08,4.49)
    group('House')
    for s in sides:
        f=Face(s*12.54,-1,0,-s,0)
        for j in [-1,1]:
            sign(f,j==1 and 12 or 6,j*3.03,.155,1.98,2.281)
        for j in range(6):
            box('Iris',s*1.72,-6.98+j*1.65,.057,.242,.061,.089)
            box('Violet',s*1.72,-6.98+j*1.65+.038,.057,.182,.029,.025)
    group('Booth')
    f=Face(0,-33.44)
    for s in sides:
        rack(f,3.91*s)
        rack(f,2.68*s)
    sign(f,8,0,0,3.415,3.073)
    light(-2.91,-32.13,2.19,violet,5,.58)

def courier():
    """The last missed collection. A parked service van in the west alley."""
    group('Alley')
    x,z=-26.27,.27
    f=Face(x,z)
    f.b('Night',0,0,.422,2.11,4.386,.3,.063)
    f.b('Slate',0,0,.788,2.254,4.393,.594,.099)
    f.b('Ivory',0,-.862,1.627,2.202,2.65,1.714,.119)
    f.b('Ivory',0,1.057,1.284,2.158,1.476,.87,.092)
    f.b('Night',0,1.035,1.588,2.092,1.38,.905,.103)
    f.b('Ivory',0,.987,2.11,2.192,1.59,.21,.079)
    f.b('Deep',0,1.734,1.727,1.943,.044,.573,.019)
    f.b('Slate',0,1.781,1.719,.062,.058,.654)
    f.b('Iris',0,1.929,1.159,2.212,.648,.318,.111)
    f.b('Carbon',0,2.182,.844,1.38,.147,.466,.041)
    f.b('Iron',0,2.214,.512,2.321,.184,.161,.037)
    for i in range(5):f.b('Tin',0,2.275,.745+i*.062,1.22,.058,.026)
    plate(f,10,0,2.328,.539,.59,.146)
    for s in sides:
        f.b('Hot' if s==-1 else 'Carbon',s*.879,2.188,.937,.341,.142,.207,.032)
        f.b('GoldLight',s*.881,2.18,.762,.183,.098,.052)
        f.r('Wire',(s*.897,1.775,1.516),(s*.114,1.788,1.719),.018,5)
        f.b('Night',s*.731,1.011,2.247,.331,.583,.126,.037)
        f.b('GoldLight' if s==1 else 'Red',s*.731,1.011,2.341,.247,.408,.097,.021)
        f.r('Slate',(s*1.04,1.623,1.567),(s*1.282,1.643,1.691),.04)
        f.b('Slate',s*1.26,1.612,1.769,.146,.157,.269,.04)
        side=Face(x,z,0,s,0)
        side.b('Deep',-1.038*s,1.042,1.738,1.182,.058,.567,.018)
        side.b('Iris',.015,1.123,1.136,3.679,.056,.218)
        side.b('Night',-.752*s,1.17,1.368,.241,.047,.057)
        plate(side,1,s*.836,1.116,1.793,2.352,.737)
        for a in [-1.361,1.381]:
            for v,r,mat in [(1.01,.489,'Night'),(1.152,.434,'Wire'),(1.221,.294,'Tin'),(1.268,.246,'Slate'),(1.305,.112,'Steel')]:
                side.r(mat,(a,v-.13,.481),(a,v,.481),r,16)
    back=Face(x,z-2.188,0,0,-1)
    for s in sides:
        back.frame('Slate',s*.482,.026,1.592,.921,1.512,.054,.08)
        back.b('Signal',s*.978,.059,.832,.126,.065,.346)
    plate(back,11,0,.086,1.619,1.615)
    light(x-.89,z+2.61,.829,ivory,3.18,.334,1.46)
    light(x+1,z-.769,2.62,violet,3.54,.61)
    # Whitened loading bay paint, dropped packages and ruptured district main.
    for signum in sides:
        box('Paint',x+signum*1.59,z,.012,.08,5.528,.019)
        for j in range(9):box('Yellow',x+1.59*signum,.22+j*.32,.024,.25,.067,.017,0,(0,0,.71))
    f=Face(-23,-10.47)
    sign(f,1,0,.168,6.21,5.74)
    for s in sides:
        f.r('Iron',(s*3.321,.13,2.88),(s*3.321,.13,10.26),.056)
        f.b('Iris',s*1.73,.029,5.139,3.42,.153,.186)
        light(*f.p(s*1.86,1.73,6.29),lavender,6,.54)
        f.b('Night',s*1.79,.247,7.42,.762,.458,.14)
        f.b('Frost',s*1.79,.318,7.34,.679,.272,.059)
    f=Face(-17.37,1.27,0,-1,0)
    for j in range(2):
        f.r('Iron',(-10,.279,.437+j*.32),(5.58,.279,.437+j*.32),.137,10)
        for k in range(7):f.r('Rust',(k*2.22-8.14,.279,.437+j*.32),(k*2.22-8,.279,.437+j*.32),.176,10)
    sign(f,7,0,.128,2.21,3.12)
    trunk(f,3.279,.776,0)
    trunk(f,3.202,.764,.831)
    rubble(-24.53,2.331,0,1.227,26)
    litter(-23.04,1.641,3.115,6.04,0,35)

def services():
    group('Lower')
    # Condensing pipes, breakers and a damaged rack.
    f=Face(-17.854,17.985,0,-1,0)
    for j in [-1,0,1]:rack(f,j*1.113)
    sign(f,3,0,-.25,3.39,2.61)
    light(*f.p(0,1.48,2.404),lavender,4.89,.52)
    f=Face(-28.215,8.83,0,1,0)
    trunk(f,0,0,0)
    trunk(f,0,0,.83)
    sign(Face(-18.87,7.387),7,0,.021,2.196,2.683)
    group('Upper')
    f=Face(17.865,10.62,H,1,0)
    f.b('Slate',0,0,.459,4.284,.964,.914,.036)
    f.b('Ivory',0,0,.964,4.482,1.09,.109,.039)
    for i in range(3):
        console(f,(i-1)*1.391,-.11,1.02,1.31,[2,0,1][i])
        f.b('Iris',(i-1)*1.393,.492,.687,1.362,.061,.295)
        for j in range(4):f.b('Wire',(i-1)*1.393,.489,.147+j*.078,.979,.042,.037)
    sign(f,6,0,-.451,2.824,3.086)
    light(*f.p(0,.96,2.43),violet,5,.518)
    f=Face(28.21,8.52,H,-1,0)
    trunk(f,0,0,0)
    for j in [-1,1]:
        sign(Face(17.733 if j<0 else 28.426,18.945,H,-j,0),0,0,.089,2.584,2.459)
    group('Foyer')
    for s in sides:
        f=Face(23+s*3.95,-9.88)
        if s<0:
            rack(f,0)
            light(*f.p(0,1,1.87),violet,2.78,.36)
        else:
            trunk(f,0,0,0)
            trunk(f,0,0,.839)
    sign(Face(23,-10.611),5,0,.103,5.52,4.599)
    sign(Face(17.441,2,0,1,0),12,0,.127,2.055,2.06)
    # The old dressing room became a diagnostic bay. Keep the make-up mirrors.
    group('Dressing')
    f=Face(28.012,-13.71,0,-1,0)
    capsule(f,.83,0,'04')
    rack(f,-.742)
    sign(f,3,0,-.676,3.961,2.833)
    sign(Face(18.396,-24.698),0,0,.241,3.774,4.777)
    f=Face(15.633,-24.356)
    console(f,0,.091,1.012,1.49,2)
    light(15.631,-22.554,2.048,lavender,3,.55)
    f=Face(23,-11.473,0,0,-1)
    sign(f,11,0,0,3.769,3.612)
    group('Storage')
    f=Face(-18,-24.01)
    capsule(f,.812,0,'02')
    # Handwritten forms under the records shelf.
    f=Face(-28.238,-13.903,0,1,0)
    rack(f,-.711)
    rack(f,.409)
    sign(f,4,0,-.439,3.502,2.653)
    sign(Face(-18,-24.65),4,0,.09,4.09,4.286)
    light(-18.642,-21.13,3.31,violet,4.92,.642)
    sign(Face(-22.667,-23.262),11,0,0,1.62,2.656)
    for j in range(2):
        litter(-20.72,-22.31,1.472,2.843,0,14)
        cable('Wire',(-14.17,-24.37,4.803),(-20.89,-24.679,4.401),1.72+.24*j,.051)

def damage():
    # Dislodged ceiling ribs, broken badges and glass in the evacuated rooms.
    group('Lobby')
    for s,x,z in [(1,3.137,17.986),(-1,-2.84,19.71),(1,8.865,20.134),(-1,-7.503,23.62)]:
        rubble(x,z,0,.704,14)
        for i in range(13):
            a=rng.uniform(.035,.159)
            xx=x+rng.gauss(0,.55);zz=z+rng.gauss(0,.681)
            add('Tin' if i%2 else 'Glass',[(xx,zz,.024),(xx+a,zz+.032,.025),(xx+.012,zz+a*rng.uniform(-.84,1),.031)],[(0,1,2)])
    # A few broken ceiling tiles have fallen on one edge of the runner.
    for i in range(6):
        box('Plaster',3.18+rng.gauss(0,.233),18.472+rng.gauss(0,.274),.114,.378,.428,.048,0,(rng.uniform(-.26,.26),-.28,rng.random()*pi))
    box('Mahogany',3.556,18.62,.311,.157,1.822,.119,0,(-.28,.04,-.126))
    # Torn cables across the upper molding break the symmetry of the old theater.
    for j in range(3):
        cable('Wire',(-11.01,12.003,9.071),(-3.73+.061*j,12.39,8.647),1.139+.28*j,.026)
    cable('Wire',(8.52,11.976,8.792),(12.01,13.16,8.946),1.048,.048)
    cable('Wire',(12.01,13.16,8.946),(12.33,13.655,6.227),.606,.037)
    # Worn labels at the footsteps of people leaving the building.
    for i in range(19):
        x=rng.choice([-1,1])*rng.uniform(1.21,3.64)
        z=rng.uniform(16.93,21.91)
        a=rng.uniform(-1.1,1.1)
        box('Ivory',x,z,.026,.201,.133,.006,0,(0,0,a))
        box('Iris',x+.031*sin(a),z-.031*cos(a),.032,.201,.039,.004,0,(0,0,a))
    group('House')
    for x,z in [(-9.231,-7.03),(8.882,-1.23),(-2.027,2.09),(3.71,2.61),(8.19,6.78)]:
        box('Mahogany',x,z,.168,.921,.83,.212,.043,(.142,-.197,.74))
        box('Leather',x,z,.252,.829,.797,.169,.043,(.149,-.194,.731))
        rubble(x,z,0,1.03,16)
    for x,z in [(3.62,-9.65),(-8.51,2.95),(9.77,-4.397),(-9.73,-.01)]:
        box('Oak',x,z,.093,.164,2.067,.141,0,(.078,.09,.836))
        rubble(x,z,0,1.27,26)
    group('Stage')
    # Lighting bars on the stage wall flank the working power switch.
    for s in sides:
        f=Face(12.654*s,-19.06,0,-s,0)
        sign(f,5,0,.222,4.266,4.886)
        for k in range(2):
            cable('Wire',f.p(-5,.134,6.627),f.p(4.84,.283,6.095),1.165+k*.31,.029)
    for x,z in [(-8.74,-19.41),(8.98,-14.057),(3.69,-21.64)]:
        rubble(x,z,0,.973,27)
        litter(x,z,2.36,2.61,0,14)
    group('Alley')
    for i in range(6):
        # Split panes and pressure ducts descending from the service building.
        f=Face(-28.558,2.119,0,1,0)
        f.r('Tin' if i%2 else 'Iron',(-6.22+i*.32,.311,8.09),(-6.22+i*.32,.311,10.25),.096)
    # Concrete parapets over the loading doors and a distant plant exhaust.
    for z in [-10.65,6.925]:
        box('Ash',-23,z,11.923,12.35,.94,.387)
        box('Iron',-23,z,12.225,12.71,.66,.214)
    for j,x in enumerate([-26.811,-25.699,-24.651]):
        lathe('Iron',x,-12.253,10.938,[(.496,0),(.386,2.206),(.346,4.267+.41*j),(.371,4.44+.41*j)],10)
        ring('Rust',x,-12.253,14.723+j*.41,.417,.093,.254,12)
    group('Dressing')
    for i in range(5):
        x=15.41+i*1.429
        box('Plum',x,-22.88,.317,.591,.611,.126,.046,(-.552,.53,.439))
        for s in sides:rod('Bronze',(x,-22.81,.324),(x+.48*s,-23.29,.067),.043)
    litter(18.41,-22.61,7.218,1.059,0,31)
    group('Foyer')
    f=Face(23,6.28,0,0,-1)
    for x in [-3.62,3.62]:
        sign(f,6,x,.018,2.165,2.44)
    for x,z in [(19.36,-5.03),(26.61,-3.12)]:
        rubble(x,z,0,1.346,29)
    group('Upper')
    litter(19.74,10.13,2.161,5.417,H,20)
    rubble(27.51,16.026,H,.75,24)

def build():
    reception()
    stage_lab()
    courier()
    services()
    damage()
