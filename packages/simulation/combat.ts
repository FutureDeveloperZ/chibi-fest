import { clearRevive, rescue } from './revive.ts'
import { isCoin } from './coin.ts'
import { dropKinds } from './drops.ts'
import { dt, emit, random, type Match, type Player, type Bullet, type Input } from './types.ts'
import { sceneryContact, actorContact } from './contacts.ts'
import { gunBash } from './weapons.ts'
import { sight, clear, dist, slide, clamp } from './arena.ts'
import { damageMultiplier, reloadTime, equip, ladder, roles, stats } from './roster.ts'

import { elimination, recordHit } from './scoring.ts'
function charge(p: Player, amount: number) {
  p.burst = Math.min(100, p.burst + amount)
  p.skill = (100 - p.burst) / 1.8
}

export function damage(
  s: Match,
  victim: Player,
  amount: number,
  source?: Player,
  impactY?: number,
  abilityPower = amount,
) {
  if (victim.hp <= 0 || victim.downed || victim.protection > 0 || victim.height > 0) return
  const dealt = Math.min(amount, victim.hp + victim.shield)
  const absorbed = Math.min(victim.shield, amount)
  victim.shield -= absorbed
  victim.hp = Math.max(0, victim.hp + absorbed - amount)
  charge(victim, abilityPower * 0.2)
  if (source) {
    recordHit(s, source, victim, dealt)
    charge(source, abilityPower * 0.45)
    if (source.active > 0 && source.role === 3 && source.hp > 0 && !source.downed)
      source.hp = Math.min(
        source.perks?.includes('Juggernog') ? 250 : 100,
        source.hp + abilityPower * 0.25,
      )
    if (s.mode === 'zombies' && !source.team)
      source.points += (victim.hp > 0 ? 5 : 60) * (s.double ? 2 : 1)
  }
  emit(s, 'hit', victim, source?.id ?? -1, victim.id, undefined, impactY)
  if (victim.hp > 0) return
  const coOp = s.mode === 'zombies' && s.humans > 1 && !victim.team
  if (!coOp && victim.perks?.includes('Quick Revive')) {
    victim.perks = victim.perks.filter((name) => name !== 'Quick Revive')
    victim.hp = victim.perks.includes('Juggernog') ? 250 : 100
    victim.protection = 4
    emit(s, 'interact', victim, victim.id, -1, 'Quick Revive')
    return
  }
  if (victim.perks) {
    victim.perks = []
    victim.third = null
  }
  if (coOp) {
    Object.assign(victim, {
      hp: 1, downed: rescue.bleedSeconds, vx: 0, vz: 0, dashTicks: 0,
      sprinting: false, crouching: true, ads: false, interacting: 0, bash: 0, active: 0,
    })
    clearRevive(victim)
    emit(s, 'interact', victim, victim.id, -1, 'Downed')
    return
  }
  defeat(s, victim, source)
}

export function defeat(s: Match, victim: Player, source?: Player) {
  victim.hp = victim.downed = 0
  clearRevive(victim)
  victim.deaths++
  victim.vx = victim.vz = victim.dashTicks = 0
  victim.respawn = s.mode === 'strike' || s.mode === 'royale' || s.mode === 'zombies' ? 0 : 4
  if (s.cube.owner === victim.id)
    Object.assign(s.cube, { owner: -1, x: victim.x, z: victim.z, ticks: 0 })
  if (s.mode === 'royale' && victim.maxAmmo)
    s.pickups.push({ kind: victim.weapon, x: victim.x, z: victim.z, cd: 0 })
  const message = elimination(s, victim, source)
  emit(s, 'death', victim, victim.id, source?.id ?? -1, message)
  if (!source) return
  charge(source, 18)
  if (s.mode === 'strike') {
    const bounty =
      source.weapon === 'SMG' ? 600 : source.weapon === 'SG' ? 900 : source.weapon === 'SR' ? 100 : 300
    source.points = Math.min(16000, source.points + bounty)
  }
  if (s.mode === 'zombies' && victim.team && source.kills % 16 === 0) {
    const q = s.stations[victim.breach]
    const pos = q?.normal ? { x: q.x + q.normal.x, z: q.z + q.normal.z } : victim
    s.pickups.push({
      kind: dropKinds[(source.kills / 16 - 1) % dropKinds.length],
      x: pos.x,
      z: pos.z,
      deck: victim.deck,
      cd: 0,
    })
  }
  if (s.mode !== 'cube_chase') {
    source.score++
    if (s.mode !== 'strike' && s.mode !== 'royale') s.scores[source.team]++
  }
  if (s.mode === 'gun_game' && source.kills % 2 === 0)
    equip(source, ladder[Math.min(5, source.kills / 2)])
}

