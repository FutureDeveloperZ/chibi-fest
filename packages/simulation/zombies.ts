import { available, horde, type Assignment } from './horde.ts'
import {prepareCoinPaths,coinClear,coinGoal,gateDistance as coinDistance} from './coin-path.ts'
import {coinRush,isCoin} from './coin.ts'
import {coinUse,coinTick,trapTarget} from './coin-actions.ts'
import {airfieldLane,theaterLane,coinLane} from './entrance.ts'
import {giveWeapon,useDevice,tickKino} from './kino-actions.ts'
import {isKino,kino,poweredBarrier,powerName,onGallery,inPassage,galleryView,gallery} from './kino.ts'
import { dispatch, riding } from './lift.ts'
import { floorBand, gateDistance, floorView, airfield, isAirfield, liftAvailable } from './airfield.ts'
import { clear, dist, slide, waypoint } from './arena.ts'
import { damage } from './combat.ts'
import { pickups } from './objectives.ts'
import { ammoMultiplier, equip, maxUpgradeTier, player, stats, upgradeCost, upgradeLevel } from './roster.ts'
import { dt, emit, finish, type Input, type Match, type Player, type Station } from './types.ts'

function survivorStart(s: Match, p: Player) {
  if (isCoin(s)) return {x:[0,-2,2,0][p.id],z:p.id===3?33:35,aimX:0,aimZ:-1,pitch:.095}
  if (isKino(s)) return {x:[0,-2,2,0][p.id],z:p.id===3?20.6:22.32,aimX:0,aimZ:-1,pitch:.155}
  if (isAirfield(s)) return { x: -15, z: [0, 1.6, -1.6, 3.2][p.id] }
  return { x: -12 + (p.id % 2) * 1.7, z: Math.floor(p.id / 2) * 1.7 }
}
export function bunker(s: Match) {
  for (const p of s.players) Object.assign(p, survivorStart(s, p), { team: 0 })
  s.phase = 'break'
  s.time = 4
  if (isCoin(s)) {prepareCoinPaths();return coinRush(s)}
  if (isAirfield(s)) return airfield(s)
  if (isKino(s)) return kino(s)
  s.width = 36
  s.depth = 26
  const gates = [
    [6, -6],
    [-8, -4],
    [0, 7],
    [-4, 4],
  ][s.map - 1]
  function place(kind: Station['kind'], x: number, z: number, cost = 0) {
    s.stations.push({ kind, x, z, cost, boards: kind === 'window' ? 4 : 0, open: false })
  }
  for (const [i, x] of [-6, 6].entries()) {
    const z = gates[i]
    place('door', x, z, 1000)
    s.cover.push(
      { x, z: (z - 15) / 2, w: 1, d: z + 11 },
      { x, z: (z + 15) / 2, w: 1, d: 11 - z },
      { x, z, w: 1, d: 4 },
    )
  }
  place('window', -17, -7)
  place('window', -10, 12)
  place('window', 2, -12)
  place('window', 17, 5)
  place('AR', -17, 1, 500)
  place('SMG', -11, -12, 600)
  place('SG', -3, 12, 850)
  place('MG', -3, -12, 1400)
  place('SR', 12, 12, 1500)
  place('bench', 12, -12, 3200)
  const obstacles = [
    [
      [-14, 4, 2, 4],
      [-10, -6, 3, 3],
      [1, 3, 2, 6],
      [13, 3, 5, 2],
    ],
    [
      [-13, -6, 1, 6],
      [-11, 5, 4, 2],
      [2, 6, 2, 6],
      [12, -3, 4, 3],
    ],
    [
      [-13, 5, 3, 2],
      [-12, -5, 3, 2],
      [0, 5, 5, 1],
      [0, -5, 5, 1],
      [12, 0, 4, 1],
    ],
    [
      [-13, -5, 4, 1],
      [-11, 6, 1, 4],
      [0, 0, 5, 2],
      [12, -3, 2, 7],
    ],
  ]
  for (const [x, z, w, d] of obstacles[s.map - 1]) s.cover.push({ x, z, w, d })
}

function loadout(p: Player) {
  return { weapon: p.weapon, ammo: p.ammo, reserve: p.reserve, upgraded: p.upgraded }
}

