"""Original enamel plates, maintenance labels and displays for the Missilis retrofit.
Atlas is two columns of eight 4:1 panels. The last two tiles are emission maps."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from functools import lru_cache
from math import sin, cos, pi

root = Path(__file__).resolve().parents[2]
rng = np.random.default_rng(901)
violet, lilac, ivory = '#58169b', '#bb8df9', '#eae5dc'
slate, ink, steel = '#384357', '#121322', '#9da6b6'
amber, red, glow = '#ffc354', '#ad3327', '#b499ff'
W,H = 1024,256
sheet = Image.new('RGB',(W*2,H*8),ink)

@lru_cache(None)
def font(mono):
    return ImageFont.truetype('/usr/share/fonts/TTF/DejaVuSans'+('Mono' if mono else 'Condensed')+'-Bold.ttf',140)

def text(title,x,y,w,h,col=ivory,mono=False):
    mask=Image.new('L',(150*len(title),217))
    ImageDraw.Draw(mask).text((0,0),title,font=font(mono),fill=255)
    mask=mask.crop(mask.getbbox()).resize((w,h),Image.Resampling.LANCZOS)
    tile.paste(col,(x,y,x+w,y+h),mask)

def brand(x,y,r,fg=ivory,bg=lilac):
    for s in [-1,1]:
        for pts,col in [([(0,-.58),(.91,-.98),(.91,.49),(.59,.68),(.59,-.41),(0,-.15)],fg),
                        ([(0,.05),(.42,-.116),(.42,.78),(.21,.91),(.21,.302),(0,.396)],bg)]:
            p.polygon([(x+r*s*a,y+r*b) for a,b in pts],col)
def slashes(x,y,w,h,n=3,col=ivory):
    for i in range(n):
        a=x+i*w*1.42
        p.polygon([(a,y+h),(a+w,y+h),(a+w*2,y),(a+w,y)],col)
def code(x,y,w,h,col=ink):
    a=x
    while a<x+w:
        t=int(rng.choice([2,4,5,9]))
        p.rectangle((a,y,a+t,y+h),col)
        a+=t+int(rng.choice([3,5,7]))
def enamel(index):
    data=np.asarray(tile).astype(float)
    y,x=np.mgrid[:H,:W]
    edge=np.minimum(np.minimum(x,W-x),np.minimum(y,H-y))
    # Patchy oxidation and fine streaks under the exposed lip.
    def noise(w,h):
        grid=rng.normal(size=(h,w)).astype('f')
        return np.asarray(Image.fromarray(grid).resize((W,H),Image.Resampling.BICUBIC))
    if index<14:
        wear=noise(32,8)*.14+noise(80,4)*.18+noise(200,44)*.16+noise(400,100)*.08
        chips=np.clip((wear+.75*np.exp(-edge/10)-.74)*7,0,1)[:,:,None]
        data*=(.94+noise(16,4)*.055+noise(270,3)*.021+noise(W,H)*.056)[:,:,None]
        data=data*(1-chips)+chips*np.array([66,58,63])
    else:
        data[::3]*=.65
    sheet.paste(Image.fromarray(np.uint8(np.clip(data,0,255))),((index%2)*W,(index//2)*H))

for i in range(16):
    tile=Image.new('RGB',(W,H),violet if i in (0,2) else ink)
    p=ImageDraw.Draw(tile)
    if i==0 or i==1:
        if i==1:
            p.rectangle((0,0,W,H),ivory)
            p.polygon([(0,0),(315,0),(211,256),(0,256)],violet)
        else:
            p.polygon([(0,0),(303,0),(199,256),(0,256)],'#381264')
            slashes(897,190,17,43,4,lilac)
            p.line((303,0,199,256),lilac,5)
        brand(134,130,95)
        text('MISSILIS',321,46,625,110,ink if i else ivory)
        text('I N D U S T R Y',326,181,394,37,violet if i else ivory,True)
    if i==2:
        brand(107,133,69)
        text('VISITOR  CHECK-IN',225,53,755,90)
        text('MISSILIS   /   VISUAL RESEARCH CENTRE',228,174,594,28,lilac,True)
        slashes(866,164,23,49,3)
    if i in (3,4,5,6,7,8,9):
        title,sub,code_id=[
        ('STAFF ONLY','ACCESS CARD REQUIRED','01'),
        ('COLD STORAGE','TEMPERATURE CONTROLLED','B2'),
        ('TRANSIT LAB','AUTHORIZED PERSONNEL','03'),
        ('SCREENING','EXECUTIVE GALLERY','02'),
        ('DISPATCH','MESSENGER ACCESS','B1'),
        ('ARCHIVE','OPTICAL RECORDS','A3'),
        ('POWER','STAGE CIRCUIT OFFLINE','!')][i-3]
        accent=amber if i==9 else lilac
        p.rectangle((0,0,218,H),amber if i==9 else violet)
        text(code_id,50 if i!=9 else 88,54,118 if i!=9 else 40,137,ink if i==9 else ivory)
        text(title,266,48,min(683,len(title)*69),94)
        p.rectangle((268,166,951,170),accent)
        text(sub,269,189,len(sub)*19,27,accent,True)
        slashes(853,188,18,37,3,accent)
    if i==10:
        p.rectangle((0,0,W,H),ivory)
        p.rectangle((0,0,W,61),violet)
        text('MISSILIS  /  ASSET TRANSFER',35,18,622,28,ivory,True)
        slashes(892,13,18,34,4)
        text('M.I.  00901',39,94,493,80,ink)
        text('NINO   /   EQUIPMENT CASE',39,192,462,29,slate,True)
        code(605,91,366,101)
        text('A8 0419 015834 011',619,203,322,18,ink,True)
    if i==11:
        p.rectangle((0,0,W,H),amber)
        slashes(-129,0,46,256,18,ink)
        p.rectangle((103,14,915,241),ink)
        p.rectangle((116,27,902,228),amber)
        text('OUT OF SERVICE',150,58,711,95,ink)
        text('ACCESS REVOKED   /   FACILITY 09',155,176,688,28,ink,True)
    if i==12:
        p.rectangle((0,0,W,H),ivory)
        p.rectangle((0,0,258,H),red)
        text('X',53,46,146,158)
        text('EVACUATE',298,49,639,104,red)
        text('LEAVE ALL PROPERTY BEHIND',299,178,609,32,ink,True)
    if i==13:
        p.rectangle((0,0,W,H),slate)
        brand(96,130,62)
        p.line((194,39,194,212),lilac,4)
        text('NINO  /  09',237,51,458,80)
        text('RESEARCH  ANNEX',238,158,469,44,lilac,True)
        slashes(777,56,41,133,3,lilac)
    if i==14:
        for j in range(38):p.line((j*28,0,j*28,256),'#39335c')
        for j in range(9):p.line((0,j*28,1024,j*28),'#39335c')
        for j in [98,87,58,50,18]:
            p.ellipse((180-1.49*j,131-j,180+1.49*j,131+j),outline=glow,width=3)
        p.line((11,131,344,131),glow,1)
        p.line((180,5,180,248),glow,2)
        text('PHASE SHIFT',377,19,412,43,glow,True)
        for j in range(5):
            p.rectangle((381,92+j*28,558+j*32,101+j*28),glow)
        p.line([(705+j,153+sin(j*.057)*48+cos(j*.32)*8) for j in range(290)],'#70e9ef',4)
        text('T-09',850,20,139,38,ivory,True)
    if i==15:
        p.rectangle((0,0,W,H),'#180932')
        brand(132,130,94,glow)
        text('MISSILIS',300,48,611,88)
        text('S I G N A L   L O S T',302,176,521,34,glow,True)
        for j in range(28):
            y=int(rng.integers(255))
            p.rectangle((int(rng.integers(0,490)),y,int(rng.integers(503,1024)),y+1),'#513376')
    enamel(i)
sheet.save(root/'public/environment/kino-industry.webp',quality=90,method=5)
