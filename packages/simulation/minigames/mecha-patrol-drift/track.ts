import { FEVER, PATTERN, ROAD, type Surface } from './tuning.ts'

/** Unity-style ground axes: +z is up-left on screen, +x is up-right. Tiles are unit cells keyed by their lower corner. */
export type Dir = 'left' | 'right'
export type ItemKind = 'coin' | 'fuel' | 'gift'
export interface Item {
  id: number
  kind: ItemKind
  x: number
  z: number
  dist: number
  taken: boolean
}
export interface Leg {
  dir: Dir
  x0: number
  x1: number
  z0: number
  z1: number
  surface: Surface
  fever: boolean
  feverType: number
  dist: number
  length: number
  /** 0 on the single road. In a fork, 1 is the arm that leaves up-left and 2 the arm that leaves up-right. */
  branch: 0 | 1 | 2
  /** Shared by the four legs of one fork, 0 elsewhere. */
  fork: number
}
export interface Tile {
  x: number
  z: number
  surface: Surface
}

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const key = (x: number, z: number) => x * 1_000_003 + z
export const within = (l: Leg, x: number, z: number) => x >= l.x0 && x < l.x1 && z >= l.z0 && z < l.z1
/** Centre line of a leg, measured across its direction of travel. */
export const middle = (l: Leg) => (l.dir === 'left' ? (l.x0 + l.x1) / 2 : (l.z0 + l.z1) / 2)

export class Track {
  legs: Leg[] = []
  items: Item[] = []
  tiles = new Map<number, Tile>()
  /** Increases when tiles change, so the renderer knows to rebuild. */
  version = 0
  dist = 0
  private readonly cruise: boolean
  private random: () => number
  private nextId = 1
  private nextFuel = 75
  private nextGift = 45
  private zone: Surface = 'normal'
  private zoneLegs = 3
  /** Ordinary legs left before another set piece may appear. */
  private rest = 2
  private forkCount = 0
  private feverCount = 0

  /** `cruise` builds an endless straight road without items, for the title scene. */
  constructor(seed: number, cruise = false) {
    this.cruise = cruise
    this.random = rng(seed)
    this.addLeg({
      dir: 'left',
      x0: -2,
      x1: 3,
      z0: -3,
      z1: 15,
      surface: 'normal',
      fever: false,
      feverType: 0,
      dist: 0,
      length: 15,
      branch: 0,
      fork: 0,
    })
    if (!cruise) {
      // Leave the opening straightaway clean until the first turn, matching the original intro.
    }
  }

  private pick(min: number, max: number) {
    return min + Math.floor(this.random() * (max - min + 1))
  }

  private addLeg(leg: Leg) {
    this.legs.push(leg)
    this.dist = leg.dist + leg.length
    if (!leg.fever) {
      for (let x = leg.x0; x < leg.x1; x++)
        for (let z = leg.z0; z < leg.z1; z++) {
          if (!this.tiles.has(key(x, z))) this.tiles.set(key(x, z), { x, z, surface: leg.surface })
        }
    }
    this.version++
  }

  private item(kind: ItemKind, x: number, z: number, dist: number) {
    this.items.push({ id: this.nextId++, kind, x, z, dist, taken: false })
  }

  /**
   * Places an L-shaped drift line wrapping around the 90° corner between `prev` and `next`:
   * 2–3 coins leading into the corner, an apex coin (or fuel/gift when due), and 3–4 coins exiting it.
   */
  private cornerCoins(prev: Leg, next: Leg) {
    if (prev.dir === next.dir || prev.fever || next.fever) return
    const cx = prev.dir === 'left' ? middle(prev) : middle(next)
    const cz = prev.dir === 'left' ? middle(next) : middle(prev)
    const free = (x: number, z: number) =>
      this.solid(x, z) && !this.items.some((it) => Math.hypot(it.x - x, it.z - z) < 0.9)

    let special: ItemKind | null = null
    if (next.dist >= this.nextFuel) {
      special = 'fuel'
      this.nextFuel = next.dist + 64 + Math.min(48, next.dist * 0.025)
    } else if (next.dist >= this.nextGift) {
      special = 'gift'
      this.nextGift = next.dist + 26
    }

    const before = this.pick(2, 3)
    const after = this.pick(3, 4)

    // 2–3 coins leading INTO the corner along `prev`
    for (let i = before; i >= 1; i--) {
      const x = prev.dir === 'left' ? cx : cx - i
      const z = prev.dir === 'left' ? cz - i : cz
      const inPrev = prev.dir === 'left' ? z >= prev.z0 + 1.5 : x >= prev.x0 + 1.5
      if (inPrev && free(x, z)) this.item('coin', x, z, Math.max(0, next.dist - i))
    }

    // Apex item right at the corner bend (fuel, gift, or coin)
    if (free(cx, cz)) this.item(special ?? 'coin', cx, cz, next.dist)

    // 3–4 coins coming OUT of the corner along `next`
    for (let i = 1; i <= after; i++) {
      const x = next.dir === 'left' ? cx : cx + i
      const z = next.dir === 'left' ? cz + i : cz
      const inNext = next.dir === 'left' ? z <= next.z1 - 1.5 : x <= next.x1 - 1.5
      if (inNext && free(x, z)) this.item('coin', x, z, next.dist + i)
    }
  }

