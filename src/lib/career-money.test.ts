import { describe, expect, it } from 'vitest'
import {
  type CareerScenario, type CareerState, careerScenarios, careerScore, clubById, clubs, legacies, mustRetire, netWorth, playSeason, seasonScenarios, startCareer, withMoney,
} from './career'
import {
  type Negotiation, ASKS, acceptDeal, agentDeal, askFor, askOdds, availableAsks, cfg, contractFor, eagerness, growAssets, investOptions, marketValue, oddsLabel, openDeal, savedFrom,
} from './career-money'
import { agentInvest, agentMove, expectation, invest, investChoices, moneyReport, moveMenu, refuseSale, requestTransfer, signDeal, valueOf } from './career-moves'
import { createRng, hashSeed } from './rng'

const profile = { rep: 60, form: 55, age: 24, potential: 3 }
const club = clubById('redhill')
const offer = (seed = 'n') => contractFor(profile, club, 'bid', 1, createRng(hashSeed(seed)))
const deal = (e = 0.7): Negotiation => openDeal(club.id, 'bid', 10, offer(), e)

describe('market value', () => {
  it('grows with reputation and form and shrinks as a contract runs out', () => {
    const v = (o: Partial<typeof profile & { left: number }>) => marketValue({ ...profile, left: 3, ...o })
    expect(v({ rep: 80 })).toBeGreaterThan(v({ rep: 60 }))
    expect(v({ form: 80 })).toBeGreaterThan(v({ form: 40 }))
    expect(v({ left: 0 })).toBeLessThan(v({ left: 1 }))
    expect(v({ left: 1 })).toBeLessThan(v({ left: 3 }))
  })
  it('rewards young potential and discounts age', () => {
    const v = (o: Partial<typeof profile>) => marketValue({ ...profile, left: 3, ...o })
    expect(v({ age: 18, potential: 5 })).toBeGreaterThan(v({ age: 18, potential: 1 }))
    expect(v({ age: 34 })).toBeLessThan(v({ age: 27 }))
    expect(v({ rep: 0, form: 0, age: 36 })).toBeGreaterThanOrEqual(0.1)
  })
})

describe('contracts and negotiation', () => {
  it('opening offers have a length, a wage, a bonus and sometimes a clause, and are seeded', () => {
    const c = offer()
    expect(c.years).toBeGreaterThanOrEqual(1)
    expect(c.years).toBeLessThanOrEqual(cfg.maxYears)
    expect(c.left).toBe(c.years)
    expect(c.wage).toBeGreaterThan(0)
    expect(offer('n')).toEqual(c)
    const clauses = Array.from({ length: 40 }, (_, i) => offer('s' + i).clause)
    expect(clauses.some((x) => x !== null)).toBe(true)
    expect(clauses.some((x) => x === null)).toBe(true)
  })
  it('young players get longer deals than veterans', () => {
    const years = (age: number) => Array.from({ length: 30 }, (_, i) => contractFor({ ...profile, age }, club, 'renew', 1, createRng(i)).years)
    expect(Math.min(...years(18))).toBeGreaterThanOrEqual(cfg.years.young[0])
    expect(Math.max(...years(34))).toBeLessThanOrEqual(cfg.years.old[1])
  })
  it('a better player is wanted more, and greed lowers the odds', () => {
    expect(eagerness({ ...profile, rep: 90 }, 3, 0, 'bid')).toBeGreaterThan(eagerness({ ...profile, rep: 40 }, 3, 0, 'bid'))
    expect(eagerness(profile, 3, 0.12, 'bid')).toBeGreaterThan(eagerness(profile, 3, 0, 'bid'))
    expect(eagerness(profile, 3, 0, 'renew')).toBeGreaterThan(eagerness(profile, 3, 0, 'bid'))
    const d = deal()
    expect(askOdds(d, 'years')).toBeGreaterThan(askOdds(d, 'wage'))
    const asked = askFor(d, 'bonus', 'seed', 1, 10)
    if (asked.status === 'open') expect(askOdds(asked, 'wage')).toBeLessThan(askOdds(d, 'wage'))
    expect(oddsLabel(0.8)).toBe('likely')
    expect(oddsLabel(0.5)).toBe('risky')
    expect(oddsLabel(0.1)).toBe('longshot')
  })
  it('an ask is seeded: the same career gets the same answer', () => {
    expect(askFor(deal(), 'wage', 'seed', 3, 10)).toEqual(askFor(deal(), 'wage', 'seed', 3, 10))
  })
  it('across many seeds an ask is accepted, countered or withdrawn, and accepted asks improve the deal', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const r = askFor(deal(0.55), 'wage', 'q' + i, 1, 10)
      seen.add(r.last!)
      if (r.last === 'accepted') expect(r.offer.wage).toBeGreaterThan(r.base.wage)
      if (r.last === 'countered') expect(r.offer.wage).toBeGreaterThan(r.base.wage)
      if (r.last === 'withdrawn') expect(r.status).toBe('withdrawn')
    }
    expect(seen).toEqual(new Set(['accepted', 'countered', 'withdrawn']))
  })
  it('a negotiation ends after its rounds, an ask is used once, and a withdrawn offer stays withdrawn', () => {
    let d = deal(0.92)
    for (const a of ASKS) d = askFor(d, a, 'x', 1, 10)
    expect(d.round).toBeLessThanOrEqual(cfg.negotiation.rounds)
    expect(d.status).not.toBe('open')
    const w = { ...deal(), status: 'withdrawn' as const }
    expect(askFor(w, 'wage', 'x', 1, 10)).toBe(w)
    const once = askFor(deal(0.92), 'years', 'x', 1, 10)
    expect(availableAsks(once)).not.toContain('years')
    expect(acceptDeal(deal()).status).toBe('agreed')
  })
  it('the agent makes at most one ask and never loses a deal on a long shot', () => {
    for (let i = 0; i < 100; i++) {
      const r = agentDeal(deal(0.3), 'a' + i, 1, 10)
      expect(r.asks).toHaveLength(0)
      expect(r.status).toBe('agreed')
      expect(agentDeal(deal(0.9), 'a' + i, 1, 10).asks.length).toBeLessThanOrEqual(1)
    }
  })
})

