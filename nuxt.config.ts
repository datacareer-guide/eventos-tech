import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { citySlug } from './shared/city-slug'
import { normalizeCategory } from './shared/taxonomy'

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
  return /^startDate:[ \t]*["']?\d{4}-\d{2}-\d{2}/m.test(frontmatterOf(file))
}

/** The YAML block between the opening and closing `---`, without the fences. */
function frontmatterOf(file: string): string {
  return /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, 'utf8'))?.[1] ?? ''
}

/**
 * The filtered feeds: one `.ics` per city and one per canonical category.
 *
 * Derived from the archive rather than from `crawlLinks`: the crawler does not
 * follow `.ics` links, and a category nobody wrote an event in should not
 * produce a dead URL. `BRASÍLIA`, `Brasília` and `Brasilia` collapse onto one
 * city slug, so the list matches what the feed route serves.
 */
function readFeedRoutes(): string[] {
  const root = resolve(__dirname, 'content/events')
  if (!existsSync(root)) return []

  const cities = new Set<string>()
  const categories = new Set<string>()

  for (const year of readdirSync(root).filter(entry => /^\d{4}$/.test(entry))) {
    for (const file of readdirSync(resolve(root, year))) {
      if (!file.endsWith('.md')) continue
      const frontmatter = frontmatterOf(resolve(root, year, file))

      const city = /^city:[ \t]*["']?([^"'\r\n]+?)["']?[ \t]*$/m.exec(frontmatter)?.[1]
      const slug = citySlug(city)
      if (slug) cities.add(slug)

      const block = /^categories:[ \t]*\r?\n((?:[ \t]+-[^\r\n]*(?:\r?\n|$))+)/m.exec(frontmatter)?.[1] ?? ''
      for (const item of block.matchAll(/^[ \t]+-[ \t]*["']?(.+?)["']?[ \t]*$/gm)) {
        const canonical = normalizeCategory(item[1] ?? '')
        if (canonical) categories.add(canonical)
      }
    }
  }

  return [
    ...[...cities].sort().map(city => `/ics/cidade/${city}.ics`),
    ...[...categories].sort().map(category => `/ics/tema/${category}.ics`),
  ]
}

const SITE_URL = 'https://palco.dev.br'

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
      // The brand direction uses IBM Plex Mono for body and metadata; the two
      // families the prototypes explored are gone, so their woff2 stop shipping.
      { name: 'IBM Plex Mono', weights: [400, 500, 600, 700], styles: ['normal'], global: true },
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
    // GitHub Pages serves a project site under /palco/ until the custom domain
    // is set. The deploy workflow passes the base; production defaults to root.
    baseURL: process.env.NUXT_APP_BASE_URL ?? '/',
    buildAssetsDir: 'assets',
    head: {
      htmlAttrs: {
        lang: 'pt-BR',
      },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
        { rel: 'mask-icon', href: '/favicon.svg', color: '#b81d38' },
        {
          rel: 'alternate',
          type: 'text/calendar',
          title: 'Calendário dos eventos',
          href: '/calendar.ics',
        },
        {
          rel: 'alternate',
          type: 'application/rss+xml',
          title: 'palco.dev',
          href: '/rss.xml',
        },
      ],
      meta: [
        { property: 'og:site_name', content: 'palco.dev' },
        { property: 'og:image', content: `${SITE_URL}/img/og-default.png` },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:locale', content: 'pt_BR' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:image', content: `${SITE_URL}/img/og-default.png` },
        { name: 'theme-color', content: '#B81D38' },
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
        '/sem-data',
        ...readContentRoutes(),
        ...readFeedRoutes(),
        '/sitemap.xml',
        '/calendar.ics',
        '/rss.xml',
      ],
    },
  },
  compatibilityDate: '2026-01-01',
})
