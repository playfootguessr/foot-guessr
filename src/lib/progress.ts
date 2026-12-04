import type { RoundType } from '../types'
import type { Lang } from './i18n'
import type { CareerState, PantheonEntry } from './career'

export type DayResult = {
  total: number
  squares: string
  /** `score` is accuracy (0-1000); `bonus` is the speed bonus (older saved days have none). */
  rounds: { type: RoundType; matchId: string; score: number; bonus?: number }[]
}
export type Progress = { days: Record<string, DayResult>; /** Ids of finished Learn lessons. */ learned?: string[]; /** Chosen interface language. */ lang?: Lang; /** Season story: seasons finished and the best ending id. */ season?: { plays: number; best?: string }; /** Career in progress, saved after every season so a player can resume. */ career?: CareerState; /** Career records kept on this phone: plays, best score, badges and the Panthéon. */ careerStats?: { plays: number; best: number; badges: string[]; pantheon: PantheonEntry[]; dailyDone?: string }; /** Sound and vibration on lock-in; off unless true. */ feedback?: boolean }

const DAY_MS = 86_400_000
const toDay = (key: string) => Math.round(Date.parse(key + 'T00:00:00Z') / DAY_MS)

/** Current streak counts back from today, or from yesterday if today isn't played yet. */
export function streakInfo(days: Record<string, unknown>, today: string): { current: number; best: number } {
  const nums = new Set(Object.keys(days).map(toDay))
  let cursor = toDay(today)
  if (!nums.has(cursor)) cursor -= 1
  let current = 0
  while (nums.has(cursor)) { current++; cursor-- }

  let best = 0
  for (const n of nums) {
    if (nums.has(n - 1)) continue // only start counting at the beginning of a run
    let len = 0
    while (nums.has(n + len)) len++
    best = Math.max(best, len)
  }
  return { current, best }
}

/** Highest daily total saved, optionally ignoring one day (to ask "is today a new best?"). */
export function personalBest(days: Record<string, { total: number }>, except?: string): number {
  return Math.max(0, ...Object.entries(days).filter(([k]) => k !== except).map(([, d]) => d.total ?? 0))
}

const STORAGE_KEY = 'football-guessr:v1'

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed.days === 'object' && parsed.days) return parsed as Progress
  } catch {
    // private mode / corrupt data: start fresh
  }
  return { days: {} }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p))
  } catch {
    // storage unavailable: streak just won't persist
  }
}