export function stationCost(p: Player, q: Station) {
  if (q.kind === 'bench') return upgradeCost(p.upgraded, q.cost)
  const owned = p.weapon === q.kind ? p : p.holster?.weapon === q.kind ? p.holster : p.third?.weapon === q.kind ? p.third : null
  if (!owned) return q.cost
  const tier = upgradeLevel(owned.upgraded)
  return tier ? [0, 900, 1800, 3000][tier] : Math.floor(q.cost / 2)
}
export function nearStation(s: Match, p: Player) {
  if (riding(s, p.id)) return
  let nearest: Station | undefined
  let best = Infinity
  for (const q of s.stations) {
    if(isCoin(s)){
      if(q.open||Math.abs(q.deck!-p.deck)>1||q.kind==='window'&&q.boards===4)continue
      const d=q.kind==='door'?coinDistance(q,p):dist(q,p)
      if(d<best&&d<=(q.kind==='lift'?2.1:2.65)&&(q.kind==='door'||coinClear(s,p,q)||q.kind==='window')){
        best=d;nearest=q
      }
      continue
    }
    if (q.open || (isKino(s) ? Math.abs((q.deck??0)-p.deck)>1 : (q.deck ?? 0) !== floorBand(p.deck))) continue
    if (q.kind === 'lift' && (p.x < -16.99 || Math.abs(p.z) > 1.95)) continue
    const anchor = q.alt && dist(q.alt, p) < dist(q, p) ? q.alt : q
    const d = s.lift && q.kind === 'door' ? gateDistance(s, q, p) : dist(anchor, p)
    // Keep an out-of-view vendor behind the player from obscuring the lobby.
    if (isKino(s) && q.device === 'perk' && d > 1.25 && (q.x-p.x)*p.aimX+(q.z-p.z)*p.aimZ < 0) continue
    if (d > 2.65 || (isKino(s) && q.kind!=='door' && !clear(galleryView(s,p.deck),p,anchor))) continue
    if (
      s.lift &&
      q.kind !== 'door' &&
      q.kind !== 'lift' &&
      q.kind !== 'window' &&
      q.kind !== 'bench' &&
      q.kind !== 'AR' &&
      !clear(floorView(s, p.deck), p, q)
    )
      continue
    if (d < best && d <= (q.kind === 'lift' ? 1.95 : 2.65)) {
      best = d
      nearest = q
    }
  }
  return nearest
}
export function interact(s: Match, p: Player, i: Input) {
  const locked = p.swapLock
  p.swapLock = Boolean(i.interact || i.swap)
  if (i.swap && !locked && p.holster) {
    const prev = loadout(p),
      next = p.holster
    equip(p, next.weapon, next.upgraded)
    Object.assign(p, next, { holster: p.third??prev, third:p.third?prev:null })
    emit(s, 'interact', p, p.id)
  }
  if (!i.interact) {
    p.interacting = 0
    return
  }
  const q = nearStation(s, p)
  if (!q) {
    p.interacting = 0
    return
  }
  if(isCoin(s)&&(q.kind==='door'||q.kind==='lift'||q.kind==='kino'&&q.device!=='box'&&q.device!=='perk')){
    if(!locked)coinUse(s,p,q)
    return
  }
  if(q.kind==='kino'){if(!locked)useDevice(s,p,q);return}
  if (q.kind === 'lift') {
    if (!locked) dispatch(s, p, q)
    return
  }
  if (q.kind === 'return') {
    if (!locked) {
      Object.assign(p, { deck: 0, x: -21.5, z: 7, protection: 1, vx: 0, vz: 0 })
      emit(s, 'interact', p, p.id, -1, 'Back in the hangar')
    }
    return
  }
  const price = stationCost(p, q)
  if (q.kind === 'window') {
    if (
      q.boards === 4 ||
      (q.normal &&
        s.players.some((o) => o.hp && o.breach === s.stations.indexOf(q) && o.jumpHeight > 0))
    ) {
      p.interacting = 0
      return
    }
    p.interacting += dt
    if (p.interacting < 0.65) return
    p.interacting = 0
    q.boards++
    if (s.repairs < 6) {
      p.points += s.double ? 10 : 5
      s.repairs++
    }
  } else {
    if (locked || price > p.points) return
    if (q.kind === 'door') {
      q.open = true
      q.openedAt = s.tick
      s.cover = s.cover.filter((c) => q.name === powerName ? !poweredBarrier(c) : c.x !== q.x || c.z !== q.z)
      if (q.name !== powerName) emit(s, 'splinter', q, p.id)
      if (s.lift && !s.lift.unlocked && liftAvailable(s)) {
        s.lift.unlocked = true
        emit(s, 'interact', q, p.id, -1, (q.name ?? 'Floor') + ' open • Freight lift online')
      }
    } else if (q.kind === 'bench') {
      const next = upgradeLevel(p.upgraded) + 1
      if (next > maxUpgradeTier) return
      equip(p, p.weapon, next)
      p.reserve = p.maxAmmo * 5
    } else if (q.kind === p.weapon) p.reserve = p.maxAmmo * 5
    else if (q.kind === p.holster?.weapon)
      p.holster.reserve = Math.ceil(ammoMultiplier(p.holster.upgraded) * stats[q.kind].ammo) * 5
    else if(q.kind===p.third?.weapon)p.third.reserve=Math.ceil(stats[q.kind].ammo*ammoMultiplier(p.third.upgraded))*5
    else giveWeapon(p,q.kind)
    p.points -= price
  }
  const event = emit(s, 'interact', q, p.id)
  if (q.kind === 'bench') event.cue = 'upgrade'
  if (q.name === powerName) event.cue = 'power'
}
export function windowNormal(q: Pick<Station, 'x' | 'z' | 'normal'>) {
  if (q.normal) return q.normal
  if (Math.abs(q.x) > 16) return { x: q.x < 0 ? 1 : -1, z: 0 }
  return { x: 0, z: q.z < 0 ? 1 : -1 }
}
function approach(s: Match, p: Player, {q,target}: Assignment) {
  const n = windowNormal(q)
  Object.assign(p, {
    x: q.x - n.x * 0.18,
    z: q.z - n.z * 0.18,
    aimX: n.x,
    aimZ: n.z,
    deck: q.deck ?? 0,
    jumpHeight: q.normal ? 0 : 0.44,
    breach: s.stations.indexOf(q),
    pursuit: target.id,
    distantSince: undefined,
    nextThink: s.tick,
    jumpVelocity: 0,
    interacting: 0,
    vx: 0,
    vz: 0,
  })
  if (q.normal) (isCoin(s) ? coinLane : isKino(s) ? theaterLane : airfieldLane).place(p,q)
}
export function zombieSpeed(round: number) {
  return Math.min(6.4, 1.85 + (Math.max(1, round) - 1) * 0.38)
}
export function zombieHealth(round: number) {
  const r = Math.max(1, round)
  if (r <= 9) return Math.round(30 + (r - 1) * 18)
  return Math.round(174 * 1.12 ** (r - 9))
}
export const massProduced = [
  'c300_00', // Soldier EG
  'c301_00', // Soldier FA
  'c302_00', // Product 08
  'c303_00', // Product 12
  'c304_00', // iDoll Flower
  'c305_00', // iDoll Ocean
  'c306_00', // Soldier OW
  'c307_00', // Product 23
  'c308_00', // iDoll Sun
] as const
function spawnEnemy(s: Match, assignment: Assignment) {
  const dead = s.players.find((p) => p.team && p.hp <= 0)
  const slot = dead?.id ?? s.players.length
  const p = player(s, slot, massProduced[(slot + s.round) % massProduced.length])
  approach(s, p, assignment)
  p.protection = 0
  p.hp = zombieHealth(s.round)
  s.players[slot] = p
  s.pending--
  s.nextSpawn = s.tick + Math.round(60 * Math.max(0.32, (isCoin(s) ? 1.4 : 1.8) - s.round * 0.14))
  emit(s, 'spawn', p, p.id)
}
// The gallery crosses a playable corridor. Route via either stair landing
// before handing a pursuit back to the ordinary planar visibility graph.
function theaterRoute(s:Match,p:Player,victim:Player){
  if(!onGallery(p)&&!onGallery(victim)){
    // A partly opened east route can require the gallery even if both
    // endpoints are on the main floor. A blocked direct fallback has no leg.
    const lower=waypoint(s,p,victim)
    if(lower!==victim || clear(s,p,victim,.48))return lower
  }
  const upper=galleryView(s,gallery)
  // When the targets share x,z but are on different floors, approach the
  // visible end of the flight first. Each layer owns a separate path graph.
  if(inPassage(p))return waypoint(s,p,{x:p.x<0?-6.15:6.15,z:21.32})
  if(inPassage(victim))return waypoint(upper,p,{x:victim.x<0?-6.15:6.15,z:21.32})
  return waypoint(upper,p,victim)
}
export function chase(s: Match, p: Player) {
  let victim: Player | undefined,
    nearest = Infinity
  for (let n = 0; n < s.humans; n++) {
    const human = s.players[n]
    if (!available(s,human) || isAirfield(s) && floorBand(human.deck) !== p.deck) continue
    const distance = isKino(s)||isCoin(s) ? Math.hypot(dist(p,human),human.deck-p.deck) : dist(p,human)
    if (distance < nearest) {
      nearest = distance
      victim = human
    }
  }
  const assigned = p.pursuit === undefined ? undefined : s.players[p.pursuit]
  if (assigned && nearest > 8 && available(s,assigned) && (!isAirfield(s) || floorBand(assigned.deck) === p.deck)) {
    victim = assigned
    nearest = Math.hypot(dist(p,assigned), assigned.deck-p.deck)
  }
  if (!victim) {
    // Redirect stranded enemies through a live lane without resetting their HP or wave.
    if (s.lift) {
      const assignment = horde(s).assign(p.id + s.round)
      if (assignment) approach(s, p, assignment)
    }
    return
  }
  const window = p.breach >= 0 ? s.stations[p.breach] : undefined
  const d = nearest
  if (window) {
    const n = windowNormal(window)
    p.aimX = n.x
    p.aimZ = n.z
    const lane = isCoin(s) ? coinLane : isKino(s) ? theaterLane : airfieldLane
    const distance = window.normal ? lane.distance(p,window) : (window.x-p.x)*n.x+(window.z-p.z)*n.z
    const progress = lane.sill - distance
    if (window.normal && progress < -0.631) {
      // Queue the lane behind the closest attacker. Only the first can tear a board.
      const ahead = s.players.some((o) => {
        if (!o.hp || o === p || o.breach !== p.breach) return false
        const gap = distance-lane.distance(o,window)
        return gap < 1.14 && (gap > 0 || (gap === 0 && o.id < p.id))
      })
      const speed = ahead ? 0 : Math.min(5.2, 2.1 + s.round * 0.25)
      const x=p.x,z=p.z
      lane.place(p,window,Math.max(lane.sill+.63,distance-speed*lane.speedScale*dt))
      p.vx=(p.x-x)/dt
      p.vz=(p.z-z)/dt
      return
    }
    if (window.boards > 0 && (!window.normal || progress < -0.62)) {
      p.vx = 0
      p.vz = 0
      p.jumpHeight = window.normal ? 0 : 0.44
      p.interacting += dt
      if (p.interacting >= 1.55) {
        window.boards--
        p.interacting = 0
        window.brokenAt = s.tick
        emit(s, window.normal ? 'splinter' : 'interact', window, p.id)
      }
      return
    }
    // Vault smoothly through the broken window into the playable floor
    if (progress < (window.normal ? 0.93 : 0.68)) {
      const climb = 3.0
      p.vx = n.x * climb
      p.vz = n.z * climb
      p.x += p.vx * dt
      p.z += p.vz * dt
      const t = Math.max(0, Math.min(1, (progress + 0.18) / 0.86))
      p.jumpHeight = window.normal
        ? 0.58 * Math.sin((Math.PI * (progress + 0.63)) / 1.56)
        : 0.44 * (1 - t) + Math.sin(t * Math.PI) * 0.22
      return
    }
    p.jumpHeight = 0
    p.interacting = 0
    p.breach = -1
  }
  if (s.tick >= p.nextThink) {
    const lure=isCoin(s)?trapTarget(s,p):undefined
    if(lure==='stun'){p.vx=p.vz=0;return}
    let goal = isCoin(s)?coinGoal(s,p,lure??victim):isKino(s)?theaterRoute(s,p,victim):waypoint(floorView(s, p.deck), p, victim)
    if(isCoin(s)&&goal===p){
      // A lift trip can split the party before the connecting stairs are
      // bought. Prefer any reachable survivor, then re-enter via a live lane.
      for(let n=0;n<s.humans;n++){
        const other=s.players[n]
        if(!available(s,other))continue
        goal=coinGoal(s,p,other)
        if(goal!==p)break
      }
      if(goal===p){
        const assignment=horde(s).assign(p.id+s.round)
        if(assignment)approach(s,p,assignment)
        return
      }
    }
    const a = Math.atan2(goal.z - p.z, goal.x - p.x)
    p.aimX = Math.cos(a)
    p.aimZ = Math.sin(a)
    p.nextThink = s.tick + 9
  }
  const speed =
    zombieSpeed(s.round) * (0.8 + s.difficulty * 0.1) * (p.slow ? 0.65 : 1)
  p.vx = p.aimX * speed
  p.vz = p.aimZ * speed
  if (d > 1) slide(s, p, p.vx * dt, p.vz * dt)
  if (d < 1.55 && !p.cooldown && !victim.protection && clear(isKino(s)?galleryView(s,p.deck):floorView(s, p.deck), p, victim)) {
    damage(s, victim, Math.min(30, 15 + s.round * 2), p)
    p.cooldown = 1.2
    victim.protection = Math.max(victim.protection, 0.35)
  }
}
export function waveSize(s: Pick<Match, 'round' | 'humans'> & Partial<Pick<Match, 'mode' | 'map'>>) {
  const scale = s.mode === 'zombies' && s.map === 2 ? 1.5 : 1
  return Math.ceil((6 + (s.round - 1) * 3) * (1 + (s.humans - 1) * 0.5) * scale)
}

