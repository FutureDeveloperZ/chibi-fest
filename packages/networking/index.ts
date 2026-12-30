import type { Survival, SurvivalEvent } from '../simulation/survival'
import type { Input, Match } from '../simulation/types'
import { Playback } from './playback'
import { applyFrame, type MatchEmote, type Message, type RequestRoom, type Room } from './protocol'
import { applySurvivalFrame, hydrateSurvival, SurvivalPlayback } from './survival-protocol'

export type { RequestRoom, Room } from './protocol'

import type { Action, Phrase } from './social'
export interface OnlineSession {
  outfit(character: string): void
  map(index: number): void
  social(action: Action, slot: number): void
  chat(text: Phrase): void
  ready(value: boolean): void
  cancel(): void
  leave(): void
  emote(id: string | null): void
  emotes(): readonly MatchEmote[]
  input(input: Input): void
  pickUpgrade(index: number): void
  /** Sample once each render frame. Events are consumed by this call. */
  sample(): Match | null
  /** Sample once each render frame for Co-Op Rapture Survival. Events are consumed by this call. */
  sampleSurvival(): Survival | null
}
interface Callbacks {
  room(room: Room): void
  status(message: string): void
  start(match: Match, slot: number): void
  end(match: Match, slot: number): void
  survivalStart?(survival: Survival, slot: number): void
  survivalEnd?(survival: Survival, slot: number): void
  cancel(): void
}

