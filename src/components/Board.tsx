import type { PointerEvent, Ref } from 'react'
import { ROWS } from '../game/dice'
import { PIECE_BY_ID, SIZE, hueStyle, type PieceId } from '../game/pieces'

interface Props {
  /** Cells covered by iron blocks. */
  blocks: Set<number>
  occupied?: Map<number, PieceId>
  preview?: Set<number>
  selected?: PieceId | null
  gridRef?: Ref<HTMLDivElement>
  labels?: boolean
  rolling?: boolean
  onPiecePointerDown?: (id: PieceId, e: PointerEvent<HTMLDivElement>) => void
  className?: string
}

export function Board({ blocks, occupied, preview, selected, gridRef, labels = true, rolling, onPiecePointerDown, className = '' }: Props) {
  return (
    <div className={`tray ${labels ? 'with-labels' : ''} ${className}`}>
      {labels && (
        <>
          <div className="col-labels" aria-hidden>
            {Array.from({ length: SIZE }, (_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <div className="row-labels" aria-hidden>
            {ROWS.split('').map((r) => (
              <span key={r}>{r}</span>
            ))}
          </div>
        </>
      )}
      <div className={`grid ${rolling ? 'rolling' : ''}`} ref={gridRef} role="grid" aria-label="Board">
        {Array.from({ length: SIZE * SIZE }, (_, i) => {
          const blocked = blocks.has(i)
          const piece = occupied?.get(i)
          if (blocked) return <div key={i} className="cell iron" role="gridcell" aria-label="Blocked" />
          if (piece)
            return (
              <div
                key={i}
                className={`cell tile placed ${selected === piece ? 'selected' : ''}`}
                style={hueStyle(PIECE_BY_ID[piece].hue)}
                role="gridcell"
                aria-label={PIECE_BY_ID[piece].name}
                onPointerDown={(e) => onPiecePointerDown?.(piece, e)}
              />
            )
          return <div key={i} className={`cell well ${preview?.has(i) ? 'preview' : ''}`} role="gridcell" />
        })}
      </div>
    </div>
  )
}
