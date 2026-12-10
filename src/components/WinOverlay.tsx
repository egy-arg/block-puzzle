import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PiCheckBold, PiCopyBold } from 'react-icons/pi'
import { haptic } from '../feel/haptics'
import { play } from '../feel/sound'
import { formatTime } from '../time'
import { Board } from './Board'
import { Wordmark } from './Wordmark'

interface Props {
  seed: string
  blocks: Set<number>
  ms: number
  assisted: boolean
  newBest: boolean
  onNewRun: () => void
  onMainScreen: () => void
}

export function WinOverlay({ seed, blocks, ms, assisted, newBest, onNewRun, onMainScreen }: Props) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copySeed = async () => {
    try {
      await navigator.clipboard.writeText(seed)
    } catch {
      return
    }
    play('copy')
    haptic('tick')
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1600)
  }

  const timeLabel = assisted ? 'Time with a hint' : newBest ? 'Time · new best' : 'Time'

  return (
    <motion.div
      className="success"
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle solved"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="success-inner"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.05 }}
      >
        <Wordmark />
        <Board blocks={blocks} labels={false} className="fingerprint" />
        <div className="success-stats">
          <div className="stat-row chip">
            <span className="label">{timeLabel}</span>
            <span className="stat-value">{formatTime(ms)}</span>
          </div>
          <button className="stat-row chip copyable" onClick={copySeed} aria-label={`Copy seed ${seed}`}>
            <span className="label">Seed</span>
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
        </div>
        <div className="success-actions">
          <button className="btn primary wide" onClick={onNewRun} autoFocus>
            New run
          </button>
          <button className="btn secondary wide" onClick={onMainScreen}>
            Main screen
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
