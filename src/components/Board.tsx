import type { CSSProperties, PointerEvent, ReactNode, Ref } from 'react'
import { ROWS } from '../game/dice'
import { LAST_WAVE, WAVE_IMPACTS, stampTiming } from '../feel/stamp'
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
  /** Things engraved on or attached to the wooden frame (time, seed, pegs). */
  frame?: ReactNode
}

/**
 * Where each die is thrown from, relative to its square (in % of a cell): mostly from the
 * upper right, where the roll happens, with a different spin each so they don't move as one.
 */
const THROWS = [
  { x: '320%', y: '-260%', r: '-420deg' },
  { x: '420%', y: '-120%', r: '380deg' },
  { x: '260%', y: '-340%', r: '520deg' },
  { x: '380%', y: '-60%', r: '-360deg' },
  { x: '480%', y: '-220%', r: '460deg' },
  { x: '300%', y: '-300%', r: '-540deg' },
  { x: '440%', y: '-160%', r: '400deg' },
]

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
  frame,
}: Props) {
  const order = [...blocks]
  const stamping = !!stampKey && !rolling
  return (
    <div
      key={stampKey ?? 'board'}
      className={`tray ${labels ? 'with-labels' : ''} ${frame ? 'framed' : ''} ${stamping ? 'thud' : ''} ${className}`}
      style={{ '--thud-delay': `${WAVE_IMPACTS[LAST_WAVE]}ms` } as CSSProperties}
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
          if (blocked) {
            const { wave, delay } = stampTiming(order.indexOf(i))
            return (
              <div
                key={i}
                className={`cell iron ${stamping ? 'stamping' : ''} ${stamping && wave === LAST_WAVE ? 'heavy' : ''} ${ghost && 'clash'}`}
                style={
                  {
                    '--stamp-delay': `${delay}ms`,
                    '--fx': THROWS[order.indexOf(i) % THROWS.length].x,
                    '--fy': THROWS[order.indexOf(i) % THROWS.length].y,
                    '--fr': THROWS[order.indexOf(i) % THROWS.length].r,
                  } as CSSProperties
                }
                role="gridcell"
                aria-label="Blocked"
              >
                {stamping &&
                  DUST.map((d, n) => (
                    <span key={n} className="dust" style={{ '--dx': d.x, '--dy': d.y } as CSSProperties} aria-hidden />
                  ))}
              </div>
            )
          }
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
      {frame}
    </div>
  )
}