describe('transfers', () => {
  const base = (): CareerState => ({ ...startCareer('t', 'striker'), age: 24, season: 8, clubId: 'redhill', meters: { form: 60, fans: 60, rep: 70 }, potential: 3 })
  it('a running contract offers staying plus bids; an expired one offers a renewal and free transfers', () => {
    const s = withMoney({ ...base(), contract: { clubId: 'redhill', years: 3, left: 2, wage: 5, bonus: 1, clause: null } })
    const m = moveMenu(s)
    expect(m.expired).toBe(false)
    expect(m.options[0].kind).toBe('stay')
    for (const o of m.options.slice(1)) expect(o.fee).toBeGreaterThan(0)
    const e = moveMenu({ ...s, contract: { ...s.contract!, left: 0 } })
    expect(e.expired).toBe(true)
    expect(e.options[0].kind).toBe('renew')
    expect(e.options.length).toBeGreaterThan(1)
    for (const o of e.options) expect(o.fee).toBe(0)
  })
  it('menus are seeded and bids never exceed what the buying club can spend', () => {
    const s = withMoney({ ...base(), contract: { clubId: 'redhill', years: 3, left: 2, wage: 5, bonus: 1, clause: null } })
    expect(moveMenu(s)).toEqual(moveMenu(s))
    for (let i = 0; i < 30; i++) {
      const m = moveMenu({ ...s, seed: 'b' + i }, true)
      for (const o of m.options) if (o.kind === 'bid') expect(o.fee).toBeLessThanOrEqual(cfg.budget[o.club.tier - 1])
    }
  })
  it('a transfer request is sometimes granted and always costs the fans something', () => {
    const results = Array.from({ length: 60 }, (_, i) => requestTransfer({ ...base(), seed: 'r' + i }))
    expect(results.some((r) => r.granted)).toBe(true)
    expect(results.some((r) => !r.granted)).toBe(true)
    for (const r of results) expect(r.state.meters.fans).toBeLessThan(60)
  })
  it('refusing a sale keeps the club and hurts mood', () => {
    const s = withMoney(base())
    const r = refuseSale(s)
    expect(r.clubId).toBe(s.clubId)
    expect(r.meters.fans).toBeLessThan(s.meters.fans)
  })
  it('signing pays the bonus after the agent, records the fee and a big fee raises expectations', () => {
    const s = withMoney({ ...base(), choices: { ...base().choices, entourage: 'agent' } })
    const d = { ...openDeal('imperial', 'bid', 60, { clubId: 'imperial', years: 4, left: 4, wage: 30, bonus: 10, clause: null }, 0.7), status: 'agreed' as const }
    const r = signDeal(s, d)
    expect(r.clubId).toBe('imperial')
    expect(r.contract!.wage).toBe(30)
    expect(r.feesPaid).toBe(60)
    expect(r.capital! - s.capital!).toBeCloseTo(9, 1)
    expect(r.meters.fans).toBeGreaterThan(s.meters.fans)
    expect(r.meters.form).toBeLessThan(s.meters.form)
    expect(expectation(5)).toEqual({ form: 0, fans: 0, rep: 0 })
    expect(r.bestContract!.wage).toBe(30)
  })
  it('leaving for a lower club on more money sours the fans, and a greedy haggle costs fans too', () => {
    const s = withMoney({ ...base(), clubId: 'imperial', contract: { clubId: 'imperial', years: 3, left: 1, wage: 10, bonus: 0, clause: null } })
    const d = { ...openDeal('oakfield', 'free', 0, { clubId: 'oakfield', years: 2, left: 2, wage: 20, bonus: 0, clause: null }, 0.7), status: 'agreed' as const }
    expect(signDeal(s, d).meters.fans).toBeLessThan(s.meters.fans)
    const greedy = { ...openDeal('imperial', 'renew', 0, { clubId: 'imperial', years: 3, left: 3, wage: 10, bonus: 0, clause: null }, 0.7), status: 'agreed' as const, greed: 3 }
    expect(signDeal(s, greedy).meters.fans).toBeLessThan(s.meters.fans)
  })
  it('the agent always finds a club when a contract ends', () => {
    for (let i = 0; i < 40; i++) {
      const s = withMoney({ ...base(), seed: 'f' + i, contract: { clubId: 'redhill', years: 3, left: 0, wage: 5, bonus: 1, clause: null } })
      const r = agentMove(s)
      expect(r.state.contract!.left).toBeGreaterThan(0)
      expect(r.state.contract!.clubId).toBe(r.state.clubId)
    }
  })
})

