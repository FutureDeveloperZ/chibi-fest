import {type Fixture} from '../../simulation/coin'
import {type Kit,type XYZ,black,brass,cloth,cream,gold,ivory,lamp,metal,mint,red,steel,tau,wine} from './kit'
import {Ink} from './ink'

const wood=0x6e3d2b,mahogany=0x461c1d,ebony=0x1d161b,teal=0x1d5f5e,slate=0x2a333d,velvet=0x6b1426

// Flat circular medallion facing +Z (XY plane) for wall records, vault wheels, gauges & portholes.
export function discZ(k:Kit,x:number,y:number,z:number,r:number,col:number,kind=11,n=12){
 const {quad}=k
 for(let j=0;j<n;j++){
  const a0=tau*j/n,a1=tau*(j+1)/n
  quad([x,y,z],[x+r*Math.cos(a0),y+r*Math.sin(a0),z],[x+r*Math.cos(a1),y+r*Math.sin(a1),z],[x,y,z],col,kind)
 }
}

// Horizontal cylinder along X (for raffle drums, overhead pipes & rollers).
export function cylX(k:Kit,x:number,y:number,z:number,r:number,len:number,col:number,kind=metal,n=10){
 const {quad}=k,hl=len/2
 for(let j=0;j<n;j++){
  const a0=tau*j/n,a1=tau*(j+1)/n
  const c0=Math.cos(a0)*r,s0=Math.sin(a0)*r,c1=Math.cos(a1)*r,s1=Math.sin(a1)*r
  quad([x-hl,y+s0,z+c0],[x+hl,y+s0,z+c0],[x+hl,y+s1,z+c1],[x-hl,y+s1,z+c1],col,kind)
  for(const s of [-1,1])quad([x+s*hl,y,z],[x+s*hl,y+s0,z+c0],[x+s*hl,y+s1,z+c1],[x+s*hl,y,z],col,kind)
 }
}

// Compact sculpted twin-rabbit plushie (Blanc white or Noir dark).
// Used on Night Market prize shelves and Prize Pavilion showcases.
export function miniBunny(k:Kit,x:number,y:number,z:number,white:boolean,sc=1,rot=0,tipped=false){
 const {box,oval}=k
 const fur=white?0xf7e4c8:0x2b1e2c,inner=white?0xf39282:0x7e2a44,bow=white?0x261d2b:0xdc2f58
 const eye=white?0x3a1412:gold
 const cr=Math.cos(rot),sr=Math.sin(rot)
 const pt=(lx:number,ly:number,lz:number):XYZ=>{
  if(tipped){
   // Resting sideways on the floor/counter as an outbreak detail.
   const rx=ly*sc,ry=(lx+.12)*sc,rz=lz*sc
   return [x+rx*cr+rz*sr,y+ry,z+rz*cr-rx*sr]
  }
  return [x+(lx*cr+lz*sr)*sc,y+ly*sc,z+(lz*cr-lx*sr)*sc]
 }
 const pBody=pt(0,.13,0),pHead=pt(0,.28,0),pNose=pt(0,.27,.092),pTail=pt(0,.09,-.08)
 oval(pBody[0],pBody[1],pBody[2],.085*sc,.105*sc,.075*sc,fur,cloth,6,4,rot,tipped?Math.PI/2:0)
 oval(pHead[0],pHead[1],pHead[2],.095*sc,.09*sc,.088*sc,fur,cloth,7,4,rot,tipped?Math.PI/2:0)
 oval(pNose[0],pNose[1],pNose[2],.014*sc,.012*sc,.014*sc,inner,11,5,3,rot)
 oval(pTail[0],pTail[1],pTail[2],.032*sc,.032*sc,.032*sc,fur,cloth,5,3,rot)
 for(const e of [-1,1]){
  const pEar=pt(e*.042,.43,0),pIn=pt(e*.043,.43,.022)
  const pEye=pt(e*.038,.29,.082),pFoot=pt(e*.045,.04,.045)
  oval(pEar[0],pEar[1],pEar[2],.028*sc,.105*sc,.028*sc,fur,cloth,5,3,rot,tipped?Math.PI/2-e*.18:-e*.22)
  oval(pIn[0],pIn[1],pIn[2],.015*sc,.068*sc,.012*sc,inner,cloth,5,3,rot,tipped?Math.PI/2-e*.18:-e*.22)
  oval(pEye[0],pEye[1],pEye[2],.012*sc,.018*sc,.01*sc,eye,white?11:lamp,4,3,rot)
  oval(pFoot[0],pFoot[1],pFoot[2],.032*sc,.034*sc,.046*sc,fur,cloth,5,3,rot)
  const pBow=pt(e*.026,.195,.072)
  box(pBow[0],pBow[1],pBow[2],.036*sc,.032*sc,.018*sc,bow,cloth,rot,.6)
 }
 const pGem=pt(0,.195,.084)
 oval(pGem[0],pGem[1],pGem[2],.016*sc,.016*sc,.014*sc,gold,metal,5,3,rot)
}

// ============================================================================
// 1. JAZZ CLUB — Piano stage ensemble, vintage mic, double bass, sax, bar upgrades,
//    draped cabaret curtains & warm stage acoustics.
// ============================================================================
export function jazzPianoStage(k:Kit,q:Fixture){
 const {box,tube,oval,quad,halo}=k
 const inClub=q.x<-20
 // Grand piano body, curved tail, golden inner soundboard harp & strings.
 box(0,.84,.18,1.72,.38,1.18,ebony,11)
 tube(.28,.84,-.46,.62,.38,ebony,11,16)
 for(const y of [.66,1.04])box(0,y,.18,1.76,.04,1.22,gold,metal)
 box(.04,1.035,.04,1.44,.025,.92,brass,metal)
 for(let s=-4;s<=4;s++)box(s*.14,1.055,-.04,.014,.012,1.14-Math.abs(s)*.06,gold,metal)
 // Raised angled piano lid + golden prop stick.
 box(0,1.36,-.12,1.68,.06,1.26,0x241c22,11,0,.32)
 box(.52,1.26,.34,.035,.64,.035,gold,metal,0,-.18)
 // Keyboard, black sharps & sheet music stand with printed staff lines.
 box(0,.74,.86,1.54,.14,.36,0x22191e,11)
 box(0,.82,.88,1.44,.04,.24,ivory,11)
 for(let j=-6;j<=6;j++)if(j%3!==0)box(j*.1,.845,.82,.048,.035,.13,0x181216,11)
 box(0,1.12,.68,.60,.38,.03,0x261a1c,6,0,-.18)
 for(const s of [-1,1]){
  box(s*.12,1.14,.705,.21,.28,.018,0xf6ebd4,1,0,-.18)
  for(let l=-2;l<=2;l++)box(s*.12,1.14+l*.04,.716,.15,.009,.008,0x342422,11,0,-.18)
 }
 // Warm brass piano banker lamp on the lid edge.
 box(-.56,1.08,.56,.18,.04,.12,brass,metal)
 tube(-.56,1.16,.56,.02,.14,brass,metal,6)
 box(-.56,1.24,.60,.30,.07,.10,gold,metal)
 box(-.56,1.20,.60,.24,.03,.07,cream,lamp)
 // Three fluted legs + brass casters + pedal lyre.
 for(const [lx,lz] of [[-.72,.68],[.72,.68],[.28,-.82]]){
  tube(lx,.34,lz,.07,.66,ebony,11,8,.09)
  tube(lx,.06,lz,.08,.08,gold,metal,8)
 }
 box(0,.34,.45,.28,.54,.06,0x22191e,11)
 for(const p of [-.08,0,.08])box(p,.1,.5,.035,.04,.14,gold,metal)
 // Padded crimson velvet piano bench.
 box(0,.48,1.36,.88,.11,.4,0x641824,cloth)
 box(0,.42,1.36,.90,.03,.42,gold,metal)
 for(const a of [-.36,.36])for(const b of [-.14,.14])box(a,.24,1.36+b,.055,.46,.055,0x20181c,11)
 if(!inClub)return

 // Live Jazz Club stage instruments (kept tightly inside the piano's w=2.5, d=2.1 footprint).
 // 1) Vintage chrome/brass ribbon microphone on round tripod base (front-left).
 const mx=-1.04,mz=.78
 tube(mx,.04,mz,.19,.07,ebony,11,10,.15)
 tube(mx,.08,mz,.14,.03,brass,metal,10)
 tube(mx,.76,mz,.024,1.34,steel,metal,8)
 tube(mx,1.46,mz,.035,.05,gold,metal,8)
 oval(mx,1.56,mz,.062,.092,.052,steel,metal,8,5)
 for(let r=-2;r<=2;r++)box(mx,1.56+r*.026,mz,.128,.010,.106,gold,metal)
 halo(mx,1.58,mz+.08,1.3,1.3,'#ffd18a')

 // 2) Upright Double Bass (Contrabass) resting on an endpin stand (back-right tail).
 const bx=1.06,bz=-.48
 tube(bx,.03,bz,.16,.05,ebony,11,8)
 tube(bx,.14,bz,.018,.22,steel,metal,6)
 // Sculpted varnished amber-mahogany hourglass bouts.
 oval(bx,.54,bz,.23,.26,.11,0x7e3418,6,8,5,-.35)
 oval(bx,.88,bz,.18,.21,.10,0x7e3418,6,8,5,-.35)
 box(bx,.71,bz,.34,.04,.06,0x582112,6,-.35)
 // Ebony fingerboard, tailpiece, maple bridge, scroll & leaned bow.
 box(bx,1.18,bz+.07,.065,.94,.045,ebony,11,-.35)
 box(bx,.48,bz+.10,.07,.24,.03,ebony,11,-.35)
 box(bx,.66,bz+.11,.13,.03,.025,ivory,6,-.35)
 oval(bx,1.68,bz+.05,.048,.075,.048,0x642714,6,6,4,-.35)
 for(const p of [-1,1])box(bx+p*.05,1.58,bz+.06,.06,.02,.02,brass,metal,-.35)
 box(bx+.24,.78,bz+.10,.022,.96,.022,0x8b4a24,6,-.35,.22)

 // 3) Alto Brass Saxophone on compact stand (back-left).
 const sx=-1.04,sz=-.22
 tube(sx,.04,sz,.14,.05,ebony,11,8)
 tube(sx,.26,sz,.022,.42,ebony,11,6)
 tube(sx,.58,sz,.042,.44,gold,metal,8,.03)
 oval(sx,.38,sz+.06,.062,.072,.062,gold,metal,7,4)
 tube(sx,.52,sz+.14,.082,.26,gold,metal,8,.048)
 tube(sx,.82,sz-.02,.022,.14,brass,metal,6)
 for(let kIdx=0;kIdx<4;kIdx++)oval(sx+.042,.46+kIdx*.07,sz,.016,.016,.016,ivory,11,4,3)

 // 4) Standalone folding music stand with open jazz chart (front-right).
 const nx=.98,nz=.72
 tube(nx,.04,nz,.15,.04,ebony,11,6)
 tube(nx,.52,nz,.02,.96,brass,metal,6)
 box(nx,1.02,nz,.46,.32,.024,ebony,11,-.45,-.28)
 box(nx,1.04,nz+.018,.38,.26,.014,0xf5e8cf,1,-.45,-.28)
 quad([nx-.15,1.11,nz+.03],[nx+.15,1.11,nz+.03],[nx+.15,1.08,nz+.03],[nx-.15,1.08,nz+.03],0x2e2120,11)
 halo(0,1.55,.25,3.2,2.4,'#ffbd66')
}

