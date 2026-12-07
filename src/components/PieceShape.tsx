import type { CSSProperties, PointerEvent } from 'react'
import { bounds, hueStyle, type Cell, type Hue } from '../game/pieces'

interface Props {
  cells: Cell[]
  hue: Hue
  className?: string
  style?: CSSProperties
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void
}

/** A piece drawn as separate wooden tiles on a grid sized by the --tile variable. */
export function PieceShape({ cells, hue, className = '', style, onPointerDown }: Props) {
  const { rows, cols } = bounds(cells)
  return (
    <div
      className={`piece-shape ${className}`}
      style={{ gridTemplateColumns: `repeat(${cols}, var(--tile))`, gridTemplateRows: `repeat(${rows}, var(--tile))`, ...style }}
      onPointerDown={onPointerDown}
    >
      {cells.map(([r, c]) => (
        <div
          key={`${r}-${c}`}
          className="tile"
          style={{ gridRow: r + 1, gridColumn: c + 1, ...hueStyle(hue) }}
        />
      ))}
    </div>
  )
}
