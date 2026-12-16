import {planter} from './sun'
import {U} from '../../simulation/coin'
import {type Kit,type XYZ,gold,brass,black,cream,wine,ivory,lamp,metal,cloth} from './kit'

// Gilt newels and red runners are continuous through the half landing. The
// front and return stair pitches match the surfaces sampled in coin-path.
function newel(k:Kit,x:number,y:number,z:number){
 const {tube,oval,halo}=k
 tube(x,y+.55,z,.149,1.1,ivory,11,8,.123)
 for(const h of [.11,.24,.93,1.02])tube(x,y+h,z,h===.11?.225:.178,.097,gold,metal,8)
 oval(x,y+1.19,z,.145,.166,.145,cream,lamp,8,4)
 halo(x,y+1.18,z,1.39,1.44,'#ffb342')
}
function flight(k:Kit,width:number,rise:number,openFront=false){
 const {box,quad}=k
 const n=16,h=3/n,d=5/n,w=width/2
 for(let j=0;j<n;j++){
   const y=rise+j*h,z=-(j+.5)*d
   box(0,y+h*.5,z,width,h+.005,d+.006,ivory,11)
   box(0,y+h*.5+.012,z+.009,width-.82,h+.024,d+.009,wine,cloth)
   box(0,y+h+.012,z+d*.5,width-.78,.018,.043,brass,metal)
   for(const a of [-1,1])box(a*(w-.57),y+h+.027,z,.047,.012,d+.006,gold,metal)
 }
 for(const a of [-1,1]){
   const u=a*(w-.149),rail=a*(w-(openFront?.19:.378)),ground=rise>0?-.25:-.1
   quad([u,ground,0],[u,ground,-5],[u,rise+3,-5],[u,rise,0],0x4b151d,8)
   for(const [offset,breadth,depth,col] of [[.03,.27,.4,ivory],[.19,.077,.415,gold],[.82,.057,.082,brass],[1,.087,.137,gold]]){
     // Terminate the front balustrade at the solid cheek of the landing.
     const end=openFront&&offset>.5?1.75:5,top=rise+offset+end*.6
     const mid=offset>.5?rail:u
     for(const s of [-1,1]){
       const x=mid+s*depth/2,y=rise+offset
       quad([x,y,0],[x,y+breadth,0],[x,top+breadth,-end],[x,top,-end],col,metal)
     }
     const y=rise+offset+breadth
     quad([mid-depth/2,y,0],[mid+depth/2,y,0],[mid+depth/2,top+breadth,-end],[mid-depth/2,top+breadth,-end],col,metal)
   }
   for(let j=1;j<8;j++){
     const v=j/8
     if(!openFront||5*v<1.75)box(rail,rise+3*v+.58,-5*v,.064,.87,.064,gold,metal)
   }
   newel(k,rail,rise,0)
   if(!openFront)newel(k,rail,rise+3,-5)
 }
}
export function grandStair(k:Kit){
 const {frame,box,tube,text,art,halo,poster}=k
 frame(0,0,-6.5)
 flight(k,7,0,true)
 frame(0,0,-14.5)
 box(0,1.49,0,7,3,6,wine,cloth)
 for(const a of [-1,1]){
   box(a*3.23,3,.1,.06,.025,5.8,gold,metal)
   // The balcony fascia runs along both legs of the corner. Seal the
   // return all the way to its slab, including the wedge above the treads.
   box(a*6,2.979,3,5.042,6.044,.29,0x511525,8)
   for(const y of [5.042,5.181])box(a*6,y,2.839,5.036,.054,.059,gold,metal)
   for(let j=0;j<4;j++){
     const x=a*(3.613+j*.92),h=1.994-j*.552
     box(x,5.042-h/2,2.826,.088,h,.071,brass,metal)
   }
   // Fill the full height beneath the two overhanging gallery corners.
   box(a*3.5,2.984,4.617,.29,6.017,3.326,0x541525,8)
   frame(a*3.5,0,-9.875,-a*Math.PI/2)
   for(const u of [-1.525,1.525]){
     box(u,3,.166,.143,5.827,.156,brass,metal)
     for(const y of [2.61,5.214])box(u,y,.196,.222,.125,.221,gold,metal)
   }
   for(const y of [2.539,5.227])box(0,y,.163,3.137,.093,.06,gold,metal)
   box(0,3.924,.19,1.827,1.319,.061,brass,metal)
   box(0,3.924,.239,1.731,1.229,.066,black,11)
   art(9,0,3.924,.281,1.705,1.137)
   frame(3.5*a,0,-14.5,-a*Math.PI/2)
   flight(k,6,3)
   frame(0,0,-14.5)
 }
 // The backstage descent lies below the north end of the Sky Club.
 frame(0,0,-22.5,Math.PI)
 flight(k,6.4,0)
 frame(0,0,-17.5)
 box(0,6.41,-1.87,6.98,.22,3.84,black,11)
 for(const a of [-1,1]){
   box(a*3.25,6.07,-1.87,.31,.7,3.84,black,11)
   box(a*5.93,6,0,5.57,11.85,.33,0x671c25,8)
   for(const x of [3.24,8.49]){
     box(a*x,6,.13,.38,11.74,.37,0x331519,6)
     for(const y of [3.19,5.89,9.66,11.49])box(a*x,y,.17,.55,.18,.52,gold,metal)
     for(const off of [-.112,.112])box(a*x+off,8.5,.338,.052,5.26,.076,gold,metal)
   }
   for(let i=0;i<10;i++){
     tube(a*(3.72+i*.457),8.88,.17,.273,5.97,i%2?wine:0x791930,cloth,8)
   }
   poster(a<0?0:1,a*5.902,8.61,.51,4.44)
   for(const h of [6.15,11.14])box(a*5.85,h,.32,4.83,.192,.57,gold,metal)
   halo(a*5.9,10.95,.89,3.2,1.57)
 }
 box(0,9.14,0,6.44,5.55,.35,0x301221,8)
 for(const y of [6.43,7.54,11.42])box(0,y,.12,6.3,.136,.44,gold,metal)
 text('Tetra Hall',0,6.98,.258,4.58,.883)
 for(let j=-8;j<=8;j++){
   const h=2.81-Math.abs(j)*.19
   box(.29*j,7.67+h/2,.259,.116,h,.15,j%2?brass:gold,metal)
 }
 box(0,9.12,.399,2.434,2.434,.15,gold,metal,0,.785)
 box(0,9.12,.489,2.27,2.27,.15,black,11,0,.785)
 art(9,0,9.136,.58,2.34,1.56)
 for(const a of [-1,1]){
   frame(9.15*a,U,-14.5,-a*Math.PI/2)
   for(const u of [-2.81,2.81]){
     tube(u,5.319,0,.046,1.24,gold,metal,6)
   }
   box(0,4.331,0,5.95,1.025,.228,black,11)
   for(const h of [3.802,4.863])box(0,h,0,6,.088,.31,gold,metal)
   for(const u of [-2.88,2.88])box(u,4.33,0,.12,1.046,.335,gold,metal)
   for(const f of [-1,1]){
     frame(9.15*a,U,-14.5,f*Math.PI/2)
     text(a<0?'Bunny Bar':'Arcade',0,4.373,.123,4.74,.719)
     for(let j=-8;j<=8;j++)box(j*.323,3.943,.166,.065,.065,.061,cream,lamp)
   }
 }
}

