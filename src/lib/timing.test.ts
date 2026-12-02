import { describe, expect, it } from 'vitest'
import { MAX_BONUS, MAX_ROUND_POINTS, TIME_LIMITS_S, limitMs, roundPoints, timeBonus } from './timing'

describe('timeBonus', () => {
  it('gives the full bonus for an instant, perfect answer', () => expect(timeBonus(1000, 0, 20_000)).toBe(MAX_BONUS))
  it('gives nothing at or after the limit', () => {
    expect(timeBonus(1000, 20_000, 20_000)).toBe(0)
    expect(timeBonus(1000, 90_000, 20_000)).toBe(0)
  })
  it('is curved: half the time left is worth about a third', () => expect(timeBonus(1000, 10_000, 20_000)).toBe(35))
  it('never rewards a wrong answer', () => expect(timeBonus(0, 100, 20_000)).toBe(0))
  it('scales with accuracy', () => expect(timeBonus(500, 0, 20_000)).toBe(50))
  it('has no bonus when the round has no timer', () => expect(timeBonus(1000, 0, null)).toBe(0))
  it('faster is never worth less', () => {
    for (let t = 0; t < 20_000; t += 500) expect(timeBonus(800, t, 20_000)).toBeGreaterThanOrEqual(timeBonus(800, t + 500, 20_000))
  })
})

describe('limits and totals', () => {
  it('every round type has a limit entry, and lineup-reveal has none', () => {
    expect(Object.keys(TIME_LIMITS_S)).toHaveLength(12)
    expect(limitMs('lineup-reveal')).toBeNull()
    expect(limitMs('who-scored')).toBe(10_000)
  })
  it('adds the bonus to the score', () => {
    expect(roundPoints({ score: 1000, bonus: 80 })).toBe(1080)
    expect(roundPoints({ score: 600 })).toBe(600)
    expect(MAX_ROUND_POINTS).toBe(1100)
  })
})