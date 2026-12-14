import { betterResult, type DailyResult } from './game/daily'

/** Each daily board this device has solved, by day key. Kept on the device only. */
const KEY = 'tactile.daily'

export function readDailyResults(): Record<string, DailyResult> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return raw && typeof raw === 'object' ? raw : {}
  } catch {
    return {}
  }
}

/** Saves a solve of a day's board, keeping the better result, and returns all results. */
export function recordDaily(day: string, result: DailyResult): Record<string, DailyResult> {
  const all = readDailyResults()
  all[day] = betterResult(all[day], result)
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* storage unavailable: the result just isn't remembered */
  }
  return all
}
