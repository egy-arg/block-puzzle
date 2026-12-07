import { useState, type FormEvent } from 'react'
import { formatSeedInput } from '../game/seed'

export const HOLD_MS = 650

interface Props {
  holding: boolean
  tooShort: boolean
  onHoldStart: () => void
  onHoldEnd: () => void
  onPlaySeed: (seed: string) => void
}

export function RollPanel({ holding, tooShort, onHoldStart, onHoldEnd, onPlaySeed }: Props) {
  const [seed, setSeed] = useState('')
  const { complete } = formatSeedInput(seed)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (complete) onPlaySeed(seed)
  }

  return (
    <div className="roll-panel">
      <div className="stack-12">
        <span className="label">New puzzle</span>
        <h1 className="headline">Roll the seven blocks</h1>
        <p className="lede">
          Hold the button to shake the dice. Let go and seven iron blocks drop onto the board. Fill every square
          that’s left with the nine blue pieces.
        </p>
      </div>
      <div className={`dice-row ${holding ? 'shaking' : ''}`} aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="die iron" style={{ animationDelay: `${i * -37}ms` }} />
        ))}
      </div>
      <button
        className={`hold-button ${holding ? 'holding' : ''}`}
        style={{ ['--hold-ms' as string]: `${HOLD_MS}ms` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          onHoldStart()
        }}
        onPointerUp={onHoldEnd}
        onPointerCancel={onHoldEnd}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault()
            onHoldStart()
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') onHoldEnd()
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="hold-progress" />
        <span className="hold-label">{holding ? 'Shaking…' : tooShort ? 'Hold a little longer' : 'Hold to roll'}</span>
      </button>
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
    </div>
  )
}
