import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { validateContent } from '../packages/content/definition.ts'
import { weapons } from '../packages/simulation/weapons.ts'
import { generate } from '../tools/generate.ts'

test('all active weapon profiles validate', () => {
  for (const [id, spec] of Object.entries(weapons))
    validateContent({ id: id.toLowerCase(), kind: 'weapon', spec })
})
test('content generators isolate drafts and reject duplicates and traversal', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'chibi-content-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const kind of ['weapon', 'item', 'enemy', 'ability', 'map', 'mode', 'character']) {
    const dir = generate(root, kind, 'example')
    for (const file of ['index.ts', 'definition.test.ts', 'README.md'])
      assert.ok(existsSync(join(dir, file)))
    if (kind === 'map') assert.ok(existsSync(join(dir, 'map-making-guide.md')))
    assert.throws(() => generate(root, kind, 'example'))
  }
  assert.throws(() => generate(root, 'map', '../bad'))
})
test('drafts reject invalid counts, colours and duplicate floors', () => {
  assert.throws(() =>
    validateContent({ kind: 'mode', id: 'example', players: 1.2, seconds: 120, target: 50 }),
  )
  assert.throws(() =>
    validateContent({ kind: 'map', id: 'example', name: 'Test', floors: [0, 0], spawn: [0, 0, 0] }),
  )
  assert.throws(() =>
    validateContent({
      kind: 'weapon',
      id: 'example',
      spec: { ...weapons.AR, flash: { ...weapons.AR.flash, color: -1 } },
    }),
  )
})
