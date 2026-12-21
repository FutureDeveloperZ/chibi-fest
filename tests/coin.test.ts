import assert from 'node:assert/strict'
import test from 'node:test'
import { createMatch, type Match, step } from '../packages/simulation'
import { B, coinLocation, rooms, traps, U, windows } from '../packages/simulation/coin'
import {
  chips,
  coinGuide,
  coinPrompt,
  coinTick,
  coinUse,
  goldTrain,
  spinAngle,
} from '../packages/simulation/coin-actions'
import {
  coinContact,
  coinEntrance,
  coinGoal,
  coinSight,
  coinSlide,
  inside,
  pathDistance,
} from '../packages/simulation/coin-path'
import { damage } from '../packages/simulation/combat'
import { coinLane, coinSide } from '../packages/simulation/entrance'
import { advanceLift } from '../packages/simulation/lift'
import { move } from '../packages/simulation/mobility'
import { player } from '../packages/simulation/roster'
import {
  chase,
  interact,
  nearStation,
  stationCost,
  waveSize,
  zombieSpeed,
} from '../packages/simulation/zombies'

const casino = (humans = 1) => createMatch({ mode: 'zombies', map: 2, humans, seed: 777 })
const named = (s: Match, name: string) => s.stations.find((q) => q.name === name)!
const use = { x: 0, z: 0, aimX: 0, aimZ: -1, interact: true }

test('Marquee has four live breaches and three paid routes, with no free way into the house', () => {
  const s = casino(4)
  const start = s.players[0]
  for (const p of s.players) assert.equal(coinLocation(p), 'Marquee')
  const spawn = new Set(Array.from({ length: 48 }, (_, n) => coinEntrance(s, n)))
  assert.equal(spawn.size, 4)
  for (const q of spawn) assert.ok(q && Math.abs(q.x) <= 10 && q.z > 32 && q.boards === 4)
  const red = named(s, 'Red Carpet')
  const goal = { x: 0, z: 15, deck: 0 }
  assert.equal(pathDistance(s, start, goal), Infinity)
  start.z = 22
  assert.equal(nearStation(s, start), red)
  interact(s, start, use)
  assert.equal(red.open, false)
  for (let i = 0; i < 40; i++) coinSlide(s, start, 0, -0.1)
  assert.ok(start.z > 20.4)
  start.points = 750
  start.swapLock = false
  interact(s, start, use)
  assert.equal(red.open, true)
  assert.equal(start.points, 0)
  assert.ok(pathDistance(s, start, goal) < 8)
  for (let i = 0; i < 35; i++) coinSlide(s, start, 0, -0.1)
  assert.ok(start.z < 19)
  const pristine = casino()
  assert.equal(named(pristine, 'Red Carpet').open, false)
})

