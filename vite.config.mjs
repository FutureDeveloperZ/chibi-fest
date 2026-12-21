import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { cpSync, existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { defineConfig } from 'vite'
import { sourceCommit } from './packages/assets/build-commit.ts'

// Derive both the URL table and the emitted files from the same source dimensions.
export default defineConfig(async ({ command }) => {
  const buildId = command === 'build' ? randomUUID() : ''
  let commit = sourceCommit(process.env)
  if (!commit) {
    try {
      commit = execFileSync('git', ['rev-parse', 'HEAD'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim()
    } catch {
      /* A hosting runtime can supply its commit when serving the build. */
    }
  }
  const danceFolder = 'assets/dances'
  const localDances = await readFile(join(danceFolder, 'index.json'), 'utf8')
    .then(JSON.parse)
    .catch((error) => {
      if (error.code !== 'ENOENT') throw error
      return []
    })
  const danceUrls = new Map(
    localDances.flatMap((emote) => [
      [emote.src, join(danceFolder, emote.id + '.json')],
      ...(emote.audio ? [[emote.audio, join(danceFolder, emote.id + '.ogg')]] : []),
    ]),
  )
  const folder = 'public/environment'
  let danceOutDir = 'dist'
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
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/assets/dances/**'] },
    },
    define: {
      __BUILD_COMMIT__: JSON.stringify(commit ?? 'unknown'),
      __BUILD_ID__: JSON.stringify(buildId),
      __MOBILE_TEXTURES__: JSON.stringify(variants),
      __LOCAL_DANCES__: JSON.stringify(localDances),
    },
    plugins: [
      {
        name: 'build-version',
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: JSON.stringify({ version: buildId, commit }),
          })
        },
        transformIndexHtml: {
          order: 'post',
          handler(html) {
            return buildId
              ? html.replace('/manifest.webmanifest', '/manifest.webmanifest?v=' + buildId)
              : html
          },
        },
      },
      {
        name: 'preview-worker',
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url?.split('?')[0] === '/sw') req.url = req.url.replace('/sw', '/sw.js')
            next()
          })
        },
      },
      {
        name: 'local-dances',
        apply: 'build',
        configResolved(config) {
          danceOutDir = config.build.outDir
        },
        closeBundle() {
          if (existsSync(join(danceFolder, 'index.json')))
            cpSync(danceFolder, join(danceOutDir, 'local-dances'), { recursive: true })
        },
      },
      {
        name: 'dance-server',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const file = danceUrls.get(req.url.split('?')[0])
            if (!file) return next()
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
