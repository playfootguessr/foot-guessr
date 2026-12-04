import data from '../data/career.json'
import { apply, positions, type Effects, type Meters } from './season'
import { createRng, hashSeed, shuffle } from './rng'
import type { Drill } from './pitch'
import { seasonStats, type DrillRecord, type SeasonStats } from './career-attrs'
import { type LeagueSummary, type Style, type Tactic, defaultTactic, leagueSeason, positionOf, summary } from './career-league'
import { type Asset, type Contract, agentOf, cfg as moneyCfg, contractFor, growAssets, netWorthOf, r1, savedFrom } from './career-money'

export type CareerOption = { text: string; effects: Effects; result: string; correct?: boolean; /** Money in millions of euros. */ money?: number }
export type CareerScenario = { id: string; stages: string[]; month: string; scene: string; /** Id of a 3D scene in src/season3d, when there is one. */ scene3d?: string; title: string; text: string; knowledge?: string; /** A playable 3D drill (src/pitch): the options are its outcomes, best first, and the drill's result picks one. */ play?: Drill; options: CareerOption[] }
export type Club = { id: string; name: string; tier: number; wage: number }
export type CreationOption = { id: string; label: string; emoji: string; blurb: string; effects: Effects; wageMult?: number }
export type Dream = { id: string; label: string; emoji: string; blurb: string; goal: 'league' | 'elite' | 'icon' }
/** `id` is also the file name of the flag in public/flags (an ISO code, or gb-eng for England). */
export type Nationality = { id: string; name: string; region: string }
export type Choices = { nationality?: string; origin: string; youth: string; entourage: string; dream: string }
export type Story = { id: string; name: string; emoji: string; blurb: string; seed: string; position: string; choices: Choices; target: number }
export type Stage = { id: string; from: number; to: number; label: string }
export type Legacy = { min: number; label: string; emoji: string; text: string }

export const careerScenarios = data.scenarios as CareerScenario[]
export const clubs = data.clubs as Club[]
export const stages = data.stages as Stage[]
export const legacies = data.legacy as Legacy[]
export const creation = data.creation as { origin: CreationOption[]; youth: CreationOption[]; entourage: CreationOption[]; dream: Dream[] }
export const stories = data.stories as Story[]
export const nationalities = data.nationalities as Nationality[]
export const nationalityById = (id?: string): Nationality => nationalities.find((n) => n.id === id) ?? nationalities[0]
/** One overall number for the player card: the average of the three meters. */
export const overall = (m: Meters) => Math.round((m.form + m.fans + m.rep) / 3)
export const dreamBonus = data.dreamBonus
export const dreamPenalty = data.dreamPenalty
export const { startAge, retireAge, minRetireAge, scenariosPerSeason } = data

export type SeasonRecord = { season: number; age: number; clubId: string; points: number; trophies: string[]; money: number; /** Appearances, goals, assists... (careers saved before have none). */ stats?: SeasonStats; /** Where the club finished in its division. */ league?: LeagueSummary }
export type CareerState = {
  seed: string
  position: string
  choices: Choices
  /** How the career was started: your own, today's shared one, or a story to beat. */
  mode?: 'free' | 'daily' | 'story'
  storyId?: string
  /** Highest respect reached, for the "icon" dream. */
  peakRep: number
  /** 1 (late bloomer) to 5 (wonderkid): speeds up growth while young. */
  potential: number
  age: number
  season: number
  clubId: string
  meters: Meters
  /** Millions of euros earned so far. */
  money: number
  /** Scenario ids already seen, so a career rarely repeats a story. */
  used: string[]
  knowledge: number
  history: SeasonRecord[]
  /** Money layer (see career-money.ts). Careers saved before it existed have none of these: `withMoney` fills them in. */
  contract?: Contract
  /** Cash in hand, millions of euros: what is left of the pay after the agent's cut and living costs. */
  capital?: number
  assets?: Asset[]
  /** Transfer fees paid for you, millions of euros. */
  feesPaid?: number
  bestContract?: { clubId: string; wage: number }
  /** Goals and defenders beaten in the moments on the pitch: they shape the attributes (career-attrs.ts). */
  drills?: DrillRecord
  /** The formation and mentality picked on the tactics board (see career-league.ts). */
  tactic?: Tactic
}

