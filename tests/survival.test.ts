import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, readFileSync, statSync } from 'node:fs'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { serve } from '../apps/server/service'
import { shotClips } from '../packages/audio/survival'
import { connect, type Room } from '../packages/networking/index'
import { hydrateSurvival, serializeSurvival } from '../packages/networking/survival-protocol'
import { award, defaults, type Profile, sanitizeProfile } from '../packages/progression'
import { createMatch } from '../packages/simulation'
import {
  bossMoves,
  chooseUpgrade,
  createSurvival,
  type Enemy,
  heroRadius,
  magnetRadius,
  moveSpeed,
  primaryStats,
  type Survival,
  type SurvivalEvent,
  spawnPoint,
  stepSurvival,
  upgradePool,
} from '../packages/simulation/survival'
import {
  type EnemyKind,
  enemies,
  enemyKinds,
  type Fire,
  fireOf,
  fireStyles,
  maxLevel,
  passiveIds,
  survivalRules,
  weaponIds,
  xpFor,
} from '../packages/simulation/survival-data'
import {
  clearance,
  clearLine,
  createFlow,
  flowHeading,
  reachable,
  slide,
  survivalMap,
  updateFlow,
} from '../packages/simulation/survival-map'
import type { Mode } from '../packages/simulation/types'

const still = { x: 0, z: 0 }
/** The widest street near the spawn, so range and arc checks never touch a wall. */
const open = { x: -63, z: 36 }
function quiet(character = 'c010_00', seed = 5) {
  const s = createSurvival({ character, seed })
  s.spawnAt = Infinity
  Object.assign(s.hero, open)
  updateFlow(s.flow, s.hero)
  return s
}
function rapture(s: Survival, kind: EnemyKind, x: number, z: number, hp = enemies[kind].hp) {
  const e: Enemy = {
    id: s.nextId++,
    kind,
    x: s.hero.x + x,
    z: s.hero.z + z,
    hp,
    maxHp: hp,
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
    thinkAt: Infinity,
    moves: 0,
  }
  s.enemies.push(e)
  return e
}
function run(s: Survival, ticks: number, input = still) {
  const events: SurvivalEvent[] = []
  for (let i = 0; i < ticks; i++) {
    stepSurvival(s, input)
    events.push(...s.events)
  }
  return events
}

test('a run replays exactly from its seed and inputs', () => {
  const play = () => {
    const s = createSurvival({ character: 'c222_00', seed: 77 })
    for (let i = 0; i < 60 * 45; i++) {
      if (s.phase === 'levelup') chooseUpgrade(s, i % 3)
      stepSurvival(s, { x: Math.cos(i / 90), z: Math.sin(i / 90) })
    }
    const { flow: _, events: __, ...state } = s
    return JSON.stringify(state)
  }
  const first = play()
  assert.equal(first, play())
  assert.match(first, /"kills":[1-9]/)
})

test('movement eases to full speed, caps diagonals and ignores broken input', () => {
  const s = quiet()
  run(s, 60, { x: 1, z: 0 })
  assert.ok(Math.abs(Math.hypot(s.hero.vx, s.hero.vz) - moveSpeed(s)) < 0.01)
  run(s, 60, { x: 5, z: 5 })
  assert.ok(Math.hypot(s.hero.vx, s.hero.vz) <= moveSpeed(s) + 1e-6)
  run(s, 60, { x: NaN, z: Infinity })
  assert.ok(Math.hypot(s.hero.vx, s.hero.vz) < 0.01)
  assert.ok(Number.isFinite(s.hero.x) && Number.isFinite(s.hero.z))
})

