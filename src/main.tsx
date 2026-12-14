import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'
import { play, unlockAudio } from './feel/sound'

const splash = document.getElementById('splash')
if (splash) {
  // A 0.1 s pause, the icon lands at about 0.7 s, then the splash holds until 1.4 s before fading.
  const SPLASH_MIN_MS = 1400
  // A wooden clack as the icon lands. Browsers only allow sound after a tap, so for most first
  // visits this stays silent; returning desktop visitors often hear it.
  setTimeout(() => {
    unlockAudio(false)
    play('lock')
  }, Math.max(0, 520 - performance.now()))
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
