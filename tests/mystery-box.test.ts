import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyFrame, encoder } from '../packages/networking/protocol.ts'
import { createMatch, step } from '../packages/simulation/index.ts'
import {
  boxFace,
  boxFaces,
  boxLid,
  boxPhase,
  boxPrompt,
  boxRise,
  boxStep,
  mysteryBox,
} from '../packages/simulation/mystery-box.ts'
import { equip, maxUpgradeTier } from '../packages/simulation/roster.ts'
import type { Match, Player, Station } from '../packages/simulation/types.ts'
import { interact, stationCost } from '../packages/simulation/zombies.ts'

const idle = { x: 0, z: 0, aimX: 0, aimZ: -1 }

function setup(map = 1, humans = 1, seed = 777) {
  const s = createMatch({ mode: 'zombies', map, humans, seed })
  const q = s.stations.find((a) => a.device === 'box' && !a.open)!
  for (const p of s.players) Object.assign(p, { x: q.x, z: q.z, deck: q.deck ?? 0, points: 5000 })
  const use = (p: Player = s.players[0]) => {
    p.swapLock = false
    interact(s, p, { ...idle, interact: true })
  }
  /** Run the real loop without letting the horde end the match. */
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      s.nextSpawn = 1e9
      step(
        s,
        s.players.map(() => idle),
      )
    }
  }
  return { s, q, p: s.players[0], use, wait }
}
const guns = (p: Player) => [p.weapon, p.holster?.weapon, p.third?.weapon].filter(Boolean)

for (const map of [1, 2])
  test('map ' + map + ' box charges first, rolls, then hands the gun over on a second press', () => {
    const { s, q, p, use, wait } = setup(map)
    const before = guns(p)
    use()
    assert.equal(p.points, 4050)
    assert.deepEqual(guns(p), before, 'Paying gives nothing yet')
    const result = q.roll!.weapon
    assert.ok(!before.includes(result))
    assert.equal(boxPhase(q, s.tick), 'rolling')
    assert.equal(boxPrompt(q, p, s.tick).locked, true)
    use()
    wait(mysteryBox.roll - 1)
    use()
    assert.deepEqual(guns(p), before, 'The gun cannot be grabbed mid-roll')
    assert.equal(p.points, 4050)
    wait(1)
    assert.equal(boxPhase(q, s.tick), 'ready')
    assert.equal(stationCost(p, q), 0)
    p.points = 0
    use()
    assert.equal(p.weapon, result)
    assert.equal(p.points, 0, 'The result is already paid for')
    assert.equal(q.roll, undefined)
    use()
    assert.equal(q.roll, undefined, 'No new roll while the lid closes or without points')
    wait(mysteryBox.close + 1)
    assert.equal(boxPhase(q, s.tick), 'idle')
    assert.equal(boxLid(q, s.tick), 0)
  })

test('the roll slows down, never repeats a gun back to back and lands on the result', () => {
  const { s, q, use } = setup()
  use()
  let last = boxFace(q, s.tick)
  const changes: number[] = []
  for (let i = 1; i <= mysteryBox.roll; i++) {
    const face = boxFace(q, s.tick + i)
    if (face !== last) changes.push(i)
    last = face
    assert.ok(boxStep(i) - boxStep(i - 1) <= 1, 'Every gun gets at least one tick')
  }
  assert.equal(last, q.roll!.weapon)
  assert.equal(changes.length, boxFaces)
  const gaps = changes.slice(1).map((v, i) => v - changes[i])
  assert.ok(gaps[0] <= 5)
  assert.ok(gaps[gaps.length - 1] >= 20)
  assert.ok(gaps[gaps.length - 1] > gaps[0] * 4)
  assert.equal(boxRise(q, s.tick), 0)
  assert.equal(boxRise(q, s.tick + mysteryBox.roll), 1)
  assert.ok(boxRise(q, s.tick + mysteryBox.roll + mysteryBox.take) < 0.2)
})

test('only the buyer can take the gun, and an unclaimed one is withdrawn', () => {
  const { s, q, use, wait } = setup(1, 2)
  const [buyer, friend] = s.players
  use(buyer)
  wait(mysteryBox.roll)
  const before = guns(friend)
  assert.equal(boxPrompt(q, friend, s.tick).locked, true)
  use(friend)
  assert.deepEqual(guns(friend), before)
  assert.equal(friend.points, 5000)
  assert.ok(q.roll)
  wait(mysteryBox.take - 1)
  assert.ok(q.roll)
  wait(1)
  assert.equal(q.roll, undefined)
  assert.equal(boxPhase(q, s.tick), 'closing')
  wait(mysteryBox.close)
  use(friend)
  assert.equal((q.roll as Station['roll'])?.owner, friend.id)
})

test('a gun bought elsewhere during the roll is refilled, not duplicated', () => {
  const { q, p, use, wait } = setup()
  use()
  equip(p, q.roll!.weapon, maxUpgradeTier)
  p.reserve = 0
  wait(mysteryBox.roll)
  use()
  assert.equal(p.upgraded, maxUpgradeTier)
  assert.ok(p.reserve >= p.maxAmmo * 5)
  assert.equal(guns(p).filter((w) => w === p.weapon).length, 1)
  assert.equal(q.roll, undefined)
})

test('the sword is a rare result that only the box offers', () => {
  let sword = 0
  const total = 1200
  for (let seed = 1; seed <= total; seed++) {
    const { q, use } = setup(1, 1, seed * 7919)
    use()
    if (q.roll!.weapon === 'BLADE') sword++
  }
  assert.ok(sword / total > 0.06 && sword / total < 0.15, String(sword / total))
  for (const map of [1, 2])
    assert.ok(!createMatch({ mode: 'zombies', map }).stations.some((q) => q.kind === 'BLADE'))
})

test('teammates online see the same roll, result and empty box', () => {
  const { s, q, use, wait } = setup(1, 2)
  const at = s.stations.indexOf(q)
  const send = encoder()
  let peer: Match = structuredClone(s)
  send(s, [], true)
  const sync = () => {
    peer = applyFrame(peer, JSON.parse(JSON.stringify(send(s, [], false))))
    return peer.stations[at]
  }
  use()
  assert.deepEqual(sync().roll, q.roll)
  wait(100)
  assert.equal(boxFace(sync(), peer.tick), boxFace(q, s.tick))
  wait(mysteryBox.roll)
  use()
  assert.equal(sync().roll, undefined)
  assert.equal(boxPhase(peer.stations[at], peer.tick), 'closing')
})
