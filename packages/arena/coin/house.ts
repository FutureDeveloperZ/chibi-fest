import {B,U,walls,rooms,coinDecks,windows} from '../../simulation/coin'
import {type Kit,type XYZ,gold,brass,black,cream,mint,steel,wine,lamp,metal,cloth,tau} from './kit'

export function architecture(k:Kit){
 const {frame,box,text,poster,quad,ring,tube,rand,halo}=k
 for(const y of coinDecks){k.slab(y,false);k.slab(y,true)}
 for(const w of walls){
   const {x,z,X,Z,deck,rail}=w,dx=X-x,dz=Z-z,len=Math.hypot(dx,dz)
   if(len<.02)continue
   const mid=(x+X)/2,back=(z+Z)/2
   frame(mid,deck,back,Math.atan2(dz,-dx))
   if(rail){
     box(0,-.16,0,len+.05,.36,.35,black)
     balustrade(k,len)
     continue
   }
   const basement=deck===B
   const tone=basement?0x415263:deck===U?0x592753:0x712639
   box(0,2.95,0,len+.04,5.94,.29,tone,basement?11:8)
   box(0,.56,0,len+.03,1.12,.36,black,11)
   for(const y of [.13,1.14,5.46,5.78])box(0,y,0,len+.035,.09,.44,basement?steel:gold,metal)
   if(len<1.9)continue
   const count=Math.ceil(len/4.6),span=len/count
   for(let i=0;i<count;i++){
     const u=(i+.5)*span-len/2
     box(u,3.32,.161,span-.24,3.93,.03,basement?0x374155:0x441e34,basement?10:8)
     for(const a of [-1,1]){
       box(u+a*(span/2-.13),3.31,.185,.034,3.97,.052,brass,metal)
       box(u,3.31+a*1.98,.185,span-.22,.045,.05,brass,metal)
     }
     const t=u-span/2
     if(!basement){
       box(t,2.9,.22,.29,5.76,.39,black,11)
       for(const d of [-.1,0,.1])box(t+d,2.94,.431,.035,4.67,.045,brass,metal)
       for(const h of [.39,5.36])box(t,h,.25,.47,.24,.5,gold,metal)
       if(span>2.24&&(i%2===0||len<4.6)){
         poster(Math.floor(rand()*4),u,3.25,.236,3.48)
       }else{
         for(const a of [-1,1])for(const b of [-1,1])box(u+a*.39,3.3+b*.74,.203,.047,1.7,.046,gold,metal,0,a*b*.48)
       }
     }else{
       box(t,2.88,.22,.32,5.79,.41,steel,11)
       for(const y of [4.54,4.85,5.19])box(u,y,.31,span,.21,.24,y>4.6?steel:0x924833,11)
       if(rand()>.54&&span>2.6)text(rand()>.42?'TETRA  •  B1':'STAFF ONLY',u,2.35,.22,2.12,.53,cream,0x203344)
     }
     if(i%2===0){
       box(t,3.2,.52,.36,1.14,.29,black,metal)
       const on=rand()>.15
       for(const a of [-.09,0,.09])box(t+a,3.2,.681,.063,.89,.05,on?basement?mint:cream:brass,on?lamp:metal)
       if(on)halo(t,3.24,.77,2.2,2.7,basement?'#56ceff':'#ff8b38')
     }
   }
 }
 // The open atrium has its own high canopy above both landings.
 frame(0,0,0)
 box(0,11.92,0,52,.22,32,0x37273d,11)
 for(const a of [-1,1]){
   box(25.3*a,8.8,0,.3,6,31,black,8)
   box(0,8.8,a*15.4,51,6,.3,black,8)
 }
 for(const r of [5,8,10,12])ring(0,11.7,2,r,.14,gold)
 for(let i=0;i<24;i++)box(0,11.73,2,.09,.1,24,brass,metal,i*tau/24)
 // Recesses for the breach boards. A dark return hides spawning actors.
 for(const q of windows){
   const n=q.normal!
   frame(q.x,q.deck!,q.z,Math.atan2(n.x,n.z))
   box(0,.21,0,2.7,.42,.48,black,11)
   box(0,4.25,0,2.66,3.36,.39,black,11)
   for(const a of [-1,1]){
     box(a*1.35,1.51,0,.19,2.95,.52,brass,3)
     box(a*1.48,1.52,-3.83,.22,3.06,7.62,0x221f2d,5)
   }
   box(0,1.55,-7.83,3.3,3.55,.23,0x181420)
   box(0,-.08,-3.95,2.95,.15,8.06,0x2e2b39,10)
   box(0,2.73,-3.81,3,.22,7.5,black)
   box(0,2.56,.22,2.95,.17,.34,gold,metal)
   box(0,2.39,-1.35,1.38,.085,.16,0xff4432,lamp);halo(0,2.27,-1.35,3.4,1,'#ff3218')
   text('QUARANTINE',0,3.15,.23,2.3,.46,0xfbbb83,0x521524)
 }
 for(const [name,y,x,z] of rooms){
   if(['Golden Sun','Grand Stage','Red Carpet','Counting Ring','Royal Circle','Marquee','Tetra Hall'].includes(name))continue
   frame(x,y,z)
   for(const a of [-1,1])for(let i=-1;i<2;i++){
     box(i*4,5.68,a*3.8,4,.27,.24,black,11)
     box(i*4,5.52,a*3.8,4,.04,.12,brass,metal)
     box(a*5.7,5.68,i*3,.24,.27,3,black,11)
   }
   if(y!==B)chandelier(k,0,5.8,0,1.55)
   else for(const u of [-3,3]){
     box(u,5.3,0,1,.28,5,black,11)
     for(const j of [-.26,0,.26])box(u+j,5.12,0,.09,.06,4.5,mint,lamp)
     halo(u,5.05,0,4,1.8,'#6fd8ff')
   }
 }
 stairs(k)
}
function balustrade(k:Kit,w:number){
 const {box}=k
 for(const y of [.09,.83,1.05])box(0,y,0,w+.02,.085,.16,y>.9?gold:brass,metal)
 const n=Math.ceil(w/.59)
 for(let i=0;i<n;i++){
   const x=w*(i/n-.5)
   box(x,.53,0,.063,1,.063,gold,metal)
   box(x+w/n*.5,.53,0,.16,.16,.08,gold,metal,0,.785)
 }
}
function stairs(k:Kit){
 const {box,frame,quad,text}=k
 for(const a of [-1,1]){
   const point=(j:number,r:number,h=0):XYZ=>[a*(14.5+Math.sin(j*Math.PI/60)*r),U*j/30+h,3+Math.cos(j*Math.PI/60)*r]
   frame(0,0,0)
   for(let j=0;j<30;j++){
     quad(point(j,5),point(j,8.8),point(j+1,8.8,-.2),point(j+1,5,-.2),wine,cloth)
     quad(point(j+1,5,-.2),point(j+1,8.8,-.2),point(j+1,8.8),point(j+1,5),brass,metal)
     quad(point(j,5,.012),point(j,8.8,.012),point(j+.14,8.8,-.016),point(j+.14,5,-.016),gold,metal)
     for(const r of [5,8.8]){
       quad(point(j,r,-.65),point(j+1,r,-.65),point(j+1,r),point(j,r),black,11)
       const [x,y,z]=point(j,r,.51)
       box(x,y,z,.085,1.06,.085,gold,metal)
       for(const h of [.17,.87,1.05,-.46])quad(point(j,r,h),point(j+1,r,h),point(j+1,r,h+.093),point(j,r,h+.093),gold,metal)
     }
   }
   frame(a*30,0,21)
   for(let j=0;j<30;j++){
     box(0,-.2*j-.21,-.3*j-.15,4,.41,.31,steel,10)
     box(0,-.2*j,-.3*j-.275,4,.028,.054,j%3?brass:cream,j%3?metal:lamp)
   }
   for(const u of [-2,2]){
     quad([u,-6.3,-9],[u,-.3,0],[u,5.85,0],[u,0,-9],0x364758,11)
     for(const h of [.13,.97,3.32])quad([u*.94,h-6,-9],[u*.94,h,0],[u*.94,h+.09,0],[u*.94,h-5.91,-9],h>3?mint:gold,h>3?lamp:metal)
   }
   quad([-2,0,-9],[2,0,-9],[2,5.84,0],[-2,5.84,0],black,11)
   box(0,4.93,.05,4.2,1.9,.36,black,11)
   text((a<0?'C':'D')+'   ▼   VAULT WORKS',0,4.72,.3,4,.88,mint)
   frame(a*30,B,12,Math.PI)
   text((a<0?'C':'D')+'   ▲   CASINO',0,4.2,.16,3.65,.74,mint)
 }
}
export function chandelier(k:Kit,x:number,y:number,z:number,r:number){
 const {tube,ring,box,halo}=k
 tube(x,y-.51,z,.058,1.07,brass,metal,8)
 for(const m of [1,.62,.3]){
   const h=y-2.17+m*1.26
   tube(x,h,z,r*m,.135,gold,metal,28)
   ring(x,h-.075,z,r*m,.083,cream,lamp,32)
   const n=Math.ceil(m*22)
   for(let i=0;i<n;i++){
     const a=tau*i/n,u=x+Math.sin(a)*m*r*.91,v=z+Math.cos(a)*m*r*.91
     box(u,h-.2,v,.082,i%2?.42:.62,.082,i%3?cream:gold,i%3?lamp:metal,a)
   }
 }
 halo(x,y-1.65,z,5,3)
}