// Upgraded details for Jazz Club, Suite 777 & Crystal Bar counters (within existing w x d).
export function barCounterExtras(k:Kit,w:number,name:string){
 const {box,tube,oval,halo}=k
 const jazz=name==='Jazz Club'
 // Hanging brass stemware rack beneath the canopy with upside-down cocktail glasses.
 for(let j=-2;j<=2;j++){
  const u=j*.68
  box(u,2.76,-.36,.52,.028,.28,brass,metal)
  for(const s of [-.14,.14]){
   tube(u+s,2.67,-.36,.042,.015,ivory,metal,6)
   tube(u+s,2.60,-.36,.012,.12,0xdce8ee,23,6)
   tube(u+s,2.50,-.36,.018,.09,0xdce8ee,23,6,.065)
  }
 }
 // Center backdrop panel behind bar gap: Jazz acoustic brass slats & vinyl crest or Suite mirror arch.
 if(jazz){
  box(0,1.98,-.60,w*.34,1.62,.05,velvet,cloth)
  for(let s=-4;s<=4;s++)box(s*.28,1.98,-.56,.055,1.52,.04,gold,metal)
  // Decorative gold vinyl record centerpiece (flat in XY plane facing +Z).
  discZ(k,0,2.14,-.53,.34,ebony,11,16)
  discZ(k,0,2.14,-.52,.13,gold,metal,12)
  discZ(k,0,2.14,-.515,.035,ebony,11,8)
  box(0,1.28,-.54,w*.32,.06,.05,cream,lamp)
 }else{
  box(0,1.98,-.60,w*.32,1.58,.05,0xd4e0e6,23)
  for(const s of [-1,1])box(s*w*.16,1.98,-.57,.06,1.64,.06,gold,metal)
  box(0,2.78,-.57,w*.33,.06,.06,gold,metal)
 }
 // Countertop service props (clear of existing bottle clusters at u = ±0.22..0.47*w).
 // Brass cocktail shaker + chilled champagne ice bucket + cocktail glasses.
 tube(-.42,1.22,.16,.055,.22,steel,metal,8,.038)
 tube(-.42,1.35,.16,.028,.05,gold,metal,8)
 tube(.54,1.22,.14,.12,.23,gold,metal,10,.15)
 tube(.54,1.38,.14,.045,.22,0x1f6d46,11,7,.026)
 tube(.54,1.49,.14,.028,.05,gold,metal,7)
 for(const [gx,gz] of [[.18,.22],[.82,.18],[-.95,.20]]){
  tube(gx,1.11,gz,.04,.012,ivory,metal,6)
  tube(gx,1.17,gz,.012,.11,0xdbe8ee,23,6)
  tube(gx,1.25,gz,.058,.07,0xdbe8ee,23,6,.016)
  oval(gx,1.25,gz,.024,.024,.024,jazz?0xf08c32:0xd8284a,11,5,3)
 }
 // Brass draft tap tower on center-left edge.
 tube(-1.32,1.26,.10,.055,.32,brass,metal,8)
 box(-1.32,1.42,.15,.08,.09,.12,gold,metal)
 box(-1.32,1.52,.20,.032,.14,.032,ebony,11,0,-.22)
 halo(0,1.45,.22,2.4,1.3,jazz?'#ffb866':'#ffc48e')
}

// ============================================================================
// 2. NIGHT MARKET — Differentiated stalls: Lucky Draw (twin-rabbit plush & raffle)
//    vs 777 Souvenirs (tea set, folding fans, framed mini prints, keepsakes).
// ============================================================================
function lantern(k:Kit,x:number,y:number,z:number,col:number,r=.17,h=.30){
 const {tube,oval,box}=k
 tube(x,y+h*.58,z,.018,.24,brass,metal,5)
 oval(x,y,z,r,h*.55,r,col,lamp,8,5)
 for(const s of [-1,1])tube(x,y+s*h*.49,z,r*.56,.048,s>0?brass:gold,metal,8)
 // Hanging silk tassel beneath lantern.
 tube(x,y-h*.65,z,.024,.20,0xc61d34,cloth,6,.012)
 box(x,y-h*.54,z,.045,.045,.045,gold,metal)
}

