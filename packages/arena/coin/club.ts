import {U,fittings,type Fixture} from '../../simulation/coin'
import {type Kit,type XYZ,black,cream,gold,brass,wine,steel,ivory,cloth,lamp,metal,tau} from './kit'
import {Ink} from './ink'
import {terraces} from './terrace'
import {skyClubSuites} from './suites'

// Segmented Art-Deco arched mirror glass (view-responsive kind 23) with
// curved gold arch molding, diamond keystone crest and sunburst spandrels.
function archedMirror(k:Kit,u:number,baseY:number,archY:number,rx:number,ry:number,gz:number,vanity:boolean,crack:boolean,b:number){
 const {box,quad,oval,tube,stamp}=k
 const h=archY-baseY
 // Lower rectangular mirror pane + upper curved arch fan (kind 23 reflective glass).
 quad([u-rx,archY,gz],[u+rx,archY,gz],[u+rx,baseY,gz],[u-rx,baseY,gz],0xd6e2e8,23)
 const segs=12
 for(let j=0;j<segs;j++){
   const a0=Math.PI*j/segs,a1=Math.PI*(j+1)/segs
   const p0:XYZ=[u+Math.cos(a0)*rx,archY+Math.sin(a0)*ry,gz]
   const p1:XYZ=[u+Math.cos(a1)*rx,archY+Math.sin(a1)*ry,gz]
   quad([u,archY,gz],p0,p1,p1,0xd6e2e8,23)
   // Curved gold outer arch molding + inner brass fillet.
   const mx=(p0[0]+p1[0])/2,my=(p0[1]+p1[1])/2
   const dx=p1[0]-p0[0],dy=p1[1]-p0[1],len=Math.hypot(dx,dy)
   const tilt=Math.atan2(dy,dx)
   const nx=Math.cos((a0+a1)/2),ny=Math.sin((a0+a1)/2)
   box(mx+nx*.055,my+ny*.055,gz+.018,len+.04,.095,.075,gold,metal,0,tilt)
   box(mx+nx*.012,my+ny*.012,gz+.026,len+.03,.032,.042,brass,metal,0,tilt)
 }
 // Vertical side frames & sill molding.
 for(const s of [-1,1]){
   box(u+s*(rx+.052),baseY+h/2,gz+.016,.105,h+.04,.075,gold,metal)
   box(u+s*(rx+.012),baseY+h/2,gz+.024,.034,h+.02,.044,brass,metal)
 }
 box(u,baseY-.032,gz+.02,rx*2+.20,.072,.085,gold,metal)
 // Art-Deco diamond keystone & miniature sunburst fan at the arch apex.
 box(u,archY+ry+.065,gz+.035,.18,.18,.075,gold,metal,0,Math.PI/4)
 box(u,archY+ry+.065,gz+.055,.10,.10,.045,cream,lamp,0,Math.PI/4)
 for(const ang of [-.55,-.28,.28,.55]){
   box(u+Math.sin(ang)*.16,archY+ry+.11+Math.cos(ang)*.04,gz+.02,.024,.18,.032,brass,metal,0,-ang)
 }
 // Optional spiderweb crack + glinting glass shards on ledge below.
 if(crack){
   stamp(Ink.Split,u+b*.14,baseY+h*.58,gz+.018,rx*1.65,h*1.05,.16*b)
   for(let j=0;j<5;j++){
     box(u+b*.14+(j-2)*.18,baseY-.02,gz+.12+(j%2)*.05,.09,.012,.06,0xd6e2e8,23,.5*j)
   }
 }
 // Hollywood rounded vanity bulbs hugging both sides and curving around the arch.
 if(vanity){
   for(let j=0;j<5;j++){
     const by=baseY+.16+j*(h-.24)/4
     for(const s of [-1,1]){
       const dead=j===2&&s<0&&b<0
       tube(u+s*(rx+.052),by,gz+.055,.038,.035,brass,metal,6)
       oval(u+s*(rx+.052),by,gz+.088,.044,.044,.044,dead?0x4c423a:cream,dead?metal:lamp,7,4)
     }
   }
   for(let j=1;j<=5;j++){
     const ang=Math.PI*j/6
     const bx=u+Math.cos(ang)*(rx+.055),by=archY+Math.sin(ang)*(ry+.055)
     const dead=j===3&&b>0&&crack
     oval(bx,by,gz+.088,.044,.044,.044,dead?0x4c423a:cream,dead?metal:lamp,7,4)
   }
 }
}

