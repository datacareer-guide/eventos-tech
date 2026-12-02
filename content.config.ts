import { defineContentConfig, defineCollection, z } from '@nuxt/content'

import { eventFrontmatterBaseSchema } from './shared/event-schema'

/**
 * Phase 1B collections.
 *
 * `events` is wired to `shared/event-schema.ts`. Only the *base* schema is used
 * here: @nuxt/content turns a collection schema into JSON Schema for type
 * generation and the editor, so it must stay a plain `z.object()` without a
 * top-level `.superRefine()`. The stricter invariants (date order, sentinel
 * rejection, city required off-line) live in `eventFrontmatterStrictSchema` and
 * are enforced by `tests/event-schema.test.ts` and, from Phase 3A on, by
 * `npm run validate:events`.
 */
export default defineContentConfig({
  collections: {
    events: defineCollection({
      type: 'page',
      source: 'events/**/*.md',
      schema: eventFrontmatterBaseSchema,
    }),
    pages: defineCollection({
      type: 'page',
      source: 'sobre.md',
      schema: z.object({
        title: z.string().optional(),
      }),
    }),
  },
})