export function grandHall(k:Kit){
 const {frame,box,tube,ring,halo,text,poster,rand}=k
 frame(0,0,0)
 // The runner starts at the entrance and wraps the wheel.
 box(0,.013,21.25,3.96,.025,29.3,wine,cloth)
 box(0,.013,-9.7,3.96,.025,12.4,wine,cloth)
 for(const a of [-1,1])for(const x of [1.68,1.88]){
   box(x*a,.032,21.25,.056,.012,29.3,gold,metal)
   box(x*a,.032,-9.7,.056,.012,12.4,gold,metal)
 }
 for(let i=0;i<24;i++){
   const z=22.5+i*.69
   for(const a of [-1,1])box(a*1.79,.043,z,.1,.008,.1,brass,metal,.78)
 }
 // Layered marquee, illuminated proscenium and brass ticket booths.
 frame(0,0,22.4)
 for(const a of [-1,1]){
   for(const x of [2.68,7.24]){
     tube(a*x,2.86,0,.38,5.72,black,11,12)
     for(let j=0;j<12;j++)tube(a*x+.37*Math.cos(tau*j/12),2.9,.37*Math.sin(tau*j/12),.034,5.2,brass,metal,6)
     for(const h of [.22,.46,3.41,4.95,5.37,5.64])tube(a*x,h,0,.51,.16,gold,metal,12)
   }
   for(const x of [3.65,6.06])poster(a<0?0:1,a*x,3.48,.22,3.87)
   box(a*5.06,2.97,.31,.34,3.86,.11,gold,metal)
   for(let j=0;j<12;j++)box(a*(2.95+j*.35),5.5,.19,.24,.12+(j%4)*.14,.27,brass,metal)
 }
 box(0,4.27,.02,6.02,1.8,.84,black,11)
 text('Coin Rush',0,4.29,.49,5.72,1.27,0xffda82,0x501122)
 text('TETRA   •   777',0,5.42,.53,4,.64,mint)
 for(const y of [3.5,5.05])for(let j=-14;j<=14;j++){
   box(j*.2,y,.486,.092,.092,.09,cream,lamp)
   if(!(j%5))halo(j*.2,y,.58,1,1)
 }
 for(const a of [-1,1]){
   frame(a*9.73,0,29.5,-a*Math.PI/2)
   text(a<0?'C   •   Valet Garage':'D   •   Night Market',0,4.51,.1,5.2,.91)
 }
 frame(0,0,30.5)
 chandelier(k,0,5.83,0,2.25)
 for(const r of [2.6,3.1,3.22])ring(0,5.79,0,r,.069,gold)
 for(const a of [-1,1]){
   box(a*5.8,5.67,0,.26,.32,13.8,black,11)
   box(a*5.8,5.49,0,.11,.065,13.8,brass,metal)
   for(let i=0;i<4;i++){
     box(a*4.96,5.53,-5.5+i*3.5,9.92,.17,.32,black,11)
     box(a*4.96,5.43,-5.5+i*3.5,9.92,.045,.087,gold,metal)
   }
 }
 frame(0,0,3)
 tube(0,.036,0,7.38,.036,wine,cloth,72)
 for(const r of [7.35,7.1,5.87,5.68,4.76])ring(0,.065,0,r,.073,gold,metal,84)
 for(let j=0;j<38;j++){
   ring(0,.073,0,5.65,.84,j===0?0x206f59:j%2?black:0xbf273a,0,4,j*tau/38+.006,(j+1)*tau/38-.006)
 }
 tube(0,.36,0,4,.65,black,11,56,3.82)
 for(const h of [.12,.46,.69])tube(0,h,0,4.05-h*.29,.1,gold,metal,60)
 tube(0,.82,0,3.6,.23,cream,lamp,60,3.4)
 for(let j=0;j<230;j++){
   const a=j*2.4,r=Math.sqrt(rand())*3.13,h=.84+Math.sqrt(10-r*r)*.79
   tube(r*Math.sin(a),h-.38,r*Math.cos(a),.39,.78,rand()>.76?0xffab21:gold,metal,6,.16)
   tube(r*Math.sin(a),h+.025,r*Math.cos(a),.18,.082,cream,lamp,6,.04)
 }
 for(let j=0;j<16;j++){
   const a=tau*j/16
   halo(2.98*Math.sin(a),1.65,2.98*Math.cos(a),4,3)
 }
 chandelier(k,0,11.81,0,3.6)
 for(const a of [-1,1]){
   frame(a*9,0,-6,-a*.49)
   text(a<0?'Bunny Bar':'Slot Bank',0,4.22,.46,4.35,.86)
 }
 frame(0,0,-15.95)
 box(0,.061,1,13.5,.12,5,wine,cloth)
 for(const a of [-1,1])for(let i=0;i<11;i++){
   const x=a*(3.38+i*.31)
   tube(x,2.9,.22,.23,5.84,i%2?wine:0x571328,cloth,9)
   tube(x,.24,.22,.26,.09,gold,metal,9)
 }
 text('Grand Stage',0,4.41,.72,7,1.26)
 for(const a of [-1,1])poster(a<0?0:1,a*4.83,2.76,.52,4.41)
}
