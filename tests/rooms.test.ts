import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { serve } from '../apps/server/service'
import { connect, type Room, type RequestRoom } from '../packages/networking/index'
import type { Match } from '../packages/simulation/types'

async function until(check: () => unknown, reason: string) {
  const limit = Date.now() + 3000
  while (!check()) {
    if (Date.now() > limit) throw Error('Timeout: ' + reason)
    await sleep(10)
  }
}
async function setup() {
  const service = serve({ port: 0, players: 2, countdown: 10, grace: 1200 })
  await once(service.wss, 'listening')
  const address = service.wss.address()
  if (!address || typeof address === 'string') throw Error('No port')
  const url = 'ws://127.0.0.1:' + address.port
  function client(kind: RequestRoom['kind'], code?: string) {
    const state: {
      room?: Room
      match?: Match
      slot?: number
      results?: Match
      status: string
      cancelled: boolean
    } = { status: '', cancelled: false }
    const session = connect(
      { kind, name: 'Guest', mode: 'cube_chase', map: 1, character: 'c010_00', code },
      {
        status: (msg) => (state.status = msg),
        start: (m, slot) => {
          state.match = m
          state.slot = slot
        },
        room: (r) => (state.room = r),
        end: (m) => (state.results = m),
        cancel: () => (state.cancelled = true),
      },
      url,
    )
    return { session, state }
  }
  return { service, client, url }
}

test('private invites, simulation input, snapshots, leader controls and cleanup', async (t) => {
  const { service, client } = await setup()
  t.after(() => service.close())
  const a = client('create')
  await until(() => a.state.room, 'create')
  const code = a.state.room!.code
  assert.match(code, /^[A-Z2-9]{6}$/)
  const b = client('join', code.toLowerCase())
  await until(() => b.state.room, 'join')
  const extra = client('join', code)
  await until(() => extra.state.status === 'Room unavailable', 'reject full room')
  a.session.ready(true)
  b.session.ready(true)
  await until(() => a.state.match && b.state.match, 'start')
  assert.equal(b.state.slot, 1)
  assert.equal(b.state.match!.humans, 2)
  const party = service.rooms.get(code)!
  a.session.input({ x: 999, z: 0, aimX: 0, aimZ: -1 })
  await until(() => party.seats[0].input.x === 1, 'clamped input')
  await until(() => Number(b.session.sample()?.players[0].x) > -27, 'remote motion')
  assert.equal(a.session.sample()?.players[0].character, 'c010_00')
  b.session.cancel()
  await sleep(40)
  assert.ok(party.match)
  a.session.cancel()
  await until(() => a.state.cancelled && b.state.cancelled, 'cancel')
  assert.equal(party.match, null)
  a.session.leave()
  await until(() => b.state.room?.players.length === 1, 'leadership')
  assert.equal(b.state.room!.self, b.state.room!.leader)
  b.session.leave()
  await until(() => service.rooms.size === 0, 'room destruction')
})

test('public pairing, mid-match reconnect, authoritative results and silent disconnect expiry', async (t) => {
  const { service, client, url } = await setup()
  t.after(() => service.close())
  const a = client('public')
  await until(() => a.state.room, 'public open')
  const b = client('public')
  await until(() => b.state.room, 'public join')
  assert.equal(a.state.room!.code, b.state.room!.code)
  const party = service.rooms.get(a.state.room!.code)!
  a.session.ready(true)
  b.session.ready(true)
  await until(() => a.state.match && b.state.match, 'start')
  party.seats[1].socket!.terminate()
  await until(() => a.state.room?.players[1].connected === false, 'disconnect')
  await until(
    () => a.state.room?.players[1].connected && Number(b.session.sample()?.tick) > 6,
    'reconnect',
  )
  assert.equal(party.seats.length, 2)
  party.match!.scores[1] = 99
  party.match!.time = 0.01
  await until(() => a.state.results && b.state.results, 'results')
  assert.equal(a.state.results!.winner, 1)
  assert.deepEqual(a.state.results, b.state.results)
  a.session.leave()
  b.session.leave()
  await until(() => service.rooms.size === 0, 'cleanup')
  const socket = new WebSocket(url)
  await once(socket, 'open')
  socket.send(
    JSON.stringify({ kind: 'public', name: 'Guest', mode: 'ffa', character: 'c010_00', map: 0 }),
  )
  await until(() => service.rooms.size === 1, 'third room')
  socket.close()
  await until(() => service.rooms.size === 0, 'grace expiry')
})

