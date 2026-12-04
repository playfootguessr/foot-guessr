import type { Match, MatchImage, Question, RoundType } from '../types'
import { numberTarget } from './numberTarget'
import { createRng, hashSeed, shuffle } from './rng'

export const ALL_ROUND_TYPES: RoundType[] = [
  'map-year',
  'which-final',
  'name-stadium',
  'who-scored',
  'guess-score',
  'guess-number',
  'order-these',
  'lineup-reveal',
]

export const PHOTO_TYPES: ReadonlySet<RoundType> = new Set([
  'map-year',
  'which-final',
  'name-stadium',
])

/**
 * Match-based "scores and scorers" rounds: they ask about a result, a goal, a goal minute or
 * which game it was. Daily must contain at least MIN_SCORE_ROUNDS of them (order-these and the
 * pure photo/geography rounds map-year and name-stadium do not count).
 */
export const SCORE_TYPES: ReadonlySet<RoundType> = new Set([
  'who-scored',
  'guess-score',
  'which-final',
  'lineup-reveal',
  'guess-number',
])
export const MIN_SCORE_ROUNDS = 3

export const ROUNDS_PER_DAY = 5
export const MAX_PHOTO_ROUNDS = 3
export const MAX_EASY_MATCHES = 1
export const ORDER_COUNT = 4

/**
 * Photos usable for a photo round. which-final needs a photo that is not just a
 * stadium (a stadium shot can't tell two finals apart); name-stadium needs the
 * venue to be visible; map-year takes anything.
 */
export function imagesFor(
  type: RoundType,
  match: Match,
  images: readonly MatchImage[],
): MatchImage[] {
  const own = images.filter((i) => i.matchId === match.id)
  if (type === 'which-final') return own.filter((i) => i.subject !== 'stadium')
  if (type === 'name-stadium') return own.filter((i) => i.subject === 'stadium' || i.subject === 'crowd')
  if (type === 'map-year') return own
  return []
}

/** Text rounds that can carry a harmless photo of the match (never an action shot or a lineup, which could give the answer away). */
export const CONTEXT_PHOTO_TYPES: ReadonlySet<RoundType> = new Set(['who-scored', 'guess-score', 'guess-number'])

export function contextImage(type: RoundType, match: Match, images: readonly MatchImage[]): MatchImage | undefined {
  if (!CONTEXT_PHOTO_TYPES.has(type)) return undefined
  const own = images.filter((i) => i.matchId === match.id && ['stadium', 'crowd', 'trophy'].includes(i.subject))
  return own.length ? own[hashSeed(match.id) % own.length] : undefined
}

/** Can this match serve as the primary match of this round type? */
export function isEligible(
  type: RoundType,
  match: Match,
  images: readonly MatchImage[],
): boolean {
  switch (type) {
    case 'map-year':
    case 'which-final':
    case 'name-stadium':
      return imagesFor(type, match, images).length > 0
    case 'who-scored':
      return match.scorers.length > 0
    case 'guess-score':
    case 'order-these':
      return true
    case 'guess-number':
      return numberTarget(match, () => 0) !== null
    case 'lineup-reveal':
      return match.lineups.home.length > 0 && match.lineups.away.length > 0
  }
}

type PickOptions = {
  matches: readonly Match[]
  images: readonly MatchImage[]
  types?: readonly RoundType[]
}

/** Try to build one question; null if nothing eligible. Mutates `used`. */
export function buildQuestion(
  type: RoundType,
  { matches, images }: PickOptions,
  rng: () => number,
  used: Set<string>,
  allowEasy: boolean,
): Question | null {
  const candidates = shuffle(matches, rng).filter(
    (m) =>
      !used.has(m.id) &&
      (allowEasy || m.difficulty !== 1) &&
      isEligible(type, m, images),
  )
  for (const match of candidates) {
    if (type === 'order-these') {
      const extras: Match[] = []
      const dates = new Set([match.date])
      for (const other of shuffle(matches, rng)) {
        if (extras.length === ORDER_COUNT - 1) break
        if (other.id === match.id || used.has(other.id) || dates.has(other.date)) continue
        dates.add(other.date)
        extras.push(other)
      }
      if (extras.length < ORDER_COUNT - 1) return null
      const ids = shuffle([match, ...extras], rng).map((m) => m.id)
      used.add(match.id)
      extras.forEach((m) => used.add(m.id))
      return { type, matchId: match.id, matchIds: ids }
    }
    used.add(match.id)
    if (PHOTO_TYPES.has(type)) {
      const options = imagesFor(type, match, images)
      const image = options[Math.floor(rng() * options.length)]
      return { type, matchId: match.id, imageId: image.id }
    }
    return { type, matchId: match.id }
  }
  return null
}

/**
 * Deterministic daily set: same seed string -> same 5 questions.
 * Rules: no repeated round type, at most one difficulty-1 match,
 * at most three photo rounds, at least three score/scorer rounds (SCORE_TYPES). Retries with the same RNG stream if a draw
 * dead-ends, so the result is still a pure function of the seed.
 */
export function pickDaily(seed: string, opts: PickOptions): Question[] {
  const types = opts.types ?? ALL_ROUND_TYPES
  const rng = createRng(hashSeed(seed))

  for (let attempt = 0; attempt < 200; attempt++) {
    const order = shuffle(types, rng)
    const used = new Set<string>()
    const questions: Question[] = []
    let photos = 0
    let easy = 0

    for (const type of order) {
      if (questions.length === ROUNDS_PER_DAY) break
      if (PHOTO_TYPES.has(type) && photos >= MAX_PHOTO_ROUNDS) continue
      const q = buildQuestion(type, opts, rng, used, easy < MAX_EASY_MATCHES)
      if (!q) continue
      const primary = opts.matches.find((m) => m.id === q.matchId)!
      if (primary.difficulty === 1) easy++
      if (PHOTO_TYPES.has(type)) photos++
      questions.push(q)
    }
    const scoreRounds = questions.filter((q) => SCORE_TYPES.has(q.type)).length
    // A draw with too few score/scorer rounds is rejected and redrawn from the same RNG stream.
    if (questions.length === ROUNDS_PER_DAY && scoreRounds >= Math.min(MIN_SCORE_ROUNDS, types.filter((x) => SCORE_TYPES.has(x)).length)) {
      return questions
    }
  }
  throw new Error('Not enough eligible content to build a daily set')
}

/** Local-date key like "2026-11-07" used as the daily seed. */
export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Day number for the share text. Day 1 is the launch date. */
export const LAUNCH_DATE = '2026-11-30'
export function dayNumber(key: string): number {
  const ms = Date.parse(key + 'T00:00:00Z') - Date.parse(LAUNCH_DATE + 'T00:00:00Z')
  return Math.round(ms / 86_400_000) + 1
}
