/**
 * Full screen from the first tap. Browsers only allow it inside a user gesture, so the page cannot go full screen
 * by itself on load: the first pointer press or key press asks once. If the player leaves (Esc), it does not ask again.
 * iPhone Safari has no full screen for web pages; the installed home-screen app does (manifest `display: fullscreen`).
 */
let asked = false

export function goFullscreen() {
  const el = document.documentElement
  if (asked || document.fullscreenElement || !el.requestFullscreen) return
  asked = true
  el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
}

/** Ask on the first gesture anywhere in the app. */
export function fullscreenOnFirstTap() {
  const once = () => {
    window.removeEventListener('pointerup', once)
    window.removeEventListener('keydown', once)
    goFullscreen()
  }
  window.addEventListener('pointerup', once)
  window.addEventListener('keydown', once)
}
