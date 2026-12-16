import {B,U} from '../../simulation/coin'
import {type Kit,black,brass,cloth,cream,gold,ivory,lamp,metal,mint,red,steel,tau,wine} from './kit'
import {Ink} from './ink'
import {cylX,discZ,miniBunny} from './venues'

const iron=0x263039,slate=0x303a46,mahogany=0x481c1e,velvet=0x681426,signal=0xeca537,rust=0x944024

// Horizontal cylinder along Z (for overhead coolant manifolds & pipes).
function cylZ(k:Kit,x:number,y:number,z:number,r:number,len:number,col:number,kind=metal,n=10){
 const {quad}=k,hl=len/2
 for(let j=0;j<n;j++){
  const a0=tau*j/n,a1=tau*(j+1)/n
  const c0=Math.cos(a0)*r,s0=Math.sin(a0)*r,c1=Math.cos(a1)*r,s1=Math.sin(a1)*r
  quad([x+c0,y+s0,z-hl],[x+c0,y+s0,z+hl],[x+c1,y+s1,z+hl],[x+c1,y+s1,z-hl],col,kind)
  for(const s of [-1,1])quad([x,y,z+s*hl],[x+c0,y+s0,z+s*hl],[x+c1,y+s1,z+s*hl],[x,y,z+s*hl],col,kind)
 }
}

// Illuminated industrial circular dial gauge facing +Z.
function dialGauge(k:Kit,x:number,y:number,z:number,r=.15){
 const {box}=k
 discZ(k,x,y,z,r,brass,metal,12)
 discZ(k,x,y,z+.008,r*.80,0x14222c,11,12)
 box(x,y+r*.30,z+.014,r*.88,r*.18,.012,mint,20)
 box(x+r*.14,y+r*.04,z+.020,r*.55,r*.08,.012,red,lamp,0,.45)
}

// Red/brass industrial shutoff handwheel facing +Z.
function valveWheel(k:Kit,x:number,y:number,z:number,r=.16,col=0xb82428){
 const {box}=k
 discZ(k,x,y,z,r,col,metal,10)
 discZ(k,x,y,z+.006,r*.70,iron,11,10)
 for(const ang of [0,Math.PI/3,2*Math.PI/3])box(x,y,z+.014,r*1.85,.032,.028,col,metal,0,ang)
 discZ(k,x,y,z+.026,.042,brass,metal,8)
}

// Brass stanchion post & draped velvet barrier rope (zero gameplay obstruction when tucked along rims).
function stanchionPair(k:Kit,x0:number,z0:number,x1:number,z1:number){
 const {tube,oval,box}=k
 for(const [px,pz] of [[x0,z0],[x1,z1]]){
  tube(px,.04,pz,.16,.07,gold,metal,10,.12)
  tube(px,.48,pz,.028,.86,gold,metal,8)
  oval(px,.94,pz,.055,.055,.055,gold,metal,7,4)
 }
 // Sagging red velvet cord between the two posts.
 const segs=6
 for(let i=0;i<segs;i++){
  const t0=i/segs,t1=(i+1)/segs,tm=(t0+t1)/2
  const ax=x0+(x1-x0)*t0,az=z0+(z1-z0)*t0,ay=.86-.22*4*t0*(1-t0)
  const bx=x0+(x1-x0)*t1,bz=z0+(z1-z0)*t1,by=.86-.22*4*t1*(1-t1)
  const dx=bx-ax,dy=by-ay,dz=bz-az,len=Math.hypot(dx,dy,dz)
  box((ax+bx)/2,(ay+by)/2,(az+bz)/2,len+.015,.046,.046,wine,cloth,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)))
 }
}

