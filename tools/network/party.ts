// Real client, production bundles and an independent co-op seat. Use --gpu for Linux Vulkan.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { WebSocket } from 'ws'
import { serve } from '../../apps/server/service'

const map = Number(process.env.MAP ?? 1)
const base = process.env.UI_OUTPUT ?? '.cache/party'
mkdirSync(base, { recursive: true })
const app = await preview({ preview: { port: 5299, host: '127.0.0.1', strictPort: true } })
const server = serve({ server: app.httpServer })
const args = process.argv.includes('--gpu')
  ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface']
  : ['--enable-unsafe-swiftshader']
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [...args, '--no-sandbox'],
})
const errors: string[] = []
let guest: WebSocket | undefined, interval: ReturnType<typeof setInterval> | undefined
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    serviceWorkers: 'block',
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 350))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.setDefaultTimeout(15000)
  await page.addInitScript((map) => {
    localStorage.festival = JSON.stringify({
      version: 2,
      history: [],
      name: 'Commander',
      mode: 'zombies',
      map,
      quality: 3,
      resolution: 1,
      adaptive: false,
      shadows: true,
      motion: true,
      music: 0,
    })
  }, map)
  const url = app.resolvedUrls!.local[0]
  await page.goto(url)
  await page.getByTitle('Social', { exact: true }).click()
  await page.getByText('Private room').click()
  const code = (await page.locator('.room-code').innerText()).trim()
  const room = server.rooms.get(code)!
  assert.equal(room.map, map)
  guest = new WebSocket(url.replace('http:', 'ws:') + 'ws')
  await once(guest, 'open')
  guest.send(JSON.stringify({ kind: 'join', code, character: 'c262_00', name: 'Scout' }))
  guest.send(JSON.stringify({ kind: 'ready', value: true }))
  await page.locator('.member-line .ready').first().waitFor()
  await page.locator('.party-actions .primary').click()
  await page.waitForSelector('.health')
  const gpu = await page.evaluate(() => {
    const gl = document.querySelector('canvas')!.getContext('webgl2')!
    const ext = gl.getExtension('WEBGL_debug_renderer_info')!
    return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
  })
  console.log(gpu)
  await page.screenshot({ path: base + '/opening.jpg', quality: 94 })
  const s = room.match!
  const start = s.tick
  let bytes = 0,
    count = 0
  guest.on('message', (buf) => {
    bytes += buf.length
    count++
  })
  interval = setInterval(() => {
    const x = Math.cos((s.tick - start) * 0.041)
    guest!.send(JSON.stringify({ kind: 'input', input: { x, z: 0, aimX: 1, aimZ: 0 } }))
  }, 32)
  const metrics = page.evaluate(async () => {
    const intervals: number[] = [],
      tasks: number[] = []
    const obs = new PerformanceObserver((list) =>
      tasks.push(...list.getEntries().map((e) => e.duration)),
    )
    obs.observe({ type: 'longtask' })
    const start = performance.now()
    let last = 0
    while (performance.now() - start < 13500) {
      const ms = await new Promise<number>((resolve) => requestAnimationFrame(resolve))
      if (last) intervals.push(ms - last)
      last = ms
    }
    obs.disconnect()
    intervals.sort((a, b) => a - b)
    const [mid, p95, p99, max] = [0.5, 0.95, 0.99, 0.9999].map((f) =>
      Number(intervals[Math.floor(f * intervals.length)].toFixed(2)),
    )
    return {
      frames: intervals.length,
      p50: mid,
      p95,
      p99,
      max,
      over34ms: intervals.filter((d) => d > 34).length,
      longTasks: tasks,
    }
  })
  await page.keyboard.down('w')
  await page.waitForTimeout(950)
  await page.keyboard.up('w')
  assert.ok(s.players[0].z < (map === 2 ? 34 : 21))
  await page.keyboard.down('d')
  await page.waitForTimeout(950)
  await page.keyboard.up('d')
  await page.keyboard.down('a')
  await page.waitForTimeout(950)
  await page.keyboard.up('a')
  const result = await metrics
  console.log({
    map,
    ...result,
    serverTicks: s.tick - start,
    packets: count,
    bytesPerSecond: Math.round((bytes * 60) / (s.tick - start)),
    actors: s.players.length,
    errors,
  })
  assert.ok(s.players.length > 2 && s.tick - start > 600)
  await page.screenshot({ path: base + '/live.jpg', quality: 94 })
  await page.keyboard.press('m')
  await page.locator('.fieldmap').waitFor()
  await page.screenshot({ path: base + '/map.jpg', quality: 94 })
  await page.getByRole('button', { name: 'Close map' }).click()
  assert.deepEqual(errors, [])
} finally {
  clearInterval(interval)
  guest?.terminate()
  await browser.close()
  await server.close()
  await app.close()
}
