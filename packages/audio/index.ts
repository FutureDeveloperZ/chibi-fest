import type {Profile} from '../progression'
export class Sound {
 private ctx?:AudioContext
 private beat=0
 private timer?:number
 track='Play'
 constructor(public prefs:Profile){}
 unlock=()=>{
 this.ctx??=new AudioContext()
 if(this.ctx.state==='suspended')void this.ctx.resume()
 if(!this.timer)this.timer=window.setInterval(()=>this.music(),190)
 }
 private note(freq:number,duration:number,level:number,bus:'music'|'ui'|'sfx',end=freq,pan=0){
 const c=this.ctx
 if(!c||document.hidden||!this.prefs[bus]||!this.prefs.volume)return
 const t=c.currentTime,g=c.createGain(),o=c.createOscillator(),s=c.createStereoPanner()
 s.pan.value=Math.min(1,Math.max(-1,pan))
 o.type=bus==='sfx'?'triangle':'sine'
 o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level*this.prefs.volume*this.prefs[bus]/10000,t+.008)
 g.gain.exponentialRampToValueAtTime(.00001,t+duration)
 o.connect(g).connect(s).connect(c.destination);o.start();o.stop(t+duration+.01)
 }
 private music(){
 const n=this.beat++,base=this.track==='Play'?220:146.83+this.track.length*4
 const root=base*[1,.75,.84,.667][(n>>4)%4]
 if(n%4===0)this.note(root/2,.9,.26,'music')
 if(n%8!==5)this.note(root*[2,3,4,3,2.52,2,1.5,3][n%8],.55,.095,'music')
 if(this.track!=='Play'&&n%2===0)this.note(120,.12,.19,'music',38)
 }
 click=()=>{this.unlock();this.note(660,.12,.11,'ui',990)}
 cue(type:string,pan=0){
 if(type==='fire')this.note(320,.1,.12,'sfx',52,pan)
 else if(['hit','death','blast'].includes(type))this.note(150,.24,.25,'sfx',32,pan)
 else if(type==='dash')this.note(200,.17,.11,'sfx',880,pan)
 else if(type!=='spawn')this.note(660,.22,.12,'sfx',1320,pan)
 }
 finish(win:boolean){[1,1.25,1.5,2].forEach((r,i)=>setTimeout(()=>this.note(win?440*r:440/r,.68,.18,'music'),i*125))}
}