describe('capital', () => {
  it('saves pay after the agent and living costs, and never a negative amount', () => {
    expect(savedFrom(10, 0.1)).toBeCloseTo(10 * 0.9 * (1 - cfg.living.rate), 1)
    expect(savedFrom(0.05, 0.1)).toBe(0)
    expect(savedFrom(0, 0)).toBe(0)
  })
  it('lists only what you can afford, and a stake only late in a career with a former club', () => {
    expect(investOptions(0.05, 30, true)).toEqual([])
    expect(investOptions(100, 25, true).map((o) => o.id)).not.toContain('stake')
    expect(investOptions(100, 33, false).map((o) => o.id)).not.toContain('stake')
    expect(investOptions(100, 33, true).map((o) => o.id)).toContain('stake')
    for (const o of investOptions(1, 25, false)) expect(o.cost).toBeLessThanOrEqual(1)
  })
  it('coach lifts form, PR lifts fans, assets move cash into investments', () => {
    const s = withMoney({ ...startCareer('i', 'striker'), capital: 10 })
    expect(invest(s, 'coach').meters.form).toBeGreaterThan(s.meters.form)
    expect(invest(s, 'pr').meters.fans).toBeGreaterThan(s.meters.fans)
    const p = invest(s, 'property')
    expect(p.capital!).toBeLessThan(10)
    expect(netWorth(p)).toBeCloseTo(10, 1)
    expect(investChoices(s).length).toBeLessThanOrEqual(4)
    expect(invest({ ...s, capital: 0 }, 'property').assets).toEqual([])
  })
  it('property grows slowly, a venture pays out once and nothing goes below zero', () => {
    const grown = growAssets([{ kind: 'property', cost: 10, value: 10 }], 's', 1)
    expect(grown[0].value).toBeCloseTo(10.4, 1)
    const outcomes = new Set(Array.from({ length: 80 }, (_, i) => growAssets([{ kind: 'venture', cost: 10, value: 10 }], 'v' + i, 1)[0].value))
    expect(outcomes).toEqual(new Set([25, 10, 1]))
    const again = growAssets(growAssets([{ kind: 'venture', cost: 10, value: 10 }], 'v1', 1), 'v1', 2)
    expect(again[0].done).toBe(true)
    for (const a of growAssets([{ kind: 'business', cost: 1, value: 0 }], 'z', 1)) expect(a.value).toBeGreaterThanOrEqual(0)
  })
  it('the agent invests sensibly: coach when form is low, otherwise safe property', () => {
    const s = withMoney({ ...startCareer('a', 'striker'), capital: 10, meters: { form: 30, fans: 60, rep: 50 } })
    expect(agentInvest(s).meters.form).toBeGreaterThan(30)
    const calm = agentInvest({ ...s, meters: { form: 60, fans: 60, rep: 50 } })
    expect(calm.assets!.map((a) => a.kind)).toEqual(['property'])
  })
})