test('the survivor slides along buildings and never enters one', () => {
  let touched = 0
  for (let i = 0; i < 24; i++) {
    const s = quiet()
    Object.assign(s.hero, survivalMap.spawn)
    const angle = (i * Math.PI) / 12
    let before = { ...s.hero }
    for (let t = 0; t < 60 * 12; t++) {
      stepSurvival(s, { x: Math.sin(angle), z: Math.cos(angle) })
      const room = clearance(s.hero.x, s.hero.z)
      assert.ok(room >= heroRadius - 0.08, `clearance ${room} at ${s.hero.x},${s.hero.z}`)
      assert.ok(Math.hypot(s.hero.x - before.x, s.hero.z - before.z) < 0.2, 'no teleporting')
      if (room < heroRadius + 0.05) touched++
      before = { ...s.hero }
    }
  }
  assert.ok(touched > 200, 'the walks must press against walls')
})

test('every walkable street belongs to one connected city', () => {
  const flow = createFlow()
  updateFlow(flow, survivalMap.spawn)
  assert.ok(clearance(survivalMap.spawn.x, survivalMap.spawn.z) > 2)
  // Hop outward from the spawn with body-sized slides until the city stops growing.
  const step = 1.5
  const key = (x: number, z: number) => Math.round(x / step) + ',' + Math.round(z / step)
  const queue = [{ x: survivalMap.spawn.x, z: survivalMap.spawn.z }]
  const seen = new Set([key(queue[0].x, queue[0].z)])
  for (const p of queue)
    for (const [dx, dz] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      const next = { x: p.x + dx, z: p.z + dz }
      const id = key(next.x, next.z)
      if (seen.has(id) || clearance(next.x, next.z) < heroRadius || !clearLine(p, next, 0.2)) continue
      seen.add(id)
      queue.push(next)
    }
  // Compare against every open lattice point in the mask, reached or not.
  let total = 0
  const { x: sx, z: sz } = survivalMap.spawn
  for (let i = Math.ceil((survivalMap.left - sx) / step); sx + i * step < survivalMap.right; i++)
    for (let k = Math.ceil((survivalMap.top - sz) / step); sz + k * step < survivalMap.bottom; k++)
      if (clearance(sx + i * step, sz + k * step) >= heroRadius) total++
  assert.ok(queue.length / total > 0.99, `reached ${queue.length} of ${total} street points`)
  assert.ok(queue.length * step * step > 38000)
})

test('hordes route around buildings to reach the survivor', () => {
  const s = quiet()
  Object.assign(s.hero, survivalMap.spawn)
  updateFlow(s.flow, s.hero)
  let checked = 0
  for (let i = 0; i < 12; i++) {
    const p = spawnPoint(s, 0.5)
    assert.ok(p, 'spawn points exist around the start')
    assert.ok(reachable(s.flow, p) && clearance(p.x, p.z) > 0.5)
    const walker = { ...p }
    for (let t = 0; t < 60 * 40 && Math.hypot(walker.x - s.hero.x, walker.z - s.hero.z) > 2; t++) {
      const heading = flowHeading(s.flow, walker)
      if (!heading) break
      slide(walker, heading.x * 0.05, heading.z * 0.05, 0.5)
    }
    assert.ok(
      Math.hypot(walker.x - s.hero.x, walker.z - s.hero.z) < 3,
      'stuck at ' + JSON.stringify(walker),
    )
    checked++
  }
  assert.equal(checked, 12)
})

test('a ranged survivor aims at the nearest rapture and fires alone', () => {
  const s = quiet()
  const far = rapture(s, 'crawler', 0, -11, 999),
    near = rapture(s, 'crawler', 7, 0, 999)
  const events = run(s, 90)
  assert.ok(events.some((e) => e.type === 'fire'))
  assert.ok(s.hero.aimX > 0.9)
  assert.ok(near.hp < 999)
  assert.equal(far.hp, 999)
})

