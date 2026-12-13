import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {setTimeout as sleep} from 'node:timers/promises'
import {serve} from '../apps/server/service'
import {equip,player} from '../packages/simulation/roster'
import {mkdirSync} from 'node:fs'
const service=serve({port:8787})
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--no-sandbox']})
const errors:string[]=[]
mkdirSync('artifacts/fps',{recursive:true})
async function until(condition:()=>boolean,description:string){
 const deadline=Date.now()+15000
 while(!condition()){if(Date.now()>deadline)throw Error(description);await sleep(10)}
 console.log('PASS',description)
}
try{
for(const mode of ['zombies','royale'] as const){
 console.log(mode)
 const clients=await Promise.all([0,1].map(async i=>{
 const p=await browser.newPage({viewport:{width:848,height:480}})
 p.setDefaultTimeout(50000)
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 await p.addInitScript(({mode,i})=>{
 localStorage.setItem('festival',JSON.stringify({version:2,history:[],mode,name:'Guest '+i,quality:1,shadows:false,resolution:.62,adaptive:false}))
 },{mode,i})
 await p.goto('http://127.0.0.1:5188')
 await p.getByTitle('Social',{exact:true}).click()
 return p
 }))
 const [a,b]=clients
 await a.getByText('Private room').click()
 await a.getByText('Copy invite').waitFor()
 const code=(await a.locator('main h2').first().innerText()).split(' ').pop()!
 await b.getByPlaceholder('Room code').fill(code)
 await b.getByText('Join',{exact:true}).click()
 await Promise.all(clients.map(p=>p.getByText('Ready up').click()))
 const room=service.rooms.get(code)!
 await until(()=>!!room.match,'match started')
 const s=room.match!
 // A deterministic encounter in the running local test service. The browsers use normal controls.
 const hero=s.players[0]
 if(mode==='zombies'){s.time=120;s.pending=0;s.nextSpawn=9000}
 else {
 for(const actor of s.players){actor.nextThink=100000;actor.height=0;actor.x=90+(actor.id%10)*4;actor.z=80+Math.floor(actor.id/10)*5;actor.hp=actor.id===5||actor.id<2?100:0}
 }
 const target=mode==='zombies'?player(s,2):s.players[5]
 if(mode==='zombies')s.players.push(target)
 const x=mode==='zombies'?-14:0
 Object.assign(target,{team:1,x:x+5,z:0,protection:0,breach:0,nextThink:100000,ammo:0,maxAmmo:0,hp:1000})
 Object.assign(hero,{x,z:0,height:0,reserve:100,hp:1000})
 Object.assign(s.players[1],{x:x+1,z:2,height:0,hp:1000})
 equip(hero,'AR')
 await Promise.all(clients.map(p=>p.locator('.health').waitFor()))
 await a.bringToFront()
 await a.mouse.click(420,240)
 await a.waitForFunction(()=>!!document.pointerLockElement)
 await a.mouse.down({button:'right'})
 await until(()=>hero.ads,'server sees ADS')
 Object.assign(target,{x:hero.x+hero.aimX*3,z:hero.z+hero.aimZ*3})
 await a.mouse.down()
 await until(()=>hero.damageDealt>0,'confirmed center hit')
 await a.mouse.up()
 await a.mouse.up({button:'right'})
 await a.keyboard.down('r')
 await until(()=>hero.reload>0,'reload begins')
 await a.keyboard.up('r')
 await until(()=>hero.ammo===hero.maxAmmo,'reload completes')
 await a.keyboard.press('Escape')
 await a.getByText('Resume',{exact:true}).waitFor()
 assert.equal(await a.evaluate(()=>!!document.pointerLockElement),false)
 const tick=s.tick;await sleep(300);assert(s.tick>tick)
 await a.getByText('Resume',{exact:true}).click()
 await a.waitForFunction(()=>!!document.pointerLockElement)
 await a.screenshot({path:'artifacts/fps/online-'+mode+'.jpg'})
 await a.keyboard.press('Escape')
 await a.getByText('Cancel match').click()
 await Promise.all(clients.map(p=>p.getByText('Leave',{exact:true}).click()))
 await until(()=>service.rooms.size===0,'room released')
 await Promise.all(clients.map(p=>p.close()))
}
assert.deepEqual(errors,[])
}finally{await browser.close();await service.close()}
