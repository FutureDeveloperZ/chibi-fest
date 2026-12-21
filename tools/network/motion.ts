/** Repeatable 60/120 Hz co-op playback test. Simulate ordered WebSocket bursts, not unordered UDP. */

import assert from 'node:assert/strict'
import { connect } from '../../packages/networking/index'
import { encoder } from '../../packages/networking/protocol'
import { createMatch, type Input, step } from '../../packages/simulation/index'

const dt = 1000 / 60
function run(hz: number, map: number) {
  let time = 100
  const s = createMatch({ mode: 'zombies', humans: 2, map })
  // Unobstructed straight line, with identical input for a local and remote survivor.
  s.cover = []
  for (const p of s.players)
    Object.assign(p, { x: map === 2 ? -1 : -12, z: map === 2 ? 35 : 22 - p.id * 2 })
  if (map === 2) s.players[1].x = 1
  const encode = encoder()
  const cmd: Input = { x: map === 2 ? 0 : 1, z: map === 2 ? -1 : 0, aimX: 0, aimZ: -1, dash: true }
  const outbound: { at: number; input: Input; seq: number }[] = []
  const inbound: { at: number; data: string }[] = []
  let socket: Transport
  class Transport {
    static OPEN = 1
    readyState = 1
    constructor() {
      socket = this
    }
    onmessage!: (e: { data: string }) => void
    send(text: string) {
      const { kind, input, seq } = JSON.parse(text)
      if (kind === 'input') outbound.push({ at: time + 42, input, seq })
    }
  }
  const old = globalThis.WebSocket
  const clock = performance.now
  Object.defineProperty(performance, 'now', { configurable: true, value: () => time })
  globalThis.WebSocket = Transport as unknown as typeof WebSocket
  const noop = () => {}
  const session = connect(
    { kind: 'create', mode: 'zombies', name: 'Tester', map, character: 'c010_00' },
    { room: noop, start: noop, end: noop, cancel: noop, status: noop },
    'ws://test',
  )
  socket!.onmessage({ data: JSON.stringify({ kind: 'start', match: s, slot: 0 }) })
  let held: Input = { x: 0, z: 0, aimX: 0, aimZ: -1 }
  let seq = 0,
    applied = 0,
    bytes = 0
  const speeds = [[] as number[], [] as number[]]
  let last = [s.players[0], s.players[1]]
  const ticks = map === 2 ? 80 : 132
  for (let n = 0; n <= (ticks * hz) / 60; n++) {
    time = 100 + (n * 1000) / hz
    session.input(cmd)
    if (n > 0 && n % (hz / 60) === 0) {
      while (outbound[0]?.at <= time) {
        const sent = outbound.shift()!
        held = sent.input
        seq = sent.seq
        applied = s.tick + 1
      }
      step(s, [held, held])
      if (s.tick % 2 === 0) {
        const frame = encode(s, s.events, s.tick % 120 === 0 || s.tick === 2)
        const data = JSON.stringify({
          kind: 'frame',
          frame,
          acks: [
            [seq, applied],
            [seq, applied],
          ],
        })
        const jitter = [0, 9, 24, 0, 0, 36, 1, 2, 5, 16, 3, 0, 44, 0, 4, 1][(s.tick / 2) % 16]
        inbound.push({ at: time + 42 + jitter, data })
        bytes += Buffer.byteLength(data)
      }
    }
    while (inbound[0]?.at <= time) socket!.onmessage(inbound.shift()!)
    const now = session.sample()!.players
    if (s.tick > 25)
      for (const i of [0, 1]) {
        const v = map === 2 ? last[i].z - now[i].z : now[i].x - last[i].x
        speeds[i].push(v * hz)
      }
    last = now
  }
  globalThis.WebSocket = old
  Object.defineProperty(performance, 'now', { configurable: true, value: clock })
  const stats = speeds.map((list) => {
    const avg = list.reduce((a, b) => a + b) / list.length
    const sd = Math.sqrt(list.reduce((a, b) => a + (b - avg) ** 2, 0) / list.length)
    return {
      mean: +avg.toFixed(2),
      sd: +sd.toFixed(3),
      min: +Math.min(...list).toFixed(2),
      max: +Math.max(...list).toFixed(2),
      stalls: list.filter((v) => v <= 0.01).length,
    }
  })
  console.log({
    hz,
    map,
    bytesPerSecond: Math.round((bytes * 60) / ticks),
    local: stats[0],
    remote: stats[1],
  })
  if (process.argv.includes('--assert'))
    for (const v of stats) {
      assert.ok(Math.abs(v.mean - 9.6) < 0.55 && v.sd < 0.8 && v.stalls === 0)
    }
}
for (const map of [1, 2]) for (const hz of [60, 120]) run(hz, map)
