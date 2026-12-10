import { useCallback, useEffect, useRef, useState } from 'react'
import { haptic } from './feel/haptics'
import { play } from './feel/sound'

/** Copies text to the clipboard and reports `copied` for a moment afterwards. */
export function useCopy(ms = 1600): [boolean, (text: string) => Promise<void>] {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        return
      }
      play('copy')
      haptic('tick')
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), ms)
    },
    [ms],
  )

  return [copied, copy]
}
