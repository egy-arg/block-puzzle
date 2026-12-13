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

export default defineConfig({
  plugins: [react(), siteUrl()],
  test: { include: ['src/**/*.test.ts'] },
} as never)