export const clubById = (id: string): Club => clubs.find((c) => c.id === id) ?? clubs[0]
export const stageFor = (age: number): Stage => stages.find((s) => age >= s.from && age <= s.to) ?? stages[stages.length - 1]
/** One to five stars. */
export const reputationStars = (rep: number) => Math.max(1, Math.min(5, 1 + Math.floor(rep / 22)))

const pick = <T extends { id: string }>(list: readonly T[], id: string): T => list.find((x) => x.id === id) ?? list[0]
export const defaultChoices = (): Choices => ({ nationality: nationalities[0].id, origin: creation.origin[0].id, youth: creation.youth[0].id, entourage: creation.entourage[0].id, dream: creation.dream[0].id })

/** A whole creation (position and choices) drawn from a seed: used for the daily and shared careers. */
export function randomSetup(seed: string): { position: string; choices: Choices } {
  const rng = createRng(hashSeed(`${seed}:setup`))
  const any = <T,>(l: readonly T[]) => l[Math.floor(rng() * l.length)]
  return {
    position: any(positions).id,
    choices: { nationality: any(nationalities).id, origin: any(creation.origin).id, youth: any(creation.youth).id, entourage: any(creation.entourage).id, dream: any(creation.dream).id },
  }
}

/** The player as the money rules see them. */
const profileOf = (s: CareerState) => ({ rep: s.meters.rep, form: s.meters.form, age: s.age, potential: s.potential })
const wageMultOf = (s: CareerState) => pick(creation.entourage, s.choices.entourage).wageMult ?? 1

/** The club's standard offer with no signing bonus: used when a contract is missing or has run out and the player made no choice. */
const autoContract = (s: CareerState): Contract =>
  contractFor(profileOf(s), clubById(s.clubId), 'auto', wageMultOf(s), createRng(hashSeed(`${s.seed}:auto:${s.season}:${s.clubId}`)))

/**
 * Fills in the money layer with sensible defaults, so careers saved before contracts existed (and moves made with `moveTo`) keep working:
 * a contract that does not match the club is replaced by that club's standard offer; cash starts at 60% of the old earnings.
 * A contract with no seasons left is kept as it is: it is the player's cue to renew or move.
 */
export function withMoney(state: CareerState): CareerState {
  const num = (n: unknown, d: number) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : d)
  const c = state.contract
  const valid = !!c && c.clubId === state.clubId && Number.isFinite(c.wage) && c.wage >= 0 && Number.isFinite(c.left) && c.left >= 0
  const contract = valid ? c! : autoContract(state)
  const best = state.bestContract && Number.isFinite(state.bestContract.wage) ? state.bestContract : { clubId: contract.clubId, wage: contract.wage }
  return {
    ...state,
    contract,
    capital: num(state.capital, r1(num(state.money, 0) * 0.6)),
    assets: Array.isArray(state.assets) ? state.assets.filter((a) => a && Number.isFinite(a.value) && a.value >= 0) : [],
    feesPaid: num(state.feesPaid, 0),
    bestContract: contract.wage > best.wage ? { clubId: contract.clubId, wage: contract.wage } : best,
  }
}

/** Cash plus what the investments are worth. Careers saved before the money layer use 60% of their earnings. */
export const netWorth = (state: CareerState): number => (state.capital === undefined ? r1(state.money * 0.6) : netWorthOf(state.capital, state.assets ?? []))

export function startCareer(seed: string, positionId: string, choices: Choices = defaultChoices(), clubId = 'harbour-youth', mode: CareerState['mode'] = 'free', storyId?: string): CareerState {
  const pos = positions.find((p) => p.id === positionId) ?? positions[0]
  const rng = createRng(hashSeed(`${seed}:potential`))
  const meters = [pick(creation.origin, choices.origin), pick(creation.youth, choices.youth), pick(creation.entourage, choices.entourage)].reduce((m, o) => apply(m, o.effects), { ...pos.start })
  return withMoney({
    seed, position: pos.id, choices, mode, storyId, peakRep: meters.rep, potential: 1 + Math.floor(rng() * 5), age: startAge, season: 1, clubId,
    meters, money: 0, used: [], knowledge: 0, history: [], capital: 0, assets: [], feesPaid: 0,
  })
}