export function marketStall(k:Kit,q:Fixture){
 const {box,tube,oval,quad,text,stamp,halo}=k
 const lucky=q.x<30
 const stripeA=lucky?0xae1d32:0x175c5d
 const panelCol=lucky?0x681726:0x16444a
 const accent=lucky?gold:0xe8c474

 // Panelled timber stall counter with brass corner braces & front market fascia.
 box(0,.515,0,2.8,1.03,4.31,wood,6)
 box(0,1.055,0,2.92,.06,4.42,mahogany,6)
 for(const y of [.10,1.02])box(0,y,0,2.88,.055,4.38,brass,metal)
 for(const a of [-1,1]){
  for(const j of [-1.4,0,1.4]){
   box(a*1.42,.52,j,.04,.64,1.16,panelCol,cloth)
   const gx=a*1.448
   quad([gx,.67,j],[gx,.52,j+.16],[gx,.37,j],[gx,.52,j-.16],accent,metal)
  }
  for(const b of [-1,1])box(a*1.4,1.48,b*2.14,.10,2.96,.10,brass,metal)
  // Striped pitched canvas awning + scalloped overhang valance.
  for(let j=0;j<10;j++){
   const c=j%2?stripeA:ivory,z=j*.456-2.28
   quad([0,3.24,z],[0,3.24,z+.456],[a*1.66,2.64,z+.456],[a*1.66,2.64,z],c,cloth)
   box(a*1.62,2.50,z+.228,.048,.27,.452,c,cloth)
   box(a*1.64,2.36,z+.228,.055,.04,.452,accent,metal)
  }
  // Varied bulbous ribbed paper lanterns with tassels along both eaves.
  const hues=lucky?[0xff6630,0xff9e38,0xff5240,0xffb448]:[0xffa63c,0x4ad8c4,0xff6e52,0xffcc5c]
  for(let j=0;j<4;j++){
   const lz=-1.52+j*1.02,drop=(j%2)*.10
   lantern(k,a*1.52,2.14-drop,lz,hues[j],.15+(j%2)*.03,.28+(j%2)*.05)
   if(j===1||j===3)halo(a*1.58,2.12-drop,lz,1.7,1.5,lucky?'#ff8d44':'#ffbe62')
  }
 }
 // Ornamental roof ridge beam & twin upturned corner finials.
 box(0,3.27,0,.14,.12,4.68,accent,metal)
 for(const b of [-1,1])oval(0,3.36,b*2.32,.09,.12,.09,gold,metal,6,4)
 // Wooden back-lattice screen at the north end (-Z) to ground the stall silhouette.
 for(let i=-2;i<=2;i++)box(i*.52,1.78,-2.12,.05,1.42,.05,wood,6)
 for(let h=0;h<3;h++)box(0,1.32+h*.44,-2.12,2.68,.05,.05,wood,6)

 // Front illuminated fascia sign (+Z face) + gold frame diamonds.
 box(0,2.02,2.13,2.78,.68,.10,black,11)
 for(const dy of [-.34,.34])box(0,2.02+dy,2.14,2.84,.05,.12,gold,metal)
 text(lucky?'Lucky Draw':'777 Souvenirs',0,2.02,2.19,2.66,.56,lucky?cream:0xa8ffe8,lucky?0x2b0e18:0x10282c)
 // Hanging painted wooden side menu tags near the front posts.
 for(const a of [-1,1]){
  box(a*1.46,1.62,1.88,.05,.46,.32,mahogany,6,0,a*.05)
  box(a*1.49,1.62,1.88,.02,.36,.22,ivory,1,0,a*.05)
 }

 // Tiered display risers on counter (y = 1.085..1.44).
 box(0,1.18,-.30,1.56,.19,2.95,mahogany,6)
 box(0,1.28,-.30,1.58,.025,2.97,lucky?wine:teal,cloth)
 box(0,1.36,-.55,.88,.17,2.10,mahogany,6)
 box(0,1.45,-.55,.90,.025,2.12,gold,metal)

 if(lucky){
  // STALL 1: LUCKY DRAW — Twin-rabbit plushies (Blanc & Noir), raffle drum & gacha capsules.
  // 3 pairs of Blanc & Noir plushies staged neatly on the upper & middle risers.
  miniBunny(k,-.22,1.465,-1.22,true,1.02,.35)
  miniBunny(k,.22,1.465,-1.18,false,1.02,-.28)
  miniBunny(k,-.24,1.465,-.52,false,.95,.18)
  miniBunny(k,.24,1.465,-.48,true,.95,-.22)
  miniBunny(k,-.56,1.295,.22,true,.88,.55)
  miniBunny(k,.56,1.295,.26,false,.88,-.48)
  // One tipped-over plushie on the front-left edge for lived-in outbreak charm.
  miniBunny(k,-.96,1.09,1.26,true,.86,.9,true)

  // Golden spinning hexagonal raffle drum at front-center (+Z end of counter).
  const rz=1.34
  for(const s of [-1,1])box(s*.36,1.26,rz,.06,.34,.28,wood,6)
  box(0,1.11,rz,.82,.05,.38,mahogany,6)
  cylX(k,0,1.38,rz,.25,.58,gold,metal,6)
  cylX(k,0,1.38,rz,.265,.06,brass,metal,6)
  box(.45,1.38,rz,.16,.04,.04,brass,metal)
  box(.53,1.44,rz,.04,.16,.04,ivory,11)
  // Open brass-framed gacha prize tray brimming with visible colorful capsules.
  box(.68,1.13,.78,.58,.08,.56,mahogany,6)
  for(const s of [-1,1])for(const t of [-1,1])box(.68+s*.27,1.25,.78+t*.26,.032,.26,.032,gold,metal)
  for(const s of [-1,1])box(.68+s*.27,1.38,.78,.03,.03,.56,gold,metal)
  for(const t of [-1,1])box(.68,1.38,.78+t*.26,.56,.03,.03,gold,metal)
  const caps=[0xe6364e,0xf4b63c,0x42d6c4,0xf8e5c0,0xd648a2]
  for(let c=0;c<10;c++){
   const cx=.50+(c%3)*.17,cz=.60+Math.floor(c/3)*.14,cy=1.20+(c>5?.10:0)
   oval(cx,cy,cz,.068,.068,.068,caps[c%caps.length],11,6,4)
  }
  // Stacked red lucky envelopes & raffle ticket rolls on west counter apron.
  for(let r=0;r<4;r++)box(-.96,1.105+r*.026,-.4+r*.36,.26,.022,.16,0xc21e34,cloth,r*.28)
  for(let t=0;t<3;t++)tube(-.92,1.14,.72-t*.22,.075,.11,t%2?cream:0xf4a836,1,8)
  stamp(Ink.Admit,-.42,1.095,1.72,.30,.19,.42,true)
  stamp(Ink.Admit,.36,1.095,1.68,.30,.19,-.25,true)
 }else{
  // STALL 2: 777 SOUVENIRS — Tea set, folding fans, Blanc/Noir framed prints, trophies & gift boxes.
  // Miniature Blanc & Noir souvenir photo frames standing on tilted brass easels.
  for(const [fx,fz,id] of [[-.22,-1.15,Ink.Blanc],[.24,-1.15,Ink.Noir]] as const){
   box(fx,1.64,fz,.34,.42,.04,gold,metal,0,-.16)
   box(fx,1.64,fz+.022,.28,.36,.02,black,11,0,-.16)
   stamp(id,fx,1.64,fz+.036,.26,.34,0)
  }
  // Decorative folding hand-fans standing upright along the middle riser.
  const fanCols=[0xb81e36,0x1d706c,0x8c2860]
  for(let f=0;f<3;f++){
   const fx=-.56+f*.56,fz=.18+(f%2)*.38
   box(fx,1.31,fz,.24,.04,.10,ebony,11)
   for(let seg=-2;seg<=2;seg++){
    const a0=seg*.38-.18,a1=seg*.38+.18,r=.28
    quad([fx,1.32,fz],[fx+Math.sin(a0)*r,1.32+Math.cos(a0)*r,fz],[fx+Math.sin(a1)*r,1.32+Math.cos(a1)*r,fz],[fx,1.32,fz],seg%2?ivory:fanCols[f],cloth)
   }
   box(fx,1.35,fz+.015,.06,.06,.03,gold,metal,0,.785)
  }
  // Glazed ceramic tea set (teapot + 4 tiny cups on a gold-rimmed lacquer tray).
  box(-.82,1.105,.52,.62,.03,.76,mahogany,6,.12)
  oval(-.84,1.21,.44,.14,.11,.14,0x257472,11,8,5)
  tube(-.84,1.31,.44,.05,.04,gold,metal,8)
  box(-.68,1.22,.44,.12,.035,.035,0x257472,11,0,.35)
  for(let tc=0;tc<4;tc++)tube(-.92+(tc%2)*.22,1.15,.68+Math.floor(tc/2)*.14,.042,.068,ivory,11,7,.03)
  // Miniature golden 777 souvenir trophy cups on the upper center tier.
  for(const tz of [-.52,.08]){
   tube(0,1.52,tz,.09,.12,ebony,11,8)
   tube(0,1.68,tz,.05,.18,gold,metal,8,.11)
   oval(0,1.76,tz,.09,.07,.09,gold,metal,7,4)
  }
  // Ribbon-tied souvenir gift boxes stacked along the east counter & front.
  const gifts:[number,number,number,number,number,number,number][]=[
   [.88,1.22,-1.12,.42,.26,.38,0x941f32],[.86,1.44,-1.10,.30,.18,.28,teal],
   [.92,1.20,.15,.38,.22,.44,0x342442],[.84,1.20,1.26,.44,.24,.36,0x9e2438],
   [-.78,1.20,-1.28,.40,.24,.40,teal],[-.76,1.40,-1.26,.28,.16,.28,ivory],
  ]
  for(const [gx,gy,gz,gw,gh,gd,gc] of gifts){
   box(gx,gy,gz,gw,gh,gd,gc,cloth,.15)
   box(gx,gy,gz,gw+.02,gh+.015,.045,gold,metal,.15)
   box(gx,gy,gz,.045,gh+.015,gd+.02,gold,metal,.15)
  }
  // Stacked souvenir chip tins & lucky charm coins at front center.
  for(let s=0;s<3;s++)tube(-.15+s*.28,1.13,1.48,.10,.09,s%2?gold:teal,metal,10)
  stamp(Ink.Admit,-.52,1.095,1.78,.30,.19,-.35,true)
 }
}

