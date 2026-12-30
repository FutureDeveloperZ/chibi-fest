/** Play Rapture Survival through the real UI: solo desktop, phone touch, and 2-player online Co-Op. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createServer as createNetServer } from 'node:net'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const output = '.cache/survival/flow'
mkdirSync(output, { recursive: true })

async function freePort() {
  return await new Promise((resolve, reject) => {
    const srv = createNetServer()
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
    srv.on('error', reject)
  })
}

const roomPort = await freePort()
const roomServer = spawn(process.execPath, ['--import', 'tsx', 'apps/server/index.ts'], {
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(roomPort),
    STATIC_DIR: '__none__',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
async function waitForRoomServer() {
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${roomPort}/health`)
      if (res.ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  throw Error('Room server did not become healthy in time')
}

const server = await createServer({
  server: {
    host: '127.0.0.1',
    port: 0,
    hmr: false,
    proxy: {
      '/ws': {
        target: `ws://127.0.0.1:${roomPort}`,
        ws: true,
      },
    },
  },
  logLevel: 'error',
})
const browsers = []
const pages = []
async function open(options, profile) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  browsers.push(browser)
  const page = await (await browser.newContext(options)).newPage()
  pages.push(page)
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.addInitScript(
    (data) => {
      if (!localStorage.getItem('festival')) localStorage.setItem('festival', JSON.stringify(data))
    },
    { version: 2, quality: 1, resolution: 0.5, adaptive: false, volume: 0, history: [], ...profile },
  )
  await page.goto(server.resolvedUrls.local[0] + '?debug')
  return { page, errors }
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('festival')))
const place = (page) =>
  page.evaluate(() => ({ x: window.survival.s.hero.x, z: window.survival.s.hero.z }))

/** Desktop: find the mode in Discover, play on keys, lose, replay and leave. */
async function desktop() {
  const { page, errors } = await open(
    { viewport: { width: 1280, height: 720 } },
    { mode: 'zombies', map: 1, xp: 300 },
  )
  await page.getByRole('button', { name: 'Change mode' }).click()
  await page.locator('.cards button', { hasText: 'Rapture Survival' }).first().waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: output + '/discover.png' })
  await page.locator('.cards button', { hasText: 'Rapture Survival' }).first().click()
  await page.screenshot({ path: output + '/detail.png' })
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: output + '/lobby.png' })
  assert.deepEqual([(await saved(page)).mode, (await saved(page)).map], ['survival', 0])
  await page.locator('button.primary.big').click()
  await page.waitForFunction(() => window.survival)
  await page.locator('.sv-hud').waitFor()
  const start = await place(page)
  await page.keyboard.down('KeyD')
  await page.waitForFunction((x) => window.survival.s.hero.x > x + 1, start.x)
  await page.keyboard.up('KeyD')

  // Verify camera zoom in/out via buttons and keyboard stays inside safe bounds.
  const baseZoom = await page.evaluate(() => window.survival.view.getZoom())
  await page.getByRole('button', { name: 'Zoom in' }).click()
  const closer = await page.evaluate(() => window.survival.view.getZoom())
  assert.ok(closer < baseZoom, 'Zoom in button brings camera closer')
  await page.keyboard.press('Minus')
  await page.keyboard.press('Minus')
  const wider = await page.evaluate(() => window.survival.view.getZoom())
  assert.ok(wider > baseZoom, 'Minus key zooms camera out')
  await page.keyboard.press('Digit0')
  assert.equal(await page.evaluate(() => window.survival.view.getZoom()), 1, 'Digit0 resets zoom')

  await page.evaluate(() => {
    const { s } = window.survival
    s.xp = s.xpNext
  })
  await page.locator('.sv-card').first().waitFor()
  assert.equal(await page.locator('.sv-card').count(), 3)
  const held = await page.evaluate(() => window.survival.s.tick)
  await page.waitForTimeout(450)
  assert.equal(await page.evaluate(() => window.survival.s.tick), held, 'cards hold the clock')
  await page.keyboard.press('2')
  await page.locator('.sv-levelup').waitFor({ state: 'detached' })

  await page.keyboard.press('Escape')
  await page.locator('#sv-pause-title').waitFor()
  const paused = await page.evaluate(() => window.survival.s.tick)
  await page.waitForTimeout(250)
  assert.equal(await page.evaluate(() => window.survival.s.tick), paused, 'pause holds the clock')
  await page.getByRole('button', { name: 'Graphics' }).click()
  await page.getByRole('combobox', { name: 'Graphics' }).selectOption('2')
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: 'Resume' }).click()

  await page.evaluate(() => {
    const { s } = window.survival
    s.weapons = []
    s.hero.hp = 1
    s.hero.hurtAt = -999
    s.enemies.length = 0
    window.survival.at(300)
    window.lost = window.survival
  })
  await page.evaluate(() => window.survival.run(40))
  await page.locator('.sv-over').waitFor()
  assert.equal(await page.locator('.sv-over h2').innerText(), 'OVERRUN')
  const after = await saved(page)
  assert.equal(after.history.length, 1, 'one result per run')
  assert.equal(after.history[0].mode, 'survival')
  assert.equal(after.xp, 300 + after.history[0].xp)
  await page.getByRole('button', { name: 'Play Again' }).click()
  await page.waitForFunction(() => window.survival !== window.lost)
  await page.locator('.sv-hud').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Lobby' }).click()
  await page.locator('button.primary.big').waitFor()
  assert.equal((await saved(page)).history.length, 1, 'leaving early records nothing')

  // Verify Endless mode can be selected from Lobby and shows the count-up Endless clock.
  await page.getByRole('combobox', { name: 'Map' }).selectOption('1')
  assert.deepEqual([(await saved(page)).mode, (await saved(page)).map], ['survival', 1])
  await page.locator('button.primary.big').click()
  await page.waitForFunction(() => window.survival && window.survival.s.endless === true)
  await page.locator('.sv-clock.endless').waitFor()
  assert.match(await page.locator('.sv-clock').innerText(), /endless/i)
  await page.screenshot({ path: output + '/endless.png' })
  await page.keyboard.press('Escape')
  await page.locator('#sv-pause-title').waitFor()
  assert.match(await page.locator('.pause-mode').innerText(), /endless/i)
  await page.getByRole('button', { name: 'Lobby' }).click()
  await page.locator('button.primary.big').waitFor()
  await page.getByRole('combobox', { name: 'Map' }).selectOption('0')

  // Parties support 2–4 player Co-Op Survival directly without switching modes.
  await page.getByRole('button', { name: 'Party', exact: true }).click()
  await page.locator('.party-lobby').waitFor()
  assert.equal((await saved(page)).mode, 'survival')
  assert.deepEqual(errors, [])
}