/** The season's scenarios: right life stage, unseen first, chosen by the career seed so a replay or a friend gets the same ones. */
export function seasonScenarios(state: CareerState): CareerScenario[] {
  const rng = createRng(hashSeed(`${state.seed}:season:${state.season}`))
  const stage = stageFor(state.age).id
  const fits = careerScenarios.filter((s) => s.stages.includes(stage))
  const fresh = fits.filter((s) => !state.used.includes(s.id))
  const pool = [...shuffle(fresh, rng), ...shuffle(fits.filter((s) => state.used.includes(s.id)), rng)]
  const picked = pool.slice(0, scenariosPerSeason)
  // Every season has exactly one moment on the pitch (a penalty, a free kick or a run), placed among the others.
  const plays = picked.filter((s) => s.play)
  if (plays.length === 1) return picked
  const play = plays[0] ?? pool.find((s) => s.play)
  if (!play) return picked
  const out = pool.filter((s) => !s.play).slice(0, scenariosPerSeason - 1)
  out.splice(Math.floor(rng() * scenariosPerSeason), 0, play)
  return out
}

export type SeasonOutcome = { points: number; trophies: string[]; money: number }

/** What a season is worth, from its final meters and the club's level. */
export function seasonOutcome(meters: Meters, club: Club, extraMoney = 0, wageMult = 1, wage?: number, leaguePos?: number): SeasonOutcome {
  const total = meters.form + meters.fans + meters.rep
  const points = Math.round(Math.max(0, total - 90) * (1 + (club.tier - 1) * 0.3) * 0.3)
  const trophies: string[] = []
  // with a simulated league, the title is finishing top of the table; without one, a great season wins it
  if (club.tier >= 3 && (leaguePos !== undefined ? leaguePos === 1 : total >= 235)) trophies.push('League title')
  if (club.tier >= 4 && total >= 262) trophies.push('Continental cup')
  const money = Math.round(((wage ?? club.wage * (1 + meters.rep / 50) * wageMult) + extraMoney) * 100) / 100
  return { points, trophies, money }
}

const regress = (n: number) => Math.round(50 + (n - 50) * 0.6)

/** Play one season: apply the picks, bank the outcome, age the player and ease the meters back towards 50. */
/** The meters after each moment of the season: each one sets the team's strength for its stretch of matchdays. */
export function meterSteps(start: Meters, scenarios: readonly CareerScenario[], picks: readonly number[]): Meters[] {
  const out: Meters[] = []
  let m = start
  scenarios.forEach((s, i) => {
    const o = s.options[picks[i]]
    if (o) m = apply(m, o.effects)
    if (i < picks.length) out.push(m)
  })
  return out
}

/** The season's league so far (or whole), from the moments played. */
export function leagueFor(state: CareerState, scenarios: readonly CareerScenario[], picks: readonly number[], opts: { holdFinal?: boolean; halftime?: Style } = {}) {
  return leagueSeason({
    seed: state.seed, season: state.season, clubId: state.clubId, position: state.position, tactic: state.tactic ?? defaultTactic(state.position),
    chunks: meterSteps(state.meters, scenarios, picks), of: scenarios.length, ...opts,
  })
}

export function playSeason(input: CareerState, scenarios: readonly CareerScenario[], picks: readonly number[], halftime?: Style): CareerState {
  const checked = withMoney(input)
  // No contract left and no choice made (a move with `moveTo`, an old save): the club's standard offer.
  const state = checked.contract!.left <= 0 ? { ...checked, contract: autoContract(checked) } : checked
  const contract = state.contract!
  let meters = state.meters
  let extra = 0
  let knowledge = 0
  scenarios.forEach((s, i) => {
    const o = s.options[picks[i]]
    if (!o) return
    meters = apply(meters, o.effects)
    extra += o.money ?? 0
    if (s.knowledge && o.correct) knowledge++
  })
  const club = clubById(state.clubId)
  const lg = leagueFor(state, scenarios, picks, { halftime })
  const out = seasonOutcome(meters, club, extra, 1, contract.wage, positionOf(lg.table))
  const growth = state.age < 24 ? state.potential - 3 : 0
  return {
    ...state,
    age: state.age + 1,
    season: state.season + 1,
    money: Math.round((state.money + out.money) * 100) / 100,
    contract: { ...contract, left: contract.left - 1 },
    capital: Math.round((state.capital! + savedFrom(out.money, agentOf(state.choices.entourage).cut)) * 100) / 100,
    assets: growAssets(state.assets!, state.seed, state.season),
    used: [...state.used, ...scenarios.map((s) => s.id)],
    knowledge: state.knowledge + knowledge,
    peakRep: Math.max(state.peakRep, meters.rep),
    meters: apply({ form: regress(meters.form), fans: regress(meters.fans), rep: meters.rep }, { form: growth, fans: 0, rep: 0 }),
    history: [...state.history, { season: state.season, age: state.age, clubId: state.clubId, ...out, stats: seasonStats(state.seed, state.season, state.position, state.age, meters, club.tier), league: summary(lg) }],
  }
}

