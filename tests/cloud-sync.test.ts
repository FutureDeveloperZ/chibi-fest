import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import test from 'node:test'
import WebSocket from 'ws'
import { createApiHandler, signSession, verifySession } from '../apps/server/auth.ts'
import { createMemoryStore } from '../apps/server/db.ts'
import { serve } from '../apps/server/service.ts'
import { defaults, mergeProfiles } from '../packages/progression/index.ts'

test('signed session cookies verify valid payloads and reject tampering or expiry', () => {
  const secret = 'test-session-secret-1234567890'
  const token = signSession({ discordId: '123456789', exp: Date.now() + 60_000 }, secret)
  const verified = verifySession(token, secret)
  assert.equal(verified?.discordId, '123456789')
  assert.equal(verifySession(token + 'x', secret), null)
  assert.equal(verifySession(token, 'wrong-secret'), null)
  const expired = signSession({ discordId: '123456789', exp: Date.now() - 1000 }, secret)
  assert.equal(verifySession(expired, secret), null)
})

test('mergeProfiles preserves unlocked inventory, loadouts, xp, coins, and match history across devices', () => {
  const local = {
    ...defaults,
    xp: 1200,
    coins: 450,
    owned: ['None', 'Starlight', 'Rose Burst'],
    claimed: ['tour1'],
    stars: ['c010_00'],
    loadouts: [{ character: 'c010_00', effect: 'Starlight', pet: true }],
    history: [
      {
        mode: 'zombies' as const,
        win: false,
        score: 12,
        kills: 80,
        seconds: 600,
        at: 1000,
        xp: 140,
        online: true,
      },
    ],
  }
  const remote = {
    ...defaults,
    xp: 900,
    coins: 700,
    owned: ['None', 'Starlight', 'Golden Halo'],
    claimed: ['win1'],
    stars: ['c011_00'],
    loadouts: [{ character: 'c011_00', effect: 'Golden Halo', pet: false }],
    history: [
      {
        mode: 'zombies' as const,
        win: true,
        score: 18,
        kills: 120,
        seconds: 900,
        at: 2000,
        xp: 200,
        online: false,
      },
    ],
  }
  const merged = mergeProfiles(local, remote)
  assert.equal(merged.xp, 1200)
  assert.equal(merged.coins, 700)
  assert.deepEqual(new Set(merged.owned), new Set(['None', 'Starlight', 'Rose Burst', 'Golden Halo']))
  assert.deepEqual(new Set(merged.claimed), new Set(['tour1', 'win1']))
  assert.deepEqual(new Set(merged.stars), new Set(['c010_00', 'c011_00']))
  assert.equal(merged.loadouts.length, 2)
  assert.deepEqual(
    merged.history.map((h) => h.at),
    [2000, 1000],
  )
})

test('Discord OAuth session & profile API syncs with Enikk wishInventories collection', async () => {
  const store = createMemoryStore({
    '999888777': {
      gems: 12000,
      tickets: 15,
      highQualityMolds: 4,
      midQualityMolds: 9,
      units: { '10': 3, '11': 1 },
      revision: 5,
    },
  })
  const secret = 'api-test-secret-0987654321'
  const handleApi = createApiHandler({
    store,
    config: {
      clientId: 'discord-client-id',
      clientSecret: 'discord-client-secret',
      sessionSecret: secret,
      secureCookies: false,
    },
  })
  const server = createServer((req, res) => {
    void handleApi(req, res)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as { port: number }
  const base = `http://127.0.0.1:${port}`

  try {
    const me0 = await fetch(`${base}/api/auth/me`).then((r) => r.json())
    assert.equal(me0.configured, true)
    assert.equal(me0.authenticated, false)

    const unauth = await fetch(`${base}/api/profile`)
    assert.equal(unauth.status, 401)

    await store.upsertDiscordUser({
      discordId: '999888777',
      username: 'commander_wolf',
      globalName: 'Wolf',
      avatar: 'abc123',
    })
    const cookie = `cf_session=${encodeURIComponent(signSession({ discordId: '999888777', exp: Date.now() + 60_000 }, secret))}`

    // Authenticated /api/auth/me returns Enikk wishInventories gems, tickets, molds & units
    const me1 = await fetch(`${base}/api/auth/me`, { headers: { Cookie: cookie } }).then((r) => r.json())
    assert.equal(me1.authenticated, true)
    assert.equal(me1.user.discordId, '999888777')
    assert.equal(me1.profile.coins, 12000)
    assert.equal(me1.inventory.gems, 12000)
    assert.equal(me1.inventory.tickets, 15)
    assert.deepEqual(me1.inventory.units, { '10': 3, '11': 1 })

    // Simulate Enikk bot awarding +3000 gems via /daily while player is in-game
    store.inventories.get('999888777')!.gems += 3000

    // Player earns +500 coins in-game and saves profile -> delta (+500) is applied atomically on top of bot's 15000!
    const updatedProfile = {
      ...me1.profile,
      coins: 12500,
      owned: [...me1.profile.owned, 'Neon Wings'],
      character: 'c011_00',
      loadouts: [{ character: 'c011_00', effect: 'Neon Wings', pet: true }],
    }
    const putRes = await fetch(`${base}/api/profile`, {
      method: 'PUT',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: updatedProfile }),
    })
    assert.equal(putRes.status, 200)
    const putBody = await putRes.json()
    assert.equal(putBody.inventory.gems, 15500)
    assert.equal(putBody.profile.coins, 15500)
    assert.equal(putBody.inventory.revision, 6)
    assert.ok(putBody.profile.owned.includes('Neon Wings'))

    const getBody = await fetch(`${base}/api/profile`, { headers: { Cookie: cookie } }).then((r) =>
      r.json(),
    )
    assert.equal(getBody.profile.character, 'c011_00')
    assert.equal(getBody.inventory.gems, 15500)
    assert.equal(getBody.inventory.tickets, 15)
  } finally {
    await store.close()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

test('Discord Activity VC instanceId auto-groups players into the same party and isolates other VCs', async () => {
  const service = serve({ port: 0, host: '127.0.0.1' })
  await new Promise<void>((resolve) => service.wss.once('listening', resolve))
  const { port } = service.wss.address() as { port: number }
  const url = `ws://127.0.0.1:${port}`

  function joinActivity(name: string, instanceId: string) {
    return new Promise<{ ws: WebSocket; room: { code: string; players: { name: string }[] } }>(
      (resolve, reject) => {
        const ws = new WebSocket(url)
        ws.once('error', reject)
        ws.once('open', () => {
          ws.send(
            JSON.stringify({
              kind: 'activity',
              code: instanceId,
              name,
              character: 'c010_00',
              mode: 'zombies',
              map: 2,
            }),
          )
        })
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString())
          if (msg.kind === 'room') resolve({ ws, room: msg.room })
        })
      },
    )
  }

  const sockets: WebSocket[] = []
  try {
    const a = await joinActivity('Rapi', 'vc-instance-alpha')
    sockets.push(a.ws)
    assert.equal(a.room.code, 'vc-instance-alpha')
    assert.equal(a.room.players.length, 1)

    const b = await joinActivity('Anis', 'vc-instance-alpha')
    sockets.push(b.ws)
    assert.equal(b.room.code, 'vc-instance-alpha')
    assert.equal(b.room.players.length, 2)

    const c = await joinActivity('Neon', 'vc-instance-beta')
    sockets.push(c.ws)
    assert.equal(c.room.code, 'vc-instance-beta')
    assert.equal(c.room.players.length, 1)
  } finally {
    for (const ws of sockets) ws.close()
    await service.close()
  }
})
