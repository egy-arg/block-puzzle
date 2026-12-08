import { describe, expect, test } from 'vitest'
import { DICE_CELLS } from './dice'
import { PIECES, allOrientations, orient } from './pieces'
import { formatSeedInput, parseSeed, randomSeed, setupFromSeed } from './seed'
import { solve } from './solver'
import { initialState, reducer } from './state'

describe('pieces', () => {
  test('the nine pieces fill the 29 free cells exactly', () => {
    expect(PIECES.reduce((n, p) => n + p.cells.length, 0)).toBe(29)
  })

  test('orientation counts match each shape’s symmetry', () => {
    const counts = Object.fromEntries(PIECES.map((p) => [p.id, allOrientations(p.cells).length]))
    expect(counts).toEqual({ i4: 2, t: 4, o: 1, s: 4, corner: 4, l: 8, i3: 2, domino: 2, mono: 1 })
  })

  test('four quarter turns return to the start', () => {
    const l = PIECES.find((p) => p.id === 'l')!.cells
    expect(orient(l, { rot: 4, flip: false })).toEqual(orient(l, { rot: 0, flip: false }))
  })
})

describe('dice', () => {
  test('no cell is shared between dice', () => {
    const owners = new Map<number, number>()
    DICE_CELLS.forEach((faces, die) =>
      faces.forEach((cell) => {
        expect(owners.get(cell) ?? die).toBe(die)
        owners.set(cell, die)
      }),
    )
    expect(owners.size).toBe(36)
  })
})

describe('seed', () => {
  test('random seeds are well-formed', () => {
    for (let i = 0; i < 50; i++) expect(parseSeed(randomSeed())).not.toBeNull()
  })

  test('input is cleaned and hyphenated', () => {
    expect(formatSeedInput('k7qm3pzd')).toEqual({ value: 'K7QM-3PZD', complete: true })
    expect(formatSeedInput('k7q')).toEqual({ value: 'K7Q', complete: false })
    expect(parseSeed('K7QM-3PZ')).toBeNull()
  })

  test('the same seed always gives the same game', () => {
    expect(setupFromSeed('K7QM-3PZD')).toEqual(setupFromSeed('K7QM-3PZD'))
  })

  test('a game has seven distinct blocks and all nine pieces', () => {
    const g = setupFromSeed('ABCD-2345')
    expect(new Set(g.blockers).size).toBe(7)
    expect([...g.trayOrder].sort()).toEqual(PIECES.map((p) => p.id).sort())
  })
})

describe('solver', () => {
  test('solves seeded games and covers every free cell once', () => {
    for (const seed of ['K7QM-3PZD', 'ABCD-2345', 'ZZZZ-2222']) {
      const g = setupFromSeed(seed)
      const blocked = g.blockers
      const solution = solve(blocked)!
      const covered = solution.flatMap((p) => p.cells)
      expect(new Set([...covered, ...blocked]).size).toBe(36)
      expect(covered.length).toBe(29)
    }
  })

  test('keeps fixed placements and rejects ones that collide', () => {
    const blocked = setupFromSeed('K7QM-3PZD').blockers
    const full = solve(blocked)!
    const kept = full.slice(0, 3)
    expect(solve(blocked, kept)!.slice(0, 3)).toEqual(kept)
    expect(solve(blocked, [{ pieceId: 'mono', cells: [blocked[0]] }])).toBeNull()
  })
})

describe('pause', () => {
  test('time spent paused is left out of the solve time', async () => {
    const { reducer, initialState, elapsedMs } = await import('./state')
    let s = reducer(initialState, { type: 'start', setup: setupFromSeed('K7QM-3PZD'), now: 0 })
    s = reducer(s, { type: 'pause', now: 10_000 })
    expect(elapsedMs(s, 50_000)).toBe(10_000)
    s = reducer(s, { type: 'resume', now: 40_000 })
    expect(elapsedMs(s, 45_000)).toBe(15_000)
    expect(reducer(s, { type: 'place', id: 'mono', at: 0, now: 46_000 }).phase).toBe('playing')
  })
})

describe('undo and redo', () => {
  const setup = () => {
    let s = reducer(initialState, { type: 'start', setup: setupFromSeed('K7QM-3PZD'), now: 0 })
    const spot = solve(s.setup!.blockers)!.find((p) => p.pieceId === 'mono')!.cells[0]
    return { s, spot }
  }

  test('a placement can be undone and redone', () => {
    let { s, spot } = setup()
    s = reducer(s, { type: 'place', id: 'mono', at: spot, now: 1 })
    expect(s.past).toHaveLength(1)
    s = reducer(s, { type: 'undo' })
    expect(s.pieces.mono.at).toBeNull()
    s = reducer(s, { type: 'redo', now: 2 })
    expect(s.pieces.mono.at).toBe(spot)
  })

  test('a whole drag is one step, and rotating in the tray is none', () => {
    let { s, spot } = setup()
    s = reducer(s, { type: 'transform', id: 'l', kind: 'rotate' })
    expect(s.past).toHaveLength(0)
    s = reducer(s, { type: 'grab', id: 'mono' })
    s = reducer(s, { type: 'transform', id: 'mono', kind: 'rotate' })
    s = reducer(s, { type: 'place', id: 'mono', at: spot, now: 1 })
    expect(s.past).toHaveLength(1)
    expect(s.grabbed).toBeNull()
  })

  test('dropping a piece back where it was records nothing; cancelling restores it', () => {
    let { s, spot } = setup()
    s = reducer(s, { type: 'place', id: 'mono', at: spot, now: 1 })
    s = reducer(s, { type: 'grab', id: 'mono' })
    expect(s.pieces.mono.at).toBeNull()
    s = reducer(s, { type: 'place', id: 'mono', at: spot, now: 2 })
    expect(s.past).toHaveLength(1)
    s = reducer(s, { type: 'grab', id: 'mono' })
    s = reducer(s, { type: 'cancelDrag' })
    expect(s.pieces.mono.at).toBe(spot)
  })

  test('a new move clears redo', () => {
    let { s, spot } = setup()
    s = reducer(s, { type: 'place', id: 'mono', at: spot, now: 1 })
    s = reducer(s, { type: 'undo' })
    s = reducer(s, { type: 'clear' })
    expect(s.future).toHaveLength(1)
    s = reducer(s, { type: 'place', id: 'mono', at: spot, now: 2 })
    expect(s.future).toHaveLength(0)
  })
})

describe('stamp waves', () => {
  test('seven blocks land in three waves of 2, 2 and 3, each wave later than the last', async () => {
    const { stampTiming, WAVE_IMPACTS } = await import('../feel/stamp')
    const timings = Array.from({ length: 7 }, (_, i) => stampTiming(i))
    expect(timings.map((t) => t.wave)).toEqual([0, 0, 1, 1, 2, 2, 2])
    expect(WAVE_IMPACTS).toHaveLength(3)
    expect([...WAVE_IMPACTS].sort((a, b) => a - b)).toEqual(WAVE_IMPACTS)
    // Every block in a wave starts before the next wave does.
    expect(timings[1].delay).toBeLessThan(timings[2].delay)
    expect(timings[3].delay).toBeLessThan(timings[4].delay)
  })
})