// Detailed attached makeup vanity props sitting on the marble counter (within ±0.54 depth).
function vanityProps(k:Kit,u:number,counterY:number,z0:number,b:number){
 const {box,tube,oval,rand}=k
 // Faceted perfume atomizers with gold necks & tiny squeeze bulbs.
 for(let i=0;i<2;i++){
   const px=u+b*(.34+i*.22),pz=z0+.04-(i%2)*.03
   const tone=i===0?0xb82448:0xde9c42
   box(px,counterY+.08,pz,.095,.15,.075,tone,11,.2*i)
   tube(px,counterY+.185,pz,.024,.06,gold,metal,6)
   oval(px+.045,counterY+.18,pz,.035,.028,.028,wine,cloth,6,3)
 }
 // Gold powder compact (open hinged lid) + crimson lipstick tubes.
 const cx=u-b*.42
 tube(cx,counterY+.018,z0+.06,.075,.032,gold,metal,10)
 box(cx,counterY+.068,z0+.01,.11,.095,.018,gold,metal,0,-.22)
 for(let i=0;i<2;i++){
   const lx=u-b*(.18-i*.08)
   tube(lx,counterY+.042,z0+.08,.018,.084,black,11,6)
   tube(lx,counterY+.096,z0+.08,.014,.034,i?0xc81f3b:0xe85a72,11,6)
 }
 // Brass jewelry tray & ivory tissue box or single-rose bud vase.
 if(b>0){
   box(u+.08,counterY+.012,z0+.03,.28,.02,.16,gold,metal)
   box(u+.08,counterY+.024,z0+.03,.24,.012,.12,wine,cloth)
   // Miniature rose bud vase.
   tube(u-.68,counterY+.095,z0+.01,.038,.19,ivory,11,8,.024)
   oval(u-.68,counterY+.22,z0+.01,.045,.045,.045,0xc81d45,cloth,6,3)
 }else{
   // Ivory tissue box + knocked-over perfume bottle for subtle outbreak realism.
   box(u+.10,counterY+.055,z0+.02,.24,.10,.13,ivory,11,.08)
   box(u+.10,counterY+.12,z0+.02,.08,.05,.04,0xfaf0df,cloth,.2)
   if(rand()<.65){
     box(u-.62,counterY+.032,z0+.06,.14,.055,.055,0xb82448,11,.45)
   }
 }
}

