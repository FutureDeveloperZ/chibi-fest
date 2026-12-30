import assert from 'node:assert/strict'
import test from 'node:test'
import { type Clip, createGaits } from '../packages/engine/survival/horde'
import { connect } from '../packages/networking/index'
import {
  applySurvivalFrame,
  encodeSurvivalFrame,
  hydrateSurvival,
  type SurvivalFrame,
  SurvivalPlayback,
  serializeSurvival,
} from '../packages/networking/survival-protocol'
import { createSurvival, type Enemy } from '../packages/simulation/survival'
import { type EnemyKind, enemies, enemyKinds } from '../packages/simulation/survival-data'
import { clearance, survivalMap } from '../packages/simulation/survival-map'

const frameMs = 1000 / 60
const clips: Record<'move' | 'attack' | 'dash', Clip> = {
  move: { start: 0, frames: 20, seconds: 1.25 },
  attack: { start: 20, frames: 36, seconds: 3.9 },
  dash: { start: 56, frames: 15, seconds: 0.93 },
}
const clipsOf = () => clips
function rapture(kind: EnemyKind, id = 1, at: Partial<Enemy> = {}): Enemy {
  return {
    id,
    kind,
    x: -63,
    z: 36,
    hp: 10,
    maxHp: 10,
    vx: 0,
    vz: 0,
    px: 0,
    pz: 0,
    yaw: 0,
    bitAt: -999,
    hitAt: -999,
    slipperAt: -999,
    slowUntil: 0,
    attackUntil: 0,
    thinkAt: 0,
    moves: 0,
    ...at,
  }
}

test('the walk cycle never jumps or runs backwards when speed varies late in a run', () => {
  const gaits = createGaits()
  const e = rapture('strider', 3)
  const dt = 1 / 60
  gaits.update([e], 25_000, dt, 0, clipsOf)
  let phase = gaits.at(3)!.phase
  let travelled = 0
  for (let i = 1; i < 900; i++) {
    e.vx = i % 7 < 3 ? 0 : 6 * Math.abs(Math.sin(i * 1.7))
    gaits.update([e], 25_000 + i, dt, 0, clipsOf)
    const next = gaits.at(3)!.phase
    const step = (next - phase + 1) % 1
    // Twice the authored pace is the ceiling.
    assert.ok(step > 0 && step <= (dt * 2) / clips.move.seconds + 1e-9, `step ${step} at ${i}`)
    travelled += step
    phase = next
  }
  assert.ok(travelled > 3)
  gaits.update([e], 26_000, 0, 0, clipsOf)
  assert.equal(gaits.at(3)!.phase, phase, 'a held run holds the walk')
})

test('attacks and dashes start on their first frame, fade in and never wrap', () => {
  for (const tick of [1_000, 25_000, 25_037]) {
    const gaits = createGaits()
    const e = rapture('boss', 9)
    for (let i = 0; i < 40; i++) gaits.update([e], tick + i, 1 / 60, 0, clipsOf)
    const now = tick + 40
    e.move = { type: 'dash', x: 0, z: 0, at: now, until: now + 200 }
    gaits.update([e], now, 1 / 60, 0, clipsOf)
    const g = gaits.at(9)!
    assert.equal(g.b, clips.dash.start)
    assert.equal(g.blend, 0, 'the old pose still shows on the first frame')
    assert.ok(g.a < clips.move.frames)
    let last = 0
    for (let i = 1; i < 200; i++) {
      gaits.update([e], now + i, 1 / 60, 0, clipsOf)
      const at = g.b - clips.dash.start
      assert.ok(at >= last && at < clips.dash.frames, 'dash only plays forward')
      last = at
    }
    assert.equal(last, clips.dash.frames - 1)
    e.move = undefined
    e.attackUntil = now + 330
    gaits.update([e], now + 200, 1 / 60, 0, clipsOf)
    assert.equal(g.b, clips.attack.start)
  }
})

test('gait state is dropped with its rapture and reset when an id changes kind', () => {
  const gaits = createGaits()
  gaits.update([rapture('strider', 1), rapture('flyer', 2)], 10, 1 / 60, 0, clipsOf)
  assert.equal(gaits.size(), 2)
  gaits.update([rapture('elite', 2)], 11, 1 / 60, 0, clipsOf)
  assert.equal(gaits.size(), 1)
  assert.equal(gaits.at(2)!.kind, 'elite')
})

test('sub-tick motion never draws a rapture inside a wall', () => {
  const { radius } = enemies.strider
  let checked = 0
  for (let x = survivalMap.left; x < survivalMap.right && checked < 40; x += 0.5)
    for (let z = survivalMap.top; z < survivalMap.bottom && checked < 40; z += 7) {
      const gap = clearance(x, z)
      if (gap < radius || gap > radius + 0.05) continue
      const e = 0.2
      const nx = clearance(x + e, z) - clearance(x - e, z),
        nz = clearance(x, z + e) - clearance(x, z - e),
        n = Math.hypot(nx, nz)
      if (n < 0.1) continue
      checked++
      const gaits = createGaits()
      const body = rapture('strider', 1, { x, z, vx: (-nx / n) * 12, vz: (-nz / n) * 12 })
      gaits.update([body], 5, 1 / 60, 1 / 61, clipsOf)
      const g = gaits.at(1)!
      assert.ok(clearance(g.x, g.z) >= radius - 0.01, `${x},${z}`)
    }
  assert.ok(checked > 10)
})

