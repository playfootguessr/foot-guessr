import { describe, expect, it } from 'vitest'
import { DRILL_TURNS, drillOfDay, drillSeed, drillShareText, drillSquares } from './daily-drill'

describe('daily drill', () => {
  it('is the same for everyone on a day and never the same drill two days running', () => {
    expect(drillOfDay('2026-12-06')).toBe(drillOfDay('2026-12-06'))
    expect(drillSeed('2026-12-06')).toBe('drill:2026-12-06')
    const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10))
    const drills = days.map(drillOfDay)
    for (let i = 1; i < drills.length; i++) expect(drills[i]).not.toBe(drills[i - 1])
    for (const d of DRILL_TURNS) expect(drills).toContain(d)
  })
  it('shows how much was made in five squares', () => {
    expect(drillSquares({ made: 3, of: 3 })).toBe('🟩🟩🟩🟩🟩')
    expect(drillSquares({ made: 0, of: 3 })).toBe('⬜⬜⬜⬜⬜')
    expect(drillSquares({ made: 14, of: 28 })).toBe('🟩🟩🟨⬜⬜')
  })
  it('share text: number, drill, score, squares, streak from two days, link', () => {
    const r = { drill: 'penalty' as const, made: 2, of: 3, score: 75 }
    expect(drillShareText(6, r, 'https://x/')).toBe('Football Guessr drill #6 · 🎯 2/3 🟩🟩🟩⬜⬜\nhttps://x/')
    expect(drillShareText(6, r, 'https://x/', 1, '🔥 1')).not.toContain('🔥')
    expect(drillShareText(6, r, 'https://x/', 3, '🔥 3-day streak')).toContain('\n🔥 3-day streak\n')
  })
})

import { migrate, recordDrill, streakInfo } from './progress'
describe('daily drill saving', () => {
  it('keeps the first result of a day and its streak', () => {
    let p = recordDrill({ days: {} }, '2026-12-05', { drill: 'penalty', made: 2, of: 3, score: 75 })
    p = recordDrill(p, '2026-12-05', { drill: 'penalty', made: 3, of: 3, score: 100 })
    expect(p.drills?.['2026-12-05'].made).toBe(2) // a second try does not replace the first
    p = recordDrill(p, '2026-12-06', { drill: 'dribble', made: 20, of: 28, score: 70 })
    expect(streakInfo(p.drills ?? {}, '2026-12-06').current).toBe(2)
  })
  it('loads saved drills and drops broken ones', () => {
    const p = migrate({ days: {}, drills: { a: { drill: 'penalty', made: 1, of: 3, score: 30 }, b: { drill: 'golf', made: 1, of: 3, score: 30 }, c: 'x' } })
    expect(Object.keys(p!.drills!)).toEqual(['a'])
    expect(migrate({ days: {} })!.drills).toBeUndefined()
  })
})
