// Exercise the production worker against two deployments on one isolated origin.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import sharp from 'sharp'
import { preview } from 'vite'
import { chromium } from 'playwright-core'

const root = mkdtempSync(resolve('.cache-test-'))
const dist = join(root, 'dist')
const requests = []
const changed = '/environment/coin-blanc.png'
const coin = [
  'kino-surfaces.webp',
  'patina.webp',
  'coin-blanc.png',
  'coin-noir.png',
  'coin-sisters.webp',
  'coin-777.png',
  'coin-impresario.webp',
  'coin-mustang.webp',
]
  .map((f) => '/environment/' + f)
  .sort()
let server, browser
try {
  // Validate the actual production files, including odd source dimensions.
  const dir = 'dist/environment'
  const files = readdirSync(dir)
  for (const file of files) {
    if (!/\.(png|webp|jpe?g)$/i.test(file) || file.endsWith('-m.webp')) continue
    const { width, height } = await sharp(join(dir, file)).metadata()
    const mobile = file.replace(/\.[^.]+$/, '-m.webp')
    if (Math.max(width, height) <= 1024) {
      assert.ok(!files.includes(mobile), file)
      continue
    }
    const reduced = await sharp(join(dir, mobile)).metadata()
    assert.equal(reduced.format, 'webp')
    assert.equal(reduced.width, Math.round(width / 2), file)
    assert.equal(reduced.height, Math.round(height / 2), file)
  }
  // Hard links keep the fixture small. Unlink before replacing a deployed file.
  for (const entry of readdirSync('dist', {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile() || entry.name === 'sw.js') continue
    const file = join(entry.parentPath, entry.name)
    const target = join(root, file)
    mkdirSync(dirname(target), { recursive: true })
    linkSync(file, target)
  }
  const build = () => execFileSync(process.execPath, [resolve('tools/cache.mjs')], { cwd: root })
  build()
  server = await preview({
    root,
    preview: { host: '127.0.0.1', port: 0 },
    plugins: [
      {
        name: 'record-network',
        configurePreviewServer(s) {
          s.middlewares.use((req, res, next) => {
            requests.push(req.url.split('?')[0])
            next()
          })
        },
      },
    ],
  })
  const url = server.resolvedUrls.local[0]
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(60000)
  const devtools = await context.newCDPSession(page)
  await devtools.send('Network.enable')
  await devtools.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 60,
    downloadThroughput: 9000000 / 8,
    uploadThroughput: 1500000 / 8,
    connectionType: 'cellular4g',
  })
  await page.goto(url)
  const menu = page.getByRole('combobox', { name: 'Map' })
  await menu.waitFor()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  const environment = () => requests.filter((p) => p.startsWith('/environment/')).sort()
  assert.deepEqual(environment(), [])
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const stores = await devtools.send('CacheStorage.requestCacheNames', {
    securityOrigin: new URL(url).origin,
  })
  const names = stores.caches.map((c) => c.cacheName).sort()
  assert.equal(names.length, 2)
  assert.match(names[0], /^fest-assets-/)
  assert.match(names[1], /^fest-shell-/)
  const entries = await devtools.send('CacheStorage.requestEntries', {
    cacheId: stores.caches.find((c) => c.cacheName === names[1]).cacheId,
  })
  assert.ok(
    entries.cacheDataEntries.every(
      (e) => !/^\/(characters|environment)\//.test(new URL(e.requestURL).pathname),
    ),
  )
  console.log('Fast 4G menu: zero environment downloads')
  await menu.selectOption('2')
  await page.locator('button.primary.big').click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.magazine b').waitFor({ timeout: 90000 })
  const cached = () =>
    page.evaluate(async () =>
      (
        await (
          await caches.open((await caches.keys()).find((name) => name.startsWith('fest-assets-')))
        ).keys()
      )
        .map((r) => new URL(r.url).pathname)
        .sort(),
    )
  assert.deepEqual(environment(), coin)
  // The initial menu can fetch the selected avatar before the first worker
  // takes control. Revisit it under that worker before comparing deployments.
  await page.reload()
  await menu.waitFor()
  await page.waitForFunction(async () =>
    (
      await (
        await caches.open((await caches.keys()).find((name) => name.startsWith('fest-assets-')))
      ).keys()
    ).some((r) => new URL(r.url).pathname === '/characters/c010_00/c010_00.sdp'),
  )
  const before = await cached()
  assert.deepEqual(
    before.filter((p) => p.startsWith('/environment/')),
    coin,
  )
  assert.ok(before.some((p) => p.endsWith('.sdp')))
  console.log('Coin Rush: eight textures, no unrelated environment files')
  rmSync(dist + changed)
  copyFileSync(dist + '/environment/coin-noir.png', dist + changed)
  const version = 'cache-test-next'
  rmSync(dist + '/version.json')
  writeFileSync(dist + '/version.json', JSON.stringify({ version }))
  build()
  requests.length = 0
  await page.evaluate(async () => {
    const changed = new Promise((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })
    })
    await (await navigator.serviceWorker.ready).update()
    document.dispatchEvent(new Event('visibilitychange'))
    await changed
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
  const reload = page.getByRole('button', { name: 'Reload', exact: true })
  await reload.waitFor()
  assert.deepEqual((await page.evaluate(() => caches.keys())).sort(), [
    'fest-assets-' + version,
    'fest-shell-' + version,
  ])
  assert.deepEqual(
    await cached(),
    before.filter((p) => p !== changed),
  )
  const digest = await page.evaluate(
    async ({ paths, changed, version }) => {
      let result
      for (const path of paths) {
        const data = await (await fetch(path + '?v=' + version)).arrayBuffer()
        if (path === changed) result = await crypto.subtle.digest('SHA-256', data)
      }
      return Array.from(new Uint8Array(result))
    },
    { paths: before, changed, version },
  )
  assert.deepEqual(
    Buffer.from(digest),
    createHash('sha256')
      .update(readFileSync(dist + changed))
      .digest(),
  )
  assert.deepEqual(
    requests.filter((p) => /^\/(environment|characters|assets|plaza|viewmodel)\//.test(p)),
    [changed],
  )
  assert.deepEqual(await cached(), before)
  await Promise.all([page.waitForNavigation(), reload.click()])
  await menu.waitFor()
  assert.equal(await menu.inputValue(), '2')
  assert.ok(requests.includes('/'))
  console.log('Cache Storage: only the changed texture was evicted and fetched again')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(root, { recursive: true, force: true })
}
