import {
  difficultyScale,
  type EnemyKind,
  enemies as enemyStats,
  type Fire,
  fireOf,
  fireStyles,
  isBoss,
  isWeapon,
  maxLevel,
  mix,
  type PassiveId,
  passiveIds,
  survivalRules as rules,
  secondary,
  type UpgradeId,
  type WeaponId,
  weaponIds,
  xpFor,
} from './survival-data.ts'
import {
  clearance,
  clearLine,
  createFlow,
  type Flow,
  flowHeading,
  reachable,
  slide,
  survivalMap,
  updateFlow,
} from './survival-map.ts'
import { dt, type Point } from './types.ts'

export interface WeaponSlot {
  id: WeaponId
  level: number
  readyAt: number
}
export interface PassiveSlot {
  id: PassiveId
  level: number
}
export interface Survivor extends Point {
  slot: number
  character: string
  fire: Fire
  hp: number
  maxHp: number
  vx: number
  vz: number
  /** Last shot direction. The renderer turns the character toward it while firing. */
  aimX: number
  aimZ: number
  firedAt: number
  hurtAt: number
  downed: boolean
  /** 0..1 proximity revive progress while downed in co-op. */
  reviveProgress: number
  weapons: WeaponSlot[]
  passives: PassiveSlot[]
  choices: UpgradeId[]
  pendingLevels: number
  swings: number
  kills: number
  damage: number
}
export interface Enemy extends Point {
  id: number
  kind: EnemyKind
  hp: number
  maxHp: number
  vx: number
  vz: number
  /** Knockback velocity that decays every tick. */
  px: number
  pz: number
  /** Facing in radians, zero along +z. */
  yaw: number
  bitAt: number
  hitAt: number
  slipperAt: number
  slowUntil: number
  attackUntil: number
  thinkAt: number
  /** Committed boss charge or slam. */
  move?: { type: 'dash' | 'slam'; x: number; z: number; at: number; until: number; done?: boolean }
  moves: number
}
export interface Shot extends Point {
  id: number
  owner: number
  kind: 'bullet' | 'rocket' | 'missile' | 'wave'
  vx: number
  vz: number
  damage: number
  pierce: number
  splash: number
  life: number
  hits: number[]
  target: number
}
export interface HostileShot extends Point {
  id: number
  vx: number
  vz: number
  damage: number
  life: number
}
export interface Gem extends Point {
  id: number
  value: number
  heal?: boolean
  /** Set once the magnet catches it. */
  pulled: boolean
  /** Slot index of the survivor pulling this gem (-1 when idle). */
  pulledBy: number
}
export type SurvivalEvent = Point & {
  type:
    | 'fire'
    | 'slash'
    | 'hit'
    | 'burst'
    | 'death'
    | 'shock'
    | 'thunder'
    | 'launch'
    | 'hostile'
    | 'hurt'
    | 'down'
    | 'revive'
    | 'gem'
    | 'levelup'
    | 'elite'
    | 'boss'
    | 'horde'
    | 'windup'
    | 'slam'
    | 'dash'
    | 'over'
  slot?: number
  kind?: EnemyKind
  dx?: number
  dz?: number
  size?: number
}
export type SurvivalPhase = 'live' | 'levelup' | 'won' | 'lost'
export interface Survival {
  seed: number
  tick: number
  difficulty: number
  endless: boolean
  phase: SurvivalPhase
  /** Primary survivor (alias to `heroes[0]` for solo backwards compatibility). */
  hero: Survivor
  /** All survivors in the run (1 for solo, 2–4 for co-op). */
  heroes: Survivor[]
  /** Aliases to `heroes[0]` for solo callers. */
  weapons: WeaponSlot[]
  passives: PassiveSlot[]
  level: number
  xp: number
  xpNext: number
  choices: UpgradeId[]
  enemies: Enemy[]
  shots: Shot[]
  hostile: HostileShot[]
  gems: Gem[]
  kills: number
  damage: number
  events: SurvivalEvent[]
  nextId: number
  spawnAt: number
  swings: number
  pendingSpecials?: EnemyKind[]
  nextBoss?: 'boss' | 'blacksmith'
  flow: Flow
}

const ticks = (seconds: number) => Math.round(seconds * 60)
export const heroRadius = 0.42
export const reviveRadius = 2.4
export const reviveSeconds = 2.5

/** Slippers sit on a shared clock so the picture and hits agree. */
export function slipperAngle(s: Survival, level: number, i: number) {
  const { count, turn } = secondary.slippers(level)
  return s.tick * dt * turn + (i * Math.PI * 2) / count
}

function makeSurvivor(slot: number, character: string, total: number): Survivor {
  const pos = { x: survivalMap.spawn.x, z: survivalMap.spawn.z }
  if (total > 1) {
    const a = (slot * Math.PI * 2) / total
    slide(pos, Math.sin(a) * 1.15, Math.cos(a) * 1.15, heroRadius)
  }
  return {
    slot,
    x: pos.x,
    z: pos.z,
    character,
    fire: fireOf(character),
    hp: 100,
    maxHp: 100,
    vx: 0,
    vz: 0,
    aimX: 0,
    aimZ: 1,
    firedAt: -999,
    hurtAt: -999,
    downed: false,
    reviveProgress: 0,
    weapons: [{ id: 'primary', level: 1, readyAt: 30 }],
    passives: [],
    choices: [],
    pendingLevels: 0,
    swings: 0,
    kills: 0,
    damage: 0,
  }
}

