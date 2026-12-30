import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'

function files(folder) {
  if (!existsSync('dist/' + folder)) return []
  return readdirSync('dist/' + folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => ('/' + relative('dist', entry.parentPath) + '/' + entry.name).replaceAll('\\', '/'))
    .sort()
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 32)
function revisions(paths) {
  return Object.fromEntries(paths.map((path) => [encodeURI(path), hash(readFileSync('dist' + path))]))
}

const { version } = JSON.parse(readFileSync('dist/version.json', 'utf8'))
const bundles = files('assets')
const diagnostics = bundles.filter((path) => /^\/assets\/(perf|benchmark)-[^/]+\.js$/.test(path))
const shell = revisions([
  '/index.html',
  ...bundles.filter((path) => !diagnostics.includes(path)),
  ...files('plaza'),
  '/modes.webp',
  // Original models and Signal's SMG are kept in the repo but never load in the game.
  ...files('viewmodel/custom').filter((path) => !path.endsWith('/smg_signal.glb')),
])
const assets = revisions([
  ...diagnostics,
  ...files('environment'),
  ...files('characters'),
  ...files('dances'),
  ...files('raptures'),
  ...files('survival'),
  ...files('minigames'),
])
writeFileSync(
  'dist/sw.js',
  `const version = ${JSON.stringify(version)}
const shellName = 'fest-shell-' + version
const assetName = 'fest-assets-' + version
const shell = ${JSON.stringify(shell)}
const assets = ${JSON.stringify(assets)}

// Revision keys live only in Cache Storage. The server still receives the original URL.
const key = (path, revision) => path + '?rev=' + revision

self.oninstall = event => event.waitUntil((async () => {
  const cache = await caches.open(shellName)
  await Promise.all(Object.entries(shell).map(async ([path, revision]) => {
    const id = key(path, revision)
    // Reuse unchanged shell files across releases, including asset-only updates.
    if (await cache.match(id, {ignoreVary:true})) return
    const previous = await caches.match(id, {ignoreVary:true})
    const response = previous || await fetch(path, {cache:path.startsWith('/assets/') ? 'default' : 'no-cache'})
    if (!response.ok) throw Error('Shell download failed: ' + path)
    await cache.put(id, response)
  }))
  await self.skipWaiting()
})())

// Carry forward previously warmed files whose content is unchanged.
self.onactivate = event => event.waitUntil((async () => {
  const cache = await caches.open(assetName)
  for (const name of await caches.keys()) {
    if (name === shellName || name === assetName || !/^fest-(assets|shell-.*|assets-.*|[a-f0-9]+)$/.test(name)) continue
    if (name.startsWith('fest-assets')) {
      const old = await caches.open(name)
      for (const request of await old.keys()) {
        const url = new URL(request.url)
        if (url.searchParams.get('rev') !== assets[url.pathname]) continue
        const response = await old.match(request, {ignoreVary:true})
        if (response) await cache.put(request, response).catch(() => {})
      }
    }
    await caches.delete(name)
  }
  await self.clients.claim()
})())

self.onfetch = event => {
  const request = event.request
  const url = new URL(request.url)
  if (url.origin !== location.origin || request.method !== 'GET' || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {cache:'no-store'})
        if (response.status < 500) return response
      } catch {}
      return (await (await caches.open(shellName)).match(key('/index.html', shell['/index.html']))) || Response.error()
    })())
    return
  }
  const path = url.pathname
  if (path === '/index.html' || (url.searchParams.has('v') && url.searchParams.get('v') !== version)) return
  const asset = assets[path]
  const revision = asset || shell[path]
  if (!revision) return
  event.respondWith((async () => {
    const cache = await caches.open(asset ? assetName : shellName)
    const id = key(path, revision)
    const hit = await cache.match(id, {ignoreVary:true})
    if (hit) return hit
    // A stable asset URL may still have yesterday's bytes in the browser HTTP cache.
    const response = await fetch(request, {cache:'reload'})
    if (response.ok && response.status !== 206) await cache.put(id, response.clone()).catch(() => {})
    return response
  })())
}
`,
)
