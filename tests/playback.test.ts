import assert from 'node:assert/strict'
import test from 'node:test'
import { Playback } from '../packages/networking/playback'
import { applyFrame, encoder } from '../packages/networking/protocol'
import { LocalShotClock } from '../packages/networking/shot-clock'
import { createMatch, step } from '../packages/simulation'
import { equip, player, stats } from '../packages/simulation/roster'

test('co-op playback uses server time through bursts and never interpolates teleports or death', () => {
  const s = createMatch({ mode: 'zombies', humans: 2, map: 1 })
  const track = new Playback()
  let last = 0
  const speeds: number[] = []
  for (let i = 1; i <= 180; i++) {
    const t = (i * 1000) / 120
    if (i % 12 === 0) {
      for (const offset of [4, 2, 0]) {
        s.tick = i / 2 - offset
        s.players[1].x = s.tick * 0.1
        track.receive(structuredClone(s), t)
      }
    }
    const x = track.sample(s, 0, undefined, t)[1].x
    if (i > 36) speeds.push((x - last) * 120)
    last = x
  }
  for (const v of speeds) assert.ok(v > 5.5 && v < 6.5, 'a moving player visibly froze or skipped: ' + v)
  s.players[1].x = -24
  assert.equal(track.sample(s, 0, undefined, 1501)[1].x, -24)
  s.players[1].hp = 0
  assert.equal(track.sample(s, 0, undefined, 1511)[1].hp, 0)
})

test('replayed local movement honors sprint, firing, stairs, collisions, expiry and authoritative positions', () => {
  const cmd = { x: 0, z: -1, aimX: 0, aimZ: -1, dash: true }
  for (const map of [1, 2]) {
    const start = createMatch({ mode: 'zombies', humans: 1, map })
    const local = start.players[0]
    if (map === 1) Object.assign(local, { x: 6.1, z: 21.2 })
    if (map === 2) Object.assign(local, { x: 30, z: 20.75, deck: -1 / 6 })
    const expected = structuredClone(start)
    const playback = new Playback()
    const stable = structuredClone(start)
    playback.command(1, 100, cmd)
    playback.receive(start, 100, [1, 1])
    const fire = { ...cmd, fire: true }
    for (let i = 0; i < 12; i++) {
      if (i === 5) playback.command(2, 100 + (i * 1000) / 60, fire)
      const input = i < 5 ? cmd : fire
      step(expected, [input])
      const pred = playback.sample(start, 0, input, 100 + ((i + 1) * 1000) / 60)[0]
      const a = expected.players[0]
      assert.ok(
        Math.hypot(a.x - pred.x, a.z - pred.z, a.deck - pred.deck) < 0.002,
        JSON.stringify({ map, i, z: a.z, p: pred.z, h: a.deck, d: pred.deck }),
      )
      assert.equal(pred.sprinting, a.sprinting)
    }
    assert.deepEqual(start, stable)
    for (let t = 500; t <= 1500; t += 50) playback.sample(start, 0, fire, t)
    assert.ok(Math.abs(playback.sample(start, 0, fire, 1600)[0].z - local.z) < 0.002)
    const update = structuredClone(start)
    update.tick = 100
    update.players[0].z = -30
    playback.receive(update, 1700)
    assert.equal(playback.sample(update, 0, undefined, 1700)[0].z, -30)
  }
})