test('the middle stairs and both sweeping flights reach the bar on the left and arcade on the right', () => {
  const s = casino()
  const p = s.players[0]
  p.points = 750
  coinUse(s, p, named(s, 'Red Carpet'))
  function walk(x: number, z: number, h: number) {
    const dx = x - p.x,
      dz = z - p.z,
      n = Math.ceil(Math.hypot(dx, dz) / 0.08)
    for (let i = 0; i < n; i++) {
      const before = p.deck
      coinSlide(s, p, dx / n, dz / n)
      assert.ok(Math.abs(before - p.deck) < 0.09, 'sudden drop near ' + [p.x, p.z])
    }
    assert.ok(
      Math.hypot(p.x - x, p.z - z, p.deck - h) < 0.002,
      'blocked on approach to ' + [x, z, h] + ' at ' + [p.x, p.z, p.deck],
    )
  }
  for (const a of [-1, 1]) {
    const label = a < 0 ? 'Bunny Bar' : 'Arcade'
    Object.assign(p, { x: 0, z: -5, deck: 0 })
    walk(0, -13.5, 3)
    assert.equal(nearStation(s, p)?.name, 'Silver chip')
    walk(a * 9, -13.5, U)
    assert.equal(coinLocation(p), label)
    const upper = { x: p.x, z: p.z, deck: p.deck }
    walk(0, -13.5, 3)
    walk(0, -5, 0)
    const lower = { x: p.x, z: p.z, deck: p.deck }
    assert.ok(pathDistance(s, lower, upper) < 20, 'horde should prefer the direct fork')
    Object.assign(p, { x: a * 13, z: 9.9, deck: 0 })
    walk(a * 14.5, 9.9, 0)
    for (let j = 1; j <= 90; j++) {
      const t = (j * Math.PI) / 180
      walk(a * (14.5 + Math.sin(t) * 6.9), 3 + Math.cos(t) * 6.9, j / 15)
    }
    walk(a * 21.4, 1.25, U)
    assert.equal(coinLocation(p), label)
    assert.ok(pathDistance(s, p, upper) < 34, 'no barrier between the two landings')
    assert.ok(
      pathDistance(s, p, { x: a * 13, z: 9.9, deck: 0 }) < 19,
      'horde can climb the outside curve',
    )
  }
  // Tetra Hall stays accessible behind the middle landing. Its passage runs
  // under Moon Stage and must not snap riders onto that floor.
  Object.assign(p, { x: 1.15, z: -13.5, deck: 3 })
  walk(1.15, -21.5, 0.6)
  assert.equal(nearStation(s, p)?.name, 'Tetra Hall')
  p.points = 1250
  coinUse(s, p, named(s, 'Tetra Hall'))
  walk(1.15, -27, 0)
  walk(1.15, -13.5, 3)
})

test('curved and basement stairs support both directions with continuous elevation', () => {
  const s = casino()
  for (const q of s.stations) if (q.kind === 'door') q.open = true
  for (const a of [-1, 1]) {
    const p = s.players[0]
    function go(x: number, z: number) {
      const prev = p.deck
      coinSlide(s, p, x - p.x, z - p.z)
      assert.ok(Math.hypot(p.x - x, p.z - z) < 0.001, 'blocked at ' + [x, z, prev])
      assert.ok(Math.abs(p.deck - prev) < 0.17)
    }
    Object.assign(p, { x: 14 * a, z: 9.9, deck: 0 })
    for (let i = 1; i <= 5; i++) go((14 + i * 0.1) * a, 9.9)
    const to = (i: number) =>
      go(a * (14.5 + Math.sin((i * Math.PI) / 180) * 6.9), 3 + Math.cos((i * Math.PI) / 180) * 6.9)
    for (let i = 0; i <= 90; i++) to(i)
    go(a * 21.4, 2.92)
    assert.equal(p.deck, U)
    for (let i = 90; i >= 0; i--) to(i)
    go(a * 14.36, 9.9)
    assert.equal(p.deck, 0)
    Object.assign(p, { x: a * 30, z: 21.5, deck: 0 })
    for (let i = 0; i <= 100; i++) go(a * 30, 21.5 - i * 0.1)
    assert.equal(p.deck, B)
    for (let i = 0; i <= 100; i++) go(a * 30, 11.5 + i * 0.1)
    assert.equal(p.deck, 0)
  }
})

test('the horde can physically navigate from every boarded entrance across all three storeys', () => {
  const s = casino()
  for (const q of s.stations) if (q.kind === 'door') q.open = true
  const start = { x: 0, z: 35, deck: 0 },
    p = s.players[0]
  for (const [name, deck, x, z] of rooms) {
    // The centre of Golden Sun is occupied by the sculpture.
    assert.ok(
      Number.isFinite(pathDistance(s, { deck, x, z: name === 'Golden Sun' ? 10 : z }, start)),
      name,
    )
  }
  for (const q of windows) {
    Object.assign(p, { x: q.x + 0.95 * q.normal!.x, z: q.z + 0.95 * q.normal!.z, deck: q.deck })
    const gap = () => Math.hypot(p.x - start.x, p.z - start.z, p.deck)
    for (let n = 0; n < 930 && gap() > 1.24; n++) {
      const next = coinGoal(s, p, start)
      const a = Math.atan2(next.z - p.z, next.x - p.x)
      for (let f = 0; f < 9; f++) coinSlide(s, p, 0.034 * Math.cos(a), 0.034 * Math.sin(a))
    }
    assert.ok(gap() < 1.25, 'stuck from ' + [q.x, q.z, q.deck] + ' at ' + [p.x, p.z, p.deck])
  }
})

