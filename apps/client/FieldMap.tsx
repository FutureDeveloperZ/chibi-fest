import {TacticalMap} from "./TacticalMap"
import {floorView,floorName} from '../../packages/simulation/airfield'
import type {Match} from '../../packages/simulation/types'
import {rules} from '../../packages/simulation/types'
/** Only allies and shared map objectives are displayed. */
export function FieldMap({s,slot,close}:{s:Match,slot:number,close:()=>void}){
 const me=s.players[slot],r=s.width/90
 if(s.mode==="zombies")return <TacticalMap s={s} me={me} close={close}/>
 return <div className="veil fieldmap">
 <article><h2>{rules[s.mode].maps[s.map]}{s.lift?' / '+floorName(me.deck):''}</h2>
 <svg viewBox={[-s.width/2,-s.depth/2,s.width,s.depth].join(' ')} aria-label="Field map">
 <rect x={-s.width/2} y={-s.depth/2} width={s.width} height={s.depth} fill="#17285c"/>
 {floorView(s,me.deck).cover.map((c,i)=><rect key={i} x={c.x-c.w/2} y={c.z-c.d/2} width={c.w} height={c.d} fill="#6e89b2"/>)}
 {s.mode==='royale'&&<circle r={s.radius} fill="none" stroke="#4be9ff" strokeWidth={r*.35}/>}
 {s.mode==='cube_chase'&&<rect x={s.cube.x-r} y={s.cube.z-r} width={r*2} height={r*2} fill="#ffe642"/>}
 {s.sites.map((p,i)=><circle key={i} cx={p.x} cy={p.z} r="3" fill="#ff5678"/>)}
 {s.stations.filter(q=>!q.open&&(q.deck??0)===me.deck).map((q,i)=><circle key={i} cx={q.x} cy={q.z} r={r*1.5} fill={q.device==='box'?'#ffbf48':q.device==='trap'||q.device==='turret'?'#ff745a':q.kind==='lift'?'#df79ff':q.kind==='return'?'#fff':q.kind==='door'?'#ff8a29':'#62e6b3'}/>)}
 {s.players.filter(p=>p.deck===me.deck&&p.team===me.team&&p.hp>0).map(p=><g key={p.id} transform={'translate('+p.x+' '+p.z+') rotate('+Math.atan2(p.aimZ,p.aimX)*180/Math.PI+') scale('+r+')'}><path d="M 2.5 0 L -1.7 1.5 L -1 0 L -1.7 -1.5 Z" fill={p.id===slot?'#fff569':'#81fbff'} stroke="#141644" strokeWidth=".35"/></g>)}
 </svg><p>Yellow • You &nbsp; Cyan • Squad{s.lift?'　Violet • Lift　Orange • Gate':''}</p><button onClick={close}>Close map</button></article></div>
}