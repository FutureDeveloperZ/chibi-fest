import { ArrowDown, ArrowUp, Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { type PointerEvent, useMemo, useRef, useState } from 'react'
import {
  type HudItemId,
  type HudLayout,
  type HudSlot,
  hudItems,
  hudPresets,
  type Profile,
  sanitizeHudLayout,
} from '../../../../packages/progression'
import { createMatch } from '../../../../packages/simulation/index'
import type { Match } from '../../../../packages/simulation/types'
import { ZombieHUD } from '../hud/ZombieHUD'
import { TouchControls } from './TouchControls'
import './hud-editor.css'

type Props = {
  p: Profile
  match?: Match
  slot?: number
  onSave: (layout: HudLayout) => void
  onClose: () => void
}

function previewMatch(character: string): Match {
  const s = createMatch({ mode: 'zombies', humans: 4, map: 1, characters: [character] })
  s.phase = 'live'
  s.round = 9
  s.tick = 7704
  s.pending = 2
  s.double = 18
  s.purge = 5
  s.players.forEach((pl, i) => {
    pl.points = [5750, 13250, 2460, 580][i]
    pl.kills = [26, 12, 36, 7][i]
  })
  const me = s.players[0]
  me.perks = ['Quick Revive', 'Juggernog', 'Double Tap', 'Speed Cola']
  Object.assign(me, {
    hp: 185,
    ammo: 6,
    reserve: 108,
    stamina: 78,
    holster: { weapon: 'SMG', ammo: 24, reserve: 96 },
  })
  const win = s.stations.find((q) => q.kind === 'window')
  if (win) {
    Object.assign(me, { x: win.x, z: win.z, interacting: 0.32 })
    win.boards = 2
  }
  return s
}

const labelOf = (id: HudItemId) => hudItems.find((i) => i.id === id)?.label ?? id

export function HudEditor({ p, match, slot = 0, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<HudLayout>(() => sanitizeHudLayout(p.hudLayout))
  const [selected, setSelected] = useState<HudItemId>('fire')
  const [dockBottom, setDockBottom] = useState(false)
  const drag = useRef<{ id: HudItemId; pointerId: number; offsetX: number; offsetY: number } | null>(
    null,
  )
  const stageRef = useRef<HTMLDivElement>(null)

  const sample = useMemo(() => match ?? previewMatch(p.character), [match, p.character])
  const me = sample.players[slot] ?? sample.players[0]

  function updateSlot(id: HudItemId, patch: Partial<HudSlot>) {
    setDraft((prev) => {
      const merged = { ...prev[id], ...patch }
      const cleaned = sanitizeHudLayout({ ...prev, [id]: merged })
      return cleaned
    })
  }

  function resetItem(id: HudItemId) {
    setDraft((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    const target = (e.target as Element | null)?.closest('[data-hud-id]') as HTMLElement | null
    if (!target) return
    const id = target.getAttribute('data-hud-id') as HudItemId | null
    if (!id) return
    e.preventDefault()
    e.stopPropagation()
    setSelected(id)
    const box = target.getBoundingClientRect()
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    drag.current = { id, pointerId: e.pointerId, offsetX: e.clientX - cx, offsetY: e.clientY - cy }
    stageRef.current?.setPointerCapture(e.pointerId)
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    e.preventDefault()
    e.stopPropagation()
    const w = Math.max(1, window.innerWidth)
    const h = Math.max(1, window.innerHeight)
    let x = ((e.clientX - d.offsetX) / w) * 100
    let y = ((e.clientY - d.offsetY) / h) * 100
    // Gentle center-line magnetic snap for clean symmetry
    if (Math.abs(x - 50) < 1.2) x = 50
    x = Math.max(4, Math.min(96, Math.round(x * 10) / 10))
    y = Math.max(6, Math.min(94, Math.round(y * 10) / 10))
    updateSlot(d.id, { x, y })
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== e.pointerId) return
    drag.current = null
  }

  const current = draft[selected] ?? {}
  const scale = current.scale ?? 1
  const opacity = current.opacity ?? 1

  return (
    <div
      className="hud-editor"
      role="dialog"
      aria-modal="true"
      aria-label="Customize mobile HUD and controls"
    >
      <div
        ref={stageRef}
        className="hud zombies no-motion hud-editor-preview"
        data-selected={selected}
        onPointerDownCapture={handlePointerDown}
        onPointerMoveCapture={handlePointerMove}
        onPointerUpCapture={handlePointerUp}
        onPointerCancelCapture={handlePointerUp}
      >
        <div className="editor-grid" aria-hidden="true" />
        <ZombieHUD
          s={sample}
          me={me}
          interactKey="E"
          reloadKey="R"
          swapKey="Q"
          pad={false}
          toggle={() => {}}
          pause={() => {}}
          layout={draft}
        />
        <div className="reticle" style={{ width: 22 }}>
          {[0, 90, 180, 270].map((n) => (
            <i key={n} style={{ transform: 'rotate(' + n + 'deg)' }} />
          ))}
        </div>
        <TouchControls
          controls={null}
          mode={sample.mode}
          match={sample}
          me={me}
          binds={p.bindings}
          layout={draft}
        />
        <style>{`.hud-editor-preview [data-hud-id="${selected}"]{outline:2px solid #66ecff!important;outline-offset:4px;box-shadow:0 0 0 4px rgba(102,236,255,.22),0 0 22px rgba(102,236,255,.55)!important;z-index:12!important}`}</style>
      </div>

      <aside className={'hud-editor-bar' + (dockBottom ? ' bottom' : '')} aria-label="Layout controls">
        <div className="editor-head">
          <span className="editor-badge">
            <SlidersHorizontal />
            <strong>{labelOf(selected)}</strong>
          </span>
          <div className="editor-presets" role="group" aria-label="Layout presets">
            {(Object.keys(hudPresets) as (keyof typeof hudPresets)[]).map((key) => (
              <button
                key={key}
                type="button"
                className="preset-btn"
                onClick={() => setDraft(sanitizeHudLayout(hudPresets[key].layout))}
              >
                {hudPresets[key].name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="dock-btn"
            aria-label={dockBottom ? 'Move toolbar to top' : 'Move toolbar to bottom'}
            title={dockBottom ? 'Move toolbar to top' : 'Move toolbar to bottom'}
            onClick={() => setDockBottom((v) => !v)}
          >
            {dockBottom ? <ArrowUp /> : <ArrowDown />}
          </button>
        </div>

        <div className="editor-sliders">
          <label>
            <span>
              Size <b>{Math.round(scale * 100)}%</b>
            </span>
            <input
              type="range"
              aria-label="Button size"
              min=".6"
              max="1.6"
              step=".05"
              value={scale}
              onChange={(e) => updateSlot(selected, { scale: +e.target.value })}
            />
          </label>
          <label>
            <span>
              Opacity <b>{Math.round(opacity * 100)}%</b>
            </span>
            <input
              type="range"
              aria-label="Button opacity"
              min=".25"
              max="1"
              step=".05"
              value={opacity}
              onChange={(e) => updateSlot(selected, { opacity: +e.target.value })}
            />
          </label>
          <button
            type="button"
            className="ghost-btn"
            onClick={() => resetItem(selected)}
            disabled={!draft[selected]}
          >
            <RotateCcw /> Reset item
          </button>
        </div>

        <div className="editor-actions">
          <span className="editor-hint">Drag any button or HUD panel to move</span>
          <div className="editor-btns">
            <button
              type="button"
              className="ghost-btn"
              onClick={() => setDraft({})}
              disabled={!Object.keys(draft).length}
            >
              <RotateCcw /> Reset all
            </button>
            <button type="button" className="ghost-btn" onClick={onClose}>
              <X /> Cancel
            </button>
            <button
              type="button"
              className="save-btn"
              onClick={() => {
                onSave(sanitizeHudLayout(draft))
                onClose()
              }}
            >
              <Check /> Save
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
