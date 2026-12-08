/**
 * How the seven iron blocks land when a game starts: in three waves, boom, boom,
 * BOOM. Blocks in the same wave drop together, a few ms apart so they read as a
 * cluster, and each wave gets one sound. The animation, sounds and haptics all
 * read their timing from here so they stay in step.
 */

/** Blocks per wave, in roll order. */
const WAVES = [2, 2, 3]
/** When each wave starts falling, in ms after the game starts. The pause before the last one builds it up. */
const WAVE_START = [60, 300, 600]
/** Spacing between blocks inside one wave. */
const WITHIN_WAVE = 22
/** How long into the fall a block hits the board (55% of the 300ms stamp animation). */
const IMPACT = 165

/** Which wave a block is in and when it starts falling. */
export function stampTiming(order: number): { wave: number; delay: number } {
  let first = 0
  for (let wave = 0; wave < WAVES.length; wave++) {
    if (order < first + WAVES[wave] || wave === WAVES.length - 1)
      return { wave, delay: WAVE_START[wave] + (order - first) * WITHIN_WAVE }
    first += WAVES[wave]
  }
  return { wave: 0, delay: 0 }
}

/** When each wave hits the board, in ms: the moment of its one sound. */
export const WAVE_IMPACTS = WAVES.map((count, wave) => WAVE_START[wave] + IMPACT + ((count - 1) * WITHIN_WAVE) / 2)

/** The last wave, which hits hardest and makes the tray thud. */
export const LAST_WAVE = WAVES.length - 1
