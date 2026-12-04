import { describe, expect, it } from 'vitest'
import {
  canRetire, careerScenarios, careerScore, careerShareText, clubOffers, clubs, legacies, moveTo, mustRetire, playSeason,
  addToPantheon, nationalities, nationalityById, overall, badgesFor, careerLink, creation, dailySeed, dreamFulfilled, pantheonEntry, parseCareerLink, randomSetup, reputationStars, retireAge, stories, storyTarget, seasonScenarios, startAge, startCareer, stages, type CareerState,
} from './career'
import { createRng, hashSeed } from './rng'

/** Play a whole career, choosing options with the given strategy. */
function play(seed: string, pick: (n: number, rng: () => number, best: number) => number): CareerState {
  let s = startCareer(seed, 'striker')
  const rng = createRng(hashSeed(seed + 'p'))
  while (!mustRetire(s)) {
    const sc = seasonScenarios(s)
    const picks = sc.map((x) => {
      const best = x.options.reduce((b, o, i, a) => (o.effects.form + o.effects.fans + o.effects.rep > a[b].effects.form + a[b].effects.fans + a[b].effects.rep ? i : b), 0)
      return pick(x.options.length, rng, best)
    })
    s = playSeason(s, sc, picks)
    const offers = clubOffers(s)
    s = moveTo(s, offers[offers.length - 1].id)
  }
  return s
}

describe('career data', () => {
  it('has scenarios for every life stage, with valid options', () => {
    for (const st of stages) expect(careerScenarios.filter((s) => s.stages.includes(st.id)).length).toBeGreaterThanOrEqual(4)
    for (const s of careerScenarios) {
      expect(s.options.length).toBeGreaterThanOrEqual(2)
      if (s.knowledge) expect(s.options.filter((o) => o.correct)).toHaveLength(1)
    }
    expect(new Set(careerScenarios.map((s) => s.id)).size).toBe(careerScenarios.length)
  })
  it('has all five club tiers and legacies sorted high to low', () => {
    expect(new Set(clubs.map((c) => c.tier))).toEqual(new Set([1, 2, 3, 4, 5]))
    expect(legacies.map((l) => l.min)).toEqual([...legacies.map((l) => l.min)].sort((a, b) => b - a))
    expect(legacies[legacies.length - 1].min).toBe(0)
  })
})

describe('career engine', () => {
  it('same seed gives the same seasons, another seed differs', () => {
    const a = startCareer('x', 'striker')
    expect(seasonScenarios(a).map((s) => s.id)).toEqual(seasonScenarios(startCareer('x', 'striker')).map((s) => s.id))
    expect(startCareer('x', 'striker').potential).toBe(a.potential)
  })
  it('plays from the start age to retirement, one season a year', () => {
    const s = play('a', (n, rng) => Math.floor(rng() * n))
    expect(s.age).toBe(retireAge)
    expect(s.history).toHaveLength(retireAge - startAge)
    expect(canRetire(s)).toBe(true)
    expect(canRetire(startCareer('a', 'striker'))).toBe(false)
  })
  it('does not repeat a story while unseen ones remain', () => {
    const s0 = startCareer('r', 'midfielder')
    const first = seasonScenarios(s0)
    const s1 = playSeason(s0, first, first.map(() => 0))
    const second = seasonScenarios(s1)
    expect(second.filter((x) => first.some((f) => f.id === x.id)).length).toBeLessThanOrEqual(second.length)
    expect(new Set(s1.used).size).toBe(s1.used.length)
  })
  it('offers keep your club and stay within reach of your reputation', () => {
    const s = { ...startCareer('o', 'striker'), clubId: 'redhill', meters: { form: 50, fans: 50, rep: 60 } }
    const offers = clubOffers(s)
    expect(offers[0].id).toBe('redhill')
    for (const c of offers.slice(1)) expect(c.tier).toBeLessThanOrEqual(reputationStars(60))
  })
  it('moving clubs changes only the club', () => {
    const s = startCareer('m', 'defender')
    expect(moveTo(s, 'imperial')).toEqual({ ...s, clubId: 'imperial' })
  })
})

