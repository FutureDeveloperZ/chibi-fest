import {
  ArrowLeft,
  Check,
  Heart,
  MoreHorizontal,
  Music2,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { emotes, findEmote } from '../../../../packages/characters/emotes'
import {
  type GamepadFamily,
  gamepadGlyph,
  PAD_BUTTON,
  pickActiveGamepad,
  stickToEmoteSlot,
} from '../../../../packages/engine/gamepad'
import { defaults, emoteSlotCount } from '../../../../packages/progression'
import { EmoteGlyph } from './EmoteGlyph'
import { getEmoteVisual, isEmoteFavorited } from './locker-data'
import './emote-wheel.css'

const WHEEL_SIZE = 320
const WHEEL_CX = 160
const WHEEL_CY = 160

function polar(cx: number, cy: number, radius: number, degFromTop: number) {
  const rad = ((degFromTop - 90) * Math.PI) / 180
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) }
}

function wedgePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
) {
  const p1 = polar(cx, cy, outerR, startDeg)
  const p2 = polar(cx, cy, outerR, endDeg)
  const p3 = polar(cx, cy, innerR, endDeg)
  const p4 = polar(cx, cy, innerR, startDeg)
  const large = endDeg - startDeg > 180 ? 1 : 0
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

export function EmoteWheel({
  slots,
  close,
  play,
  pad = false,
  padFamily = 'xbox',
}: {
  slots: readonly (string | null)[]
  close: () => void
  play: (id: string) => void
  pad?: boolean
  padFamily?: GamepadFamily
}) {
  const dialog = useRef<HTMLDivElement>(null)
  const actions = useRef({ close, play, slots })
  const [selected, setSelected] = useState<number>(-1)
  const selectedRef = useRef(-1)
  selectedRef.current = selected
  actions.current = { close, play, slots }
  useEffect(() => {
    const previous = document.activeElement
    dialog.current?.focus()
    const key = (event: KeyboardEvent) => {
      const { close, play, slots } = actions.current
      const index = /^Digit[1-8]$/.test(event.code) ? Number(event.code.at(-1)) - 1 : -1
      if (index < 0 && event.code !== 'Escape' && event.code !== 'KeyB') return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat) return
      if (index < 0) {
        close()
        return
      }
      const entry = findEmote(slots[index] ?? '')
      if (entry) {
        close()
        play(entry.id)
      }
    }
    window.addEventListener('keydown', key, true)

    // Controller radial selection (LS/RS points to wedge, D-pad Left/Right steps, A plays, B/D-pad Up closes)
    let raf = 0
    const prevBtn = new Array<boolean>(16).fill(true)
    const pollPad = () => {
      raf = requestAnimationFrame(pollPad)
      const g = pickActiveGamepad()
      if (!g) return
      const pressed = (i: number) => !!g.buttons[i]?.pressed
      const edge = (i: number) => pressed(i) && !prevBtn[i]

      const rSlot = stickToEmoteSlot(g.axes[2] ?? 0, g.axes[3] ?? 0, 0.35)
      const lSlot = stickToEmoteSlot(g.axes[0] ?? 0, g.axes[1] ?? 0, 0.35)
      const pointed = rSlot >= 0 ? rSlot : lSlot
      if (pointed >= 0 && pointed !== selectedRef.current) {
        setSelected(pointed)
      } else if (edge(PAD_BUTTON.dpadRight) || edge(PAD_BUTTON.rb)) {
        setSelected((s) => (s < 0 ? 0 : (s + 1) % emoteSlotCount))
      } else if (edge(PAD_BUTTON.dpadLeft) || edge(PAD_BUTTON.lb)) {
        setSelected((s) => (s < 0 ? emoteSlotCount - 1 : (s - 1 + emoteSlotCount) % emoteSlotCount))
      }

      if (edge(PAD_BUTTON.south)) {
        const idx = selectedRef.current
        const entry = idx >= 0 ? findEmote(actions.current.slots[idx] ?? '') : undefined
        if (entry) {
          actions.current.close()
          actions.current.play(entry.id)
          return
        }
      }
      if (edge(PAD_BUTTON.east) || edge(PAD_BUTTON.dpadUp) || edge(PAD_BUTTON.menu)) {
        actions.current.close()
        return
      }
      for (let i = 0; i < Math.min(16, g.buttons.length); i++) prevBtn[i] = pressed(i)
    }
    raf = requestAnimationFrame(pollPad)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', key, true)
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  return (
    <div
      className="emote-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        className="emote-dial"
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Emote wheel"
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return
          const buttons = Array.from(dialog.current?.querySelectorAll('button:not(:disabled)') ?? [])
          const edge = event.shiftKey ? buttons[0] : buttons.at(-1)
          if (document.activeElement === edge) {
            event.preventDefault()
            const next = event.shiftKey ? buttons.at(-1) : buttons[0]
            if (next instanceof HTMLElement) next.focus()
          }
        }}
      >
        {Array.from({ length: emoteSlotCount }, (_, i) => {
          const entry = findEmote(slots[i] ?? '')
          const visual = entry ? getEmoteVisual(entry) : null
          const angle = (i * 2 * Math.PI) / emoteSlotCount
          return (
            <button
              key={i}
              className={'emote-segment' + (selected === i ? ' is-pad-selected' : '')}
              disabled={!entry}
              title={entry?.label ?? 'Assign this slot in the Locker'}
              style={{ left: 50 + 36 * Math.sin(angle) + '%', top: 50 - 36 * Math.cos(angle) + '%' }}
              onClick={() => {
                if (entry) {
                  close()
                  play(entry.id)
                }
              }}
            >
              <kbd>{i + 1}</kbd>
              {visual && <EmoteGlyph motif={visual.motif} accent={visual.palette.accent} size={22} />}
              <span>{entry?.label ?? 'Empty'}</span>
            </button>
          )
        })}
        <button className="emote-center" onClick={close} aria-label="Close emote wheel">
          <X size={18} />
          <span>
            {pad
              ? `${gamepadGlyph('confirm', padFamily)} Play · ${gamepadGlyph('back', padFamily)}`
              : 'Emotes'}
          </span>
        </button>
      </div>
    </div>
  )
}

