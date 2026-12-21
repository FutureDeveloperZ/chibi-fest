// Room-by-room visual tour. Captures four corners, an overhead and a flash in every room of both
// Zombies maps, writes one contact sheet per room and a readability report.
// Usage: node tools/testing/tour.mjs   (output in .cache/rewrite/tour)

import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const dir = process.env.TOUR_DIR ?? '.cache/rewrite/tour'
mkdirSync(dir, { recursive: true })
rmSync(dir + '/report.json', { force: true })
const folders = ['', 'nino-theater', 'coin-rush']
const width = 384,
  height = 216
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
let browser
const report = []
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/test-view', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><link rel="icon" href="data:,"><canvas></canvas></body>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'test-view')
  for (const map of [1, 2]) {
    await page.evaluate(async (map) => {
      const { Field } = await import('/packages/engine/field.ts')
      const { Controls } = await import('/packages/engine/input.ts')
      const { createMatch } = await import('/packages/simulation/index.ts')

      const { defaults } = await import('/packages/progression/index.ts')
      const { WebGLRenderer } = await import('/node_modules/three/build/three.module.js')
      const canvas = document.querySelector('canvas')
      const r = new WebGLRenderer({ canvas, preserveDrawingBuffer: true })
      r.setSize(innerWidth, innerHeight)
      const prefs = { ...defaults, map, quality: 2, shadows: false, motion: false }
      const c = new Controls(prefs, canvas, () => {})
      const s = createMatch({ mode: 'zombies', map, seed: 777 })
      const f = new Field(s, 0, prefs, c)
      await f.prepare(s)
      // Initialize lazy textures before taking the first comparison pair.
      f.draw(r, s, 0, false)
      const sheet = document.createElement('canvas')
      const w = canvas.width,
        h = canvas.height
      sheet.width = w * 3
      sheet.height = h * 2
      const out = sheet.getContext('2d', { willReadFrequently: true })
      window.look = (room) => {
        const p = s.players[0]
        const stats = []
        for (const k of [0, 1, 2, 3, 4, 5]) {
          const [x, z, deck] = room.views[k === 5 ? 0 : k]
          Object.assign(p, { x, z, deck, pitch: 0, height: k === 4 ? 1.3 : 0 })
          c.rig.pitch = k === 4 ? -1.54 : 0
          c.rig.yaw = k === 4 ? 0 : Math.atan2(room.x - x, z - room.z)
          if (k === 5)
            f.event({ type: 'fire', weapon: 'AR', id: 0, target: -1, x, z, y: deck + 1.42 }, s)
          f.draw(r, s, k === 0 ? 0.2 : 0, false)
          const left = (k % 3) * w,
            top = Math.floor(k / 3) * h
          out.drawImage(canvas, left, top)
          const px = out.getImageData(left, top, w, h).data
          let luma = 0,
            crushed = 0,
            blown = 0
          for (let i = 0; i < px.length; i += 4) {
            const l = px[i] * 0.2126 + px[i + 1] * 0.7152 + px[i + 2] * 0.0722
            luma += l
            if (l < 6) crushed++
            if (l > 245) blown++
          }
          const n = px.length / 4
          stats.push({
            calls: r.info.render.calls,
            triangles: r.info.render.triangles,
            luma: luma / n,
            crushed: crushed / n,
            blown: blown / n,
          })
        }
        return { data: sheet.toDataURL('image/png'), stats }
      }
      window.cleanup = () => {
        f.dispose()
        c.dispose()
        r.dispose()
      }
    }, map)
    const rooms = JSON.parse(readFileSync('docs/maps/' + folders[map] + '/cameras.json', 'utf8'))
    for (const room of rooms) {
      const { data, stats } = await page.evaluate((room) => window.look(room), room)
      const file = `${map === 1 ? 'nino' : 'coin'}-${room.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
      writeFileSync(`${dir}/${file}`, Buffer.from(data.split(',')[1], 'base64'))
      assert.deepEqual(errors, [])
      assert.equal(stats.length, 6)
      for (const sample of stats) {
        assert.ok(sample.luma > 5 && sample.luma < 245, room.name + ' empty view')
        assert.ok(sample.calls > 0 && sample.triangles > 0, room.name + ' missing draw')
      }
      const worst = (key, fn) => fn(...stats.slice(0, 4).map((s) => s[key]))
      report.push({
        map: map === 1 ? 'Nino Theater' : 'Coin Rush',
        room: room.name,
        file,
        stats,
        luma: +worst('luma', (...v) => Math.min(...v)).toFixed(1),
        lumaMax: +worst('luma', (...v) => Math.max(...v)).toFixed(1),
        crushed: +worst('crushed', (...v) => Math.max(...v)).toFixed(3),
        blown: +worst('blown', (...v) => Math.max(...v)).toFixed(3),
      })
      writeFileSync(dir + '/partial.json', JSON.stringify(report))
      console.log(file, report.length)
    }
    await page.evaluate(() => window.cleanup())
  }
  assert.deepEqual(errors, [])
  writeFileSync(`${dir}/report.json`, JSON.stringify(report, null, 1))
  rmSync(dir + '/partial.json', { force: true })
  console.table(report.map(({ file, stats, ...r }) => r))
} finally {
  await browser?.close()
  await server.close()
}