/** Phone: steer with a thumb, tap a card and pause with the button. */
async function phone() {
  const { page, errors } = await open(
    { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
    { mode: 'survival', character: 'c225_00' },
  )
  await page.locator('button.primary.big').tap()
  await page.waitForFunction(() => window.survival)
  await page.locator('.sv-hud').waitFor()
  const start = await place(page)
  const touch = await page.context().newCDPSession(page)
  const send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await send('touchStart', [{ x: 180, y: 260 }])
  await send('touchMove', [{ x: 130, y: 260 }])
  await page.waitForFunction((x) => window.survival.s.hero.x < x - 1, start.x)
  assert.equal(await page.locator('.sv-stick').getAttribute('data-on'), 'true')
  await page.screenshot({ path: output + '/thumb.png' })
  await send('touchEnd', [])
  assert.equal(await page.locator('.sv-stick').getAttribute('data-on'), 'false')
  await page.evaluate(() => {
    const { s } = window.survival
    s.xp = s.xpNext
  })
  const card = page.locator('.sv-card').first()
  await card.waitFor()
  await page.waitForTimeout(450)
  for (const box of await page
    .locator('.sv-card')
    .evaluateAll((cards) => cards.map((c) => c.getBoundingClientRect().toJSON())))
    assert.ok(box.left >= 0 && box.right <= 844 && box.top >= 0 && box.bottom <= 390, 'cards fit')
  await card.tap()
  await page.locator('.sv-levelup').waitFor({ state: 'detached' })
  const pause = page.getByRole('button', { name: 'Pause' })
  const size = await pause.boundingBox()
  assert.ok(size.width >= 44 && size.height >= 44)
  await pause.tap()
  await page.locator('#sv-pause-title').waitFor()
  assert.deepEqual(errors, [])
}
/** 2-player online Co-Op Survival: private party, synchronized movement, squad HUD, and cancel. */
async function coop() {
  const [a, b] = await Promise.all([
    open(
      { viewport: { width: 1280, height: 720 } },
      { name: 'RapiHost', mode: 'survival', map: 0, character: 'c010_00' },
    ),
    open(
      { viewport: { width: 1280, height: 720 } },
      { name: 'ScarletMate', mode: 'survival', map: 0, character: 'c222_00' },
    ),
  ])
  await a.page.getByRole('button', { name: 'Party', exact: true }).click()
  await a.page.getByRole('button', { name: 'Private room' }).click()
  const roomCode = (await a.page.locator('.room-code').innerText()).trim()
  assert.ok(roomCode.length >= 4, 'private room created with code')

  await b.page.getByRole('button', { name: 'Party', exact: true }).click()
  await b.page.locator('.party-lobby input').fill(roomCode)
  await b.page.getByRole('button', { name: 'Join' }).click()
  await b.page.locator('.room-code').waitFor()
  await a.page.locator('.member-line').nth(1).waitFor()

  await Promise.all([
    a.page.getByRole('button', { name: 'Ready up' }).click(),
    b.page.getByRole('button', { name: 'Ready up' }).click(),
  ])
  await Promise.all([
    a.page.waitForFunction(() => window.survival && window.survival.s.heroes.length === 2),
    b.page.waitForFunction(() => window.survival && window.survival.s.heroes.length === 2),
  ])
  await Promise.all([a.page.locator('.sv-mate').waitFor(), b.page.locator('.sv-mate').waitFor()])
  assert.ok((await a.page.locator('.sv-mate').innerText()).includes('ScarletMate'))
  assert.ok((await b.page.locator('.sv-mate').innerText()).includes('RapiHost'))

  const startX = await a.page.evaluate(() => window.survival.s.heroes[0].x)
  await a.page.keyboard.down('KeyD')
  await b.page.waitForFunction((x) => window.survival.s.heroes[0].x > x + 0.8, startX)
  await a.page.keyboard.up('KeyD')
  await a.page.waitForTimeout(300)
  await a.page.screenshot({ path: output + '/coop.png' })

  await a.page.keyboard.press('Escape')
  await a.page.locator('#sv-pause-title').waitFor()
  assert.match(await a.page.locator('.pause-mode').innerText(), /co-op/i)
  assert.equal(await a.page.getByRole('button', { name: 'Restart' }).count(), 0)
  await a.page.getByRole('button', { name: 'Cancel match' }).click()
  await Promise.all([a.page.locator('.party-lobby').waitFor(), b.page.locator('.party-lobby').waitFor()])
  assert.deepEqual(a.errors, [])
  assert.deepEqual(b.errors, [])
}

try {
  await Promise.all([server.listen(), waitForRoomServer()])
  await Promise.all([desktop(), phone()])
  await coop()
  console.log('Survival flow passed on desktop, phone, and 2-player co-op')
} catch (error) {
  for (const [i, page] of pages.entries())
    await page.screenshot({ path: `${output}/failed-${i}.png` }).catch(() => {})
  throw error
} finally {
  await Promise.all(browsers.map((browser) => browser.close()))
  await server.close()
  roomServer.kill()
}
