import {isCoin} from './coin.ts'
import { dropNames, isDrop } from './drops.ts'
import { isKino } from './kino.ts'
import { lines } from './voice.ts'
import { ammoMultiplier, stats } from './roster.ts'
import { dist } from './arena.ts'
import { dt, emit, finish, type Match, type Player } from './types.ts'

export function pickups(s: Match) {
  for (const item of s.pickups) {
    if (item.cd) {
      item.cd = Math.max(0, item.cd - dt)
      continue
    }
    for (const p of s.players) {
      if (Math.abs(p.deck - (item.deck ?? 0)) > (isKino(s)||isCoin(s) ? .6 : 0) || p.hp <= 0 || p.downed || dist(item, p) > 1.05 || (s.mode === 'zombies' && p.team)) continue
      switch (item.kind) {
        case 'medkit':
          if (p.hp >= (p.perks?.includes('Juggernog') ? 250 : 100)) continue
          p.hp = Math.min(p.perks?.includes('Juggernog')?250:100, p.hp + 40)
          item.cd = 14
          break
        case 'shield':
          if (p.shield >= 75) continue
          p.shield = Math.min(75, p.shield + 40)
          item.cd = 16
          break
        case 'overclock':
          p.overclock = 12
          p.burst = Math.min(100, p.burst + 35)
          p.reload = 0
          p.ammo = p.maxAmmo
          item.cd = 22
          break
        case 'ammo':
          for (const ally of s.players) {
            if (ally.team) continue
            ally.reserve = ally.maxAmmo * 5
            if(ally.third)ally.third.reserve=Math.ceil(stats[ally.third.weapon].ammo*ammoMultiplier(ally.third.upgraded))*5
            if (ally.holster)
              ally.holster.reserve =
                Math.ceil(stats[ally.holster.weapon].ammo * ammoMultiplier(ally.holster.upgraded)) * 5
          }
          item.cd = 1
          break
        case 'double':
          s.double = 25
          item.cd = 1
          break
        case 'purge':
          s.purge = 18
          item.cd = 1
          break
        case 'repair':
          for (const q of s.stations) if (q.kind === 'window') q.boards = 4
          item.cd = 1
          break
        default:
          continue
      }
      const event = emit(s, 'pickup', item, p.id)
      if (s.mode === 'zombies' && isDrop(item.kind)) {
        event.cue = item.kind
        event.message = dropNames[item.kind]
      }
      break
    }
  }
  if (s.mode === 'zombies') s.pickups = s.pickups.filter((item) => !item.cd)
}

function hold(s: Match, p: Player) {
  s.cube.x = p.x
  s.cube.z = p.z
  p.hp = Math.min(100, p.hp + 4.5 * dt)
  if (++s.cube.ticks === 60) {
    s.cube.ticks = 0
    p.score++
    s.scores[p.team]++
    emit(s, 'score', p, p.id)
  }
}
export function arenaScore(s: Match) {
  pickups(s)
  if (s.mode === 'cube_chase') {
    const owner = s.players[s.cube.owner]
    if (owner) hold(s, owner)
    else {
      const next = s.players.find((q) => q.hp > 0 && dist(q, s.cube) < 1.15)
      if (next) {
        s.cube.owner = next.id
        s.cube.ticks = 0
        emit(s, 'cube', next, next.id, -1, lines[next.role].cube)
      }
    }
  }
  const high = Math.max(...s.scores)
  if (s.time <= 0 || high >= s.target)
    finish(s, s.scores.indexOf(high) === s.scores.lastIndexOf(high) ? s.scores.indexOf(high) : -1)
}
