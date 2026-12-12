import * as T from 'three'
import {createArena} from '../arena'
import {loadCharacter,type Character} from '../characters'
import type {Match,GameEvent,Point} from '../simulation/types'
import type {Profile} from '../progression'
import {firstPerson} from './perspective'
import type {Controls} from './input'
import {light,cosmetic,disposeTree} from './stage'

function marker(name:string,color:string){
 const c=document.createElement('canvas');c.width=256;c.height=64
 const g=c.getContext('2d')!
 g.fillStyle='#0b1638ee';g.beginPath();g.roundRect(1,1,254,62,16);g.fill()
 g.font='bold 37px sans-serif';g.textAlign='center';g.fillStyle=color;g.fillText(name,128,45,238)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const m=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
 m.scale.set(2.15,.54,1);return m
}
function ring(size:number,color:number){
 const m=new T.Mesh(new T.RingGeometry(size-.06,size,48),new T.MeshBasicMaterial({color,side:T.DoubleSide}))
 m.rotation.x=-Math.PI/2;return m
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export class Field{
 scene=new T.Scene()
 cam=new T.PerspectiveCamera(43,1,.15,500)
 private sun=light(this.scene)
 private actors=new Map<number,Character>()
 private pending=new Set<number>()
 private marks=new Map<number,T.Group>()
 private disposed=false
 private t=0
 private shock=0
 private cube=new T.Mesh(new T.BoxGeometry(.65,.65,.65),new T.MeshStandardMaterial({color:0xffed45,emissive:0xffa000,emissiveIntensity:.65}))
 private loot=new Map<string,T.Sprite>()
 private stations:T.Group[]=[]
 private zone=ring(1,0x72edff)
 private shots=new T.InstancedMesh(new T.SphereGeometry(.105,7,5),new T.MeshBasicMaterial({color:0xffef87}),512)
 private burst=new T.InstancedMesh(new T.OctahedronGeometry(.09),new T.MeshBasicMaterial(),320)
 private particles:{x:number,z:number,born:number,color:number}[]=[]
 private matrix=new T.Matrix4()
 private fx:T.Group
 constructor(s:Match,private slot:number,private prefs:Profile,private controls:Controls){
 createArena(this.scene,s)
 this.scene.add(this.sun.target,this.shots,this.cube,this.burst,this.zone)
 this.shots.frustumCulled=this.burst.frustumCulled=false
 this.fx=cosmetic(prefs);this.scene.add(this.fx)
 const a=this.sun.shadow.camera
 a.left=a.bottom=-16;a.right=a.top=16;a.far=60;a.updateProjectionMatrix()
 this.cube.add(new T.LineSegments(new T.EdgesGeometry(this.cube.geometry),new T.LineBasicMaterial({color:0xffffdd})))
 this.cube.visible=s.mode==='cube_chase'||s.mode==='strike'
 this.zone.visible=s.mode==='royale'
 for(const pt of s.sites){const m=ring(3.2,0xff8f76);m.position.set(pt.x,.06,pt.z);this.scene.add(m)}
 for(const q of s.stations){
 const g=new T.Group(),door=q.kind==='door'
 const m=new T.Mesh(new T.BoxGeometry(door?1:1.2,door?2.9:1.4,door?4:.6),new T.MeshStandardMaterial({color:door?0xe65666:0x29a0ca}))
 m.position.y=door?1.45:.7;g.position.set(q.x,0,q.z)
 const tag=marker(q.kind.toUpperCase()+(q.cost?' '+q.cost:''),'#a9fffc')
 tag.position.y=1.8;g.add(m,tag);this.stations.push(g);this.scene.add(g)
 }
 }
 async actor(id:number,character:string){
 if(this.actors.has(id)||this.pending.has(id))return
 this.pending.add(id)
 try{
 const actor=await loadCharacter(character)
 if(this.disposed){actor.dispose();return}
 actor.root.scale.setScalar(.82)
 this.actors.set(id,actor);this.scene.add(actor.root)
 }finally{this.pending.delete(id)}
 }
 async prepare(s:Match){
 await Promise.all(s.players.filter(p=>p.id===this.slot||s.mode!=='royale').map(p=>this.actor(p.id,p.character)))
 }
 event(e:GameEvent){
 if(e.type==='hit'&&e.target===this.slot&&this.prefs.shake)this.shock=.16
 if(['hit','death','dash','blast','pickup','skill'].includes(e.type)){
 this.particles.push({x:e.x,z:e.z,born:this.t,color:e.type==='dash'?0x44ffff:0xffbe47})
 if(this.particles.length>32)this.particles.shift()
 }
 }
 draw(r:T.WebGLRenderer,s:Match,dt:number){
 this.t+=dt;const t=this.t,me=s.players[this.slot],h=me.height
 const shake=Math.sin(t*110)*this.shock
 this.shock*=Math.exp(-16*dt)
 const fp=firstPerson(s.mode)&&!h&&!this.controls.overview&&me.hp>0
 this.cam.fov=fp?74:43
 this.cam.aspect=innerWidth/innerHeight;this.cam.updateProjectionMatrix()
 const zoom=this.cam.aspect<1?1.45:1
 this.cam.position.set(me.x+shake,16*zoom+h,me.z+11*zoom)
 this.cam.lookAt(me.x,0,me.z)
 if(fp){
 const yaw=this.controls.yaw, pitch=this.controls.pitch
 this.cam.position.set(me.x+shake,1.48+.028*Math.sin(t*10)*Math.min(1,Math.hypot(me.vx,me.vz)),me.z)
 this.cam.lookAt(me.x+Math.sin(yaw),1.48+Math.tan(pitch),me.z-Math.cos(yaw))
 }
 this.sun.position.set(me.x+8,16,me.z+9);this.sun.target.position.set(me.x,0,me.z)
 this.fx.position.set(me.x,h,me.z);this.fx.visible=me.hp>0&&!fp
 for(const p of s.players){
 const show=p.id===this.slot?!fp:distance(p,me)<(fp?65:26)&&(!p.height||p.height!==60)
 const a=this.actors.get(p.id)
 if(!a){if(show)void this.actor(p.id,p.character).catch(()=>{});continue}
 const ally=p.team===me.team
 const color=p.id===this.slot?0xffff7a:ally?0x52f6ff:this.prefs.contrast?0xff922b:0xff4078
 let g=this.marks.get(p.id)
 if(!g){
 g=new T.Group()
 const tag=ring(.67,color)
 const bar=new T.Mesh(new T.PlaneGeometry(1.34,.094),new T.MeshBasicMaterial({color}))
 bar.position.y=1.84;bar.rotation.x=-.94
 g.add(tag,bar);this.marks.set(p.id,g);this.scene.add(g)
 }
 g.visible=show&&p.hp>0
 a.root.visible=show&&(p.hp>0||p.respawn>3)
 if(!a.root.visible)continue
 g.position.set(p.x,p.height+.05,p.z)
 g.children[1].scale.x=Math.min(1,p.hp/100)
 a.root.position.set(p.x,p.height,p.z)
 a.root.rotation.y=Math.atan2(p.aimX,p.aimZ)
 a.play(p.hp<=0?'death':p.cooldown>.04?'shot':Math.hypot(p.vx,p.vz)>.15?'run':'idle')
 a.update(dt)
 }
 this.cube.position.set(s.cube.x,(s.cube.owner===-1?1:2.48)+Math.sin(t*3)*.12,s.cube.z)
 this.cube.rotation.set(t,t*1.3,.7)
 this.zone.scale.setScalar(s.radius);this.zone.position.y=.035
 s.stations.forEach((q,i)=>{this.stations[i].visible=!q.open;this.stations[i].children[0].scale.y=q.kind==='window'?(q.boards+.1)/4:1})
 this.loot.forEach(m=>m.visible=false)
 for(const q of s.pickups){
 if(q.cd>0||distance(q,me)>30)continue
 const key=q.x+':'+q.z+q.kind
 let m=this.loot.get(key)
 if(!m){m=marker(q.kind.toUpperCase(),q.kind==='medkit'?'#6dff96':'#ffe977');this.loot.set(key,m);this.scene.add(m)}
 m.position.set(q.x,.52+Math.sin(t*3)*.09,q.z);m.visible=true
 }
 this.shots.count=Math.min(s.bullets.length,512)
 for(let j=0;j<this.shots.count;j++){const b=s.bullets[j];this.shots.setMatrixAt(j,this.matrix.makeTranslation(b.x,.85,b.z))}
 this.shots.instanceMatrix.needsUpdate=true
 this.particles=this.particles.filter(v=>t-v.born<.38)
 let n=0
 for(const v of this.particles){
 const age=t-v.born
 for(let i=0;i<10;i++){
 this.matrix.makeScale(1-age*2,1.5-age*3,1-age*2).setPosition(v.x+Math.sin(i*2.4)*age*4,.6+age*4-age*12*age,v.z+Math.cos(i*2.4)*age*4)
 this.burst.setMatrixAt(n,this.matrix);this.burst.setColorAt(n++,new T.Color(v.color))
 }}
 this.burst.count=n;this.burst.instanceMatrix.needsUpdate=true;if(this.burst.instanceColor)this.burst.instanceColor.needsUpdate=true
 r.render(this.scene,this.cam)
 }
 dispose(){
 this.disposed=true;this.actors.forEach(a=>a.dispose())
 this.scene.traverse(m=>{if(m instanceof T.Sprite){m.material.map?.dispose();m.material.dispose()}})
 disposeTree(this.scene)
 }
}