type EmoteFilter = 'All' | 'Dances' | 'Actions' | 'Favorites'

export function EmoteSlots({
  slots,
  stars = [],
  assign,
  toggleFavorite,
  preview,
}: {
  slots: readonly (string | null)[]
  stars?: readonly string[]
  assign: (slots: (string | null)[]) => void
  toggleFavorite?: (id: string) => void
  preview: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<EmoteFilter>('All')
  const [slot, setSlot] = useState(0)
  const [pickingSlot, setPickingSlot] = useState<number | null>(null)
  const [wheelMenuOpen, setWheelMenuOpen] = useState(false)
  const [slotMenuOpen, setSlotMenuOpen] = useState(false)
  const [cardMenuId, setCardMenuId] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const activeSlot = pickingSlot ?? slot

  const visuals = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getEmoteVisual>>()
    for (const item of emotes) map.set(item.id, getEmoteVisual(item))
    return map
  }, [])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return emotes.filter((item) => {
      const visual = visuals.get(item.id)
      if (filter === 'Dances' && visual?.category !== 'dance') return false
      if (filter === 'Actions' && visual?.category !== 'action') return false
      if (filter === 'Favorites' && !isEmoteFavorited(item.id, stars)) return false
      if (!needle) return true
      return item.label.toLowerCase().includes(needle)
    })
  }, [query, filter, stars, visuals])

  useEffect(() => {
    if (!wheelMenuOpen && !slotMenuOpen && !cardMenuId && pickingSlot === null) return
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target
      if (
        target instanceof Element &&
        target.closest('.emote-popover, .emote-header-more, .emote-wedge-more, .emote-card-more')
      ) {
        return
      }
      setWheelMenuOpen(false)
      setSlotMenuOpen(false)
      setCardMenuId(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (wheelMenuOpen || slotMenuOpen || cardMenuId) {
        setWheelMenuOpen(false)
        setSlotMenuOpen(false)
        setCardMenuId(null)
      } else if (pickingSlot !== null) {
        setPickingSlot(null)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [wheelMenuOpen, slotMenuOpen, cardMenuId, pickingSlot])

  const selectedEntry = findEmote(slots[activeSlot] ?? '')
  const slotStep = 360 / emoteSlotCount
  const activeDeg = slot * slotStep
  const morePos = polar(WHEEL_CX, WHEEL_CY, 83, activeDeg + 16)

  function scrollLockerTop() {
    rootRef.current?.closest('main.panel.locker')?.scrollTo({ top: 0 })
  }

  function openPicker(index: number) {
    setSlot(index)
    setPickingSlot(index)
    setWheelMenuOpen(false)
    setSlotMenuOpen(false)
    setCardMenuId(null)
    scrollLockerTop()
  }

  function closePicker() {
    setPickingSlot(null)
    setCardMenuId(null)
    scrollLockerTop()
  }

  function equip(id: string | null, targetSlot = activeSlot) {
    assign(
      Array.from({ length: emoteSlotCount }, (_, i) => (i === targetSlot ? id : (slots[i] ?? null))),
    )
  }

  function clearAll() {
    assign(Array.from({ length: emoteSlotCount }, () => null))
    setWheelMenuOpen(false)
  }

  function resetDefaults() {
    assign(defaults.emoteSlots.slice())
    setWheelMenuOpen(false)
  }

  if (pickingSlot !== null) {
    return (
      <div className="emote-locker emote-picker" ref={rootRef}>
        <div className="emote-picker-sticky">
          <div className="emote-picker-head">
            <button type="button" className="emote-picker-back" onClick={closePicker}>
              <ArrowLeft size={15} /> Wheel
            </button>
            <div className="emote-picker-title">
              <small>Editing Slot {activeSlot + 1}</small>
              <h2>{selectedEntry?.label ?? 'Empty Slot'}</h2>
            </div>
            <div className="emote-picker-head-actions">
              {selectedEntry && (
                <button
                  type="button"
                  title="Preview current emote"
                  onClick={() => preview(selectedEntry.id)}
                >
                  <Play size={14} />
                </button>
              )}
              <button
                type="button"
                title={`Clear slot ${activeSlot + 1}`}
                disabled={!slots[activeSlot]}
                onClick={() => equip(null)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div className="emote-slot-strip" role="group" aria-label="Switch wheel slot">
            {Array.from({ length: emoteSlotCount }, (_, i) => {
              const entry = findEmote(slots[i] ?? '')
              const current = i === activeSlot
              return (
                <button
                  key={i}
                  type="button"
                  className={`emote-slot-tab${current ? ' on' : ''}${entry ? ' is-filled' : ''}`}
                  aria-label={`Edit slot ${i + 1}: ${entry?.label ?? 'Empty'}`}
                  aria-pressed={current}
                  title={entry ? `Slot ${i + 1}: ${entry.label}` : `Slot ${i + 1}: Empty`}
                  onClick={() => {
                    setSlot(i)
                    setPickingSlot(i)
                    setCardMenuId(null)
                    if (entry) preview(entry.id)
                  }}
                >
                  <span>{i + 1}</span>
                </button>
              )
            })}
          </div>

          <div className="emote-library-tools">
            <input
              type="search"
              aria-label="Search emotes"
              placeholder="Search emotes & dances"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="emote-filter-pills" role="group" aria-label="Filter emotes">
              {(['All', 'Dances', 'Actions', 'Favorites'] as const).map((tabName) => (
                <button
                  key={tabName}
                  type="button"
                  className={filter === tabName ? 'on' : ''}
                  onClick={() => setFilter(tabName)}
                >
                  {tabName}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!filtered.length ? (
          <p className="emote-empty">
            {filter === 'Favorites'
              ? 'No favorite emotes yet. Open ••• on any emote card to favorite it.'
              : 'No matching emotes.'}
          </p>
        ) : (
          <div className="emote-grid">
            {filtered.map((item) => {
              const visual = visuals.get(item.id) ?? getEmoteVisual(item)
              const assignedInActive = slots[activeSlot] === item.id
              const assignedSlotIdx = slots.indexOf(item.id)
              const favorited = isEmoteFavorited(item.id, stars)
              const menuOpen = cardMenuId === item.id
              const cardStyle = {
                '--emote-bg-start': visual.palette.bgStart,
                '--emote-bg-end': visual.palette.bgEnd,
                '--emote-accent': visual.palette.accent,
                '--emote-glow': visual.palette.glow,
              } as CSSProperties
              return (
                <div
                  key={item.id}
                  className={`emote-card${assignedInActive ? ' is-equipped' : ''}${menuOpen ? ' menu-open' : ''}`}
                  style={cardStyle}
                >
                  <button
                    type="button"
                    className="emote-card-select"
                    aria-label={'Assign ' + item.label + ' to slot ' + (activeSlot + 1)}
                    aria-pressed={assignedInActive}
                    title={`Equip ${item.label} to slot ${activeSlot + 1}`}
                    onClick={() => {
                      setCardMenuId(null)
                      equip(item.id)
                      preview(item.id)
                    }}
                  >
                    <span className="emote-card-badges">
                      {visual.hasAudio && (
                        <span className="emote-badge-audio" title="Includes music" aria-hidden="true">
                          <Music2 size={11} />
                        </span>
                      )}
                      {favorited && (
                        <span className="emote-badge-fav" aria-hidden="true">
                          <Heart size={11} fill="#ff5799" color="#ff5799" />
                        </span>
                      )}
                    </span>

                    {assignedSlotIdx >= 0 && (
                      <span
                        className={`emote-badge-slot${assignedInActive ? ' is-current' : ''}`}
                        aria-hidden="true"
                      >
                        {assignedInActive ? <Check size={11} /> : assignedSlotIdx + 1}
                      </span>
                    )}

                    <span className="emote-card-art">
                      <EmoteGlyph motif={visual.motif} accent={visual.palette.accent} size={46} />
                    </span>

                    <span className="emote-card-meta">
                      <span className="emote-card-title">{item.label}</span>
                      <small className="emote-card-dur">{visual.durationText}</small>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="emote-card-more"
                    aria-label={`Options for ${item.label}`}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    onClick={(event) => {
                      event.stopPropagation()
                      setCardMenuId(menuOpen ? null : item.id)
                      setWheelMenuOpen(false)
                      setSlotMenuOpen(false)
                    }}
                  >
                    <MoreHorizontal size={14} />
                  </button>

                  {menuOpen && (
                    <div className="emote-popover emote-popover-card" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          preview(item.id)
                          setCardMenuId(null)
                        }}
                      >
                        <Play size={14} /> Preview
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          equip(item.id)
                          preview(item.id)
                          setCardMenuId(null)
                        }}
                      >
                        <Check size={14} /> Equip to slot {activeSlot + 1}
                      </button>
                      {toggleFavorite && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            toggleFavorite(item.id)
                            setCardMenuId(null)
                          }}
                        >
                          <Heart size={14} fill={favorited ? '#ff5799' : 'none'} />
                          {favorited ? 'Unfavorite' : 'Favorite'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="emote-locker" ref={rootRef}>
      <div className="emote-loadout-head">
        <div>
          <small>My Locker Loadout</small>
          <h2>Emotes</h2>
        </div>
        <div className="emote-header-actions">
          <button
            type="button"
            className="emote-header-more"
            aria-label="Emote wheel options"
            aria-haspopup="menu"
            aria-expanded={wheelMenuOpen}
            onClick={() => {
              setWheelMenuOpen((open) => !open)
              setSlotMenuOpen(false)
              setCardMenuId(null)
            }}
          >
            <MoreHorizontal size={18} />
          </button>
          {wheelMenuOpen && (
            <div className="emote-popover emote-popover-head" role="menu" aria-label="Wheel options">
              <button type="button" role="menuitem" onClick={() => openPicker(slot)}>
                <Plus size={14} /> Edit slot {slot + 1}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!selectedEntry}
                onClick={() => {
                  if (selectedEntry) preview(selectedEntry.id)
                  setWheelMenuOpen(false)
                }}
              >
                <Play size={14} /> Preview slot {slot + 1}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!slots[slot]}
                onClick={() => {
                  equip(null, slot)
                  setWheelMenuOpen(false)
                }}
              >
                <Trash2 size={14} /> Clear slot {slot + 1}
              </button>
              <button type="button" role="menuitem" onClick={clearAll}>
                <X size={14} /> Clear all slots
              </button>
              <button type="button" role="menuitem" onClick={resetDefaults}>
                <RotateCcw size={14} /> Reset defaults
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="emote-wheel-stage">
        <div className="emote-wheel-board">
          <svg
            className="emote-wheel-svg"
            viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="emoteWedgeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4f83d6" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#264b8a" stopOpacity="0.72" />
              </linearGradient>
              <linearGradient id="emoteWedgeActive" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#72beff" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#356cc7" stopOpacity="0.9" />
              </linearGradient>
            </defs>
            {Array.from({ length: emoteSlotCount }, (_, i) => {
              const centerDeg = i * slotStep
              const gap = 2.6
              const active = i === slot
              const path = wedgePath(
                WHEEL_CX,
                WHEEL_CY,
                74,
                148,
                centerDeg - slotStep / 2 + gap,
                centerDeg + slotStep / 2 - gap,
              )
              const tickPath = wedgePath(
                WHEEL_CX,
                WHEEL_CY,
                25,
                35,
                centerDeg - slotStep / 2 + 4,
                centerDeg + slotStep / 2 - 4,
              )
              return (
                <g key={i}>
                  <path
                    d={path}
                    className={`emote-wedge-shape${active ? ' is-active' : ''}`}
                    fill={active ? 'url(#emoteWedgeActive)' : 'url(#emoteWedgeFill)'}
                    stroke={active ? '#e5f9ff' : '#8fd4ff47'}
                    strokeWidth={active ? 2.8 : 1.2}
                    strokeLinejoin="round"
                  />
                  <path d={tickPath} fill={active ? '#ffffff' : '#6ea8eb44'} strokeLinejoin="round" />
                </g>
              )
            })}
            <circle cx={WHEEL_CX} cy={WHEEL_CY} r="23" fill="#0d2346" stroke="#75c7f738" />
          </svg>

          <div className="emote-wheel-hub" aria-hidden="true">
            <strong>{slot + 1}</strong>
          </div>

          <div className="emote-wheel-slots" role="group" aria-label="Wheel slots">
            {Array.from({ length: emoteSlotCount }, (_, i) => {
              const entry = findEmote(slots[i] ?? '')
              const visual = entry ? visuals.get(entry.id) : null
              const pos = polar(WHEEL_CX, WHEEL_CY, 112, i * slotStep)
              const active = i === slot
              return (
                <button
                  key={i}
                  type="button"
                  className={`emote-wedge-btn${active ? ' is-selected' : ''}${entry ? ' is-filled' : ''}`}
                  aria-label={`Slot ${i + 1}: ${entry?.label ?? 'Empty'}`}
                  aria-pressed={active}
                  title={
                    entry
                      ? `Slot ${i + 1}: ${entry.label} — click to change`
                      : `Slot ${i + 1}: Empty — click to add emote`
                  }
                  style={{
                    left: `${(pos.x / WHEEL_SIZE) * 100}%`,
                    top: `${(pos.y / WHEEL_SIZE) * 100}%`,
                  }}
                  onMouseEnter={() => {
                    if (!slotMenuOpen) setSlot(i)
                  }}
                  onFocus={() => {
                    if (!slotMenuOpen) setSlot(i)
                  }}
                  onClick={() => openPicker(i)}
                >
                  {entry && visual ? (
                    <>
                      <EmoteGlyph motif={visual.motif} accent={visual.palette.accent} size={26} />
                      <span className="emote-wedge-label">{entry.label}</span>
                    </>
                  ) : (
                    <Plus size={20} strokeWidth={3.2} className="emote-wedge-plus" />
                  )}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="emote-wedge-more"
            aria-label={`Options for slot ${slot + 1}`}
            aria-haspopup="menu"
            aria-expanded={slotMenuOpen}
            style={{
              left: `${(morePos.x / WHEEL_SIZE) * 100}%`,
              top: `${(morePos.y / WHEEL_SIZE) * 100}%`,
            }}
            onClick={(event) => {
              event.stopPropagation()
              setSlotMenuOpen((open) => !open)
              setWheelMenuOpen(false)
              setCardMenuId(null)
            }}
          >
            <MoreHorizontal size={14} />
          </button>

          {slotMenuOpen && (
            <div
              className="emote-popover emote-popover-slot"
              role="menu"
              aria-label={`Slot ${slot + 1} options`}
            >
              <button type="button" role="menuitem" onClick={() => openPicker(slot)}>
                <Plus size={14} /> {selectedEntry ? 'Change emote' : 'Add emote'}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!selectedEntry}
                onClick={() => {
                  if (selectedEntry) preview(selectedEntry.id)
                  setSlotMenuOpen(false)
                }}
              >
                <Play size={14} /> Preview
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!slots[slot]}
                onClick={() => {
                  equip(null, slot)
                  setSlotMenuOpen(false)
                }}
              >
                <Trash2 size={14} /> Clear slot {slot + 1}
              </button>
            </div>
          )}
        </div>

        <div className="emote-slot-summary">
          <div className="emote-slot-banner">
            <span className="emote-slot-pill">Slot {slot + 1}</span>
            <strong>{selectedEntry?.label ?? 'Click any slot to assign an emote'}</strong>
          </div>
          <div className="emote-slot-actions">
            {selectedEntry && (
              <button type="button" onClick={() => preview(selectedEntry.id)}>
                <Play size={14} /> Preview
              </button>
            )}
            <button type="button" className="emote-edit-btn" onClick={() => openPicker(slot)}>
              {selectedEntry ? 'Change' : 'Assign'}
            </button>
            <button type="button" onClick={() => equip(null, slot)} disabled={!slots[slot]}>
              Clear
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
