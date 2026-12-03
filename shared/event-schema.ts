/**
 * The event content contract (ADR 003).
 *
 * Two schemas, one shape:
 *
 * - `eventFrontmatterBaseSchema` is a pure `z.object()` with no top-level
 *   `.superRefine()` / `.transform()`. `@nuxt/content` converts a collection
 *   schema to JSON Schema with `zod-to-json-schema` to generate types and the
 *   editor, and a top-level effect has nothing to convert. This is the schema
 *   wired into `content.config.ts`.
 * - `eventFrontmatterStrictSchema` adds the rules JSON Schema cannot express
 *   (date order, "confirmed implies a date", sentinel rejection) and is what
 *   the test suite and the future `validate:events` script use.
 *
 * Absent data is `null` or missing, never a sentinel string: `TBD` is
 * unrepresentable by construction and rejected explicitly as a guard against
 * copy-pasted legacy frontmatter.
 */

import { z } from 'zod'
import { CANONICAL_CATEGORIES } from './taxonomy'

/** `YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm[:ss[.mmm]]` followed by `Z` or `±hh:mm`. */
export const ISO_DATE_PATTERN =
  /^(?:\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))$/

/** Absolute http(s) URL. Relative and scheme-less values never render as links. */
export const HTTP_URL_PATTERN = /^https?:\/\/\S+$/i

/** Absolute http(s) URL or a repo-local `/img/...` asset. */
export const IMAGE_SRC_PATTERN = /^(?:https?:\/\/\S+|\/img\/\S+)$/i

export const SENTINEL = 'TBD' as const

export const isoDateSchema = z
  .string()
  .regex(ISO_DATE_PATTERN, 'use an ISO date (YYYY-MM-DD) or datetime with a timezone offset')

export const httpUrlSchema = z
  .string()
  .regex(HTTP_URL_PATTERN, 'use an absolute http(s) URL')

export const imageSrcSchema = z
  .string()
  .regex(IMAGE_SRC_PATTERN, 'use an absolute http(s) URL or a /img/... asset')

export const EVENT_STATUSES = ['announced', 'confirmed', 'tbd', 'postponed', 'cancelled'] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]

export const EVENT_FORMATS = ['in-person', 'online', 'hybrid'] as const
export type EventFormat = (typeof EVENT_FORMATS)[number]

export const eventStatusSchema = z.enum(EVENT_STATUSES)
export const eventFormatSchema = z.enum(EVENT_FORMATS)
export const eventCategorySchema = z.enum(
  CANONICAL_CATEGORIES as unknown as [string, ...string[]],
)
export type EventCategory = (typeof CANONICAL_CATEGORIES)[number]

export const eventPriceSchema = z
  .object({
    from: z.number().nonnegative().optional(),
    currency: z.string().min(1).optional(),
    note: z.string().min(1).optional(),
  })
  .nullable()
  .optional()

export const eventLinkSchema = z.object({
  title: z.string().min(1),
  url: httpUrlSchema,
  icon: z.string().min(1).optional(),
})

export const eventTicketsSchema = z
  .object({
    url: httpUrlSchema.nullable().optional(),
    startDate: isoDateSchema.nullable().optional(),
    endDate: isoDateSchema.nullable().optional(),
    available: z.boolean().optional(),
    couponCodes: z.array(z.string().min(1)).optional(),
    price: eventPriceSchema,
  })
  .nullable()
  .optional()

export const eventC4pSchema = z
  .object({
    url: httpUrlSchema.nullable().optional(),
    description: z.string().min(1).optional(),
    requirements: z.array(z.string().min(1)).optional(),
    suggestions: z.array(z.string().min(1)).optional(),
    startDate: isoDateSchema.nullable().optional(),
    endDate: isoDateSchema.nullable().optional(),
  })
  .nullable()
  .optional()

export const eventImageSchema = z
  .object({
    src: imageSrcSchema.nullable().optional(),
    alt: z.string().min(1).optional(),
    credit: z.string().min(1).optional(),
    /** The remote URL a mirrored `/img/...` copy came from, so it can be re-checked. */
    origin: httpUrlSchema.optional(),
  })
  .nullable()
  .optional()

export const eventSubmitterSchema = z
  .object({
    github: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
  })
  .nullable()
  .optional()

export const eventSourceSchema = z.object({
  provider: z.string().min(1),
  url: httpUrlSchema,
  fetchedAt: isoDateSchema,
})

