import { DICE_CELLS } from './dice'
import { PIECES, type PieceId } from './pieces'

/** No 0/O or 1/I, so a seed can be read aloud or typed from a screenshot. */
export const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export interface GameSetup {
  seed: string
  /** Board indices of the seven iron blocks. */
  blockers: number[]
  trayOrder: PieceId[]
}

export function randomSeed(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length])
  return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`
}

/** Cleans user input to "XXXX-XXXX" as they type; `complete` once all 8 are in. */
export function formatSeedInput(input: string): { value: string; complete: boolean } {
  const raw = input
    .toUpperCase()
    .split('')
    .filter((ch) => ALPHABET.includes(ch))
    .slice(0, 8)
    .join('')
  return { value: raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw, complete: raw.length === 8 }
}

export function parseSeed(input: string | null): string | null {
  if (!input) return null
  const { value, complete } = formatSeedInput(input)
  return complete ? value : null
}

export function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** A seed decides the roll and the order of pieces in the tray. */
export function setupFromSeed(seed: string): GameSetup {
  const rng = mulberry32(hash(seed))
  const faces = DICE_CELLS.map((faces) => faces[Math.floor(rng() * faces.length)])
  const trayOrder = shuffle(
    PIECES.map((p) => p.id),
    rng,
  )
  return { seed, blockers: faces, trayOrder }
}
