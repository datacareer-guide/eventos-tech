# ADR 002 — Nuxt 4 + Content 3 + Tailwind 4, migrated once

- **Status:** accepted
- **Date:** 2026-12-01

## Context

The repo sits one major behind on almost every dependency: Nuxt 3.15, `@nuxt/content` 2.13, Tailwind 3.4 (with a hand-written `tailwind.config.ts`), `@nuxt/fonts` 0.10, no linter, no test runner. The stack still builds — it is not the reason the site is stale — but Content 2 is the reason content is unvalidated: nothing stops `price: TBD` in a field typed `number`, and a crawler followed `href="TBD"` into a 404 while the build stayed green.

The relevant question is whether to migrate now or later. Later means hand-writing frontmatter validation, then deleting it when Content 3 lands anyway.

## Decision

One migration, in one branch:

| Concern | Choice | Note |
|---|---|---|
| Framework | **Nuxt 4.7** | app/ directory layout, typed `useAsyncData` keys |
| Content | **@nuxt/content 3.17** | SQL-backed collections + zod schema; `documentDriven` dropped |
| Styling | **Tailwind 4.3** via `@tailwindcss/vite` | CSS-first `@theme` tokens replace `tailwind.config.ts` |
| Theme | **@nuxtjs/color-mode 4.1** | light-first default, no flash on load |
| Fonts | **@nuxt/fonts 1.2** | self-hosted PixelOperator, both weights declared |
| Lint | **@nuxt/eslint 1.17** | flat config; CONTRIBUTING already promises lint |
| Tests | **Vitest** | fixture tests over real content files |

Also removed in the same pass: `documentDriven: true`, `devtools.enabled` in production, `tailwindcss.viewer`, and the unpinned `vue: latest`. `nitro.prerender.failOnError` becomes `true` — a broken link must fail the build.

Fallback, time-boxed to one day: if the Content 3 migration blocks on something real, ship Nuxt 4 + Content 2 with a schema validated by a CI script, and record that here. The fallback is a schedule risk hedge, not a preferred outcome.

## Consequences

- Content validation moves from "a script we might write" to the collection definition; `TBD` sentinels become impossible to express.
- Tailwind 4's CSS-first config means the token set lives in one stylesheet — aligned with `DESIGN.md` owning the semantic tokens.
- One large, risky commit series; every page and component gets touched. It is done once, with tests over the existing four events as fixtures.
- Nuxt 4's `app/` layout and typed route helpers are a one-time mechanical move, not an ongoing cost.
