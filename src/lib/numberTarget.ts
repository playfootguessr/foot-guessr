import type { Match } from '../types'

export type NumberTarget = {
  kind: 'attendance' | 'minute'
  value: number
  min: number
  max: number
  step: number
  prompt: string
}

/** Minute of the goal that put the winner ahead for good, if derivable. */
export function winningGoalMinute(match: Match): number | null {
  const { home, away } = match.score
  if (home === away || !match.winner) return null
  const loserGoals = Math.min(home, away)
  const winnerGoals = Math.max(home, away)
  const winnerScorers = match.scorers
    .filter((s) => s.team === match.winner)
    .sort((a, b) => a.minute - b.minute)
  // Need every winning-team goal recorded to trust the index.
  if (winnerScorers.length !== winnerGoals) return null
  return winnerScorers[loserGoals]?.minute ?? null
}

/** Pick which number to ask about. `rng` decides when both are available. */
export function numberTarget(match: Match, rng: () => number): NumberTarget | null {
  const minute = winningGoalMinute(match)
  const hasAttendance = match.attendance !== null
  const useMinute = minute !== null && (!hasAttendance || rng() < 0.5)

  if (useMinute) {
    return {
      kind: 'minute',
      value: minute,
      min: 1,
      max: 120,
      step: 1,
      prompt: 'In which minute was the winning goal scored?',
    }
  }
  if (hasAttendance) {
    return {
      kind: 'attendance',
      value: match.attendance!,
      min: 0,
      max: 150_000,
      step: 500,
      prompt: 'What was the attendance?',
    }
  }
  return null
}
