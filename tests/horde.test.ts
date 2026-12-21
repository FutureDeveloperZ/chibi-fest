import assert from 'node:assert/strict'
import test from 'node:test'
import { applyFrame, encoder } from '../packages/networking/protocol'
import { createMatch, type Match, type Player, type Point, step } from '../packages/simulation'
import { B, U } from '../packages/simulation/coin'
import { pathDistance } from '../packages/simulation/coin-path'
import { coinLane, theaterLane } from '../packages/simulation/entrance'
import { player } from '../packages/simulation/roster'
import { chase, waves } from '../packages/simulation/zombies'

function game(map: number, seats = 1, open = true) {
  const s = createMatch({ mode: 'zombies', map, humans: seats, seed: 777 })
  s.phase = 'live'
  s.round = 8
  s.time = 0
  if (open) for (const q of s.stations) if (q.kind === 'door') q.open = true
  return s
}
function attacker(s: Match, position: Point) {
  const p = player(s, s.players.length, 'c303_00')
  Object.assign(p, { team: 1, hp: 19, protection: 0, breach: -1, deck: 0, ...position })
  s.players.push(p)
  return p
}
// Step just the wave director during tests of allocations at fixed locations.
function advance(s: Match, ticks: number) {
  for (let n = 0; n < ticks; n++) {
    s.tick++
    waves(s)
  }
}
function lane(s: Match, p: Player) {
  const q = s.stations[p.breach]
  assert.equal(q?.kind, 'window')
  return { x: q.x + q.normal!.x, z: q.z + q.normal!.z, deck: q.deck ?? 0 }
}

test('a distant straggler re-enters near the survivor with the same damage, slot, wave and rewards on all maps', () => {
  for (const map of [1, 2]) {
    const s = game(map)
    const survivor = s.players[0]
    const far = [
      { x: 26, z: 9 },
      { x: -22, z: -17 },
      { x: 37, z: -24, deck: U },
    ][map]
    const p = attacker(s, far)
    const send = encoder()
    const before = structuredClone(s)
    send(s, [], true)
    const points = survivor.points
    advance(s, 49)
    assert.equal(p.breach, -1, 'grace period')
    advance(s, 11)
    const q = lane(s, p)
    assert.ok(Math.hypot(q.x - survivor.x, q.z - survivor.z) < 20, 'local lane on map ' + map)
    assert.equal(p.hp, 19)
    assert.equal(p.pursuit, 0)
    assert.equal(s.players[1], p)
    assert.equal(s.players.length, 2)
    assert.equal(s.pending, 0)
    assert.equal(s.round, 8)
    assert.equal(survivor.points, points)
    assert.equal(survivor.kills, 0)
    assert.equal(s.events.length, 0)
    assert.equal(s.pickups.length, 0)
    const frame = applyFrame(before, JSON.parse(JSON.stringify(send(s, [], false))))
    assert.equal(frame.players[1].breach, p.breach)
    assert.equal(frame.players[1].hp, 19)
    assert.ok(Math.hypot(frame.players[1].x - p.x, frame.players[1].z - p.z) < 0.01)
    const first = p.breach
    advance(s, 300)
    assert.equal(p.breach, first, 'no continual respawns')
  }
})

test('Thirty-six fresh attackers divide between four separated survivors on three floors', () => {
  const s = game(2, 4)
  const positions = [
    { x: -43, z: 4 },
    { x: 43, z: 4 },
    { x: 0, z: 34, deck: B },
    { x: 0, z: -27, deck: U },
  ]
  for (const p of s.players) Object.assign(p, positions[p.id])
  s.pending = 36
  advance(s, 2100)
  assert.equal(s.pending, 0)
  assert.equal(s.players.length, 40)
  const counts = [0, 0, 0, 0]
  for (const p of s.players.slice(4)) {
    const target = s.players[p.pursuit!]
    const entry = lane(s, p)
    counts[target.id]++
    assert.equal(entry.deck, target.deck)
    assert.ok(pathDistance(s, entry, target) < 24)
  }
  assert.deepEqual(counts, [9, 9, 9, 9])
})

