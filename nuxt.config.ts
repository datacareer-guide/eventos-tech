import tailwindcss from '@tailwindcss/vite'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'

/** Routes whose pages ship in Phase 4. Listing them here keeps `crawlLinks`
 * from failing the static build on a link that already exists in the markup. */
const PHASE_4_PATHS = ['/submeter', '/calendar.ics', '/rss.xml']

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/content',
    '@nuxtjs/color-mode',
    '@nuxt/fonts',
    '@nuxt/eslint',
  ],
  css: ['~/assets/css/main.css'],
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
      routes: ['/', '/sobre', '/events/2025', '/events/2026', '/sitemap.xml'],
      // Linked from the chrome and from the empty states, but created in Phase 4.
      // `ignore` keeps `failOnError` from turning those crawl hits into build errors.
      ignore: PHASE_4_PATHS,
    },
  },
  compatibilityDate: '2026-01-01',
})
