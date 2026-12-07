import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PiPlayBold, PiSignOutBold } from 'react-icons/pi'
import { formatTime } from '../time'

interface Props {
  ms: number
  seed: string
  onResume: () => void
  onQuit: () => void
}

export function PauseOverlay({ ms, seed, onResume, onQuit }: Props) {
  const [confirming, setConfirming] = useState(false)
  const resumeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => resumeRef.current?.focus(), [])

  return (
    <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <motion.div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      >
        {confirming ? (
          <>
            <div className="stack-12">
              <h2 id="pause-title" className="dialog-title">
                Quit this game?
              </h2>
              <p className="lede">
                Your time won’t be saved. You can come back to this board any time with seed{' '}
                <span className="seed-inline">{seed}</span>.
              </p>
            </div>
            <div className="dialog-actions">
              <button className="btn danger" onClick={onQuit}>
                <PiSignOutBold /> Quit game
              </button>
              <button className="btn ghost" onClick={() => setConfirming(false)}>
                Keep playing
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="stack-12">
              <span className="label">Paused</span>
              <h2 id="pause-title" className="dialog-timer">
                {formatTime(ms)}
              </h2>
              <p className="lede">The clock stops while the board is covered.</p>
            </div>
            <div className="dialog-actions">
              <button ref={resumeRef} className="btn primary" onClick={onResume}>
                <PiPlayBold /> Resume
              </button>
              <button className="btn secondary" onClick={() => setConfirming(true)}>
                <PiSignOutBold /> Quit game
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