// Ornate Art-Deco Mirror Maze partition or VIP Dressing Room vanity island.
// Fits strictly within the collision footprint (w = 1.1m, d = 5.0m, h = 3.0m).
function mirrorPavilion(k:Kit,f:Fixture,idx:number){
 const {frame,box,tube,oval,halo,stamp}=k
 const vanity=f.style==='vanity'
 const bodyTone=vanity?0x3a1420:0x221319
 const dadoTone=vanity?0x581928:0x4a1420
 const counterTone=vanity?ivory:0x5e232c

 // Unified structural core & sculpted illuminated endcaps at both ±Z ends.
 frame(f.x,U,f.z)
 // Stepped ebony/burgundy core & top cornice crown.
 box(0,1.52,0,.64,3.04,4.82,bodyTone,11)
 box(0,.42,0,.78,.84,4.88,bodyTone,11)
 for(const y of [.10,.78,2.98,3.10])box(0,y,0,y>2.5?.84:.82,.075,4.94,gold,metal)
 box(0,3.04,0,.78,.14,4.88,bodyTone,11)
 // Sculpted Art-Deco illuminated endcaps on both ±Z ends (replaces flat dark box ends!).
 for(const s of [-1,1]){
   const ez=s*2.42
   box(0,1.54,ez,.74,3.06,.16,bodyTone,11)
   for(const a of [-1,1])box(a*.34,1.54,ez+s*.04,.09,3.02,.10,brass,metal)
   // Vertical Art-Deco frosted glass light column in brass rings.
   tube(0,1.76,ez+s*.09,.085,1.58,vanity?0xffcc88:cream,lamp,10)
   for(let j=0;j<5;j++)tube(0,1.02+j*.37,ez+s*.09,.115,.048,gold,metal,10)
   box(0,.56,ez+s*.08,.36,.36,.05,gold,metal,0,Math.PI/4)
   box(0,.56,ez+s*.10,.22,.22,.04,dadoTone,8,0,Math.PI/4)
   // Stepped gold finial crown on top of each endcap.
   box(0,3.18,ez,.52,.12,.22,gold,metal)
   oval(0,3.30,ez,.10,.10,.10,cream,lamp,7,4)
   halo(0,1.82,ez+s*.28,1.8,2.2,vanity?'#ffaa66':'#ffd07a')
 }
 // Subtle outbreak storytelling on one lower plinth flank (clear of the endcap diamond).
 if(idx===1){
   frame(f.x,U,f.z,Math.PI/2)
   stamp(vanity?Ink.Warning:Ink.Escape,0,.46,.425,.38,.44,.11)
 }

 // Both reflective faces (facing East and West aisles).
 for(const a of [-1,1]){
   frame(f.x,U,f.z,a*Math.PI/2)
   // Recessed crimson/burgundy dado panels with gold frames on lower cabinet.
   for(const b of [-1,1]){
     const u=b*1.12
     box(u,.45,.40,1.88,.54,.035,dadoTone,8)
     for(const s of [-1,1]){
       box(u+s*.95,.45,.42,.04,.58,.04,gold,metal)
       box(u,.45+s*.28,.42,1.94,.04,.04,gold,metal)
     }
     if(vanity){
       // Brass drawer pulls on vanity cabinetry.
       for(const dx of [-.44,.44])tube(u+dx,.58,.44,.042,.028,gold,metal,8)
     }
   }
   // Ledge / polished ivory-marble vanity counter (stays inside ±0.54 half-width).
   box(0,.845,.43,4.88,.09,.24,counterTone,vanity?11:6)
   box(0,.892,.43,4.90,.025,.25,gold,metal)

   // Fluted brass pilasters between and flanking the two arches + Art-Deco sconces.
   for(const px of [-2.22,0,2.22]){
     box(px,1.92,.37,.17,2.08,.12,brass,metal)
     for(const d of [-.045,.045])box(px+d,1.92,.435,.024,1.96,.03,gold,metal)
     if(!vanity){
       // Sleek Art-Deco glass tube sconce on the mirror pilasters.
       tube(px,2.08,.48,.055,.62,cream,lamp,8)
       for(const hy of [1.74,2.42])tube(px,hy,.48,.082,.058,gold,metal,8)
       if(px===0)halo(px,2.08,.62,2.4,2.2,'#ffba62')
     }
   }

   // Twin tall arched gold mirrors.
   for(const b of [-1,1]){
     const u=b*1.12
     const crack=(idx+b+(a>0?1:0))%3===0
     archedMirror(k,u,.93,2.30,.84,.54,.36,vanity,crack,b)
     if(vanity){
       stamp(b>0?Ink.Blanc:Ink.Noir,u+b*.52,1.58,.386,.38,.68,b*.18)
       halo(u,2.52,.66,2.2,1.3,'#ffa96d')
       vanityProps(k,u,.905,.40,b)
     }
   }
 }
}

