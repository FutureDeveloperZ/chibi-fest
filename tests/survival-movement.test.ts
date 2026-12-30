import assert from 'node:assert/strict'
import test from 'node:test'
import { createSurvival, heroRadius, spawnPoint, stepSurvival } from '../packages/simulation/survival.ts'
import { isBoss } from '../packages/simulation/survival-data.ts'
import { clearance, clearLine, slide, survivalMap } from '../packages/simulation/survival-map.ts'

const still = { x: 0, z: 0 }
function match(endless = false) {
  const s = createSurvival({ seed: 11, endless })
  s.spawnAt = Infinity
  return s
}
function scheduled(s: ReturnType<typeof match>, seconds: number) {
  s.tick = seconds * 60 - 1
  stepSurvival(s, still)
  return s.events.find((e) => e.type === 'boss')?.kind
}
test('standard bosses arrive at five and eight minutes', () => {
  const s = match()
  assert.equal(scheduled(s, 300), 'blacksmith')
  assert.equal(scheduled(s, 480), 'boss')
})
test('Endless alternates successful summons and skips occupied intervals', () => {
  const s = match(true)
  assert.equal(scheduled(s, 240), 'blacksmith')
  assert.equal(scheduled(s, 480), undefined)
  s.enemies = []
  assert.equal(scheduled(s, 720), 'boss')
  s.enemies = []
  assert.equal(scheduled(s, 960), 'blacksmith')
})
test('ordinary boss chase settles at contact', () => {
  const s = match()
  scheduled(s, 480)
  const e = s.enemies.find((e) => isBoss(e.kind))!
  s.enemies = [e]
  Object.assign(e, { x: s.hero.x + 2.5, z: s.hero.z, thinkAt: Infinity })
  for (let i = 0; i < 110; i++) {
    stepSurvival(s, still)
    assert.ok(e.x - s.hero.x >= heroRadius + 1.3 - 0.01)
  }
  assert.ok(e.x - s.hero.x < heroRadius + 1.39)
})
test('flyers spawn clear and route around an obstructed street', () => {
  const s = match()
  let start: ReturnType<typeof spawnPoint>
  for (let i = 0; i < 100; i++) {
    const p = spawnPoint(s, 0.5, true)
    assert.ok(p && clearance(p.x, p.z) >= 0.5)
    if (!start && !clearLine(p, s.hero, 0.5)) start = p
  }
  assert.ok(start)
  scheduled(s, 480)
  const e = s.enemies.find((e) => isBoss(e.kind))!
  Object.assign(e, start, { kind: 'flyer', hp: 1e7, thinkAt: Infinity })
  s.enemies = [e]
  for (let i = 0; i < 1000; i++) {
    stepSurvival(s, still)
    assert.ok(clearance(e.x, e.z) >= 0.5)
    if (Math.hypot(e.x - s.hero.x, e.z - s.hero.z) < 1.3) return
  }
  assert.fail('flyer failed to reach survivor')
})
test('slide retains a valid footprint under repeated corner pressure', () => {
  for (let i = 0; i < 64; i++) {
    const p = { ...survivalMap.spawn }
    for (let n = 0; n < 100; n++) {
      slide(p, Math.sin(i) * 0.31, Math.cos(i) * 0.31, 1.3)
      assert.ok(clearance(p.x, p.z) >= 1.3)
    }
  }
})

test('failed boss placement retries off camera once a route exists', () => {
  const s = match()
  const hero = { x: s.hero.x, z: s.hero.z }
  Object.assign(s.hero, { x: 1000, z: 1000 })
  assert.equal(scheduled(s, 300), undefined)
  assert.equal(s.enemies.length, 0)
  Object.assign(s.hero, hero)
  stepSurvival(s, still)
  const boss = s.enemies.find((e) => isBoss(e.kind))
  assert.ok(boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) > 24)
  assert.equal(s.events.find((e) => e.type === 'boss')?.kind, 'blacksmith')
})
test('recycling cancels a committed charge and resets facing', () => {
  const s = match()
  scheduled(s, 300)
  const e = s.enemies.find((e) => isBoss(e.kind))!
  Object.assign(e, {
    x: s.hero.x + 50,
    yaw: 10,
    moves: 2,
    attackUntil: s.tick + 20,
    move: { type: 'dash', x: 0, z: 0, at: s.tick + 1, until: s.tick + 25 },
  })
  stepSurvival(s, still)
  assert.equal(e.move, undefined)
  assert.equal(e.moves, 0)
  assert.equal(e.attackUntil, 0)
  assert.equal(e.yaw, Math.atan2(s.hero.x - e.x, s.hero.z - e.z))
})
