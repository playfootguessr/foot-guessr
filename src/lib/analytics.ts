/**
 * Anonymous event counting with GoatCounter (script tag in index.html), the one network exception in CLAUDE.md.
 * Only the event name is sent: never scores, answers or anything about the player.
 */
export type GameEvent =
  | 'daily-finished'
  | 'returning-finished'
  | 'share-clicked'
  | 'room-created'
  | 'room-joined'
  | 'room-finished'
  | 'challenge-clicked'
  | 'challenge-opened'
  | 'transfers-finished'
  | 'transfers-shared'
  | 'season-finished'
  | 'season-shared'
  | 'career-finished'
  | 'career-shared'
  | 'drill-daily-finished'
  | 'drill-daily-shared'

type Counter = { count?: (v: { path: string; title: string; event: true }) => void }

export function track(name: GameEvent): void {
  if (typeof window === 'undefined') return
  const send = () => (window as Window & { goatcounter?: Counter }).goatcounter?.count?.({ path: name, title: name, event: true })
  // The script is async: if the page is still loading, wait for it. Blocked or offline: nothing happens.
  if (document.readyState === 'complete') send()
  else window.addEventListener('load', send, { once: true })
}