export function createSurvival(
  options: {
    character?: string
    characters?: string[]
    seed?: number
    difficulty?: number
    endless?: boolean
  } = {},
): Survival {
  const chars = options.characters?.length
    ? options.characters.slice(0, 4)
    : [options.character ?? 'c010_00']
  const heroes = chars.map((c, i) => makeSurvivor(i, c, chars.length))
  const hero = heroes[0]
  const s: Survival = {
    seed: (options.seed ?? 1) >>> 0,
    tick: 0,
    difficulty: difficultyScale[options.difficulty ?? 2] ?? 1,
    endless: Boolean(options.endless),
    phase: 'live',
    hero,
    heroes,
    weapons: hero.weapons,
    passives: hero.passives,
    level: 1,
    xp: 0,
    xpNext: xpFor(1),
    choices: hero.choices,
    enemies: [],
    shots: [],
    hostile: [],
    gems: [],
    kills: 0,
    damage: 0,
    events: [],
    nextId: 1,
    spawnAt: 45,
    swings: 0,
    flow: createFlow(),
  }
  updateFlow(s.flow, heroes)
  return s
}

function random(s: Survival) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
function emit(s: Survival, type: SurvivalEvent['type'], p: Point, extra?: Partial<SurvivalEvent>) {
  s.events.push({ type, x: p.x, z: p.z, ...extra })
}
function survivorOf(s: Survival, slot = 0): Survivor {
  return s.heroes[slot] ?? s.hero
}
function aliveHeroes(s: Survival): Survivor[] {
  return s.heroes.filter((h) => !h.downed)
}
function nearestAlive(s: Survival, p: Point): Survivor {
  let best = s.hero
  let bestD = Infinity
  for (const h of s.heroes) {
    if (h.downed) continue
    const d = Math.hypot(h.x - p.x, h.z - p.z)
    if (d < bestD) {
      bestD = d
      best = h
    }
  }
  return best
}

function weaponsOf(s: Survival, slot = 0): WeaponSlot[] {
  if (slot === 0 && s.heroes[0] === s.hero) {
    s.hero.weapons = s.weapons
    return s.weapons
  }
  return survivorOf(s, slot).weapons
}
function passivesOf(s: Survival, slot = 0): PassiveSlot[] {
  if (slot === 0 && s.heroes[0] === s.hero) {
    s.hero.passives = s.passives
    return s.passives
  }
  return survivorOf(s, slot).passives
}
export function passive(s: Survival, id: PassiveId, slot = 0) {
  return passivesOf(s, slot).find((p) => p.id === id)?.level ?? 0
}
export function weaponLevel(s: Survival, id: WeaponId, slot = 0) {
  return weaponsOf(s, slot).find((w) => w.id === id)?.level ?? 0
}
const power = (s: Survival, slot = 0) => 1 + passive(s, 'power', slot) * 0.13
const cooldown = (s: Survival, slot = 0) => 1 / (1 + passive(s, 'haste', slot) * 0.1)
export const magnetRadius = (s: Survival, slot = 0) => 2.4 * (1 + passive(s, 'magnet', slot) * 0.45)
export const moveSpeed = (s: Survival, slot = 0) => 5.3 * (1 + passive(s, 'speed', slot) * 0.07)

/** Primary stats after its own level. Every other rank adds something you can see. */
export function primaryStats(fire: Fire, level: number) {
  const base = fireStyles[fire]
  const extra = Number(level >= 3) + Number(level >= 6)
  const blade = fire === 'blade'
  return {
    ...base,
    damage: base.damage * (1 + 0.17 * (level - 1)),
    interval: base.interval * (level >= 5 ? 0.82 : 1),
    range: blade ? base.range * (1 + 0.05 * (level - 1)) : base.range,
    pellets: base.pellets + (fire === 'SG' ? extra * 2 : extra),
    pierce: base.pierce + Number(level >= 4) + Number(level >= 8),
    splash: base.splash * (1 + 0.05 * (level - 1)),
  }
}

export function upgradePool(s: Survival, slot = 0): UpgradeId[] {
  const h = survivorOf(s, slot)
  const ws = weaponsOf(s, h.slot)
  const ps = passivesOf(s, h.slot)
  const pool: UpgradeId[] = []
  for (const id of weaponIds) {
    const level = weaponLevel(s, id, h.slot)
    if (level ? level < maxLevel[id] : ws.length < rules.weaponSlots) pool.push(id)
  }
  for (const id of passiveIds) {
    const level = passive(s, id, h.slot)
    if (level ? level < maxLevel[id] : ps.length < rules.passiveSlots) pool.push(id)
  }
  return pool
}
function rollChoices(s: Survival, h: Survivor) {
  const pool = upgradePool(s, h.slot)
  h.choices.length = 0
  while (h.choices.length < 3 && pool.length)
    h.choices.push(...pool.splice(Math.floor(random(s) * pool.length), 1))
  while (h.choices.length < 3 && !h.choices.includes('heal')) h.choices.push('heal')
  if (h.slot === 0) s.choices = h.choices
}
function offer(s: Survival) {
  const coop = s.heroes.length > 1
  if (!coop) {
    rollChoices(s, s.hero)
    s.phase = 'levelup'
    return
  }
  for (const h of s.heroes) {
    h.pendingLevels++
    if (!h.choices.length) rollChoices(s, h)
  }
}

