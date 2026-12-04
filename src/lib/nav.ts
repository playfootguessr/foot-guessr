/**
 * Screen navigation vs the browser's history. Every screen except Home is exactly ONE history entry above
 * Home; moving between two non-Home screens replaces that entry. So "Home" is always a single step back
 * and can never land on a stale Daily/Career entry.
 */
export type NavAction = 'push' | 'replace' | 'back' | 'none'

/** `stateView` is `history.state?.view` of the current entry (undefined at the base Home entry). */
export function navAction(stateView: string | undefined, to: string): NavAction {
  if (to === 'home') return stateView ? 'back' : 'none'
  if (!stateView) return 'push'
  return stateView === to ? 'none' : 'replace'
}
