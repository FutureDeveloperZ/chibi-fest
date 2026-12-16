import {type Fixture,U} from '../../simulation/coin'
import {type Kit,tau,gold,brass,black,cream,red,wine,ivory,cloth,metal,lamp} from './kit'
import {Ink,inkUV} from './ink'

const oak=0x673126,leather=0x983e29,ink=0x211526
function stool(k:Kit,x:number,z:number,velvet=wine){
 const {tube}=k
 tube(x,.048,z,.276,.088,brass,metal,8,.187)
 tube(x,.393,z,.046,.648,gold,metal,6)
 tube(x,.641,z,.282,.069,gold,metal,10)
 tube(x,.735,z,.31,.129,velvet,cloth,10,.274)
}
function chair(k:Kit,u:number,v:number,angle:number,tone:number){
 const {box,oval,tube}=k
 const s=Math.sin(angle),c=Math.cos(angle)
 const x=u+s*.308,z=v+c*.308
 for(const i of [-1,1])for(const j of [-1,1]){
   box(u+i*c*.235+j*s*.198,.248,v-i*s*.235+j*c*.198,.055,.492,.055,oak,6,angle,.065*i)
 }
 tube(u,.452,v,.328,.074,brass,metal,8)
 tube(u,.514,v,.336,.095,tone,cloth,8,.32)
 for(const a of [-1,1])box(x+a*c*.215,.753,z-a*s*.215,.049,.49,.05,oak,6,angle)
 oval(x,1.021,z,.348,.347,.077,gold,metal,8,4,angle)
 oval(x,1.023,z,.303,.301,.103,tone,cloth,8,4,angle)
}
function bouquet(k:Kit,x:number,z:number,y:number){
 const {tube,box,oval}=k
 tube(x,y+.103,z,.089,.206,ivory,11,8,.14)
 tube(x,y+.2,z,.141,.026,brass,metal,8)
 for(let j=0;j<5;j++){
   const a=tau*j/5,u=x+.085*Math.cos(a),v=z+.085*Math.sin(a)
   box(u,y+.267,v,.059,.184,.043,0x458344,6,a,-.4)
   oval(u,y+.344+(j%2)*.044,v,.074,.071,.074,j%2?0xf49335:0xd33c35,cloth,5,3)
 }
}
function table(k:Kit,q:Fixture){
 const {box,tube,ring,stamp,rand}=k
 const coffee=q.style==='cafe',r=coffee?.798:.924
 tube(0,.094,0,r*.55,.169,oak,6,10,.232)
 tube(0,.463,0,.172,.684,brass,metal,10,.091)
 tube(0,.798,0,.211,.155,oak,6,10,r*.829)
 tube(0,.89,0,r,.148,gold,metal,16,r*1.04)
 tube(0,.913,0,r*1.045,.079,oak,6,16)
 tube(0,.972,0,r*.892,.032,coffee?0xf1ca92:0xb2192b,coffee?1:cloth,20)
 ring(0,.994,0,r*.832,.019,coffee?brass:gold,metal,24)
 if(coffee){
   bouquet(k,0,0,.988)
   if(q.x<0&&q.z<0||q.z>7)stamp(Ink.Spill,.1,1,-.13,.98,.68,rand()*tau,true)
   if(q.x>0)stamp(Ink.Admit,-.38,1.005,.09,.203,.13,-.31,true)
   else{
     tube(.38,1.072,.171,.089,.164,ivory,11,9)
     tube(.38,1.159,.171,.074,.008,0x371519,6,9)
   }
 }else{
   ring(0,.997,0,.55,.021,gold,metal,28)
   for(let j=0;j<12;j++){
     const a=tau*j/12
     box(.483*Math.sin(a),.996,.483*Math.cos(a),.094,.019,.062,j%2?gold:ivory,metal,a)
   }
   stamp(Ink.Reels,0,1.01,0,.495,.263,0,true)
   for(let i=0;i<4;i++){
     const a=rand()*tau
     stamp(i%2?Ink.Queen:Ink.Ace,.617*Math.cos(a),1.012+i*.001,.617*Math.sin(a),.127,.172,a,true)
   }
 }
 const start=rand()*tau
 for(let i=0;i<4;i++){
   if(i===3&&rand()<.51)continue
   const a=start+i*Math.PI/2,d=coffee?1.069:1.119
   chair(k,d*Math.sin(a),d*Math.cos(a),a,coffee?0x965035:0x902539)
 }
}
function booth(k:Kit,q:Fixture){
 const {box,oval,tube}=k
 const side=Math.sign(q.x),short=q.style==='bench',angle=q.angle??-side*Math.PI/2
 k.frame(q.x-Math.sin(angle)*(short?0:.437),0,q.z-Math.cos(angle)*(short?0:.437),angle)
 const width=short?3.68:3.912
 box(0,.183,0,width,.32,.738,black,6)
 box(0,.414,0,width,.261,.782,leather,cloth)
 box(0,.748,-.31,width,.73,.248,leather,cloth)
 for(const a of [-1,1]){
   box(a*(width/2-.066),.471,0,.128,.729,.836,oak,6)
   box(a*(width/2-.066),.815,0,.139,.061,.879,gold,metal)
 }
 for(let j=0;j<10;j++)for(let i=0;i<2;i++){
   const x=.355*(j-4.5)+.12*(i-.5)
   oval(x,.678+i*.279,-.196,.246,.184,.109,leather,cloth,6,3)
   box(x-.128,.812+i*.263,-.117,.041,.043,.029,brass,metal,0,.785)
 }
 if(short)return
 box(0,1.227,-.513,width,1.176,.161,oak,6)
 for(const y of [1.141,1.749,1.841])box(0,y,-.513,width,.061,.222,gold,metal)
 for(const a of [-1,1]){
   box(a*1.928,.944,.31,.172,1.894,1.8,black,6)
   box(a*1.928,1.923,.31,.198,.105,1.917,gold,metal)
   box(a*1.928,1.04,1.22,.216,2.04,.213,brass,metal)
   tube(a*1.928,2.15,1.22,.109,.271,cream,lamp,8)
 }
 box(0,.416,1.152,.187,.808,.149,oak,6)
 box(0,.798,1.152,1.58,.093,.673,brass,metal)
 box(0,.859,1.152,1.485,.047,.609,0x411d20,6)
 for(const a of [-1,1])tube(a*.45,.992,1.187,.065,.212,0x87a284,11,7)
 k.stamp(Ink.Ace,.23,.899,1.15,.118,.165,.44,true)
}