  /** Adds a leg that turns away from the last one. `straight` is the clear road between the two corners. */
  private turn(width: number, straight: number, surface: Surface) {
    const last = this.legs[this.legs.length - 1]
    const length = straight + width
    const next: Leg = {
      ...last,
      surface,
      fever: false,
      branch: 0,
      fork: 0,
      dist: this.dist,
      length,
      ...(last.dir === 'left'
        ? { dir: 'right', z0: last.z1 - width, x1: last.x1 + length }
        : { dir: 'left', x0: last.x1 - width, z1: last.z1 + length }),
    }
    this.addLeg(next)
    return next
  }

  /** Continues the last leg in the same direction on the same centre line, possibly wider or narrower. */
  private straightOn(width: number, length: number, surface: Surface) {
    const last = this.legs[this.legs.length - 1]
    const across = middle(last) - width / 2
    const next: Leg = {
      ...last,
      surface,
      dist: this.dist,
      length,
      ...(last.dir === 'left'
        ? { x0: across, x1: across + width, z0: last.z1, z1: last.z1 + length }
        : { z0: across, z1: across + width, x0: last.x1, x1: last.x1 + length }),
    }
    this.addLeg(next)
    return next
  }

  private row(leg: Leg, kinds: ItemKind[], from: number) {
    kinds.forEach((kind, i) => {
      const along = from + i + 0.5
      if (leg.dir === 'left') this.item(kind, middle(leg), leg.z0 + along, leg.dist + along)
      else this.item(kind, leg.x0 + along, middle(leg), leg.dist + along)
    })
  }

  /** Road surface for the next segment. Neighbouring segments often differ. */
  private weather() {
    if (this.zoneLegs-- <= 0) {
      const special: Surface[] = this.dist < 220 ? ['ice', 'snow'] : ['ice', 'snow', 'storm']
      const others = special.filter((s) => s !== this.zone)
      this.zone =
        this.dist > 90 && (this.zone === 'normal' || this.random() < 0.35)
          ? others[this.pick(0, others.length - 1)]
          : 'normal'
      this.zoneLegs = this.pick(1, 3)
    }
    return this.zone
  }

  /** Adds the next ordinary leg or set piece. Widths, lengths and weather tighten with distance. */
  private extend() {
    const last = this.legs[this.legs.length - 1]
    if (this.cruise) {
      this.addLeg({ ...last, z0: last.z1, z1: last.z1 + 20, dist: this.dist, length: 20 })
      return
    }
    if (this.rest-- <= 0) {
      const { fork, zigzag, bridge } = PATTERN
      const roll = this.random()
      this.rest = this.pick(1, 2)
      if (roll < fork.chance) {
        if (this.dist > fork.from) return this.addFork()
      } else if (roll < fork.chance + zigzag.chance) {
        if (this.dist > zigzag.from) return this.addZigzag()
      } else if (roll < fork.chance + zigzag.chance + bridge.chance && this.dist > bridge.from)
        return this.addBridge()
    }
    const hard = Math.min(1, this.dist / 1800)
    const surface = this.weather()
    const minWidth = surface === 'ice' || last.surface === 'ice' ? 4 : 3
    const width = Math.max(minWidth, 5 - Math.floor(hard * 2.2 + this.random() * (0.6 + hard)))
    const next = this.turn(width, this.pick(4, 11 + Math.round(hard * 2)), surface)
    this.cornerCoins(last, next)
  }

