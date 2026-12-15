import contours from './coin-plan.json' with {type:'json'}
import type {Match,Station,Point,Cover} from './types.ts'

export const isCoin=(s:Pick<Match,'mode'|'map'>)=>s.mode==='zombies'&&s.map===2
export const B=-6, U=6
export const coinBand=(h=0)=>h>3?U:h< -3?B:0
export const coinFloor=(h:number)=>h===U?'02 Sky Club':h===B?'B1 Vault Works':'01 Grand Casino'
export const coinDecks=[0,B,U]
export const outline=(deck:number)=>contours[coinDecks.indexOf(deck)]
export const rooms:[string,number,number,number][]=[
 ['Marquee',0,0,31],['Valet Garage',0,-30,30],['Night Market',0,30,30],
 ['Red Carpet',0,0,15],['Golden Sun',0,0,3],['Grand Stage',0,0,-13],
 ['Bunny Bar',0,-20,-7],['Slot Bank',0,20,-7],['Aquarium',0,-40,4],['Sports Book',0,40,4],
 ['Jazz Club',0,-40,-18],['High Roller',0,40,-18],['Cashier',0,-18,-31],['Tetra Hall',0,0,-30],['Pit Office',0,18,-31],
 ['Loading Bay',B,-33,27],['Armored Dock',B,33,27],['Substation',B,0,29],
 ['Coolant Tanks',B,-35,-6],['Token Mill',B,35,-6],['Sorting',B,-18,-29],['Bullion Hall',B,21,-30],
 ['Lift Pit',B,0,-28],['Counting Ring',B,0,13],['Black Vault',B,0,0],
 ['Royal Circle',U,0,-9],['Crystal Bar',U,-37,-26],['Suite 777',U,37,-26],['Moon Stage',U,0,-26],
 ['Mirror Maze',U,-39,-5],['Dressing Room',U,39,-5],['Roof Garden',U,-35,26],['Pool Terrace',U,35,26],['Prize Pavilion',U,0,30],
]
export function coinLocation(p:Point){
 const floor=coinBand(p.deck)
 if(floor===B&&Math.hypot(p.x,p.z)<16.9)return Math.hypot(p.x,p.z)<10?'Black Vault':'Counting Ring'
 if(floor===U&&Math.abs(p.x)<28&&p.z> -15&&p.z<4)return 'Royal Circle'
 let nearest=Infinity,name=''
 for(const [room,y,x,z] of rooms){
   const d=Math.hypot(x-p.x,z-p.z)
   if(y===floor&&d<nearest){nearest=d;name=room}
 }
 return name
}
export type Wall={deck:number,x:number,z:number,X:number,Z:number,rail?:boolean}
export const walls:Wall[]=[]
export const gates:Station[]=[]
export const windows:Station[]=[]
const wall=(deck:number,x:number,z:number,X:number,Z:number,rail=false)=>walls.push({deck,x,z,X,Z,rail})
function windowAt(deck:number,x:number,z:number,nx:number,nz:number){
 windows.push({kind:'window',x,z,deck,normal:{x:nx,z:nz},cost:0,boards:4,open:false})
}
// Recessed service corridors face out of the plan. Two flank lanes and two rear
// lanes keep the entire arrival court under pressure even before the first buy.
for(const a of [-1,1]){
 windowAt(0,a*4,39,0,-1)
 windowAt(0,a*10,33.6,-a,0)
 windowAt(0,a*30,37,0,-1)
 windowAt(0,a*48.5,5,-a,0)
 windowAt(0,a*48,-18,-a,0)
 windowAt(0,a*18,-37.5,0,1)
 windowAt(0,a*20,-17,0,1)
 windowAt(B,a*35,39,0,-1)
 windowAt(B,a*46,-7,-a,0)
 windowAt(B,a*7,39,0,-1)
 windowAt(U,a*32.6,-36,0,1)
 windowAt(U,a*47,-6,-a,0)
 windowAt(U,a*36,37,0,-1)
 windowAt(U,a*9,-38,0,1)
}
windowAt(B,-18,-36.5,0,1)
windowAt(B,21,-38.5,0,1)
windowAt(B,-7,-33,1,0)
windowAt(0,-3.2,-23,1,0)
windowAt(0,3.2,-23,-1,0)
windowAt(U,4,39.5,0,-1)
function edge(deck:number,x:number,z:number,X:number,Z:number){
 const dx=X-x,dz=Z-z,len=Math.hypot(dx,dz),u=dx/len,v=dz/len
 if(len<.01)return
 if(deck===0&&Math.abs(x)===14.5&&x===X){
   wall(0,x,2,x,8)
   return
 }
 if(deck===0&&Math.abs(x)===24&&Math.abs(X)===36&&z===21&&Z===21||
    deck===0&&Math.abs(X)===24&&Math.abs(x)===36&&z===21&&Z===21){
   wall(0,Math.sign(x)*24,21,Math.sign(x)*28,21)
   wall(0,Math.sign(x)*32,21,Math.sign(x)*36,21)
   return
 }
 if(deck===B&&z===12&&Z===12&&Math.abs(x-X)===4)return
 if(deck===U&&z===3&&Z===3){
   wall(U,Math.sign(x)*17,3,Math.sign(x)*19.5,3,true)
   wall(U,Math.sign(x)*23.3,3,Math.sign(x)*24.246,3,true)
   return
 }
 const rail=deck===U&&Math.abs(x)<=17.01&&Math.abs(X)<=17.01&&z>=-4.51&&z<=3&&Z<=3&&Z>=-4.51
 const cuts=windows.filter(q=>q.deck===deck&&Math.abs((q.x-x)*v-(q.z-z)*u)<.001)
   .map(q=>(q.x-x)*u+(q.z-z)*v).filter(t=>t>0&&t<len).sort((a,b)=>a-b)
 let start=0
 for(const t of cuts){
   wall(deck,x+start*u,z+start*v,x+(t-1.29)*u,z+(t-1.29)*v)
   start=t+1.29
 }
 wall(deck,x+start*u,z+start*v,X,Z,rail)
}
for(const deck of coinDecks)for(const ring of outline(deck))ring.forEach(([x,z],i)=>{
 const [X,Z]=ring[(i+1)%ring.length]
 edge(deck,x,z,X,Z)
})
// A gate spans a passage. Wider passages get permanent matching jamb walls.
function gate(deck:number,name:string,cost:number|'PWR'|'WIN',x:number,z:number,X:number,Z:number,opening=3.8){
 const len=Math.hypot(X-x,Z-z),span=Math.min(opening,len)
 const u=(X-x)/len,v=(Z-z)/len,k=(len-span)/2
 if(k>.01){wall(deck,x,z,x+k*u,z+k*v);wall(deck,X-k*u,Z-k*v,X,Z)}
 gates.push({deck,name,x:(x+X)/2,z:(z+Z)/2,span,kind:'door',normal:{x:-v,z:u},boards:0,open:false,
   cost:typeof cost==='number'?cost:0,lock:typeof cost==='number'?undefined:cost})
}
gate(0,'Red Carpet',750,-2.3,20.4,2.3,20.4)
gate(0,'Tetra Hall',1250,-3.2,-18,3.2,-18)
gate(B,'Counting Ring',750,-6,18,-1,18)
gate(B,'Lift Pit','PWR',-3,-18.5,3,-18.5)
gate(B,'Sorting',750,-8,-29,-8,-23)
gate(B,'Bullion Hall',1000,8,-29,8,-23)
gate(B,'Sorting',750,-21,-21,-15,-21)
gate(B,'Counting Ring',1000,-16,-9.4,-13,-13.6)
gate(B,'Token Mill',750,25.7,-20,29.5,-23.8)
gate(B,'Counting Ring',1000,16,9.7,12.9,13.9)
gate(U,'Moon Stage','PWR',-3.2,-16,3.2,-16)
for(const a of [-1,1]){
 const west=a<0
 gate(0,west?'Valet walk':'Market walk',750,a*10,27,a*10,32)
 gate(0,west?'Valet Garage':'Night Market',750,a*20,27,a*20,32)
 gate(0,west?'Aquarium':'Sports Book','PWR',a*40.5,17,a*45.5,17)
 gate(0,west?'Jazz Club':'High Roller',750,a*40,-8.5,a*45,-8.5)
 gate(0,west?'Cashier':'Pit Office',1000,a*25,-32.5,a*25,-27.5)
 gate(0,west?'Cashier':'Pit Office',750,a*11,-34,a*11,-27)
 gate(0,west?'Aquarium':'Sports Book',1250,a*30,-4,a*30,1)
 // Partition the side rooms from the central rotunda.
 wall(0,a*7.385,-15.385,a*8,-10)
 gate(0,west?'Bunny Bar':'Slot Bank',750,a*8,-10,a*14.5,2)
 gate(0,west?'A • Royal Circle':'B • Royal Circle',750,a*14.5,8,a*14.5,11.8)
 gate(B,'Substation',1000,a*13,24,a*13,30)
 gate(B,west?'Coolant Tanks':'Token Mill',750,a*33,12,a*38,12)
 gate(B,'Counting Ring',1250,a*19,0,a*19,6)
 gate(U,west?'Crystal Bar':'Suite 777',1000,a*18,-30,a*18,-24)
 gate(U,west?'Crystal Bar':'Suite 777',750,a*39,-15,a*44,-15)
 gate(U,west?'Mirror Maze':'Dressing Room',1250,a*30.6,-1.35,a*30.6,4.5)
 gate(U,west?'Roof Garden':'Pool Terrace',1000,a*30.5,11,a*35.5,11)
 gate(U,'Prize Pavilion','WIN',a*12,29,a*12,35)
}
// North opening in the circular vault wall.
const start=Math.asin(.22)
for(let i=0;i<40;i++){
 const pos=(j:number)=>start+j*(Math.PI*2-2*start)/40
 wall(B,10*Math.sin(pos(i)),-10*Math.cos(pos(i)),10*Math.sin(pos(i+1)),-10*Math.cos(pos(i+1)))
}
gate(B,'Black Vault','PWR',-2.2,-Math.sqrt(100-2.2**2),2.2,-Math.sqrt(100-2.2**2))

