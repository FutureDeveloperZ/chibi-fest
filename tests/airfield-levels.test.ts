import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, open, step, type Match, type Bullet } from '../packages/simulation/index.ts'
import { basement, roof, floorView, activeBreach } from '../packages/simulation/airfield.ts'
import {airfieldLane} from '../packages/simulation/entrance.ts'
import {liftPose} from '../packages/simulation/lift.ts'
import { chase, nearStation } from '../packages/simulation/zombies.ts'
import { player } from '../packages/simulation/roster.ts'
import { sceneryContact } from '../packages/simulation/contacts.ts'
import { applyFrame, encoder } from '../packages/networking/protocol.ts'

const use = { x: 0, z: 0, aimX: -1, aimZ: 0, interact: true }
function ticks(s: Match, count: number) {
  for (let i = 0; i < count; i++) step(s)
}

test('West lanes run outside, queue, lose boards, vault and can be repaired', () => {
  const s = createMatch({ mode: 'zombies' })
  ticks(s, 240)
  const enemy = s.players[1],
    w = s.stations[enemy.breach]
  assert.equal(enemy.x, w.x - 7.6)
  ticks(s, 200)
  assert(enemy.x > w.x - 2 && enemy.x < w.x - 0.6)
  assert.equal(w.boards, 4)
  ticks(s, 135)
  assert.equal(w.boards, 3)
  assert(s.players[3].x < enemy.x - 1)
  const p = s.players[0]
  Object.assign(p, { x: w.x + 1.4, z: w.z })
  for (let i = 0; i < 40; i++) step(s, [use])
  assert.equal(w.boards, 4)
  assert.equal(p.points, 510)
  p.x = w.x + 4
  while (w.boards && s.tick < 1100) {
    assert(enemy.x < w.x)
    step(s)
  }
  assert.equal(w.boards, 0)
  ticks(s, 15)
  assert(enemy.jumpHeight > 0.45)
  ticks(s, 20)
  assert.equal(enemy.breach, -1)
  assert.equal(enemy.jumpHeight, 0)
  assert(enemy.x > w.x + 0.9)
})

test('Airfield lift stays locked until Roof or Basement opens, then enforces group travel and 120s cooldown', () => {
  const s = createMatch({ mode: 'zombies', humans: 3 })
  s.time = 200
  const [p, friend, other] = s.players
  // Attempting to call the lift before unlocking Roof or Basement stays locked even with plenty of points
  Object.assign(p, { x: -16, z: -1.38, points: 2500 })
  Object.assign(friend, { x: -15, z: 1.38 })
  Object.assign(other, { x: -11, z: 1.38 })
  step(s, [use])
  assert(!s.lift?.unlocked)
  assert.equal(Boolean(s.lift!.trip), false)
  step(s)
  // Unlock Rooftop stairwell gate inside Radar (1250 PT) -> brings the Freight Lift online!
  Object.assign(p, { x: -15.6, z: -14.4 })
  step(s, [use])
  assert.equal(p.points, 1250)
  assert(s.stations[6].open)
  assert(s.lift!.unlocked)
  step(s)
  // Basement panel still blocked until Basement gate is opened
  Object.assign(p, { x: -16, z: 1.38 })
  step(s, [use])
  assert.equal(Boolean(s.lift!.trip), false)
  step(s)
  // Rooftop panel now departs with nearby squadmates!
  Object.assign(p, { x: -16, z: -1.38 })
  step(s, [use])
  const start = s.tick
  assert.deepEqual(
    s.lift!.trip?.riders.map((r) => r.id),
    [0, 1],
  )
  const send = encoder()
  const client = structuredClone(s)
  send(s, [], true)
  ticks(s, 120)
  assert.equal(liftPose(s.lift!, s.tick).door, 1)
  ticks(s, 128)
  assert(Math.abs(p.deck - roof / 2) < 0.001)
  assert.equal(p.deck, friend.deck)
  assert.equal(other.deck, 0)
  const snapshot = applyFrame(client, JSON.parse(JSON.stringify(send(s, [], false))))
  assert.equal(snapshot.players[0].deck, p.deck)
  assert.deepEqual(snapshot.lift, s.lift)
  ticks(s, 168)
  assert.equal(Boolean(s.lift!.trip), false)
  assert.equal(p.deck, roof)
  assert(open(floorView(s, roof), p.x, p.z))
  assert.equal(s.lift!.readyAt, start + 7200)
  Object.assign(p, { z: 1.38, x: -16 })
  Object.assign(friend, { z: -1.38, x: -16 })
  ticks(s, 7200 - 416 - 2)
  step(s, [use])
  assert.equal(Boolean(s.lift!.trip), false)
  step(s, [{ ...use, interact: false }, use])
  assert.equal(s.tick, start + 7200)
  assert.equal(s.lift!.trip?.to, 0)
  ticks(s, 248)
  assert(Math.abs(p.deck - roof / 2) < 0.001)
  ticks(s, 168)
  assert.equal(p.deck, 0)
  assert.equal(friend.deck, 0)
})

