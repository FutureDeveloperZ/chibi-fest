import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera } from 'three'
import { emotes } from '../packages/characters/emotes'
import { Controls } from '../packages/engine/input'
import { relative } from '../packages/engine/perspective'
import { ResolutionBudget } from '../packages/engine/quality'
import {
  award,
  defaults,
  deviceDefaults,
  hudBindings,
  hudPresets,
  quests,
  sanitizeHudLayout,
} from '../packages/progression'
import { createMatch } from '../packages/simulation/index'

test('adaptive resolution falls under sustained load, ignores long suspensions and recovers', () => {
  const q = new ResolutionBudget()
  for (let i = 0; i < 160; i++) q.sample(0.1)
  assert.equal(q.scale, 0.55)
  assert.equal(q.sample(60), false)
  for (let i = 0; i < 1500; i++) q.sample(1 / 60)
  assert.equal(q.scale, 1)
})
test('camera-relative input follows heading', () => {
  const input = relative({ x: 0, z: -1, aimX: 0, aimZ: 0 }, Math.PI / 2)
  assert.equal(input.x, 1)
  assert.ok(Math.abs(input.z) < 1e-6)
  assert.equal(input.aimX, 1)
})
test('offline awards, daily boundary and weekly progress', () => {
  const day = 86400000
  const p = award(defaults, {
    mode: 'zombies',
    win: true,
    kills: 3,
    seconds: 110,
    at: day * 7,
    xp: 120,
    score: 10,
    online: false,
  })
  assert.equal(p.coins, 24)
  assert.equal(defaults.history.length, 0)
  assert.equal(quests(p, day * 7)[0].count, 1)
  assert.equal(quests(p, day * 8)[0].count, 0)
  assert.equal(quests(p, day * 8)[1].count, 1)
})
test('touch controls support dual fire, drag-aim, toggles and auto-sprint lock', () => {
  const noop = () => {}
  const prevWin = (globalThis as Record<string, unknown>).window
  const prevDoc = (globalThis as Record<string, unknown>).document
  const prevNav = (globalThis as Record<string, unknown>).navigator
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
    value: { getGamepads: () => [] },
    configurable: true,
  })
  try {
    const canvas = { addEventListener: noop, setPointerCapture: noop } as unknown as HTMLCanvasElement
    const c = new Controls({ ...defaults, mode: 'zombies' }, canvas, noop)
    c.active = true

    // Dual fire triggers stay active until both release
    c.keys.add('fire')
    c.keys.add('fire-left')
    assert.equal(c.read().fire, true)
    c.keys.delete('fire')
    assert.equal(c.read().fire, true)
    c.keys.delete('fire-left')
    assert.equal(c.read().fire, false)

    // ADS toggle scales drag-to-aim lookTouch sensitivity
    const y0 = c.rig.yaw
    c.lookTouch(20, 0)
    const hipTurn = c.rig.yaw - y0
    assert.ok(hipTurn > 0)
    c.toggleTouchAds()
    assert.equal(c.read().ads, true)
    // Look speed follows the optic, which the match raises when it places the camera each frame.
    const player = createMatch({ mode: 'zombies' }).players[0]
    player.ads = true
    c.rig.place(new PerspectiveCamera(), player, 0.2, 0, false)
    const y1 = c.rig.yaw
    c.lookTouch(20, 0)
    const adsTurn = c.rig.yaw - y1
    assert.ok(adsTurn > 0 && adsTurn < hipTurn)

    // Crouch toggle & auto-sprint lock stand up and drive hands-free forward sprint
    c.toggleTouchCrouch()
    assert.equal(c.read().crouch, true)
    c.setAutoSprint(true)
    const run = c.read()
    assert.equal(run.crouch, false)
    assert.equal(run.dash, true)
    assert.ok(Math.hypot(run.x, run.z) > 0.9)

    // Pulling stick back cancels auto-sprint
    c.z = 0.5
    assert.equal(c.read().dash, false)
    assert.equal(c.autoSprint, false)

    // Clear resets all touch toggles
    c.toggleTouchCrouch()
    c.clear()
    assert.equal(c.touchAds, false)
    assert.equal(c.touchCrouch, false)
    assert.equal(c.autoSprint, false)
    c.dispose()
  } finally {
    Object.defineProperty(globalThis, 'window', { value: prevWin, configurable: true })
    Object.defineProperty(globalThis, 'document', { value: prevDoc, configurable: true })
    Object.defineProperty(globalThis, 'navigator', { value: prevNav, configurable: true })
  }
})
test('custom HUD layout sanitizes coordinates, clamps size/opacity and emits CSS variables', () => {
  const clean = sanitizeHudLayout({
    fire: { x: 120, y: -5, scale: 2.4, opacity: 0.1 },
    radar: { scale: 1, opacity: 1 },
    unknown: { x: 50, y: 50 },
    move: { x: 14.26, y: 72.84, scale: 0.85, opacity: 0.7 },
  })
  assert.deepEqual(clean, {
    fire: { x: 96, y: 6, scale: 1.6, opacity: 0.25 },
    move: { x: 14.3, y: 72.8, scale: 0.85, opacity: 0.7 },
  })
  const bound = hudBindings(clean, 'fire')
  assert.equal(bound['data-hud-id'], 'fire')
  assert.equal(bound['data-hud-pos'], '')
  assert.equal(bound.style?.['--hx'], '96%')
  assert.equal(bound.style?.['--hs'], 1.6)
  assert.equal(bound.style?.['--ho'], 0.25)
  const untouched = hudBindings(clean, 'ads')
  assert.equal(untouched['data-hud-pos'], undefined)
  assert.equal(untouched.style, undefined)
  assert.ok(Object.keys(hudPresets.claw.layout).length >= 5)
})

test('lobby emotes have unique IDs', () => {
  const ids = emotes.map((emote) => emote.id)
  assert.equal(new Set(ids).size, ids.length)
})

test('first-launch phone defaults lower quality and disable shadows without altering saved choices', () => {
  const phone = deviceDefaults(true)
  const desktop = deviceDefaults(false)
  assert.equal(phone.quality, 1)
  assert.equal(phone.resolution, 0.68)
  assert.equal(phone.shadows, false)
  assert.equal(phone.adaptive, true)
  assert.equal(desktop.quality, 3)
  assert.equal(desktop.shadows, true)
})
