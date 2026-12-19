import { randomUUID } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { defineConfig } from 'vite'

// Derive both the URL table and the emitted files from the same source dimensions.
export default defineConfig(async ({ command, isPreview }) => {
  const buildId = command === 'build' ? randomUUID() : ''
  const danceFolder = '.cache/local-dances'
  const localDances = command === 'serve' && !isPreview
    ? await readFile(join(danceFolder, 'index.json'), 'utf8').then(JSON.parse).catch(error => {
      if (error.code !== 'ENOENT') throw error
      return []
    })
    : []
  const danceUrls = new Map(localDances.flatMap(emote => [
    [emote.src, join(danceFolder, emote.id + '.json')],
    ...(emote.audio ? [[emote.audio, join(danceFolder, emote.id + '.ogg')]] : []),
  ]))
  const folder = 'public/environment'
  const variants = {}
  const generators = new Map()
  for (const name of (await readdir(folder)).sort()) {
    if (!/\.(webp|png|jpe?g)$/i.test(name) || name.endsWith('-m.webp')) continue
    const input = join(folder, name)
    const { width, height } = await sharp(input).metadata()
    if (Math.max(width, height) <= 1024) continue
    const mobile = name.replace(/\.[^.]+$/, '-m.webp')
    variants[name] = mobile
    generators.set('/environment/' + mobile, () =>
      sharp(input)
        .resize(Math.round(width / 2), Math.round(height / 2), { fit: 'fill' })
        .webp({ quality: 94, smartSubsample: true })
        .toBuffer(),
    )
  }
  return {
    server: {
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.cache/local-dances/**'] },
    },
    define: { __BUILD_ID__: JSON.stringify(buildId), __MOBILE_TEXTURES__: JSON.stringify(variants), __LOCAL_DANCES__: JSON.stringify(localDances) },
    plugins: [
      {
        name: 'build-version',
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: buildId }) })
        },
        transformIndexHtml: {
          order: 'post',
          handler(html) {
            return buildId ? html.replace('/manifest.webmanifest', '/manifest.webmanifest?v=' + buildId) : html
          },
        },
      },
      {
        name: 'local-dances',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const file = danceUrls.get(req.url.split('?')[0])
            if (!file) return next()
            if (process.env.CHIBI_SHARE_LOCAL_EMOTES !== '1' && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) {
              res.statusCode = 404
              return res.end()
            }
            try {
              const data = await readFile(file)
              res.setHeader('Content-Type', file.endsWith('.ogg') ? 'audio/ogg' : 'application/json')
              res.setHeader('Cache-Control', 'no-store')
              res.end(data)
            } catch (error) {
              next(error)
            }
          })
        },
      },
      {
        name: 'environment-textures',
        async generateBundle() {
          for (const [url, generate] of generators) {
            this.emitFile({ type: 'asset', fileName: url.slice(1), source: await generate() })
          }
        },
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const generate = generators.get(req.url.split('?')[0])
            if (!generate) return next()
            try {
              const data = await generate()
              res.setHeader('Content-Type', 'image/webp')
              res.end(data)
            } catch (error) {
              next(error)
            }
          })
        },
      },
    ],
  }
})
