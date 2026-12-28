// Render the Duel card from the game's character packs. The title is a separate SVG.

import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  cacheDir: '.cache/duel-cover',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'cover',
      configureServer(s) {
        s.middlewares.use('/__cover', (_, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><title>Duel cover</title>')
        })
      },
    },
  ],
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0] + '__cover')
  const result = await page.evaluate(async () => {
    const { loadCharacter } = await import('/packages/characters/index.ts')
    const T = await import('/tools/characters-three.js')
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(1152, 1152)
    const scene = new T.Scene()
    const camera = new T.OrthographicCamera(-1.2, 1.2, 2.22, -0.18, 0.1, 10)
    camera.position.z = 5
    const ambient = new T.HemisphereLight(0xfffaff, 0xbdc9ff, 1.72)
    const key = new T.DirectionalLight(0xffecd5, 2.2)
    key.position.set(0, 2, 4)
    scene.add(ambient, key)
    const portraits = []
    for (const [id, angle, col] of [
      ['c010_00', -1.6, 0xff532c],
      ['c011_00', -0.24, 0x42caff],
    ]) {
      const actor = await loadCharacter(id)
      const rim = new T.DirectionalLight(col, 5)
      rim.position.set(id === 'c010_00' ? -2 : 2, 1, -1)
      scene.add(rim, actor.root)
      actor.root.rotation.y = angle
      actor.play('aim_idle')
      actor.update(0.37)
      renderer.render(scene, camera)
      portraits.push(renderer.domElement.toDataURL())
      actor.dispose()
      scene.remove(rim)
    }
    renderer.dispose()
    const canvas = document.createElement('canvas')
    canvas.width = 1500
    canvas.height = 800
    const g = canvas.getContext('2d')
    const actors = await Promise.all(
      portraits.map(async (src) => {
        const i = new Image()
        i.src = src
        await i.decode()
        return i
      }),
    )
    // Keep the skyline, motion lines and sparks deterministic.
    let seed = 719
    function rand() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    function grad(y1, y2, ...colors) {
      const gr = g.createLinearGradient(0, y1, 0, y2)
      colors.forEach((c, i) => gr.addColorStop(i / (colors.length - 1), c))
      return gr
    }
    function poly(d, color) {
      g.fillStyle = color
      g.fill(new Path2D(d))
    }
    function rect(x, y, w, h, c) {
      g.fillStyle = c
      g.fillRect(x, y, w, h)
    }
    function circle(x, y, r, c) {
      g.fillStyle = c
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
    const ink = '#090f28'
    // Leave a dark silhouette on the left for the separately scaled lettering.
    rect(0, 0, 1500, 800, grad(0, 820, '#101849', '#157cbc', '#57e4fc', '#1775bd', '#0b0f29'))
    circle(580, 287, 252, '#bffffe')
    circle(580, 287, 244, '#3683be')
    circle(580, 287, 239, '#defdff')
    for (let y = 0; y < 800; y += 9)
      for (let x = 0; x < 1500; x += 9) circle(x + (y % 2) * 4, y, 2, '#11133623')
    for (let i = 0; i < 32; i++) {
      const x = rand() * 800,
        y = rand() * 800
      poly(
        'M' + x + ' ' + y + 'l' + (-80 - rand() * 420) + ' ' + (20 + rand() * 40) + 'l80 -19Z',
        i % 2 ? '#99ebff7d' : '#09377563',
      )
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let x = -10; x < 1040; ) {
        const w = 27 + rand() * 75,
          y = 315 + pass * 75 - rand() * 150 - x * 0.09
        const c = pass ? '#0a2853' : '#186098'
        rect(x, y, w, 580, c)
        rect(x + 8, y - 13, w * 0.45, 16, c)
        rect(x + 12, y - 57 * rand(), 2, 57, c)
        for (let a = 0; a < 6; a++)
          for (let b = 0; b < 4; b++)
            if (rand() > 0.45) rect(x + 6 + b * w * 0.225, y + 10 + 14 * a, w * 0.13, 4, '#8bfaffaa')
        x += w + 5
      }
    }
    poly('M0 283 L631 219 701 274 680 635 208 669 316 654 0 678Z', ink)
    for (let i = 0; i < 31; i++) rect(i * 24, 255 - i * 2.4, 3, 45, ink)
    poly('M0 254L682 185 680 192 0 261Z', ink)
    for (const x of [10, 248, 474]) {
      rect(x, 103, 8, 210, ink)
      rect(x - 27, 107, 70, 6, ink)
      for (let dy = 0; dy < 40; dy += 15) {
        g.strokeStyle = ink
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(x, 110 + dy)
        g.quadraticCurveTo(x + 93, 178 + dy, x + (x === 10 ? 238 : 226), 110 + dy)
        g.stroke()
      }
    }
    for (let i = 0; i < 16; i++) rect(rand() * 640, 650 + rand() * 150, rand() * 75 + 8, 220, ink)
    function drawActor(i, x, y, k, angle, tint) {
      g.save()
      g.translate(x, y)
      g.rotate(angle)
      g.scale(k, k)
      g.shadowBlur = 32
      g.shadowColor = tint
      g.shadowOffsetX = i ? 6 : -8
      g.filter = 'contrast(1.12) saturate(1.19)'
      g.drawImage(actors[i], -250, -190, 500, 500)
      g.restore()
    }
    // Neon on the blue side, Rapi in the clipped orange panel.
    drawActor(1, 733, 375, 2.31, -0.085, '#40eaff')
    g.save()
    g.clip(new Path2D('M1092 0H1500V800H862L975 414L935 422Z'))
    rect(840, 0, 660, 800, grad(0, 750, '#48072d', '#ff4133', '#ffae56', '#af2030'))
    for (let i = 0; i < 45; i++) {
      const x = 900 + rand() * 620,
        y = rand() * 800
      poly(
        'M' + x + ' ' + y + 'l' + (140 + rand() * 260) + ' -75l-160 27Z',
        i % 2 ? '#ffd27d7a' : '#6812367d',
      )
    }
    drawActor(0, 1280, 377, 2.72, 0.115, '#ff8134')
    g.restore()
    poly('M1105 -35L986 366L1013 356L849 831L959 442L928 452Z', ink)
    poly('M1100 -35L968 403L990 401L853 829L956 432L942 436Z', '#ffca39')
    poly('M1100 -35L965 415L980 409L853 829L956 421L948 424Z', '#fff9d2')
    rect(0, 548, 1500, 252, grad(548, 800, '#050b2600', '#050b2652', '#060b21ef'))
    for (let i = 0; i < 90; i++) {
      const x = rand() * 1500,
        y = rand() * 800
      if (y > 150 && y < 500 && x > 550) continue
      const d = rand() ** 2 * 20 + 2
      poly(
        'M' + x + ' ' + y + 'l' + d + ' -' + d * 0.55 + 'l-' + d * 0.6 + ' ' + d * 0.52 + 'Z',
        x > 920 ? '#ffd780' : '#82faff',
      )
    }
    return canvas.toDataURL('image/webp', 0.92)
  })
  writeFileSync(
    process.argv[2] ?? 'apps/client/art/duel.webp',
    Buffer.from(result.split(',')[1], 'base64'),
  )
} finally {
  await browser?.close()
  await server.close()
}