/** Only an explicit online action creates a socket. No requests at module load. */
export function connect(request: RequestRoom, cb: Callbacks, url?: string): OnlineSession {
  const endpoint =
    url ??
    import.meta.env?.VITE_WS_URL ??
    (location.protocol === 'https:' ? 'wss://' : 'ws://') +
      (location.port === '5173' || location.port === '5188' || location.port === '5196'
        ? location.hostname + ':8787'
        : location.host + '/ws')
  let socket: WebSocket | undefined,
    closed = false,
    ticket = '',
    code = '',
    slot = 0
  let retry: ReturnType<typeof setTimeout> | undefined,
    attempt = 0
  let current: Match | null = null
  let currentSurvival: Survival | null = null
  let events: Match['events'] = []
  let survivalEvents: SurvivalEvent[] = []
  let matchEmotes: MatchEmote[] = []
  let command: Input | undefined,
    sent = -Infinity,
    seq = 0
  let lastFrameTick = -1
  let playback = new Playback()
  let survivalPlayback = new SurvivalPlayback()
  function send(packet: unknown) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet))
  }
  function reset() {
    lastFrameTick = -1
    current = null
    currentSurvival = null
    events = []
    survivalEvents = []
    matchEmotes = []
    command = undefined
    playback = new Playback()
    survivalPlayback = new SurvivalPlayback()
    sent = -Infinity
  }
  function open() {
    cb.status(ticket ? 'Reconnecting…' : 'Connecting…')
    try {
      socket = new WebSocket(endpoint)
    } catch {
      cb.status('Invalid online service address')
      return
    }
    socket.onopen = () => send(ticket ? { kind: 'resume', ticket, code } : request)
    socket.onmessage = (event) => {
      if (closed) return
      const packet: Message = JSON.parse(event.data)
      switch (packet.kind) {
        case 'room':
          attempt = 0
          code = packet.room.code
          ticket = packet.ticket
          slot = packet.room.self
          cb.status('Connected')
          cb.room(packet.room)
          if (!packet.room.playing && (current || currentSurvival)) {
            reset()
            cb.cancel()
          }
          break
        case 'start': {
          const resumed = !!current
          reset()
          slot = packet.slot
          current = packet.match
          if (!resumed) cb.start(current, packet.slot)
          break
        }
        case 'survival_start': {
          const previous = currentSurvival
          reset()
          slot = packet.slot
          const next = hydrateSurvival(packet.survival, slot)
          // The view holds this object for the whole run, so a reconnect refills it.
          currentSurvival = previous ? Object.assign(previous, next) : next
          if (!previous) cb.survivalStart?.(currentSurvival, packet.slot)
          break
        }
        case 'survival_frame':
          if (currentSurvival) {
            if (packet.frame.tick <= lastFrameTick) break
            lastFrameTick = packet.frame.tick
            applySurvivalFrame(currentSurvival, packet.frame, slot)
            survivalPlayback.receive(packet.frame, performance.now())
            survivalEvents.push(...packet.frame.events)
            if (survivalEvents.length > 256) survivalEvents.splice(0, survivalEvents.length - 256)
          }
          break
        case 'survival_end': {
          const ended = hydrateSurvival(packet.survival, packet.slot)
          reset()
          cb.survivalEnd?.(ended, packet.slot)
          break
        }
        case 'frame':
          if (current) {
            const now = performance.now()
            const tick = packet.frame.state.tick
            if (tick !== undefined && tick <= lastFrameTick) break
            if (tick !== undefined) lastFrameTick = tick
            matchEmotes = packet.emotes ?? []
            current = applyFrame(current, packet.frame)
            playback.receive(current, now, packet.acks?.[slot])
            events.push(...packet.frame.events)
            if (events.length > 256) events.splice(0, events.length - 256)
          }
          break
        case 'end':
          reset()
          cb.end(packet.match, packet.slot)
          break
        case 'cancel':
          reset()
          cb.cancel()
          break
        case 'error':
          cb.status(packet.message)
          closed = true
          socket?.close()
          if (current || currentSurvival) {
            reset()
            cb.cancel()
          }
          break
      }
    }
    socket.onclose = () => {
      if (closed) return
      if (ticket && attempt++ < 6) retry = setTimeout(open, Math.min(2000, 250 * 2 ** attempt))
      else {
        closed = true
        cb.status('Online service unavailable')
        if (current || currentSurvival) {
          reset()
          cb.cancel()
        }
      }
    }
  }
  open()
  return {
    outfit(character) {
      send({ kind: 'outfit', character })
    },
    map(index) {
      send({ kind: 'map', map: index })
    },
    social(action, slot) {
      send({ kind: 'social', action, slot })
    },
    chat(text) {
      send({ kind: 'chat', text })
    },
    ready(value) {
      send({ kind: 'ready', value })
    },
    cancel() {
      send({ kind: 'cancel' })
    },
    leave() {
      closed = true
      clearTimeout(retry)
      send({ kind: 'leave' })
      socket?.close()
      reset()
    },
    emote(id) {
      send({ kind: 'emote', id })
    },
    emotes() {
      return matchEmotes
    },
    input(input) {
      const moving = Math.hypot(input.x, input.z) > 0.01
      const wasMoving = command ? Math.hypot(command.x, command.z) > 0.01 : false
      const edge =
        moving !== wasMoving ||
        (command && Math.hypot(input.x - command.x, input.z - command.z) > 0.45) ||
        input.fire !== command?.fire ||
        input.ads !== command?.ads ||
        input.crouch !== command?.crouch ||
        input.walk !== command?.walk ||
        input.interact !== command?.interact ||
        input.dash !== command?.dash ||
        input.swap !== command?.swap ||
        input.bash !== command?.bash ||
        input.grenade !== command?.grenade ||
        input.skill !== command?.skill ||
        input.reload !== command?.reload
      command = { ...input }
      const now = performance.now()
      if (now - sent >= 20 || edge) {
        send({ kind: 'input', input, seq: ++seq })
        playback.command(seq, now, command)
        sent = now
      }
    },
    pickUpgrade(index) {
      send({ kind: 'survival_pick', index })
    },
    sample() {
      if (!current) return null
      const frame = current
      const now = performance.now()
      const players = playback.sample(frame, slot, command, now)
      const result = { ...frame, players, events }
      events = []
      return result
    },
    sampleSurvival() {
      if (!currentSurvival) return null
      survivalPlayback.sample(currentSurvival, performance.now())
      currentSurvival.events = survivalEvents
      survivalEvents = []
      return currentSurvival
    },
  }
}
