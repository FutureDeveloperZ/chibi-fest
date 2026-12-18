import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { weapons } from '../packages/simulation/weapons.ts'
import { createMatch, step } from '../packages/simulation/index.ts'
import { equip } from '../packages/simulation/roster.ts'
import { encoder, applyFrame } from '../packages/networking/protocol.ts'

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
test('each firearm and explosion has distinct non-clipping audio with an immediate attack', () => {
  const seen = new Set<string>()
  for (const name of [...Object.keys(weapons), 'blast']) {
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
