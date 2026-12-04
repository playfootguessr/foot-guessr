import type { RoundType } from '../types'
import { ALL_ROUND_TYPES } from './daily'
import { type DayResult, streakWithFreeze } from './progress'

export type Badge = { id: string; icon: string; label: string; blurb: string }

/** Daily badges (Career keeps its own). Labels and blurbs go through t() where they are shown. */
export const DAILY_BADGES: Badge[] = [
  { id: 'streak-7', icon: '🔥', label: '7-day streak', blurb: 'Play the Daily 7 days in a row.' },
  { id: 'streak-30', icon: '🏆', label: '30-day streak', blurb: 'Play the Daily 30 days in a row.' },
  { id: 'perfect-round', icon: '🎯', label: 'Perfect round', blurb: 'Score 1000 accuracy points in one round.' },
  { id: 'all-types', icon: '🧩', label: 'All round types seen', blurb: 'Meet every one of the 8 round types in a Daily.' },
  { id: 'perfect-10', icon: '💎', label: '10 perfect rounds', blurb: 'Reach 10 perfect rounds in total.' },
  { id: 'high-score', icon: '⭐', label: 'High score 4,000+', blurb: 'Finish a Daily with 4,000 points or more.' },
]

type Days = Record<string, DayResult>

/** Ids of every daily badge the saved days deserve. */
export function earnedBadges(days: Days): string[] {
  const list = Object.values(days)
  const rounds = list.flatMap((d) => d.rounds)
  const seen = new Set<RoundType>(rounds.map((r) => r.type))
  const perfect = rounds.filter((r) => r.score >= 1000).length
  // Streak badges look at the best run ever, not just today, so they stay earned.
  const best = streakWithFreeze(days, '9999-12-31').best
  const out: string[] = []
  if (best >= 7) out.push('streak-7')
  if (best >= 30) out.push('streak-30')
  if (perfect >= 1) out.push('perfect-round')
  if (ALL_ROUND_TYPES.every((t) => seen.has(t))) out.push('all-types')
  if (perfect >= 10) out.push('perfect-10')
  if (list.some((d) => d.total >= 4000)) out.push('high-score')
  return out
}

/** Merges newly earned badges into the saved list (badges are never taken away). Returns the list and the new ids. */
export function mergeBadges(saved: readonly string[] | undefined, days: Days): { all: string[]; fresh: string[] } {
  const have = new Set(saved ?? [])
  const fresh = earnedBadges(days).filter((id) => !have.has(id))
  return { all: [...have, ...fresh], fresh }
}
