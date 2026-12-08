/** 72400 -> "01:12.4" */
export function formatTime(ms: number): string {
  const tenths = Math.floor(ms / 100)
  const m = Math.floor(tenths / 600)
  const s = Math.floor((tenths % 600) / 10)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths % 10}`
}

/** A calmer clock for while you play: 72400 -> "1:12" */
export function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const SOUND_KEY = 'tactile.sound'

export function readSoundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off'
  } catch {
    return true
  }
}

export function writeSoundOn(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off')
  } catch {
    /* storage unavailable */
  }
}

const BEST_KEY = 'tactile.best-ms'
/** Where best times were kept before the game had a name. */
const OLD_BEST_KEY = 'untitled.best-ms'

export function readBest(): number | null {
  try {
    const v = Number(localStorage.getItem(BEST_KEY) ?? localStorage.getItem(OLD_BEST_KEY))
    return v > 0 ? v : null
  } catch {
    return null
  }
}

export function writeBest(ms: number) {
  try {
    localStorage.setItem(BEST_KEY, String(ms))
  } catch {
    /* storage unavailable */
  }
}
