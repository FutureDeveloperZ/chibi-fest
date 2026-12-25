import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
const output = process.env.TEXTURE_OUTPUT ?? '.cache/rewrite/texture-profile'
mkdirSync(output, { recursive: true })
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const results = {}
  for (const [label, map, quality, phone] of [
    ['duel-phone', 0, 1, true],
    ['duel-desktop', 0, 3, false],
    ['phone', 1, 3, true],
    ['desktop', 1, 3, false],
    ['low', 1, 1, false],
    ['coin-phone', 2, 3, true],
  ]) {
    const context = await browser.newContext({
      isMobile: phone,
      hasTouch: phone,
      viewport: { width: 844, height: 390 },
    })
    const page = await context.newPage()
    page.setDefaultTimeout(90000)
    const images = []
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/environment/') && /\.(webp|png)$/.test(path))
        images.push(path.split('/').pop())
    })
    await page.addInitScript(
      ({ map, quality }) =>
        localStorage.setItem(
          'festival',
          JSON.stringify({
            version: 2,
            mode: map === 0 ? 'duel' : 'zombies',
            map,
            quality,
            history: [],
            resolution: 0.65,
            adaptive: false,
            music: 0,
            voice: 0,
          }),
        ),
      { map, quality },
    )
    await page.goto(server.resolvedUrls.local[0] + '?profile')
    if (map !== 0) await page.getByRole('combobox', { name: 'Map' }).selectOption(String(map))
    await page.locator('button.primary.big').click()
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await page.locator('.magazine b').waitFor()
    const half = phone || quality === 1
    const bases =
      map === 0
        ? ['overpass-stone', 'overpass-relief', 'dusk-radiance', 'kino-surfaces', 'missilis']
        : map === 1
          ? [
              'kino-surfaces',
              'kino-light',
              'kino-wear',
              'kino-portraits',
              'kino-gallery',
              'kino-industry',
              'missilis',
            ]
          : ['kino-surfaces', 'coin-sisters', 'coin-impresario', 'coin-mustang']
    const expected = bases.map((name) => name + (half ? '-m' : '') + '.webp').concat('patina.webp')
    expected.push(map === 0 ? 'overpass-probes.webp' : 'hall-radiance.webp')
    if (map === 2) expected.push('coin-777.png', 'coin-blanc.png', 'coin-noir.png')
    assert.deepEqual([...new Set(images)].sort(), expected.sort())
    await page.waitForFunction(() => document.querySelector('output')?.textContent.includes('MiB'))
    const stats = await page.locator('output').textContent()
    console.log(label, stats)
    results[label] = Number(stats.match(/([\d.]+) MiB/)[1])
    if (half) assert.ok(results[label] <= 64, label + ' map over 64 MiB')
    await page.screenshot({ path: output + '/' + label + '.png' })
    await context.close()
  }
  assert.ok(results['duel-phone'] < results['duel-desktop'] * 0.3)
  assert.ok(results.phone < results.desktop * 0.3)
  assert.equal(results.low, results.phone)
} finally {
  await browser?.close()
  await server.close()
}