test('Basement and Rooftop stairwells provide real walkable paths back to the Hangar with zero teleporting', () => {
  const s = createMatch({ mode: 'zombies' })
  const p = s.players[0]
  // Unlock Basement stairwell gate (1000 PT) -> unlocks lift & opens real path down
  Object.assign(p, { x: -23.8, z: -5.6, points: 1000 })
  step(s, [use])
  assert(s.stations[5].open)
  assert(s.lift!.unlocked)
  assert.equal(p.points, 0)
  step(s)
  // Ride the lift down to the Basement
  Object.assign(p, { x: -16, z: 1.4 })
  step(s, [use])
  ticks(s, 300)
  assert(p.deck < 0)
  assert.equal(s.pending, 6)
  ticks(s, 116)
  assert.equal(p.deck, basement)
  assert.equal(s.players[1].deck, basement)
  assert.equal(s.stations.filter((q) => q.kind === 'window' && activeBreach(s, q)).length, 2)
  // Walk physically out the West Basement archway (x=-22, z=7) and up the concrete stairwell back into the Hangar!
  Object.assign(p, { x: -21.2, z: 7, protection: 100 })
  for (let i = 0; i < 60 && p.x > -23.8; i++) step(s, [{ x: -1, z: 0, aimX: -1, aimZ: 0 }])
  assert(p.x <= -23.2, 'Walked into basement stairwell landing')
  for (let i = 0; i < 240 && p.z > -5.2; i++) step(s, [{ x: 0, z: -1, aimX: 0, aimZ: -1 }])
  assert.equal(p.deck, 0, 'Climbed back up to Hangar floor without teleporting')
  assert(p.z <= -4.6)
  assert(open(s, p.x, p.z))
  assert(s.lift!.readyAt > s.tick)
  // Unlock Rooftop stairwell gate deep in Radar (1250 PT) and walk physically up to the Helipad
  Object.assign(p, { x: -15.6, z: -14.4, points: 1250, swapLock: false })
  step(s, [use])
  assert(s.stations[6].open)
  for (let i = 0; i < 320 && p.x < -3.1; i++) step(s, [{ x: 1, z: 0, aimX: 1, aimZ: 0 }])
  for (let i = 0; i < 120 && p.z < -12.0; i++) step(s, [{ x: 0, z: 1, aimX: 0, aimZ: 1 }])
  assert.equal(p.deck, roof, 'Climbed physically up from Radar to Rooftop Helipad')
})

test('All four vertical breaches reach the lift pad and the far side of each deck', () => {
  const s = createMatch({ mode: 'zombies' })
  const bot = player(s, 1)
  s.players.push(bot)
  for (const [i, w] of s.stations.entries()) {
    if (w.kind !== 'window' || !w.deck) continue
    for (const [x, z] of [
      [-15, 0],
      [-21, 7],
      [1, 11],
      [1, -11],
    ]) {
      Object.assign(s.players[0], { x, z, deck: w.deck, protection: 100 })
      Object.assign(bot, {
        deck: w.deck,
        x: w.x,
        z: w.z - w.normal!.z * 7.6,
        breach: i,
        nextThink: 0,
      })
      const close = () => Math.hypot(bot.x - x, bot.z - z) < 1.4
      for (s.tick = 0; s.tick < 3400 && !close(); s.tick++) chase(s, bot)
      assert(close(), w.deck + ' / ' + w.z + ' -> ' + x + ',' + z)
    }
  }
})

test('Perimeter contact follows the opening on every storey, solids still stop movement', () => {
  const s = createMatch({ mode: 'zombies' })
  for (const q of s.stations) {
    if (q.kind !== 'window') continue
    const n = q.normal!
    const b: Bullet = {
      x: q.x + n.x * 0.6,
      z: q.z + n.z * 0.6,
      deck: q.deck,
      y: 1.32,
      vx: -60 * n.x,
      vz: -60 * n.z,
      vy: 0,
      owner: 0,
      id: 0,
      kind: 'AR',
      hits: [],
      life: 1,
      power: 1,
      pierce: 1,
      splash: 0,
    }
    assert(!open(floorView(s, q.deck), q.x, q.z))
    assert.equal(sceneryContact(s, b), Infinity)
    assert(sceneryContact(s, { ...b, y: 0.16 }) < 1)
    assert(sceneryContact(s, { ...b, x: b.x + n.z * 1.5, z: b.z + n.x * 1.5 }) < 1)
  }
})

test('All twelve airfield entries start off-axis and follow a continuous turn to the boards',()=>{
  const s = createMatch({mode:'zombies'})
  const actor=player(s,1)
  s.players.push(actor)
  const windows=s.stations.filter(q=>q.kind==='window')
  assert.equal(windows.length,12)
  for(const q of windows){
    const n=q.normal!, deck=q.deck??0
    Object.assign(s.players[0],{x:q.x+1.35*n.x,z:q.z+1.35*n.z,deck,protection:100})
    Object.assign(actor,{deck,breach:s.stations.indexOf(q),interacting:0,jumpHeight:0})
    airfieldLane.place(actor,q)
    assert(Math.abs(airfieldLane.distance(actor,q)-airfieldLane.length)<1e-6)
    assert(Math.abs((actor.x-q.x)*n.z-(actor.z-q.z)*n.x)>4)
    assert(Math.abs(actor.aimX*n.x+actor.aimZ*n.z)<1e-6)
    let turning=false
    for(s.tick=0;s.tick<245&&!actor.interacting;s.tick++){
      const x=actor.x,z=actor.z
      chase(s,actor)
      const heading=actor.aimX*n.x+actor.aimZ*n.z
      if(heading>.1&&heading<.9)turning=true
      assert(Math.hypot(actor.x-x,actor.z-z)<.06)
    }
    assert(turning)
    assert(actor.interacting>0)
    assert.equal(q.boards,4)
    assert(Math.abs(airfieldLane.distance(actor,q)-.63)<.002)
    assert(open(floorView(s,deck),s.players[0].x,s.players[0].z))
    assert.equal(nearStation(s,s.players[0]),q)
  }
})
