"""Missilis Industry theater pennant. Lettering follows the supplied tower livery."""
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from pathlib import Path

root=Path(__file__).resolve().parents[2]
W,H=768,1792
im=Image.new('RGB',(W,H),'#581596')
p=ImageDraw.Draw(im)
cream='#fff9e3';gold='#f7c479'
for a,c in [(0,'#230442'),(11,gold),(19,'#9054e4'),(54,'#33036a'),(61,'#efd995'),(64,'#7320c0')]:
    p.rectangle((a,0,W-a,H),fill=c)
for d in [-1,1]:
    def poly(points,color):
        p.polygon([(W//2+x*d,y) for x,y in points],fill=color)
    poly([(0,170),(291,297),(291,611),(0,791)],'#360861')
    poly([(0,180),(281,303),(281,605),(0,779)],gold)
    poly([(0,189),(272,310),(272,597),(0,767)],'#481381')
    poly([(0,324),(225,227),(225,602),(146,647),(146,364),(0,431)],cream)
    poly([(0,487),(98,442),(98,665),(49,693),(49,538),(0,560)],'#bd93ff')
    poly([(14,980),(202,980),(202,1303),(14,1498)],'#58149d')
    poly([(216,1001),(222,1001),(222,1312),(15,1524),(15,1511)],gold)
    for j in range(3):
        poly([(14,1557+j*48),(263,1306+j*48),(263,1329+j*48),(14,1581+j*48)],'#bc88f1')
    for j in range(4):
        poly([(259-29*j,116),(273-29*j,116),(294-29*j,73),(281-29*j,73)],cream)
for y,w in [(1005,4),(979,2),(1687,6),(1702,2)]:p.rectangle((77,y,W-77,y+w),fill=gold)
def letter(word,size,y,w,h,color):
    font=ImageFont.truetype('/usr/share/fonts/TTF/DejaVuSansCondensed-Bold.ttf',size)
    mask=Image.new('L',(size*len(word),size*2))
    pen=ImageDraw.Draw(mask)
    pen.text((0,0),word,fill=255,font=font)
    mask=mask.crop(mask.getbbox()).resize((w,h),Image.Resampling.LANCZOS)
    im.paste(color,((W-w)//2,y,(W+w)//2,y+h),mask)
letter('MISSILIS',140,809,588,96,cream)
letter('I N D U S T R Y',85,922,370,35,cream)
# Worn silk and occasional missing flecks of screen print.
rng=np.random.default_rng(242)
y,x=np.mgrid[:H,:W]
a=np.array(im).astype(float)
a*= (1+rng.normal(0,.046,(H,W))+.033*np.cos((x+y)*2.6)+.052*np.cos(x*.035))[:,:,None]
a[rng.random((H,W))<.003]*=.28
Image.fromarray(np.uint8(np.clip(a,0,255))).save(root/'public/environment/missilis.webp',quality=91)
