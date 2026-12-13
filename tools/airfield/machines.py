"""Editable airfield equipment. Local axes are screen right, toward the player and up."""
from math import cos, sin, pi, tau
from kit import add, box, cable, group, label, material, rod


class Cabinet:
    def __init__(self, x, z, side=False):
        self.x, self.z = x, z
        self.turn = pi / 2 if side else 0

    def pt(self, u, v, y):
        if self.turn:
            return self.x - v, self.z + u, y
        return self.x + u, self.z + v, y

    def panel(self, mat, u, v, y, width, depth, height, bevel=0, tilt=0, roll=0):
        box(mat, *self.pt(u, v, y), width, depth, height, bevel, (tilt, roll, self.turn))

    def badge(self, mat, text, u, v, y, w, h):
        label(mat, text, *self.pt(u, v, y), w, h, -self.turn)

    def tube(self, mat, start, end, r, n=8, tip=None):
        rod(mat, self.pt(*start), self.pt(*end), r, n, tip)

    def section(self, mat, u, w, profile, bevel=.01):
        """Extrude a side profile across the front of the chassis."""
        n = len(profile)
        points = [self.pt(u + dx, v, h) for dx in (-w/2, w/2) for v, h in profile]
        sides = [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
        add(mat, points, [tuple(range(n)), tuple(range(n, n*2))] + sides, bevel)

    def arc(self, mat, u, v, h, r, width, depth, start=0, length=tau, tilt=0):
        """A continuous annulus instead of a chain of short capped cylinders."""
        closed = length == tau
        count = max(4, round(length * 6))
        verts, faces = [], []
        for i in range(count + int(not closed)):
            a = start + length * i / count
            for radius, dz in ((r, 0), (r-width, 0), (r-width, depth), (r, depth)):
                dy = radius*sin(a)
                verts.append(self.pt(u + radius*cos(a), v + dz - dy*sin(tilt), h + dy*cos(tilt)))
        for i in range(count):
            a, b = 4*i, 4*((i+1) % count) if closed else 4*(i+1)
            for j in range(4):
                k = (j+1) % 4
                faces.append((a+j, b+j, b+k, a+k))
        if not closed:
            faces.extend([(0,1,2,3), tuple(range(4*count,4*count+4))])
        add(mat, verts, faces)


def dispatch(c):
    group('01 • Dispatch housing')
    p, t = c.panel, c.tube
    p('Ink', 0, 0, .073, 1.79, 1.09, .146, .035)
    c.section('Gunmetal', 0, 1.52, [(-.5,.11),(.46,.11),(.46,.9),(.22,1.1),
                                   (-.016,2.08),(-.39,2.08),(-.52,1.86)], .04)
    # Double lip of the recessed dispensing hatch and pull handle.
    p('Ink', 0,.463,.556,1.32,.052,.52,.024)
    p('Cases', 0,.50,.564,1.23,.05,.399,.024)
    p('Alloy', 0,.545,.357,1.36,.141,.052,.014)
    p('Ice', 0,.496,.783,1.03,.022,.015)
    p('Ink', 0,.536,.535,.86,.034,.152,.015)
    c.badge('Paint','DISPATCH',0,.556,.54,.65,.084)
    for sign in (-1,1):
        u = sign*.819
        c.section('Cases',u,.217,[(-.56,.14),(.506,.14),(.506,.92),(.6,1.05),
            (.31,1.36),(.092,2.041),(-.085,2.18),(-.41,2.18),(-.56,2.03)],.027)
        p('Gunmetal',u,0,.161,.302,1.177,.225,.055)
        p('Alloy',u,.518,.58,.113,.037,.561,.015)
        p('Ice',u,.54,.58,.044,.02,.43)
        p('Ink',u,.301,1.64,.155,.18,.82,.033,.28)
        p('Hazard',u,.416,1.58,.061,.051,.42,.017,.28)
        for dy in (-.303,.303):
            t('Alloy',(u,.344-.29*dy,1.64+dy),(u,.409-.29*dy,1.64+dy),.041,6)
        # Service grille and inspection tag on the side facing the traffic lane.
        for i in range(6):
            p('Ink',sign*.93,-.166,1.4+.07*i,.024,.362,.033)
        p('Paint',sign*.93,-.12,.715,.022,.6,.26)
        p('Hazard',sign*.946,-.12,.715,.023,.56,.11)
        for i in range(3):
            p('Hazard',sign*(.351+i*.099),.47,.207,.055,.02,.095,roll=.41)
    group('01 • Operator deck')
    c.section('Armor',0,1.65,[(.086,.88),(.502,.88),(.622,1.002),(.622,1.104),
                              (.192,1.219),(.075,1.16)],.024)
    p('Ink',0,.403,1.167,1.49,.394,.028,.013,-.26)
    for i in range(3):
        for j in range(9):
            shade = 'Ice' if i==2 and j in (0,1) else ('Radar' if j<3 else 'Alloy')
            p(shade,-.303+j*.083,.316+i*.092,1.21-i*.024,.068,.068,.036,.006,-.26)
    for i in range(3):
        u = -.65+i*.091
        p('Alloy',u,.43,1.17,.062,.208,.033,tilt=-.26)
        p('Hazard',u,.37+.037*i,1.216-i*.01,.049,.061,.045,tilt=-.26)
    t('Alloy',(.571,.4,1.134),(.571,.41,1.212),.121,16)
    t('Alarm',(.571,.41,1.212),(.571,.418,1.27),.083,16)
    # Sloped CRT with a line-rendered supply crate, sweep rings and loading indicators.
    group('01 • Supply display')
    slope = .231
    p('Ink',0,.084,1.604,1.473,.224,.966,.043,slope)
    p('Alloy',0,.193,1.632,1.4,.04,.795,.015,slope)
    p('Sonde',0,.212,1.636,1.36,.029,.752,.012,slope)
    def screen(u,h):
        return (u,.238-h*sin(slope),1.636+h*cos(slope))
    def line(a,b,mat='Ice',r=.006):
        t(mat,screen(*a),screen(*b),r,4)
    for i in range(4):
        c.arc('Radar',-.279,.235,1.636,.303,.017,.004,i*pi/2+.079,1.41,slope)
    hull=[(-.48,.112),(-.279,.213),(-.078,.112),(-.078,-.111),(-.279,-.219),(-.48,-.111)]
    for i,a in enumerate(hull):
        line(a,hull[(i+1)%6],r=.009)
    for i in (0,2,4):
        line((-.279,.011),hull[i],r=.009)
    line((-.39,.154),(-.185,.057),'Lamp',.014)
    line((-.185,.057),(-.185,-.024),'Lamp',.014)
    for i in range(4):
        h=.203-.128*i
        stop=.106+(.411,.326,.22,.377)[i]
        line((.106,h),(stop,h),'Ice',.014)
        line((stop+.018,h),(.561,h),'Radar',.011)
    for i in range(12):
        u=.096+.043*i
        line((u,-.289),(u+.016,-.248),'Lamp' if i>8 else 'Radar',.012)
    p('Ink',0,-.037,2.116,1.56,.364,.23,.042)
    c.badge('Ice','SUPPLY',0,.154,2.12,.958,.143)
    for sign in (-1,1):
        p('Radar',sign*.64,.147,2.12,.117,.025,.048)
    t('Ink',(.632,-.132,2.203),(.632,-.132,2.27),.164,16)
    t('Alarm',(.632,-.132,2.27),(.632,-.132,2.432),.127,16,.098)
    t('Alloy',(.632,-.132,2.432),(.632,-.132,2.454),.104,16)


def overclock(c):
    group('02 • Forge cradle')
    p, t = c.panel, c.tube
    p('Ink',0,-.05,.089,2.656,1.31,.178,.042)
    p('Gunmetal',0,-.053,.493,2.41,1.165,.849,.064)
    p('Ink',0,.537,.53,1.65,.067,.545,.024)
    p('Rose',0,.568,.539,1.476,.05,.368,.024)
    p('Ink',0,.594,.539,1.417,.039,.317,.018)
    c.badge('Ice','3200 PT',0,.622,.543,1.123,.21)
    p('Alloy',0,.006,.96,2.805,1.43,.155,.044)
    p('Ink',0,.01,1.051,2.704,1.339,.085,.025)
    p('Neon',0,.725,.96,1.646,.018,.033)
    for sign in (-1,1):
        u=sign*1.07
        p('Midnight',u,.492,.495,.501,.356,.841,.045)
        p('Armor',u,.636,.49,.469,.088,.666,.033)
        for i in range(6):
            p('Ink',u,.69,.328+i*.072,.315,.028,.041,tilt=.22)
        p('Ink',u,.16,.121,.665,1.134,.242,.053)
        for j in range(3):
            p('Hazard',u+(j-1)*.112,.735,.119,.062,.014,.131,roll=.44)
        for i in range(4):
            p('Plasma' if i<3 else 'Alloy',sign*(.734+i*.123),.53,1.109,.087,.104,.034,.007)
    group('02 • Induction banks')
    for sign in (-1,1):
        u=sign*1.056
        # High voltage pylons and ceramic insulators.
        c.section('Gunmetal',u,.621,[(-.73,1.035),(-.091,1.035),(-.091,1.37),
            (-.263,1.69),(-.263,2.292),(-.346,2.46),(-.73,2.46)],.044)
        t('Ink',(u,.139,1.078),(u,.139,1.301),.289,12,.224)
        t('Plasma',(u,.139,1.218),(u,.139,2.049),.119,12)
        for i in range(7):
            bottom=1.29+i*.112
            t('Gunmetal',(u,.139,bottom),(u,.139,bottom+.054),.221,12,.191)
            t('Alloy',(u,.139,bottom+.054),(u,.139,bottom+.068),.19,12)
        t('Ink',(u,.139,2.038),(u,.139,2.215),.218,12,.128)
        t('Neon',(u,.139,2.144),(u,.139,2.16),.18,12)
        p('Rose',u,-.115,2.25,.253,.714,.103,.023)
        t('Gunmetal',(u,.139,2.217),(u,.139,2.39),.083)
        cable('Ink',c.pt(u,.139,2.39),c.pt(sign*.69,-.41,2.653),.068,.04)
        cable('Vermilion',c.pt(u,.246,1.24),c.pt(sign*.345,.338,1.202),.107,.031)
        cable('Ink',c.pt(u,.246,1.27),c.pt(sign*.375,.256,1.252),.128,.023)
    group('02 • Overclock resonator')
    p('Midnight',0,-.498,1.793,1.607,.434,1.49,.071)
    p('Ink',0,-.417,2.528,1.831,.528,.316,.045)
    c.badge('Neon','OVERCLOCK',0,-.145,2.537,1.592,.186)
    c.arc('Armor',0,-.262,1.724,.656,.143,.113)
    c.arc('Neon',0,-.147,1.724,.562,.028,.019)
    for i in range(8):
        c.arc('Rose',0,-.154,1.724,.658,.068,.065,i*pi/4+.058,.671)
        c.arc('Plasma',0,-.082,1.724,.627,.022,.021,i*pi/4+.157,.459)
    for z,r,h,mat in [(1.08,.53,.082,'Armor'),(1.162,.458,.045,'Neon'),
                      (1.207,.433,.087,'Ink'),(1.294,.36,.016,'Plasma')]:
        t(mat,(0,.088,z),(0,.088,z+h),r,20)
    # Split-facet levitating crystal. Separate bright seams keep the silhouette legible.
    top,bottom = c.pt(0,.115,2.185),c.pt(0,.115,1.374)
    rim=[c.pt(.232*cos(i*pi/3),.115+.232*sin(i*pi/3),1.751) for i in range(6)]
    for i in range(6):
        a,b=rim[i],rim[(i+1)%6]
        add('Plasma' if i%2 else 'Neon',[a,b,top],[(0,1,2)])
        add('Rose' if i%2 else 'Plasma',[a,b,bottom],[(0,1,2)])
        rod('Ice',a,top,.009,4)
        rod('Neon',b,bottom,.007,4)


def machines():
    material('Sonde','073652',.29,.12,.6)
    material('Neon','ff29a7',.26,.18,2.7)
    dispatch(Cabinet(-23,-12.15,side=False))
    overclock(Cabinet(12,-21.15))
