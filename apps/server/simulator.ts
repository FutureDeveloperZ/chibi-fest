/** Two independent loopback clients for testing the optional service without a renderer. */
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { rules, type Mode } from '../../packages/simulation/types'
import { serve } from './service'
import type { Message } from '../../packages/networking/protocol'

const requested = process.argv[2] ?? 'cube_chase'
if (!Object.hasOwn(rules, requested) || requested === 'zombies')
  throw Error('Choose a multiplayer mode')
const mode = requested as Mode
const service = serve({ port: 0, countdown: 20 })
await once(service.wss, 'listening')
const address = service.wss.address()
if (!address || typeof address === 'string') throw Error('No loopback address')
function client(url: string, number: number) {
  const socket = new WebSocket(url)
  let frames = 0,
    bytes = 0,
    tick = 0,
    started = false,
    first = 0,
    last = 0
  socket.onopen = () =>
    socket.send(
      JSON.stringify({
        kind: 'public',
        name: 'Test ' + number,
        character: 'c010_00',
        mode,
        map: 0,
      }),
    )
  socket.onmessage = (event) => {
    const packet: Message = JSON.parse(event.data)
    if (
      packet.kind === 'room' &&
      !packet.room.playing &&
      !packet.room.players[packet.room.self].ready
    )
      socket.send(JSON.stringify({ kind: 'ready', value: true }))
    if (packet.kind === 'start') {
      started = true
      first = performance.now()
    }
    if (packet.kind === 'frame') {
      last = performance.now()
      frames++
      bytes += Buffer.byteLength(event.data)
      tick = packet.frame.state.tick ?? 0
    }
  }
  const timer = setInterval(() => {
    if (!started || socket.readyState !== WebSocket.OPEN) return
    const x = number ? -1 : 1
    socket.send(
      JSON.stringify({
        kind: 'input',
        input: { x, z: Math.sin(tick / 30) * 0.35, aimX: x, aimZ: 0, fire: true },
      }),
    )
  }, 33)
  return () => {
    clearInterval(timer)
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ kind: 'leave' }))
    socket.close()
    return { tick, frames, bytes, bytesPerSecond: Math.round((bytes * 1000) / (last - first)) }
  }
}
try {
  const clients = [0, 1].map((i) => client('ws://127.0.0.1:' + address.port, i))
  await sleep(5000)
  const results = clients.map((close) => close())
  await sleep(100)
  console.info({ mode, results, roomsRemaining: service.rooms.size })
  if (service.rooms.size || results.some((r) => r.frames < 1))
    throw Error('Failed session simulation')
} finally {
  await service.close()
}
