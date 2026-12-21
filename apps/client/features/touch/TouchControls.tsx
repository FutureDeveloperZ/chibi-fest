import { Smile } from 'lucide-react'
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from 'react'
import type { Controls } from '../../../../packages/engine/input'
import { type HudLayout, hudBindings } from '../../../../packages/progression/layout'
import { reviveTarget, reviveTime } from '../../../../packages/simulation/revive'
import { reloadTime } from '../../../../packages/simulation/roster'
import type { Match, Mode, Player } from '../../../../packages/simulation/types'
import { nearStation } from '../../../../packages/simulation/zombies'
import './touch.css'

type Props = {
  controls: Controls | null
  mode: Mode
  match: Match
  me: Player
  binds: {
    bash: string
    dash: string
    skill: string
    grenade: string
    reload: string
    interact: string
    swap: string
    crouch: string
  }
  layout?: HudLayout
  openEmotes?: () => void
}

function vibrate(ms = 8) {
  try {
    navigator.vibrate?.(ms)
  } catch {}
}

/** Crisp custom tactical silhouettes inspired by COD Mobile & Fortnite Mobile. */
function FireIcon() {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <path
        d="M26.5 6.8c1.7.2 2.9 1.4 3.1 3.1-.1 2.2-1.2 4.3-2.9 6l-7.2 7.2-6.6-6.6 7.2-7.2c1.7-1.7 3.8-2.8 6.4-2.5Z"
        fill="currentColor"
      />
      <path d="M11.6 18.2 17.8 24.4 14.3 27.9 8.1 21.7Z" fill="currentColor" opacity=".88" />
      <path d="M6.4 23.6 12.4 29.6 8.2 30.8 5.2 27.8Z" fill="currentColor" opacity=".55" />
      <path
        d="M15.4 6.5 18 9.1M11 10.8 14.2 12.5M26.9 21.8 25.2 18.6M29.6 17.6 27 15"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        opacity=".82"
      />
    </svg>
  )
}
function ScopeIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="9.2" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M16 3.5v5.2M16 23.3v5.2M3.5 16h5.2M23.3 16h5.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.1" fill="currentColor" />
    </svg>
  )
}
function ReloadIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M24.2 12.8A8.8 8.8 0 0 0 8.5 11.4M7.8 19.2a8.8 8.8 0 0 0 15.7 1.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M25.6 7.8v5.8h-5.8M6.4 24.2v-5.8h5.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="13.5" y="12.4" width="5" height="7.2" rx="1.2" fill="currentColor" opacity=".82" />
    </svg>
  )
}
function CrouchIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="17.5" cy="9.2" r="2.7" fill="currentColor" />
      <path
        d="M16.2 13.4 12.5 17.5l4.2 2.4-2.8 5.2M17.2 14.2l4.8 2.2 3.2-.6M12.5 17.5l-3.6 6.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function SprintIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M9.5 19.8 16 13.3l6.5 6.5M9.5 13.5 16 7l6.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11 25h10" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" opacity=".7" />
    </svg>
  )
}
function InteractIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M13 15.8V7.8a1.4 1.4 0 1 1 2.8 0v6.2M15.8 13.8V6.4a1.4 1.4 0 1 1 2.8 0v7.6M18.6 14V8.4a1.4 1.4 0 1 1 2.8 0v7.8M21.4 15.2v-4.1a1.3 1.3 0 1 1 2.6 0v7.1c0 4.6-2.9 7.8-7.4 7.8-3.3 0-5.7-1.6-7.4-4.7l-2.3-4.3a1.45 1.45 0 0 1 2.4-1.6l2.3 2.4V15.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function SwapIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M7 12h17l-4-4M25 20H8l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

interface StickProps {
  controls: Controls | null
  aim: boolean
  sprintable: boolean
  autoSprint: boolean
  onSprintChange: (locked: boolean) => void
  layout?: HudLayout
}

