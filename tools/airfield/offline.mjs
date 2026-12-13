import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
const track =
  '/assets/' +
  readdirSync('dist/assets').find((n) => n.startsWith('last-flight') && n.endsWith('.mp3'))
const app = await preview({ preview: { host: '127.0.0.1', port: 5284 } })
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
})
try {
  const errors = []
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('music unavailable'))
      errors.push(m.text().slice(0, 360))
  })
  page.on('websocket', () => errors.push('connection opened'))
  await page.addInitScript(() => {
    localStorage.setItem(
      'festival',
      JSON.stringify({
        version: 2,
        history: [],
        mode: 'zombies',
        quality: 2,
        shadows: false,
        resolution: 1,
        adaptive: false,
      }),
    )
    const orig = AudioBufferSourceNode.prototype.start
    window.loops = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        const item = { node: this, offset: args[1], ended: false }
        window.loops.push(item)
        this.addEventListener('ended', () => (item.ended = true))
      }
      return orig.apply(this, args)
    }
  })
  await page.goto(app.resolvedUrls.local[0])
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  assert(await page.evaluate(async (track) => !!(await caches.match(track)), track))
  assert(await page.evaluate(async () => !!(await caches.match('/environment/airfield.glb'))))
  await ctx.setOffline(true)
  await page.reload()
  await page.locator('.primary.big').click()
  await page.waitForFunction(() => window.loops.length)
  const measured = await page.evaluate(() => {
    const { node, offset } = window.loops[0]
    const buf = node.buffer
    const first = Math.round(buf.sampleRate * node.loopStart)
    const last = Math.round(buf.sampleRate * node.loopEnd)
    const samples = buf.getChannelData(0)
    const jump = Math.abs(samples[first] - samples[last - 1])
    const slice = samples.subarray(first - 512, first + 512)
    const rms = Math.sqrt(slice.reduce((total, n) => total + n * n, 0) / slice.length)
    return {
      jump,
      rms,
      first,
      last,
      sampleRate: buf.sampleRate,
      duration: buf.duration,
      offset,
      context: node.context.state,
    }
  })
  console.log(measured)
  assert.equal(measured.context, 'running')
  assert(measured.jump < 0.04 && measured.rms > 0.01)
  await page.getByText('Start', { exact: true }).click({ timeout: 60000 })
  await page.locator('.health').waitFor({ timeout: 75000 })
  await page.screenshot({ path: 'artifacts/airfield/game.jpg', quality: 94 })
  await page.keyboard.press('Escape')
  await page.getByText('Resume', { exact: true }).waitFor()
  await page.waitForFunction(() => window.loops[0].ended)
  await page.getByText('Resume', { exact: true }).click()
  await page.waitForFunction(() => window.loops.length === 2)
  await page.keyboard.press('Escape')
  await page.getByText('Lobby', { exact: true }).click()
  await page.waitForFunction(() => window.loops[1].ended)
  assert.deepEqual(errors, [])
  console.log('Production game unlock, offline score, decoded loop seam, return passed')
} finally {
  await browser.close()
  await app.close()
}
