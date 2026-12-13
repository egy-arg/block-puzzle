import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'allo-font/allo.css'
import { MotionConfig } from 'motion/react'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'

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