test('the full shared jackpot quest requires all chips, power gates and the next full wave', () => {
  const s = casino(2),
    [p, other] = s.players
  const finale = named(s, 'Jackpot')
  const take = (name: string, offset = 1.45) => {
    const q = named(s, name)
    Object.assign(p, { x: q.x, z: q.z + offset, deck: q.deck, swapLock: false })
    assert.equal(nearStation(s, p), q, 'unreachable ' + name)
    interact(s, p, use)
    return q
  }
  assert.match(coinGuide(s), /Red Carpet/)
  coinUse(s, p, finale)
  assert.equal(finale.uses, undefined)
  assert.ok(take('Silver chip').open)
  assert.match(coinGuide(s), /Substation/)
  assert.ok(s.stations.every((q) => q.lock !== 'PWR' || !q.open))
  assert.ok(take('Substation power').open)
  assert.ok(s.lift!.unlocked && s.stations.every((q) => q.lock !== 'PWR' || q.open))
  assert.match(coinGuide(s), /Black Vault/)
  assert.ok(take('Black chip').open)
  assert.ok(take('Red chip').open)
  assert.equal(chips(s), 3)
  assert.match(coinGuide(s), /Moon Stage/)
  s.phase = 'live'
  s.round = 4
  take('Jackpot', 1.72)
  assert.equal(finale.uses, 5)
  coinUse(s, other, finale)
  s.round = 5
  coinTick(s)
  const rewards = s.stations.filter((q) => q.lock === 'WIN')
  assert.equal(rewards.length, 2)
  assert.ok(rewards.every((q) => !q.open))
  s.round = 6
  coinTick(s)
  assert.ok(finale.open && rewards.every((q) => q.open))
  assert.match(coinGuide(s), /Prize Pavilion/)
  p.points = 5000
  take('Pack-a-Punch', 1.69)
  assert.equal(p.points, 0)
  assert.equal(p.upgraded, 1)
  const pap = named(s, 'Pack-a-Punch')
  assert.equal(stationCost(p, pap), 15000)
  p.points = 15000
  take('Pack-a-Punch', 1.69)
  assert.equal(p.points, 0)
  assert.equal(p.upgraded, 2)
  assert.equal(stationCost(p, pap), 30000)
  p.points = 30000
  take('Pack-a-Punch', 1.69)
  assert.equal(p.points, 0)
  assert.equal(p.upgraded, 3)
  assert.equal(stationCost(p, pap), 0)
})

test('Coin Rush shares wave sizes, zombies accelerate up to a cap, and points/drops are nerfed', () => {
  const coin = casino(1),
    kino = createMatch({ mode: 'zombies', map: 1, humans: 1, seed: 777 })
  assert.ok(waveSize(coin) === waveSize(kino))
  assert.ok(zombieSpeed(5) > zombieSpeed(1))
  assert.ok(zombieSpeed(10) > zombieSpeed(5))
  assert.equal(zombieSpeed(20), zombieSpeed(30))
  const p = coin.players[0]
  p.points = 0
  const z = player(coin, 1, 'c301_00')
  z.team = 1
  z.protection = 0
  z.hp = 50
  damage(coin, z, 10, p)
  assert.equal(p.points, 5)
  damage(coin, z, 50, p)
  assert.equal(p.points, 65)
  // 5 kills should no longer drop a powerup; 16th kill drops one.
  for (let k = 2; k <= 15; k++) {
    const e = player(coin, k, 'c301_00')
    e.team = 1
    e.protection = 0
    e.hp = 10
    damage(coin, e, 20, p)
  }
  assert.equal(coin.pickups.length, 0)
  const sixteenth = player(coin, 16, 'c301_00')
  sixteenth.team = 1
  sixteenth.protection = 0
  sixteenth.hp = 10
  damage(coin, sixteenth, 20, p)
  assert.equal(coin.pickups.length, 1)
})

