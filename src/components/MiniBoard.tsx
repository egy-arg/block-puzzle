import type { CSSProperties } from 'react'
import { PIECE_BY_ID, hueStyle, type PieceId } from '../game/pieces'
import { setupFromSeed } from '../game/seed'
import { solve } from '../game/solver'

/** A fixed example game for the pictures: the board, its blocks and one full solution. */
const EXAMPLE_SEED = 'K7QM-3PZD'
const { blockers } = setupFromSeed(EXAMPLE_SEED)
const solution = solve(blockers) ?? []

/** The example after `pieces` pieces are placed (0 = just rolled, 9 = full). */
export function exampleAt(pieces: number) {
  const occupied = new Map<number, PieceId>()
  for (const p of solution.slice(0, pieces)) for (const c of p.cells) occupied.set(c, p.pieceId)
  return { blocks: new Set(blockers), occupied }
}
export const EXAMPLE_PIECES = solution.length

interface Props {
  /** 'empty' shows the board before the roll. */
  pieces: number | 'empty'
  size?: number
  className?: string
}

/** A small picture of the real board, drawn with the game's own tiles and iron blocks. */
export function MiniBoard({ pieces, size = 120, className = '' }: Props) {
  const { blocks, occupied } = pieces === 'empty' ? { blocks: new Set<number>(), occupied: new Map<number, PieceId>() } : exampleAt(pieces)
  const cell = (size - 5 * 3 - 2 * 4) / 6
  return (
    <div className={`mini-board ${className}`} style={{ '--mc': `${cell}px` } as CSSProperties} aria-hidden>
      {Array.from({ length: 36 }, (_, i) => {
        if (blocks.has(i)) return <span key={i} className="mb-cell iron" />
        const p = occupied.get(i)
        if (p) return <span key={`${i}-${p}`} className="mb-cell tile" style={hueStyle(PIECE_BY_ID[p].hue)} />
        return <span key={i} className="mb-cell well" />
      })}
    </div>
  )
}
