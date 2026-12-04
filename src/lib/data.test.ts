import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { images, matches } from './data'
import { ROUNDS_PER_DAY, isEligible, pickDaily } from './daily'

describe('matches.json integrity', () => {
  it('has unique ids', () => {
    expect(new Set(matches.map((m) => m.id)).size).toBe(matches.length)
  })

  it.each(matches.map((m) => [m.id, m] as const))('%s is internally consistent', (_id, m) => {
    expect(m.date.slice(0, 4)).toBe(String(m.year))
    expect(m.lat).toBeGreaterThanOrEqual(-90)
    expect(m.lat).toBeLessThanOrEqual(90)
    expect(m.lng).toBeGreaterThanOrEqual(-180)
    expect(m.lng).toBeLessThanOrEqual(180)
    expect([1, 2, 3]).toContain(m.difficulty)
    // every goal in normal/extra time is listed with its minute
    expect(m.scorers.length).toBe(m.score.home + m.score.away)
    for (const s of m.scorers) expect([m.home, m.away]).toContain(s.team)
    // winner matches the score, or the shoot-out when level
    if (m.score.home !== m.score.away) {
      expect(m.winner).toBe(m.score.home > m.score.away ? m.home : m.away)
    } else if (m.penalties) {
      expect(m.winner).toBe(m.penalties.home > m.penalties.away ? m.home : m.away)
      expect(m.afterExtraTime).toBe(true)
    }
    // lineups are all-or-nothing, 11 a side
    const { home, away } = m.lineups
    expect(home.length === 0 && away.length === 0 ? true : home.length === 11 && away.length === 11).toBe(true)
    expect(m.funFact.length).toBeGreaterThan(0)
  })

  it('covers all five competition families', () => {
    const comps = matches.map((m) => m.competition)
    for (const c of ['FIFA World Cup', 'UEFA European Championship', 'Africa Cup of Nations', 'Copa América']) {
      expect(comps).toContain(c)
    }
    expect(comps.some((c) => /European Cup|Champions League/.test(c))).toBe(true)
  })

  it('every image points at a real match and carries a full credit', () => {
    const ids = new Set(matches.map((m) => m.id))
    for (const i of images) {
      expect(ids.has(i.matchId)).toBe(true)
      expect(i.file).toMatch(/^\/images\/img-\d+\.(jpg|png|webp)$/)
      expect(i.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
      expect(i.author.length).toBeGreaterThan(0)
      expect(i.license).toMatch(/^(CC BY|CC0|Public domain)/)
      expect(['stadium', 'crowd', 'trophy', 'lineup', 'action']).toContain(i.subject)
    }
    expect(images.length).toBeGreaterThanOrEqual(20)
  })

  it('image files exist on disk', () => {
    for (const i of images) expect(existsSync(join(process.cwd(), 'public', i.file))).toBe(true)
  })

  it('has enough photo coverage for each photo round', () => {
    for (const type of ['map-year', 'which-final', 'name-stadium'] as const) {
      expect(matches.filter((m) => isEligible(type, m, images)).length).toBeGreaterThanOrEqual(8)
    }
  })
})

describe('daily picker on real data', () => {
  it('builds a valid daily set for a year of dates', () => {
    for (let d = 0; d < 365; d++) {
      const key = new Date(Date.UTC(2026, 10, 7 + d)).toISOString().slice(0, 10)
      const qs = pickDaily(key, { matches, images })
      expect(qs).toHaveLength(ROUNDS_PER_DAY)
      for (const q of qs) {
        const primary = matches.find((m) => m.id === q.matchId)!
        expect(isEligible(q.type, primary, images)).toBe(true)
      }
    }
  })
})
