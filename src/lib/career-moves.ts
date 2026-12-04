import { clubById, clubs, creation, reputationStars, withMoney, type CareerState, type Club } from './career'
import {
  type Asset, type InvestId, type InvestOption, type Negotiation, agentDeal, agentOf, afterAgent, cfg, contractFor, eagerness, investOptions, marketValue, netWorthOf, openDeal, r1, r2,
} from './career-money'
import { t } from './i18n'
import { createRng, hashSeed, shuffle } from './rng'
import { apply } from './season'

/** Contract decisions between seasons, and what the player does with their money. Pure and seeded: the same career gets the same offers. */

export type MoveKind = 'stay' | 'renew' | 'bid' | 'free'
export type MoveOption = {
  kind: MoveKind
  club: Club
  /** Fee the new club pays yours, millions of euros. */
  fee: number
  /** The club has accepted this bid and wants you to go. */
  pushed: boolean
  deal: Negotiation | null
}
export type MoveMenu = { expired: boolean; value: number; options: MoveOption[]; pushed: MoveOption | null }

const profile = (s: CareerState) => ({ rep: s.meters.rep, form: s.meters.form, age: s.age, potential: s.potential })
const wageMult = (s: CareerState) => creation.entourage.find((e) => e.id === s.choices.entourage)?.wageMult ?? 1
const edge = (s: CareerState) => agentOf(s.choices.entourage).edge

/** What a club would pay for you today. */
export const valueOf = (state: CareerState): number => {
  const s = withMoney(state)
  return marketValue({ ...profile(s), left: s.contract!.left })
}

/** Clubs within reach of your reputation, other than your own. */
const reachable = (s: CareerState): Club[] => {
  const cap = reputationStars(s.meters.rep)
  return clubs.filter((c) => c.id !== s.clubId && c.tier <= cap && c.tier >= cap - 1)
}

/**
 * Who wants you next. Contract running: stay, plus the bids clubs made for you (only the ones your club would accept, or any when you
 * asked to leave or a release clause is in your deal). Contract over: renew, or sign for another club on a free transfer.
 */
export function moveMenu(state: CareerState, requested = false): MoveMenu {
  const s = withMoney(state)
  const c = s.contract!
  const rng = createRng(hashSeed(`${s.seed}:moves:${s.season}`))
  const me = clubById(s.clubId)
  const value = marketValue({ ...profile(s), left: c.left })
  const others = shuffle(reachable(s), rng)
  const deal = (club: Club, kind: 'renew' | 'bid' | 'free', fee: number) =>
    openDeal(club.id, kind, fee, contractFor(profile(s), club, kind, wageMult(s), rng), eagerness(profile(s), club.tier, edge(s), kind))

  if (c.left <= 0) {
    const options: MoveOption[] = [
      { kind: 'renew', club: me, fee: 0, pushed: false, deal: deal(me, 'renew', 0) },
      ...others.slice(0, cfg.bids.count).map((club): MoveOption => ({ kind: 'free', club, fee: 0, pushed: false, deal: deal(club, 'free', 0) })),
    ]
    return { expired: true, value, options, pushed: null }
  }

  const options: MoveOption[] = [{ kind: 'stay', club: me, fee: 0, pushed: false, deal: null }]
  for (const club of others.slice(0, cfg.bids.count)) {
    const budget = cfg.budget[club.tier - 1]
    const asked = r1(value * (cfg.bids.low + cfg.bids.spread * rng()))
    const fee = c.clause !== null ? c.clause : asked
    if (fee > budget) continue
    const sells = requested || c.clause !== null || fee >= value * cfg.bids.sellRatio
    if (!sells) continue
    const pushed = !requested && c.clause === null && (fee >= value * cfg.bids.pushRatio || s.meters.form <= cfg.bids.pushForm)
    options.push({ kind: 'bid', club, fee, pushed, deal: deal(club, 'bid', fee) })
  }
  return { expired: false, value, options, pushed: options.find((o) => o.pushed) ?? null }
}

