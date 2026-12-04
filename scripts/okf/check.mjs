// Dev tool: checks the knowledge/ bundle (Open Knowledge Format v0.3). No dependencies.
//   npm run okf:check
// 1. runs the official validator (scripts/okf/validate.py) with --strict
// 2. every concept's `resource` path exists
// 3. flags concepts whose resource has a newer git commit than the concept file (possible staleness)
// 4. duplicate titles, and concept files not linked from any index.md
import { spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = process.cwd()
const BUNDLE = path.join(REPO, 'knowledge')
let failed = false
const fail = (msg) => { failed = true; console.log('FAIL  ' + msg) }
const warn = (msg) => console.log('WARN  ' + msg)
const rel = (p) => path.relative(REPO, p).split(path.sep).join('/')

// 1. official validator
let ran = false
for (const py of process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python']) {
  const r = spawnSync(py, ['-I', 'scripts/okf/validate.py', 'knowledge', '--strict'], { encoding: 'utf8' })
  if (r.error) continue
  ran = true
  const text = (r.stdout + r.stderr).trim()
  if (/needs PyYAML/.test(text)) {
    fail('PyYAML is missing. Install it with: pip install pyyaml')
  } else {
    console.log(text)
    if (r.status !== 0) fail('official validator reported errors or warnings (strict)')
  }
  break
}
if (!ran) fail('Python was not found. Install Python 3 and PyYAML (pip install pyyaml) to run the official validator.')

// Collect files
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : [])
const files = walk(BUNDLE)
const frontmatter = (text) => {
  const m = text.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!m) return null
  const get = (key) => {
    const mm = m[1].match(new RegExp('^' + key + ':\\s*(.*)$', 'm'))
    if (!mm) return null
    const v = mm[1].trim()
    try { return v.startsWith('"') ? JSON.parse(v) : v } catch { return v }
  }
  return { type: get('type'), title: get('title'), resource: get('resource') }
}

const concepts = []
for (const f of files) {
  const base = path.basename(f)
  if (base === 'index.md' || base === 'log.md') continue
  const fm = frontmatter(fs.readFileSync(f, 'utf8'))
  if (fm && fm.type) concepts.push({ file: f, ...fm })
}

// 2. resource paths exist; 3. staleness
const lastCommit = (p) => {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%ct', '--', p], { cwd: REPO, encoding: 'utf8' }).trim()
    return out ? Number(out) : null
  } catch { return null }
}
for (const c of concepts) {
  if (!c.resource) { warn(`${rel(c.file)}: no resource`); continue }
  if (/^[a-z][a-z0-9+.-]*:/i.test(c.resource)) continue
  const target = c.resource.startsWith('/') ? path.join(BUNDLE, c.resource) : path.resolve(path.dirname(c.file), c.resource)
  if (!fs.existsSync(target)) { fail(`${rel(c.file)}: resource ${c.resource} does not exist`); continue }
  const rc = lastCommit(rel(target))
  const cc = lastCommit(rel(c.file))
  if (rc && cc && rc > cc) warn(`${rel(c.file)}: possibly stale, ${rel(target)} has a newer commit (${new Date(rc * 1000).toISOString().slice(0, 10)}) than the concept (${new Date(cc * 1000).toISOString().slice(0, 10)})`)
}

// 4. duplicate titles
const byTitle = new Map()
for (const c of concepts) byTitle.set(c.title, [...(byTitle.get(c.title) ?? []), rel(c.file)])
for (const [title, list] of byTitle) if (list.length > 1) fail(`duplicate title "${title}": ${list.join(', ')}`)

// 4b. concepts not linked from any index.md
const linked = new Set()
for (const idx of files.filter((f) => path.basename(f) === 'index.md')) {
  const text = fs.readFileSync(idx, 'utf8')
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>#]+)/g)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(m[1])) continue
    const t = m[1].startsWith('/') ? path.join(BUNDLE, m[1]) : path.resolve(path.dirname(idx), m[1])
    linked.add(t)
  }
}
for (const c of concepts) if (!linked.has(c.file)) fail(`${rel(c.file)}: not linked from any index.md`)

console.log(`\nokf:check ${failed ? 'FAILED' : 'passed'}: ${concepts.length} concepts, ${files.length} markdown files`)
process.exit(failed ? 1 : 0)