// Curved runner with a plaster spandrel and a matching curved outer wall.
// The clear width at the top lines up with the openings in the balcony.
export function curvedStairs(k:Kit,a:number){
 const {box,quad,frame,halo,tube,text}=k
 const point=(j:number,r:number,y:number):XYZ=>[a*(14.5+Math.sin(j*Math.PI/60)*r),y,3+Math.cos(j*Math.PI/60)*r]
 frame(0,0,0)
 for(let i=0;i<30;i++){
   const h=(i+1)*.2
   function tread(inner:number,outer:number,height:number,col:number,kind:number){
     quad(point(i,inner,height),point(i,outer,height),point(i+1,outer,height),point(i+1,inner,height),col,kind)
     quad(point(i,inner,height-.201),point(i,outer,height-.201),point(i,outer,height),point(i,inner,height),col,kind)
   }
   tread(5,5.38,h,ivory,11)
   tread(8.42,8.8,h,ivory,11)
   tread(5.38,8.42,h,wine,cloth)
   for(const r of [5.49,8.28])quad(point(i,r,h+.014),point(i,r+.048,h+.014),point(i+1,r+.048,h+.014),point(i+1,r,h+.014),gold,metal)
   quad(point(i,5.37,h+.021),point(i,8.43,h+.021),point(i+.1,8.43,h+.021),point(i+.1,5.37,h+.021),brass,metal)
   for(const r of [5,8.8]){
     quad(point(i,r,-.36),point(i+1,r,-.36),point(i+1,r,h),point(i,r,h),0x441621,8)
     const rail=r===5?5.133:8.774
     const [x,y,z]=point(i,rail,h+.409)
     box(x,y,z,.072,1.04,.072,gold,metal)
     for(const offset of [.068,.76,.91,-.199]){
       const b=h+offset
       quad(point(i,rail,b),point(i+1,rail,b+.2),point(i+1,rail,b+.285),point(i,rail,b+.085),gold,metal)
       quad(point(i,rail-.076,b+.086),point(i+1,rail-.076,b+.286),point(i+1,rail+.076,b+.286),point(i,rail+.076,b+.086),gold,metal)
     }
   }
   // Curved, floor-to-ceiling window bays. Gilt mullions track the run of
   // the stair and leave the skyline visible through the outside railing.
   quad(point(i,9.12,-.6),point(i+1,9.12,-.6),point(i+1,9.12,h+.67),point(i,9.12,h+.47),0x45141c,8)
   quad(point(i,9.12,h+.47),point(i+1,9.12,h+.67),point(i+1,9.12,11.94),point(i,9.12,11.94),0x311831,27,[i/30,0,(i+1)/30,1])
   const arch=(j:number)=>9.53+Math.sin((j%6)*Math.PI/6)*1.42
   for(const offset of [.12,.26]){
     const y=arch(i)+offset,z=arch(i+1)+offset
     quad(point(i,9.035,y),point(i+1,9.035,z),point(i+1,9.035,z+.062),point(i,9.035,y+.062),gold,metal)
   }
   if(i%6===0){
     const [x,,z]=point(i,9.063,h)
     tube(x,(11.93+h)/2,z,.156,11.93-h,0x361723,6,8)
     for(const y of [h+.578,9.48,9.672,11.35])tube(x,y,z,.205,.097,gold,metal,8)
   }
   for(const y of [h+.22,h+.46])quad(point(i,9.035,y),point(i+1,9.035,y+.2),point(i+1,9.035,y+.27),point(i,9.035,y+.07),brass,metal)
   if(i%6===3){
     const [x,,z]=point(i,8.967,h)
     tube(x,h+2.1,z,.102,.72,0xffb04b,lamp,8)
     tube(x,h+2.11,z,.027,2.948,brass,metal,6)
     for(const y of [h+1.72,h+2.48])tube(x,y,z,.18,.103,gold,metal,8)
     halo(x,h+2.1,z,2.6,3.1)
   }
 }
 // Close the ends of the glazed wall. The last bay overlaps the short
 // return wall at the head of the flight, including below the upper slab.
 frame(a*23.562,0,3)
 box(0,5.933,0,.319,12.058,.361,0x321622,6)
 for(const h of [6.137,6.717,9.524,9.76,11.49,11.69])box(0,h,0,.398,.117,.436,gold,metal)
 for(const x of [-.097,.097])box(x,9.138,-.183,.038,5.031,.051,gold,metal)
 box(.371*a,2.866,0,.862,6.288,.287,0x521523,8)
 frame(0,0,0)
 for(const j of [0,30])for(const r of [5.172,8.768])newel(k,...point(j,r,j*.2))
 // Close the little bay inside the arc and run a matching gold fascia around it.
 for(let j=0;j<15;j++){
   const c:XYZ=[a*14.5,5.947,3]
   quad(c,point(j*2,5.006,5.947),point(j*2+2,5.006,5.947),c,0x321820,6)
   for(const r of [4.72,4.95]){
     quad(point(j*2,r,5.968),point(j*2+2,r,5.968),point(j*2+2,r+.069,5.968),point(j*2,r+.069,5.968),gold,metal)
   }
   quad(point(j*2,4.97,-.1),point(j*2+2,4.97,-.1),point(j*2+2,4.97,6),point(j*2,4.97,6),0x44121f,8)
   for(const y of [5.46,5.863])quad(point(j*2,4.978,y),point(j*2+2,4.978,y),point(j*2+2,4.978,y+.083),point(j*2,4.978,y+.083),brass,metal)
 }
 // A planted inset behind the balustrade covers the unused inside radius.
 frame(a*14.5,U,3)
 for(const [u,z,r] of [[1,1,1.72],[2.4,1.1,1.28],[1.17,2.5,1.09],[3.69,.856,.879],[.896,3.72,.85]]){
   planter(k,a*u,-.059,z,r)
 }
 frame(a*21.4,U,2.73)
 for(const x of [-1.7,1.7])tube(x,4.42,0,.035,3.08,gold,metal,6)
 box(0,3.1,0,3.8,.74,.16,black,11)
 for(const h of [2.718,3.482])box(0,h,0,3.855,.043,.199,gold,metal)
 for(const rot of [0,Math.PI]){
   frame(a*21.4,U,2.73,rot)
   text(a<0?'A  •  Bunny Bar':'B  •  Arcade',0,3.1,.089,3.76,.697)
 }
}
