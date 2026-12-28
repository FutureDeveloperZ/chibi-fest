// Capture the actual 3D lobby and exercise the routes that can start a match.

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const dir = process.env.UI_OUTPUT ?? 'artifacts/ui'
mkdirSync(dir, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5214, hmr: false },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
const errors = []
const profile = {
  version: 2,
  history: [],
  mode: 'zombies',
  map: 1,
  quality: 2,
  shadows: false,
  resolution: 1,
  adaptive: false,
  motion: false,
  music: 0,
  xp: 1610,
}
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
      hasTouch: touch,
      isMobile: touch,
    })
    page.setDefaultTimeout(12000)
    const shot = async (name) => {
      await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      await page.screenshot({ path: dir + '/' + (touch ? 'touch-' : '') + name + '.jpg', quality: 94 })
      console.log(name)
    }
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
    await page.addInitScript((p) => {
      localStorage.festival ??= JSON.stringify(p)
    }, profile)
    await page.goto(server.resolvedUrls.local[0])
    await page.locator('.queue').waitFor()
    if (touch && (await page.locator('.guard-cta').isVisible())) {
      await page.locator('.guard-cta').tap()
      await page.locator('.mobile-guard').waitFor({ state: 'hidden' })
    }
    await page.waitForTimeout(850)
    if (!touch) await shot('lobby')
    for (const [w, h] of touch
      ? [
          [844, 390],
          [390, 844],
          [568, 320],
          [320, 568],
          [768, 1024],
        ]
      : [
          [1280, 720],
          [1024, 768],
          [851, 600],
          [1844, 894],
          [1366, 768],
        ]) {
      await page.setViewportSize({ width: w, height: h })
      for (const scale of [1, 1.25, 0.8]) {
        const collisions = await page.evaluate(async (scale) => {
          document.documentElement.style.setProperty('--scale', scale)
          await new Promise(requestAnimationFrame)
          const errors = []
          const rect = (sel) => document.querySelector(sel).getBoundingClientRect()
          const boxes = [
            '.brand',
            '.festival-nav nav',
            '.tools',
            '.queue',
            '.spotlight',
            '.operator-select',
            '.operator-tools',
            '.self-plate',
          ]
          for (const [i, sel] of boxes.entries()) {
            const a = rect(sel)
            if (a.width === 0 || a.height === 0) continue
            if (
              a.left < -0.5 ||
              a.top < -0.5 ||
              a.right > innerWidth + 0.5 ||
              a.bottom > innerHeight + 0.5
            )
              errors.push('out of bounds ' + sel)
            for (const other of boxes.slice(i + 1)) {
              const b = rect(other)
              if (
                b.width &&
                b.height &&
                a.left < b.right - 1 &&
                a.right > b.left + 1 &&
                a.top < b.bottom - 1 &&
                a.bottom > b.top + 1
              )
                errors.push(sel + ' overlaps ' + other)
            }
          }
          for (const btn of document.querySelectorAll('button,select')) {
            if (/(shop|season|quests)/i.test(btn.textContent))
              errors.push('unavailable ' + btn.textContent)
            const r = btn.getBoundingClientRect()
            if (
              r.width &&
              (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || r.top < -1)
            )
              errors.push('control out of bounds ' + (btn.title || btn.ariaLabel || btn.textContent))
          }
          return errors
        }, scale)
        if (collisions.length) {
          console.log({ touch, w, h, scale, collisions })
          errors.push(...collisions)
        }
        if (scale === 1) await shot('lobby-' + w)
      }
      await page.evaluate(() => document.documentElement.style.setProperty('--scale', '1'))
    }
    if (!process.argv.includes('--quick')) {
      await page.setViewportSize(touch ? { width: 844, height: 390 } : { width: 1366, height: 768 })
      const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
      if (!touch) {
        await click('Next featured map')
        await page.locator('.feature').click()
        assert.equal(await page.locator('.launch-options select').first().inputValue(), '1')
        await click('Next featured map')
        await page.locator('.feature').click()
        assert.equal(await page.locator('.launch-options select').first().inputValue(), '2')
        await click('Next outfit')
        await page.locator('.operator-profile').getByText('Neon').waitFor()
        await click('Previous outfit')
        await page.keyboard.press('b')
        await page.getByTitle('Hello', { exact: true }).click()
        await click('Lobby scene')
        await click('Lantern Pier')
        await page.reload()
        await page.locator('.queue').waitFor()
        assert.equal(
          await page.evaluate(() => JSON.parse(localStorage.festival).backdrop),
          'Lantern Pier',
        )
        await page.waitForTimeout(750)
        await shot('pier')
      }
      await page.locator('.party-position.empty').first().click()
      await shot('party')
      await page.locator('.party-lobby .choice').click()
      await page.locator('.cards button').filter({ hasText: 'Zombies' }).first().click()
      await shot('options')
      await click('Select')
      await page.locator('.party-lobby .room-map select').waitFor()
      await click('Close party panel')
      for (const panel of ['Locker', 'Career', 'Settings', 'Discover']) {
        if (touch && panel !== 'Settings') await click('Menu')
        await click(panel)
        if (panel === 'Locker') await page.waitForTimeout(480)
        await shot(panel.toLowerCase())
        await click('Lobby')
      }
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
