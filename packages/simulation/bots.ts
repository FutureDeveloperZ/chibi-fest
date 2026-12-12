import { clear, dist, waypoint } from './arena.ts'
import { random, type Point, type Match, type Player, type Input } from './types.ts'
import { stats } from './roster.ts'

function goal(s: Match, p: Player, foe: Player | undefined): Point {
  if (s.mode === 'cube_chase') {
    if (s.cube.owner === -1) return s.cube
    if (s.cube.owner !== p.id && (!foe || dist(p, s.cube) > 8)) return s.cube
  }
  if (s.mode === 'strike') {
    if (s.phase === 'planted' || (p.team === 1 && s.cube.owner === -1)) return s.cube
    if (s.cube.owner === p.id || !foe) return s.sites[s.round % 2]
  }
  if (s.mode === 'royale') {
    if (Math.hypot(p.x, p.z) > s.radius - 15) return { x: 0, z: 0 }
    if (!p.maxAmmo || (!p.ammo && !p.reserve)) {
      let best = Infinity,
        target: Point | undefined
      for (const loot of s.pickups)
        if (!loot.cd && loot.kind !== 'ammo') {
          const d = dist(loot, p)
          if (d < best) {
            best = d
            target = loot
          }
        }
      if (target) return target
    }
    if (!foe || dist(p, foe) > 40) return { x: 0, z: 0 }
  }
  if (s.mode !== 'zombies' && s.mode !== 'royale' && p.hp < 45)
    for (const item of s.pickups)
      if (!item.cd && item.kind === 'medkit' && dist(item, p) < 11) return item
  return foe ?? { x: 0, z: 0 }
}

export function think(s: Match, p: Player): Input {
  const interval = s.mode === 'royale' ? 15 : s.mode === 'zombies' ? 10 : 10 - s.difficulty
  if (s.tick > 1 && (s.tick + p.id) % interval) return p.intent
  let best = Infinity,
    foe: Player | undefined
  for (const q of s.players) {
    if (q.hp <= 0 || q.team === p.team || q.height) continue
    const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2
    if (d >= best) continue
    const score = d * (q.id === s.cube.owner ? 0.55 : 1)
    if (score < best) {
      best = score
      foe = q
    }
  }
  const target = goal(s, p, foe)
  const next = waypoint(s, p, target)
  const direction = Math.atan2(next.z - p.z, next.x - p.x)
  let x = Math.cos(direction),
    z = Math.sin(direction),
    fire = false
  const profile = stats[p.weapon]
  let aim = direction
  if (foe) {
    const d = dist(foe, p)
    const lead = (d / profile.speed) * (0.15 + 0.2 * s.difficulty)
    const jitter = (random(s) - 0.5) * (0.36 - 0.075 * s.difficulty)
    aim = Math.atan2(foe.z - p.z + foe.vz * lead, foe.x - p.x + foe.vx * lead) + jitter
    fire = d < profile.range * 0.98 && clear(s, p, foe)
    if (s.mode !== 'zombies' && fire && target === foe && d < profile.range * 0.52) {
      const sign = Math.sin((s.tick / 60) * 2 + p.id) > 0 ? 1 : -1
      const drift = d < 4 || p.id === s.cube.owner ? -0.75 : 0.14
      x = Math.cos(aim) * drift - Math.sin(aim) * sign * 0.72
      z = Math.sin(aim) * drift + Math.cos(aim) * sign * 0.72
    }
  }
  if (dist(p, target) < 0.65) x = z = 0
  const interact =
    s.mode === 'strike' || (s.mode === 'royale' && (!p.maxAmmo || (!p.ammo && !p.reserve)))
  p.intent = {
    x,
    z,
    fire,
    pitch: foe
      ? Math.atan2(
          foe.jumpHeight + (foe.crouching ? 0.69 : 1.04) - p.jumpHeight - 1.42,
          dist(p, foe),
        )
      : 0,
    aimX: Math.cos(aim),
    aimZ: Math.sin(aim),
    interact,
    skill: fire && s.difficulty >= 1 && p.burst >= 100,
    grenade: fire && s.difficulty > 1 && best < 125 && best > 42,
    reload: !fire && p.ammo < p.maxAmmo * 0.4,
    dash: s.mode !== 'zombies' && !p.dash && random(s) < 0.024 * s.difficulty,
  }
  return p.intent
}