test('nobody fires while the street is empty or the target is behind a wall', () => {
  const s = quiet()
  assert.ok(!run(s, 120).some((e) => e.type === 'fire'))
  // Find a building face near the start and hide a rapture behind it.
  Object.assign(s.hero, survivalMap.spawn)
  let hidden: Enemy | undefined
  for (let a = 0; a < 64 && !hidden; a++) {
    const p = { x: s.hero.x + Math.sin(a / 10) * 12, z: s.hero.z + Math.cos(a / 10) * 12 }
    if (clearance(p.x, p.z) > 0.6 && !clearLine(s.hero, p, 0.05))
      hidden = rapture(s, 'crawler', p.x - s.hero.x, p.z - s.hero.z, 999)
  }
  assert.ok(hidden)
  stepSurvival(s, still)
  s.weapons[0].readyAt = 0
  assert.ok(!run(s, 5).some((e) => e.type === 'fire'))
})

test('a blade hits the arc in front, spares the back and throws a wave every third swing', () => {
  const s = quiet('c222_00')
  assert.equal(s.hero.fire, 'blade')
  s.weapons[0].readyAt = 1
  const front = rapture(s, 'crawler', 0, 2.4, 9999),
    side = rapture(s, 'crawler', 1.6, 2, 9999),
    back = rapture(s, 'crawler', 0, -3.6, 9999)
  const events = run(s, 2)
  assert.equal(events.filter((e) => e.type === 'slash').length, 1)
  assert.ok(front.hp < 9999 && side.hp < 9999)
  assert.equal(back.hp, 9999)
  assert.equal(s.shots.length, 0)
  const waves = new Set<number>()
  let swings = 1
  for (let i = 0; i < 100; i++) {
    stepSurvival(s, still)
    swings += s.events.filter((e) => e.type === 'slash').length
    for (const shot of s.shots) if (shot.kind === 'wave') waves.add(shot.id)
  }
  assert.ok(swings >= 3 && swings < 6)
  assert.equal(waves.size, 1)
})

test('every weapon class can kill and every character resolves to one', () => {
  const samples: Record<Fire, string> = {
    AR: 'c010_00',
    SMG: 'c040_00',
    MG: 'c260_00',
    SG: 'c011_00',
    SR: 'c191_00',
    RL: 'c100_00',
    blade: 'c225_00',
  }
  for (const [fire, character] of Object.entries(samples)) {
    assert.equal(fireOf(character), fire)
    const s = quiet(character)
    rapture(s, 'strider', 3, 0)
    const events = run(s, 180)
    assert.ok(
      events.some((e) => e.type === 'death'),
      fire + ' never killed',
    )
    assert.equal(s.kills, 1)
    for (const clip of shotClips(character, fire as Fire))
      assert.ok(existsSync(`public/survival/${clip}.ogg`), clip)
  }
  assert.equal(fireOf('c999_00'), 'AR')
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(fireStyles).sort())
})

test('each secondary weapon damages a crowd without the primary', () => {
  for (const id of weaponIds.slice(1)) {
    const s = quiet()
    s.weapons = [{ id, level: 1, readyAt: 0 }]
    for (let i = 0; i < 8; i++)
      rapture(s, 'crawler', Math.sin((i * Math.PI) / 4) * 2.6, Math.cos((i * Math.PI) / 4) * 2.6)
    s.hero.hp = s.hero.maxHp = 1e6
    run(s, 420)
    assert.ok(s.damage > 0, id + ' dealt no damage')
  }
})

test('cores chase the survivor, level up the run and hold the clock for three cards', () => {
  const s = quiet()
  const kill = rapture(s, 'strider', 4, 0, 1)
  run(s, 60)
  assert.equal(kill.hp <= 0, true)
  assert.equal(s.gems.length, 1)
  s.gems[0].value = xpFor(1)
  const { x } = s.gems[0]
  run(s, 30)
  assert.equal(s.gems[0]?.x, x, 'cores outside the magnet stay put')
  s.gems[0].x = s.hero.x + magnetRadius(s) - 0.1
  s.gems[0].z = s.hero.z
  const events = run(s, 40)
  assert.ok(events.some((e) => e.type === 'gem') && events.some((e) => e.type === 'levelup'))
  assert.equal(s.phase, 'levelup')
  assert.equal(s.level, 2)
  assert.equal(new Set(s.choices).size, 3)
  const { tick } = s
  run(s, 60, { x: 1, z: 0 })
  assert.equal(s.tick, tick, 'the clock holds')
  assert.equal(chooseUpgrade(s, 7), false)
  assert.equal(chooseUpgrade(s, -1), false)
  assert.equal(chooseUpgrade(s, 0), true)
  assert.equal(s.phase, 'live')
  assert.equal(chooseUpgrade(s, 0), false, 'a card is spent once')
  assert.equal(s.weapons.length + s.passives.length + (s.weapons[0].level - 1), 2)
})

