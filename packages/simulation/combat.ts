import { clamp, clear, dist, sight, slide } from './arena.ts'
import { isCoin } from './coin.ts'
import { actorContact, sceneryContact } from './contacts.ts'
import { dropKinds } from './drops.ts'
import { clearRevive, rescue } from './revive.ts'
import { damageMultiplier, reloadTime, roles, stats } from './roster.ts'
import { elimination, recordHit } from './scoring.ts'
import { type Bullet, dt, emit, type Input, type Match, type Player, random } from './types.ts'
import { bladeSwing, damageAt, duelDamage, gunBash } from './weapons.ts'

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
  meta?: { head?: boolean; melee?: boolean; direction?: [number, number, number] },
) {
  if (victim.hp <= 0 || victim.downed || victim.protection > 0) return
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
    if (!source.team) {
      const hitPts = meta?.melee || meta?.head ? 10 : 5
      const killPts = meta?.melee ? 130 : meta?.head ? 100 : 60
      source.points += (victim.hp > 0 ? hitPts : killPts) * (s.double ? 2 : 1)
    }
  }
  const hit = emit(s, 'hit', victim, source?.id ?? -1, victim.id, undefined, impactY)
  if (meta?.head) hit.head = true
  if (meta?.direction) hit.direction = meta.direction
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
      hp: 1,
      downed: rescue.bleedSeconds,
      vx: 0,
      vz: 0,
      dashTicks: 0,
      sprinting: false,
      crouching: true,
      ads: false,
      interacting: 0,
      bash: 0,
      active: 0,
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
  victim.respawn = 0
  const message = elimination(s, victim, source)
  emit(s, 'death', victim, victim.id, source?.id ?? -1, message)
  if (!source) return
  charge(source, 18)
  if (s.mode === 'duel') return
  if (victim.team && source.kills % 16 === 0) {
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
  source.score++
  s.scores[source.team]++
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
  const y = (p.downed ? rescue.eye : 1.42 - (p.crouching ? 0.48 : 0)) + p.jumpHeight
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
      deck: 0,
      x: p.x,
      z: p.z,
      y: y + p.deck,
      vy,
      id: s.nextBullet++,
      owner: p.id,
      kind,
      power: power * boost,
      purgeShot: s.purge > 0 && kind !== 'pulse',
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
  p.reload = 0
  p.protection = 0
  let target: Player | undefined
  let nearest = gunBash.reach
  for (const q of s.players) {
    if (q.team === p.team || !q.hp || q.protection || Math.abs(q.deck - p.deck) > 0.75) continue
    const distance = dist(p, q)
    if (distance > nearest || (q.x - p.x) * p.aimX + (q.z - p.z) * p.aimZ < distance * gunBash.minDot)
      continue
    if (!sight(s, p, q, 1)) continue
    nearest = distance
    target = q
  }
  if (!target) return
  const power = s.mode === 'duel' ? duelDamage.bash : gunBash.damage
  damage(s, target, s.purge ? target.hp + target.shield : power, p, 1, 12, {
    melee: true,
    direction: [p.aimX, 0, p.aimZ],
  })
  if (target.hp > 0) {
    target.slow = Math.max(target.slow, 0.6)
    target.interacting = 0
    target.cooldown = Math.max(target.cooldown, 0.6)
    if (target.breach < 0) {
      const steps = 6
      const stepDist = 1.6 / steps
      for (let i = 0; i < steps; i++) slide(s, target, p.aimX * stepDist, p.aimZ * stepDist)
    }
  }
}

/** Cut every enemy in the sword's arc. Returns their ids so the wave does not hit them twice. */
function slash(s: Match, p: Player) {
  const cut: number[] = []
  const boost = damageMultiplier(p.upgraded) * (p.empowered ? 2 : 1) * (p.boost ? 1.2 : 1)
  for (const q of s.players) {
    if (q.team === p.team || !q.hp || q.protection || Math.abs(q.deck - p.deck) > 0.75) continue
    const distance = dist(p, q)
    const facing = (q.x - p.x) * p.aimX + (q.z - p.z) * p.aimZ
    if (distance > bladeSwing.reach || (distance > 0.6 && facing < distance * bladeSwing.minDot))
      continue
    if (!sight(s, p, q, 1)) continue
    cut.push(q.id)
    const power = s.purge ? q.hp + q.shield : bladeSwing.damage * boost
    damage(s, q, power, p, 1, 24, { direction: [p.aimX, 0, p.aimZ] })
    if (q.hp > 0 && q.breach < 0) for (let i = 0; i < 4; i++) slide(s, q, p.aimX * 0.25, p.aimZ * 0.25)
  }
  return cut
}