/** Clubs that want you next: your own, plus two seeded offers at a level your reputation can reach. */
export function clubOffers(state: CareerState): Club[] {
  const cap = reputationStars(state.meters.rep)
  const rng = createRng(hashSeed(`${state.seed}:offers:${state.season}`))
  const others = clubs.filter((c) => c.id !== state.clubId && c.tier <= cap && c.tier >= cap - 1)
  return [clubById(state.clubId), ...shuffle(others, rng).slice(0, 2)]
}

export const moveTo = (state: CareerState, clubId: string): CareerState => ({ ...state, clubId })

export const mustRetire = (state: CareerState) => state.age >= retireAge
export const canRetire = (state: CareerState) => state.age >= minRetireAge

export type ScoreLine = { key: 'seasons' | 'trophies' | 'knowledge' | 'money' | 'dream'; points: number }

/** Did the childhood dream come true? */
export function dreamFulfilled(state: CareerState): boolean {
  const goal = pick(creation.dream, state.choices.dream).goal
  if (goal === 'league') return state.history.some((h) => h.trophies.includes('League title'))
  if (goal === 'elite') return state.history.some((h) => clubById(h.clubId).tier >= 5)
  return state.peakRep >= 90
}
export type CareerScore = { lines: ScoreLine[]; total: number; legacy: Legacy }

/** Final score, line by line. Trophies are the big prizes; net worth is capped so money cannot buy a legend. */
export function careerScore(state: CareerState): CareerScore {
  const trophies = state.history.flatMap((h) => h.trophies)
  const lines: ScoreLine[] = [
    { key: 'seasons', points: state.history.reduce((n, h) => n + h.points, 0) },
    { key: 'trophies', points: trophies.reduce((n, t) => n + (t === 'Continental cup' ? 200 : 100), 0) },
    { key: 'knowledge', points: state.knowledge * 40 },
    { key: 'money', points: Math.min(moneyCfg.scoreCap, Math.round(netWorth(state) / moneyCfg.perPoint)) },
    { key: 'dream', points: dreamFulfilled(state) ? dreamBonus : -dreamPenalty },
  ]
  const total = Math.max(0, lines.reduce((n, l) => n + l.points, 0))
  return { lines, total, legacy: legacies.find((l) => total >= l.min) ?? legacies[legacies.length - 1] }
}

export function careerShareText(state: CareerState, url: string): string {
  const s = careerScore(state)
  const cups = state.history.reduce((n, h) => n + h.trophies.length, 0)
  return `Football Guessr career · ${startAge}→${state.age - 1} · ${s.legacy.emoji} ${s.legacy.label} · 🏆${cups} · ${s.total.toLocaleString('en-US')} pts\n${url}`
}

// ----- Badges, Panthéon, links ---------------------------------------------------------------------------------------

export type Badge = { id: string; label: string; emoji: string }
export const BADGES: Badge[] = [
  { id: 'champion', label: 'Champion', emoji: '🏆' },
  { id: 'continental', label: 'Continental winner', emoji: '🌍' },
  { id: 'one-club', label: 'One-club legend', emoji: '🏠' },
  { id: 'globetrotter', label: 'Globetrotter', emoji: '✈️' },
  { id: 'rule-master', label: 'Rule master', emoji: '📖' },
  { id: 'dreamer', label: 'Dream come true', emoji: '✨' },
]

