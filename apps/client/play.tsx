import {flushSync} from 'react-dom'
import type {BenchmarkMatch} from './benchmark'
import {useEffect,useRef,useState,type PointerEvent} from 'react'
import {Pause,ArrowUp,Zap,Shield,Footprints,Hand,RefreshCw,ArrowDownToLine,ArrowLeftRight} from 'lucide-react'
import type {Stage} from '../../packages/engine/stage'
import {firstPerson} from '../../packages/engine/perspective'
import {Controls} from '../../packages/engine/input'
import {interruptsEmote} from '../../packages/networking/emotes'
import type {OnlineSession} from '../../packages/networking'
import type {Sound} from '../../packages/audio'
import {rules,type Match} from '../../packages/simulation/types'
import {titles,Art,type MenuProps} from './menu'
import {FieldMap} from './FieldMap'
import {canBuy,prices} from '../../packages/simulation/strike'
import './play.css'
import {EmoteWheel} from './EmoteWheel'
import type {Field} from '../../packages/engine/field'
import {ZombieHUD} from './ZombieHUD'
import {ZombiesMenu,keyTitle} from './ZombiesMenu'
import {TouchControls} from './TouchControls'
import {HudEditor} from './LazyHudEditor'
import {enterMobileFullscreen,isFullscreenActive,isFullscreenSupported} from './MobileGuard'

