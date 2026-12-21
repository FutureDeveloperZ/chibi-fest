import { clear, dist } from './arena.ts'
import { isCoin } from './coin.ts'
import { damage } from './combat.ts'
import { powerName } from './kino.ts'
import { equip, stats } from './roster.ts'
import { emit, type Match, type Player, random, type Station, type Weapon } from './types.ts'

export function giveWeapon(p: Player, w: Weapon) {
  const old = {
    weapon: p.weapon,
    ammo: p.ammo,
    reserve: p.reserve,
    upgraded: p.upgraded,
  }
  if (!p.holster) p.holster = old
  else if (p.perks?.includes('Mule Kick') && !p.third) p.third = old
  equip(p, w)
  p.reserve = p.maxAmmo * 3
}
function pad(s: Match) {
  return s.stations.find((q) => q.device === 'pad')!
}
export function devicePrompt(s: Match, p: Player, q: Station) {
  const hint = (label: string, locked = false) => ({ label, locked })
  if (q.device === 'box' || q.device === 'exit') return hint(q.name!)
  if (
    q.name !== 'Quick Revive' &&
    !s.stations.find((a) => a.name === powerName || a.device === 'power')?.open
  )
    return hint(isCoin(s) ? 'Restore substation power' : 'Turn on stage power first', true)
  if (q.device === 'perk' && p.perks?.includes(q.name!)) return hint(q.name + ' owned', true)
  if (q.device === 'pad' || q.device === 'link') {
    const stage = pad(s)
    if ((stage.until ?? 0) > s.tick)
      return hint('Recharging · ' + Math.ceil((stage.until! - s.tick) / 60) + 's', true)
    if (q.device === 'link')
      return stage.linked
        ? hint('Linked · Return to stage', true)
        : stage.uses
          ? hint('Link teleporter')
          : hint('Activate stage pad first', true)
    return stage.linked
      ? hint('Teleport to projector booth')
      : stage.uses
        ? hint('Link at lobby pad', true)
        : hint('Activate stage pad')
  }
  if (q.device === 'trap' && q.gate !== undefined && !s.stations[q.gate]?.open)
    return hint('Open doorway first', true)
  if ((q.until ?? 0) > s.tick)
    return hint(q.name + ' active · ' + Math.ceil((q.until! - s.tick) / 60) + 's', true)
  if ((q.cooldownUntil ?? 0) > s.tick)
    return hint(q.name + ' cooling · ' + Math.ceil((q.cooldownUntil! - s.tick) / 60) + 's', true)
  return hint(q.name!)
}
function travel(p: Player, boothUntil = 0) {
  Object.assign(p, {
    x: 0,
    z: boothUntil ? -30 : 15,
    boothUntil,
    deck: 0,
    vx: 0,
    vz: 0,
    protection: 2,
  })
}
export function useDevice(s: Match, p: Player, q: Station) {
  if (p.points < q.cost) return
  const stage = pad(s)
  if (
    q.device !== 'box' &&
    q.device !== 'exit' &&
    q.name !== 'Quick Revive' &&
    !s.stations.find((a) => a.name === powerName || a.device === 'power')?.open
  )
    return
  let message = q.name
  switch (q.device) {
    case 'perk':
      if (p.perks?.includes(q.name!)) return
      p.perks = [...(p.perks ?? []), q.name!]
      if (q.name === 'Juggernog') p.hp = 250
      break
    case 'box': {
      const pool = (Object.keys(stats) as Weapon[]).filter(
        (w) => ![p.weapon, p.holster?.weapon, p.third?.weapon].includes(w),
      )
      const w = pool[Math.floor(random(s) * pool.length)]
      giveWeapon(p, w)
      q.openedAt = s.tick
      message = 'Mystery Box • ' + w
      q.uses = (q.uses ?? 0) + 1
      if (!isCoin(s) && q.uses >= 5) {
        const others = s.stations.filter((a) => a.device === 'box' && a !== q)
        others[Math.floor(random(s) * others.length)].open = false
        q.open = true
        q.uses = 0
        message += ' • Box moved'
      }
      break
    }
    case 'link':
      if (!stage.uses || stage.linked) return
      stage.linked = true
      message = 'Linked • Return to stage'
      break
    case 'pad':
      if ((stage.until ?? 0) > s.tick) return
      if (!stage.linked) {
        stage.uses = 1
        message = 'Link at lobby pad'
        break
      }
      stage.uses = 0
      stage.linked = false
      stage.until = s.tick + 3600
      for (const ally of s.players)
        if (!ally.team && ally.hp && dist(ally, q) <= 2.65) travel(ally, s.tick + 1800)
      message = 'Projector booth • 30s'
      break
    case 'exit':
      travel(p)
      break
    case 'trap':
    case 'turret':
      if (q.device === 'trap' && q.gate !== undefined && !s.stations[q.gate]?.open) return
      if ((q.until ?? 0) > s.tick || (q.cooldownUntil ?? 0) > s.tick) return
      q.openedAt = s.tick
      q.target = undefined
      q.until = s.tick + 1800
      q.cooldownUntil = q.until + 2700
      break
    default:
      return
  }
  p.points -= q.cost
  const event = emit(s, 'interact', q, p.id, -1, message)
  if (q.device === 'box' || q.device === 'perk' || q.device === 'link') event.cue = q.device
  if (q.device === 'pad') event.cue = stage.uses ? 'link' : 'teleport'
  if (q.device === 'exit') event.cue = 'teleport'
}
export function tickKino(s: Match) {
  for (const p of s.players) if (p.boothUntil && p.boothUntil <= s.tick) travel(p)
  for (const q of s.stations) {
    if (!q.until || q.until <= s.tick) {
      if (q.target) q.target = undefined
      continue
    }
    const turret = q.device === 'turret'
    if (turret) {
      if (s.tick % 12 !== 0) continue
      let best: Player | undefined
      let bestD = 14
      for (const enemy of s.players) {
        if (!enemy.team || !enemy.hp || enemy.breach >= 0) continue
        if (Math.abs((q.deck ?? 0) - enemy.deck) > 3.6) continue
        const d = dist(q, enemy)
        if (d > bestD || !clear(s, q, enemy)) continue
        best = enemy
        bestD = d
      }
      if (!best) continue
      q.target = { x: best.x, y: (best.deck ?? 0) + 1.05, z: best.z, tick: s.tick }
      emit(s, 'fire', q, -1)
      emit(s, 'impact', { x: best.x, z: best.z }, -1, best.id, undefined, (best.deck ?? 0) + 1.05)
      damage(s, best, 45)
      continue
    }
    if (q.device !== 'trap') continue
    for (const enemy of s.players) {
      if (!enemy.team || !enemy.hp || enemy.breach >= 0) continue
      if (Math.abs((q.deck ?? 0) - enemy.deck) > 1.4) continue
      if (q.zone) {
        if (Math.abs(enemy.x - q.zone.x) > q.zone.w / 2 || Math.abs(enemy.z - q.zone.z) > q.zone.d / 2)
          continue
      } else if (dist(q, enemy) > 3.2 || !clear(s, q, enemy)) {
        continue
      }
      emit(s, 'impact', { x: enemy.x, z: enemy.z }, -1, enemy.id, undefined, enemy.deck + 1.0)
      damage(s, enemy, enemy.hp + enemy.shield)
    }
  }
}
