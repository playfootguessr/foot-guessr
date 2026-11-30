import type { Match } from '../types'
import { shuffle } from './rng'
import { haversineKm } from './scoring'

/** Higher = more plausible as a wrong answer for `target`. */
function similarity(target: Match, other: Match): number {
  let s = 0
  if (other.competition === target.competition) s += 3
  if (other.stage === target.stage) s += 1
  s += Math.max(0, 3 - Math.abs(other.year - target.year) / 8)
  return s
}

/** Distractor matches: same competition / era first. */
export function plausibleMatches(
  target: Match,
  pool: readonly Match[],
  count: number,
  rng: () => number,
): Match[] {
  const ranked = shuffle(pool.filter((m) => m.id !== target.id), rng).sort(
    (a, b) => similarity(target, b) - similarity(target, a),
  )
  return ranked.slice(0, count)
}

/** Matches at stadiums at least 1 km from `target` and from each other, for name-stadium options. */
export function distinctVenues(
  target: Match,
  pool: readonly Match[],
  count: number,
  rng: () => number,
): Match[] {
  const picked: Match[] = []
  for (const m of plausibleMatches(target, pool, pool.length, rng)) {
    const far = (o: Match) => haversineKm(o.lat, o.lng, m.lat, m.lng) >= 1
    if (!far(target) || !picked.every(far)) continue
    picked.push(m)
    if (picked.length === count) break
  }
  return picked
}

/** One correct scorer plus distractors who did not score in this match. */
export function playerOptions(
  match: Match,
  pool: readonly Match[],
  rng: () => number,
  count = 4,
): { options: string[]; correct: string } {
  const scorersHere = new Set(match.scorers.map((s) => s.player))
  const correct = shuffle(match.scorers, rng)[0].player

  const near = [...plausibleMatches(match, pool, pool.length, rng)]
  const candidates: string[] = []
  for (const m of [match, ...near]) {
    for (const p of [...m.scorers.map((s) => s.player), ...m.lineups.home, ...m.lineups.away]) {
      if (!scorersHere.has(p) && !candidates.includes(p)) candidates.push(p)
    }
  }
  const distractors = candidates.slice(0, count - 1)
  return { options: shuffle([correct, ...distractors], rng), correct }
}