// ============================================================================
// DECK U (02 SKY CLUB) — Moon Stage, Suite 777, Crystal Bar & Prize Pavilion.
// ============================================================================
function moonStageExtras(k:Kit){
 const {frame,box,tube,oval,stamp,halo,rand}=k
 // 1) Warm brass stage footlights arrayed along the FRONT circular rim of Moon Stage (clear of north lift).
 frame(0,U,-31)
 for(let i=0;i<11;i++){
  const a=.28+i*(Math.PI-.56)/10
  const fx=Math.cos(a)*5.70,fz=Math.sin(a)*5.70
  const rot=Math.atan2(fx,fz)
  box(fx,.17,fz,.24,.09,.15,brass,metal,rot)
  box(fx,.18,fz-.04,.16,.045,.04,cream,lamp,rot)
  if(i%3===1)halo(fx,.28,fz,1.3,.9,'#ffc978')
 }
 // 2) Art-Deco gilded crescent sunburst crest crowning the MOON STAGE header + ceiling stage spotlights.
 for(let r=-3;r<=3;r++){
  const ang=r*.24
  box(Math.sin(ang)*.95,5.16+Math.cos(ang)*.18,.04,.07,.48,.07,gold,metal,0,-ang)
 }
 oval(0,5.24,.10,.34,.22,.10,0xffd088,lamp,10,5)
 for(const s of [-1,1]){
  tube(s*4.4,5.42,4.4,.15,.34,black,11,8)
  tube(s*4.4,5.24,4.4,.12,.06,gold,metal,8)
  box(s*4.4,5.21,4.4,.16,.03,.16,cream,lamp)
  halo(s*4.4,5.05,4.4,2.6,1.8,'#ffbe72')
  // Velvet stanchions framing the outer organ-pipe wings (far clear of breaches & gates).
  stanchionPair(k,s*7.4,-2.6,s*9.4,-3.8)
 }
 // 3) Subtle encore storytelling: scattered golden chips & admission tickets on the stage edge.
 for(let j=0;j<10;j++){
  const a=.4+j*.24,r=3.4+rand()*1.8
  if(j%2)tube(Math.cos(a)*r,.145,Math.sin(a)*r,.06,.022,j%4?gold:wine,metal,7)
  else stamp(j%4?Ink.Admit:Ink.Ace,Math.cos(a)*r,.140+j*.0005,Math.sin(a)*r,.22,.14,rand()*tau,true)
 }
}

function suiteAndCrystalRooms(k:Kit){
 const {frame,box,tube,oval,stamp,halo,rand}=k
 for(const side of [-1,1]){
  const suite=side>0
  // 1) Woven luxury Art-Deco floor carpet centered under the main lounge (walkable, y = 0.018).
  frame(side*37,U,-25.8)
  box(0,.018,0,11.2,.014,10.6,suite?0x661626:0x1b2742,cloth)
  for(const s of [-1,1]){
   box(0,.023,s*5.25,11.28,.010,.06,gold,metal)
   box(s*5.56,.023,0,.06,.010,10.68,gold,metal)
   box(0,.023,s*4.82,10.32,.010,.035,brass,metal)
   box(s*5.12,.023,0,.035,.010,9.72,brass,metal)
  }
  for(const a of [-1,1])for(const b of [-1,1])box(a*4.65,.024,b*4.35,.46,.010,.46,gold,metal,Math.PI/4)
  // Subtle scattered cards & tickets on the lounge carpet.
  for(let j=0;j<6;j++){
   stamp(j%2?Ink.Admit:Ink.Queen,(rand()-.5)*7.5,.028+j*.0006,(rand()-.5)*6.5,j%2?.22:.13,j%2?.14:.18,rand()*tau,true)
  }

  // 2) Outer wall feature flush against x = ±47, z = -26 (depth <= 0.56m, clear of portraits above y=1.5!).
  frame(side*46.78,U,-26,-side*Math.PI/2)
  if(suite){
   // SUITE 777: Low-backed tufted burgundy velvet VIP banquette sitting cleanly below the portrait + brass torchere lamps.
   box(0,.26,.30,3.6,.48,.56,mahogany,6)
   box(0,.52,.32,3.52,.13,.52,velvet,cloth)
   box(0,.92,.14,3.56,.72,.18,0x74182a,cloth)
   for(let j=-3;j<=3;j++)box(j*.48,.92,.24,.04,.64,.04,gold,metal)
   for(const s of [-1,1]){
    box(s*1.78,.62,.30,.16,.58,.56,mahogany,6)
    box(s*1.78,.93,.30,.18,.045,.58,gold,metal)
    // Flanking tall brass Art-Deco torchere floor lamps aligned cleanly outside the bay.
    const lx=s*2.32
    tube(lx,.06,.30,.18,.08,gold,metal,10)
    tube(lx,1.05,.30,.032,1.94,brass,metal,8)
    tube(lx,2.08,.30,.10,.26,cream,lamp,10,.22)
    halo(lx,2.14,.42,2.2,2.0,'#ffbe6c')
   }
  }else{
   // CRYSTAL BAR: Illuminated arched mirror & crystal decanter display cabinet centered cleanly in bay (w = 3.5m).
   box(0,.46,.26,3.5,.92,.48,0x1e202c,11)
   box(0,.94,.26,3.62,.07,.54,gold,metal)
   box(0,2.52,.14,3.44,3.04,.10,0xd2e2ec,23)
   for(const s of [-1.72,0,1.72])box(s,2.52,.18,.11,3.08,.18,gold,metal)
   box(0,4.06,.18,3.60,.12,.24,gold,metal)
   for(const sy of [1.62,2.42,3.22]){
    box(0,sy,.24,3.34,.05,.32,0xc4dae8,23)
    box(0,sy-.03,.24,3.28,.025,.24,0x94e8ff,20)
    for(let b=-3;b<=3;b++){
     if(b===0)continue
     const bx=b*.44
     tube(bx,sy+.14,.25,.07,.24,b%2?0x68d4e8:0xe89c54,23,7,.04)
     oval(bx,sy+.29,.25,.04,.04,.04,gold,metal,5,3)
    }
   }
   stamp(Ink.Split,-.88,2.2,.21,1.15,1.05,.18)
   halo(0,2.55,.52,3.8,2.4,'#8ee4ff')
  }
 }
}

