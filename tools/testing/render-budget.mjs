import { chromium } from 'playwright-core'
import { createServer } from 'vite'

export async function checkRenderBudget() {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    logLevel: 'error',
  })
  let browser
  try {
    await server.listen()
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
      args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
    })
    const page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    await page.route('**/__budget', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><script type="module" src="/@vite/env"></script><canvas></canvas>',
      }),
    )
    let browserError = false
    page.on('console', (message) => {
      if (message.type() !== 'error') return
      console.error(message.text())
      if (!message.text().startsWith('Render budget exceeded')) browserError = true
    })
    page.on('pageerror', (error) => {
      browserError = true
      console.error(error)
    })
    await page.goto(server.resolvedUrls.local[0] + '__budget')
    await page.waitForFunction(() => typeof globalThis.__MOBILE_TEXTURES__ === 'object')
    const results = await page.evaluate(async () => {
      const { sweepRenderBudget } = await import('/tools/testing/render-budget.ts')
      return sweepRenderBudget()
    })
    for (const result of results) console.log(JSON.stringify(result))
    if (browserError || results.some((result) => result.failed)) process.exitCode = 1
  } finally {
    await browser?.close()
    await server.close()
  }
}
