import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'allo-font/allo.css'
import { MotionConfig } from 'motion/react'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'

// The splash in index.html stays at least long enough for its drop to land, then fades away.
const SPLASH_MIN_MS = 900
const splash = document.getElementById('splash')
if (splash) {
  const wait = Math.max(0, SPLASH_MIN_MS - performance.now())
  setTimeout(() => {
    splash.classList.add('gone')
    setTimeout(() => splash.remove(), 400)
  }, wait)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {/* Reduce Motion on the device: Motion skips its movement animations. */}
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </ErrorBoundary>
  </StrictMode>,
)