/** Apply one offered card for `slot` (default 0). Unknown picks are ignored. */
export function chooseUpgrade(s: Survival, index: number, slot = 0) {
  const coop = s.heroes.length > 1
  const h = s.heroes[slot]
  if (!h) return false
  if (!coop && s.phase !== 'levelup') return false
  if (coop && s.phase !== 'live') return false
  const id = h.choices[index]
  if (!id) return false
  if (id === 'heal') h.hp = Math.min(h.maxHp, h.hp + 40)
  else if (isWeapon(id)) {
    const owned = h.weapons.find((w) => w.id === id)
    if (owned) owned.level++
    else h.weapons.push({ id, level: 1, readyAt: s.tick + 20 })
  } else {
    const owned = h.passives.find((p) => p.id === id)
    if (owned) owned.level++
    else h.passives.push({ id, level: 1 })
    if (id === 'vital') {
      h.maxHp += 25
      if (!h.downed) h.hp += 25
    }
  }
  h.choices.length = 0
  if (h.slot === 0) {
    s.choices = h.choices
    s.weapons = h.weapons
    s.passives = h.passives
  }
  if (!coop) {
    s.phase = 'live'
    collectLevel(s)
  } else {
    h.pendingLevels = Math.max(0, h.pendingLevels - 1)
    if (h.pendingLevels > 0) rollChoices(s, h)
  }
  return true
}
function collectLevel(s: Survival) {
  while (s.phase === 'live' && s.xp >= s.xpNext) {
    s.xp -= s.xpNext
    s.level++
    s.xpNext = xpFor(s.level)
    emit(s, 'levelup', s.hero)
    offer(s)
    if (s.phase !== 'live') break
  }
}

// Uniform grid over the window that matters. Rebuilt each tick from plain state.
const bin = 2.5
class Grid {
  private cells = new Map<number, Enemy[]>()
  constructor(list: Enemy[]) {
    for (const e of list) {
      const key = this.key(Math.floor(e.x / bin), Math.floor(e.z / bin))
      const cell = this.cells.get(key)
      if (cell) cell.push(e)
      else this.cells.set(key, [e])
    }
  }
  private key(x: number, z: number) {
    return (x + 4096) * 8192 + z + 4096
  }
  /** Live enemies whose bodies overlap the disk, in stable insertion order per cell. */
  near(p: Point, radius: number) {
    const found: Enemy[] = []
    const pad = radius + 1.4
    for (let x = Math.floor((p.x - pad) / bin); x <= Math.floor((p.x + pad) / bin); x++)
      for (let z = Math.floor((p.z - pad) / bin); z <= Math.floor((p.z + pad) / bin); z++)
        for (const e of this.cells.get(this.key(x, z)) ?? [])
          if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < radius + enemyStats[e.kind].radius)
            found.push(e)
    return found
  }
}

function strike(s: Survival, e: Enemy, damage: number, from: Point, push = 0, quiet = false, owner = 0) {
  if (e.hp <= 0) return
  damage *= power(s, owner)
  const dealt = Math.min(e.hp, damage)
  s.damage += dealt
  const h = s.heroes[owner]
  if (h) h.damage += dealt
  e.hp -= damage
  e.hitAt = s.tick
  const heavy = isBoss(e.kind) ? 0 : e.kind === 'elite' ? 0.15 : 1
  if (push && heavy) {
    const x = e.x - from.x,
      z = e.z - from.z,
      d = Math.hypot(x, z) || 1
    e.px += (x / d) * push * heavy
    e.pz += (z / d) * push * heavy
  }
  if (!quiet) emit(s, 'hit', e, { kind: e.kind, dx: e.x - from.x, dz: e.z - from.z, slot: owner })
  if (e.hp <= 0) fell(s, e, owner)
}
function fell(s: Survival, e: Enemy, owner = 0) {
  const { xp } = enemyStats[e.kind]
  s.kills++
  const h = s.heroes[owner]
  if (h) h.kills++
  emit(s, 'death', e, { kind: e.kind, slot: owner })
  if (xp < 10) drop(s, e, xp)
  else {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      drop(s, { x: e.x + Math.sin(a) * 1.7, z: e.z + Math.cos(a) * 1.7 }, xp / 10)
    }
    drop(s, e, 0, true)
  }
  if (xp < 10 && random(s) < 0.006) drop(s, { x: e.x + 0.5, z: e.z }, 0, true)
}
function drop(s: Survival, p: Point, value: number, heal = false) {
  if (clearance(p.x, p.z) < 0.3) {
    const landed = { x: p.x, z: p.z }
    slide(landed, 0, 0, 0.5)
    // Kills over rooftops or open water pay out at the nearest alive survivor's feet.
    const fallback = nearestAlive(s, p)
    p = clearance(landed.x, landed.z) < 0.3 ? { x: fallback.x, z: fallback.z } : landed
  }
  // Fold experience into the newest gem at the cap so long runs keep every point.
  if (s.gems.length >= rules.maxGems && !heal) {
    const last = s.gems[s.gems.length - 1]
    if (!last.heal) {
      last.value += value
      return
    }
  }
  s.gems.push({
    id: s.nextId++,
    x: p.x,
    z: p.z,
    value,
    pulled: false,
    pulledBy: -1,
    ...(heal && { heal }),
  })
}

