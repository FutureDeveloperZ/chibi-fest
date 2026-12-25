export const qualities = ['Performance', 'Low', 'Medium', 'High', 'Ultra', 'Custom']
const resolutions = [0.5, 0.68, 0.85, 1, 1.25]

/** Presets leave brightness, accessibility choices and adaptive scaling alone. */
export function graphicsPreset(quality: number) {
  if (!Number.isInteger(quality) || quality < 0 || quality >= resolutions.length) quality = 3
  return {
    quality,
    resolution: resolutions[quality],
    sunlight: true,
    hdri: quality >= 1,
    shadows: quality >= 2,
    reflections: quality >= 2,
    materials: true,
    fog: true,
    toneMapping: true,
    bloom: quality >= 3 ? 0.3 : quality === 2 ? 0.2 : 0,
    motionBlur: quality >= 3 ? 0.12 : 0,
  }
}
type Graphics = ReturnType<typeof graphicsPreset>

/** Custom is a label. Keep the actual asset tier when a player tweaks a slider on Low. */
export function selectedGraphicsPreset(p: Graphics) {
  const preset = graphicsPreset(p.quality)
  const keys = Object.keys(preset) as (keyof Graphics)[]
  return keys.every((key) => p[key] === preset[key]) ? p.quality : resolutions.length
}

function clamp(value: unknown, fallback: number, min = 0, max = 1) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback
}

export function sanitizeGraphics(raw: Partial<Graphics>): Graphics {
  // Older Custom profiles stored 5 instead of the original asset tier.
  const legacy = clamp(raw.resolution, 1) < resolutions[2] ? 1 : 3
  const settings = graphicsPreset(raw.quality === 5 ? legacy : (raw.quality ?? 3))
  const toggles = [
    'sunlight',
    'hdri',
    'shadows',
    'reflections',
    'materials',
    'fog',
    'toneMapping',
  ] as const
  for (const key of toggles) {
    if (typeof raw[key] === 'boolean') settings[key] = raw[key]
  }
  settings.resolution = clamp(raw.resolution, settings.resolution, 0.5, 1.5)
  settings.bloom = clamp(raw.bloom, settings.bloom)
  settings.motionBlur = clamp(raw.motionBlur, settings.motionBlur)
  return settings
}
