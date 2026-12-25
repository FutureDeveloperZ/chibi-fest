import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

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
for (const pkg of ['engine', 'arena', 'rendering']) {
  for (const name of readdirSync(join('packages', pkg), { recursive: true })) {
    if (!name.endsWith('.ts')) continue
    const source = readFileSync(join('packages', pkg, name), 'utf8')
    for (const [, fileName] of source.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) {
      assert.ok(
        !/^(?:react|react-dom)(?:\/|$)/.test(fileName) && !fileName.includes('apps/client'),
        `packages/${pkg}/${name} must not depend on React or client UI (${fileName})`,
      )
    }
  }
}
for (const path of [
  'kino.glb',
  'kino.json',
  'kino-light.webp',
  'kino-surfaces.webp',
  'overpass.glb',
  'overpass-stone.webp',
  'overpass-relief.webp',
  'overpass-probes.webp',
  'dusk-radiance.webp',
  'hall-radiance.webp',
  'coin-blanc.png',
  'coin-noir.png',
  'coin-777.png',
]) {
  assert.ok(existsSync('public/environment/' + path), path)
}
