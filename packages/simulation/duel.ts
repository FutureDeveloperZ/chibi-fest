import { equip, stats } from './roster.ts'
import { type Cover, emit, finish, type Match, type Player, rules, type Weapon } from './types.ts'

export const duelWeapons: readonly Weapon[] = ['AR', 'SMG', 'SG', 'SR', 'HG']
export const duelRoundSeconds = 60
export const duelBreakTicks = 120

export const duelWeaponNames: Record<Weapon, string> = {
  AR: 'Assault Rifle',
  SMG: 'SMG',
  SG: 'Shotgun',
  SR: 'Sniper',
  HG: 'Pistol',
  MG: 'Machine Gun',
  RL: 'Launcher',
  BLADE: 'Goddeath Blade',
}

export const duelWidth = 44
export const duelDepth = 30

export const duelSpawns = [
  { x: -18.2, z: 0, aimX: 1, aimZ: 0 },
  { x: 18.2, z: 0, aimX: -1, aimZ: 0 },
] as const

export type DuelCoverPiece = Cover & {
  id: string
  kind:
    | 'monument'
    | 'elysionWall'
    | 'missilisWall'
    | 'overpassPier'
    | 'plazaColumn'
    | 'jersey'
    | 'wreck'
    | 'crates'
    | 'drums'
    | 'shelter'
    | 'elysionBlock'
    | 'missilisBlock'
}

/** Single source of truth for Reclamation Overpass collision and 3D prop placement. */
export const duelCover: readonly DuelCoverPiece[] = [
  // C0: Fallen Goddess Plinth (center landmark; blocks direct spawn-to-spawn snipe)
  { id: 'C0', kind: 'monument', x: 0, z: 0, w: 3.6, d: 2.8, h: 1.85 },
  // W1 / E1: Inner Spawn Barricades (Elysion tactical shield wall / Missilis salvage barrier)
  { id: 'W1', kind: 'elysionWall', x: -14.2, z: 0, w: 1.5, d: 4.4, h: 1.7 },
  { id: 'E1', kind: 'missilisWall', x: 14.2, z: 0, w: 1.5, d: 4.4, h: 1.7 },
  // NW1 / NE1: Overpass Bridge Piers (support overhead broken concrete highway arch)
  { id: 'NW1', kind: 'overpassPier', x: -8.6, z: -6.2, w: 2.4, d: 2.4, h: 5.6 },
  { id: 'NE1', kind: 'overpassPier', x: 8.6, z: -6.2, w: 2.4, d: 2.4, h: 5.6 },
  // SW1 / SE1: Plaza Gate Columns
  { id: 'SW1', kind: 'plazaColumn', x: -8.6, z: 6.2, w: 2.4, d: 2.4, h: 3.8 },
  { id: 'SE1', kind: 'plazaColumn', x: 8.6, z: 6.2, w: 2.4, d: 2.4, h: 3.8 },
  // NW2 / NE2: Highway Concrete Jersey Barriers (chest-high crouch cover, 2.5m gap to N0)
  { id: 'NW2', kind: 'jersey', x: -6.2, z: -10.4, w: 3.2, d: 1.3, h: 1.22 },
  { id: 'NE2', kind: 'jersey', x: 6.2, z: -10.4, w: 3.2, d: 1.3, h: 1.22 },
  // N0: Wrecked Highway Sedan Hull
  { id: 'N0', kind: 'wreck', x: 0, z: -11.8, w: 4.2, d: 1.8, h: 1.55 },
  // SW2 / SE2: Supply Crates (West) & Salvage Drums (East) — chest-high crouch cover
  { id: 'SW2', kind: 'crates', x: -12.6, z: 9.6, w: 2.6, d: 1.8, h: 1.24 },
  { id: 'SE2', kind: 'drums', x: 12.6, z: 9.6, w: 2.6, d: 1.8, h: 1.24 },
  // S0: Abandoned Transit Shelter Kiosk
  { id: 'S0', kind: 'shelter', x: 0, z: 10.6, w: 4.8, d: 1.8, h: 1.65 },
  // W2 / E2: North Flank Cover Blocks
  { id: 'W2', kind: 'elysionBlock', x: -15.4, z: -8.8, w: 2.8, d: 1.8, h: 1.6 },
  { id: 'E2', kind: 'missilisBlock', x: 15.4, z: -8.8, w: 2.8, d: 1.8, h: 1.6 },
]

