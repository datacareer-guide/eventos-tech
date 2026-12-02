import { defineContentConfig, defineCollection, z } from '@nuxt/content'

/**
 * Phase 1A baseline collections.
 *
 * The schema here is intentionally permissive: the four 2025 fixtures still
 * carry `TBD` sentinels and mixed string/number prices, and they must load
 * unchanged. Phase 1B tightens this into the real content contract and
 * migrates the fixtures with it.
 */
const scalar = z.union([z.string(), z.number()])

const link = z.object({
  title: z.string(),
  url: z.string(),
  icon: z.string().optional(),
})

const tickets = z.object({
  link: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  price: scalar.optional(),
  available: z.boolean().optional(),
  couponCodes: z.array(z.string()).optional(),
})

const c4p = z.object({
  link: z.string().optional(),
  description: z.string().optional(),
  requirements: z.array(z.string()).optional(),
  suggestions: z.array(z.string()).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
})

export default defineContentConfig({
  collections: {
    events: defineCollection({
      type: 'page',
      source: 'events/**/*.md',
      schema: z.object({
        name: z.string(),
        startDate: z.string(),
        endDate: z.string(),
        city: z.string(),
        location: z.string(),
        isFree: z.boolean().optional(),
        submitter: z.string().optional(),
        image: z.string().optional(),
        category: z.array(z.string()).optional(),
        links: z.array(link).optional(),
        tickets: tickets.optional(),
        c4p: c4p.optional(),
      }),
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
