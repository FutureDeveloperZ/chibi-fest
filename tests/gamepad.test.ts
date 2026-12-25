import assert from 'node:assert/strict'
import test from 'node:test'
import {
  aimAssistScale,
  applyRadialDeadzone,
  detectGamepadFamily,
  gamepadGlyph,
  pickActiveGamepad,
  readTrigger,
  resolveGamepadFamily,
  stickToEmoteSlot,
} from '../packages/engine/gamepad'
import { Controls } from '../packages/engine/input'
import { defaults, sanitizeProfile } from '../packages/progression'
import { createMatch } from '../packages/simulation'

function mockGamepad(
  overrides: Partial<{
    id: string
    connected: boolean
    mapping: GamepadMappingType
    axes: number[]
    buttons: { pressed: boolean; value: number; touched?: boolean }[]
  }> = {},
): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, i) => ({
    pressed: overrides.buttons?.[i]?.pressed ?? false,
    touched: overrides.buttons?.[i]?.touched ?? overrides.buttons?.[i]?.pressed ?? false,
    value: overrides.buttons?.[i]?.value ?? (overrides.buttons?.[i]?.pressed ? 1 : 0),
  }))
  return {
    id: overrides.id ?? 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
    index: 0,
    connected: overrides.connected ?? true,
    mapping: overrides.mapping ?? 'standard',
    timestamp: performance.now(),
    axes: overrides.axes ?? [0, 0, 0, 0],
    buttons,
    hapticActuators: [],
    vibrationActuator: null,
  } as unknown as Gamepad
}

test('detectGamepadFamily identifies Xbox, PlayStation, and Nintendo controllers', () => {
  assert.equal(
    detectGamepadFamily('DualSense Wireless Controller (Vendor: 054c Product: 0ce6)'),
    'playstation',
  )
  assert.equal(detectGamepadFamily('Sony Interactive Entertainment Wireless Controller'), 'playstation')
  assert.equal(detectGamepadFamily('Pro Controller (Vendor: 057e Product: 2009)'), 'nintendo')
  assert.equal(detectGamepadFamily('Nintendo Switch Joy-Con (L+R)'), 'nintendo')
  assert.equal(detectGamepadFamily('Xbox Wireless Controller (STANDARD GAMEPAD)'), 'xbox')
  assert.equal(detectGamepadFamily('Unknown USB Gamepad'), 'xbox')
  assert.equal(resolveGamepadFamily('playstation', 'Xbox Wireless Controller'), 'playstation')
  assert.equal(resolveGamepadFamily('auto', 'DualShock 4'), 'playstation')
})

test('gamepadGlyph maps prompts per controller family and respects tactical layout swap', () => {
  assert.equal(gamepadGlyph('interact', 'xbox'), 'B')
  assert.equal(gamepadGlyph('interact', 'playstation'), '○')
  assert.equal(gamepadGlyph('interact', 'nintendo'), 'A')
  assert.equal(gamepadGlyph('reload', 'xbox'), 'X')
  assert.equal(gamepadGlyph('reload', 'playstation'), '□')
  assert.equal(gamepadGlyph('reload', 'nintendo'), 'Y')
  assert.equal(gamepadGlyph('pause', 'playstation'), 'Options')
  assert.equal(gamepadGlyph('map', 'nintendo'), '−')
  // Tactical layout swaps crouch (R3 -> D-pad ↓) and bash (D-pad ↓ -> R3)
  assert.equal(gamepadGlyph('crouch', 'xbox', 'default'), 'R3')
  assert.equal(gamepadGlyph('bash', 'xbox', 'default'), 'D-pad ↓')
  assert.equal(gamepadGlyph('crouch', 'xbox', 'tactical'), 'D-pad ↓')
  assert.equal(gamepadGlyph('bash', 'xbox', 'tactical'), 'R3')
})

