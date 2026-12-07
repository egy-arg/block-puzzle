export const GAME_NAME = 'Untitled'

export function Wordmark() {
  return (
    <div className="wordmark">
      <div className="wordmark-mark" aria-hidden>
        <span style={{ background: 'var(--piece-red)' }} />
        <span style={{ background: 'var(--piece-yellow)' }} />
        <span style={{ background: 'var(--piece-sky)' }} />
        <span style={{ background: 'var(--wood-dark)' }} />
      </div>
      <span className="wordmark-text">{GAME_NAME}</span>
    </div>
  )
}
