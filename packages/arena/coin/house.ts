import {casino} from '../../simulation/ammo'
import {windowApproach} from './exterior'
import {curvedStairs,grandStair} from './staircase'
import {goldenSun,planter} from './sun'
import {Ink} from './ink'
import {B,U,walls,rooms,coinDecks,windows,devices,fittings,gates,type Wall} from '../../simulation/coin'
import {type Kit,gold,brass,black,cream,mint,steel,wine,ivory,lamp,metal,cloth,tau} from './kit'

// White and black rabbits mark the main entrances, with a shorter, damaged
// pair on the far side of the central vault.
export function bunnies(k:Kit,x:number,y:number,z:number,angle=0){
 const {frame,tube,box,halo,oval}=k
 frame(x,y,z,angle)
 tube(0,.104,0,.5,.208,gold,metal,12,.45)
 tube(0,.601,0,.364,.86,ivory,11,12,.307)
 for(let i=0;i<10;i++){
   const a=tau*i/10
   box(.341*Math.sin(a),.574,.341*Math.cos(a),.055,.67,.04,brass,metal,a)
 }
 tube(0,1.06,0,.466,.143,gold,metal,12,.518)
 tube(0,1.139,0,.45,.086,wine,cloth,12)
 for(const side of [-1,1]){
   const white=side<0,u=side*.21,fur=white?0xffead2:0x251b29,inner=white?0xfb9984:0x6c3045
   const ribbon=white?0x25202a:0xe63561
   oval(u,1.431,0,.156,.24,.128,fur,11)
   oval(u,1.738,0,.22,.209,.196,fur,11,10,6)
   for(const e of [-1,1]){
     oval(u+e*.094,2.067,0,.061,.238,.065,fur,11,7,5,0,-e*.207)
     oval(u+e*.096,2.081,.049,.03,.162,.023,inner,cloth,6,4,0,-e*.207)
     oval(u+.087*e,1.752,.175,.026,.042,.021,white?0x4c1912:gold,white?11:lamp,5,3)
     oval(u+e*.076,1.249,.063,.062,.104,.083,fur,11,6,3)
     oval(u+e*.167,1.461,.043,.059,.144,.053,fur,11,6,4,0,e*.446)
     box(u+e*.057,1.535,.142,.081,.081,.041,ribbon,cloth,0,.785)
   }
   oval(u,1.705,.191,.022,.019,.024,inner,11,5,3)
   oval(u,1.531,.173,.031,.031,.029,gold,metal,6,3)
 }
 halo(0,1.63,-.11,1.91,2.35,'#ffcf70')
}

function salonWall(k:Kit,w:number){
 const {box,tube,quad,halo}=k
 const panels=Math.ceil(w/5),pitch=w/panels
 for(let i=0;i<panels;i++){
   const u=(i+.5)*pitch-w*.5,left=u-pitch*.5+.057,r=pitch*.5-.066
   quad([u-r,5.473,.166],[u+r,5.473,.166],[u+r,.346,.166],[u-r,.346,.166],0x54151f,29)
   box(u,.266,.2,pitch,.527,.099,0x31141c,6)
   for(const h of [.188,.522,5.18])box(u,h,.252,pitch,.064,.122,brass,metal)
   box(left,.699,.276,.718,1.395,.548,ivory,11)
   box(left,.74,.562,.532,.904,.03,brass,metal)
   box(left,.74,.583,.428,.807,.031,ivory,11)
   tube(left,3.316,.261,.255,3.884,ivory,11,10,.23)
   for(const d of [-.13,0,.13])box(left+d,3.331,.482,.037,3.815,.07,0x9f7139,metal)
   for(const y of [.158,1.353,1.571,5.018,5.21])box(left,y,.258,.771,.157,.71,gold,metal)
   // Three narrow glass chambers sit in a turned brass wall bracket.
   box(u,2.946,.252,.197,1.58,.161,brass,metal)
   for(const h of [2.486,2.929,3.382]){
     tube(u,h,.47,.134,.325,0xffb740,lamp,10)
     for(const f of [-1,1]){
       tube(u,h+f*.182,.47,.172,.072,gold,metal,10)
       box(u+f*.097,h,.588,.022,.366,.022,gold,metal)
     }
   }
   for(const h of [2.254,3.607])tube(u,h,.47,.194,.104,gold,metal,10)
   halo(u,2.951,.621,3.147,3.785,'#ff901a')
   if(i===0&&w>4.5)k.stamp(Ink.Split,u+1.17,1.69,.187,1.36,1.758,.09)
 }
}

function tetraLanding(k:Kit,side:number){
 const {frame,box,tube,halo,poster}=k
 const bay=(z:number)=>frame(side*3.2,0,z,-side*Math.PI/2)
 bay(-20.12)
 for(const h of [5.314,5.648])box(0,h,.183,5.31,.092,.135,gold,metal)
 for(const z of [-22.64,-20.28,-17.81]){
   bay(z)
   const floor=.6*(z+22.5),h=5.71-floor
   box(0,floor+h/2,.17,.179,h,.111,brass,metal)
   for(const x of [-.065,.065])box(x,floor+h/2,.236,.033,h,.048,gold,metal)
   for(const y of [floor+.388,5.242,5.56])box(0,y,.201,.238,.148,.183,gold,metal)
 }
 bay(-21.445)
 poster(side<0?1:0,0,3.645,.194,2.942)
 bay(-19.054)
 box(0,4.077,.168,1.036,1.036,.046,gold,metal,0,.785)
 box(0,4.077,.198,.935,.935,.035,black,11,0,.785)
 tube(0,4.077,.295,.098,.796,cream,lamp,8)
 for(const h of [3.638,4.516])tube(0,h,.287,.159,.102,gold,metal,8)
 halo(0,4.068,.33,2.27,2.36)
}

