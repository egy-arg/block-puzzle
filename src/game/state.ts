import { PIECES, PIECE_BY_ID, SIZE, normalize, orient, type Cell, type Orientation, type PieceId } from './pieces'
import type { GameSetup } from './seed'
import type { Placement } from './solver'

export interface PieceState {
  orientation: Orientation
  /** Board index of the shape's top-left bounding-box corner, or null when in the tray. */
  at: number | null
}

export type Phase = 'idle' | 'playing' | 'paused' | 'won'

export interface GameState {
  phase: Phase
  setup: GameSetup | null
  pieces: Record<PieceId, PieceState>
  selected: PieceId | null
  startedAt: number
  endedAt: number | null
  /** When the current pause began. */
  pausedAt: number | null
  /** Total time spent paused, left out of the solve time. */
  pausedMs: number
  assisted: boolean
  /** Board snapshots for undo and redo. */
  past: Pieces[]
  future: Pieces[]
  /** The board as it was when the current drag picked a piece up. */
  grabbed: Pieces | null
}

export type Pieces = Record<PieceId, PieceState>

export type Action =
  | { type: 'start'; setup: GameSetup; now: number }
  | { type: 'place'; id: PieceId; at: number | null; now: number }
  | { type: 'transform'; id: PieceId; kind: 'rotate' | 'flip' }
  | { type: 'select'; id: PieceId | null }
  | { type: 'hint'; solution: Placement[]; now: number }
  | { type: 'clear' }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | { type: 'reset' }
  /** A drag has started: remember the board, and lift the piece off it if it was placed. */
  | { type: 'grab'; id: PieceId }
  /** A drag was abandoned: put everything back as it was. */
  | { type: 'cancelDrag' }
  | { type: 'undo' }
  | { type: 'redo'; now: number }

const freshPieces = () =>
  Object.fromEntries(PIECES.map((p) => [p.id, { orientation: { rot: 0, flip: false }, at: null }])) as Record<
    PieceId,
    PieceState
  >

export const initialState: GameState = {
  phase: 'idle',
  setup: null,
  pieces: freshPieces(),
  selected: null,
  startedAt: 0,
  endedAt: null,
  pausedAt: null,
  pausedMs: 0,
  assisted: false,
  past: [],
  future: [],
  grabbed: null,
}

/** Solve time so far, not counting pauses. */
export function elapsedMs(state: GameState, now: number): number {
  if (state.phase === 'idle') return 0
  const end = state.endedAt ?? state.pausedAt ?? now
  return end - state.startedAt - state.pausedMs
}

export const shapeOf = (id: PieceId, o: Orientation) => orient(PIECE_BY_ID[id].cells, o)

/** Board indices a shape covers with its top-left at `origin`, or null if it leaves the board. */
export function cellsAt(shape: Cell[], origin: { r: number; c: number }): number[] | null {
  const out: number[] = []
  for (const [dr, dc] of shape) {
    const r = origin.r + dr
    const c = origin.c + dc
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return null
    out.push(r * SIZE + c)
  }
  return out
}

const originOf = (index: number) => ({ r: Math.floor(index / SIZE), c: index % SIZE })

export function placedCells(state: GameState, id: PieceId): number[] | null {
  const p = state.pieces[id]
  return p.at === null ? null : cellsAt(shapeOf(id, p.orientation), originOf(p.at))
}

/** index -> piece occupying it */
export function occupancy(state: GameState, except?: PieceId): Map<number, PieceId> {
  const map = new Map<number, PieceId>()
  for (const p of PIECES) {
    if (p.id === except) continue
    for (const i of placedCells(state, p.id) ?? []) map.set(i, p.id)
  }
  return map
}

/** The on-board cells a shape would cover at `origin`, ignoring what's already there. */
export function coverAt(shape: Cell[], origin: { r: number; c: number }): number[] {
  return shape
    .map(([dr, dc]) => [origin.r + dr, origin.c + dc])
    .filter(([r, c]) => r >= 0 && r < SIZE && c >= 0 && c < SIZE)
    .map(([r, c]) => r * SIZE + c)
}

/** Cells the piece would cover at `origin`, or null if that spot is taken or off the board. */
export function fit(state: GameState, id: PieceId, o: Orientation, origin: { r: number; c: number }) {
  const cells = cellsAt(shapeOf(id, o), origin)
  if (!cells || !state.setup) return null
  const blocked = new Set(state.setup.blockers)
  const taken = occupancy(state, id)
  return cells.every((i) => !blocked.has(i) && !taken.has(i)) ? cells : null
}

export function currentPlacements(state: GameState): Placement[] {
  return PIECES.flatMap((p) => {
    const cells = placedCells(state, p.id)
    return cells ? [{ pieceId: p.id, cells }] : []
  })
}

