import { strict as assert } from 'node:assert'
import test from 'node:test'
import { announcement } from '../packages/audio/zombie-radio'
import { applyFrame, encoder } from '../packages/networking/protocol'
import { createMatch, rules, step } from '../packages/simulation'
import { dropKinds, pickups } from '../packages/simulation/drops'
import { powerName } from '../packages/simulation/kino'
import { interact, waves } from '../packages/simulation/zombies'

test('Every Zombies map announces opening, cleared, ordinary and fifth rounds once', () => {
  for (const map of rules.zombies.maps.flatMap((_, i) => [i])) {
    const s = createMatch({ mode: 'zombies', map, humans: 2, characters: ['c010_00', 'c011_00'] })
    const radio = () => s.events.map((e) => announcement(s, e, 1)).filter(Boolean)
    s.time = 0
    step(s)
    assert.deepEqual(radio(), [{ effect: 'wave', line: 'first', voice: 'announcer' }])
    step(s)
    assert.deepEqual(radio(), [])
    s.pending = 0
    s.players.length = 2
    step(s)
    assert.deepEqual(radio(), [{ effect: 'clear', line: 'clear', voice: 'announcer' }])
    s.time = 0
    step(s)
    assert.deepEqual(radio(), [{ effect: 'wave', line: 'wave', voice: 'announcer' }])
    Object.assign(s, { round: 5, phase: 'break', time: 0, events: [] })
    waves(s)
    assert.deepEqual(radio(), [{ effect: 'alert', line: 'alert', voice: 'announcer' }])
  }
})

test('The co-op snapshot identifies the collector and reward after the drop has gone', () => {
  const s = createMatch({ mode: 'zombies', map: 1, humans: 2, characters: ['c010_00', 'c012_00'] })
  const before = structuredClone(s)
  const encode = encoder()
  const p = s.players[1]
  p.x = 21
  s.pickups = dropKinds.map((kind) => ({ kind, x: p.x, z: p.z, cd: 0 }))
  pickups(s)
  assert.equal(s.pickups.length, 0)
  const frame = applyFrame(before, JSON.parse(JSON.stringify(encode(s, s.events, true))))
  for (const slot of [0, 1])
    assert.deepEqual(
      frame.events.map((e) => announcement(frame, e, slot)),
      dropKinds.map((effect) => ({ effect, voice: 'announcer', line: effect })),
    )
  pickups(s)
  assert.equal(s.events.length, 4)
})

test('Station chimes require a successful purchase, and do not leak into other modes', () => {
  const s = createMatch({ mode: 'zombies', map: 1, humans: 2 })
  const me = s.players[0]
  const use = { x: 0, z: 0, aimX: 0, aimZ: -1, interact: true }
  Object.assign(me, { x: 0, z: 23, points: 900 })
  interact(s, me, use)
  assert.equal(s.events.length, 0)
  Object.assign(me, { points: 1600, swapLock: false })
  interact(s, me, use)
  assert.deepEqual(announcement(s, s.events[0], 0), { effect: 'perk' })
  assert.equal(announcement(s, s.events[0], 1), undefined)
  const power = s.stations.find((q) => q.name === powerName)!
  Object.assign(me, { x: power.x, z: power.z + 1, swapLock: false })
  interact(s, me, use)
  assert.deepEqual(announcement(s, s.events.at(-1)!, 1), { effect: 'power' })
})
