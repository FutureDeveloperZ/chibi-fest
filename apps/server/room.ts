import { randomBytes, randomInt } from 'node:crypto'
import { WebSocket } from 'ws'
import { canEmote, interruptsEmote } from '../../packages/networking/emotes'
import {
  type Ack,
  encoder,
  type MatchEmote,
  type Member,
  type Message,
} from '../../packages/networking/protocol'
import { actions, phrases } from '../../packages/networking/social'
import { encodeSurvivalFrame, serializeSurvival } from '../../packages/networking/survival-protocol'
import { createMatch, step } from '../../packages/simulation/index'
import {
  chooseUpgrade,
  createSurvival,
  type Survival,
  type SurvivalEvent,
  stepSurvival,
} from '../../packages/simulation/survival'
import { type Input, type Match, type Mode, rules } from '../../packages/simulation/types'
import { Relationships } from './relationships'
export interface Seat {
  social: Relationships
  ticket: string
  member: Member
  socket: WebSocket | null
  input: Input
  received: number
  ack: Ack
  emote?: MatchEmote
  emoteHp?: number
  emoteAt?: number
  expiry?: ReturnType<typeof setTimeout>
}
export interface Limits {
  players: number
  grace: number
  countdown: number
}

const neutral = (): Input => ({ x: 0, z: 0, aimX: 0, aimZ: 0 })
export function send(socket: WebSocket | null, packet: Message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet))
}

