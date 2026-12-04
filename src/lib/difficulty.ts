import type { Match, Transfer } from '../types'

export type Difficulty = 'easy' | 'normal' | 'hard'

export const DIFFICULTIES: { id: Difficulty; label: string; blurb: string }[] = [
  { id: 'easy', label: 'Easy', blurb: 'Famous matches and moves, forgiving fee scoring, player photos.' },
  { id: 'normal', label: 'Normal', blurb: 'Everything, standard scoring.' },
  { id: 'hard', label: 'Hard', blurb: 'No famous headline moves, strict fee scoring, no photo hints, black-and-white face crops that start tiny and widen slowly.' },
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
/**
 * Face round: the photo starts as a tight crop of a small part of the face and widens in steps.
 * `zooms[stage]` is the zoom at each stage, `stepMs` how long each stage lasts and `penalty` how many
 * points a correct answer loses per stage already shown (like lineup-reveal).
 */
export type FaceCrop = { zooms: readonly number[]; stepMs: number; penalty: number; grey: boolean }

export const faceCrop = (d: Difficulty): FaceCrop =>
  d === 'easy'
    ? { zooms: [3.6, 3, 2.5, 2.1, 1.7, 1.35], stepMs: 3000, penalty: 80, grey: false }
    : d === 'hard'
      ? { zooms: [6, 5, 4.1, 3.3, 2.6, 1.9], stepMs: 3000, penalty: 120, grey: true }
      : { zooms: [4.8, 4, 3.3, 2.7, 2.1, 1.55], stepMs: 3000, penalty: 100, grey: false }

/** Correct face answers lose `penalty` points for every stage that had been shown; wrong answers score 0. */
export function scoreFace(correct: boolean, stage: number, d: Difficulty): number {
  return correct ? Math.max(0, 1000 - faceCrop(d).penalty * stage) : 0
}
