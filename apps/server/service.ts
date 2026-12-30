import { randomInt } from 'node:crypto'
import type { Server } from 'node:http'
import { WebSocketServer } from 'ws'
import { emotes } from '../../packages/characters/emotes'
import roster from '../../packages/characters/roster.json'
import { matchIntroMs } from '../../packages/networking/protocol'
import { type Input, type Mode, rules } from '../../packages/simulation/types'
import { type Limits, Party, type Seat, send } from './room'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const characters = new Set(roster.map((r) => r.id))
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function mode(value: unknown): value is Mode {
  // Solo modes have no room simulation.
  return typeof value === 'string' && Object.hasOwn(rules, value) && rules[value as Mode].players > 1
}
function axis(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0
}
function control(data: Record<string, unknown>): Input {
  const input: Input = {
    x: axis(data.x),
    z: axis(data.z),
    aimX: axis(data.aimX),
    aimZ: axis(data.aimZ),
  }
  for (const key of [
    'fire',
    'dash',
    'skill',
    'reload',
    'bash',
    'grenade',
    'interact',
    'swap',
    'walk',
    'crouch',
    'ads',
  ] as const)
    input[key] = data[key] === true
  input.pitch =
    typeof data.pitch === 'number' && Number.isFinite(data.pitch)
      ? Math.max(-1.4, Math.min(1.4, data.pitch))
      : 0
  return input
}

interface Options extends Partial<Limits> {
  port?: number
  host?: string
  server?: Server
  maxRooms?: number
  localEmotes?: readonly { id: string; duration: number }[]
}
export function serve({
  port,
  host = '127.0.0.1',
  server,
  players = 6,
  grace = 15000,
  countdown = matchIntroMs,
  maxRooms = 64,
  localEmotes = [],
}: Options) {
  const wss = server
    ? new WebSocketServer({ server, maxPayload: 2048 })
    : new WebSocketServer({ port: port ?? 8787, host, maxPayload: 2048 })
  const durations = new Map(emotes.map((entry) => [entry.id, entry.duration]))
  for (const entry of localEmotes) {
    if (
      entry &&
      /^local-[a-z0-9-]{1,90}$/.test(entry.id) &&
      Number.isFinite(entry.duration) &&
      entry.duration > 0 &&
      entry.duration <= 300
    )
      durations.set(entry.id, entry.duration)
  }
  const rooms = new Map<string, Party>()
  let stopping = false
  wss.on('connection', (socket) => {
    let party: Party | undefined, seat: Seat | undefined
    let lastSeen = Date.now(),
      allowance = 130,
      refill = Date.now(),
      done = false
    const heartbeat = setInterval(() => {
      if (Date.now() - lastSeen > 30000 || !seat) socket.terminate()
      else socket.ping()
    }, 10000)
    socket.on('pong', () => {
      lastSeen = Date.now()
    })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearInterval(heartbeat)
      if (!stopping && !done && seat) party?.detach(seat, false)
    })
    function reject(message: string) {
      send(socket, { kind: 'error', message })
      socket.close()
    }
    socket.on('message', (raw, binary) => {
      if (done || binary || stopping) return
      const now = Date.now()
      if (now - refill >= 1000) {
        allowance = 130
        refill = now
      }
      if (--allowance < 0) return
      let msg: unknown
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return reject('Invalid message')
      }
      if (!record(msg)) return reject('Invalid message')
      if (seat && party) {
        switch (msg.kind) {
          case 'social':
          case 'chat':
            party.social(seat, msg)
            break
          case 'emote':
            party.emote(seat, msg.id)
            break
          case 'input':
            if ((party.match || party.survival) && record(msg.input)) {
              seat.input = control(msg.input)
              seat.received = performance.now()
              if (
                party.match &&
                typeof msg.seq === 'number' &&
                Number.isSafeInteger(msg.seq) &&
                msg.seq > 0
              )
                seat.ack = [msg.seq, party.match.tick + 1]
            }
            break
          case 'survival_pick':
            if (
              party.survival &&
              typeof msg.index === 'number' &&
              Number.isInteger(msg.index) &&
              msg.index >= 0 &&
              msg.index < 3
            )
              party.pickSurvival(seat, msg.index)
            break
          case 'outfit':
            if (typeof msg.character === 'string' && characters.has(msg.character))
              party.outfit(seat, msg.character)
            break
          case 'map':
            if (typeof msg.map === 'number' && Number.isInteger(msg.map)) party.setMap(seat, msg.map)
            break
          case 'ready':
            if (typeof msg.value === 'boolean') party.ready(seat, msg.value)
            break
          case 'cancel':
            if (party.leader === seat.member.slot) party.finish()
            break
          case 'leave':
            done = true
            party.detach(seat, true)
            socket.close()
            break
        }
        return
      }
      const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : ''
      if (msg.kind === 'resume') {
        party = rooms.get(code)
        seat = party?.seats.find((s) => !s.socket && s.ticket === msg.ticket)
        if (!seat || !party) return reject('Session expired')
        party.resume(socket, seat)
        return
      }
      if (
        typeof msg.name !== 'string' ||
        typeof msg.character !== 'string' ||
        !characters.has(msg.character)
      )
        return reject('Invalid player')
      if (msg.kind === 'join') {
        party = rooms.get(code)
        if (!party || party.playing || party.full) return reject('Room unavailable')
      } else if (msg.kind === 'activity') {
        const instanceKey = typeof msg.code === 'string' ? msg.code.trim().slice(0, 64) : ''
        if (
          !instanceKey ||
          !mode(msg.mode) ||
          typeof msg.map !== 'number' ||
          !Number.isInteger(msg.map) ||
          !rules[msg.mode].maps[msg.map]
        )
          return reject('Invalid activity room')
        const existing = rooms.get(instanceKey)
        if (existing && !existing.playing && !existing.full) {
          party = existing
        } else if (!existing) {
          if (rooms.size >= maxRooms) return reject('Party service is full')
          party = new Party(
            instanceKey,
            msg.mode,
            msg.map,
            false,
            { players, grace, countdown },
            () => rooms.delete(instanceKey),
            durations,
          )
          rooms.set(instanceKey, party)
        } else {
          return reject('Activity party is full or already in match')
        }
      } else {
        if (
          (msg.kind !== 'create' && msg.kind !== 'public') ||
          !mode(msg.mode) ||
          typeof msg.map !== 'number' ||
          !Number.isInteger(msg.map) ||
          !rules[msg.mode].maps[msg.map]
        )
          return reject('Mode or map unavailable')
        if (msg.kind === 'public')
          party = [...rooms.values()].find(
            (r) =>
              r.listed &&
              r.mode === msg.mode &&
              r.map === msg.map &&
              !r.playing &&
              !r.full &&
              r.seats.some((s) => s.socket),
          )
        if (!party) {
          if (rooms.size >= maxRooms) return reject('Service busy')
          let id = ''
          do {
            id = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
          } while (rooms.has(id))
          party = new Party(
            id,
            msg.mode,
            msg.map,
            msg.kind === 'public',
            { players, grace, countdown },
            () => rooms.delete(id),
            durations,
          )
          rooms.set(id, party)
        }
      }
      seat = party.attach(socket, msg.name.trim().slice(0, 24) || 'Guest', msg.character)
    })
  })
  return {
    wss,
    rooms,
    close() {
      stopping = true
      for (const room of rooms.values()) room.dispose()
      rooms.clear()
      for (const socket of wss.clients) socket.terminate()
      return new Promise<void>((resolve) => wss.close(() => resolve()))
    },
  }
}
