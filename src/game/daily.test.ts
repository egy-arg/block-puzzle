import { describe, expect, it } from 'vitest'
import { betterResult, dailyKey, dailyLabel, dailySeed, streak } from './daily'
import { parseSeed } from './seed'

describe('daily board', () => {
  it('turns over at midnight WIB (17:00 UTC)', () => {
    expect(dailyKey(Date.parse('2026-12-14T16:59:59Z'))).toBe('2026-12-14')
    expect(dailyKey(Date.parse('2026-12-14T17:00:00Z'))).toBe('2026-12-15')
  })

  it('labels a day by its date', () => {
    expect(dailyLabel('2026-12-14')).toBe('Dec 14')
    expect(dailyLabel('2027-01-03')).toBe('Jan 3')
  })

  it('gives every player the same, valid seed for a day, and a new one the next day', () => {
    const a = dailySeed('2026-12-14')
    expect(dailySeed('2026-12-14')).toBe(a)
    expect(parseSeed(a)).toBe(a)
    expect(dailySeed('2026-12-15')).not.toBe(a)
  })

  it('keeps a clean solve over a hinted one, then the faster', () => {
    expect(betterResult({ ms: 30_000, assisted: true }, { ms: 50_000, assisted: false })).toEqual({ ms: 50_000, assisted: false })
    expect(betterResult({ ms: 30_000, assisted: false }, { ms: 20_000, assisted: true })).toEqual({ ms: 30_000, assisted: false })
    expect(betterResult({ ms: 30_000, assisted: false }, { ms: 20_000, assisted: false }).ms).toBe(20_000)
  })

  it('counts a streak back from today, or from yesterday if today is not done', () => {
    const r = { ms: 1, assisted: false }
    expect(streak({ '2026-12-13': r, '2026-12-14': r }, '2026-12-14')).toBe(2)
    expect(streak({ '2026-12-13': r }, '2026-12-14')).toBe(1)
    expect(streak({ '2026-12-12': r }, '2026-12-14')).toBe(0)
  })
})
