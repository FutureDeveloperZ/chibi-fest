/** Capture Rapture Survival and measure each view. Usage: node tools/survival/shots.mjs [scene...] */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const output = process.env.SURVIVAL_OUTPUT ?? '.cache/survival/shots'
mkdirSync(output, { recursive: true })
const phone = { width: 844, height: 390, phone: true, quality: 1 }
const desktop = { width: 1440, height: 810, quality: 3 }
const scenes = {
  start: { ...desktop, character: 'c010_00', go: (g) => g.run(3) },
  swarm: {
    ...desktop,
    character: 'c222_00',
    go(g) {
      g.equip({ primary: 5, slippers: 4, shock: 4, aura: 4 }, { magnet: 1 })
      g.at(330)
      g.hold()
      g.place({ x: -63, z: 37 })
      g.run(11, { immortal: true })
    },
  },
  storm: {
    ...desktop,
    character: 'c010_00',
    go(g) {
      g.equip({ primary: 5, slippers: 4, thunder: 5, missile: 5 }, { power: 2 })
      g.at(400)
      g.hold()
      g.place({ x: 71, z: -46 })
      g.run(12, { immortal: true })
    },
  },
  city: {
    ...desktop,
    character: 'c010_00',
    go: (g) => g.photo([-30, 365, 60], [-30, 0, 4]),
    still: true,
  },
  art: {
    width: 1600,
    height: 900,
    quality: 3,
    character: 'c222_00',
    go(g) {
      g.equip({ primary: 6 })
      g.at(420, 6)
      g.hold()
      g.place({ x: -105, z: 14 })
      g.run(9, { immortal: true })
      const { x, z, aimX, aimZ } = g.s.hero
      // Stand in front of the blade and look past it down the street.
      return g.photo(
        [x + aimX * 2.9 - aimZ * 0.7, 1.45, z + aimZ * 2.9 + aimX * 0.7],
        [x - aimX * 2 - aimZ * 1.35, 0.95, z - aimZ * 2 + aimX * 1.35],
        44,
        true,
      )
    },
    still: true,
  },
  skyline: {
    ...desktop,
    character: 'c010_00',
    go: (g) => g.photo([-40, 62, 95], [-40, 0, 0], 50),
    still: true,
  },
  boss: {
    ...desktop,
    character: 'c225_00',
    go(g) {
      g.equip({ primary: 6 })
      g.at(479)
      g.hold()
      g.place({ x: -105, z: 14 })
      g.run(9.4, { immortal: true })
    },
  },
  levelup: {
    ...desktop,
    character: 'c010_00',
    go(g) {
      g.equip({ primary: 2, slippers: 1 })
      g.run(240, { immortal: true, stopAtLevel: true })
    },
  },
  phone: {
    ...phone,
    character: 'c010_00',
    go(g) {
      g.equip({ primary: 5, slippers: 4, thunder: 4, missile: 4 }, { magnet: 1 })
      g.at(360)
      g.hold()
      g.place({ x: -71, z: -58 })
      g.run(12, { immortal: true })
    },
  },
  'phone-levelup': {
    ...phone,
    character: 'c222_00',
    go(g) {
      g.equip({ primary: 2, slippers: 1 })
      g.run(240, { immortal: true, stopAtLevel: true })
    },
  },
  'phone-pause': { ...phone, character: 'c222_00', go: (g) => g.run(3), press: 'Pause' },
  'phone-over': {
    ...phone,
    character: 'c222_00',
    go(g) {
      g.equip({ primary: 5, slippers: 4 }, { power: 2 })
      g.at(200)
      g.run(6, { immortal: true })
      g.s.hero.hp = 1
      g.run(20)
    },
    over: true,
  },
}
// Dense at 12 m steps. The view is about 30 m wide, so every street is covered.
const parts = 4
for (let part = 0; part < parts; part++)
  scenes['budget-' + part] = {
    ...phone,
    character: 'c010_00',
    go: `(g) => g.sweep(12, ${part}, ${parts})`,
    still: true,
  }
const chosen = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenes)
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
const report = {}
const browsers = []
try {
  await server.listen()
  async function capture(browser, name) {
    const scene = scenes[name]
    const context = await browser.newContext({
      viewport: { width: scene.width, height: scene.height },
      isMobile: !!scene.phone,
      hasTouch: !!scene.phone,
    })
    const page = await context.newPage()
    page.setDefaultTimeout(90000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.addInitScript(
      ({ character, quality }) =>
        localStorage.setItem(
          'festival',
          JSON.stringify({
            version: 2,
            mode: 'survival',
            character,
            quality,
            shadows: quality > 1,
            resolution: 1,
            adaptive: false,
            shake: false,
            history: [],
            volume: 0,
          }),
        ),
      scene,
    )
    await page.goto(server.resolvedUrls.local[0] + '?debug')
    await page.locator('button.primary.big').click()
    await page.waitForFunction(() => window.survival, null, { timeout: 90000 })
    await page.locator('.sv-hud').waitFor()
    // Hold the live loop while a scene is staged.
    report[name] = await page.evaluate(`(() => {
      const g = window.survival
      const stage = (${scene.go.toString().replace(/^go\(/, 'function go(')})
      const seen = stage(g)
      const { enemies, level, phase, gems, shots, hostile } = g.s
      return { ...(seen ?? g.draw()), enemies: enemies.length, shots: shots.length + hostile.length, gems: gems.length, level, phase }
    })()`)
    if (scene.over) await page.locator('.sv-over').waitFor()
    if (scene.press) await page.getByRole('button', { name: scene.press }).click()
    if (scene.still) await page.addStyleTag({ content: '.survival { display: none }' })
    await page.waitForTimeout(scene.over || scene.press ? 500 : 60)
    await page.screenshot({ path: `${output}/${name}.png` })
    if (errors.length) report[name].errors = errors
    await context.close()
  }
  // Pages in one browser share a single software GPU. Separate browsers draw in parallel.
  const queue = [...chosen]
  await Promise.all(
    Array.from({ length: Math.min(5, queue.length) }, async () => {
      const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
        args: ['--enable-unsafe-swiftshader'],
      })
      browsers.push(browser)
      while (queue.length) await capture(browser, queue.shift())
    }),
  )
} finally {
  await Promise.all(browsers.map((browser) => browser.close()))
  await server.close()
}
writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 2))
const sweeps = Object.keys(report).filter((name) => name.startsWith('budget'))
const views = Object.fromEntries(Object.entries(report).filter(([name]) => !sweeps.includes(name)))
if (Object.keys(views).length) console.table(views)
if (sweeps.length === parts) {
  const worst = (key) => sweeps.map((name) => report[name]).sort((a, b) => b[key] - a[key])[0]
  const { calls, callsAt, textures } = worst('calls')
  const { triangles, trianglesAt } = worst('triangles')
  const spots = sweeps.reduce((sum, name) => sum + report[name].spots, 0)
  console.log('Low 844x390 sweep', { spots, calls, callsAt, triangles, trianglesAt, textures })
  if (calls > 500 || triangles > 230000) process.exitCode = 1
}
if (Object.values(report).some((r) => r.errors)) {
  for (const [name, r] of Object.entries(report)) if (r.errors) console.error(name, r.errors)
  process.exitCode = 1
}
