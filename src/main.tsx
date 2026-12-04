import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './ErrorBoundary.tsx'

// Development only (removed from the production build): a bare 3D pitch at a chosen camera, for screenshots and the cover image.
if (import.meta.env.DEV && window.location.hash.startsWith('#pitch-still')) void import('./pitch/still').then((m) => m.still(document.getElementById('root')!))
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
