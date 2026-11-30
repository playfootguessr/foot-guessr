import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Policy test: the game is browser-only and keeps everything in memory (see CLAUDE.md). */
const SRC = join(process.cwd(), 'src')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return sourceFiles(p)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : []
  })
}

const FORBIDDEN = [
  /\bindexedDB\b/i,
  /\bsessionStorage\b/,
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bEventSource\b/,
  /\bnavigator\.sendBeacon\b/,
  /\bdocument\.cookie\b/,
  /\b(firebase|supabase|mongodb|mongoose|sqlite|dexie|localforage|idb)\b/i,
]

describe('no database / no backend', () => {
  const files = sourceFiles(SRC)

  it.each(FORBIDDEN.map((re) => [String(re), re] as const))('source never uses %s', (_name, re) => {
    const offenders = files.filter((f) => re.test(readFileSync(f, 'utf8'))).map((f) => relative(SRC, f))
    expect(offenders).toEqual([])
  })

  it('localStorage is used only in src/lib/progress.ts', () => {
    const offenders = files
      .filter((f) => /\blocalStorage\b/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(SRC, f).replace(/\\/g, '/'))
    expect(offenders).toEqual(['lib/progress.ts'])
  })

  it('package.json has no database or backend dependencies', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'))
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    const banned = deps.filter((d) =>
      /^(firebase|@firebase\/.*|@supabase\/.*|mongodb|mongoose|sqlite3?|better-sqlite3|pg|mysql2?|redis|prisma|@prisma\/.*|dexie|localforage|idb|express|fastify|koa)$/.test(d),
    )
    expect(banned).toEqual([])
  })
})
