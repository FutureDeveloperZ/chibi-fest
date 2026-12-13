import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Bell,ChevronRight,ChevronLeft,Coins,Settings as Gear,Users,Plus,Smile,Volume2,VolumeX,Star,Check,Gamepad2,Copy,Radio,PartyPopper,Heart,Menu} from 'lucide-react'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/kanit/latin-900-italic.css'
import '@fontsource/kanit/latin-800.css'
import './style.css'
import {Stage} from '../../packages/engine/stage'
import {award,read,save,quests,type Profile,type Result} from '../../packages/progression'
import {Sound} from '../../packages/audio'
import {rules,type Match} from '../../packages/simulation/types'
import {connect,type Room,type OnlineSession,type RequestRoom} from '../../packages/networking'
import {getChar,Art,Locker,Discover,Settings,Career,Extras,Options,titles} from './menu'
import {PartyFeed} from './PartyFeed'
import {Battle} from './play'
const initial=read()
const sound=new Sound(initial)
window.addEventListener('pointerdown',sound.unlock,{once:true})
window.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('button'))sound.click()})
let notify=(s:string)=>console.warn(s)
const stage=new Stage(initial,s=>notify(s))
const tabs=['Play','Discover','Locker','Shop','Season','Quests','Career']
const invite=new URLSearchParams(location.search).get('room')??''
let session:OnlineSession|undefined
function App(){
 const [p,set]=useState(initial),[page,show]=useState(invite?'Social':'Play'),[news,rotate]=useState(0),[error,warn]=useState(''),[status,statusChange]=useState('Local play'),[code,enter]=useState(invite),[room,update]=useState<Room>(),[game,start]=useState<{match?:Match,slot:number}>(),[result,finish]=useState<Result>(),[pop,open]=useState(''),[muted,mute]=useState(false)
 notify=warn
 const patch=(v:Partial<Profile>)=>set(old=>({...old,...v}))
 const hero=getChar(p.character),level=1+Math.floor(p.xp/500)
 function go(s:string){open('');show(s);finish(undefined)}
 function leave(){session?.leave();session=undefined;update(undefined);statusChange('Local play');start(undefined)}
 function play(){leave();finish(undefined);open('');start({slot:0})}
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
 useEffect(()=>{const timer=setInterval(()=>rotate(n=>(n+1)%3),8000);return()=>clearInterval(timer)},[])
 useEffect(()=>{
 function key(e:KeyboardEvent){
 if(game||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
 if(e.code==='Escape'){if(pop)open('');else go('Play')}
 if(e.code==='KeyB')stage.emote('talk_2')
 }
 addEventListener('keydown',key);return()=>removeEventListener('keydown',key)
 },[game,pop])
 useEffect(()=>{stage.party(room?.players.filter(m=>m.slot!==room.self).map(m=>m.character)??[])},[room])
 const props={p,patch,go,play,emote:stage.emote}
 const promo=(['ffa','zombies','royale'] as const)[news]
 const claims=quests(p).filter(q=>q.count>=q.target&&!p.claimed.includes(q.id)).length
 if(game)return <Battle {...props} stage={stage} sound={sound} online={game.match?session:undefined} initial={game.match} slot={game.slot} complete={complete} exit={()=>{leave();go('Play')}} restart={()=>start({slot:0})}/>
 return <div className={'shell '+page}>
 {page!=='Results'&&<header>
 <button className="brand" onClick={()=>go('Play')}><i>CHIBI</i><i>FEST<Star fill="currentColor"/></i></button>
 <nav>{tabs.map(t=><button className={page===t?'on':''} key={t} onClick={()=>go(t)}>{t}</button>)}</nav>
 <button className="icon mobile" title="Menu" onClick={()=>open(pop?'':'menu')}><Menu/></button>
 <div className="tools">
 <button title="Shop" onClick={()=>go('Shop')}><Coins className="gold"/>{p.coins}</button>
 <button className="icon" title="Social" onClick={()=>go('Social')}><Users/></button>
 <button className="icon" title="Notifications" onClick={()=>open(pop?'':'news')}><Bell/>{claims>0&&<b>{claims}</b>}</button>
 <button className="icon" title="Settings" onClick={()=>go('Settings')}><Gear/></button>
 <button className="avatar" title="Account" onClick={()=>open(pop?'':'account')}><img src={hero.portrait}/><i className={room?'online':''}/></button>
 </div></header>}
 {pop&&<div className="popup">{pop==='menu'?tabs.map(t=><button key={t} onClick={()=>go(t)}>{t}</button>):pop==='account'?<><h2>{p.name}</h2><p>{status}</p><button onClick={()=>go('Career')}>Edit profile</button><button onClick={()=>go('Social')}>Party</button></>:pop==='news'?<><h2>Festival mail</h2><button onClick={()=>go('Quests')}>{claims?claims+' rewards ready':'View active quests'}</button><button onClick={()=>go('Season')}>Season 01 • Lantern Circuit</button></>:['Hello','Cheer','Sprint','Rest'].map((n,i)=><button key={n} onClick={()=>{stage.emote(['talk_1','talk_2','run','idle'][i]);open('')}}>{n}</button>)}</div>}
 {page==='Play'&&<>
 <button className="promo" onClick={()=>{if(news===0)go('Season');else{patch({mode:promo,map:0});go('Discover')}}}><Art mode={promo}><small>{['Season 01','Survival','Squad play'][news]}</small><strong>{['Lantern Circuit','After dark','Wings of Victory'][news]}</strong><div className="dots">{[0,1,2].map(i=><i key={i} className={i===news?'active':''}/>)}</div></Art></button>
 {[-1,1].map(n=><button key={n} className={'invite '+(n===1?'right':'')} title="Invite to party" onClick={()=>go('Social')}>{room?.players.filter(m=>m.slot!==room.self)[n===1?1:0]?<Check/>:<Plus/>}</button>)}
 <div className="queue">
 <button className="choice" onClick={()=>go('Discover')}><Art mode={p.mode}><small>Change mode <ChevronRight/></small><strong>{rules[p.mode].name}</strong></Art></button>
 <div className="row"><button className="on" onClick={()=>go('Discover')}><Gamepad2/> Solo</button><button onClick={()=>go('Social')}><Users/> Party</button></div>
 <Options {...props}/><button className="primary big" onClick={play}>Play <ChevronRight/></button></div>
 <div className="level"><button onClick={()=>go('Career')}><span className="badge">{level}</span><div>{p.name}<progress max={500} value={p.xp%500}/><small>{p.xp%500} / 500 XP</small></div></button>
 <div className="row"><button title="Toggle audio" onClick={()=>mute(!muted)}>{muted?<VolumeX/>:<Volume2/>}</button><button onClick={()=>open(pop?'':'emotes')}><Smile/> Emote</button><button onClick={()=>go('Social')}><Users/> {room?.players.length??1}</button></div></div></>}
 {page==='Locker'&&<Locker {...props}/>}
 {page==='Discover'&&<Discover {...props}/>}
 {page==='Career'&&<Career {...props}/>}
 {page==='Settings'&&<Settings {...props}/>}
 {['Shop','Season','Quests'].includes(page)&&<Extras {...props} page={page}/>}
 {page==='Social'&&<main className="panel"><h1>Party</h1><p><Radio/> {status}</p>
 {room?<><h2>{rules[room.mode].name} • {room.code}</h2><button onClick={()=>navigator.clipboard.writeText(location.origin+'/?room='+room.code).then(()=>statusChange('Invite copied'),()=>statusChange('Share code '+room.code))}><Copy/> Copy invite</button>
 {room.players.map(m=><div key={m.slot} className="line"><img width="44" src={getChar(m.character).portrait}/>{m.name} {room.leader===m.slot&&<Star/>}<span>{!m.connected?'Away':m.ready?'Ready':'Waiting'}</span></div>)}
 <PartyFeed room={room} session={session}/><p>Two or more players can start when everyone is ready.</p>
 <div className="row"><button onClick={leave}>Leave</button><button className="primary" onClick={()=>session?.ready(!room.players.find(m=>m.slot===room.self)?.ready)}>{room.players.find(m=>m.slot===room.self)?.ready?'Unready':'Ready up'}</button></div></>:<>
 <button onClick={()=>go('Discover')}>{rules[p.mode].name} <ChevronRight/></button><Options {...props}/>
 <div className="row"><button onClick={()=>join('create')}>Private room</button><button onClick={()=>join('public')}>Find a party</button></div><div className="row"><input value={code} placeholder="Room code" maxLength={10} onChange={e=>enter(e.target.value.trim().toUpperCase())}/><button disabled={!code} onClick={()=>join('join')}>Join</button></div></>}
 </main>}
 {result&&<main className="panel"><small>{rules[result.mode].name}</small><h1>{result.win?'Victory!':'Match over'}</h1><h2>Score {result.score} • {result.kills} KOs</h2>
 {p.history.slice(1).every(h=>h.mode!==result.mode||h.score<result.score)&&<p><Star/> Personal best</p>}
 <h2 className="reward">+{result.xp} XP • +{Math.ceil(result.xp/5)} tokens</h2><progress value={p.xp%500} max={500}/><p>Level {level}</p>
 <div className="row"><button onClick={()=>go('Play')}>Lobby</button><button className="primary" onClick={()=>result.online?go('Social'):play()}>{result.online?'Party':'Replay'}</button></div></main>}
 {page!=='Play'&&!result&&<button className="back" onClick={()=>go('Play')}><ChevronLeft/> Lobby</button>}
 {error&&<button className="error" onClick={()=>{warn('');patch({character:'c010_00'})}}>{error} • Restore Rapi</button>}
 </div>
}
createRoot(document.getElementById('app')!).render(<App/>)
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>notify('Offline cache unavailable'))
