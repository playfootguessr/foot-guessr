import type { RoundType } from '../types'
import { ALL_ROUND_TYPES } from './daily'
import { type DayResult, streakWithFreeze, type StreakState } from './progress'

export type TypeAccuracy = { type: RoundType; rounds: number; /** Average accuracy 0-1 (score / 1000). */ accuracy: number }

export type DailyStats = {
  played: number
  best: number
  average: number
  streak: StreakState
  /** One row per played day, newest first. */
  history: { day: string; total: number; squares: string; rounds: number }[]
  /** Only round types that were played. */
  byType: TypeAccuracy[]
}

const squareOf = (s: number) => (s >= 700 ? '🟩' : s >= 300 ? '🟨' : '🟥')

/** Everything the stats screen shows, derived from the saved days. */
export function dailyStats(days: Record<string, DayResult>, today: string): DailyStats {
  const keys = Object.keys(days).sort().reverse()
  const totals = keys.map((k) => days[k].total)
  const sum = new Map<RoundType, { n: number; score: number }>()
  for (const k of keys) {
    for (const r of days[k].rounds) {
      const a = sum.get(r.type) ?? { n: 0, score: 0 }
      sum.set(r.type, { n: a.n + 1, score: a.score + r.score })
    }
  }
  return {
    played: keys.length,
    best: totals.length ? Math.max(...totals) : 0,
    average: totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0,
    streak: streakWithFreeze(days, today),
    history: keys.map((k) => ({ day: k, total: days[k].total, squares: days[k].rounds.map((r) => squareOf(r.score)).join(''), rounds: days[k].rounds.length })),
    byType: ALL_ROUND_TYPES.filter((t) => sum.has(t)).map((t) => ({ type: t, rounds: sum.get(t)!.n, accuracy: sum.get(t)!.score / sum.get(t)!.n / 1000 })),
  }
}
