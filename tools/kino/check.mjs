import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
// Render deterministic gameplay views with the same Field and controls used by the game.
import { createServer } from 'vite'
import { doorViews } from '../testing/door-views.mjs'

const requested = process.argv.slice(2)
if (requested.includes('budget'))
  assert.equal(requested.length, 1, 'Run the budget sweep separately from screenshots')
const server = await createServer({
  server: { host: '127.0.0.1', port: 5207, hmr: false },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
})
const errors = []
const directory = process.env.KINO_OUTPUT || 'artifacts/kino'
mkdirSync(directory, { recursive: true })
const wants = (name) => !requested.length || requested.includes(name)
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 1500))
      errors.push(m.text())
    }
  })
  await page.route('**/kino-check*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><link rel="icon" href="data:,"><canvas></canvas></body>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'kino-check?profile')
  await page.evaluate(async () => {
    const { Field } = await import('/packages/engine/field.ts')
    const { theaterLane } = await import('/packages/simulation/entrance.ts')
    const { player } = await import('/packages/simulation/roster.ts')
    const { Controls } = await import('/packages/engine/input.ts')
    const { createMatch } = await import('/packages/simulation/index.ts')
    const { defaults } = await import('/packages/progression/index.ts')
    const { WebGLRenderer, PCFShadowMap } = await import('/node_modules/three/build/three.module.js')
    const canvas = document.querySelector('canvas')
    const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    r.shadowMap.type = PCFShadowMap
    r.info.autoReset = false
    let f, c, s
    window.loadField = async (quality) => {
      f?.dispose()
      c?.dispose()
      const prefs = { ...defaults, mode: 'zombies', map: 1, quality, shadows: quality > 1 }
      r.shadowMap.enabled = prefs.shadows
      c = new Controls(prefs, canvas, () => {})
      s = createMatch({ mode: 'zombies', map: 1 })
      f = new Field(s, 0, prefs, c)
      await f.prepare(s)
      r.setSize(innerWidth, innerHeight)
      window.draw([0, 22.32, 0, 0.155, false, false])
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      // Wait for the asynchronous first-person artwork without coupling to its implementation.
      for (let tries = 0; tries < 12; tries++) {
        if (performance.getEntriesByType('resource').some((entry) => entry.name.includes('/viewmodel/')))
          break
        await new Promise((resolve) => setTimeout(resolve, 125))
      }
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const { viewsFor } = await import('/tools/testing/door-views.mjs')
    window.doorViews = () => viewsFor(s.stations)
    window.draw = ([x, z, yaw, pitch, power = false, clean = true, deck = 0]) => {
      for (const q of s.stations) if (q.kind === 'door') q.open = power
      Object.assign(s.players[0], { x, z, deck })
      c.rig.yaw = yaw
      c.rig.pitch = pitch
      r.info.reset()
      f.draw(r, s, 0.18)
      const stats = { calls: r.info.render.calls, triangles: r.info.render.triangles, ...r.info.memory }
      if (clean) r.render(f.scene, f.cam)
      return stats
    }
    window.beginSweep = () => {
      // Count real draw submissions without shading 400 offscreen frames.
      const gl = r.getContext()
      gl.enable(gl.RASTERIZER_DISCARD)
      window.countOnly = true
    }
    window.profileView = async (args) => {
      const [x, z, yaw, , , , deck = 0] = args
      const first = !s.players[1]
      const actor = (s.players[1] ??= player(s, 1, 'c011_00'))
      Object.assign(actor, {
        x: x + Math.sin(yaw) * 3,
        z: z - Math.cos(yaw) * 3,
        deck,
        hp: 54,
        protection: 0,
        team: 1,
      })
      if (first) await f.prepare(s)
      if (!window.countOnly) window.draw(args)
      return window.draw(args)
    }
    window.entry = async ([index, distance, boards = 0]) => {
      const q = s.stations.filter((q) => q.kind === 'window')[index]
      q.boards = boards
      if (distance === null) {
        s.players[1] && (s.players[1].hp = 0)
        return
      }
      const p = (s.players[1] = player(s, 1, 'c011_00'))
      Object.assign(p, { deck: q.deck, hp: 54, protection: 0, breach: s.stations.indexOf(q), team: 1 })
      theaterLane.place(p, q, distance)
      p.vx = p.aimX * 2
      p.vz = p.aimZ * 2
      await f.prepare(s)
    }
    window.seedDrops = () => {
      s.pickups = ['ammo', 'double', 'purge', 'repair'].map((kind, i) => ({
        kind,
        x: (i - 1.5) * 1.53,
        z: 18.55,
        cd: 0,
      }))
    }
    window.cleanup = () => {
      f.dispose()
      c.dispose()
      r.dispose()
    }
  })
  async function shot(name, ...args) {
    if (!wants(name)) return
    console.log(name, await page.evaluate((args) => window.draw(args), args))
    await page.screenshot({ path: directory + '/' + name + '.jpg', quality: 94 })
  }
  if (!requested.length || requested.some((x) => x !== 'low')) {
    if (requested.includes('budget')) await page.setViewportSize({ width: 256, height: 144 })
    if (requested.includes('ammo')) await page.setViewportSize({ width: 660, height: 372 })
    await page.evaluate(() => window.loadField(3))
    if (requested.includes('ammo')) await doorViews(page, directory)
    if (requested.includes('budget')) {
      await page.evaluate(() => window.beginSweep())
      const rooms = JSON.parse(readFileSync('docs/maps/nino-theater/cameras.json', 'utf8'))
      const { spawns, stations } = JSON.parse(
        readFileSync('docs/maps/nino-theater/locations.json', 'utf8'),
      )
      const points = (entries) => entries.map(({ x, z, deck }) => [x, z, deck])
      rooms.push(
        { name: 'Spawns', views: points(spawns) },
        { name: 'Stations', views: points(stations) },
      )
      const rows = []
      for (const { name, views } of rooms) {
        for (const [x, z, deck] of views)
          for (let i = 0; i < 8; i++) {
            const yaw = (i * Math.PI) / 4
            const stats = await page.evaluate(
              (args) => window.profileView(args),
              [x, z, yaw, 0, true, false, deck],
            )
            rows.push({ name, x, z, deck, i, ...stats })
          }
        console.log(name, Math.max(...rows.filter((r) => r.name === name).map((r) => r.triangles)))
      }
      writeFileSync(directory + '/budget.json', JSON.stringify(rows))
      const peak = rows.reduce((a, b) => (a.triangles > b.triangles ? a : b))
      assert.ok(peak.triangles <= 230000, JSON.stringify(peak))
    }
    if (requested.includes('profile')) {
      for (const [name, ...args] of [
        ['lobby', 0, 22.32, 0, 0.155, false, false],
        ['house', 0, 7.5, 0, 0.17, true, false],
        ['stage', 8, -21, -1.98, 0.08, true, false],
      ]) {
        console.log(name, await page.evaluate((args) => window.profileView(args), args))
        await page.screenshot({ path: directory + '/' + name + '.png' })
      }
    }
    await shot('spawn', 0, 22.32, 0, 0.155, false, false)
    await shot('marquee', 0.4, 19.36, -0.04, 0.335)
    await shot('lobby', 0, 22.5, 0, 0.21)
    await shot('reverse', 2, 12.7, Math.PI, 0.12)
    await shot('gate', 10, 16, 1.38, 0.07, false, true, 3.2)
    await shot('landing', -5.62, 12.53, -1.807, -0.21, false, true, 3.2)
    await shot('overlook', -9.42, 14.06, -1.75, -0.37, false, true, 3.2)
    await shot('underpass', -12.43, 20.24, 0.416, 0.238)
    await shot('passage', -9.89, 12.61, 1.57, 0.004)
    await shot('returnpass', 1.7, 12.58, -1.56, 0.014)
    await shot('soffit', -5.48, 12.5, -1.545, 0.304, true, false)
    await shot('westceiling', -9.68, 14.8, 0.34, 0.791)
    await shot('poster', -13.24, 20.78, -1.64, 0.294)
    await shot('eastedge', 11.41, 15.18, -1.63, -0.13, false, true, 3.2)
    await shot('balcony', 0, 12.36, Math.PI, -0.24, false, true, 3.2)
    await shot('auditorium', 0, 7.5, 0, 0.17, true)
    await shot('screening', 0.03, -3, 0, 0.276, true)
    await shot('curtain', -1.2, 5, 0.1, 0.18)
    await shot('seats', 10, -9, -2.41, 0.12, true)
    await shot('stage', 8, -21, -1.98, 0.08, true)
    await shot('switch', 2.8, -20, -0.65, 0.02, true)
    await shot('alley', -21, 5, -0.16, 0.12, true)
    await shot('lower', -19, 18, -0.49, 0.07, true)
    await shot('upper', 26, 19, -0.33, 0.04, true, true, 3.2)
    await shot('foyer', 23, 6.21, 0.09, -0.21, true, true, 2.91)
    await shot('dressing', 22, -13, 0.22, 0.06, true)
    await shot('back', -25, -13, 0.55, 0.13, true)
    await shot('booth', -1, -27, 0.14, 0.07, true)
    await shot('dispatch', -22, -3, -2.21, 0.04, true)
    await shot('checkin', 9.3, 23.4, 0.5, 0.04)
    await shot('research', -2.731, -19.24, -0.621, 0.123, true)
    await shot('gallery', 24.42, 14.27, -1.12, 0.052, true, true, 3.2)
    await shot('archive', -21, -17, -0.02, 0.1, true)
    await shot('service', -23, 11, 2.38, 0.085, true)
    await shot('portal', -0.74, -10, 0.08, 0.26, true)
    await shot('door', 0.38, 16.32, -0.079, 0.009)
    const approaches = [
      ['street', 0, null, -6, 23.226, Math.PI, 0.15],
      ['tram', 1, null, 6, 24.011, Math.PI, 0.092],
      ['street-side', 1, null, 6.74, 23.842, -2.25, 0.13],
      ['boards', 0, 4.28, -6, 22.15, Math.PI, 0, 0, 4],
      ['street-hidden', 0, undefined, -6, 24.012, Math.PI, 0.018],
      ['arrival', 0, 5.06, -6, 24.012, Math.PI, 0.018],
      ['turn', 2, 6.662, -28.011, 16, -Math.PI / 2, 0],
      ['doorway', 2, null, -25.67, 16, -Math.PI / 2, 0, 0, 4],
      ['entrance', 2, undefined, -28.011, 16, -Math.PI / 2, 0],
      ['upperturn', 5, 4.46, 28, 16, Math.PI / 2, 0, 3.2],
      ['yard', 3, null, -28, -3, -Math.PI / 2, 0],
      ['dressingturn', 7, null, 28, -17, Math.PI / 2, 0],
    ]
    for (const [name, idx, dist, x, z, yaw, pitch, deck = 0, boards = 0] of approaches) {
      if (!wants(name)) continue
      await page.evaluate((args) => window.entry(args), [idx, dist, boards])
      await shot(name, x, z, yaw, pitch, idx > 1, true, deck)
    }
    if (wants('drops')) {
      await page.evaluate(() => window.entry([0, null]))
      await page.evaluate(() => window.seedDrops())
      await shot('drops', 0, 21.26, 0, -0.123)
    }
  }
  if (wants('low')) {
    await page.setViewportSize({ width: 844, height: 390 })
    await page.evaluate(() => window.loadField(1))
    await shot('low', 0, 22.32, 0, 0.155, false, false)
  }
  await page.evaluate(() => window.cleanup())
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
