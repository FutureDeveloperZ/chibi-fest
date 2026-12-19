import assert from 'node:assert/strict'
import test from 'node:test'
import { defaults, sanitizeProfile } from '../packages/progression'

test('older saves get an eight-slot emote wheel and custom slots preserve their positions', () => {
  assert.equal(sanitizeProfile({version:2}).emoteSlots.length, 8)
  assert.deepEqual(sanitizeProfile({emoteSlots:[null,'local-dance',42,'bad id']}).emoteSlots,
    [null,'local-dance',null,null,null,null,null,null])
  assert.equal(defaults.emoteSlots.length, 8)
})