function addEnemy(s: Survival, kind: EnemyKind, p: Point) {
  const minutes = s.tick / 3600
  const stats = enemyStats[kind]
  const toughness = isBoss(kind)
    ? s.endless
      ? 1 + Math.max(0, minutes - 8) * 0.22
      : 1
    : 1 + minutes * 0.26 + minutes ** 2 * 0.045
  const coopScale = 1 + (s.heroes.length - 1) * (isBoss(kind) ? 0.55 : 0.35)
  const hp = stats.hp * toughness * s.difficulty * coopScale
  const target = nearestAlive(s, p)
  const enemy: Enemy = {
    id: s.nextId++,
    kind,
    x: p.x,
    z: p.z,
    hp,
    maxHp: hp,
    vx: 0,
    vz: 0,
    px: 0,
    pz: 0,
    yaw: Math.atan2(target.x - p.x, target.z - p.z),
    bitAt: -999,
    hitAt: -999,
    slipperAt: -999,
    slowUntil: 0,
    attackUntil: 0,
    thinkAt: s.tick + 60 + Math.floor(random(s) * 180),
    moves: 0,
  }
  s.enemies.push(enemy)
  return enemy
}
/** A walkable point outside the camera that the travel field can lead home from. */
export function spawnPoint(s: Survival, radius: number, _flies = false, angle?: number) {
  const alive = aliveHeroes(s)
  const pool = alive.length ? alive : s.heroes
  const anchor = pool[Math.floor(random(s) * pool.length)]
  for (let i = 0; i < 24; i++) {
    const a = angle === undefined || i > 5 ? random(s) * Math.PI * 2 : angle + (random(s) - 0.5) * 0.3
    const d = rules.spawnNear + random(s) * (rules.spawnFar - rules.spawnNear)
    const p = { x: anchor.x + Math.sin(a) * d, z: anchor.z + Math.cos(a) * d }
    if (pool.length > 1 && i < 16) {
      let tooClose = false
      for (const h of pool)
        if (Math.hypot(h.x - p.x, h.z - p.z) < rules.spawnNear - 3) {
          tooClose = true
          break
        }
      if (tooClose) continue
    }
    if (clearance(p.x, p.z) > radius + 0.1 && reachable(s.flow, p, radius)) return p
  }
}
function pickKind(s: Survival) {
  const minutes = s.tick / 3600
  const table = Object.entries(mix) as [keyof typeof mix, [number, number]][]
  const open = table.filter(([, [from]]) => minutes >= from)
  let roll = random(s) * open.reduce((sum, [, [, weight]]) => sum + weight, 0)
  for (const [kind, [, weight]] of open) if ((roll -= weight) < 0) return kind
  return open[0][0]
}
function spawn(s: Survival) {
  const now = s.tick / 60
  const at = (seconds: number) => s.tick === ticks(seconds)
  const boss = s.enemies.some((e) => isBoss(e.kind))
  const pending = (s.pendingSpecials ??= [])
  if (s.endless) {
    if (!boss && !pending.some(isBoss) && s.tick % ticks(rules.endlessBossEvery) === 0)
      pending.push(s.nextBoss ?? 'blacksmith')
  } else {
    if (at(rules.midBossAt)) pending.push('blacksmith')
    if (at(rules.bossAt)) pending.push('boss')
  }
  const endlessEliteTick =
    s.endless &&
    s.tick > ticks(rules.seconds) &&
    (s.tick - ticks(rules.seconds)) % ticks(rules.endlessEliteEvery) === 0
  if (rules.elitesAt.some(at) || endlessEliteTick) pending.push('elite')
  const special = pending[0]
  if (special) {
    const p = spawnPoint(s, enemyStats[special].radius)
    if (p) {
      pending.shift()
      const e = addEnemy(s, special, p)
      e.thinkAt = s.tick + 150
      if (s.endless && isBoss(special)) s.nextBoss = special === 'boss' ? 'blacksmith' : 'boss'
      emit(s, isBoss(special) ? 'boss' : 'elite', p, { kind: special })
    }
  }
  if (now >= 30 && s.tick % ticks(rules.hordeEvery) === 0) {
    const count = Math.min(26, 9 + Math.floor(now / 28))
    const kind = pickKind(s)
    emit(s, 'horde', aliveHeroes(s)[0] ?? s.hero)
    for (let i = 0; i < count && s.enemies.length < rules.maxEnemies; i++) {
      const p = spawnPoint(s, enemyStats[kind].radius, kind === 'flyer', (i * Math.PI * 2) / count)
      if (p) addEnemy(s, kind, p)
    }
  }
  if (s.tick < s.spawnAt) return
  const squadBoost = 1 + (s.heroes.length - 1) * 0.25
  const wanted = Math.min(rules.maxEnemies, (9 + now * 0.27) * squadBoost) * (boss ? 0.55 : 1)
  const short = wanted - s.enemies.length
  s.spawnAt = s.tick + ticks(short > wanted * 0.5 ? 0.22 : 0.7)
  if (short <= 0) return
  const group = Math.min(short, 1 + Math.floor(now / 75) + (s.heroes.length > 1 ? 1 : 0))
  const angle = random(s) * Math.PI * 2
  for (let i = 0; i < group; i++) {
    const kind = pickKind(s)
    const p = spawnPoint(s, enemyStats[kind].radius, kind === 'flyer', angle)
    if (p) addEnemy(s, kind, p)
  }
}

function hurt(s: Survival, h: Survivor, damage: number, from: Point) {
  // A short grace period stops a surrounding pack from landing on one tick.
  if (h.downed || s.tick - h.hurtAt < 18 || s.phase !== 'live') return
  h.hurtAt = s.tick
  h.hp = Math.max(0, h.hp - damage * (0.6 + 0.4 * s.difficulty))
  emit(s, 'hurt', from, { slot: h.slot })
  if (h.hp <= 0) {
    if (s.heroes.length === 1) {
      end(s, 'lost')
    } else {
      h.downed = true
      h.vx = h.vz = 0
      h.reviveProgress = 0
      emit(s, 'down', h, { slot: h.slot })
      if (s.heroes.every((member) => member.downed)) end(s, 'lost')
    }
  }
}
function end(s: Survival, phase: 'won' | 'lost') {
  s.phase = phase
  for (const h of s.heroes) {
    h.choices.length = 0
    h.vx = h.vz = 0
  }
  s.choices = s.hero.choices
  emit(s, 'over', s.hero)
}