function prizePavilionRoom(k:Kit){
 const {frame,box,tube,oval,ring,stamp,halo}=k
 // 1) Grand royal crimson-and-gold carpet runner + central sunburst medallion (y = 0.012, flush walkable).
 frame(0,U,30)
 box(0,.012,-1.6,3.4,.014,13.6,0x701526,cloth)
 for(const s of [-1,1])box(s*1.74,.016,-1.6,.06,.010,13.6,gold,metal)
 box(0,.012,2.0,21.4,.014,2.8,0x701526,cloth)
 for(const s of [-1,1])box(0,.016,2.0+s*1.44,21.4,.010,.06,gold,metal)
 tube(0,.016,0,3.15,.014,0x581222,cloth,32)
 for(const r of [1.85,2.92,3.14])ring(0,.024,0,r,.06,gold,metal,32)
 for(let i=0;i<12;i++)box(0,.022,0,.06,.010,5.6,brass,metal,i*tau/12)

 // 2) Brass & red velvet stanchions flanking the grand approach to Pack-a-Punch (6.5m clear runway!).
 for(const s of [-1,1]){
  stanchionPair(k,s*3.25,-6.8,s*3.25,-4.4)
 }

 // 3) 4 Illuminated Prize Showcase Pedestals tucked cleanly into the 4 diagonal corners.
 const cases:[number,number,number,number][]=[
  [-9.05,22.95,Math.PI/4,0],[9.05,22.95,-Math.PI/4,1],
  [-9.05,37.05,3*Math.PI/4,2],[9.05,37.05,-3*Math.PI/4,3],
 ]
 for(const [cx,cz,rot,kind] of cases){
  frame(cx,U,cz,rot)
  // Mahogany & gold plinth + velvet cushion + 4 slender brass corner posts + canopy lamp.
  box(0,.52,0,1.24,1.04,.86,mahogany,6)
  for(const y of [.08,1.02,2.38])box(0,y,0,1.32,.08,.94,gold,metal)
  box(0,1.08,0,1.06,.06,.70,velvet,cloth)
  for(const a of [-1,1])for(const b of [-1,1])box(a*.58,1.70,b*.39,.05,1.28,.05,gold,metal)
  box(0,2.31,0,.96,.04,.58,cream,lamp)
  halo(0,1.75,.18,2.1,2.0,'#ffca74')
  if(kind===0){
   // Giant Golden 777 Championship Trophy Cup.
   tube(0,1.18,0,.20,.14,black,11,10)
   tube(0,1.42,0,.07,.32,gold,metal,10,.09)
   tube(0,1.76,0,.15,.40,gold,metal,12,.26)
   for(const s of [-1,1])oval(s*.27,1.76,0,.08,.16,.04,gold,metal,6,4)
  }else if(kind===1){
   // Collector Twin-Rabbit Blanc & Noir Plush Pair!
   miniBunny(k,-.24,1.12,0,true,1.35,.22)
   miniBunny(k,.24,1.12,0,false,1.35,-.22)
  }else if(kind===2){
   // Golden Crown & Bullion Bar Stack on Velvet Cushion.
   for(let b=-1;b<=1;b++)box(b*.26,1.18,0,.20,.12,.38,gold,metal,b*.08)
   tube(0,1.36,0,.22,.16,gold,metal,10,.26)
   for(let j=0;j<6;j++){
    const a=tau*j/6
    oval(Math.cos(a)*.22,1.47,Math.sin(a)*.22,.04,.06,.04,j%2?0xec3248:cream,lamp,5,3)
   }
  }else{
   // Crystal Champagne Tower & Jackpot Medallion (with subtle outbreak glass crack).
   for(let g=-1;g<=1;g++)tube(g*.18,1.26,0,.07,.24,0xd6eef6,23,7,.03)
   tube(0,1.52,0,.08,.24,0xd6eef6,23,7,.03)
   discZ(k,0,1.82,0,.22,gold,metal,12)
   stamp(Ink.Split,.24,1.92,.44,.64,.64,.14)
  }
 }

 // 4) South-West wall waiting bench tucked cleanly beneath the existing portrait (clear of pilaster & breach!).
 frame(-2.4,U,39.24,Math.PI)
 box(0,.34,.30,2.8,.44,.54,mahogany,6)
 box(0,.58,.30,2.72,.12,.50,0x78182a,cloth)
 for(const s of [-1.2,0,1.2])box(s,.12,.30,.12,.22,.44,gold,metal)
 for(const s of [-1.62,1.62]){
  tube(s,.06,.30,.15,.07,gold,metal,8)
  tube(s,.95,.30,.028,1.72,brass,metal,6)
  tube(s,1.86,.30,.09,.22,cream,lamp,8,.18)
 }
}

