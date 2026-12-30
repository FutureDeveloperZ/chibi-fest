import { ROAD, type Surface } from './tuning.ts'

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
  private zigzag = 0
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
    })
    if (!cruise) this.coins(this.legs[0], 7)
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

  /** Places coins, plus any fuel can or gift that is due, on the straight part of a leg. */
  private coins(leg: Leg, from: number) {
    const lane = leg.dir === 'left' ? leg.x1 - leg.x0 : leg.z1 - leg.z0
    const side = Math.floor(lane / 2) + 0.5 + (lane >= 4 && this.random() < 0.6 ? this.pick(-1, 1) : 0)
    const put = (kind: ItemKind, along: number, across: number) =>
      leg.dir === 'left'
        ? this.item(kind, leg.x0 + across, leg.z0 + along + 0.5, leg.dist + along)
        : this.item(kind, leg.x0 + along + 0.5, leg.z0 + across, leg.dist + along)
    const end = (leg.dir === 'left' ? leg.z1 - leg.z0 : leg.x1 - leg.x0) - 1
    const room = end - from + 1
    const count = Math.min(room, this.pick(4, 7))
    // Cans and gifts sit in the middle of a straight, where the sleigh has settled after the corner.
    let special: ItemKind | null = null
    if (room >= 3 && leg.dist >= this.nextFuel) {
      special = 'fuel'
      this.nextFuel = leg.dist + 72 + Math.min(55, leg.dist * 0.03)
    } else if (room >= 3 && leg.dist >= this.nextGift) {
      special = 'gift'
      this.nextGift = leg.dist + 48
    }
    const middle = Math.floor(count / 2)
    for (let i = 0; i < count; i++) {
      if (special && i === middle) put(special, from + i, lane / 2)
      else put('coin', from + i, special ? lane / 2 : side)
    }
  }

  /** Adds one ordinary leg. Widths, lengths and weather tighten with distance. */
  private extend() {
    const last = this.legs[this.legs.length - 1]
    if (this.cruise) {
      this.addLeg({ ...last, z0: last.z1, z1: last.z1 + 20, dist: this.dist, length: 20 })
      return
    }
    const hard = Math.min(1, this.dist / 1800)
    if (this.zoneLegs-- <= 0) {
      const special: Surface[] = this.dist < 220 ? ['ice', 'snow'] : ['ice', 'snow', 'storm']
      this.zone =
        this.zone === 'normal' && this.dist > 90 ? special[this.pick(0, special.length - 1)] : 'normal'
      this.zoneLegs = this.pick(2, 4)
    }
    if (this.zigzag > 0) this.zigzag--
    else if (this.dist > 120 && this.random() < 0.12) this.zigzag = this.pick(3, 5)
    const minWidth = this.zone === 'ice' ? 4 : 3
    const width = Math.max(minWidth, 5 - Math.floor(hard * 2.2 + this.random() * (0.6 + hard)))
    const prev = last.dir === 'left' ? last.x1 - last.x0 : last.z1 - last.z0
    const straight = this.zigzag > 0 ? this.pick(2, 3) : this.pick(4, 11 + Math.round(hard * 2))
    const length = straight + width
    let leg: Leg
    if (last.dir === 'left')
      leg = {
        ...last,
        dir: 'right',
        z0: last.z1 - width,
        z1: last.z1,
        x0: last.x0,
        x1: last.x1 + length,
      }
    else
      leg = { ...last, dir: 'left', x0: last.x1 - width, x1: last.x1, z0: last.z0, z1: last.z1 + length }
    this.addLeg({ ...leg, surface: this.zone, fever: false, dist: this.dist, length })
    this.coins((leg = this.legs[this.legs.length - 1]), prev + (this.zigzag > 0 ? 0 : 1))
  }

  /** Appends the straight 5-wide fever road, then a normal landing strip. */
  addFever(roads: number) {
    while (this.legs[this.legs.length - 1].dir !== 'right') this.extend()
    const last = this.legs[this.legs.length - 1]
    const x1 = last.x1,
      x0 = x1 - ROAD.feverWidth
    const lead: Leg = {
      dir: 'left',
      x0,
      x1,
      z0: last.z0,
      z1: last.z1 + 7,
      surface: 'normal',
      fever: false,
      feverType: 0,
      dist: this.dist,
      length: 7,
    }
    this.addLeg(lead)
    const length = roads * ROAD.feverLength
    const feverType = this.feverCount++ % 4
    const fever: Leg = {
      ...lead,
      z0: lead.z1,
      z1: lead.z1 + length,
      fever: true,
      feverType,
      dist: this.dist,
      length,
    }
    this.addLeg(fever)
    for (let z = 3; z < length - 3; z++)
      for (let x = 0; x < 5; x++) this.item('coin', x0 + x + 0.5, fever.z0 + z + 0.5, fever.dist + z)
    this.addLeg({ ...lead, z0: fever.z1, z1: fever.z1 + 22, dist: this.dist, length: 22 })
    this.zone = 'normal'
    this.zoneLegs = 2
    this.zigzag = 0
    this.nextFuel = Math.max(this.nextFuel, this.dist)
    this.nextGift = Math.max(this.nextGift, this.dist)
    return fever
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
          if (!this.legs.some((l) => x >= l.x0 && x < l.x1 && z >= l.z0 && z < l.z1))
            this.tiles.delete(key(x, z))
        }
      this.items = this.items.filter((i) => i.dist > dist - 34 && !i.taken)
      this.version++
    }
  }

  tileAt(x: number, z: number) {
    return this.tiles.get(key(Math.floor(x), Math.floor(z)))
  }
  feverAt(x: number, z: number) {
    return this.legs.find((l) => l.fever && x >= l.x0 && x < l.x1 && z >= l.z0 && z < l.z1)
  }
  solid(x: number, z: number) {
    return !!this.tileAt(x, z) || !!this.feverAt(x, z)
  }
}
