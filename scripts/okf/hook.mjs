// Claude Code PostToolUse hook (see .claude/settings.json). Non-blocking: always exits 0.
// After an Edit/Write on src/, scripts/ or src/data/, reminds Claude which knowledge concepts point at
// that file. After an edit inside knowledge/, runs `npm run okf:check` and reports the result.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

let input = ''
for await (const chunk of process.stdin) input += chunk
const say = (text) => {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: text } }))
  process.exit(0)
}
try {
  const file = JSON.parse(input)?.tool_input?.file_path
  if (!file) process.exit(0)
  const root = process.cwd()
  const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join('/')
  if (rel.startsWith('..')) process.exit(0)

  if (rel.startsWith('knowledge/')) {
    const r = spawnSync('node', ['scripts/okf/check.mjs'], { cwd: root, encoding: 'utf8' })
    say('okf:check after editing ' + rel + ':\n' + (r.stdout + r.stderr).trim().split('\n').slice(-12).join('\n'))
  }
  if (!/^(src|scripts)\//.test(rel) || rel.startsWith('scripts/okf/')) process.exit(0)

  // Concepts whose `resource` is this file or a folder that contains it.
  const hits = []
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return walk(p)
    if (!e.name.endsWith('.md') || e.name === 'index.md' || e.name === 'log.md') return
    const m = fs.readFileSync(p, 'utf8').match(/^resource:\s*"?([^"\n]+)"?/m)
    if (!m) return
    const target = path.relative(root, path.resolve(path.dirname(p), m[1])).split(path.sep).join('/')
    if (rel === target || rel.startsWith(target + '/')) hits.push(path.relative(root, p).split(path.sep).join('/'))
  })
  walk(path.join(root, 'knowledge'))
  say(
    `Knowledge base reminder: ${rel} changed. ` +
      (hits.length ? `Update these concepts if facts changed: ${hits.join(', ')}. ` : 'No concept points at this file; add one if it is new behaviour. ') +
      'Add a line to the matching log.md and run npm run okf:check.',
  )
} catch {
  process.exit(0)
}