export function attack(s: Match, p: Player, input: Input) {
  charge(p, 1.8 * dt)
  // Zombies swing on their own clock. Both Duel players carry a gun to bash with.
  if ((!p.team || s.mode === 'duel') && !p.downed) {
    if (p.bash) return
    if (input.bash && !p.cooldown) return bash(s, p)
  }
  if (!p.downed && input.skill && p.burst >= 100) burst(s, p)
  if (!p.downed && input.grenade && !p.grenade) {
    launch(s, p, 1, 0, 48, 19, 10, 3.25, 1, 'pulse')
    p.grenade = 8
    p.protection = 0
  }
  const spec = stats[p.weapon]
  if (p.reload > 0) {
    p.reload = Math.max(0, p.reload - dt)
    if (!p.reload) {
      const amount = Math.min(p.maxAmmo - p.ammo, p.reserve)
      p.ammo += amount
      p.reserve -= amount
    }
    return
  }
  if ((input.reload || !p.ammo) && p.ammo < p.maxAmmo && p.reserve > 0) {
    p.reload = reloadTime(p)
    emit(s, 'reload', p, p.id)
    return
  }
  p.spin = clamp(p.spin + (input.fire ? 1.45 : -2.4) * dt, 0, 1)
  const w = p.weapon
  const blade = w === bladeSwing.weapon
  if (!input.fire || p.cooldown || (!p.ammo && !blade)) return
  const duel = s.mode === 'duel'
  const power =
    (duel ? spec.damage : spec.zombies.damage) *
    damageMultiplier(p.upgraded) *
    (p.empowered ? (duel ? duelDamage.empowered : 2) : 1)
  const wave = p.ammo > 0
  // An empty sword still swings, without its wave.
  if (!wave) emit(s, 'fire', p, p.id, -1, undefined, p.deck + 1.1 + p.jumpHeight).weapon = w
  else
    launch(
      s,
      p,
      spec.pellets,
      spec.spread,
      power,
      spec.flight === 'instant' ? spec.range / dt : spec.speed,
      spec.range,
      spec.splash,
      spec.pierce,
    )
  if (blade) {
    const cut = slash(s, p)
    if (wave) s.bullets[s.bullets.length - 1].hits.push(...cut)
  }
  if (p.empowered) p.empowered--
  if (wave && !(p.role === 3 && p.active)) p.ammo--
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
  const direction: [number, number, number] = [b.vx, b.vy, b.vz]
  const duel = s.mode === 'duel'
  if (b.kind === 'pulse') {
    const amount = power * (duel ? duelDamage.ability : 1)
    return damage(s, target, amount, p, impactY, power, { direction })
  }
  const gun = stats[b.kind]
  // Purge stays lethal at any distance.
  power *= damageAt(gun, dist(p, target))
  // Contact height is already deck-relative. Splash has no head contact.
  const head =
    b.kind !== bladeSwing.weapon &&
    impactY !== undefined &&
    impactY - target.jumpHeight >= (target.crouching ? 0.86 : 1.25)
  const amount = b.purgeShot
    ? target.hp + target.shield
    : power * (head ? (duel ? duelDamage : gun.zombies).headMultiplier : 1)
  // Preserve skill charge and support healing on their original per-weapon scale.
  const charged = duel ? power : (power * gun.damage) / gun.zombies.damage
  damage(s, target, amount, p, impactY, charged, { head, direction })
}

function blast(s: Match, p: Player, b: Bullet) {
  const event = emit(s, 'blast', b, p.id, -1, undefined, b.y)
  if (b.kind === 'RL' || b.kind === bladeSwing.weapon) event.weapon = b.kind
  for (const q of s.players) {
    if (
      (!isCoin(s) && Math.abs(q.deck - (b.deck ?? 0)) > 3.2) ||
      q.team === p.team ||
      q.hp <= 0 ||
      b.hits.includes(q.id)
    )
      continue
    const d = Math.hypot(dist(q, b), b.y - 0.85 - q.jumpHeight - q.deck)
    if (d > b.splash || !clear(s, b, q)) continue
    projectileDamage(s, p, b, q, b.power * (1 - (0.6 * d) / b.splash))
  }
}

/** Process contacts in distance order so a far model cannot mask a near one. */
export function projectiles(s: Match) {
  let keep = 0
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
          q.protection ||
          b.hits.includes(q.id)
        )
          continue
        const wave = b.kind === bladeSwing.weapon
        const t = actorContact(b, q, wave ? bladeSwing.waveRadius : 0.48, duration, q.deck)
        // The wave is wide enough to overlap someone behind a wall it only passes.
        if (t < first && (!wave || clear(s, b, q))) {
          first = t
          target = q
        }
      }
      if (!target) break
      projectileDamage(s, p, b, target, b.power, b.y + b.vy * duration * first - target.deck)
      b.hits.push(target.id)
      const push =
        b.kind === 'SG'
          ? 0.15
          : b.kind === 'SR'
            ? 0.35
            : b.kind === 'RL'
              ? 0.65
              : b.kind === 'BLADE'
                ? 0.5
                : 0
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
    if (Number.isFinite(wall) && b.pierce) {
      const impact = emit(s, 'impact', b, b.owner, -1, undefined, b.y)
      if (b.kind !== 'pulse' && b.kind !== 'RL' && b.kind !== bladeSwing.weapon) {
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
