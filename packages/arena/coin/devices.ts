import * as T from 'three'
import type {Match,Station} from '../../simulation/types'
import {footprint} from '../../simulation/coin'
import {type Kit,metal,lamp,brass,gold,cream,black,wine,steel,mint,red,tau} from './kit'
import {Ink} from './ink'
import {faces,nearby} from './doors'

const shades:Record<string,number>={
 'Quick Revive':0x178ed4,Juggernog:0xb52825,'Double Tap':0xcc6925,
 'Speed Cola':0x249752,'Stamin-Up':0xd79419,'Mule Kick':0x388562
}
const tokenColors=[0xe3efff,0x24192e,0xd41f34]

function cooler(k:Kit,q:Station){
 const {box,tube,text,stamp,halo}=k
 const tone=shades[q.name!]
 box(0,1.126,0,1.205,2.232,.838,tone,11)
 box(0,1.18,.417,1.059,1.739,.079,black,11)
 for(const y of [.146,.36,1.93,2.26])box(0,y,0,1.286,.087,.935,brass,metal)
 for(const x of [-.54,.54])box(x,1.17,.46,.045,1.49,.052,cream,q.name==='Quick Revive'?lamp:20)
 box(-.114,1.201,.466,.651,1.05,.044,tone,11)
 for(let j=0;j<3;j++){
   box(-.114,.886+j*.339,.527,.648,.038,.192,brass,metal)
   for(let f=0;f<4;f++){
     const x=-.35+f*.157,y=.932+j*.342
     tube(x,y+.079,.538,.049,.197,j===1?mint:0xfca63b,11,6,.052)
     tube(x,y+.201,.538,.024,.079,cream,metal,6)
   }
 }
 for(let j=0;j<4;j++)box(.329,1.099+j*.154,.488,.107,.069,.051,j===2?red:mint,j===2?lamp:20)
 box(0,.463,.484,.824,.189,.063,steel,11)
 box(0,.48,.527,.738,.101,.033,black)
 box(0,2.104,.466,1.295,.318,.054,brass,metal)
 text(q.name!,0,2.104,.497,1.259,.287,0xfff4d2,tone)
 text(q.cost+' PTS',.06,.743,.492,.73,.174)
 if(q.name!=='Quick Revive')stamp(Ink.Split,-.152,1.37,.644,.572,.704)
 halo(0,2.126,.574,2.678,1.462,'#'+tone.toString(16).padStart(6,'0'))
}

function coin(k:Kit,tone:number){
 const {tube,box}=k
 tube(0,0,0,.439,.089,tone,11,36)
 for(const a of [-1,1]){
   tube(0,a*.047,0,.354,.029,gold,metal,36)
   tube(0,a*.065,0,.302,.027,tone,11,36)
   for(let j=0;j<12;j++){
     const r=tau*j/12
     box(.395*Math.sin(r),.048*a,.395*Math.cos(r),.068,.022,.074,cream,lamp,r)
   }
   const f=a
   k.quad([-.226,.085*a,f*.102],[.226,.085*a,f*.102],[.226,.085*a,-f*.102],[-.226,.085*a,-f*.102],0xffffff,17,k.label('777',cream,black))
 }
}

