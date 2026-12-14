import { ALPHABET, hash, mulberry32 } from './seed'

/**
 * The daily board: one seed per day, the same for everyone. A day runs from midnight to
 * midnight Western Indonesian Time (WIB, UTC+7), so it turns over at the same moment worldwide.
 */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** The day's key, "YYYY-MM-DD" in WIB. */
export function dailyKey(now = Date.now()): string {
  return new Date(now + WIB_OFFSET_MS).toISOString().slice(0, 10)
}

/** The day's seed. Every roll is solvable, so every daily board is too. */
export function dailySeed(key: string): string {
  const rng = mulberry32(hash(`tactile-daily:${key}`))
  const chars = Array.from({ length: 8 }, () => ALPHABET[Math.floor(rng() * ALPHABET.length)])
  return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`
}

/** "Dec 14" for a day key, the same in every time zone. */
export function dailyLabel(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export interface DailyResult {
  ms: number
  assisted: boolean
}

/** Keeps the better of two results for a day: a clean solve beats a hinted one, then the faster. */
export function betterResult(a: DailyResult | undefined, b: DailyResult): DailyResult {
  if (!a) return b
  if (a.assisted !== b.assisted) return a.assisted ? b : a
  return b.ms < a.ms ? b : a
}

/** Days in a row solved, counting back from today, or from yesterday if today isn't done yet. */
export function streak(results: Record<string, DailyResult>, today: string): number {
  let day = Date.parse(today)
  if (!results[today]) day -= DAY_MS
  let count = 0
  while (results[new Date(day).toISOString().slice(0, 10)]) {
    count++
    day -= DAY_MS
  }
  return count
}
