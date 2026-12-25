import assert from 'node:assert/strict'
import test from 'node:test'
import {
  defaults,
  deviceDefaults,
  graphicsPreset,
  mergeProfiles,
  qualities,
  sanitizeProfile,
  selectedGraphicsPreset,
} from '../packages/progression'

test('every graphics tier restores its settings and phone tiers skip expensive effects', () => {
  for (const quality of [0, 1, 2, 3, 4]) {
    const preset = graphicsPreset(quality)
    const p = sanitizeProfile({ ...defaults, ...preset })
    assert.equal(selectedGraphicsPreset(p), quality)
    assert.equal(p.resolution, [0.5, 0.68, 0.85, 1, 1.25][quality])
    for (const [key, value] of Object.entries(preset)) {
      assert.equal(p[key as keyof typeof preset], value)
    }
    if (quality <= 1) {
      assert.equal(p.bloom, 0)
      assert.equal(p.motionBlur, 0)
      assert.equal(p.shadows, false)
      assert.equal(p.reflections, false)
    }
  }
  assert.equal(selectedGraphicsPreset(deviceDefaults(true)), 1)
  assert.equal(selectedGraphicsPreset(deviceDefaults(false)), 3)
  assert.equal(defaults.bloom, 0.3)
  assert.equal(defaults.motionBlur, 0.12)
})

test('legacy saves inherit effects from their tier while preserving explicit player choices', () => {
  const oldPhone = sanitizeProfile({ version: 2, quality: 1, resolution: 0.68, shadows: false })
  assert.equal(oldPhone.motionBlur, 0)
  assert.equal(oldPhone.bloom, 0)
  assert.equal(oldPhone.reflections, false)
  assert.equal(oldPhone.materials, true)
  assert.equal(oldPhone.fog, true)
  assert.equal(oldPhone.sunlight, true)
  assert.equal(oldPhone.toneMapping, true)
  const custom = sanitizeProfile({ version: 2, quality: 5, resolution: 0.6, shadows: true })
  assert.equal(custom.resolution, 0.6)
  assert.equal(custom.shadows, true)
  assert.equal(custom.bloom, 0)
  assert.equal(custom.quality, 1)
  assert.equal(qualities[selectedGraphicsPreset(custom)], 'Custom')
})

test('custom effects persist across saves and cloud sync without upgrading the map asset tier', () => {
  const p = {
    ...deviceDefaults(true),
    sunlight: false,
    hdri: false,
    materials: false,
    toneMapping: false,
    shadows: true,
    fog: false,
    reflections: true,
    bloom: 0.47,
    motionBlur: 0.15,
  }
  const saved = sanitizeProfile(JSON.parse(JSON.stringify(p)))
  assert.equal(saved.quality, 1)
  assert.equal(qualities[selectedGraphicsPreset(saved)], 'Custom')
  assert.deepEqual(saved, p)
  assert.deepEqual(mergeProfiles(defaults, saved), p)
  assert.equal(selectedGraphicsPreset({ ...saved, ...graphicsPreset(1) }), 1)
})

test('malformed graphics input cannot enable expensive effects or break pixel ratios', () => {
  const p = sanitizeProfile({
    quality: 1,
    resolution: Number.NaN,
    shadows: 'true',
    reflections: 1,
    hdri: 'false',
    bloom: Infinity,
    motionBlur: '1',
  })
  assert.equal(p.resolution, 0.68)
  assert.equal(p.shadows, false)
  assert.equal(p.reflections, false)
  assert.equal(p.hdri, graphicsPreset(1).hdri)
  assert.equal(p.bloom, 0)
  assert.equal(p.motionBlur, 0)
  const extreme = sanitizeProfile({ quality: -9, resolution: 100, bloom: 9, motionBlur: -1 })
  assert.equal(extreme.quality, 3)
  assert.equal(extreme.resolution, 1.5)
  assert.equal(extreme.bloom, 1)
  assert.equal(extreme.motionBlur, 0)
})
