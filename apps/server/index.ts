import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { isCommit, sourceCommit } from '../../packages/assets/build-commit.ts'
import { createApiHandler, readAuthConfig } from './auth'
import { createMongoStore } from './db'
import { serve } from './service'

function setting(key: string, fallback: number, max: number) {
  const n = Number(process.env[key] ?? fallback)
  if (!Number.isInteger(n) || n < 1 || n > max) throw Error('Invalid ' + key)
  return n
}

const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
}

const staticDir = resolve(process.env.STATIC_DIR ?? 'dist')
const hasStatic = existsSync(join(staticDir, 'index.html'))
const metadataPath = join(staticDir, 'version.json')
const buildMetadata = existsSync(metadataPath) ? JSON.parse(readFileSync(metadataPath, 'utf8')) : null
if (buildMetadata && !isCommit(buildMetadata.commit)) buildMetadata.commit = sourceCommit(process.env)
const host = process.env.HOST ?? (hasStatic ? '0.0.0.0' : '127.0.0.1')
const port = setting('PORT', hasStatic ? 3101 : 8787, 65535)
const players = Math.max(2, setting('ROOM_PLAYERS', 6, 100))
const maxRooms = setting('MAX_ROOMS', 64, 1000)

const mongoUri = process.env.MONGODB_URI?.trim()
const store = mongoUri ? createMongoStore(mongoUri, process.env.MONGODB_DB?.trim() || undefined) : null
const authConfig = readAuthConfig()
const handleApi = createApiHandler({ store, config: authConfig })

const server = createServer((req, res) => {
  void handleApi(req, res)
    .then((handled) => {
      if (handled) return
      const raw = (req.url ?? '/').split('?')[0]
      if (raw === '/health') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('ok')
        return
      }
      if (!hasStatic) {
        res.writeHead(404)
        res.end('Not Found')
        return
      }
      let decoded = '/'
      try {
        decoded = decodeURIComponent(raw)
      } catch {
        res.writeHead(400)
        res.end('Bad Request')
        return
      }
      // Cloudflare's extension-based caching treats the extensionless worker as dynamic.
      // Keep the legacy URL available to installed workers during the migration.
      const rel = decoded === '/' ? 'index.html' : decoded === '/sw' ? 'sw.js' : decoded.replace(/^\/+/, '')
      let file = resolve(staticDir, rel)
      if (!file.startsWith(staticDir)) {
        res.writeHead(403)
        res.end('Forbidden')
        return
      }
      if (!existsSync(file) || statSync(file).isDirectory()) {
        if (extname(rel)) {
          res.writeHead(404)
          res.end('Not Found')
          return
        }
        file = join(staticDir, 'index.html')
      }
      const ext = extname(file).toLowerCase()
      const immutable = /^assets\/.+-[\w-]{8}\.[^/]+$/.test(rel)
      res.writeHead(200, {
        'Content-Type': mime[ext] ?? 'application/octet-stream',
        'Cache-Control': immutable
          ? 'public, max-age=31536000, immutable'
          : 'no-cache, must-revalidate',
        ...(!immutable && (ext === '.html' || rel === 'version.json' || rel === 'sw.js')
          ? { 'CDN-Cache-Control': 'no-store', 'Cloudflare-CDN-Cache-Control': 'no-store' }
          : {}),
      })
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      if (rel === 'version.json' && buildMetadata) {
        res.end(JSON.stringify(buildMetadata))
        return
      }
      createReadStream(file).pipe(res)
    })
    .catch((err) => {
      console.error('HTTP handler error:', err)
      if (!res.headersSent) {
        res.writeHead(500)
        res.end('Internal Server Error')
      }
    })
})
const localEmoteIndex = 'assets/dances/index.json'
const localEmotes = existsSync(localEmoteIndex)
  ? JSON.parse(readFileSync(localEmoteIndex, 'utf8')) : []
const service = serve({ server, players, maxRooms, localEmotes })
server.listen(port, host, () =>
  console.info(
    `Chibi Fest listening on http://${host}:${port} (${hasStatic ? 'static + ' : ''}api + ws${store ? ' + mongodb' : ''})`,
  ),
)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    void Promise.allSettled([service.close(), store?.close()]).finally(() => server.close())
  })