// ============================================================================
// 3. CASHIER vs PIT OFFICE — Completely differentiated desks, tellers, monitors & props.
// ============================================================================
export function cashierDesk(k:Kit,q:Fixture){
 const {box,tube,oval,text,halo,stamp,rand}=k
 const {w,d}=q
 // Mahogany & burgundy teller base with brass kickplate & marble deal top.
 box(0,.485,0,w,.95,d,wood,6)
 for(const y of [.12,.80,1.0])box(0,y,0,w+.08,.06,d+.08,brass,metal)
 box(0,1.055,0,w+.16,.09,d+.16,black,11)
 for(let i=0;i<6;i++){
  const u=i+.5-3
  box(u,.48,d/2+.024,.84,.50,.046,wine,8)
  box(u,.48,d/2+.054,.22,.22,.034,brass,metal,0,.785)
 }
 // 4 solid wood-and-brass teller piers creating 3 framed teller windows (no monotonous bare fence).
 for(const px of [-2.88,-.96,.96,2.88]){
  box(px,2.14,0,.22,2.12,.26,mahogany,6)
  for(const s of [-1,1])box(px+s*.11,2.14,0,.04,2.10,.30,gold,metal)
 }
 // Horizontal brass transom rail + 3 framed grille bays with pass-through deal openings!
 box(0,2.56,0,w-.08,.08,.18,gold,metal)
 for(const bay of [-1.92,0,1.92]){
  // Fine vertical security bars inside each window bay, lifted above the central deal-tray cutout.
  for(let j=-3;j<=3;j++){
   const bx=bay+j*.21
   const cut=Math.abs(j)<=1
   const y0=cut?1.44:1.10,h=3.02-y0
   box(bx,y0+h/2,.02,.032,h,.042,brass,metal)
  }
  // Curved/stepped brass pass-through arch lintel above each deal tray.
  box(bay,1.44,.02,.64,.05,.09,gold,metal)
  // Recessed stainless/brass cash deal tray on counter.
  box(bay,1.108,.16,.54,.024,.34,steel,metal)
  box(bay,1.116,.16,.44,.014,.24,0x232a32,11)
  // Tiny gilded window number diamond plaque on the transom.
  box(bay,2.78,.06,.28,.22,.04,black,11)
  box(bay,2.78,.08,.16,.12,.03,gold,metal,0,.785)
 }
 // Illuminated Art-Deco CASHIER canopy header + warm teller downlights.
 box(0,3.34,0,w+.12,.68,.36,black,11)
 for(const dy of [-.34,.34])box(0,3.34+dy,0,w+.18,.05,.40,gold,metal)
 text('Cashier',0,3.34,.195,w*.84,.56)
 for(const bay of [-1.92,0,1.92]){
  box(bay,2.98,.02,.88,.04,.16,0xffbe74,lamp)
  halo(bay,2.72,.18,2.1,1.6,'#ffba66')
 }
 // Outbreak EVACUATE notice taped FLAT on the left lower front panel (never floating over bars!).
 stamp(Ink.Warning,-2.05,.52,d/2+.076,.62,.76,-.09)
 // Cracked teller glass decals & 'CLOSED' / 'NOW HIRING' plaques at the cage windows!
 stamp(Ink.Split,-1.92,2.02,.05,1.25,1.15,.14)
 stamp(Ink.Split,1.92,1.92,.05,1.15,1.05,-.18)
 box(0,1.25,.24,.64,.24,.04,black,11)
 text('CLOSED',0,1.25,.268,.56,.18,red,0x2a0f16)
 box(1.92,1.25,.24,.78,.24,.04,black,11)
 text('NOW HIRING',1.92,1.25,.268,.70,.18,cream,0x1e1218)

 // Believable Cashier counter props seated cleanly on y = 1.10 (behind the grille at z = -.24..-.46).
 // 1) Two slotted mahogany casino chip racks brimming with color-coded chip stacks.
 const chipCols=[0xa82034,0x1d7c74,0xefe2c4,gold,0x2d2438]
 for(const rx of [-1.88,0.06]){
  box(rx,1.135,-.28,.62,.07,.32,mahogany,6)
  for(let col=0;col<5;col++){
   const ch=.05+(col%3)*.04
   tube(rx-.22+col*.11,1.16+ch/2,-.28,.042,ch,chipCols[col],11,7)
  }
 }
 // 2) Banded green/ivory cash stacks & brass coin rolls.
 for(const [cx,cz,stacks] of [[-.82,-.22,3],[.88,-.26,2],[1.42,-.18,4],[-2.44,-.20,2]] as const){
  for(let s=0;s<stacks;s++){
   box(cx,1.115+s*.026,cz,.24,.022,.12,0x587654,1,.14*s)
   box(cx,1.116+s*.026,cz,.055,.025,.126,gold,metal,.14*s)
  }
 }
 for(let r=0;r<4;r++)tube(-.52+r*.07,1.12,.38,.026,.14,r%2?brass:0xc28a44,metal,6)
 // 3) Compact bill-counter / adding machine on east teller bay (z = -.26).
 box(1.94,1.21,-.26,.42,.21,.34,slate,11,.15)
 box(1.94,1.33,-.21,.34,.06,.14,0x142228,11,.15)
 box(1.94,1.34,-.13,.24,.04,.02,mint,20,.15)
 // 4) Twin classic emerald-glass brass banker's lamps (seated cleanly at ends of counter).
 for(const lx of [-2.42,2.42]){
  tube(lx,1.12,-.36,.09,.04,brass,metal,8)
  tube(lx,1.26,-.36,.024,.26,brass,metal,6)
  box(lx,1.40,-.32,.26,.09,.14,0x146e48,lamp)
  box(lx,1.45,-.32,.28,.03,.15,gold,metal)
  halo(lx,1.38,-.24,1.3,1.1,'#96ffba')
 }
 // 5) Open ledger + scattered loose bills on counter.
 box(-.08,1.11,.36,.44,.02,.28,ivory,1,.12)
 for(let i=0;i<10;i++)box((rand()-.5)*4.6,1.106+i*.0015,(rand()-.5)*.85,.24,.012,.12,i%2?0x688462:ivory,1,rand()*tau)
}

export function pitOfficeDesk(k:Kit,q:Fixture){
 const {box,tube,oval,text,halo,stamp}=k
 const {w,d}=q
 // Sleek open executive floor-operations console — NO teller cage bars!
 box(0,.48,0,w,.94,d*.88,0x2a242c,11)
 box(0,1.04,0,w+.16,.10,d+.14,mahogany,6)
 for(const y of [.10,.96])box(0,y,0,w+.10,.05,d+.04,brass,metal)
 // Front upholstered leather inset panels & brushed-brass reveals.
 for(const u of [-1.95,0,1.95]){
  box(u,.52,d*.44+.02,1.68,.58,.04,0x3a1820,cloth)
  box(u,.52,d*.44+.045,1.74,.03,.02,gold,metal)
 }
 // Rear under-desk filing drawer pedestals with brass handles (readable from behind!).
 for(const u of [-2.05,2.05]){
  box(u,.48,-d*.28,1.35,.88,.54,0x221d24,11)
  for(let dr=0;dr<3;dr++)box(u,.24+dr*.26,-d*.56,.34,.035,.04,brass,metal)
 }
 // Low bevelled smoked-glass & brass end modesty dividers (height 1.48m — center fully open!).
 for(const s of [-1,1]){
  box(s*2.92,1.28,0,.06,.42,d*.92,0x203444,23)
  box(s*2.92,1.50,0,.08,.04,d*.96,gold,metal)
  // Slender corner brass suspension rods holding the overhead Pit Office sign.
  tube(s*2.82,2.24,-.04,.042,2.28,brass,metal,8)
 }
 // Suspended overhead PIT OFFICE marquee header.
 box(0,3.34,-.04,w+.12,.68,.34,black,11)
 for(const dy of [-.34,.34])box(0,3.34+dy,-.04,w+.18,.05,.38,gold,metal)
 text('Pit Office',0,3.34,.145,w*.84,.56,0xb8f6ff,0x12222c)
 for(const lx of [-1.6,0,1.6]){
  box(lx,2.98,-.04,.82,.04,.14,0x8ae8ff,20)
  if(lx===0)halo(0,2.75,.12,3.4,1.8,'#7ae2ff')
 }
 // Outbreak EVACUATE notice flat on right front desk panel (zero clipping!).
 stamp(Ink.Warning,1.95,.52,d*.44+.062,.58,.72,.08)
 box(-1.95,.54,d*.44+.06,.86,.30,.03,black,11)
 text('NOW HIRING',-1.95,.54,d*.44+.082,.78,.22,cream,0x1e1218)

 // Executive leather blotter pad in center.
 box(-.35,1.098,.08,1.55,.014,.62,0x1c2824,cloth)
 // 3-Monitor Curved CCTV Surveillance Console (seated cleanly at y = 1.09, procedural telemetry displays!).
 const mons:[number,number,number,number][]=[
  [-1.32,-.20,.26,0],[-.48,-.26,0,1],[.36,-.20,-.26,2],
 ]
 for(const [mx,mz,rot,mode] of mons){
  const cr=Math.cos(rot),sr=Math.sin(rot)
  box(mx,1.11,mz,.30,.03,.22,slate,11,rot)
  box(mx,1.24,mz-.04*cr,.09,.24,.08,slate,11,rot)
  box(mx,1.46,mz,.74,.48,.10,0x1d232b,11,rot)
  box(mx,1.46,mz,.76,.50,.06,brass,metal,rot)
  // Recessed dark phosphor CCTV screen + glowing floor telemetry bars/blips (proud at local z = +.056).
  box(mx+.052*sr,1.46,mz+.052*cr,.64,.38,.014,0x0d1f26,11,rot)
  const px=(u:number,v:number,zOff=.063):XYZ=>[mx+u*cr+zOff*sr,1.46+v,mz-u*sr+zOff*cr]
  // Header scan bar + live REC indicator dot.
  const hd=px(-.06,.14)
  box(hd[0],hd[1],hd[2],.42,.028,.010,mode===1?0x5ae8d8:0x44c4e8,20,rot)
  const dot=px(.25,.14)
  box(dot[0],dot[1],dot[2],.05,.028,.010,mode===2?red:mint,20,rot)
  if(mode===1){
   // Center monitor: casino floor radar / telemetry grid.
   for(let g=-1;g<=1;g++){
    const h=px(0,g*.08-.03)
    box(h[0],h[1],h[2],.54,.012,.008,0x1e5c68,20,rot)
   }
   for(const [bu,bv,bc] of [[-.14,.02,mint],[.06,-.04,cream],[.18,.04,red]] as const){
    const b=px(bu,bv,.066)
    box(b[0],b[1],b[2],.045,.045,.010,bc,20,rot)
   }
  }else{
   // Side monitors: 4-quadrant CCTV feed frames & signal waveform bars.
   for(let r=0;r<4;r++){
    const bar=px(-.20+r*.13,-.05+(r%2)*.04)
    box(bar[0],bar[1],bar[2],.08,.11+(r%2)*.07,.008,r===2&&mode===2?0xe88a38:0x329ca8,20,rot)
   }
  }
  // Rear ventilation boss + bezel power LED.
  box(mx-.06*sr,1.44,mz-.06*cr,.46,.30,.08,0x272f3a,11,rot)
  box(mx+.28*cr+.055*sr,1.26,mz-.28*sr+.055*cr,.04,.025,.02,mint,20,rot)
 }
 // Mechanical keyboard, mouse & brass pit intercom console.
 box(-.48,1.115,.22,.56,.032,.20,0x252b34,11)
 box(-.04,1.112,.22,.09,.024,.13,slate,11)
 box(1.18,1.16,-.10,.42,.12,.28,slate,11,-.12)
 box(1.18,1.23,-.04,.32,.03,.10,0x42e0c4,20,-.12)
 tube(1.26,1.32,-.16,.016,.24,brass,metal,6)
 oval(1.26,1.45,-.12,.032,.042,.032,black,11,6,4)
 // Desk organizer with upright manila folders, pit logbooks & spilled coffee mug.
 box(1.94,1.22,-.16,.44,.26,.30,wood,6)
 for(let f=0;f<4;f++)box(1.80+f*.09,1.28,-.14,.04,.28,.24,f%2?ivory:0xc89d66,1)
 box(1.68,1.13,.26,.36,.06,.28,wine,cloth,.22)
 // Tipped coffee mug + dark coffee spill.
 box(2.38,1.135,.16,.11,.08,.08,ivory,11,.55)
 stamp(Ink.Spill,2.24,1.102,.28,.48,.34,.4,true)
 // Articulated brass architect desk lamp on far west end.
 tube(-2.32,1.12,-.12,.11,.04,brass,metal,8)
 box(-2.32,1.34,-.14,.035,.44,.035,brass,metal,0,.24)
 box(-2.16,1.56,-.06,.035,.32,.035,brass,metal,0,-.45)
 tube(-2.02,1.60,.02,.10,.12,gold,metal,8,.04)
 oval(-2.02,1.55,.02,.05,.04,.05,cream,lamp,6,4)
 halo(-2.02,1.48,.06,1.6,1.2,'#ffd18a')
}

