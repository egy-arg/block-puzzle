import { solve, type Placement } from './solver'

export interface SolveRequest {
  id: number
  blocked: number[]
  fixed: Placement[]
}

export interface SolveResponse {
  id: number
  solution: Placement[] | null
}

self.onmessage = (e: MessageEvent<SolveRequest>) => {
  const { id, blocked, fixed } = e.data
  const response: SolveResponse = { id, solution: solve(blocked, fixed) }
  self.postMessage(response)
}