// A bay at the end of a wall can turn into another pilaster, a gate or
// the back of a machine. Check the occupied space of the whole picture.
function roomForArt(w:Wall,x:number,z:number,r:number){
 const {deck}=w
 if(Math.abs(x)<4.2&&z< -34)return false
 if(deck===U&&Math.abs(x)<10&&Math.abs(z+21)<1.5)return false
 for(const other of walls){
   if(other===w||other.deck!==deck||other.rail)continue
   const dx=other.X-other.x,dz=other.Z-other.z
   const t=Math.min(1,Math.max(0,((x-other.x)*dx+(z-other.z)*dz)/(dx*dx+dz*dz)))
   if(Math.hypot(x-other.x-t*dx,z-other.z-t*dz)<r+.759)return false
 }
 for(const q of gates)if(q.deck===deck&&Math.hypot(q.x-x,q.z-z)<r+q.span!/2+.54)return false
 for(const q of devices)if(q.deck===deck&&Math.hypot(q.x-x,q.z-z)<r+1.5)return false
 for(const f of fittings){
   if(f.deck!==deck||f.h!<1.44)continue
   const dx=Math.max(0,Math.abs(x-f.x)-f.w/2),dz=Math.max(0,Math.abs(z-f.z)-f.d/2)
   if(Math.hypot(dx,dz)<r+.438)return false
 }
 return true
}

// Closed front doors. The structural wall behind them remains the collision plane.
function marqueeDoors({box,text,halo}:Kit){
 const wood=0x462226, dark=0x1c1016, pane=0x365263
 box(0,2.92,.16,5.4,5.84,.045,dark,6)
 for(const a of [-1,1]){
   const x=a*1.1
   box(x,1.96,.20,2.17,3.88,.068,wood,6)
   // Recessed kick panels and divided, opaque night glass.
   for(const h of [.79,2.62]){
     const height=h<1?.99:1.86
     box(x,h,.242,1.75,height,.028,h<1?dark:pane,h<1?6:11)
     for(const b of [-1,1]){
       box(x+b*.887,h,.271,.046,height+.06,.04,brass,metal)
       box(x,h+b*height/2,.272,1.75,.046,.04,brass,metal)
     }
   }
   for(const d of [-.43,0,.43])box(x+d,2.62,.275,.041,1.83,.052,brass,metal)
   for(const h of [2.24,3.02])box(x,h,.277,1.72,.045,.055,brass,metal)
   box(x,.81,.269,1.52,.78,.046,wood,6)
   box(x,.14,.265,2.09,.22,.038,brass,metal)
   box(x,1.48,.274,2.04,.073,.052,gold,metal)
   box(a*.214,1.45,.304,.21,.83,.066,dark,metal)
   for(const h of [1.17,1.73])box(a*.214,h,.378,.084,.085,.16,brass,metal)
   box(a*.214,1.45,.454,.089,.64,.087,gold,metal)
   box(a*2.41,2.66,.225,.36,5.32,.17,wood,6)
   for(const dx of [-.12,0,.12])box(a*2.41+dx,2.66,.329,.046,5.31,.057,brass,metal)
   for(const y of [.26,3.95,5.24])box(a*2.41,y,.305,.5,.14,.2,gold,metal)
 }
 box(0,4.57,.207,4.43,1.02,.05,pane,11)
 for(let i=-5;i<=5;i++)box(i*.39,4.57,.26,.048,1,.065,brass,metal)
 for(const h of [3.97,5.12,5.38])box(0,h,.27,4.52,.11,.16,gold,metal)
 box(0,4.53,.316,2.98,.67,.128,wood,6)
 text('COIN RUSH',0,4.53,.39,2.84,.56,cream,0x401521)
 for(const a of [-1,1])for(let i=0;i<4;i++){
   box(a*(1.7+i*.29),4.53,.32,.096,.1,.095,cream,lamp)
 }
 halo(0,4.53,.43,4.4,1.28,'#ffb761')
}

