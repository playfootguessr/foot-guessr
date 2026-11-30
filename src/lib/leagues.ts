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