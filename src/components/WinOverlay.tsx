import { LidMark } from './LidMark'
import { motion } from 'motion/react'
import { useEffect, type CSSProperties } from 'react'
import { IconCheck, IconCopy, IconHint, IconShare, IconTrophyFilled } from '../icons'
import { haptic } from '../feel/haptics'
import { play } from '../feel/sound'
import { SIZE } from '../game/pieces'
import { formatTime } from '../time'
import { useCopy } from '../useCopy'
import { useShare } from '../useShare'
import { GAME_NAME } from './Wordmark'

interface Props {
  seed: string
  blocks: Set<number>
  ms: number
  assisted: boolean
  newBest: boolean
  /** A friend's time on this board, when the game came from their challenge link. */
  toBeat?: number | null
  /** Today's date ("Dec 14"), when this was the daily board. */
  dailyLabel?: string | null
  onNewRun: () => void
  onMainScreen: () => void
}

/** When the paper lands, and when the time note is slapped on, in seconds after the screen appears. */
const PAPER_IN = 0.2
const SEAL_HITS = PAPER_IN + 0.62
const ROWS = 'ABCDEF'

/** Each inked block sits a little off true, like a die pressed by hand. Fixed per square. */
const inkStyle = (i: number): CSSProperties => {
  const n = (i * 7919) % 97
  return {
    '--r': `${(n % 9) - 4}deg`,
    '--x': `${(n % 5) - 2}%`,
    '--rad': `${3 + (n % 4)}px ${4 + (n % 3)}px ${3 + ((n >> 2) % 4)}px ${5 - (n % 3)}px`,
  } as CSSProperties
}

/** The sticky note's colour: green under 30 s, yellow up to 60 s, red after; grey when a hint was used. */
const noteTone = (ms: number, assisted: boolean) => (assisted ? 'hinted' : ms < 30_000 ? 'fast' : ms <= 60_000 ? 'steady' : 'slow')

/**
 * The finish, on the face of the closed box: the name pressed into the lid, and a paper
 * record stuck on like a label, with the board's blocks in ink (never the solution), a sticky
 * note holding only the time, a stamp for a hint or a new best, and the seed printed on it.
 */
export function WinOverlay({ seed, blocks, ms, assisted, newBest, toBeat = null, dailyLabel = null, onNewRun, onMainScreen }: Props) {
  const [copied, copy] = useCopy()
  const [shared, share] = useShare()

  // The challenge link: this board, plus your time to beat. A hinted run sends the board only.
  // On phones it opens the share sheet; elsewhere the message and link are copied.
  const link = `${location.origin}${location.pathname}?seed=${seed}${assisted ? '' : `&beat=${(ms / 1000).toFixed(1)}`}`
  const board = dailyLabel !== null ? `the ${GAME_NAME} Daily Challenge (${dailyLabel})` : `${GAME_NAME} board ${seed}`
  const message = assisted ? `Try ${board}.` : `I solved ${board} in ${formatTime(ms)}. Can you beat it?`
  const beatBy = toBeat !== null && !assisted ? toBeat - ms : null
  const best = newBest && !assisted

  useEffect(() => {
    const t = setTimeout(() => {
      play('lock')
      haptic('success')
    }, SEAL_HITS * 1000)
    return () => clearTimeout(t)
  }, [])

  return (
    <motion.div
      className="success on-lid"
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle solved"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="lid-face"
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      >
        <div className="lid-heading" aria-hidden>
          <span className="lid-lockup">
            <LidMark />
            <span className="lid-title">{GAME_NAME}</span>
          </span>
        </div>

        <motion.div
          className="win-paper"
          initial={{ y: 40, rotate: 7, opacity: 0 }}
          animate={{ y: 0, rotate: 2.5, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22, delay: PAPER_IN }}
        >
          <span className="paper-tape" aria-hidden />
          <div className="paper-head">
            <span className="paper-title">{dailyLabel !== null ? `Daily, ${dailyLabel}` : 'Solved'}</span>
            {(assisted || best) && (
              <motion.span
                className={`paper-stamp ${assisted ? 'hint' : 'best'}`}
                initial={{ scale: 1.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 600, damping: 22, delay: SEAL_HITS + 0.3 }}
              >
                {assisted ? <IconHint /> : <IconTrophyFilled />}
                {assisted ? 'With a hint' : 'New best'}
              </motion.span>
            )}
          </div>

          <div className="paper-board">
            <span className="paper-cols" aria-hidden>
              {Array.from({ length: SIZE }, (_, i) => (
                <span key={i}>{i + 1}</span>
              ))}
            </span>
            <span className="paper-rows" aria-hidden>
              {ROWS.split('').map((r) => (
                <span key={r}>{r}</span>
              ))}
            </span>
            <span className="paper-grid" role="img" aria-label="This board's blocks">
              {Array.from({ length: SIZE * SIZE }, (_, i) =>
                blocks.has(i) ? <i key={i} className="ink" style={inkStyle(i)} /> : <i key={i} />,
              )}
            </span>
          </div>

          {/* The seed keeps to the left; the right of the foot is left clear for the time note. */}
          <div className="paper-foot">
            <button className="paper-seed" onClick={() => copy(seed)} aria-label={`Copy seed ${seed}`}>
              <span className="paper-no">Seed</span>
              {/* Same as the seed on the frame: the code turns into "Copied" for a moment, keeping its width. */}
              <span className="paper-seed-box">
                <span className={`paper-code seed-swap ${copied ? 'is-copied' : ''}`}>
                  <span>{seed}</span>
                  <span aria-hidden={!copied}>Copied</span>
                </span>
                {copied ? <IconCheck /> : <IconCopy />}
              </span>
            </button>
          </div>

          {/* The time, on a sticky note slapped onto the label's corner. */}
          <motion.div
            className={`time-note ${noteTone(ms, assisted)}`}
            initial={{ x: 40, y: -50, rotate: 20, scale: 1.15, opacity: 0 }}
            animate={{ x: 0, y: 0, rotate: 6, scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24, delay: SEAL_HITS - 0.2 }}
            aria-label={`Time ${formatTime(ms)}`}
          >
            <span className="time-note-label">Time</span>
            <span className="time-note-value">{formatTime(ms)}</span>
          </motion.div>
        </motion.div>

        <motion.div
          className="lid-actions"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: SEAL_HITS + 0.2 }}
        >
          {beatBy !== null && (
            <p className={`beat-result ${beatBy > 0 ? 'won' : 'lost'}`}>
              {beatBy > 0
                ? `You beat ${formatTime(toBeat!)} by ${(beatBy / 1000).toFixed(1)}s`
                : `${formatTime(toBeat!)} still stands, ${(-beatBy / 1000).toFixed(1)}s to go`}
            </p>
          )}
          <button className="lid-btn primary" onClick={onNewRun} autoFocus>
            New run
          </button>
          <button className="lid-btn share" onClick={() => share({ title: GAME_NAME, text: message, url: link }, { daily: dailyLabel !== null })}>
            {shared ? <IconCheck /> : <IconShare />} {shared ? 'Link copied' : assisted ? 'Share this board' : 'Challenge a friend'}
          </button>
          <button className="lid-btn secondary" onClick={onMainScreen}>
            Main screen
          </button>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
