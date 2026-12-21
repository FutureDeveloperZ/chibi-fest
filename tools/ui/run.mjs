// Use a clean profile. Drive the same menu, match and focus transitions as a player.

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const out = process.env.UI_OUTPUT || 'artifacts/ui'
mkdirSync(out, { recursive: true })
const testServer = process.env.GAME_URL
  ? null
  : await createServer({ server: { host: '127.0.0.1', port: 5210, hmr: false }, logLevel: 'error' })
await testServer?.listen()
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: process.argv.includes('--gpu')
    ? ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface']
    : ['--enable-unsafe-swiftshader', '--no-sandbox'],
})
const map = Number(process.env.MAP ?? 1)
const errors = []
try {
  const touch = process.argv.includes('--touch')
  const page = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 1366, height: 768 },
    hasTouch: touch,
    isMobile: touch,
  })
  page.setDefaultTimeout(70000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 500))
    }
  })
  await page.addInitScript((map) => {
    localStorage.festival = JSON.stringify({
      version: 2,
      mode: 'zombies',
      map,
      history: [],
      quality: 2,
      shadows: false,
      resolution: 0.8,
      adaptive: false,
      motion: false,
      music: 0,
    })
  }, map)
  await page.goto(process.env.GAME_URL || testServer.resolvedUrls.local[0])
  if (
    touch &&
    (await page
      .locator('.guard-cta')
      .isVisible()
      .catch(() => false))
  ) {
    await page.locator('.guard-cta').click()
    await page.locator('.mobile-guard').waitFor({ state: 'hidden' })
  }
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  async function shot(name) {
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    await page.screenshot({ path: out + '/' + (touch ? 'touch-' : '') + name + '.jpg', quality: 94 })
    console.log(name)
  }
  await page.waitForSelector('.queue')
  await page.waitForTimeout(1500)
  await shot('lobby')
  await page.locator('.big').click()
  await page.getByRole('button', { name: 'Start', exact: true }).waitFor()
  await shot('briefing')
  await click('Start')
  await page.waitForSelector('.health')
  await page
    .locator('.z-portrait img')
    .first()
    .evaluate((img) => img.decode())
  await shot('opening')
  if (touch) {
    await page.locator('.view').tap()
  } else await page.keyboard.press('m')
  await page.waitForSelector('.fieldmap')
  await shot('map')
  if (map === 2) {
    await page.getByRole('button', { name: /Vault Works/ }).click()
    await page.locator('.room-tag', { hasText: 'BLACK VAULT' }).waitFor()
    await shot('map-B1')
    await page.getByRole('button', { name: /Sky Club/ }).click()
    await page.locator('.room-tag', { hasText: 'MOON STAGE' }).waitFor()
    await shot('map-02')
  }
  await click('Close map')
  await page.waitForSelector('.fieldmap', { state: 'hidden' })
  if (!touch) {
    await page.keyboard.down('d')
    await page.waitForTimeout(820)
    await page.keyboard.up('d')
    await shot('gameplay')
    await page.keyboard.press('Escape')
  } else await page.locator('.pause').tap()
  await page.getByRole('button', { name: 'Resume', exact: true }).waitFor()
  await shot('pause')
  await click('Resume')
  await page.waitForTimeout(500)
  await page.waitForSelector('.health')
  if (touch) await page.locator('.pause').tap()
  else await page.keyboard.press('Escape')
  await click('Lobby')
  await page.waitForSelector('.queue')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await testServer?.close()
}
