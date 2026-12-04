export type TrophyKind = 'world-cup' | 'champions' | 'euro' | 'copa' | 'afcon' | 'cup'

/** Which trophy drawing stands for a competition (anything without its own drawing gets the plain cup). */
export function trophyFor(competition: string): TrophyKind {
  if (competition === 'FIFA World Cup') return 'world-cup'
  if (competition === 'European Cup' || competition === 'UEFA Champions League') return 'champions'
  if (competition === 'UEFA European Championship') return 'euro'
  if (competition === 'Copa América') return 'copa'
  if (competition === 'Africa Cup of Nations') return 'afcon'
  return 'cup'
}
