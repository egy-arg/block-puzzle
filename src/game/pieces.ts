export const SIZE = 6

/** [row, col] */
export type Cell = readonly [number, number]

export type PieceId = 'i4' | 't' | 'o' | 's' | 'corner' | 'l' | 'i3' | 'domino' | 'mono'

export type Hue = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'sky' | 'indigo' | 'purple' | 'pink'

export interface PieceDef {
  id: PieceId
  name: string
  cells: Cell[]
  /** Each piece has its own hue so neighbours on the board are easy to tell apart. */
  hue: Hue
}

export const PIECES: PieceDef[] = [
  { id: 'i4', name: 'Long bar', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], hue: 'red' },
  { id: 't', name: 'T', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], hue: 'orange' },
  { id: 'o', name: 'Square', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], hue: 'yellow' },
  { id: 's', name: 'Zigzag', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], hue: 'green' },
  { id: 'corner', name: 'Corner', cells: [[0, 1], [1, 0], [1, 1]], hue: 'teal' },
  { id: 'l', name: 'L', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], hue: 'sky' },
  { id: 'i3', name: 'Short bar', cells: [[0, 0], [0, 1], [0, 2]], hue: 'indigo' },
  { id: 'domino', name: 'Pair', cells: [[0, 0], [0, 1]], hue: 'purple' },
  { id: 'mono', name: 'Single', cells: [[0, 0]], hue: 'pink' },
]

export const PIECE_BY_ID = Object.fromEntries(PIECES.map((p) => [p.id, p])) as Record<PieceId, PieceDef>

export interface Orientation {
  rot: number
  flip: boolean
}

export function normalize(cells: Cell[]): Cell[] {
  const minR = Math.min(...cells.map((c) => c[0]))
  const minC = Math.min(...cells.map((c) => c[1]))
  return cells
    .map(([r, c]) => [r - minR, c - minC] as Cell)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
}

/** Flip (mirror) first, then rotate clockwise `rot` quarter turns. */
export function orient(cells: Cell[], { rot, flip }: Orientation): Cell[] {
  let out = cells.map(([r, c]) => [r, flip ? -c : c] as Cell)
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([r, c]) => [c, -r] as Cell)
  return normalize(out)
}

export function bounds(cells: Cell[]) {
  return {
    rows: Math.max(...cells.map((c) => c[0])) + 1,
    cols: Math.max(...cells.map((c) => c[1])) + 1,
  }
}

const key = (cells: Cell[]) => cells.map((c) => c.join(',')).join(';')

/** Every distinct orientation of a shape. */
export function allOrientations(cells: Cell[]): Cell[][] {
  const seen = new Map<string, Cell[]>()
  for (const flip of [false, true])
    for (let rot = 0; rot < 4; rot++) {
      const o = orient(cells, { rot, flip })
      seen.set(key(o), o)
    }
  return [...seen.values()]
}

/** CSS custom properties that colour a tile in a piece's hue. */
export function hueStyle(hue: Hue): Record<string, string> {
  return { '--c': `var(--piece-${hue})`, '--c-lip': `var(--piece-${hue}-lip)` }
}
