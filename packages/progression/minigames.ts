import type { Sim } from '../simulation/minigames/mecha-patrol-drift/index.ts'
import {
  gearsFor,
  type Levels,
  noUpgrades,
  SLEIGHS,
  type SleighId,
  spentOn,
  tierFor,
  UPGRADES,
  type UpgradeId,
} from '../simulation/minigames/mecha-patrol-drift/index.ts'

const KEY = 'chibi_fest_mpd_v1'

export interface Save {
  best: number
  gears: number
  levels: Levels
  sleigh: SleighId
  seen: SleighId[]
  runs: number
  coins: number
  fevers: number
  farthest: number
  claimed: string[]
  album: number[]
  showAll: boolean
  music: boolean
  sfx: boolean
  guideSeen: boolean
}
const fresh = (): Save => ({
  best: 0,
  gears: 0,
  levels: noUpgrades(),
  sleigh: 'drift',
  seen: [],
  runs: 0,
  coins: 0,
  fevers: 0,
  farthest: 0,
  claimed: [],
  album: [],
  showAll: false,
  music: true,
  sfx: true,
  guideSeen: false,
})

export interface Mission {
  id: string
  text: string
  goal: number
  gears: number
  now: (s: Save) => number
}
export const MISSIONS: Mission[] = [
  { id: 'run1', text: 'Finish a patrol', goal: 1, gears: 2, now: (s) => s.runs },
  { id: 'run10', text: 'Finish 10 patrols', goal: 10, gears: 4, now: (s) => s.runs },
  { id: 'score15k', text: 'Score 15,000 points in one run', goal: 15_000, gears: 3, now: (s) => s.best },
  { id: 'score40k', text: 'Score 40,000 points in one run', goal: 40_000, gears: 4, now: (s) => s.best },
  {
    id: 'score100k',
    text: 'Score 100,000 points in one run',
    goal: 100_000,
    gears: 6,
    now: (s) => s.best,
  },
  {
    id: 'score300k',
    text: 'Score 300,000 points in one run',
    goal: 300_000,
    gears: 8,
    now: (s) => s.best,
  },
  { id: 'coins300', text: 'Collect 300 coins in total', goal: 300, gears: 3, now: (s) => s.coins },
  { id: 'coins3000', text: 'Collect 3,000 coins in total', goal: 3000, gears: 6, now: (s) => s.coins },
  { id: 'fever1', text: 'Trigger Fever', goal: 1, gears: 3, now: (s) => s.fevers },
  { id: 'fever10', text: 'Trigger Fever 10 times', goal: 10, gears: 6, now: (s) => s.fevers },
  { id: 'far1000', text: 'Travel 1,000 m in one run', goal: 1000, gears: 5, now: (s) => s.farthest },
  { id: 'sleighs', text: 'Drive all three sleighs', goal: 3, gears: 4, now: (s) => s.seen.length },
]

function load(): Save {
  const base = fresh()
  if (typeof window === 'undefined') return base
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ??
        localStorage.getItem('mecha_patrol_drift_v1') ??
        localStorage.getItem('mecha-patrol-drift/v1') ??
        '{}',
    ) as Partial<Save>
    const merged = { ...base, ...raw, levels: { ...base.levels, ...raw.levels } }
    if (!SLEIGHS.some((s) => s.id === merged.sleigh)) merged.sleigh = 'drift'
    return merged
  } catch {
    return base
  } // unreadable or blocked storage: play with a new save
}

export const save = load()
export function persist() {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    /* storage blocked: progress lasts for this visit */
  }
}

export const claimable = () =>
  MISSIONS.filter((m) => !save.claimed.includes(m.id) && m.now(save) >= m.goal)
export function claim(id: string) {
  const m = claimable().find((c) => c.id === id)
  if (!m) return false
  save.claimed.push(id)
  save.gears += m.gears
  persist()
  return true
}

export const nextCost = (id: UpgradeId) => {
  const u = UPGRADES.find((x) => x.id === id)!
  return u.cost[save.levels[id]] ?? null
}
export function buy(id: UpgradeId) {
  const cost = nextCost(id)
  if (cost === null || cost > save.gears) return false
  save.gears -= cost
  save.levels[id]++
  persist()
  return true
}
export const spentTotal = () => UPGRADES.reduce((n, u) => n + spentOn(u, save.levels[u.id]), 0)
export function resetUpgrades() {
  save.gears += spentTotal()
  save.levels = noUpgrades()
  persist()
}

const ART_OFFSET: Record<SleighId, number> = { drift: 0, patrol: 3, magnet: 6 }
export interface RunResult {
  score: number
  distance: number
  coins: number
  fevers: number
  gears: number
  best: boolean
  art: number
  newArt: boolean
  sleigh: SleighId
  reason: Sim['endReason']
}

/** Banks a finished run. Each result tier also unlocks the ones below it. */
export function bank(sim: Sim): RunResult {
  const score = Math.floor(sim.score),
    id = sim.sleigh.id,
    tier = tierFor(score),
    art = ART_OFFSET[id] + tier
  const newArt = !save.album.includes(art),
    best = score > save.best
  const gears = gearsFor(score, save.levels.currency)
  for (let t = 0; t <= tier; t++)
    if (!save.album.includes(ART_OFFSET[id] + t)) save.album.push(ART_OFFSET[id] + t)
  save.best = Math.max(save.best, score)
  save.gears += gears
  save.runs++
  save.coins += sim.coins
  save.fevers += sim.fevers
  save.farthest = Math.max(save.farthest, Math.floor(sim.distance))
  if (!save.seen.includes(id)) save.seen.push(id)
  persist()
  return {
    score,
    distance: Math.floor(sim.distance),
    coins: sim.coins,
    fevers: sim.fevers,
    gears,
    best,
    art,
    newArt,
    sleigh: id,
    reason: sim.endReason,
  }
}

export function getMpdSummary() {
  return {
    bestScore: save.best,
    runs: save.runs,
    unlockedAlbum: save.album.length,
    totalAlbum: SLEIGHS.length * 3,
  }
}