// Themed floor runners & localized outbreak wear for Mirror Maze and Dressing Room.
function wingsDecor(k:Kit){
 const {frame,box,stamp,rand}=k
 for(const a of [-1,1]){
   const vanity=a>0
   frame(a*39,U,-5)
   // Woven Art-Deco aisle runners along the main passages (flat y = 0.012, clean mitered edges).
   const runnerTone=vanity?0x5e1934:0x761727
   for(const u of [-2.0,2.0]){
     box(u,.012,.35,1.45,.014,12.3,runnerTone,cloth)
     for(const s of [-1,1])box(u+s*.75,.016,.35,.045,.010,12.3,gold,metal)
   }
   for(const u of [-5.8,5.8]){
     box(u,.012,.8,1.30,.014,9.8,runnerTone,cloth)
     for(const s of [-1,1])box(u+s*.67,.016,.8,.045,.010,9.8,gold,metal)
     for(const s of [-1,1])box(u,.016,.8+s*4.92,1.38,.010,.045,gold,metal)
   }
   // Cross runners connecting north & south passages (edge-aligned cleanly with center aisle runners).
   for(const [z,w] of [[-6.5,8.0],[7.2,10.0]]){
     box(0,.012,z,w,.014,1.35,runnerTone,cloth)
     const outer=z<0?-1:1
     box(0,.016,z+outer*.70,w,.010,.045,gold,metal)
     for(const s of [-1,1])box(s*(w/2+.02),.016,z,.045,.010,1.42,gold,metal)
   }
   // Scattered playing cards & admission tickets in the aisles.
   for(let j=0;j<8;j++){
     const u=(j%2?-2.0:2.0)+(rand()-.5)*1.6,v=(rand()-.5)*12.2
     stamp(j%3===0?Ink.Admit:j%2?Ink.Ace:Ink.Queen,u,.020+j*.0006,v,j%3===0?.24:.13,j%3===0?.14:.18,rand()*tau,true)
   }
   // Fallen glass slivers on the floor beneath cracked mirror bays.
   for(const [gx,gz] of [[-4.1,-2.2],[.1,-7.8],[4.1,-1.8]]){
     for(let j=0;j<5;j++){
       box(gx+a*(.68+rand()*.32),.015,gz+(rand()-.5)*1.4,.11,.010,.07,0xd6e2e8,23,rand()*tau)
     }
   }
   // Broken wood splinters & faint scuff directly below the outer breach window at (a*47, -6).
   frame(a*47,U,-6,-a*Math.PI/2)
   for(let j=0;j<7;j++){
     const u=(rand()-.5)*2.0,v=.35+rand()*1.35,len=.26+rand()*.34
     box(u,.018,v,len,.022,.055,j%2?0x9e643a:0x6e4429,6,rand()*tau)
   }
 }
}

export function skyClub(k:Kit){
 const {frame,box,tube,ring,halo,text,poster}=k
 let mirrorIdx=0,vanityIdx=0
 for(const f of fittings){
   if(f.deck!==U)continue
   if(f.style==='mirror')mirrorPavilion(k,f,mirrorIdx++)
   if(f.style==='vanity')mirrorPavilion(k,f,vanityIdx++)
 }
 wingsDecor(k)
 // Moon Stage has a fan of gilded organ pipes and two velvet wings. The
 // centre aisle remains clear all the way to the lift behind the console.
 frame(0,U,-31)
 tube(0,.064,0,5.96,.117,0x4e183c,cloth,64)
 for(const r of [2.62,4.5,5.61,5.82])ring(0,.134,0,r,.061,gold,metal,64)
 for(let j=0;j<36;j++)ring(0,.134,0,4.418,1.68,j%2?wine:0x4b1432,cloth,3,j*tau/36+.005,(j+1)*tau/36-.005)
 for(const f of [-1,1]){
   frame(f*12.436,U,-36.91,-f*.42)
   for(let i=-5;i<=5;i++){
     const h=5.538-.36*Math.abs(i)
     tube(i*.628,h/2,0,.309,h,i%2?brass:0x7b294a,i%2?metal:cloth,10)
     tube(i*.628,h-.11,0,.326,.135,gold,metal,10)
   }
   poster(f<0?6:7,0,3.14,.445,3.89)
   frame(f*6.89,U,-21.84,Math.PI)
   box(0,3.53,-.1,3.94,2.79,.17,black,11)
   box(0,4.92,0,4.01,.116,.22,gold,metal)
   k.art(9,0,3.53,0,3.78,2.58)
 }
 frame(0,U,-31)
 box(0,4.513,0,10.9,.993,.314,black,11)
 text('Moon Stage',0,4.531,.174,7.146,1.126,0xffbcdd)
 for(const a of [-1,1]){
   k.art(9,a*4.548,4.513,.176,1.418,.946)
   for(const x of [2,5.36])tube(x*a,5.175,0,.071,1.359,brass,metal,8)
 }
 frame(0,U,23)
 for(const a of [-1,1]){
   poster(a<0?0:1,a*4.73,2.97,-2.04,3.82)
   halo(a*4.73,5.151,-1.965,3,1.15)
 }
 for(const r of [2.08,2.31])ring(0,.036,0,r,.073,gold,metal)
 // Roof Garden, Pool Terrace, exterior enclosure & multi-layer night skyline.
 terraces(k)
 skyClubSuites(k)
}
