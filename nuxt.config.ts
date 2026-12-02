import tailwindcss from '@tailwindcss/vite'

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
    },
  },
  compatibilityDate: '2026-01-01',
})