export function duelZone(p: { x: number; z: number }) {
  if (p.x <= -14) return 'Elysion Forward Post'
  if (p.x >= 14) return 'Missilis Salvage Rig'
  if (p.z <= -5.5) return 'Collapsed Highway'
  if (p.z >= 5.5) return 'Service Plaza'
  return 'Fallen Goddess Mid'
}

export function isDuel(s: Pick<Match, 'mode'>) {
  return s.mode === 'duel'
}

export function duelRoundWeapon(seed: number, round: number): Weapon {
  const offset = Math.abs(seed) % duelWeapons.length
  return duelWeapons[(offset + Math.max(0, round - 1)) % duelWeapons.length]
}

function resetDuelPlayer(p: Player, index: number, weapon: Weapon) {
  const spawn = duelSpawns[index % duelSpawns.length]
  p.team = index
  p.deck = 0
  p.x = spawn.x
  p.z = spawn.z
  p.vx = 0
  p.vz = 0
  p.aimX = spawn.aimX
  p.aimZ = spawn.aimZ
  p.pitch = 0
  p.hp = 100
  p.shield = 0
  p.downed = 0
  p.respawn = 0
  p.protection = 0.75
  p.ads = false
  p.crouching = false
  p.walking = false
  p.sprinting = false
  p.exhausted = false
  p.stamina = 100
  p.jumpHeight = 0
  p.jumpVelocity = 0
  p.dash = 0
  p.dashTicks = 0
  p.bash = 0
  p.grenade = 0
  p.cooldown = 0
  p.slow = 0
  p.active = 0
  p.boost = 0
  p.overclock = 0
  p.holster = null
  p.third = null
  p.perks = []
  p.breach = -1
  equip(p, weapon, 0)
  p.reserve = Math.max(stats[weapon].ammo * 6, 30)
}

export function startDuelRound(s: Match) {
  const weapon = duelRoundWeapon(s.seed, s.round)
  s.bullets.length = 0
  s.pickups.length = 0
  s.phase = 'live'
  s.time = duelRoundSeconds
  s.nextSpawn = 0
  for (let i = 0; i < s.players.length; i++) {
    resetDuelPlayer(s.players[i], i, weapon)
  }
  const label = duelWeaponNames[weapon] ?? weapon
  emit(s, 'round', { x: 0, z: 0 }, s.round, -1, `Round ${s.round} • ${label}`)
}

export function setupDuel(s: Match) {
  s.width = duelWidth
  s.depth = duelDepth
  s.cover = duelCover.map(({ x, z, w, d, h }) => ({ x, z, w, d, h }))
  s.stations = []
  s.scores = [0, 0]
  s.round = 1
  startDuelRound(s)
}

function awardDuelRound(s: Match, winnerTeam: number) {
  const safeWinner = winnerTeam === 1 ? 1 : 0
  s.scores[safeWinner]++
  const winnerPlayer = s.players.find((p) => p.team === safeWinner)
  if (winnerPlayer) winnerPlayer.score = s.scores[safeWinner]
  if (s.scores[safeWinner] >= rules.duel.target) {
    finish(s, safeWinner)
    emit(s, 'round', { x: 0, z: 0 }, s.round, safeWinner, `Match Over • ${s.scores[0]}–${s.scores[1]}`)
    return
  }
  s.phase = 'break'
  s.nextSpawn = s.tick + duelBreakTicks
  emit(
    s,
    'round',
    { x: 0, z: 0 },
    s.round,
    safeWinner,
    `Round ${s.round} Won • ${s.scores[0]}–${s.scores[1]}`,
  )
}

export function stepDuel(s: Match) {
  if (s.over) return
  if (s.phase === 'break') {
    if (s.tick >= s.nextSpawn) {
      s.round++
      startDuelRound(s)
    }
    return
  }
  const p0 = s.players[0]
  const p1 = s.players[1]
  if (!p0 || !p1) return
  const dead0 = p0.hp <= 0
  const dead1 = p1.hp <= 0
  if (dead0 || dead1) {
    if (dead0 && dead1) {
      // Simultaneous KO: player with fewer deaths or team 0 tiebreak
      awardDuelRound(s, p0.damageDealt >= p1.damageDealt ? 0 : 1)
    } else {
      awardDuelRound(s, dead0 ? 1 : 0)
    }
    return
  }
  if (s.time <= 0) {
    if (p0.hp !== p1.hp) {
      awardDuelRound(s, p0.hp > p1.hp ? 0 : 1)
    } else {
      const d0 = Math.hypot(p0.x, p0.z)
      const d1 = Math.hypot(p1.x, p1.z)
      awardDuelRound(s, d0 <= d1 ? 0 : 1)
    }
  }
}