export function waves(s: Match) {
  if(isCoin(s))coinTick(s)
  if(isKino(s))tickKino(s)
  if (!s.players.some((p) => !p.team && p.hp > 0)) return finish(s, 1)
  s.double = Math.max(0, s.double - dt)
  s.purge = Math.max(0, s.purge - dt)
  pickups(s)
  if (s.phase === 'break') {
    if (s.time) return
    s.phase = 'live'
    s.pending = waveSize(s)
    s.nextSpawn = s.tick
    s.repairs = 0
    emit(s, 'round', s.players[0], 0)
  }
  let living = 0
  for (const p of s.players) if (p.hp && p.team) living++
  const cap = isCoin(s) ? 28 : 20
  const spawning = s.pending > 0 && living < cap && s.tick >= s.nextSpawn
  const rebalance = living > 0 && s.tick % 12 === 0
  if (spawning || rebalance) {
    const {assign,distant} = horde(s,rebalance)
    // Re-enter through a genuinely shorter route, at most two every 200 ms.
    // Reusing the wave slot retains damage and never creates a kill or reward.
    let moved = 0
    for (const {enemy,range} of distant) {
      const assignment = assign(enemy.id + s.round, range - 7)
      if (!assignment) continue
      approach(s,enemy,assignment)
      if (++moved === 2) break
    }
    if (spawning) {
      const assignment = assign(s.round+s.pending)
      if (assignment) return spawnEnemy(s,assignment)
    }
  }
  if (!living && !s.pending) {
    s.round++
    s.phase = 'break'
    s.time = 8
    for (let i = 0; i < s.humans; i++) {
      const p = s.players[i]
      if (!p.hp) {
        Object.assign(p, survivorStart(s, p), {
          deck: 0,
          ammo: p.maxAmmo,
          protection: 2,
          swapLock: false,
          reload: 0,
          cooldown: 0,
          interacting: 0,
          stamina: 100,
          exhausted: false,
          ads: false,
        })
        p.reserve = Math.max(p.reserve, p.maxAmmo)
        emit(s, 'spawn', p, p.id)
      }
      p.hp = p.perks?.includes('Juggernog')?250:100
    }
    emit(s, 'score', s.players[0], 0)
  }
}
