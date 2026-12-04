import { describe, expect, it } from 'vitest'
import type { Match } from '../types'
import { numberTarget, winningGoalMinute } from './numberTarget'
import { playerOptions } from './options'
import { createRng } from './rng'
import {
  haversineKm,
  scoreChoice,
  scoreGuessScore,
  scoreLineupReveal,
  scoreMapYear,
  scoreNumber,
  scoreOrder,
} from './scoring'

const base = {
  competition: 'FIFA World Cup',
  stage: 'Final',
  year: 2000,
  home: 'A',
  away: 'B',
  afterExtraTime: false,
  penalties: null,
  venue: '',
  city: '',
  country: '',
  lat: 0,
  lng: 0,
  attendance: null,
  lineups: { home: [], away: [] },
  difficulty: 2,
  funFact: '',
} as const

const mk = (over: Partial<Match> & { id: string; date: string }): Match =>
  ({ ...base, score: { home: 1, away: 0 }, winner: 'A', scorers: [], ...over }) as Match

describe('scoreGuessScore', () => {
  const actual = { home: 2, away: 1 }
  it('exact = 1000', () => expect(scoreGuessScore({ home: 2, away: 1 }, actual)).toBe(1000))
  it('right result = 600', () => expect(scoreGuessScore({ home: 1, away: 0 }, actual)).toBe(600))
  it('total one off, wrong result = 300', () =>
    expect(scoreGuessScore({ home: 1, away: 1 }, actual)).toBe(300))
  it('else 0', () => expect(scoreGuessScore({ home: 0, away: 3 }, actual)).toBe(0))
  it('draws count as a result', () =>
    expect(scoreGuessScore({ home: 0, away: 0 }, { home: 2, away: 2 })).toBe(600))
})

describe('scoreNumber', () => {
  it('exact', () => expect(scoreNumber(100, 100)).toBe(1000))
  it('25% off with 35% tolerance', () => expect(scoreNumber(75, 100)).toBe(286))
  it('floors at 0', () => expect(scoreNumber(500, 100)).toBe(0))
})

describe('scoreOrder', () => {
  const ms = [
    mk({ id: 'a', date: '1990-01-01' }),
    mk({ id: 'b', date: '1994-01-01' }),
    mk({ id: 'c', date: '1998-01-01' }),
    mk({ id: 'd', date: '2002-01-01' }),
  ]
  it('perfect = 1000', () => expect(scoreOrder(['a', 'b', 'c', 'd'], ms)).toBe(1000))
  it('250 per correct slot', () => expect(scoreOrder(['a', 'b', 'd', 'c'], ms)).toBe(500))
  it('reversed = 0', () => expect(scoreOrder(['d', 'c', 'b', 'a'], ms)).toBe(0))
})

describe('misc scoring', () => {
  it('choice', () => {
    expect(scoreChoice(true)).toBe(1000)
    expect(scoreChoice(false)).toBe(0)
  })
  it('lineup reveal loses 80 per name', () => {
    expect(scoreLineupReveal(true, 3)).toBe(760)
    expect(scoreLineupReveal(true, 20)).toBe(0)
    expect(scoreLineupReveal(false, 1)).toBe(0)
  })
  it('map-year', () => {
    expect(scoreMapYear(0, 2010, 2010)).toBe(1000)
    expect(scoreMapYear(2500, 1980, 2010)).toBe(0)
    expect(scoreMapYear(1250, 2010, 2010)).toBe(750)
  })
  it('haversine London-Paris ~344km', () => {
    expect(haversineKm(51.5074, -0.1278, 48.8566, 2.3522)).toBeGreaterThan(340)
    expect(haversineKm(51.5074, -0.1278, 48.8566, 2.3522)).toBeLessThan(348)
  })
})

describe('numberTarget', () => {
  const m = mk({
    id: 'x',
    date: '2000-01-01',
    score: { home: 2, away: 1 },
    winner: 'A',
    scorers: [
      { player: 'p1', team: 'A', minute: 10 },
      { player: 'p2', team: 'B', minute: 50 },
      { player: 'p3', team: 'A', minute: 88 },
    ],
  })
  it('finds the winning goal', () => expect(winningGoalMinute(m)).toBe(88))
  it('null for draws', () =>
    expect(winningGoalMinute({ ...m, score: { home: 1, away: 1 }, winner: null })).toBeNull())
  it('null with incomplete scorers', () =>
    expect(winningGoalMinute({ ...m, scorers: m.scorers.slice(0, 2) })).toBeNull())
  it('falls back to attendance, null when nothing', () => {
    const d = { ...m, score: { home: 1, away: 1 }, winner: null, attendance: 5000 }
    expect(numberTarget(d, () => 0)?.kind).toBe('attendance')
    expect(numberTarget({ ...d, attendance: null }, () => 0)).toBeNull()
  })
})

describe('playerOptions', () => {
  const pool = [1, 2, 3].map((i) =>
    mk({
      id: `m${i}`,
      date: `200${i}-01-01`,
      scorers: [{ player: `Player${i}`, team: 'A', minute: i }],
      lineups: { home: [`H${i}`], away: [`W${i}`] },
    }),
  )
  it('has the right answer and unique options', () => {
    const { options, correct } = playerOptions(pool[0], pool, createRng(1))
    expect(correct).toBe('Player1')
    expect(options).toContain(correct)
    expect(new Set(options).size).toBe(options.length)
    expect(options).toHaveLength(4)
  })
})
