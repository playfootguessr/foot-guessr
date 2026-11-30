import { describe, expect, it } from 'vitest'
import { images, matches } from './data'
import { dayNumber } from './daily'
import { competitionGroup, competitionGroups, practiceQuestion } from './practice'
import { streakInfo } from './progress'
import { distinctVenues } from './options'
import { createRng } from './rng'
import { haversineKm } from './scoring'
import { shareText, squareFor } from './share'

const days = (...keys: string[]) => Object.fromEntries(keys.map((k) => [k, {}]))

describe('streakInfo', () => {
  it('is 0 with no plays', () => expect(streakInfo({}, '2026-11-07')).toEqual({ current: 0, best: 0 }))
  it('counts consecutive days ending today', () =>
    expect(streakInfo(days('2026-11-05', '2026-11-06', '2026-11-07'), '2026-11-07')).toEqual({ current: 3, best: 3 }))
  it('keeps the streak alive until the end of the next day', () =>
    expect(streakInfo(days('2026-11-05', '2026-11-06'), '2026-11-07').current).toBe(2))
  it('breaks after a missed day but remembers the best', () =>
    expect(streakInfo(days('2026-11-01', '2026-11-02', '2026-11-03', '2026-11-06'), '2026-11-07')).toEqual({ current: 1, best: 3 }))
  it('works across month and year boundaries', () =>
    expect(streakInfo(days('2026-12-31', '2027-01-01'), '2027-01-01').current).toBe(2))
})

describe('share text', () => {
  it('colours squares by score', () => {
    expect(squareFor(1000)).toBe('🟩')
    expect(squareFor(700)).toBe('🟩')
    expect(squareFor(699)).toBe('🟨')
    expect(squareFor(300)).toBe('🟨')
    expect(squareFor(0)).toBe('🟥')
  })
  it('matches the format in the brief', () => {
    expect(shareText(42, 3870, [900, 500, 1000, 100, 1000], 'https://x.test/')).toBe(
      'Football Guessr #42 · 3,870/5,500 🟩🟨🟩🟥🟩\nhttps://x.test/',
    )
  })
})

describe('practice', () => {
  it('groups European Cup and Champions League together', () => {
    expect(competitionGroups(matches)).toHaveLength(10)
    expect(competitionGroup(matches.find((m) => m.competition === 'European Cup')!)).toBe(
      competitionGroup(matches.find((m) => m.competition === 'UEFA Champions League')!),
    )
  })
  it('honours round-type and competition filters', () => {
    const rng = createRng(7)
    for (let i = 0; i < 100; i++) {
      const q = practiceQuestion(rng, { matches, images, types: ['guess-score'], competitions: ['Copa América'] })!
      expect(q.type).toBe('guess-score')
      expect(matches.find((m) => m.id === q.matchId)!.competition).toBe('Copa América')
    }
  })
  it('returns null when nothing fits (order-these needs 4 matches in the pool)', () => {
    expect(practiceQuestion(createRng(1), { matches: matches.slice(0, 2), images, types: ['order-these'] })).toBeNull()
  })
})

describe('distinctVenues', () => {
  it('never offers the correct stadium (or the same one twice)', () => {
    for (const target of matches) {
      const opts = distinctVenues(target, matches, 3, createRng(3))
      expect(opts).toHaveLength(3)
      for (const o of opts) expect(haversineKm(o.lat, o.lng, target.lat, target.lng)).toBeGreaterThanOrEqual(1)
    }
  })
})

describe('daily numbering', () => {
  it('launch day is #1', () => expect(dayNumber('2026-11-07')).toBe(1))
})
