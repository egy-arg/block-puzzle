import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PiCheckBold, PiCopyBold, PiPlayBold, PiQuestionBold, PiSignOutBold } from 'react-icons/pi'
import { formatTime } from '../time'
import { useCopy } from '../useCopy'

interface Props {
  ms: number
  seed: string
  onResume: () => void
  onQuit: () => void
  onHowToPlay: () => void
}

export function PauseOverlay({ ms, seed, onResume, onQuit, onHowToPlay }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [copied, copy] = useCopy()
  const resumeRef = useRef<HTMLButtonElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)

  // Focus the safe choice on each step: Resume, then Keep playing.
  useEffect(() => (confirming ? keepRef : resumeRef).current?.focus(), [confirming])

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
              <p className="lede">Your time won’t be saved. Copy the seed to come back to this board later.</p>
            </div>
            <button className="stat-row chip copyable dialog-seed" onClick={() => copy(seed)} aria-label={`Copy seed ${seed}`}>
              <span className="label">{copied ? 'Seed copied' : 'Seed'}</span>
              <span className="stat-value">
                {seed}
                <span className={`copy-icon ${copied ? 'done' : ''}`} aria-hidden>
                  {copied ? <PiCheckBold /> : <PiCopyBold />}
                </span>
              </span>
              <span className="sr-only" aria-live="polite">
                {copied ? 'Seed copied' : ''}
              </span>
            </button>
            <div className="dialog-actions">
              <button ref={keepRef} className="btn secondary" onClick={() => setConfirming(false)}>
                Keep playing
              </button>
              <button className="btn danger" onClick={onQuit}>
                <PiSignOutBold /> Quit game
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
            <button className="how-link pause-how" onClick={onHowToPlay}>
              <PiQuestionBold /> How to play
            </button>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
