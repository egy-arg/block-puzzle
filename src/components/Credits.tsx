import { motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { hueStyle, type Hue } from '../game/pieces'
import { LidMark } from './LidMark'


interface Credit {
  name: string
  href?: string
  note: string
  hue: Hue
}

const GENIUS = 'https://www.happypuzzle.co.uk/family-puzzles-and-games/the-genius-collection/genius-square'
const MAKER = 'https://egyarg.com/'

const TOOLS: Credit[] = [
  { name: 'Allo', href: 'https://allo.joshpuckett.me', note: 'typeface', hue: 'red' },
  { name: 'Reicon', href: 'https://reicon.dev', note: 'icons', hue: 'orange' },
  { name: 'Phosphor', href: 'https://phosphoricons.com', note: 'one icon', hue: 'yellow' },
  { name: 'Motion', href: 'https://motion.dev', note: 'animation', hue: 'green' },
  { name: 'React', href: 'https://react.dev', note: 'and Vite', hue: 'sky' },
  { name: 'Web Audio', note: 'sound', hue: 'purple' },
]

const L = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener">
    {children}
  </a>
)

/** Who and what made the game, printed on the back of the box: opened from the footer. */
export function Credits({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus(), [])

  return (
    <motion.div
      className="overlay credits-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      {/* Arrives like How to play: a short rise and settle. */}
      <motion.div
        className="cr-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="credits-title"
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      >
        <div className="cr-box-panel">
          <header className="cr-box-head">
            <LidMark className="cr-box-mark" />
            <h2 id="credits-title" className="cr-box-title">
              Tactile
            </h2>
            <p className="cr-box-tag">Think inside the box.</p>
          </header>
          <p className="cr-box-based">
            Based on the board game <L href={GENIUS}>The Genius Square</L>
          </p>
          <div className="cr-tiles">
            {TOOLS.map((c) =>
              c.href ? (
                <a key={c.name} className="cr-tile" style={hueStyle(c.hue)} href={c.href} target="_blank" rel="noopener">
                  <strong>{c.name}</strong>
                  <span>{c.note}</span>
                </a>
              ) : (
                <span key={c.name} className="cr-tile" style={hueStyle(c.hue)}>
                  <strong>{c.name}</strong>
                  <span>{c.note}</span>
                </span>
              ),
            )}
          </div>
          <footer className="cr-box-foot">
            <p className="cr-box-maker">
              Designed and made by <L href={MAKER}>Egy Arganatha</L>
            </p>
            <p className="cr-box-legal">Independent fan project. Not affiliated with The Genius Square or its makers.</p>
          </footer>
        </div>
        <button ref={closeRef} className="btn secondary" onClick={onClose}>
          Close
        </button>
      </motion.div>
    </motion.div>
  )
}