test('applyRadialDeadzone removes drift, rescales smoothly from 0, and applies curve', () => {
  // Inside circular deadzone -> exact zero
  const inside = applyRadialDeadzone(0.08, 0.08, 0.14)
  assert.equal(inside.x, 0)
  assert.equal(inside.y, 0)
  assert.equal(inside.magnitude, 0)

  // Just past deadzone -> small smooth value (no abrupt 0.16 jump!)
  const slight = applyRadialDeadzone(0.18, 0, 0.14, 1.8)
  assert.ok(slight.x > 0 && slight.x < 0.05, `expected smooth start, got ${slight.x}`)

  // Full diagonal clamps to unit circle magnitude 1
  const diag = applyRadialDeadzone(1, 1, 0.14, 1)
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-6)
  assert.ok(Math.abs(diag.x - diag.y) < 1e-6)
})

test('readTrigger supports analog trigger pull values as well as digital pressed flags', () => {
  assert.equal(readTrigger({ pressed: false, value: 0.05 }), false)
  assert.equal(readTrigger({ pressed: false, value: 0.25 }), true)
  assert.equal(readTrigger({ pressed: true, value: 0 }), true)
  assert.equal(readTrigger(undefined), false)
})

test('stickToEmoteSlot maps 8 radial directions clockwise from top (slot 0)', () => {
  assert.equal(stickToEmoteSlot(0, 0), -1)
  assert.equal(stickToEmoteSlot(0, -1), 0) // Up
  assert.equal(stickToEmoteSlot(0.7, -0.7), 1) // Up-Right
  assert.equal(stickToEmoteSlot(1, 0), 2) // Right
  assert.equal(stickToEmoteSlot(0.7, 0.7), 3) // Down-Right
  assert.equal(stickToEmoteSlot(0, 1), 4) // Down
  assert.equal(stickToEmoteSlot(-0.7, 0.7), 5) // Down-Left
  assert.equal(stickToEmoteSlot(-1, 0), 6) // Left
  assert.equal(stickToEmoteSlot(-0.7, -0.7), 7) // Up-Left
})

test('pickActiveGamepad ignores disconnected and non-gamepad entries', () => {
  const disconnected = mockGamepad({ connected: false })
  const valid = mockGamepad({ id: 'DualSense Wireless Controller' })
  assert.equal(pickActiveGamepad([null, disconnected, valid]), valid)
  assert.equal(pickActiveGamepad([null, disconnected]), null)
})

test('sanitizeProfile preserves backward compatibility and clamps controller settings', () => {
  const legacy = sanitizeProfile({ version: 2, history: [] })
  assert.equal(legacy.gamepadSensitivity, defaults.gamepadSensitivity)
  assert.equal(legacy.gamepadDeadzone, defaults.gamepadDeadzone)
  assert.equal(legacy.gamepadVibration, true)
  assert.equal(legacy.gamepadLayout, 'default')
  assert.equal(legacy.gamepadPrompts, 'auto')
  assert.equal(legacy.gamepadAimAssist, true)

  const clamped = sanitizeProfile({
    version: 2,
    history: [],
    gamepadSensitivity: 99,
    gamepadDeadzone: 0.001,
    gamepadVibration: false,
    gamepadLayout: 'tactical',
    gamepadPrompts: 'playstation',
    gamepadAimAssist: false,
  })
  assert.equal(clamped.gamepadSensitivity, 2.5)
  assert.equal(clamped.gamepadDeadzone, 0.05)
  assert.equal(clamped.gamepadVibration, false)
  assert.equal(clamped.gamepadLayout, 'tactical')
  assert.equal(clamped.gamepadPrompts, 'playstation')
  assert.equal(clamped.gamepadAimAssist, false)
})

