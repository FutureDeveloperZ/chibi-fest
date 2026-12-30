import { type ItemKind, type Leg, Track } from './track.ts'
import {
  DRIVE,
  FUEL,
  GIFTS_PER_FEVER,
  type Levels,
  noUpgrades,
  SCORE,
  SLEIGHS,
  type Sleigh,
  type SleighId,
  STAGES,
  type Surface,
} from './tuning.ts'

export const STEP = 1 / 60

export type SimEvent =
  | { type: 'item'; kind: ItemKind; x: number; z: number; points: number }
  | { type: 'drift'; on: boolean; surface: Surface }
  | { type: 'surface'; surface: Surface }
  | { type: 'feverFull' }
  | { type: 'feverStart'; leg: Leg }
  | { type: 'feverEnd' }
  | { type: 'stage'; stage: number }
  | { type: 'fall' }
  | { type: 'fuelOut' }
  | { type: 'revive' }

export type Phase = 'ready' | 'drive' | 'fever' | 'falling' | 'stopped' | 'over'

export class Sim {
  readonly sleigh: Sleigh
  readonly up: Levels
  readonly track: Track
  readonly cruise: boolean
  phase: Phase = 'ready'
  x = 0.5
  z = 0.5
  y = 0
  /** 0 faces up-left, PI/2 faces up-right. */
  heading = 0
  /** Direction of travel. It lags the heading on ice. */
  course = 0
  speed = 0
  distance = 0
  drive = 0 // distance along the generated road, used for generation and pruning
  score = 0
  fuel = FUEL.max
  gauge = 0
  feverProgress = 0
  stage = 0
  surface: Surface = 'normal'
  driftReady = false
  lives: number
  coins = 0
  gifts = 0
  cans = 0
  fevers = 0
  turns = 0
  events: SimEvent[] = []
  endReason: 'fall' | 'fuel' | null = null
  private feverLeg: Leg | null = null
  private feverQueued = false
  private drifting = false
  private armed = true
  private vy = 0
  private timer = 0
  private legIndex: Leg | null = null

  constructor(opts: { sleigh: SleighId; seed: number; upgrades?: Levels; cruise?: boolean }) {
    this.sleigh = SLEIGHS.find((s) => s.id === opts.sleigh)!
    this.up = opts.upgrades ?? noUpgrades()
    this.lives = this.up.extra_life
    this.track = new Track(opts.seed, opts.cruise)
    this.cruise = !!opts.cruise
    this.track.generateTo(80)
  }

  start() {
    if (this.phase === 'ready') this.phase = 'drive'
  }

  get fuelRate() {
    return (FUEL.use + this.stage * FUEL.usePerStage) * this.sleigh.fuelUse
  }
  get fuelSeconds() {
    return this.fuel / this.fuelRate
  }
  get stormVision() {
    return 1 + this.up.snow_storm * 0.05
  }
  get magnetRadius() {
    return this.phase === 'fever' ? Math.max(DRIVE.feverMagnet, this.sleigh.magnet) : this.sleigh.magnet
  }

  /** Turn rate in radians per second, and how quickly travel follows the heading. */
  handling(surface: Surface) {
    const slip = 1 - this.up.ice_turn * 0.1
    if (surface !== 'ice') return { rate: DRIVE.turnRate * this.sleigh.turn, grip: DRIVE.grip }
    return {
      rate: DRIVE.turnRate * this.sleigh.turn * (1 - (1 - DRIVE.iceTurn) * slip),
      grip: DRIVE.iceGrip + (DRIVE.grip - DRIVE.iceGrip) * (1 - slip) * 0.6,
    }
  }

  leg() {
    // The newest leg containing the sleigh wins, so progress counts from the start of each corner.
    for (let i = this.track.legs.length - 1; i >= 0; i--) {
      const l = this.track.legs[i]
      if (this.x >= l.x0 && this.x < l.x1 && this.z >= l.z0 && this.z < l.z1) return l
    }
    return null
  }

