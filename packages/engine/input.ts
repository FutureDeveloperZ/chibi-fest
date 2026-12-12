import type {Profile} from '../progression'
import type {Input} from '../simulation/types'
import {firstPerson,relative} from './perspective'
export class Controls{
 keys=new Set<string>()
 mouse=false
 x=0;z=0;ax=0;az=0
 pad=false
 yaw=Math.PI/2
 pitch=0
 active=false
 overview=false
 buy?:Input['buy']
 private then=0
 private scope=new AbortController()
 constructor(public p:Profile,canvas:HTMLCanvasElement,pause:()=>void){
 const signal=this.scope.signal
 window.addEventListener('keydown',e=>{if(e.code==='Escape'&&!e.repeat)pause();if(e.code==='KeyM'&&!e.repeat){this.overview=!this.overview;this.clear()}this.keys.add(e.code)},{signal})
 window.addEventListener('keyup',e=>this.keys.delete(e.code),{signal})
 window.addEventListener('blur',()=>this.clear(),{signal})
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'){
 this.mouse=true
 if(this.active&&firstPerson(p.mode)&&!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{})
 }},{signal})
 window.addEventListener('pointerup',()=>this.mouse=false,{signal})
 window.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch')return
 if(firstPerson(p.mode)&&!this.overview){
 if(this.active){
 this.yaw+=e.movementX*.003*p.sensitivity
 this.pitch=Math.min(.68,Math.max(-.68,this.pitch-e.movementY*.002*p.sensitivity*(p.invert?-1:1)))
 }
 return
 }
 this.ax=(e.clientX-innerWidth/2);this.az=(e.clientY-innerHeight*.48)*1.22
 },{signal})
 }
 clear(){this.keys.clear();this.mouse=false;this.x=this.z=this.ax=this.az=0;if(document.pointerLockElement)document.exitPointerLock()}
 dispose(){this.scope.abort();this.clear()}
 read():Input{
 const b=this.p.bindings,g=navigator.getGamepads?.().find(Boolean)
 const key=(k:keyof typeof b)=>this.keys.has(b[k])
 const press=(n:number)=>!!g?.buttons[n]?.pressed
 const axis=(n:number)=>{const v=g?.axes[n]??0;return Math.abs(v)<.16?0:v}
 const stick=!!(axis(2)||axis(3))
 this.pad=!!g
 const x=axis(0)||this.x||Number(key('right')||this.keys.has('ArrowRight'))-Number(key('left')||this.keys.has('ArrowLeft'))
 const z=axis(1)||this.z||Number(key('down')||this.keys.has('ArrowDown'))-Number(key('up')||this.keys.has('ArrowUp'))
 const ax=stick?axis(2):this.ax,az=(stick?axis(3):this.az)*(this.p.invert?-1:1)
 const d=Math.max(.001,Math.hypot(ax,az))
 const value:Input={x,z,aimX:ax/d,aimZ:az/d,fire:this.mouse||press(7)||this.keys.has('fire'),dash:key('dash')||press(0),skill:key('skill')||press(3),grenade:key('grenade')||press(4),reload:key('reload')||press(2),interact:key('interact')||press(1),swap:key('swap')||press(5)}
 const now=performance.now(),dt=Math.min(.05,(now-this.then)/1000)
 this.then=now
 if(!firstPerson(this.p.mode)||this.overview)return value
 this.yaw+=ax*dt*3.8*this.p.sensitivity
 this.pitch=Math.min(.68,Math.max(-.68,this.pitch-az*dt*1.8*this.p.sensitivity))
 value.buy=this.buy;this.buy=undefined
 return relative(value,this.yaw)
 }
}