test('upgrades respect slot and level caps and fall back to healing', () => {
  const s = quiet()
  s.weapons = weaponIds.slice(0, 4).map((id) => ({ id, level: maxLevel[id], readyAt: 0 }))
  s.passives = passiveIds.slice(0, 4).map((id) => ({ id, level: maxLevel[id] }))
  assert.deepEqual(upgradePool(s), [])
  s.hero.hp = 20
  s.xp = s.xpNext
  run(s, 1)
  assert.deepEqual(s.choices, ['heal'])
  chooseUpgrade(s, 0)
  assert.equal(s.hero.hp, 60)
  s.weapons.pop()
  assert.deepEqual(upgradePool(s).sort(), weaponIds.slice(3).sort())
})

test('primary ranks never lose power', () => {
  for (const fire of Object.keys(fireStyles) as Fire[])
    for (let level = 2; level <= maxLevel.primary; level++) {
      const was = primaryStats(fire, level - 1),
        now = primaryStats(fire, level)
      assert.ok((now.damage * now.pellets) / now.interval > (was.damage * was.pellets) / was.interval)
    }
})

test('contact hurts with a grace period and zero health ends the run once', () => {
  const s = quiet()
  s.weapons = []
  for (let i = 0; i < 6; i++) rapture(s, 'strider', Math.sin(i) * 0.7, Math.cos(i) * 0.7, 9999)
  run(s, 3)
  assert.equal(s.hero.hp, 100 - enemies.strider.damage)
  const events = run(s, 60 * 30)
  assert.equal(s.phase, 'lost')
  assert.equal(s.hero.hp, 0)
  assert.equal(events.filter((e) => e.type === 'over').length, 1)
  const { tick } = s
  run(s, 10)
  assert.equal(s.tick, tick)
})

test('waves grow, stay under the cap and arrive outside the view', () => {
  const s = createSurvival({ seed: 3 })
  s.xpNext = Infinity
  let peak = 0,
    early = 0,
    hordes = 0
  const seen = new Set<number>()
  for (let i = 0; i < 60 * 60 * 7; i++) {
    s.hero.hp = s.hero.maxHp
    stepSurvival(s, { x: Math.cos(i / 100), z: Math.sin(i / 100) })
    hordes += s.events.filter((e) => e.type === 'horde').length
    for (const e of s.enemies)
      if (!seen.has(e.id)) {
        seen.add(e.id)
        // One tick of travel is the only slack.
        assert.ok(Math.hypot(e.x - s.hero.x, e.z - s.hero.z) > survivalRules.spawnNear - 0.5)
      }
    peak = Math.max(peak, s.enemies.length)
    if (i === 60 * 60) early = peak
  }
  assert.ok(peak > early * 1.8, `${early} then ${peak}`)
  // Scripted fights may join a full street.
  assert.ok(peak <= survivalRules.maxEnemies + survivalRules.elitesAt.length)
  assert.equal(hordes, 9)
  assert.ok(new Set(s.enemies.map((e) => e.kind)).size >= 4)
})