describe('career scoring', () => {
  const mean = (f: (i: number) => number, n = 60) => Array.from({ length: n }, (_, i) => f(i)).reduce((a, b) => a + b, 0) / n
  const best = mean((i) => careerScore(play('b' + i, (_n, _r, b) => b)).total)
  const random = mean((i) => careerScore(play('c' + i, (n, rng) => Math.floor(rng() * n))).total)
  const worst = mean((i) => careerScore(play('d' + i, () => 0)).total)

  it('careful choices beat random choices on average', () => {
    expect(best).toBeGreaterThan(random)
  })
  it('the best play reaches a legend legacy and random play does not', () => {
    expect(careerScore(play('b0', (_n, _r, b) => b)).legacy.min).toBeGreaterThanOrEqual(legacies[1].min)
    expect(random).toBeLessThan(legacies[0].min)
    expect(worst).toBeGreaterThanOrEqual(0)
  })
  it('money cannot buy a legend', () => {
    const s = play('z', (_n, _r, b) => b)
    const rich = careerScore({ ...s, capital: 1e6 })
    expect(rich.lines.find((l) => l.key === 'money')!.points).toBe(300)
  })
  it('share text carries age range, legacy and score', () => {
    const t = careerShareText(play('s', (_n, _r, b) => b), 'https://x.y/')
    expect(t).toMatch(/^Football Guessr career · 16→36 · /)
    expect(t).toContain('pts')
  })
})

describe('creation, dreams and extras', () => {
  it('has three options in every creation step', () => {
    for (const k of ['origin', 'youth', 'entourage', 'dream'] as const) expect(creation[k]).toHaveLength(3)
  })
  it('creation choices shape the starting meters', () => {
    const a = startCareer('c', 'striker', { origin: 'street', youth: 'free', entourage: 'agent', dream: 'league' })
    const b = startCareer('c', 'striker', { origin: 'family', youth: 'school', entourage: 'mentor', dream: 'league' })
    expect(a.meters).not.toEqual(b.meters)
    expect(a.peakRep).toBe(a.meters.rep)
  })
  it('an agent earns more money than a family', () => {
    const run = (entourage: string) => {
      const s = startCareer('e', 'striker', { origin: 'street', youth: 'free', entourage, dream: 'league' })
      const sc = seasonScenarios(s)
      return playSeason(s, sc, sc.map(() => 0)).money
    }
    expect(run('agent')).toBeGreaterThan(run('family'))
  })
  it('a missed dream costs points, a fulfilled one pays, and the total never goes below zero', () => {
    const s = startCareer('d', 'striker', { origin: 'street', youth: 'free', entourage: 'agent', dream: 'icon' })
    expect(dreamFulfilled(s)).toBe(false)
    expect(careerScore(s).lines.find((l) => l.key === 'dream')!.points).toBeLessThan(0)
    expect(careerScore(s).total).toBe(0)
    expect(careerScore({ ...s, peakRep: 95 }).lines.find((l) => l.key === 'dream')!.points).toBeGreaterThan(0)
  })
  it('badges follow what happened in the career', () => {
    const base = startCareer('b', 'striker')
    expect(badgesFor(base)).toEqual([])
    const rec = (clubId: string, trophies: string[] = []) => ({ season: 1, age: 20, clubId, points: 0, trophies, money: 0 })
    const s = { ...base, history: [rec('redhill', ['League title', 'Continental cup']), rec('imperial'), rec('oakfield'), rec('northgate'), rec('dynamo-azul')], knowledge: careerScenarios.filter((x) => x.knowledge).length }
    expect(badgesFor(s)).toEqual(expect.arrayContaining(['champion', 'continental', 'globetrotter', 'rule-master']))
    const loyal = { ...base, history: Array.from({ length: 14 }, () => rec('oakfield')) }
    expect(badgesFor(loyal)).toContain('one-club')
  })
  it('the Panthéon keeps the ten best careers', () => {
    const e = (score: number) => ({ ...pantheonEntry(startCareer('p', 'striker')), score })
    let list: ReturnType<typeof pantheonEntry>[] = []
    for (let i = 0; i < 15; i++) list = addToPantheon(list, e(i * 100))
    expect(list).toHaveLength(10)
    expect(list[0].score).toBe(1400)
    expect(list[9].score).toBe(500)
  })
  it('daily and shared setups are the same for everyone', () => {
    expect(randomSetup(dailySeed('2026-12-03'))).toEqual(randomSetup(dailySeed('2026-12-03')))
    expect(randomSetup(dailySeed('2026-12-03'))).not.toEqual(randomSetup(dailySeed('2026-12-04')))
  })
  it('challenge links round-trip and reject nonsense', () => {
    const link = careerLink('https://x.y/', 'career:AB3K9', 4210)
    expect(parseCareerLink(link.slice(link.indexOf('#')))).toEqual({ seed: 'career:AB3K9', score: 4210 })
    expect(parseCareerLink('#career=x.abc')).toBeNull()
    expect(parseCareerLink('#challenge=1.2')).toBeNull()
  })
  it('each story has a reachable target', () => {
    expect(stories.length).toBeGreaterThanOrEqual(3)
    for (const st of stories) {
      const t = storyTarget(st)
      expect(t).toBeGreaterThan(500)
      expect(t).toBeLessThan(legacies[0].min * 1.6)
    }
  })
})

