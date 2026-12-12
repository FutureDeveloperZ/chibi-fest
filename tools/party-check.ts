import {chromium} from 'playwright-core'
import {serve} from '../apps/server/service'
import {strict as assert} from 'node:assert'
const service=serve({port:8787})
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--no-sandbox']})
try{
const pages=await Promise.all([0,1].map(async i=>{
 const p=await browser.newPage({viewport:{width:960,height:540}})
 p.on('pageerror',e=>console.error(i,e))
 await p.goto('http://127.0.0.1:5188')
 await p.getByTitle('Social',{exact:true}).click()
 return p
}))
const [a,b]=pages
await a.getByText('Private room').click()
await a.getByText('Copy invite').waitFor()
const code=(await a.locator('main h2').first().innerText()).split(' ').pop()!
await b.getByPlaceholder('Room code').fill(code)
await b.getByText('Join',{exact:true}).click()
await Promise.all(pages.map(p=>p.getByText('Ready up').click()))
await Promise.all(pages.map(p=>p.locator('.health').waitFor()))
await a.keyboard.down('d')
await b.keyboard.down('w')
await a.waitForTimeout(1500)
for(const p of pages)console.log(await p.locator('.score').innerText())
await a.getByTitle('Pause').click()
await a.getByText('Cancel match').click()
await Promise.all(pages.map(p=>p.getByText('Leave',{exact:true}).click()))
await a.waitForTimeout(600)
assert.equal(service.rooms.size,0)
console.log('Two browser contexts entered match, cancelled, left and released room')
}finally{await browser.close();await service.close()}
