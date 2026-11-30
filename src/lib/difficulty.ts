import type { Match, Transfer } from '../types'

export type Difficulty = 'easy' | 'normal' | 'hard'

export const DIFFICULTIES: { id: Difficulty; label: string; blurb: string }[] = [
  { id: 'easy', label: 'Easy', blurb: 'Famous matches and moves, forgiving fee scoring, player photos.' },
  { id: 'normal', label: 'Normal', blurb: 'Everything, standard scoring.' },
  { id: 'hard', label: 'Hard', blurb: 'No famous headline moves, strict fee scoring, no photo hints.' },
]

/** Daily games ignore difficulty (everyone must get the same game). */
export const matchesFor = (matches: readonly Match[], d: Difficulty): Match[] =>
  d === 'easy' ? matches.filter((m) => m.difficulty <= 2) : d === 'hard' ? matches.filter((m) => m.difficulty >= 2) : [...matches]

export const transfersFor = (transfers: readonly Transfer[], d: Difficulty): Transfer[] =>
  d === 'easy' ? transfers.filter((t) => t.difficulty <= 2) : d === 'hard' ? transfers.filter((t) => t.difficulty >= 2) : [...transfers]

/** Fee guess is worth 0 at this multiple (or fraction) of the real fee. */
export const feeTolerance = (d: Difficulty): number => (d === 'easy' ? 3 : d === 'hard' ? 1.5 : 2)

/** Portraits next to the question are a hint, so hard mode hides them until the reveal. */
export const showPortraitHint = (d: Difficulty): boolean => d !== 'hard'
/** Face round: how tight the crop is, and whether the photo is black and white. */
export const faceCrop = (d: Difficulty): { zoom: number; grey: boolean } =>
  d === 'easy' ? { zoom: 1.15, grey: false } : d === 'hard' ? { zoom: 2.1, grey: true } : { zoom: 1.6, grey: false }