test('elites and the Blacksmith arrive on schedule and drop a shower of cores', () => {
  const s = quiet()
  s.xpNext = Infinity
  for (const seconds of [survivalRules.elitesAt[0], survivalRules.bossAt]) {
    s.tick = seconds * 60 - 1
    s.enemies = []
    s.spawnAt = Infinity
    const events = run(s, 1)
    const kind = seconds === survivalRules.bossAt ? 'boss' : 'elite'
    assert.ok(events.some((e) => e.type === kind))
    const e = s.enemies.find((e) => e.kind === kind)!
    e.x = s.hero.x + 5
    e.z = s.hero.z
    e.hp = 1
    s.gems = []
    s.weapons[0].readyAt = 0
    run(s, 40)
    assert.ok(e.hp <= 0)
    const worth = s.gems.reduce((sum, gem) => sum + gem.value, 0)
    assert.ok(worth > 0 && worth <= enemies[kind].xp && s.gems.length + 2 >= 8)
  }
})

test('the Blacksmith telegraphs a slam that can be walked out of', () => {
  const fight = (dodge: boolean) => {
    const s = quiet()
    s.weapons = []
    const boss = rapture(s, 'boss', 7, 0)
    boss.moves = 1
    boss.thinkAt = 0
    const events = run(s, 1)
    assert.ok(events.some((e) => e.type === 'windup' && e.size === bossMoves.slamRadius))
    run(s, bossMoves.windup, dodge ? { x: -1, z: 0 } : still)
    return s
  }
  assert.ok(fight(false).hero.hp <= 100 - 30)
  assert.equal(fight(true).hero.hp, 100)
})

test('surviving wins only once the Blacksmith has fallen', () => {
  const s = quiet()
  s.weapons = []
  s.tick = survivalRules.seconds * 60 - 2
  const boss = rapture(s, 'boss', 12, 0)
  boss.vx = 0
  run(s, 30)
  assert.equal(s.phase, 'live')
  boss.hp = 0
  const events = run(s, 2)
  assert.equal(s.phase, 'won')
  assert.equal(events.filter((e) => e.type === 'over').length, 1)
})

test('survival co-op supports 2-4 survivors, non-blocking upgrades, and proximity revives', () => {
  const s = createSurvival({ characters: ['c222_00', 'c010_00'], seed: 11 })
  s.spawnAt = Infinity
  assert.equal(s.heroes.length, 2)
  assert.equal(s.heroes[0].fire, 'blade')
  assert.equal(s.heroes[1].fire, 'AR')
  assert.ok(Math.hypot(s.heroes[0].x - s.heroes[1].x, s.heroes[0].z - s.heroes[1].z) > 1.0)

  // Independent movement per slot
  const x0 = s.heroes[0].x
  const x1 = s.heroes[1].x
  for (let i = 0; i < 20; i++) {
    stepSurvival(s, [
      { x: 1, z: 0 },
      { x: -1, z: 0 },
    ])
  }
  assert.ok(s.heroes[0].x > x0 + 0.5)
  assert.ok(s.heroes[1].x < x1 - 0.5)

  // Shared squad XP offers non-blocking per-player upgrades without pausing the clock
  s.xp = s.xpNext
  const tickBefore = s.tick
  stepSurvival(s, [still, still])
  assert.equal(s.phase, 'live', 'co-op level-up does not freeze teammates')
  assert.equal(s.tick, tickBefore + 1)
  assert.equal(s.heroes[0].choices.length, 3)
  assert.equal(s.heroes[1].choices.length, 3)
  assert.equal(chooseUpgrade(s, 0, 1), true)
  assert.equal(s.heroes[1].choices.length, 0)
  assert.equal(s.heroes[0].choices.length, 3, 'slot 0 keeps its own cards until picked')

  // Downing one survivor keeps the run alive until revived or all downed
  s.heroes[0].weapons.length = 0
  s.heroes[1].weapons.length = 0
  s.heroes[0].hp = 5
  s.heroes[1].x = s.heroes[0].x + 6
  s.heroes[1].z = s.heroes[0].z
  rapture(s, 'strider', 0.2, 0, 9999)
  let sawDown = false
  for (let i = 0; i < 15 && !sawDown; i++) {
    stepSurvival(s, [still, still])
    if (s.events.some((e) => e.type === 'down' && e.slot === 0)) sawDown = true
  }
  assert.ok(sawDown, 'slot 0 enters downed state')
  assert.equal(s.heroes[0].downed, true)
  assert.equal(s.phase, 'live', 'run continues while slot 1 is alive')

  // Moving slot 1 next to downed slot 0 revives them after 2.5s
  s.enemies = []
  s.heroes[1].x = s.heroes[0].x + 1.0
  s.heroes[1].z = s.heroes[0].z
  let sawRevive = false
  for (let i = 0; i < 180 && !sawRevive; i++) {
    stepSurvival(s, [still, still])
    if (s.events.some((e) => e.type === 'revive' && e.slot === 0)) sawRevive = true
  }
  assert.ok(sawRevive, 'teammate proximity revives downed survivor')
  assert.equal(s.heroes[0].downed, false)
  assert.equal(s.heroes[0].hp, Math.round(s.heroes[0].maxHp * 0.5))

  // Downing every survivor ends the co-op run
  s.heroes[0].downed = true
  s.heroes[0].hp = 0
  s.heroes[1].hp = 5
  s.heroes[1].hurtAt = -999
  s.enemies = []
  const e = rapture(s, 'strider', 0, 0, 9999)
  e.x = s.heroes[1].x + 0.2
  e.z = s.heroes[1].z
  for (let i = 0; i < 15 && s.phase === 'live'; i++) stepSurvival(s, [still, still])
  assert.equal(s.phase, 'lost')
})

