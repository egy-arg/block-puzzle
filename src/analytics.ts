/**
 * Light, cookie-free analytics through Umami (umami.is). The script is only added to the live
 * site's build (see vite.config.ts), so local play and Vercel previews never count, and every
 * call here quietly does nothing there. Events carry counts and broad buckets only, never
 * anything about who is playing.
 */

type Data = Record<string, string | number | boolean>

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Data) => void }
  }
}

export function track(event: string, data?: Data) {
  try {
    window.umami?.track(event, data)
  } catch {
    /* analytics must never break the game */
  }
}

/** Solve times in broad ranges, matching the finish screen's note colours. */
export const timeBucket = (ms: number) => (ms < 30_000 ? 'under 30s' : ms <= 60_000 ? '30-60s' : 'over 60s')