  /**
   * A square loop around a hollow centre. The road splits at the near corner and both arms, one turn each,
   * meet again at the far corner. The slippery or stormy arm carries fuel and the calm one a Fever gift.
   */
  addFork() {
    const p = PATTERN.fork
    let approach: Leg | null = null
    let chained = 0
    do {
      const rough: Surface[] = this.dist < 180 ? ['ice', 'snow'] : ['ice', 'snow', 'storm']
      const fuelSurface = rough[this.pick(0, rough.length - 1)]
      const calm: Surface[] = fuelSurface === 'snow' ? ['normal'] : ['normal', 'snow']
      const giftSurface = calm[this.pick(0, calm.length - 1)]
      const fuelBranch = this.random() < 0.5 ? 1 : 2
      const w = fuelSurface === 'ice' ? p.iceLane : p.lane
      // Chained loops use a tighter connecting leg to form multi-hole diamond lattices.
      approach = this.turn(
        w,
        chained > 0 ? this.pick(Math.max(4, w), Math.max(5, w + 1)) : this.pick(5, 7),
        'normal',
      )
      const gap = this.pick(p.gap[0], p.gap[1])
      const size = 2 * w + gap,
        x0 = approach.x1 - w,
        z0 = approach.z1 - w,
        x1 = x0 + size,
        z1 = z0 + size
      const fork = ++this.forkCount
      const arm = (branch: 1 | 2, dir: Dir, second: boolean): Leg => ({
        dir,
        x0: dir === 'left' && second ? x1 - w : x0,
        x1: dir === 'left' && !second ? x0 + w : x1,
        z0: dir === 'right' && second ? z1 - w : z0,
        z1: dir === 'right' && !second ? z0 + w : z1,
        surface: branch === fuelBranch ? fuelSurface : giftSurface,
        fever: false,
        feverType: 0,
        dist: approach!.dist + approach!.length + (second ? size - w : 0),
        length: size - w,
        branch,
        fork,
      })
      for (let x = x1 - w; x < x1; x++)
        for (let z = z1 - w; z < z1; z++) this.tiles.set(key(x, z), { x, z, surface: 'normal' })
      const arms = [arm(1, 'left', false), arm(2, 'right', false)]
      for (const l of [...arms, arm(1, 'right', true), arm(2, 'left', true)]) this.addLeg(l)
      // The prize is last in the row, out of reach of a magnet passing on the other arm.
      for (const l of arms)
        this.row(l, ['coin', 'coin', 'coin', l.branch === fuelBranch ? 'fuel' : 'gift'], w)
      const straight = this.pick(5, 7) + 4
      const exit: Leg = {
        ...approach,
        dir: this.random() < 0.5 ? 'left' : 'right',
        x0: x1 - w,
        x1,
        z0: z1 - w,
        z1,
        dist: this.dist,
        length: straight,
      }
      if (exit.dir === 'left') exit.z1 += straight
      else exit.x1 += straight
      this.addLeg(exit)
      // Whichever arm was taken, the other prize was missed, so the regular schedule stays nearly as it was.
      this.nextFuel = Math.max(this.nextFuel, this.dist + 12)
      this.nextGift = Math.max(this.nextGift, this.dist + 10)
      chained++
    } while (chained < 3 && this.random() < p.chain)
    this.zone = 'normal'
  }

  /** A staircase of short equal corners with straight-up columns of coins across it. */
  addZigzag() {
    const p = PATTERN.zigzag
    const surfaces: Surface[] =
      this.dist < 240 ? ['normal', 'normal', 'snow'] : ['normal', 'snow', 'ice']
    const surface: Surface = surfaces[this.pick(0, surfaces.length - 1)]
    const lane = surface === 'ice' ? p.lane + 1 : p.lane
    const step = surface === 'ice' ? p.step + 1 : p.step
    const legs = [this.turn(lane, 5, surface)]
    const count = this.pick(p.pairs[0], p.pairs[1]) * 2
    // Corners sit `step` apart. The last leg runs longer, because the road after it may be wider.
    for (let i = 1; i <= count; i++)
      legs.push(this.turn(lane, step - lane + (i === count ? 3 : 0), surface))
    const a = legs[1],
      b = legs[2]
    const diagonal =
      a.dir === 'left' ? middle(a) - middle(b) + step / 2 : middle(b) - middle(a) - step / 2
    const first = Math.round(diagonal - (p.columns - 1) / 2)
    for (const leg of legs.slice(1))
      for (let x = leg.x0; x < leg.x1; x++)
        for (let z = leg.z0; z < leg.z1; z++) {
          const column = x - z - first
          if (this.legAt(x, z) === leg && column >= 0 && column < p.columns)
            this.item('coin', x + 0.5, z + 0.5, leg.dist)
        }
    this.zone = 'normal'
  }

