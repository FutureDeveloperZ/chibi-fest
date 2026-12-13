import type {Profile} from '../progression'
import type {Input} from '../simulation/types'
import {createRig,type Rig} from './rigs'

/** One lifetime per match. No global input listeners survive dispose. */
export class Controls{
 keys=new Set<string>()
 mouse=false
 ads=false
 x=0;z=0;ax=0;az=0
 pad=false
 active=false
 map=false
 cycle=0
 buy?:Input['buy']
 readonly rig:Rig
 private then=0
 private scope=new AbortController()
 private lockWanted=false
 private locked=false
 private settle=false
 private unlockAt=0
 private touchId=-1
 private lastX=0
 private lastY=0
 private padStart=false
 private padMap=false
 constructor(public p:Profile,private canvas:HTMLCanvasElement,private pause:()=>void){
 this.rig=createRig(p.mode,p)
 const signal=this.scope.signal
 window.addEventListener('keydown',e=>{
 if(!e.repeat){
 if(e.code==='Escape'){if(this.map)this.toggleMap();else if(performance.now()-this.unlockAt>250)pause()}
 else if(e.code==='KeyM')this.toggleMap()
 else if(e.code===p.bindings.swap)this.cycle=-1
 else if(e.code===p.bindings.interact)this.cycle=1
 }
 this.keys.add(e.code)
 },{signal})
 window.addEventListener('keyup',e=>this.keys.delete(e.code),{signal})
 window.addEventListener('blur',()=>{this.clear();if(this.active)pause()},{signal})
 document.addEventListener('pointerlockchange',()=>{
 const was=this.locked
 this.locked=document.pointerLockElement===canvas
 if(!was&&this.locked)this.settle=true
 if(this.locked&&!this.lockWanted)document.exitPointerLock()
 if(was&&!this.locked&&this.lockWanted&&this.active&&!this.map){this.unlockAt=performance.now();pause()}
 },{signal})
 canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
 canvas.addEventListener('pointerdown',e=>{
 if(!this.active||this.map)return
 if(e.pointerType==='touch'){
 if(this.rig.fp&&this.touchId<0){
 this.touchId=e.pointerId;this.lastX=e.clientX;this.lastY=e.clientY
 canvas.setPointerCapture(e.pointerId)
 }
 return
 }
 if(e.button===0){this.mouse=true;this.cycle=1}
 if(e.button===2)this.ads=true
 this.lock()
 },{signal})
 window.addEventListener('mousedown',e=>{
 if(this.locked){if(e.button===0)this.mouse=true;if(e.button===2)this.ads=true}
 },{signal})
 window.addEventListener('mouseup',e=>{
 if(e.button===0)this.mouse=false
 if(e.button===2)this.ads=false
 },{signal})
 canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===this.touchId)this.touchId=-1},{signal})
 window.addEventListener('pointermove',e=>{
 if(!this.active||this.map)return
 if(e.pointerType==='touch'){
 if(this.touchId===e.pointerId){
 this.rig.look((e.clientX-this.lastX)*.006,(e.clientY-this.lastY)*.006,this.ads)
 this.lastX=e.clientX;this.lastY=e.clientY
 }
 return
 }
 if(this.rig.fp){
 if(this.settle){this.settle=false;return}
 if(this.locked||e.target===canvas&&this.mouse)this.rig.look(e.movementX*.0026,e.movementY*.0026,this.ads)
 }else{
 this.ax=e.clientX-innerWidth/2;this.az=(e.clientY-innerHeight*.48)*1.22
 }
 },{signal})
 }
 lock(){
 if(!this.rig.fp||this.map||document.pointerLockElement||!matchMedia('(pointer:fine)').matches)return
 this.lockWanted=true
 void this.canvas.requestPointerLock?.()?.catch(()=>{this.lockWanted=false})
 }
 toggleMap(){
 if(!this.active)return
 this.map=!this.map
 this.clear()
 if(!this.map)this.lock()
 }
 clear(){
 this.keys.clear();this.mouse=this.ads=false;this.x=this.z=this.ax=this.az=0;this.cycle=0
 this.touchId=-1;this.lockWanted=false;this.buy=undefined
 if(document.pointerLockElement===this.canvas)document.exitPointerLock()
 }
 dispose(){this.active=false;this.scope.abort();this.clear()}
 poll(){
 const g=navigator.getGamepads?.().find(Boolean)
 const start=!!g?.buttons[9]?.pressed,map=!!g?.buttons[8]?.pressed
 if(start&&!this.padStart)this.pause()
 if(map&&!this.padMap)this.toggleMap()
 this.padStart=start;this.padMap=map
 }
 read():Input{
 const b=this.p.bindings,g=navigator.getGamepads?.().find(Boolean)
 const key=(k:keyof typeof b)=>this.keys.has(b[k])
 const press=(n:number)=>!!g?.buttons[n]?.pressed
 const axis=(n:number)=>{const v=g?.axes[n]??0;return Math.abs(v)<.16?0:v}
 const stick=!!(axis(2)||axis(3))
 this.pad=!!g
 if(this.map||!this.active)return this.rig.command({x:0,z:0,aimX:0,aimZ:0})
 const x=axis(0)||this.x||Number(key('right')||this.keys.has('ArrowRight'))-Number(key('left')||this.keys.has('ArrowLeft'))
 const z=axis(1)||this.z||Number(key('down')||this.keys.has('ArrowDown'))-Number(key('up')||this.keys.has('ArrowUp'))
 const ax=stick?axis(2):this.ax,az=stick?axis(3):this.az
 const d=Math.max(.001,Math.hypot(ax,az))
 const sprintMode=this.p.mode==='zombies'||this.p.mode==='royale'
 const sprinting=sprintMode&&(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||press(10))
 const value:Input={x,z,aimX:ax/d,aimZ:az/d,ads:this.ads||press(6)||this.keys.has('ads'),walk:key('walk'),crouch:key('crouch')||press(11),fire:this.mouse||press(7)||this.keys.has('fire'),dash:key('dash')||sprinting||press(0),skill:key('skill')||press(3),grenade:key('grenade')||press(4),reload:key('reload')||press(2),interact:key('interact')||press(1),swap:key('swap')||press(5)}
 const now=performance.now(),dt=Math.min(.05,(now-this.then)/1000)
 this.then=now
 this.rig.look(ax*dt*3.8,az*dt*2.6,!!value.ads)
 value.buy=this.buy;this.buy=undefined
 return this.rig.command(value)
 }
}
