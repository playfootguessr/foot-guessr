import { DRILLS, type Drill } from './drills'
import type { DrillResult } from './pitch'
import { dayNumber } from './daily'

/**
 * Today's drill: one playable 3D drill a day, the same for everyone (drill, setup and skill come from the date only).
 * The three drills take turns, so the same one never comes twice in a row.
 */
export const DRILL_TURNS: Drill[] = ['penalty', 'dribble', 'freekick']
export function drillOfDay(key: string): Drill {
  const n = dayNumber(key)
  return DRILL_TURNS[(((n - 1) % DRILL_TURNS.length) + DRILL_TURNS.length) % DRILL_TURNS.length]
}
/** The seed every player gets today: same shooters and volleys, same free-kick spots. */
export const drillSeed = (key: string) => `drill:${key}`

/** Five squares for the share line: how much of the drill you made. */
export function drillSquares(r: Pick<DrillResult, 'made' | 'of'>): string {
  const k = r.of > 0 ? (r.made / r.of) * 5 : 0
  return Array.from({ length: 5 }, (_, i) => (k >= i + 1 ? '🟩' : k >= i + 0.5 ? '🟨' : '⬜')).join('')
}

export function drillShareText(dayNo: number, r: DrillResult, url: string, streak = 0, streakLine = ''): string {
  const emoji = DRILLS.find((d) => d.id === r.drill)?.emoji ?? '⚽'
  return `Football Guessr drill #${dayNo} · ${emoji} ${r.made}/${r.of} ${drillSquares(r)}${streak >= 2 && streakLine ? `\n${streakLine}` : ''}\n${url}`
}
