import type { Match, MatchImage, Question, RoundType } from '../types'
import { ALL_ROUND_TYPES, buildQuestion } from './daily'
import { type Difficulty, matchesFor } from './difficulty'
import { isHotMatch, isRecentMatch } from './leagues'
import { shuffle } from './rng'

/** European Cup and Champions League are one filter for players. */
export function competitionGroup(m: Match): string {
  return /European Cup|Champions League/.test(m.competition) ? 'European Cup / Champions League' : m.competition
}

export function competitionGroups(matches: readonly Match[]): string[] {
  return [...new Set(matches.map(competitionGroup))]
}

export const ROUND_LABELS: Record<RoundType, string> = {
  'map-year': 'Map & year',
  'which-final': 'Which match?',
  'name-stadium': 'Name the stadium',
  'who-scored': 'Who scored?',
  'guess-score': 'Guess the score',
  'guess-number': 'Guess the number',
  'order-these': 'Put in order',
  'lineup-reveal': 'Lineup reveal',
}

type PracticeOptions = {
  matches: readonly Match[]
  images: readonly MatchImage[]
  types?: readonly RoundType[] // empty/undefined = all
  competitions?: readonly string[] // empty/undefined = all
  /** Only matches involving Real Madrid or Barcelona. */
  featuredClubs?: boolean
  difficulty?: Difficulty
  /** Only matches from the 2025–26 season on. */
  recent?: boolean
  /** Only matches from the last 4 months (device date). */
  hot?: boolean
  now?: Date
}

/** One random question honouring the filters, or null if nothing fits. */
export const FEATURED_CLUBS = ['Real Madrid', 'Barcelona']
export const involvesFeaturedClub = (m: Match) => FEATURED_CLUBS.includes(m.home) || FEATURED_CLUBS.includes(m.away)

export function practiceQuestion(rng: () => number, opts: PracticeOptions): Question | null {
  const all = matchesFor(opts.matches, opts.difficulty ?? 'normal')
  let pool = opts.competitions?.length ? all.filter((m) => opts.competitions!.includes(competitionGroup(m))) : all
  if (opts.featuredClubs) pool = pool.filter(involvesFeaturedClub)
  if (opts.recent) pool = pool.filter(isRecentMatch)
  if (opts.hot) pool = pool.filter((m) => isHotMatch(m, opts.now))
  const types = opts.types?.length ? opts.types : ALL_ROUND_TYPES
  for (const type of shuffle(types, rng)) {
    const q = buildQuestion(type, { matches: pool, images: opts.images }, rng, new Set(), true)
    if (q) return q
  }
  return null
}
