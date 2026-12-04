import clubsJson from '../data/clubs.json'
import type { Match, Transfer } from '../types'

const league = clubsJson as Record<string, string>

/** Trending leagues, in display order. */
export const LEAGUES = ['Premier League', 'Ligue 1', 'Saudi Pro League', 'La Liga', 'Bundesliga', 'Serie A']

export const leagueOf = (club: string): string | undefined => league[club]

/** A transfer belongs to the leagues of both clubs involved. */
export const transferLeagues = (t: Transfer): string[] =>
  [...new Set([leagueOf(t.from), leagueOf(t.to)].filter((l): l is string => l !== undefined))]

export const RECENT_FROM = '2025-07-01' // start of the 2025–26 season
export const isRecentTransfer = (t: Transfer): boolean => t.year >= 2025
export const isRecentMatch = (m: Match): boolean => m.date >= RECENT_FROM

export const HOT_MONTHS = 4
/** First day of the "hot now" window: HOT_MONTHS calendar months before `now` (device date), as YYYY-MM-DD. */
export function hotFrom(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth() - HOT_MONTHS, now.getDate())
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
/** A match from the last 4 months up to today (future-dated entries never count). */
export function isHotMatch(m: Match, now: Date = new Date()): boolean {
  const p = (n: number) => String(n).padStart(2, '0')
  const today = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
  return m.date >= hotFrom(now) && m.date <= today
}

/** Empty selections mean "no filter". */
export function focusTransfers(
  transfers: readonly Transfer[],
  opts: { recent?: boolean; leagues?: readonly string[] },
): Transfer[] {
  return transfers.filter(
    (t) =>
      (!opts.recent || isRecentTransfer(t)) &&
      (!opts.leagues?.length || transferLeagues(t).some((l) => opts.leagues!.includes(l))),
  )
}