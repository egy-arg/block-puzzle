import type { Placement } from './game/solver'
import type { SolveRequest, SolveResponse } from './game/solver.worker'

let worker: Worker | null = null
let nextId = 0
const pending = new Map<number, (solution: Placement[] | null) => void>()

/** Runs the solver off the main thread so the board never stalls. */
export function requestSolve(blocked: number[], fixed: Placement[]): Promise<Placement[] | null> {
  if (!worker) {
    worker = new Worker(new URL('./game/solver.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<SolveResponse>) => {
      pending.get(e.data.id)?.(e.data.solution)
      pending.delete(e.data.id)
    }
  }
  const id = nextId++
  const request: SolveRequest = { id, blocked, fixed }
  return new Promise((resolve) => {
    pending.set(id, resolve)
    worker!.postMessage(request)
  })
}