function match() {
  return createSurvival({ characters: ['c010_00', 'c011_00'], seed: 4 })
}
const wire = <V>(value: V): V => JSON.parse(JSON.stringify(value))

test('every rapture kind survives the online frame', () => {
  const s = match()
  s.enemies = enemyKinds.map((kind, i) => rapture(kind, i + 1))
  const target = hydrateSurvival(wire(serializeSurvival(s)), 1)
  applySurvivalFrame(target, wire(encodeSurvivalFrame(s, [])), 1)
  assert.deepEqual(
    target.enemies.map((e) => e.kind),
    [...enemyKinds],
  )
  assert.ok(target.enemies.some((e) => e.kind === 'blacksmith'))
})

test('online survivors and raptures move continuously between frames', () => {
  const s = match()
  const target = hydrateSurvival(wire(serializeSurvival(s)), 0)
  const playback = new SurvivalPlayback()
  const start = 25_000,
    speed = 6
  const x = (tick: number) => ((tick - start) / 60) * speed
  let last: number | undefined,
    lastHero = 0,
    seen = 0
  // Draw at 144 Hz while frames land at 30 Hz with uneven delivery.
  let sent = start
  for (let now = 0; now < 2000; now += 1000 / 144) {
    while ((sent - start) * frameMs + (sent % 4 ? 9 : 0) <= now) {
      s.tick = sent
      s.enemies = [rapture('strider', 1, { x: x(sent), yaw: Math.PI - 0.1 + (sent - start) * 0.01 })]
      s.heroes[0].x = x(sent)
      const frame: SurvivalFrame = wire(encodeSurvivalFrame(s, []))
      applySurvivalFrame(target, frame, 0)
      playback.receive(frame, now)
      sent += 2
    }
    playback.sample(target, now)
    const [e] = target.enemies
    if (now > 300) {
      const step = e.x - last!
      assert.ok(step > 0.01 && step < 0.09, `step ${step} at ${now}`)
      assert.ok(target.hero.x - lastHero > 0.01 && target.hero.x - lastHero < 0.09)
      assert.ok(Math.abs(e.vx - speed) < 0.5, 'velocity comes from the frame pair')
      const behind = now - (e.x / speed) * 1000
      assert.ok(behind > 50 && behind < 115, `${behind} ms behind`)
      seen++
    }
    last = e.x
    lastHero = target.hero.x
  }
  assert.ok(seen > 200)
})

test('online facing turns the short way and recycled raptures snap', () => {
  const s = match()
  const target = hydrateSurvival(wire(serializeSurvival(s)), 0)
  const playback = new SurvivalPlayback()
  const places = [
    { x: 10, yaw: 3.1 },
    { x: 10.1, yaw: -3.1 },
    { x: 40, yaw: -3.1 },
    { x: 40.1, yaw: -3.1 },
  ]
  places.forEach((place, i) => {
    s.tick = 100 + i * 2
    s.enemies = [rapture('biter', 1, place)]
    const frame: SurvivalFrame = wire(encodeSurvivalFrame(s, []))
    applySurvivalFrame(target, frame, 0)
    playback.receive(frame, i * 2 * frameMs)
  })
  const drawn: number[] = []
  for (let now = 6 * frameMs; now < 300; now += 4) {
    playback.sample(target, now)
    const [e] = target.enemies
    drawn.push(e.x)
    assert.ok(Math.abs(Math.cos(e.yaw) + 1) < 0.01, 'never spins through zero')
    assert.ok(Math.abs(e.vx) < 10, 'a recycle is not a sprint')
  }
  assert.ok(drawn.every((x) => x <= 10.11 || x >= 39.99))
  assert.ok(drawn[0] <= 10.11 && drawn.at(-1)! >= 40.09)
})

test('a reconnect refills the run the view already holds', () => {
  const sockets: Fake[] = []
  class Fake {
    static OPEN = 1
    readyState = 1
    onmessage?: (e: { data: string }) => void
    constructor() {
      sockets.push(this)
    }
    send() {}
    close() {}
  }
  const real = globalThis.WebSocket
  globalThis.WebSocket = Fake as unknown as typeof WebSocket
  try {
    let run: ReturnType<typeof match> | undefined,
      starts = 0
    const nothing = () => {}
    const session = connect(
      {} as Parameters<typeof connect>[0],
      {
        room: nothing,
        status: nothing,
        start: nothing,
        end: nothing,
        cancel: nothing,
        survivalStart: (s) => {
          run = s
          starts++
        },
      },
      'ws://test',
    )
    const s = match()
    const push = () =>
      sockets[0].onmessage!({
        data: JSON.stringify({ kind: 'survival_start', survival: serializeSurvival(s), slot: 1 }),
      })
    push()
    s.tick = 500
    push()
    assert.equal(starts, 1)
    assert.equal(session.sampleSurvival(), run)
    assert.equal(run!.tick, 500)
    session.leave()
  } finally {
    globalThis.WebSocket = real
  }
})
