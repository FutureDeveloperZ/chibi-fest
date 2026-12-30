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
import { dt } from '../simulation/types.ts'

/** Wire order. Append only, so a cached client still reads the kinds it knows. */
const enemyKinds: readonly EnemyKind[] = [
  'strider',
  'biter',
  'crawler',
  'flyer',
  'elite',
  'boss',
  'blacksmith',
]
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
  // Playback moves these copies and keeps the frame as received.
  target.heroes = frame.heroes.map((h) => ({ ...h }))
  const mine = target.heroes[localSlot] ?? target.heroes[0]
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

const tickMs = dt * 1000
/** Base delay of four ticks, plus up to two more for network jitter: 67 to 100 ms. */
const delay = 4
const jitterLimit = 2
/** Farther than this between two frames is a recycle or respawn, not a step. */
const teleport = 2
interface Sample {
  tick: number
  heroes: readonly Survivor[]
  enemies: Map<number, EnemyTuple>
}

/** Draws survivors and raptures slightly behind the newest frame on a continuous clock.
 * Only transforms wait. Health, attacks, events and the HUD use the newest frame. */
export class SurvivalPlayback {
  private samples: Sample[] = []
  private clock = -Infinity
  private origin = Infinity
  private jitter = 0
  private last?: number

  receive(frame: SurvivalFrame, now: number) {
    const newest = this.samples.at(-1)
    if (newest && frame.tick <= newest.tick) return
    this.samples.push({
      tick: frame.tick,
      heroes: frame.heroes,
      enemies: new Map(frame.enemies.map((e) => [e[0], e])),
    })
    if (this.samples.length > 12) this.samples.shift()
    // The earliest arrivals track the server clock. Drift slowly to absorb clock skew.
    const origin = now - frame.tick * tickMs
    this.origin = Math.min(origin, this.origin + 0.2)
    this.jitter = Math.max(this.jitter * 0.93, origin - this.origin)
  }

  /** Move the survivors and raptures in `target` to where they were at the playback clock. */
  sample(target: Survival, now: number) {
    const ticks = Math.max(0, Math.min(100, now - (this.last ?? now))) / tickMs
    this.last = now
    const newest = this.samples.at(-1)
    if (!newest) return
    const wanted = (now - this.origin) / tickMs - delay - Math.min(jitterLimit, this.jitter / tickMs)
    if (!Number.isFinite(this.clock) || Math.abs(wanted - this.clock) > 12) this.clock = wanted
    else this.clock += ticks * Math.max(0.94, Math.min(1.06, 1 + (wanted - this.clock - ticks) * 0.025))
    this.clock = Math.min(this.clock, newest.tick)
    while (this.samples.length > 2 && this.samples[1].tick <= this.clock) this.samples.shift()
    const from = this.samples[0],
      to = this.samples[1] ?? from
    const gap = to.tick - from.tick
    const alpha = gap ? Math.max(0, Math.min(1, (this.clock - from.tick) / gap)) : 1
    const lerp = (a: number, b: number) => a + (b - a) * alpha
    const arc = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * alpha

    for (const [i, h] of target.heroes.entries()) {
      const a = from.heroes[i],
        b = to.heroes[i]
      if (!a || !b) continue
      if (Math.hypot(b.x - a.x, b.z - a.z) > teleport) {
        const at = alpha < 1 ? a : b
        h.x = at.x
        h.z = at.z
        continue
      }
      h.x = lerp(a.x, b.x)
      h.z = lerp(a.z, b.z)
      h.vx = lerp(a.vx, b.vx)
      h.vz = lerp(a.vz, b.vz)
      const aim = arc(Math.atan2(a.aimX, a.aimZ), Math.atan2(b.aimX, b.aimZ))
      h.aimX = Math.sin(aim)
      h.aimZ = Math.cos(aim)
    }
    for (const e of target.enemies) {
      const a = from.enemies.get(e.id),
        b = to.enemies.get(e.id)
      e.vx = e.vz = 0
      if (a && b && Math.hypot(b[2] - a[2], b[3] - a[3]) <= teleport) {
        e.x = lerp(a[2], b[2])
        e.z = lerp(a[3], b[3])
        e.yaw = arc(a[4], b[4])
        if (gap) {
          e.vx = (b[2] - a[2]) / (gap * dt)
          e.vz = (b[3] - a[3]) / (gap * dt)
        }
        continue
      }
      // Recycled raptures stay put until the clock reaches the far side. New ones wait
      // where they first appeared.
      const at =
        (a && alpha < 1 ? a : b) ?? this.samples.find((s) => s.enemies.has(e.id))?.enemies.get(e.id)
      if (!at) continue
      e.x = at[2]
      e.z = at[3]
      e.yaw = at[4]
    }
  }
}
