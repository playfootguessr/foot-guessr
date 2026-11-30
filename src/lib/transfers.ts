import type { Transfer, TransferQuestion, TransferRoundType } from '../types'
import { shuffle } from './rng'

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
]

export const transferLine = (t: Transfer) =>
  `${t.from} → ${t.to}, ${t.year} · ${t.fee === null ? 'free transfer' : formatFee(t.fee)}`

export function clubOptions(t: Transfer, rng: () => number): string[] {
  const wrong = shuffle(CLUB_POOL.filter((c) => c !== t.to && c !== t.from), rng).slice(0, 3)
  return shuffle([t.to, ...wrong], rng)
}

/** Distractor players: different person, same position first. */
export function playerOptions(t: Transfer, pool: readonly Transfer[], rng: () => number): string[] {
  const others = shuffle(pool.filter((o) => o.player !== t.player), rng)
  const picked: Transfer[] = []
  for (const o of [...others.filter((o) => o.position === t.position), ...others.filter((o) => o.position !== t.position)]) {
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