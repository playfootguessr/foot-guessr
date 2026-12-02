import { describe, expect, it } from 'vitest'
import type { Match } from '../types'
import { hotFrom, isHotMatch } from './leagues'
import { practiceQuestion } from './practice'

const m = (id: string, date: string) =>
  ({
    id, competition: 'X', stage: 'S', date, year: +date.slice(0, 4), home: 'A', away: 'B',
    score: { home: 1, away: 0 }, afterExtraTime: false, penalties: null, winner: 'A',
    scorers: [{ player: 'P', team: 'A', minute: 5 }], venue: '', city: '', country: '', lat: 0, lng: 0,
    attendance: null, lineups: { home: [], away: [] }, difficulty: 2, funFact: '',
  }) as Match

describe('hot now filter', () => {
  const now = new Date(2026, 11, 2)
  it('window starts 4 months back', () => expect(hotFrom(now)).toBe('2026-08-02'))
  it('keeps recent, drops old and future', () => {
    expect(isHotMatch(m('a', '2026-11-04'), now)).toBe(true)
    expect(isHotMatch(m('b', '2026-08-01'), now)).toBe(false)
    expect(isHotMatch(m('c', '2027-01-01'), now)).toBe(false)
  })
  it('practice honours it and Daily is unaffected', () => {
    const pool = [m('a', '2026-11-04'), m('b', '2020-01-01')]
    for (let i = 0; i < 20; i++) {
      const q = practiceQuestion(() => i / 20, { matches: pool, images: [], types: ['guess-score'], hot: true, now })
      expect(q?.matchId).toBe('a')
    }
  })
})