function launch(
  s: Match,
  p: Player,
  count: number,
  spread: number,
  power: number,
  speed: number,
  range: number,
  splash = 0,
  pierce = 1,
  kind: Bullet['kind'] = p.weapon,
) {
  const angle = Math.atan2(p.aimZ, p.aimX)
  const fps = s.mode === 'royale' || s.mode === 'zombies' || s.mode === 'strike'
  const y = fps ? (p.downed ? rescue.eye : 1.42 - (p.crouching ? 0.48 : 0)) + p.jumpHeight : 0.85
  if (p.ads) spread *= 0.4
  const boost = (p.boost ? 1.2 : 1) * (p.overclock ? 1.25 : 1) * (s.chains[p.team].active ? 1.3 : 1)
  for (let i = 0; i < count; i++) {
    let a = angle + spread * (count > 1 ? i / (count - 1) - 0.5 : random(s) - 0.5)
    let pitch = p.pitch
    if (count > 1 && kind !== 'pulse') {
      // Weapon pellets scatter across a round cone. Skill pulses keep their deliberate fan.
      const radius = (spread / 2) * Math.sqrt(random(s)),
        theta = random(s) * Math.PI * 2
      a = angle + radius * Math.cos(theta)
      pitch += radius * Math.sin(theta)
    }
    const horizontal = speed * Math.cos(pitch)
    const vy = speed * Math.sin(pitch)
    s.bullets.push({
      deck: s.mode === 'zombies' ? 0 : p.deck,
      x: p.x,
      z: p.z,
      y: y + (s.mode === 'zombies' ? p.deck : 0),
      vy,
      id: s.nextBullet++,
      owner: p.id,
      kind,
      power: power * boost,
      purgeShot: s.mode === 'zombies' && s.purge > 0 && kind !== 'pulse',
      vx: Math.cos(a) * horizontal,
      vz: Math.sin(a) * horizontal,
      life: range / speed,
      splash,
      hits: [],
      pierce,
    })
  }
  const event = emit(s, 'fire', p, p.id, -1, undefined, y)
  if (kind !== 'pulse') event.weapon = kind
}

function burst(s: Match, p: Player) {
  p.burst = 0
  p.skill = 100 / 1.8
  p.active = 6
  p.protection = Math.max(0.35, p.protection)
  emit(s, 'skill', p, p.id, -1, roles[p.role][3])
  if (p.role === 0 || p.role === 3 || p.role === 4) {
    p.reload = 0
    p.ammo = p.maxAmmo
  }
  switch (p.role) {
    case 0:
      launch(s, p, 3, 0.18, 38, 29, 28, 2, 2, 'pulse')
      break
    case 1:
      launch(s, p, 10, 0.52, 9, 25, 14)
      for (const q of s.players) if (q.team === p.team) q.boost = 6
      break
    case 2:
      launch(s, p, 3, 0.36, 38, 17, 10.5, 2.6, 1, 'pulse')
      for (const q of s.players)
        if (q.team === p.team && !q.downed && dist(p, q) < 11) q.shield = Math.min(75, q.shield + 45)
      break
    case 3:
      p.shield = Math.min(75, p.shield + 25)
      p.spin = 1
      break
    case 4:
      p.shield = Math.min(75, p.shield + 50)
      p.empowered = 3
      break
    case 5:
      emit(s, 'blast', p, p.id)
      for (const q of s.players) {
        if (q.team === p.team && q.hp > 0 && !q.downed && dist(q, p) < 11)
          q.hp = Math.min(q.perks?.includes('Juggernog') ? 250 : 100, q.hp + 45)
        if (q.team !== p.team && dist(q, p) < 6.5) {
          q.slow = 4
          damage(s, q, 28, p)
        }
      }
      break
  }
  const chain = s.chains[p.team]
  const stage = roles[p.role][2]
  if (chain.window && chain.stage !== stage) {
    chain.active = 8
    chain.window = 0
    emit(s, 'burst', p, p.id, -1, 'Full Burst!')
  } else {
    chain.window = 14
    chain.stage = stage
  }
}