test('survival rooms run server-authoritative co-op with live frames and upgrade picks', async (t) => {
  const service = serve({ port: 0, players: 4, countdown: 10, grace: 1200 })
  await once(service.wss, 'listening')
  t.after(() => service.close())
  const address = service.wss.address()
  if (!address || typeof address === 'string') throw Error('No port')
  const url = 'ws://127.0.0.1:' + address.port

  async function waitFor(check: () => unknown, reason: string) {
    const limit = Date.now() + 3000
    while (!check()) {
      if (Date.now() > limit) throw Error('Timeout: ' + reason)
      await sleep(10)
    }
  }

  function joinClient(kind: 'create' | 'join', character: string, code?: string) {
    const st: {
      room?: Room
      survival?: ReturnType<typeof createSurvival>
      slot?: number
      cancelled: boolean
    } = { cancelled: false }
    const session = connect(
      { kind, name: character, mode: 'survival', map: 0, character, code },
      {
        status: () => {},
        room: (r) => (st.room = r),
        start: () => {},
        end: () => {},
        survivalStart: (s, slot) => {
          st.survival = s
          st.slot = slot
        },
        survivalEnd: (s) => (st.survival = s),
        cancel: () => (st.cancelled = true),
      },
      url,
    )
    return { session, st }
  }

  const a = joinClient('create', 'c222_00')
  await waitFor(() => a.st.room, 'create survival room')
  const code = a.st.room!.code
  const b = joinClient('join', 'c010_00', code)
  await waitFor(() => b.st.room?.players.length === 2, 'join survival room')

  a.session.ready(true)
  b.session.ready(true)
  await waitFor(() => a.st.survival && b.st.survival, 'start survival co-op')
  assert.equal(a.st.slot, 0)
  assert.equal(b.st.slot, 1)
  assert.equal(a.st.survival!.heroes.length, 2)

  const startX = a.st.survival!.heroes[0].x
  a.session.input({ x: 1, z: 0, aimX: 0, aimZ: 1 })
  await waitFor(() => {
    const snap = b.session.sampleSurvival()
    return snap && snap.heroes[0].x > startX + 0.3
  }, 'remote teammate motion replicated')

  // Trigger a squad level-up on the server and pick an upgrade from client B
  const party = service.rooms.get(code)!
  party.survival!.xp = party.survival!.xpNext
  await waitFor(() => (b.session.sampleSurvival()?.heroes[1].choices.length ?? 0) === 3, 'offer choices')
  b.session.pickUpgrade(0)
  await waitFor(() => (b.session.sampleSurvival()?.heroes[1].choices.length ?? -1) === 0, 'apply pick')

  a.session.cancel()
  await waitFor(() => a.st.cancelled && b.st.cancelled, 'leader cancel')
  a.session.leave()
  b.session.leave()
})

