import type { Match, MatchImage, Question, RoundResult } from '../types'

/**
 * Common interface every round component implements:
 * render(question) -> onAnswer(answer) -> score (0-1000) -> reveal.
 * The component owns its own reveal screen; it calls onComplete once the
 * player dismisses it, so the game shell only deals with finished results.
 */
export type RoundProps = {
  question: Question
  matches: Match[] // the primary match plus any extras, resolved from the question
  image?: MatchImage
  allMatches: Match[] // pool for building plausible wrong options
  onComplete: (result: RoundResult) => void
}
