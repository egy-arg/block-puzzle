import type { CSSProperties, PointerEvent, Ref } from 'react'
import { ROWS } from '../game/dice'
import { PIECE_BY_ID, SIZE, hueStyle, type Hue, type PieceId } from '../game/pieces'

/** Where a dragged piece would land: shown in its colour with a green edge, or red where it clashes. */
export interface Ghost {
  cells: Set<number>
  valid: boolean
  hue: Hue
}

/** Pieces that just landed, so their tiles squash once. `key` restarts the animation. */
export interface Landing {
  ids: Set<PieceId>
  key: number
}

interface Props {
  /** Cells covered by iron blocks, in the order the dice rolled them. */
  blocks: Set<number>
  occupied?: Map<number, PieceId>
  preview?: Ghost
  landing?: Landing | null
  /** Changes once per new game: the blocks stamp down and the board thuds. */
  stampKey?: string | null
  selected?: PieceId | null
  gridRef?: Ref<HTMLDivElement>
  labels?: boolean
  rolling?: boolean
  onPiecePointerDown?: (id: PieceId, e: PointerEvent<HTMLDivElement>) => void
  className?: string
}

/** Where each puff of dust drifts when a block lands. */
const DUST = [
  { x: '-60%', y: '10%' },
  { x: '60%', y: '10%' },
  { x: '-35%', y: '45%' },
  { x: '35%', y: '45%' },
]

export function Board({
  blocks,
  occupied,
  preview,
  landing,
  stampKey,
  selected,
  gridRef,
  labels = true,
  rolling,
  onPiecePointerDown,
  className = '',
}: Props) {
  const order = [...blocks]
  const stamping = !!stampKey && !rolling
  return (
    <div
      key={stampKey ?? 'board'}
      className={`tray ${labels ? 'with-labels' : ''} ${stamping ? 'thud' : ''} ${className}`}
      style={{ '--blocks': order.length } as CSSProperties}
    >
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
          const ghost = preview?.cells.has(i) ? (preview.valid ? 'ghost-valid' : 'ghost-invalid') : ''
          if (blocked)
            return (
              <div
                key={i}
                className={`cell iron ${stamping ? 'stamping' : ''} ${ghost && 'clash'}`}
                style={{ '--order': order.indexOf(i) } as CSSProperties}
                role="gridcell"
                aria-label="Blocked"
              >
                {stamping &&
                  DUST.map((d, n) => (
                    <span key={n} className="dust" style={{ '--dx': d.x, '--dy': d.y } as CSSProperties} aria-hidden />
                  ))}
              </div>
            )
          if (piece) {
            const lands = landing?.ids.has(piece)
            return (
              <div
                key={lands ? `${i}-${landing!.key}` : i}
                className={`cell tile placed ${lands ? 'landing' : ''} ${selected === piece ? 'selected' : ''} ${ghost && 'clash'}`}
                style={hueStyle(PIECE_BY_ID[piece].hue)}
                role="gridcell"
                aria-label={PIECE_BY_ID[piece].name}
                onPointerDown={(e) => onPiecePointerDown?.(piece, e)}
              />
            )
          }
          return (
            <div
              key={i}
              className={`cell well ${ghost}`}
              style={ghost === 'ghost-valid' ? hueStyle(preview!.hue) : undefined}
              role="gridcell"
            />
          )
        })}
      </div>
    </div>
  )
}
