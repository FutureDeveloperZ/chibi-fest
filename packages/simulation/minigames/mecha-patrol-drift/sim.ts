import { type ItemKind, type Leg, middle, Track, within } from './track.ts'
import {
  DRIVE,
  FEVER,
  FUEL,
  GIFTS_PER_FEVER,
  LAUNCH,
  type Levels,
  noUpgrades,
  ROAD,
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
  | { type: 'feverStart'; leg: Leg }
  | { type: 'feverEnd' }
  | { type: 'stage'; stage: number }
  | { type: 'fall' }
  | { type: 'fuelOut' }
  | { type: 'revive' }

/** Smooth 0 to 1. */
const ease = (t: number) => t * t * (3 - 2 * t)
const ramp = (time: number, seconds: number, from: number) =>
  from + (1 - from) * ease(Math.min(1, time / seconds))
/** Clear road a revived sleigh needs ahead of it before the next corner. */
const RUNWAY = 8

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
  private feverTime = 0
  private feverTop = 0
  private drifting = false
  private armed = true
  /** Seconds since the countdown ended. */
  private launch = 0
  /** Set while a press from the countdown is still down. It turns the sleigh once there is road to turn onto. */
  private early = false
  /** Speed the road allows. The launch ramp scales it. */
  private pace = 0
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
    if (this.phase !== 'ready') return
    this.phase = 'drive'
    this.launch = this.cruise ? LAUNCH.seconds : 0
    this.early = true
    this.armed = true
    this.pace = this.wantSpeed(this.track.tileAt(this.x, this.z)?.surface ?? 'normal')
  }

  /** Cruising speed before surface effects. It grows with distance. */
  get baseSpeed() {
    return (
      DRIVE.startSpeed +
      (DRIVE.topSpeed - DRIVE.startSpeed) * (1 - Math.exp(-this.distance / DRIVE.speedRamp))
    )
  }
  wantSpeed(surface: Surface) {
    if (surface !== 'snow') return this.baseSpeed
    return this.baseSpeed * (1 - (1 - DRIVE.snowSpeed) * (1 - this.up.snow_speed * 0.1))
  }

  get launching() {
    return this.launch < LAUNCH.seconds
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
    const l = this.track.legAt(this.x, this.z)
    if (!l?.branch) return l
    // Both arms of a fork share the corner where they split. There the heading decides.
    const dir = this.heading > Math.PI / 4 ? 'right' : 'left'
    return this.track.legAt(this.x, this.z, (o) => o.dist === l.dist && o.dir === dir) ?? l
  }

  private take(kind: ItemKind, x: number, z: number) {
    const extra = kind === 'gift' ? 0 : this.up.bonus_point * 10
    const feverMult = this.phase === 'fever' && kind === 'coin' ? FEVER.coinBonus : 1
    const points = Math.round(
      (SCORE[kind] + extra) * feverMult * this.sleigh.itemScore * (1 + this.sleigh.bonus),
    )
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

  /**
   * Nearest point with a clear run ahead on an up-left leg. Released is the neutral input and steers up-left,
   * so a sleigh facing that way stays on the road whatever the player does during the countdown.
   */
  private respawn() {
    let best = { x: this.x, z: this.z, cost: Infinity }
    for (const l of this.track.legs) {
      if (l.dir !== 'left' || l.fever) continue
      const x = middle(l)
      // An arm of a fork ends in the far corner, and a straight may carry on into the next leg.
      let end = l.z0
      while (this.track.solid(x, end + 0.5)) end++
      const z = Math.max(l.z0 + 1.5, Math.min(this.z, end - RUNWAY - 1.5))
      if (z >= l.z1) continue
      const short = Math.max(0, RUNWAY - (end - 1.5 - z))
      const cost = Math.abs(l.dist + z - l.z0 - this.drive) + short * 20
      if (cost < best.cost) best = { x, z, cost }
    }
    return best
  }

  /** Puts the sleigh back in the middle of the road after a lost life. */
  private revive() {
    const { x, z } = this.respawn()
    this.x = x
    this.z = z
    this.heading = this.course = 0
    this.legIndex = this.leg()
    this.surface = this.track.tileAt(x, z)?.surface ?? 'normal'
    this.driftReady = false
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

  /** Drops the rainbow road in front of the sleigh and takes the wheel. */
  private startFever() {
    const from = this.legIndex ?? this.track.legs[0]
    const roads = Math.round((this.baseSpeed * FEVER.pace * FEVER.seconds) / ROAD.feverLength)
    const leg = this.track.startFever(
      from,
      this.x,
      this.z,
      this.drive,
      Math.min(FEVER.maxRoads, Math.max(FEVER.minRoads, roads)),
      // The extra units are what the sleigh covers while it slows down from fever speed.
      this.baseSpeed * FEVER.runway + 3,
    )
    // Solve the top speed so the eased run covers the road in exactly FEVER.seconds.
    this.feverTop = (leg.z1 - this.z) / (FEVER.seconds - (FEVER.ease * (1 - FEVER.easeFrom)) / 2)
    this.feverTime = 0
    this.feverLeg = leg
    this.feverProgress = 0
    this.fevers++
    this.driftReady = false
    this.phase = 'fever'
    this.setDrift(false)
    this.events.push({ type: 'feverStart', leg })
  }

  /** True when a turn up-right started now stays on the road and has road ahead of it. */
  private canTurn() {
    const { track } = this
    let ok = true
    const end = afterTurn(this, Math.PI / 2, (x, z) => (ok &&= track.solid(x, z)))
    for (let ahead = 1; ok && ahead <= 4; ahead++)
      ok = track.solid(end.x + ahead, end.z - 0.6) && track.solid(end.x + ahead, end.z + 0.6)
    return ok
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

    const fever = this.phase === 'fever'
    if (!hold) {
      this.armed = true
      this.early = false
    } else if (this.early && !fever && this.canTurn()) this.early = false
    const steer = hold && this.armed && !this.early
    const surface = fever ? 'normal' : (this.track.tileAt(this.x, this.z)?.surface ?? this.surface)
    if (surface !== this.surface) {
      this.surface = surface
      this.events.push({ type: 'surface', surface })
    }

    if (fever) {
      this.feverTime += dt
      this.speed = this.pace = this.feverTop * ramp(this.feverTime, FEVER.ease, FEVER.easeFrom)
      this.launch = LAUNCH.seconds
      this.heading += (0 - this.heading) * Math.min(1, dt * 10)
      const aside = (middle(this.feverLeg!) - this.x) * Math.min(1, dt * 4)
      this.x += aside
      this.course = Math.atan2(aside, this.speed * dt)
      this.setDrift(false)
    } else {
      this.launch += dt
      this.pace += (this.wantSpeed(surface) - this.pace) * Math.min(1, dt * 5)
      this.speed = this.pace * ramp(this.launch, LAUNCH.seconds, LAUNCH.from)
      const target = steer ? Math.PI / 2 : 0
      const { rate, grip } = this.handling(surface)
      const diff = target - this.heading
      this.heading += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt)
      this.course += (this.heading - this.course) * Math.min(1, grip * dt)
      this.setDrift(Math.abs(target - this.course) > 0.12)
      if (steer) this.driftReady = false
    }

    const move = this.speed * dt
    this.x += fever ? 0 : Math.sin(this.course) * move
    this.z += fever ? move : Math.cos(this.course) * move
    this.distance += move
    this.score += move * SCORE.perUnit * (1 + this.sleigh.bonus)

    const leg = this.leg()
    if (leg) {
      this.legIndex = leg
      const along = leg.dir === 'left' ? this.z - leg.z0 : this.x - leg.x0
      this.drive = Math.max(this.drive, leg.dist + Math.min(leg.length, along))
    }
    if (fever) {
      const f = this.feverLeg!
      this.feverProgress = Math.min(1, this.feverTime / FEVER.seconds)
      this.gauge = GIFTS_PER_FEVER * (1 - this.feverProgress)
      if (this.z >= f.z1) {
        this.phase = 'drive'
        this.gauge = 0
        this.feverLeg = null
        this.heading = this.course = 0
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

    if (this.phase === 'drive' && this.gauge >= GIFTS_PER_FEVER) this.startFever()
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
function afterTurn(sim: Sim, target: number, visit?: (x: number, z: number) => void) {
  let { x, z, heading, course, speed } = sim
  const dt = STEP
  for (let i = 0; i < 90; i++) {
    const surface = sim.track.tileAt(x, z)?.surface ?? sim.surface
    const { rate, grip } = sim.handling(surface)
    speed += (sim.wantSpeed(surface) - speed) * dt * (sim.launching ? 1.5 : 5)
    const diff = target - heading
    heading += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt)
    course += (heading - course) * Math.min(1, grip * dt)
    x += Math.sin(course) * speed * dt
    z += Math.cos(course) * speed * dt
    visit?.(x, z)
    if (Math.abs(target - course) < 0.03) break
  }
  return { x, z }
}

/**
 * Steers down the middle of the road. Used by tests, the title scene and the browser check.
 * At forks it takes the arms in turn, or always `prefer` when given.
 */
export function autopilot(sim: Sim, prefer?: 1 | 2): boolean {
  const { track } = sim
  let l = sim.leg()
  if (!l) return false
  const arm = (fork: number) => prefer ?? (fork % 2 ? 1 : 2)
  // On the corner where a fork splits, both arms apply, so follow the chosen one.
  if (l.branch) {
    const { fork, dist } = l
    const own = track.legs.find((o) => o.fork === fork && o.dist === dist && o.branch === arm(fork))
    if (own && within(own, sim.x, sim.z)) l = own
  }
  const split = track.legs.find((o) => o.branch && o.dist > l.dist)
  const choice = arm(split?.fork ?? 0)
  let next = track.after(l, choice)
  while (next && next.dir === l.dir) next = track.after(next, choice)
  if (!next) return l.dir === 'right'
  return l.dir === 'left'
    ? afterTurn(sim, Math.PI / 2).z >= middle(next)
    : afterTurn(sim, 0).x < middle(next)
}
