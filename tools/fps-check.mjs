import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const before=process.argv.includes('--before')
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--no-sandbox']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.setDefaultTimeout(30000)
const errors=[]
page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))})
const click=s=>page.getByRole('button',{name:s,exact:true}).first().click()
const wait=ms=>page.waitForTimeout(ms)
const shot=async name=>{await wait(420);await page.screenshot({path:'artifacts/fps/'+(before?'before-':'after-')+name+'.jpg',quality:92});console.log(name)}
const lock=()=>page.evaluate(()=>!!document.pointerLockElement)
try{
await page.goto('http://127.0.0.1:5188')
await page.waitForFunction(()=>navigator.serviceWorker.controller)
for(const [name,i] of [['zombies',6],['royale',7],['cube',0]]){
 await click('Discover')
 await page.locator('.cards button').nth(i).click()
 await click('Play solo')
 await click('Start')
 await page.locator('.health').waitFor()
 if(name==='royale'){
 await page.keyboard.down('e');await shot('flight')
 await page.waitForFunction(()=>document.querySelector('.health')?.textContent.includes(' / '),null,{timeout:50000});await page.keyboard.up('e')
 await page.waitForFunction(()=>!document.querySelector('.objective')?.textContent.includes('drop'),null,{timeout:45000})
 }
 await wait(name==='royale'?950:150);await shot(name)
 if(name==='cube'){assert.equal(await lock(),false);break}
 if(!before){
 if(!await lock())await page.mouse.click(640,360);await wait(180);assert(await lock())
 await page.mouse.down({button:'right'});await wait(500);await shot(name+'-ads')
 assert.equal(await page.locator('.reticle').getAttribute('data-ads'),'true');await page.mouse.up({button:'right'})
 await page.mouse.down();await wait(440);await page.mouse.up()
 await page.keyboard.down('r');await wait(260);await page.keyboard.up('r')
 await shot(name+'-reload')
 await page.keyboard.press('m');await wait(250);assert.equal(await lock(),false);await shot(name+'-map');await page.keyboard.press('m')
 }
 await page.keyboard.press('Escape')
 await page.getByText('Resume',{exact:true}).waitFor()
 assert.equal(await lock(),false)
 if(!before){await click('Resume');await wait(300);assert(await lock());await page.keyboard.press('Escape')}
 await click('Lobby')
}
assert.deepEqual(errors,[])
}finally{await browser.close()}
