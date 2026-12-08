/**
 * Haptics on both phone platforms.
 *
 * Android (and other browsers with the Vibration API) get `navigator.vibrate`.
 * iOS Safari has no Vibration API, but since iOS 18 toggling a native
 * `<input type="checkbox" switch>` plays the system's light haptic tick. We keep
 * one hidden switch and click its label. iOS only allows this during a user
 * gesture (a tap, a drag release), so call these from input handlers.
 */

export type Haptic = 'tick' | 'thud' | 'success' | 'error'

const PATTERNS: Record<Haptic, number | number[]> = {
  tick: 8,
  thud: 22,
  success: [18, 60, 18, 60, 36],
  error: [14, 40, 14],
}

/** How many iOS ticks stand in for each pattern, and how far apart. */
const IOS_TICKS: Record<Haptic, number> = { tick: 1, thud: 1, success: 3, error: 2 }
const IOS_GAP_MS = 90

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
const isIOS =
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

let iosLabel: HTMLLabelElement | null = null

function iosSwitch(): HTMLLabelElement {
  if (iosLabel) return iosLabel
  const label = document.createElement('label')
  label.setAttribute('aria-hidden', 'true')
  label.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-100px'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.setAttribute('switch', '')
  input.tabIndex = -1
  label.appendChild(input)
  document.body.appendChild(label)
  iosLabel = label
  return label
}

let enabled = true

export function setHapticsEnabled(on: boolean) {
  enabled = on
}

export function haptic(kind: Haptic) {
  if (!enabled) return
  if (canVibrate) {
    navigator.vibrate(PATTERNS[kind])
    return
  }
  if (!isIOS) return
  const label = iosSwitch()
  label.click()
  for (let i = 1; i < IOS_TICKS[kind]; i++) setTimeout(() => label.click(), i * IOS_GAP_MS)
}

/** Android only: one pulse per wave as the roll lands, timed to the stamp animation. */
export function hapticStamps(pulses: { at: number; ms: number }[]) {
  if (!enabled || !canVibrate || pulses.length === 0) return
  const pattern: number[] = [0]
  let at = 0
  for (const p of pulses) {
    pattern.push(Math.max(0, p.at - at), p.ms)
    at = p.at + p.ms
  }
  navigator.vibrate(pattern)
}