/** Turns a solver placement back into an orientation and origin. */
function fromPlacement({ pieceId, cells }: Placement): PieceState {
  const pts = cells.map((i) => [Math.floor(i / SIZE), i % SIZE] as Cell)
  const target = JSON.stringify(normalize(pts))
  for (const flip of [false, true])
    for (let rot = 0; rot < 4; rot++) {
      if (JSON.stringify(shapeOf(pieceId, { rot, flip })) === target) {
        const r = Math.min(...pts.map((p) => p[0]))
        const c = Math.min(...pts.map((p) => p[1]))
        return { orientation: { rot, flip }, at: r * SIZE + c }
      }
    }
  throw new Error(`No orientation of ${pieceId} matches placement`)
}

const allPlaced = (pieces: Record<PieceId, PieceState>) => PIECES.every((p) => pieces[p.id].at !== null)

function withWinCheck(state: GameState, now: number): GameState {
  return allPlaced(state.pieces) ? { ...state, phase: 'won', endedAt: now, selected: null } : state
}

function play(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'start':
      return { ...initialState, phase: 'playing', setup: action.setup, startedAt: action.now }
    case 'reset':
      return initialState
    case 'pause':
      return state.phase === 'playing' ? { ...state, phase: 'paused', pausedAt: action.now } : state
    case 'resume':
      return state.phase === 'paused' && state.pausedAt !== null
        ? { ...state, phase: 'playing', pausedMs: state.pausedMs + action.now - state.pausedAt, pausedAt: null }
        : state
    case 'select':
      return { ...state, selected: action.id }
    case 'clear':
      return { ...state, pieces: freshPieces(), selected: null }
    case 'place': {
      if (state.phase !== 'playing') return state
      const p = state.pieces[action.id]
      const pieces = { ...state.pieces, [action.id]: { ...p, at: action.at } }
      return withWinCheck({ ...state, pieces, selected: action.id }, action.now)
    }
    case 'transform': {
      if (state.phase !== 'playing') return state
      const p = state.pieces[action.id]
      const o = p.orientation
      const orientation =
        action.kind === 'rotate' ? { rot: (o.rot + 1) % 4, flip: o.flip } : { rot: (4 - o.rot) % 4, flip: !o.flip }
      let at = p.at
      if (at !== null && !fit(state, action.id, orientation, originOf(at))) at = null
      return { ...state, pieces: { ...state.pieces, [action.id]: { orientation, at } }, selected: action.id }
    }
    case 'hint': {
      if (state.phase !== 'playing') return state
      const solution = new Map(action.solution.map((p) => [p.pieceId, fromPlacement(p)]))
      const pieces = { ...state.pieces }
      // Send back anything that disagrees with the solution, then place one more piece.
      for (const p of PIECES) {
        const want = solution.get(p.id)!
        if (pieces[p.id].at !== null && (pieces[p.id].at !== want.at || !sameCells(state, p.id, want)))
          pieces[p.id] = { ...pieces[p.id], at: null }
      }
      const next = (state.setup?.trayOrder ?? []).find((id) => pieces[id].at === null)
      if (next) pieces[next] = solution.get(next)!
      return withWinCheck({ ...state, pieces, assisted: true, selected: next ?? null }, action.now)
    }
    case 'grab': {
      if (state.phase !== 'playing' || state.grabbed) return state
      const p = state.pieces[action.id]
      return { ...state, grabbed: state.pieces, pieces: { ...state.pieces, [action.id]: { ...p, at: null } } }
    }
    case 'cancelDrag':
      return state.grabbed ? { ...state, pieces: state.grabbed, grabbed: null } : state
    case 'undo': {
      if (state.phase !== 'playing' || state.grabbed || state.past.length === 0) return state
      const pieces = state.past[state.past.length - 1]
      return { ...state, pieces, past: state.past.slice(0, -1), future: [...state.future, state.pieces], selected: null }
    }
    case 'redo': {
      if (state.phase !== 'playing' || state.grabbed || state.future.length === 0) return state
      const pieces = state.future[state.future.length - 1]
      return withWinCheck(
        { ...state, pieces, future: state.future.slice(0, -1), past: [...state.past, state.pieces], selected: null },
        action.now,
      )
    }
  }
}

/** What undo cares about: where placed pieces sit and which way they face. Tray rotations don't count. */
function boardKey(pieces: Pieces): string {
  return JSON.stringify(PIECES.filter((p) => pieces[p.id].at !== null).map((p) => [p.id, pieces[p.id]]))
}

const MOVES = new Set<Action['type']>(['place', 'transform', 'clear', 'hint'])

export function reducer(state: GameState, action: Action): GameState {
  const next = play(state, action)
  if (!MOVES.has(action.type) || next === state) return next
  // A drag is one move, however many times the piece turned in the air.
  if (state.grabbed) {
    if (action.type !== 'place') return next
    const changed = boardKey(next.pieces) !== boardKey(state.grabbed)
    return { ...next, grabbed: null, ...(changed && { past: [...state.past, state.grabbed], future: [] }) }
  }
  if (boardKey(next.pieces) === boardKey(state.pieces)) return next
  return { ...next, past: [...state.past, state.pieces], future: [] }
}

function sameCells(state: GameState, id: PieceId, want: PieceState) {
  const a = placedCells(state, id)
  const b = cellsAt(shapeOf(id, want.orientation), originOf(want.at!))
  return JSON.stringify(a) === JSON.stringify(b)
}
