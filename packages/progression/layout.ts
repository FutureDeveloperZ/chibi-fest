export type HudItemId =
  | 'move'
  | 'fire-left'
  | 'fire'
  | 'ads'
  | 'interact'
  | 'reload'
  | 'crouch'
  | 'bash'
  | 'emotes'
  | 'swap'
  | 'radar'
  | 'nav'
  | 'tools'
  | 'vitals'
  | 'squad'
  | 'resources'
  | 'effects'
  | 'prompt'

export interface HudSlot {
  /** Center X in viewport width percentage (4..96). */
  x?: number
  /** Center Y in viewport height percentage (6..94). */
  y?: number
  /** Uniform scale multiplier (0.6..1.6). */
  scale?: number
  /** Opacity multiplier (0.25..1). */
  opacity?: number
}

export type HudLayout = Partial<Record<HudItemId, HudSlot>>

export interface HudItemMeta {
  id: HudItemId
  label: string
  group: 'controls' | 'hud'
}

export const hudItems: readonly HudItemMeta[] = [
  { id: 'move', label: 'Move Stick', group: 'controls' },
  { id: 'fire-left', label: 'Left Fire', group: 'controls' },
  { id: 'fire', label: 'Primary Fire', group: 'controls' },
  { id: 'ads', label: 'Aim / Scope', group: 'controls' },
  { id: 'interact', label: 'Interact', group: 'controls' },
  { id: 'reload', label: 'Reload', group: 'controls' },
  { id: 'crouch', label: 'Crouch', group: 'controls' },
  { id: 'bash', label: 'Gun bash', group: 'controls' },
  { id: 'emotes', label: 'Emotes', group: 'controls' },
  { id: 'swap', label: 'Swap / Jump', group: 'controls' },
  { id: 'radar', label: 'Minimap', group: 'hud' },
  { id: 'nav', label: 'Compass', group: 'hud' },
  { id: 'tools', label: 'Round & Pause', group: 'hud' },
  { id: 'vitals', label: 'Health & Points', group: 'hud' },
  { id: 'squad', label: 'Squad Status', group: 'hud' },
  { id: 'resources', label: 'Ammo & Weapon', group: 'hud' },
  { id: 'effects', label: 'Perks & Boosts', group: 'hud' },
  { id: 'prompt', label: 'Interact Prompt', group: 'hud' },
] as const

const validIds = new Set<string>(hudItems.map((item) => item.id))

export const hudPresets: Record<'default' | 'claw' | 'compact', { name: string; layout: HudLayout }> = {
  default: {
    name: '2-Thumb',
    layout: {},
  },
  claw: {
    name: '4-Finger Claw',
    layout: {
      'fire-left': { x: 16, y: 29, scale: 1.15 },
      ads: { x: 84, y: 28, scale: 1.12 },
      fire: { x: 91, y: 63, scale: 1.08 },
      interact: { x: 77, y: 50, scale: 1.04 },
      reload: { x: 79, y: 66, scale: 1 },
      crouch: { x: 69, y: 67, scale: 1 },
      swap: { x: 68, y: 51, scale: 0.96 },
    },
  },
  compact: {
    name: 'Compact HUD',
    layout: {
      move: { scale: 1.1 },
      fire: { scale: 1.12 },
      radar: { scale: 0.84, opacity: 0.86 },
      vitals: { scale: 0.86, opacity: 0.9 },
      resources: { scale: 0.86, opacity: 0.9 },
      tools: { scale: 0.88, opacity: 0.9 },
      effects: { scale: 0.88 },
    },
  },
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const round = (v: number, step = 100) => Math.round(v * step) / step

export function sanitizeSlot(raw: unknown): HudSlot | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const src = raw as Record<string, unknown>
  const out: HudSlot = {}
  if (
    typeof src.x === 'number' &&
    Number.isFinite(src.x) &&
    typeof src.y === 'number' &&
    Number.isFinite(src.y)
  ) {
    out.x = round(clamp(src.x, 4, 96), 10)
    out.y = round(clamp(src.y, 6, 94), 10)
  }
  if (typeof src.scale === 'number' && Number.isFinite(src.scale)) {
    const s = round(clamp(src.scale, 0.6, 1.6))
    if (Math.abs(s - 1) > 0.005) out.scale = s
  }
  if (typeof src.opacity === 'number' && Number.isFinite(src.opacity)) {
    const o = round(clamp(src.opacity, 0.25, 1))
    if (o < 0.995) out.opacity = o
  }
  return Object.keys(out).length ? out : undefined
}

export function sanitizeHudLayout(raw: unknown): HudLayout {
  if (!raw || typeof raw !== 'object') return {}
  const out: HudLayout = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!validIds.has(k)) continue
    const slot = sanitizeSlot(v)
    if (slot) out[k as HudItemId] = slot
  }
  return out
}

export function hudBindings(
  layout: HudLayout | undefined,
  id: HudItemId,
): {
  'data-hud-id': HudItemId
  'data-hud-pos'?: ''
  'data-hud-scale'?: ''
  'data-hud-alpha'?: ''
  style?: Record<string, string | number>
} {
  const slot = layout?.[id]
  if (!slot) return { 'data-hud-id': id }
  const style: Record<string, string | number> = {}
  const out: {
    'data-hud-id': HudItemId
    'data-hud-pos'?: ''
    'data-hud-scale'?: ''
    'data-hud-alpha'?: ''
    style?: Record<string, string | number>
  } = { 'data-hud-id': id }
  if (slot.x !== undefined && slot.y !== undefined) {
    out['data-hud-pos'] = ''
    style['--hx'] = slot.x + '%'
    style['--hy'] = slot.y + '%'
  }
  if (slot.scale !== undefined) {
    out['data-hud-scale'] = ''
    style['--hs'] = slot.scale
  }
  if (slot.opacity !== undefined) {
    out['data-hud-alpha'] = ''
    style['--ho'] = slot.opacity
  }
  if (Object.keys(style).length) out.style = style
  return out
}