test('casino station deltas update changed devices without modifying the previous snapshot', () => {
  const s = createMatch({ mode: 'zombies', map: 2, humans: 3 })
  const send = encoder()
  const snapshot = (full = false) => JSON.parse(JSON.stringify(send(s, [], full)))
  const initial = applyFrame(structuredClone(s), snapshot(true))
  const idle = snapshot()
  assert.ok(JSON.stringify(idle).length < 750)
  assert.equal(idle.state.stations, undefined)
  assert.equal(idle.stations, undefined)
  s.stations[0].open = true
  const q = s.stations.find((a) => a.device === 'trap')!
  q.until = 222
  q.cooldownUntil = 3000
  const changed = snapshot()
  assert.equal(changed.stations.length, 2)
  const next = applyFrame(initial, changed)
  assert.ok(next.stations[0].open)
  assert.equal(initial.stations[0].open, false)
  assert.equal(next.stations.find((a) => a.device === 'trap')?.cooldownUntil, 3000)
  s.players.push(player(s, 3, 'c301_00'))
  const spawned = applyFrame(next, snapshot())
  s.players[3] = player(s, 3, 'c302_00')
  assert.equal(applyFrame(spawned, snapshot()).players[3].character, 'c302_00')
  assert.equal(spawned.players[3].character, 'c301_00')
})

test('the local casualty uses authoritative movement until revived', () => {
  const s = createMatch({ mode: 'zombies', humans: 2, map: 1 })
  const track = new Playback()
  const command = { x: 0, z: -1, aimX: 0, aimZ: -1 }
  track.receive(s, 100)
  track.command(1, 100, command)
  assert.ok(track.sample(s, 0, command, 155)[0].z < s.players[0].z)

  const down = structuredClone(s)
  down.tick = 4
  Object.assign(down.players[0], { hp: 1, downed: 30 })
  track.receive(down, 166)
  track.command(2, 166, command)
  assert.equal(track.sample(down, 0, command, 200)[0].z, down.players[0].z)

  const revived = structuredClone(down)
  revived.tick += 4
  Object.assign(revived.players[0], { hp: 100, downed: 0 })
  track.receive(revived, 233)
  track.command(3, 233, command)
  assert.ok(track.sample(revived, 0, command, 280)[0].z < revived.players[0].z)
})

test('online local shot clock fires on weapon delay, stops on empty/reload/swap and re-syncs to server', () => {
  const s = createMatch({ mode: 'zombies', humans: 2, map: 1 })
  const p = s.players[0]
  equip(p, 'AR')
  p.ammo = 3
  const clock = new LocalShotClock()
  clock.sync(p)
  const fire = { x: 0, z: 0, aimX: 0, aimZ: -1, fire: true }
  const delay = stats.AR.delay

  // Immediate first shot on fire press.
  const first = clock.step(1 / 60, fire, p, s.chains)
  assert.equal(first?.weapon, 'AR')
  // Too early -> no second shot.
  assert.equal(clock.step(delay * 0.5, fire, p, s.chains), undefined)
  // Advance past weapon delay in realistic frame chunks -> fires second and third, then stops at 0 ammo.
  assert.equal(clock.step(delay * 0.6, fire, p, s.chains)?.weapon, 'AR')
  assert.equal(clock.step(delay * 0.5, fire, p, s.chains), undefined)
  assert.equal(clock.step(delay * 0.6, fire, p, s.chains)?.weapon, 'AR')
  assert.equal(clock.step(delay * 0.6, fire, p, s.chains), undefined)
  assert.equal(clock.step(delay * 0.6, fire, p, s.chains), undefined)

  // Server re-sync with reload active stops immediately.
  p.ammo = 10
  p.reload = 1.2
  clock.sync(p)
  assert.equal(clock.step(delay * 0.6, fire, p, s.chains), undefined)

  // Weapon swap input suppresses firing; server weapon swap re-syncs cleanly.
  p.reload = 0
  clock.sync(p)
  assert.equal(clock.step(delay * 0.6, { ...fire, swap: true }, p, s.chains), undefined)
  equip(p, 'SMG')
  clock.sync(p)
  assert.equal(clock.step(1 / 60, fire, p, s.chains)?.weapon, 'SMG')

  // Server ammo drop to 0 stops local shots immediately.
  p.ammo = 0
  clock.sync(p)
  assert.equal(clock.step(stats.SMG.delay, fire, p, s.chains), undefined)
})