export function machines(k:Kit,s:Match){
 const {frame,part,box,tube,art,text,halo,stamp,ring}=k
 const change:((match:Match,t:number,eye:T.Vector3)=>void)[]=[]
 const chips=s.stations.flatMap((q,i)=>q.device==='chip'?[i]:[])
 for(const [i,q] of s.stations.entries()){
   const size=footprint(q)
   if(!size||q.kind==='door'||q.kind==='window')continue
   const [w,d]=size,y=q.deck!,a=faces(q)
   frame(q.x,y,q.z,a)
   if(q.device==='perk'){cooler(k,q);continue}
   if(q.device==='chip'){
     const tone=tokenColors[chips.indexOf(i)]
     // Each label is smaller than its solid enamel backing. The reverse side
     // cannot bleed through the pedestal when approached from an angle.
     tube(0,.136,0,.521,.223,brass,metal,12,.474)
     box(0,.546,0,.904,.629,.904,black,11)
     for(const h of [.268,.817])box(0,h,0,.966,.089,.966,gold,metal)
     tube(0,.895,0,.437,.081,cream,lamp,24)
     ring(0,.054,0,1.182,.039,gold,metal,32)
     for(let face=0;face<4;face++){
       frame(q.x,y,q.z,a+face*Math.PI/2)
       box(0,.543,.458,.869,.333,.054,brass,metal)
       text(q.name!,0,.543,.489,.827,.277)
     }
     frame(q.x,y,q.z,a)
     halo(0,1.366,0,2.58,2.58,'#ffba54')
     frame(0,0,0,0,true)
     coin(k,tone)
     const disc=part()
     disc.position.set(q.x,y+1.66,q.z)
     disc.rotation.order='YXZ';disc.rotation.x=Math.PI/2
     change.push((match,t,eye)=>{
       disc.visible=!match.stations[i].open&&nearby(q,eye)
       disc.rotation.y=t*1.41
       disc.position.y=y+1.663+Math.sin(t*2.17)*.095
     })
   }else if(q.device==='trap'){
     tube(0,.52,0,.131,.98,black,11,8)
     tube(0,.131,0,.31,.183,brass,metal,8,.203)
     box(0,1.083,0,w,.405,d,black,11)
     for(const h of [.907,1.24])box(0,h,0,w+.043,.052,d+.04,brass,metal)
     tube(0,1.314,0,.129,.111,mint,20,10)
     box(0,1.097,.228,.833,.279,.068,brass,metal)
     text(q.name!,0,1.097,.267,.803,.228,cream)
     box(0,.682,0,.024,.32,.258,brass,metal)
     frame(0,0,0,0,true)
     tube(0,0,0,.138,.12,red,lamp,10)
     const cap=part()
     cap.position.set(q.x,y+1.33,q.z)
     change.push((match,t,eye)=>{
       const state=match.stations[i]
       cap.visible=nearby(q,eye,19)&&(state.cooldownUntil??0)>match.tick
     })
   }else if(q.device==='power'){
     box(0,1.057,0,w,2.108,d,steel,11)
     box(0,1.077,.389,1.36,1.898,.103,black,11)
     text('POWER',0,1.823,.458,1.259,.292,mint)
     for(const f of [-1,1]){
       box(.55*f,1.058,.468,.125,1.082,.074,mint,20)
       box(f*.32,1.078,.462,.076,1.048,.088,brass,metal)
     }
     stamp(Ink.Warning,0,.376,.454,.45,.492,.085)
     frame(0,0,0,0,true)
     for(const f of [-1,1])box(f*.249,.256,0,.063,.639,.075,steel,metal)
     box(0,.563,0,.666,.146,.158,red,metal)
     const lever=part()
     lever.position.set(q.x,y+1.077,q.z+.562)
     change.push((match,t,eye)=>{
       const now=match.stations[i]
       lever.visible=nearby(q,eye)
       const fraction=now.open?(!t||now.openedAt===undefined?1:T.MathUtils.smoothstep(match.tick-now.openedAt,0,19)):0
       lever.rotation.x=.349+fraction*2.47
     })
   }else if(q.device==='box'){
     box(0,.457,0,w,.731,d,0x75432b,6)
     for(const h of [.173,.78])box(0,h,0,w+.046,.114,d+.076,brass,metal)
     for(const f of [-1,1])box(f*.82,.516,0,.148,.723,d+.096,black,11)
     text('?    ?    ?',0,.5,.426,1.337,.34,0xffe67a)
     box(0,.837,0,w-.1,.051,d-.091,cream,lamp)
     halo(0,.841,0,3.56,1.7)
     frame(0,0,0,0,true)
     box(0,.085,.41,w,.21,d,0x88442b,6)
     for(const f of [-1,1])box(f*.819,.085,.41,.144,.234,d+.041,brass,metal)
     const lid=part()
     lid.rotation.order='YXZ';lid.rotation.y=a
     lid.position.set(q.x-.41*q.normal!.x,y+.869,q.z-.41*q.normal!.z)
     change.push((match,t,eye)=>{
       lid.visible=nearby(q,eye)
       const age=match.tick-(match.stations[i].openedAt??-600)
       lid.rotation.x=-1.41*T.MathUtils.smoothstep(age,0,16)*(1-T.MathUtils.smoothstep(age,75,112))
     })
   }else if(q.device==='encore'||q.kind==='bench'){
     const finale=q.device==='encore',accent=finale?gold:0xff8dee
     box(0,1.192,0,w,2.318,d,black,11)
     box(0,1.216,.602,w-.28,1.776,.139,wine,11)
     for(const f of [-1,1]){
       box(f*1.18,1.164,.618,.132,2.291,.143,brass,metal)
       for(let j=0;j<9;j++)box(f*1.18,.261+.218*j,.706,.076,.081,.045,accent,lamp)
     }
     box(0,.825,.687,2.206,.113,.361,gold,metal)
     box(0,.417,.68,1.19,.314,.036,black)
     box(0,2.161,.718,2.581,.478,.089,brass,metal)
     text(finale?'JACKPOT':'PACK-A-PUNCH',0,2.16,.766,2.507,.424,accent)
     if(finale){
       for(const [j,index] of chips.entries()){
         const x=(j-1)*.684
         box(x,1.363,.702,.607,.745,.12,black,11)
         frame(0,0,0,0,true);coin(k,tokenColors[j])
         const token=part()
         token.scale.setScalar(.635);token.position.set(q.x+x,y+1.363,q.z+.82)
         token.rotation.x=Math.PI/2
         change.push((match,t,eye)=>{token.visible=match.stations[index].open&&nearby(q,eye)})
         frame(q.x,y,q.z,a)
       }
       text('3 CHIPS',0,.436,.707,1.09,.243)
     }else{
       box(0,1.352,.67,1.957,.764,.137,black)
       for(let j=-3;j<=3;j++)box(j*.23,1.346,.748,.113,.596,.093,accent,20)
       text('5000 PTS',0,.435,.713,1.11,.23)
     }
     halo(0,2.27,.774,3.575,1.465,finale?'#ffab45':'#fd6dbc')
     if(finale){
       // Ornate Art-Deco rear monument facade (directly greets players exiting the Lift onto Moon Stage!).
       frame(q.x,y,q.z,a+Math.PI)
       box(0,1.216,.61,w-.26,1.86,.10,wine,11)
       for(const f of [-1,1]){
         box(f*1.18,1.18,.63,.14,2.28,.12,brass,metal)
         box(f*1.04,1.34,.68,.045,1.02,.04,accent,lamp)
         box(f*.72,.42,.67,.34,.34,.04,gold,metal,0,Math.PI/4)
       }
       for(const h of [.14,.76,1.94,2.30])box(0,h,.63,w+.06,.08,.12,gold,metal)
       box(0,1.34,.66,1.62,1.08,.04,black,11)
       art(9,0,1.34,.69,1.50,1.0)
       text('MOON STAGE  •  ENCORE',0,2.14,.69,2.38,.36,accent,0x270c1b)
       halo(0,1.65,.85,3.2,2.0,'#ffbe5c')
     }
   }else{
     // Blue wall-buy kiosk.
     box(0,1.026,0,w,1.792,d,black,11)
     for(const h of [.166,.918,1.922])box(0,h,0,w+.06,.043,d+.046,0x6cd5ff,lamp)
     text(q.name!,0,1.563,.204,1.456,.45,0x87dbff)
     text(q.cost+' PTS',0,1.151,.204,.957,.239)
     art(9,0,.547,.196,.833,.554)
     halo(0,1.7,.398,3.04,1.25,'#5cb6ff')
   }
 }
 return (match:Match,t:number,eye:T.Vector3)=>{for(const apply of change)apply(match,t,eye)}
}