function bottle(k:Kit,x:number,y:number,z:number,j:number){
 const {tube}=k
 const tone=[0x29916b,0xedab46,0x944647,0x69acc9][j%4]
 const h=.172+(j%3)*.044
 tube(x,y+h/2,z,.062,h,tone,11,6,.055)
 tube(x,y+h+.054,z,.024,.122,tone,11,6)
 tube(x,y+h*.46,z,.064,.08,ivory,1,6)
}
function drinks(k:Kit,x:number,y:number,z:number){
 bottle(k,x,y,z,1);bottle(k,x+.18,y,z+.08,0)
 k.tube(x-.19,y+.094,z,.055,.188,0x9ccbcc,11,8,.081)
}
function backBar(k:Kit,q:Fixture){
 const {box,halo,text,art,stamp}=k
 box(0,1.693,-.05,q.w,3.39,.894,oak,6)
 box(0,1.891,.402,5.256,2.633,.04,0x361426,11)
 for(const u of [-2.686,-.942,.942,2.686])box(u,1.91,.541,.094,2.921,.281,brass,metal)
 for(let j=0;j<4;j++){
   const y=.906+.628*j
   box(0,y,.508,q.w,.092,.4,oak,6)
   box(0,y,.725,q.w,.034,.043,gold,metal)
   box(0,y+.558,.547,5.329,.025,.14,cream,lamp)
   for(let i=0;i<20;i++){
     if((j>1&&i>6&&i<13)||k.rand()<.22)continue
     bottle(k,(i-9.5)*.245,y+.054,.551,i+j)
   }
 }
 for(const a of [-1,1]){
   halo(a*1.64,2.79,.89,3,3.1,'#f88b33')
   for(const y of [3.3,3.52])box(0,y,0,5.77,.092,1.24,gold,metal)
 }
 box(0,2.809,.719,1.752,1.227,.044,black,11)
 art(9,0,2.818,.746,1.538,1.023)
 box(0,3.984,0,5.46,.881,.22,black,11)
 text('Bunny Bar',0,3.988,.139,4.18,.749,cream,0x57152d)
 stamp(Ink.Print,1.992,1.124,.74,.57,.655,.14)
}
function bar(k:Kit,q:Fixture){
 const {box,tube,stamp}=k
 const end=q.style==='return',w=end?q.d:q.w,d=end?q.w:q.d
 if(end)k.frame(q.x,U,q.z,Math.PI/2)
 box(0,.525,0,w,1.05,d,oak,6)
 for(let j=0;j<w*3;j++)box(.33*(j+.48)-w/2,.52,d*.5,.267,.76,.065,wine,8)
 for(const y of [.129,.86,1.012])box(0,y,0,w+.017,.066,d+.11,gold,metal)
 box(0,1.065,0,w+.07,.104,d+.199,0xf7d494,11)
 for(let j=-1;j<=1;j++)drinks(k,j*w*.346,1.119,j*.117)
 if(!end){
   for(let j=-2;j<=2;j++)if(j!==1)stool(k,j*1.159,1.014,red)
   stamp(Ink.Spill,.99,1.124,.128,1.432,.907,.31,true)
   box(-1.526,1.379,.28,.474,.554,.045,black,11,0,-.104)
   k.text('TETRA',-1.526,1.473,.307,.404,.145)
   for(let j=0;j<5;j++)box(-1.515,1.189+j*.044,.31,.26+.03*(j%2),.014,.012,cream,1)
 }else{
   stool(k,0,1.033)
   tube(.871,1.347,.128,.108,.478,gold,metal,8)
   k.oval(.871,1.61,.128,.109,.109,.109,cream,lamp)
 }
}
function island(k:Kit){
 const {tube,ring,halo,box}=k
 for(const a of [4.786,4.568,4.321])box(0,.026+(4.8-a)*.056,0,a,.05,a,a===4.568?brass:0x6b2830,cloth)
 tube(0,.536,0,1.402,.944,0x942428,8,28)
 for(const h of [.157,.913,1.049])tube(0,h,0,1.495,.069,gold,metal,28)
 tube(0,1.088,0,1.53,.067,0x59141b,11,28)
 ring(0,1.125,0,1.423,.562,wine,cloth,36)
 tube(0,1.186,0,.73,.148,0x361621,6,18)
 tube(0,1.242,0,.755,.061,gold,metal,18)
 for(let i=0;i<8;i++){
   const a=i*tau/8+.15,u=Math.sin(a),v=Math.cos(a)
   if(i!==4)stool(k,u*1.936,v*1.936,i%3?wine:0x532235)
   if(i%2)tube(1.409*u,1.817,1.409*v,.035,1.496,gold,metal,7)
   if(i!==3)drinks(k,u*1.211,1.129,v*1.211)
   bottle(k,u*.548,1.277,v*.548,i)
 }
 for(const y of [2.466,2.531,2.604])ring(0,y,0,1.551,.177,y===2.531?cream:gold,y===2.531?lamp:metal,36)
 for(let i=0;i<32;i++){
   const a=tau*i/32,b=a+tau/32
   k.quad([1.544*Math.cos(a),2.456,1.544*Math.sin(a)],[1.544*Math.cos(b),2.456,1.544*Math.sin(b)],[1.544*Math.cos(b),2.608,1.544*Math.sin(b)],[1.544*Math.cos(a),2.608,1.544*Math.sin(a)],i%4?brass:cream,i%4?metal:lamp)
 }
 halo(0,2.483,0,4.2,2.43)
}
function cocktail(k:Kit){
 const {box,tube,ring,halo}=k
 for(const a of [-1,1]){
   tube(a*.495,.41,0,.229,.824,oak,6,8,.125)
   tube(a*.495,.86,0,.61,.151,brass,metal,16)
   tube(a*.495,.95,0,.566,.057,0xf1c983,1,16)
   for(const z of [-.87,.87])chair(k,a*.51,z,z<0?Math.PI:0,wine)
 }
 box(0,.86,0,1,.137,1.221,brass,metal)
 box(0,.942,0,1,.057,1.132,0xefc387,1)
 tube(0,1.123,0,.043,.333,brass,metal)
 tube(0,1.363,0,.193,.213,cream,lamp,12,.12)
 halo(0,1.363,0,1.362,1.427)
 drinks(k,.693,.987,-.188)
}
function blackjack(k:Kit){
 const {tube,ring,box,rand}=k
 tube(0,.483,0,1.1,.94,oak,6,18,1.324)
 tube(0,.969,0,1.451,.128,gold,metal,20)
 tube(0,1.021,0,1.38,.063,wine,cloth,20)
 ring(0,1.057,0,1.209,.022,gold,metal,32)
 box(0,1.059,0,2.9,.115,.51,0x512224,6)
 box(0,1.126,0,2.87,.016,.361,gold,metal)
 for(let j=0;j<8;j++){
   const a=(j+.5)*Math.PI/4
   if(j!==4&&j!==7)stool(k,Math.sin(a)*1.694,Math.cos(a)*1.694,0x602848)
   k.stamp(j%2?Ink.Ace:Ink.Queen,.86*Math.sin(a),1.064,.86*Math.cos(a),.124,.195,rand()-.42,true)
   tube(.642*Math.sin(a),1.103,.641*Math.cos(a),.049,.096,j%2?gold:ivory,metal,6)
 }
}
function cabinets(k:Kit,q:Fixture){
 const {box,tube,halo,panel,stamp}=k
 const n=Math.round(q.w/1.31)
 for(let j=0;j<n;j++){
   const x=(j-(n-1)*.5)*1.31,id=(j+Math.floor(q.x))%4
   const dead=j===0&&q.z>-14
   box(x,.996,-.144,1.246,1.982,.958,0x76332a,6)
   box(x,.512,.336,1.074,.812,.186,0x431827,11)
   box(x,.561,.45,.508,.496,.08,black,11)
   box(x,.708,.51,.244,.048,.038,gold,metal)
   box(x,1.494,.375,1.175,.967,.147,ink,11)
   box(x,2.055,-.053,1.245,.216,1.169,0x9a4728,6)
   for(const u of [-1,1]){
     box(x+u*.588,1.183,.462,.083,1.925,.115,0xc9612a,6)
     box(x+u*.567,1.523,.529,.042,.821,.026,gold,metal)
     for(let i=0;i<5;i++)box(x+u*.584,1.272+.147*i,.553,.041,.041,.024,dead?brass:cream,dead?metal:20)
     box(x+u*.609,1.045,-.052,.044,2.109,1.065,0xb54625,6)
     box(x+u*.312,2.236,.368,.687,.139,.28,gold,metal,0,-u*.344)
   }
   box(x,2.179,.457,.989,.278,.219,0xab3424,6)
   k.text('777',x,2.18,.572,.657,.239,cream,0x812133)
   for(const y of [.132,1.077,2.009])box(x,y,.398,1.24,.068,.242,gold,metal)
   if(dead){
     box(x,1.548,.466,1.045,.729,.026,0x21182a,23)
     stamp(Ink.Split,x-.07,1.533,.489,.839,.749)
   }else panel(x,1.542,.465,1.034,.754,inkUV(Ink.Screen+id),26)
   // Sloped control deck with a stick and two staggered banks of buttons.
   box(x,.981,.681,1.191,.182,.571,0xaf4323,6)
   box(x,1.087,.687,1.041,.047,.477,black,11)
   tube(x-.315,1.197,.751,.023,.161,gold,metal,6)
   k.oval(x-.315,1.278,.751,.06,.07,.06,red,metal,7,4)
   for(let i=0;i<6;i++)tube(x+.058+.106*(i%3),1.126,.674+(i>2?.106:0),.043,.037,i%2?cream:red,dead?metal:20,6)
   if(!dead){
     halo(x,1.54,.646,1.853,1.507,id%2?'#9246fb':'#ff4426')
     stool(k,x,1.215,0x672f5a)
   }
 }
}
function lockers(k:Kit){
 const {box,stamp}=k
 for(let j=-3;j<=3;j++){
   const u=j*.747
   box(u,1.169,0,.728,2.338,.785,0x4b4250,11)
   box(u,1.164,.4,.661,2.162,.042,j===1?black:0x615769,11)
   for(const y of [.199,1.941])for(let i=0;i<3;i++)box(u,y+i*.074,.436,.367,.027,.024,black,11)
   if(j===1){
     box(u-.587,1.164,.642,.661,2.162,.056,0x615769,11,.762)
     for(const a of [-1,1])k.oval(u+a*.083,1.436,.479,.063,.23,.054,a<0?cream:ink,cloth,7,4,0,-a*.162)
   }else box(u+.224,1.254,.462,.043,.227,.064,brass,metal)
   if(j===-2)stamp(Ink.Warning,u,1.462,.461,.431,.569,.178)
 }
}
export function salon(k:Kit,q:Fixture){
 switch(q.style){
  case 'cafe':return table(k,q)
  case 'table':if(q.deck===U&&q.z>-17.5&&q.z<3&&q.x<27){table(k,q);return true}break
  case 'booth':case 'bench':return booth(k,q)
  case 'counter':case 'return':return bar(k,q)
  case 'backbar':return backBar(k,q)
  case 'island':return island(k)
  case 'cocktail':return cocktail(k)
  case 'blackjack':return blackjack(k)
  case 'arcade':return cabinets(k,q)
  case 'lockers':return lockers(k)
 }
}