export class Party {
  seats: Seat[] = []
  match: Match | null = null
  survival: Survival | null = null
  leader = 0
  private timer?: ReturnType<typeof setTimeout>
  private startTime = 0
  private lastTick = 0
  private encode = encoder()
  private forceFull = true
  private events: Match['events'] = []
  private survivalEvents: SurvivalEvent[] = []
  constructor(
    readonly code: string,
    readonly mode: Mode,
    public map: number,
    readonly listed: boolean,
    private limits: Limits,
    private destroy: () => void,
    private emoteDurations: ReadonlyMap<string, number>,
  ) {}
  get playing() {
    return !!(this.match || this.survival)
  }
  get full() {
    return this.seats.length >= Math.min(this.limits.players, rules[this.mode].players)
  }
  attach(socket: WebSocket, name: string, character: string) {
    const seat: Seat = {
      social: new Relationships(),
      ticket: randomBytes(24).toString('hex'),
      socket,
      received: 0,
      ack: [0, 0],
      input: neutral(),
      member: { slot: this.seats.length, name, character, ready: false, connected: true },
    }
    this.seats.push(seat)
    this.publish()
    return seat
  }
  resume(socket: WebSocket, seat: Seat) {
    clearTimeout(seat.expiry)
    this.forceFull = true
    seat.socket = socket
    seat.member.connected = true
    this.publish()
    if (this.match) send(socket, { kind: 'start', match: this.match, slot: seat.member.slot })
    else if (this.survival)
      send(socket, {
        kind: 'survival_start',
        survival: serializeSurvival(this.survival),
        slot: seat.member.slot,
      })
    this.schedule()
  }
  social(seat: Seat, msg: Record<string, unknown>) {
    if (this.playing) return
    if (msg.kind === 'chat') {
      const text = phrases.find((t) => t === msg.text)
      if (text && seat.social.chat(seat, text, this.seats)) this.publish()
    } else {
      const action = actions.find((a) => a === msg.action)
      const target = this.seats.find((s) => s.member.slot === msg.slot)
      if (action && target) {
        seat.social.act(seat, target, action)
        this.publish()
      }
    }
  }
  private publish() {
    const players = this.seats.map((seat) => seat.member)
    if (!this.seats[this.leader]?.socket)
      this.leader = Math.max(
        0,
        this.seats.findIndex((s) => s.socket),
      )
    for (const seat of this.seats)
      send(seat.socket, {
        kind: 'room',
        ticket: seat.ticket,
        room: {
          social: seat.social.view(seat, this.seats),
          code: this.code,
          public: this.listed,
          mode: this.mode,
          map: this.map,
          leader: this.leader,
          self: seat.member.slot,
          players,
          playing: this.playing,
        },
      })
  }
  outfit(seat: Seat, character: string) {
    if (this.playing || seat.member.character === character) return
    seat.member.character = character
    this.publish()
  }
  setMap(seat: Seat, map: number) {
    if (
      this.playing ||
      seat.member.slot !== this.leader ||
      this.map === map ||
      !rules[this.mode].maps[map]
    )
      return
    this.map = map
    this.publish()
  }
  ready(seat: Seat, value: boolean) {
    if (this.playing || seat.member.ready === value) return
    seat.member.ready = value
    if (this.seats.length >= 2 && this.seats.every((s) => s.socket && s.member.ready)) {
      this.forceFull = true
      if (this.mode === 'survival') {
        this.survival = createSurvival({
          characters: this.seats.map((s) => s.member.character),
          seed: randomInt(1, 0x7fffffff),
          difficulty: 2,
          endless: this.map === 1,
        })
        this.survivalEvents = []
        this.startTime = this.lastTick = performance.now() + this.limits.countdown
        this.publish()
        const snap = serializeSurvival(this.survival)
        for (const s of this.seats)
          send(s.socket, { kind: 'survival_start', survival: snap, slot: s.member.slot })
        this.schedule()
        return
      }
      this.match = createMatch({
        mode: this.mode,
        map: this.map,
        characters: this.seats.map((s) => s.member.character),
        humans: this.seats.length,
        seed: randomInt(1, 0x7fffffff),
      })
      this.startTime = this.lastTick = performance.now() + this.limits.countdown
      this.publish()
      for (const s of this.seats)
        send(s.socket, { kind: 'start', match: this.match, slot: s.member.slot })
      this.schedule()
    } else this.publish()
  }
  pickSurvival(seat: Seat, index: number) {
    if (!this.survival) return
    chooseUpgrade(this.survival, index, seat.member.slot)
  }
  emote(seat: Seat, id: unknown) {
    if (id === null) {
      seat.emote = undefined
      return
    }
    const s = this.match
    const slot = seat.member.slot
    const player = s?.players[slot]
    const duration = typeof id === 'string' ? this.emoteDurations.get(id) : undefined
    const now = performance.now()
    if (
      typeof id !== 'string' ||
      !s ||
      s.tick === 0 ||
      !player ||
      !duration ||
      !canEmote(player) ||
      interruptsEmote(seat.input) ||
      now - (seat.emoteAt ?? -Infinity) < 450
    )
      return
    seat.emoteAt = now
    seat.emoteHp = player.hp + player.shield
    seat.emote = { slot, id, started: s.tick, until: s.tick + Math.ceil(duration * 60) }
  }

  private updateEmotes(state: Match) {
    for (const seat of this.seats) {
      if (!seat.emote) continue
      const player = state.players[seat.member.slot]
      if (
        !player ||
        !canEmote(player) ||
        state.tick >= seat.emote.until ||
        player.hp + player.shield < (seat.emoteHp ?? 0) ||
        interruptsEmote(seat.input)
      )
        seat.emote = undefined
      else seat.emoteHp = player.hp + player.shield
    }
  }

