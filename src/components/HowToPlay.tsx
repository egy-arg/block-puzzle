import { motion } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { PiArrowClockwiseBold, PiCaretLeftBold, PiCaretRightBold, PiArrowRightBold, PiArrowUUpLeftBold, PiCheckBold, PiCopyBold, PiHandPointingFill, PiLightbulbFill } from 'react-icons/pi'
import { hueStyle, type Hue } from '../game/pieces'
import { EXAMPLE_PIECES, MiniBoard } from './MiniBoard'

const SEEN_KEY = 'tactile.seen-how-to-play'

export function hasSeenHowToPlay(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1')
  } catch {
    /* storage unavailable */
  }
}

/** Counts 0, 1, 2… every `ms`, wrapping at `frames`: drives the looping pictures. */
function useLoop(frames: number, ms: number) {
  const [f, setF] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setF((x) => (x + 1) % frames), ms)
    return () => clearInterval(t)
  }, [frames, ms])
  return f
}

/** A piece drawn from a 0/1 grid, in the game's own tile style. */
function Shape({ cells, cols, hue, className = '', style }: { cells: number[]; cols: number; hue: Hue; className?: string; style?: CSSProperties }) {
  return (
    <span className={`how-shape ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, var(--hc))`, ...style }}>
      {cells.map((on, i) => (
        <span key={i} className={on ? 'mb-cell tile' : 'mb-cell'} style={on ? hueStyle(hue) : undefined} />
      ))}
    </span>
  )
}

const Hand = ({ className = '' }: { className?: string }) => (
  <span className={`how-hand ${className}`} aria-hidden>
    <PiHandPointingFill />
  </span>
)

/** 1 · The dice are thrown and land as iron blocks. */
function RollPicture() {
  const f = useLoop(6, 600)
  return <MiniBoard key={f === 0 ? 'a' : 'b'} pieces={f === 0 ? 'empty' : 0} size={132} className={f === 1 ? 'dice-land' : ''} />
}

/** 2 · Drag a piece into its place. */
function DragPicture() {
  return (
    <span className="how-scene drag-scene">
      <Shape cells={[1, 1, 1, 0, 1, 0]} cols={3} hue="orange" className="slot" />
      <span className="drag-mover">
        <Shape cells={[1, 1, 1, 0, 1, 0]} cols={3} hue="orange" />
        <Hand />
      </span>
    </span>
  )
}

/** 3 · Tap a piece to turn it. */
function TurnPicture() {
  return (
    <span className="how-scene turn-scene">
      <Shape cells={[1, 0, 1, 0, 1, 1]} cols={2} hue="sky" className="turning" />
      <PiArrowClockwiseBold className="turn-arrow" />
      <Hand className="tapping" />
    </span>
  )
}

/** 4 · Hold a piece until the ring closes, and it mirrors. */
function FlipPicture() {
  return (
    <span className="how-scene flip-scene">
      <span className="mirror-line" />
      <Shape cells={[1, 1, 0, 0, 1, 1]} cols={3} hue="green" className="flipping" />
      <svg className="hold-ring" viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="28" className="ring-bg" />
        <circle cx="32" cy="32" r="28" className="ring-fg" pathLength={100} />
      </svg>
      <Hand className="holding-hand" />
    </span>
  )
}

/** 5 · Fill every square: the board fills up and the clock stops. */
function FillPicture() {
  const f = useLoop(EXAMPLE_PIECES + 4, 480)
  return <MiniBoard pieces={Math.min(f, EXAMPLE_PIECES)} size={132} />
}

/** 6 · The seed is copied, and the same seed always lays out the same board. */
function SeedPicture() {
  return (
    <span className="how-scene seed-scene">
      <span className="how-seed">
        <span className="how-seed-word">Seed</span>
        <span className="how-seed-box">
          <span className="how-seed-code">K7QM-3PZD</span>
          <span className="how-seed-copied">Copied</span>
          <span className="how-seed-icon">
            <PiCopyBold className="icon-copy" />
            <PiCheckBold className="icon-done" />
          </span>
        </span>
        <Hand className="seed-hand" />
      </span>
      <PiArrowRightBold className="seed-arrow" />
      <MiniBoard pieces={0} size={96} className="seed-board" />
    </span>
  )
}

