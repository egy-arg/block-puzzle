export const GAME_NAME = 'Tactile'

interface Props {
  /** When given, the wordmark is a button (during a game it opens the pause menu). */
  onClick?: () => void
  label?: string
}

export function Wordmark({ onClick, label }: Props) {
  const content = (
    <>
      <img className="wordmark-mark" src="/tactile-icon.png" alt="" width={32} height={32} />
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
