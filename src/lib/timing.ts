import type { RoundType, TransferRoundType } from '../types'
import { MAX_SCORE } from './scoring'

/** Up to this many extra points for answering fast, only on correct answers. */
export const MAX_BONUS = 100
/** Most a single round can now be worth: 1000 for accuracy plus the speed bonus. */
export const MAX_ROUND_POINTS = MAX_SCORE + MAX_BONUS

/** Seconds on the clock per round type. null = no timer (lineup-reveal already rewards speed). */
export const TIME_LIMITS_S: Record<RoundType | TransferRoundType, number | null> = {
  'map-year': 45,
  'which-final': 20,
  'name-stadium': 20,
  'who-scored': 15,
  'guess-score': 20,
  'guess-number': 20,
  'order-these': 40,
  'lineup-reveal': null,
  'transfer-fee': 20,
  'transfer-club': 12,
  'transfer-player': 15,
  'transfer-face': 12,
}

export const limitMs = (type: RoundType | TransferRoundType): number | null => {
  const s = TIME_LIMITS_S[type]
  return s === null ? null : s * 1000
}

/**
 * Speed bonus: linear from the full bonus (instant) to 0 (at the limit).
 * Scaled by accuracy, so a half-right answer earns half the bonus, and a wrong answer earns none.
 */
export function timeBonus(score: number, elapsedMs: number, limit: number | null): number {
  if (limit === null || score <= 0) return 0
  const speed = Math.min(1, Math.max(0, 1 - elapsedMs / limit))
  return Math.round(MAX_BONUS * speed * Math.min(1, score / MAX_SCORE))
}

/** Points a finished round counts for. */
export const roundPoints = (r: { score: number; bonus?: number }): number => r.score + (r.bonus ?? 0)