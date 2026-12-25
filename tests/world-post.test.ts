import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { defaults, type Profile } from '../packages/progression/index.ts'
import { WorldPost } from '../packages/rendering/world-post.ts'

// Use real Three cameras, targets and materials. Record only the GPU submission boundary.
function harness(hdr = true) {
  const post = new WorldPost()
  const camera = new T.PerspectiveCamera(72, 16 / 9, 0.15, 500)
  const scene = new T.Scene()
  const size = new T.Vector2(1280, 720)
  const draws: {
    target: T.WebGLRenderTarget | null
    tone: T.ToneMapping
    material?: T.ShaderMaterial
  }[] = []
  let target: T.WebGLRenderTarget | null = null
  const renderer = {
    autoClear: false,
    toneMapping: T.ACESFilmicToneMapping,
    capabilities: { samples: 0 },
    extensions: { has: () => hdr },
    getRenderTarget: () => target,
    setRenderTarget: (next: typeof target) => {
      target = next
    },
    getDrawingBufferSize: (v: T.Vector2) => v.copy(size),
    render: (object: T.Object3D, eye: T.Camera) => {
      eye.updateMatrixWorld()
      draws.push({
        target,
        tone: renderer.toneMapping,
        material: object instanceof T.Mesh ? object.material : undefined,
      })
    },
  }
  function render(options: Partial<Profile> = {}, dt = 1 / 60) {
    draws.length = 0
    const prefs = { ...defaults, bloom: 0, motionBlur: 0, toneMapping: true, ...options }
    post.render(renderer as unknown as T.WebGLRenderer, scene, camera, prefs, dt)
    assert.equal(renderer.toneMapping, T.ACESFilmicToneMapping)
    assert.equal(renderer.autoClear, false)
    assert.equal(renderer.getRenderTarget(), null)
    return draws.at(-1)!.material?.uniforms
  }
  return { post, camera, size, draws, render, renderer }
}

test('tone mapping alone renders directly and accessibility settings suppress each effect', () => {
  const { post, draws, render } = harness()
  render()
  assert.equal(draws.length, 1)
  assert.equal(draws[0].target, null)
  assert.equal(draws[0].tone, T.LinearToneMapping)
  render({ toneMapping: false })
  assert.equal(draws[0].tone, T.NoToneMapping)
  render({ bloom: 0.3, motionBlur: 0.5, motion: false, reducedFlashes: true })
  assert.equal(draws.length, 1)
  assert.equal(draws[0].target, null)
  post.dispose()
})

test('motion blur follows changes to the system motion preference during a match', () => {
  const original = globalThis.matchMedia
  const preference = { matches: true }
  globalThis.matchMedia = () => preference as MediaQueryList
  try {
    const { post, render, draws } = harness()
    render({ motionBlur: 0.5 })
    assert.equal(draws.length, 1)
    preference.matches = false
    render({ motionBlur: 0.5 })
    assert.equal(draws.length, 2)
    post.dispose()
  } finally {
    if (original) globalThis.matchMedia = original
    else Reflect.deleteProperty(globalThis, 'matchMedia')
  }
})

test('HDR bloom downsamples, resizes with the drawing buffer and releases resources on disable', () => {
  const { post, size, draws, render } = harness()
  render({ bloom: 0.3 })
  const scene = draws[0].target!
  assert.equal(scene.texture.type, T.HalfFloatType)
  assert.ok(draws[1].target!.width <= scene.width / 2)
  assert.equal(draws.at(-1)!.target, null)
  size.set(711, 399)
  render({ bloom: 0.3 })
  assert.equal(draws[0].target, scene)
  assert.equal(scene.width, 711)
  assert.equal(scene.height, 399)
  const targets = new Set(draws.map((d) => d.target).filter((target) => target !== null))
  const materials = new Set(draws.map((d) => d.material).filter((material) => !!material))
  for (const target of targets) target.addEventListener('dispose', () => targets.delete(target))
  for (const m of materials) m.addEventListener('dispose', () => materials.delete(m))
  render()
  assert.equal(targets.size, 0)
  assert.equal(materials.size, 0)
  post.dispose()
})

test('camera blur reprojects visible geometry and resets on cuts, pauses and resizes', () => {
  const { post, size, camera, draws, render } = harness(false)
  const frame = (dt?: number) => render({ motionBlur: 0.12 }, dt)!
  assert.equal(frame().blur.value, 0)
  assert.equal(draws[0].target?.texture.type, T.UnsignedByteType)
  assert.ok(draws[0].target?.depthTexture?.isDepthTexture)
  const point = new T.Vector3(0.5, -1, -4)
  const before = point.clone().project(camera)
  camera.position.x = 0.12
  camera.rotation.y = 0.025
  const moving = frame()
  assert.ok(moving.blur.value > 0)
  const previous = point.project(camera).applyMatrix4(moving.previousClip.value)
  assert.ok(previous.distanceTo(before) < 1e-5)
  camera.position.x = 15
  assert.equal(frame().blur.value, 0)
  camera.rotation.y = Math.PI
  assert.equal(frame().blur.value, 0)
  camera.fov = 32
  camera.updateProjectionMatrix()
  assert.equal(frame().blur.value, 0)
  camera.position.y = 0.12
  assert.equal(frame(0.2).blur.value, 0)
  size.set(840, 390)
  camera.position.y = 0.18
  assert.equal(frame().blur.value, 0)
  post.dispose()
})

test('a failed world draw leaves subsequent weapon and lobby renders on the canvas', () => {
  const { post, renderer, render } = harness()
  renderer.render = () => {
    throw new Error('aborted draw')
  }
  assert.throws(() => render({ bloom: 0.3 }), /aborted draw/)
  assert.equal(renderer.getRenderTarget(), null)
  assert.equal(renderer.autoClear, false)
  assert.equal(renderer.toneMapping, T.ACESFilmicToneMapping)
  post.dispose()
})
