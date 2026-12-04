import type { Transfer, TransferQuestion, TransferRoundType } from '../types'
import { shuffle } from './rng'
import { leagueOf, transferLeagues } from './leagues'

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export const MAX_FEE = 250
export const SLIDER_MAX = 1000

/** The fee slider is quadratic so that small fees get fine control. */
export const feeFromSlider = (pos: number): number => Math.round(MAX_FEE * (clamp(pos, 0, SLIDER_MAX) / SLIDER_MAX) ** 2)
export const sliderFromFee = (fee: number): number => Math.round(SLIDER_MAX * Math.sqrt(clamp(fee, 0, MAX_FEE) / MAX_FEE))

/** transfer-fee: judged by ratio, not difference. 0 at 	olerance times (or 1/tolerance of) the real fee; default double. */
export function scoreFee(guess: number, actual: number, tolerance = 2): number {
  const off = Math.abs(Math.log((guess + 5) / (actual + 5)))
  return Math.round(1000 * clamp(1 - off / Math.log(tolerance), 0, 1))
}

export const formatFee = (fee: number | null): string => (fee === null ? 'Free' : `€${fee.toLocaleString('en-GB')}m`)

export const CLUB_POOL = [
  'Real Madrid',
  'Barcelona',
  'Atlético Madrid',
  'Manchester City',
  'Manchester United',
  'Liverpool',
  'Chelsea',
  'Arsenal',
  'Tottenham Hotspur',
  'Bayern Munich',
  'Borussia Dortmund',
  'Paris Saint-Germain',
  'Juventus',
  'Inter Milan',
  'AC Milan',
  'Newcastle United',
  'Aston Villa',
  'Al-Nassr',
  'Al-Hilal',
  'Al-Ittihad',
  'Al-Qadsiah',
  'Al-Ahli',
]

export const transferLine = (t: Transfer) =>
  `${t.from} → ${t.to}, ${t.year} · ${t.fee === null ? 'free transfer' : formatFee(t.fee)}`

/**
 * Wrong clubs that could really have signed the player: two from the buying club's league (so the
 * league is no clue), one from elsewhere, never the club he left.
 */
export function clubOptions(t: Transfer, rng: () => number): string[] {
  const others = shuffle(CLUB_POOL.filter((c) => c !== t.to && c !== t.from), rng)
  const league = leagueOf(t.to)
  const same = league ? others.filter((c) => leagueOf(c) === league) : []
  const rest = others.filter((c) => !same.includes(c))
  const wrong = [...same.slice(0, 2), ...rest].slice(0, 3)
  return shuffle([t.to, ...wrong], rng)
}

/**
 * Distractor players that look like real alternatives: same position, same league as either club,
 * and a move from a similar year, so neither the role nor the clubs give the answer away.
 */
export function playerOptions(t: Transfer, pool: readonly Transfer[], rng: () => number): string[] {
  const mine = new Set(transferLeagues(t))
  const similarity = (o: Transfer) =>
    (o.position === t.position ? 3 : 0) +
    (transferLeagues(o).some((l) => mine.has(l)) ? 2 : 0) +
    Math.max(0, 2 - Math.abs(o.year - t.year) / 3)
  const ranked = shuffle(pool.filter((o) => o.player !== t.player), rng).sort((a, b) => similarity(b) - similarity(a))
  const picked: Transfer[] = []
  for (const o of ranked) {
    if (picked.length === 3) break
    if (!picked.some((p) => p.player === o.player)) picked.push(o)
  }
  return shuffle([t.id, ...picked.map((p) => p.id)], rng)
}

const SESSION_TYPES: TransferRoundType[] = ['transfer-fee', 'transfer-fee', 'transfer-club', 'transfer-face', 'transfer-player']

/**
 * A Transfers game: `count` different transfers, mixed round types, nothing repeated.
 * `hasPhoto` says whether we hold a photo of a player; the face round is given to a player we have one of.
 */
export function pickTransferSession(
  rng: () => number,
  pool: readonly Transfer[],
  count = 5,
  hasPhoto: (player: string) => boolean = () => false,
): TransferQuestion[] {
  const transfers = shuffle(pool, rng).slice(0, count)
  const types = shuffle(SESSION_TYPES, rng).slice(0, count)
  const face = types.indexOf('transfer-face')
  const withPhoto = transfers.findIndex((t) => hasPhoto(t.player))
  if (face >= 0 && withPhoto >= 0 && face !== withPhoto) [types[face], types[withPhoto]] = [types[withPhoto], types[face]]
  return transfers.map((t, i) => {
    let type = types[i % types.length]
    // A free transfer has no fee to guess, and a face round needs a photo: ask which club instead.
    if ((type === 'transfer-fee' && t.fee === null) || (type === 'transfer-face' && !hasPhoto(t.player))) type = 'transfer-club'
    if (type === 'transfer-club') return { type, transferId: t.id, options: clubOptions(t, rng) }
    if (type === 'transfer-player' || type === 'transfer-face') return { type, transferId: t.id, options: playerOptions(t, pool, rng) }
    return { type, transferId: t.id }
  })
}