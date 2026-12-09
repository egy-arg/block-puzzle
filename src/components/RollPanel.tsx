import { useState, type CSSProperties, type FormEvent, type HTMLAttributes } from 'react'
import { PiHandPointingFill, PiQuestionBold } from 'react-icons/pi'
import { formatSeedInput } from '../game/seed'

export const HOLD_MS = 650

interface Props {
  holding: boolean
  tooShort: boolean
  onHoldStart: () => void
  onHoldEnd: () => void
  onPlaySeed: (seed: string) => void
  onHowToPlay: () => void
}

/** Press-and-hold behaviour for the bag: pointer, touch and keyboard. */
function holdHandlers(onHoldStart: () => void, onHoldEnd: () => void): HTMLAttributes<HTMLElement> {
  return {
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      onHoldStart()
    },
    onPointerUp: onHoldEnd,
    onPointerCancel: onHoldEnd,
    onKeyDown: (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault()
        onHoldStart()
      }
    },
    onKeyUp: (e) => {
      if (e.key === ' ' || e.key === 'Enter') onHoldEnd()
    },
    onContextMenu: (e) => e.preventDefault(),
  }
}

function SeedForm({ onPlaySeed }: { onPlaySeed: (seed: string) => void }) {
  const [seed, setSeed] = useState('')
  const { complete } = formatSeedInput(seed)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (complete) onPlaySeed(seed)
  }
  return (
    <form className="seed-entry" onSubmit={submit}>
      <label htmlFor="seed" className="label">
        Or play a seed
      </label>
      <div className="seed-row">
        <input
          id="seed"
          className="seed-input"
          value={seed}
          onChange={(e) => setSeed(formatSeedInput(e.target.value).value)}
          placeholder="XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
        />
        <button className="btn secondary" type="submit" disabled={!complete}>
          Play
        </button>
      </div>
    </form>
  )
}

/**
 * Where each die rests in the cup's mouth (a loose pile, not a grid), and how it bounces while
 * shaken: its own speed and starting point, so no two dice move together.
 */
const DICE_IN_CUP = [
  { x: 6, y: 14, r: -12, ms: 170, phase: 0.1 },
  { x: 26, y: 6, r: 8, ms: 210, phase: 0.6 },
  { x: 47, y: 12, r: -4, ms: 150, phase: 0.3 },
  { x: 68, y: 4, r: 15, ms: 190, phase: 0.8 },
  { x: 86, y: 13, r: -9, ms: 230, phase: 0.45 },
  { x: 37, y: -6, r: 22, ms: 160, phase: 0.7 },
  { x: 60, y: -9, r: -18, ms: 200, phase: 0.2 },
]

/** The dice cup: seven iron dice peek over the rim and tumble about while you hold it. */
function DiceCup() {
  return (
    <span className="obj-cup" aria-hidden>
      <span className="cup-blocks">
        {DICE_IN_CUP.map((d, i) => (
          <span
            key={i}
            className="mini iron"
            style={{ '--x': `${d.x}px`, '--y': `${d.y}px`, '--r': `${d.r}deg`, '--d': `${d.ms}ms`, '--delay': `${-d.ms * d.phase}ms` } as CSSProperties}
          />
        ))}
      </span>
      <span className="cup-rim" />
      <span className="cup-body" />
    </span>
  )
}

/** The menu: hold the dice cup to shake it, let go to throw the iron dice onto the board. */
export function RollPanel({ holding, tooShort, onHoldStart, onHoldEnd, onPlaySeed, onHowToPlay }: Props) {
  // A hand shows the press-and-hold until the visitor presses the cup once.
  const [tried, setTried] = useState(false)
  const start = () => {
    setTried(true)
    onHoldStart()
  }
  return (
    <div className="roll-panel">
      <div className="stack-12">
        <span className="label">New puzzle</span>
        <h1 className="headline">Shake the cup</h1>
        <p className="lede">
          Hold it to rattle the seven iron dice inside. Let go to throw them onto the board, then fill the rest with the
          nine pieces.
        </p>
        <button className="how-link" onClick={onHowToPlay}>
          <PiQuestionBold /> How to play
        </button>
      </div>
      <button
        className={`dice-cup ${tried ? '' : 'hinting'} ${holding ? 'shaking' : ''}`}
        aria-label="Hold to shake the dice cup, let go to throw the dice"
        {...holdHandlers(start, onHoldEnd)}
      >
        <DiceCup />
        {!tried && (
          <span className="hand-hint" aria-hidden>
            <PiHandPointingFill />
          </span>
        )}
        <span className="cup-label">{holding ? 'Shaking…' : tooShort ? 'Hold a little longer' : 'Hold to throw'}</span>
      </button>
      <SeedForm onPlaySeed={onPlaySeed} />
    </div>
  )
}
