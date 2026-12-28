import { useEffect, useRef, useState } from 'react'
import {
  type GamepadFamily,
  type GamepadPromptStyle,
  hasGamepadInput,
  type InputDevice,
  PAD_BUTTON,
  pickActiveGamepad,
  resolveGamepadFamily,
  triggerHaptic,
} from '../../../../packages/engine/gamepad'

export type GamepadStatus = {
  connected: boolean
  active: boolean
  name: string
  family: GamepadFamily
  device: InputDevice
}

function cleanPadName(id: string) {
  return (
    id
      .replace(/\s*\((?:STANDARD GAMEPAD )?(?:Vendor:[^)]+)\)\s*/gi, '')
      .replace(/\s*\(STANDARD GAMEPAD\)\s*/gi, '')
      .trim() || 'Controller'
  )
}

function setDocumentInputMode(device: InputDevice) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.input = device
  }
}

/** Reactive hook tracking connected controller state, detected glyph family, and active input device. */
export function useGamepadStatus(promptStyle: GamepadPromptStyle = 'auto'): GamepadStatus {
  const [state, setState] = useState<GamepadStatus>(() => {
    const g = pickActiveGamepad()
    return {
      connected: !!g,
      active: !!g,
      name: g ? cleanPadName(g.id) : '',
      family: resolveGamepadFamily(promptStyle, g?.id ?? ''),
      device: g ? 'gamepad' : 'kbm',
    }
  })

  useEffect(() => {
    const sync = (forceDevice?: InputDevice) => {
      const g = pickActiveGamepad()
      setState((prev) => {
        const connected = !!g
        const name = g ? cleanPadName(g.id) : ''
        const family = resolveGamepadFamily(promptStyle, g?.id ?? '')
        const device =
          forceDevice ?? (connected ? prev.device : prev.device === 'gamepad' ? 'kbm' : prev.device)
        const active = connected && device === 'gamepad'
        if (
          prev.connected === connected &&
          prev.active === active &&
          prev.name === name &&
          prev.family === family &&
          prev.device === device
        ) {
          return prev
        }
        setDocumentInputMode(device)
        return { connected, active, name, family, device }
      })
    }

    sync()
    const onConnect = () => sync('gamepad')
    const onDisconnect = () => sync()
    const onKey = () => sync('kbm')
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') sync('touch')
      else if (e.pointerType === 'mouse' && (e.movementX || e.movementY || e.buttons)) sync('kbm')
    }
    window.addEventListener('gamepadconnected', onConnect)
    window.addEventListener('gamepaddisconnected', onDisconnect)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onPointer, true)
    const pollId = window.setInterval(() => {
      const g = pickActiveGamepad()
      if (g && hasGamepadInput(g)) sync('gamepad')
      else sync()
    }, 250)
    return () => {
      window.removeEventListener('gamepadconnected', onConnect)
      window.removeEventListener('gamepaddisconnected', onDisconnect)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onPointer, true)
      window.clearInterval(pollId)
    }
  }, [promptStyle])

  return state
}

const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'

function getFocusScope(): HTMLElement {
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>('[role="dialog"], [role="menu"], .veil, .popup'),
  ).filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
  return dialogs.at(-1) ?? document.body
}

function getFocusable(scope: HTMLElement): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') {
      return false
    }
    const r = el.getBoundingClientRect()
    return r.width > 2 && r.height > 2
  })
}

function moveSpatialFocus(dir: 'up' | 'down' | 'left' | 'right', vibration: boolean) {
  const scope = getFocusScope()
  const items = getFocusable(scope)
  if (!items.length) return
  const current =
    document.activeElement instanceof HTMLElement && items.includes(document.activeElement)
      ? document.activeElement
      : null

  if (!current) {
    const preferred =
      items.find((el) => el.matches('.primary.go, .primary.big, [autofocus]')) ?? items[0]
    preferred.focus({ preventScroll: false })
    preferred.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    triggerHaptic('ui', vibration)
    return
  }

  const cr = current.getBoundingClientRect()
  const cx = cr.left + cr.width / 2
  const cy = cr.top + cr.height / 2
  const vx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0
  const vy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0

  let best: HTMLElement | null = null
  let bestScore = Infinity
  for (const el of items) {
    if (el === current) continue
    const r = el.getBoundingClientRect()
    const ex = r.left + r.width / 2
    const ey = r.top + r.height / 2
    const dx = ex - cx
    const dy = ey - cy
    const primary = dx * vx + dy * vy
    if (primary <= 4) continue
    const perp = Math.abs(dx * vy - dy * vx)
    // Prefer aligned neighbors in the requested direction
    const score = primary + perp * 2.25
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }

  if (!best) {
    // Wrap gracefully in single-axis lists
    const idx = items.indexOf(current)
    const step = dir === 'down' || dir === 'right' ? 1 : -1
    best = items[(idx + step + items.length) % items.length]
  }
  if (best && best !== current) {
    best.focus({ preventScroll: false })
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    triggerHaptic('ui', vibration)
  }
}

function adjustFocusedControl(dir: -1 | 1, vibration: boolean): boolean {
  const el = document.activeElement
  if (el instanceof HTMLInputElement && el.type === 'range') {
    const min = Number(el.min || 0)
    const max = Number(el.max || 100)
    const rawStep = Number(el.step || 1)
    const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : (max - min) / 20
    const next = Math.min(max, Math.max(min, Number((Number(el.value) + dir * step).toFixed(4))))
    if (next === Number(el.value)) return true
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, String(next))
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    triggerHaptic('ui', vibration)
    return true
  }
  if (el instanceof HTMLSelectElement && el.options.length > 0) {
    const next = (el.selectedIndex + dir + el.options.length) % el.options.length
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
    setter?.call(el, el.options[next].value)
    el.dispatchEvent(new Event('change', { bubbles: true }))
    triggerHaptic('ui', vibration)
    return true
  }
  return false
}

