import { sight } from '../simulation/arena'
import type { Match } from '../simulation/types'

export type GamepadFamily = 'xbox' | 'playstation' | 'nintendo'
export type GamepadPromptStyle = 'auto' | GamepadFamily
export type GamepadLayout = 'default' | 'tactical'
export type InputDevice = 'kbm' | 'touch' | 'gamepad'

export type GamepadAction =
  | 'move'
  | 'look'
  | 'fire'
  | 'ads'
  | 'sprint'
  | 'crouch'
  | 'bash'
  | 'reload'
  | 'interact'
  | 'swap'
  | 'grenade'
  | 'skill'
  | 'map'
  | 'pause'
  | 'emote'
  | 'confirm'
  | 'back'
  | 'prevTab'
  | 'nextTab'

export type HapticKind = 'fire' | 'hit' | 'headshot' | 'damage' | 'bash' | 'reload' | 'ui'

/** Standard W3C Gamepad API button indices. */
export const PAD_BUTTON = {
  south: 0,
  east: 1,
  west: 2,
  north: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  view: 8,
  menu: 9,
  l3: 10,
  r3: 11,
  dpadUp: 12,
  dpadDown: 13,
  dpadLeft: 14,
  dpadRight: 15,
} as const

type FaceGlyphs = {
  south: string
  east: string
  west: string
  north: string
  lb: string
  rb: string
  lt: string
  rt: string
  view: string
  menu: string
  l3: string
  r3: string
  ls: string
  rs: string
  dpadUp: string
  dpadDown: string
  dpadLeft: string
  dpadRight: string
}

const GLYPHS: Record<GamepadFamily, FaceGlyphs> = {
  xbox: {
    south: 'A',
    east: 'B',
    west: 'X',
    north: 'Y',
    lb: 'LB',
    rb: 'RB',
    lt: 'LT',
    rt: 'RT',
    view: 'View',
    menu: 'Menu',
    l3: 'L3',
    r3: 'R3',
    ls: 'LS',
    rs: 'RS',
    dpadUp: 'D-pad ↑',
    dpadDown: 'D-pad ↓',
    dpadLeft: 'D-pad ←',
    dpadRight: 'D-pad →',
  },
  playstation: {
    south: '✕',
    east: '○',
    west: '□',
    north: '△',
    lb: 'L1',
    rb: 'R1',
    lt: 'L2',
    rt: 'R2',
    view: 'Share',
    menu: 'Options',
    l3: 'L3',
    r3: 'R3',
    ls: 'L',
    rs: 'R',
    dpadUp: '↑',
    dpadDown: '↓',
    dpadLeft: '←',
    dpadRight: '→',
  },
  nintendo: {
    south: 'B',
    east: 'A',
    west: 'Y',
    north: 'X',
    lb: 'L',
    rb: 'R',
    lt: 'ZL',
    rt: 'ZR',
    view: '−',
    menu: '+',
    l3: 'L3',
    r3: 'R3',
    ls: 'LS',
    rs: 'RS',
    dpadUp: '↑',
    dpadDown: '↓',
    dpadLeft: '←',
    dpadRight: '→',
  },
}

export function detectGamepadFamily(id = ''): GamepadFamily {
  const s = id.toLowerCase()
  if (
    /dualsense|dualshock|playstation|sony|\b054c\b|ps[345]\b|wireless controller/.test(s) &&
    !/xbox/.test(s)
  ) {
    return 'playstation'
  }
  if (/nintendo|switch|joy-con|pro controller|\b057e\b/.test(s)) {
    return 'nintendo'
  }
  return 'xbox'
}

export function resolveGamepadFamily(style: GamepadPromptStyle, id = ''): GamepadFamily {
  return style === 'auto' ? detectGamepadFamily(id) : style
}

