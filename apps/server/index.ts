import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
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
const host = process.env.HOST ?? (hasStatic ? '0.0.0.0' : '127.0.0.1')
const port = setting('PORT', hasStatic ? 3101 : 8787, 65535)
const players = Math.max(2, setting('ROOM_PLAYERS', 6, 100))
const maxRooms = setting('MAX_ROOMS', 64, 1000)

if (hasStatic) {
  const server = createServer((req, res) => {
    const raw = (req.url ?? '/').split('?')[0]
    if (raw === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('ok')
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
    const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '')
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
    const noCache = file.endsWith('index.html') || file.endsWith('sw.js')
    res.writeHead(200, {
      'Content-Type': mime[ext] ?? 'application/octet-stream',
      'Cache-Control': noCache
        ? 'no-cache'
        : rel.startsWith('assets/')
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=86400',
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    createReadStream(file).pipe(res)
  })
  const service = serve({ server, players, maxRooms })
  server.listen(port, host, () =>
    console.info(`Chibi Fest listening on http://${host}:${port} (static + ws)`),
  )
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => {
      void service.close().finally(() => server.close())
    })
} else {
  const service = serve({ host, port, players, maxRooms })
  service.wss.on('listening', () => console.info('Party service listening', service.wss.address()))
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void service.close())
}
