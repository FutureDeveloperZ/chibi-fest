import * as T from 'three'
import type {Station} from '../simulation/types'

/** Local +Z is the front of the station. Cards are readable from either approach. */
export function station(q:Station){
 const g=new T.Group()
 g.position.set(q.x,0,q.z)
 if(q.kind==='door'||Math.abs(q.x)>16)g.rotation.y=q.x<0?Math.PI/2:-Math.PI/2
 else if(q.z>0)g.rotation.y=Math.PI
 const boards:T.Mesh[]=[]
 function part(x:number,y:number,z:number,w:number,h:number,d:number,color:number,lit=false){
 const mat=lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.6})
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
 mesh.position.set(x,y,z)
 g.add(mesh)
 return mesh
 }
 const dark=0x142236,gray=0x516479,light=0x93adbd,amber=0xffbe48
 if(q.kind==='door'){
 part(0,1.45,0,3.96,2.9,.86,dark)
 const c=document.createElement('canvas');c.width=768;c.height=512
 const ctx=c.getContext('2d')!
 ctx.fillStyle='#273444';ctx.fillRect(0,0,768,512)
 for(let i=0;i<2;i++){
 const x=i*384
 ctx.fillStyle='#586679';ctx.fillRect(x+9,6,366,498)
 ctx.fillStyle='#344058';ctx.fillRect(x+26,25,332,458)
 ctx.fillStyle='#202b39';ctx.fillRect(x+48,50,288,92)
 ctx.fillStyle='#fe6c42';ctx.fillRect(x+54,58,276,5)
 for(let r=0;r<4;r++){ctx.fillStyle='#4c5d69';ctx.fillRect(x+55,74+r*16,274,9)}
 for(let j=0;j<13;j++){
 ctx.fillStyle=j%2?'#f3b447':'#121e2e'
 ctx.beginPath();ctx.moveTo(x+36+j*23,426);ctx.lineTo(x+59+j*23,426);ctx.lineTo(x+82+j*23,462);ctx.lineTo(x+59+j*23,462);ctx.fill()
 }
 }
 ctx.textAlign='center';ctx.fillStyle='#ebf5ff';ctx.font='900 92px sans-serif'
 ctx.fillText('GATE',192,293);ctx.fillText(q.x<0?'01':'02',576,293)
 ctx.font='bold 31px monospace';ctx.fillStyle='#ffce70';ctx.fillText('ACCESS • '+q.cost,192,352);ctx.fillText('LOCKED',576,352)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 for(const side of [-1,1]){
 const face=new T.Mesh(new T.PlaneGeometry(3.86,2.78),new T.MeshStandardMaterial({map:tex}))
 face.position.set(0,1.44,side*.44);if(side===-1)face.rotation.y=Math.PI
 g.add(face);part(side*1.92,1.45,0,.08,2.9,1,amber,true)
 part(0,2.8,side*.465,1.2,.07,.04,0xff5656,true)
 }
 }else if(q.kind==='window'){
 for(const sign of [-1,1])part(sign*1.07,1,0,.14,2.1,.34,gray)
 part(0,.16,0,2.2,.32,.3,dark);part(0,2.04,0,2.4,.13,.35,light)
 for(let i=0;i<4;i++){
 const m=part(0,.52+i*.4,0,2.22,.3,.17,i%2?0xb7724e:0x936244)
 m.rotation.z=(i%2?1:-1)*.05;boards.push(m)
 }
 }else{
 const bench=q.kind==='bench',accent=bench?0xff59d5:0x5affec
 part(0,.57,0,1.5,1.1,.74,dark);part(0,1.14,0,1.6,.13,.85,gray)
 part(0,1.46,-.25,1.44,.54,.15,light)
 for(let i=0;i<4;i++)part(0,.2+i*.2,.38,1.19,.085,.03,gray)
 for(const side of [-1,1])part(side*.66,.64,.395,.04,.74,.04,accent,true)
 part(0,1.76,-.25,1.5,.06,.17,accent,true)
 }
 return {group:g,update(next:Station){g.visible=!next.open;boards.forEach((m,i)=>m.visible=i<next.boards)}}
}