test('a lift call from another level keeps riders on the landing until boarding, then drops the group off together', () => {
  const s = casino(4)
  const [lead, mate, away, below] = s.players
  coinUse(s, lead, named(s, 'Substation power'))
  const up = s.stations.find((q) => q.kind === 'lift' && q.deck === 0 && q.destination === U)!
  s.lift!.parked = B
  Object.assign(lead, { x: 2.35, z: -34.3 })
  Object.assign(mate, { x: -1.2, z: -34 })
  Object.assign(below, { x: 1, z: -34, deck: B })
  assert.equal(nearStation(s, lead), up)
  interact(s, lead, use)
  assert.deepEqual(
    s.lift!.trip!.riders.map((r) => r.id),
    [0, 1],
  )
  for (let i = 1; i <= 416; i++) {
    s.tick = i
    advanceLift(s)
    if (i < 100) assert.equal(lead.deck, 0)
    assert.equal(lead.deck, mate.deck)
  }
  assert.equal(s.lift!.trip, undefined)
  assert.equal(lead.deck, U)
  assert.equal(lead.z, -34.5)
  assert.equal(away.deck, 0)
  assert.equal(below.deck, B)
  const z = player(s, 4, 'c301_00')
  Object.assign(z, { x: 0, z: 31, deck: 0, team: 1, breach: -1, nextThink: 0 })
  away.hp = below.hp = 0
  s.players.push(z)
  chase(s, z)
  assert.ok(z.breach >= 0 && z.deck === U, 'a stranded attacker must rejoin a reachable lane')
})

test('power and cooldown gate all twelve traps, and the stamina perk works during local and predicted sprints', () => {
  const s = casino()
  const p = s.players[0]
  p.points = 15000
  for (const [name] of traps) assert.ok(coinPrompt(s, named(s, name))?.locked)
  coinUse(s, p, named(s, 'Substation power'))
  for (const [name, , , , seconds] of traps) {
    const q = named(s, name)
    coinUse(s, p, q)
    assert.equal(q.until, seconds * 60)
    coinUse(s, p, q)
    assert.equal(q.cooldownUntil, seconds * 60 + 2700)
    assert.ok(Number.isFinite(spinAngle(q, s.tick)))
  }
  assert.equal(p.points, 3000)
  const rush = named(s, 'Gold Rush')
  assert.deepEqual(goldTrain(rush, 0), { x: 24, z: -26 })
  assert.deepEqual(goldTrain(rush, rush.until!), { x: 33, z: -16 })
  s.tick = 900
  for (const [name] of traps) assert.match(coinPrompt(s, named(s, name))!.label, /cooling/)
  const standard = { ...p }
  p.perks = ['Stamin-Up']
  const copy = { ...p }
  for (let i = 0; i < 48; i++) {
    const input = { ...use, interact: false, dash: true, z: -1 }
    move(s, p, input)
    move(s, copy, input, 1 / 60)
    move(s, standard, input)
  }
  assert.ok(p.z < standard.z && p.stamina > standard.stamina)
  assert.equal(copy.z, p.z)
  assert.equal(copy.stamina, p.stamina)
})

test('a real starting wave can breach the lobby and damage idle survivors', () => {
  const s = casino(2)
  for (let i = 0; i < 60 * 42 && !s.over; i++) step(s)
  assert.ok(s.players.some((p) => p.team))
  assert.ok(s.stations.some((q) => q.kind === 'window' && q.boards === 0))
  assert.ok(s.players.slice(0, 2).some((p) => p.hp < 100))
})

