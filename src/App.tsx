import { AnimatePresence, motion } from 'motion/react'
import {
  useCallback,
  useSyncExternalStore,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { IconCheck, IconCopy, IconFlip, IconHint, IconPause, IconRedo, IconRotate, IconSoundOff, IconSoundOn, IconUndo } from './icons'
import { Board, type Landing } from './components/Board'
import { BoxLid } from './intro/BoxLid'
import { HowToPlay, hasSeenHowToPlay } from './components/HowToPlay'
import { Credits } from './components/Credits'
import { PieceShape } from './components/PieceShape'
import { PauseOverlay } from './components/PauseOverlay'
import { HOLD_MS, RollPanel } from './components/RollPanel'
import { WinOverlay } from './components/WinOverlay'
import { GameOver, type Ended } from './components/GameOver'
import { Wordmark } from './components/Wordmark'
import { DICE_CELLS } from './game/dice'
import { PIECES, PIECE_BY_ID, SIZE, bounds, type PieceId } from './game/pieces'
import { parseSeed, randomSeed, setupFromSeed } from './game/seed'
import { coverAt, currentPlacements, elapsedMs, fit, initialState, occupancy, reducer, shapeOf, type GameState } from './game/state'
import { haptic, hapticStamps } from './feel/haptics'
import { LAST_WAVE, WAVE_IMPACTS } from './feel/stamp'
import { play, setMuted, unlockAudio } from './feel/sound'
import { requestSolve } from './solverClient'
import { timeBucket, track } from './analytics'
import { dailyKey, dailyLabel, dailySeed, streak } from './game/daily'
import { readDailyResults, recordDaily } from './dailyRecords'
import { useCopy } from './useCopy'
import { formatClock, readBest, readSoundOn, writeBest, writeSoundOn } from './time'

/** How far above a finger a dragged piece floats, in px, so it isn't hidden under the thumb. */
const TOUCH_LIFT = 72
const DRAG_THRESHOLD = 6
/** Press and hold a piece this long, without moving it, to flip it. */
const LONG_PRESS_MS = 600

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
  /** A long press already flipped this piece, so letting go isn't a tap. */
  flipped?: boolean
  /** The scrolling rack the piece was picked from, on touch: a sideways swipe scrolls it instead. */
  rack?: HTMLElement | null
}

/** A swipe counts as sideways when it moves this much more across than up or down. */
const SIDEWAYS = 1.2

/**
 * Scrolls the rack with the finger after a sideways swipe started on a piece. The game decides
 * this, not the browser, so a drag toward the board is never taken over by scrolling. The rack
 * follows the finger 1:1, then glides on with the release speed and snaps to a piece.
 */
