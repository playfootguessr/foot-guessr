import data from '../data/career.json'
import { createRng, hashSeed } from './rng'

/** Pure money rules for Career mode: market value, contracts, negotiation, capital. Numbers live in career.json (`money`). */
export const cfg = data.money

export type Contract = { clubId: string; years: number; left: number; wage: number; bonus: number; clause: number | null }
export type AssetKind = 'property' | 'business' | 'venture' | 'stake'
export type Asset = { kind: AssetKind; cost: number; value: number; /** A venture pays out once. */ done?: boolean; clubId?: string }
export type DealKind = 'renew' | 'bid' | 'free' | 'auto'
export type AskId = 'wage' | 'bonus' | 'years' | 'clause'
export type InvestId = 'coach' | 'pr' | 'property' | 'business' | 'venture' | 'stake'
export type Profile = { rep: number; form: number; age: number; potential: number }
export type ClubLite = { id: string; tier: number; wage: number }

export const ASKS: AskId[] = ['wage', 'bonus', 'years', 'clause']
export const r1 = (n: number) => Math.round(n * 10) / 10
export const r2 = (n: number) => Math.round(n * 100) / 100
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** What a club would pay for the player today, in millions of euros (0.1 minimum). */
export function marketValue(p: Profile & { left: number }): number {
  const v = cfg.value
  const base = v.base * Math.exp(v.growth * p.rep)
  const youth = p.age < v.youthUntil ? 1 + (v.youthBonus * (p.potential - 1) * (v.youthUntil - p.age)) / (v.youthUntil - 16) : 1
  const decline = p.age > v.declineFrom ? Math.pow(v.decay, p.age - v.declineFrom) : 1
  const form = 1 + (v.formSpread * (p.form - 50)) / 50
  const contract = v.contractFactor[clamp(p.left, 0, v.contractFactor.length - 1)]
  return Math.max(0.1, r1(base * youth * decline * form * contract))
}

/** Wage a club of this level pays for your reputation (before the negotiation). */
export const baseWage = (club: ClubLite, rep: number, wageMult = 1) => club.wage * (1 + rep / 50) * wageMult

export const agentOf = (entourageId: string) => (cfg.agents as Record<string, { cut: number; edge: number }>)[entourageId] ?? { cut: 0.03, edge: 0 }

/** A club's opening offer. `rng` makes the years, wage wobble and clause seeded. */
export function contractFor(p: Profile, club: ClubLite, kind: DealKind, wageMult: number, rng: () => number): Contract {
  const band = p.age <= cfg.youngUntil ? cfg.years.young : p.age >= cfg.oldFrom ? cfg.years.old : cfg.years.prime
  const years = band[0] + Math.floor(rng() * (band[1] - band[0] + 1))
  const [lo, hi] = cfg.wageSpread
  const wage = Math.max(0.05, r2(baseWage(club, p.rep, wageMult) * (lo + (hi - lo) * rng())))
  const mult = kind === 'auto' ? 0 : kind === 'free' ? cfg.freeBonusMult : kind === 'renew' ? cfg.renewBonusMult : 1
  const clauseRoll = rng()
  const value = marketValue({ ...p, left: years })
  const clause = club.tier >= 3 && clauseRoll < cfg.clauseChance ? r1(value * cfg.clauseMult) : null
  return { clubId: club.id, years, left: years, wage, bonus: r2(wage * cfg.bonusShare * mult), clause }
}

/** How much a club wants you, from 0.12 to 0.92: your level against theirs, form, agent, age. */
export function eagerness(p: Profile, tier: number, edge: number, kind: DealKind): number {
  const n = cfg.negotiation
  const drag = p.age > cfg.value.declineFrom + 1 ? n.agePast * (p.age - cfg.value.declineFrom - 1) : 0
  const e = n.base + n.perRep * (p.rep - cfg.tierRep[clamp(tier - 1, 0, 4)]) + n.perForm * (p.form - 50) + edge - drag + (kind === 'renew' ? n.renewLoyalty : 0)
  return clamp(e, n.min, n.max)
}

export type Negotiation = {
  clubId: string
  kind: DealKind
  /** Fee the new club pays your old one (millions of euros); 0 for a renewal or a free transfer. */
  fee: number
  base: Contract
  offer: Contract
  round: number
  asks: AskId[]
  greed: number
  status: 'open' | 'agreed' | 'withdrawn'
  /** What happened on the last ask. */
  last: 'accepted' | 'countered' | 'withdrawn' | null
  /** Eagerness of the club when the negotiation opened. */
  eager: number
}

export const openDeal = (clubId: string, kind: DealKind, fee: number, offer: Contract, eager: number): Negotiation => ({
  clubId, kind, fee, base: offer, offer, round: 0, asks: [], greed: 0, status: 'open', last: null, eager,
})

export const availableAsks = (n: Negotiation): AskId[] =>
  ASKS.filter((a) => !n.asks.includes(a) && !(a === 'clause' && n.offer.clause !== null) && !(a === 'years' && n.offer.years >= cfg.maxYears))