export function skyClubSuites(k:Kit){
 moonStageExtras(k)
 suiteAndCrystalRooms(k)
 prizePavilionRoom(k)
}

// ============================================================================
// DECK B (B1 VAULT WORKS) — Coolant Tanks, Token Mill (Press), Bullion Hall & Sorting.
// ============================================================================
export function coolantTankExtras(k:Kit){
 const {box,tube,ring}=k
 // Frosted base ring + bolted side cryo manifold with gauge & red shutoff handwheel (inside r <= 1.98).
 ring(0,.032,0,1.98,.16,0x7ad6e8,11,24)
 box(0,1.42,1.82,.82,.92,.24,iron,11)
 box(0,1.42,1.95,.70,.78,.04,slate,metal)
 dialGauge(k,-.16,1.56,1.98,.14)
 valveWheel(k,.19,1.28,1.98,.15)
 // Vertical steel structural stiffener ribs on the N/S/E/W quadrants.
 for(const a of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  const u=Math.cos(a)*1.84,v=Math.sin(a)*1.84
  tube(u,1.88,v,.06,3.34,iron,metal,6)
 }
}

export function pressExtras(k:Kit){
 const {box,tube,halo}=k
 // Overhead press exhaust collar + glowing amber/mint status beacon atop the crown (inside 3.8x3.8).
 tube(0,4.68,0,.44,2.14,iron,11,10)
 tube(0,3.72,0,.54,.16,steel,metal,10)
 tube(0,3.74,1.62,.11,.22,signal,lamp,8)
 halo(0,3.82,1.62,1.5,1.2,'#ffba4a')
 // Bolted front control box with gauge + brass minting coin catch hopper brimming with gold stacks!
 box(1.22,1.20,1.88,.54,.58,.18,iron,11)
 dialGauge(k,1.22,1.32,1.98,.12)
 box(1.22,1.06,1.98,.32,.08,.04,mint,20)
 box(-.55,.94,1.56,.96,.24,.58,iron,11)
 box(-.55,1.06,1.56,1.00,.04,.62,brass,metal)
 for(let c=0;c<6;c++){
  const h=.08+(c%3)*.06
  tube(-.84+c*.12,1.07+h/2,1.56+(c%2-.5)*.16,.055,h,gold,metal,7)
 }
}