/** The player hands in a transfer request: it may be granted (fans resent it) or refused (the dressing room cools). */
export function requestTransfer(state: CareerState): { state: CareerState; granted: boolean } {
  const s = withMoney(state)
  const roll = createRng(hashSeed(`${s.seed}:request:${s.season}`))()
  const p = Math.max(0.1, Math.min(0.9, cfg.request.base - cfg.request.perLeft * (s.contract!.left - 1) + (s.meters.form >= 60 ? 0.1 : 0)))
  const granted = roll < p
  return { granted, state: { ...s, meters: apply(s.meters, { form: 0, fans: granted ? cfg.request.fans : cfg.request.denied, rep: 0 }) } }
}

/** Refusing a sale keeps you at your club, with a sulking dressing room. */
export const refuseSale = (state: CareerState): CareerState => {
  const s = withMoney(state)
  return { ...s, meters: apply(s.meters, { form: cfg.refuse.form, fans: cfg.refuse.fans, rep: 0 }) }
}

/** What a big fee does to the shirt: fans get excited, you feel the weight. */
export const expectation = (fee: number) => ({
  form: 0 - Math.min(cfg.expect.maxForm, Math.floor(fee / cfg.expect.feePerForm)),
  fans: Math.min(cfg.expect.maxFans, Math.floor(fee / cfg.expect.feePerFans)),
  rep: 0,
})

/** Signs an agreed deal: the club, the contract, the signing bonus (after the agent's cut), the fee paid for you and what it does to the fans. */
export function signDeal(state: CareerState, n: Negotiation): CareerState {
  const s = withMoney(state)
  const from = clubById(s.clubId)
  const to = clubById(n.clubId)
  const cut = agentOf(s.choices.entourage).cut
  const moved = to.id !== from.id
  const sour = moved && to.tier < from.tier && n.offer.wage > (s.contract?.wage ?? 0) ? cfg.sour.fans : 0
  const greed = Math.max(0, n.greed - 1) * cfg.greedFans
  const fx = n.fee > 0 ? expectation(n.fee) : { form: 0, fans: 0, rep: 0 }
  const meters = apply(s.meters, { form: fx.form, fans: fx.fans + sour + greed, rep: 0 })
  const best = s.bestContract && s.bestContract.wage >= n.offer.wage ? s.bestContract : { clubId: to.id, wage: n.offer.wage }
  return {
    ...s,
    clubId: to.id,
    contract: { ...n.offer },
    meters,
    money: r2(s.money + n.offer.bonus),
    capital: r2(s.capital! + afterAgent(n.offer.bonus, cut)),
    feesPaid: r1(s.feesPaid! + n.fee),
    bestContract: best,
  }
}

/**
 * "Let my agent decide": climbs to the best club that wants you (a higher level than yours), on safe terms; otherwise renews, takes the
 * bid your club pushed on you, or stays. If a deal falls through the agent tries the next club, and finally finds you one.
 */
export function agentMove(state: CareerState, requested = false): { state: CareerState; deal: Negotiation | null } {
  const menu = moveMenu(state, requested)
  const s = withMoney(state)
  const tier = clubById(s.clubId).tier
  const tryDeals = (list: MoveOption[]) => {
    for (const o of list) {
      const done = agentDeal(o.deal!, s.seed, s.season, menu.value)
      if (done.status === 'agreed') return done
    }
    return null
  }
  const climb = menu.options.filter((o) => o.deal && o.club.tier > tier).sort((a, b) => b.club.tier - a.club.tier)
  if (menu.expired) {
    const list = [...menu.options].sort((a, b) => b.club.tier - a.club.tier || (a.kind === 'renew' ? -1 : 1))
    const done = tryDeals(list)
    if (done) return { state: signDeal(s, done), deal: done }
    const club = clubById('oakfield')
    const fallback = openDeal(club.id, 'free', 0, contractFor(profile(s), club, 'free', wageMult(s), createRng(hashSeed(`${s.seed}:fallback:${s.season}`))), 0.5)
    return { state: signDeal(s, { ...fallback, status: 'agreed' }), deal: fallback }
  }
  const done = tryDeals(climb)
  if (done) return { state: signDeal(s, done), deal: done }
  if (menu.pushed) {
    const pushed = tryDeals([menu.pushed])
    if (pushed) return { state: signDeal(s, pushed), deal: pushed }
    return { state: refuseSale(s), deal: null }
  }
  return { state: s, deal: null }
}

