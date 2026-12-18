import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

import assert from 'node:assert/strict'
for (const name of readdirSync('packages/simulation', { recursive: true })) {
  if (!name.endsWith('.ts')) continue
  const source = readFileSync(join('packages/simulation', name), 'utf8')
  for (const [, fileName] of source.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g))
    assert.ok(fileName.startsWith('./'), name + ' imports ' + fileName)
  assert.doesNotMatch(
    source,
    /\b(?:document|window\.(?:location|navigator)|WebSocket|localStorage)\s*\./,
    name,
  )
}
for (const path of [
  'kino.glb',
  'kino.json',
  'kino-light.webp',
  'kino-surfaces.webp',
  'coin-blanc.png',
  'coin-noir.png',
  'coin-777.png',
]) {
  assert.ok(existsSync('public/environment/' + path), path)
}
