import {salon} from './lounge'
import {betDesk,deckZeroRooms,luxuryCar,oddsWall,sportsBooth,sportsTable,valetDesk,vipBooth,vipRoulette} from './rooms'
import {aquariumTank,barCounterExtras,cashierDesk,champagneCart,deckZeroVenues,jazzPianoStage,marketStall,officeSafe,pitOfficeDesk,pottedPalm} from './venues'
import {fittings,type Fixture} from '../../simulation/coin'
import {type Kit,tau,brass,black,cream,wine,cloth,metal,gold,lamp} from './kit'
import {Ink} from './ink'

const wood=0x70402e,ivory=0xefdfb4
function table(k:Kit,{w,x,z}:Fixture){
 const {tube,stamp,rand,box}=k
 const r=w*.398
 const crimson=Math.abs(Math.round(x+z))%2===0
 tube(0,.11,0,r*.7,.21,black,11,12,r*.56)
 tube(0,.51,0,r*.49,.64,wood,6,12,r*.37)
 for(const y of [.22,.29,.72,.8])tube(0,y,0,r*(y<.6?.52:.5),.04,gold,metal,12)
 tube(0,.9,0,r,.17,crimson?0x8a1c28:0x622934,7,16,r*1.04)
 tube(0,.966,0,r*1.05,.045,gold,metal,16)
 if(crimson){
   tube(0,.988,0,r*.92,.02,0xa21e2b,cloth,18)
   tube(0,1.12,0,.09,.22,ivory,11,8,.06)
   tube(0,1.28,0,.14,.14,0xe85a48,cloth,7,.08)
 }else{
   stamp(Ink.Felt,0,.994,0,r*1.94,r*1.94,rand()*tau,true)
 }
 for(let i=0;i<5;i++){
   const a=rand()*tau,R=.35+rand()*.31,h=.013+rand()**2*.172
   const u=Math.sin(a)*R,v=Math.cos(a)*R
   tube(u,.993+h*.5,v,.06,h,[0x9e243b,black,0xe7d5ba,0x247481][i%4],0,7)
   tube(u,1+h,v,.044,.009,ivory,0,7)
   stamp(rand()<.5?Ink.Ace:Ink.Queen,-v,1.003+i*.001,u,.118,.175,rand()*tau,true)
 }
 // A few stools left pulled out. The tops stay inside the table's footprint.
 for(let i=0;i<3;i++){
   if(rand()<.25)continue
   const a=i*tau/3+.43,x=Math.sin(a)*r*1.06,z=Math.cos(a)*r*1.06
   tube(x,.23,z,.06,.46,brass,metal,6)
   tube(x,.056,z,.226,.08,black,11,8,.163)
   tube(x,.54,z,.249,.148,wine,cloth,10)
   box(x*1.18,.806,z*1.18,.425,.43,.092,black,11,a)
   box(x*1.19,1.028,z*1.19,.433,.04,.095,brass,metal,a)
 }
 if(rand()>.54)stamp(Ink.Spill,.17,1.016,-.16,.84,.54,rand()*tau,true)
}
function counter(k:Kit,q:Fixture){
 const {w,d,style,x,deck}=q
 const {box,tube,rand,text,halo,stamp}=k
 if(style==='desk'){
   if(x<0)cashierDesk(k,q)
   else pitOfficeDesk(k,q)
   return
 }
 box(0,.485,0,w,.95,d,wood,6)
 for(const y of [.14,.78,1])box(0,y,0,w+.08,.063,d+.07,brass,metal)
 box(0,1.05,0,w+.17,.095,d+.16,black,11)
 for(let i=0;i<w;i++){
   const u=i+.5-w/2
   box(u,.48,d/2+.023,.84,.49,.047,wine,8)
   box(u,.48,d/2+.052,.22,.22,.035,brass,metal,0,.785)
 }
 for(const a of [-1,1]){
   box(a*(w/2-.17),2.03,-.55,.143,2.41,.16,brass,metal)
   for(const h of [1.69,2.28])box(a*w*.34,h,-.51,w*.29,.078,.32,wood,6)
   for(let i=0;i<15;i++){
     const u=a*(.22+rand()*.25)*w,v=i<6?0:-.5,y=i<6?1.11:i<10?1.734:2.32
     const hue=[0x249676,0xb56927,0x65979a,0x9e2c3c][i%4]
     tube(u,y+.136,v,.076,.279,hue,11,6,.054)
     tube(u,y+.319,v,.032,.13,hue,11,6)
     tube(u,y+.134,v,.078,.093,ivory,1,6)
   }
 }
 const name=deck?x<0?'Crystal Bar':'Suite 777':q.z<-18?'Jazz Club':'Bunny Bar'
 box(0,3.16,-.49,w,.56,.43,black,11)
 text(name,0,3.16,-.252,4.75,.726,deck?0xffabdf:cream)
 for(let j=-3;j<=3;j++){
   box(j,2.85,-.4,.49,.044,.21,0xffb066,lamp)
   if(j%2)halo(j,2.75,-.36,2.2,1.4)
 }
 barCounterExtras(k,w,name)
 stamp(Ink.Spill,-.83,1.107,.03,1.8,1.1,.25,true)
}
export function floor(k:Kit){
 for(const q of fittings){
   const {style,x,z,deck}=q
   k.frame(x,deck,z,(style==='tank'||style==='book')&&z>0?Math.PI:style==='piano'&&x>0?-.748:style==='piano'?.45:q.angle??0)
   if(salon(k,q))continue
   if(style==='table')table(k,q)
   if(style==='bar'||style==='desk')counter(k,q)
   if(style==='piano')jazzPianoStage(k,q)
   if(style==='tank')aquariumTank(k,q)
   if(style==='book')oddsWall(k,q)
   if(style==='betDesk')betDesk(k,q)
   if(style==='car')luxuryCar(k,q)
   if(style==='valetDesk')valetDesk(k)
   if(style==='roulette')vipRoulette(k)
   if(style==='vipBooth')vipBooth(k)
   if(style==='sportsBooth')sportsBooth(k,q)
   if(style==='sportsTable')sportsTable(k)
   if(style==='stall')marketStall(k,q)
   if(style==='champagneCart')champagneCart(k)
   if(style==='pottedPalm')pottedPalm(k)
   if(style==='officeSafe')officeSafe(k)
 }
 deckZeroRooms(k)
 deckZeroVenues(k)
}
