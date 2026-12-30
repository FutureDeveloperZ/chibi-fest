import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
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
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    localStorage.setItem(
      'festival',
      JSON.stringify({
        version: 2,
        map: 1,
        history: [],
        quality: 1,
        resolution: 0.55,
        shadows: false,
        music: 0,
        voice: 0,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0] + '?debug')
  const audio = await page.evaluate(async () => {
    const { Gunfire } = await import('/packages/audio/gunfire.ts')
    const ctx = new OfflineAudioContext(2, 48000, 24000)
    const bank = new Gunfire(ctx)
    await bank.ready
    bank.play('RL', 'blast', 1, 1, false)
    const rendered = await ctx.startRendering()
    const peak = (channel, start) =>
      rendered
        .getChannelData(channel)
        .slice(start)
        .reduce((v, n) => Math.max(v, Math.abs(n)), 0)
    return { clips: bank.clips.size, left: peak(0, 0), right: peak(1, 0), tail: peak(1, 12000) }
  })
  assert.equal(audio.clips, 24)
  assert.ok(
    audio.right > 0.1 && audio.right < 1 && audio.left < 0.001 && audio.tail > 0.005,
    JSON.stringify(audio),
  )
  const rooms = await page.evaluate(async () => {
    const { Gunfire } = await import('/packages/audio/gunfire.ts')
    const { Sound } = await import('/packages/audio/index.ts')
    const { defaults } = await import('/packages/progression/index.ts')
    const rate = 44100
    const cases = [
      [1, -23, -2, 0], // Alley
      [1, 0, -30, 0], // Projector Booth
      [1, 23, -2, 0], // Foyer
      [1, 0, 12, 3.2], // balcony
      [1, 0, 12, 0], // passage
      [2, 35, 26, 6], // Pool Terrace
      [2, 0, 13, -6], // Counting Ring
      [1, 0, 12, 0], // remote shooter under a listener on the balcony
    ]
    const ctx = new OfflineAudioContext(2, rate * 3 * cases.length, rate)
    const sound = new Sound({ ...defaults, volume: 100, sfx: 100 })
    const bank = new Gunfire(ctx)
    await bank.ready
    sound.ctx = ctx
    sound.gunfire = bank
    const quantum = (i) => Math.floor((i * 3 * rate) / 128) * 128
    cases.forEach(([map, x, z, deck], i) => {
      ctx.suspend(quantum(i) / rate).then(() => {
        // Same recording, pitch and return across rooms.
        bank.previous.clear()
        const random = Math.random
        Math.random = () => 0.5
        try {
          const player = { x, z, deck, aimX: 0, aimZ: -1 }
          const s = { map, mode: 'zombies', players: [player] }
          if (i === 7) {
            s.players = [{ ...player, deck: 3.2 }, player]
            sound.event(s, { type: 'fire', weapon: 'AR', id: 1, x, z }, 0)
          } else if (i % 2) sound.localShot('AR', s, 0)
          else sound.event(s, { type: 'fire', weapon: 'AR', id: 0, x, z }, 0)
        } finally {
          Math.random = random
          ctx.resume()
        }
      })
    })
    const pcm = (await ctx.startRendering()).getChannelData(0)
    return cases.map((_, i) => {
      const base = quantum(i)
      const energy = (a, b) =>
        pcm
          .subarray(base + Math.round(a * rate), base + Math.round(b * rate))
          .reduce((sum, v) => sum + v * v, 0)
      return { attack: energy(0, 0.045), tail: energy(0.2, 1.7), late: energy(1.3, 2.5) }
    })
  })
  assert.ok(Math.abs(rooms[7].tail / rooms[4].tail - 1) < 0.02)
  for (const r of rooms) assert.ok(r.attack > 0 && Math.abs(r.attack / rooms[0].attack - 1) < 0.02)
  for (let i = 1; i < 5; i++) assert.ok(rooms[i].tail > rooms[i - 1].tail, JSON.stringify(rooms))
  assert.ok(rooms[3].late > 0 && rooms[0].late === 0)
  assert.ok(rooms[6].tail > rooms[5].tail * 5)
  const bursts = await page.evaluate(async () => {
    const { Gunfire } = await import('/packages/audio/gunfire.ts')
    const { createMatch, step } = await import('/packages/simulation/index.ts')
    const { equip } = await import('/packages/simulation/roster.ts')
    const { weapons } = await import('/packages/simulation/weapons.ts')
    const ctx = new OfflineAudioContext(2, 44100 * 57, 44100)
    const bank = new Gunfire(ctx)
    await bank.ready
    const schedule = []
    for (const weapon of Object.keys(weapons)) {
      const s = createMatch({ mode: 'zombies', map: 1 })
      equip(s.players[0], weapon)
      const offset = schedule.length * 7
      const times = []
      for (let tick = 0; tick < 360 && times.length < Math.min(weapons[weapon].ammo, 8); tick++) {
        step(s, [{ x: 0, z: 0, aimX: 0, aimZ: -1, fire: true }])
        if (s.events.some((e) => e.type === 'fire' && e.id === 0)) times.push(offset + tick / 60)
      }
      schedule.push({ weapon, times })
    }
    for (const { weapon, times } of schedule)
      for (const time of times) {
        ctx.suspend(time).then(() => {
          for (let id = 0; id < 4; id++)
            bank.play(weapon, 'fire', 0, 1, true, undefined, false, 0, id, 'tunnel')
          ctx.resume()
        })
      }
    const pcm = (await ctx.startRendering()).getChannelData(0)
    const peaks = schedule.map(({ times }, i) => {
      if (times.length < 2) throw Error('Missing simulated burst')
      return pcm
        .subarray(i * 7 * 44100, (i + 1) * 7 * 44100)
        .reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    })
    bank.stop()
    return { clips: bank.clips.size, peaks, active: bank.active.size, shots: bank.shots.size }
  })
  assert.equal(bursts.clips, 24)
  assert.ok(
    bursts.peaks.every((p) => p > 0.1 && p < 0.75),
    JSON.stringify(bursts),
  )
  assert.equal(bursts.active + bursts.shots, 0)
  console.log('Four-player gunfire', bursts)
  await page.locator('button.primary.big').click()
  await page.locator('.magazine b').waitFor()
  const tactical = page.getByRole('dialog', { name: 'Tactical map' })
  await page.keyboard.press('m')
  await tactical.waitFor({ timeout: 5000 })
  await page.keyboard.press('m')
  await tactical.waitFor({ state: 'detached', timeout: 5000 })
  await page.keyboard.press('m')
  await tactical.waitFor({ timeout: 5000 })
  await page.keyboard.press('Escape')
  await tactical.waitFor({ state: 'detached', timeout: 5000 })
  assert.equal(await page.getByRole('button', { name: 'Resume', exact: true }).count(), 0)
  const panel = page.locator('aside pre').filter({ hasText: 'OFFLINE PRACTICE' })
  await panel.waitFor()
  await page.keyboard.press('F4')
  await page.waitForFunction(() => document.querySelector('aside pre')?.textContent.includes('speed 0×'))
  const tick = async () => Number((await panel.innerText()).match(/Tick (\d+)/)[1])
  const before = await tick()
  await page.keyboard.press('F6')
  await page.waitForFunction(
    (n) => document.querySelector('aside pre')?.textContent.includes('Tick ' + (n + 1) + ' '),
    before,
  )
  assert.equal(await tick(), before + 1)
  await page.keyboard.press('F10')
  await page.waitForFunction(() =>
    document.querySelector('aside pre')?.textContent.includes('Anis bot · HG · 12 loaded'),
  )
  await page.keyboard.press('F10')
  await page.waitForFunction(() =>
    document.querySelector('aside pre')?.textContent.includes('A practice bot is already active.'),
  )
  await page.keyboard.press('F7')
  await page.waitForFunction(() => document.querySelector('.magazine b')?.textContent === '2')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Lobby', exact: true }).click()
  await panel.waitFor({ state: 'detached' })
  assert.deepEqual(errors, [])
  await page.context().tracing.stop()
} catch (error) {
  await page?.screenshot({ path: '.cache/rewrite/practice/failure.png' }).catch(() => {})
  await page
    ?.context()
    .tracing.stop({ path: '.cache/rewrite/practice/trace.zip' })
    .catch(() => {})
  throw error
} finally {
  await browser?.close()
  await server.close()
}
