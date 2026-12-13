import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { setTimeout as sleep } from 'node:timers/promises'
import { serve } from '../../apps/server/service'
const app = await preview({ preview: { host: '127.0.0.1', port: 5196 } })
const service = serve({ port: 8787 })
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
})
const errors: string[] = []
async function until(condition: () => boolean, description: string) {
  const deadline = Date.now() + 15000
  while (!condition()) {
    if (Date.now() > deadline) throw Error(description)
    await sleep(10)
  }
  console.log('PASS', description)
}
try {
  for (const mode of ['zombies'] as const) {
    console.log(mode)
    const clients = await Promise.all(
      [0, 1].map(async (i) => {
        const p = await browser.newPage({ viewport: { width: 848, height: 480 } })
        p.setDefaultTimeout(50000)
        p.on('pageerror', (e) => {
          console.error(e)
          errors.push(e.message)
        })
        await p.addInitScript(
          ({ mode, i }) => {
            localStorage.setItem(
              'festival',
              JSON.stringify({
                version: 2,
                history: [],
                mode,
                name: 'Guest ' + i,
                quality: 1,
                shadows: false,
                resolution: 0.62,
                adaptive: false,
              }),
            )
          },
          { mode, i },
        )
        await p.goto('http://127.0.0.1:5196')
        await p.getByTitle('Social', { exact: true }).click()
        return p
      }),
    )
    const [a, b] = clients
    await a.getByText('Private room').click()
    await a.getByText('Copy invite').waitFor()
    const code = (await a.locator('main h2').first().innerText()).split(' ').pop()!
    await b.getByPlaceholder('Room code').fill(code)
    await b.getByText('Join', { exact: true }).click()
    await Promise.all(clients.map((p) => p.getByText('Ready up').click()))
    const room = service.rooms.get(code)!
    await until(() => !!room.match, 'match started')
    const s = room.match!
    // Stage positions and funds on the test server, then use normal networked controls.
    const [hero, partner] = s.players
    s.time = 180
    Object.assign(hero, { x: -5.6, z: 3.75, points: 2000 })
    Object.assign(partner, { x: -15, z: 1.4 })
    await Promise.all(clients.map((p) => p.locator('.health').waitFor()))
    await a.bringToFront()
    await a.mouse.click(420, 240)
    await a.waitForFunction(() => !!document.pointerLockElement)
    async function interact(check: () => boolean, name: string) {
      await a.keyboard.down('e')
      await until(check, name)
      await a.keyboard.up('e')
      await until(() => !hero.swapLock && !room.seats[0].input.interact, 'key released')
    }
    await interact(() => s.stations[2].open, 'flight line opened')
    await a.keyboard.down('w')
    await until(() => hero.x > -3, 'outside reachable')
    await a.keyboard.up('w')
    await sleep(600)
    Object.assign(hero, { x: -16, z: -1.3 })
    await interact(() => !!s.lift?.unlocked, 'unlock lift')
    assert.equal(hero.points, 0)
    await interact(() => !!s.lift?.trip, 'ride shared lift')
    await until(() => hero.deck > 7.39 && partner.deck > 7.39 && !s.lift?.trip, 'both riders on roof')
    await Promise.all(clients.map((p) => p.getByText(/Lift recharging/).waitFor({ timeout: 15000 })))
    Object.assign(hero, { x: -21, z: 7 })
    await interact(() => hero.deck === 0, 'emergency exit')
    assert.equal(partner.deck, 7.4)
    await a.keyboard.press('Escape')
    await a.getByText('Resume', { exact: true }).waitFor()
    assert.equal(await a.evaluate(() => !!document.pointerLockElement), false)
    await a.getByText('Cancel match').click()
    await Promise.all(clients.map((p) => p.getByText('Leave', { exact: true }).click()))
    await until(() => service.rooms.size === 0, 'room released')
    await Promise.all(clients.map((p) => p.close()))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await service.close()
  await app.close()
}
