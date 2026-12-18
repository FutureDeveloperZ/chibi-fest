import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { defineConfig } from 'vite'

// Derive both the URL table and the emitted files from the same source dimensions.
export default defineConfig(async () => {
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
    define: { __MOBILE_TEXTURES__: JSON.stringify(variants) },
    plugins: [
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
