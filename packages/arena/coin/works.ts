import {B,fittings} from '../../simulation/coin'
import {type Kit,black,cream,gold,brass,steel,mint,wine,red,cloth,lamp,metal,tau} from './kit'
import {Ink} from './ink'
import {armoredTruck,bullionCart,bullionPallet,deckBasementRooms,forklift,freightScale,hvGenerator,hvSwitchgear,palletJack,palletRack,securityDesk} from './rooms'
import {bullionPalletExtras,coolantTankExtras,pressExtras,vaultWorksDetails} from './suites'

const rust=0x984225,iron=0x28323b,signal=0xeca537
export function vaultWorks(k:Kit){
 const {frame,box,tube,halo,stamp,text,rand,ring}=k
 for(const q of fittings){
   const {style,x,z,deck,w,d}=q
   if(deck!==B)continue
   frame(x,B,z,q.angle??0)
   switch(style){
     case 'cargo':freightScale(k);break
     case 'forklift':forklift(k);break
     case 'rack':palletRack(k);break
     case 'palletjack':palletJack(k);break
     case 'armoredVan':armoredTruck(k);break
     case 'bullionCart':bullionCart(k);break
     case 'securityCage':securityDesk(k);break
     case 'bullionPallet':bullionPallet(k);break
     case 'switchgear':hvSwitchgear(k,q);break
     case 'coolant':
       tube(0,1.88,0,1.765,3.46,steel,11,26)
       tube(0,3.96,0,1.74,.734,steel,metal,26,.75)
       tube(0,5.05,0,.54,1.66,iron,11,14)
       for(const h of [.218,.59,2.73,3.48,4.31])tube(0,h,0,h>4?.82:1.84,.14,brass,metal,26)
       for(let j=0;j<14;j++){
         const a=tau*j/14
         const u=Math.cos(a)*1.811,v=Math.sin(a)*1.811
         tube(u,1.655,v,.069,1.97,mint,20,6)
         if(j%4===0)halo(u,1.656,v,2.25,4.5,'#409dd5')
       }
       text('N₂  •  COLD',0,3.12,1.8,2.28,.48,mint,iron)
       coolantTankExtras(k)
       break
     case 'press':
       box(0,.42,0,3.76,.84,3.76,steel,11)
       for(const a of [-1,1])for(const b of [-1,1]){
         tube(a*1.5,2,b*1.5,.19,2.9,brass,metal,10)
         tube(a*1.5,1,b*1.5,.3,.48,iron,11)
       }
       box(0,3.27,0,3.79,.709,3.79,rust,11)
       for(const a of [-1,1])for(let j=-3;j<=3;j++)box(j*.45,3.27,a*1.92,.17,.626,.069,signal,3,0,-.54)
       tube(0,2.64,0,.65,.65,iron,11)
       tube(0,2.237,0,1.263,.3,steel,metal,22)
       tube(0,.94,0,1.26,.24,black,metal,22)
       for(let j=0;j<6;j++)tube(0,1.12+j*.076,0,.881,.064,j%2?gold:brass,metal,18)
       halo(0,1.818,0,5,3)
       pressExtras(k)
       break
     case 'sort':
     case 'gold':
       box(0,.26,0,w,.52,d,iron,11)
       for(let j=-5;j<=5;j++)box(0,.523,j*.257,w-.09,.113,.182,steel,metal)
       if(style==='gold'){
         for(let j=0;j<5;j++)for(let u=0;u<3;u++)for(let v=0;v<4;v++){
           if(j>1&&rand()>.78)continue
           box(u*.59-.595,.685+j*.195,v*.61-.94,.521,.182,.56,rand()<.7?gold:0xecbe4d,metal)
         }
       }else for(let j=0;j<17;j++){
         const h=rand()*.97
         tube((rand()-.5)*1.57,.6+h/2,(rand()-.5)*2.47,.186,h+.03,j%3?gold:steel,metal,9)
       }
       bullionPalletExtras(k,w,d,style==='sort')
       break
     case 'generator':hvGenerator(k,q);break
   }
 }
 deckBasementRooms(k)
 vaultWorksDetails(k)
 frame(0,B,0)
 // Numbered service circuit, with black-and-yellow chevrons at the press.
 for(const r of [10.8,11.03,15.36,15.58])ring(0,.026,0,r,.072,signal,metal,96)
 for(let j=0;j<48;j++)ring(0,.032,0,15.32,.546,j%2?black:signal,0,2,tau*j/48,tau*(j+1)/48)
 for(let j=0;j<16;j++){
   const a=tau*(j+.5)/16
   frame(10.18*Math.sin(a),B,10.18*Math.cos(a),a)
   box(0,2.951,0,.229,5.84,.35,iron,11)
   box(0,3.54,.18,.121,2.68,.142,mint,20)
   halo(0,3.45,.254,1.3,3.5,'#45deba')
 }
 frame(0,B,0)
 // Crimson velvet treasure carpet and ornate gold trim inside Black Vault.
 tube(0,.025,0,7.8,.035,wine,cloth,72)
 for(const r of [1.675,1.881,6.48,6.91,7.8,8.752])ring(0,.048,0,r,.11,gold,metal,64)
 // Red laser security grid across the upper vault entry vestibule (Coin Rush vault signature).
 for(let j=-2;j<=2;j++){
   box(j*.85,4.15,-7.36,.035,.035,2.87,red,lamp,j*.18)
   box(0,4.35+j*.22,-7.6,5.2,.035,.035,red,lamp,0,j*.09)
 }
 halo(0,4.25,-7.6,5.5,2.2,'#ff2838')
 // Treasure display cases and gold-trimmed deposit bays wrapping S/E/W (leaving North entry clear!).
 for(let j=0;j<19;j++){
   const a=-2.48+j*(4.96/18)
   frame(9.56*Math.sin(a),B,9.56*Math.cos(a),a+Math.PI)
   if(j===9){
     // Tall antique Grandfather Clock centered on the South vault wall.
     box(0,2.1,.15,1.25,4.2,.7,0x3a1c16,6)
     box(0,2.1,.52,1.02,3.8,.08,0x24100d,11)
     for(const y of [.2,1.15,2.95,4.25])box(0,y,.18,1.38,.12,.8,gold,metal)
     tube(0,3.55,.57,.42,.08,cream,lamp,20)
     box(0,3.55,.62,.05,.32,.04,black,metal)
     box(.12,3.55,.62,.24,.05,.04,black,metal)
     tube(0,2.0,.57,.16,.06,gold,metal,12)
     box(0,2.45,.56,.04,.9,.04,brass,metal)
     halo(0,3.55,.85,2.2,2.2,'#ffcb6b')
   }else if(j%2===0){
     // Golden museum display case with velvet cushion, gold bars & antique artifacts.
     box(0,.55,.25,1.88,1.1,.85,0x4a161e,6)
     for(const y of [.12,1.08,2.52])box(0,y,.25,1.98,.09,.94,gold,metal)
     for(const s of [-.9,.9])for(const d of [-.15,.65])box(s,1.8,.25+d*.5,.07,1.42,.07,gold,metal)
     box(0,1.14,.25,1.65,.06,.7,wine,cloth)
     for(let g=-1;g<=1;g++)box(g*.44,1.28,.25,.32,.18,.42,gold,metal,g*.2)
     tube(0,1.52,.25,.22,.46,j%4===0?cream:gold,metal,12,.14)
     box(0,2.42,.25,1.6,.05,.6,cream,lamp)
     halo(0,1.85,.45,2.4,2.4,'#ffbe55')
     if(j===4||j===14)stamp(Ink.Split,0,1.82,.69,1.55,1.25)
   }else{
     for(let u=0;u<5;u++){
       box(0,.645+u*.858,0,1.94,.802,.328,iron,11)
       box(0,.645+u*.858,.18,1.716,.681,.073,steel,11)
       box(.426,.645+u*.858,.235,.34,.073,.101,gold,metal)
       box(-.5,.645+u*.858,.235,.26,.107,.045,rand()<.85?brass:cream,metal)
     }
     if(!(j%3))box(0,4.81,0,1.349,.06,.265,cream,lamp)
   }
 }
 // Backstage staff locker bank along Sorting west wall (Coin Rush backstage detail).
 frame(-26.35,B,-29,Math.PI/2)
 for(let i=0;i<6;i++){
   const u=(i-2.5)*1.18
   box(u,1.25,0,1.12,2.45,.65,0x495666,11)
   box(u,1.25,.34,1.02,2.28,.05,i===2?0x221b26:0x58687a,11)
   for(const y of [.12,2.48])box(u,y,0,1.16,.08,.7,steel,metal)
   box(u+.36,1.3,.38,.06,.24,.06,brass,metal)
   if(i===2){
     // Ajar staff locker with twin bunny ears peeking out.
     box(u-.48,1.25,.62,.06,2.28,.62,0x58687a,11,0.45)
     box(u-.12,1.65,.18,.08,.36,.06,cream,cloth,0,.15)
     box(u+.08,1.65,.18,.08,.36,.06,cream,cloth,0,-.15)
   }
 }
}
