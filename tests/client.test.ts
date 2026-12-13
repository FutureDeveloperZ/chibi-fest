import test from 'node:test'
import assert from 'node:assert/strict'
import {ResolutionBudget} from '../packages/engine/quality'
import {relative} from '../packages/engine/perspective'
import {defaults,award,quests} from '../packages/progression'
test('adaptive resolution falls under sustained load, ignores long suspensions and recovers',()=>{
 const q=new ResolutionBudget()
 for(let i=0;i<160;i++)q.sample(.1)
 assert.equal(q.scale,.55)
 assert.equal(q.sample(60),false)
 for(let i=0;i<1500;i++)q.sample(1/60)
 assert.equal(q.scale,1)
})
test('camera-relative input follows heading',()=>{
 const input=relative({x:0,z:-1,aimX:0,aimZ:0},Math.PI/2)
 assert.equal(input.x,1)
 assert.ok(Math.abs(input.z)<1e-6)
 assert.equal(input.aimX,1)
})
test('offline awards, daily boundary and weekly progress',()=>{
 const day=86400000
 const p=award(defaults,{mode:'cube_chase',win:true,kills:3,seconds:110,at:day*7,xp:120,score:100,online:false})
 assert.equal(p.coins,24)
 assert.equal(defaults.history.length,0)
 assert.equal(quests(p,day*7)[0].count,1)
 assert.equal(quests(p,day*8)[0].count,0)
 assert.equal(quests(p,day*8)[1].count,1)
})
