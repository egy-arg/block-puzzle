export const GAME_NAME = 'Tactile'

interface Props {
  /** When given, the wordmark is a button (during a game it opens the pause menu). */
  onClick?: () => void
  label?: string
}

export function Wordmark({ onClick, label }: Props) {
  const content = (
    <>
      <span className="wordmark-mark" aria-hidden>
        <span style={{ background: 'var(--piece-red)' }} />
        <span style={{ background: 'var(--piece-yellow)' }} />
        <span style={{ background: 'var(--piece-sky)' }} />
        <span style={{ background: 'var(--wood-dark)' }} />
      </span>
      <span className="wordmark-text">{GAME_NAME}</span>
    </>
  )
  return onClick ? (
    <button className="wordmark wordmark-button" onClick={onClick} aria-label={label} title={label}>
      {content}
    </button>
  ) : (
    <div className="wordmark">{content}</div>
  )
}
