import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const server = await createServer({ server: { host: '127.0.0.1', port: 5198 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.log(m.text().slice(0, 800))
      errors.push(m.text())
    }
  })
  await page.route('**/airfield-check', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><link rel="icon" href="data:,"><canvas></canvas></body>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'airfield-check')
  await page.evaluate(async () => {
    const { Field } = await import('/packages/engine/field.ts')
    const { Controls } = await import('/packages/engine/input.ts')
    const { createMatch } = await import('/packages/simulation/index.ts')
    const { defaults } = await import('/packages/progression/index.ts')
    const { WebGLRenderer, PCFShadowMap } = await import('/node_modules/three/build/three.module.js')
    const canvas = document.querySelector('canvas')
    const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    r.shadowMap.type = PCFShadowMap
    let c, f, s
    window.loadField = async (quality) => {
      f?.dispose()
      c?.dispose()
      const prefs = { ...defaults, mode: 'zombies', quality, shadows: quality > 1 }
      r.shadowMap.enabled = prefs.shadows
      c = new Controls(prefs, canvas, () => {})
      s = createMatch({ mode: 'zombies' })
      f = new Field(s, 0, prefs, c)
      await f.prepare(s)
    }
    window.draw = (x, z, yaw, pitch, open, clean) => {
      r.setSize(innerWidth, innerHeight)
      Object.assign(s.players[0], { x, z })
      s.stations[0].open = open
      c.rig.yaw = Math.PI / 2 + yaw
      c.rig.pitch = pitch
      r.info.autoReset = false
      r.info.reset()
      f.draw(r, s, 0.45)
      if (clean) r.render(f.scene, f.cam)
      const gate = f.scene.getObjectByName('Gate1_Armor')
      return {
        visible: gate?.parent.visible,
        calls: r.info.render.calls,
        triangles: r.info.render.triangles,
      }
    }
    await window.loadField(3)
  })
  async function shot(name, ...args) {
    const metrics = await page.evaluate((args) => window.draw(...args), args)
    console.log(name, metrics)
    assert.equal(metrics.visible, !args[4])
    await page.screenshot({ path: 'artifacts/airfield/' + name + '.jpg', quality: 94 })
  }
  await shot('hangar', -15, 0, -0.064, 0.092, false, true)
  await shot('spawn', -15, 0, 0, 0, false, false)
  await shot('crash', 2.6, -2.3, 0.6, 0.13, false, true)
  await shot('gate', -9, -9.8, 0.08, 0.091, false, false)
  await shot('access', -9, -9.8, 0.08, 0.091, true, false)
  await shot('return', 5, -1, Math.PI - 0.23, 0.14, false, true)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => window.loadField(1))
  await shot('low', -15, 0, 0, 0, false, false)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
