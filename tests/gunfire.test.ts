import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { customWeaponAudio, customWeaponTakes, gunfireClips } from '../packages/audio/gunfire.ts'
import { applyFrame, encoder } from '../packages/networking/protocol.ts'
import { createMatch, step } from '../packages/simulation/index.ts'
import { equip } from '../packages/simulation/roster.ts'
import { weaponCatalog } from '../packages/viewmodel/catalog.ts'

test('rocket launch and detonation remain distinct through network playback', () => {
  const s = createMatch({ mode: 'zombies', map: 1 })
  const p = s.players[0]
  equip(p, 'RL')
  p.z = 13
  const before = structuredClone(s)
  step(s, [{ x: 0, z: 0, aimX: 0, aimZ: -1, fire: true }])
  const events = [...s.events]
  for (let i = 0; i < 180 && s.bullets.length; i++) {
    step(s)
    events.push(...s.events)
  }
  const replay = applyFrame(before, JSON.parse(JSON.stringify(encoder()(s, events, true))))
  assert.deepEqual(
    replay.events.filter((e) => e.weapon === 'RL').map((e) => e.type),
    ['fire', 'blast'],
  )
})
test('each recorded gunfire and explosion clip has distinct non-clipping audio with an immediate attack', () => {
  const seen = new Set<string>()
  for (const name of gunfireClips) {
    const wav = readFileSync('packages/audio/clips/' + name + '.wav')
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.readUInt16LE(22), 1)
    assert.equal(wav.readUInt32LE(24), 24000)
    assert.equal(wav.readUInt16LE(34), 16)
    const data = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2)
    assert.ok(data.length > 4000)
    assert.ok(Math.max(...data.slice(0, 480).map(Math.abs)) > 4500, name)
    assert.ok(data.every((v) => Math.abs(v) < 32000))
    const signature = wav.subarray(44, 2048).toString('base64')
    assert.ok(!seen.has(signature))
    seen.add(signature)
  }
})

test('every weapon has three unique recorded takes and never repeats an adjacent take', async () => {
  const { weapons } = await import('../packages/simulation/weapons.ts')
  const { nextTake } = await import('../packages/audio/gunfire.ts')
  const seen = new Set<string>()
  assert.equal(nextTake(undefined, 0.99), 1)
  // The sword only has its own recordings, checked with the custom weapons below.
  for (const weapon of Object.keys(weapons).filter((w) => w !== 'BLADE')) {
    for (let i = 1; i <= 3; i++) {
      const file = readFileSync(`packages/audio/clips/${weapon}-${i}.ogg`)
      assert.equal(file.toString('ascii', 0, 4), 'OggS')
      const header = file.indexOf(Buffer.from('\x01vorbis'))
      assert.ok(header >= 0)
      assert.equal(file[header + 11], 1)
      assert.equal(file.readUInt32LE(header + 12), 44100)
      const signature = file.subarray(-1024).toString('base64')
      assert.ok(!seen.has(signature))
      seen.add(signature)
      assert.deepEqual(
        new Set([nextTake(i, 0), nextTake(i, 0.999)]),
        new Set([1, 2, 3].filter((n) => n !== i)),
      )
    }
  }
})

test('room acoustics cover both maps and separate stacked spaces at the gun position', async () => {
  const { gunRoom, roomTypes } = await import('../packages/audio/acoustics.ts')
  const { rooms: kino } = await import('../packages/simulation/kino.ts')
  const { rooms: coin } = await import('../packages/simulation/coin.ts')
  for (const { name, x, z } of kino) {
    assert.ok(roomTypes[name], name)
    assert.equal(gunRoom(1, { x, z }), roomTypes[name], name)
  }
  for (const [name, deck, x, z] of coin) {
    assert.ok(roomTypes[name], name)
    assert.equal(gunRoom(2, { x, z, deck }), roomTypes[name], name)
  }
  assert.equal(gunRoom(1, { x: 0, z: 12, deck: 0 }), 'tunnel')
  assert.equal(gunRoom(1, { x: 0, z: 12, deck: 3.2 }), 'wide')
  assert.equal(gunRoom(1, { x: -23, z: -2 }), 'outdoor')
  assert.equal(gunRoom(1, { x: 0, z: -1 }), 'wide')
  assert.equal(gunRoom(1, { x: 0, z: -30 }), 'small')
  for (const x of [-30, 30]) {
    assert.equal(gunRoom(2, { x, z: 16.5, deck: -3 }), 'tunnel')
    assert.equal(gunRoom(2, { x, z: 26, deck: 6 }), 'outdoor')
    assert.notEqual(gunRoom(2, { x, z: 26, deck: 0 }), 'outdoor')
  }
  assert.equal(gunRoom(2, { x: 0, z: 13, deck: -6 }), 'tunnel')
  assert.equal(gunRoom(2, { x: 0, z: 13, deck: 0 }), 'wide')
})

test('every custom 1:1 NIKKE weapon has valid mono Ogg Vorbis fire and reload SFX', () => {
  const catalogCustom = weaponCatalog.map((v) => v.id)
  assert.deepEqual([...customWeaponAudio].sort(), [...catalogCustom].sort())
  const seenFire = new Set<string>()
  for (const id of customWeaponAudio) {
    const takes = customWeaponTakes[id] ?? 1
    const burst = id === 'blade_goddeath' ? ['-hit'] : []
    const suffixes = [
      '',
      ...burst,
      ...(takes >= 2 ? ['-2'] : []),
      ...(takes >= 3 ? ['-3'] : []),
      '-reload',
    ]
    for (const suffix of suffixes) {
      const file = readFileSync(`public/audio/weapons/${id}${suffix}.ogg`)
      assert.equal(file.toString('ascii', 0, 4), 'OggS', `${id}${suffix}.ogg`)
      const header = file.indexOf(Buffer.from('\x01vorbis'))
      assert.ok(header >= 0, `${id}${suffix}.ogg missing vorbis header`)
      assert.equal(file[header + 11], 1, `${id}${suffix}.ogg must be mono`)
      assert.equal(file.readUInt32LE(header + 12), 32000, `${id}${suffix}.ogg sample rate`)
      assert.ok(file.length > 3500, `${id}${suffix}.ogg non-trivial size`)
      if (suffix !== '-reload') {
        const sig = file.subarray(-1024).toString('base64')
        assert.ok(!seenFire.has(sig), `${id}${suffix}.ogg must be unique`)
        seenFire.add(sig)
      }
    }
  }
})