function hostileRing(s: Survival, e: Enemy, count: number, speed: number, damage: number, spin = 0) {
  e.attackUntil = s.tick + 34
  emit(s, 'hostile', e, { kind: e.kind })
  for (let i = 0; i < count; i++) {
    const a = spin + (i * Math.PI * 2) / count
    hostile(s, e, Math.sin(a), Math.cos(a), speed, damage)
  }
}
function hostile(s: Survival, e: Enemy, x: number, z: number, speed: number, damage: number) {
  const r = enemyStats[e.kind].radius
  s.hostile.push({
    id: s.nextId++,
    x: e.x + x * r,
    z: e.z + z * r,
    vx: x * speed,
    vz: z * speed,
    damage,
    life: 3.2,
  })
}

const slamRadius = 4.6
export const bossMoves = { slamRadius, dashWidth: 2.3, windup: 62 }
function bossThink(s: Survival, e: Enemy, focus: Survivor) {
  const { move } = e
  if (move) {
    if (move.type === 'slam' && s.tick >= move.at && !move.done) {
      move.done = true
      emit(s, 'slam', move, { size: slamRadius })
      for (const h of s.heroes) {
        if (!h.downed && Math.hypot(h.x - move.x, h.z - move.z) < slamRadius + heroRadius)
          hurt(s, h, 34, move)
      }
      hostileRing(s, e, 14, 5.4, 12, e.moves)
    }
    if (move.type === 'dash' && s.tick === move.at)
      emit(s, 'dash', e, { dx: move.x - e.x, dz: move.z - e.z })
    if (s.tick >= move.until) {
      e.move = undefined
      e.thinkAt = s.tick + (e.hp < e.maxHp / 2 ? 70 : 115)
    }
    return
  }
  if (s.tick < e.thinkAt) return
  const x = focus.x - e.x,
    z = focus.z - e.z,
    d = Math.hypot(x, z)
  if (d > 24) return
  const turn = e.moves++ % 3
  e.attackUntil = s.tick + 130
  if (turn === 2) {
    hostileRing(s, e, 20, 6, 12, s.tick)
    e.thinkAt = s.tick + 90
    return
  }
  const at = s.tick + bossMoves.windup
  if (turn === 0 && d > 4) {
    const length = Math.min(15, d + 4)
    e.move = { type: 'dash', x: e.x + (x / d) * length, z: e.z + (z / d) * length, at, until: at + 42 }
    if (!clearLine(e, e.move, enemyStats[e.kind].radius)) e.move = undefined
  }
  if (!e.move) e.move = { type: 'slam', x: focus.x, z: focus.z, at, until: at + 45 }
  emit(s, 'windup', e, {
    dx: e.move.x - e.x,
    dz: e.move.z - e.z,
    size: e.move.type === 'slam' ? slamRadius : 0,
  })
}

