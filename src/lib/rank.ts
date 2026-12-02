/** Rank title for a daily total, as a share of the best possible score. */
export type Rank = { title: 'Rookie' | 'Pundit' | 'Legend'; icon: string }

export function rankFor(total: number, max: number): Rank {
  const share = max > 0 ? total / max : 0
  if (share >= 0.75) return { title: 'Legend', icon: '🏆' }
  if (share >= 0.45) return { title: 'Pundit', icon: '🎙️' }
  return { title: 'Rookie', icon: '🌱' }
}

/** Milliseconds until the next local midnight, when the next daily appears. */
export function msUntilNextDaily(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return next.getTime() - now.getTime()
}

/** "05:09:03" */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}

/** How many rounds in a row, ending at the latest, scored 700 or more. */
export function hotStreak(scores: readonly number[]): number {
  let n = 0
  for (let i = scores.length - 1; i >= 0 && scores[i] >= 700; i--) n++
  return n
}