function bash(s: Match, p: Player) {
  p.bash = gunBash.recovery
  p.protection = 0
  let target: Player | undefined
  let nearest = gunBash.reach
  for (const q of s.players) {
    if (!q.team || !q.hp || q.protection || Math.abs(q.deck - p.deck) > 0.75) continue
    const distance = dist(p, q)
    if (distance > nearest || (q.x - p.x) * p.aimX + (q.z - p.z) * p.aimZ < distance * gunBash.minDot)
      continue
    if (!sight(s, p, q, 1)) continue
    nearest = distance
    target = q
  }
  if (target) damage(s, target, s.purge ? target.hp + target.shield : gunBash.damage, p, 1, 12)
}

export function attack(s: Match, p: Player, input: Input) {
  charge(p, 1.8 * dt)
  if (s.mode === 'zombies' && !p.team && !p.downed) {
    if (p.bash) return
    if (input.bash && !p.cooldown) return bash(s, p)
  }
  if (!p.downed && input.skill && p.burst >= 100 && s.mode !== 'strike' && s.mode !== 'royale') burst(s, p)
  if (!p.downed && input.grenade && !p.grenade && s.mode !== 'instagib' && s.mode !== 'royale') {
    launch(s, p, 1, 0, 48, 19, 10, 3.25, 1, 'pulse')
    p.grenade = 8
    p.protection = 0
  }
  const spec = stats[p.weapon]
  const limited = s.mode === 'zombies' || s.mode === 'royale'
  if (p.reload > 0) {
    p.reload = Math.max(0, p.reload - dt)
    if (!p.reload) {
      const amount = Math.min(p.maxAmmo - p.ammo, limited ? p.reserve : p.maxAmmo)
      p.ammo += amount
      if (limited) p.reserve -= amount
    }
    return
  }
  if ((input.reload || !p.ammo) && p.ammo < p.maxAmmo && (!limited || p.reserve > 0)) {
    p.reload = reloadTime(p)
    emit(s, 'reload', p, p.id)
    return
  }
  p.spin = clamp(p.spin + (input.fire ? 1.45 : -2.4) * dt, 0, 1)
  if (!input.fire || p.cooldown || !p.ammo) return
  const w = p.weapon
  const instant = s.mode === 'instagib'
  const base = s.mode === 'zombies' ? spec.zombies.damage : spec.damage
  const power = instant ? 1000 : base * damageMultiplier(p.upgraded) * (p.empowered ? 2 : 1)
  launch(
    s,
    p,
    spec.pellets,
    spec.spread,
    power,
    s.mode === 'zombies' && spec.flight === 'instant' ? spec.range / dt : spec.speed,
    spec.range,
    spec.splash,
    spec.pierce,
  )
  if (p.empowered) p.empowered--
  if (s.mode !== 'instagib' && !(p.role === 3 && p.active)) p.ammo--
  p.cooldown =
    (p.perks?.includes('Double Tap') ? 0.75 : 1) *
    (spec.delay - (w === 'MG' ? 0.095 * p.spin : 0)) *
    (p.active && p.role === 0 ? 0.72 : 1) *
    (s.chains[p.team].active ? 0.8 : 1)
  p.protection = 0
}