function swipeRack(rack: HTMLElement, pointerId: number, startX: number, x: number) {
  const s0 = rack.scrollLeft
  rack.style.scrollSnapType = 'none'
  rack.scrollLeft = s0 - (x - startX)
  let last = { x, t: performance.now() }
  let v = 0 // px per ms, in scroll direction
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return
    const now = performance.now()
    const dt = Math.max(1, now - last.t)
    v = 0.8 * (-(e.clientX - last.x) / dt) + 0.2 * v
    last = { x: e.clientX, t: now }
    rack.scrollLeft = s0 - (e.clientX - startX)
  }
  const end = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    // A finger held still before letting go means no glide.
    if (performance.now() - last.t > 80) v = 0
    let t = performance.now()
    const glide = (now: number) => {
      const dt = now - t
      t = now
      const before = rack.scrollLeft
      rack.scrollLeft = before + v * dt
      v *= Math.pow(0.95, dt / 16)
      const stuck = rack.scrollLeft === before
      if (Math.abs(v) > 0.02 && !stuck && !matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(glide)
      else rack.style.scrollSnapType = '' // snapping back on settles it on the nearest piece
    }
    requestAnimationFrame(glide)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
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

/** A slight, fixed tilt for each loose piece, so the table looks handled rather than lined up. */
const TILTS = [-7, 5, -3, 8, -5, 4, -8, 6, -4]

/**
 * Each piece's spot is a square as wide as its longest side in any orientation, so turning
 * or flipping it never changes the spot's size or nudges its neighbours.
 */
const SPAN = Object.fromEntries(
  PIECES.map((p) => {
    const { rows, cols } = bounds(p.cells)
    return [p.id, Math.max(rows, cols)]
  }),
) as Record<PieceId, number>

const randomBlocks = () => new Set(DICE_CELLS.map((faces) => faces[Math.floor(Math.random() * faces.length)]))

/** Phones and tablets: the stacked layout, where the closed box sits smaller in the middle. */
const STACKED = 'not all and (min-width: 900px) and (min-aspect-ratio: 5/4)'
function useStacked() {
  return useSyncExternalStore(
    (on) => {
      const m = matchMedia(STACKED)
      m.addEventListener('change', on)
      return () => m.removeEventListener('change', on)
    },
    () => matchMedia(STACKED).matches,
  )
}

/** The rack a touch started in, when it can scroll; otherwise null. */
function rackOf(el: Element, fromBoard: boolean, pointerType: string) {
  if (fromBoard || pointerType !== 'touch') return null
  const rack = el.closest<HTMLElement>('.area-rack')
  return rack && rack.scrollWidth > rack.clientWidth ? rack : null
}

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
  const [copied, copy] = useCopy()
  const [landing, setLanding] = useState<Landing | null>(null)
  const [bumpKey, setBumpKey] = useState(0)
  const [soundOn, setSoundOn] = useState(readSoundOn)
  /** The intro starts with a closed box; the menu appears once its lid is off. */
  const [lidOpen, setLidOpen] = useState(false)
  // The rack piece passing the middle of the ledge on phones: it lifts, and a tick marks each one.
  const [centered, setCentered] = useState<string | null>(null)
  // Game over: the board as it was when you quit, packed away on its own screen.
  const [ended, setEnded] = useState<Ended | null>(null)
  const [howTo, setHowTo] = useState(false)
  const prevPieces = useRef(state.pieces)
  const gridRef = useRef<HTMLDivElement>(null)
  const holdStart = useRef(0)
  const stateRef = useRef(state)
  stateRef.current = state
  const dragRef = useRef(drag)
  dragRef.current = drag

  useEffect(() => setMuted(!soundOn), [soundOn])

  // Browsers keep audio locked until a gesture. iOS only counts the end of a touch (touchend,
  // click), so listen to all of them, and try again whenever the page comes back into view.
  useEffect(() => {
    const unlock = () => unlockAudio()
    const events = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, unlock, { passive: true }))
    const onVisible = () => document.visibilityState === 'visible' && unlockAudio(false)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      events.forEach((e) => window.removeEventListener(e, unlock))
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const start = useCallback((seed: string, source: 'roll' | 'seed' | 'link' | 'challenge' | 'retry' | 'new-run' | 'daily' = 'roll') => {
    track('game-start', { source })
    // The blocks land in three waves: boom, boom, BOOM. A pulse per wave on Android, one tap on iPhone.
    WAVE_IMPACTS.forEach((ms, wave) => play(wave === LAST_WAVE ? 'boom' : 'stamp', ms / 1000))
    hapticStamps(WAVE_IMPACTS.map((at, wave) => ({ at, ms: wave === LAST_WAVE ? 40 : 16 })))
    haptic('thud')
    dispatch({ type: 'start', setup: setupFromSeed(seed), now: performance.now() })
    setNewBest(false)
    history.replaceState(null, '', `?seed=${seed}`)
  }, [])

  // A shared link (?seed=XXXX-XXXX) opens straight into that game. A challenge link adds
  // &beat=41.3 (seconds): the time a friend set on that board, shown on the frame to beat.
  // Today's board, the same for everyone; the day turns over at midnight WIB.
  const today = dailyKey()
  const todaySeed = dailySeed(today)
  const [dailyResults, setDailyResults] = useState(readDailyResults)
  const isDaily = state.setup?.seed === todaySeed

  const [credits, setCredits] = useState(false)

  const openHowTo = () => {
    track('how-to-play')
    setHowTo(true)
  }

  const [challenge, setChallenge] = useState<{ seed: string; ms: number } | null>(null)
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const seed = parseSeed(params.get('seed'))
    if (!seed) return
    const beat = Number(params.get('beat'))
    const isChallenge = Number.isFinite(beat) && beat > 0 && beat < 24 * 3600
    if (isChallenge) setChallenge({ seed, ms: Math.round(beat * 1000) })
    start(seed, isChallenge ? 'challenge' : 'link')
  }, [start])
  const toBeat = challenge && challenge.seed === state.setup?.seed ? challenge.ms : null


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
    if (state.phase === 'won') {
      play('win', 0.12)
      if (state.endedAt !== null) {
        const ms = elapsedMs(state, state.endedAt)
        track('game-solved', { hint: state.assisted, time: timeBucket(ms), challenge: toBeat !== null, daily: isDaily })
        // Today's board: remember the solve for the menu and the streak.
        if (isDaily) {
          const first = !dailyResults[today]
          const results = recordDaily(today, { ms, assisted: state.assisted })
          setDailyResults(results)
          track('daily-solved', {
            day: today,
            hint: state.assisted,
            time: timeBucket(ms),
            first,
            streak: streak(results, today),
          })
        }
      }
    }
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
    const t = setInterval(() => {
      setShuffleMarks(randomBlocks())
      play('rattle')
    }, 90)
    return () => clearInterval(t)
  }, [holding])

  const onHoldStart = () => {
    holdStart.current = performance.now()
    unlockAudio()
    haptic('tick')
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
    play('turn')
    haptic('tick')
    dispatch({ type: 'transform', id, kind })
  }, [])

  const longPress = useRef<number | undefined>(undefined)
  const clearLongPress = () => window.clearTimeout(longPress.current)

  // Pointer dragging, shared by mouse, pen and touch.
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d || e.pointerId !== d.pointerId) return
      const dx = e.clientX - d.startX
      const dy = e.clientY - d.startY
      // Picked from the rack and moving mostly sideways: that's a swipe along the rack, not a drag.
      if (!d.moved && d.rack && Math.hypot(dx, dy) > DRAG_THRESHOLD && Math.abs(dx) > SIDEWAYS * Math.abs(dy)) {
        clearLongPress()
        setDrag(null)
        swipeRack(d.rack, d.pointerId, d.startX, e.clientX)
        return
      }
      const moved = d.moved || Math.hypot(dx, dy) > DRAG_THRESHOLD
      if (moved && !d.moved) {
        clearLongPress()
        play('pick')
        dispatch({ type: 'grab', id: d.id })
      }
      setDrag({ ...d, x: e.clientX, y: e.clientY, moved })
    }
    const up = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d || e.pointerId !== d.pointerId) return
      const s = stateRef.current
      clearLongPress()
      if (d.flipped) {
        // The long press already flipped it; letting go does nothing more.
      } else if (!d.moved) {
        // A tap selects; a second tap on the selected piece turns it.
        if (s.selected === d.id) {
          play('turn')
          haptic('tick')
          dispatch({ type: 'transform', id: d.id, kind: 'rotate' })
        } else dispatch({ type: 'select', id: d.id })
      } else {
        const geo = measure(gridRef.current)
        const target = geo && dropTarget(s, { ...d, x: e.clientX, y: e.clientY }, geo)
        const at = target?.cells ? target.origin.r * SIZE + target.origin.c : null
        if (at === null) play('miss')
        else {
          play('lock')
          // The last piece in: a bigger buzz, fired here so iOS counts it as part of the tap.
          const solved = PIECES.every((p) => p.id === d.id || s.pieces[p.id].at !== null)
          haptic(solved ? 'success' : 'thud')
        }
        dispatch({ type: 'place', id: d.id, at, now: performance.now() })
      }
      setDrag(null)
    }
    const cancel = () => {
      clearLongPress()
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

  const undo = useCallback(() => {
    if (stateRef.current.past.length === 0) return
    play('turn')
    dispatch({ type: 'undo' })
  }, [])
  const redo = useCallback(() => {
    if (stateRef.current.future.length === 0) return
    play('turn')
    dispatch({ type: 'redo', now: performance.now() })
  }, [])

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
        redo()
      } else if (mod && k === 'z') {
        e.preventDefault()
        undo()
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
  }, [transform, undo, redo])

  const beginDrag = (id: PieceId, fromBoard: boolean) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (state.phase !== 'playing' || e.button > 0) return
    e.preventDefault()
    // Held still long enough: the ring closes and the piece flips.
    clearLongPress()
    longPress.current = window.setTimeout(() => {
      const d = dragRef.current
      if (!d || d.moved || d.id !== id) return
      play('turn')
      haptic('thud')
      dispatch({ type: 'transform', id, kind: 'flip' })
      setDrag({ ...d, flipped: true })
    }, LONG_PRESS_MS)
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
      rack: rackOf(e.currentTarget, fromBoard, e.pointerType),
    })
  }

  const hint = async () => {
    if (!state.setup || thinking) return
    setThinking(true)
    const blocked = state.setup.blockers
    const solution =
      (await requestSolve(blocked, currentPlacements(state))) ?? (await requestSolve(blocked, []))
    setThinking(false)
    if (solution) {
      play('lock')
      haptic('thud')
      dispatch({ type: 'hint', solution, now: performance.now() })
    }
  }

  const copySeed = () => {
    if (state.setup) void copy(state.setup.seed)
  }

  const blocks = useMemo(() => shuffleMarks ?? new Set(state.setup?.blockers ?? []), [shuffleMarks, state.setup])

  const dragging = drag?.moved ? drag : null
  const occupied = occupancy(state)
  const geo = dragging ? measure(gridRef.current) : null
  const target = dragging && geo ? dropTarget(state, dragging, geo) : null
  // The dragged piece knocks against whatever is in the way, once each time it runs into something.
  const clashing = !!(target && target.cover.length > 0 && !target.cells)
  useEffect(() => {
    if (!clashing) return
    setBumpKey((k) => k + 1)
    play('bump')
    haptic('tick')
  }, [clashing])
  const isDragging = dragging !== null
  useEffect(() => {
    if (!isDragging) setBumpKey(0)
  }, [isDragging])

  const elapsed = elapsedMs(state, now)
  const lidClosed = state.phase === 'idle' && !lidOpen
  const stacked = useStacked()
  const paused = state.phase === 'paused'
  const playing = state.phase !== 'idle'

  return (
    <div className="app">
      <header className="topbar">
        <Wordmark
          onClick={
            state.phase === 'playing'
              ? () => {
                  setDrag(null)
                  dispatch({ type: 'cancelDrag' })
                  dispatch({ type: 'pause', now: performance.now() })
                }
              : undefined
          }
          label="Pause game"
        />
        <div className="topbar-end">
          <button
            className="btn ghost icon sound-toggle"
            onClick={() => {
              const on = !soundOn
              setSoundOn(on)
              writeSoundOn(on)
              if (on) {
                setMuted(false)
                play('turn')
              }
            }}
            aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
            aria-pressed={!soundOn}
            title={soundOn ? 'Sound on' : 'Sound off'}
          >
            {soundOn ? <IconSoundOn /> : <IconSoundOff />}
          </button>
        </div>
      </header>

      <main className={`play ${playing ? 'is-playing' : 'is-idle'} ${lidClosed ? 'box-only' : ''}`}>
        <motion.div
          /* The board glides between its places: centre (closed box), beside the menu, in the game. */
          layout="position"
          /* One animation moves and sizes the board, so position and scale never fight. */
          animate={{ scale: lidClosed && stacked ? 0.8 : 1 }}
          transition={{ type: 'spring', visualDuration: 0.55, bounce: 0.1 }}
          className={`area-board ${paused ? 'covered' : ''}`}
          aria-hidden={paused}
        >
          {lidClosed && (
            <BoxLid
              onOpen={() => {
                setLidOpen(true)
                // First visit: a short how-to before the first roll.
                if (!hasSeenHowToPlay()) setTimeout(() => openHowTo(), 650)
              }}
            />
          )}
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
            labels={false}
            onPiecePointerDown={(id, e) => beginDrag(id, true)(e)}
            frame={
              playing && state.setup ? (
                <>
                  {/* Time engraved on top, seed stamped below, the controls as pegs on the corners. */}
                  <span className="engraved-time" aria-label="Time">
                    {formatClock(elapsed)}
                    {toBeat !== null && (
                      <span className="engraved-beat" aria-label={`Time to beat ${formatClock(toBeat)}`}>
                        / {formatClock(toBeat)}
                      </span>
                    )}
                  </span>
                  <button
                    className="stamped-seed"
                    onClick={copySeed}
                    aria-label={`Copy seed ${state.setup.seed}`}
                    title="Copy the seed"
                  >
                    <span className="seed-word">Seed</span>
                    <span className="seed-box">
                      {/* Both stay in the box so it keeps the code's width while "Copied" shows. */}
                      <span className={`seed-swap ${copied ? 'is-copied' : ''}`}>
                        <span>{state.setup.seed}</span>
                        <span aria-hidden={!copied}>Copied</span>
                      </span>
                      {copied ? <IconCheck /> : <IconCopy />}
                    </span>
                  </button>
                  <button
                    className="peg peg-tl"
                    onClick={() => dispatch({ type: 'pause', now: performance.now() })}
                    disabled={state.phase !== 'playing'}
                    aria-label="Pause"
                    title="Pause (P)"
                  >
                    <IconPause />
                  </button>
                  <button
                    className="peg peg-tr hint"
                    onClick={hint}
                    disabled={thinking || state.phase !== 'playing'}
                    title="Show a hint"
                  >
                    <IconHint />
                    <span className="peg-label">Hint</span>
                  </button>
                  <button
                    className="peg peg-bl"
                    onClick={undo}
                    disabled={state.phase !== 'playing' || state.past.length === 0}
                    aria-label="Undo"
                    title="Undo (Ctrl+Z)"
                  >
                    <IconUndo />
                  </button>
                  <button
                    className="peg peg-br"
                    onClick={redo}
                    disabled={state.phase !== 'playing' || state.future.length === 0}
                    aria-label="Redo"
                    title="Redo (Ctrl+Shift+Z)"
                  >
                    <IconRedo />
                  </button>
                </>
              ) : undefined
            }
          />
        </motion.div>

        {/* Rolling: the menu steps out of the way while the board glides into place. */}
        <AnimatePresence mode="popLayout">
          {!playing && !lidClosed && (
          <motion.aside
            key="menu"
            exit={{ opacity: 0, x: -20, transition: { duration: 0.16, ease: 'easeIn' } }}
            className="area-side"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1], delay: 0.55 }}
          >
            <RollPanel
              holding={holding}
              tooShort={tooShort}
              onHoldStart={onHoldStart}
              onHoldEnd={onHoldEnd}
              onPlaySeed={(seed) => start(seed, 'seed')}
              onHowToPlay={() => openHowTo()}
              daily={{
                label: dailyLabel(today),
                result: dailyResults[today],
                streak: streak(dailyResults, today),
                onPlay: () => {
                  track('daily-start', {
                    day: today,
                    again: !!dailyResults[today],
                    streak: streak(dailyResults, today),
                  })
                  start(todaySeed, 'daily')
                },
              }}
            />
          </motion.aside>
          )}
        </AnimatePresence>
        {playing && (
          <>
            {/* The pieces lie loose on the table around the board. Each keeps its spot, so nothing jumps as you place pieces. */}
            <div
              className="area-rack"
              onWheel={(e) => {
                // A mouse wheel scrolls the ledge sideways.
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
              }}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('.piece-shape')) return
                // On touch, the ledge around a piece (the strip above or below it) picks that piece up,
                // so a drag toward the board starting just above a short piece still grabs it.
                if (e.pointerType !== 'mouse') {
                  const SLOP = 16
                  const hit = [...e.currentTarget.querySelectorAll<HTMLElement>('.loose-piece:not(.gone)')].find((el) => {
                    const r = el.getBoundingClientRect()
                    return e.clientX >= r.left - SLOP && e.clientX <= r.right + SLOP
                  })
                  const id = hit?.dataset.id as PieceId | undefined
                  if (id) beginDrag(id, false)(e)
                  return
                }
                // With a mouse, dragging the ledge itself (not a piece) scrolls it, like a swipe.
                const rack = e.currentTarget
                const x0 = e.clientX
                const s0 = rack.scrollLeft
                rack.style.scrollSnapType = 'none'
                const move = (m: PointerEvent) => (rack.scrollLeft = s0 - (m.clientX - x0))
                const up = () => {
                  rack.style.scrollSnapType = ''
                  window.removeEventListener('pointermove', move)
                  window.removeEventListener('pointerup', up)
                }
                window.addEventListener('pointermove', move)
                window.addEventListener('pointerup', up)
              }}
              onScroll={(e) => {
                      // The ledge snaps piece by piece; a tick as each one passes the middle.
                      const rack = e.currentTarget
                      const mid = rack.getBoundingClientRect().left + rack.clientWidth / 2
                      let best: string | null = null
                      let dist = Infinity
                      rack.querySelectorAll<HTMLElement>('.loose-piece:not(.gone)').forEach((el) => {
                        const r = el.getBoundingClientRect()
                        const d = Math.abs(r.left + r.width / 2 - mid)
                        if (d < dist) {
                          dist = d
                          best = el.dataset.id ?? null
                        }
                      })
                      if (best !== centered) {
                        setCentered(best)
                        play('rattle')
                        haptic('tick')
                      }
              }}
            >
            {[state.setup?.trayOrder.slice(0, 5) ?? [], state.setup?.trayOrder.slice(5) ?? []].map((ids, side) => (
              <section key={side} className={`area-table table-${side ? 'right' : 'left'}`} aria-label="Pieces">
                {ids.map((id, n) => {
                  const placed = state.pieces[id].at !== null
                  return (
                    <div
                      key={id}
                      data-id={id}
                      className={`loose-piece ${state.selected === id ? 'selected' : ''} ${placed ? 'gone' : ''} ${centered === id ? 'centered' : ''}`}
                      style={
                        {
                          '--tilt': `${TILTS[(side * 5 + n) % TILTS.length]}deg`,
                          '--span': SPAN[id],
                          '--deal': side * 5 + n,
                        } as CSSProperties
                      }
                    >
                      <PieceShape
                        // A fresh element per orientation, so Safari repaints every tile after a turn or flip.
                        key={`${state.pieces[id].orientation.rot}-${state.pieces[id].orientation.flip}`}
                        cells={shapeOf(id, state.pieces[id].orientation)}
                        hue={PIECE_BY_ID[id].hue}
                        className={dragging?.id === id ? 'ghosted' : ''}
                        onPointerDown={placed ? undefined : beginDrag(id, false)}
                      />
                    </div>
                  )
                })}
              </section>
            ))}
            </div>
            <p className="key-hints desktop-only">Drag to place · Tap or R to turn · Hold or F to flip · Ctrl+Z undo · P pause</p>
            <p className="touch-hints">Tap a piece to turn it · Hold to flip</p>
            <div className="area-controls piece-controls">
              <button className="btn primary" onClick={() => transform('rotate')} disabled={!state.selected}>
                <IconRotate /> Rotate
              </button>
              <button className="btn secondary" onClick={() => transform('flip')} disabled={!state.selected}>
                <IconFlip /> Flip
              </button>
            </div>
          </>
        )}
      </main>

      {/* Credit, on the main page only (not over the game). */}
      {!playing && (
        <footer className="credit">
          Made by <a href="https://egyarg.com/" target="_blank" rel="noopener">Egy Arganatha</a>
          {' · '}
          <button className="credit-link" onClick={() => setCredits(true)}>
            Credits
          </button>
        </footer>
      )}


      {/* The long-press ring: it fills around the finger, and the piece flips when it closes. */}
      {drag && !drag.moved && !drag.flipped && (
        <svg
          className="press-ring"
          style={{ left: drag.startX, top: drag.startY, ['--press-ms' as string]: `${LONG_PRESS_MS}ms` }}
          viewBox="0 0 56 56"
          aria-hidden
        >
          <circle cx="28" cy="28" r="24" className="press-track" />
          <circle cx="28" cy="28" r="24" className="press-fill" pathLength={100} />
        </svg>
      )}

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

      <AnimatePresence>{credits && <Credits onClose={() => setCredits(false)} />}</AnimatePresence>

      <AnimatePresence>
        {howTo && <HowToPlay onClose={() => setHowTo(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {/* The pause menu steps aside while How to play is open, and comes back when it closes. */}
        {paused && state.setup && !howTo && (
          <PauseOverlay
            ms={elapsed}
            seed={state.setup.seed}
            onResume={() => dispatch({ type: 'resume', now: performance.now() })}
            onHowToPlay={() => openHowTo()}
            onQuit={() => {
              track('game-quit', { pieces: currentPlacements(state).length })
              if (isDaily) track('daily-quit', { day: today, pieces: currentPlacements(state).length })
              setEnded({
                seed: state.setup!.seed,
                blockers: state.setup!.blockers,
                fixed: currentPlacements(state),
                ms: elapsed,
              })
              dispatch({ type: 'reset' })
              history.replaceState(null, '', location.pathname)
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {ended && (
          <GameOver
            ended={ended}
            onRetry={() => {
              setEnded(null)
              start(ended.seed, 'retry')
            }}
            onNewRun={() => {
              setEnded(null)
              start(randomSeed(), 'new-run')
            }}
            onMainScreen={() => setEnded(null)}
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
            toBeat={toBeat}
            dailyLabel={isDaily ? dailyLabel(today) : null}
            onNewRun={() => start(randomSeed(), 'new-run')}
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
