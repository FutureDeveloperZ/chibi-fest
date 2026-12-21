import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { defaults, sanitizeProfile } from '../packages/progression'

test('older saves get an eight-slot emote wheel and custom slots preserve their positions', () => {
  assert.equal(sanitizeProfile({ version: 2 }).emoteSlots.length, 8)
  assert.deepEqual(sanitizeProfile({ emoteSlots: [null, 'local-dance', 42, 'bad id'] }).emoteSlots, [
    null,
    'local-dance',
    null,
    null,
    null,
    null,
    null,
    null,
  ])
  assert.equal(defaults.emoteSlots.length, 8)
})

test('checked-in dance catalog entries have their animation and audio files', () => {
  const entries = JSON.parse(readFileSync('assets/dances/index.json', 'utf8'))
  assert.ok(entries.length >= 228)
  for (const entry of entries) {
    assert.match(entry.id, /^local-[a-z0-9-]{1,90}$/)
    assert.ok(entry.duration > 0 && entry.duration <= 300, entry.id)
    assert.equal(entry.src, `/local-dances/${entry.id}.json`)
    assert.ok(existsSync(`assets/dances/${entry.id}.json`), entry.id)
    if (entry.audio) assert.ok(existsSync(`assets/dances/${entry.id}.ogg`), entry.id)
  }
})
