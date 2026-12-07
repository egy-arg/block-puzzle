import { SIZE } from './pieces'

export const ROWS = 'ABCDEF'

/** "B3" -> board index */
export function cellIndex(code: string): number {
  return ROWS.indexOf(code[0]) * SIZE + (Number(code[1]) - 1)
}

export function cellCode(index: number): string {
  return `${ROWS[Math.floor(index / SIZE)]}${(index % SIZE) + 1}`
}

/**
 * Seven dice, six faces each. No cell appears on two dice, so a roll always
 * marks seven distinct cells. Thinking of the board as a checkerboard, four
 * dice only hold light squares and three only dark ones, so the marks never
 * leave a colour imbalance the pieces can't absorb. Every possible roll is
 * verified solvable by `npm run verify:dice`.
 */
export const DICE: string[][] = [
  ['A1', 'A3', 'B2', 'C1', 'C3', 'A1'],
  ['A5', 'B4', 'B6', 'C5', 'D6', 'A5'],
  ['D2', 'E1', 'E3', 'F2', 'E1', 'F2'],
  ['D4', 'E5', 'F4', 'F6', 'F6', 'D4'],
  ['A2', 'A4', 'A6', 'B1', 'B3', 'B5'],
  ['C2', 'C4', 'C6', 'D1', 'D3', 'D5'],
  ['E2', 'E4', 'E6', 'F1', 'F3', 'F5'],
]

export const DICE_CELLS: number[][] = DICE.map((faces) => faces.map(cellIndex))