/** Chance the club says yes to this ask right now. Greed stacks: every earlier ask lowers it. */
export const askOdds = (n: Negotiation, ask: AskId): number =>
  clamp(n.eager - cfg.asks[ask].risk - cfg.negotiation.stack * n.asks.length, 0.05, 0.95)

/** "likely", "risky" or "long shot", for the screen. */
export function oddsLabel(p: number): 'likely' | 'risky' | 'longshot' {
  return p >= cfg.negotiation.likely ? 'likely' : p >= cfg.negotiation.risky ? 'risky' : 'longshot'
}

/** Ask for more. The club accepts, counters with a small wage rise, or walks away. Seeded by career seed, season, club and round. */
export function askFor(n: Negotiation, ask: AskId, seed: string, season: number, value: number): Negotiation {
  if (n.status !== 'open' || !availableAsks(n).includes(ask)) return n
  const p = askOdds(n, ask)
  const roll = createRng(hashSeed(`${seed}:neg:${season}:${n.clubId}:${n.round}:${ask}`))()
  const round = n.round + 1
  const asks = [...n.asks, ask]
  const done = (o: Contract, last: Negotiation['last'], greed = n.greed): Negotiation => ({ ...n, offer: o, round, asks, greed, last, status: round >= cfg.negotiation.rounds ? 'agreed' : 'open' })
  if (roll < p) {
    const o = { ...n.offer }
    if (ask === 'wage') o.wage = r2(o.wage * cfg.asks.wage.wage)
    if (ask === 'bonus') o.bonus = r2(o.bonus + o.wage * cfg.asks.bonus.bonus)
    if (ask === 'years') { o.years = Math.min(cfg.maxYears, o.years + cfg.asks.years.years); o.left = o.years }
    if (ask === 'clause') o.clause = r1(value * cfg.clauseMult)
    return done(o, 'accepted', n.greed + (ask === 'wage' || ask === 'bonus' ? 1 : 0))
  }
  if (roll < p + cfg.negotiation.counterBand) return done({ ...n.offer, wage: r2(n.offer.wage * cfg.negotiation.counterWage) }, 'countered')
  return { ...n, round, asks, last: 'withdrawn', status: 'withdrawn' }
}

/** Take the terms on the table. */
export const acceptDeal = (n: Negotiation): Negotiation => (n.status === 'open' ? { ...n, status: 'agreed' } : n)

/** "Let my agent decide": at most one safe ask (more wage when it is likely, else a bonus), then accept. */
export function agentDeal(n: Negotiation, seed: string, season: number, value: number): Negotiation {
  const safe = askOdds(n, 'wage') >= cfg.negotiation.likely ? 'wage' : askOdds(n, 'bonus') >= cfg.negotiation.likely ? 'bonus' : null
  const after = safe && n.round === 0 ? askFor(n, safe, seed, season, value) : n
  return after.status === 'withdrawn' ? after : acceptDeal(after)
}

// ----- Capital -------------------------------------------------------------------------------------------------------

/** Money kept from a gross payment, after the agent's cut. */
export const afterAgent = (gross: number, cut: number) => gross * (1 - cut)
/** What is saved from a season's pay: after the agent's cut and living costs. Never negative. */
export function savedFrom(gross: number, cut: number): number {
  const net = afterAgent(gross, cut)
  return Math.max(0, r2(net - Math.max(cfg.living.floor, net * cfg.living.rate)))
}

export const netWorthOf = (capital: number, assets: readonly Asset[]) => r1(capital + assets.reduce((n, a) => n + a.value, 0))

export type InvestOption = { id: InvestId; cost: number }
/** Everything the player can afford right now. A stake needs a late career. */
export function investOptions(capital: number, age: number, hasStakeClub: boolean): InvestOption[] {
  return (Object.keys(cfg.invest) as InvestId[])
    .filter((id) => id !== 'stake' || (age >= cfg.invest.stake.fromAge && hasStakeClub))
    .map((id) => ({ id, cost: r2(Math.max(cfg.invest[id].min, capital * cfg.invest[id].share)) }))
    .filter((o) => o.cost <= capital)
}

/** Yearly growth of the assets, seeded. A venture pays out once (win, flat or loss); the value never goes below zero. */
export function growAssets(assets: readonly Asset[], seed: string, season: number): Asset[] {
  const rng = createRng(hashSeed(`${seed}:assets:${season}`))
  return assets.map((a) => {
    if (a.kind === 'venture') {
      if (a.done) return a
      const c = cfg.invest.venture
      const roll = rng()
      const mult = roll < c.pWin ? c.win : roll < c.pWin + c.pFlat ? c.flat : c.lose
      return { ...a, value: r2(Math.max(0, a.cost * mult)), done: true }
    }
    const c = cfg.invest[a.kind]
    const wobble = 'var' in c ? (rng() * 2 - 1) * c.var : 0
    return { ...a, value: r2(Math.max(0, a.value * (1 + c.ret + wobble))) }
  })
}
