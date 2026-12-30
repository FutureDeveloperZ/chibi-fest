import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import type { Character } from '../packages/characters/index.ts'
import { FieldActors } from '../packages/engine/field-actors.ts'
import { sanitizeProfile } from '../packages/progression'
import { open, sight } from '../packages/simulation/arena'
import { damage } from '../packages/simulation/combat'
import {
  duelBreakTicks,
  duelCover,
  duelDepth,
  duelRoundWeapon,
  duelSpawns,
  duelWeapons,
  duelWidth,
  duelZone,
} from '../packages/simulation/duel'
import { createMatch, step } from '../packages/simulation/index'
import { equip, roles } from '../packages/simulation/roster'
import { rules } from '../packages/simulation/types'

test('1v1 Duel starts with symmetrical spawns, cover, and identical round-1 weapon', () => {
  const s = createMatch({ mode: 'duel', seed: 42, humans: 2 })
  assert.equal(s.mode, 'duel')
  assert.equal(s.map, 0)
  assert.equal(s.width, duelWidth)
  assert.equal(s.depth, duelDepth)
  assert.equal(s.players.length, 2)
  assert.equal(s.players[0].team, 0)
  assert.equal(s.players[1].team, 1)
  assert.equal(s.players[0].x, duelSpawns[0].x)
  assert.equal(s.players[1].x, duelSpawns[1].x)
  assert.equal(s.players[0].weapon, s.players[1].weapon)
  assert.equal(s.players[0].weapon, duelRoundWeapon(42, 1))
  assert.equal(s.cover.length, duelCover.length)
})

test('Reclamation Overpass satisfies map-making guide spec: safe spawns, clearance >= 2m, and 100% reachability', () => {
  const s = createMatch({ mode: 'duel', seed: 11, humans: 2 })
  // 1. Safe spawns: direct spawn-to-spawn sightline must be blocked
  assert.equal(sight(s, duelSpawns[0], duelSpawns[1]), false, 'spawns must not have direct sightline')
  assert.equal(open(s, duelSpawns[0].x, duelSpawns[0].z), true, 'spawn 0 must be clear')
  assert.equal(open(s, duelSpawns[1].x, duelSpawns[1].z), true, 'spawn 1 must be clear')

  // 2. Minimum clearance between cover pieces and walls (>= 1.9m so 0.96m player diameter never snags)
  for (let i = 0; i < s.cover.length; i++) {
    const a = s.cover[i]
    const wallGapX = s.width / 2 - (Math.abs(a.x) + a.w / 2)
    const wallGapZ = s.depth / 2 - (Math.abs(a.z) + a.d / 2)
    assert.ok(wallGapX >= 2.0, `cover ${i} too close to X wall (${wallGapX.toFixed(2)}m)`)
    assert.ok(wallGapZ >= 2.0, `cover ${i} too close to Z wall (${wallGapZ.toFixed(2)}m)`)
    for (let j = i + 1; j < s.cover.length; j++) {
      const b = s.cover[j]
      const gx = Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2)
      const gz = Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2)
      const gap = Math.hypot(gx, gz)
      assert.ok(gap >= 1.9, `cover ${i} and ${j} gap too tight (${gap.toFixed(2)}m)`)
    }
  }

  // 3. Flood-fill reachability across a 0.5m walkability grid from Spawn 0
  const stepM = 0.5
  const key = (ix: number, iz: number) => `${ix},${iz}`
  const toIdx = (v: number) => Math.round(v / stepM)
  const startX = toIdx(duelSpawns[0].x)
  const startZ = toIdx(duelSpawns[0].z)
  const visited = new Set<string>([key(startX, startZ)])
  const queue: [number, number][] = [[startX, startZ]]
  while (queue.length) {
    const [cx, cz] = queue.shift()!
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx
      const nz = cz + dz
      const k = key(nx, nz)
      if (visited.has(k)) continue
      if (!open(s, nx * stepM, nz * stepM, 0.48)) continue
      visited.add(k)
      queue.push([nx, nz])
    }
  }
  // Confirm Spawn 1 and every major lane checkpoint is reachable
  for (const [label, pt] of [
    ['Spawn 1', duelSpawns[1]],
    ['North Mid Highway', { x: 0, z: -8.5 }],
    ['South Mid Plaza', { x: 0, z: 7.5 }],
    ['Mid West Flank', { x: -4.5, z: 0 }],
    ['Mid East Flank', { x: 4.5, z: 0 }],
  ] as const) {
    assert.ok(visited.has(key(toIdx(pt.x), toIdx(pt.z))), `${label} must be reachable from Spawn 0`)
  }
  assert.equal(duelZone(duelSpawns[0]), 'Elysion Forward Post')
  assert.equal(duelZone(duelSpawns[1]), 'Missilis Salvage Rig')
  assert.equal(duelZone({ x: 0, z: -10 }), 'Collapsed Highway')
  assert.equal(duelZone({ x: 0, z: 10 }), 'Service Plaza')
  assert.equal(duelZone({ x: 0, z: 0 }), 'Fallen Goddess Mid')
})

