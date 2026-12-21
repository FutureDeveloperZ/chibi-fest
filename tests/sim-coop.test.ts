import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { serve } from '../apps/server/service.ts'
import { connect, type Room } from '../packages/networking/index.ts'
import type { Match } from '../packages/simulation/types.ts'

async function observe(condition: () => unknown, label: string) {
  const until = performance.now() + 4000
  while (!condition()) {
    if (performance.now() > until) throw Error('Missing ' + label)
    await delay(8)
  }
}
test('two independent Zombies connections share pitch, door changes, spawns and team wipe', async (t) => {
  const server = serve({ port: 0, countdown: 20, grace: 250 })
  t.after(() => server.close())
  await once(server.wss, 'listening')
  const address = server.wss.address()
  if (!address || typeof address === 'string') throw Error('Expected local server')
  const url = 'ws://127.0.0.1:' + address.port
  function join(code?: string) {
    const data: { room?: Room; initial?: Match; result?: Match } = {}
    const link = connect(
      {
        kind: code ? 'join' : 'create',
        code,
        mode: 'zombies',
        map: 1,
        name: code ? 'Guest' : 'Leader',
        character: code ? 'c011_00' : 'c010_00',
      },
      {
        room: (r) => (data.room = r),
        start: (s) => (data.initial = s),
        end: (s) => (data.result = s),
        status: () => {},
        cancel: () => {},
      },
      url,
    )
    return { link, data }
  }
  const a = join()
  await observe(() => a.data.room, 'public address')
  const code = a.data.room!.code
  const b = join(code)
  t.after(() => {
    a.link.leave()
    b.link.leave()
  })
  await observe(() => b.data.room, 'peer')
  a.link.ready(true)
  b.link.ready(true)
  await observe(() => a.data.initial && b.data.initial, 'synchronized start')
  const match = server.rooms.get(code)!.match!
  assert.equal(match.humans, 2)
  assert.equal(match.players[1].character, 'c011_00')
  // Seed a near-door checkpoint without spending a full match earning credits.
  const door = match.stations[0]
  Object.assign(match.players[1], { x: door.x - 1.1, z: door.z, points: door.cost + 100 })
  match.time = 0.08
  b.link.input({ x: 0, z: 0, aimX: 1, aimZ: 0, pitch: 0.42, ads: true, interact: true })
  await observe(() => {
    const s = a.link.sample()
    return (
      s?.players[1].pitch === 0.42 &&
      s.players[1].ads &&
      s.stations[0].open &&
      s.players[1].points === 100
    )
  }, 'remote ADS and station purchase')
  await observe(
    () => a.link.sample()?.players.length === 3 && b.link.sample()?.players.length === 3,
    'first enemy',
  )
  assert.equal(a.link.sample()?.cover.length, match.cover.length)
  match.players[0].hp = 0
  await observe(() => b.link.sample()?.players[0].hp === 0, 'fallen leader')
  assert.equal(match.over, false)
  match.players[1].hp = 0
  await observe(() => a.data.result && b.data.result, 'shared results')
  assert.equal(a.data.result?.winner, 1)
  assert.deepEqual(a.data.result, b.data.result)
  a.link.leave()
  b.link.leave()
  await observe(() => server.rooms.size === 0, 'room cleanup')
})
