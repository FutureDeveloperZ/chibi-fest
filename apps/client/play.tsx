import {useEffect,useRef,useState,type PointerEvent} from 'react'
import {Pause,ArrowUp,Move,Crosshair,Zap,Shield} from 'lucide-react'
import type {Stage} from '../../packages/engine/stage'
import {firstPerson} from '../../packages/engine/perspective'
import {Controls} from '../../packages/engine/input'
import type {OnlineSession} from '../../packages/networking'
import type {Sound} from '../../packages/audio'
import {rules,type Match} from '../../packages/simulation/types'
import {titles,Art,type MenuProps} from './menu'
import {FieldMap} from './FieldMap'
import {canBuy,prices} from '../../packages/simulation/strike'
import {floorName,floorUnlocked,liftAvailable} from '../../packages/simulation/airfield'
import {riding} from '../../packages/simulation/lift'
import {nearStation,stationCost} from '../../packages/simulation/zombies'
import './play.css'

type Props=MenuProps&{initial?:Match,online?:OnlineSession,slot:number,stage:Stage,sound:Sound,complete:(s:Match,i:number)=>void,exit:()=>void,restart:()=>void}
type Phase='Loading'|'Intro'|'Countdown'|'Play'|'Paused'|'Failed'
export function Battle({p,initial,online,slot,stage,sound,complete,exit}:Props){
 const [flash,mark]=useState(0),[callout,say]=useState(''),[hurt,damage]=useState(0)
 const [phase,set]=useState<Phase>('Loading'),[count,tick]=useState(3),[match,paint]=useState<Match>(),[run,retry]=useState(0)
 const mode=initial?.mode??p.mode,rule=rules[mode],controls=useRef<Controls|null>(null),state=useRef<Phase>('Loading')
 function show(next:Phase){
 sound.paused=next==='Paused'
 state.current=next;set(next)
 const c=controls.current
 if(!c)return
 c.active=next==='Play'
 c.map=false
 if(next!=='Play')c.clear()
 else c.lock()
 }
 function pause(){if(state.current==='Play')show('Paused');else if(state.current==='Paused')show('Play')}
 useEffect(()=>{
 let dead=false,cleanup=()=>{}
 const c=new Controls({...p,mode},stage.renderer.domElement,pause)
 controls.current=c
 show('Loading')
 sound.track=mode
 const hide=()=>{if(!online&&document.hidden&&state.current==='Play')pause()}
 document.addEventListener('visibilitychange',hide)
 async function load(){
 const [{createMatch,step},{Field}]=await Promise.all([import('../../packages/simulation/index'),import('../../packages/engine/field')])
 if(dead)return
 let s=initial??createMatch({mode,map:p.map,difficulty:p.difficulty,characters:[p.character],seed:Math.floor(Math.random()*4294967296)})
 c.rig.yaw=s.players[slot].aimX<0?-Math.PI/2:Math.PI/2
 const field=new Field(s,slot,p,c);cleanup=()=>field.dispose()
 await field.prepare(s)
 if(dead)return
 field.draw(stage.renderer,s,0)
 show(online||run?'Countdown':'Intro');paint({...s});tick(3)
 let remaining=3,acc=0,cool=0,until=0
 const events=()=>{
 const me=s.players[slot]
 for(const e of s.events){
 field.event(e)
 if(e.type==='hit'&&e.id===slot)mark(performance.now()+190)
 if(e.type==='hit'&&e.target===slot)damage(performance.now()+240)
 if(e.message&&(e.id===slot||e.target===slot||e.type==='score')){say(e.message);until=performance.now()+1800}
 if(Math.hypot(e.x-me.x,e.z-me.z)<18)sound.cue(e.type,(e.x-me.x)/10)
 if(e.type==='hit'&&e.target===slot)void navigator.getGamepads?.().find(Boolean)?.vibrationActuator?.playEffect('dual-rumble',{duration:70,strongMagnitude:.26,weakMagnitude:.45}).catch(()=>{})
 }}
 stage.match=(dt)=>{
 c.poll()
 if(until&&performance.now()>until){say('');until=0}
 if(state.current==='Countdown'){
 remaining-=dt
 if(Math.ceil(remaining)!==Math.ceil(remaining+dt))sound.cue('score')
 tick(Math.max(1,Math.ceil(remaining)))
 if(remaining<=0)show('Play')
 }
 if(online){
 online.input(state.current==='Play'?c.read():{x:0,z:0,aimX:0,aimZ:0})
 const frame=online.sample()
 if(frame){s=frame;events();if(s.tick>0&&state.current==='Countdown')show('Play')}
 }else if(state.current==='Play'){
 acc+=dt
 while(acc>=1/60&&!s.over){step(s,[c.read()]);events();acc-=1/60}
 if(s.over){stage.match=undefined;complete(s,slot);return}
 }
 field.draw(stage.renderer,s,state.current==='Paused'?0:dt)
 cool-=dt
 if(cool<=0){paint({...s});cool=.065}
 }
 }
 void load().catch(e=>{console.error(e);if(!dead)show('Failed')})
 return()=>{dead=true;document.removeEventListener('visibilitychange',hide);stage.match=undefined;cleanup();c.dispose();sound.paused=false;sound.track='Play'}
 },[run])
 const me=match?.players[slot]
 function stick(e:PointerEvent<HTMLButtonElement>,aim:boolean){
 const c=controls.current
 if(!c)return
 if(e.type==='pointerdown')e.currentTarget.setPointerCapture(e.pointerId)
 if(!e.currentTarget.hasPointerCapture(e.pointerId))return
 const b=e.currentTarget.getBoundingClientRect(),x=((e.clientX-b.left)/b.width-.5)*2,z=((e.clientY-b.top)/b.height-.5)*2
 if(aim){c.ax=Math.min(1,Math.max(-1,x));c.az=Math.min(1,Math.max(-1,z));c.keys.add('fire')}else{c.x=x;c.z=z}
 }
 const binds=p.bindings
 const sprint=mode==='zombies'||mode==='royale'
 const fp=firstPerson(mode)
 const actions=(fp?['dash','interact','reload','crouch',...(mode==='royale'?[]:['swap'])]:['dash','skill','grenade','reload']) as (keyof typeof binds)[]
 const timer=Math.ceil(match?.time??0)
 const prompt=mode==='zombies'&&me&&match?nearStation(match,me):undefined
 const wait=match?.lift?Math.max(0,Math.ceil((match.lift.readyAt-match.tick)/60)):0
 const interactKey=controls.current?.pad?'B':binds.interact.replace('Key','')
 const promptCost=prompt?.kind==='lift'?0:prompt&&me?stationCost(me,prompt):0
 const liftReady=Boolean(match&&liftAvailable(match))
 const destOpen=Boolean(match&&prompt?.kind==='lift'&&prompt.destination!==undefined&&floorUnlocked(match,prompt.destination))
 const promptOwned=Boolean(prompt&&me&&(me.weapon===prompt.kind||me.holster?.weapon===prompt.kind))
 const hpPct=me?Math.max(0,Math.min(100,Math.ceil(me.hp))):0
 const shPct=me?Math.max(0,Math.min(100,Math.ceil(me.shield))):0
 const stamPct=me?Math.max(0,Math.min(100,Math.round(me.stamina))):0
 const hpTone=hpPct<=25?'low':hpPct<=50?'mid':'ok'
 return <>
 {phase==='Play'&&match&&me&&<div className="hud">
 <button className="view" onClick={()=>controls.current?.toggleMap()}>M • Map</button>
 {controls.current?.map&&<FieldMap s={match} slot={slot} close={()=>controls.current?.toggleMap()}/>}
 {fp&&me.hp>0&&!me.height&&<>
 <div className={'reticle '+(me.ads?'aiming ':'')+(flash>performance.now()?'hit':'')} data-ads={me.ads} data-hits={me.damageDealt} style={{width:2*(me.ads?4:8)+(me.cooldown>0?9:0)+Math.min(10,Math.hypot(me.vx,me.vz))+ (me.weapon==='SG'?14:0)}}>
 {[0,90,180,270].map(n=><i key={n} style={{transform:'rotate('+n+'deg)'}}/>)}</div>
 {hurt>performance.now()&&<div className="hurt"/>}
 {['ads','fire'].map(k=><button key={k} className={'touch-action '+k} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);controls.current?.keys.add(k)}} onLostPointerCapture={()=>controls.current?.keys.delete(k)}>{k==='ads'?'Aim':'Fire'}</button>)}
 </>}
 {callout&&<div className="callout">{callout}</div>}
 {mode==='strike'&&canBuy(match,me)&&<div className="supply">{(Object.keys(prices) as (keyof typeof prices)[]).map(item=><button key={item} disabled={prices[item]>me.points||item===me.weapon||item==='kit'&&(me.kit||me.team>0)} onClick={()=>{if(controls.current)controls.current.buy=item}}>{item} • {prices[item]}</button>)}</div>}
 <button title="Pause"  className="pause" onClick={pause}><Pause/></button>
 <div className="score"><b>{mode==='zombies'?'Wave '+match.round:match.scores[me.team]}</b>
 <span>{mode==='zombies'&&match.phase==='live'?me.points+' PT':Math.floor(timer/60)+':'+String(timer%60).padStart(2,'0')}</span>
 <b>{mode==='zombies'?me.kills+' KO':Math.max(...match.scores.filter((_,i)=>i!==me.team))}</b></div>
 <div className="objective">{mode==='cube_chase'?match.cube.owner===slot?'Protect the cube':<>Claim the cube <ArrowUp style={{transform:'rotate('+Math.atan2(match.cube.x-me.x,me.z-match.cube.z)+'rad)'}}/> {Math.floor(Math.hypot(match.cube.x-me.x,match.cube.z-me.z))}m</>:mode==='royale'?me.height?(me.height===60?'Interact to drop':'Descending')+' • '+Math.ceil(me.height)+' m':!me.maxAmmo?'Interact to collect supplies':'Ring '+Math.ceil(match.radius)+' m • Center '+Math.ceil(Math.hypot(me.x,me.z))+' m':mode==='strike'?match.phase+' • '+me.points+' PT • '+(me.team?'Attack':'Defend'):mode==='zombies'?match.lift?.trip&&riding(match,slot)?'Lift • '+floorName(match.lift.trip.to):match.phase==='break'?'Next wave incoming':match.lift?(me.deck?floorName(me.deck):me.x> -4&&me.z> -7.5?'Flight Line':'Airfield')+' • Survive':'Survive':rule.name+' • First to '+match.target}</div>
 {prompt&&me.hp>0&&<div className={'interact-prompt'+(prompt.kind!=='window'&&(promptCost>me.points||(prompt.kind==='lift'&&(!liftReady||!destOpen)))?' short':'')}>
 {prompt.kind==='lift'?<div className="prompt-line">{liftReady&&destOpen&&!wait&&<kbd>{interactKey}</kbd>}<span>{!liftReady?'Lift locked • Unlock Rooftop or Basement first':!destOpen?'Unlock '+floorName(prompt.destination!)+' first':wait?'Lift recharging • '+wait+'s':'Ride to '+floorName(prompt.destination!)}</span></div>
 :prompt.kind==='return'?<div className="prompt-line"><kbd>{interactKey}</kbd>Emergency exit • Hangar</div>
 :prompt.kind==='window'?prompt.boards<4?<>
 <div className="prompt-line"><kbd>{interactKey}</kbd><span>Hold to rebuild barrier <b>{prompt.boards}/4</b>{match.repairs<6?(match.double?' • +20 PT':' • +10 PT'):''}</span></div>
 <div className="prompt-bar"><i style={{width:Math.min(100,me.interacting/.65*100)+'%'}}/></div>
 </>:<div className="prompt-line muted"><span>Barrier intact • 4/4 planks</span></div>
 :prompt.kind==='door'?<div className="prompt-line"><kbd>{interactKey}</kbd><span>Open {prompt.name??'gate'} • <b>{promptCost} PT</b></span></div>
 :prompt.kind==='bench'?me.upgraded?<div className="prompt-line muted"><span>{me.weapon} already upgraded</span></div>
 :<div className="prompt-line"><kbd>{interactKey}</kbd><span>Upgrade {me.weapon} • <b>{promptCost} PT</b></span></div>
 :<div className="prompt-line"><kbd>{interactKey}</kbd><span>{promptOwned?`Buy ${prompt.kind} ammo`:`Buy ${prompt.kind}`} • <b>{promptCost} PT</b></span></div>}
 </div>}
 {me.hp<=0&&<h1 className="respawn">{me.respawn?'Return in '+Math.ceil(me.respawn):'Spectating • Q / E'}</h1>}
 <div className="health">
 <div className="vitals-top">
 <div className={'hp-num '+hpTone}><strong>{hpPct}</strong><span>HP</span></div>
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
 </div>
 <div className="actions">{actions.map(k=><button key={k} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);controls.current?.keys.add(k==='dash'&&sprint?'ShiftLeft':binds[k])}} onLostPointerCapture={()=>controls.current?.keys.delete(k==='dash'&&sprint?'ShiftLeft':binds[k])}><small>{controls.current?.pad?({dash:sprint?'L3':'A',skill:'Y',interact:'B',swap:'RB',grenade:'LB',reload:'X'} as Record<string,string>)[k]:k==='dash'&&sprint?'SHIFT':binds[k].replace('Key','')}</small>{k==='dash'&&fp?sprint?'Sprint':'Jump':k}{(k==='skill'||k==='dash'||k==='grenade')&&me[k]>0?' '+Math.ceil(me[k]):''}</button>)}</div>
 {(fp?[false]:[false,true]).map(aim=><button key={String(aim)} aria-label={aim?'Aim and fire':'Move'} className={'stick '+(aim?'aim':'')} onPointerDown={e=>stick(e,aim)} onPointerMove={e=>stick(e,aim)} onLostPointerCapture={()=>{const c=controls.current;if(!c)return;if(aim){c.keys.delete('fire');c.ax=c.az=0}else c.x=c.z=0}}>{aim?<Crosshair/>:<Move/>}</button>)}
 </div>}
 {phase==='Countdown'?<h1 className="count" key={count}>{count}</h1>:phase!=='Play'&&<div className="veil"><article>
 <Art mode={mode}><strong>{rule.name}</strong></Art>
 <h2>{phase==='Loading'?'Loading…':phase==='Failed'?'Map or character unavailable':phase==='Paused'?online?'Online • Match continues':'Paused':rule.maps[p.map]}</h2>
 <p>{titles[mode]}</p><p>{binds.up.replace('Key','')} {binds.left.replace('Key','')} {binds.down.replace('Key','')} {binds.right.replace('Key','')} to move • Aim and hold to fire • {sprint?'SHIFT':binds.dash} to {sprint?'sprint':fp?'jump':'dash'} • {binds.interact.replace('Key','')} to interact</p>{fp&&<p>Right-click or hold Aim to focus. M opens the map. Drag on touch to look, or use the right stick and triggers.</p>}{match?.lift&&<p>Flight Line opens the crash site. Behind spawn, choose a lift panel and gather your squad inside the yellow lines.</p>}{mode==='strike'&&<p>Supply phase • Interact for armor, swap to cycle purchases.</p>}
 <div className="row"><button onClick={exit}>Lobby</button>
 {online&&phase==='Paused'&&<button onClick={()=>online.cancel()}>Cancel match</button>}
 {!online&&(phase==='Paused'||phase==='Failed')&&<button onClick={()=>retry(r=>r+1)}>Restart</button>}
 {phase==='Intro'&&<button className="primary" onClick={()=>show('Countdown')}>Start</button>}
 {phase==='Paused'&&<button className="primary" onClick={pause}>Resume</button>}</div>
 </article></div>}
 </>
}