  private take(kind: ItemKind, x: number, z: number) {
    const extra = kind === 'gift' ? 0 : this.up.bonus_point * 10
    const points = Math.round((SCORE[kind] + extra) * this.sleigh.itemScore * (1 + this.sleigh.bonus))
    this.score += points
    if (kind === 'coin') this.coins++
    if (kind === 'fuel') {
      this.cans++
      this.fuel = Math.min(FUEL.max, this.fuel + FUEL.can * (1 + this.up.fuel_upgrade * 0.06))
    }
    if (kind === 'gift') {
      this.gifts++
      if (this.gauge < GIFTS_PER_FEVER && this.phase !== 'fever') {
        this.gauge++
        if (this.gauge === GIFTS_PER_FEVER) {
          this.feverQueued = true
          this.events.push({ type: 'feverFull' })
        }
      }
    }
    this.events.push({ type: 'item', kind, x, z, points })
  }

  private setDrift(on: boolean) {
    if (on === this.drifting) return
    this.drifting = on
    if (on) this.turns++
    this.events.push({ type: 'drift', on, surface: this.surface })
  }

  private onRoad() {
    const r = DRIVE.footprint,
      t = this.track
    return (
      t.solid(this.x, this.z) ||
      t.solid(this.x - r, this.z) ||
      t.solid(this.x + r, this.z) ||
      t.solid(this.x, this.z - r) ||
      t.solid(this.x, this.z + r)
    )
  }

  /** Puts the sleigh back in the middle of the road after a lost life. */
  private revive() {
    const l = this.legIndex ?? this.track.legs[0]
    if (l.dir === 'left') {
      this.x = (l.x0 + l.x1) / 2
      this.z = Math.min(Math.max(this.z, l.z0 + 1), Math.max(l.z0 + 1, l.z1 - 7))
    } else {
      this.z = (l.z0 + l.z1) / 2
      this.x = Math.min(Math.max(this.x, l.x0 + 1), Math.max(l.x0 + 1, l.x1 - 7))
    }
    this.heading = this.course = l.dir === 'left' ? 0 : Math.PI / 2
    this.y = 0
    this.vy = 0
    this.speed = 0
    this.timer = 0
    this.fuel = Math.max(this.fuel, FUEL.max * 0.6)
    this.lives--
    this.endReason = null
    this.phase = 'ready'
    this.events.push({ type: 'revive' })
  }

  step(hold: boolean) {
    const dt = STEP
    if (this.phase === 'ready' || this.phase === 'over') return
    if (this.phase === 'falling' || this.phase === 'stopped') {
      this.timer += dt
      const falling = this.phase === 'falling'
      if (falling) {
        this.vy -= 22 * dt
        this.y += this.vy * dt
      }
      this.speed *= Math.exp(-dt * (falling ? 0.8 : 3))
      this.x += Math.sin(this.course) * this.speed * dt
      this.z += Math.cos(this.course) * this.speed * dt
      if (this.timer > 1.5) {
        if (this.lives > 0) this.revive()
        else this.phase = 'over'
      }
      return
    }

    if (!hold) this.armed = true
    const steer = hold && this.armed
    const fever = this.phase === 'fever'
    const surface = fever ? 'normal' : (this.track.tileAt(this.x, this.z)?.surface ?? this.surface)
    if (surface !== this.surface) {
      this.surface = surface
      this.events.push({ type: 'surface', surface })
    }

    const base =
      DRIVE.startSpeed +
      (DRIVE.topSpeed - DRIVE.startSpeed) * (1 - Math.exp(-this.distance / DRIVE.speedRamp))
    let want = base
    if (fever) want = base * DRIVE.feverSpeed
    else if (surface === 'snow')
      want = base * (1 - (1 - DRIVE.snowSpeed) * (1 - this.up.snow_speed * 0.1))
    this.speed += (want - this.speed) * Math.min(1, dt * (fever ? 3 : 5))

    if (fever) {
      const mid = (this.feverLeg!.x0 + this.feverLeg!.x1) / 2
      this.heading += (0 - this.heading) * Math.min(1, dt * 8)
      this.course = this.heading
      this.x += (mid - this.x) * Math.min(1, dt * 3)
      this.setDrift(false)
    } else {
      const target = steer ? Math.PI / 2 : 0
      const { rate, grip } = this.handling(surface)
      const diff = target - this.heading
      this.heading += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt)
      this.course += (this.heading - this.course) * Math.min(1, grip * dt)
      this.setDrift(Math.abs(target - this.course) > 0.12)
      if (steer) this.driftReady = false
    }