function VirtualStick({ controls, aim, sprintable, autoSprint, onSprintChange, layout }: StickProps) {
  const [puck, setPuck] = useState({ x: 0, y: 0, active: false, sprinting: false, lockReady: false })
  const origin = useRef<{ id: number; cx: number; cy: number; r: number } | null>(null)

  useEffect(() => {
    if (!puck.active && autoSprint && !aim) setPuck((p) => ({ ...p, y: -0.82, sprinting: true }))
    else if (!puck.active && !autoSprint && !aim && (puck.x !== 0 || puck.y !== 0 || puck.sprinting))
      setPuck({ x: 0, y: 0, active: false, sprinting: false, lockReady: false })
  }, [autoSprint, aim])

  function apply(clientX: number, clientY: number) {
    const o = origin.current,
      c = controls
    if (!o || !c) return
    const rawX = (clientX - o.cx) / o.r
    const rawY = (clientY - o.cy) / o.r
    const mag = Math.hypot(rawX, rawY)
    const clamped = Math.min(1, mag)
    const angle = Math.atan2(rawY, rawX)
    const dead = mag < 0.08 ? 0 : (clamped - 0.08) / 0.92
    const nx = Math.cos(angle) * dead
    const ny = Math.sin(angle) * dead
    const visualX = Math.cos(angle) * Math.min(1, mag)
    const visualY = Math.sin(angle) * Math.min(1, mag)
    if (aim) {
      c.ax = nx
      c.az = ny
      c.keys.add('fire')
      setPuck({ x: visualX, y: visualY, active: true, sprinting: false, lockReady: false })
      return
    }
    const forwardPush = sprintable && rawY < -0.72 && Math.abs(rawX) < 0.75
    const lockZone = sprintable && rawY < -1.18 && Math.abs(rawX) < 0.72
    c.x = nx
    c.z = ny
    c.touchSprint = forwardPush || lockZone
    if (c.autoSprint && rawY > 0.22) {
      c.setAutoSprint(false)
      onSprintChange(false)
    }
    if (lockZone && !c.autoSprint) {
      c.setAutoSprint(true)
      onSprintChange(true)
      vibrate(12)
    }
    setPuck({
      x: visualX,
      y: lockZone ? -1.05 : visualY,
      active: true,
      sprinting: forwardPush || lockZone,
      lockReady: lockZone,
    })
  }

  function release(pointerId: number) {
    if (origin.current?.id !== pointerId) return
    origin.current = null
    const c = controls
    if (c) {
      if (aim) {
        c.keys.delete('fire')
        c.ax = c.az = 0
      } else {
        c.x = c.z = 0
        c.touchSprint = false
      }
    }
    const locked = !aim && !!controls?.autoSprint
    setPuck({ x: 0, y: locked ? -0.82 : 0, active: false, sprinting: locked, lockReady: false })
  }

  return (
    <div
      className={'touch-stick-wrap ' + (aim ? 'aim' : 'move')}
      {...hudBindings(layout, aim ? 'fire' : 'move')}
    >
      {sprintable && !aim && (
        <button
          type="button"
          aria-label="Auto sprint"
          aria-pressed={autoSprint}
          className={
            'sprint-lock' +
            (puck.sprinting || autoSprint ? ' active' : '') +
            (puck.lockReady || autoSprint ? ' locked' : '')
          }
          onPointerDown={(e) => {
            e.stopPropagation()
            if (!controls) return
            const next = !controls.autoSprint
            controls.setAutoSprint(next)
            onSprintChange(next)
            vibrate(10)
          }}
        >
          <SprintIcon />
        </button>
      )}
      <button
        type="button"
        aria-label={aim ? 'Aim and fire' : 'Move'}
        className={
          'stick touch-stick ' +
          (aim ? 'aim' : 'move') +
          (puck.active ? ' active' : '') +
          (puck.sprinting ? ' sprinting' : '')
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          const b = e.currentTarget.getBoundingClientRect()
          origin.current = {
            id: e.pointerId,
            cx: b.left + b.width / 2,
            cy: b.top + b.height / 2,
            r: b.width * 0.42,
          }
          if (!aim && controls?.autoSprint) {
            controls.setAutoSprint(false)
            onSprintChange(false)
          }
          apply(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => {
          if (origin.current?.id === e.pointerId) apply(e.clientX, e.clientY)
        }}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onLostPointerCapture={(e) => release(e.pointerId)}
      >
        <span className="stick-ticks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span
          className="stick-puck"
          aria-hidden="true"
          style={{ transform: `translate(${puck.x * 36}%, ${puck.y * 36}%)` }}
        />
      </button>
    </div>
  )
}

export function TouchControls({ controls, match, me, binds, layout, openEmotes }: Props) {
  const [adsOn, setAdsOn] = useState(false)
  const [crouchOn, setCrouchOn] = useState(false)
  const [autoSprint, setAutoSprint] = useState(false)
  const [pressed, setPressed] = useState<Record<string, boolean>>({})
  const fireDrag = useRef<{ id: number; x: number; y: number } | null>(null)
  const adsDrag = useRef<{ id: number; x: number; y: number; moved: boolean; wasOn: boolean } | null>(
    null,
  )

  useEffect(() => {
    if (!controls) return
    setAdsOn(controls.touchAds)
    setCrouchOn(controls.touchCrouch)
    setAutoSprint(controls.autoSprint)
  }, [controls, me.crouching, me.sprinting, me.ads, me.hp])

  const mark = (id: string, on: boolean) => setPressed((s) => (s[id] === on ? s : { ...s, [id]: on }))

  function holdKey(id: string, key: string) {
    const release = () => {
      controls?.keys.delete(key)
      mark(id, false)
    }
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        controls?.keys.add(key)
        mark(id, true)
        vibrate(8)
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    }
  }

  function releaseFire(pointerId: number) {
    if (fireDrag.current?.id !== pointerId) return
    fireDrag.current = null
    controls?.keys.delete('fire')
    mark('fire', false)
  }

  function releaseAds(pointerId: number) {
    const drag = adsDrag.current
    if (!drag || drag.id !== pointerId) return
    adsDrag.current = null
    mark('ads', false)
    if (!controls) return
    // Tap toggles ADS; holding and dragging aims smoothly and stays in ADS if toggled on.
    if (!drag.moved) {
      controls.touchAds = !drag.wasOn
      setAdsOn(controls.touchAds)
    }
  }

  const rescue = reviveTarget(match, me)
  const near = !me.downed && !rescue ? nearStation(match, me) : undefined
  const canInteract = Boolean(rescue || (near && (near.kind !== 'window' || near.boards < 4)))
  const interactProgress =
    rescue && me.reviveTarget === rescue.id
      ? me.reviveTicks / reviveTime(me)
      : me.interacting > 0
        ? Math.min(1, me.interacting / 0.65)
        : 0
  const reloadProgress = me.reload > 0 ? Math.max(0, 1 - me.reload / reloadTime(me)) : 0
  const lowAmmo = me.maxAmmo > 0 && me.ammo <= Math.max(1, me.maxAmmo * 0.23) && !me.reload
  const alive = me.hp > 0

  return (
    <div className="touch-layer fp is-zombies">
      <VirtualStick
        controls={controls}
        aim={false}
        sprintable={!me.downed}
        autoSprint={autoSprint && !me.downed}
        onSprintChange={setAutoSprint}
        layout={layout}
      />

      {alive && (
        <button
          type="button"
          aria-label="Emotes"
          className="touch-btn touch-emotes"
          {...hudBindings(layout, 'emotes')}
          onClick={openEmotes}
        >
          <Smile />
        </button>
      )}
      {alive && (
        <>
          <button
            type="button"
            aria-label="Fire (left)"
            className={'touch-btn fire-left' + (pressed['fire-left'] ? ' down' : '')}
            {...hudBindings(layout, 'fire-left')}
            {...holdKey('fire-left', 'fire-left')}
          >
            <FireIcon />
          </button>

          <button
            type="button"
            aria-label="Fire"
            className={'touch-action touch-btn fire' + (pressed.fire ? ' down' : '')}
            {...hudBindings(layout, 'fire')}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              fireDrag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
              controls?.keys.add('fire')
              mark('fire', true)
              vibrate(10)
            }}
            onPointerMove={(e) => {
              const d = fireDrag.current
              if (!d || d.id !== e.pointerId) return
              controls?.lookTouch(e.clientX - d.x, e.clientY - d.y)
              d.x = e.clientX
              d.y = e.clientY
            }}
            onPointerUp={(e) => releaseFire(e.pointerId)}
            onPointerCancel={(e) => releaseFire(e.pointerId)}
            onLostPointerCapture={(e) => releaseFire(e.pointerId)}
          >
            <FireIcon />
          </button>

          <button
            type="button"
            aria-label="Aim"
            aria-pressed={adsOn}
            className={
              'touch-action touch-btn ads' + (adsOn ? ' toggled' : '') + (pressed.ads ? ' down' : '')
            }
            {...hudBindings(layout, 'ads')}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const wasOn = !!controls?.touchAds
              adsDrag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, wasOn }
              if (controls && !wasOn) {
                controls.touchAds = true
                setAdsOn(true)
              }
              mark('ads', true)
              vibrate(8)
            }}
            onPointerMove={(e) => {
              const d = adsDrag.current
              if (!d || d.id !== e.pointerId) return
              const dx = e.clientX - d.x,
                dy = e.clientY - d.y
              if (Math.hypot(dx, dy) > 4) d.moved = true
              controls?.lookTouch(dx, dy)
              d.x = e.clientX
              d.y = e.clientY
            }}
            onPointerUp={(e) => releaseAds(e.pointerId)}
            onPointerCancel={(e) => releaseAds(e.pointerId)}
            onLostPointerCapture={(e) => releaseAds(e.pointerId)}
          >
            <ScopeIcon />
          </button>

          <button
            type="button"
            aria-label={rescue ? 'Revive teammate' : 'Interact'}
            disabled={!!me.downed}
            className={
              'touch-btn interact' + (canInteract ? ' ready' : '') + (pressed.interact ? ' down' : '')
            }
            {...hudBindings(layout, 'interact')}
            style={
              { ...hudBindings(layout, 'interact').style, '--prog': interactProgress } as CSSProperties
            }
            {...holdKey('interact', binds.interact)}
          >
            {interactProgress > 0 && (
              <svg className="btn-ring" viewBox="0 0 44 44" aria-hidden="true">
                <circle
                  cx="22"
                  cy="22"
                  r="20"
                  pathLength="100"
                  strokeDasharray={`${interactProgress * 100} 100`}
                />
              </svg>
            )}
            <InteractIcon />
          </button>

          <button
            type="button"
            aria-label="Reload"
            className={
              'touch-btn reload' +
              (lowAmmo ? ' low' : '') +
              (me.reload > 0 ? ' busy' : '') +
              (pressed.reload ? ' down' : '')
            }
            {...hudBindings(layout, 'reload')}
            {...holdKey('reload', binds.reload)}
          >
            {reloadProgress > 0 && (
              <svg className="btn-ring" viewBox="0 0 44 44" aria-hidden="true">
                <circle
                  cx="22"
                  cy="22"
                  r="20"
                  pathLength="100"
                  strokeDasharray={`${reloadProgress * 100} 100`}
                />
              </svg>
            )}
            <ReloadIcon />
          </button>

          <button
            type="button"
            aria-label="Crouch"
            aria-pressed={crouchOn}
            className={
              'touch-btn crouch' + (crouchOn ? ' toggled' : '') + (pressed.crouch ? ' down' : '')
            }
            {...hudBindings(layout, 'crouch')}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              mark('crouch', true)
              if (controls) {
                controls.toggleTouchCrouch()
                setCrouchOn(controls.touchCrouch)
                setAutoSprint(controls.autoSprint)
              }
              vibrate(8)
            }}
            onPointerUp={() => mark('crouch', false)}
            onPointerCancel={() => mark('crouch', false)}
            onLostPointerCapture={() => mark('crouch', false)}
          >
            <CrouchIcon />
          </button>

          <button
            type="button"
            aria-label="Gun bash"
            className={'touch-btn bash' + (pressed.bash ? ' down' : '') + (me.bash ? ' cooling' : '')}
            {...hudBindings(layout, 'bash')}
            {...holdKey('bash', binds.bash)}
          >
            BASH
          </button>
          <button
            type="button"
            aria-label="Swap weapon"
            className={'touch-btn swap' + (me.holster ? ' has-alt' : '') + (pressed.swap ? ' down' : '')}
            {...hudBindings(layout, 'swap')}
            {...holdKey('swap', binds.swap)}
          >
            <SwapIcon />
          </button>
        </>
      )}
    </div>
  )
}
