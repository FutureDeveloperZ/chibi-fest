import { relative } from 'node:path'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

function files(folder) {
  return readdirSync('dist/' + folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => ('/' + relative('dist', entry.parentPath) + '/' + entry.name).replaceAll('\\', '/'))
    .sort()
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 32)
function revisions(paths) {
  return Object.fromEntries(paths.map((path) => [encodeURI(path), hash(readFileSync('dist' + path))]))
}

const shell = revisions([
  '/index.html',
  ...files('assets'),
  ...files('plaza'),
  '/modes.webp',
  ...files('viewmodel'),
])
const assets = revisions([...files('environment'), ...files('characters')])
writeFileSync(
  'dist/sw.js',
  `const shellName = 'fest-shell-${hash(JSON.stringify(shell))}'
const assetName = 'fest-assets'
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
})())

// Do not skip waiting. Open matches keep their current worker and asset revisions.
self.onactivate = event => event.waitUntil((async () => {
  const cache = await caches.open(assetName)
  for (const request of await cache.keys()) {
    const url = new URL(request.url)
    if (url.searchParams.get('rev') !== assets[url.pathname]) await cache.delete(request)
  }
  for (const name of await caches.keys()) {
    if (name !== shellName && /^fest-(shell-)?[a-f0-9]+$/.test(name)) await caches.delete(name)
  }
  await self.clients.claim()
})())

self.onfetch = event => {
  const request = event.request
  const url = new URL(request.url)
  if (url.origin !== location.origin || request.method !== 'GET' || url.pathname.startsWith('/api/')) return
  const path = request.mode === 'navigate' || url.pathname === '/' ? '/index.html' : url.pathname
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
