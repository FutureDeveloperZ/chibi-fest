import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ChevronLeft,Star} from 'lucide-react'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/kanit/latin-900-italic.css'
import '@fontsource/kanit/latin-800.css'
import './style.css'
import {Stage} from '../../packages/engine/stage'
import {award,read,save,type Profile,type Result} from '../../packages/progression'
import {Sound} from '../../packages/audio'
import {rules,type Match} from '../../packages/simulation/types'
import {connect,type Room,type OnlineSession,type RequestRoom} from '../../packages/networking'
import {Locker,Discover,Settings,Career} from './menu'
import {Lobby,LobbyHeader,type Popup} from './Lobby'
import {PartyLobby} from './PartyLobby'
import {Battle} from './play'
import {HudEditor} from './HudEditor'
import {MobileGuard,enterMobileFullscreen} from './MobileGuard'
const initial=read()
const sound=new Sound(initial)
window.addEventListener('pointerdown',sound.unlock,{once:true})
window.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('button'))sound.click()})
let notify=(s:string)=>console.warn(s)
const stage=new Stage(initial,s=>notify(s))
// The store and live events are paused. Keep previous unlocks and balances intact.
const pages=new Set(['Play','Discover','Locker','Career','Settings','Social'])
const invite=new URLSearchParams(location.search).get('room')??''
let session:OnlineSession|undefined
function App(){
 const [p,set]=useState(initial),[page,show]=useState(invite?'Social':'Play'),[error,warn]=useState(''),[status,statusChange]=useState('Local play'),[code,enter]=useState(invite),[room,update]=useState<Room>(),[game,start]=useState<{match?:Match,slot:number}>(),[result,finish]=useState<Result>(),[pop,open]=useState<Popup>(''),[muted,mute]=useState(false),[editingHud,setEditingHud]=useState(false)
 notify=warn
 const patch=(v:Partial<Profile>)=>{
   if(v.character&&room&&!room.playing)session?.outfit(v.character)
   set(old=>({...old,...v}))
 }
 const [destination,returnTo]=useState('Play')
 const level=1+Math.floor(p.xp/500)
 function go(s:string){
   if(s==='Discover'&&page!=='Discover')returnTo(page==='Social'?'Social':'Play')
   open('');show(pages.has(s)?s:'Play');finish(undefined)
 }
 function leave(){session?.leave();session=undefined;update(undefined);statusChange('Local play');start(undefined)}
 function play(){
  if(matchMedia('(pointer: coarse)').matches)void enterMobileFullscreen()
  leave();finish(undefined);open('');start({slot:0})
 }
 function complete(s:Match,slot:number){
 const me=s.players[slot],win=s.winner===me.team
 const score=s.mode==='zombies'?s.round:s.mode==='cube_chase'?s.scores[me.team]:me.kills
 const r={mode:s.mode,win,score,kills:me.kills,at:Date.now(),seconds:Math.floor(s.tick/60),xp:40+Math.min(100,me.kills*4)+(win?60:0),online:!!session}
 set(old=>award(old,r));start(undefined);finish(r);show('Results');sound.track='Play';sound.finish(win);stage.emote(win?'talk_2':'death')
 }
 function join(kind:RequestRoom['kind']){
 leave()
 session=connect({kind,code,name:p.name||'Commander',mode:p.mode,map:p.map,character:p.character},{
 status:statusChange,room:r=>{update(r);patch({mode:r.mode,map:r.map})},start:(match,slot)=>{finish(undefined);start({match,slot})},end:complete,cancel:()=>{start(undefined);go('Social')}
 })
 }
 useEffect(()=>{
 try{save(p)}catch{warn('Local storage is full. Changes are temporary.')}
 stage.set(p,page);sound.prefs=muted?{...p,volume:0}:p
 document.documentElement.style.setProperty('--scale',String(p.scale))
 },[p,page,muted])

 useEffect(()=>{
 function key(e:KeyboardEvent){
 if(game||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
 if(e.code==='Escape'){if(pop)open('');else go('Play')}
 if(e.code==='KeyB'&&page==='Play')open(pop==='emotes'?'':'emotes')
 }
 addEventListener('keydown',key);return()=>removeEventListener('keydown',key)
 },[game,pop,page])
 useEffect(()=>{stage.party(room?.players.filter(m=>m.slot!==room.self).map(m=>m.character)??[])},[room])
 const props={p,patch,go,play,emote:stage.emote}
 const hub={...props,page,room,muted,mute,pop,open,status,leave,ready:()=>session?.ready(!room?.players.find(m=>m.slot===room.self)?.ready)}
 if(game)return <><Battle {...props} stage={stage} sound={sound} online={game.match?session:undefined} leader={room?.self===room?.leader} initial={game.match} slot={game.slot} complete={complete} exit={()=>{leave();go('Play')}} restart={()=>start({slot:0})}/><MobileGuard/></>
 return <div className={'shell '+page+(p.motion?'':' still')}>
 {page!=='Results'&&<LobbyHeader {...hub}/>}
 {(page==='Play'||page==='Social')&&<Lobby {...hub}/>}
 {page==='Locker'&&<Locker {...props}/>}
 {page==='Discover'&&<Discover {...props} destination={destination}/>}
 {page==='Career'&&<Career {...props}/>}
 {page==='Settings'&&<Settings {...props} openHudEditor={()=>setEditingHud(true)}/>}
 {page==='Social'&&<PartyLobby {...hub} key={room?.code??'join'} session={session} code={code} enter={enter} join={join}/>}
 {result&&<main className="panel"><small>{rules[result.mode].name}</small><h1>{result.win?'Victory!':'Match over'}</h1><h2>Score {result.score} • {result.kills} KOs</h2>
 {p.history.slice(1).every(h=>h.mode!==result.mode||h.score<result.score)&&<p><Star/> Personal best</p>}
 <h2 className="reward">+{result.xp} XP</h2><progress value={p.xp%500} max={500}/><p>Level {level}</p>
 <div className="row"><button onClick={()=>go('Play')}>Lobby</button><button className="primary" onClick={()=>result.online?go('Social'):play()}>{result.online?'Party':'Replay'}</button></div></main>}
 {page!=='Play'&&page!=='Social'&&!result&&<button className="back" onClick={()=>go('Play')}><ChevronLeft/> Lobby</button>}
 {error&&<button className="error" onClick={()=>{warn('');patch({character:'c010_00'})}}>{error} • Restore Rapi</button>}
 {editingHud&&<HudEditor p={p} onSave={hudLayout=>patch({hudLayout})} onClose={()=>setEditingHud(false)}/>}
 <MobileGuard/>
 </div>
}
createRoot(document.getElementById('app')!).render(<App/>)
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>notify('Offline cache unavailable'))