/** Badges a finished career earned. */
export function badgesFor(state: CareerState): string[] {
  const trophies = state.history.flatMap((h) => h.trophies)
  const kinds = new Set(state.history.map((h) => h.clubId))
  const knowledgeTotal = careerScenarios.filter((s) => s.knowledge).length
  const out: string[] = []
  if (trophies.includes('League title')) out.push('champion')
  if (trophies.includes('Continental cup')) out.push('continental')
  if (state.history.length >= 12 && kinds.size === 1) out.push('one-club')
  if (kinds.size >= 5) out.push('globetrotter')
  if (state.knowledge >= knowledgeTotal) out.push('rule-master')
  if (dreamFulfilled(state)) out.push('dreamer')
  return out
}

export type PantheonEntry = { score: number; legacy: string; emoji: string; position: string; years: string; trophies: number; mode?: CareerState['mode'] }
export const PANTHEON_SIZE = 10

export function pantheonEntry(state: CareerState): PantheonEntry {
  const sc = careerScore(state)
  return { score: sc.total, legacy: sc.legacy.label, emoji: sc.legacy.emoji, position: state.position, years: `${startAge}-${state.age - 1}`, trophies: state.history.reduce((n, h) => n + h.trophies.length, 0), mode: state.mode }
}

/** Newest first, best kept: the Panthéon holds the ten highest scores. */
export const addToPantheon = (list: readonly PantheonEntry[], e: PantheonEntry): PantheonEntry[] =>
  [...list, e].sort((a, b) => b.score - a.score).slice(0, PANTHEON_SIZE)

/** A story's score to beat: a share of what perfect play scores on that exact career. */
const targets = new Map<string, number>()
/** Cached: it plays a whole career, and the modes screen shows one per story on every render. */
export function storyTarget(story: Story): number {
  const hit = targets.get(story.id)
  if (hit !== undefined) return hit
  const v = computeTarget(story)
  targets.set(story.id, v)
  return v
}
function computeTarget(story: Story): number {
  let s = startCareer(story.seed, story.position, story.choices, 'harbour-youth', 'story', story.id)
  while (!mustRetire(s)) {
    const sc = seasonScenarios(s)
    const picks = sc.map((x) => {
      // a moment on the pitch depends on the player's skill: count the middle outcome, not a perfect one
      if (x.play) return 1
      const sums = x.options.map((o) => o.effects.form + o.effects.fans + o.effects.rep + (o.money ?? 0) / 4)
      return sums.indexOf(Math.max(...sums))
    })
    s = playSeason(s, sc, picks)
    const offers = clubOffers(s)
    s = moveTo(s, offers[offers.length - 1].id)
  }
  return Math.round((careerScore(s).total * story.target) / 10) * 10
}

export const dailySeed = (day: string) => `career:daily:${day}`

/** `#career=<seed>.<score>`: a friend plays the same career and compares scores. Nothing is sent anywhere. */
export const careerLink = (base: string, seed: string, score: number) => `${base}#career=${encodeURIComponent(seed)}.${score}`
export function parseCareerLink(hash: string): { seed: string; score: number } | null {
  const m = /^#career=([^.]+)\.(\d{1,6})$/.exec(hash)
  return m ? { seed: decodeURIComponent(m[1]), score: Number(m[2]) } : null
}

// ----- Creation screens ----------------------------------------------------------------------------------------------

export const STEPS = ['nationality', 'position', 'origin', 'youth', 'entourage', 'dream'] as const
export const STEP_TITLE: Record<(typeof STEPS)[number], string> = {
  nationality: 'Your nationality',
  position: 'Choose your position',
  origin: 'Where do you come from?',
  youth: 'How did you grow up?',
  entourage: 'Who manages your interests?',
  dream: 'Your childhood dream',
}
export const STEP_HINT: Record<(typeof STEPS)[number], string> = {
  nationality: 'The country that will watch you grow up on the pitch.',
  position: 'Your position shapes your starting form, fans and respect.',
  origin: 'It sets your first strengths.',
  youth: 'A lifestyle that forges your discipline and reputation.',
  entourage: 'An agent, your family or an old coach.',
  dream: 'Fulfil it by retirement for a bonus. Miss it and it costs you.',
}