export function gamepadGlyph(
  action: GamepadAction,
  family: GamepadFamily = 'xbox',
  layout: GamepadLayout = 'default',
): string {
  const g = GLYPHS[family]
  switch (action) {
    case 'move':
      return g.ls
    case 'look':
      return g.rs
    case 'fire':
      return g.rt
    case 'ads':
      return g.lt
    case 'sprint':
      return g.l3
    case 'crouch':
      return layout === 'tactical' ? g.dpadDown : g.r3
    case 'bash':
      return layout === 'tactical' ? g.r3 : g.dpadDown
    case 'reload':
      return g.west
    case 'interact':
      return g.east
    case 'swap':
      return g.rb
    case 'grenade':
      return g.lb
    case 'skill':
      return g.north
    case 'map':
      return g.view
    case 'pause':
      return g.menu
    case 'emote':
      return g.dpadUp
    case 'confirm':
      return g.south
    case 'back':
      return g.east
    case 'prevTab':
      return g.lb
    case 'nextTab':
      return g.rb
  }
}

export function gamepadBindingsGuide(
  family: GamepadFamily,
  layout: GamepadLayout = 'default',
): [string, string][] {
  return [
    [gamepadGlyph('move', family, layout), 'Move'],
    [gamepadGlyph('look', family, layout), 'Look'],
    [`${gamepadGlyph('ads', family, layout)} / ${gamepadGlyph('fire', family, layout)}`, 'Focus / Fire'],
    [gamepadGlyph('sprint', family, layout), 'Sprint (toggle)'],
    [gamepadGlyph('crouch', family, layout), 'Crouch (toggle)'],
    [gamepadGlyph('bash', family, layout), 'Gun bash'],
    [gamepadGlyph('reload', family, layout), 'Reload'],
    [gamepadGlyph('swap', family, layout), 'Swap weapon'],
    [gamepadGlyph('interact', family, layout), 'Interact'],
    [gamepadGlyph('grenade', family, layout), 'Pulse grenade'],
    [gamepadGlyph('skill', family, layout), 'Burst skill'],
    [gamepadGlyph('emote', family, layout), 'Emotes'],
    [gamepadGlyph('map', family, layout), 'Tactical map'],
    [gamepadGlyph('pause', family, layout), 'Pause'],
  ]
}

/** Circular deadzone with smooth [0..1] rescaling and response curve (no square-axis cliff). */
export function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzone = 0.14,
  exponent = 1.0,
): { x: number; y: number; magnitude: number } {
  const dz = Math.min(0.45, Math.max(0.02, deadzone))
  const len = Math.hypot(rawX, rawY)
  if (!Number.isFinite(len) || len <= dz) return { x: 0, y: 0, magnitude: 0 }
  const clamped = Math.min(1, len)
  const rescaled = (clamped - dz) / (1 - dz)
  const curved = exponent === 1 ? rescaled : rescaled ** exponent
  const inv = 1 / len
  return {
    x: rawX * inv * curved,
    y: rawY * inv * curved,
    magnitude: curved,
  }
}

/** Supports both analog trigger pull values (0..1) and digital button presses. */
export function readTrigger(button?: { pressed?: boolean; value?: number }, threshold = 0.12): boolean {
  if (!button) return false
  return Boolean(button.pressed || (typeof button.value === 'number' && button.value > threshold))
}

/** Picks the best connected gamepad (prefers standard-mapped pads with axes/buttons). */
export function pickActiveGamepad(pads?: ArrayLike<Gamepad | null> | null): Gamepad | null {
  const list = pads ?? (typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null)
  if (!list) return null
  let fallback: Gamepad | null = null
  for (let i = 0; i < list.length; i++) {
    const pad = list[i]
    if (!pad?.connected || !pad.buttons?.length) continue
    if (pad.mapping === 'standard') return pad
    if (!fallback) fallback = pad
  }
  return fallback
}

/** Maps a radial thumbstick deflection (x right, y down) onto an 8-wedge emote slot (0 = top). */
export function stickToEmoteSlot(x: number, y: number, deadzone = 0.35): number {
  if (Math.hypot(x, y) < deadzone) return -1
  const deg = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360
  return Math.floor((deg + 22.5) / 45) % 8
}

