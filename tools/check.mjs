import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

if (process.argv.includes('--budget')) {
  const { checkRenderBudget } = await import('./testing/render-budget.mjs')
  await checkRenderBudget()
} else {
  await checkOffline()
}

async function checkOffline() {
  const base = 'http://127.0.0.1:5188'
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
  })
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const page = await context.newPage()
  page.on('requestfailed', (r) => console.log('failed', r.url(), r.failure()))
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url())
  })
  page.on('pageerror', (e) => console.error(e))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 160))
  })
  let active = false,
    requests = [],
    sockets = []
  page.on('request', (r) => {
    if (active) requests.push(r.url())
  })
  page.on('websocket', (ws) => sockets.push(ws.url()))
  const btn = (name) => page.getByRole('button', { name, exact: true }).first().click({ timeout: 12000 })
  const dir = 'artifacts/' + (process.argv[2] || 'qa')
  mkdirSync(dir, { recursive: true })
  const shot = async (name) => {
    await page.waitForTimeout(900)
    await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 90, timeout: 18000 })
    console.log(name)
  }
  const metrics = () =>
    page.evaluate(async () => {
      const gl = document.querySelector('canvas').getContext('webgl2'),
        debug = gl.getExtension('WEBGL_debug_renderer_info'),
        start = performance.now()
      let n = 0
      while (performance.now() - start < 2600) {
        await new Promise(requestAnimationFrame)
        n++
      }
      return {
        renderer: gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
        fps: (n * 1000) / (performance.now() - start),
      }
    })
  try {
    await page.goto(base)
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    await page.waitForTimeout(1400)
    if (!process.env.QUICK) {
      await shot('lobby')
      console.log(await metrics())
      for (const name of ['Locker', 'Discover', 'Career', 'Settings']) {
        await btn(name)
        await shot(name)
      }
      await btn('Lobby')
      await page.setViewportSize({ width: 390, height: 844 })
      await shot('mobile')
      await btn('Locker')
      await shot('mobile-locker')
      await btn('Lobby')
      await page.setViewportSize({ width: 1280, height: 720 })
    }
    // Warm the actual maps and characters before exercising offline replay.
    for (const id of ['1', '2']) {
      await page.getByRole('combobox', { name: 'Map' }).selectOption(id)
      await page.locator('.big').click()
      await btn('Start')
      await page.locator('.health').waitFor({ timeout: 90000 })
      await page.keyboard.press('Escape')
      await btn('Lobby')
    }
    await page.getByRole('combobox', { name: 'Map' }).selectOption('1')
    await context.setOffline(true)
    await page.reload()
    await page.waitForTimeout(800)
    await page.locator('.big').click()
    await btn('Start')
    await page.locator('.health').waitFor({ timeout: 30000 })
    active = true
    await page.keyboard.down('d')
    await page.mouse.move(900, 360)
    await page.mouse.down()
    await shot('gameplay')
    console.log(await metrics())
    await page.mouse.up()
    await page.keyboard.up('d')
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('mobile-game')
    await page.setViewportSize({ width: 1280, height: 720 })
    active = false
    console.log({ requests, sockets })
    await page.keyboard.press('Escape')
    await btn('Lobby')
    await btn('Discover')
    await page.locator('.cards button').nth(6).click()
    await btn('Play solo')
    await btn('Start')
    await page.locator('.health').waitFor({ timeout: 30000 })
    await shot('zombies')
    await page.getByText('Match over').waitFor({ timeout: 150000 })
    await shot('results')
    await btn('Replay')
    await btn('Start')
    await page.locator('.health').waitFor({ timeout: 30000 })
    await page.keyboard.press('Escape')
    await btn('Lobby')
    await page.reload()
    await btn('Career')
    await shot('career-saved')
    console.log('offline success', await page.evaluate(() => JSON.parse(localStorage.festival).history))
  } finally {
    await browser.close()
  }
}
