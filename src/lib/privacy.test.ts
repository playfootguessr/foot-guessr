import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : []
  })

describe('privacy text', () => {
  it('lists every event sent through track()', () => {
    const used = new Set(files(join(process.cwd(), 'src')).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\btrack\('([a-z-]+)'\)/g)].map((m) => m[1])))
    const credits = readFileSync(join(process.cwd(), 'scripts/credits.mjs'), 'utf8')
    const listed = credits.match(/EVENTS = \[([^\]]*)\]/)![1].match(/'([a-z-]+)'/g)!.map((x) => x.slice(1, -1))
    expect(used.size).toBeGreaterThan(8)
    expect([...used].filter((e) => !listed.includes(e))).toEqual([])
    expect(listed.filter((e) => !used.has(e))).toEqual([])
  })
})
