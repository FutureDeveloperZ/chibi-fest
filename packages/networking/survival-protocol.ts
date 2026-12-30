import type {
  Enemy,
  Gem,
  HostileShot,
  Shot,
  Survival,
  SurvivalEvent,
  SurvivalPhase,
  Survivor,
} from '../simulation/survival.ts'
import type { EnemyKind } from '../simulation/survival-data.ts'
import { createFlow } from '../simulation/survival-map.ts'

const enemyKinds: readonly EnemyKind[] = ['strider', 'biter', 'crawler', 'flyer', 'elite', 'boss']
const shotKinds: readonly Shot['kind'][] = ['bullet', 'rocket', 'missile', 'wave']

const q = (n: number) => Math.round(n * 100) / 100

export type SurvivalSnapshot = Omit<Survival, 'flow' | 'hero' | 'weapons' | 'passives' | 'choices'>

export type EnemyTuple = [
  id: number,
  kind: number,
  x: number,
  z: number,
  yaw: number,
  hp: number,
  maxHp: number,
  hitAt: number,
  attackUntil: number,
  moveType?: 1 | 2,
  moveX?: number,
  moveZ?: number,
  moveAt?: number,
  moveUntil?: number,
]
export type ShotTuple = [
  id: number,
  owner: number,
  kind: number,
  x: number,
  z: number,
  vx: number,
  vz: number,
  life: number,
]
export type HostileTuple = [id: number, x: number, z: number, vx: number, vz: number, life: number]
export type GemTuple = [id: number, x: number, z: number, value: number, flags: number]

export interface SurvivalFrame {
  tick: number
  phase: SurvivalPhase
  level: number
  xp: number
  xpNext: number
  kills: number
  damage: number
  heroes: Survivor[]
  enemies: EnemyTuple[]
  shots: ShotTuple[]
  hostile: HostileTuple[]
  gems: GemTuple[]
  events: SurvivalEvent[]
}

export function serializeSurvival(s: Survival): SurvivalSnapshot {
  return {
    seed: s.seed,
    tick: s.tick,
    difficulty: s.difficulty,
    endless: s.endless,
    phase: s.phase,
    heroes: s.heroes.map((h) => ({
      ...h,
      weapons: h.weapons.map((w) => ({ ...w })),
      passives: h.passives.map((p) => ({ ...p })),
      choices: h.choices.slice(),
    })),
    level: s.level,
    xp: s.xp,
    xpNext: s.xpNext,
    enemies: s.enemies.map((e) => ({ ...e, ...(e.move ? { move: { ...e.move } } : {}) })),
    shots: s.shots.map((sh) => ({ ...sh, hits: sh.hits.slice() })),
    hostile: s.hostile.map((h) => ({ ...h })),
    gems: s.gems.map((g) => ({ ...g })),
    kills: s.kills,
    damage: s.damage,
    events: s.events.slice(),
    nextId: s.nextId,
    spawnAt: s.spawnAt,
    swings: s.swings,
  }
}

export function hydrateSurvival(snap: SurvivalSnapshot, localSlot = 0): Survival {
  const heroes = snap.heroes.map((h) => ({
    ...h,
    weapons: h.weapons.map((w) => ({ ...w })),
    passives: h.passives.map((p) => ({ ...p })),
    choices: h.choices.slice(),
  }))
  const primaryHero = heroes[localSlot] ?? heroes[0]
  return {
    ...snap,
    hero: primaryHero,
    heroes,
    weapons: primaryHero.weapons,
    passives: primaryHero.passives,
    choices: primaryHero.choices,
    enemies: snap.enemies.map((e) => ({ ...e, ...(e.move ? { move: { ...e.move } } : {}) })),
    shots: snap.shots.map((sh) => ({ ...sh, hits: sh.hits.slice() })),
    hostile: snap.hostile.map((h) => ({ ...h })),
    gems: snap.gems.map((g) => ({ ...g })),
    events: snap.events.slice(),
    flow: createFlow(),
  }
}