test('royale deltas preserve ordered loot, player state and recovery keyframes', async () => {
  const { createMatch } = await import('../packages/simulation/index')
  const { encoder, applyFrame } = await import('../packages/networking/protocol')
  const server = createMatch({ mode: 'royale', humans: 2 })
  const encode = encoder()
  const original = structuredClone(server)
  const first = applyFrame(original, structuredClone(encode(server, [], true)))
  server.pickups.splice(3, 1)
  server.pickups.splice(99, 1)
  server.pickups.push({ kind: 'ammo', x: 3, z: 9, cd: 0 })
  server.players[1].x = 8
  server.players[1].stamina = 0
  server.players[1].exhausted = true
  server.players[2].sprinting = true
  const delta = structuredClone(encode(server, [], false))
  assert.equal(delta.state.pickups, undefined)
  const second = applyFrame(first, delta)
  assert.deepEqual(second.pickups, server.pickups)
  assert.equal(second.players[1].x, 8)
  assert.equal(second.players[1].stamina, 0)
  assert.equal(second.players[1].exhausted, true)
  assert.equal(second.players[2].sprinting, true)
  assert.notEqual(first.players[1].x, 8)
  const recovered = applyFrame(original, structuredClone(encode(server, [], true)))
  assert.deepEqual(recovered.pickups, server.pickups)
  assert.deepEqual(recovered.players, second.players)
})

test('server declines unknown games and malformed requests without allocating a room', async (t) => {
  const { service, url } = await setup()
  t.after(() => service.close())
  for (const data of [
    { kind: 'create', mode: 'zombies', character: 'c010_00', map: 0, name: 'Guest' },
    { kind: 'create', mode: 'unknown', character: 'c010_00', map: 0, name: 'A' },
    { kind: 'public', mode: 'ffa', character: 'c010_00', map: 31, name: 'B' },
    { kind: 'create', mode: 'strike', character: 'unknown', map: 0, name: 'C' },
  ]) {
    const ws = new WebSocket(url)
    await once(ws, 'open')
    let reason = ''
    ws.onmessage = (e) => {
      reason = JSON.parse(e.data).message
    }
    ws.send(JSON.stringify(data))
    await once(ws, 'close')
    assert.ok(reason)
    assert.equal(service.rooms.size, 0)
  }
})

test('party friendship, privacy, quick chat, block and removal',async t=>{
 const {service,client}=await setup()
 t.after(()=>service.close())
 const a=client('create')
 await until(()=>a.state.room,'create')
 const b=client('join',a.state.room!.code)
 await until(()=>b.state.room,'join')
 a.session.social('request',1)
 await until(()=>b.state.room?.social.incoming.includes(0),'request')
 b.session.social('request',0)
 await until(()=>a.state.room?.social.friends.includes(1),'accept')
 a.session.chat('Hello!')
 await until(()=>b.state.room?.social.messages.length,'message')
 b.session.social('block',0)
 await until(()=>b.state.room?.social.blocked.includes(0),'block')
 assert.deepEqual(b.state.room!.social.messages,[])
 assert.deepEqual(b.state.room!.social.friends,[])
 b.session.social('privacy',1)
 await until(()=>b.state.room?.social.private,'privacy')
 a.session.leave()
 await until(()=>b.state.room?.players.length===1,'leave')
 assert.deepEqual(b.state.room!.social.blocked,[])
 b.session.leave()
})

test('locker changes reach the squad and lock when the match starts', async (t) => {
  const { service, client } = await setup()
  t.after(() => service.close())
  const a = client('create')
  await until(() => a.state.room, 'create room')
  const code = a.state.room!.code
  const b = client('join', code)
  await until(() => b.state.room, 'join room')
  const party = service.rooms.get(code)!
  b.session.outfit('c011_00')
  await until(() => a.state.room?.players[1]?.character === 'c011_00', 'host sees new outfit')
  b.session.outfit('missing')
  b.session.ready(true)
  await until(() => a.state.room?.players[1]?.ready, 'guest ready')
  assert.equal(party.seats[1].member.character, 'c011_00')
  a.session.ready(true)
  await until(() => a.state.match && b.state.match, 'start match')
  assert.equal(a.state.match!.players[1].character, 'c011_00')
  b.session.outfit('c012_00')
  b.session.input({ x: 1, z: 0, aimX: 0, aimZ: -1 })
  await until(() => party.seats[1].input.x === 1, 'in-game packets processed')
  assert.equal(party.seats[1].member.character, 'c011_00')
  assert.equal(party.match!.players[1].character, 'c011_00')
  a.session.leave()
  b.session.leave()
})

test('match emotes replicate from the authenticated seat and stop on movement', async (t) => {
  const { service, client } = await setup()
  t.after(() => service.close())
  const a = client('create')
  await until(() => a.state.room, 'create')
  const b = client('join', a.state.room!.code)
  await until(() => b.state.room, 'join')
  a.session.ready(true)
  b.session.ready(true)
  await until(() => (b.session.sample()?.tick ?? 0) > 0, 'live match')
  a.session.emote('unknown-id')
  a.session.emote('talk_2')
  await until(() => b.session.emotes().some(e => e.slot === 0 && e.id === 'talk_2'), 'peer receives emote')
  assert.ok(!b.session.emotes().some(e => e.id === 'unknown-id'))
  a.session.input({ x: 1, z: 0, aimX: 0, aimZ: -1 })
  await until(() => b.session.emotes().length === 0, 'movement stops peer emote')
})
