import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { serve } from '../apps/server/service'
import { damage } from '../packages/simulation/combat'

const service = serve({ port: 8787 })
const origin = process.env.PARTY_CHECK_ORIGIN ?? 'http://127.0.0.1:5188'
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
partyCheck: try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const errors: string[] = []
  const pages = await Promise.all(
    [0, 1].map(async (i) => {
      const page = await browser!.newPage({ viewport: { width: 960, height: 540 } })
      page.on('pageerror', (error) => errors.push(`Client ${i}: ${error.message}`))
      await page.addInitScript(() => {
        localStorage.setItem(
          'festival',
          JSON.stringify({
            version: 2,
            history: [],
            quality: 1,
            resolution: 0.2,
            adaptive: false,
            shadows: false,
            motion: false,
          }),
        )
      })
      await page.goto(origin)
      await page.getByTitle('Social', { exact: true }).click()
      return page
    }),
  )
  const [leader, helper] = pages
  await leader.getByRole('button', { name: 'Private room', exact: true }).click()
  const code = (await leader.locator('.room-code').innerText()).trim()
  await helper.getByPlaceholder('Room code').fill(code)
  await helper.getByRole('button', { name: 'Join', exact: true }).click()
  if (process.argv.includes('--selector-only')) {
    await Promise.all(
      pages.map((p) =>
        p.getByRole('navigation').getByRole('button', { name: 'Play', exact: true }).click(),
      ),
    )
    const mapSelect = leader.getByRole('combobox', { name: 'Map' })
    assert.equal(await mapSelect.evaluate((select) => getComputedStyle(select).appearance), 'none')
    await mapSelect.selectOption({ label: 'Coin Rush' })
    await helper.locator('.queue').getByText('Coin Rush', { exact: true }).waitFor()
    assert.equal(await helper.getByRole('combobox', { name: 'Map' }).count(), 0)
    await mapSelect.selectOption({ label: 'Nino Theater' })
    await helper.locator('.queue').getByText('Nino Theater', { exact: true }).waitFor()
    mkdirSync('.cache/rewrite/party', { recursive: true })
    await leader.locator('.queue').screenshot({ path: '.cache/rewrite/party/selector.png' })
    await Promise.all(
      pages.map((p) => p.getByRole('button', { name: 'Leave party', exact: true }).click()),
    )
    assert.deepEqual(errors, [])
    console.log('Party map selector styling and map synchronization passed.')
    break partyCheck
  }
  await Promise.all(pages.map((p) => p.getByRole('button', { name: 'Ready up', exact: true }).click()))
  await Promise.all(pages.map((p) => p.locator('.magazine').waitFor({ timeout: 90_000 })))

  const party = service.rooms.get(code)
  const match = party?.match
  assert.ok(party && match && match.mode === 'zombies' && match.humans === 2)
  const [casualty, reviver] = match.players
  // Isolate the rescue from the spawning wave while exercising real server damage and client input.
  match.phase = 'break'
  match.time = 60
  for (const enemy of match.players.slice(match.humans)) enemy.hp = 0
  reviver.x = casualty.x
  reviver.z = casualty.z + 1.2
  casualty.protection = 0
  damage(match, casualty, casualty.hp + casualty.shield)
  assert.equal(casualty.downed, 30)

  await leader.locator('.z-bleedout').waitFor()
  await helper.getByRole('progressbar', { name: 'Revive progress' }).waitFor()
  await helper
    .getByRole('button', { name: 'Map', exact: true })
    .evaluate((button) => (button as HTMLButtonElement).click())
  const map = helper.getByRole('dialog', { name: 'Tactical map' })
  await map.waitFor()
  await map.locator('[aria-label="Downed teammate"]').waitFor({ state: 'attached' })
  mkdirSync('.cache/rewrite/party', { recursive: true })
  await helper.screenshot({ path: '.cache/rewrite/party/map.png' })
  await helper.keyboard.press('KeyM')
  await map.waitFor({ state: 'hidden' })
  await helper.locator('.interact-prompt').waitFor()
  console.log('Both clients received the casualty and the tactical map showed the downed teammate.')

  await helper.keyboard.down('KeyE')
  try {
    await helper
      .waitForFunction(
        () =>
          Number(
            document
              .querySelector('.interact-prompt [role="progressbar"]')
              ?.getAttribute('aria-valuenow'),
          ) > 0,
        undefined,
        { timeout: 8_000 },
      )
      .catch(async (error) => {
        const browserState = await helper.evaluate(() => ({
          focused: document.hasFocus(),
          paused: !!document.querySelector('button[title="Resume"]'),
          prompt: document.querySelector('.interact-prompt')?.textContent,
        }))
        throw new Error(
          `Revive did not start: ${JSON.stringify({
            browserState,
            input: party.seats[1].input,
            ticks: reviver.reviveTicks,
            downed: casualty.downed,
            inputAge: Math.round(performance.now() - party.seats[1].received),
          })}`,
          { cause: error },
        )
      })
    await Promise.all([
      helper.screenshot({ path: '.cache/rewrite/party/reviving.png' }),
      leader.screenshot({ path: '.cache/rewrite/party/downed.png' }),
    ])
    await leader.locator('.z-bleedout').waitFor({ state: 'hidden' })
    await helper.getByRole('progressbar', { name: 'Revive progress' }).waitFor({ state: 'hidden' })
  } finally {
    await helper.keyboard.up('KeyE')
  }
  assert.equal(casualty.hp, 100)
  assert.equal(casualty.downed, 0)
  assert.equal(casualty.deaths, 0)
  console.log(
    'Two clients saw the downed state, tactical marker and revive progress. The server restored 100 HP.',
  )

  await leader
    .getByRole('button', { name: 'Pause', exact: true })
    .evaluate((button) => (button as HTMLButtonElement).click())
  await leader.getByRole('button', { name: 'Cancel match', exact: true }).click()
  await Promise.all(pages.map((p) => p.getByRole('button', { name: 'Leave', exact: true }).click()))
  assert.equal(service.rooms.size, 0)
  assert.deepEqual(errors, [])
  console.log('Both clients left and the server released the room.')
} finally {
  await browser?.close()
  await service.close()
}
