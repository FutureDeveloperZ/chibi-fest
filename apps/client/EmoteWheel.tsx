import { useEffect, useRef, useState } from 'react'
import { Music2, X } from 'lucide-react'
import { emotes, findEmote } from '../../packages/characters/emotes'
import { emoteSlotCount } from '../../packages/progression'
import './emote-wheel.css'

export function EmoteWheel({slots,close,play}:{
  slots:readonly (string|null)[]
  close:()=>void
  play:(id:string)=>void
}) {
  const dialog=useRef<HTMLDivElement>(null)
  const actions=useRef({close,play,slots})
  actions.current={close,play,slots}
  useEffect(()=>{
    const previous=document.activeElement
    dialog.current?.focus()
    const key=(event:KeyboardEvent)=>{
      const {close,play,slots}=actions.current
      const index=/^Digit[1-8]$/.test(event.code)?Number(event.code.at(-1))-1:-1
      if(index<0&&event.code!=='Escape'&&event.code!=='KeyB')return
      event.preventDefault()
      event.stopImmediatePropagation()
      if(event.repeat)return
      if(index<0){close();return}
      const entry=findEmote(slots[index]??'')
      if(entry){close();play(entry.id)}
    }
    window.addEventListener('keydown',key,true)
    return ()=>{
      window.removeEventListener('keydown',key,true)
      if(previous instanceof HTMLElement&&previous.isConnected)previous.focus()
    }
  },[])
  return <div className="emote-overlay" onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="emote-dial" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Emote wheel"
      onKeyDown={event=>{
        if(event.key!=='Tab')return
        const buttons=Array.from(dialog.current?.querySelectorAll('button:not(:disabled)')??[])
        const edge=event.shiftKey?buttons[0]:buttons.at(-1)
        if(document.activeElement===edge){
          event.preventDefault()
          const next=event.shiftKey?buttons.at(-1):buttons[0]
          if(next instanceof HTMLElement)next.focus()
        }
      }}>
      {Array.from({length:emoteSlotCount},(_,i)=>{
        const entry=findEmote(slots[i]??'')
        const angle=i*2*Math.PI/emoteSlotCount
        return <button key={i} className="emote-segment" disabled={!entry}
          title={entry?.label??'Assign this slot in the Locker'}
          style={{left:50+36*Math.sin(angle)+'%',top:50-36*Math.cos(angle)+'%'}}
          onClick={()=>{if(entry){close();play(entry.id)}}}>
          <kbd>{i+1}</kbd><span>{entry?.label??'Empty'}</span>
        </button>
      })}
      <button className="emote-center" onClick={close} aria-label="Close emote wheel">
        <X size={18}/><span>Emotes</span>
      </button>
    </div>
  </div>
}

export function EmoteSlots({slots,assign,preview}:{
  slots:readonly (string|null)[]
  assign:(slots:(string|null)[])=>void
  preview:(id:string)=>void
}) {
  const [query,search]=useState('')
  const [slot,select]=useState(0)
  const filtered=emotes.filter(e=>e.label.toLowerCase().includes(query.trim().toLowerCase()))
  function equip(id:string|null){
    assign(Array.from({length:emoteSlotCount},(_,i)=>i===slot?id:slots[i]??null))
  }
  return <div className="emote-editor">
    <div className="emote-slot-grid" role="group" aria-label="Wheel slots">
      {Array.from({length:emoteSlotCount},(_,i)=><button key={i} onClick={()=>select(i)} aria-pressed={i===slot}>
        <kbd>{i+1}</kbd> {findEmote(slots[i]??'')?.label??'Empty'}
      </button>)}
    </div>
    <div className="emote-editor-tools">
      <input type="search" aria-label="Search emotes" placeholder="Search emotes" value={query}
        onChange={e=>search(e.target.value)}/>
      <button onClick={()=>equip(null)} disabled={!slots[slot]}>Clear slot {slot+1}</button>
    </div>
    {filtered.map(e=><div className="emote-choice" key={e.id}>
      <button aria-label={'Assign '+e.label+' to slot '+(slot+1)} aria-pressed={slots[slot]===e.id}
        onClick={()=>equip(e.id)}>{e.label}</button>
      <button aria-label={'Preview '+e.label} onClick={()=>preview(e.id)}><Music2 size={16}/></button>
    </div>)}
    {!filtered.length&&<p>No matching emotes.</p>}
  </div>
}
