import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const commit = '1'.repeat(40)

test('the production origin bypasses CDN caching for both worker URLs and supplies its runtime commit', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'chibi-release-'))
  const listener = createServer()
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const address = listener.address()
  assert.ok(address && typeof address === 'object')
  const { port } = address
  await new Promise<void>((resolve, reject) => {
    listener.close((error) => (error ? reject(error) : resolve()))
  })
  const origin = 'http://127.0.0.1:' + port
  await mkdir(join(dist, 'assets'))
  await Promise.all([
    writeFile(join(dist, 'index.html'), '<html>test</html>'),
    writeFile(join(dist, 'sw.js'), '/* release worker */'),
    writeFile(join(dist, 'version.json'), JSON.stringify({ version: 'test-build' })),
    writeFile(join(dist, 'assets', 'index-AbCd1234.js'), '/* hashed script */'),
  ])
  const server = spawn(process.execPath, ['--import', 'tsx', 'apps/server/index.ts'], {
    env: {
      PATH: process.env.PATH,
      HOST: '127.0.0.1',
      PORT: String(port),
      STATIC_DIR: dist,
      SOURCE_COMMIT: commit,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const exited = once(server, 'close')
  try {
    const ready = AbortSignal.timeout(10_000)
    await Promise.race([
      once(server.stdout, 'data', { signal: ready }),
      exited.then(([status]) => {
        throw new Error('Origin exited with ' + status)
      }),
    ])
    for (const path of ['/', '/index.html', '/sw', '/sw.js', '/version.json']) {
      const response = await fetch(origin + path, { method: 'HEAD' })
      assert.equal(response.status, 200, path)
      assert.equal(response.headers.get('cache-control'), 'no-cache, must-revalidate', path)
      assert.equal(response.headers.get('cloudflare-cdn-cache-control'), 'no-store', path)
    }
    const worker = await fetch(origin + '/sw')
    assert.match(worker.headers.get('content-type') ?? '', /javascript/)
    assert.equal(await worker.text(), '/* release worker */')
    const info = await fetch(origin + '/version.json')
    assert.deepEqual(await info.json(), { version: 'test-build', commit })
    const bundle = await fetch(origin + '/assets/index-AbCd1234.js', { method: 'HEAD' })
    assert.equal(bundle.headers.get('cache-control'), 'public, max-age=31536000, immutable')
    assert.equal(bundle.headers.has('cloudflare-cdn-cache-control'), false)
  } finally {
    server.kill()
    await exited
    await rm(dist, { recursive: true, force: true })
  }
})
