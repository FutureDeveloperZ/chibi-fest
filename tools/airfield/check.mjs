import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const directory=process.env.AIRFIELD_OUTPUT || 'artifacts/airfield'
mkdirSync(directory,{recursive:true})

const server = await createServer({ server: { host: '127.0.0.1', port: 5198, hmr:false }, logLevel: 'error' })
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
    const { createMatch, step } = await import('/packages/simulation/index.ts')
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
    window.advance = async (ticks) => {
      if (!s.tick) {
        delete s.lift.trip
        Object.assign(s.players[0], { x: -26, z: 7, deck: 0 })
      }
      s.stations[0].open = s.stations[2].open = false
      for (let i = 0; i < ticks; i++) step(s)
      await f.prepare(s)
    }
    window.draw = (x, z, yaw, pitch, open, clean, deck = 0, ride) => {
      s.players[0].deck = deck
      if (ride) {
        s.lift.trip = { start: s.tick - ride, from: 0, to: 7.4, riders: [{ id: 0, x: -16, z: 0 }] }
      } else delete s.lift.trip
      s.stations[2].open = open || x > -4
      r.setSize(innerWidth, innerHeight)
      Object.assign(s.players[0], { x, z })
      s.stations[0].open = open
      s.stations[5].open = s.stations[6].open = open
      c.rig.yaw = Math.PI / 2 + yaw
      c.rig.pitch = pitch
      r.info.autoReset = false
      r.info.reset()
      f.draw(r, s, 0.45)
      if (clean) r.render(f.scene, f.cam)
      const gate = f.scene.getObjectByName('Gate1_Armor')
      return {
        visible: gate?.parent.visible,
        cabin: f.scene.getObjectByName('Cabin_Armor').parent.position.y,
        opening: f.scene.getObjectByName('Door0R_Armor').parent.position.z,
        outdoor: f.scene.getObjectByName('Gate3_Armor').parent.visible,
        boards: s.stations.find(q=>q.kind==='window'&&q.x===-30&&q.z===7)?.boards,
        inbound: s.players[1]?.breach,
        calls: r.info.render.calls,
        triangles: r.info.render.triangles,
      }
    }
    await window.loadField(3)
  })
  async function shot(name, ...args) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) return
    const metrics = await page.evaluate((args) => window.draw(...args), args)
    console.log(name, metrics)
    assert.equal(metrics.visible, !args[4])
    assert.equal(metrics.outdoor, !args[4] && args[0] <= -4)
    if (name === 'boarding') assert.equal(metrics.opening, 1.28)
    if (name === 'transit') assert.equal(metrics.cabin, 3.7)
    if (name === 'approach') assert.equal(metrics.boards, 4)
    if (name === 'boards') assert.equal(metrics.boards, 2)
    if (name === 'entry') assert.equal(metrics.boards, 0)
    if (name === 'inside') assert.equal(metrics.inbound, -1)
    await page.screenshot({ path: directory + '/' + name + '.jpg', quality: 94 })
  }
  await shot('hangar', -15, 0, -0.064, 0.092, false, true)
  await shot('spawn', -15, 0, 0, 0, false, false)
  await shot('crash', 2.6, -2.3, 0.6, 0.13, false, true)
  await shot('outside', 22, 11, -2.59, 0.127, true, true)
  await shot('gate', -9, -9.8, 0.08, 0.091, false, false)
  await shot('access', -9, -9.8, 0.08, 0.091, true, false)
  await shot('return', 5, -1, Math.PI - 0.23, 0.14, false, true)
  await shot('supply', -13, 5.65, 0, -0.065, true, true)
  await shot('forge', 12, -8.6, -Math.PI / 2, -0.075, true, true)
  await shot('lift', -12, 0, Math.PI, 0.044, true, true)
  await shot('boarding', -14, 0, Math.PI, 0.044, true, true, 0, 127)
  await shot('transit', -19.67, 0, Math.PI, 0, true, true, 3.7, 248)
  await shot('roof', -15, 0, 0, -0.09, true, true, 7.4)
  await shot('basement', -15, 0, 0, 0.018, true, true, -5)
  await shot('radar', -17, -14.2, -Math.PI / 2, -0.069, true, true)
  await shot('line', 3, 2.26, .28, .193, true, true)
  await shot('terminal', 21.35, 2.17, .24, .178, true, true)
  await shot('workshop', -16.52, 14.55, 2.06, .1, true, true)
  await shot('research', -1.34, -9.5, -1.344, .11, true, true)
  await shot('control', -18.74, -14.75, -1.79, .244, true, true)
  await shot('motor', -16, 14, 1.07, -0.06, true, true)
  await shot('stairs', -15.88, -14.4, 0, .48, true, true)
  await shot('stairway', -8.67, -14.4, 0, .42, true, true, 4.36)
  await shot('landing', -3.05, -14.4, Math.PI, -.58, true, true, 7.4)
  await shot('basementstairs', -23.8, -5.81, Math.PI/2, -.41, true, true)
  await shot('rooflane', -13.5, -10.48, -Math.PI/2, .065, true, true,7.4)
  await shot('west', -27.39, 2.96, Math.PI, .028, false, true)
  await shot('cleanroom', 2.33, -13.8, Math.PI/2, .079, true, true)
  await page.evaluate(() => window.advance(240))
  await shot('screen', -27.94, 7, Math.PI, .02, false, true)
  await page.evaluate(() => window.advance(110))
  await shot('approach', -26, 7, Math.PI, -0.069, false, true)
  await page.evaluate(() => window.advance(370))
  await shot('boards', -26, 7, Math.PI, -0.069, false, true)
  await page.evaluate(() => window.advance(142))
  await shot('entry', -26, 7, Math.PI, -0.069, false, true)
  await page.evaluate(() => window.advance(50))
  await shot('inside', -26, 7, Math.PI, -0.069, false, true)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => window.loadField(1))
  await shot('low', -15, 0, 0, 0, false, false)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
