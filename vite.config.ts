import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Link previews need full URLs. On Vercel the production domain comes from
 * VERCEL_PROJECT_PRODUCTION_URL; SITE_URL overrides it (for a custom domain).
 * Locally it falls back to the dev server's address.
 */
const siteUrl = (): Plugin => ({
  name: 'site-url',
  transformIndexHtml(html) {
    const host = process.env.SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'localhost:5173'
    const url = /^https?:\/\//.test(host) ? host.replace(/\/$/, '') : `https://${host}`
    return html.replaceAll('%SITE_URL%', url)
  },
})

/**
 * Umami analytics, added only to the live site's build (Vercel production), so local play and
 * preview deployments, including staging, never show up in the numbers.
 */
const UMAMI_WEBSITE_ID = '8a836e92-a96d-425a-bf06-820c1f2891f9'
const analytics = (): Plugin => ({
  name: 'umami',
  apply: 'build',
  transformIndexHtml() {
    if (process.env.VERCEL_ENV !== 'production') return []
    return [
      {
        tag: 'script',
        attrs: { defer: true, src: 'https://cloud.umami.is/script.js', 'data-website-id': UMAMI_WEBSITE_ID },
        injectTo: 'head',
      },
    ]
  },
})

export default defineConfig({
  plugins: [react(), siteUrl(), analytics()],
  test: { include: ['src/**/*.test.ts'] },
} as never)
