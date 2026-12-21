import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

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
  page = await browser.newPage({ viewport: { width: 1120, height: 680 } })
  await page.context().tracing.start({ screenshots: true, snapshots: true })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    localStorage.setItem(
      'festival',
      JSON.stringify({
        version: 2,
        map: 1,
        history: [],
        quality: 1,
        resolution: 0.55,
        shadows: false,
        music: 0,
        voice: 0,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0] + '?debug')
  const audio = await page.evaluate(async () => {
    const { Gunfire } = await import('/packages/audio/gunfire.ts')
    const ctx = new OfflineAudioContext(2, 48000, 24000)
    const bank = new Gunfire(ctx)
    await bank.ready
    bank.play('RL', 'blast', 1, 1, false)
    const rendered = await ctx.startRendering()
    const peak = (channel, start) =>
      rendered
        .getChannelData(channel)
        .slice(start)
        .reduce((v, n) => Math.max(v, Math.abs(n)), 0)
    return { clips: bank.clips.size, left: peak(0, 0), right: peak(1, 0), tail: peak(1, 12000) }
  })
  assert.equal(audio.clips, 7)
  assert.ok(
    audio.right > 0.1 && audio.right < 1 && audio.left < 0.001 && audio.tail > 0.005,
    JSON.stringify(audio),
  )
  await page.locator('button.primary.big').click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.magazine b').waitFor()
  const panel = page.locator('aside pre').filter({ hasText: 'OFFLINE PRACTICE' })
  await panel.waitFor()
  await page.keyboard.press('F4')
  await page.waitForFunction(() => document.querySelector('aside pre')?.textContent.includes('speed 0×'))
  const tick = async () => Number((await panel.innerText()).match(/Tick (\d+)/)[1])
  const before = await tick()
  await page.keyboard.press('F6')
  await page.waitForFunction(
    (n) => document.querySelector('aside pre')?.textContent.includes('Tick ' + (n + 1) + ' '),
    before,
  )
  assert.equal(await tick(), before + 1)
  await page.keyboard.press('F10')
  await page.waitForFunction(() =>
    document.querySelector('aside pre')?.textContent.includes('Anis bot · HG · 12 loaded'),
  )
  await page.keyboard.press('F10')
  await page.waitForFunction(() =>
    document.querySelector('aside pre')?.textContent.includes('A practice bot is already active.'),
  )
  await page.keyboard.press('F7')
  await page.waitForFunction(() => document.querySelector('.magazine b')?.textContent === '2')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Lobby', exact: true }).click()
  await panel.waitFor({ state: 'detached' })
  assert.deepEqual(errors, [])
  await page.context().tracing.stop()
} catch (error) {
  await page?.screenshot({ path: '.cache/rewrite/practice/failure.png' }).catch(() => {})
  await page
    ?.context()
    .tracing.stop({ path: '.cache/rewrite/practice/trace.zip' })
    .catch(() => {})
  throw error
} finally {
  await browser?.close()
  await server.close()
}
