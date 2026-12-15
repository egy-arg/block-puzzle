import { useCallback } from 'react'
import { track } from './analytics'
import { useCopy } from './useCopy'

export interface ShareData {
  title: string
  /** The message, without the link. */
  text: string
  url: string
}

/** Phones and tablets: where the native share sheet is the natural way to send something. */
const touchFirst = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/**
 * Shares through the device's own share sheet (Messages, WhatsApp, AirDrop, Copy…) where it
 * exists, on touch devices. Anywhere else, or if the sheet isn't available (some in-app
 * browsers), it copies the message and link instead and reports `copied` for a moment.
 * Call `share` straight from a tap: browsers only open the sheet inside a user gesture.
 */
export function useShare(): [boolean, (data: ShareData, extra?: Record<string, string | boolean>) => Promise<void>] {
  const [copied, copy] = useCopy(2200)

  const share = useCallback(
    async (data: ShareData, extra: Record<string, string | boolean> = {}) => {
      const canSheet = touchFirst() && typeof navigator.share === 'function' && (navigator.canShare?.(data) ?? true)
      if (canSheet) {
        try {
          await navigator.share(data)
          track('share', { method: 'sheet', ...extra })
          return
        } catch (e) {
          // Closing the sheet is not an error; anything else falls back to copying.
          if ((e as DOMException)?.name === 'AbortError') return
        }
      }
      await copy(`${data.text} ${data.url}`)
      track('share', { method: 'copy', ...extra })
    },
    [copy],
  )

  return [copied, share]
}