// ============================================================================
// 4. AQUARIUM — Framed double-sided living showcase tank (shader kind 22).
// ============================================================================
export function aquariumTank(k:Kit,q:Fixture){
 const {box,quad,tube,text,stamp,halo}=k
 const {w,d}=q,h=3.5
 const hd=d/2,hw=w/2
 // Solid stepped dark-marble & brass lower filtration cabinet (y = 0..0.52).
 box(0,.26,0,w,.52,d,black,11)
 box(0,.50,0,w+.10,.08,d+.12,brass,metal)
 box(0,.07,0,w+.08,.12,d+.10,gold,metal)
 for(const s of [-1,1]){
  for(let i=-1;i<=1;i++)box(i*(w*.28),.27,s*(hd+.015),w*.22,.28,.03,0x143038,11)
  box(0,.27,s*(hd+.024),w*.22,.03,.02,gold,metal)
 }
 text('Tetra Reef',0,.27,hd+.036,1.45,.26,0x96f6ff,0x0f252e)
 // Side filtration pressure dial & brass valve on both end cabinets.
 for(const s of [-1,1]){
  box(s*(hw+.025),.28,0,.05,.20,.20,brass,metal)
  box(s*(hw+.055),.28,0,.02,.12,.12,mint,20)
 }
 // Stepped Art-Deco crown canopy (y = 3.24..3.50) & 4 sculpted corner brass mullions.
 box(0,3.37,0,w+.08,.26,d+.10,black,11)
 for(const y of [3.24,3.48])box(0,y,0,w+.14,.07,d+.14,gold,metal)
 for(const a of [-1,1])for(const b of [-1,1]){
  box(a*(hw-.09),1.88,b*(hd-.09),.18,2.76,.18,gold,metal)
  box(a*(hw-.09),1.88,b*(hd-.09),.12,2.78,.22,black,11)
 }
 // Glowing living Aquarium glass panes (kind 22 shader) on FRONT, REAR and BOTH SIDES!
 const y0=.53,y1=3.23,gw=hw-.16,gz=hd-.06
 // Front (+Z) & Rear (-Z) full wide glass panes.
 quad([-gw,y1,gz],[gw,y1,gz],[gw,y0,gz],[-gw,y0,gz],0xffffff,22,[0,0,1,1])
 quad([gw,y1,-gz],[-gw,y1,-gz],[-gw,y0,-gz],[gw,y0,-gz],0xffffff,22,[0,0,1,1])
 // Left (-X) & Right (+X) end viewing panes (UV slice [0.32..0.68] preserves fish aspect ratio!).
 quad([-gw,y1,-gz],[-gw,y1,gz],[-gw,y0,gz],[-gw,y0,-gz],0xffffff,22,[.32,0,.68,1])
 quad([gw,y1,gz],[gw,y1,-gz],[gw,y0,-gz],[gw,y0,gz],0xffffff,22,[.32,0,.68,1])

 // Subtle glass crack on just one tank, offset neatly so the central fish school stays clear!
 if(q.z<0)stamp(Ink.Split,-w*.28,1.42,gz+.018,1.35,1.25,.18)
 // Overhead cyan aquarium LED hood bars on both front & rear canopies.
 for(const s of [-1,1]){
  for(let u=-hw+1.05;u<hw-.6;u+=2.0){
   box(u,3.21,s*(hd-.02),1.75,.045,.065,mint,20)
   if(s>0)halo(u,3.02,hd+.28,4.6,3.4,'#38e6eb')
  }
 }
}

// ============================================================================
// 5. DECK 0 ROOM-LEVEL SCENERY — Flush walls, overhead bunting, floor carpets,
//    and localized outbreak storytelling across Jazz Club, Night Market,
//    Cashier, Pit Office & Aquarium (zero collision/walkway obstructions!).
// ============================================================================
function curtainSpan(k:Kit,span:number,h=4.95,colA=velvet,colB=0x4c1020){
 const {tube,box,halo}=k
 const pleats=Math.max(4,Math.round(span/.44))
 const pitch=span/pleats
 for(let i=0;i<pleats;i++){
  const u=(i+.5)*pitch-span/2
  const r=.15+(i%2)*.03
  tube(u,h/2+.16,.24,r,h,i%2?colA:colB,cloth,7)
 }
 // Gilded scalloped cabaret pelmet valance & gold tieback cord.
 box(0,h+.08,.30,span+.16,.34,.22,colB,cloth)
 for(const dy of [-.17,.17])box(0,h+.08+dy,.33,span+.22,.055,.24,gold,metal)
 box(0,1.65,.36,span+.08,.06,.08,gold,metal)
 halo(0,h-.45,.62,span*.85,2.2,'#ffae58')
}

function pennantString(k:Kit,a:XYZ,b:XYZ,sag:number,count:number){
 const {box,quad,oval}=k
 const cols=[0xc42038,gold,ivory,0x22827c,0xe66832]
 for(let i=0;i<count;i++){
  const t0=i/count,t1=(i+1)/count,tm=(t0+t1)/2
  const p0:XYZ=[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0-4*sag*t0*(1-t0),a[2]+(b[2]-a[2])*t0]
  const p1:XYZ=[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1-4*sag*t1*(1-t1),a[2]+(b[2]-a[2])*t1]
  const pm:XYZ=[a[0]+(b[0]-a[0])*tm,a[1]+(b[1]-a[1])*tm-4*sag*tm*(1-tm),a[2]+(b[2]-a[2])*tm]
  const dx=p1[0]-p0[0],dz=p1[2]-p0[2],len=Math.hypot(dx,dz)
  // Cord segment.
  box(pm[0],pm[1],pm[2],len+.02,.022,.022,black,11,-Math.atan2(dz,dx))
  // Hanging triangular festival pennant flag.
  quad(p0,p1,[pm[0],pm[1]-.34,pm[2]],[pm[0],pm[1]-.34,pm[2]],cols[i%cols.length],cloth)
  if(i%2===0)oval(pm[0],pm[1]-.05,pm[2],.045,.055,.045,cream,lamp,5,3)
 }
}

