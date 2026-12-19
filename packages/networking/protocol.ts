import type { Match, Mode, Player, GameEvent, Station } from '../simulation/types'

export interface RequestRoom {
  kind: 'public' | 'create' | 'join' | 'activity'
  name: string
  character: string
  mode: Mode
  map: number
  code?: string
}
export interface Member {
  slot: number
  name: string
  character: string
  connected: boolean
  ready: boolean
}
import type { People } from './social'
export interface Room {
  social: People
  code: string
  public: boolean
  mode: Mode
  map: number
  leader: number
  self: number
  players: Member[]
  playing: boolean
}
export type MatchEmote = { slot: number; id: string; started: number; until: number }
export type Message =
  | { kind: 'room'; room: Room; ticket: string }
  | { kind: 'start' | 'end'; match: Match; slot: number }
  | { kind: 'frame'; frame: Frame; acks?: Ack[]; emotes?: MatchEmote[] }
  | { kind: 'cancel' }
  | { kind: 'error'; message: string }

/** Sequence and first simulation tick that consumed that input. */
export type Ack = [sequence: number, tick: number]

// Send fixed-order tuples so frequently repeated player properties need no keys.
const keys = [
  'x',
  'z',
  'vx',
  'vz',
  'aimX',
  'aimZ',
  'hp',
  'shield',
  'kills',
  'deaths',
  'respawn',
  'protection',
  'score',
  'ammo',
  'reserve',
  'maxAmmo',
  'weapon',
  'reload',
  'dash',
  'active',
  'skill',
  'burst',
  'grenade',
  'height',
  'deck',
  'breach',
  'points',
  'interacting',
  'upgraded',
  'holster',
  'perks',
  'third',
  'boothUntil',
  'boost',
  'slow',
  'overclock',
  'empowered',
  'cooldown',
  'spin',
  'dashTicks',
  'stamina',
  'sprinting',
  'exhausted',
  'kit',
  'dashX',
  'dashZ',
  'pitch',
  'ads',
  'jumpHeight',
  'crouching',
  'walking',
  'damageDealt',
  'assists',
  'streak',
  'bestStreak',
  'multiKill',
] as const satisfies readonly (keyof Player)[]
const fields = [
  'tick',
  'lift',
  'repairs',
  'time',
  'scores',
  'cube',
  'phase',
  'round',
  'bullets',
  'radius',
  'chains',
  'double',
  'purge',
  'pending',
  'nextSpawn',
  'buyTime',
  'roundReason',
  'lossStreaks',
] as const satisfies readonly (keyof Match)[]
type Row = Player[keyof Player][]
type Frame = {
  state: Partial<Match>
  actors: Row[]
  spawned?: Player[]
  stations?: [number, Station][]
  bashes?: number[]
  rescue?: [downedTicks: number, target: number, holdTicks: number][]
  jumps?: [number, boolean][]
  events: GameEvent[]
  removed?: number[]
  added?: Match['pickups']
}
function samePickup(a: Match['pickups'][number], b: Match['pickups'][number]) {
  return a.x === b.x && a.z === b.z && a.kind === b.kind && a.cd === b.cd
}
function quantize(value: Player[keyof Player]) {
  return typeof value === 'number' ? Math.round(value * 1000) / 1000 : value
}

