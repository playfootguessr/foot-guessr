import { describe, expect, it } from 'vitest'
import {
  FORMATIONS, ROUNDS, TEAMS, YOU, defaultTactic, divisionTeams, fixtures, keyMatch, leagueSeason, playMatch, positionOf, roundsAfter, type LeagueInput, type Style,
} from './career-league'
import { leagueFor, mustRetire, playSeason, seasonScenarios, startCareer } from './career'

const m = (n: number) => ({ form: n, fans: n, rep: n })
const input = (seed: string, level: number, style: Style = 'balanced', clubId = 'redhill'): LeagueInput => ({
  seed, season: 3, clubId, position: 'striker', tactic: { formation: '4-3-3', style }, chunks: [m(level), m(level), m(level), m(level)], of: 4,
})

describe('the division and its fixtures', () => {
  const teams = divisionTeams('s', 1, 'redhill')
  const rounds = fixtures(teams)
  it('ten teams, everyone plays everyone home and away', () => {
    expect(teams).toHaveLength(TEAMS)
    expect(rounds).toHaveLength(ROUNDS)
    const seen = new Set<string>()
    for (const round of rounds) {
      const playing = round.flat()
      expect(new Set(playing).size).toBe(TEAMS)
      for (const [h, a] of round) seen.add(`${h}-${a}`)
    }
    expect(seen.size).toBe(TEAMS * (TEAMS - 1))
  })
  it('the season ends against the strongest rival', () => {
    const strongest = teams.reduce((b, t, i) => (i > 0 && t.str > teams[b].str ? i : b), 1)
    expect(rounds[ROUNDS - 1].find((p) => p.includes(0))).toContain(strongest)
  })
  it('the moments split the 18 matchdays', () => {
    expect([1, 2, 3, 4].map((n) => roundsAfter(n, 4))).toEqual([4, 9, 13, 18])
  })
})

describe('the simulation', () => {
  it('is seeded, and the table adds up', () => {
    const a = leagueSeason(input('x', 60))
    expect(leagueSeason(input('x', 60)).table).toEqual(a.table)
    expect(a.table.every((r) => r.p === ROUNDS)).toBe(true)
    const pts = a.table.reduce((n, r) => n + r.pts, 0)
    const draws = a.results.flat().filter((x) => x.hg === x.ag).length
    expect(pts).toBe(3 * a.results.flat().length - draws)
    expect(a.table.reduce((n, r) => n + r.gf - r.ga, 0)).toBe(0)
  })
  it('goal events match the score', () => {
    const t = divisionTeams('g', 1, 'redhill')
    t[0].str = 60
    for (let i = 0; i < 30; i++) {
      const x = playMatch('k' + i, t, 0, 3, { position: 'striker', form: 70, tactic: defaultTactic('striker') })
      expect(x.events.filter((e) => e.kind === 'goal' && e.side === 0)).toHaveLength(x.hg)
      expect(x.events.filter((e) => e.kind === 'goal' && e.side === 1)).toHaveLength(x.ag)
    }
  })
  it('a better season finishes higher', () => {
    let good = 0, bad = 0
    for (let i = 0; i < 40; i++) {
      good += positionOf(leagueSeason(input('s' + i, 80)).table)
      bad += positionOf(leagueSeason(input('s' + i, 40)).table)
    }
    expect(good / 40).toBeLessThan(3)
    expect(bad / 40).toBeGreaterThan(6)
  })
  it('going for it pays for a strong side, sitting deep for a weak one', () => {
    const pts = (level: number, style: Style) => {
      let n = 0
      for (let i = 0; i < 60; i++) n += leagueSeason(input('t' + i, level, style)).table.find((r) => r.team === 0)!.pts
      return n
    }
    expect(pts(85, 'attack')).toBeGreaterThan(pts(85, 'defend'))
    expect(pts(30, 'defend')).toBeGreaterThan(pts(30, 'attack'))
  })
  it('the half-time talk only changes the second half, and the live match is the one the table counts', () => {
    const inp = input('h', 60)
    const a = keyMatch(inp, 'attack'), d = keyMatch(inp, 'defend')
    expect(a.events.filter((e) => e.min <= 45)).toEqual(d.events.filter((e) => e.min <= 45))
    const lg = leagueSeason({ ...inp, halftime: 'attack' })
    const counted = lg.results[ROUNDS - 1].find((x) => x.home === 0 || x.away === 0)!
    expect([counted.hg, counted.ag]).toEqual([a.hg, a.ag])
  })
  it('a striker scores some of the goals', () => {
    let you = 0
    const lg = leagueSeason(input('y', 70))
    for (const x of lg.results.flat()) you += x.events.filter((e) => e.kind === 'goal' && e.who === YOU).length
    expect(you).toBeGreaterThan(0)
  })
  it('every formation has a spot for each position and eleven players', () => {
    for (const f of FORMATIONS) {
      expect(f.spots).toHaveLength(11)
      for (const p of ['striker', 'midfielder', 'defender']) expect(f.spots[f.you[p]]).toBeDefined()
    }
  })
})

describe('in a career', () => {
  it('the season record keeps the league, and the title means finishing top', () => {
    let s = startCareer('league', 'striker')
    while (!mustRetire(s)) {
      const sc = seasonScenarios(s)
      const picks = sc.map(() => 0)
      const lg = leagueFor(s, sc, picks)
      s = playSeason(s, sc, picks)
      const last = s.history[s.history.length - 1]
      expect(last.league?.pos).toBe(positionOf(lg.table))
      if (last.trophies.includes('League title')) expect(last.league?.pos).toBe(1)
    }
  })
})
