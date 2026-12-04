import { describe, expect, it } from 'vitest'
import { addDrill, attributes, bioOf, careerTotals, seasonStats } from './career-attrs'
import { mustRetire, playSeason, seasonScenarios, startCareer } from './career'

const m = { form: 60, fans: 50, rep: 60 }
describe('attributes', () => {
  it('stay between 20 and 99 at every age', () => {
    for (const age of [16, 20, 25, 30, 38]) for (const v of Object.values(attributes({ position: 'striker', age, potential: 5, meters: { form: 100, fans: 100, rep: 100 } }))) {
      expect(v).toBeGreaterThanOrEqual(20)
      expect(v).toBeLessThanOrEqual(99)
    }
  })
  it('follow the position: a striker shoots, a defender is strong', () => {
    const st = attributes({ position: 'striker', age: 25, potential: 3, meters: m })
    const df = attributes({ position: 'defender', age: 25, potential: 3, meters: m })
    expect(st.shooting).toBeGreaterThan(df.shooting)
    expect(df.physical).toBeGreaterThan(st.physical)
  })
  it('grow when young and pace fades with age', () => {
    const at = (age: number) => attributes({ position: 'midfielder', age, potential: 3, meters: m })
    expect(at(23).dribbling).toBeGreaterThan(at(16).dribbling)
    expect(at(36).pace).toBeLessThan(at(25).pace)
  })
  it('a good record on the pitch raises the matching attribute', () => {
    const base = { position: 'striker', age: 25, potential: 3, meters: m }
    let good = addDrill(undefined, { drill: 'freekick', made: 3, of: 3, score: 100 })
    good = addDrill(good, { drill: 'freekick', made: 3, of: 3, score: 100 })
    good = addDrill(good, { drill: 'freekick', made: 2, of: 3, score: 75 })
    expect(good.freekick).toEqual({ made: 8, of: 9 })
    expect(attributes({ ...base, drills: good }).freekicks).toBeGreaterThan(attributes(base).freekicks)
  })
})

describe('bio and season stats', () => {
  it('the same career gives the same player and the same seasons', () => {
    expect(bioOf('a', 'striker', 3)).toEqual(bioOf('a', 'striker', 3))
    expect(seasonStats('a', 2, 'striker', 20, m, 3)).toEqual(seasonStats('a', 2, 'striker', 20, m, 3))
  })
  it('strikers score more than defenders; only defenders keep clean sheets', () => {
    let st = 0, df = 0
    for (let i = 0; i < 50; i++) {
      st += seasonStats('s' + i, 1, 'striker', 25, m, 3).goals
      df += seasonStats('s' + i, 1, 'defender', 25, m, 3).goals
      expect(seasonStats('s' + i, 1, 'striker', 25, m, 3).cleanSheets).toBe(0)
    }
    expect(st).toBeGreaterThan(df * 3)
  })
  it('form brings more games and a better rating', () => {
    const hot = seasonStats('x', 1, 'midfielder', 25, { form: 95, rep: 80 }, 3)
    const cold = seasonStats('x', 1, 'midfielder', 25, { form: 15, rep: 20 }, 3)
    expect(hot.apps).toBeGreaterThan(cold.apps)
    expect(hot.rating).toBeGreaterThan(cold.rating)
  })
  it('every played season is recorded and adds up', () => {
    let s = startCareer('stats', 'striker')
    while (!mustRetire(s)) {
      const sc = seasonScenarios(s)
      s = playSeason(s, sc, sc.map(() => 0))
    }
    expect(s.history.every((h) => h.stats && h.stats.apps > 0)).toBe(true)
    const tot = careerTotals(s.history)
    expect(tot.apps).toBe(s.history.reduce((n, h) => n + h.stats!.apps, 0))
    expect(tot.rating).toBeGreaterThan(5)
    expect(tot.best).toBeGreaterThanOrEqual(tot.rating)
  })
})