export function encodeSurvivalFrame(s: Survival, events: SurvivalEvent[]): SurvivalFrame {
  return {
    tick: s.tick,
    phase: s.phase,
    level: s.level,
    xp: Math.round(s.xp * 10) / 10,
    xpNext: s.xpNext,
    kills: s.kills,
    damage: Math.round(s.damage),
    heroes: s.heroes.map((h) => ({
      ...h,
      x: q(h.x),
      z: q(h.z),
      vx: q(h.vx),
      vz: q(h.vz),
      aimX: q(h.aimX),
      aimZ: q(h.aimZ),
      hp: Math.round(h.hp * 10) / 10,
      reviveProgress: q(h.reviveProgress),
      weapons: h.weapons.map((w) => ({ ...w })),
      passives: h.passives.map((p) => ({ ...p })),
      choices: h.choices.slice(),
    })),
    enemies: s.enemies.map((e): EnemyTuple => {
      const base: EnemyTuple = [
        e.id,
        enemyKinds.indexOf(e.kind),
        q(e.x),
        q(e.z),
        q(e.yaw),
        Math.round(e.hp),
        Math.round(e.maxHp),
        e.hitAt,
        e.attackUntil,
      ]
      if (e.move) {
        base.push(e.move.type === 'slam' ? 1 : 2, q(e.move.x), q(e.move.z), e.move.at, e.move.until)
      }
      return base
    }),
    shots: s.shots.map(
      (sh): ShotTuple => [
        sh.id,
        sh.owner,
        shotKinds.indexOf(sh.kind),
        q(sh.x),
        q(sh.z),
        q(sh.vx),
        q(sh.vz),
        q(sh.life),
      ],
    ),
    hostile: s.hostile.map((h): HostileTuple => [h.id, q(h.x), q(h.z), q(h.vx), q(h.vz), q(h.life)]),
    gems: s.gems.map(
      (g): GemTuple => [
        g.id,
        q(g.x),
        q(g.z),
        Math.round(g.value * 10) / 10,
        (g.heal ? 1 : 0) | (g.pulled ? 2 : 0),
      ],
    ),
    events,
  }
}

export function applySurvivalFrame(target: Survival, frame: SurvivalFrame, localSlot: number): Survival {
  target.tick = frame.tick
  target.phase = frame.phase
  target.level = frame.level
  target.xp = frame.xp
  target.xpNext = frame.xpNext
  target.kills = frame.kills
  target.damage = frame.damage
  target.heroes = frame.heroes
  const mine = frame.heroes[localSlot] ?? frame.heroes[0]
  target.hero = mine
  target.weapons = mine.weapons
  target.passives = mine.passives
  target.choices = mine.choices
  target.swings = mine.swings

  target.enemies = frame.enemies.map(
    (t): Enemy => ({
      id: t[0],
      kind: enemyKinds[t[1]] ?? 'strider',
      x: t[2],
      z: t[3],
      yaw: t[4],
      hp: t[5],
      maxHp: t[6],
      hitAt: t[7],
      attackUntil: t[8],
      vx: 0,
      vz: 0,
      px: 0,
      pz: 0,
      bitAt: -999,
      slipperAt: -999,
      slowUntil: 0,
      thinkAt: 0,
      moves: 0,
      ...(t[9]
        ? {
            move: {
              type: t[9] === 1 ? 'slam' : 'dash',
              x: t[10] ?? 0,
              z: t[11] ?? 0,
              at: t[12] ?? 0,
              until: t[13] ?? 0,
            },
          }
        : {}),
    }),
  )
  target.shots = frame.shots.map(
    (t): Shot => ({
      id: t[0],
      owner: t[1],
      kind: shotKinds[t[2]] ?? 'bullet',
      x: t[3],
      z: t[4],
      vx: t[5],
      vz: t[6],
      life: t[7],
      damage: 0,
      pierce: 0,
      splash: 0,
      hits: [],
      target: -1,
    }),
  )
  target.hostile = frame.hostile.map(
    (t): HostileShot => ({
      id: t[0],
      x: t[1],
      z: t[2],
      vx: t[3],
      vz: t[4],
      life: t[5],
      damage: 0,
    }),
  )
  target.gems = frame.gems.map(
    (t): Gem => ({
      id: t[0],
      x: t[1],
      z: t[2],
      value: t[3],
      heal: (t[4] & 1) !== 0,
      pulled: (t[4] & 2) !== 0,
      pulledBy: -1,
    }),
  )
  target.events = frame.events
  return target
}