function jazzClubRoom(k:Kit){
 const {frame,box,tube,ring,text,stamp,halo,rand}=k
 // 1) Flush curved burgundy-and-gold stage rug framing the piano corner (walkable, y = 0.012).
 frame(-44.8,0,-13.6,.45)
 tube(0,.012,0,2.55,.014,0x5a1424,cloth,28)
 for(const r of [2.36,2.54])ring(0,.022,0,r,.05,gold,metal,28)
 // Subtle warm stage edge footlight hoods tucked along the front edge of the piano mat.
 for(const a of [-.7,-.25,.25,.7]){
  const fx=Math.sin(a)*2.28,fz=Math.cos(a)*2.28
  box(fx,.06,fz,.22,.08,.12,brass,metal,a)
  box(fx,.07,fz-.04,.16,.04,.04,cream,lamp,a)
 }

 // 2) Wrap-around cabaret velvet curtains directly behind the piano stage:
 //    West wall south of breach (-48, -16.2..-12.8) & SW diagonal (-48, -12.5) -> (-45, -9.5).
 frame(-47.82,0,-14.55,Math.PI/2)
 curtainSpan(k,3.35,4.95)
 frame(-46.38,0,-11.12,3*Math.PI/4)
 curtainSpan(k,3.65,4.95)
 // Illuminated "LIVE JAZZ" Art-Deco marquis crest mounted high above the SW stage curtain.
 box(0,4.68,.40,2.72,.58,.14,black,11)
 for(const dy of [-.29,.29])box(0,4.68+dy,.42,2.78,.045,.16,gold,metal)
 text('Live Jazz',0,4.68,.485,2.46,.46,0xffd088,0x2a0f1c)

 // 3) Unused West wall north of breach (-48, -24.5..-19.29): two bay-centered framed gold-record plaques
 //    (strictly clear of the wall pilaster at z = -21.9!).
 for(const wz of [-23.2,-20.6]){
  frame(-47.82,0,wz,Math.PI/2)
  box(0,2.75,.14,1.76,1.72,.08,mahogany,6)
  box(0,2.75,.19,1.60,1.56,.04,velvet,cloth)
  discZ(k,-.36,2.75,.225,.30,gold,metal,14)
  discZ(k,-.36,2.75,.232,.11,wine,cloth,10)
  discZ(k,.36,2.75,.225,.30,gold,metal,14)
  discZ(k,.36,2.75,.232,.11,ebony,11,10)
  box(0,3.72,.24,1.15,.05,.12,brass,metal)
  box(0,3.68,.26,.96,.03,.07,cream,lamp)
 }
 halo(-47.4,3.4,-21.9,2.6,1.8,'#ffbe6e')

 // 4) Unused East wall south of Speed Cola (x = -32, centered cleanly in wall bays z = -22.5 & -18.5).
 for(const ez of [-22.5,-18.5]){
  frame(-32.18,0,ez,-Math.PI/2)
  box(0,2.72,.14,1.92,2.38,.08,mahogany,6)
  box(0,2.72,.19,1.76,2.20,.04,velvet,cloth)
  for(let r=-2;r<=2;r++)box(r*.24,2.72,.22,.038,1.96,.03,brass,metal)
  discZ(k,0,2.72,.242,.30,gold,metal,14)
  discZ(k,0,2.72,.248,.11,ebony,11,10)
 }

 // 5) SE diagonal (-35.5, -9) -> (-32, -12.5): warm cabaret drape greeting players from Aquarium.
 frame(-33.62,0,-10.88,-3*Math.PI/4)
 curtainSpan(k,3.6,4.95)

 // 6) Overhead theatrical stage spotlight canisters on ceiling coffer beams (y = 5.42).
 frame(-40,0,-18)
 for(const [sx,sz,rot] of [[-4.2,3.4,.6],[-2.2,-3.4,0],[3.2,2.8,-.6]] as const){
  tube(sx,5.42,sz,.14,.32,ebony,11,8)
  tube(sx,5.25,sz,.12,.06,gold,metal,8)
  box(sx,5.22,sz,.16,.03,.16,cream,lamp,rot)
  halo(sx,5.08,sz,2.6,1.8,'#ffbc62')
 }
 // Subtle floor scatter: fallen admission tickets & sheet-music flyers near stage edge.
 for(let j=0;j<6;j++){
  stamp(j%2?Ink.Admit:Ink.Ace,-2.8+(rand()-.5)*6.5,.018+j*.0006,2.2+(rand()-.5)*6.5,.24,.15,rand()*tau,true)
 }
 // Brass velvet stanchion pair framing the piano stage corner + warm torchere lamp near SE bar wing.
 frame(-40,0,-18)
 ropeStanchion(k,-2.4,6.4,-4.4,6.8)
 tube(5.4,.06,-4.4,.18,.08,gold,metal,10)
 tube(5.4,1.05,-4.4,.032,1.94,brass,metal,8)
 tube(5.4,2.08,-4.4,.10,.26,cream,lamp,10,.22)
 halo(5.4,2.14,-4.4,2.2,2.0,'#ffbe6c')
}

function nightMarketRoom(k:Kit){
 const {frame,box,tube,text,stamp,halo,rand}=k
 // 1) Overhead festive pennant bunting strings between the two stalls & outer piers (y = 3.6..4.5).
 frame(0,0,0)
 for(const z of [29.1,31.0,32.9]){
  pennantString(k,[25.45,3.92,z],[33.55,3.92,z],.34,11)
 }
 pennantString(k,[24.0,3.88,28.8],[21.2,4.42,24.8],.28,7)
 pennantString(k,[35.0,3.88,28.8],[38.2,4.42,24.2],.28,7)
 pennantString(k,[24.0,3.88,33.2],[22.2,4.35,35.6],.22,6)
 pennantString(k,[35.0,3.88,33.2],[37.6,4.35,35.4],.22,6)

 // 2) NW diagonal wall (24, 21) -> (20, 25): flush wooden festival prize notice board centered cleanly
 //    inside the north half-bay (23.0, 22.0) — strictly clear of the midpoint pilaster at (22, 23)!
 frame(23.02,0,22.22,Math.PI/4)
 box(0,2.55,.14,2.08,1.64,.09,mahogany,6)
 box(0,2.55,.19,1.90,1.46,.04,0x2c151c,11)
 text('Prizes  •  777',0,3.00,.225,1.76,.36,cream,0x3a121c)
 for(let r=-1;r<=1;r++){
  box(r*.58,2.24,.22,.48,.74,.03,r===0?0x1b4c4e:0x721c2c,cloth)
  box(r*.58,2.24,.245,.32,.05,.02,gold,metal)
 }
 for(const s of [-1.18,1.18])lantern(k,s,2.92,.36,s<0?0xff6c38:0xffb848,.14,.26)

 // 3) Subtle outbreak storytelling tucked cleanly into unused SW & SE diagonal corners!
 //    SW corner (22.6, 35.1) well off the stalls & main aisle: overturned prize crate + dropped Noir plush.
 frame(22.55,0,35.05,.62)
 box(0,.22,0,.74,.44,.52,wood,6,.28,.42)
 box(.16,.24,.04,.64,.36,.44,0x2a1816,11,.28,.42)
 miniBunny(k,.54,.03,.42,false,1.05,1.2,true)
 for(let c=0;c<4;c++)k.oval(.38+c*.15,.065,-.12+(c%2)*.24,.06,.06,.06,[0xe6364e,gold,mint,ivory][c],11,5,3)
 //    SE corner (37.5, 34.8): stacked & tilted souvenir crates + spilled gift box.
 frame(37.55,0,34.85,-.58)
 box(0,.26,0,.72,.52,.58,wood,6)
 box(.06,.66,-.04,.54,.30,.44,teal,cloth,.22)
 box(-.58,.14,.32,.36,.24,.30,0x941f32,cloth,.45)
 //    Fallen unlit paper lantern lying on its side near south breach (28.1, 36.0).
 frame(28.1,0,35.95,.8)
 k.oval(0,.14,0,.22,.14,.14,0x8a3e28,cloth,7,4,0)
 tube(.22,.14,0,.08,.04,brass,metal,6)
 //    Scattered raffle tickets & playing cards across the night market tiles.
 frame(30,0,30)
 for(let j=0;j<10;j++){
  const u=(rand()-.5)*7.2,v=(rand()-.5)*9.2
  stamp(j%3?Ink.Admit:Ink.Queen,u,.018+j*.0006,v,j%3?.26:.14,j%3?.16:.19,rand()*tau,true)
 }
 halo(30,3.85,31,4.8,2.8,'#ffaa54')
}

