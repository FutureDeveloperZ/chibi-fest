import {isCoin} from './coin.ts'
import { dropKinds } from './drops.ts'
import {isKino} from './kino.ts'
import { dt, emit, random, type Match, type Player, type Bullet, type Input } from './types.ts'
import { floorView } from './airfield.ts'
import { sceneryContact, actorContact } from './contacts.ts'
import { clear, dist, slide, clamp } from './arena.ts'
import { damageMultiplier, reloadTime, equip, ladder, roles, stats } from './roster.ts'

import { elimination, recordHit } from './scoring.ts'
function charge(p: Player, amount: number) {
  p.burst = Math.min(100, p.burst + amount)
  p.skill = (100 - p.burst) / 1.8
}

export function damage(s: Match, victim: Player, amount: number, source?: Player, impactY?: number) {
  if (victim.hp <= 0 || victim.protection > 0 || victim.height > 0) return
  const dealt = Math.min(amount, victim.hp + victim.shield)
  const absorbed = Math.min(victim.shield, amount)
  victim.shield -= absorbed
  victim.hp = Math.max(0, victim.hp + absorbed - amount)
  charge(victim, amount * 0.2)
  if (source) {
    recordHit(s, source, victim, dealt)
    charge(source, amount * 0.45)
    if (source.active > 0 && source.role === 3 && source.hp > 0)
      source.hp = Math.min(source.perks?.includes('Juggernog')?250:100, source.hp + amount * 0.25)
    if (s.mode === 'zombies' && !source.team)
      source.points += (victim.hp > 0 ? 5 : 60) * (s.double ? 2 : 1)
  }
  emit(s, 'hit', victim, source?.id ?? -1, victim.id, undefined, impactY)
  if (victim.hp > 0) return
  if(victim.perks?.includes('Quick Revive')){
    victim.perks=victim.perks.filter(name=>name!=='Quick Revive')
    victim.hp=victim.perks.includes('Juggernog')?250:100
    victim.protection=4
    emit(s,'interact',victim,victim.id,-1,'Quick Revive')
    return
  }
  if(victim.perks){victim.perks=[];victim.third=null}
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
      source.weapon === 'SMG'
        ? 600
        : source.weapon === 'SG'
          ? 900
          : source.weapon === 'SR'
            ? 100
            : 300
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
  const y = fps ? 1.42 + p.jumpHeight - (p.crouching ? 0.48 : 0) : 0.85
  const horizontal = speed * Math.cos(p.pitch)
  const vy = speed * Math.sin(p.pitch)
  if (p.ads) spread *= 0.4
  const boost = (p.boost ? 1.2 : 1) * (p.overclock ? 1.25 : 1) * (s.chains[p.team].active ? 1.3 : 1)
  for (let i = 0; i < count; i++) {
    const a = angle + spread * (count > 1 ? i / (count - 1) - 0.5 : random(s) - 0.5)
    s.bullets.push({
      deck: (isKino(s)||isCoin(s))?0:p.deck,
      x: p.x,
      z: p.z,
      y: y+((isKino(s)||isCoin(s))?p.deck:0),
      vy,
      id: s.nextBullet++,
      owner: p.id,
      kind,
      power: power * boost,
      vx: Math.cos(a) * horizontal,
      vz: Math.sin(a) * horizontal,
      life: range / speed,
      splash,
      hits: [],
      pierce,
    })
  }
  emit(s, 'fire', p, p.id, -1, undefined, y)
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
        if (q.team === p.team && dist(p, q) < 11) q.shield = Math.min(75, q.shield + 45)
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
        if (q.team === p.team && q.hp > 0 && dist(q, p) < 11) q.hp = Math.min(q.perks?.includes('Juggernog')?250:100, q.hp + 45)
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

export function attack(s: Match, p: Player, input: Input) {
  charge(p, 1.8 * dt)
  if (input.skill && p.burst >= 100 && s.mode !== 'strike' && s.mode !== 'royale') burst(s, p)
  if (input.grenade && !p.grenade && s.mode !== 'instagib' && s.mode !== 'royale') {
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
  const instant = s.mode === 'instagib' || s.purge > 0
  const power = instant ? 1000 : spec.damage * damageMultiplier(p.upgraded) * (p.empowered ? 2 : 1)
  const spread = w === 'SG' ? 0.28 : w === 'SMG' || w === 'MG' ? 0.055 : 0
  launch(
    s,
    p,
    w === 'SG' ? 6 : 1,
    spread,
    power,
    spec.speed,
    spec.range,
    w === 'RL' ? 3.6 : 0,
    w === 'SR' ? 2 : 1,
  )
  if (p.empowered) p.empowered--
  if (s.mode !== 'instagib' && !(p.role === 3 && p.active)) p.ammo--
  p.cooldown =
    (p.perks?.includes('Double Tap')?0.75:1) * (spec.delay - (w === 'MG' ? 0.095 * p.spin : 0)) *
    (p.active && p.role === 0 ? 0.72 : 1) *
    (s.chains[p.team].active ? 0.8 : 1)
  p.protection = 0
}

function blast(s: Match, p: Player, b: Bullet) {
  emit(s, 'blast', b, p.id, -1, undefined, b.y)
  for (const q of s.players) {
    if ((!isCoin(s)&&Math.abs(q.deck - (b.deck ?? 0)) > 3.2) || q.team === p.team || q.hp <= 0 || b.hits.includes(q.id)) continue
    const d = Math.hypot(dist(q, b), b.y - 0.85 - q.jumpHeight - ((isKino(s)||isCoin(s))?q.deck:0))
    if (d > b.splash || !clear(floorView(s, b.deck), b, q)) continue
    damage(s, q, b.power * (1 - (0.6 * d) / b.splash), p)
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
          (!isCoin(s)&&Math.abs(q.deck - (b.deck ?? 0)) > 3.2) ||
          q.team === p.team ||
          !q.hp ||
          q.height ||
          q.protection ||
          b.hits.includes(q.id)
        )
          continue
        const t = actorContact(b, q, fps ? 0.48 : 0.64, duration, (isKino(s)||isCoin(s))?q.deck:0)
        if (t < first) {
          first = t
          target = q
        }
      }
      if (!target) break
      damage(s, target, b.power, p, b.y + b.vy * duration * first - ((isKino(s)||isCoin(s))?target.deck:0))
      b.hits.push(target.id)
      const push = b.kind === 'SG' ? 0.15 : b.kind === 'SR' ? 0.35 : b.kind === 'RL' ? 0.65 : 0
      if (push && target.hp > 0 && target.breach < 0)
        slide(s, target, b.vx * duration * push, b.vz * duration * push)
      if (!--b.pierce) travel = first
    }
    b.x += b.vx * duration * travel
    b.z += b.vz * duration * travel
    b.y += b.vy * duration * travel
    if (b.kind === 'RL') b.vy -= 2.4 * duration
    b.life -= duration
    if (Number.isFinite(wall) && b.pierce && fps) emit(s, 'impact', b, b.owner, -1, undefined, b.y)
    if (Number.isFinite(wall) || b.life <= 0 || !b.pierce) {
      if (b.splash) blast(s, p, b)
    } else s.bullets[keep++] = b
  }
  s.bullets.length = keep
}
