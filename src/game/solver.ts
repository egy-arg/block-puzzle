import { PIECES, SIZE, allOrientations, type Cell, type PieceId } from './pieces'

export interface Placement {
  pieceId: PieceId
  /** Board cell indices (row * 6 + col) the piece covers. */
  cells: number[]
}

interface Candidate {
  pieceId: PieceId
  /** Offsets relative to the shape's first cell in reading order. */
  offsets: Cell[]
}

const CANDIDATES: Candidate[][] = PIECES.map((p) =>
  allOrientations(p.cells).map((o) => {
    const [ar, ac] = o[0]
    return { pieceId: p.id, offsets: o.map(([r, c]) => [r - ar, c - ac] as Cell) }
  }),
)

/**
 * Fills every free cell with the pieces not already used.
 * `filled` marks blocked cells and cells covered by `fixed` placements.
 * Returns the full set of placements (fixed + found) or null.
 */
export function solve(blocked: number[], fixed: Placement[] = []): Placement[] | null {
  const board = new Array<boolean>(SIZE * SIZE).fill(false)
  for (const i of blocked) board[i] = true
  const used = new Set<PieceId>()
  for (const p of fixed) {
    used.add(p.pieceId)
    for (const i of p.cells) {
      if (board[i]) return null
      board[i] = true
    }
  }
  const groups = CANDIDATES.filter((g) => !used.has(g[0].pieceId))
  const remaining = groups.reduce((n, g) => n + g[0].offsets.length, 0)
  if (remaining !== board.filter((b) => !b).length) return null

  const out: Placement[] = []
  const free = new Array<boolean>(groups.length).fill(true)

  const step = (from: number): boolean => {
    let idx = from
    while (idx < board.length && board[idx]) idx++
    if (idx === board.length) return true
    const r = Math.floor(idx / SIZE)
    const c = idx % SIZE
    for (let g = 0; g < groups.length; g++) {
      if (!free[g]) continue
      for (const cand of groups[g]) {
        const cells: number[] = []
        let ok = true
        for (const [dr, dc] of cand.offsets) {
          const rr = r + dr
          const cc = c + dc
          if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE || board[rr * SIZE + cc]) {
            ok = false
            break
          }
          cells.push(rr * SIZE + cc)
        }
        if (!ok) continue
        for (const i of cells) board[i] = true
        free[g] = false
        out.push({ pieceId: cand.pieceId, cells })
        if (step(idx + 1)) return true
        out.pop()
        free[g] = true
        for (const i of cells) board[i] = false
      }
    }
    return false
  }

  return step(0) ? [...fixed, ...out] : null
}