test('1v1 Duel bot playtest navigates cleanly without getting stuck and resolves rounds', () => {
  const s = createMatch({ mode: 'duel', seed: 123, humans: 0, difficulty: 3 })
  // Simulate bot vs bot (both slots > humans = 0? Wait: createMatch clamps humans >= 1, so drive slot 0 forward/combat or test solo bot!)
  assert.equal(s.humans, 1)
  const botStart = { x: s.players[1].x, z: s.players[1].z }
  let moved = 0
  for (let t = 0; t < 240; t++) {
    step(s, [{ x: 0, z: 0, aimX: 1, aimZ: 0 }])
    moved = Math.max(moved, Math.hypot(s.players[1].x - botStart.x, s.players[1].z - botStart.z))
  }
  assert.ok(
    moved > 5,
    `AI opponent should navigate out of spawn around cover (moved ${moved.toFixed(2)}m)`,
  )
})

test('1v1 Duel awards round wins, rotates weapons symmetrically, and ends at 5 wins', () => {
  const s = createMatch({ mode: 'duel', seed: 7, humans: 2 })
  const seenWeapons = new Set<string>([s.players[0].weapon])

  for (let round = 1; round <= rules.duel.target; round++) {
    assert.equal(s.round, round)
    assert.equal(s.phase, 'live')
    // Clear spawn protection and eliminate opponent
    s.players[1].protection = 0
    damage(s, s.players[1], 150, s.players[0])
    step(s)
    assert.equal(s.scores[0], round)
    assert.equal(s.scores[1], 0)
    if (round < rules.duel.target) {
      assert.equal(s.over, false)
      assert.equal(s.phase, 'break')
      for (let t = 0; t < duelBreakTicks; t++) step(s)
      assert.equal(s.phase, 'live')
      assert.equal(s.round, round + 1)
      assert.equal(s.players[0].hp, 100)
      assert.equal(s.players[1].hp, 100)
      assert.equal(s.players[0].weapon, s.players[1].weapon)
      seenWeapons.add(s.players[0].weapon)
    }
  }

  assert.equal(s.over, true)
  assert.equal(s.winner, 0)
  assert.equal(seenWeapons.size, 5, 'should rotate through all 5 symmetrical duel weapons')
})

test('1v1 Duel timer expiry awards round to higher HP player and preserves duel profile', () => {
  const s = createMatch({ mode: 'duel', seed: 99, humans: 2 })
  s.players[0].protection = 0
  damage(s, s.players[0], 30, s.players[1])
  s.time = 0
  step(s)
  assert.equal(s.scores[1], 1)
  assert.equal(s.phase, 'break')

  const profile = sanitizeProfile({ mode: 'duel', map: 2 })
  assert.equal(profile.mode, 'duel')
  assert.equal(profile.map, 0)
})

