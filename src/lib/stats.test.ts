import { describe, expect, it } from 'vitest'
import { DAILY_BADGES, earnedBadges, mergeBadges } from './badges'
import { FREEZE_EVERY, streakWithFreeze, type DayResult } from './progress'
import { dailyStats } from './stats'
import type { RoundType } from '../types'
import { ALL_ROUND_TYPES } from './daily'

const key = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000).toISOString().slice(0, 10)
const run = (...ns: number[]) => Object.fromEntries(ns.map((n) => [key(n), {}]))
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

describe('streakWithFreeze', () => {
  it('matches a plain streak when nothing is missed', () => {
    const s = streakWithFreeze(run(0, 1, 2), key(2))
    expect([s.current, s.best, s.freezeHeld]).toEqual([3, 3, false])
    expect(s.untilFreeze).toBe(4)
  })
  it('earns a freeze after 7 days and holds at most one', () => {
    expect(streakWithFreeze(run(...range(0, 6)), key(6)).freezeHeld).toBe(true)
    const s = streakWithFreeze(run(...range(0, 13)), key(13))
    expect(s.freezeHeld).toBe(true)
    expect(s.current).toBe(14)
    expect(FREEZE_EVERY).toBe(7)
  })
  it('bridges exactly one missed day with a held freeze, then uses it up', () => {
    const s = streakWithFreeze(run(...range(0, 6), 8), key(8))
    expect(s.current).toBe(8)
    expect(s.freezeHeld).toBe(false)
    expect(s.freezeUsed).toEqual([key(7)])
  })
  it('does not bridge two missed days', () => {
    const s = streakWithFreeze(run(...range(0, 6), 9), key(9))
    expect(s.current).toBe(1)
    expect(s.best).toBe(7)
    expect(s.freezeHeld).toBe(true) // still kept for later
  })
  it('does not bridge without a freeze', () => {
    expect(streakWithFreeze(run(0, 1, 3), key(3)).current).toBe(1)
  })
  it('keeps the streak alive while today is not played, and flags the pending freeze', () => {
    const d = run(...range(0, 6))
    expect(streakWithFreeze(d, key(7)).current).toBe(7)
    const pending = streakWithFreeze(d, key(8))
    expect(pending.current).toBe(7)
    expect(pending.freezePending).toBe(true)
    expect(streakWithFreeze(d, key(9)).current).toBe(0)
    expect(streakWithFreeze({}, key(0)).current).toBe(0)
  })
})

const round = (type: RoundType, score: number) => ({ type, matchId: 'x', score })
const day = (total: number, ...rounds: [RoundType, number][]): DayResult => ({ total, squares: '', rounds: rounds.map(([t, s]) => round(t, s)) })

describe('dailyStats', () => {
  const days = {
    [key(0)]: day(3000, ['guess-score', 1000], ['who-scored', 0]),
    [key(1)]: day(4200, ['guess-score', 600], ['map-year', 700]),
  }
  const s = dailyStats(days, key(1))
  it('summarises totals', () => {
    expect([s.played, s.best, s.average]).toEqual([2, 4200, 3600])
    expect(s.streak.current).toBe(2)
  })
  it('lists days newest first with squares', () => {
    expect(s.history.map((h) => h.day)).toEqual([key(1), key(0)])
    expect(s.history[0].squares).toBe('🟨🟩')
  })
  it('averages accuracy per round type, only for types played', () => {
    expect(s.byType.map((b) => b.type).sort()).toEqual(['guess-score', 'map-year', 'who-scored'])
    expect(s.byType.find((b) => b.type === 'guess-score')).toMatchObject({ rounds: 2, accuracy: 0.8 })
  })
  it('handles no history', () => {
    expect(dailyStats({}, key(0))).toMatchObject({ played: 0, best: 0, average: 0, history: [], byType: [] })
  })
})

describe('daily badges', () => {
  it('has unique ids', () => expect(new Set(DAILY_BADGES.map((b) => b.id)).size).toBe(DAILY_BADGES.length))
  it('earns nothing from an empty history', () => expect(earnedBadges({})).toEqual([]))
  it('awards perfect round, high score and all types', () => {
    const all = ALL_ROUND_TYPES.map((t) => [t, 1000] as [RoundType, number])
    const got = earnedBadges({ [key(0)]: day(4100, ...all) })
    expect(got).toEqual(expect.arrayContaining(['perfect-round', 'all-types', 'high-score']))
    expect(got).not.toContain('perfect-10')
  })
  it('awards 10 perfect rounds across days', () => {
    const d = Object.fromEntries(range(0, 1).map((n) => [key(n), day(5000, ...Array.from({ length: 5 }, () => ['guess-score', 1000] as [RoundType, number]))]))
    expect(earnedBadges(d)).toContain('perfect-10')
  })
  it('awards streak badges from the best run', () => {
    const d = Object.fromEntries(range(0, 6).map((n) => [key(n), day(100, ['guess-score', 10])]))
    expect(earnedBadges(d)).toContain('streak-7')
    expect(earnedBadges(d)).not.toContain('streak-30')
  })
  it('merges without removing and reports only new ones', () => {
    const d = { [key(0)]: day(4500, ['guess-score', 1000]) }
    expect(mergeBadges(['streak-7'], d)).toEqual({ all: ['streak-7', 'perfect-round', 'high-score'], fresh: ['perfect-round', 'high-score'] })
  })
})
