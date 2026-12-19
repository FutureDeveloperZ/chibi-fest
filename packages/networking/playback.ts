import { clamp, slide } from '../simulation/arena'
import { move } from '../simulation/mobility'
import { riding } from '../simulation/lift'
import { dt, type Input, type Match, type Player } from '../simulation/types'
import type { Ack } from './protocol'

const tickMs = dt * 1000
const historyLimit = 300 // server also expires held input after 300ms
type Command = { seq: number; at: number; input: Input }

/** Ordered frames, sampled on a continuous clock instead of restarting a
 * tween at every WebSocket message. Only transforms are delayed. Health,
 * purchases, the HUD clock and one-shot events use the latest authority. */
export class Playback {
  private frames: Match[] = []
  private clock = -Infinity
  private origin = Infinity
  private last?: number
  private stamp = 0
  private commands: Command[] = []
  private confirmed?: number
  private predicted?: Player
  private baseline?: Match
  private residual = { x: 0, z: 0, deck: 0 }
  private jitter = 0

  command(seq: number, at: number, input: Input) {
    this.commands.push({ seq, at, input })
    if (this.commands.length > 64) this.commands.shift()
  }

  receive(frame: Match, now: number, ack?: Ack) {
    const prev = this.frames.at(-1)
    if (prev && frame.tick <= prev.tick) return
    this.frames.push(frame)
    if (this.frames.length > 12) this.frames.shift()
    // The earliest arrivals track the server clock. Let it drift slowly to
    // accommodate clock skew, without pulling it forward on a packet burst.
    const origin = now - frame.tick * tickMs
    this.origin = Math.min(origin, this.origin + 0.2)
    this.jitter = Math.max(this.jitter * 0.93, Math.min(60, origin - this.origin))
    this.stamp = now
    if (ack?.[0]) {
      const index = this.commands.findIndex((c) => c.seq === ack[0])
      if (index >= 0) {
        if (index > 0) this.commands.splice(0, index)
        this.confirmed = this.commands[0].at + (frame.tick - ack[1] + 1) * tickMs
      }
    }
  }

  /** Project only motion, using the very same speed, stamina, stairs and
   * collision functions as the host. No client-side damage, loot or payments. */
  private advance(s: Match, p: Player, input: Input, ms: number) {
    while (ms > 0.001) {
      const elapsed = Math.min(ms, tickMs)
      move(s, p, input, elapsed / 1000)
      ms -= elapsed
    }
  }

  private local(frame: Match, p: Player, input: Input | undefined, now: number, ms: number) {
    if (!input || !p.hp || p.downed || p.respawn || p.height || frame.phase === 'supply' || riding(frame, p.id)) {
      this.predicted = undefined
      this.residual.x = this.residual.z = this.residual.deck = 0
      return p
    }
    const last = this.predicted
    const expired = now - this.stamp > historyLimit || now - (this.commands.at(-1)?.at ?? 0) > historyLimit
    if (last && !expired) this.advance(frame, last, input, ms)
    if (!last || this.baseline !== frame || expired) {
      const next = { ...p }
      const start = clamp(this.confirmed ?? this.stamp, now - historyLimit, now)
      // Replay the tail of the acknowledged command followed by the newer
      // commands for their actual held durations, even if frames arrived late.
      if (!expired) {
        for (let i = 0; i < this.commands.length; i++) {
          const command = this.commands[i]
          const end = this.commands[i + 1]?.at ?? now
          this.advance(frame, next, command.input, end - Math.max(start, command.at))
        }
      }
      const e = this.residual
      if (last && Math.hypot(next.x - last.x, next.z - last.z, next.deck - last.deck) < 2.8) {
        e.x += last.x - next.x
        e.z += last.z - next.z
        e.deck += last.deck - next.deck
      } else e.x = e.z = e.deck = 0
      this.predicted = next
      this.baseline = frame
    }
    const e = this.residual,
      pred = this.predicted!
    const decay = Math.exp(-ms * (Math.hypot(e.x, e.z) > 0.75 ? 0.017 : 0.009))
    e.x *= decay
    e.z *= decay
    e.deck *= decay
    const actor = {
      ...p,
      x: pred.x,
      z: pred.z,
      deck: pred.deck,
      vx: pred.vx,
      vz: pred.vz,
      sprinting: pred.sprinting,
      jumpHeight: pred.jumpHeight,
      pitch: input.pitch ?? p.pitch,
      crouching: !!input.crouch,
      ads: !!input.ads && !p.reload && !input.reload && p.maxAmmo > 0,
    }
    if (input.aimX || input.aimZ) {
      actor.aimX = input.aimX
      actor.aimZ = input.aimZ
    }
    // Corrections affect presentation only. Never feed them back into replay.
    const distance = Math.hypot(e.x, e.z)
    if (distance > 0.00001) {
      // A large correction near a thin door must follow the same collision
      // path as normal movement instead of jumping to the far side.
      const steps = Math.ceil(distance / 0.16)
      for (let i = 0; i < steps; i++) slide(frame, actor, e.x / steps, e.z / steps)
    }
    return actor
  }

  sample(frame: Match, slot: number, input: Input | undefined, now: number) {
    const ms = clamp(now - (this.last ?? now), 0, 100)
    this.last = now
    if (!this.frames.length) return frame.players
    const buffer = 4 + this.jitter / tickMs
    const target = (now - this.origin) / tickMs - buffer
    if (!Number.isFinite(this.clock) || Math.abs(target - this.clock) > 12) this.clock = target
    else {
      const advance = ms / tickMs
      this.clock += advance * clamp(1 + (target - this.clock - advance) * 0.025, 0.94, 1.06)
    }
    this.clock = Math.min(this.clock, frame.tick)
    while (this.frames.length > 2 && this.frames[1].tick <= this.clock) this.frames.shift()
    const a = this.frames[0],
      b = this.frames[1]
    const alpha = b ? clamp((this.clock - a.tick) / (b.tick - a.tick), 0, 1) : 1
    return frame.players.map((p, i) => {
      if (i === slot && !riding(frame, i)) return this.local(frame, p, input, now, ms)
      if (i === slot) this.predicted = undefined
      const from = a?.players[i],
        to = b?.players[i]
      if (
        !from ||
        !to ||
        !p.hp ||
        !from.hp ||
        !to.hp ||
        p.respawn ||
        from.respawn ||
        to.respawn ||
        from.character !== p.character ||
        Math.hypot(p.x - from.x, p.z - from.z, p.deck - from.deck) > 4
      )
        return p
      const lerp = (x: number, y: number) => x + (y - x) * alpha
      const yaw =
        Math.atan2(from.aimX, from.aimZ) +
        Math.atan2(from.aimZ * to.aimX - from.aimX * to.aimZ, from.aimZ * to.aimZ + from.aimX * to.aimX) *
          alpha
      return {
        ...p,
        x: lerp(from.x, to.x),
        z: lerp(from.z, to.z),
        deck: lerp(from.deck, to.deck),
        height: lerp(from.height, to.height),
        jumpHeight: lerp(from.jumpHeight, to.jumpHeight),
        aimX: Math.sin(yaw),
        aimZ: Math.cos(yaw),
        pitch: lerp(from.pitch, to.pitch),
      }
    })
  }
}