export function bullionPalletExtras(k:Kit,w:number,d:number,sort:boolean){
 const {box,tube}=k
 // Heavy steel shipping straps & brass lifting eyes around the plinth (strictly inside w x d).
 for(const s of [-1,1]){
  box(s*(w/2-.04),.26,0,.06,.54,d+.04,steel,metal)
  box(s*(w/2-.18),.55,d/2-.16,.09,.09,.09,brass,metal)
 }
 box(0,.28,d/2+.02,.68,.24,.03,brass,metal)
 if(sort){
  // Tied canvas coin sacks & tally clipboard atop sorting pallet.
  for(const [sx,sz] of [[-.45,.72],[.42,-.65]] as const){
   tube(sx,.74,sz,.24,.34,ivory,cloth,8,.16)
   tube(sx,.90,sz,.11,.06,brass,metal,8)
  }
 }else{
  // One gleaming gold bullion bar resting slightly askew atop the stack.
  box(.18,1.62,.24,.52,.18,.26,0xffd258,metal,.42)
 }
}

function coolantRoomDetails(k:Kit){
 const {frame,box,tube,text,halo}=k
 // 1) Overhead cryo-coolant pipe network bridging all 4 N2 tanks (y = 5.08..5.28, high above head!).
 frame(0,B,0)
 for(const z of [-13,1]){
  cylX(k,-35,5.12,z,.24,10.2,steel,metal,10)
  for(const x of [-38,-35,-32])tube(x,5.12,z,.30,.12,brass,metal,10)
  box(-35,4.88,z,9.6,.04,.06,mint,20)
 }
 for(const x of [-40,-30]){
  cylZ(k,x,5.12,-6,.22,14.0,steel,metal,10)
  for(const z of [-9.5,-6,-2.5])tube(x,5.12,z,.28,.12,brass,metal,10)
  box(x,4.88,-6,.06,.04,13.4,mint,20)
 }
 // 2) Flush cryo floor trench grates & yellow/black hazard borders in open aisles (y = 0.014).
 frame(-35,B,-6)
 for(const [w,d] of [[1.45,15.6],[15.2,1.45]] as const){
  box(0,.012,0,w,.012,d,iron,11)
  box(0,.015,0,w-.26,.008,d-.26,0x34a8c4,20)
 }
 for(let j=-12;j<=12;j++){
  box(0,.019,j*.62,1.36,.010,.12,slate,metal)
  box(j*.60,.019,0,.12,.010,1.36,slate,metal)
 }
 // 3) North wall Cryo Manifold Gauge Boards centered cleanly inside wall bays (x = -36.75 & -33.25),
 //    strictly clear of the wall pilaster at x = -35.0!
 for(const [bx,label] of [[-36.75,'Cryo Manifold'],[-33.25,'N₂  Pressure']] as const){
  frame(bx,B,-19.72)
  box(0,2.35,.16,2.84,2.14,.18,iron,11)
  box(0,2.35,.26,2.62,1.92,.04,slate,metal)
  text(label,0,3.08,.29,2.42,.38,mint,0x10222c)
  for(const g of [-.68,.68]){
   dialGauge(k,g,2.42,.30,.22)
   valveWheel(k,g,1.72,.31,.18)
   tube(g,4.32,.16,.10,2.16,steel,metal,8)
  }
  halo(0,2.42,.52,2.8,2.2,'#48d4f0')
 }

 // 4) East wall Liquid-Nitrogen Cryo Cylinder Rack centered cleanly in bay z = -6.0 (clear of pilaster at -8.0!).
 frame(-24.44,B,-6.0,-Math.PI/2)
 box(0,1.15,.16,2.85,2.28,.14,iron,11)
 box(0,1.18,.44,2.80,.07,.06,signal,metal)
 for(let c=-2;c<=2;c++){
  tube(c*.52,.92,.28,.16,1.72,c%2?0x2e6486:0x3c7894,metal,10,.12)
  tube(c*.52,1.84,.28,.07,.18,brass,metal,8)
 }
 // Outbreak detail: one tipped frosted cryo canister & caution cone near NW wall corner.
 frame(-38.6,B,-19.0,.55)
 cylX(k,0,.17,0,.16,1.18,0x346e8e,metal,9)
 box(.82,.025,.24,.36,.05,.36,black,11)
 tube(.82,.28,.24,.13,.50,0xe85a20,11,8,.035)
}

