import {doorViews} from "../testing/door-views.mjs"
// Render deterministic gameplay views with the same Field and controls used by the game.
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const server = await createServer({server:{host:'127.0.0.1',port:5218,hmr:false},logLevel:'error'})
await server.listen()
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=vulkan','--enable-features=Vulkan','--disable-vulkan-surface']})
const errors=[]
const directory=process.env.COIN_OUTPUT || '.cache/coin/shots'
mkdirSync(directory,{recursive:true})
const requested=process.argv.slice(2)
const wants=name=>!requested.length||requested.includes(name)
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1500));errors.push(m.text())}})
 await page.route('**/coin-check',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"><link rel="icon" href="data:,"><canvas></canvas></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'coin-check')
 await page.evaluate(async()=>{
  const {Field}=await import('/packages/engine/field.ts')
  const {coinLane}=await import('/packages/simulation/entrance.ts')
  const {player}=await import('/packages/simulation/roster.ts')
  const {Controls}=await import('/packages/engine/input.ts')
  const {createMatch}=await import('/packages/simulation/index.ts')
  const {defaults}=await import('/packages/progression/index.ts')
  const {WebGLRenderer,PCFShadowMap,OrthographicCamera}=await import('/node_modules/three/build/three.module.js')
  const canvas=document.querySelector('canvas')
  const r=new WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  r.shadowMap.type=PCFShadowMap
  r.info.autoReset=false
  let f,c,s
  window.loadField=async quality=>{
   f?.dispose()
   c?.dispose()
   const prefs={...defaults,mode:'zombies',map:2,quality,shadows:quality>1}
   r.shadowMap.enabled=prefs.shadows
   c=new Controls(prefs,canvas,()=>{})
   s=createMatch({mode:'zombies',map:2})
   f=new Field(s,0,prefs,c)
   await f.prepare(s)
   r.setSize(innerWidth,innerHeight)
   window.draw([0,35,0,.095,false,false])
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   // Wait for the asynchronous first-person artwork without coupling to its implementation.
   for(let tries=0;tries<12;tries++){
     if(performance.getEntriesByType('resource').some(entry=>entry.name.includes('/viewmodel/')))break
     await new Promise(resolve=>setTimeout(resolve,125))
   }
   await new Promise(resolve=>setTimeout(resolve,125))
  }
  const {viewsFor}=await import("/tools/testing/door-views.mjs")
  window.doorViews=()=>viewsFor(s.stations)
  window.draw=([x,z,yaw,pitch,power=false,clean=true,deck=0])=>{
   s.tick=480
   s.lift.unlocked=power
   for(const q of s.stations)if(q.kind==='door'||q.device==='power')q.open=power
   Object.assign(s.players[0],{x,z,deck})
   c.rig.yaw=yaw;c.rig.pitch=pitch
   r.info.reset()
   f.draw(r,s,.18)
   const stats={calls:r.info.render.calls,triangles:r.info.render.triangles,...r.info.memory}
   window.__THREE_GAME_DIAGNOSTICS__={renderer:stats}
   if(clean)r.render(f.scene,f.cam)
   return stats
  }
  // An orthographic cutaway makes it easy to check rail openings, landings
  // and sightlines against the plan. This only touches the test renderer.
  window.section=([x,z,dx,y,dz,width])=>{
   window.draw([x,z,0,.08,true,true,0])
   const h=width*r.domElement.height/r.domElement.width
   const cam=new OrthographicCamera(-width,width,h,-h,.1,250)
   cam.position.set(x+dx,y,z+dz);cam.lookAt(x,3.55,z)
   const mats=new Map()
   const hidden=[]
   f.scene.getObjectByName('Coin Rush').traverse(obj=>{
     const m=obj.material
     if(!m?.uniforms?.illum){
       if(m&&obj.visible){hidden.push(obj);obj.visible=false}
       return
     }
     if(mats.has(m))return
     mats.set(m,m.fragmentShader)
     m.fragmentShader=m.fragmentShader.replace('if(kind>=30.){',
       'if((abs(site.x)>14.45&&site.z>3.&&length(vec2(abs(site.x)-14.5,site.z-3.))>8.89&&site.y>1.15)||kind==41.||site.y>11.6||site.y<-.09||(site.z>11.85&&site.y>4.5)||(site.y>9.1&&length(site.xz-vec2(0.,3.))<4.2) || site.z< -19. || abs(site.x)>27.1)discard; if(kind>=30.){')
       .replace('float dist=length(site-cameraPosition);','float dist=4.;')
     m.needsUpdate=true
   })
   r.render(f.scene,cam)
   for(const [m,frag] of mats){m.fragmentShader=frag;m.needsUpdate=true}
   for(const obj of hidden)obj.visible=true
  }
  window.entry=async([index,distance,boards=0])=>{
    const q=s.stations.filter(q=>q.kind==='window')[index]
    q.boards=boards
    if(distance===null){s.players[1] && (s.players[1].hp=0);return}
    const p=s.players[1]=player(s,1,'c011_00')
    Object.assign(p,{deck:q.deck,hp:54,protection:0,breach:s.stations.indexOf(q),team:1})
    coinLane(q).place(p,q,distance==="spawn"?coinLane(q).length:distance)
    p.vx=p.aimX*2;p.vz=p.aimZ*2
    await f.prepare(s)
  }
  window.breachViews=()=>s.stations.filter(q=>q.kind==='window').map(({x,z,normal:n,deck})=>
    [x+1.6*n.x,z+1.6*n.z,Math.atan2(-n.x,n.z),0,false,true,deck])
  window.seedDrops=()=>{
    s.pickups=['ammo','double','purge','repair'].map((kind,i)=>({kind,x:(i-1.5)*1.53,z:18.55,cd:0}))
  }
  window.cleanup=()=>{f.dispose();c.dispose();r.dispose()}
 })
 async function shot(name,...args){
  if(!wants(name))return
  console.log(name,await page.evaluate(args=>window.draw(args),args))
  await page.screenshot({path:directory+'/'+name+'.jpg',quality:94})
 }
 if(!requested.length||requested.some(x=>x!=='low')){
 if(requested.includes("ammo"))await page.setViewportSize({width:660,height:372})
 await page.evaluate(()=>window.loadField(3))
 if(requested.includes("ammo"))await doorViews(page,directory)
 await shot('doors',0,33.8,Math.PI,-.025)
 await shot('spawn',0,35,0,.095,false,false)
 await shot('marquee',0,30.6,0,.23)
 await shot('night',0,34,0,.118,true)
 await shot('pit',0,17.85,0,.111,true)
 await shot('sun',-6,12.08,.50,.084,true)
 await shot('floor',-11,4.62,1.23,.18,true)
 await shot('gapL',-.71,-10.21,-1.555,.078,true,true,2.226)
 await shot('gapR',.71,-10.21,1.555,.078,true,true,2.226)
 await shot('lipL',-17,2.03,-2.9,-.511,true,true,6)
 await shot('lipR',17,2.03,2.9,-.511,true,true,6)
 await shot('frameL',-23.03,.47,-2.87,.469,true,true,6)
 await shot('frameR',23.03,.47,2.87,.469,true,true,6)
 await shot('downArc',21.58,1.31,Math.PI,-.19,true,true,6)
 await shot('upArc',21.985,6.01,.272,.351,true,true,4.53)
 await shot('insideL',-2.91,-13.42,-2.374,.184,true,true,3)
 await shot('insideR',2.91,-13.42,2.374,.184,true,true,3)
 await shot('fromBar',-9.5,-13.48,1.939,-.54,true,true,6)
 await shot('fromArcade',9.5,-13.48,-1.939,-.54,true,true,6)
 await shot('rearL',-.75,-19.21,-1.754,.17,true,true,1.975)
 await shot('rearR',.75,-19.21,1.754,.17,true,true,1.975)
 await shot('backstair',.72,-15.037,0,-.078,true,true,3)
 await shot('northStair',.72,-23.22,Math.PI,.348,true,true,0)
 await shot('tetraL',-.793,-21.791,-1.285,.354,false,true,.425)
 await shot('tetraR',.793,-21.791,1.285,.354,false,true,.425)
 await shot('tetraIn',-.513,-25.23,-2.283,.339,true)
 await shot('tetraOut',.72,-20.975,-.18,.191,true,true,.915)
 await shot('boothsE',6.7,10.94,2.64,.095,true)
 await shot('boothsW',-6.7,10.94,-2.64,.095,true)
 await shot('crown',11.03,10.7,2.225,.777,true)
 await shot('chip',-1.42,-14.69,.86,-.226,true,true,3)
 await shot('chipB',1.69,-16.36,-1.827,-.216,true,true,3)
 await shot('board',40.66,11.1,2.974,.113,false)
 await shot('boardOpen',40.66,11.1,2.974,.113,true)
 await shot('grand',0,-.83,0,.3,true)
 await shot('split',0,-8.4,0,.33,true,true,1.14)
 await shot('left',0,-13.5,-Math.PI*.5,.37,true,true,3)
 await shot('right',0,-13.5,Math.PI*.5,.37,true,true,3)
 await shot('island',-17.6,-4,.51,.03,true,true,6)
 await shot('cafe',-4,-2,.92,.045,true)
 await shot('piano',4,-2.78,.97,.01,true)
 await shot('atop',8.9,-13.2,-1.989,-.25,true,true,6)
 await shot('aisle',18.42,-7.31,.81,.012,true,true,6)
 await shot('curve',13.1,9.9,1.35,.335,true)
 await shot('balconyWest',-14,-4.2,2.03,-.32,true,true,6)
 await shot('walkout',0,20.2,0,.17,true)
 await shot('return',0,-19,Math.PI,.19,true,true,2.1)
 await shot('fork',0,-13.4,Math.PI,-.21,true,true,3)
 await shot('jazzdoor',-42.5,-2.5,0,.06,true)
 await shot('treasure',0,-15,Math.PI,.07,true,true,-6)
 await shot('jugger',-38.5,2.9,Math.PI/2,.04,true)
 await shot('speed',-38.5,-14.5,Math.PI/2,.04,true)
 await shot('host',-.3,-27.9,-.44,.18,true)
 await shot('portraits',-5.45,-29.3,0,.33,true)
 await shot('lounge',-21.44,2.16,.2,.081,true,true,6)
 await shot('slots',21.4,2.15,-.19,.046,true,true,6)
 await shot('side',2,31,-1.47,.062)
 await shot('back',1,30,-Math.PI,.08)
 await shot('barricade',4,35,Math.PI,.034)
 await shot('valet',-21.1,27.6,-1.82,.08,true)
 await shot('market',21.1,27.6,1.82,.08,true)
 await shot('suites',40,-13,.12,.125,true)
 await shot('jazz',-41,-11,.013,.12,true)
 await shot('sports',40,-3,3.12,.056,true)
 await shot('aquarium',-43,8,.32,.087,true)
 await shot('desk',14,-27,.64,.11,true)
 await shot('stairs',9,9,1.5,.29,true)
 await shot('panorama',18.33,8.72,2.01,.035,true,true,2.27)
 await shot('figurines',10.88,-2.244,.11,.073,true)
 await shot('lbar',-23.15,-7.51,.145,.137,true,true,6)
 await shot('rtables',17.454,.185,.435,.183,true,true,6)
 await shot('ascend',19.38,7.88,.75,.41,true,true,3)
 await shot('curtain',.1,-25.73,Math.PI,.09,true,true,6)
 await shot('overlook',9.15,-8.82,-2.61,-.34,true,true,6)
 await shot('balcony',16.35,1.37,-1.594,-.21,true,true,6)
 await shot('landing',-21,2.8,.18,.12,true,true,6)
 await shot('moon',1.24,-22.34,0,.071,true,true,6)
 await shot('suite',37,-17,0,.11,true,true,6)
 await shot('dressing',37,2,.05,.064,true,true,6)
 await shot('mirror',-37.26,3.61,-.094,.063,true,true,6)
 await shot('glass',-37.14,.23,-1.124,.109,true,true,6)
 await shot('mirrorEnd',-38.325,-13.38,-2.93,.078,true,true,6)
 await shot('vanity',37.114,-2.98,-1.825,.066,true,true,6)
 await shot('roofBack',-34.2,35.5,1.756,.122,true,true,6)
 await shot('roofDoor',-32.239,14.56,3.062,.056,true,true,6)
 await shot('roofRail',-43.78,29.85,-2.29,-.018,true,true,6)
 await shot('roofLine',-29.128,30.2,-.35,.287,true,true,6)
 await shot('poolNight',30.16,24.12,.797,-.17,true,true,6)
 await shot('poolView',27.388,33.245,1.54,.049,true,true,6)
 await shot('gardens',-44.241,28.12,1.149,.068,true,true,6)
 await shot('garden',-32,34,.04,.05,true,true,6)
 await shot('city',33,27,1.89,.22,true,true,6)
 await shot('roof',-35,24,-2.15,.143,true,true,6)
 await shot('pool',36,33,.01,.04,true,true,6)
 await shot('prize',0,32.6,0,.061,true,true,6)
 await shot('descent',-30,25,0,-.2,true)
 await shot('upstairs',30,10,Math.PI,.304,true,true,-6)
 await shot('gears',0,34,0,.133,true,true,-6)
 await shot('vault',0,-7,Math.PI,.114,true,true,-6)
 await shot('ring',-3,-15,2.6,.101,true,true,-6)
 await shot('cargo',22,27,1.55,.08,true,true,-6)
 await shot('coolant',-35,5,0,.111,true,true,-6)
 await shot('press',34,6,-.08,.11,true,true,-6)
 await shot('gold',22,-23,0,.15,true,true,-6)
 await shot('lift',0,-30,0,.077,true,true,-6)
 await shot('roofMonolith',-34.5,34.5,2.35,.10,true,true,6)
 await shot('roofSW',-34,29,-2.55,.04,true,true,6)
 await shot('poolSE',34,29,2.55,.04,true,true,6)
 await shot('vaultEntry',0,-13.5,Math.PI,.12,true,true,-6)
 await shot('vaultDoor',0,-14.2,Math.PI,.08,false,true,-6)
 await shot('vaultBack',0,-4.5,0,.14,true,true,-6)
 await shot('ringApproach',0,-19.5,Math.PI,.08,true,true,-6)
 await shot('loading',-22,27,-1.55,.08,true,true,-6)
 await shot('sorting',-12,-26,-1.0,.08,true,true,-6)
 await shot('bullion',12,-26,1.0,.08,true,true,-6)
 await shot('cashier',-13.5,-28.5,-.78,.08,true,true,0)
 await shot('pitOffice',13.5,-28.5,.78,.08,true,true,0)
 await shot('crystal',-37,-17,0,.11,true,true,6)
 for(const [name,...args] of [
    ['cutaway',0,.8,0,53,39,28.1],['west',-16,-4,-14,52,36,16],['east',16,-4,14,52,36,16],
    ['rotunda',0,1,9,50,39,21],['stairwell',0,-9,-9,40,39,16]
 ]){
   if(!wants(name))continue
   await page.evaluate(args=>window.section(args),args)
   await page.screenshot({path:directory+'/'+name+'.jpg',quality:95})
 }
 if(requested.includes('streets')){
   const views=await page.evaluate(()=>window.breachViews())
   for(const [index,view] of views.entries()){
     await page.evaluate(i=>window.entry([i,'spawn']),index)
     console.log(index,await page.evaluate(args=>window.draw(args),view))
     await page.screenshot({path:directory+'/street-'+String(index).padStart(2,'0')+'.jpg',quality:90})
   }
 }
 for(const [name,index,x,z,yaw,d] of [
   ['hallWest',1,-8.4,33.6,-Math.PI/2,'spawn'],['hallEast',15,8.4,33.6,Math.PI/2,'spawn'],
   ['hallTurn',15,8.4,33.6,Math.PI/2,5.1],['hallGate',15,8.7,32.55,2.17,2.4],
 ])if(wants(name)){
   await page.evaluate(args=>window.entry(args),[index,d])
   await shot(name,x,z,yaw,0,false,true,0)
 }
 for(const [name,index] of [['tetraWest',31],['tetraEast',32],['bunnyBar',6],['arcade',20]]){
   for(const [suffix,d] of [['Spawn','spawn'],['Turn',5.1]]){
     if(!wants(name+suffix))continue
     const view=await page.evaluate(i=>window.breachViews()[i],index)
     await page.evaluate(args=>window.entry(args),[index,d])
     await shot(name+suffix,...view)
   }
 }
 // Exterior review with all four boards removed, using the actual spawn pose.
 for(const [name,index,x,z,yaw,deck] of [
   ['street',0,-4,37.4,Math.PI,0],['streetLeft',0,-5.1,37.9,2.65,0],
   ['streetRight',0,-2.9,37.9,-2.65,0],['streetEast',14,4,37.4,Math.PI,0],
   ['streetSide',1,-8.4,33.6,-Math.PI/2,0],['streetUpper',13,-7,-37.4,0,6],
   ['streetLower',7,-35,37.4,Math.PI,-6],
 ])if(wants(name)){
   await page.evaluate(i=>window.entry([i,'spawn']),index)
   await shot(name,x,z,yaw,0,false,true,deck)
 }
 for(const [name,d] of [["hidden","spawn"],["turn",3.5],["approach",2.4]])if(wants(name)){
   await page.evaluate(d=>window.entry([0,d]),d)
   await shot(name,-4,37.4,Math.PI,0)
 }
 if(wants('breach')){
   await page.evaluate(()=>window.entry([0,1.9,2]))
   await shot('breach',-4,36,Math.PI,-.072)
 }
 }
 if(wants('low')){
 await page.setViewportSize({width:844,height:390})
 await page.evaluate(()=>window.loadField(1))
 await shot('low',0,35,0,.095,false,false)
 }
 await page.evaluate(()=>window.cleanup())
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
