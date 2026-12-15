import { preview } from 'vite'
import { chromium, type Page } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { serve } from '../../apps/server/service'
import { powerName } from '../../packages/simulation/kino'

const app = await preview({ preview: { host: '127.0.0.1', port: 5296, strictPort: true } })
const service = serve({ server: app.httpServer })
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
})
const out=process.env.UI_OUTPUT || 'artifacts/ui'
mkdirSync(out,{recursive:true})
const errors: string[] = []
async function until(condition: () => boolean, description: string) {
  const deadline = Date.now() + 25000
  while (!condition()) {
    if (Date.now() > deadline) throw Error(description)
    await delay(10)
  }
  if(description!=='key released') console.log('PASS', description)
}
async function capture(page:Page,name:string){
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))})
  await page.screenshot({path:out+'/'+name+'.jpg',quality:94})
}

async function run(map: number) {
  const title=map?'Nino Theater':'Airfield Gate 01'
  console.log(title)
  const clients = await Promise.all(
    [0, 1].map(async (i) => {
      const p = await browser.newPage({ viewport: i?{ width: 848, height: 480 }:{width:1250,height:710} })
      p.setDefaultTimeout(60000)
      p.on('pageerror', (e) => {
        console.error(e)
        errors.push(e.message)
      })
      p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,250))}})
      await p.addInitScript(
        ({ map, i }) => {
          localStorage.setItem(
            'festival',
            JSON.stringify({
              version: 2,
              history: [],
              mode:'zombies', map,
              name: ['Commander','Scout'][i],
              character:['c010_00','c011_00'][i],
              quality: 1,
              shadows: false,
              resolution: 0.62,
              adaptive: false,
            }),
          )
        },
        { map, i },
      )
      await p.goto(app.resolvedUrls!.local[0])
      await p.getByTitle('Social', { exact: true }).click()
      return p
    }),
  )
  const [a, b] = clients
  await a.getByText('Private room').click()
  const code = (await a.locator('.room-code').innerText()).trim()
  await b.getByPlaceholder('Room code').fill(code)
  await b.getByText('Join', { exact: true }).click()
  await Promise.all(clients.map(async p=>{
    await p.locator('.members .member-line').nth(1).waitFor()
    assert.equal(await p.locator('.party-data span').innerText(),title)
  }))
  const room=service.rooms.get(code)!
  assert.equal(room.map,map)
  await b.getByText('Ready up').click()
  await a.locator('.member-line .ready').waitFor()
  if(map)await capture(a,'party-room')
  await a.getByTitle('Close party panel').click()
  await a.locator('.party-position.occupied .ready').waitFor()
  if(map)await capture(a,'party-lineup')
  await a.locator('.primary.big').click()
  await until(() => !!room.match, 'match started')
  const s = room.match!
  // Only seed positions and points. All interactions go through the live clients.
  const [hero, partner] = s.players
  s.time = 180
  hero.points = map?10000:2500
  await Promise.all(clients.map((p) => p.locator('.health .teammate').waitFor()))
  await b.bringToFront()
  await b.keyboard.press('Escape')
  await b.getByText('Resume', { exact: true }).waitFor()
  assert.equal(await b.getByText('Cancel match').count(),0)
  await b.getByText('Resume',{exact:true}).click()
  await a.bringToFront()
  if(await a.locator('.briefing').isVisible())await a.getByText('Resume',{exact:true}).click()
  await a.locator('.z-vitals').waitFor()
  await a.mouse.click(625, 355)
  await a.waitForFunction(() => !!document.pointerLockElement)
  async function interact(check: () => boolean, name: string) {
    await a.keyboard.down('e')
    try{await until(check, name)}finally{await a.keyboard.up('e')}
    await until(() => !hero.swapLock && !room.seats[0].input.interact, 'key released')
  }
  if(!map){
    Object.assign(hero, { x: -5.6, z: 3.75 })
    Object.assign(partner, { x: -15, z: 1.4 })
    await interact(() => s.stations[2].open, 'flight line opened')
    await a.keyboard.down('w')
    await until(() => hero.x > -3, 'outside reachable')
    await a.keyboard.up('w')
    await until(()=>!room.seats[0].input.x && !room.seats[0].input.z,'movement key released')
    Object.assign(hero, { x: -17, z: -11.75 })
    await interact(() => s.stations[3].open, 'radar opened')
    Object.assign(hero, { x: -15.8, z: -14.4 })
    await interact(() => s.stations[6].open && !!s.lift?.unlocked, 'opening roof stairs enables lift')
    assert.equal(hero.points, 0)
    Object.assign(hero, { x: -16, z: -1.3 })
    await interact(() => !!s.lift?.trip, 'ride shared lift')
    await until(() => hero.deck > 7.39 && partner.deck > 7.39 && !s.lift?.trip, 'both riders on roof')
    await a.getByText(/Lift recharging/).waitFor()
    await capture(a,'party-roof')
    Object.assign(hero, { x: -3.1, z: -14.4 })
    await a.keyboard.down('s')
    await until(() => hero.deck === 0 && hero.x < -15, 'walk back down stairs during cooldown')
    await a.keyboard.up('s')
    assert.equal(partner.deck, 7.4)
  }else{
    const power=s.stations.find(q=>q.name===powerName)!
    const stage=s.stations.find(q=>q.device==='pad')!
    Object.assign(hero,{x:0,z:23})
    await interact(()=>!!hero.perks?.includes('Quick Revive'),'co-op perk purchased')
    assert.equal(hero.points,8500)
    await a.locator('.cap[aria-label="Quick Revive"]').waitFor()
    Object.assign(hero,{x:0,z:-22.66})
    await interact(()=>power.open,'stage power on')
    Object.assign(hero,{x:0,z:-17})
    await interact(()=>!!stage.uses,'activate teleporter')
    Object.assign(hero,{x:0,z:15})
    await interact(()=>!!stage.linked,'link from lobby')
    Object.assign(hero,{x:.51,z:-17})
    Object.assign(partner,{x:-.51,z:-17})
    await interact(()=>!!hero.boothUntil&&!!partner.boothUntil,'both players reach the booth')
    await a.getByText(/Returning in/).waitFor()
    await capture(a,'party-booth')
    Object.assign(hero,{x:0,z:-28})
    await interact(()=>hero.z===15&&!hero.boothUntil,'early return to the lobby')
    assert(partner.boothUntil)
  }
  await a.keyboard.press('Escape')
  await a.getByText('Resume', { exact: true }).waitFor()
  await a.waitForFunction(()=>!document.pointerLockElement)
  await a.getByText('Cancel match').click()
  await Promise.all(clients.map((p) => p.getByText('Leave', { exact: true }).click()))
  await until(() => service.rooms.size === 0, 'room released')
  await Promise.all(clients.map((p) => p.close()))
}
try {
  if(!process.argv.includes('--nino'))await run(0)
  if(!process.argv.includes('--airfield'))await run(1)
  assert.deepEqual(errors, [])
} catch(e){
  for(const [i,c] of browser.contexts().entries())for(const p of c.pages()){
    console.error(await p.locator('body').innerText({timeout:2500}).catch(()=>null))
    await p.screenshot({path:out+'/error-'+i+'.jpg',timeout:4000}).catch(()=>{})
  }
  throw e
} finally {
  await browser.close()
  await service.close()
  await app.close()
}
