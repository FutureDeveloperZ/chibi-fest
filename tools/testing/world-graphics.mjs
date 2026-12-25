// Exercise the same shader paths and live setting changes as a paused game.
// Run with "npm run test:lighting". This includes the final composite, before the sharp weapon/HUD.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const output = process.env.WORLD_VIEWS ?? '.cache/rewrite/world-graphics'
mkdirSync(output, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({
    viewport: { width: 720, height: 405 },
    reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /INVALID_(OPERATION|VALUE|ENUM)|feedback loop/i.test(m.text()))
      errors.push(m.text())
  })
  await page.route('**/__graphics', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><body style="margin:0"><canvas></canvas></body>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + '__graphics')
  for (const map of [0, 1, 2]) {
    const stats = await page.evaluate(async (map) => {
      const T = await import('/node_modules/three/build/three.module.js')
      const { createMatch } = await import('/packages/simulation/index.ts')
      const { Controls } = await import('/packages/engine/input.ts')
      const { Field } = await import('/packages/engine/field.ts')
      const { WorldPost } = await import('/packages/rendering/world-post.ts')
      const { graphicsPreset, defaults } = await import('/packages/progression/index.ts')
      const canvas = document.querySelector('canvas')
      const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(innerWidth, innerHeight)
      renderer.shadowMap.type = T.PCFShadowMap
      renderer.info.autoReset = false
      const mode = map === 0 ? 'duel' : 'zombies'
      const game = createMatch({ mode, map, seed: 234657, humans: 2 })
      const prefs = { ...defaults, ...graphicsPreset(3), mode, map, motion: true, bob: false }
      const controls = new Controls(prefs, canvas, () => {})
      const field = new Field(game, 0, prefs, controls)
      await field.prepare(game, true)
      if (!map) {
        Object.assign(game.players[0], { x: 3.7, z: 8.9 })
        Object.assign(game.players[1], { x: -3.1, z: 1.4 })
      }
      // Indoor architecture keeps its own baked light. Put a real skinned caster
      // on the carpet in view, since the two default spawn headings are parallel.
      if (map === 1) Object.assign(game.players[1], { x: -0.93, z: 18.5 })
      if (map === 2) Object.assign(game.players[1], { x: -3.7, z: 30.9 })
      const yaw = map === 0 ? -0.39 : 0
      controls.rig.yaw = yaw
      controls.rig.pitch = map === 0 ? 0.088 : -0.11
      const gl = renderer.getContext()
      function draw(delta = {}) {
        const p = { ...prefs, ...delta }
        renderer.shadowMap.enabled = p.shadows
        field.setGraphics(p)
        renderer.info.reset()
        field.draw(renderer, game, 0, false)
        return pixels(delta)
      }
      function pixels(delta) {
        const rgb = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
        gl.readPixels(
          0,
          0,
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          rgb,
        )
        if (gl.getError() !== gl.NO_ERROR) throw Error('GL error on ' + JSON.stringify(delta))
        return rgb
      }
      const images = {}
      function save(name) {
        images[name] = canvas.toDataURL().split(',')[1]
      }
      function difference(a, b) {
        let sum = 0,
          peak = 0,
          changed = 0
        for (let i = 0; i < a.length; i++) {
          if (i % 4 === 3) continue
          const v = Math.abs(a[i] - b[i])
          sum += v
          peak = Math.max(peak, v)
          if (v) changed++
        }
        return { mean: +(sum / (a.length * 0.75)).toFixed(5), peak, changed }
      }
      // Three allocates its 1x1 fallback depth texture when a sampler2DShadow
      // first has no map. Warm both paths before measuring a complete cycle.
      draw({ shadows: false })
      draw()
      const ref = draw()
      save('high')
      const effects = {}
      const before = { ...renderer.info.memory }
      for (const k of [
        'sunlight',
        'hdri',
        'materials',
        'fog',
        'shadows',
        'reflections',
        'toneMapping',
        'bloom',
      ]) {
        effects[k] = difference(ref, draw({ [k]: k === 'bloom' ? 0 : false }))
      }
      const restored = difference(ref, draw())
      const low = { ...graphicsPreset(1) }
      draw(low)
      save('low')
      const direct = {
        ...low,
        sunlight: false,
        materials: false,
        fog: false,
        hdri: false,
        toneMapping: false,
      }
      draw(direct)
      save('off')
      const off = { ...renderer.info.memory }
      const reset = difference(ref, draw())
      const after = { ...renderer.info.memory }
      // Hold the field at a fixed simulation and animation time while panning the camera.
      const camera = field.cam.clone()
      const post = new WorldPost()
      const pan = () => {
        post.render(renderer, field.scene, camera, prefs, 1 / 60)
        return pixels('camera pan')
      }
      pan()
      camera.rotateY(-0.16)
      const panned = pan()
      const hold = pan()
      effects.motionBlur = difference(panned, hold)
      const settled = difference(hold, pan())
      post.dispose()
      field.dispose()
      controls.dispose()
      const freed = { ...renderer.info.memory }
      renderer.dispose()
      return { images, effects, before, restored, settled, reset, off, after, freed }
    }, map)
    for (const [name, bytes] of Object.entries(stats.images))
      writeFileSync(output + '/' + map + '-' + name + '.png', Buffer.from(bytes, 'base64'))
    delete stats.images
    console.log('World graphics', map, JSON.stringify(stats))
    writeFileSync(output + '/' + map + '.json', JSON.stringify(stats, null, 2))
    assert.deepEqual(errors, [])
    for (const [key, diff] of Object.entries(stats.effects)) {
      assert.ok(diff.changed > 0, 'No visible ' + key + ' change on map ' + map)
    }
    assert.ok(
      stats.restored.mean < 0.02 && stats.reset.mean < 0.02,
      'live changes should return to the original view',
    )
    assert.ok(stats.settled.mean < 0.02, 'frames should settle after a pan')
    assert.ok(stats.after.textures <= stats.before.textures, 'toggle cycle leaked textures')
    assert.ok(
      stats.off.textures < stats.after.textures,
      'direct rendering should release offscreen targets',
    )
    assert.ok(stats.freed.textures < stats.off.textures, 'field disposal should release map textures')
  }
} finally {
  await browser?.close()
  await server.close()
}