function moveEnemies(s: Survival, grid: Grid) {
  const alive = aliveHeroes(s)
  if (!alive.length) return
  // Read every neighbour before moving or recycling any body.
  const separation = s.enemies.map((e) => {
    const stats = enemyStats[e.kind]
    // Steer apart from neighbours so a pack surrounds instead of stacking.
    let ax = 0,
      az = 0
    if (!isBoss(e.kind))
      for (const other of grid.near(e, stats.radius)) {
        if (other === e) continue
        const ox = e.x - other.x,
          oz = e.z - other.z,
          od = Math.hypot(ox, oz)
        const room = stats.radius + enemyStats[other.kind].radius
        const nx = od > 1e-4 ? ox / od : Math.sin(e.id * 2.4),
          nz = od > 1e-4 ? oz / od : Math.cos(e.id * 2.4)
        const force = 1 - Math.min(1, od / room)
        ax += nx * force
        az += nz * force
      }

    const cap = Math.max(1, Math.hypot(ax, az))
    return { x: ax / cap, z: az / cap }
  })
  let index = 0
  for (const e of s.enemies) {
    const { x: ax, z: az } = separation[index++]

    const stats = enemyStats[e.kind]
    const focus = nearestAlive(s, e)
    let x = focus.x - e.x,
      z = focus.z - e.z
    const d = Math.hypot(x, z) || 1
    if (d > rules.recycleAt) {
      const p = spawnPoint(s, stats.radius, stats.flies)
      if (p) {
        e.move = undefined
        e.moves = e.attackUntil = e.slowUntil = 0
        e.bitAt = -999
        e.thinkAt = s.tick + 150
        const target = nearestAlive(s, p)
        e.yaw = Math.atan2(target.x - p.x, target.z - p.z)
        e.x = p.x
        e.z = p.z
        e.vx = e.vz = e.px = e.pz = 0
      }
      continue
    }
    x /= d
    z /= d
    // Straight chase in the open, the shared travel field around buildings.
    if (!clearLine(e, focus, stats.radius)) {
      const heading = flowHeading(s.flow, e, stats.radius)
      if (heading) ({ x, z } = heading)
      else if (d > stats.radius + heroRadius + 0.8) x = z = 0
    }
    let speed = stats.speed
    if (s.tick < e.slowUntil) speed *= secondary.aura(1).slow
    if (isBoss(e.kind)) {
      bossThink(s, e, focus)
      if (e.move?.type === 'dash' && s.tick >= e.move.at) {
        const left = Math.hypot(e.move.x - e.x, e.move.z - e.z)
        if (left > 0.6) {
          x = (e.move.x - e.x) / left
          z = (e.move.z - e.z) / left
          speed = 24
        } else speed = 0
      } else if (e.move) speed = 0
    } else if (s.tick >= e.thinkAt) {
      if (e.kind === 'elite' && d < 15) {
        hostileRing(s, e, 10, 5, 9, e.moves++ * 0.31)
        e.thinkAt = s.tick + 270
      } else if (e.kind === 'crawler' && d < 11 && clearLine(e, focus)) {
        e.attackUntil = s.tick + 26
        emit(s, 'hostile', e, { kind: e.kind })
        hostile(s, e, (focus.x - e.x) / d, (focus.z - e.z) / d, 5.2, 8)
        e.thinkAt = s.tick + 260
      }
    }
    const contact = d < stats.radius + heroRadius + 0.08
    const drive = contact && !e.move ? 0 : speed
    if (isBoss(e.kind) && ((contact && !e.move) || speed === 0)) e.vx = e.vz = 0
    const ease = e.move?.type === 'dash' ? 0.6 : 0.16
    e.vx += (x * drive + ax * 3.4 - e.vx) * ease
    e.vz += (z * drive + az * 3.4 - e.vz) * ease
    const dx = (e.vx + e.px) * dt,
      dz = (e.vz + e.pz) * dt
    e.px *= 0.86
    e.pz *= 0.86
    const beforeX = e.x,
      beforeZ = e.z
    slide(e, dx, dz, stats.radius)
    const mx = e.x - beforeX,
      mz = e.z - beforeZ
    const bx = dx - mx,
      bz = dz - mz,
      blocked = bx * bx + bz * bz
    if (blocked > 1e-12) {
      const v = Math.max(0, (e.vx * bx + e.vz * bz) / blocked)
      const k = Math.max(0, (e.px * bx + e.pz * bz) / blocked)
      e.vx -= v * bx
      e.vz -= v * bz
      e.px -= k * bx
      e.pz -= k * bz
    }
    if (mx * mx + mz * mz > 0.002 ** 2) {
      const face = Math.atan2(mx, mz)
      e.yaw += Math.atan2(Math.sin(face - e.yaw), Math.cos(face - e.yaw)) * 0.14
    }
    if (s.tick - e.bitAt >= 48) {
      for (const h of alive) {
        if (Math.hypot(h.x - e.x, h.z - e.z) < stats.radius + heroRadius + 0.08) {
          e.bitAt = s.tick
          if (e.attackUntil < s.tick) e.attackUntil = s.tick + 22
          hurt(s, h, stats.damage, e)
          break
        }
      }
    }
  }
}

