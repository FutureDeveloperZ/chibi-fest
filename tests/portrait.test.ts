import test from 'node:test'
import assert from 'node:assert/strict'
import { portraitStyle } from '../apps/client/portrait'
import roster from '../packages/characters/roster.json'

test('full-body portraits have face crops and existing bust portraits stay unchanged', () => {
  assert.equal(portraitStyle('c010_00'), undefined)
  for (const row of roster.filter(r => /\/[a-f0-9]{64}\.webp$/.test(r.portrait))) {
    assert.ok(portraitStyle(row.id)?.objectViewBox, row.id)
  }
})
