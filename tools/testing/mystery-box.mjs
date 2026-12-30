import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

// Rolls the Mystery Box on both maps, then swings the sword in first and third person.
// Pass a map number to run one map, so both can run side by side.
const maps = process.argv[2] ? [Number(process.argv[2])] : [1, 2]
const dir = process.env.VIEW_DIR ?? '.cache/rewrite/mystery-box'
mkdirSync(dir, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    // VIEW_GPU=1 uses the local GPU: much faster while tuning, but not identical across machines.
    args: process.env.VIEW_GPU
      ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist']
      : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({
    viewport: process.env.VIEW_GPU ? { width: 1120, height: 630 } : { width: 400, height: 225 },
  })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.route('**/box-view', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><link rel="icon" href="data:,"><script type="module" src="/@vite/env"></script><canvas></canvas></body>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'box-view')
  await page.waitForFunction(() => typeof globalThis.__MOBILE_TEXTURES__ === 'object')
  const save = (name, data) =>
    writeFileSync(`${dir}/${name}.png`, Buffer.from(data.split(',')[1], 'base64'))

  for (const map of maps) {
    await page.evaluate(
      async ({ map, gpu }) => {
        const { Field } = await import('/packages/engine/field.ts')
        const { Controls } = await import('/packages/engine/input.ts')
        const { createMatch, step } = await import('/packages/simulation/index.ts')
        const { equip } = await import('/packages/simulation/roster.ts')
        const { defaults } = await import('/packages/progression/index.ts')
        const { WebGLRenderer } = await import('/node_modules/three/build/three.module.js')
        const canvas = document.querySelector('canvas')
        const r = (window.renderer ??= new WebGLRenderer({ canvas, preserveDrawingBuffer: true }))
        r.setSize(innerWidth, innerHeight)
        const prefs = { ...defaults, map, quality: gpu ? 2 : 1, shadows: false }
        const c = new Controls(prefs, canvas, () => {})
        const s = createMatch({ mode: 'zombies', map, humans: 2, seed: 5 })
        s.humans = 2
        const f = new Field(s, 0, prefs, c)
        await f.prepare(s, true)
        const look = (x, z, pitch = 0) => {
          const p = s.players[0]
          const d = Math.hypot(x - p.x, z - p.z)
          p.aimX = (x - p.x) / d
          p.aimZ = (z - p.z) / d
          p.pitch = pitch
          c.rig.yaw = Math.atan2(p.aimX, -p.aimZ)
          c.rig.pitch = pitch
        }
        window.lab = {
          s,
          f,
          equip,
          look,
          // Software rendering is slow, so skipped ticks are drawn together before they matter.
          late: 0,
          draw(dt = this.late) {
            this.late = 0
            f.draw(r, s, dt)
          },
          snap() {
            this.draw()
            return canvas.toDataURL()
          },
          tick(inputs = []) {
            s.nextSpawn = 1e9
            const p = s.players[0]
            const idle = { x: 0, z: 0, aimX: p.aimX, aimZ: p.aimZ, pitch: p.pitch }
            step(
              s,
              s.players.map((_, i) => ({ ...idle, ...inputs[i] })),
            )
            for (const e of s.events) f.event(e, s)
            this.late += 1 / 60
            if (this.late > 0.095) this.draw()
          },
        }
      },
      { map, gpu: Boolean(process.env.VIEW_GPU) },
    )
    const box = await page.evaluate(async () => {
      const { lab } = window
      const { s, f, look } = lab
      const q = s.stations.find((a) => a.device === 'box' && !a.open)
      const n = q.normal ?? { x: 0, z: 1 }
      const p = s.players[0]
      Object.assign(p, { x: q.x + n.x * 2.3, z: q.z + n.z * 2.3, deck: q.deck ?? 0, points: 9000 })
      Object.assign(s.players[1], { x: p.x + n.x * 6, z: p.z + n.z * 6, deck: p.deck })
      look(q.x, q.z, -0.12)
      const until = performance.now() + 60000
      while (f.boxes.models.size < 8 && performance.now() < until) {
        lab.draw()
        await new Promise((done) => setTimeout(done, 30))
      }
      window.box = q
      return { loaded: f.boxes.models.size, normal: q.normal }
    })
    assert.equal(box.loaded, 8, 'All eight guns load near the box')
    save(`map${map}-idle`, await page.evaluate(() => window.lab.snap()))
    const shown = await page.evaluate(async () => {
      const { useBox } = await import('/packages/simulation/mystery-box.ts')
      const { lab } = window
      const { s, f } = lab
      useBox(s, s.players[0], window.box)
      window.box.roll = { owner: 0, weapon: 'BLADE' }
      const seen = new Set()
      const frames = {}
      for (let i = 1; i <= 262; i++) {
        lab.tick()
        if (i % 5 === 0) lab.draw()
        for (const [id, model] of f.boxes.models) if (model.visible) seen.add(id)
        if ([14, 60, 110, 180, 262].includes(i)) frames[i] = lab.snap()
      }
      const on = [...f.boxes.models].filter(([, m]) => m.visible).map(([id]) => id)
      return { seen: seen.size, on, frames, visible: f.boxes.group.visible }
    })
    for (const [i, data] of Object.entries(shown.frames)) save(`map${map}-roll-${i}`, data)
    assert.ok(shown.seen >= 6, 'The roll passes most guns')
    assert.deepEqual(shown.on, ['blade_goddeath'])
    const taken = await page.evaluate(async () => {
      const { useBox } = await import('/packages/simulation/mystery-box.ts')
      const { lab } = window
      const { s, f } = lab
      useBox(s, s.players[0], window.box)
      for (let i = 0; i < 60; i++) lab.tick()
      return { data: lab.snap(), weapon: s.players[0].weapon, visible: f.boxes.group.visible }
    })
    save(`map${map}-taken`, taken.data)
    assert.equal(taken.weapon, 'BLADE')
    assert.equal(taken.visible, false)

    if (map === 1) {
      const frames = await page.evaluate(async () => {
        const { lab } = window
        const { s, f, equip, look } = lab
        const p = s.players[0]
        Object.assign(p, { x: 0, z: 9, deck: 0, protection: 1e6 })
        look(0, -5, -0.04)
        equip(p, 'BLADE')
        await f.view.prepare('BLADE')
        Object.assign(s.players[1], { x: -9, z: 9 })
        for (let i = 0; i < 40; i++) lab.tick()
        const out = { rest: lab.snap() }
        for (const cut of ['a', 'b']) {
          lab.draw()
          lab.tick([{ fire: true }])
          out[cut + 0] = lab.snap()
          for (let i = 1; i < 40; i++) {
            lab.tick()
            if ([2, 5, 8, 12, 20, 34].includes(i)) out[cut + i] = lab.snap()
          }
        }
        for (let i = 0; i < 60; i++) {
          lab.tick()
          if ([0, 8, 20].includes(i)) out['late' + i] = lab.snap()
        }
        // A burst against the stage, close enough to judge.
        Object.assign(p, { x: 0, z: -7 })
        look(0, -20, 0)
        lab.draw()
        lab.tick([{ fire: true }])
        let burst = 0
        for (let i = 0; i < 60 && burst < 30; i++) {
          lab.tick()
          if (burst || s.events.some((e) => e.type === 'blast')) burst++
          if ([1, 4, 9, 18].includes(burst)) out['burst' + burst] = lab.snap()
        }
        Object.assign(p, { x: 0, z: 9 })
        p.reserve = 40
        p.ammo = 3
        lab.tick([{ reload: true }])
        for (let i = 0; i < 45; i++) lab.tick()
        out.reload = lab.snap()
        // A teammate faces the camera, then turns side on.
        const mate = s.players[1]
        for (const [name, ax, az] of [
          ['front', 0, 1],
          ['side', 1, 0],
        ]) {
          Object.assign(mate, {
            x: 0,
            z: 6.6,
            deck: 0,
            protection: 1e6,
            aimX: ax,
            aimZ: az,
            cooldown: 0,
          })
          equip(mate, 'BLADE')
          const face = { aimX: ax, aimZ: az, pitch: 0 }
          for (let i = 0; i < 50; i++) {
            lab.tick([{}, face])
            await new Promise((done) => setTimeout(done, 15))
          }
          out[name + '-rest'] = lab.snap()
          lab.draw()
          lab.tick([{}, { ...face, fire: true }])
          lab.draw()
          for (let i = 1; i < 26; i++) {
            lab.tick([{}, face])
            if ([2, 5, 8, 12, 20].includes(i)) out[name + '-' + i] = lab.snap()
          }
          for (let i = 0; i < 30; i++) lab.tick([{}, face])
        }
        return out
      })
      for (const [name, data] of Object.entries(frames)) save('sword-' + name, data)
    }
    const left = await page.evaluate(() => {
      const { f } = window.lab
      f.dispose()
      return { geometries: window.renderer.info.memory.geometries, models: f.boxes.models.size }
    })
    assert.equal(left.models, 0)
    console.log('map', map, left)
  }
  assert.deepEqual(errors, [])
  console.log('Mystery Box views passed', dir)
} finally {
  await browser?.close()
  await server.close()
}
