import { clamp, dist, open } from './arena.ts'
import { damage } from './combat.ts'
import { equip, ladder } from './roster.ts'
import { dt, emit, finish, random, type Match, type Player, type Input } from './types.ts'

const duration = 22
const altitude = 60

export function flight(s: Match) {
  s.phase = 'flight'
  for (const p of s.players) {
    p.x = -310
    p.z = 0
    p.height = altitude
    p.ammo = p.maxAmmo = p.reserve = 0
    p.nextThink = 60 + Math.floor((p.team * 0.9 + random(s) * 1.2) * 60)
  }
  // A neutral descent always lands within interaction range of a starter cache.
  for (let x = -310; x <= 310; x += 4) {
    s.pickups.push({ x, z: 1, kind: ladder[Math.floor(random(s) * 6)], cd: 0 })
  }
  const scattered = 525 - s.pickups.length
  for (let i = 0; i < scattered; i++) {
    let x = 0,
      z = 0
    do {
      x = (random(s) - 0.5) * 690
      z = (random(s) - 0.5) * (i < 100 ? 110 : 690)
    } while (!open(s, x, z, 1))
    const kind = (i * 105) % scattered < 105 ? 'ammo' : ladder[Math.floor(random(s) * 6)]
    s.pickups.push({ x, z, kind, cd: 0 })
  }
}

export function descend(s: Match, p: Player, input: Input) {
  const human = p.id < s.humans
  if (p.height === altitude) {
    p.x = -310 + (620 * s.tick) / (duration * 60)
    if (s.tick < duration * 60 && !(human ? input.interact || input.dash : s.tick >= p.nextThink))
      return
    emit(s, 'spawn', p, p.id)
  }
  p.height = p.height <= dt * 10 + 1e-9 ? 0 : p.height - dt * 10
  const dx = human && Number.isFinite(input.x) ? input.x : 0
  const dz = human
    ? Number.isFinite(input.z)
      ? input.z
      : 0
    : ((p.id % 5) - 2) * 0.3 + (p.team % 2 ? 0.35 : -0.35)
  p.x = clamp(p.x + clamp(dx, -1, 1) * dt * 15, -355, 355)
  p.z = clamp(p.z + clamp(dz, -1, 1) * dt * 15, -355, 355)
  if (p.height > 0) return
  for (const c of s.cover)
    if (Math.abs(p.x - c.x) < c.w / 2 + 0.5 && Math.abs(p.z - c.z) < c.d / 2 + 0.5) {
      p.x = c.x + (p.x < c.x ? -1 : 1) * (c.w / 2 + 0.75)
    }
  p.protection = 2
  emit(s, 'spawn', p, p.id)
}

export function loot(s: Match, p: Player, i: Input) {
  if (!i.interact) {
    p.swapLock = false
    return
  }
  if (p.swapLock) return
  let idx = -1,
    best = 2.5
  for (let j = 0; j < s.pickups.length; j++) {
    const q = s.pickups[j]
    if (Math.abs(q.x - p.x) > best || (q.kind === 'ammo' && !p.maxAmmo)) continue
    const d = dist(q, p)
    if (d < best) {
      best = d
      idx = j
    }
  }
  if (idx < 0) return
  const q = s.pickups[idx]
  if (q.kind === 'ammo') p.reserve += p.maxAmmo * 2
  else if (
    q.kind === 'double' ||
    q.kind === 'repair' ||
    q.kind === 'purge' ||
    q.kind === 'shield' ||
    q.kind === 'medkit' ||
    q.kind === 'overclock'
  )
    return
  else {
    if (p.maxAmmo) s.pickups.push({ x: p.x, z: p.z, kind: p.weapon, cd: 0 })
    equip(p, q.kind)
    p.reserve = p.maxAmmo * 3
  }
  p.swapLock = true
  s.pickups.splice(idx, 1)
  emit(s, 'pickup', p, p.id)
}

export function circle(s: Match) {
  if (s.tick >= 60 * duration) s.phase = 'live'
  s.radius = 360 * clamp((s.time - 8) / 250, 0, 1)
  const teams = new Set<number>()
  const alive: number[] = []
  for (const p of s.players) {
    if (!p.hp) continue
    if (s.tick % 30 === 0 && Math.hypot(p.x, p.z) > s.radius) damage(s, p, s.radius < 50 ? 12 : 4)
    if (p.hp > 0) {
      teams.add(p.team)
      alive[p.team] = (alive[p.team] ?? 0) + 1
    }
  }
  for (let i = 0; i < s.scores.length; i++) s.scores[i] = alive[i] ?? 0
  if (teams.size <= 1) finish(s, teams.values().next().value ?? -1)
  else if (!s.time) finish(s, -1)
}