test('returning zombies avoid a busy teammate without stealing the horde still fighting them', () => {
  const s = game(2, 2)
  Object.assign(s.players[0], { x: -43, z: 4 })
  Object.assign(s.players[1], { x: 43, z: 4 })
  const nearby = Array.from({ length: 4 }, (_, i) => attacker(s, { x: -42, z: 2 + i }))
  const strays = Array.from({ length: 8 }, (_, i) => attacker(s, { x: i - 4, z: 32, deck: B }))
  advance(s, 60)
  assert.equal(strays.filter((p) => p.breach >= 0).length, 2, 'stagger re-entry')
  advance(s, 90)
  assert.ok(nearby.every((p) => p.breach === -1 && p.pursuit === 0))
  assert.equal(strays.filter((p) => lane(s, p).x > 0).length, 6)
  assert.equal(strays.filter((p) => lane(s, p).x < 0).length, 2)
  s.players[0].hp = 0
  advance(s, 180)
  assert.ok(s.players.slice(2).every((p) => lane(s, p).x > 0))
})

test('a nearby squad keeps its horde, and a short excursion or active lure cancels a relocation', () => {
  const s = game(2, 2)
  const enemy = attacker(s, { x: 1, z: 27 })
  Object.assign(s.players[0], { x: 37, z: -24, deck: U })
  advance(s, 180)
  assert.equal(enemy.breach, -1)
  s.players[1].hp = 0
  advance(s, 42)
  s.players[1].hp = 100
  advance(s, 24)
  assert.equal(enemy.distantSince, undefined)
  s.players[1].hp = 0
  const lure = s.stations.find((q) => q.name === 'Last Call')!
  Object.assign(enemy, { x: lure.x - 1.4, z: lure.z + 2, deck: lure.deck })
  lure.until = s.tick + 180
  advance(s, 150)
  assert.equal(enemy.breach, -1)
  advance(s, 120)
  assert.ok(lane(s, enemy).x > 0)
})

test('no spawning at dead survivors, lift riders or the projector booth, or through locked doors', () => {
  for (const map of [1, 2]) {
    const s = game(map, 2, false)
    s.players[0].hp = 0
    if (s.lift) s.lift.trip = { from: 0, to: U, start: 0, riders: [{ id: 1, x: 0, z: 0 }] }
    else s.players[1].boothUntil = 900
    s.pending = 4
    advance(s, 160)
    assert.equal(s.pending, 4)
    if (s.lift) s.lift.trip = undefined
    else s.players[1].boothUntil = undefined
    advance(s, 220)
    assert.equal(s.pending, 0)
    for (const p of s.players.slice(2)) {
      const q = lane(s, p)
      assert.equal(p.pursuit, 1)
      if (map === 1) assert.ok(q.z > 22)
      if (map === 2) assert.ok(q.z > 32 && q.deck === 0 && Math.abs(q.x) <= 10)
    }
  }
})

test('a recycled attacker can break in and reach a moved solo survivor in real simulation', () => {
  const s = game(2, 1, false)
  const enemy = attacker(s, { x: -39, z: 4 })
  for (let i = 0; i < 1500 && s.players[0].hp === 100; i++) step(s)
  assert.ok(s.players[0].hp < 100)
  assert.equal(enemy.hp, 19)
  assert.equal(enemy.breach, -1)
  assert.equal(s.players.length, 2)
})

test('Two attackers share a window, tear separate boards and let the queue through', () => {
  for (const map of [1, 2]) {
    const s = game(map)
    for (const q of s.stations.filter((q) => q.kind === 'window')) {
      const path = map === 1 ? theaterLane : coinLane(q)
      s.players.length = 1
      Object.assign(s.players[0], { x: q.x, z: q.z, deck: q.deck, protection: 100 })
      const bots = Array.from({ length: 4 }, () => {
        const p = attacker(s, { x: q.x, z: q.z })
        p.deck = q.deck ?? 0
        p.breach = s.stations.indexOf(q)
        path.place(p, q)
        return p
      })
      const hitters = new Set<number>()
      let paired = false
      for (s.tick = 0; s.tick < 600; s.tick++) {
        for (const p of bots) {
          if (p.breach < 0) continue
          const before = q.boards
          chase(s, p)
          if (q.boards < before) hitters.add(p.id)
          assert.ok(q.boards >= 0)
        }
        const active = bots.filter((p) => p.interacting > 0 && p.jumpHeight === 0)
        assert.ok(active.length <= 2)
        if (active.length === 2) {
          paired = true
          assert.ok(Math.hypot(active[0].x - active[1].x, active[0].z - active[1].z) > 0.85)
        }
      }
      assert.ok(paired)
      assert.equal(hitters.size, 2)
      assert.ok(
        bots.every((p) => p.breach === -1),
        `map ${map} window ${q.x}, ${q.z}`,
      )
    }
  }
})
