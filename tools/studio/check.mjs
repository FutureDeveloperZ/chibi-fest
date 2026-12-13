import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'

const server = await createServer({
  configFile: false,
  cacheDir: '.cache/studio-vite',
  server: { host: '127.0.0.1', port: 5578 },
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  await mkdir('.cache', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1152, height: 720 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto(server.resolvedUrls.local[0] + 'tools/studio/')
  await page.waitForFunction(() => !!document.querySelector('#clip option'))
  await page.waitForFunction(() => document.querySelector('#metric')?.textContent.includes('tris'))
  await page.screenshot({ path: '.cache/studio-actor.png' })
  await page.selectOption('#material', 'Toon')
  await page.selectOption('#clip', 'run')
  await page.click('#pause')
  await page.click('#step')
  await page.click('#compareButton')
  await page.screenshot({ path: '.cache/studio-wipe.png' })
  await page.click('#compareButton')
  const download = page.waitForEvent('download')
  await page.click('#thumbnail')
  const png = await readFile(await (await download).path())
  assert.equal(png.readUInt32BE(16), 1024)
  assert.equal(png.readUInt32BE(20), 1024)
  await page.click('#world')
  await page.waitForFunction(() =>
    document.querySelector('#sim')?.textContent.includes('colliders'),
  )
  await page.screenshot({ path: '.cache/studio-map.png' })
  await page.uncheck('#collision')
  for (const m of ['Zombies', 'Wings of Victory', 'Nikke Strike']) {
    await page.selectOption('#mode', m)
    await page.waitForTimeout(550)
    await page.screenshot({ path: '.cache/studio-' + m + '.png' })
  }
  await page.evaluate(() =>
    localStorage.setItem('festival', JSON.stringify({ name: 'Test', version: 2, history: [] })),
  )
  await page.click('#save')
  await page.waitForSelector('#summary:text("Test")')
  const json = page.waitForEvent('download')
  await page.click('#download')
  assert.equal(JSON.parse(await readFile(await (await json).path(), 'utf8')).name, 'Test')
  await page.click('#reset')
  await page.click('button[value=cancel]')
  assert.ok(await page.evaluate(() => localStorage.getItem('festival')))
  await page.click('#reset')
  await page.click('#confirm')
  await page.waitForFunction(() => !localStorage.getItem('festival'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#actor')
  await page.waitForFunction(() => !document.querySelector('#thumbnail').disabled)
  await page.waitForTimeout(350)
  await page.screenshot({ path: '.cache/studio-mobile.png', fullPage: true })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  assert.deepEqual(errors, [])
  console.info('Studio smoke checks passed')
} finally {
  await browser.close()
  await server.close()
}
