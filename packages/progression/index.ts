import { defaultZombieMap, isZombieMap } from '../simulation/maps'
import type { Mode } from '../simulation/types'
import { defaultWeaponSkins, sanitizeWeaponSkins } from '../viewmodel/catalog'
import { graphicsPreset, sanitizeGraphics } from './graphics'
import { type HudLayout, sanitizeHudLayout } from './layout'

export * from './graphics'
export * from './layout'
export const bindings = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  dash: 'Space',
  skill: 'KeyF',
  reload: 'KeyR',
  bash: 'KeyV',
  grenade: 'KeyG',
  interact: 'KeyE',
  swap: 'KeyQ',
  walk: 'ShiftLeft',
  crouch: 'KeyC',
}
export type Result = {
  mode: string
  win: boolean
  score: number
  kills: number
  seconds: number
  at: number
  xp: number
  online: boolean
}
export const emoteSlotCount = 8
const defaultEmoteSlots: (string | null)[] = ['talk_1', 'talk_2', 'run', 'idle', null, null, null, null]
export const defaults = {
  version: 2,
  backdrop: 'Operations' as 'Operations' | 'Lantern Pier',
  name: 'Commander',
  character: 'c010_00',
  weaponSkins: defaultWeaponSkins,
  effect: 'None',
  pet: false,
  loadouts: [] as { character: string; effect: string; pet: boolean }[],
  stars: [] as string[],
  emoteSlots: defaultEmoteSlots,
  history: [] as Result[],
  xp: 0,
  coins: 0,
  owned: ['None', 'Starlight'],
  claimed: [] as string[],
  adaptive: true,
  ...graphicsPreset(3),
  motion: true,
  shake: true,
  reducedFlashes: false,
  brightness: 1,
  scale: 1,
  volume: 65,
  music: 32,
  ui: 65,
  sfx: 65,
  voice: 82,
  bindings,
  hudLayout: {} as HudLayout,
  sensitivity: 1,
  gamepadSensitivity: 1,
  gamepadDeadzone: 0.14,
  gamepadVibration: true,
  gamepadLayout: 'default' as 'default' | 'tactical',
  gamepadPrompts: 'auto' as 'auto' | 'xbox' | 'playstation' | 'nintendo',
  gamepadAimAssist: true,
  fov: 74,
  bob: true,
  invert: false,
  mode: 'zombies' as Mode,
  map: defaultZombieMap,
  difficulty: 2,
  contrast: false,
}
export type Profile = typeof defaults
export function award(p: Profile, r: Result): Profile {
  return { ...p, xp: p.xp + r.xp, coins: p.coins + Math.ceil(r.xp / 5), history: [r, ...p.history] }
}
export function sanitizeProfile(data: unknown): Profile {
  if (!data || typeof data !== 'object') return defaults
  const raw = data as Partial<Profile>
  const merged = {
    ...defaults,
    ...raw,
    version: 2,
    weaponSkins: sanitizeWeaponSkins(raw.weaponSkins),
    bindings: { ...bindings, ...raw.bindings },
    hudLayout: sanitizeHudLayout(raw.hudLayout),
  }
  const emoteSlots = Array.isArray(raw.emoteSlots)
    ? Array.from({ length: emoteSlotCount }, (_, i) => {
        const id = raw.emoteSlots?.[i]
        return typeof id === 'string' && /^[a-z0-9_-]{1,100}$/i.test(id) ? id : null
      })
    : defaultEmoteSlots.slice()
  const mode: Mode = raw.mode === 'duel' || raw.mode === 'survival' ? raw.mode : 'zombies'
  const rawMap = mode === 'zombies' && merged.map === 5 ? 1 : merged.map
  const map =
    mode === 'zombies'
      ? isZombieMap(rawMap)
        ? rawMap
        : defaultZombieMap
      : mode === 'survival'
        ? rawMap === 1
          ? 1
          : 0
        : 0
  const uniq = (list: unknown) =>
    Array.isArray(list) ? [...new Set(list.filter((v): v is string => typeof v === 'string'))] : []
  const owned = [...new Set([...defaults.owned, ...uniq(raw.owned)])]
  const claimed = uniq(raw.claimed)
  const stars = uniq(raw.stars)
  const loadouts = Array.isArray(raw.loadouts)
    ? raw.loadouts
        .filter((l) => l && typeof l.character === 'string' && typeof l.effect === 'string')
        .slice(0, 24)
        .map((l) => ({ character: l.character, effect: l.effect, pet: Boolean(l.pet) }))
    : []
  const history = Array.isArray(raw.history)
    ? raw.history
        .filter((h) => h && typeof h.at === 'number' && typeof h.score === 'number')
        .slice(0, 200)
    : []
  const xp =
    typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0 ? Math.floor(raw.xp) : 0
  const coins =
    typeof raw.coins === 'number' && Number.isFinite(raw.coins) && raw.coins >= 0
      ? Math.floor(raw.coins)
      : 0
  const brightness = Number.isFinite(raw.brightness)
    ? Math.min(1.6, Math.max(0.75, merged.brightness))
    : 1
  const gamepadSensitivity = Number.isFinite(raw.gamepadSensitivity)
    ? Math.min(2.5, Math.max(0.25, merged.gamepadSensitivity))
    : defaults.gamepadSensitivity
  const gamepadDeadzone = Number.isFinite(raw.gamepadDeadzone)
    ? Math.min(0.35, Math.max(0.05, merged.gamepadDeadzone))
    : defaults.gamepadDeadzone
  const gamepadLayout = raw.gamepadLayout === 'tactical' ? 'tactical' : 'default'
  const gamepadPrompts =
    raw.gamepadPrompts === 'xbox' ||
    raw.gamepadPrompts === 'playstation' ||
    raw.gamepadPrompts === 'nintendo'
      ? raw.gamepadPrompts
      : 'auto'
  return {
    ...merged,
    ...sanitizeGraphics(raw),
    emoteSlots,
    brightness,
    gamepadSensitivity,
    gamepadDeadzone,
    gamepadVibration: raw.gamepadVibration !== false,
    gamepadLayout,
    gamepadPrompts,
    gamepadAimAssist: raw.gamepadAimAssist !== false,
    reducedFlashes: raw.reducedFlashes === true,
    mode,
    map,
    owned,
    claimed,
    stars,
    loadouts,
    history,
    xp,
    coins,
  }
}
export function mergeProfiles(local: Profile, remote: Profile): Profile {
  const a = sanitizeProfile(local),
    b = sanitizeProfile(remote)
  const owned = [...new Set([...b.owned, ...a.owned])]
  const claimed = [...new Set([...b.claimed, ...a.claimed])]
  const stars = [...new Set([...b.stars, ...a.stars])]
  const seenLoadouts = new Set<string>()
  const loadouts = [...b.loadouts, ...a.loadouts]
    .filter((l) => {
      const k = `${l.character}|${l.effect}|${l.pet ? 1 : 0}`
      if (seenLoadouts.has(k)) return false
      seenLoadouts.add(k)
      return true
    })
    .slice(0, 24)
  const seenHistory = new Set<number>()
  const history = [...b.history, ...a.history]
    .sort((x, y) => y.at - x.at)
    .filter((h) => {
      if (seenHistory.has(h.at)) return false
      seenHistory.add(h.at)
      return true
    })
    .slice(0, 200)
  return {
    ...b,
    owned,
    claimed,
    stars,
    loadouts,
    history,
    xp: Math.max(a.xp, b.xp),
    coins: Math.max(a.coins, b.coins),
    emoteSlots: Array.isArray(remote.emoteSlots) ? b.emoteSlots : a.emoteSlots,
    hudLayout: Object.keys(b.hudLayout).length ? b.hudLayout : a.hudLayout,
  }
}
export function isTouchDevice() {
  return (
    (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  )
}
export function deviceDefaults(touch = isTouchDevice()): Profile {
  return touch ? { ...defaults, ...graphicsPreset(1) } : defaults
}
export function read(): Profile {
  const fallback = deviceDefaults()
  try {
    const data = JSON.parse(localStorage.getItem('festival') ?? 'null')
    if (!data || ![1, 2].includes(data.version) || !Array.isArray(data.history)) return fallback
    return sanitizeProfile(data)
  } catch {
    return fallback
  }
}
export function save(profile: Profile) {
  localStorage.setItem('festival', JSON.stringify(profile))
}
export function quests(p: Profile, now = Date.now()) {
  const day = Math.floor(now / 86400000),
    week = Math.floor((day + 3) / 7)
  const today = p.history.filter((h) => Math.floor(h.at / 86400000) === day)
  const weekly = p.history.filter((h) => Math.floor((h.at / 86400000 + 3) / 7) === week)
  return [
    { id: 'tour' + day, title: 'Daily • Play a match', count: today.length, target: 1 },
    {
      id: 'win' + week,
      title: 'Weekly • Win three matches',
      count: weekly.filter((h) => h.win).length,
      target: 3,
    },
    {
      id: 'tourist',
      title: 'Festival explorer • Try five modes',
      count: new Set(p.history.map((h) => h.mode)).size,
      target: 5,
    },
    { id: 'star', title: 'Rising star • Reach level 5', count: 1 + Math.floor(p.xp / 500), target: 5 },
  ]
}
