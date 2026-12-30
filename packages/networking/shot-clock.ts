import { stats } from '../simulation/roster'
import type { Input, Match, Player, Weapon } from '../simulation/types'

export interface PredictedShot {
  weapon: Weapon
  upgraded: number
}

/**
 * Client-side cosmetic shot clock for online sessions (F5).
 * Plays viewmodel flash/kick and fire audio immediately without waiting for a server RTT,
 * while re-syncing to authoritative server ammo, reload and weapon on every snapshot.
 * Never mutates authoritative simulation state or hits.
 */
export class LocalShotClock {
  private cooldown = 0
  private ammo = 0
  private reload = 0
  private spin = 0
  private weapon?: Weapon
  private upgraded = 0
  private synced = false

  sync(p: Player) {
    const swapped = this.weapon !== p.weapon
    this.weapon = p.weapon
    this.upgraded = p.upgraded
    this.reload = p.reload
    if (!this.synced || swapped || p.reload > 0 || p.ammo <= 0 || p.ammo < this.ammo) {
      this.ammo = p.ammo
      if (swapped || p.reload > 0 || p.ammo <= 0) this.cooldown = p.cooldown
    } else if (p.ammo > this.ammo) {
      // Server refilled or finished reload.
      this.ammo = p.ammo
    }
    this.cooldown = Math.max(this.cooldown, p.cooldown)
    this.spin = p.spin
    this.synced = true
  }

  step(dt: number, input: Input, p: Player, chains?: Match['chains']): PredictedShot | undefined {
    if (!this.synced) this.sync(p)
    const elapsed = Math.max(0, Math.min(dt, 0.1))
    this.cooldown = Math.max(0, this.cooldown - elapsed)
    this.reload = Math.max(0, this.reload - elapsed)
    this.spin = Math.max(0, Math.min(1, this.spin + (input.fire ? 1.45 : -2.4) * elapsed))
    if (
      !input.fire ||
      input.swap ||
      input.reload ||
      input.bash ||
      p.hp <= 0 ||
      p.bash > 0 ||
      p.reload > 0 ||
      this.reload > 0 ||
      this.cooldown > 0 ||
      (this.ammo <= 0 && (this.weapon ?? p.weapon) !== 'BLADE')
    ) {
      return undefined
    }
    const weapon = this.weapon ?? p.weapon
    const spec = stats[weapon]
    if (!(p.role === 3 && p.active > 0)) this.ammo = Math.max(0, this.ammo - 1)
    const chainActive = Boolean(chains?.[p.team]?.active)
    this.cooldown =
      (p.perks?.includes('Double Tap') ? 0.75 : 1) *
      (spec.delay - (weapon === 'MG' ? 0.095 * this.spin : 0)) *
      (p.active > 0 && p.role === 0 ? 0.72 : 1) *
      (chainActive ? 0.8 : 1)
    return { weapon, upgraded: this.upgraded }
  }

  reset() {
    this.synced = false
    this.cooldown = this.ammo = this.reload = this.spin = 0
    this.weapon = undefined
  }
}