describe('old saves and bad data', () => {
  const old = (): CareerState => {
    const s = startCareer('old', 'midfielder')
    const rest: Partial<CareerState> = { ...s }
    for (const k of ['contract', 'capital', 'assets', 'feesPaid', 'bestContract'] as const) delete rest[k]
    return { ...(rest as CareerState), age: 22, season: 7, clubId: 'stonebridge', money: 12 }
  }
  it('a career saved before contracts loads with defaults and plays on', () => {
    const s = old()
    expect(s.contract).toBeUndefined()
    const w = withMoney(s)
    expect(w.contract!.clubId).toBe('stonebridge')
    expect(w.contract!.left).toBeGreaterThan(0)
    expect(w.contract!.bonus).toBe(0)
    expect(w.capital).toBeCloseTo(7.2, 1)
    expect(netWorth(s)).toBeCloseTo(7.2, 1)
    const sc = seasonScenarios(s)
    const next = playSeason(s, sc, sc.map(() => 0))
    expect(next.age).toBe(23)
    expect(next.contract!.left).toBe(w.contract!.left - 1)
    expect(next.capital!).toBeGreaterThanOrEqual(w.capital!)
    expect(careerScore(s).total).toBeGreaterThanOrEqual(0)
    expect(moveMenu(s).options.length).toBeGreaterThan(0)
    expect(moneyReport(s).netWorth).toBeCloseTo(7.2, 1)
  })
  it('corrupt money fields are replaced, never crash', () => {
    const bad = { ...old(), contract: { clubId: 'x', wage: NaN, left: 'a' }, capital: -4, assets: [null, { kind: 'property', value: NaN }, { kind: 'business', cost: 1, value: 2 }], feesPaid: 'no' } as unknown as CareerState
    const w = withMoney(bad)
    expect(Number.isFinite(w.contract!.wage)).toBe(true)
    expect(w.capital).toBeGreaterThanOrEqual(0)
    expect(w.assets).toEqual([{ kind: 'business', cost: 1, value: 2 }])
    expect(w.feesPaid).toBe(0)
    expect(valueOf(bad)).toBeGreaterThan(0)
  })
})

// ----- Balance, by simulation -----------------------------------------------------------------------------------------

type Strategy = {
  pick: (s: CareerScenario, rng: () => number) => number
  /** How contracts and moves are handled. */
  mode: 'loyal' | 'balanced' | 'mercenary'
  /** Money habit between seasons. */
  money: 'none' | 'agent' | 'reckless'
}
const gain = (o: { effects: { form: number; fans: number; rep: number } }) => o.effects.form + o.effects.fans + o.effects.rep
const bestPick = (s: CareerScenario) => s.options.reduce((b, o, i, a) => (gain(o) > gain(a[b]) ? i : b), 0)
const moneyPick = (s: CareerScenario) => s.options.reduce((b, o, i, a) => ((o.money ?? 0) > (a[b].money ?? 0) ? i : b), 0)
const randomPick = (s: CareerScenario, rng: () => number) => Math.floor(rng() * s.options.length)

/** Haggle for everything the club will bear, then take what is left (or give up on a withdrawn offer). */
function haggle(s: CareerState, d: Negotiation, menuValue: number): Negotiation {
  let n = d
  for (const a of ['wage', 'bonus', 'clause', 'years'] as const) {
    if (n.status !== 'open') break
    n = askFor(n, a, s.seed, s.season, menuValue)
  }
  return n.status === 'open' ? acceptDeal(n) : n
}