  /** A two-wide straight with coins and fuel that ends on an ice pad. */
  addBridge() {
    const p = PATTERN.bridge
    this.turn(p.approach, this.pick(5, 6), 'normal')
    const length = this.pick(p.length[0], p.length[1])
    const bridgeSurfaces: Surface[] = this.dist < 220 ? ['normal', 'snow'] : ['normal', 'snow', 'storm']
    const bridge = this.straightOn(
      p.lane,
      length,
      bridgeSurfaces[this.pick(0, bridgeSurfaces.length - 1)],
    )
    this.row(bridge, ['coin', 'coin', 'coin', 'fuel', 'coin', 'coin', 'coin'], 0)
    this.nextFuel = Math.max(this.nextFuel, bridge.dist + 72)
    this.straightOn(p.approach, p.pad + 4, 'ice')
    this.zone = 'normal'
  }

  /**
   * Starts Fever where the sleigh is: the road ahead is thrown away and replaced by the rainbow road,
   * then normal road carries straight on from its far end. `from` is the leg the sleigh is on.
   */
  startFever(from: Leg, x: number, z: number, dist: number, roads: number, runway: number) {
    const kept = this.legs.filter(
      (l) =>
        l !== from &&
        l.dist < from.dist &&
        !(from.branch && l.fork === from.fork && l.branch !== from.branch),
    )
    const right = from.dir === 'right'
    const width = ROAD.feverWidth
    const x0 = Math.round((right ? x + 1 : middle(from)) - width / 2)
    // The rainbow road begins above everything already driven, so the two never overlap.
    const z0 = Math.max(right ? from.z1 : Math.floor(z) + 2, ...kept.map((l) => l.z1))
    const last: Leg = right ? { ...from, x1: Math.min(from.x1, x0 + width) } : { ...from, z1: z0 }
    this.legs = [...kept, last]
    for (const [k, t] of this.tiles)
      if (!this.legs.some((l) => within(l, t.x, t.z))) this.tiles.delete(k)
    this.items = []
    const pad: Leg = {
      dir: 'left',
      x0,
      x1: x0 + width,
      z0: right ? from.z0 : Math.floor(z),
      z1: z0,
      surface: from.surface,
      fever: false,
      feverType: 0,
      dist,
      length: Math.max(0, z0 - z),
      branch: 0,
      fork: 0,
    }
    this.addLeg(pad)
    const length = roads * ROAD.feverLength
    const fever: Leg = {
      ...pad,
      z0,
      z1: z0 + length,
      surface: 'normal',
      fever: true,
      feverType: this.feverCount++ % 4,
      dist: this.dist,
      length,
    }
    this.addLeg(fever)
    for (let i = 2; i < length - 6; i++)
      for (const lane of FEVER.lanes) this.item('coin', x0 + lane, z0 + i + 0.5, fever.dist + i)
    // The next corner takes up to `width` rows at the end of the runway.
    const exit = Math.ceil(runway) + width
    this.addLeg({
      ...fever,
      fever: false,
      z0: fever.z1,
      z1: fever.z1 + exit,
      dist: this.dist,
      length: exit,
    })
    this.zone = 'normal'
    this.zoneLegs = 1
    this.rest = 1
    this.nextFuel = this.dist
    this.nextGift = this.dist + 20
    return fever
  }

  /** The leg after `leg` for a sleigh that takes `branch` at the next split. */
  after(leg: Leg, branch: 1 | 2) {
    const want = leg.branch || branch
    for (let i = this.legs.indexOf(leg) + 1; i < this.legs.length; i++)
      if (!this.legs[i].branch || this.legs[i].branch === want) return this.legs[i]
    return null
  }

  generateTo(dist: number) {
    while (this.dist < dist) this.extend()
  }

  /** Drops road and items far behind the sleigh. */
  prune(dist: number) {
    while (this.legs.length > 2 && this.legs[0].dist + this.legs[0].length < dist - 34) {
      const old = this.legs.shift()!
      for (let x = old.x0; x < old.x1; x++)
        for (let z = old.z0; z < old.z1; z++) {
          if (!this.legs.some((l) => within(l, x, z))) this.tiles.delete(key(x, z))
        }
      this.items = this.items.filter((i) => i.dist > dist - 34 && !i.taken)
      this.version++
    }
  }

  /** The newest leg covering a point that also passes `test`. */
  legAt(x: number, z: number, test?: (l: Leg) => boolean) {
    for (let i = this.legs.length - 1; i >= 0; i--) {
      const l = this.legs[i]
      if (within(l, x, z) && (!test || test(l))) return l
    }
    return null
  }
  tileAt(x: number, z: number) {
    return this.tiles.get(key(Math.floor(x), Math.floor(z)))
  }
  feverAt(x: number, z: number) {
    return this.legs.find((l) => l.fever && within(l, x, z))
  }
  solid(x: number, z: number) {
    return !!this.tileAt(x, z) || !!this.feverAt(x, z)
  }
}