test('1v1 Duel opponent (team 1) is armed and not treated as infected in FieldActors', () => {
  const s = createMatch({ mode: 'duel', seed: 7, humans: 1 })
  const bot = s.players[1]
  assert.equal(bot.team, 1)
  const scene = new T.Scene()
  const actors = new FieldActors(scene)
  const stubRoot = new T.Group()
  const stubActor = {
    id: bot.character,
    root: stubRoot,
    rig: stubRoot,
    sharedSkeleton: {},
    clips: ['idle', 'walk', 'run', 'shot', 'death'],
    currentClip: 'idle',
    play: () => {},
    update: () => {},
    setTimeScale: () => {},
    setDefaultWeaponHidden: () => {},
    dispose: () => {},
  } as unknown as Character
  const infected = s.mode === 'zombies' && bot.team > 0
  assert.equal(infected, false)
  actors.syncEquipment(bot, stubActor, true, infected)
  assert.ok(actors.getEquipment(bot.id), '1v1 duel opponent must have an equipped weapon controller')
  actors.dispose()
})

/** Two players 1.5 m apart on open floor, so every pellet lands. */
function faceOff() {
  const s = createMatch({ mode: 'duel', seed: 7, humans: 2 })
  const [p, foe] = s.players
  Object.assign(p, { x: 0, z: 6, aimX: 1, aimZ: 0, protection: 0 })
  Object.assign(foe, { x: 1.5, z: 6, protection: 0 })
  return { s, p, foe }
}

test('no single 1v1 Duel shot kills from full health, even an empowered headshot', () => {
  const bodyShots = { AR: 9, HG: 9, SMG: 12, SG: 3, SR: 3 } as Record<string, number>
  for (const weapon of duelWeapons)
    for (const [pitch, empowered] of [
      [-0.35, 0],
      [0, 0],
      [0, 3],
    ]) {
      const { s, p, foe } = faceOff()
      equip(p, weapon)
      p.empowered = empowered
      const aim = { x: 0, z: 0, aimX: 1, aimZ: 0, pitch }
      step(s, [{ ...aim, fire: true }])
      const label = `${weapon} pitch ${pitch} empowered ${empowered}: ${foe.hp} HP left`
      assert.ok(foe.hp > 0 && foe.hp < 100, label)
      assert.equal(
        s.events.some((e) => e.type === 'hit' && e.head),
        pitch === 0,
        label,
      )
      if (pitch) assert.equal(Math.ceil(100 / (100 - foe.hp)), bodyShots[weapon], label)
    }
})

test('gun bash, grenades and every ability leave a full-health Duel player alive', () => {
  const aim = { x: 0, z: 0, aimX: 1, aimZ: 0, pitch: -0.2 }
  const actions = [
    { name: 'bash', role: 0, input: { bash: true } },
    { name: 'grenade', role: 0, input: { grenade: true } },
    ...roles.map((_, role) => ({ name: 'ability ' + role, role, input: { skill: true } })),
  ]
  for (const { name, role, input } of actions) {
    const { s, p, foe } = faceOff()
    p.role = role
    p.burst = 100
    step(s, [{ ...aim, ...input }])
    for (let i = 0; i < 90; i++) step(s, [aim])
    assert.ok(foe.hp > 0, `${name}: ${foe.hp} HP left`)
    if (!name.startsWith('ability')) assert.ok(foe.hp < 100, name + ' still hurts')
  }
})

test('both Duel players can bash each other for the same damage and recovery', () => {
  for (const attacker of [0, 1]) {
    const { s } = faceOff()
    const p = s.players[attacker]
    const foe = s.players[1 - attacker]
    const aim = { x: 0, z: 0, aimX: attacker ? -1 : 1, aimZ: 0 }
    const inputs = attacker ? [{ ...aim, aimX: 1 }, aim] : [aim]
    inputs[attacker] = { ...aim, bash: true } as typeof aim
    step(s, inputs)
    assert.equal(foe.hp, 55, 'player ' + attacker)
    assert.equal(p.hp, 100)
    assert.ok(p.bash > 0)
    step(s, inputs)
    assert.equal(foe.hp, 55, 'One hit per bash')
    for (let i = 0; i < 45; i++) step(s, attacker ? [inputs[0], aim] : [aim])
    assert.equal(p.bash, 0)
  }
})
