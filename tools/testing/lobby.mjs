import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const dir = '.cache/rewrite/lobby'
mkdirSync(dir, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
  plugins: [
    {
      name: 'accelerate-idle-test',
      enforce: 'pre',
      transform(source, id) {
        if (!id.endsWith('/apps/client/features/play/play.tsx')) return
        const pattern = /acc\s*\+=\s*panel\?\.advance\(dt\)\s*\?\?\s*dt/
        assert.ok(pattern.test(source))
        return source.replace(pattern, 'acc += window.accelerateIdle ? 2 : dt')
      },
    },
  ],
})
let browser, page
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  page = await browser.newPage({ viewport: { width: 1120, height: 680 } })
  await page.context().tracing.start({ screenshots: true, snapshots: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(60000)
  await page.addInitScript(() =>
    localStorage.setItem(
      'festival',
      JSON.stringify({
        version: 2,
        map: 0,
        history: [],
        xp: 777,
        quality: 1,
        resolution: 0.55,
        shadows: false,
        music: 0,
        voice: 0,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  const select = page.getByRole('combobox', { name: 'Map' })
  assert.equal(await select.inputValue(), '1')
  assert.deepEqual(await select.locator('option').allTextContents(), ['Nino Theater', 'Coin Rush'])
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.setViewportSize({ width: 844, height: 390 })
  const checkMenuTheme = async (selector) => {
    const scheme = await page.locator(selector).evaluate((el) => getComputedStyle(el).colorScheme)
    assert.equal(scheme, 'dark', selector + ' must use dark native controls')
  }
  await checkMenuTheme('.queue')
  await page.locator('.choice').click()
  await checkMenuTheme('.discover')
  const modes = page.locator('.cards button')
  assert.equal(await modes.count(), 3)
  assert.equal(await modes.filter({ hasText: 'Experimental' }).count(), 1)
  assert.match(await modes.filter({ hasText: '1v1 Duel' }).innerText(), /2 slots.*experimental/is)

  assert.ok(
    await modes.evaluateAll((items) =>
      items.every(
        (item) =>
          item.getBoundingClientRect().bottom <= item.closest('main').getBoundingClientRect().bottom + 1,
      ),
    ),
    'All modes fit on a landscape phone',
  )
  await button('Lobby').click()
  await page.setViewportSize({ width: 1120, height: 680 })
  await button('Locker').click()
  for (const [width, height, columns] of [
    [1120, 680, 6],
    [844, 390, 5],
  ]) {
    await page.setViewportSize({ width, height })
    assert.equal(
      await page
        .locator('.character-grid')
        .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length),
      columns,
    )
  }
  await page.setViewportSize({ width: 1120, height: 680 })
  await button('Emotes').click()
  await page.getByRole('group', { name: 'Wheel slots' }).getByRole('button').nth(4).click()
  await page.getByRole('button', { name: 'Assign Cheer to slot 5' }).click()
  await button('Play').click()
  await page.keyboard.press('b')
  let wheel = page.getByRole('dialog', { name: 'Emote wheel' })
  const slot = wheel.getByRole('button', { name: '5 Cheer' })
  const closeWheel = wheel.getByRole('button', { name: 'Close emote wheel' })
  const instantWheel = await page.addStyleTag({
    content: '.emote-dial button { transition: none }',
  })
  for (const control of [slot, closeWheel]) {
    const restingBounds = await control.boundingBox()
    await control.hover()
    assert.deepEqual(await control.boundingBox(), restingBounds, 'Hover preserves wheel position')
    await page.mouse.move(0, 0)
    await control.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    assert.ok(await control.evaluate((button) => button.matches(':focus-visible')))
    assert.deepEqual(await control.boundingBox(), restingBounds, 'Focus preserves wheel position')
  }
  await instantWheel.evaluate((style) => style.remove())
  await page.keyboard.press('Escape')
  await wheel.waitFor({ state: 'detached' })
  async function autoStart() {
    // Read the reveal overlay and countdown digit in the same frame that finds them so slow
    // software-WebGL frames cannot unmount the countdown between separate Playwright calls.
    const opening = await page
      .waitForFunction(
        () => {
          const reveal = document.querySelector('.match-reveal')
          const digit = document.querySelector('.z-launch')
          if (!reveal || !digit) return null
          const style = getComputedStyle(reveal)
          return {
            duration: parseFloat(style.animationDuration),
            filter: style.backdropFilter,
            color: style.backgroundColor,
            decoration: getComputedStyle(digit, '::before').content,
          }
        },
        undefined,
        { timeout: 90000 },
      )
      .then((handle) => handle.jsonValue())
    assert.ok(opening.duration > 0 && opening.duration <= 5)
    assert.match(opening.filter, /blur/)
    assert.match(opening.color, /^rgba?\(0, 0, 0/)
    assert.equal(opening.decoration, 'none')
    assert.equal(await button('Start').count(), 0, 'Play goes directly into the countdown')
    await page.locator('.magazine b').waitFor({ timeout: 90000 })
    assert.equal(await page.locator('.match-reveal').count(), 0)
  }
  async function pauseMatch(name) {
    await page.keyboard.press('Escape')
    await button('Resume').waitFor()
    await page.getByRole('dialog', { name: 'Paused' }).getByText(name, { exact: true }).waitFor()
  }
  for (const [id, name] of [
    ['1', 'Nino Theater'],
    ['2', 'Coin Rush'],
  ]) {
    await select.selectOption(id)
    await page.locator('button.primary.big').click()
    await autoStart()
    if (id === '1') {
      await page.keyboard.press('b')
      wheel = page.getByRole('dialog', { name: 'Emote wheel' })
      await wheel.getByRole('button', { name: '5 Cheer' }).click()
      await wheel.waitFor({ state: 'detached' })
      const ammo = Number(await page.locator('.magazine b').innerText())
      await page.mouse.move(560, 340)
      await page.mouse.down()
      await page.waitForFunction(
        (n) => Number(document.querySelector('.magazine b')?.textContent) < n,
        ammo,
      )
      await page.mouse.up()
      await pauseMatch(name)
      await button('Controls').click()
      await page.getByText('Gun bash', { exact: true }).waitFor()
      await page.keyboard.press('Escape')
      await button('Resume').waitFor()
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('festival')).xp), 777)
      await page.evaluate(() => {
        window.accelerateIdle = true
      })
      await button('Resume').click()
      await button('Return to Lobby').waitFor({ timeout: 90000 })
      await page.screenshot({ path: dir + '/over.png', animations: 'disabled' })
      assert.equal(await page.locator('#briefing-title').textContent(), 'YOU GOT INFECTED')
      await page.evaluate(() => {
        window.accelerateIdle = false
      })
      await button('Return to Lobby').click()
      await button('Replay').waitFor({ timeout: 90000 })
      await page.screenshot({ path: dir + '/results.png', animations: 'disabled' })
      const xp = Number((await page.locator('.reward').innerText()).match(/\d+/)[0])
      assert.ok(xp >= 40)
      await page.waitForFunction(
        (xp) => JSON.parse(localStorage.getItem('festival')).xp === 777 + xp,
        xp,
      )
      await button('Replay').click()
      await autoStart()
    }
    await pauseMatch(name)
    await button('Lobby').click()
    assert.equal(await select.inputValue(), id)
  }
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('festival')).history.length), 1)
  await page.locator('.choice').click()
  await page.locator('.cards button').filter({ hasText: '1v1 Duel' }).first().click()
  await button('Play solo').click()
  await autoStart()
  await pauseMatch('Reclamation Overpass')
  await button('Layout').click()
  await page.getByRole('dialog', { name: 'Customize mobile HUD and controls' }).waitFor()
  await page.keyboard.press('Escape')
  await button('Graphics').click()
  await button('Back').click()
  await button('Restart').click()
  await autoStart()
  await pauseMatch('Reclamation Overpass')
  await button('Lobby').click()
  await page.locator('button[title="Settings"]').click()
  await checkMenuTheme('.settings-panel')
  assert.deepEqual(await page.locator('.settings-nav button').allTextContents(), [
    'Graphics',
    'General',
    'Controller',
    'Controls',
  ])
  await button('Controls').click()
  await button('Customize Layout').click()
  const editor = page.getByRole('dialog', { name: 'Customize mobile HUD and controls' })
  await editor.getByRole('button', { name: 'Cancel' }).click()
  await editor.waitFor({ state: 'detached' })
  assert.deepEqual(errors, [])
} catch (e) {
  await page?.screenshot({ path: dir + '/failure.png', timeout: 5000 }).catch(() => {})
  await page
    ?.context()
    .tracing.stop({ path: dir + '/trace.zip' })
    .catch(() => {})
  throw e
} finally {
  await browser?.close()
  await server.close()
}