/**
 * Gentle controller look-speed slowdown (friction) when the crosshair passes over a visible hostile.
 * Presentation-only: scales camera turn rate without moving aim or modifying simulation hitboxes.
 */
export function aimAssistScale(s: Match, slot: number, yaw: number, pitch: number): number {
  const me = s.players[slot]
  if (!me || me.hp <= 0 || me.downed) return 1
  const cosP = Math.cos(pitch)
  const fx = Math.sin(yaw) * cosP
  const fy = Math.sin(pitch)
  const fz = -Math.cos(yaw) * cosP
  const eyeY = me.deck + me.jumpHeight + (me.crouching ? 0.94 : 1.42)

  let bestDot = 0
  for (const target of s.players) {
    if (target.id === me.id || target.team === me.team || target.hp <= 0 || target.downed) continue
    const dx = target.x - me.x
    const dz = target.z - me.z
    const distSq = dx * dx + dz * dz
    if (distSq < 0.25 || distSq > 34 * 34) continue
    const targetY = target.deck + target.jumpHeight + (target.crouching ? 0.72 : 1.1)
    const dy = targetY - eyeY
    const inv = 1 / Math.sqrt(distSq + dy * dy)
    const dot = (dx * fx + dy * fy + dz * fz) * inv
    // Cone ~8.5 deg (cos 8.5° ≈ 0.989)
    if (dot > 0.989 && dot > bestDot) {
      if (sight(s, me, target)) bestDot = dot
    }
  }
  if (!bestDot) return 1
  // Smooth friction from 1.0 at cone edge (0.989) down to 0.56 on dead-center (0.9985+)
  const t = Math.min(1, Math.max(0, (bestDot - 0.989) / (0.9985 - 0.989)))
  return 1 - 0.44 * t
}

const HAPTICS: Record<HapticKind, { duration: number; strong: number; weak: number }> = {
  fire: { duration: 36, strong: 0.14, weak: 0.26 },
  hit: { duration: 42, strong: 0.12, weak: 0.34 },
  headshot: { duration: 68, strong: 0.32, weak: 0.55 },
  damage: { duration: 95, strong: 0.42, weak: 0.62 },
  bash: { duration: 85, strong: 0.5, weak: 0.35 },
  reload: { duration: 32, strong: 0.08, weak: 0.22 },
  ui: { duration: 18, strong: 0.0, weak: 0.16 },
}

export function triggerHaptic(kind: HapticKind, enabled: boolean, pad?: Gamepad | null) {
  if (!enabled) return
  const active = pad ?? pickActiveGamepad()
  if (!active) return
  const spec = HAPTICS[kind]
  const actuator = active.vibrationActuator as
    | {
        playEffect?: (
          type: string,
          params: {
            startDelay: number
            duration: number
            weakMagnitude: number
            strongMagnitude: number
          },
        ) => Promise<unknown>
        pulse?: (value: number, duration: number) => Promise<unknown>
      }
    | undefined
  if (actuator?.playEffect) {
    void actuator
      .playEffect('dual-rumble', {
        startDelay: 0,
        duration: spec.duration,
        strongMagnitude: spec.strong,
        weakMagnitude: spec.weak,
      })
      .catch(() => {})
  } else if (actuator?.pulse) {
    void actuator.pulse(Math.max(spec.strong, spec.weak), spec.duration).catch(() => {})
  }
}

export function hasGamepadInput(g: Gamepad | null, deadzone = 0.22): boolean {
  if (!g?.connected) return false
  for (let i = 0; i < g.buttons.length; i++) {
    if (readTrigger(g.buttons[i], 0.18)) return true
  }
  for (let i = 0; i < Math.min(4, g.axes.length); i++) {
    if (Math.abs(g.axes[i] ?? 0) > deadzone) return true
  }
  return false
}
