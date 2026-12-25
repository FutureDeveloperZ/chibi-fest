import { dist, open, sight, waypoint } from '../../packages/simulation/arena.ts'
import { duelSpawns, duelZone } from '../../packages/simulation/duel.ts'
import { createMatch, step } from '../../packages/simulation/index.ts'

const routes = [
  [
    [-18, -11.8],
    [-10, -12.9],
    [-3, -10.3],
    [0, -8.8],
    [4, -9.1],
    [10, -12.9],
    [19, -12.2],
  ],
  [
    [-17, 5.1],
    [-15, 12.6],
    [-6, 12.8],
    [-2, 8.1],
    [5, 8.2],
    [11, 13.4],
    [19, 12.8],
  ],
  [
    [-17, -3.5],
    [-10, -3.4],
    [-5, -3.3],
    [0, -2.9],
    [5, -2.9],
    [11, -3.3],
    [17, -3.4],
  ],
  [
    [-17, 3.6],
    [-10, 3.6],
    [-5, 3.2],
    [0, 3.1],
    [5, 3.2],
    [11, 3.4],
    [17, 3.5],
  ],
]
function headTo(s, player, [x, z]) {
  const target = waypoint(s, player, { x, z })
  const length = Math.max(0.01, dist(player, target))
  return { x: (target.x - player.x) / length, z: (target.z - player.z) / length }
}

function checkPlayer(game, p) {
  if (!open(game, p.x, p.z) || p.deck !== 0) throw Error('Off deck ' + p.x + ',' + p.z)
}

export function playMatches() {
  const samples = []
  const results = []
  const zones = [{}, {}]
  for (let i = 0; i < 4; i++) {
    const s = createMatch({ mode: 'duel', humans: 1, seed: 234657 + 17 * i, difficulty: 3 })
    let leg = 0,
      round = 0,
      flank
    let last,
      still = 0,
      longest = 0
    let firstExit = 0
    while (!s.over && s.tick < 60 * 62 * 9) {
      if (s.phase === 'break') {
        step(s)
        continue
      }
      const [p, bot] = s.players
      if (round !== s.round) {
        leg = 0
        flank = routes[(i + s.round - 1) % routes.length]
        round = s.round
        last = undefined
        still = 0
      }
      if (leg < flank.length && Math.hypot(p.x - flank[leg][0], p.z - flank[leg][1]) < 0.32) leg++
      const next = flank[leg] ?? [bot.x, bot.z]
      const motion = headTo(s, p, next)
      const length = Math.max(0.1, dist(p, bot))
      const fire = sight(s, p, bot) && length < (i > 1 ? 4.2 : 19)
      step(s, [
        {
          ...motion,
          aimX: (bot.x - p.x) / length,
          aimZ: (bot.z - p.z) / length,
          pitch: Math.atan2(-0.35, length),
          dash: !fire,
          fire,
          reload: p.ammo === 0,
        },
      ])
      if (!firstExit && dist(bot, duelSpawns[1]) > 2.5) firstExit = s.tick
      for (const q of s.players) {
        checkPlayer(s, q)
        if (s.tick % 12 === 0) {
          samples.push([q.x, q.z, q.id])
          const area = duelZone(q)
          zones[q.id][area] = (zones[q.id][area] ?? 0) + 1
        }
      }
      if (last && dist(bot, last) < 0.003 && !sight(s, p, bot)) still++
      else still = 0
      longest = Math.max(longest, still)
      last = { x: bot.x, z: bot.z }
    }
    if (!s.over || !firstExit) throw Error('Unresolved match ' + i)
    results.push({ score: s.scores, ticks: s.tick, firstExit, longest })
  }
  return { samples, results, zones }
}

// Traverse all three lanes and reconnect both spawns using regular movement input.
// Only the camera pans toward the point of interest when a checkpoint is reached.
export function walk(draw) {
  const s = createMatch({ mode: 'duel', humans: 2, seed: 234655 })
  const p = s.players[0]
  const steps = [
    ...routes[0],
    [19.9, 0],
    ...[...routes[1]].reverse(),
    [-18.2, 0],
    ...routes[2],
    [16.9, 0],
    ...[...routes[3]].reverse(),
    [-18.2, 0],
  ]
  const zones = new Set()
  let distance = 0
  for (const [x, z] of steps) {
    const start = s.tick
    while (Math.hypot(p.x - x, p.z - z) > 0.2) {
      if (s.tick - start > 400 || s.round !== 1)
        throw Error('Blocked on walk to ' + x + ',' + z + ' at ' + p.x + ',' + p.z)
      const move = headTo(s, p, [x, z])
      const before = { x: p.x, z: p.z }
      step(s, [{ ...move, aimX: move.x, aimZ: move.z }])
      distance += dist(before, p)
      zones.add(duelZone(p))
      checkPlayer(s, p)
    }
    draw?.(s)
  }
  if (zones.size !== 5) throw Error('Missing zone')
  return { checkpoints: steps.length, ticks: s.tick, distance: +distance.toFixed(2), zones: [...zones] }
}
