import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DoubleSide, Raycaster, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sunsetDirection } from '../../packages/rendering/world-light.ts'
import { duelCover, duelSpawns } from '../../packages/simulation/duel.ts'

// Test the exported, meshopt-quantized positions, including the Blender axis conversion.
const src = readFileSync('public/environment/overpass.glb')
const { scene } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '')
scene.updateMatrixWorld(true)
const skyline = scene.getObjectByName('Skyline')
const solid = scene.getObjectByName('Solid')
const decor = scene.getObjectByName('Decor')
const ray = new Raycaster()
for (const mesh of [skyline, solid, decor]) {
  assert.ok(mesh?.isMesh)
  mesh.material.side = DoubleSide
}
function hit(mesh, pos, dir) {
  ray.set(new Vector3(...pos), new Vector3(...dir).normalize())
  return ray.intersectObject(mesh, false)[0]
}
const colliders = duelCover.map((c) => {
  // Sample the actual crest of the cable flange or the back of the shelter.
  const obj = hit(
    solid,
    [c.x - (c.kind === 'drums' ? 0.54 : 0), 8, c.z + (c.kind === 'shelter' ? 0.56 : 0)],
    [0, -1, 0],
  )
  assert.ok(obj && Math.abs(c.h - obj.point.y) < 0.035, c.id + ' missing from Solid')
  return c.id
})
const samples = duelSpawns.map(({ x, z }) => [x, z])
for (const x of [-18, -9, -4, 0, 4, 9, 18]) {
  for (const z of [-13, -7.9, -4.6, 2.4, 4.6, 7.9, 13]) {
    if (!duelCover.some((c) => Math.abs(x - c.x) < c.w / 2 + 0.1 && Math.abs(z - c.z) < c.d / 2 + 0.1))
      samples.push([x, z])
  }
}
for (const [x, z] of samples) {
  const floor = hit(solid, [x, 0.18, z], [0, -1, 0])
  assert.ok(floor && Math.abs(floor.point.y) < 0.005, 'floor ' + x + ',' + z)
}
const s = sunsetDirection
let incident = 0
for (const [x, z] of [[0, 0], ...samples.slice(0, 2), [0, 6], [4, 7], [-4, 7]]) {
  for (const dx of [-0.03, 0, 0.03])
    for (const dy of [-0.03, 0, 0.03]) {
      const block = hit(skyline, [x, 1.42, z], [s.x + dx, s.y + dy, s.z])
      assert.ok(!block, 'building occludes key at ' + x + ',' + z)
      incident++
    }
}
let halo = 0
for (const x of [-20, -10, 0, 10, 20])
  for (let dx = -12; dx <= 12; dx += 2) {
    const block = hit(skyline, [x, 1.42, 0], [dx + 2 - x, 20.08, -96])
    assert.ok(!block || block.distance > 85, 'halo occluded from x=' + x)
    halo++
  }
let occupied = 0
for (let i = 0; i < 360; i++) {
  const a = (i * Math.PI) / 180
  if (hit(skyline, [0, 1.42, 0], [Math.sin(a), 0, Math.cos(a)])) occupied++
}
assert.ok(occupied >= 332, 'less than 92% skyline coverage')
console.log('Exported mesh probes', {
  cover: colliders.length,
  floor: samples.length,
  incident,
  halo,
  occupied,
})
// The sacks used to be completely buried in the masonry. Probe the exposed bottom course.
for (const sign of [-1, 1]) {
  for (const [from, to] of [
    [
      [2.4 * sign, 0.74, 0],
      [-sign, 0, 0],
    ],
    [
      [0.37, 0.74, 2 * sign],
      [0, 0, -sign],
    ],
  ]) {
    const first = hit(solid, from, to)
    assert.equal(
      Math.round(solid.geometry.attributes.color.getW(first.face.a) * 255),
      9,
      'buried sandbag at ' + from,
    )
  }
}

import { coincidentFaces } from './geometry.mjs'

const overlaps = coincidentFaces([solid, decor, skyline])
const explain = (p) => p.name + ' ' + p.tile + ' ' + p.center.map((c) => c.toFixed(2)).join(' ')
console.log('Shared faces', overlaps.length)
for (const { area, a, b } of overlaps.slice(0, 20)) console.log(area.toFixed(4), explain(a), explain(b))
assert.equal(overlaps.length, 0, `Found ${overlaps.length} coincident face overlaps`)
