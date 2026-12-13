import { LidMark } from './LidMark'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { IconCheck, IconCopy } from '../icons'
import { haptic } from '../feel/haptics'
import { play } from '../feel/sound'
import { PIECES, type PieceId } from '../game/pieces'
import type { Placement } from '../game/solver'
import { formatTime } from '../time'
import { useCopy } from '../useCopy'
import { Board } from './Board'
import { GAME_NAME } from './Wordmark'

/** The board as it was when the player quit. */
export interface Ended {
  seed: string
  blockers: number[]
  fixed: Placement[]
  ms: number
}

interface Props {
  ended: Ended
  onRetry: () => void
  onNewRun: () => void
  onMainScreen: () => void
}

const occupancyOf = (placements: Placement[]) => {
  const m = new Map<number, PieceId>()
  for (const p of placements) for (const c of p.cells) m.set(c, p.pieceId)
  return m
}

/**
 * Game over, as packing the box away: the pieces lift off one by one, then the lid comes
 * down with the seed stamped on it, so the board can come back another day.
 */
export function GameOver({ ended, onRetry, onNewRun, onMainScreen }: Props) {
  const blocks = useMemo(() => new Set(ended.blockers), [ended.blockers])
  const [left, setLeft] = useState(ended.fixed.length)
  const [closed, setClosed] = useState(false)
  const [copied, copy] = useCopy()

  useEffect(() => {
    if (left > 0) {
      const t = setTimeout(
        () => {
          play('pick')
          setLeft((n) => n - 1)
        },
        left === ended.fixed.length ? 500 : 170,
      )
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => {
      play('lock')
      haptic('thud')
      setClosed(true)
    }, 300)
    return () => clearTimeout(t)
  }, [left, ended.fixed.length])

  return (
    <motion.div
      className="success game-over"
      role="dialog"
      aria-modal="true"
      aria-label="Game over"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="success-inner"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      >
        <div className="go-box">
          <Board blocks={blocks} occupied={occupancyOf(ended.fixed.slice(0, left))} labels={false} className="fingerprint" />
          <motion.div
            className="box-lid pack-lid"
            initial={{ y: '-120%', rotate: -4, opacity: 0 }}
            animate={closed ? { y: 0, rotate: 0, opacity: 1 } : undefined}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <div className="box-lid-stamp">
              <span className="lid-lockup">
                <LidMark />
                <span className="box-lid-name">{GAME_NAME}</span>
              </span>
              <span className="box-lid-tagline">Think inside the box</span>
            </div>
            {/* The seed, stamped along the lid's foot exactly as on the board's frame. */}
            <button className="stamped-seed lid-seed" onClick={() => copy(ended.seed)} aria-label={`Copy seed ${ended.seed}`}>
              <span className="seed-word">Seed</span>
              <span className="seed-box">
                <span className={`seed-swap ${copied ? 'is-copied' : ''}`}>
                  <span>{ended.seed}</span>
                  <span aria-hidden={!copied}>Copied</span>
                </span>
                {copied ? <IconCheck /> : <IconCopy />}
              </span>
            </button>
          </motion.div>
        </div>
        <motion.div
          className="stack-12 go-head"
          initial={{ opacity: 0 }}
          animate={{ opacity: closed ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        >
          <span className="label">Packed away</span>
          <p className="lede">
            {ended.fixed.length} of {PIECES.length} pieces in, after {formatTime(ended.ms)}. Copy the seed on the lid to bring this board back.
          </p>
        </motion.div>
        <div className="success-actions">
          <button className="btn primary wide" onClick={onRetry} autoFocus>
            Try this board again
          </button>
          <div className="go-row">
            <button className="btn secondary wide" onClick={onNewRun}>
              New run
            </button>
            <button className="btn secondary wide" onClick={onMainScreen}>
              Main screen
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