// ============================================================================
// 5B. NEW DECK 0 FITTINGS & SHARED LUXURY PROPS — Champagne Cart, Potted Palm,
//     Office Safe, Velvet Stanchions & Executive / Toppled Office Chairs.
// ============================================================================
export function champagneCart(k:Kit){
 const {box,tube,oval,halo}=k
 // Rolling 2-tier Art-Deco brass & mahogany champagne / chip service trolley (1.3 x 0.85 x 1.15).
 for(const a of [-.52,.52])for(const b of [-.32,.32]){
  tube(a,.07,b,.06,.06,black,11,8)
  tube(a,.54,b,.024,.88,gold,metal,6)
 }
 for(const hy of [.24,.84]){
  box(0,hy,0,1.14,.05,.72,mahogany,6)
  box(0,hy+.025,0,1.18,.035,.76,gold,metal)
 }
 // Curved brass push-handle at +X end.
 box(.60,.98,0,.04,.04,.68,gold,metal)
 // Chilled gold ice bucket + emerald champagne bottle + 4 crystal flutes + chip tray.
 tube(-.24,.99,-.06,.13,.26,gold,metal,10,.16)
 tube(-.24,1.14,-.06,.045,.24,0x1f6d46,11,7,.026)
 tube(-.24,1.26,-.06,.028,.05,gold,metal,7)
 for(const [gx,gz] of [[.12,-.16],[.30,-.16],[.12,.14],[.30,.14]]){
  tube(gx,.88,gz,.035,.012,ivory,metal,6)
  tube(gx,.95,gz,.010,.11,0xdbe8ee,23,6)
  tube(gx,1.03,gz,.045,.07,0xdbe8ee,23,6,.016)
 }
 box(-.12,.32,.04,.46,.08,.36,mahogany,6,.12)
 for(let c=0;c<4;c++)tube(-.24+c*.09,.41,.04,.036,.10,[wine,teal,gold,ivory][c],11,6)
 halo(-.12,1.15,0,1.8,1.3,'#ffd188')
}

export function pottedPalm(k:Kit){
 const {tube,quad,oval,box}=k
 // Sculpted Art-Deco fluted ivory & gold pedestal urn + lush arching tropical palm fronds (0.95 x 0.95 x 2.1).
 tube(0,.10,0,.32,.18,gold,metal,12,.26)
 tube(0,.52,0,.24,.68,ivory,11,12,.34)
 tube(0,.88,0,.38,.08,gold,metal,12)
 tube(0,.84,0,.32,.04,0x2a1c16,6,10)
 // Central woody palm stems + 12 lush layered arching fronds.
 for(const [ox,oz,h] of [[0,0,.62],[-.08,.06,.48],[.08,-.05,.52]] as const){
  tube(ox,.86+h/2,oz,.038,h,0x5a3a26,6,6,.024)
 }
 for(let j=0;j<12;j++){
  const a=tau*j/12+(j%2)*.15,len=.52+(j%3)*.12,y0=1.22+(j%3)*.16
  const pt=(d:number,v:number,s=0):XYZ=>[Math.cos(a)*d+Math.sin(a)*s,y0+v,Math.sin(a)*d-Math.cos(a)*s]
  const r0=pt(0,0),m1=pt(len*.48,.34),t2=pt(len,.04)
  quad(r0,m1,t2,pt(len*.48,.24,.11),0x2f6b3e,6)
  quad(r0,m1,t2,pt(len*.48,.24,-.11),0x1c462c,6)
 }
}

export function officeSafe(k:Kit){
 const {box}=k
 // Heavy dark-steel Pit Manager's Combination Safe (1.1 x 0.95 x 1.55) facing West (-X) or South (+Z).
 box(0,.74,0,1.02,1.46,.86,slate,11)
 box(0,.74,.44,.88,1.28,.05,0x343f4c,metal)
 for(const y of [.08,1.46])box(0,y,0,1.08,.07,.92,0x222932,metal)
 discZ(k,.08,.82,.48,.20,gold,metal,12)
 discZ(k,.08,.82,.488,.14,0x2a333d,11,12)
 for(const ang of [0,Math.PI/4,Math.PI/2,3*Math.PI/4])box(.08,.82,.50,.36,.028,.028,gold,metal,0,ang)
 discZ(k,-.22,1.08,.475,.075,black,11,10)
 // Stacked pit ledger binders & brass cash box resting on top.
 box(-.14,1.58,-.04,.46,.16,.38,wine,cloth,.12)
 box(.22,1.59,.06,.38,.18,.30,0x2c3c36,metal,-.16)
}

function ropeStanchion(k:Kit,x0:number,z0:number,x1:number,z1:number){
 const {tube,oval,box}=k
 for(const [px,pz] of [[x0,z0],[x1,z1]]){
  tube(px,.04,pz,.15,.07,gold,metal,10,.11)
  tube(px,.46,pz,.026,.82,gold,metal,8)
  oval(px,.90,pz,.052,.052,.052,gold,metal,7,4)
 }
 const segs=6
 for(let i=0;i<segs;i++){
  const t0=i/segs,t1=(i+1)/segs
  const ax=x0+(x1-x0)*t0,az=z0+(z1-z0)*t0,ay=.82-.20*4*t0*(1-t0)
  const bx=x0+(x1-x0)*t1,bz=z0+(z1-z0)*t1,by=.82-.20*4*t1*(1-t1)
  const dx=bx-ax,dy=by-ay,dz=bz-az,len=Math.hypot(dx,dy,dz)
  box((ax+bx)/2,(ay+by)/2,(az+bz)/2,len+.015,.044,.044,wine,cloth,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)))
 }
}

function officeChair(k:Kit,x:number,y:number,z:number,rot:number,tipped=false,col=wine){
 const {frame,box,tube}=k
 frame(x,y,z,rot)
 if(tipped){
  // Toppled casino/office chair lying on its side (low outbreak clutter, <0.52m tall).
  box(0,.28,0,.52,.52,.10,col,cloth)
  box(0,.28,.06,.56,.56,.04,gold,metal)
  box(.34,.28,-.22,.10,.52,.54,col,cloth)
  for(const s of [-.20,.20])for(const t of [-.20,.20])box(-.22,.28+s,t,.42,.04,.04,black,11)
  return
 }
 // Upright tufted leather swivel executive chair.
 for(let j=0;j<5;j++){
  const a=tau*j/5
  box(Math.cos(a)*.18,.06,Math.sin(a)*.18,.36,.04,.05,black,11,a)
 }
 tube(0,.26,0,.04,.38,brass,metal,8)
 box(0,.48,0,.56,.10,.54,col,cloth)
 box(0,.84,-.24,.54,.68,.10,col,cloth)
 for(const s of [-.28,.28])box(s,.62,-.04,.06,.24,.42,mahogany,6)
}

