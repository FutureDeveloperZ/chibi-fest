import { clear, dist, waypoint } from './arena.ts'
import { stats } from './roster.ts'
import { type Input, type Match, type Player, random } from './types.ts'
import type { WeaponDefinition } from './weapons.ts'

/** Minimal AI for the development-only friendly practice survivor bot (F10). */
export function think(s: Match, p: Player): Input {
  if (s.tick > 1 && (s.tick + p.id) % 10) return p.intent
  let best = Infinity,
    foe: Player | undefined
  for (const q of s.players) {
    if (q.hp <= 0 || q.team === p.team) continue
    const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2
    if (d < best) {
      best = d
      foe = q
    }
  }
  const target = foe ?? { x: 0, z: 0 }
  const next = waypoint(s, p, target)
  const direction = Math.atan2(next.z - p.z, next.x - p.x)
  let x = Math.cos(direction),
    z = Math.sin(direction),
    fire = false
  const profile: WeaponDefinition = stats[p.weapon]
  let aim = direction
  if (foe) {
    const d = dist(foe, p)
    const lead = (d / profile.speed) * (0.15 + 0.2 * s.difficulty)
    const jitter = (random(s) - 0.5) * (0.36 - 0.075 * s.difficulty)
    aim = Math.atan2(foe.z - p.z + foe.vz * lead, foe.x - p.x + foe.vx * lead) + jitter
    fire = d < (profile.falloff?.end ?? profile.range) * 0.98 && clear(s, p, foe)
  }
  if (dist(p, target) < 0.65) x = z = 0
  p.intent = {
    x,
    z,
    fire,
    pitch: foe
      ? Math.atan2(foe.jumpHeight + (foe.crouching ? 0.69 : 1.04) - p.jumpHeight - 1.42, dist(p, foe))
      : 0,
    aimX: Math.cos(aim),
    aimZ: Math.sin(aim),
    skill: fire && s.difficulty >= 1 && p.burst >= 100,
    grenade: fire && s.difficulty > 1 && best < 125 && best > 42,
    reload: !fire && p.ammo < p.maxAmmo * 0.4,
  }
  return p.intent
}
