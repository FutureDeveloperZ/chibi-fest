import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import cues from '../../packages/audio/clips/cues.json' with {type:'json'}
const track =
  '/assets/' +
  readdirSync('dist/assets').find((n) => n.startsWith('last-flight') && n.endsWith('.mp3'))
const app = await preview({ preview: { host: '127.0.0.1', port: 5284 } })
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
})
try {
  const errors = []
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /(?:music|audio) unavailable/i.test(m.text()))
      errors.push(m.text().slice(0, 360))
  })
  page.on('websocket', () => errors.push('connection opened'))
  page.on('requestfailed',r=>{
    if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push(r.url()+': '+r.failure()?.errorText)
  })
  page.setDefaultTimeout(75000)
  await page.addInitScript(() => {
    localStorage.setItem(
      'festival',
      JSON.stringify({
        version: 2,
        history: [],
        mode: 'zombies',
        quality: 2,
        shadows: false,
        resolution: 1,
        adaptive: false,
      }),
    )
    const orig = AudioBufferSourceNode.prototype.start
    window.loops = []
    window.calls = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        const item = { node: this, offset: args[1], ended: false }
        window.loops.push(item)
        this.addEventListener('ended', () => (item.ended = true))
      } else window.calls.push([args[1],args[2]])
      return orig.apply(this, args)
    }
  })
  await page.goto(app.resolvedUrls.local[0])
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  assert(await page.evaluate(async (track) => !!(await caches.match(track)), track))
  for (const bank of Object.keys(cues)) {
    const file = readdirSync('dist/assets').find(n=>n.startsWith(bank+'-')&&n.endsWith('.mp3'))
    assert(file,bank)
    assert(await page.evaluate(async name=>!!(await caches.match('/assets/'+name)),file),file)
  }
  const assets = ['airfield.glb','airfield-light.webp','airfield-wear.webp','kino.glb',
    'kino.json','kino-light.webp','kino-surfaces.webp','kino-wear.webp','kino-industry.webp',
    'kino-portraits.webp','kino-gallery.webp','missilis.webp','patina.webp']
  for(const asset of assets)assert(await page.evaluate(async key=>!!(await caches.match('/environment/'+key)),asset),asset)
  await ctx.setOffline(true)
  await page.reload()
  await page.locator('.primary.big').click()
  await page.waitForFunction(() => window.loops.length)
  const measured = await page.evaluate(() => {
    const { node, offset } = window.loops[0]
    const buf = node.buffer
    const first = Math.round(buf.sampleRate * node.loopStart)
    const last = Math.round(buf.sampleRate * node.loopEnd)
    const samples = buf.getChannelData(0)
    const jump = Math.abs(samples[first] - samples[last - 1])
    const slice = samples.subarray(first - 512, first + 512)
    const rms = Math.sqrt(slice.reduce((total, n) => total + n * n, 0) / slice.length)
    return {
      jump,
      rms,
      first,
      last,
      sampleRate: buf.sampleRate,
      duration: buf.duration,
      offset,
      context: node.context.state,
    }
  })
  console.log(measured)
  assert.equal(measured.context, 'running')
  assert(measured.jump < 0.04 && measured.rms > 0.01)
  await page.getByText('Start', { exact: true }).click({ timeout: 60000 })
  await page.locator('.health').waitFor({ timeout: 75000 })
  await page.screenshot({ path: 'artifacts/airfield/game.jpg', quality: 94 })
  await page.waitForFunction(()=>window.calls.length>=2)
  assert.deepEqual(await page.evaluate(()=>window.calls),[cues.effects.wave,cues.lead.first])
  await page.keyboard.press('Escape')
  await page.getByText('Resume', { exact: true }).waitFor()
  await page.waitForFunction(() => window.loops[0].ended)
  await page.getByText('Resume', { exact: true }).click()
  await page.waitForFunction(() => window.loops.length === 2)
  await page.keyboard.press('Escape')
  await page.getByText('Lobby', { exact: true }).click()
  await page.waitForFunction(() => window.loops[1].ended)
  assert.equal(await page.evaluate(() => window.loops.length), 2, 'Leaving a paused match restarted its score')
  console.log('Airfield offline start, score loop, pause, resume and return passed')
  await page.locator('select[aria-label="Map"]').selectOption({label:'Nino Theater'})
  await page.locator('.primary.big').click()
  await page.getByRole('button',{name:'Start',exact:true}).waitFor()
  assert.equal(await page.locator('#briefing-title').textContent(),'Nino Theater')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.locator('.health').waitFor()
  await page.waitForFunction(()=>window.loops.length>=3)
  assert.equal(await page.evaluate(() => window.loops.length), 3)
  await page.keyboard.press('m')
  await page.locator('.fieldmap').waitFor()
  await page.getByRole('button',{name:'Close map',exact:true}).click()
  await page.locator('.fieldmap').waitFor({state:'hidden'})
  await page.waitForFunction(()=>window.calls.length>=4)
  assert.deepEqual(await page.evaluate(()=>window.calls.slice(2)),[cues.effects.wave,cues.lead.first])
  await page.keyboard.press('Escape')
  await page.getByText('Lobby',{exact:true}).click()
  await page.locator('.queue').waitFor()
  await page.waitForFunction(()=>window.loops[2].ended)
  assert.equal(await page.evaluate(() => window.loops.length), 3)
  assert.deepEqual(errors, [])
  console.log('Nino Theater offline start, map, music and return passed')
} finally {
  await browser.close()
  await app.close()
}
