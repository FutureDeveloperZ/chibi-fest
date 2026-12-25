import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const dir = 'artifacts/rifle-grid'
mkdirSync(dir, { recursive: true })
const roster = JSON.parse(readFileSync('packages/characters/roster.json', 'utf8')).sort((a, b) =>
  a.id.localeCompare(b.id, 'en', { numeric: true }),
)
const count = 27
const pages = Math.ceil(roster.length / count)
const video = process.argv.includes('--video')
const server = await createServer({
  configFile: false,
  cacheDir: '.cache/rifle-grid/vite',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'rifle-grid',
      configureServer(s) {
        s.middlewares.use('/__rifles', (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<link rel="icon" href="data:,"><body>')
        })
      },
    },
  ],
})
let browser
const results = []
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  for (let i = 0; i < pages; i++) {
    const page = await browser.newPage()
    page.on('pageerror', (err) => console.error(err))
    await page.goto(server.resolvedUrls.local[0] + '__rifles')
    const stats = await page.evaluate(
      async (outfits) => {
        const { pageGrid } = await import('/tools/testing/rifle-grid.js')
        window.grid = await pageGrid(outfits)
        return window.grid.results
      },
      roster.slice(i * count, (i + 1) * count),
    )
    results.push(...stats)
    const file = dir + '/page-' + String(i + 1).padStart(2, '0')
    const enc = video
      ? spawn(
          'ffmpeg',
          [
            '-loglevel',
            'error',
            '-y',
            '-framerate',
            '20',
            '-f',
            'image2pipe',
            '-c:v',
            'mjpeg',
            '-i',
            'pipe:0',
            '-vf',
            'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
            '-c:v',
            'libx264',
            '-threads',
            '5',
            '-preset',
            'veryfast',
            '-crf',
            '16',
            '-colorspace',
            'bt709',
            '-color_primaries',
            'bt709',
            '-color_trc',
            'bt709',
            '-movflags',
            '+faststart',
            file + '.mp4',
          ],
          { stdio: ['pipe', 'inherit', 'inherit'] },
        )
      : null
    try {
      for (let frame = video ? 0 : 54; frame < 150; frame += video ? 3 : 150) {
        const data = Buffer.from(await page.evaluate((n) => window.grid.frame(n), frame), 'base64')
        if (frame === 54) writeFileSync(file + '.jpg', data)
        if (enc && !enc.stdin.write(data)) await once(enc.stdin, 'drain')
      }
      if (enc) {
        enc.stdin.end()
        const [status] = await once(enc, 'exit')
        if (status) throw Error('ffmpeg exited with ' + status)
      }
    } finally {
      enc?.stdin.end()
      await page.evaluate(() => window.grid.dispose())
      await page.close()
    }
    console.log(
      file,
      results.length,
      stats.filter((t) => t.errors.length),
    )
    writeFileSync(dir + '/results.json', JSON.stringify(results, null, 2))
  }
  const sheets = Array.from(
    { length: pages },
    (_, index) => 'page-' + String(index + 1).padStart(2, '0') + (video ? '.mp4' : '.jpg'),
  )
  const template = readFileSync('tools/testing/rifle-review.html', 'utf8')
  const data = JSON.stringify({ outfits: results, sheets, motion: video }).replaceAll('<', '\\u003c')
  writeFileSync(
    dir + '/index.html',
    template.replace('/*GRID_DATA*/{}', () => data),
  )
  if (results.length !== roster.length || results.some((t) => t.errors.length)) process.exitCode = 1
} finally {
  await browser?.close()
  await server.close()
}