// ----- Capital -------------------------------------------------------------------------------------------------------

const hasStakeClub = (s: CareerState) => s.history.some((h) => h.clubId !== s.clubId && clubById(h.clubId).tier >= 2)

/** Everything the player can afford to do with their cash now. */
export const investMenu = (state: CareerState): InvestOption[] => {
  const s = withMoney(state)
  return investOptions(s.capital!, s.age, hasStakeClub(s))
}

/** Up to four clear choices: boost the weaker meter, a safe property, a risky venture and (late) a stake in a former club. */
export function investChoices(state: CareerState): InvestOption[] {
  const s = withMoney(state)
  const all = investMenu(s)
  const boost: InvestId = s.meters.form <= s.meters.fans ? 'coach' : 'pr'
  return (['stake', boost, 'property', 'venture'] as InvestId[]).flatMap((id) => all.filter((o) => o.id === id)).slice(0, 4)
}

export function invest(state: CareerState, id: InvestId): CareerState {
  const s = withMoney(state)
  const opt = investMenu(s).find((o) => o.id === id)
  if (!opt) return s
  const capital = r2(s.capital! - opt.cost)
  if (id === 'coach') return { ...s, capital, meters: apply(s.meters, { form: cfg.invest.coach.form, fans: 0, rep: 0 }) }
  if (id === 'pr') return { ...s, capital, meters: apply(s.meters, { form: 0, fans: cfg.invest.pr.fans, rep: 0 }) }
  const asset: Asset = { kind: id, cost: opt.cost, value: opt.cost }
  if (id === 'stake') {
    const former = [...s.history].reverse().find((h) => h.clubId !== s.clubId && clubById(h.clubId).tier >= 2)
    asset.clubId = former?.clubId
    return { ...s, capital, assets: [...s.assets!, asset], meters: apply(s.meters, { form: 0, fans: cfg.invest.stake.fans, rep: 0 }) }
  }
  return { ...s, capital, assets: [...s.assets!, asset] }
}

/** "Let my agent decide": a coach when form is low, PR when fans are low, else a safe property while investments stay under half of the wealth. */
export function agentInvest(state: CareerState): CareerState {
  const s = withMoney(state)
  const ids = new Set(investMenu(s).map((o) => o.id))
  if (s.meters.form < 45 && ids.has('coach')) return invest(s, 'coach')
  if (s.meters.fans < 45 && ids.has('pr')) return invest(s, 'pr')
  const total = netWorthOf(s.capital!, s.assets!)
  const held = total - s.capital!
  if (ids.has('property') && held < total / 2) return invest(s, 'property')
  return s
}

/** The end-of-career money report. */
export function moneyReport(state: CareerState): { earned: number; fees: number; best: { clubId: string; wage: number }; netWorth: number } {
  const s = withMoney(state)
  return { earned: r1(s.money), fees: s.feesPaid!, best: s.bestContract!, netWorth: netWorthOf(s.capital!, s.assets!) }
}

// ----- Words (translated through t() where they are shown) ------------------------------------------------------------

export const INVEST_TEXT: Record<InvestId, { label: string; blurb: string }> = {
  coach: { label: 'Personal coach', blurb: 'Sharper form next season.' },
  pr: { label: 'PR team', blurb: 'The fans warm to you.' },
  property: { label: 'Property', blurb: 'Slow and safe: a small return every year.' },
  business: { label: 'Business', blurb: 'A better return, with a little risk.' },
  venture: { label: 'Risky venture', blurb: 'It could multiply your money or lose almost all of it.' },
  stake: { label: 'Stake in a former club', blurb: 'A steady return, and the fans love it.' },
}
export const ASK_TEXT: Record<'wage' | 'bonus' | 'years' | 'clause', string> = {
  wage: 'Ask for a higher wage',
  bonus: 'Ask for a bigger signing bonus',
  years: 'Ask for a longer deal',
  clause: 'Ask for a release clause',
}
export const ODDS_TEXT = { likely: 'Likely', risky: 'Risky', longshot: 'Long shot' } as const

/** Millions of euros, with two decimals below one million. */
export const money = (n: number) => t('{n} M€', { n: n < 1 ? n.toFixed(2) : n.toFixed(1) })
