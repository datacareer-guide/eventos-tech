import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'

/**
 * Every event page and every year hub, read from the content directory.
 *
 * The listing paginates nine events per page, so a crawler that starts at the
 * home page only ever sees page one: events beyond it, and any year whose hub
 * is not linked from page one, would be missing from a static build. Prerender
 * them explicitly instead of relying on `crawlLinks`.
 */
function readContentRoutes(): string[] {
  const root = resolve(__dirname, 'content/events')
  if (!existsSync(root)) return []

  const routes: string[] = []
  for (const year of readdirSync(root).filter(entry => /^\d{4}$/.test(entry)).sort()) {
    routes.push(`/events/${year}`)
    for (const file of readdirSync(resolve(root, year))) {
      if (!file.endsWith('.md')) continue
      const path = `/events/${year}/${file.slice(0, -3)}`
      routes.push(path)
      // ADR 003 §4: a per-event .ics, generated at build. `crawlLinks` cannot
      // find it — nitropack only follows extensionless links and .json — and an
      // announced event (`startDate: null`) has no page action behind the file.
      if (isDated(resolve(root, year, file))) routes.push(`${path}/event.ics`)
    }
  }
  return routes
}

/** Frontmatter only: an event without a start date has no calendar file. */
function isDated(file: string): boolean {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, 'utf8'))?.[1] ?? ''
  return /^startDate:[ \t]*["']?\d{4}-\d{2}-\d{2}/m.test(frontmatter)
}

const SITE_URL = 'https://eventos.cadumagalhaes.dev'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/content',
    '@nuxtjs/color-mode',
    '@nuxt/fonts',
    '@nuxt/eslint',
  ],
  css: ['~/assets/css/main.css'],
  fonts: {
    families: [
      { name: 'IBM Plex Mono', weights: [400, 500, 600, 700], styles: ['normal'], global: true },
      { name: 'JetBrains Mono', weights: [400, 500, 600, 700], styles: ['normal'], global: true },
      { name: 'Space Mono', weights: [400, 700], styles: ['normal'], global: true },
    ],
  },
  vite: {
    plugins: [tailwindcss()],
  },
  colorMode: {
    classSuffix: '',
    preference: 'light',
  },
  app: {
    baseURL: '/',
    buildAssetsDir: 'assets',
    head: {
      htmlAttrs: {
        lang: 'pt-BR',
      },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        {
          rel: 'alternate',
          type: 'text/calendar',
          title: 'Calendário dos eventos',
          href: '/calendar.ics',
        },
        {
          rel: 'alternate',
          type: 'application/rss+xml',
          title: 'Eventos Tech',
          href: '/rss.xml',
        },
      ],
      meta: [
        { property: 'og:site_name', content: 'Eventos Tech' },
        { property: 'og:image', content: `${SITE_URL}/img/og-default.png` },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:locale', content: 'pt_BR' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:image', content: `${SITE_URL}/img/og-default.png` },
        { name: 'theme-color', content: '#0369A1' },
      ],
    },
  },
  nitro: {
    // Pure static output served by Cloudflare Pages (ADR 001): `static` plus
    // dist/ + `wrangler pages deploy dist`. The `cloudflare-pages` preset targets
    // the Workers+D1 runtime this site never uses.
    //
    // @nuxt/content still logs "Deploying to Cloudflare requires using D1 database"
    // for *any* preset whose name contains "cloudflare" (it keys off the name, not
    // off whether the build is static). Nothing is deployed to D1 here: every route
    // is prerendered and the collection is read from the generated SQL dump. Don't
    // chase the warning; switching to a non-cloudflare preset only moves output to
    // .output/public and loses the Pages deploy command.
    preset: 'cloudflare-pages-static',
    prerender: {
      crawlLinks: true,
      failOnError: true,
      // Fixed entry points: the year hubs always exist, even with zero events.
      // Year hubs are entry points: the crawler only sees page one of the
      // listing, so a year that lives on page two would get no page at all.
      routes: [
        '/',
        '/sobre',
        '/arquivo',
        '/calendario',
        '/anunciados',
        // PROTOTYPE (throwaway): the page only exists while the brand work is
        // uncommitted, so the route is prerendered only when the file is there.
        // Without this guard the static build fails on a route with no page.
        ...(existsSync('app/pages/prototype/brand.vue') ? ['/prototype/brand'] : []),
        ...readContentRoutes(),
        '/sitemap.xml',
        '/calendar.ics',
        '/rss.xml',
      ],
    },
  },
  compatibilityDate: '2026-01-01',
})
