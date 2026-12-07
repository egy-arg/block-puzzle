import { AnimatePresence, motion } from 'motion/react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  PiArrowClockwiseBold,
  PiBroomBold,
  PiArrowUUpLeftBold,
  PiArrowUUpRightBold,
  PiCopyBold,
  PiFlipHorizontalBold,
  PiLightbulbFill,
  PiPauseFill,
  PiTrophyBold,
} from 'react-icons/pi'
import { Board, type Landing } from './components/Board'
import { PieceShape } from './components/PieceShape'
import { PauseOverlay } from './components/PauseOverlay'
import { HOLD_MS, RollPanel } from './components/RollPanel'
import { WinOverlay } from './components/WinOverlay'
import { Wordmark } from './components/Wordmark'
import { DICE_CELLS } from './game/dice'
import { PIECES, PIECE_BY_ID, SIZE, bounds, type PieceId } from './game/pieces'
import { parseSeed, randomSeed, setupFromSeed } from './game/seed'
import { coverAt, currentPlacements, elapsedMs, fit, initialState, occupancy, reducer, shapeOf, type GameState } from './game/state'
import { requestSolve } from './solverClient'
import { formatClock, formatTime, readBest, writeBest } from './time'

/** How far above a finger a dragged piece floats, in px, so it isn't hidden under the thumb. */
const TOUCH_LIFT = 72
const DRAG_THRESHOLD = 6

interface Drag {
  id: PieceId
  pointerId: number
  x: number
  y: number
  startX: number
  startY: number
  touch: boolean
  moved: boolean
  fromBoard: boolean
}

interface Geometry {
  left: number
  top: number
  cell: number
  pitch: number
}

function measure(grid: HTMLDivElement | null): Geometry | null {
  const a = grid?.children[0]?.getBoundingClientRect()
  const b = grid?.children[1]?.getBoundingClientRect()
  if (!a || !b) return null
  return { left: a.left, top: a.top, cell: a.width, pitch: b.left - a.left }
}

/** Where the dragged piece's top-left lands, in board coordinates and screen pixels. */
function dropTarget(state: GameState, drag: Drag, geo: Geometry) {
  const o = state.pieces[drag.id].orientation
  const { rows, cols } = bounds(shapeOf(drag.id, o))
  const w = cols * geo.pitch - (geo.pitch - geo.cell)
  const h = rows * geo.pitch - (geo.pitch - geo.cell)
  const cy = drag.y - (drag.touch ? TOUCH_LIFT : 0)
  const left = drag.x - w / 2
  const top = cy - h / 2
  const origin = { r: Math.round((top - geo.top) / geo.pitch), c: Math.round((left - geo.left) / geo.pitch) }
  return {
    left,
    top,
    origin,
    /** Cells it would fill, or null when it doesn't fit there. */
    cells: fit(state, drag.id, o, origin),
    /** The board cells under it, fitting or not, for the ghost preview. */
    cover: coverAt(shapeOf(drag.id, o), origin),
  }
}

