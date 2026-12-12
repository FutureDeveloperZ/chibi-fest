import * as T from 'three'
import {loadCharacter,type Character} from '../characters'
import {createPlaza} from '../plaza'
import type {Profile} from '../progression'

export function light(scene:T.Scene){
 const sun=new T.DirectionalLight(0xffede2,1.95)
 sun.position.set(3,7,5);sun.castShadow=true
 sun.shadow.mapSize.setScalar(1024);sun.shadow.normalBias=.012
 const rim=new T.DirectionalLight(0xff95cf,2.6)
 rim.position.set(-3,2,-4)
 scene.add(sun,rim,new T.HemisphereLight(0xfff7ff,0xb4a8db,1.7))
 return sun
}
export function disposeTree(root:T.Object3D){
 root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){
 o.geometry.dispose()
 for(const m of Array.isArray(o.material)?o.material:[o.material]){
 for(const t of Object.values(m))if(t instanceof T.Texture)t.dispose()
 m.dispose()
 }
 if(o instanceof T.InstancedMesh)o.dispose()
 }else if(o instanceof T.Light)o.dispose()})
 root.clear()
}
export function cosmetic(p:Pick<Profile,'effect'|'pet'>){
 const group=new T.Group()
 if(p.effect!=='None'){
 const ring=new T.Mesh(new T.TorusGeometry(.6,.014,6,48),new T.MeshBasicMaterial({color:p.effect==='Starlight'?0xffed72:0xff579f}))
 ring.rotation.x=Math.PI/2;ring.position.y=.04;group.add(ring)
 for(let i=0;i<7;i++){
 const star=new T.Mesh(new T.OctahedronGeometry(.046),ring.material)
 star.position.set(.69*Math.sin(i*2),.12+i*.055,.69*Math.cos(i*2));group.add(star)
 }
 }
 if(p.pet){
 const bunny=new T.Group();group.add(bunny);bunny.position.set(.88,.37,0)
 function ball(x:number,y:number,z:number,r:number,color:number,sy=1){
 const part=new T.Mesh(new T.SphereGeometry(r,16,12),new T.MeshStandardMaterial({color}))
 part.scale.y=sy;part.position.set(x,y,z);bunny.add(part)
 }
 ball(0,0,0,.19,0xfff1e9)
 for(const side of [-1,1]){
 ball(side*.078,.16,0,.054,0xffc0d9,2.6);ball(side*.074,.01,.17,.021,0x221444,1.45);ball(side*.115,-.033,.147,.024,0xff659f,.62)
 }
 }
 return group
}
import {ResolutionBudget} from './quality'
export class Stage{
 private budget=new ResolutionBudget()
 private companions=new Map<number,{id:string,actor?:Character}>()
 party(ids:string[]){
 for(const slot of [0,1]){
 const id=ids[slot]
 const old=this.companions.get(slot)
 if(old?.id===id)continue
 old?.actor?.dispose()
 this.companions.delete(slot)
 if(!id)continue
 const entry:{id:string,actor?:Character}={id}
 this.companions.set(slot,entry)
 loadCharacter(id).then(actor=>{
 if(this.companions.get(slot)!==entry){actor.dispose();return}
 entry.actor=actor;actor.play('talk_idle')
 actor.root.position.set(slot===0?-2.05:2.05,0,-1)
 actor.root.scale.setScalar(.87);this.scene.add(actor.root)
 }).catch(()=>{if(this.companions.get(slot)===entry)this.companions.delete(slot)})
 }
 }

 renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas')!,antialias:true,alpha:true,powerPreference:'high-performance'})
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(33,1,.05,200)
 hero?:Character
 plaza=createPlaza(this.scene)
 lights=light(this.scene)
 private background=this.scene.background
 private backdrop=this.scene.children.filter(o=>!(o instanceof T.Light))
 private decor=new T.Group()
 private desired=''
 private yaw=0
 private zoom=1
 private last=0
 private until=0
 private page=''
 private elapsed=0
 private dragging=false
 private prefs:Profile
 private samples=0
 private start=0
 match?:(dt:number)=>void
 constructor(p:Profile,private report:(s:string)=>void){
 this.prefs=p
 this.renderer.shadowMap.type=T.PCFShadowMap
 const canvas=this.renderer.domElement
 canvas.onpointerdown=e=>{if(this.match)return;this.dragging=true;canvas.setPointerCapture(e.pointerId)}
 canvas.onlostpointercapture=()=>this.dragging=false
 canvas.onpointermove=e=>{if(this.dragging)this.yaw+=e.movementX*.012*this.prefs.sensitivity}
 canvas.onwheel=e=>{if(this.page==='Locker')this.zoom=T.MathUtils.clamp(this.zoom+e.deltaY*.001,.57,1.2)}
 window.addEventListener('resize',this.resize);this.resize()
 this.renderer.setAnimationLoop(this.frame)
 }
 resize=()=>{
 this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix()
 this.renderer.setPixelRatio(Math.min(devicePixelRatio,2)*this.prefs.resolution*this.budget.scale)
 this.renderer.setSize(innerWidth,innerHeight,false)
 }
 set(p:Profile,page:string){
 const prev=this.prefs
 this.prefs=p
 if(page!==this.page){this.zoom=1;this.yaw=0;this.page=page;this.hero?.play('talk_idle')}
 if(prev.resolution!==p.resolution||prev.adaptive!==p.adaptive){this.budget.reset();this.resize()}
 this.renderer.shadowMap.enabled=p.shadows
 if(prev.effect!==p.effect||prev.pet!==p.pet||!this.decor.parent){
 this.decor.removeFromParent();disposeTree(this.decor);this.decor=cosmetic(p);this.scene.add(this.decor)
 }
 if(p.character!==this.desired){
 this.desired=p.character
 loadCharacter(p.character).then(c=>{
 if(this.desired!==p.character){c.dispose();return}
 this.hero?.dispose();this.hero=c;c.play('talk_idle');this.scene.add(c.root)
 this.report('')
 }).catch(()=>{if(this.desired===p.character){this.desired='';this.report('Character unavailable. Connect to download this outfit.')}})
 }
 }
 emote=(name='talk_1')=>{this.hero?.play(name);this.until=this.elapsed+3}
 private frame=(ms:number)=>{
 const seconds=(ms-this.last)/1000,dt=Math.min(.2,seconds);this.last=ms
 if(document.hidden)return
 if(this.prefs.adaptive&&(this.match||this.page!=='Discover')&&this.budget.sample(seconds))this.resize()
 if(this.match)this.match(dt)
 else if(this.page!=='Discover'){
 this.elapsed+=dt
 const t=this.prefs.motion?this.elapsed:0,home=this.page==='Play'
 this.scene.background=home?this.background:null
 for(const obj of this.backdrop)obj.visible=home
 if(home)this.plaza.update(t)
 for(const {actor} of this.companions.values())if(actor){actor.root.visible=home;if(home)actor.update(dt)}
 const portrait=innerWidth<700&&innerHeight>innerWidth
 const side=!home&&!portrait
 const distance=home?(portrait?7.55:4.6):portrait?8.6:4.85*this.zoom
 const height=portrait?(home?.78:.07):1+(1-this.zoom)*.76
 const x=side?-distance*this.camera.aspect*.135:0
 const ease=1-Math.exp(-dt*10)
 this.camera.position.lerp(new T.Vector3(x+Math.sin(t*.4)*.033,height+.36,distance),this.prefs.motion&&this.camera.position.z?ease:1)
 this.camera.lookAt(this.camera.position.x,height,0)
 if(this.hero){
 if(this.until&&this.elapsed>this.until){this.until=0;this.hero.play('talk_idle')}
 this.hero.root.rotation.y=this.yaw+Math.sin(t*.6)*.035
 this.hero.update(dt)
 }
 this.decor.position.y=.015*Math.sin(t*3)
 this.renderer.render(this.scene,this.camera)
 }
 if(import.meta.env.DEV&&location.search.includes('profile')){
 this.samples++
 if(ms-this.start>=1000){
 const info=this.renderer.info
 document.querySelector('output')!.textContent=Math.round(this.samples*1000/(ms-this.start))+' FPS • '+info.render.calls+' draws • '+info.render.triangles+' tris • '+info.memory.textures+' textures • '+Math.round(this.renderer.getPixelRatio()*100)+'% DPR'
 this.start=ms;this.samples=0
 }
 }
 }
}
