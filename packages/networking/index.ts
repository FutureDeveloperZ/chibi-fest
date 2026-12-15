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
    stamp = 0,
    lastSample = 0,
    intervalMs = 34
  let pred = { x: 0, z: 0, deck: 0, ready: false }
  function send(packet: unknown) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet))
  }
  function reset() {
    current = previous = null
    events = []
    command = undefined
    pred.ready = false
    lastSample = 0
    intervalMs = 34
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
            const now = performance.now()
            if (stamp > 0) {
              const gap = Math.max(20, Math.min(95, now - stamp))
              intervalMs = intervalMs * 0.8 + gap * 0.2
            }
            previous = current
            stamp = now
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
      const moving = Math.hypot(input.x, input.z) > 0.01
      const wasMoving = command ? Math.hypot(command.x, command.z) > 0.01 : false
      const edge =
        moving !== wasMoving ||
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
      if (now - sent >= 20 || edge) {
        send({ kind: 'input', input })
        sent = now
      }
    },
    sample() {
      if (!current) return null
      const frame = current
      const now = performance.now()
      const dt = lastSample ? Math.min(0.05, Math.max(0, (now - lastSample) / 1000)) : 0
      lastSample = now
      const elapsed = Math.max(0, now - stamp)
      const alpha = Math.min(1, elapsed / (intervalMs * 1.15))
      const players = frame.players.map((p, i) => {
        const old = previous?.players[i]
        if (i === slot) {
          const actor = { ...p }
          const riding = !!frame.lift?.trip?.riders.some((r) => r.id === i)
          if (
            !pred.ready ||
            riding ||
            p.hp <= 0 ||
            p.respawn > 0 ||
            p.height > 0 ||
            frame.phase === 'supply'
          ) {
            pred = { x: p.x, z: p.z, deck: p.deck, ready: true }
            return actor
          }
          // Continuous client-side movement prediction with soft authority reconciliation.
          if (command && dt > 0) {
            if (p.dashTicks) {
              slide(frame, pred, p.vx * dt, p.vz * dt)
            } else {
              const mag = Math.hypot(command.x, command.z)
              if (mag > 0.01) {
                const sprintMode = frame.mode === 'zombies' || frame.mode === 'royale'
                const base = sprintMode ? 5.6 : 6.1
                const mult =
                  (command.crouch ? 0.56 : command.ads ? 0.62 : command.walk ? 0.54 : sprintMode && command.dash && !p.exhausted ? 1.42 : 1) *
                  (p.slow ? 0.58 : 1) *
                  (p.boost ? 1.18 : 1)
                const stepDist = (dt * base * mult) / Math.max(1, mag)
                slide(frame, pred, command.x * stepDist, command.z * stepDist)
              }
            }
            const err = Math.hypot(p.x - pred.x, p.z - pred.z)
            const deckErr = Math.abs(p.deck - pred.deck)
            if (err > 3.2 || deckErr > 2.2) {
              pred.x = p.x
              pred.z = p.z
              pred.deck = p.deck
            } else {
              const k = 1 - Math.exp(-dt * (err > 1.0 ? 12 : 6.5))
              pred.x += (p.x - pred.x) * k
              pred.z += (p.z - pred.z) * k
              pred.deck += (p.deck - pred.deck) * k
            }
          }
          actor.x = pred.x
          actor.z = pred.z
          actor.deck = pred.deck
          if (command) {
            if (command.aimX || command.aimZ) {
              actor.aimX = command.aimX
              actor.aimZ = command.aimZ
            }
            if (command.pitch !== undefined) actor.pitch = command.pitch
            actor.ads = !!command.ads
            actor.crouching = !!command.crouch
          }
          return actor
        }
        if (!old || p.respawn > 0 || old.respawn > 0) return p
        const actor = { ...p }
        if (frame.lift?.trip?.riders.some((r) => r.id === i)) return actor
        if (Math.hypot(old.x - p.x, old.z - p.z) < 4) {
          actor.x = old.x + (p.x - old.x) * alpha
          actor.z = old.z + (p.z - old.z) * alpha
          if (Math.abs(old.deck - p.deck) < 2.2) actor.deck = old.deck + (p.deck - old.deck) * alpha
        }
        return actor
      })
      const result = { ...frame, players, events }
      events = []
      return result
    },
  }
}
