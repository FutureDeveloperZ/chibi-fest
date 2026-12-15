import type { Input, Match } from '../simulation/types'
import { slide } from '../simulation/arena'
import { applyFrame, type Message, type RequestRoom, type Room } from './protocol'
export type { Room, RequestRoom } from './protocol'

import type {Action,Phrase} from './social'
export interface OnlineSession {
  outfit(character:string):void
  social(action:Action,slot:number):void
  chat(text:Phrase):void
  ready(value: boolean): void
  cancel(): void
  leave(): void
  input(input: Input): void
  /** Sample once each render frame. Events are consumed by this call. */
  sample(): Match | null
}
interface Callbacks {
  room(room: Room): void
  status(message: string): void
  start(match: Match, slot: number): void
  end(match: Match, slot: number): void
  cancel(): void
}

/** Only an explicit online action creates a socket. No requests at module load. */
export function connect(request: RequestRoom, cb: Callbacks, url?: string): OnlineSession {
  const endpoint =
    url ??
    import.meta.env?.VITE_WS_URL ??
    ((location.protocol === 'https:' ? 'wss://' : 'ws://') +
      (location.port === '5173' || location.port === '5188' || location.port === '5196'
        ? location.hostname + ':8787'
        : location.host + '/ws'))
  let socket: WebSocket | undefined,
    closed = false,
    ticket = '',
    code = '',
    slot = 0
  let retry: ReturnType<typeof setTimeout> | undefined,
    attempt = 0
  let previous: Match | null = null,
    current: Match | null = null
  let events: Match['events'] = []
  let command: Input | undefined,
    sent = -Infinity,
    stamp = 0
  function send(packet: unknown) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet))
  }
  function reset() {
    current = previous = null
    events = []
    command = undefined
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
          if (!packet.room.playing && current) {
            reset()
            cb.cancel()
          }
          break
        case 'start': {
          const resumed = !!current
          previous = null
          stamp = performance.now()
          current = packet.match
          if (!resumed) cb.start(current, packet.slot)
          break
        }
        case 'frame':
          if (current) {
            previous = current
            stamp = performance.now()
            current = applyFrame(current, packet.frame)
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
          if (current) {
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
        if (current) {
          reset()
          cb.cancel()
        }
      }
    }
  }
  open()
  return {
    outfit(character){send({kind:'outfit',character})},
    social(action,slot){send({kind:'social',action,slot})},
    chat(text){send({kind:'chat',text})},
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
    input(input) {
      const edge =
        input.fire !== command?.fire || input.ads!==command?.ads || input.crouch!==command?.crouch || input.walk!==command?.walk ||
        input.interact !== command?.interact ||
        input.dash !== command?.dash ||
        input.swap !== command?.swap ||
        input.grenade !== command?.grenade ||
        input.skill !== command?.skill ||
        input.reload !== command?.reload ||
        input.buy !== command?.buy
      command = { ...input }
      const now = performance.now()
      if (now - sent >= 32 || edge) {
        send({ kind: 'input', input })
        sent = now
      }
    },
    sample() {
      if (!current) return null
      const frame = current
      const elapsed = Math.max(0, performance.now() - stamp)
      const alpha = Math.min(1, elapsed / 50)
      const players = frame.players.map((p, i) => {
        const old = previous?.players[i]
        if (!old || p.respawn > 0 || old.respawn > 0) return p
        const actor = { ...p }
        if(frame.lift?.trip?.riders.some(r=>r.id===i))return actor
        if (i === slot && command) {
          // Small bounded dead reckoning from the last authority, replaced every snapshot.
          const ahead = Math.min(elapsed, 60) / 1000
          if (p.dashTicks) slide(frame, actor, p.vx * ahead, p.vz * ahead)
          else if (
            p.hp > 0 &&
            !p.height &&
            !p.interacting &&
            frame.phase !== 'supply' &&
            frame.phase !== 'break'
          ) {
            const speed = Math.hypot(p.vx, p.vz) || 5.6
            const scale = (ahead * speed) / Math.max(1, Math.hypot(command.x, command.z))
            slide(frame, actor, command.x * scale, command.z * scale)
          }
          if (command.aimX || command.aimZ) {
            actor.aimX = command.aimX
            actor.aimZ = command.aimZ
          }
        } else if (Math.hypot(old.x - p.x, old.z - p.z) < 4) {
          actor.x = old.x + (p.x - old.x) * alpha
          actor.z = old.z + (p.z - old.z) * alpha
        }
        return actor
      })
      const result = { ...frame, players, events }
      events = []
      return result
    },
  }
}
