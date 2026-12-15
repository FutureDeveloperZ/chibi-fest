import { relative } from '../packages/engine/perspective.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, open, step } from '../packages/simulation/index.ts'
import { activeBreach, airfieldRoof } from '../packages/simulation/airfield.ts'
import { chase, interact } from '../packages/simulation/zombies.ts'
import { player } from '../packages/simulation/roster.ts'
import { encoder } from '../packages/networking/protocol.ts'
import { readFileSync } from 'node:fs'

const forward = relative({ x: 0, z: -1, aimX: 0, aimZ: 0 }, Math.PI / 2)
const use = { ...forward, x: 0, interact: true }

test('Airfield spawn, locked apron, physical wreck and independent side gates', () => {
  const s = createMatch({ mode: 'zombies', humans: 4 })
  for (const p of s.players) assert(open(s, p.x, p.z))
  const me = s.players[0]
  assert.equal(airfieldRoof(me.x, me.z), 7.2)
  for (let k = 0; k < 300; k++) step(s, [forward])
  assert(me.x < -4)
  const apron = s.stations[2]
  me.points = 750
  interact(s, me, use)
  assert(apron.open)
  for (let k = 0; k < 180; k++) step(s, [forward])
  assert(me.x > 6 && me.x < 8)
  assert.equal(airfieldRoof(me.x, me.z), Infinity)
  assert(!open(s, 9, 0))
  const send = encoder()
  assert(send(s, [], true).state.cover)
  assert.equal(send(s, [], false).state.cover, undefined)
  const windows = s.stations.filter((q) => q.kind === 'window')
  assert.equal(windows.filter((w) => activeBreach(s, w)).length, 4)
  me.points = 2000
  for (const [i, q] of s.stations.slice(0, 2).entries()) {
    Object.assign(me, { x: q.x - 1, z: q.z, swapLock: false })
    assert(!open(s, q.x, q.z))
    interact(s, me, use)
    assert(q.open && open(s, q.x, q.z))
    assert.equal(windows.filter((w) => activeBreach(s, w)).length, 5 + i)
    assert.equal(send(s, [], false).state.cover, s.cover)
  }
  assert.equal(me.points, 0)
})

test('Zombies route around the plane and through opened service gates', () => {
  const s = createMatch({ mode: 'zombies' })
  const p = s.players[0]
  p.points = 4000
  for (const gate of s.stations.slice(0, 5)) {
    Object.assign(p, { x: gate.x - 1, z: gate.z, swapLock: false })
    interact(s, p, use)
  }
  const bot = player(s, 1)
  s.players.push(bot)
  for (const w of s.stations.filter((q) => q.kind === 'window' && !q.deck)) {
    for (const [x, z] of [
      [-15, 0],
      [0, 0],
      [20, 11],
      [16, 0],
      [4, 8],
      [18, -10],
      [-1, -11],
      [20, -5],
      [-20, -11],
      [15, 9],
    ]) {
      Object.assign(p, { x, z, protection: 100 })
      Object.assign(bot, {
        x: w.x - w.normal!.x * 0.63,
        z: w.z - w.normal!.z * 0.63,
        nextThink: 0,
        breach: s.stations.indexOf(w),
      })
      const close = () => Math.hypot(x - bot.x, z - bot.z) < 1.4
      for (s.tick = 0; s.tick < 3900 && !close(); s.tick++) chase(s, bot)
      assert(close(), `Window ${w.x},${w.z} could not reach ${x},${z}`)
    }
  }
})

test('Blender export includes seven independent gates and prelit scenery, cabin and landings', () => {
  const data = readFileSync(new URL('../public/environment/airfield.glb', import.meta.url))
  assert.equal(data.readUInt32LE(8), data.length)
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString())
  for (const mesh of gltf.meshes) {
    assert.equal(mesh.primitives.length,1,mesh.name)
    const { COLOR_0, TEXCOORD_0, POSITION } = mesh.primitives[0].attributes
    const color=gltf.accessors[COLOR_0], chart=gltf.accessors[TEXCOORD_0]
    assert.equal(color.type,'VEC4',mesh.name)
    assert(color.normalized&&chart.normalized,mesh.name)
    assert.equal(chart.count,gltf.accessors[POSITION].count,mesh.name)
    assert.equal(color.count,chart.count,mesh.name)
    // A control panel once slid along with the opposite landing door.
    if(mesh.name.startsWith('Door')){
      const bounds=gltf.accessors[POSITION]
      if(mesh.name.includes('L_'))assert(bounds.max[2]<.001,mesh.name)
      else assert(bounds.min[2]>-.001,mesh.name)
    }
  }
  for (const prefix of [
    'Gate1_Armor',
    'Gate2_Armor',
    'Gate3_',
    'Gate4_',
    'Gate5_',
    'Gate6_',
    'Gate7_',
    'Exterior_Terminal',
    'Helideck_Ingress',
    'Sublevel_Ingress',
    'Cabin_',
    'Helideck_',
    'Sublevel_',
    'Door2R_',
    'Roof_',
    'Airfield_Tarmac',
    'Airfield_Wreck',
    'Airfield_Radar',
  ])
    assert(
      gltf.nodes.some((node: { name: string }) => node.name.startsWith(prefix)),
      prefix,
    )
})