  private schedule() {
    if (this.timer || !this.playing) return
    // Schedule against the simulation clock. A drifting 16 ms interval used
    // to deliver a long gap every time it skipped past a 60 Hz boundary.
    const delay = this.lastTick + 1000 / 60 - performance.now()
    this.timer = setTimeout(
      () => {
        this.timer = undefined
        this.pump()
        this.schedule()
      },
      Math.max(1, Math.ceil(delay)),
    )
  }
  private pump() {
    if (this.survival) {
      this.pumpSurvival()
      return
    }
    const state = this.match
    const now = performance.now()
    if (!state || now < this.startTime) return
    const interval = 1000 / 60
    this.lastTick = Math.max(now - interval * 6, this.lastTick)
    const previous = state.tick
    while (now - this.lastTick >= interval) {
      this.lastTick += interval
      step(
        state,
        this.seats.map((s) => (now - s.received > 300 ? neutral() : s.input)),
      )
      this.updateEmotes(state)
      this.events.push(...state.events)
      if (state.over) {
        this.finish(true)
        return
      }
    }
    // Coalesce catch-up ticks. Intermediate events still travel exactly once.
    if (Math.floor(state.tick / 2) > Math.floor(previous / 2)) {
      const emotes = this.seats.flatMap((seat) => (seat.emote ? [seat.emote] : []))
      const payload = JSON.stringify(
        {
          kind: 'frame',
          emotes: emotes.length ? emotes : undefined,
          acks: this.seats.map((seat) => seat.ack),
          frame: this.encode(
            state,
            this.events,
            this.forceFull || state.tick % 120 < state.tick - previous,
          ),
        },
        (_, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v),
      )
      this.forceFull = false
      for (const { socket } of this.seats)
        if (socket?.readyState === WebSocket.OPEN) {
          if (socket.bufferedAmount < 131072) socket.send(payload)
          else this.forceFull = true
        }
      this.events = []
    }
  }
  private pumpSurvival() {
    const state = this.survival
    const now = performance.now()
    if (!state || now < this.startTime) return
    const interval = 1000 / 60
    this.lastTick = Math.max(now - interval * 6, this.lastTick)
    const previous = state.tick
    while (now - this.lastTick >= interval) {
      this.lastTick += interval
      stepSurvival(
        state,
        this.seats.map((s) =>
          now - s.received > 300 ? { x: 0, z: 0 } : { x: s.input.x, z: s.input.z },
        ),
      )
      this.survivalEvents.push(...state.events)
      if (state.phase === 'won' || state.phase === 'lost') {
        this.finish(true)
        return
      }
    }
    if (Math.floor(state.tick / 2) > Math.floor(previous / 2)) {
      const payload = JSON.stringify({
        kind: 'survival_frame',
        frame: encodeSurvivalFrame(state, this.survivalEvents),
      })
      for (const { socket } of this.seats)
        if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 131072) socket.send(payload)
      this.survivalEvents = []
    }
  }
  private stop() {
    clearTimeout(this.timer)
    this.timer = undefined
  }
  finish(complete = false) {
    if (!this.playing) return
    this.stop()
    const endSnap = complete && this.survival ? serializeSurvival(this.survival) : null
    for (const s of this.seats) {
      s.member.ready = false
      s.ack = [0, 0]
      s.input = neutral()
      s.emote = undefined
      s.emoteAt = undefined
      if (this.match) {
        send(
          s.socket,
          complete ? { kind: 'end', match: this.match, slot: s.member.slot } : { kind: 'cancel' },
        )
      } else if (this.survival) {
        send(
          s.socket,
          endSnap
            ? { kind: 'survival_end', survival: endSnap, slot: s.member.slot }
            : { kind: 'cancel' },
        )
      }
    }
    this.encode = encoder()
    this.match = null
    this.survival = null
    this.events = []
    this.survivalEvents = []
    this.publish()
  }
  detach(seat: Seat, immediate: boolean) {
    seat.member.connected = false
    seat.member.ready = false
    seat.socket = null
    seat.ack = [0, 0]
    seat.input = neutral()
    seat.emote = undefined
    if (!this.seats.some((s) => s.socket)) this.stop()
    const next = this.seats.find((s) => s.socket)
    if (seat.member.slot === this.leader && next) this.leader = next.member.slot
    if (immediate) this.remove(seat)
    else {
      seat.expiry = setTimeout(() => this.remove(seat), this.limits.grace)
      this.publish()
    }
  }
  private remove(seat: Seat) {
    this.finish()
    const leader = this.seats[this.leader]
    this.seats = this.seats.filter((s) => s !== seat)
    this.seats.forEach((s, i) => {
      s.social.forget(seat)
      s.member.slot = i
    })
    this.leader = Math.max(0, this.seats.indexOf(leader))
    if (this.seats.length) this.publish()
    else this.destroy()
  }
  dispose() {
    this.stop()
    for (const seat of this.seats) clearTimeout(seat.expiry)
  }
}