export type Fixture=Cover&{style:string,deck:number}
export const fittings:Fixture[]=[]
function fit(deck:number,style:string,x:number,z:number,w=2,d=w,h=1.1){
 fittings.push({style,x,z,w,d,h,deck})
}
fit(0,'sun',0,3,7.4,7.4,4)
fit(0,'bar',-20,-13.9,10,1.5)
fit(0,'tank',-40,-6.9,9,1.4,3.5)
fit(0,'tank',-37,14.7,5,1.4,3.5)
fit(0,'book',39,14.4,7,1,2.8)
fit(0,'bar',-41,-23,8,1.3)
fit(0,'desk',-18,-32,6,1.2)
fit(0,'desk',18,-32,6,1.2)
for(let i=0;i<5;i++)fit(0,'slot',13+i*3,-15,1.5,1.2,2.45)
for(const a of [-1,1]){
 for(const [x,z] of [[10,8],[11,3],[8,-2],[6,12],[22,-3],[25,-8],[37,0],[43,8],[37,9],[37,-17],[43,-21],[6.6,33]])fit(0,'table',x*a,z,2.35)
 for(const x of [24,35])fit(0,a<0?'car':'stall',a*x,31,3,4.7,1.75)
 for(const x of [26,40]){
   for(const z of [22.8,32])fit(B,'cargo',a*x,z,3,3,2)
 }
 for(const x of [30,40])for(const z of [-13,1])fit(B,a<0?'coolant':'press',x*a,z,4,4,3.6)
 for(const x of [13,17,21])fit(B,a<0?'sort':'gold',x*a,-32,2,3,1.5)
 fit(B,'generator',a*7,29,3,6,3.3)
 for(const x of [32,41])for(const z of [-30,-21])fit(U,'table',a*x,z,2.6)
 fit(U,'bar',a*39,-33.8,7.5,1.4)
 for(const x of [30,40])fit(U,'table',a*x,31,2.4)
 for(const x of [32,38,44])fit(U,a<0?'hedge':'pool',a*x,21,5.85,4,1.1)
 for(let i=0;i<3;i++)fit(U,a<0?'mirror':'vanity',a*(35+i*4),i%2?-8:-2,1.1,5,3)
}
export const traps:[string,number,number,number,number][]=[
 ['Solar Spin',0,0,8,12],['Last Call',0,-20,-12.5,8],['Wild Reels',0,19,-13.6,9],['All In',0,40,-14,10],
 ['Coin Stamp',B,0,11,12],['Cold Snap',B,-31,-6,10],['Cash Back',B,32,-6,10],['Gold Rush',B,25,-26,9],
 ['Curtain Call',U,0,-6,12],['Glass Encore',U,-37,-27,10],['Double Bluff',U,-45,-5,10],['Tidal Wave',U,36,24,10],
]
export function coinRush(s:Match){
 s.width=100;s.depth=82
 s.lift={unlocked:false,readyAt:0,parked:0}
 s.stations.push(...[...gates,...windows].map(q=>({...q})))
 s.cover=fittings.map(({x,z,w,d,h,deck})=>({x,z,w,d,h,deck}))
 function add(deck:number,x:number,z:number,name:string,device:Station['device'],cost=0,kind:Station['kind']='kino',destination?:number){
   s.stations.push({deck,x,z,name,kind,device,cost,destination,open:false,boards:0,normal:{x:0,z:1}})
 }
 for(const [name,y,x,z] of traps)add(y,x,z,name,'trap',1000)
 for(const y of coinDecks){
   coinDecks.filter(t=>t!==y).forEach((t,i)=>add(y,i?2.35:-2.35,-35.7,coinFloor(t),undefined,0,'lift',t))
 }
 add(0,-5,23.1,'Quick Revive','perk',500)
 add(0,-39,12.8,'Juggernog','perk',2500)
 add(0,-35,-25,'Speed Cola','perk',3000)
 add(0,35,22.4,'Stamin-Up','perk',2000)
 add(B,37,16.4,'Double Tap','perk',2000)
 add(U,-35,27,'Mule Kick','perk',4000)
 add(0,4.9,17,'M14',undefined,500,'AR')
 add(0,-35,22.4,'MP40',undefined,1000,'SMG')
 add(B,-14,-35,'MPL',undefined,1000,'SMG')
 add(U,0,23,'Pack-a-Punch',undefined,5000,'bench')
 add(0,-18,-28,'Mystery Box','box',950)
 add(0,41,1,'Mystery Box','box',950)
 add(B,-35,17,'Mystery Box','box',950)
 add(U,39,3,'Mystery Box','box',950)
 add(B,0,21,'Substation power','power')
 add(0,0,-14,'Silver chip','chip')
 add(B,0,0,'Black chip','chip')
 add(U,37,-28,'Red chip','chip')
 add(U,0,-31,'Jackpot','encore')
}