    const move = this.speed * dt
    this.x += Math.sin(this.course) * move
    this.z += Math.cos(this.course) * move
    this.distance += move
    this.score += move * SCORE.perUnit * (1 + this.sleigh.bonus)

    const leg = this.leg()
    if (leg) {
      this.legIndex = leg
      const along = leg.dir === 'left' ? this.z - leg.z0 : this.x - leg.x0
      this.drive = Math.max(this.drive, leg.dist + Math.min(leg.length, along))
    }
    if (!fever && leg?.fever) {
      this.phase = 'fever'
      this.feverLeg = leg
      this.fevers++
      this.feverProgress = 0
      this.events.push({ type: 'feverStart', leg })
    } else if (fever) {
      const f = this.feverLeg!
      this.feverProgress = Math.min(1, (this.z - f.z0) / f.length)
      this.gauge = GIFTS_PER_FEVER * (1 - this.feverProgress)
      if (this.z >= f.z1) {
        this.phase = 'drive'
        this.gauge = 0
        this.feverLeg = null
        this.driftReady = true
        this.armed = !hold // a finger still down from before does not turn the sleigh off the road
        this.events.push({ type: 'feverEnd' })
      }
    }
    if (this.driftReady && this.legIndex && this.legIndex.dir === 'right') this.driftReady = false

    const reach = this.magnetRadius + 0.5
    for (const it of this.track.items) {
      if (it.taken) continue
      const dx = this.x - it.x,
        dz = this.z - it.z,
        d = Math.hypot(dx, dz)
      if (d < 0.95) {
        it.taken = true
        this.take(it.kind, it.x, it.z)
      } else if (d < reach) {
        const pull = Math.min(1, ((this.speed + 9) * dt) / d)
        it.x += dx * pull
        it.z += dz * pull
      }
    }

    if (this.feverQueued) {
      this.feverQueued = false
      this.track.addFever(DRIVE.feverRoads)
    }
    this.track.generateTo(this.drive + 62)
    this.track.prune(this.drive)

    let stage = 0
    while (stage < STAGES.length - 1 && this.distance >= STAGES[stage + 1]) stage++
    if (stage !== this.stage) {
      this.stage = stage
      this.events.push({ type: 'stage', stage })
    }

    if (this.phase === 'drive') {
      if (!this.cruise) this.fuel = Math.max(0, this.fuel - this.fuelRate * dt)
      if (!this.onRoad()) this.end('fall')
      else if (this.fuel <= 0) this.end('fuel')
    }
  }

  private end(reason: 'fall' | 'fuel') {
    this.setDrift(false)
    this.endReason = reason
    this.phase = reason === 'fall' ? 'falling' : 'stopped'
    this.timer = 0
    this.events.push({ type: reason === 'fall' ? 'fall' : 'fuelOut' })
  }

  drain() {
    const e = this.events
    this.events = []
    return e
  }
}

/** Predicts where the sleigh ends up once a turn started now is finished, using the same physics. */
function afterTurn(sim: Sim, target: number) {
  let { x, z, heading, course } = sim
  const dt = 1 / 60
  for (let i = 0; i < 90; i++) {
    const { rate, grip } = sim.handling(sim.track.tileAt(x, z)?.surface ?? sim.surface)
    const diff = target - heading
    heading += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt)
    course += (heading - course) * Math.min(1, grip * dt)
    x += Math.sin(course) * sim.speed * dt
    z += Math.cos(course) * sim.speed * dt
    if (Math.abs(target - course) < 0.03) break
  }
  return { x, z }
}

/** Steers down the middle of the road. Used by tests, the title scene and the browser check. */
export function autopilot(sim: Sim): boolean {
  const l = sim.leg()
  if (!l) return false
  const next = sim.track.legs[sim.track.legs.indexOf(l) + 1]
  if (l.dir === 'left') {
    if (next?.dir === 'right') return afterTurn(sim, Math.PI / 2).z >= (next.z0 + next.z1) / 2
    return false
  }
  if (next?.dir === 'left') return afterTurn(sim, 0).x < (next.x0 + next.x1) / 2
  return true
}