function targetFor(s: Survival, h: Survivor, range: number) {
  let best: Enemy | undefined
  let near = range
  for (const e of s.enemies) {
    if (e.hp <= 0) continue
    const d = Math.hypot(e.x - h.x, e.z - h.z) - enemyStats[e.kind].radius
    if (d < near && clearLine(h, e, 0.05)) {
      near = d
      best = e
    }
  }
  return best
}
function shoot(
  s: Survival,
  owner: number,
  kind: Shot['kind'],
  p: Point,
  x: number,
  z: number,
  stats: Partial<Shot>,
) {
  s.shots.push({
    id: s.nextId++,
    owner,
    kind,
    x: p.x,
    z: p.z,
    vx: x,
    vz: z,
    damage: 1,
    pierce: 0,
    splash: 0,
    life: 1,
    hits: [],
    target: -1,
    ...stats,
  })
}
function primary(s: Survival, h: Survivor, level: number, grid: Grid) {
  const stats = primaryStats(h.fire, level)
  const blade = h.fire === 'blade'
  const e = targetFor(s, h, blade ? stats.range + 0.9 : stats.range)
  if (!e) return 4
  const d = Math.hypot(e.x - h.x, e.z - h.z) || 1
  h.aimX = (e.x - h.x) / d
  h.aimZ = (e.z - h.z) / d
  h.firedAt = s.tick
  const aim = Math.atan2(h.aimX, h.aimZ)
  const event = { dx: h.aimX, dz: h.aimZ, slot: h.slot }
  if (blade) {
    h.swings++
    if (h.slot === 0) s.swings = h.swings
    emit(s, 'slash', h, { ...event, size: stats.range })
    for (const hit of grid.near(h, stats.range)) {
      const angle = Math.atan2(hit.x - h.x, hit.z - h.z) - aim
      const close = Math.hypot(hit.x - h.x, hit.z - h.z) < 1.2
      if (close || Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < stats.spread / 2)
        if (clearLine(h, hit, 0.05)) strike(s, hit, stats.damage, h, 5, false, h.slot)
    }
    // Every third swing throws the blade's edge down the street.
    if (h.swings % 3 === 0)
      for (let i = 0; i < stats.pellets; i++) {
        const a = aim + (i - (stats.pellets - 1) / 2) * 0.4
        shoot(s, h.slot, 'wave', h, Math.sin(a) * stats.speed, Math.cos(a) * stats.speed, {
          damage: stats.damage * 0.8,
          pierce: stats.pierce,
          life: 0.62,
        })
      }
  } else {
    emit(s, 'fire', h, event)
    const rocket = h.fire === 'RL'
    for (let i = 0; i < stats.pellets; i++) {
      const fan = stats.pellets > 1 ? i / (stats.pellets - 1) - 0.5 : 0
      const wide = h.fire === 'SG' ? stats.spread : 0.13 * stats.pellets
      const a = aim + fan * wide + (random(s) - 0.5) * (h.fire === 'SG' ? 0.06 : stats.spread)
      const muzzle = { x: h.x + Math.sin(a) * 0.5, z: h.z + Math.cos(a) * 0.5 }
      shoot(
        s,
        h.slot,
        rocket ? 'rocket' : 'bullet',
        muzzle,
        Math.sin(a) * stats.speed,
        Math.cos(a) * stats.speed,
        {
          damage: stats.damage,
          pierce: stats.pierce,
          splash: stats.splash,
          life: (stats.range + 2) / stats.speed,
        },
      )
    }
  }
  return ticks(stats.interval * cooldown(s, h.slot))
}
function burst(s: Survival, grid: Grid, p: Point, radius: number, damage: number, push = 3, owner = 0) {
  emit(s, 'burst', p, { size: radius, slot: owner })
  for (const e of grid.near(p, radius)) strike(s, e, damage, p, push, true, owner)
}
function fireWeapons(s: Survival, grid: Grid) {
  for (const h of s.heroes) {
    if (h.downed) continue
    for (const w of weaponsOf(s, h.slot)) {
      if (w.id === 'slippers') {
        const stats = secondary.slippers(w.level)
        for (let i = 0; i < stats.count; i++) {
          const a = slipperAngle(s, w.level, i)
          const p = { x: h.x + Math.sin(a) * stats.radius, z: h.z + Math.cos(a) * stats.radius }
          for (const e of grid.near(p, 0.5))
            if (s.tick - e.slipperAt >= 26) {
              e.slipperAt = s.tick
              strike(s, e, stats.damage, h, 3.4, false, h.slot)
            }
        }
        continue
      }
      if (s.tick < w.readyAt) continue
      let wait = 0
      if (w.id === 'primary') wait = primary(s, h, w.level, grid)
      else if (w.id === 'aura') {
        const stats = secondary.aura(w.level)
        for (const e of grid.near(h, stats.radius)) {
          e.slowUntil = s.tick + 34
          strike(s, e, stats.damage, h, 0, true, h.slot)
        }
        wait = ticks(stats.interval)
      } else if (w.id === 'shock') {
        const stats = secondary.shock(w.level)
        const hit = grid.near(h, stats.radius)
        if (hit.length) {
          emit(s, 'shock', h, { size: stats.radius, slot: h.slot })
          for (const e of hit) strike(s, e, stats.damage, h, 11, true, h.slot)
          wait = ticks(stats.interval * cooldown(s, h.slot))
        } else wait = 8
      } else if (w.id === 'thunder') {
        const stats = secondary.thunder(w.level)
        const near = grid.near(h, 13)
        for (let i = 0; i < stats.count && near.length; i++) {
          const [e] = near.splice(Math.floor(random(s) * near.length), 1)
          const p = { x: e.x, z: e.z }
          emit(s, 'thunder', p, { size: stats.splash, slot: h.slot })
          for (const other of grid.near(p, stats.splash))
            strike(s, other, stats.damage, p, 1, true, h.slot)
          wait = ticks(stats.interval * cooldown(s, h.slot))
        }
        wait ||= 8
      } else if (w.id === 'missile') {
        const stats = secondary.missile(w.level)
        const near = grid.near(h, 17)
        if (near.length) emit(s, 'launch', h, { slot: h.slot })
        for (let i = 0; i < stats.count && near.length; i++) {
          const e = near[Math.floor(random(s) * near.length)]
          const a = random(s) * Math.PI * 2
          shoot(s, h.slot, 'missile', h, Math.sin(a) * 9, Math.cos(a) * 9, {
            damage: stats.damage,
            splash: stats.splash,
            life: 2.4,
            target: e.id,
          })
        }
        wait = near.length ? ticks(stats.interval * cooldown(s, h.slot)) : 8
      }
      w.readyAt = s.tick + Math.max(1, wait)
    }
  }
}

function moveShots(s: Survival, grid: Grid) {
  const flying: Shot[] = []
  for (const shot of s.shots) {
    if (shot.kind === 'missile') {
      const e = s.enemies.find((e) => e.id === shot.target && e.hp > 0)
      if (e) {
        const x = e.x - shot.x,
          z = e.z - shot.z,
          d = Math.hypot(x, z) || 1
        shot.vx += ((x / d) * 17 - shot.vx) * 0.11
        shot.vz += ((z / d) * 17 - shot.vz) * 0.11
      }
    }
    const pieces = Math.max(1, Math.ceil((Math.hypot(shot.vx, shot.vz) * dt) / 0.4))
    let alive = true
    for (let i = 0; i < pieces && alive; i++) {
      shot.x += (shot.vx * dt) / pieces
      shot.z += (shot.vz * dt) / pieces
      const wall = shot.kind !== 'missile' && clearance(shot.x, shot.z) < 0
      const size = shot.kind === 'wave' ? 1.15 : shot.kind === 'bullet' ? 0.16 : 0.3
      const touched = grid.near(shot, size).filter((e) => !shot.hits.includes(e.id))
      if (shot.splash && (wall || touched.length)) {
        burst(s, grid, shot, shot.splash, shot.damage, 3, shot.owner)
        alive = false
      } else if (wall) {
        emit(s, 'hit', shot, { dx: shot.vx, dz: shot.vz, slot: shot.owner })
        alive = false
      }
      if (!shot.splash)
        for (const e of touched) {
          if (!alive) break
          shot.hits.push(e.id)
          strike(s, e, shot.damage, { x: shot.x - shot.vx, z: shot.z - shot.vz }, 2.2, false, shot.owner)
          if (shot.hits.length > shot.pierce) alive = false
        }
    }
    shot.life -= dt
    if (alive && shot.life <= 0 && shot.splash)
      burst(s, grid, shot, shot.splash, shot.damage, 3, shot.owner)
    if (alive && shot.life > 0) flying.push(shot)
  }
  s.shots = flying
  const alive = aliveHeroes(s)
  s.hostile = s.hostile.filter((shot) => {
    shot.x += shot.vx * dt
    shot.z += shot.vz * dt
    shot.life -= dt
    for (const h of alive) {
      if (Math.hypot(shot.x - h.x, shot.z - h.z) < heroRadius + 0.22) {
        hurt(s, h, shot.damage, shot)
        return false
      }
    }
    return shot.life > 0 && clearance(shot.x, shot.z) > -0.1
  })
}