function tokenMillRoomDetails(k:Kit){
 const {frame,box,tube,text,halo}=k
 // 1) Overhead steel crane gantry rails spanning above the 4 coin presses (y = 5.05..5.35).
 frame(0,B,0)
 for(const z of [-13,1]){
  box(35,5.16,z,14.8,.32,.26,iron,11)
  box(35,5.00,z,14.8,.06,.38,signal,metal)
 }
 // Overhead mobile hoist bridge across center aisle (x = 35, z = -13..1).
 box(35,4.88,-6,.42,.26,14.2,rust,11)
 box(35,4.74,-6,.48,.05,14.2,signal,metal)
 box(35,4.58,-6,.78,.32,.96,iron,11)
 tube(35,4.28,-6,.04,.38,brass,metal,6)

 // 2) Flush steel center work corridor & spilled gleaming gold coins beside presses.
 frame(35,B,-6)
 box(0,.012,0,2.35,.012,15.6,0x2a333c,11)
 for(const s of [-1,1])box(s*1.20,.015,0,.09,.010,15.6,signal,metal)
 for(const [cx,cz] of [[-2.4,-4.6],[2.3,-4.4],[-2.3,4.2],[2.4,4.5]] as const){
  for(let m=0;m<5;m++){
   const ang=m*1.25
   tube(cx+Math.cos(ang)*.32,.022+(m%2)*.012,cz+Math.sin(ang)*.32,.065,.022+(m%2)*.024,gold,metal,7)
  }
 }

 // 3) West wall Mint Quality-Control Workbench & Tool Board centered cleanly in bay z = -6.0
 //    (strictly clear of the wall pilaster/sconce at z = -8.0 and STAFF ONLY sign at z = -10.0!).
 frame(24.46,B,-6.0,Math.PI/2)
 box(0,.92,.28,3.1,.08,.56,steel,metal)
 for(const s of [-1.42,0,1.42])box(s,.46,.28,.12,.90,.50,iron,11)
 box(0,.34,.28,2.95,.06,.48,slate,11)
 // Wall pegboard & illuminated MINT PRESS sign above workbench.
 box(0,2.24,.10,3.05,1.52,.10,iron,11)
 text('Mint Press',0,2.74,.165,2.75,.38,signal,0x241a16)
 for(let t=-3;t<=3;t++)box(t*.38,2.08,.17,.08,.48,.04,t%2?steel:brass,metal)
 // Brass coin-weighing balance scale + stacked golden coin trays on bench top.
 tube(-.88,1.16,.28,.035,.40,brass,metal,6)
 box(-.88,1.34,.28,.48,.03,.04,gold,metal)
 for(const s of [-.22,.22])tube(-.88+s,1.14,.28,.10,.03,gold,metal,8)
 for(let tr=0;tr<3;tr++){
  box(.24+tr*.42,.99,.28,.34,.06,.34,iron,11)
  tube(.24+tr*.42,1.06,.28,.11,.09,gold,metal,8)
 }
 halo(0,2.15,.46,3.0,2.0,'#ffba56')

 // 4) North wall spare press dies & brass blank bin (x = 37.5, z = -19.55, facing +Z, depth 0.50m).
 frame(37.5,B,-19.55)
 box(0,.44,.26,2.8,.88,.50,iron,11)
 box(0,.90,.26,2.88,.06,.54,rust,11)
 for(let d=-1;d<=1;d++)tube(d*.74,1.06,.26,.28,.24,d===0?gold:steel,metal,12)
}