type Props=MenuProps&{benchmark?:BenchmarkMatch,initial?:Match,online?:OnlineSession,leader:boolean,slot:number,stage:Stage,sound:Sound,complete:(s:Match,i:number)=>void,exit:()=>void,restart:()=>void}
type Phase='Loading'|'Intro'|'Countdown'|'Play'|'Paused'|'Failed'
export function Battle({p,patch,initial,online,leader,slot,stage,sound,complete,exit,benchmark}:Props){
 const [flash,mark]=useState(0),[callout,say]=useState(''),[hurt,damage]=useState(0)
 const [phase,set]=useState<Phase>('Loading'),[count,tick]=useState(3),[match,paint]=useState<Match>(),[run,retry]=useState(0),[editingHud,setEditingHud]=useState(false)
 const mode=initial?.mode??p.mode,rule=rules[mode],controls=useRef<Controls|null>(null),state=useRef<Phase>('Loading')
 const [wheel,setWheel]=useState(false)
 const wheelOpen=useRef(false),fieldRef=useRef<Field|null>(null)
 function openWheel(){
  const c=controls.current
  if(!c||state.current!=='Play'||wheelOpen.current||c.map)return
  wheelOpen.current=true
  c.active=false
  c.clear()
  setWheel(true)
 }
 function closeWheel(){
  if(!wheelOpen.current)return
  wheelOpen.current=false
  setWheel(false)
  const c=controls.current
  if(c&&state.current==='Play'){
   c.clear()
   c.active=true
   c.lock()
  }
 }
 function show(next:Phase){
 sound.paused=next==='Paused'
 state.current=next;set(next)
 const c=controls.current
 if(!c)return
 c.active=next==='Play'&&!benchmark
 if(next!=='Play'){
  closeWheel()
  fieldRef.current?.stopEmote()
  online?.emote(null)
 }
 c.map=false
 if(next!=='Play')c.clear()
 else if(!benchmark)c.lock()
 }
 function pause(){if(benchmark)return;if(state.current==='Play')show('Paused');else if(state.current==='Paused')show('Play')}
 useEffect(()=>{
 let dead=false,cleanup=()=>{}
 const c=new Controls({...p,mode},stage.renderer.domElement,pause)
 controls.current=c
 stage.stopEmote()
 show('Loading');say('');mark(0);damage(0)
 sound.track=mode
 const hide=()=>{if(benchmark){benchmark.skipDelta=true;return}if(!online&&document.hidden&&state.current==='Play')pause()}
 const mobileCheck=()=>{
  if(benchmark||online||state.current!=='Play'||!matchMedia('(pointer: coarse)').matches)return
  if(window.innerHeight>window.innerWidth||(isFullscreenSupported()&&!isFullscreenActive()))pause()
 }
 const key=(event:KeyboardEvent)=>{
  if(!benchmark&&event.code==='KeyB'&&!event.repeat&&!wheelOpen.current&&!event.defaultPrevented)openWheel()
 }
 window.addEventListener('keydown',key)
 document.addEventListener('visibilitychange',hide)
 window.addEventListener('resize',mobileCheck)
 document.addEventListener('fullscreenchange',mobileCheck)
 async function load(){
 const [{createMatch,step},{Field}]=await Promise.all([import('../../packages/simulation/index'),import('../../packages/engine/field')])
 if(dead)return
 const perf=stage.perf
 let s=benchmark?.match??initial??createMatch({mode,map:p.map,difficulty:p.difficulty,characters:[p.character],seed:Math.floor(Math.random()*4294967296)})
 c.rig.yaw=Math.atan2(s.players[slot].aimX,-s.players[slot].aimZ)
 c.rig.pitch=s.players[slot].pitch
 const field=new Field(s,slot,p,c);fieldRef.current=field;cleanup=()=>field.dispose()
 const input=()=>{
  if(benchmark)return benchmark.input()
  const command=c.read()
  if(!online&&interruptsEmote(command))field.stopEmote()
  return command
 }
 await field.prepare(s,!!benchmark)
 if(dead)return
 const debug=import.meta.env.DEV&&!benchmark&&!online&&new URLSearchParams(location.search).has('debug')
   ? await import('./practice') : undefined
 if(dead)return
 const panel=debug?.practice(s,field,stage.renderer)
 cleanup=()=>{
  if(benchmark&&perf)perf.onSample=undefined
  panel?.dispose();field.dispose()
 }
 if(benchmark&&perf)perf.onSample=sample=>{
  if(benchmark.sample(sample))stage.match=undefined
 }
 field.draw(stage.renderer,s,0)
 show(benchmark?'Play':online||run?'Countdown':'Intro')
 paint({...s});tick(3)
 let remaining=3,acc=0,cool=0,until=0
 const events=()=>{
 const started=perf?.start()
 for(const e of s.events){
 const feedback=field.event(e,s)
 if(e.type==='hit'&&e.id===slot)mark(performance.now()+190)
 if(e.type==='hit'&&e.target===slot){damage(performance.now()+240);field.stopEmote()}
 if(e.message&&(e.id===slot||e.target===slot||e.type==='score'||(s.mode==='zombies'&&e.type==='pickup'))){say(e.message);until=performance.now()+1800}
 sound.event(s,e,slot,feedback)
 if(e.type==='hit'&&e.target===slot)void navigator.getGamepads?.().find(Boolean)?.vibrationActuator?.playEffect('dual-rumble',{duration:70,strongMagnitude:.26,weakMagnitude:.45}).catch(()=>{})
 }
 perf?.end('events',started)
 }
 stage.match=(dt,seconds)=>{
 if(!benchmark)c.poll()
 else{
  dt=benchmark.skipDelta||seconds>.5?0:seconds
  benchmark.skipDelta=false
 }
 if(state.current==='Play')perf?.beginMatch()
 if(until&&performance.now()>until){say('');until=0}
 if(state.current==='Countdown'){
 remaining-=dt
 if(Math.ceil(remaining)!==Math.ceil(remaining+dt))sound.cue('score')
 tick(Math.max(1,Math.ceil(remaining)))
 if(remaining<=0)show('Play')
 }
 if(online){
 const started=perf?.start()
 online.input(state.current==='Play'?input():{x:0,z:0,aimX:0,aimZ:0})
 const frame=online.sample()
 perf?.end('net',started)
 if(frame){
  s=frame;events()
  if(s.tick>0&&state.current==='Countdown')show('Play')
  const volume=state.current==='Play'?Math.min(1,sound.prefs.volume*sound.prefs.music/10000):0
  field.syncEmotes(s,online.emotes(),volume)
 }
 }else if(state.current==='Play'){
 const simStarted=perf?.start()
 const tickBefore=perf?s.tick:0
 const god=import.meta.env.DEV&&new URLSearchParams(location.search).has('god')
 acc+=panel?.advance(dt)??dt
 while(acc>=1/60&&!s.over){
  if(god){const me=s.players[slot];me.hp=me.perks?.includes('Juggernog')?250:100;me.protection=1;if(me.points<999999)me.points=999999}
  step(s,[input()]);events();acc-=1/60
 }
 perf?.end('sim',simStarted,s.tick-tickBefore)
 if(s.over){perf?.endDraw(false);stage.match=undefined;if(benchmark)benchmark.fail();else if(panel)exit();else complete(s,slot);return}
 }
 if(benchmark)benchmark.camera(field,c.rig)
 const drawDt=state.current==='Paused'?0:dt
 if(!perf)field.draw(stage.renderer,s,drawDt)
 else{
  const drawStarted=perf.start()
  let drawn=false
  try{
   field.draw(stage.renderer,s,drawDt,true,perf)
   drawn=state.current==='Play'
  }finally{
   perf.end('draw',drawStarted)
   perf.endDraw(drawn)
  }
 }
 panel?.render(dt)
 cool-=dt
 if(cool<=0){
  if(state.current==='Play')sound.environment(s,slot)
  const started=perf?.start()
  if(started===undefined)paint({...s})
  else{
   flushSync(()=>paint({...s}))
   perf?.end('ui',started)
  }
  cool=.065
 }
 }
 }
 void load().catch(e=>{console.error(e);if(!dead){if(benchmark)benchmark.fail(e);else show('Failed')}})
 // Changing tracks disposes the score and clears pause. Unpausing first restarts it on exit.
 return()=>{dead=true;fieldRef.current=null;window.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',hide);window.removeEventListener('resize',mobileCheck);document.removeEventListener('fullscreenchange',mobileCheck);stage.match=undefined;cleanup();c.dispose();sound.track='Play'}
 },[run])
 const me=match?.players[slot]
 const binds=p.bindings
 const sprint=mode==='zombies'||mode==='royale'
 const fp=firstPerson(mode)
 const actions=(fp?['dash','interact','reload','crouch',...(mode==='zombies'?['bash']:[]),...(mode==='royale'?[]:['swap'])]:['dash','skill','grenade','reload']) as (keyof typeof binds)[]
 const timer=Math.ceil(match?.time??0)
 const zombies=mode==='zombies'
 const pad=!!controls.current?.pad
 const interactKey=pad?'B':keyTitle(binds.interact)
 const actionIcons={dash:Footprints,interact:Hand,reload:RefreshCw,crouch:ArrowDownToLine,swap:ArrowLeftRight}
 const keyFor=(k:keyof typeof binds)=>k==='dash'&&sprint?'ShiftLeft':binds[k]
 function held(key:string){
   const release=()=>controls.current?.keys.delete(key)
   return {onPointerDown:(e:PointerEvent<HTMLButtonElement>)=>{
     e.currentTarget.setPointerCapture(e.pointerId)
     controls.current?.keys.add(key)
   },onLostPointerCapture:release,onPointerUp:release,onPointerCancel:release}
 }
 const hpPct=me?Math.max(0,Math.min(100,Math.ceil(me.hp/(me.perks?.includes('Juggernog')?2.5:1)))):0
 const shPct=me?Math.max(0,Math.min(100,Math.ceil(me.shield))):0
 const stamPct=me?Math.max(0,Math.min(100,Math.round(me.stamina))):0
 const hpTone=hpPct<=25?'low':hpPct<=50?'mid':'ok'
 return <>
 {phase==='Play'&&match&&me&&<div className={'hud'+(zombies?' zombies':'')+(p.motion?'':' no-motion')}>
 {wheel&&<EmoteWheel slots={p.emoteSlots} close={closeWheel} play={id=>{
  if(!me.hp||me.height||me.jumpHeight)return
  if(online)online.emote(id)
  else void fieldRef.current?.playEmote(id,sound.dance)
 }}/>}
 {zombies?<ZombieHUD s={match} me={me} interactKey={interactKey} reloadKey={pad?'X':keyTitle(binds.reload)}
 swapKey={pad?'RB':keyTitle(binds.swap)} pad={pad} toggle={()=>controls.current?.toggleMap()} pause={pause} layout={p.hudLayout}
 onInteract={(on)=>{if(on)controls.current?.keys.add(binds.interact);else controls.current?.keys.delete(binds.interact)}}/>:
 <button className="view" onClick={()=>controls.current?.toggleMap()}>M • Map</button>}
 {controls.current?.map&&<FieldMap s={match} slot={slot} close={()=>controls.current?.toggleMap()}/>}
 {fp&&!fieldRef.current?.emoting&&me.hp>0&&!me.height&&<>
 <div className={'reticle '+(me.ads?'aiming ':'')+(flash>performance.now()?'hit':'')} data-ads={me.ads} data-hits={me.damageDealt} style={{width:2*(me.ads?4:8)+(me.cooldown>0?9:0)+Math.min(10,Math.hypot(me.vx,me.vz))+ (me.weapon==='SG'?14:0)}}>
 {[0,90,180,270].map(n=><i key={n} style={{transform:'rotate('+n+'deg)'}}/>)}</div>
 {hurt>performance.now()&&<div className="hurt"/>}
 </>}
 {callout&&<div className="callout">{callout}</div>}
 {mode==='strike'&&canBuy(match,me)&&<div className="supply">{(Object.keys(prices) as (keyof typeof prices)[]).map(item=><button key={item} disabled={prices[item]>me.points||item===me.weapon||item==='kit'&&(me.kit||me.team>0)} onClick={()=>{if(controls.current)controls.current.buy=item}}>{item} • {prices[item]}</button>)}</div>}
 {!zombies&&<>
 <button title="Pause"  className="pause" onClick={pause}><Pause/></button>
 <div className="score"><b>{match.scores[me.team]}</b>
 <span>{Math.floor(timer/60)+':'+String(timer%60).padStart(2,'0')}</span>
 <b>{Math.max(...match.scores.filter((_,i)=>i!==me.team))}</b></div>
 <div className="objective">{mode==='cube_chase'?match.cube.owner===slot?'Protect the cube':<>Claim the cube <ArrowUp style={{transform:'rotate('+Math.atan2(match.cube.x-me.x,me.z-match.cube.z)+'rad)'}}/> {Math.floor(Math.hypot(match.cube.x-me.x,match.cube.z-me.z))}m</>:mode==='royale'?me.height?(me.height===60?'Interact to drop':'Descending')+' • '+Math.ceil(me.height)+' m':!me.maxAmmo?'Interact to collect supplies':'Ring '+Math.ceil(match.radius)+' m • Center '+Math.ceil(Math.hypot(me.x,me.z))+' m':mode==='strike'?match.phase+' • '+me.points+' PT • '+(me.team?'Attack':'Defend'):rule.name+' • First to '+match.target}</div>
 </>}
 {me.hp<=0&&<h1 className="respawn">{me.respawn?'Return in '+Math.ceil(me.respawn):'Spectating • Q / E'}</h1>}
 {!zombies&&<div className="health">
 <div className="vitals-top">
 <div className={'hp-num '+hpTone}><strong>{Math.ceil(me.hp)}</strong><span>HP</span></div>
 {shPct>0&&<div className="sh-pill"><Shield size={13}/>{shPct}</div>}
 </div>
 {shPct>0&&<div className="bar sh"><i style={{width:shPct+'%'}}/></div>}
 <div className={'bar hp '+hpTone}><i style={{width:hpPct+'%'}}/></div>
 {sprint&&<div className={'stamina-row'+(me.sprinting?' active':'')+(me.exhausted?' tired':'')}>
 <span className="stam-label"><Zap size={11}/>{me.exhausted?'Tired':'Sprint'}</span>
 <div className="bar stam"><i style={{width:stamPct+'%'}}/></div>
 </div>}
 <div className="ammo-row">
 {me.maxAmmo?<><span className={'gun'+(me.upgraded?' up':'')}>{me.weapon}</span><span className="ammo-val">{me.reload?'Reloading…':`${me.ammo} / ${sprint?me.reserve:me.maxAmmo}`}</span></>:<span className="ammo-val muted">Find supplies</span>}
 </div>
 </div>}
 <div className="actions">{actions.map(k=>{
 const name=k==='dash'&&fp?sprint?'Sprint':'Jump':k
 const Icon=actionIcons[k as keyof typeof actionIcons]
 return <button key={k} {...held(keyFor(k))}>
 {zombies&&Icon?<Icon/>:<small>{pad?({dash:sprint?'L3':'A',skill:'Y',interact:'B',swap:'RB',bash:'↓',grenade:'LB',reload:'X',crouch:'R3'} as Record<string,string>)[k]:k==='dash'&&sprint?'SHIFT':binds[k].replace('Key','')}</small>}
 <span className="action-name">{name}{(k==='skill'||k==='dash'||k==='grenade')&&me[k]>0?' '+Math.ceil(me[k]):''}</span>
 </button>})}</div>
 <TouchControls controls={controls.current} mode={mode} match={match} me={me} binds={binds} layout={p.hudLayout} openEmotes={openWheel}/>
 </div>}
 {phase==='Countdown'?<h1 className={'count'+(zombies?' z-launch':'')+(p.motion?'':' no-motion')} key={count}>{count}</h1>:phase!=='Play'&&(editingHud?<HudEditor p={p} match={match} slot={slot} onSave={hudLayout=>patch({hudLayout})} onClose={()=>setEditingHud(false)}/>:zombies?
 <ZombiesMenu phase={phase} s={match} slot={slot} p={p} pad={pad} exit={exit} online={!!online} cancel={online&&leader?()=>online.cancel():undefined}
   customize={()=>setEditingHud(true)}
   start={()=>{if(matchMedia('(pointer: coarse)').matches)void enterMobileFullscreen();show(phase==='Intro'?'Countdown':'Play')}} restart={()=>retry(r=>r+1)}/>:
 <div className="veil"><article>
 <Art mode={mode}><strong>{rule.name}</strong></Art>
 <h2>{phase==='Loading'?'Loading…':phase==='Failed'?'Map or character unavailable':phase==='Paused'?online?'Online • Match continues':'Paused':rule.maps[p.map]}</h2>
 <p>{titles[mode]}</p><p>{binds.up.replace('Key','')} {binds.left.replace('Key','')} {binds.down.replace('Key','')} {binds.right.replace('Key','')} to move • Aim and hold to fire • {sprint?'SHIFT':binds.dash} to {sprint?'sprint':fp?'jump':'dash'} • {keyTitle(binds.interact)} to interact</p>{fp&&<p>Right-click or hold Aim to focus. M opens the map. Drag on touch to look, or use the right stick and triggers.</p>}{mode==='strike'&&<p>Supply phase • Interact for armor, swap to cycle purchases.</p>}
 <div className="row"><button onClick={exit}>Lobby</button>
 {phase==='Paused'&&<button onClick={()=>setEditingHud(true)}>Layout</button>}
 {online&&leader&&phase==='Paused'&&<button onClick={()=>online.cancel()}>Cancel match</button>}
 {!online&&(phase==='Paused'||phase==='Failed')&&<button onClick={()=>retry(r=>r+1)}>Restart</button>}
 {phase==='Intro'&&<button className="primary" onClick={()=>{if(matchMedia('(pointer: coarse)').matches)void enterMobileFullscreen();show('Countdown')}}>Start</button>}
 {phase==='Paused'&&<button className="primary" onClick={()=>{if(matchMedia('(pointer: coarse)').matches)void enterMobileFullscreen();pause()}}>Resume</button>}</div>
 </article></div>)}
 </>
}