const randomBlocks = () => new Set(DICE_CELLS.map((faces) => faces[Math.floor(Math.random() * faces.length)]))

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [now, setNow] = useState(() => performance.now())
  const [best, setBest] = useState(readBest)
  const [newBest, setNewBest] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [holding, setHolding] = useState(false)
  const [tooShort, setTooShort] = useState(false)
  const [shuffleMarks, setShuffleMarks] = useState<Set<number> | null>(null)
  const [thinking, setThinking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [landing, setLanding] = useState<Landing | null>(null)
  const [bumpKey, setBumpKey] = useState(0)
  const prevPieces = useRef(state.pieces)
  const gridRef = useRef<HTMLDivElement>(null)
  const holdStart = useRef(0)
  const stateRef = useRef(state)
  stateRef.current = state
  const dragRef = useRef(drag)
  dragRef.current = drag

  const start = useCallback((seed: string) => {
    dispatch({ type: 'start', setup: setupFromSeed(seed), now: performance.now() })
    setNewBest(false)
    history.replaceState(null, '', `?seed=${seed}`)
  }, [])

  // A shared link (?seed=XXXX-XXXX) opens straight into that game.
  useEffect(() => {
    const seed = parseSeed(new URLSearchParams(location.search).get('seed'))
    if (seed) start(seed)
  }, [start])

  // Timer
  useEffect(() => {
    if (state.phase !== 'playing') return
    let raf = 0
    const tick = () => {
      setNow(performance.now())
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [state.phase])

  // Leaving the tab or app pauses the clock.
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        setDrag(null)
        dispatch({ type: 'cancelDrag' })
        dispatch({ type: 'pause', now: performance.now() })
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])

  // Pieces that just arrived on the board (a drop, a hint, a redo) squash as they land.
  useLayoutEffect(() => {
    const before = prevPieces.current
    prevPieces.current = state.pieces
    if (before === state.pieces || state.phase === 'idle') return
    const arrived = PIECES.filter((p) => state.pieces[p.id].at !== null && before[p.id].at !== state.pieces[p.id].at)
    if (arrived.length) setLanding({ ids: new Set(arrived.map((p) => p.id)), key: performance.now() })
  }, [state.pieces, state.phase])

  // Best time
  useEffect(() => {
    if (state.phase !== 'won' || state.assisted || state.endedAt === null) return
    const ms = elapsedMs(state, state.endedAt)
    if (best === null || ms < best) {
      writeBest(ms)
      setBest(ms)
      setNewBest(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase])

  // Dice shuffle while the roll button is held
  useEffect(() => {
    if (!holding) return
    setShuffleMarks(randomBlocks())
    const t = setInterval(() => setShuffleMarks(randomBlocks()), 90)
    return () => clearInterval(t)
  }, [holding])

  const onHoldStart = () => {
    holdStart.current = performance.now()
    setTooShort(false)
    setHolding(true)
  }
  const onHoldEnd = () => {
    if (!holding) return
    setHolding(false)
    setShuffleMarks(null)
    if (performance.now() - holdStart.current >= HOLD_MS * 0.7) start(randomSeed())
    else setTooShort(true)
  }

  const transform = useCallback((kind: 'rotate' | 'flip') => {
    const d = dragRef.current
    const id = d?.moved ? d.id : stateRef.current.selected
    if (!id) return
    dispatch({ type: 'transform', id, kind })
  }, [])

  // Pointer dragging, shared by mouse, pen and touch.
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d || e.pointerId !== d.pointerId) return
      const moved = d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_THRESHOLD
      if (moved && !d.moved) dispatch({ type: 'grab', id: d.id })
      setDrag({ ...d, x: e.clientX, y: e.clientY, moved })
    }
    const up = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d || e.pointerId !== d.pointerId) return
      const s = stateRef.current
      if (!d.moved) {
        // A tap selects; a second tap on the selected piece turns it.
        if (s.selected === d.id) dispatch({ type: 'transform', id: d.id, kind: 'rotate' })
        else dispatch({ type: 'select', id: d.id })
      } else {
        const geo = measure(gridRef.current)
        const target = geo && dropTarget(s, { ...d, x: e.clientX, y: e.clientY }, geo)
        const at = target?.cells ? target.origin.r * SIZE + target.origin.c : null
        dispatch({ type: 'place', id: d.id, at, now: performance.now() })
      }
      setDrag(null)
    }
    const cancel = () => {
      setDrag(null)
      dispatch({ type: 'cancelDrag' })
    }
    const wheel = (e: WheelEvent) => {
      if (dragRef.current?.moved) {
        e.preventDefault()
        transform('rotate')
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('wheel', wheel, { passive: false })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('wheel', wheel)
    }
  }, [drag !== null, transform]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: R rotate, F flip, Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z or Ctrl+Y redo, Esc cancel, P pause.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      const phase = stateRef.current.phase
      if (e.key === 'p' || e.key === 'P') {
        setDrag(null)
        dispatch({ type: 'cancelDrag' })
        dispatch({ type: phase === 'paused' ? 'resume' : 'pause', now: performance.now() })
        return
      }
      if (phase !== 'playing') return
      const mod = e.metaKey || e.ctrlKey
      const k = e.key.toLowerCase()
      if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) {
        e.preventDefault()
        dispatch({ type: 'redo', now: performance.now() })
      } else if (mod && k === 'z') {
        e.preventDefault()
        dispatch({ type: 'undo' })
      } else if (mod) return
      else if (e.key === 'r' || e.key === 'R') transform('rotate')
      else if (e.key === 'f' || e.key === 'F') transform('flip')
      else if (e.key === 'Escape') {
        setDrag(null)
        dispatch({ type: 'cancelDrag' })
        dispatch({ type: 'select', id: null })
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [transform])

  const beginDrag = (id: PieceId, fromBoard: boolean) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (state.phase !== 'playing' || e.button > 0) return
    e.preventDefault()
    setDrag({
      id,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      touch: e.pointerType === 'touch',
      moved: false,
      fromBoard,
    })
  }

  const hint = async () => {
    if (!state.setup || thinking) return
    setThinking(true)
    const blocked = state.setup.blockers
    const solution =
      (await requestSolve(blocked, currentPlacements(state))) ?? (await requestSolve(blocked, []))
    setThinking(false)
    if (solution) dispatch({ type: 'hint', solution, now: performance.now() })
  }

  const copySeed = async () => {
    if (!state.setup) return
    await navigator.clipboard.writeText(`${location.origin}${location.pathname}?seed=${state.setup.seed}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const blocks = useMemo(() => shuffleMarks ?? new Set(state.setup?.blockers ?? []), [shuffleMarks, state.setup])

  const dragging = drag?.moved ? drag : null
  const occupied = occupancy(state)
  const geo = dragging ? measure(gridRef.current) : null
  const target = dragging && geo ? dropTarget(state, dragging, geo) : null
  // The dragged piece knocks against whatever is in the way, once each time it runs into something.
  const clashing = !!(target && target.cover.length > 0 && !target.cells)
  useEffect(() => {
    if (clashing) setBumpKey((k) => k + 1)
  }, [clashing])
  const isDragging = dragging !== null
  useEffect(() => {
    if (!isDragging) setBumpKey(0)
  }, [isDragging])

  const elapsed = elapsedMs(state, now)
  const paused = state.phase === 'paused'
  const tray = (state.setup?.trayOrder ?? []).filter((id) => state.pieces[id].at === null)
  const playing = state.phase !== 'idle'

  return (
    <div className="app">
      <header className="topbar">
        <Wordmark />
        <div className="best">
          <PiTrophyBold />
          <span>{best === null ? 'No best yet' : `Best ${formatTime(best)}`}</span>
        </div>
      </header>

      <main className={`play ${playing ? 'is-playing' : 'is-idle'}`}>
        <div className={`area-board ${paused ? 'covered' : ''}`} aria-hidden={paused}>
          <Board
            blocks={blocks}
            occupied={occupied}
            preview={
              dragging && target && target.cover.length > 0
                ? { cells: new Set(target.cover), valid: target.cells !== null, hue: PIECE_BY_ID[dragging.id].hue }
                : undefined
            }
            landing={landing}
            stampKey={state.phase === 'idle' ? null : state.setup?.seed}
            selected={state.selected}
            gridRef={gridRef}
            rolling={holding}
            onPiecePointerDown={(id, e) => beginDrag(id, true)(e)}
          />
        </div>

        {!playing ? (
          <aside className="area-side">
            <RollPanel
              holding={holding}
              tooShort={tooShort}
              onHoldStart={onHoldStart}
              onHoldEnd={onHoldEnd}
              onPlaySeed={start}
            />
          </aside>
        ) : (
          <>
            <div className="area-timer">
              <div className="time-stack">
                <span className="label">Time</span>
                <span className="time-chip chip" aria-label="Time">
                  {formatClock(elapsed)}
                </span>
                <button className="seed-row-button" onClick={copySeed} title="Copy a link to this seed">
                  <span>{copied ? 'Link copied' : `Seed ${state.setup?.seed}`}</span>
                  <PiCopyBold />
                </button>
              </div>
              <button
                className="btn secondary icon pause-button"
                onClick={() => dispatch({ type: 'pause', now: performance.now() })}
                disabled={state.phase !== 'playing'}
                aria-label="Pause"
                title="Pause (P)"
              >
                <PiPauseFill />
              </button>
              <button
                className="btn hint icon mobile-only"
                onClick={hint}
                disabled={thinking || state.phase !== 'playing'}
                aria-label="Show a hint"
              >
                <PiLightbulbFill />
              </button>
            </div>

            <section className="area-tray piece-tray" aria-label="Pieces left">
              <div className="tray-header">
                <span className="label">Pieces left</span>
                <span className="tray-count">
                  {tray.length} / {PIECES.length}
                </span>
              </div>
              <div className="tray-pieces">
                {tray.map((id) => {
                  const lifted = dragging?.id === id
                  return (
                    <div key={id} className={`tray-slot chip ${state.selected === id ? 'selected' : ''}`}>
                      <PieceShape
                        cells={shapeOf(id, state.pieces[id].orientation)}
                        hue={PIECE_BY_ID[id].hue}
                        className={lifted ? 'ghosted' : ''}
                        onPointerDown={beginDrag(id, false)}
                      />
                    </div>
                  )
                })}
                {tray.length === 0 && <span className="muted">All pieces placed</span>}
              </div>
              <span className="key-hints desktop-only">Drag to place · R rotate · F flip · Ctrl+Z undo · P pause</span>
            </section>

            <div className="area-actions">
              <button className="btn hint desktop-action" onClick={hint} disabled={thinking || state.phase !== 'playing'}>
                <PiLightbulbFill /> {thinking ? 'Thinking…' : 'Show a hint'}
              </button>
              <button
                className="btn secondary icon"
                onClick={() => dispatch({ type: 'undo' })}
                disabled={state.phase !== 'playing' || state.past.length === 0}
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
              >
                <PiArrowUUpLeftBold />
              </button>
              <button
                className="btn secondary icon"
                onClick={() => dispatch({ type: 'redo', now: performance.now() })}
                disabled={state.phase !== 'playing' || state.future.length === 0}
                aria-label="Redo"
                title="Redo (Ctrl+Shift+Z)"
              >
                <PiArrowUUpRightBold />
              </button>
              <button
                className="btn ghost desktop-action"
                onClick={() => dispatch({ type: 'clear' })}
                disabled={state.phase !== 'playing' || tray.length === PIECES.length}
              >
                <PiBroomBold /> Clear board
              </button>
              <div className="piece-controls">
                <button className="btn primary" onClick={() => transform('rotate')} disabled={!state.selected}>
                  <PiArrowClockwiseBold /> Rotate
                </button>
                <button className="btn secondary" onClick={() => transform('flip')} disabled={!state.selected}>
                  <PiFlipHorizontalBold /> Flip
                </button>
              </div>
            </div>
          </>
        )}
      </main>

      {dragging && geo && target && (
        <motion.div
          className="floating"
          style={{ left: target.left, top: target.top, ['--tile' as string]: `${geo.cell}px`, gap: geo.pitch - geo.cell }}
          initial={{ scale: 0.9, rotate: 0 }}
          animate={{ scale: 1.04, rotate: -2 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        >
          <div key={bumpKey} className={bumpKey ? 'bump' : ''}>
            <PieceShape
              cells={shapeOf(dragging.id, state.pieces[dragging.id].orientation)}
              hue={PIECE_BY_ID[dragging.id].hue}
              className="lifted"
              style={{ gap: geo.pitch - geo.cell }}
            />
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {paused && state.setup && (
          <PauseOverlay
            ms={elapsed}
            seed={state.setup.seed}
            onResume={() => dispatch({ type: 'resume', now: performance.now() })}
            onQuit={() => {
              dispatch({ type: 'reset' })
              history.replaceState(null, '', location.pathname)
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {state.phase === 'won' && state.setup && (
          <WinOverlay
            seed={state.setup.seed}
            blocks={blocks}
            ms={elapsed}
            assisted={state.assisted}
            newBest={newBest}
            onNewRun={() => start(randomSeed())}
            onMainScreen={() => {
              dispatch({ type: 'reset' })
              history.replaceState(null, '', location.pathname)
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
