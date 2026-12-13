import * as T from 'three'

/** Elevated light rail over the central avenue. The piers sit within the existing city footprints. */
export function transit(scene:T.Scene){
 const root=new T.Group()
 scene.add(root)
 const metal=new T.MeshStandardMaterial({roughness:.45,metalness:.24})
 const glow=new T.MeshBasicMaterial({toneMapped:false})
 const cube=new T.BoxGeometry(),stamp=new T.Object3D()
 function group(name:string){
 const parent=new T.Group();parent.name=name;root.add(parent)
 const parts:{m:T.Matrix4,color:number,lit:boolean}[]=[]
 function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,lit=false,tilt=0){
 stamp.position.set(x,y,z);stamp.rotation.x=tilt;stamp.scale.set(w,h,d);stamp.updateMatrix()
 parts.push({m:stamp.matrix.clone(),color,lit})
 }
 function finish(){
 for(const lit of [false,true]){
 const entries=parts.filter(v=>v.lit===lit)
 const mesh=new T.InstancedMesh(cube,lit?glow:metal,entries.length)
 entries.forEach(({m,color},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(color))})
 mesh.castShadow=mesh.receiveShadow=!lit
 parent.add(mesh)
 }
 return parent
 }
 return {box,finish}
 }
 const {box,finish}=group('Skyline • Lantern Line')
 const shell=0xe3ebf5,ink=0x26334a,lake=0x347996,neon=0x8cffff
 for(const sign of [-1,1]){
 box(0,6.3,sign*7,1.4,6.4,1.2,shell)
 box(0,6.3,sign*7,1.46,5.9,.4,lake)
 box(0,8.15,sign*5.65,1.28,3.6,.6,shell,false,-sign*.84)
 box(0,9,sign*7,2.7,.35,3.7,ink)
 box(sign*1.36,9.54,0,.15,.82,24,ink)
 box(sign*1.45,9.59,0,.04,.14,23.9,neon,true)
 for(let k=-11;k<=11;k++){
 box(sign*1.31,10.48,k,.1,1.07,.066,lake)
 box(sign*1.31,9.17,k,.18,.34,.68,k%3?0xff8d58:shell)
 }
 box(sign*1.31,11,0,.1,.1,23,lake)
 box(sign*.68,10,0,.18,.2,24,ink)
 }
 box(0,9.5,0,2.65,.85,24,shell)
 for(let k=-5;k<=5;k++)box(0,9.01,k*2,1.7,.09,.18,0xffedb9,true)
 const arch=finish()
 const sign=document.createElement('canvas')
 sign.width=1024;sign.height=176
 const ctx=sign.getContext('2d')!
 ctx.fillStyle='#071d42';ctx.fillRect(0,0,1024,176)
 ctx.fillStyle='#20c7cb';ctx.fillRect(0,0,171,176)
 ctx.fillStyle='#fff';ctx.font='italic 900 110px sans-serif';ctx.fillText('07',9,125)
 ctx.font='bold 70px sans-serif';ctx.fillText('LANTERN LINE',200,103)
 ctx.fillStyle='#81faff';ctx.font='bold 23px sans-serif';ctx.fillText('C H I B I   F E S T     /     C E N T R A L    A V E N U E',207,148)
 for(let i=0;i<3;i++){const x=840+i*54;ctx.fillStyle=i===0?'#ff4979':'#ffe284';ctx.beginPath();ctx.moveTo(x,40);ctx.lineTo(x+42,88);ctx.lineTo(x,136);ctx.lineTo(x-31,136);ctx.lineTo(x+11,88);ctx.lineTo(x-31,40);ctx.fill()}
 const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const art=new T.MeshBasicMaterial({map})
 for(const side of [-1,1]){
 const board=new T.Mesh(new T.PlaneGeometry(10,1.72),art)
 board.position.set(side*1.51,8.5,0);board.rotation.y=side*Math.PI/2;arch.add(board)
 }
 const arches=[-263,-163,-63,63,163,263].map(x=>{
 const gate=arch.clone();gate.position.x=x;root.add(gate);return gate
 })
 arch.removeFromParent()
 const train=group('Express')
 for(let car=-1;car<2;car++){
 const z=car*5.9
 train.box(0,11.2,z,2.18,2.18,5.7,shell)
 for(const side of [-1,1]){
 train.box(side*1.1,11.34,z,.05,1.1,5.65,ink)
 train.box(side*1.1,10.58,z,.05,.26,5.65,0xf54885)
 for(let k=-2;k<=2;k++)train.box(side*1.14,11.36,z+k,.05,.77,.82,0xffc97c,true)
 }
 train.box(0,12.36,z,1.7,.27,4.85,lake)
 }
 const express=train.finish()
 return (t:number,c:T.Camera)=>{
 let closest=arches[0]
 for(const gate of arches){
 const x=Math.abs(gate.position.x-c.position.x)
 gate.visible=x<165&&Math.abs(c.position.z)<120&&!(x<3&&c.position.y>6&&c.position.y<15)
 if(x<Math.abs(closest.position.x-c.position.x))closest=gate
 }
 express.position.set(closest.position.x,0,((t*6+9)%58)-29)
 express.visible=closest.visible&&Math.abs(express.position.z)<18
 }
}