test('survival leaves other saves alone and createMatch stays zombies/duel only', () => {
  assert.throws(() => createMatch({ mode: 'survival' as Mode }), /Unsupported mode/)
  const saved = sanitizeProfile({ ...defaults, mode: 'survival', map: 2 })
  assert.equal(saved.mode, 'survival')
  assert.equal(saved.map, 0)
  const endlessSaved = sanitizeProfile({ ...defaults, mode: 'survival', map: 1 })
  assert.deepEqual([endlessSaved.mode, endlessSaved.map], ['survival', 1])
  const zombies = sanitizeProfile({ ...defaults, mode: 'zombies', map: 2, xp: 900 })
  assert.deepEqual([zombies.mode, zombies.map, zombies.xp], ['zombies', 2, 900])
  assert.equal(sanitizeProfile({ ...defaults, mode: 'duel', map: 2 }).map, 0)
  assert.equal(sanitizeProfile({ mode: 'cube_chase' } as unknown as Profile).mode, 'zombies')
  const result = {
    mode: 'survival',
    win: true,
    score: 10,
    kills: 10,
    seconds: 600,
    at: 1,
    xp: 121,
    online: false,
  }
  assert.equal(sanitizeProfile(award(saved, result)).history[0].mode, 'survival')
})

test('survival endless mode continues past 10:00 with recurring elites and scaled Blacksmith bosses', () => {
  const s = createSurvival({ seed: 11, endless: true })
  s.xpNext = Infinity
  s.spawnAt = Infinity
  // Crossing 10:00 without a boss does not win in Endless mode.
  s.tick = survivalRules.seconds * 60 - 1
  run(s, 5)
  assert.equal(s.phase, 'live')

  // First post-10:00 recurring elite spawns at 10:00 + endlessEliteEvery (11:15).
  s.enemies = []
  s.tick = (survivalRules.seconds + survivalRules.endlessEliteEvery) * 60 - 1
  const eliteEvents = run(s, 1)
  assert.ok(
    eliteEvents.some((e) => e.type === 'elite'),
    'recurring elite spawns past 10:00',
  )

  // Recurring Blacksmith spawns at bossAt + endlessBossEvery (12:00) with scaled HP > base boss HP.
  s.enemies = []
  s.tick = (survivalRules.bossAt + survivalRules.endlessBossEvery) * 60 - 1
  const bossEvents = run(s, 1)
  assert.ok(
    bossEvents.some((e) => e.type === 'boss'),
    'recurring Blacksmith spawns at 12:00',
  )
  const boss = s.enemies.find((e) => e.kind === 'boss')
  assert.ok(boss && boss.maxHp > enemies.boss.hp, 'endless Blacksmith scales HP over time')

  // Serialization preserves endless flag cleanly for online co-op rooms.
  const hydrated = hydrateSurvival(serializeSurvival(s), 0)
  assert.equal(hydrated.endless, true)
})

test('packed survival assets exist inside the download budget', () => {
  assert.ok(statSync('public/environment/megacity.glb').size < 8e6)
  for (const id of ['mmg001', 'mmg004', 'bmg001', 'mma001', 'mcg001', 'bbg002'])
    assert.equal(readFileSync(`public/raptures/${id}.glb`).toString('latin1', 0, 4), 'glTF')
  assert.equal(enemyKinds.length, 6)
})