export type GamepadNavOptions = {
  enabled: boolean
  vibration?: boolean
  onBack?: () => void
  onStart?: () => void
  onTabStep?: (step: -1 | 1) => void
  onQuickEmote?: () => void
  onActivate?: () => void
}

/**
 * Full 2D spatial controller navigation for menus, Lobby, Settings, Locker, Briefing, Pause, and Results.
 * Automatically yields to EmoteWheel when the radial wheel is open and stops during active gameplay.
 */
export function useGamepadNav(options: GamepadNavOptions) {
  const opts = useRef(options)
  opts.current = options

  useEffect(() => {
    if (!options.enabled) return
    let raf = 0
    let lastTime = performance.now()
    let prevDir: 'up' | 'down' | 'left' | 'right' | null = null
    let nextRepeatAt = 0
    const prevBtn = new Array<boolean>(16).fill(false)

    // Snapshot currently held buttons so entering a menu never immediately fires a stale click
    const init = pickActiveGamepad()
    if (init) {
      for (let i = 0; i < Math.min(16, init.buttons.length); i++) {
        prevBtn[i] = !!init.buttons[i]?.pressed
      }
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      const {
        enabled,
        vibration = true,
        onBack,
        onStart,
        onTabStep,
        onQuickEmote,
        onActivate,
      } = opts.current
      if (!enabled) return
      // Yield to EmoteWheel radial controller handler when open
      if (document.querySelector('[aria-label="Emote wheel"]')) return

      const g = pickActiveGamepad()
      if (!g) {
        prevDir = null
        prevBtn.fill(false)
        return
      }

      const pressed = (i: number) => !!g.buttons[i]?.pressed
      const edge = (i: number) => pressed(i) && !prevBtn[i]

      if (hasGamepadInput(g, 0.25)) {
        setDocumentInputMode('gamepad')
        onActivate?.()
      }

      // Direction from D-pad or Left Stick
      const lx = g.axes[0] ?? 0
      const ly = g.axes[1] ?? 0
      let dir: 'up' | 'down' | 'left' | 'right' | null = null
      if (pressed(PAD_BUTTON.dpadUp) || ly < -0.55) dir = 'up'
      else if (pressed(PAD_BUTTON.dpadDown) || ly > 0.55) dir = 'down'
      else if (pressed(PAD_BUTTON.dpadLeft) || lx < -0.55) dir = 'left'
      else if (pressed(PAD_BUTTON.dpadRight) || lx > 0.55) dir = 'right'

      if (dir) {
        const shouldFire = dir !== prevDir || now >= nextRepeatAt
        if (shouldFire) {
          if (
            (dir === 'left' || dir === 'right') &&
            adjustFocusedControl(dir === 'right' ? 1 : -1, vibration)
          ) {
            // Handled range slider or select option adjustment
          } else {
            moveSpatialFocus(dir, vibration)
          }
          nextRepeatAt = now + (dir !== prevDir ? 340 : 120)
        }
      }
      prevDir = dir

      // Right stick scrolls scrollable panels smoothly (Locker, Settings, Discover, Career)
      const ry = g.axes[3] ?? 0
      if (Math.abs(ry) > 0.25) {
        const scroller =
          document.querySelector<HTMLElement>(
            '.settings-body, main.panel:not(.settings-panel), main.discover, .party-scroll, .pause-graphics article, .pause-menu article',
          ) ?? document.scrollingElement
        if (scroller) scroller.scrollTop += ry * 680 * dt
      }

      // South button (A / Cross): activate focused control (or focus & click primary button)
      if (edge(PAD_BUTTON.south)) {
        const scope = getFocusScope()
        const items = getFocusable(scope)
        const active =
          document.activeElement instanceof HTMLElement && items.includes(document.activeElement)
            ? document.activeElement
            : null
        const target =
          active ?? items.find((el) => el.matches('.primary.go, .primary.big, [autofocus]')) ?? items[0]
        if (target) {
          target.focus()
          if (target instanceof HTMLInputElement && target.type === 'range') {
            adjustFocusedControl(1, vibration)
          } else {
            target.click()
            triggerHaptic('ui', vibration)
          }
        }
      }

      // East button (B / Circle): back / close modal
      if (edge(PAD_BUTTON.east)) {
        onBack?.()
        triggerHaptic('ui', vibration)
      }

      // LB / RB: switch tabs or sections
      if (edge(PAD_BUTTON.lb)) {
        onTabStep?.(-1)
        triggerHaptic('ui', vibration)
      }
      if (edge(PAD_BUTTON.rb)) {
        onTabStep?.(1)
        triggerHaptic('ui', vibration)
      }

      // Start / Options: quick resume / start
      if (edge(PAD_BUTTON.menu)) {
        onStart?.()
        triggerHaptic('ui', vibration)
      }

      // North button (Y / Triangle): quick emote wheel in Lobby
      if (edge(PAD_BUTTON.north) && onQuickEmote) {
        onQuickEmote()
        triggerHaptic('ui', vibration)
      }

      for (let i = 0; i < Math.min(16, g.buttons.length); i++) {
        prevBtn[i] = pressed(i)
      }
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [options.enabled])
}
