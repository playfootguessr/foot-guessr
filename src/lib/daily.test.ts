import { describe, expect, it } from 'vitest'
import type { Match, MatchImage } from '../types'
import { MIN_SCORE_ROUNDS, PHOTO_TYPES, SCORE_TYPES, dateKey, dayNumber, pickDaily } from './daily'
import { createRng, hashSeed, shuffle } from './rng'

function makeMatch(i: number): Match {
  return {
    id: `m${i}`,
    competition: 'FIFA World Cup',
    stage: 'Final',
    date: `${1950 + i}-07-01`,
    year: 1950 + i,
    home: 'A',
    away: 'B',
    score: { home: 1, away: 0 },
    afterExtraTime: false,
    penalties: null,
    winner: 'A',
    scorers: [{ player: 'P', team: 'A', minute: 10 }],
    venue: 'V',
    city: 'C',
    country: 'X',
    lat: 0,
    lng: 0,
    attendance: 50000,
    lineups: { home: ['a'], away: ['b'] },
    difficulty: ((i % 3) + 1) as 1 | 2 | 3,
    funFact: '',
  }
}

const matches = Array.from({ length: 30 }, (_, i) => makeMatch(i))
const images: MatchImage[] = matches.slice(0, 20).map((m, i) => ({
  id: `img${i}`,
  matchId: m.id,
  file: '',
  subject: 'stadium',
  sourceUrl: '',
  author: '',
  license: 'CC0',
}))

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = createRng(hashSeed('x'))
    const b = createRng(hashSeed('x'))
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  it('shuffle keeps all items', () => {
    expect(shuffle([1, 2, 3, 4], createRng(1)).sort()).toEqual([1, 2, 3, 4])
  })
})

describe('pickDaily', () => {
  it('returns the same set for the same date', () => {
    expect(pickDaily('2026-11-07', { matches, images })).toEqual(
      pickDaily('2026-11-07', { matches, images }),
    )
  })

  it('obeys the daily rules across many days', () => {
    for (let d = 1; d <= 100; d++) {
      const qs = pickDaily(`2027-01-${d}`, { matches, images })
      expect(qs).toHaveLength(5)
      expect(new Set(qs.map((q) => q.type)).size).toBe(5)
      expect(qs.filter((q) => PHOTO_TYPES.has(q.type)).length).toBeLessThanOrEqual(3)
      const easy = qs.filter(
        (q) => matches.find((m) => m.id === q.matchId)!.difficulty === 1,
      )
      expect(easy.length).toBeLessThanOrEqual(1)
      const order = qs.find((q) => q.type === 'order-these')
      if (order) expect(new Set(order.matchIds).size).toBe(4)
    }
  })

  it('has at least 3 score/scorer rounds on 60 consecutive days', () => {
    const start = Date.UTC(2026, 11, 2)
    for (let d = 0; d < 60; d++) {
      const key = dateKey(new Date(start + d * 86_400_000 + 12 * 3_600_000))
      const qs = pickDaily(key, { matches, images })
      expect(qs.filter((q) => SCORE_TYPES.has(q.type)).length).toBeGreaterThanOrEqual(MIN_SCORE_ROUNDS)
      expect(qs.some((q) => q.type.startsWith('transfer'))).toBe(false)
    }
  })

  it('throws when content is insufficient', () => {
    expect(() => pickDaily('x', { matches: matches.slice(0, 2), images: [] })).toThrow()
  })
})

describe('dates', () => {
  it('formats local date keys', () => {
    expect(dateKey(new Date(2026, 10, 7))).toBe('2026-11-07')
  })
  it('numbers days from launch', () => {
    expect(dayNumber('2026-11-30')).toBe(1)
    expect(dayNumber('2026-12-01')).toBe(2)
  })
})
