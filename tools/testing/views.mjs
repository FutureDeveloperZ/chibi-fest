import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const dir = process.env.VIEW_DIR ?? '.cache/rewrite/views'
mkdirSync(dir, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
let browser, page
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  await page.context().tracing.start({ screenshots: true, snapshots: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/test-view', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><link rel="icon" href="data:,"><canvas></canvas></body>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'test-view')
  for (const map of [1, 2]) {
    const stats = await page.evaluate(async (map) => {
      const { Field } = await import('/packages/engine/field.ts')
      const { Controls } = await import('/packages/engine/input.ts')
      const { createMatch, step } = await import('/packages/simulation/index.ts')
      const { equip } = await import('/packages/simulation/roster.ts')
      const { dt: tickSeconds } = await import('/packages/simulation/types.ts')
      const { defaults } = await import('/packages/progression/index.ts')
      const { WebGLRenderer } = await import('/node_modules/three/build/three.module.js')
      const canvas = document.querySelector('canvas')
      const r = new WebGLRenderer({ canvas, preserveDrawingBuffer: true })
      r.setSize(innerWidth, innerHeight)
      const prefs = { ...defaults, map, quality: 2, shadows: false }
      const c = new Controls(prefs, canvas, () => {})
      const s = createMatch({ mode: 'zombies', map })
      const f = new Field(s, 0, prefs, c)
      await f.prepare(s, true)
      c.rig.yaw = 0
      c.rig.pitch = s.players[0].pitch
      r.info.autoReset = false
      const draw = (dt) => {
        r.info.reset()
        f.draw(r, s, dt)
        r.render(f.scene, f.cam)
      }
      draw(0.016)
      window.snap = async ({ dt, reference }) => {
        draw(dt)
        const pixels = document.createElement('canvas')
        pixels.width = 96
        pixels.height = 54
        const ctx = pixels.getContext('2d')
        ctx.drawImage(canvas, 0, 0, 96, 54)
        const rgb = ctx.getImageData(0, 0, 96, 54).data
        let delta = 0
        if (reference) {
          const actual = new Image()
          actual.src = canvas.toDataURL()
          await actual.decode()
          ctx.drawImage(actual, 0, 0, 96, 54)
          const current = ctx.getImageData(0, 0, 96, 54).data
          const prior = new Image()
          prior.src = 'data:image/png;base64,' + reference
          await prior.decode()
          ctx.drawImage(prior, 0, 0, 96, 54)
          const ref = ctx.getImageData(0, 0, 96, 54).data
          for (let i = 0; i < rgb.length; i++) if (i % 4 !== 3) delta += Math.abs(current[i] - ref[i])
        }
        let luma = 0
        for (let i = 0; i < rgb.length; i += 4)
          luma += rgb[i] * 0.2126 + rgb[i + 1] * 0.7152 + rgb[i + 2] * 0.0722
        return {
          data: canvas.toDataURL(),
          delta: delta / (96 * 54 * 3),
          luma: luma / (96 * 54),
          marks: f.scene.getObjectByName('Bullet impacts').count,
        }
      }
      // Exercise the production GLSL at known world-space positions. Red
      // means the segment crosses a slab, black means an opening.
      window.testDecks = async () => {
        const {
          Scene,
          Mesh,
          PlaneGeometry,
          ShaderMaterial,
          OrthographicCamera,
          WebGLRenderTarget,
          Vector3,
        } = await import('/node_modules/three/build/three.module.js')
        const { lightShader } = await import('/packages/rendering/lighting.ts')
        const scene = new Scene()
        const target = new WebGLRenderTarget(1, 1)
        const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
        const site = new Vector3(),
          delta = new Vector3()
        const material = new ShaderMaterial({
          uniforms: { ...f.lights.uniforms, start: { value: site }, direction: { value: delta } },
          vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader:
            lightShader +
            '\nuniform vec3 start,direction;void main(){gl_FragColor=vec4(float(crossesDeck(start,direction)),0.,0.,1.);}',
        })
        const plane = new PlaneGeometry(2, 2)
        scene.add(new Mesh(plane, material))
        r.setRenderTarget(target)
        try {
          const rays =
            map === 1
              ? [
                  [0, 2, 12, 2],
                  [0, 4, 12, -2],
                  [0, 2, 19, 2],
                  [0, 2, 12, 0.5],
                ]
              : [
                  [0, 5, 31, 2],
                  [0, 1, 31, -2],
                  [0, 5, 3, 2],
                  [0, 1, -38, -2],
                ]
          return rays.map(([x, y, z, dy]) => {
            site.set(x, y, z)
            delta.set(0.1, dy, 0.1)
            r.render(scene, cam)
            const pixel = new Uint8Array(4)
            r.readRenderTargetPixels(target, 0, 0, 1, 1, pixel)
            return pixel[0]
          })
        } finally {
          r.setRenderTarget(null)
          target.dispose()
          material.dispose()
          plane.dispose()
        }
      }
      window.visibleMarkPixels = () => {
        const marks = f.scene.getObjectByName('Bullet impacts')
        const gl = r.getContext()
        const read = () => {
          const bytes = new Uint8Array(160 * 160 * 4)
          r.render(f.scene, f.cam)
          gl.readPixels(400, 190, 160, 160, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
          return bytes
        }
        const on = read()
        marks.visible = false
        const off = read()
        marks.visible = true
        let changed = 0
        for (let i = 0; i < on.length; i += 4)
          if (
            Math.abs(on[i] - off[i]) +
              Math.abs(on[i + 1] - off[i + 1]) +
              Math.abs(on[i + 2] - off[i + 2]) >
            15
          )
            changed++
        return changed
      }
      window.carpet = () => {
        r.setSize(384, 216)
        const p = s.players[0]
        Object.assign(p, { x: 34, z: -2, deck: 0 })
        c.rig.yaw = Math.atan2(6, -6)
        c.rig.pitch = 0
        f.draw(r, s, 0.2, false)
        const gl = r.getContext()
        const pixel = new Uint8Array(4)
        gl.readPixels(192, 35, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        return { pixel: [...pixel], data: canvas.toDataURL() }
      }
      window.approach = () => {
        Object.assign(s.players[0], { x: 0, z: map === 1 ? 13 : 22, pitch: 0 })
        c.rig.pitch = 0
      }
      window.fire = (reduce = false) => {
        prefs.reducedFlashes = reduce
        const p = s.players[0]
        if (reduce) {
          const ticks = Math.ceil(p.cooldown / tickSeconds) + 1
          for (let i = 0; i < ticks; i++) step(s)
        }
        step(s, [{ x: 0, z: 0, aimX: 0, aimZ: -1, pitch: p.pitch, fire: true }])
        s.events.forEach((e) => f.event(e, s))
      }
      window.weaponView = () => {
        f.draw(r, s, 0.1, false)
        const withoutWeapon = canvas.toDataURL()
        f.draw(r, s, 0, true)
        const withWeapon = canvas.toDataURL()
        // The map lighting reference images were captured with the assault rifle.
        equip(s.players[0], 'AR')
        return { withWeapon, withoutWeapon }
      }
      window.cleanup = () => {
        f.dispose()
        c.dispose()
        r.dispose()
      }
      return { calls: r.info.render.calls, triangles: r.info.render.triangles }
    }, map)
    console.log({ map, stats })
    const { withWeapon, withoutWeapon } = await page.evaluate(() => window.weaponView())
    assert.notEqual(withWeapon, withoutWeapon, 'starter pistol overlay renders')
    writeFileSync(
      dir + '/' + map + '-starter-pistol.png',
      Buffer.from(withWeapon.split(',')[1], 'base64'),
    )
    const samples = {}
    for (const [name, dt] of [
      ['spawn', 0.016],
      ['wall', 0.016],
      ['flash', 0.016],
      ['settled', 0.5],
      ['reduced', 0.016],
    ]) {
      if (name === 'wall') await page.evaluate(() => window.approach())
      if (name === 'flash') await page.evaluate(() => window.fire())
      if (name === 'reduced') await page.evaluate(() => window.fire(true))
      const folder = map === 1 ? 'nino-theater' : 'coin-rush'
      const reference =
        name === 'reduced' ? null : readFileSync('docs/maps/' + folder + '/' + name + '.png', 'base64')
      const { data, luma, marks, delta } = await page.evaluate((options) => window.snap(options), {
        dt,
        reference,
      })
      samples[name] = { luma, marks, delta }
      if (name === 'settled')
        samples[name].visiblePixels = await page.evaluate(() => window.visibleMarkPixels())
      writeFileSync(dir + '/' + map + '-' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
    }
    console.log(samples)
    for (const [name, sample] of Object.entries(samples))
      assert.ok(sample.delta < 7, 'image difference at ' + name)
    assert.ok(
      samples.reduced.luma - samples.wall.luma < (samples.flash.luma - samples.wall.luma) * 0.4,
      'reduced flash',
    )
    assert.equal(samples.reduced.marks, 2)
    assert.ok(samples.spawn.luma > 15 && samples.spawn.luma < 155, 'spawn visibility')
    assert.ok(samples.flash.luma > samples.wall.luma + 3, 'local flash')
    assert.ok(samples.settled.luma < samples.flash.luma - 3, 'light recovery')
    assert.ok(samples.settled.visiblePixels >= 8, 'impact hidden on map ' + map)
    assert.equal(samples.settled.marks, 1, 'persistent mark')
    assert.deepEqual(await page.evaluate(() => window.testDecks()), [255, 255, 0, 0])
    if (map === 2) {
      const { pixel, data } = await page.evaluate(() => window.carpet())
      writeFileSync(dir + '/sports-book.png', Buffer.from(data.split(',')[1], 'base64'))
      assert.ok(
        pixel[1] > pixel[0] && pixel[1] > pixel[2],
        'Sports Book carpet obscured at diagonal yaw ' + pixel,
      )
    }
    await page.evaluate(() => window.cleanup())
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await page?.screenshot({ path: dir + '/failure.png' }).catch(() => {})
  await page
    ?.context()
    .tracing.stop({ path: dir + '/trace.zip' })
    .catch(() => {})
  throw e
} finally {
  await browser?.close()
  await server.close()
}
