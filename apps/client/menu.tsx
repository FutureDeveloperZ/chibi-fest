import { versionedAsset } from '../../packages/assets/version'
import {EmoteSlots} from './EmoteWheel'
import {portraitStyle} from './portrait'
import {useState,type ReactNode} from 'react'
import {Check,Heart,Search,Shuffle,Star,Trophy,Users,Clock,ChevronRight,Save} from 'lucide-react'
import {roster} from '../../packages/characters'
import type {SyncedInventory} from './cloud'

export function rosterUnitCode(id:string){
 const m=/^c(\d+)_/.exec(id)
 return m?String(parseInt(m[1],10)):''
}
import {rules,type Mode} from '../../packages/simulation/types'
import {qualities,quests,type Profile} from '../../packages/progression'
export const titles={
 cube_chase:'Hold the Harmony Cube to earn one point each second. Reach 100 as a team.',
 skirmish:'Fight together in a three-on-three race to 20 eliminations.',
 ffa:'Every player for themselves. Earn 15 eliminations to win.',
 instagib:'One hit, one elimination. Race the other team to 25.',
 gun_game:'Earn two eliminations per tier to complete all six stages.',
 strike:'Secure or defend the sites. Hold interact at the objective. Win seven rounds.',
 zombies:'Survive the waves. Hold interact to repair barriers, unlock doors and buy upgrades.',
 royale:'Drop from the carrier with interact. Collect supplies and stay inside the ring with your squad.'
}
export const modes=Object.keys(titles) as Mode[]
// Temporarily restrict the mode selector to Zombies while other modes are being reworked.
const activeModes:Mode[]=['zombies']
export function Art({mode,children}:{mode:Mode,children?:ReactNode}){
 if(mode==='zombies')return <div className="art art-zombies">{children}</div>
 const i=modes.indexOf(mode)
 return <div className="art" style={{backgroundPosition:(i%2)*100+'% '+Math.floor(i/2)*100/3+'%'}}>{children}</div>
}
export const getChar=(id:string)=>roster.find(c=>c.id===id)??roster[0]
export type MenuProps={p:Profile,patch:(v:Partial<Profile>)=>void,go:(s:string)=>void,play:()=>void,emote:(s:string)=>void}
export function Options({p,patch}:MenuProps){
 return <div className="row"><select aria-label="Map" value={p.map} onChange={e=>patch({map:+e.target.value})}>{rules[p.mode].maps.map((n,i)=><option key={n} value={i}>{n}</option>)}</select>
 <select aria-label="Difficulty" value={p.difficulty} onChange={e=>patch({difficulty:+e.target.value})}>{['Easy','Casual','Normal','Hard','Nightmare'].map((n,i)=><option key={n} value={i}>{n}</option>)}</select></div>
}
export function Discover(props:MenuProps&{destination:string}){
 const {p,patch,play,go}=props
 const [q,search]=useState(''),[tab,filter]=useState('All games'),[detail,show]=useState(false)
 const recent=[...new Set(p.history.map(r=>r.mode).filter(m=>activeModes.includes(m)))]
 const groups:Record<string,Mode[]>={'All games':activeModes,Recent:recent,Favorites:activeModes.filter(m=>p.stars.includes(m)),Solo:activeModes,Multiplayer:activeModes,Cooperative:activeModes,Survival:activeModes}
 const best=p.history.filter(h=>h.mode===p.mode).map(h=>h.score)
 const list=groups[tab].filter(m=>rules[m].name.toLowerCase().includes(q.toLowerCase()))
 const shelf=(name:string,items:Mode[])=><section><h2>{name}</h2><div className="cards">{items.map(m=><button key={m} onClick={()=>{patch({mode:m,map:m===p.mode?p.map:m==='zombies'?1:0});show(true)}}><Art mode={m}><strong>{rules[m].name}</strong></Art><span><Users/> {rules[m].players} slots {p.stars.includes(m)&&<Heart fill="#ff5799"/>}</span></button>)}</div></section>
 return <main className="discover"><div className="row"><h1>Discover</h1><label className="search"><Search/><input placeholder="Find a game" value={q} onChange={e=>search(e.target.value)}/></label></div>
 <div className="row tabs">{Object.keys(groups).map(g=><button className={g===tab?'on':''} key={g} onClick={()=>filter(g)}>{g}</button>)}</div>
 {!list.length?<p>No games in this selection.</p>:tab==='All games'&&!q?<>{shelf('Available modes',list)}{recent.length>0&&shelf('Jump back in',recent)}</>:shelf(tab,list)}
 {detail&&<div className="veil" role="dialog" aria-label={rules[p.mode].name} onClick={()=>show(false)}><article onClick={e=>e.stopPropagation()}><Art mode={p.mode}><strong>{rules[p.mode].name}</strong></Art>
 <p>{titles[p.mode]}</p><p><Users/> {rules[p.mode].players} player slots • {rules[p.mode].seconds?Math.ceil(rules[p.mode].seconds/60)+' min timer':'Endless waves'} {best.length>0&&' • Best '+Math.max(...best)}</p>
 <Options {...props}/><p>Move with WASD, aim with the pointer and hold to fire. Use touch sticks or a gamepad on supported devices.</p>
 <div className="row"><button onClick={()=>show(false)}>Back</button><button aria-label="Favorite mode" onClick={()=>patch({stars:toggle(p.stars,p.mode)})}><Heart fill={p.stars.includes(p.mode)?'#ff5799':'none'}/></button><button onClick={()=>go(props.destination)}>Select</button><button className="primary" onClick={play}>Play solo</button></div></article></div>}
 </main>
}
function toggle(arr:string[],v:string){return arr.includes(v)?arr.filter(x=>x!==v):[...arr,v]}
export function Locker({p,patch,emote,inventory}:MenuProps&{inventory?:SyncedInventory|null}){
 const [tab,set]=useState('Character'),[q,search]=useState(''),[sort,order]=useState('Roster')
 const hero=getChar(p.character)
 const ownedRes=inventory?new Set(inventory.resourceIds??Object.keys(inventory.units)):null
 const pool=ownedRes?roster.filter(c=>{
  const code=rosterUnitCode(c.id)
  return (code&&ownedRes.has(code))||(ownedRes.size===0&&c.id==='c010_00')
 }):roster
 const list=pool.filter(c=>c.name.toLowerCase().includes(q.toLowerCase())&&(sort!=='Favorites'||p.stars.includes(c.id)))
 if(sort==='A–Z')list.sort((a,b)=>a.name.localeCompare(b.name))
 else list.sort((a,b)=>Number(/^C\d+$/.test(a.name))-Number(/^C\d+$/.test(b.name)))
 const outfit={character:p.character,effect:p.effect,pet:p.pet}
 return <><main className="panel locker"><h1>Locker</h1>
 <div className="row tabs">{['Character','Style','Emotes','Presets'].map(t=><button key={t} className={tab===t?'on':''} onClick={()=>set(t)}>{t}</button>)}</div>
 {tab==='Character'?<>
 <div className="row"><input type="search" placeholder="Search outfits" value={q} onChange={e=>search(e.target.value)}/><select aria-label="Sort" value={sort} onChange={e=>order(e.target.value)}>{['Roster','A–Z','Favorites'].map(s=><option key={s}>{s}</option>)}</select><button title="Random outfit" disabled={!list.length} onClick={()=>patch({character:list[Math.floor(Math.random()*list.length)].id})}><Shuffle/></button></div>
 {!list.length&&<p>{sort==='Favorites'?'No matching favorites. Use the heart to save an outfit.':'No outfits found.'}</p>}<div className="grid">{list.map(c=><button aria-label={c.name} title={c.name} key={c.id} className={hero===c?'equipped':''} onClick={()=>patch({character:c.id})}><img loading="lazy" style={portraitStyle(c.id)} src={versionedAsset(c.portrait)} alt=""/>{hero===c&&<Check/>}</button>)}</div>
 </>:tab==='Style'?<><h2>Aura</h2>{p.owned.filter(n=>n!=='Mochi').map(n=><button key={n} onClick={()=>patch({effect:n})}>{n} {n===p.effect&&<Check/>}</button>)}{p.owned.includes('Mochi')&&<><h2>Companion</h2><button onClick={()=>patch({pet:!p.pet})}>Mochi {p.pet&&<Check/>}</button></>}</>:tab==='Emotes'?<EmoteSlots slots={p.emoteSlots} assign={emoteSlots=>patch({emoteSlots})} preview={emote}/>:<>
 <button onClick={()=>patch({loadouts:[outfit,...p.loadouts].slice(0,10)})}><Save/> Save current look</button>
 {p.loadouts.map((s,i)=><div key={i} className="line"><button onClick={()=>patch(s)}>{getChar(s.character).name} • {s.effect}</button><button onClick={()=>patch({loadouts:p.loadouts.filter((_,j)=>j!==i)})}>Remove</button></div>)}</>}
 </main><aside className="identity"><small>{hero.rarity} • Outfit</small><h2>{hero.name}</h2><button onClick={()=>patch({stars:toggle(p.stars,hero.id)})}><Heart fill={p.stars.includes(hero.id)?'#ff5799':'none'}/> Favorite</button> <button onClick={()=>{patch({loadouts:[outfit,...p.loadouts].slice(0,10)});set('Presets')}}><Save/> Save look</button></aside></>
}
export function Career({p,patch}:MenuProps){
 const n=p.history.length,w=p.history.filter(h=>h.win).length
 const stats=modes.map(mode=>({mode,games:p.history.filter(h=>h.mode===mode)})).filter(s=>s.games.length).sort((a,b)=>b.games.length-a.games.length)
 return <main className="panel"><h1>Career</h1><div className="line"><input aria-label="Profile name" maxLength={20} value={p.name} onChange={e=>patch({name:e.target.value})}/><h2>LV {1+Math.floor(p.xp/500)}</h2></div><p>{getChar(p.character).name} • Local records</p>
 <div className="stats">{[[n,'Matches'],[w,'Victories'],[n?Math.round(w*100/n)+'%':'—','Win rate'],[Math.floor(p.history.reduce((a,h)=>a+h.seconds,0)/60)+'m','Time played']].map(([v,l])=><div key={l}><b>{v}</b>{l}</div>)}</div>
 {stats.length>0&&<><h2>Favorite • {rules[stats[0].mode].name}</h2>{stats.map(({mode,games})=><div className="line" key={mode}>{rules[mode].name} <span>{games.length} played • Best {Math.max(...games.map(h=>h.score))}</span></div>)}</>}
 <h2>Match history</h2>{!n&&<p>Finish your first match to record a result.</p>}{p.history.slice(0,25).map(h=><div className="line" key={h.at}><Clock/>{new Date(h.at).toLocaleDateString()} • {rules[h.mode].name}<span>{h.win?'Victory':'Finished'} • {h.kills} KOs • +{h.xp} XP</span></div>)}</main>
}
export function Extras({page,p,patch,go}:MenuProps&{page:string}){
 const levels=Math.floor(p.xp/500)+1
 return <main className="panel"><h1>{page}</h1>{page==='Shop'?<>
 <h2>Prize booth • {p.coins} tokens</h2>{['Starlight','Sakura','Mochi'].map((n,i)=><div className="line" key={n}><Star/>{n} • {i===2?'Bunny companion':'Aura'}
 {p.owned.includes(n)?<button onClick={()=>{patch(i===2?{pet:true}:{effect:n});go('Locker')}}>Equip</button>:<button disabled={p.coins<i*25} onClick={()=>patch({coins:p.coins-i*25,owned:[...p.owned,n]})}>{25*i} tokens</button>}</div>)}<p>Tokens come from playing matches and completing quests.</p></>:page==='Season'?<><Art mode="ffa"><strong>Lantern Circuit</strong></Art><h2>Season 01 • Level {levels}</h2><progress value={p.xp%500} max="500"/><p>{p.xp%500} / 500 XP</p>
 {[2,3,5,10,20].map(l=><div className="line" key={l}>Level {l} • {l*10} tokens<button disabled={l>levels||p.claimed.includes('lv'+l)} onClick={()=>patch({claimed:[...p.claimed,'lv'+l],coins:p.coins+10*l})}>{p.claimed.includes('lv'+l)?'Claimed':'Claim'}</button></div>)}</>:quests(p).map(q=><div key={q.id} className="line"><Trophy/><div>{q.title}<progress max={q.target} value={q.count}/></div><button disabled={q.count<q.target||p.claimed.includes(q.id)} onClick={()=>patch({coins:p.coins+20,claimed:[...p.claimed,q.id]})}>{p.claimed.includes(q.id)?'Claimed':'+20 tokens'}</button></div>)}</main>
}
export function Settings({p,patch,openHudEditor}:MenuProps&{openHudEditor?:()=>void}){
 const [key,set]=useState<keyof Profile['bindings']>()
 return <main className="panel"><h1>Settings</h1><div className="line">Graphics<select aria-label="Graphics" value={p.quality} onChange={e=>{const n=+e.target.value;patch({quality:n,...n<5?{resolution:[.5,.68,.85,1,1.25][n],shadows:n>=2}:{}})}}>{qualities.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></div>
 {(['resolution','scale','sensitivity','volume','music','sfx','voice','ui'] as const).map((k,i)=><label className="line" key={k}>{['Resolution','UI scale','Sensitivity','Master','Music','Effects','Squad voices','Interface'][i]}<input type="range" min={[.5,.8,.25][i]||0} max={[1.5,1.25,2][i]||100} step={i<3?.05:1} value={p[k]} onChange={e=>patch({[k]:+e.target.value,...k==='resolution'?{quality:5}:{}})}/>{Math.round(p[k]*(i<3?100:1))}%</label>)}
 {(['shadows','motion','shake','invert','contrast','adaptive','bob','reducedFlashes'] as const).map((k,i)=><label className="line" key={k}>{['Dynamic shadows','Menu motion','Screen shake','Invert vertical aim','High contrast teams','Adaptive resolution','Head bob','Reduce flashes'][i]}<input type="checkbox" checked={p[k]} onChange={()=>patch({[k]:!p[k],...k==='shadows'?{quality:5}:{}})}/></label>)}
 <label className="line">Map brightness<input type="range" min=".75" max="1.6" step=".05" value={p.brightness} onChange={e=>patch({brightness:+e.target.value})}/>{Math.round(p.brightness*100)}%</label>
 <label className="line">First-person FOV<input type="range" min="55" max="100" step="1" value={p.fov} onChange={e=>patch({fov:+e.target.value})}/>{p.fov}°</label><h2>Controls</h2>{openHudEditor&&<div className="line">Mobile HUD &amp; Buttons<button onClick={openHudEditor}>Customize Layout</button></div>}{(Object.keys(p.bindings) as (keyof Profile['bindings'])[]).map(k=><div className="line" key={k}>{k}<button onClick={()=>set(k)} onBlur={()=>set(undefined)} onKeyDown={e=>{if(k===key){e.preventDefault();e.stopPropagation();const b={...p.bindings};for(const a of Object.keys(b) as (keyof typeof b)[])if(b[a]===e.code)b[a]=b[k];b[k]=e.code;patch({bindings:b});set(undefined)}}}>{key===k?'Press key':p.bindings[k]}</button></div>)}</main>
}