function bullionAndSortingDetails(k:Kit){
 const {frame,box,tube,text,halo}=k
 // 1) Bullion Hall East wall Heavy Steel Security Vault Racks nestled cleanly in both bays
 //    (z = -32.25 & -27.75, strictly clear of the center wall pilaster at z = -30.0!).
 for(const [rz,title] of [[-32.25,'Bullion Vault'],[-27.75,'Reserve Gold']] as const){
  frame(31.52,B,rz,-Math.PI/2)
  // Open-front recessed steel vault cabinet (thin back wall + side cheeks + header so gold bars shine inside!).
  box(0,1.76,.08,3.65,3.52,.12,0x1d242c,11)
  for(const s of [-1,1])box(s*1.78,1.76,.29,.12,3.52,.54,iron,11)
  box(0,3.26,.29,3.65,.56,.54,iron,11)
  box(0,.10,.29,3.65,.20,.54,iron,11)
  for(const y of [.22,1.12,2.02,2.92])box(0,y,.30,3.48,.07,.50,steel,metal)
  text(title,0,3.26,.575,3.25,.38,gold,0x1d1814)
  for(let bay=-1;bay<=1;bay++){
   const bx=bay*1.08
   box(bx,1.58,.54,.045,2.68,.045,brass,metal)
   for(let sh=0;sh<3;sh++){
    const sy=.34+sh*.90
    if((bay+sh)%2===0){
     for(let g=-1;g<=1;g++)box(bx+g*.26,sy,.34,.21,.14,.34,gold,metal)
     for(let g=-1;g<=1;g++)box(bx+g*.26,sy+.15,.34,.21,.14,.34,0xf5c852,metal)
    }else{
     box(bx,sy+.14,.34,.74,.32,.36,slate,metal)
     box(bx,sy+.14,.53,.24,.08,.04,gold,metal)
    }
   }
  }
  box(0,2.96,.57,3.42,.04,.04,red,20)
  halo(0,2.0,.72,3.4,2.4,'#ffba4e')
 }

 // 2) Bullion Hall Overhead Steel Cable Ladder & Ceiling CCTV Cameras (y = 5.18..5.52).
 frame(0,B,0)
 box(21,5.36,-29.6,17.2,.10,.56,iron,11)
 for(let r=0;r<12;r++)box(13+r*1.45,5.36,-29.6,.08,.12,.60,steel,metal)
 for(const cx of [14.5,26.5]){
  tube(cx,5.48,-28.5,.05,.62,iron,11,6)
  box(cx,5.12,-28.5,.22,.20,.44,0x232a32,11,cx<20?.35:-.45)
  box(cx,5.12,-28.26,.10,.10,.04,red,lamp,cx<20?.35:-.45)
 }

 // 3) Bullion Hall Floor Vault Bay Stripes & Spilled Gold Bars tucked east of pallet 3 (22.9, -33.0).
 frame(17,B,-32)
 for(const s of [-1,1]){
  box(0,.014,s*2.05,11.2,.010,.11,signal,metal)
  box(s*5.58,.014,0,.11,.010,4.2,signal,metal)
 }
 frame(22.95,B,-33.0,.35)
 box(0,.14,0,.58,.26,.38,slate,metal,.22,.35)
 for(let g=0;g<4;g++)box(.36+g*.16,.075,(g%2-.5)*.28,.38,.12,.18,gold,metal,.4*g)

 // 4) Sorting Hall subtle North-West inspection board & floor bay striping around sorting pallets (-17, -32).
 frame(-17,B,-32)
 for(const s of [-1,1]){
  box(0,.014,s*2.05,11.2,.010,.10,signal,metal)
  box(s*5.58,.014,0,.10,.010,4.2,signal,metal)
 }
}

export function vaultWorksDetails(k:Kit){
 coolantRoomDetails(k)
 tokenMillRoomDetails(k)
 bullionAndSortingDetails(k)
}
