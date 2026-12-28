// Exercise both views of a full four-player Zombies party on the production build.
import { strict as assert } from 'node:assert'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { WebSocket } from 'ws'
import { serve } from '../../apps/server/service'

const app = await preview({ preview: { host: '127.0.0.1', port: 5297, strictPort: true } })
const server = serve({ server: app.httpServer })
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
const guests: WebSocket[] = []
const dir = process.env.UI_OUTPUT || 'artifacts/ui'
mkdirSync(dir, { recursive: true })
const errors: string[] = []
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    hasTouch: true,
    isMobile: true,
  })
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 260))
  })
  await page.addInitScript(() => {
    localStorage.festival = JSON.stringify({
      version: 2,
      history: [],
      name: 'Commander',
      mode: 'zombies',
      map: 1,
      quality: 1,
      resolution: 0.87,
      adaptive: false,
      shadows: false,
      motion: false,
      music: 0,
    })
  })
  const url = app.resolvedUrls!.local[0]
  await page.goto(url)
  const fullscreen = page.getByRole('button', { name: 'Enter fullscreen' })
  if (await fullscreen.isVisible()) await fullscreen.tap()
  await page.getByTitle('Social', { exact: true }).click()
  await page.getByText('Private room').click()
  const code = (await page.locator('.room-code').innerText()).trim()
  const room = server.rooms.get(code)!
  for (const [character, name] of [
    ['c011_00', 'Northern Scout'],
    ['c012_00', 'Midnight Signal'],
    ['c013_00', 'West Gate'],
  ]) {
    const ws = new WebSocket(url.replace('http:', 'ws:') + 'ws')
    guests.push(ws)
    await once(ws, 'open')
    ws.send(JSON.stringify({ kind: 'join', code, character, name }))
    ws.send(JSON.stringify({ kind: 'ready', value: true }))
  }
  await page.locator('.member-line .ready').nth(2).waitFor()
  assert.equal(room.seats.length, 4)
  await page.waitForFunction(
    () =>
      performance.getEntriesByType('resource').filter((e) => new URL(e.name).pathname.endsWith('.sdp'))
        .length >= 4,
  )
  await page.waitForTimeout(500)
  const sizes = [
    [1366, 768],
    [1024, 768],
    [851, 600],
    [844, 390],
    [667, 375],
    [568, 320],
    [768, 1024],
    [390, 844],
    [320, 568],
  ]
  for (const panel of [true, false]) {
    if (!panel) {
      await page.setViewportSize({ width: 1366, height: 768 })
      await page.getByTitle('Close party panel').click()
    }
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      const mode = panel ? 'squad-room' : 'squad-lineup'
      const fail = await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const errors: string[] = []
        const boxes = Array.from(
          document.querySelectorAll(
            '.self-plate,.party-position,.party-lobby,.queue,.operator-tools,.festival-nav nav,.festival-nav .tools,.brand',
          ),
        )
          .map((el) => ({ name: el.className, r: el.getBoundingClientRect() }))
          .filter((b) => b.r.width && b.r.height)
        for (const [i, { name, r }] of boxes.entries()) {
          if (r.x < -0.5 || r.y < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
            errors.push('bounds ' + name)
          for (const b of boxes.slice(i + 1)) {
            const dx = Math.min(r.right, b.r.right) - Math.max(r.left, b.r.left)
            const dy = Math.min(r.bottom, b.r.bottom) - Math.max(r.top, b.r.top)
            if (dx > 1 && dy > 1)
              errors.push(name + ' overlaps ' + b.name + ' by ' + Math.ceil(dx) + '×' + Math.ceil(dy))
          }
        }
        return errors
      })
      if (fail.length) errors.push(mode + ' ' + width + ' ' + fail.join(', '))
      if ([1366, 844, 390].includes(width) || process.env.UI_OUTPUT)
        await page.screenshot({ path: dir + '/' + mode + '-' + width + '.jpg', quality: 92 })
    }
  }
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.getByTitle('View character').click()
  await page.locator('.character-grid .tile-select').nth(1).click()
  await page.getByRole('button', { name: 'Lobby', exact: true }).click()
  await page.getByTitle('Social', { exact: true }).click()
  await page.locator('.member-line').first().waitFor()
  assert.equal(
    room.seats[0].member.character,
    await page.evaluate(() => JSON.parse(localStorage.festival).character),
  )
  assert.notEqual(room.seats[0].member.character, 'c010_00')
  for (const ws of guests) ws.send(JSON.stringify({ kind: 'leave' }))
  await page.locator('.member-line').nth(1).waitFor({ state: 'detached' })
  await page.getByText('Leave', { exact: true }).click()
  assert.deepEqual(errors, [])
  console.log(
    'Full squad, outfit synchronization, guest departure and both layouts passed at ' +
      sizes.length +
      ' sizes',
  )
} finally {
  for (const ws of guests) ws.terminate()
  await browser.close()
  await server.close()
  await app.close()
}
