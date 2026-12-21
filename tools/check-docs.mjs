import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const validPrefixes = ['ARCH_', 'LOGIC_', 'STANDARDS_', 'GUIDE_']
const exemptDocs = new Set(['README.md', 'TODO.md'])
const repoPathPattern = /^(?:apps|packages|tools|tests|docs|public|assets)\/[^\s`'"<>]+$/
const lineCitationPattern = /(?:[A-Za-z0-9_/-]+\.(?:ts|tsx|js|mjs|mts|py|css|json):\d+|\bline\s+\d+\b)/i

const errors = []
const warnings = []

const registryPath = 'docs/README.md'
if (!existsSync(registryPath)) {
  console.error('Missing documentation registry:', registryPath)
  process.exit(1)
}

const registryText = readFileSync(registryPath, 'utf8')
const registered = new Set()
for (const match of registryText.matchAll(/^\|\s*\[([^\]]+\.md)\]\(([^)]+\.md)\)\s*\|/gm)) {
  const [, label, target] = match
  registered.add(target)
  if (!existsSync(join('docs', target))) {
    errors.push(`Registry entry points to missing file: docs/${target} (label ${label})`)
  }
}

for (const entry of readdirSync('docs', { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.md')) continue
  if (exemptDocs.has(entry.name)) continue
  if (!validPrefixes.some((p) => entry.name.startsWith(p))) {
    errors.push(
      `Doc in docs/ has invalid prefix: docs/${entry.name} (expected ${validPrefixes.join(', ')})`,
    )
  }
  if (!registered.has(entry.name)) {
    errors.push(`Unregistered doc in docs/: docs/${entry.name} (add it to docs/README.md)`)
  }
}

const checkedFiles = [
  'AGENTS.md',
  'CLAUDE.md',
  'README.md',
  'CHANGELOG.md',
  ...readdirSync('docs', { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.md'))
    .map((e) => join('docs', e.name)),
]

const seenLines = new Map()

for (const file of checkedFiles) {
  if (!existsSync(file)) continue
  const text = readFileSync(file, 'utf8')
  const lines = text.split('\n')
  const size = statSync(file).size
  if (file.startsWith('docs/') && (lines.length > 300 || size > 50_000)) {
    warnings.push(
      `${file} is large (${lines.length} lines, ${Math.round(size / 1024)} KB) — consider splitting`,
    )
  }

  let inFence = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    // 1. Check relative markdown links [text](target)
    for (const match of line.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      const raw = match[1].trim()
      if (/^(?:https?:|mailto:|#)/.test(raw)) continue
      const target = raw.split('#')[0]
      if (!target || target.includes('<') || target.includes('*')) continue
      const resolved = resolve(dirname(file), target)
      if (!existsSync(resolved)) {
        errors.push(`${file}: broken relative link (${raw})`)
      }
    }

    // 2. Check backticked repo paths
    for (const match of line.matchAll(/`([^`]+)`/g)) {
      const token = match[1].trim()
      if (!repoPathPattern.test(token)) continue
      if (token.includes('*') || token.includes('<') || token.includes('?') || token.includes(' '))
        continue
      const clean = token.replace(/\/$/, '')
      if (clean.startsWith('dist/') || clean.startsWith('.cache/')) continue
      if (!existsSync(clean)) {
        errors.push(`${file}: backticked path does not exist (${token})`)
      }
    }

    // 3. Disallow line-number citations in governed docs/
    if (file.startsWith('docs/') && lineCitationPattern.test(line)) {
      errors.push(`${file}: line-number citation found ("${line.trim().slice(0, 90)}")`)
    }

    // 4. Flag duplicate long content lines across governed docs/
    const trimmed = line.trim()
    if (
      file.startsWith('docs/') &&
      file !== 'docs/README.md' &&
      trimmed.length >= 90 &&
      !trimmed.startsWith('|')
    ) {
      const prev = seenLines.get(trimmed)
      if (prev && prev !== file) {
        errors.push(`Duplicate content line across ${prev} and ${file}: "${trimmed.slice(0, 80)}..."`)
      } else {
        seenLines.set(trimmed, file)
      }
    }
  }
}

for (const w of warnings) console.warn('[warn]', w)
if (errors.length) {
  for (const e of errors) console.error('[fail]', e)
  process.exit(1)
}
console.log(`Docs OK (${checkedFiles.length} files, ${registered.size} registered)`)