function projectileDamage(
  s: Match,
  p: Player,
  b: Bullet,
  target: Player,
  power: number,
  impactY?: number,
) {
  if (s.mode !== 'zombies' || b.kind === 'pulse') return damage(s, target, power, p, impactY)
  const gun = stats[b.kind]
  // Contact height is already deck-relative. Splash has no head contact.
  const head = impactY !== undefined && impactY - target.jumpHeight >= (target.crouching ? 0.86 : 1.25)
  const amount = b.purgeShot
    ? target.hp + target.shield
    : power * (head ? gun.zombies.headMultiplier : 1)
  // Preserve skill charge and support healing on their original per-weapon scale.
  damage(s, target, amount, p, impactY, (power * gun.damage) / gun.zombies.damage)
}

function blast(s: Match, p: Player, b: Bullet) {
  const event = emit(s, 'blast', b, p.id, -1, undefined, b.y)
  if (b.kind === 'RL') event.weapon = b.kind
  for (const q of s.players) {
    if (
      (!isCoin(s) && Math.abs(q.deck - (b.deck ?? 0)) > 3.2) ||
      q.team === p.team ||
      q.hp <= 0 ||
      b.hits.includes(q.id)
    )
      continue
    const d = Math.hypot(dist(q, b), b.y - 0.85 - q.jumpHeight - (s.mode === 'zombies' ? q.deck : 0))
    if (d > b.splash || !clear(s, b, q)) continue
    projectileDamage(s, p, b, q, b.power * (1 - (0.6 * d) / b.splash))
  }
}

/** Process contacts in distance order so a far model cannot mask a near one. */
export function projectiles(s: Match) {
  let keep = 0
  const fps = s.mode === 'strike' || s.mode === 'zombies' || s.mode === 'royale'
  for (const b of s.bullets) {
    const p = s.players[b.owner],
      duration = Math.min(b.life, dt)
    const wall = sceneryContact(s, b, duration)
    let travel = Math.min(wall, 1)
    while (b.pierce) {
      let target: Player | undefined,
        first = wall
      for (const q of s.players) {
        if (
          (!isCoin(s) && Math.abs(q.deck - (b.deck ?? 0)) > 3.2) ||
          q.team === p.team ||
          !q.hp ||
          q.height ||
          q.protection ||
          b.hits.includes(q.id)
        )
          continue
        const t = actorContact(b, q, fps ? 0.48 : 0.64, duration, s.mode === 'zombies' ? q.deck : 0)
        if (t < first) {
          first = t
          target = q
        }
      }
      if (!target) break
      projectileDamage(
        s,
        p,
        b,
        target,
        b.power,
        b.y + b.vy * duration * first - (s.mode === 'zombies' ? target.deck : 0),
      )
      b.hits.push(target.id)
      const push = b.kind === 'SG' ? 0.15 : b.kind === 'SR' ? 0.35 : b.kind === 'RL' ? 0.65 : 0
      const pushTime =
        b.kind === 'pulse'
          ? duration
          : Math.min(duration, (dt * stats[b.kind].speed) / Math.hypot(b.vx, b.vy, b.vz))
      if (push && target.hp > 0 && target.breach < 0)
        slide(s, target, b.vx * pushTime * push, b.vz * pushTime * push)
      if (!--b.pierce) travel = first
    }
    b.x += b.vx * duration * travel
    b.z += b.vz * duration * travel
    b.y += b.vy * duration * travel
    if (b.kind === 'RL') b.vy -= 2.4 * duration
    b.life -= duration
    if (Number.isFinite(wall) && b.pierce && fps) {
      const impact = emit(s, 'impact', b, b.owner, -1, undefined, b.y)
      if (b.kind !== 'pulse' && b.kind !== 'RL') {
        impact.direction = [b.vx, b.vy, b.vz]
        impact.weapon = b.kind
      }
    }
    if (Number.isFinite(wall) || b.life <= 0 || !b.pierce) {
      if (b.splash) blast(s, p, b)
    } else s.bullets[keep++] = b
  }
  s.bullets.length = keep
}
