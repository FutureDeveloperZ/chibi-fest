// Exercise the production worker against two deployments on one isolated origin.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { preview, build as viteBuild } from 'vite'

const root = mkdtempSync(resolve('.cache-test-'))
const dist = join(root, 'dist')
const requests = []
const changed = '/environment/coin-blanc.png'
const warningCaptures = '.cache/rewrite/warnings'
mkdirSync(warningCaptures, { recursive: true })
const coin = [
  'kino-surfaces.webp',
  'patina.webp',
  'hall-radiance.webp',
  'coin-blanc.png',
  'coin-noir.png',
  'coin-sisters.webp',
  'coin-777.png',
  'coin-impresario.webp',
  'coin-mustang.webp',
]
  .map((f) => '/environment/' + f)
  .sort()
// Playwright's waitForFunction treats a pending Promise as a truthy result.
// Await each Cache Storage check before deciding whether to poll again.
async function waitForCache(description, check) {
  const deadline = performance.now() + 30_000
  while (!(await check())) {
    assert.ok(performance.now() < deadline, 'Timed out waiting for ' + description)
    await delay(100)
  }
}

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
  const nextDist = join(root, 'next')
  await viteBuild({ logLevel: 'error', build: { outDir: nextDist, copyPublicDir: false } })
  const version = JSON.parse(readFileSync(join(nextDist, 'version.json'), 'utf8')).version
  assert.notEqual(version, JSON.parse(readFileSync('dist/version.json', 'utf8')).version)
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
    configFile: resolve('vite.config.mjs'),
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
  const blocked = await browser.newPage({ viewport: { width: 390, height: 640 } })
  try {
    await blocked.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : getContext.call(this, type, ...args)
      }
    })
    await blocked.goto(url)
    const warning = blocked.getByRole('dialog', { name: 'WebGL 2 unavailable' })
    await warning.getByText(/graphics acceleration/).waitFor()
    await blocked.screenshot({ path: join(warningCaptures, 'graphics-unavailable.png') })
    const retry = warning.getByRole('button', { name: 'Reload site' })
    await Promise.all([blocked.waitForNavigation(), retry.click()])
    await warning.waitFor()
  } finally {
    await blocked.context().close()
    requests.length = 0
  }
  const context = await browser.newContext()
  await context.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      if (type === 'webgl2' && options?.failIfMajorPerformanceCaveat) return null
      return getContext.call(this, type, options)
    }
  })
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
  const advisory = page.getByRole('complementary', { name: 'Limited graphics acceleration' })
  await advisory.getByRole('button', { name: 'Continue' }).click()
  await advisory.waitFor({ state: 'detached' })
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
  // FieldActors.warm staggers the two first-wave packs. Reloading before the
  // second cache write makes a normal preload look like a migration change.
  await waitForCache(
    'both first-wave characters',
    async () =>
      (await cached()).filter((path) => /^\/characters\/c30\d_00\/.*\.sdp$/.test(path)).length >= 2,
  )
  // The initial menu can fetch the selected avatar before the first worker
  // takes control. Revisit it under that worker before comparing deployments.
  await page.reload()
  await menu.waitFor()
  await waitForCache('selected avatar', async () =>
    (await cached()).includes('/characters/c010_00/c010_00.sdp'),
  )
  const before = await cached()
  assert.deepEqual(
    before.filter((p) => p.startsWith('/environment/')),
    coin,
  )
  assert.ok(before.some((p) => p.endsWith('.sdp')))
  console.log('Coin Rush: nine textures, no unrelated environment files')
  rmSync(dist + changed)
  copyFileSync(dist + '/environment/coin-noir.png', dist + changed)
  const savedInstallation = await context.storageState()
  await page.locator('button.primary.big').click()
  await page.locator('.magazine b').waitFor({ timeout: 90_000 })
  for (const file of [
    'index.html',
    'version.json',
    ...readdirSync(join(nextDist, 'assets')).map((name) => 'assets/' + name),
  ]) {
    rmSync(join(dist, file), { force: true })
    copyFileSync(join(nextDist, file), join(dist, file))
  }
  build()
  requests.length = 0
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => true))
  try {
    await waitForCache('new worker activation', () =>
      page.evaluate(async (version) => {
        const keys = await caches.keys()
        return (
          navigator.serviceWorker.controller?.state === 'activated' &&
          keys.includes('fest-shell-' + version)
        )
      }, version),
    )
  } catch (error) {
    const workerState = await page.evaluate(async () => ({
      worker: navigator.serviceWorker.controller?.scriptURL,
      caches: await caches.keys(),
      registrations: (await navigator.serviceWorker.getRegistrations()).map((reg) => ({
        active: reg.active?.state,
        installing: reg.installing?.state,
        waiting: reg.waiting?.state,
      })),
    }))
    console.error(
      'Worker activation',
      workerState,
      requests.filter((path) => path === '/sw' || path === '/sw.js'),
    )
    throw error
  }
  const update = page.getByRole('dialog', { name: 'Update available' })
  await page.locator('.magazine b').waitFor()
  assert.equal(await update.count(), 0)
  await page.getByRole('button', { name: 'Pause', exact: true }).evaluate((button) => button.click())
  await page.getByRole('button', { name: 'Lobby', exact: true }).click()
  await update.getByText('Refresh the site to update.').waitFor({ timeout: 10_000 })
  const reload = update.getByRole('button', { name: 'Refresh site', exact: true })
  assert.equal(await reload.evaluate((button) => document.activeElement === button), true)
  await page.screenshot({ path: join(warningCaptures, 'update-available.png') })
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
  assert.deepEqual(environment(), [changed])
  assert.deepEqual(await cached(), before)
  await Promise.all([page.waitForNavigation(), reload.click()])
  await menu.waitFor()
  assert.equal(await menu.inputValue(), '2')
  assert.ok(requests.includes('/'))
  await update.waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('dialog', { name: 'Game updated' }).count(), 0)

  const reopened = await browser.newContext({
    storageState: savedInstallation,
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    const visit = await reopened.newPage()
    await visit.goto(url)
    const applied = visit.getByRole('dialog', { name: 'Game updated' })
    await applied.waitFor({ timeout: 10_000 })
    await visit.screenshot({ path: join(warningCaptures, 'game-updated.png') })
    await applied.getByRole('button', { name: 'Continue' }).click()
    assert.equal(await visit.evaluate(() => localStorage.getItem('festival:seen-build')), version)
    await visit.reload()
    await visit.getByRole('combobox', { name: 'Map' }).waitFor()
    assert.equal(await applied.count(), 0)
  } finally {
    await reopened.close()
  }
  console.log(
    'Open match survived the deployment, Refresh site preserved the preference, and mobile reopen showed Game updated once',
  )
  console.log('Cache Storage: only the changed map texture was evicted and fetched again')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(root, { recursive: true, force: true })
}