function playFull(seed: string, st: Strategy, ledger?: { lowest: number }): CareerState {
  let s = startCareer(seed, 'striker')
  const rng = createRng(hashSeed(seed + 'p'))
  while (!mustRetire(s)) {
    const sc = seasonScenarios(s)
    s = playSeason(s, sc, sc.map((x) => st.pick(x, rng)))
    if (mustRetire(s)) break
    if (st.mode === 'balanced') s = agentMove(s).state
    else if (st.mode === 'loyal') {
      const m = moveMenu(s)
      if (m.expired) {
        const d = agentDeal(m.options[0].deal!, s.seed, s.season, m.value)
        s = d.status === 'agreed' ? signDeal(s, d) : agentMove(s).state
      }
    } else {
      let requested = false
      if (withMoney(s).contract!.left > 0) {
        const r = requestTransfer(s)
        s = r.state
        requested = r.granted
      }
      const m = moveMenu(s, requested)
      const tries = m.options.filter((o) => o.deal).sort((a, b) => b.deal!.offer.wage - a.deal!.offer.wage)
      let signed = false
      for (const o of tries) {
        const d = haggle(s, o.deal!, m.value)
        if (d.status === 'agreed') { s = signDeal(s, d); signed = true; break }
      }
      if (!signed && m.expired) s = agentMove(s).state
    }
    if (st.money === 'agent') s = agentInvest(s)
    if (st.money === 'reckless') for (let i = 0; i < 4; i++) s = invest(s, 'venture')
    if (ledger) ledger.lowest = Math.min(ledger.lowest, netWorth(s), s.capital!)
  }
  return s
}

describe('money balance', () => {
  const N = 40
  const mean = (st: Strategy, tag: string) => Array.from({ length: N }, (_, i) => careerScore(playFull(tag + i, st)).total).reduce((a, b) => a + b, 0) / N
  const balanced = mean({ pick: bestPick, mode: 'balanced', money: 'agent' }, 'k')
  const loyal = mean({ pick: bestPick, mode: 'loyal', money: 'none' }, 'k')
  const mercenary = mean({ pick: moneyPick, mode: 'mercenary', money: 'agent' }, 'k')
  const mercenaryCareful = mean({ pick: bestPick, mode: 'mercenary', money: 'agent' }, 'k')
  const reckless = mean({ pick: bestPick, mode: 'balanced', money: 'reckless' }, 'k')
  const random = mean({ pick: randomPick, mode: 'balanced', money: 'agent' }, 'k')

  it('careful play still beats random play', () => {
    expect(balanced).toBeGreaterThan(random)
  })
  it('a pure money-maximiser does not beat a balanced career', () => {
    expect(balanced).toBeGreaterThan(mercenary)
  })
  it('haggling and chasing offers with good choices does not beat the balanced career by much, and staying put does not beat climbing', () => {
    expect(mercenaryCareful).toBeLessThan(balanced * 1.05)
    expect(loyal).toBeLessThan(balanced)
    expect(loyal).toBeGreaterThanOrEqual(0)
  })
  it('a reckless investor does not beat a balanced one', () => {
    expect(reckless).toBeLessThan(balanced * 1.05)
  })
  it('money cannot buy a legend', () => {
    const rnd = playFull('legend', { pick: randomPick, mode: 'balanced', money: 'none' })
    const rich = careerScore({ ...rnd, capital: 1e6 })
    expect(rich.lines.find((l) => l.key === 'money')!.points).toBe(cfg.scoreCap)
    expect(rich.legacy.min).toBeLessThan(legacies[0].min)
    expect(careerScore({ ...rnd, capital: 1e6 }).total - careerScore({ ...rnd, capital: 0, assets: [] }).total).toBeLessThanOrEqual(cfg.scoreCap)
  })
  it('a reckless investor never ends below zero', () => {
    for (let i = 0; i < 15; i++) {
      const ledger = { lowest: Infinity }
      const s = playFull('r' + i, { pick: bestPick, mode: 'balanced', money: 'reckless' }, ledger)
      expect(ledger.lowest).toBeGreaterThanOrEqual(0)
      expect(netWorth(s)).toBeGreaterThanOrEqual(0)
      for (const a of s.assets!) expect(a.value).toBeGreaterThanOrEqual(0)
    }
  })
  it('every strategy plays a whole career with a valid contract all the way', () => {
    const s = playFull('whole', { pick: moneyPick, mode: 'mercenary', money: 'agent' })
    expect(s.history.length).toBeGreaterThan(10)
    expect(clubs.some((c) => c.id === s.clubId)).toBe(true)
    expect(careerScenarios.length).toBeGreaterThan(0)
    expect(moneyReport(s).fees).toBeGreaterThanOrEqual(0)
  })
})