test('Controls supports analog triggers, L3 sprint toggle, tactical bash/crouch, emote trigger, and map B-close', () => {
  const noop = () => {}
  const prevWin = (globalThis as Record<string, unknown>).window
  const prevDoc = (globalThis as Record<string, unknown>).document
  const prevNav = (globalThis as Record<string, unknown>).navigator
  let activePad: Gamepad | null = mockGamepad({ id: 'DualSense Wireless Controller' })
  let pausedCount = 0
  let emoteCount = 0
  Object.defineProperty(globalThis, 'window', {
    value: { addEventListener: noop, removeEventListener: noop },
    configurable: true,
  })
  Object.defineProperty(globalThis, 'document', {
    value: {
      addEventListener: noop,
      removeEventListener: noop,
      pointerLockElement: null,
      exitPointerLock: noop,
    },
    configurable: true,
  })
  Object.defineProperty(globalThis, 'navigator', {
    value: { getGamepads: () => [activePad] },
    configurable: true,
  })
  try {
    const canvas = { addEventListener: noop, setPointerCapture: noop } as unknown as HTMLCanvasElement
    const c = new Controls(
      { ...defaults, mode: 'zombies', gamepadLayout: 'tactical', gamepadDeadzone: 0.14 },
      canvas,
      () => {
        pausedCount++
      },
      {
        onEmote: () => {
          emoteCount++
        },
      },
    )
    c.active = true

    // Analog triggers activate ADS and Fire even when `.pressed` is false
    activePad = mockGamepad({
      id: 'DualSense Wireless Controller',
      buttons: Array.from({ length: 16 }, (_, i) => ({
        pressed: false,
        value: i === 6 || i === 7 ? 0.35 : 0,
      })),
    })
    const trig = c.read()
    assert.equal(trig.ads, true)
    assert.equal(trig.fire, true)
    assert.equal(c.pad, true)
    assert.equal(c.padFamily, 'playstation')

    // L3 toggles sprint while moving forward and persists after releasing L3
    activePad = mockGamepad({
      axes: [0, -0.9, 0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 10, value: i === 10 ? 1 : 0 })),
    })
    assert.equal(c.read().dash, true)
    activePad = mockGamepad({ axes: [0, -0.9, 0, 0] })
    assert.equal(c.read().dash, true)
    // Returning stick to neutral cancels sprint toggle
    activePad = mockGamepad({ axes: [0, 0, 0, 0] })
    assert.equal(c.read().dash, false)

    // Tactical layout: R3 (11) = gun bash, D-pad Down (13) = crouch toggle
    activePad = mockGamepad({
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 11, value: i === 11 ? 1 : 0 })),
    })
    assert.equal(c.read().bash, true)
    activePad = mockGamepad({
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 13, value: i === 13 ? 1 : 0 })),
    })
    assert.equal(c.read().crouch, true)
    // Stays crouched after releasing D-pad Down
    activePad = mockGamepad()
    assert.equal(c.read().crouch, true)

    // D-pad Up (12) opens emote wheel on poll()
    activePad = mockGamepad({
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 12, value: i === 12 ? 1 : 0 })),
    })
    c.poll()
    assert.equal(emoteCount, 1)

    // View (8) opens tactical map, and East/Circle (1) closes it while open
    activePad = mockGamepad({
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 8, value: i === 8 ? 1 : 0 })),
    })
    c.poll()
    assert.equal(c.map, true)
    activePad = mockGamepad({
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 1, value: i === 1 ? 1 : 0 })),
    })
    c.poll()
    assert.equal(c.map, false)

    // Menu/Options (9) triggers pause
    activePad = mockGamepad({
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 9, value: i === 9 ? 1 : 0 })),
    })
    c.poll()
    assert.equal(pausedCount, 1)
    c.dispose()
  } finally {
    Object.defineProperty(globalThis, 'window', { value: prevWin, configurable: true })
    Object.defineProperty(globalThis, 'document', { value: prevDoc, configurable: true })
    Object.defineProperty(globalThis, 'navigator', { value: prevNav, configurable: true })
  }
})

test('aimAssistScale slows look rate smoothly when crosshair sweeps a visible hostile target', () => {
  const s = createMatch({ mode: 'duel', seed: 1, humans: 2 })
  // Place player 0 and player 1 in clear line of sight along +X in the South lane
  s.players[0].x = -5
  s.players[0].z = 13.2
  s.players[1].x = 5
  s.players[1].z = 13.2
  // Aim directly along +X (yaw = +PI/2, pitch = 0)
  const onTarget = aimAssistScale(s, 0, Math.PI / 2, 0)
  assert.ok(onTarget < 0.7, `expected slowdown on target, got ${onTarget}`)
  // Aim opposite (-X, yaw = -PI/2) -> full speed 1.0
  const away = aimAssistScale(s, 0, -Math.PI / 2, 0)
  assert.equal(away, 1)
})
