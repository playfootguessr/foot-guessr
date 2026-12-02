import { describe, expect, it } from 'vitest'
import { formatCountdown, hotStreak, msUntilNextDaily, rankFor } from './rank'

describe('rankFor', () => {
  it('uses the share of the maximum', () => {
    expect(rankFor(0, 5500).title).toBe('Rookie')
    expect(rankFor(2474, 5500).title).toBe('Rookie')
    expect(rankFor(2475, 5500).title).toBe('Pundit')
    expect(rankFor(4124, 5500).title).toBe('Pundit')
    expect(rankFor(4125, 5500).title).toBe('Legend')
  })
  it('copes with a zero maximum', () => expect(rankFor(10, 0).title).toBe('Rookie'))
})

describe('countdown', () => {
  it('counts to the next local midnight', () => {
    expect(msUntilNextDaily(new Date(2026, 11, 2, 23, 0, 0))).toBe(3_600_000)
    expect(msUntilNextDaily(new Date(2026, 11, 31, 12, 0, 0))).toBe(12 * 3_600_000)
  })
  it('formats hours, minutes and seconds', () => {
    expect(formatCountdown(3_723_000)).toBe('01:02:03')
    expect(formatCountdown(-5)).toBe('00:00:00')
  })
})

describe('hotStreak', () => {
  it('counts trailing rounds of 700 or more', () => {
    expect(hotStreak([])).toBe(0)
    expect(hotStreak([900, 100, 700, 1000])).toBe(2)
    expect(hotStreak([900, 699])).toBe(0)
  })
})

import { personalBest } from './progress'
describe('personalBest', () => {
  it('takes the highest total, optionally ignoring a day', () => {
    const days = { a: { total: 3000 }, b: { total: 4200 }, c: { total: 100 } }
    expect(personalBest(days)).toBe(4200)
    expect(personalBest(days, 'b')).toBe(3000)
    expect(personalBest({})).toBe(0)
  })
})