const STEPS: { picture: ReactNode; title: string; text: ReactNode }[] = [
  {
    picture: <RollPicture />,
    title: 'Shake the cup.',
    text: 'Hold it, then let go: seven iron dice land on the board. Their squares are taken.',
  },
  {
    picture: <DragPicture />,
    title: 'Drag the pieces in.',
    text: 'Pick a piece up and drop it on the board. Green means it fits; red means something is in the way.',
  },
  {
    picture: <TurnPicture />,
    title: 'Tap to turn.',
    text: (
      <>
        Tap a piece to rotate it, or press <kbd>R</kbd>.
      </>
    ),
  },
  {
    picture: <FlipPicture />,
    title: 'Flip to mirror.',
    text: (
      <>
        Press and hold a piece until the ring closes, use the Flip button, or press <kbd>F</kbd>.
      </>
    ),
  },
  {
    picture: <FillPicture />,
    title: 'Fill every square.',
    text: 'All nine pieces fit exactly. The clock stops when the last one goes in.',
  },
  {
    picture: <SeedPicture />,
    title: 'Share the board.',
    text: 'Every board has a seed. Tap it to copy, and anyone who plays that seed gets the same board, so you can race a friend.',
  },
]

/** How long each page stays open while the booklet turns its own pages. */
const PAGE_MS = 3800

/**
 * How to play: a booklet, one step per page, each with its own looping picture of the real
 * thing. It turns its own pages until you take over with Back, Next or the dots.
 */
export function HowToPlay({ onClose }: { onClose: () => void }) {
  const okRef = useRef<HTMLButtonElement>(null)
  const [page, setPage] = useState(0)
  const [auto, setAuto] = useState(true)
  useEffect(() => okRef.current?.focus(), [])
  useEffect(() => {
    if (!auto) return
    const t = setTimeout(() => setPage((p) => (p + 1) % STEPS.length), PAGE_MS)
    return () => clearTimeout(t)
  }, [auto, page])

  const go = (n: number) => {
    setAuto(false)
    setPage(n)
  }
  const last = page === STEPS.length - 1
  const step = STEPS[page]

  const close = () => {
    markSeen()
    onClose()
  }

  return (
    <motion.div
      className="overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={(e) => e.target === e.currentTarget && close()}
      onKeyDown={(e) => e.key === 'Escape' && close()}
    >
      <motion.div
        className="dialog how-to-play"
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-title"
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      >
        <div className="stack-12">
          <span className="label">How to play</span>
          <h2 id="how-title" className="dialog-title">
            Fill the box
          </h2>
        </div>
        <div className="how-page" key={page}>
          <span className="how-picture" aria-hidden>
            {step.picture}
          </span>
          <p className="how-words" aria-live="polite">
            <span className="step-num">{page + 1}</span>
            <span>
              <strong>{step.title}</strong> {step.text}
            </span>
          </p>
        </div>
        {/* Turn the page: arrows either side of the dots. Back is always there (faded on the
            first page), and on the last page Next becomes a check with "Got it". */}
        <div className="how-nav">
          <button className="page-arrow" onClick={() => go(page - 1)} disabled={page === 0} aria-label="Previous step">
            <PiCaretLeftBold />
          </button>
          <span className="how-dots">
            {STEPS.map((s, i) => (
              <button
                key={s.title}
                className={i === page ? 'on' : ''}
                onClick={() => go(i)}
                aria-label={`Step ${i + 1}: ${s.title}`}
                aria-current={i === page ? 'step' : undefined}
              />
            ))}
          </span>
          <button
            ref={okRef}
            className={`page-arrow next ${last ? 'done' : ''}`}
            onClick={() => (last ? close() : go(page + 1))}
            aria-label={last ? 'Got it' : 'Next step'}
          >
            {last ? (
              <>
                <PiCheckBold /> <span>Got it</span>
              </>
            ) : (
              <PiCaretRightBold />
            )}
          </button>
        </div>
        <p className="how-tip">
          Stuck? <PiLightbulbFill /> shows a hint and <PiArrowUUpLeftBold /> takes a move back.{' '}
          <button className="how-skip" onClick={close}>
            Skip
          </button>
        </p>
      </motion.div>
    </motion.div>
  )
}
