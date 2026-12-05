import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './ErrorBoundary.tsx'
import { fullscreenOnFirstTap } from './lib/fullscreen'

fullscreenOnFirstTap()

// Development only (removed from the production build): a bare 3D pitch at a chosen camera, for screenshots and the cover image.
if (import.meta.env.DEV && window.location.hash.startsWith('#pitch-still')) void import('./pitch/still').then((m) => m.still(document.getElementById('root')!))
// Development only: `#play=dribble` (or penalty, freekick) opens a drill straight away, replayed on finish.
else if (import.meta.env.DEV && window.location.hash.startsWith('#play=')) void Promise.all([import('./pitch/PitchGame'), import('./lib/pitch')]).then(([g, p]) => {
  const drill = window.location.hash.slice(6) as import('./lib/pitch').Drill
  const root = createRoot(document.getElementById('root')!)
  const play = () => root.render(<g.default key={Math.random()} drill={drill} skill={p.TRAINING_SKILL} seed={`dev:${Math.random()}`} onDone={play} onExit={play} />)
  play()
})
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