function collect(s: Survival) {
  const alive = aliveHeroes(s)
  if (!alive.length) return
  s.gems = s.gems.filter((gem) => {
    let collector: Survivor | undefined =
      gem.pulled && gem.pulledBy >= 0 && !s.heroes[gem.pulledBy]?.downed
        ? s.heroes[gem.pulledBy]
        : undefined
    if (!collector) {
      let bestD = Infinity
      for (const h of alive) {
        const d = Math.hypot(h.x - gem.x, h.z - gem.z)
        if (d < magnetRadius(s, h.slot) && d < bestD) {
          bestD = d
          collector = h
        }
      }
      if (collector) {
        gem.pulled = true
        gem.pulledBy = collector.slot
      }
    }
    if (!collector) return true
    const x = collector.x - gem.x,
      z = collector.z - gem.z,
      d = Math.hypot(x, z)
    if (d < 0.55) {
      if (gem.heal) {
        collector.hp = Math.min(collector.maxHp, collector.hp + 30)
        // Splash a small heal to alive squadmates on medkit pickup in co-op.
        for (const mate of alive) {
          if (mate !== collector) mate.hp = Math.min(mate.maxHp, mate.hp + 12)
        }
      }
      s.xp += gem.value
      emit(s, 'gem', gem, { size: gem.heal ? 1 : 0, slot: collector.slot })
      return false
    }
    const speed = Math.min(d, 13 * dt)
    gem.x += (x / d) * speed
    gem.z += (z / d) * speed
    return true
  })
  collectLevel(s)
}

function updateRevives(s: Survival) {
  if (s.heroes.length < 2) return
  const alive = aliveHeroes(s)
  for (const h of s.heroes) {
    if (!h.downed) continue
    const rescuer = alive.some((mate) => Math.hypot(mate.x - h.x, mate.z - h.z) <= reviveRadius)
    if (rescuer) {
      h.reviveProgress = Math.min(1, h.reviveProgress + dt / reviveSeconds)
      if (h.reviveProgress >= 1) {
        h.downed = false
        h.reviveProgress = 0
        h.hp = Math.round(h.maxHp * 0.5)
        h.hurtAt = s.tick + 72
        emit(s, 'revive', h, { slot: h.slot })
      }
    } else if (h.reviveProgress > 0) {
      h.reviveProgress = Math.max(0, h.reviveProgress - dt * 0.3)
    }
  }
}

/** Advance one fixed 60 Hz tick. Accepts one Point (solo) or per-slot Point[] (co-op). */
export function stepSurvival(s: Survival, input: Point | readonly Point[]) {
  s.events = []
  if (s.phase !== 'live') return
  s.tick++
  const inputs = Array.isArray(input) ? input : [input]
  for (const h of s.heroes) {
    if (h.downed) {
      h.vx = h.vz = 0
      continue
    }
    const raw = inputs[h.slot] ?? { x: 0, z: 0 }
    let x = Number.isFinite(raw.x) ? raw.x : 0,
      z = Number.isFinite(raw.z) ? raw.z : 0
    const length = Math.hypot(x, z)
    if (length > 1) {
      x /= length
      z /= length
    }
    const speed = moveSpeed(s, h.slot)
    h.vx += (x * speed - h.vx) * 0.28
    h.vz += (z * speed - h.vz) * 0.28
    slide(h, h.vx * dt, h.vz * dt, heroRadius)
    const repair = passive(s, 'repair', h.slot)
    if (repair) h.hp = Math.min(h.maxHp, h.hp + repair * 0.35 * dt)
  }
  updateRevives(s)
  if (s.tick % 12 === 1) {
    const alive = aliveHeroes(s)
    if (alive.length) updateFlow(s.flow, alive)
  }
  spawn(s)
  const grid = new Grid(s.enemies)
  moveEnemies(s, grid)
  if (s.phase !== 'live') return
  fireWeapons(s, grid)
  moveShots(s, grid)
  s.enemies = s.enemies.filter((e) => e.hp > 0)
  if (s.phase !== 'live') return
  if (
    !s.endless &&
    s.tick >= ticks(rules.seconds) &&
    !s.pendingSpecials?.some(isBoss) &&
    !s.enemies.some((e) => isBoss(e.kind))
  ) {
    end(s, 'won')
    return
  }
  collect(s)
}
