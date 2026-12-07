import { expect, test } from 'vitest'
import { DICE_CELLS, cellCode } from '../src/game/dice'
import { solve } from '../src/game/solver'

test('every possible roll of the dice can be solved', () => {
  const faces = DICE_CELLS.map((d) => [...new Set(d)])
  const failures: string[] = []
  let total = 0
  const walk = (die: number, picked: number[]) => {
    if (die === faces.length) {
      total++
      if (!solve(picked)) failures.push(picked.map(cellCode).join(' '))
      return
    }
    for (const cell of faces[die]) walk(die + 1, [...picked, cell])
  }
  walk(0, [])
  console.log(`${total} distinct rolls, ${failures.length} unsolvable`)
  if (failures.length) console.log(failures.slice(0, 20).join('\n'))
  expect(failures).toEqual([])
})
