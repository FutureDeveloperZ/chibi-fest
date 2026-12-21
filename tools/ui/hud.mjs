import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const out = process.env.UI_OUTPUT || 'artifacts/ui'
mkdirSync(out, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5206, hmr: false },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const errors = []
  let count = 0
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
      reducedMotion: 'reduce',
      hasTouch: touch,
      isMobile: touch,
    })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await page.route('**/hud-test', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="icon" href="data:,"></head><body style="margin:0"><div id="app"></div><script type="module" src="/tools/ui/fixtures.tsx"></script></body></html>',
      }),
    )
    await page.goto(server.resolvedUrls.local[0] + 'hud-test')
    await page.waitForFunction(() => typeof window.fixture === 'function')
    for (const [w, h, scale] of [
      [1280, 720, 1.25],
      [960, 540, 1.25],
      [810, 1080, 1.25],
      [375, 667, 1],
      [360, 640, 0.8],
      [568, 320, 1],
      [740, 360, 1],
      [1024, 768, 1.25],
      [667, 375, 1],
      [1366, 768, 1],
      [390, 844, 1],
      [1060, 516, 1.25],
      [844, 390, 1],
      [320, 568, 1.25],
      [1920, 1080, 1],
    ]) {
      await page.setViewportSize({ width: w, height: h })
      for (const type of ['start', 'squad', 'critical', 'gate', 'booth', 'map', 'coin', 'coinmap']) {
        count++
        const bg = process.env.UI_BG || 'artifacts/kino/spawn.jpg'
        if (existsSync(bg))
          await page.evaluate((bg) => {
            document.getElementById('app').style.background = 'url(/' + bg + ') center / cover no-repeat'
          }, bg)
        await page.evaluate(
          async (args) => {
            window.fixture(...args)
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            await document.fonts.ready
          },
          [type, scale],
        )
        const overflow = await page.evaluate(() => {
          const off = []
          const selList = document.querySelector('.fieldmap')
            ? ['.fieldmap article', '.fieldmap .map-info button']
            : [
                '.z-vitals .local',
                '.z-squad',
                '.round-ink',
                '.z-clock',
                '.radar',
                '.z-navigation',
                '.z-resources',
                '.z-reload',
                '.interact-prompt',
                '.z-status',
                '.z-effects',
                '.actions',
                '.touch-stick',
                '.sprint-lock',
                '.fire-left',
                '.fire',
                '.ads',
                '.interact',
                '.reload',
                '.crouch',
                '.swap',
              ]
          const boxes = []
          for (const sel of selList) {
            const el = document.querySelector(sel)
            if (!el) continue
            const r = el.getBoundingClientRect()
            if (!r.width || !r.height) continue
            if (r.x < 0 || r.y < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
              off.push([sel, 'bounds', r.x, r.y, r.width, r.height])
            if (!sel.includes('fieldmap')) {
              for (const [name, t] of boxes) {
                const overlapX = Math.min(t.right, r.right) - Math.max(t.x, r.x)
                const overlapY = Math.min(t.bottom, r.bottom) - Math.max(t.y, r.y)
                if (overlapX > 1 && overlapY > 1)
                  off.push([name, sel, Math.ceil(overlapX), Math.ceil(overlapY)])
              }
            }
            boxes.push([sel, r])
          }
          for (const button of document.querySelectorAll('button')) {
            const r = button.getBoundingClientRect()
            if (matchMedia('(pointer:coarse)').matches && r.width && (r.height < 44 || r.width < 44))
              off.push([button.className, 'too small'])
          }
          return off
        })
        if (overflow.length) errors.push([touch, w, type, overflow])
        if (
          w === 1366 ||
          ((w === 568 || w === 844 || w === 390 || w === 1060 || w === 320) &&
            ['map', 'squad', 'critical', 'coinmap'].includes(type))
        ) {
          await page.screenshot({
            path: out + '/' + (touch ? 'mobile-' : 'hud-') + type + '-' + w + '.jpg',
            quality: 94,
          })
        }
      }
    }
    await page.close()
  }
  if (errors.length) console.log(JSON.stringify(errors))
  assert.deepEqual(errors, [])
  console.log('HUD layout bounds and collisions passed for ' + count + ' states')
} finally {
  await browser.close()
  await server.close()
}
