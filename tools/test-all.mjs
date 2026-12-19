import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
const scope = process.argv[2] ?? 'all'
const full = ['all', 'verify'].includes(scope)
const filters = {
  quick: /content|maps|client|cloud-sync|feedback/,
  unit: /client|cloud-sync|feedback|zombie-audio|gunfire/,
  integration: /rooms|playback|sim-coop|cloud-sync/,
  simulation: /motion|simulation|sim-|horde|coin|kino/,
  gameplay: /motion|simulation|sim-|horde|coin|kino|feedback/,
  characters: /character-visuals/,
  weapons: /gunfire|feedback|sim-fps|simulation/,
  abilities: /simulation|sim-strike/,
  enemies: /motion|horde|kino|coin/,
  maps: /maps|coin|kino|horde/,
  collision: /coin|kino|sim-fps/,
  ballistics: /feedback|sim-fps/,
  decals: /feedback/,
  effects: /feedback|zombie-audio|gunfire/,
  lighting: /feedback/,
  multiplayer: /rooms|playback|sim-coop|revive/,
  persistence: /cloud-sync|maps/,
  ui: /client/,
  assets: /character-visuals|coin-geometry|kino/,
  stress: /stress/,
  performance: /stress/,
  regression: /./,
  coverage: /./,
  node: /./,
}
const reportDir = '.cache/rewrite/reports'
mkdirSync(reportDir, { recursive: true })
const files = ['tests', 'packages/content']
  .flatMap((root) => readdirSync(root, { recursive: true }).map((name) => join(root, name)))
  .filter((name) => name.endsWith('.test.ts'))
  .sort()
const results = []
const env = { ...process.env, NO_COLOR: '1' }
for (const k of Object.keys(env)) if (/MONGO|DATABASE_URL|DISCORD|VITE_WS_URL/.test(k)) delete env[k]
let current
const stop = () => {
  if (!current?.pid) return
  try {
    process.kill(-current.pid, 'SIGKILL')
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    stop()
    process.exit(1)
  })
async function run(name, args) {
  const start = performance.now()
  let output = '',
    timeout = false
  const child = (current = spawn(process.execPath, args, {
    env: { ...env, NODE_ENV: name === 'bundle' ? 'production' : 'test' },
    detached: true,
  }))
  const timer = setTimeout(
    () => {
      timeout = true
      stop()
    },
    Number(process.env.TEST_TIMEOUT_MS) || (name === 'tour' ? 600000 : 180000),
  )
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (buf) => (output += buf))
  const code = await new Promise((resolve) => {
    child.on('error', (err) => {
      output += err
      resolve(1)
    })
    child.on('close', resolve)
  })
  current = undefined
  clearTimeout(timer)
  const duration = Math.round(performance.now() - start)
  const status = timeout
    ? 'TIMEOUT'
    : code === 0
      ? 'PASS'
      : output.includes("executable doesn't exist") || output.includes('ENOENT')
        ? 'UNAVAILABLE'
        : 'FAIL'
  const log = join(reportDir, name + '.log')
  writeFileSync(log, output)
  const counts = {}
  for (const [, key, n] of output.matchAll(/^# (tests|pass|fail|skipped|cancelled|todo) (\d+)/gm))
    counts[key] = Number(n)
  results.push({ name, status, duration, counts, log })
  const color = process.stdout.isTTY ? (status === 'PASS' ? '\x1b[32m' : '\x1b[31m') : ''
  console.log(
    color + '[' + status + '] ' + name + ' ' + duration + 'ms' + (color ? '\x1b[0m' : ''),
    counts,
  )
  if (status !== 'PASS') console.error(output.slice(-3600), log)
}
console.log('Chibi Fest / ' + scope)
if (full || scope === 'lint') await run('boundaries', ['tools/testing/boundaries.mjs'])
if (scope === 'tour') await run('tour', ['tools/testing/tour.mjs'])
if (full || scope === 'maps') await run('routes', ['--import', 'tsx', 'tools/testing/routes.ts'])
if (full || scope === 'maps') await run('plans', ['--import', 'tsx', 'tools/testing/plans.ts'])
if (full || scope === 'lint')
  await run('format', [
    'node_modules/prettier/bin/prettier.cjs',
    '--check',
    '--no-semi',
    '--single-quote',
    '--print-width',
    '105',
    'tools/test-all.mjs',
    'tools/testing',
    'packages/rendering',
    'packages/audio/gunfire.ts',
    'packages/audio/ambience.ts',
    'packages/simulation/weapons.ts',
    'packages/content/definition.ts',
    'tools/generate.ts',
    'apps/client/practice.ts',
    'apps/client/LazyHudEditor.tsx',
    'tests/content.test.ts',
    'tests/motion.test.ts',
    'packages/simulation/maps.ts',
    'tests/gunfire.test.ts',
    'tests/feedback.test.ts',
    'tests/maps.test.ts',
    'tests/stress.test.ts',
  ])
if (full) await run('typecheck', ['node_modules/typescript/bin/tsc', '--noEmit'])
if (full || Object.hasOwn(filters, scope)) {
  const selected = files.filter((file) => full || filters[scope].test(file))

  if (!selected.length) throw Error('No tests for ' + scope)
  await run('node-' + scope, [
    '--import',
    'tsx',
    '--test',
    '--test-reporter=tap',
    ...(scope === 'coverage' ? ['--experimental-test-coverage'] : []),
    ...selected,
  ])
}
if (full || ['visual', 'e2e', 'lighting', 'decals'].includes(scope)) {
  if (existsSync(process.env.CHROMIUM_PATH || '/usr/bin/chromium')) {
    if (full || scope === 'e2e') {
      await run('lobby', ['tools/testing/lobby.mjs'])
      await run('practice', ['tools/testing/practice.mjs'])
    }
    await run('browser', ['tools/testing/views.mjs'])
  } else results.push({ name: 'browser', status: 'UNAVAILABLE', reason: 'Set CHROMIUM_PATH' })
}
if (full) {
  await run('bundle', ['node_modules/vite/bin/vite.js', 'build'])
  if (results.at(-1).status === 'PASS') {
    const assets = readdirSync('dist/assets', { recursive: true }).filter((file) => file.endsWith('.js'))
    const leaks = assets.filter((file) =>
      readFileSync(join('dist/assets', file), 'utf8').includes('OFFLINE PRACTICE'),
    )
    const status = assets.length && !leaks.length ? 'PASS' : 'FAIL'
    results.push({ name: 'production-isolation', status, leaks })
    console.log('[' + status + '] production-isolation', leaks)
    await run('cache', ['tools/cache.mjs'])
    if (results.at(-1).status === 'PASS' && existsSync(process.env.CHROMIUM_PATH || '/usr/bin/chromium'))
      await run('cache-browser', ['tools/testing/cache.mjs'])
  } else results.push({ name: 'cache', status: 'BLOCKED' })
}
if (!results.length) throw Error('Unknown suite ' + scope)
const ok = results.every((r) => r.status === 'PASS')
const report = join(reportDir, scope + '.json')
writeFileSync(
  report,
  JSON.stringify({ ok, scope, results, durationMs: Math.round(performance.now()) }, null, 2),
)
console.log(ok ? 'Passed' : 'Incomplete or failed', report)
if (!ok) process.exitCode = 1
