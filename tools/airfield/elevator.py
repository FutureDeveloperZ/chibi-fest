"""Three storey freight lift. Door pairs slide apart in game, separate from the moving cage."""
from kit import *

def elevator():
    group('Shaft')
    box('Ink',-21,0,3,.16,4,16.5)
    box('Gunmetal',-19,0,11.18,4,4,.22)
    for side in (-1,1):
        box('Gunmetal',-19,side*1.97,3,4,.12,16.5)
        for x in (-20.8,-17.24):
            box('Alloy',x,side*1.82,3,.15,.16,16.4)
        for i in range(16):
            box('Armor',-20.87,side*.96,i-4.54,.16,1.88,.81,.028)
            box('Ice' if i%4==0 else 'Lamp',-20.76,side*.97,i-4.54,.055,1.36,.064)
    for i,y in enumerate([0]+layout['levels']):
        group('Shaft')
        top=[7.2,3.72,4.75][i]
        box('Gunmetal',-17,0,y+(top+2.68)/2,.17,4,top-2.68)
        box('Ink',-16.84,0,y+2.96,.28,4,.54,.042)
        label('Ice',['G   /   FREIGHT LIFT','R   /   HELIPAD','B1   /   CONTAINMENT'][i],-16.685,0,y+2.96,3.1,.27,pi/2)
        for s in (-1,1):
            # Neither panel belongs to a moving leaf.
            group('Shaft')
            box('Armor',-17,s*1.65,y+1.35,.32,.71,2.7,.037)
            box('Ink',-16.8,s*1.49,y+1.52,.18,.65,.91,.052)
            color='Ice' if s<0 else 'Lamp'
            dest=(['ROOF','G','ROOF'] if s<0 else ['B1','B1','G'])[i]
            label(color,dest,-16.70,s*1.49,y+1.31,.44,.15,pi/2)
            for k in (-1,1):
                rod(color,(-16.69,s*1.49,y+1.73-s*.09),(-16.69,s*1.49+k*.18,y+1.73+s*.09),.024)
            box(color,-16.815,s*1.214,y+1.3,.052,.037,2.57)
            box('Hazard',-15.7,s*1.95,y+.009,2.52,.09,.016)
            group('Door'+str(i)+('L' if s<0 else 'R'))
            box('Ink',-17.11,s*.624,y+1.34,.13,1.248,2.68)
            for h,t in ((.33,.51),(1.39,1.51),(2.40,.43)):
                box('Armor',-17.03,s*.624,y+h,.078,1.13,t,.021)
            for j in range(4):
                box('Hazard',-16.98,s*(.23+j*.25),y+.34,.022,.125,.31,rot=(s*.48,0,0))
            box('Lamp',-16.98,s*.113,y+1.4,.036,.033,1.12)
        group('Shaft')
        for j in range(11):box('Hazard',-14.48,-1.76+j*.35,y+.009,.18,.17,.015,rot=(0,0,.47))
    group('Cabin')
    for h in [-.09,2.89]:box('Armor',-19,0,h,3.56,3.5,.18)
    for s in [-1,1]:
        box('Ink',-19,s*1.71,1.4,3.5,.085,2.8)
        box('Cases',-19,s*1.64,1.4,3.3,.08,2.6,.05)
        box('Ice',-19,s*1.57,2.5,3.12,.05,.072)
        rod('Hazard',(-20.6,s*1.51,1),(-17.37,s*1.51,1),.05)
        for x in (-20.6,-17.43):box('Hazard',x,s*1.59,1.4,.11,.1,2.8)
    for h in [.28,2.55]:box('Gunmetal',-20.59,0,h,.14,3.36,.53)
    for j in range(11):rod('Ink',(-20.57,-1.5+j*.30,.54),(-20.57,-1.5+j*.30,2.32),.023)
    rod('Hazard',(-20.45,-1.6,1),(-20.45,1.6,1),.049)
    box('Lamp',-19,0,2.78,.48,2.88,.048)