export function architecture(k:Kit){
 const {frame,box,text,poster,quad,ring,tube,rand,halo}=k
 for(const y of coinDecks){k.slab(y,false);k.slab(y,true)}
 for(const w of walls){
   const {x,z,X,Z,deck,rail}=w,dx=X-x,dz=Z-z,len=Math.hypot(dx,dz)
   if(len<.02)continue
   const mid=(x+X)/2,back=(z+Z)/2
   const reverse=deck===0&&x>0&&x===X&&x===14.5&&dz>0
   frame(mid,deck,back,Math.atan2(dz,-dx)+(reverse?Math.PI:0))
   if(rail){
     box(0,-.16,0,len+.05,.36,.35,0x3b161b,6)
     balustrade(k,len)
     box(0,-.48,0,len+.07,.5,.48,0x5a1822,cloth)
     for(const h of [-.26,-.72])box(0,h,0,len+.11,.075,.52,gold,metal)
     const count=Math.ceil(len/2.76)
     for(let j=0;j<count;j++){
       k.panel((j+.5)*len/count-len/2,-.48,-.246,len/count,.41,k.label('acanthus'))
     }
     continue
   }
   const basement=deck===B
   const valetWall=deck===0&&Math.max(x,X)<=-19.9&&Math.min(z,Z)>=20.5
   const valetShutterWall=valetWall&&Math.abs(z-37)<.05&&Math.abs(Z-37)<.05
   const loadingShutterWall=basement&&Math.abs(x+46.5)<.05&&Math.abs(X+46.5)<.05&&Math.min(z,Z)>=19.5&&Math.max(z,Z)<=34.5
   const armoredShutterWall=basement&&Math.abs(x-46.5)<.05&&Math.abs(X-46.5)<.05&&Math.min(z,Z)>=19.5&&Math.max(z,Z)<=34.5
   const liftShaftWall=Math.max(z,Z)<-35.8&&Math.max(Math.abs(x),Math.abs(X))<=3.6
   const stairShaftSide=basement&&(Math.abs(x)===28||Math.abs(x)===32)&&x===X&&Math.min(z,Z)>=12&&Math.max(z,Z)<=21
   const tone=liftShaftWall?0x1f252e:basement?0x415263:valetWall?0x3a414c:deck===U?0x5c1924:0x6b1b24
   if(stairShaftSide){
     // Keep stair shaft walls & trim strictly on the room side so nothing pokes inside x = ±28..±32.
     box(0,2.978,.11,len+.04,6.018,.22,tone,11)
     box(0,.56,.14,len+.02,1.12,.16,black,11)
     for(const y of [.13,1.14,5.46,5.78])box(0,y,.17,len+.02,.095,.18,steel,metal)
   }else if(liftShaftWall){
     // Flush elevator shaft lining with zero pilasters, trim, or sconces encroaching into cabin travel volume.
     box(0,2.978,-.08,len+.06,6.04,.22,tone,11)
     continue
   }else{
     box(0,2.978,0,len+.04,6.018,.29,tone,basement||valetWall?11:8)
   }
   if(deck===0&&z===39&&Z===39&&x<0&&X>0){
     marqueeDoors(k)
     // Preserve the two old bays' decal draws so other walls keep their seeded dressing.
     for(let bay=0;bay<2;bay++)if(rand()<.28){
       rand();rand();rand()
       if(rand()<.43)rand()
     }
     continue
   }
   // The Tetra Hall transom crosses these walls. Trim just the landing
   // and the rising stair here, leaving the bays behind the jambs empty.
   if(deck===0&&Math.abs(x)===3.2&&x===X&&Math.max(z,Z)===-17.5){
     tetraLanding(k,Math.sign(x))
     continue
   }
   if(deck===0&&Math.abs(mid)<14.6&&Math.abs(mid)>3.4&&back>-8.3&&back<8&&len>1.9){
     salonWall(k,len)
     continue
   }
   if(!stairShaftSide){
     box(0,.56,0,len+.03,1.12,.36,basement||valetWall?black:0x321417,11)
     for(const y of [.13,1.14,5.46,5.78])box(0,y,0,len+.035,.095,.44,basement?steel:valetWall?brass:gold,metal)
   }
   if(valetWall&&!valetShutterWall){
     // Industrial-luxury concrete bumper rails with brushed brass trim.
     box(0,.78,.20,len-.06,.14,.09,0x22262e,11)
     box(0,.78,.25,len-.08,.045,.03,0xd89f36,metal)
   }
   if(len<1.9||valetShutterWall||loadingShutterWall||armoredShutterWall)continue
   const count=Math.ceil(len/4.6),span=len/count
   for(let i=0;i<count;i++){
     const u=(i+.5)*span-len/2
     box(u,3.32,.161,span-.24,3.93,.03,basement?0x374155:valetWall?0x2e3540:0x4b131b,basement||valetWall?10:8)
     for(const a of [-1,1]){
       box(u+a*(span/2-.13),3.31,.185,.038,3.97,.052,valetWall?steel:gold,metal)
       box(u,3.31+a*1.98,.185,span-.22,.05,.052,valetWall?steel:gold,metal)
     }
     const t=u-span/2,px=mid-u*dx/len,pz=back-u*dz/len
     const tx=mid-t*dx/len,tz=back-t*dz/len
     const chalk=casino.some(([y,x,z])=>deck===y&&Math.hypot(px-x,pz-z)<1.65)||
       devices.some(q=>q.chalkHeight&&q.deck===deck&&Math.hypot(px-q.x,pz-q.z)<1.65)
     const nearSill=windows.some(q=>q.deck===deck&&Math.hypot(q.x-tx,q.z-tz)<1.88)
     const nearStairMouth=Math.abs(Math.abs(tx)-30)<2.65&&tz>=11.4&&tz<=21.6
     const blockedBay=(deck===0&&((Math.abs(px-32)<.8&&Math.abs(pz+18.6)<2.4)||(Math.abs(px-31.5)<.8&&pz>3.2&&pz<12.2)))||
       (basement&&((Math.abs(pz-39)<.8&&Math.abs(px)<3.5)||(Math.abs(pz-19)<.8&&px>2.2&&px<6.8)||(px< -25&&pz< -24&&pz> -34)))
     const blockedPilaster=deck===0&&((Math.abs(tx-31.5)<.8&&tz>3.6&&tz<11.8)||(Math.abs(tx-32)<.8&&Math.abs(tz+18.6)<1.6))
     if(valetWall){
       if(!nearStairMouth){
         box(t,2.9,.22,.32,5.76,.38,0x4c5460,11)
         for(const h of [.38,.66,.94])box(t,h,.42,.36,.09,.05,h===.66?black:0xd89f36,metal)
         for(const h of [1.14,5.42])box(t,h,.25,.40,.14,.44,steel,metal)
       }
       for(const y of [4.62,5.02])box(u,y,.27,span-.16,.14,.18,y>4.8?steel:0x664935,11)
     }else if(!basement){
       // Warm cream/ivory classical fluted columns with gleaming gold bases & capitals (NIKKE Coin Rush signature).
       if(!nearStairMouth&&!blockedPilaster){
         box(t,2.9,.22,.31,5.76,.39,ivory,11)
         for(const d of [-.1,0,.1])box(t+d,2.94,.431,.034,4.67,.045,gold,metal)
         for(const h of [.39,1.14,5.36,5.66])box(t,h,.25,.48,.22,.5,gold,metal)
       }
       if(!blockedBay&&span>2.24&&i%3===1&&rand()>.35&&!(Math.abs(mid)<8&&back<-25&&back> -35)&&!(deck===0&&back>19&&Math.abs(mid)<10.1)&&!(deck===U&&Math.abs(mid)<17&&back< -30)){
         const premium=deck===U||back< -25
         const id=(premium?4:0)+Math.floor(rand()*4),aspect=premium?.75:.5
         const h=Math.min(3.35,(span-.79)/aspect)
         // Consume the same random draws so other rooms retain their artwork.
         if(!chalk){
           if(roomForArt(w,px,pz,h*aspect/2))poster(id,u,3.25,.236,h)
           else for(const side of [-1,1])box(u,3.24+side*.32,.201,.394,.394,.025,brass,metal,0,.785)
         }
       }else if(!blockedBay&&!chalk){
         for(const a of [-1,1])for(const b of [-1,1])box(u+a*.39,3.3+b*.74,.203,.047,1.7,.046,gold,metal,0,a*b*.48)
       }
     }else{
       if(!nearStairMouth)box(t,2.88,.22,.32,5.79,.41,steel,11)
       for(const y of [4.54,4.85,5.19])box(u,y,.31,span,.21,.24,y>4.6?steel:0x924833,11)
       if(!blockedBay&&rand()>.54&&span>2.6){
         const title=rand()>.42?'TETRA  •  B1':'STAFF ONLY'
         if(roomForArt(w,px,pz,1.06))text(title,u,2.35,.22,2.12,.53,cream,0x203344)
       }
     }
     if(!blockedBay&&span>2.35&&rand()<.28){
       const x=u+rand()-.5
       const mark=rand()<.45?Ink.Print:Ink.Split,rotation=rand()-.5
       if(!chalk)k.stamp(mark,x,1.75,.19,1.13,1.1,rotation)
       if(rand()<.43)k.stamp(Ink.Warning,u,.72,.194,.55,.69,rand()*.54-.27)
     }
     if(i%2===0){
       const on=rand()>.12
       if(nearSill||nearStairMouth||blockedPilaster)continue
       box(t,3.2,.52,.34,1.08,.28,basement||valetWall?black:brass,metal)
       for(const a of [-.08,0,.08])box(t+a,3.2,.67,.065,.84,.055,on?basement?mint:valetWall?0xffe8c2:cream:brass,on?lamp:metal)
       if(on)halo(t,3.24,.77,2.4,2.8,basement?'#56ceff':valetWall?'#ffd498':'#ffa240')
     }
   }
 }
 // The open atrium has its own high canopy above both landings.
 frame(0,0,0)
 box(0,11.95,.53,52,.24,37.34,0x3b1a1c,11)
 // The south wall follows the footprint above the booths all the way up.
 // A rectangular cap here used to cross the curved stair windows.
 frame(0,0,19,Math.PI)
 box(0,8.833,0,12.29,6.099,.32,0x43161c,8)
 for(const h of [5.974,6.264,11.42,11.66])box(0,h,0,12.46,.11,.51,gold,metal)
 box(0,8.843,.224,8.1,1.981,.218,black,11)
 k.art(8,0,8.843,.341,7.911,1.775)
 for(const a of [-1,1]){
   frame(a*14.5,0,11.964)
   box(0,5.94,0,.55,11.95,.65,0x381624,8)
   frame(10.25*a,0,15.4,-a*(Math.PI-Math.atan2(7.2,8.5)))
   const width=Math.hypot(8.5,7.2)
   box(0,8.823,0,width+.21,6.149,.314,0x41131d,8)
   for(const y of [5.984,6.218,11.42,11.671])box(0,y,.034,width+.22,.109,.462,gold,metal)
   for(let j=-2;j<=2;j++){
     box(j*2.631,8.821,.201,.128,5.428,.162,brass,metal)
     if(j<2){
       const u=j*2.631+1.316
       box(u,8.83,.201,2.245,4.611,.075,black,11)
       if(j===-2||j===1)k.art(9,u,8.91,.242,2.036,1.357)
       else poster(j===-1?0:1,u,8.83,.284,3.808)
     }
   }
 }
 frame(0,0,0)
 for(const r of [5,8,10,12])ring(0,11.7,2,r,.14,gold)
 for(let i=0;i<24;i++)box(0,11.73,2,.09,.1,24,brass,metal,i*tau/24)
 // Recesses for the breach boards. The side reveals hide spawning actors.
 for(const q of windows){
   const n=q.normal!
   frame(q.x,q.deck!,q.z,Math.atan2(n.x,n.z))
   box(0,.21,0,2.7,.42,.48,black,11)
   box(0,4.25,0,2.66,3.36,.39,black,11)
   for(const a of [-1,1]){
     box(a*1.35,1.51,0,.19,2.95,.52,brass,3)
   }
   windowApproach(k,q)
   box(0,2.56,.22,2.95,.17,.34,gold,metal)
   if(rand()<.4)k.stamp(Ink.Warning,rand()-.5,3.94,.223,.68,.85,rand()*.4-.2)
   if(rand()<.63)k.stamp(Ink.Spill,0,.013,.97,2.6,1.45,rand()-.5,true)
   text('QUARANTINE',0,3.22,.254,2.036,.43,0xfbbb83,0x521524)
 }
 for(const [name,y,x,z] of rooms){
   if(['Golden Sun','Grand Stair','Red Carpet','Counting Ring','Marquee','Tetra Hall','Bunny Bar','Arcade'].includes(name))continue
   if(y===U&&z>15&&Math.abs(x)>23)continue
   frame(x,y,z)
   if(name==='Mirror Maze'||name==='Dressing Room'){
     // Closed Art-Deco coffered ceiling frame proportioned to the gallery with mitered corners & rosettes.
     const hw=5.3,hd=6.4
     for(const a of [-1,1]){
       box(0,5.68,a*hd,hw*2+.24,.27,.26,black,11)
       box(0,5.52,a*hd,hw*2+.16,.045,.14,gold,metal)
       box(a*hw,5.68,0,.26,.27,hd*2+.24,black,11)
       box(a*hw,5.52,0,.14,.045,hd*2+.16,gold,metal)
       // Interior cross-ties dividing the ceiling into three finished bays above the mirrors.
       box(0,5.68,a*2.6,hw*2-.16,.24,.22,black,11)
       box(0,5.54,a*2.6,hw*2-.22,.04,.11,brass,metal)
       for(const b of [-1,1]){
         box(a*hw,5.62,b*hd,.42,.34,.42,gold,metal)
         box(a*hw,5.62,b*2.6,.34,.30,.34,brass,metal)
       }
     }
     for(const r of [2.1,2.45])ring(0,5.79,0,r,.06,gold,metal,36)
   }else{
     // Mitered closed coffer frame with corner brass bosses (no overhanging stub ends).
     for(const a of [-1,1]){
       box(0,5.68,a*3.8,11.64,.27,.24,black,11)
       box(0,5.52,a*3.8,11.56,.04,.12,brass,metal)
       box(a*5.7,5.68,0,.24,.27,7.84,black,11)
       box(a*5.7,5.52,0,.12,.04,7.76,brass,metal)
       for(const b of [-1,1])box(a*5.7,5.62,b*3.8,.36,.32,.36,brass,metal)
     }
   }
   if(name==='Valet Garage'){
     // Industrial-luxury garage steel ceiling grid, HVAC ducting & warm linear LED bay lights (no casino chandelier!).
     for(const zOff of [-3.4,0,3.4]){
       box(0,5.68,zOff,12.4,.28,.26,0x2a313a,11)
       box(0,5.52,zOff,12.3,.04,.12,steel,metal)
     }
     for(const xOff of [-4.8,0,4.8]){
       box(xOff,5.68,0,.26,.28,9.2,0x2a313a,11)
     }
     // Overhead galvanized HVAC exhaust duct along the north-center drive lane.
     box(0,5.32,-2.2,11.6,.44,.64,steel,11)
     for(let j=-2;j<=2;j++)box(j*2.4,5.32,-2.2,.09,.50,.72,0x262d36,metal)
     // Twin rows of luxury linear garage LED light bays.
     for(const u of [-3.6,3.6])for(const v of [-1.8,2.2]){
       box(u,5.34,v,3.4,.18,.68,0x1e242c,11)
       box(u,5.23,v,3.1,.05,.46,0xfff0d4,lamp)
       box(u,5.29,v,3.46,.04,.74,brass,metal)
       halo(u,5.12,v,3.8,1.9,'#ffe1ad')
     }
   }else if(name==='Sports Book'){
     // Bespoke 4-sided suspended Art-Deco Sportsbook Odds Ring & Jumbotron canopy.
     for(const a of [-1,1]){
       box(0,5.68,a*5.2,10.8,.27,.24,black,11)
       box(0,5.52,a*5.2,10.7,.04,.12,gold,metal)
       box(a*5.3,5.68,0,.24,.27,10.6,black,11)
       box(a*5.3,5.52,0,.12,.04,10.5,gold,metal)
     }
     for(const a of [-1,1])for(const b of [-1,1])tube(a*1.95,5.22,b*1.95,.055,1.25,brass,metal,8)
     box(0,4.28,0,4.36,.96,4.36,black,11)
     for(const hy of [3.78,4.78])box(0,hy,0,4.48,.09,4.48,gold,metal)
     box(0,3.72,0,3.4,.06,3.4,cream,lamp)
     halo(0,3.62,0,6.2,3.4,'#ffcb72')
     const faces:[number,string][]=[[0,'LIVE ODDS  •  TETRA'],[Math.PI/2,'DERBY  7:3  •  CUP 2:1'],[Math.PI,'SPORTS BOOK  •  777'],[-Math.PI/2,'PARLAY  •  POST TIME']]
     for(const [rot,label] of faces){
       frame(x,y,z,rot)
       text(label,0,4.28,2.21,3.96,.68,mint,0x122624)
       box(0,3.84,2.22,4.1,.05,.04,0x42e8a8,20)
     }
     frame(x,y,z)
   }else if(name==='High Roller'){
     // Ornate VIP coffered dome ring & gilded crystal chandelier centered over the roulette pit.
     for(const a of [-1,1]){
       box(0,5.68,a*4.8,10.8,.27,.24,black,11)
       box(0,5.52,a*4.8,10.7,.05,.14,gold,metal)
       box(a*5.3,5.68,0,.24,.27,9.8,black,11)
       box(a*5.3,5.52,0,.14,.05,9.7,gold,metal)
       for(const b of [-1,1])box(a*5.3,5.62,b*4.8,.42,.34,.42,gold,metal)
     }
     for(const r of [2.4,2.85])ring(0,5.78,-1.4,r,.07,gold,metal,40)
     chandelier(k,0,5.8,-1.4,1.85)
   }else if(name==='Loading Bay'){
     // Overhead industrial steel bridge crane I-beam, trolley hoist & warm high-bay fixtures.
     for(const a of [-1,1]){
       box(a*6.8,5.62,0,.32,.36,13.6,0x27313c,11)
       box(a*6.8,5.42,0,.18,.08,13.6,0xdc9a2e,metal)
     }
     // Yellow traveling crane bridge spanning east-west across the bay.
     box(0,5.26,-1.2,13.8,.46,.42,0xdc9a2e,metal)
     for(const f of [-1,1])box(0,5.26,-1.2+f*.22,13.6,.09,.06,black,11)
     // Chain hoist trolley carriage suspended on the girder (bottom stays above y = 4.45).
     box(-2.4,4.88,-1.2,1.18,.44,.86,0x262d36,11)
     tube(-2.4,4.58,-1.2,.18,.26,brass,metal,10)
     for(const u of [-4.2,3.4])for(const v of [-3.4,3.4]){
       tube(u,5.52,v,.05,.62,steel,metal,8)
       tube(u,5.16,v,.52,.22,0x252f3a,11,12,.22)
       tube(u,5.02,v,.36,.08,0xffdca0,lamp,12)
       halo(u,4.85,v,4.6,2.4,'#ffc57a')
     }
   }else if(name==='Armored Dock'){
     // Heavy armored security ceiling trusses, armored light cages & reactive security beacons.
     for(const zOff of [-4.2,0,4.2]){
       box(0,5.64,zOff,14.2,.32,.28,0x222c36,11)
       box(0,5.46,zOff,14.0,.05,.12,steel,metal)
     }
     for(const u of [-4.2,4.2]){
       box(u,5.32,0,1.12,.28,6.4,0x1d252e,11)
       for(const j of [-.3,0,.3])box(u+j,5.14,0,.09,.06,5.8,0xb8ebff,lamp)
       box(u,5.18,3.3,.28,.22,.28,mint,20)
       box(u,5.18,-3.3,.28,.22,.28,mint,20)
       halo(u,5.02,0,4.6,2.2,'#8ad4ff')
     }
   }else if(name==='Substation'){
     // High-voltage overhead busbar gantry & power-reactive lighting strips.
     for(const a of [-1,1]){
       box(a*5.8,5.62,0,.32,.34,11.6,0x242e38,11)
       box(0,5.62,a*4.6,12.2,.32,.34,0x242e38,11)
     }
     // Twin heavy copper/steel overhead feeder busbars bridging East & West generators.
     for(const bz of [-2.4,0,2.4]){
       box(0,5.16,bz,13.6,.12,.14,0xb86838,metal)
       for(const bx of [-4.2,-1.4,1.4,4.2])tube(bx,5.38,bz,.09,.36,ivory,11,8)
     }
     for(const u of [-2.8,2.8]){
       box(u,5.32,0,.96,.24,5.4,black,11)
       for(const j of [-.24,0,.24])box(u+j,5.16,0,.09,.06,4.8,mint,20)
       halo(u,5.05,0,4.2,2.0,'#52e6ff')
     }
   }else if(y!==B)chandelier(k,0,5.8,0,1.55)
   else for(const u of [-3,3]){
     box(u,5.3,0,1,.28,5,black,11)
     for(const j of [-.26,0,.26])box(u+j,5.12,0,.09,.06,4.5,mint,lamp)
     halo(u,5.05,0,4,1.8,'#6fd8ff')
   }
 }
 for(const side of [-1,1]){
   frame(side*20,U,-6.68)
   chandelier(k,0,5.81,0,1.14)
   for(const u of [-3.6,3.6]){
     chandelier(k,u,5.81,-6.19,.684)
     chandelier(k,u,5.81,4.02,.691)
   }
   for(const [x,z] of [[15.21,1.872],[25.85,-13.666],[8.172,-8.477],[25.47,.765]]){
     frame(side*x,U,z);planter(k,0,0,0,1.142)
   }
   frame(3.936*side,0,-6.446);planter(k,0,0,0)
 }
 grandStair(k);stairs(k);indoorShell(k)
}
// Cheap single-mesh indoor backing so distance-culled interior rooms stay
// fog-colored rather than leaking sky, without enclosing the outdoor terraces.
function indoorShell(k:Kit){
 const {frame,quad,box}=k
 for(const w of walls){
   if(w.rail)continue
   const {x,z,X,Z,deck}=w,dx=X-x,dz=Z-z,len=Math.hypot(dx,dz)
   if(len<.02)continue
   const col=deck===B?0x222c38:0x32141a
   frame((x+X)/2,deck,(z+Z)/2,Math.atan2(dz,-dx),false,'shell')
   quad([-len/2-.06,5.94,0],[len/2+.06,5.94,0],[len/2+.06,-.06,0],[-len/2-.06,-.06,0],col,11)
 }
 for(const q of windows){
   const n=q.normal!
   frame(q.x,q.deck!,q.z,Math.atan2(n.x,n.z),false,'shell')
   const col=q.deck===B?0x1a222b:0x1b1218
   // Inset transom above the breach window opening (y = 2.72..5.94) so culled window cells never leak sky.
   quad([-1.36,5.94,0],[1.36,5.94,0],[1.36,2.72,0],[-1.36,2.72,0],col,11)
   quad([-1.62,2.86,-6.2],[1.62,2.86,-6.2],[1.62,-.06,-6.2],[-1.62,-.06,-6.2],col,11)
   for(const a of [-1,1])quad([a*1.62,2.86,-6.2],[a*1.62,2.86,-.15],[a*1.62,-.06,-.15],[a*1.62,-.06,-6.2],col,11)
   quad([-1.62,2.86,-6.2],[1.62,2.86,-6.2],[1.62,2.86,-.15],[-1.62,2.86,-.15],col,11)
   quad([-1.62,-.06,-6.2],[1.62,-.06,-6.2],[1.62,-.06,-.15],[-1.62,-.06,-.15],col,11)
 }
 // Inset permanent transoms above every doorway gate (y = height..5.94, strictly above the playable opening).
 for(const q of gates){
   const n=q.normal!,hw=q.span!/2+.10,h=q.name==='Black Vault'?3.84:3.21
   const col=q.deck===B?0x222c38:0x32141a
   frame(q.x,q.deck!,q.z,Math.atan2(n.x,n.z),false,'shell')
   quad([-hw,5.94,0],[hw,5.94,0],[hw,h,0],[-hw,h,0],col,11)
 }
 // Atrium high canopy roof, upper south atrium walls, lift shaft cap and deep ground basin.
 frame(0,0,0,0,false,'shell')
 quad([-26.2,12.08,-18.2],[26.2,12.08,-18.2],[26.2,12.08,19.3],[-26.2,12.08,19.3],0x2a1418,11)
 quad([-50,-6.22,-42],[50,-6.22,-42],[50,-6.22,42],[-50,-6.22,42],0x161c24,11)
 quad([-2.5,12.05,-40.2],[2.5,12.05,-40.2],[2.5,-6.2,-40.2],[-2.5,-6.2,-40.2],0x181c24,11)
 for(const a of [-1,1]){
   quad([a*2.5,12.05,-40.2],[a*2.5,12.05,-36],[a*2.5,-6.2,-36],[a*2.5,-6.2,-40.2],0x181c24,11)
 }
 for(const a of [-1,1]){
   frame(10.25*a,0,15.4,-a*(Math.PI-Math.atan2(7.2,8.5)),false,'shell')
   const width=Math.hypot(8.5,7.2)+.3
   quad([-width/2,12.05,0],[width/2,12.05,0],[width/2,5.8,0],[-width/2,5.8,0],0x2e1218,11)
 }
 frame(0,0,19,Math.PI,false,'shell')
 quad([-6.3,12.05,0],[6.3,12.05,0],[6.3,5.8,0],[-6.3,5.8,0],0x2e1218,11)
 // Outer backing around both service stair shafts C and D.
 for(const a of [-1,1]){
   frame(a*30,0,21,0,false,'shell')
   quad([-2.06,-.16,-9.08],[2.06,-.16,-9.08],[2.06,-.16,-7.28],[-2.06,-.16,-7.28],0x1c232c,11)
   quad([-2.06,-.16,-7.3],[2.06,-.16,-7.3],[2.06,5.86,.06],[-2.06,5.86,.06],0x1c232c,11)
   for(const u of [-2.05,2.05]){
     quad([u,-6.2,-9.08],[u,-6.2,-7.28],[u,-.14,-7.28],[u,-.14,-9.08],0x1c232c,11)
     quad([u,-6.2,-7.3],[u,-.2,.06],[u,5.86,.06],[u,-.14,-7.3],0x1c232c,11)
   }
 }
}
function balustrade(k:Kit,w:number){
 const {box}=k
 for(const y of [.09,.96])box(0,y,0,w+.02,.08,.14,gold,metal)
 box(0,.84,0,w+.02,.04,.09,brass,metal)
 const n=Math.max(1,Math.ceil(w/.92)),step=w/n
 for(let i=0;i<=n;i++){
   const x=i*step-w/2
   box(x,.53,0,.072,.92,.072,gold,metal)
   if(i<n){
     const mid=x+step/2,diag=Math.hypot(step-.08,.76),ang=Math.atan2(.76,step-.08)
     box(mid,.48,0,diag,.038,.038,gold,metal,0,ang)
     box(mid,.48,0,diag,.038,.038,gold,metal,0,-ang)
   }
 }
}
function stairs(k:Kit){
 const {box,frame,quad,text}=k
 for(const a of [-1,1]){
   curvedStairs(k,a)
   const id=a<0?'C':'D'
   const upName=a<0?'VALET GARAGE':'NIGHT MARKET'
   const downName=a<0?'LOADING BAY':'ARMORED DOCK'
   frame(a*30,0,21)
   for(let j=0;j<30;j++){
     box(0,-.2*j-.21,-.3*j-.15,4,.41,.31,steel,10)
     box(0,-.2*j,-.3*j-.275,4,.028,.054,j%3?brass:cream,j%3?metal:lamp)
   }
   // Continuous stairwell side liners matching the flat-then-sloped ceiling profile (zero 0.15m sky gap).
   for(const u of [-1.99,1.99]){
     quad([u,-6.3,-9.06],[u,-6.3,-7.28],[u,-.15,-7.28],[u,-.15,-9.06],0x364758,11)
     quad([u,-6.3,-7.3],[u,-.3,.06],[u,5.86,.06],[u,-.15,-7.3],0x364758,11)
     // Inset sloped handrails and illuminated strip stopping cleanly inside both portal jambs.
     for(const h of [.13,.97,3.32]){
       const z0=-8.75,z1=-.25,yA=h+6*z0/9,yB=h+6*z1/9
       quad([u*.95,yA,z0],[u*.95,yB,z1],[u*.95,yB+.09,z1],[u*.95,yA+.09,z0],h>3?mint:gold,h>3?lamp:metal)
     }
   }
   // Solid flat soffit over the lower stair mouth (y = -0.17..-0.05) seals the 0.15m B1 ceiling gap
   // and hides the overlapping Deck 0 Aquarium/Sports Book corner cleanly above the ceiling.
   box(0,-.11,-8.18,4.12,.12,1.84,0x242c36,11)
   // Vertical fascia lip at the flat-to-slope transition and sloped soffit up to Deck 0 ceiling (y = 5.85).
   box(0,-.12,-9.02,4.12,.14,.14,steel,metal)
   quad([-2.04,-.16,-7.3],[2.04,-.16,-7.3],[2.04,5.86,.05],[-2.04,5.86,.05],0x242c36,11)
   // Top architectural portal jambs and opaque header cabinet at z = 21 (Deck 0).
   for(const u of [-2.06,2.06]){
     box(u,2.92,.02,.26,5.88,.48,0x242c36,11)
     for(const h of [.16,1.14,4.2,5.62])box(u,h,.02,.32,.11,.54,brass,metal)
   }
   box(0,4.98,.02,4.34,1.76,.38,0x1d232b,11)
   for(const h of [4.08,5.84])box(0,h,.02,4.4,.09,.44,brass,metal)
   // South-facing top sign (seen approaching stair C/D from Valet Garage / Night Market to go DOWN).
   text(id+'  ▼  '+downName,0,4.82,.23,3.62,.70,mint,0x142636)
   // North-facing top sign (seen climbing UP stairs C/D toward Deck 0).
   frame(a*30,0,21,Math.PI)
   text(id+'  ▲  '+upName,0,4.72,.21,3.62,.68,cream,0x2b121c)

   // Bottom suspended opaque double-sided directional sign at z = 12 (Deck B).
   // Separate front (North) and back (South) faces separated by a solid dark housing: zero mirrored text.
   frame(a*30,B,12,Math.PI)
   box(0,3.96,.18,3.26,.78,.26,0x1b222a,11)
   for(const h of [3.56,4.36])box(0,h,.18,3.34,.07,.31,steel,metal)
   for(const sx of [-1.38,1.38])box(sx,5.10,.18,.08,1.56,.09,steel,metal)
   // North face (seen in B1 approaching stair C/D to go UP).
   text(id+'  ▲  '+upName,0,3.96,.325,3.08,.62,cream,0x2b121c)
   // South face (seen descending stair C/D from Deck 0 toward B1).
   frame(a*30,B,12,0)
   text(id+'  ▼  '+downName,0,3.96,-.035,3.08,.62,mint,0x142636)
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
 box(0,.013,-5,6.18,.025,3.06,wine,cloth)
 for(const a of [-1,1])for(const x of [1.68,1.88]){
   box(x*a,.032,21.25,.056,.012,29.3,gold,metal)
   box(a*(x+1.094),.032,-5,.056,.012,3.06,gold,metal)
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
   box(a*4.96,2.93,0,4.6,5.85,.37,black,11)
   poster(a<0?0:1,a*4.96,3.04,.24,4.23)
   for(const x of [3.52,6.4]){
     box(a*x,2.97,.23,.07,4.38,.07,gold,metal)
     box(a*x,2.97,.24,.265,.265,.12,gold,metal,0,.785)
   }
   for(const h of [.46,5.36])box(a*4.96,h,.216,4.55,.09,.11,gold,metal)
   halo(a*4.96,5.23,.45,3.9,1.45)
   if(a===1)k.stamp(Ink.Warning,5.3,.67,.284,.82,.83,-.24)
   for(let j=0;j<12;j++)box(a*(2.95+j*.35),5.5,.19,.24,.12+(j%4)*.14,.27,brass,metal)
 }
 box(0,4.27,.02,6.02,1.8,.84,black,11)
 k.art(8,0,4.29,.579,5.59,1.253)
 text('TETRA LINE',0,5.42,.53,3.38,.64,cream)
 for(const a of [-1,1])k.art(9,a*2.12,5.42,.53,.87,.58)
 for(const y of [3.5,5.05])for(let j=-14;j<=14;j++){
   box(j*.2,y,.486,.092,.092,.09,cream,lamp)
   if(!(j%5))halo(j*.2,y,.58,1,1)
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
 goldenSun(k)
 frame(0,0,3)
 chandelier(k,0,11.81,0,3.6)

 for(const a of [-1,1]){
   bunnies(k,a*2.68,0,23.35,0)
   bunnies(k,a*11.27,0,-4.64,-a*.76)
   bunnies(k,a*13.89,0,7.561,-a*1.91)
   bunnies(k,a*3.1,B,-10.2,Math.PI)
   frame(0,0,-33.54)
   box(5.44*a,3.15,0,3.68,4.32,.22,black,11)
   poster(a<0?4:5,5.44*a,3.15,.17,3.7)
   text('Mustang',5.44*a,.93,.263,2.43,.41)
 }
 bunnies(k,4.2,B,6.8,-2.4)
}