export const eventFrontmatterBaseSchema = z.object({
  name: z.string().min(1),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use a lowercase, dash-separated slug')
    .optional(),
  status: eventStatusSchema.default('confirmed'),
  startDate: isoDateSchema.nullable().optional(),
  endDate: isoDateSchema.nullable().optional(),
  timezone: z.string().min(1).default('America/Sao_Paulo'),
  allDay: z.boolean().default(false),
  format: eventFormatSchema,
  city: z.string().min(1).nullable().optional(),
  state: z.string().min(1).nullable().optional(),
  country: z.string().length(2).default('BR'),
  venue: z.string().min(1).nullable().optional(),
  isFree: z.boolean().default(false),
  price: eventPriceSchema,
  links: z.array(eventLinkSchema).default([]),
  tickets: eventTicketsSchema,
  c4p: eventC4pSchema,
  categories: z.array(eventCategorySchema).min(1),
  image: eventImageSchema,
  submitter: eventSubmitterSchema,
  sources: z.array(eventSourceSchema).optional(),
  verifiedAt: isoDateSchema.nullable().optional(),
})

export type EventPrice = z.infer<typeof eventPriceSchema>
export type EventLink = z.infer<typeof eventLinkSchema>
export type EventTickets = z.infer<typeof eventTicketsSchema>
export type EventC4P = z.infer<typeof eventC4pSchema>
export type EventImage = z.infer<typeof eventImageSchema>
export type EventSubmitter = z.infer<typeof eventSubmitterSchema>
export type EventSource = z.infer<typeof eventSourceSchema>

export type EventFrontmatter = z.infer<typeof eventFrontmatterBaseSchema>
/** What authors actually write: defaulted fields may be absent. */
export type EventFrontmatterInput = z.input<typeof eventFrontmatterBaseSchema>

function isSentinel(value: string): boolean {
  return value.trim().toUpperCase() === SENTINEL
}

function collectSentinels(value: unknown, path: (string | number)[], hits: (string | number)[][]) {
  // `status: tbd` is a valid enum value, not a sentinel; only free-text fields are checked.
  if (path[0] === 'status') return
  if (typeof value === 'string') {
    if (isSentinel(value)) hits.push(path)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => collectSentinels(entry, [...path, index], hits))
    return
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      collectSentinels(entry, [...path, key], hits)
    }
  }
}

function time(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.getTime()
}

function checkOrder(
  ctx: z.RefinementCtx,
  start: string | null | undefined,
  end: string | null | undefined,
  path: (string | number)[],
) {
  const from = time(start)
  const to = time(end)
  if (from === undefined || to === undefined) return
  if (to < from) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [...path, 'endDate'],
      message: 'endDate must not be earlier than startDate',
    })
  }
}

/**
 * The base schema plus the invariants a JSON Schema cannot carry. Use this for
 * validation (tests, CI); use the base schema for the @nuxt/content collection.
 */
/** The longest an edition may plausibly run, in days. */
export const MAX_EVENT_SPAN_DAYS = 30

function checkSpan(
  ctx: z.RefinementCtx,
  start: string | null | undefined,
  end: string | null | undefined,
  path: (string | number)[],
): void {
  if (!start || !end) return
  const from = Date.parse(start)
  const to = Date.parse(end)
  if (Number.isNaN(from) || Number.isNaN(to)) return

  const days = (to - from) / 86_400_000
  if (days > MAX_EVENT_SPAN_DAYS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [...path, 'endDate'],
      message: `endDate is ${Math.round(days)} days after startDate; an edition of more than ${MAX_EVENT_SPAN_DAYS} days is a source error, not an agenda`,
    })
  }
}

export const eventFrontmatterStrictSchema = eventFrontmatterBaseSchema.superRefine(
  (value, ctx) => {
    checkOrder(ctx, value.startDate, value.endDate, [])
    // A year-long "event" is a source bug, not an agenda: two records arrived
    // with endDate exactly one year after startDate. Thirty days covers the
    // longest real edition in the corpus (20 days) with room to spare.
    checkSpan(ctx, value.startDate, value.endDate, [])
    checkOrder(ctx, value.tickets?.startDate, value.tickets?.endDate, ['tickets'])
    checkOrder(ctx, value.c4p?.startDate, value.c4p?.endDate, ['c4p'])

    if (value.status === 'confirmed' && !value.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'a confirmed event needs a startDate',
      })
    }

    if (value.format !== 'online' && !value.city) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['city'],
        message: 'only online events may omit the city',
      })
    }

    const sentinels: (string | number)[][] = []
    collectSentinels(value, [], sentinels)
    for (const path of sentinels) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path,
        message: `"${SENTINEL}" is not a value: leave the field out or set it to null`,
      })
    }
  },
)

export type EventFrontmatterStrict = z.infer<typeof eventFrontmatterStrictSchema>