/** One encoder per room. Keyframes and reconnects restore a full baseline. */
export function encoder() {
  let prior: Row[] = []
  const stations: Station[] = []
  const identities: Player[] = []
  let cover: Match['cover'] | undefined
  let pickups: Match['pickups'] = []
  return (match: Match, events: GameEvent[], full: boolean): Frame => {
    const state: Partial<Match> = {}
    for (const key of fields) Object.assign(state, { [key]: match[key] })
    // Royale loot is removed in place and drops append. Match in order to avoid
    // retransmitting hundreds of identical world coordinates after one pickup.
    const removed: number[] = []
    let added: Match['pickups'] | undefined
    if (full || match.mode !== 'royale') state.pickups = match.pickups
    else {
      let cursor = 0
      for (let i = 0; i < pickups.length; i++) {
        if (cursor < match.pickups.length && samePickup(pickups[i], match.pickups[cursor])) cursor++
        else removed.push(i)
      }
      if (cursor < match.pickups.length) added = match.pickups.slice(cursor)
    }
    if (match.mode === 'royale') pickups = match.pickups.slice()
    // Placements never change. A hundred static casino devices were previously
    // serialized 30 times a second. Retain copies of mutable gameplay fields.
    let changes: Frame['stations']
    if (full || stations.length !== match.stations.length) state.stations = match.stations
    for (let i = 0; i < match.stations.length; i++) {
      const q = match.stations[i],
        old = stations[i]
      if (
        !old ||
        old.open !== q.open ||
        old.boards !== q.boards ||
        old.brokenAt !== q.brokenAt ||
        old.uses !== q.uses ||
        old.until !== q.until ||
        old.openedAt !== q.openedAt ||
        old.linked !== q.linked ||
        old.cooldownUntil !== q.cooldownUntil ||
        old.target !== q.target
      ) {
        stations[i] = { ...q }
        if (!state.stations) (changes ??= []).push([i, q])
      }
    }
    let spawned: Player[] | undefined
    if (match.mode === 'zombies') {
      for (let i = match.humans; i < match.players.length; i++) {
        const enemy = match.players[i]
        // A new wave can reuse a dead actor slot with a different model.
        if (full || identities[i] !== enemy) (spawned ??= []).push(enemy)
        identities[i] = enemy
      }
    }
    // Gate purchases replace the array. Static geometry needs no per-tick resend.
    if (match.mode === 'zombies' && (full || match.cover !== cover)) {
      state.cover = match.cover
      cover = match.cover
    }
    const actors = match.players.map((p, i) => {
      const row = keys.map((key) => quantize(p[key]))
      const before = prior[i]
      prior[i] = row
      if (!before || full) return row
      const changed: Row = []
      for (let j = 0; j < row.length; j++)
        if (row[j] !== before[j] || ((keys[j] === 'holster' || keys[j] === 'third') && row[j])) {
          changed.push(j, row[j])
        }
      return changed.length >= row.length ? row : changed
    })
    // Keep the existing wire tuple stable across cached client builds.
    const jumps: Frame['jumps'] =
      match.mode === 'strike'
        ? match.players.slice(0, match.humans).map((p) => [p.jumpVelocity, p.jumpHeld])
        : undefined
    return {
      state,
      actors,
      events,
      spawned,
      jumps,
      rescue:
        match.mode === 'zombies' && match.humans > 1
          ? match.players.slice(0, match.humans).map(p => [Math.round(p.downed * 60), p.reviveTarget, p.reviveTicks])
          : undefined,
      bashes:
        match.mode === 'zombies'
          ? match.players.slice(0, match.humans).map((p) => Math.round(p.bash * 60))
          : undefined,
      stations: changes,
      removed: removed.length ? removed : undefined,
      added,
    }
  }
}
export function applyFrame(last: Match, frame: Frame): Match {
  const base = last.players.slice()
  for (const actor of frame.spawned ?? []) base[actor.id] = actor
  const players = base.map((p, i) => {
    const values = frame.actors[i]
    if (!values.length) return p
    const copy = { ...p }
    if (values.length === keys.length) {
      for (let j = 0; j < keys.length; j++) Reflect.set(copy, keys[j], values[j])
    } else {
      for (let j = 0; j < values.length; j += 2)
        Reflect.set(copy, keys[Number(values[j])], values[j + 1])
    }
    return copy
  })
  const result = { ...last, ...frame.state, players, events: frame.events }
  frame.bashes?.forEach((ticks, i) => {
    if (players[i].bash !== ticks / 60) players[i] = { ...players[i], bash: ticks / 60 }
  })
  frame.rescue?.forEach(([downedTicks, reviveTarget, reviveTicks], i) => {
    const p = players[i]
    const downed = downedTicks / 60
    if (p.downed !== downed || p.reviveTarget !== reviveTarget || p.reviveTicks !== reviveTicks)
      players[i] = { ...p, downed, reviveTarget, reviveTicks }
  })
  frame.jumps?.forEach(([jumpVelocity, jumpHeld], i) => {
    players[i] = { ...players[i], jumpVelocity, jumpHeld }
  })
  if (frame.stations) {
    result.stations = last.stations.slice()
    for (const [i, q] of frame.stations) result.stations[i] = q
  }
  if (frame.removed || frame.added) {
    result.pickups = last.pickups.slice()
    if (frame.removed)
      for (let i = frame.removed.length - 1; i >= 0; i--) result.pickups.splice(frame.removed[i], 1)
    if (frame.added) result.pickups.push(...frame.added)
  }
  return result
}