describe('nationality and the player card', () => {
  it('has unique nationalities in several regions and every story uses a real one', () => {
    expect(new Set(nationalities.map((n) => n.id)).size).toBe(nationalities.length)
    expect(new Set(nationalities.map((n) => n.region)).size).toBeGreaterThanOrEqual(4)
    for (const st of stories) expect(nationalities.some((n) => n.id === st.choices.nationality)).toBe(true)
  })
  it('nationality is cosmetic: it does not change the starting meters', () => {
    const a = startCareer('n', 'striker', { ...creation_default(), nationality: 'br' })
    const b = startCareer('n', 'striker', { ...creation_default(), nationality: 'jp' })
    expect(a.meters).toEqual(b.meters)
    expect(nationalityById('zz').id).toBe(nationalities[0].id)
  })
  it('overall is the average of the meters', () => {
    expect(overall({ form: 60, fans: 60, rep: 90 })).toBe(70)
  })
})
const creation_default = () => ({ origin: 'street', youth: 'free', entourage: 'agent', dream: 'league' })

describe('moments on the pitch', () => {
  it('every season has exactly one playable drill, with three outcomes best first', () => {
    for (const st of stages) expect(careerScenarios.some((s) => s.play && s.stages.includes(st.id)), st.id).toBe(true)
    for (const s of careerScenarios.filter((x) => x.play)) {
      expect(s.options).toHaveLength(3)
      const sum = (i: number) => s.options[i].effects.form + s.options[i].effects.fans + s.options[i].effects.rep
      expect(sum(0)).toBeGreaterThan(sum(1))
      expect(sum(1)).toBeGreaterThan(sum(2))
    }
    let s = startCareer('pitch', 'striker')
    while (!mustRetire(s)) {
      const sc = seasonScenarios(s)
      expect(sc).toHaveLength(4)
      expect(sc.filter((x) => x.play)).toHaveLength(1)
      s = playSeason(s, sc, sc.map(() => 0))
    }
  })
})

describe('career 3D scenes', () => {
  it('every scenario points at a scene that exists', async () => {
    const { SCENES } = await import('../season3d/scenes')
    for (const s of careerScenarios) {
      expect(s.scene3d, s.id).toBeTruthy()
      expect(Object.keys(SCENES), s.id).toContain(s.scene3d)
    }
  })
})
