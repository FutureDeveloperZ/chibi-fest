import type { Match, Player } from './types.ts'
import { lines } from './voice.ts'

/** Count actual damage to health and shield. Hits within six seconds qualify for an assist. */
export function recordHit(s: Match, source: Player, victim: Player, dealt: number) {
  source.damageDealt += dealt
  if (s.mode !== 'zombies') victim.contributors[source.id] = s.tick
}

export function elimination(s: Match, victim: Player, source?: Player) {
  victim.streak = victim.multiKill = victim.multiUntil = 0
  victim.jumpHeight = victim.jumpVelocity = victim.interacting = 0
  victim.walking = victim.crouching = victim.sprinting = victim.ads = false
  if (source) {
    for (const [id, at] of Object.entries(victim.contributors)) {
      const partner = s.players[Number(id)]
      if (partner !== source && partner.team === source.team && s.tick - at <= 360)
        partner.assists++
    }
  }
  victim.contributors = {}
  if (!source) return
  source.kills++
  source.streak++
  source.bestStreak = Math.max(source.bestStreak, source.streak)
  source.multiKill++
  source.multiUntil = s.tick + 270
  if (source.multiKill === 2) return 'Double KO!'
  if (source.multiKill === 3) return 'Triple KO!'
  if (source.multiKill >= 4 || source.streak === 5) return 'Rampage!'
  if (s.mode === 'gun_game' && source.kills % 2 === 0 && source.kills < 12) return 'Tier up!'
  if ((source.kills + victim.deaths) % 2 === 1 && s.mode !== 'zombies') {
    const quips = lines[source.role].kills
    return quips[(source.kills + source.id) % quips.length]
  }
}