function cashierAndPitRooms(k:Kit){
 const {frame,box,tube,text,poster,stamp,halo}=k
 // === CASHIER ROOM (x = -18, z = -31) ===
 // 0) Plush crimson-and-gold teller carpet runner framing the cage approach (walkable, y = 0.014).
 frame(-18,0,-30.1)
 box(0,.014,0,7.6,.014,3.4,0x6e1424,cloth)
 for(const s of [-1,1]){
  box(0,.018,s*1.72,7.68,.010,.06,gold,metal)
  box(s*3.82,.018,0,.06,.010,3.48,gold,metal)
 }
 // Flanking red velvet rope & brass teller queue stanchions (leaves 4.4m wide center open!).
 ropeStanchion(k,-3.7,-.3,-2.3,-.3)
 ropeStanchion(k,2.3,-.3,3.7,-.3)

 // 1) Heavy steel armored drop-safe tucked flush against NW diagonal (-22.2,-37.5)->(-25,-34.7).
 frame(-23.46,0,-35.96,Math.PI/4)
 box(0,.98,.32,1.24,1.94,.62,slate,11)
 box(0,.98,.64,1.06,1.74,.06,0x343f4c,metal)
 for(const y of [.12,1.94])box(0,y,.34,1.32,.08,.68,0x222932,metal)
 discZ(k,.12,1.06,.69,.24,gold,metal,12)
 discZ(k,.12,1.06,.698,.18,0x2a333d,11,12)
 for(const ang of [0,Math.PI/4,Math.PI/2,3*Math.PI/4])box(.12,1.06,.715,.44,.032,.032,gold,metal,0,ang)
 discZ(k,.12,1.06,.73,.065,brass,metal,8)
 discZ(k,-.26,1.32,.685,.09,black,11,10)
 discZ(k,-.26,1.32,.692,.05,brass,metal,8)
 box(-.16,2.09,.28,.54,.24,.40,0x2c3c36,metal,.12)
 box(.22,2.08,.34,.42,.22,.34,mahogany,6,-.18)
 // 2) NE diagonal (-11,-34.7)->(-13.8,-37.5): Exchange Rate plaque + steel 4-drawer filing cabinet underneath.
 frame(-12.54,0,-35.96,-Math.PI/4)
 box(0,2.75,.14,2.15,1.42,.08,mahogany,6)
 box(0,2.75,.19,1.96,1.24,.04,black,11)
 text('Exchange',0,3.14,.22,1.78,.34,cream,0x2a141c)
 for(let row=0;row<3;row++){
  box(0,2.68-row*.26,.22,1.64,.08,.02,[gold,0x4ad6c4,0xd6364e][row],metal)
 }
 for(const cx of [-.42,.42]){
  box(cx,.76,.28,.76,1.52,.52,slate,11)
  for(let dr=0;dr<4;dr++){
   const open=cx<0&&dr===2
   const dz=open?.64:.55
   box(cx,.24+dr*.35,dz,.68,.30,open?.24:.04,0x3a4552,metal)
   box(cx,.24+dr*.35,dz+(open?.13:.035),.22,.03,.03,brass,metal)
  }
 }
 // 3) Framed Blanc & Noir posters on Cashier north bays flanking breach + 777 poster on SE south wall bay.
 frame(-20.74,0,-37.24,0);poster(0,0,3.22,0,2.6)
 frame(-15.26,0,-37.24,0);poster(1,0,3.22,0,2.6)
 frame(-15.90,0,-24.74,Math.PI);poster(5,0,3.38,0,2.35)
 // 4) Teller swivel chair behind cage, toppled waiting chair, spilled cash/chips & bloodstain.
 officeChair(k,-18.8,0,-33.3,.25,false,wine)
 officeChair(k,-21.6,0,-28.5,.75,true,wine)
 frame(-18,0,-30.3)
 stamp(Ink.Spill,-2.6,.022,1.5,1.4,.95,.3,true)
 for(let j=0;j<10;j++)box(-2.8+j*.62,.020,(j%3-1)*.52,.24,.008,.12,j%2?0x587654:ivory,1,.4*j)
 for(let j=0;j<8;j++)tube(-2.2+j*.64,.022,.6+(j%2)*.4,.06,.022,j%2?gold:wine,metal,7)

 // === PIT OFFICE ROOM (x = 18, z = -31) ===
 // 0) Plush burgundy-and-gold executive area rug under and in front of Pit Office console (walkable!).
 frame(18,0,-31.2)
 box(0,.014,0,7.8,.014,4.2,0x581424,cloth)
 for(const s of [-1,1]){
  box(0,.018,s*2.12,7.88,.010,.06,gold,metal)
  box(s*3.92,.018,0,.06,.010,4.28,gold,metal)
 }
 // 1) Big unused South wall (z = -24.5, facing -Z): twin bay-centered CCTV Surveillance Banks & Credenzas
 //    flanking the center marble pilaster at x = 18.0 (zero pilaster clipping!).
 for(const [bx,isWest] of [[15.9,true],[20.1,false]] as const){
  frame(bx,0,-24.66,Math.PI)
  // Steel credenza cabinet flush in each bay (width 3.0m, depth 0.44m).
  box(0,.46,.24,3.0,.92,.44,slate,11)
  box(0,.94,.24,3.12,.07,.50,mahogany,6)
  for(const u of [-.96,0,.96]){
   box(u,.48,.47,.84,.72,.04,0x343e4a,11)
   box(u,.68,.50,.28,.035,.03,brass,metal)
  }
  if(isWest){
   for(let f=0;f<4;f++)box(-.9+f*.11,1.10,.22,.07,.26,.24,f%2?wine:0x234c54,11)
   box(.75,1.06,.24,.46,.16,.26,0x212830,11)
   box(.75,1.10,.38,.28,.04,.02,mint,20)
  }else{
   box(-.65,1.04,.24,.54,.12,.36,ivory,1,.08)
   box(.55,1.11,.24,.42,.24,.30,wood,6)
  }
  // Bay-fitted 2x2 CCTV Telemetry Monitor Bank (y = 1.48..3.48, width 3.0m).
  box(0,2.46,.14,3.02,2.10,.16,0x1d232c,11)
  for(const dy of [-1.05,1.05])box(0,2.46+dy,.16,3.10,.06,.20,brass,metal)
  text(isWest?'CCTV  •  Pit Ops':'Floor Status',0,3.22,.235,2.68,.38,0xa4f4ff,0x12222c)
  for(let row=0;row<2;row++)for(const col of [-.70,.70]){
   const sy=2.64-row*.74
   box(col,sy,.20,1.22,.58,.05,black,11)
   box(col,sy,.232,1.10,.46,.016,0x0c1e26,11)
   box(col-.12,sy+.15,.244,.72,.04,.010,isWest?0x4ee6d6:0x66c8f4,20)
   box(col+.42,sy+.15,.244,.10,.04,.010,row===0&&col<0?red:mint,20)
   for(let b=-2;b<=2;b++){
    const bh=.08+Math.abs((b+row+(isWest?1:2))%3)*.07
    box(col+b*.18,sy-.08+bh*.35,.244,.10,bh,.010,(b===1&&row===1)?0xe89c38:0x2e8e9c,20)
   }
  }
  halo(0,2.52,.52,3.2,2.4,'#64d8f0')
 }

 // 2) NW diagonal (11,-34.7)->(13.8,-37.5): Operations Cork Bulletin Board with pinned memos & 'CLOSED' sign.
 frame(12.54,0,-35.96,Math.PI/4)
 box(0,2.45,.14,2.24,1.46,.08,wood,6)
 box(0,2.45,.19,2.06,1.28,.04,0x8c5e3a,6)
 stamp(Ink.Warning,-.46,2.58,.22,.54,.68,-.12)
 stamp(Ink.Admit,.44,2.68,.22,.48,.30,.15)
 box(.36,2.18,.22,.52,.36,.018,ivory,1,0,-.06)
 box(-.42,2.05,.22,.44,.28,.018,ivory,1,0,.10)
 // 3) NE diagonal (25,-34.7)->(22.2,-37.5): twin dark-steel 4-drawer filing cabinets (one drawer ajar!).
 frame(23.46,0,-35.96,-Math.PI/4)
 for(const cx of [-.42,.42]){
  box(cx,.76,.28,.76,1.52,.52,slate,11)
  for(let dr=0;dr<4;dr++){
   const open=cx>0&&dr===2
   const dz=open?.66:.55
   box(cx,.24+dr*.35,dz,.68,.30,open?.28:.04,0x3a4552,metal)
   box(cx,.24+dr*.35,dz+(open?.15:.035),.22,.03,.03,brass,metal)
   if(open)for(let fl=-1;fl<=1;fl++)box(cx+fl*.14,.32+dr*.35,.64,.16,.22,.16,ivory,1)
  }
 }
 // 4) Framed Blanc & Noir posters on Pit Office north wall bays flanking breach + potted urn palms in corners.
 frame(15.26,0,-37.24,0);poster(0,0,3.22,0,2.6)
 frame(20.74,0,-37.24,0);poster(1,0,3.22,0,2.6)
 frame(14.3,0,-36.5);pottedPalm(k)
 frame(21.7,0,-36.5);pottedPalm(k)
 // 5) Executive leather swivel chair behind console + toppled office chair + tipped brass wastebasket + papers.
 officeChair(k,17.6,0,-33.3,-.18,false,0x321c22)
 officeChair(k,14.8,0,-29.2,-.65,true,0x321c22)
 frame(21.6,0,-30.8,.4)
 tube(0,.16,0,.16,.30,brass,metal,10,.12)
 frame(18,0,-29.2)
 stamp(Ink.Spill,-2.4,.022,.6,1.3,.9,-.25,true)
 for(let p=0;p<9;p++)box((p-4)*.62,.020,(p%3-1)*.65,.24,.008,.30,p%3===0?0xc89d66:ivory,1,.5*p)
 for(let j=0;j<6;j++)tube(-1.8+j*.72,.022,-.4+(j%2)*.6,.06,.022,j%2?gold:teal,metal,7)
 // Subtle scattered office papers on floor near the open cabinet.
 frame(22.2,0,-34.6)
 for(let p=0;p<5;p++)box((p-2)*.28,.014,(p%2?-.22:.18),.24,.008,.30,ivory,1,.5*p)
}

function aquariumRoom(k:Kit){
 const {frame,box,tube,ring}=k
 // Flush sea-teal & brass Art-Deco compass medallion in open Aquarium floor center (-40, 4).
 frame(-40,0,4)
 tube(0,.014,0,2.45,.012,0x143c44,11,28)
 for(const r of [1.15,2.24,2.44])ring(0,.022,0,r,.055,gold,metal,28)
 for(let i=0;i<8;i++)box(0,.021,0,.07,.010,4.35,brass,metal,i*tau/8)
 // Lush corner Art-Deco potted palms & velvet stanchion flanking the reef showcase (clear of doors & Juggernog).
 frame(-47.4,0,11.6);pottedPalm(k)
 frame(-47.4,0,-4.4);pottedPalm(k)
 frame(-37.4,0,-7.15)
 ropeStanchion(k,-2.4,1.25,-1.2,1.25)
}

export function deckZeroVenues(k:Kit){
 jazzClubRoom(k)
 nightMarketRoom(k)
 cashierAndPitRooms(k)
 aquariumRoom(k)
}
