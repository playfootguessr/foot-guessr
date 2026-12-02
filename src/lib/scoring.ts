import type { Match } from '../types'

export const MAX_SCORE = 1000

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Multiple choice: all or nothing. */
export const scoreChoice = (correct: boolean): number => (correct ? MAX_SCORE : 0)

type Score = { home: number; away: number }
const outcome = (s: Score) => Math.sign(s.home - s.away)

/**
 * guess-score: 1000 exact, 600 correct result (win/draw/loss),
 * 300 if the total number of goals is one off, else 0.
 * Scores are the final score the player sees (after extra time, before penalties).
 */
export function scoreGuessScore(guess: Score, actual: Score): number {
  if (guess.home === actual.home && guess.away === actual.away) return 1000
  if (outcome(guess) === outcome(actual)) return 600
  const total = (s: Score) => s.home + s.away
  if (Math.abs(total(guess) - total(actual)) === 1) return 300
  return 0
}

/**
 * guess-number: linear in percentage error. 0% error = 1000,
 * `tolerance` (default 35%) or more = 0.
 */
export function scoreNumber(guess: number, actual: number, tolerance = 0.35): number {
  if (actual === 0) return guess === 0 ? MAX_SCORE : 0
  const pct = Math.abs(guess - actual) / Math.abs(actual)
  return Math.round(MAX_SCORE * clamp(1 - pct / tolerance, 0, 1))
}

/** order-these: 250 for each item sitting in its correct position. */
export function scoreOrder(guessIds: readonly string[], matches: readonly Match[]): number {
  const correct = [...matches]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => m.id)
  const per = MAX_SCORE / correct.length
  return guessIds.reduce((sum, id, i) => sum + (id === correct[i] ? per : 0), 0)
}

/** lineup-reveal: 1000 minus 80 per name revealed when the player answered; 0 if wrong. */
export function scoreLineupReveal(correct: boolean, namesRevealed: number): number {
  if (!correct) return 0
  return Math.max(0, MAX_SCORE - 80 * namesRevealed)
}

/** Great-circle distance in km. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLng = rad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

/** map-year: up to 500 for distance (0 at 2,500 km) + up to 500 for year (0 at 30+ years off). */
export function scoreMapYear(distanceKm: number, yearGuess: number, actualYear: number): number {
  const dist = 500 * clamp(1 - distanceKm / 2500, 0, 1)
  const year = 500 * clamp(1 - Math.abs(yearGuess - actualYear) / 30, 0, 1)
  return Math.round(dist + year)
}
