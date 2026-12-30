import {
  CloudLightning,
  Crosshair,
  Flame,
  Gem,
  HeartPulse,
  type LucideIcon,
  Magnet,
  Orbit,
  Rocket,
  Shield,
  Sword,
  Timer,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react'
import {
  magnetRadius,
  passive,
  primaryStats,
  type Survival,
  weaponLevel,
} from '../../../../packages/simulation/survival'
import {
  type Fire,
  isWeapon,
  maxLevel,
  type PassiveId,
  secondary,
  type UpgradeId,
  type WeaponId,
} from '../../../../packages/simulation/survival-data'

const names: Record<UpgradeId, string> = {
  primary: 'Service weapon',
  slippers: 'Glass Slippers',
  shock: 'EMP Shockwave',
  thunder: 'Thunder Call',
  missile: 'Homing Missiles',
  aura: 'Barrier Aura',
  power: 'Core Damage',
  haste: 'Reload Speed',
  vital: 'Max HP',
  speed: 'Move Speed',
  magnet: 'Core Magnet',
  repair: 'Self Repair',
  heal: 'Repair Kit',
}
const classNames: Record<Fire, string> = {
  AR: 'Assault Rifle',
  SMG: 'SMG',
  MG: 'Machine Gun',
  SG: 'Shotgun',
  SR: 'Sniper Rifle',
  RL: 'Rocket Launcher',
  blade: 'Blade',
}
export const icons: Record<UpgradeId, LucideIcon> = {
  primary: Crosshair,
  slippers: Gem,
  shock: Zap,
  thunder: CloudLightning,
  missile: Rocket,
  aura: Orbit,
  power: Flame,
  haste: Timer,
  vital: Shield,
  speed: Wind,
  magnet: Magnet,
  repair: Wrench,
  heal: HeartPulse,
}
export const iconOf = (s: Survival, id: UpgradeId) =>
  id === 'primary' && s.hero.fire === 'blade' ? Sword : icons[id]
export const nameOf = (s: Survival, id: UpgradeId) =>
  id === 'primary' ? classNames[s.hero.fire] : names[id]

/** One row on an upgrade card: a sentence, or a stat with its value before and after. */
export type Line = { text: string } | { label: string; from?: string; to: string }

const round = (n: number) => String(Math.round(n * 10) / 10)
type Stats = Record<string, number>
const labels: Record<string, string> = {
  damage: 'Damage',
  interval: 'Cooldown',
  radius: 'Radius',
  count: 'Count',
  splash: 'Blast',
  pellets: 'Shots',
  pierce: 'Pierce',
  range: 'Reach',
  turn: 'Spin',
}
/** Show the numbers the next level really changes, from the same functions the simulation uses. */
function changes(now: Stats, next: Stats): Line[] {
  return Object.keys(labels)
    .filter((key) => key in now && round(now[key]) !== round(next[key]))
    .slice(0, 3)
    .map((key) => {
      const unit = key === 'interval' ? 's' : key === 'radius' || key === 'splash' ? 'm' : ''
      return { label: labels[key], from: round(now[key]) + unit, to: round(next[key]) + unit }
    })
}
const introductions: Record<Exclude<WeaponId, 'primary'>, string> = {
  slippers: "Cinderella's crystal pods circle you and cut what they touch.",
  shock: 'A pulse damages nearby raptures and shoves them back.',
  thunder: 'Lightning strikes raptures near you, with splash damage.',
  missile: 'Missiles lock on and explode.',
  aura: 'A field around you damages raptures and slows them.',
}
/** Running totals for the passive at `n` levels, matching the simulation's own multipliers. */
const total = (label: string, each: number, unit: string) => (n: number) => ({
  label,
  from: n ? `+${round(each * n)}${unit}` : undefined,
  to: `+${round(each * (n + 1))}${unit}`,
})
const boosts: Record<PassiveId, (level: number, s: Survival, slot: number) => Line> = {
  power: total('All damage', 13, '%'),
  haste: total('Fire rate', 10, '%'),
  vital: (_, s, slot) => {
    const h = s.heroes[slot] ?? s.hero
    return { label: 'Max HP', from: String(h.maxHp), to: String(h.maxHp + 25) }
  },
  speed: total('Move speed', 7, '%'),
  magnet: (_, s, slot) => ({
    label: 'Pickup',
    from: round(magnetRadius(s, slot)) + 'm',
    to: round(magnetRadius(s, slot) + 1.08) + 'm',
  }),
  repair: (n) => ({
    label: 'HP per second',
    from: n ? (0.35 * n).toFixed(2) : undefined,
    to: (0.35 * (n + 1)).toFixed(2),
  }),
}
export function describe(s: Survival, id: UpgradeId): { level: number; max: boolean; lines: Line[] } {
  const slot = s.hero.slot
  if (id === 'heal') return { level: 0, max: false, lines: [{ label: 'Restores', to: '40 HP' }] }
  const level = (isWeapon(id) ? weaponLevel(s, id, slot) : passive(s, id, slot)) + 1
  const max = level === maxLevel[id]
  if (!isWeapon(id)) return { level, max, lines: [boosts[id](level - 1, s, slot)] }
  if (id === 'primary')
    return {
      level,
      max,
      lines: changes(
        { ...primaryStats(s.hero.fire, level - 1) },
        { ...primaryStats(s.hero.fire, level) },
      ),
    }
  if (level === 1) return { level, max, lines: [{ text: introductions[id] }] }
  return { level, max, lines: changes({ ...secondary[id](level - 1) }, { ...secondary[id](level) }) }
}