test('Coin Rush hides every spawn off to one side and feeds the sill continuously', () => {
  const s = createMatch({ mode: 'zombies', map: 2 })
  const p = player(s, 1)
  for (const q of windows) {
    const n = q.normal!
    p.deck = q.deck!
    const lane = coinLane(q)
    lane.place(p, q)
    assert.ok(Math.abs(p.aimX * n.x + p.aimZ * n.z) < 0.35)
    assert.ok(Math.abs((p.x - q.x) * n.z - (p.z - q.z) * n.x) > 4.8)
    const hall = [1, 3, 4, 5, 6, 10, 11, 12, 13, 15, 17, 18, 19, 20, 22, 25, 26, 27, 31, 32].includes(
      windows.indexOf(q),
    )
    if (hall) assert.ok(Math.abs((q.x - p.x) * n.x + (q.z - p.z) * n.z - 4.3) < 1e-6)
    assert.equal(coinSight(s, q, { x: q.x - n.x * 6, z: q.z - n.z * 6, deck: q.deck }, 1.42), !hall)
    assert.ok(coinSight(s, q, { x: q.x - n.x * 5, z: q.z - n.z * 5, deck: q.deck }, 1.42))
    for (const back of [0, 0.62, 1.6])
      for (const u of [-1.25, 0, 1.25])
        for (const edge of [-0.48, 0, 0.48]) {
          const eye = { x: q.x + n.z * u + n.x * back, z: q.z - n.x * u + n.z * back, deck: q.deck }
          assert.equal(
            coinSight(
              s,
              eye,
              { x: p.x + n.z * edge - n.x * 0.48, z: p.z - n.x * edge - n.z * 0.48, deck: q.deck },
              1.42,
            ),
            false,
          )
        }
    for (let d = lane.length; d > 0; d -= 0.025) {
      const { x, z } = p
      lane.place(p, q, d)
      if (d > 0.5) assert.ok(!inside(p.x, p.z, p.deck), [q.x, q.z, p.x, p.z].join(','))
      assert.ok(Math.hypot(x - p.x, z - p.z) < 0.026)
      assert.ok(Math.abs(lane.distance(p, q) - d) < 1e-6)
    }
  }
})

test('Shots hit the deep service halls at floor, ceiling and wall distances', () => {
  const s = casino()
  for (const q of windows.filter((q) => q.serviceHall)) {
    const n = q.normal!,
      side = coinSide(q)
    // From the straight, shoot both jambs and the back. From the bend,
    // shoot through the open return, then back at the inside corner.
    for (const [u, d, du, dd, dy, distance] of [
      [0, 2, 0, 1, 0, 3.55],
      [0, 2, 0, 0, 1, 1.36],
      [0, 2, 0, 0, -1, 1.42],
      [0, 2, -1, 0, 0, 1.25],
      [0, 2, 1, 0, 0, 1.25],
      [0, 4.3, 1, 0, 0, 5.5],
      [4.9, 4.3, 0, -1, 0, 1.25],
    ]) {
      const shot = {
        x: q.x + n.z * side * u - n.x * d,
        y: q.deck! + 1.42,
        z: q.z - n.x * side * u - n.z * d,
        kind: 'pulse' as const,
        id: 1,
        owner: 0,
        power: 1,
        life: 1,
        splash: 0,
        hits: [],
        pierce: 0,
        vx: 6 * (n.z * side * du - n.x * dd),
        vy: 6 * dy,
        vz: 6 * (-n.x * side * du - n.z * dd),
      }
      const hit = coinContact(s, shot, 1)
      assert.ok(
        hit !== undefined && Math.abs(hit * 6 - distance) <= 0.101,
        [q.x, q.z, u, d, du, dd, dy, hit].join(','),
      )
    }
  }
})
