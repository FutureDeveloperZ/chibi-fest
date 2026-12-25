import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { graphicsPreset } from '../packages/progression'
import { WorldLighting } from '../packages/rendering/world-light'

test('north-facing court keeps the same northwest light and covers the whole deck', () => {
  const scene = new T.Scene()
  const rig = new WorldLighting(scene, true, graphicsPreset(3))
  const sun = rig.sun
  const key = rig.uniforms.keyDirection.value
  assert.ok(key.x < 0 && key.z < 0 && key.y > 0)
  for (const x of [-22, 22])
    for (const z of [-15, 15]) {
      rig.follow({ x, y: 1.42, z })
      scene.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
      assert.ok(sun.position.clone().sub(sun.target.position).normalize().distanceTo(key) < 1e-6)
      for (const y of [0, 7]) {
        const p = new T.Vector3(x, y, z).applyMatrix4(sun.shadow.matrix)
        assert.ok(
          p.toArray().every((n) => n > 0 && n < 1),
          'shadow frustum misses a deck corner',
        )
      }
    }
  const map = new T.WebGLRenderTarget(4, 4, { depthTexture: new T.DepthTexture(4, 4) })
  sun.shadow.map = map
  assert.equal(rig.uniforms.keyDepth.value, map.depthTexture)
  rig.dispose()
  assert.equal(scene.children.length, 0)
})

test('live controls keep local fog and shadow receivers in sync while preserving the source map', () => {
  const scene = new T.Scene()
  const fog = new T.FogExp2(0x221210, 0.026)
  scene.fog = fog
  const prefs = graphicsPreset(1)
  const rig = new WorldLighting(scene, false, prefs)
  assert.equal(rig.sun.castShadow, false)
  rig.setGraphics({
    ...prefs,
    fog: false,
    sunlight: false,
    materials: false,
    hdri: false,
    reflections: false,
  })
  assert.equal(scene.fog, null)
  assert.equal(rig.uniforms.worldFog.value, 0)
  assert.equal(rig.uniforms.surfaceDetail.value, 0)
  assert.equal(rig.sun.intensity, 0)
  rig.setGraphics(graphicsPreset(4))
  assert.equal(scene.fog, fog)
  assert.equal(rig.sun.castShadow, true)
  assert.equal(rig.uniforms.worldFog.value, 1)
  assert.equal(rig.uniforms.surfaceDetail.value, 1)
  rig.follow({ x: -14, y: 7.42, z: 3 })
  assert.equal(rig.sun.target.position.x, -14)
  rig.dispose()
})

test('a late HDR probe arriving after leaving the match is released exactly once', async () => {
  const scene = new T.Scene()
  const rig = new WorldLighting(scene, false, graphicsPreset(3))
  const probe = new T.Texture()
  let freed = 0
  probe.addEventListener('dispose', () => freed++)
  const ready = rig.prepare(async () => probe)
  rig.dispose()
  await ready
  assert.equal(freed, 1)
  assert.equal(rig.uniforms.radianceMap.value, null)
})

test('opening an arena with fog off and disposing restores the previous scene', async () => {
  const { createArena } = await import('../packages/arena')
  const { createMatch } = await import('../packages/simulation')
  for (const fog of [true, false]) {
    const scene = new T.Scene()
    const previous = new T.Fog(0xbbbbee, 4, 50)
    scene.fog = previous
    const match = createMatch({ mode: 'duel' })
    const arena = createArena(scene, match, 3, undefined, { ...graphicsPreset(3), fog })
    await arena.ready
    arena.setGraphics({ ...graphicsPreset(1), fog: !fog })
    arena.dispose()
    assert.equal(scene.fog, previous)
    assert.equal(scene.children.length, 0)
  }
})
