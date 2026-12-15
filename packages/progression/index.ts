import {rules,type Mode} from '../simulation/types'
import {sanitizeHudLayout,type HudLayout} from './layout'
export * from './layout'
export const qualities=['Performance','Low','Medium','High','Ultra','Custom']
export const bindings={left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',dash:'Space',skill:'KeyF',reload:'KeyR',grenade:'KeyG',interact:'KeyE',swap:'KeyQ',walk:'ShiftLeft',crouch:'KeyC'}
export type Result={mode:Mode,win:boolean,score:number,kills:number,seconds:number,at:number,xp:number,online:boolean}
export const defaults={
 version:2,backdrop:'Operations' as 'Operations'|'Lantern Pier',name:'Commander',character:'c010_00',effect:'None',pet:false,
 loadouts:[] as {character:string,effect:string,pet:boolean}[], stars:[] as string[],
 history:[] as Result[],xp:0,coins:0,owned:['None','Starlight'],claimed:[] as string[],
 adaptive:true,quality:3,resolution:1,shadows:true,motion:true,shake:true,scale:1,volume:65,music:32,ui:65,sfx:65,voice:82,
 bindings,hudLayout:{} as HudLayout,sensitivity:1,fov:74,bob:true,invert:false,mode:'cube_chase' as Mode,map:0,difficulty:2,contrast:false
}
export type Profile=typeof defaults
export function award(p:Profile,r:Result):Profile{
 return {...p,xp:p.xp+r.xp,coins:p.coins+Math.ceil(r.xp/5),history:[r,...p.history]}
}
export function read():Profile{
 try{
 const data=JSON.parse(localStorage.getItem('festival')??'null')
 if(!data||![1,2].includes(data.version)||!Array.isArray(data.history))return defaults
 const merged={...defaults,...data,version:2,bindings:{...bindings,...data.bindings},hudLayout:sanitizeHudLayout(data.hudLayout)}
 const mode:Mode=merged.mode in rules?merged.mode:'cube_chase'
 const rawMap=mode==='zombies'&&merged.map===5?1:merged.map
 const map=Number.isInteger(rawMap)&&rawMap>=0&&rawMap<rules[mode].maps.length?rawMap:0
 return {...merged,mode,map}
 }catch{return defaults}
}
export function save(profile:Profile){localStorage.setItem('festival',JSON.stringify(profile))}
export function quests(p:Profile,now=Date.now()){
 const day=Math.floor(now/86400000),week=Math.floor((day+3)/7)
 const today=p.history.filter(h=>Math.floor(h.at/86400000)===day)
 const weekly=p.history.filter(h=>Math.floor((h.at/86400000+3)/7)===week)
 return [
 {id:'tour'+day,title:'Daily • Play a match',count:today.length,target:1},
 {id:'win'+week,title:'Weekly • Win three matches',count:weekly.filter(h=>h.win).length,target:3},
 {id:'tourist',title:'Festival explorer • Try five modes',count:new Set(p.history.map(h=>h.mode)).size,target:5},
 {id:'star',title:'Rising star • Reach level 5',count:1+Math.floor(p.xp/500),target:5}]
}
