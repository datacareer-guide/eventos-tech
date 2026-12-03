/**
 * One module owns every date, status and link derivation for events.
 *
 * Before Phase 1B this logic was copy-pasted into four components and two
 * pages, which is how `getTicketStatus` ended up claiming tickets were on sale
 * for events that had no sales window at all. Everything here is pure: dates
 * come from the content, "now" comes from a parameter, so tests can pin it.
 *
 * Dates are rendered the way DESIGN.md §4 writes them — `12 de março de 2026` —
 * in `America/Sao_Paulo` unless the caller passes `event.timezone` explicitly.
 */

import type { EventFormat, EventStatus } from '../../shared/event-schema'

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo'
const LOCALE = 'pt-BR'
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

export interface EventTimingLink {
  url?: string | null
}

export interface EventTimingPrice {
  from?: number | null
  currency?: string | null
  note?: string | null
}

export interface EventTimingWindow {
  startDate?: string | null
  endDate?: string | null
}

/** The subset of an event these helpers need; any content row satisfies it. */
export interface EventTiming {
  status?: EventStatus | null
  startDate?: string | null
  endDate?: string | null
  timezone?: string | null
  allDay?: boolean | null
  format?: EventFormat | null
  city?: string | null
  isFree?: boolean | null
  price?: EventTimingPrice | null
  tickets?:
    | {
        url?: string | null
        startDate?: string | null
        endDate?: string | null
        available?: boolean | null
        price?: EventTimingPrice | null
      }
    | null
  c4p?:
    | {
        url?: string | null
        startDate?: string | null
        endDate?: string | null
      }
    | null
  name?: string | null
}

export type TicketStatus =
  | 'free'
  | 'upcoming'
  | 'available'
  | 'sold_out'
  | 'closed'
  | 'tbd'
  | 'none'

/**
 * Parses a content date. Date-only values are anchored at 12:00 UTC so they
 * format as the same calendar day in any timezone; datetimes keep their offset.
 */
export function parseEventDate(value?: string | null): Date | undefined {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const candidate = DATE_ONLY.test(trimmed) ? `${trimmed}T12:00:00Z` : trimmed
  const parsed = new Date(candidate)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

function startOf(event: EventTiming): number | undefined {
  return parseEventDate(event.startDate)?.getTime()
}

function endOf(event: EventTiming): number | undefined {
  const end = parseEventDate(event.endDate)?.getTime()
  if (end !== undefined) return end
  return startOf(event)
}

function isDateOnly(value?: string | null): boolean {
  return Boolean(value && DATE_ONLY.test(value.trim()))
}

/**
 * True when the event has no calendar slot at all (ADR 003: sem data confirmada).
 *
 * `status: tbd` is not this: a dated event whose organiser page we could not
 * read belongs in the agenda with its date, and pushing it to the announced
 * bucket made a 2026 conference look dateless.
 */
export function isEventTbd(event: EventTiming): boolean {
  return startOf(event) === undefined
}

/** True once the last day of the event is behind `now`. */
export function isEventPast(event: EventTiming, now: Date = new Date()): boolean {
  const end = endOf(event)
  if (end === undefined) return false
  return end < now.getTime()
}

/** True while `now` sits inside the event window; a date without an end is one instant. */
export function isEventOngoing(event: EventTiming, now: Date = new Date()): boolean {
  const start = startOf(event)
  const end = endOf(event)
  if (start === undefined || end === undefined) return false
  const at = now.getTime()
  return at >= start && at <= end
}

/** True before the event starts. An event without a start date is never upcoming. */
export function isEventUpcoming(event: EventTiming, now: Date = new Date()): boolean {
  const start = startOf(event)
  if (start === undefined) return false
  return start > now.getTime()
}

function isWindowActive(window: EventTimingWindow | null | undefined, now: Date): boolean {
  const start = parseEventDate(window?.startDate)?.getTime()
  const end = parseEventDate(window?.endDate)?.getTime() ?? start
  if (start === undefined || end === undefined) return false
  const at = now.getTime()
  return at >= start && at <= end
}

/** True while the call for papers is open. `c4p.endDate` alone means "until". */
export function isC4pActive(c4p: EventTimingWindow | null | undefined, now: Date = new Date()): boolean {
  return isWindowActive(c4p, now)
}

/**
 * Ticket state for the badge and the detail page.
 *
 * The Phase 1A bug: `available: true` with no sales window rendered
 * "Ingressos disponíveis" for tickets that were not on sale. Availability is
 * only claimed while a known window is open, or when the event is free.
 */
export function getTicketStatus(event: EventTiming, now: Date = new Date()): TicketStatus {
  const tickets = event.tickets ?? null
  const priceFrom = event.price?.from

  if (event.isFree === true || priceFrom === 0) return 'free'

  // A priced event with no ticket block still tells us nothing about the window.
  if (!tickets) return priceFrom === undefined ? 'none' : 'tbd'

  const start = parseEventDate(tickets?.startDate)?.getTime()
  const end = parseEventDate(tickets?.endDate)?.getTime()
  const at = now.getTime()

  if (start !== undefined && at < start) return 'upcoming'
  if (end !== undefined && at > end) return 'closed'

  // No window at all: the availability flag is not enough to claim "on sale".
  if (start === undefined && end === undefined) {
    return tickets?.available === true ? 'tbd' : 'closed'
  }

  return tickets?.available === false ? 'sold_out' : 'available'
}

/**
 * The price as a reader should see it. Prices live under `tickets.price` when
 * they belong to a sales window and at the top level when they do not, so both
 * are read here and nowhere else.
 */
export function formatPrice(event: EventTiming): string {
  const price = event.price ?? event.tickets?.price ?? null
  if (event.isFree === true || price?.from === 0) return 'Gratuito'
  if (!price) return 'Consulte o valor'
  if (typeof price.from === 'number') {
    const currency = price.currency?.trim() || 'BRL'
    const formatted = new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    })
      .format(price.from)
      // pt-BR currency output uses a no-break space; keep it a normal one so the
      // label wraps normally and compares literally.
      .replace(/\u00a0/g, ' ')
    return `A partir de ${formatted}`
  }
  return price.note?.trim() || 'Consulte o valor'
}

function formatterFor(timezone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: timezone,
  })
}

function numericFormatterFor(timezone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: timezone,
  })
}

/** `09/12/2026` — the short form a badge can carry without wrapping. */
export function formatNumericDate(
  iso?: string | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!iso) return ''
  const parsed = parseEventDate(iso)
  if (!parsed) return ''
  const zone = isDateOnly(iso) ? 'UTC' : timezone
  // pt-BR pads with a no-break space in some ICU builds; a normal space keeps
  // the string comparable and lets the badge wrap normally.
  return numericFormatterFor(zone).format(parsed).replace(/\u00a0/g, ' ')
}

function dayMonthYearParts(value: string, timezone: string) {
  const parsed = parseEventDate(value)
  if (!parsed) return undefined
  const zone = isDateOnly(value) ? 'UTC' : timezone
  const parts = formatterFor(zone).formatToParts(parsed)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(entry => entry.type === type)?.value ?? ''
  return {
    day: part('day'),
    month: part('month'),
    year: part('year'),
  }
}

/** `11 a 13 de junho de 2025`, `22 de março de 2025`, `Data a definir`. */
export function formatDateRange(
  start?: string | null,
  end?: string | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!start && !end) return 'Data a definir'

  const single = start ?? end
  if (!start || !end || start === end) {
    const parts = single ? dayMonthYearParts(single, timezone) : undefined
    if (!parts) return 'Data a definir'
    return `${parts.day} de ${parts.month} de ${parts.year}`
  }

  const from = dayMonthYearParts(start, timezone)
  const to = dayMonthYearParts(end, timezone)
  if (!from || !to) return 'Data a definir'

  if (from.year === to.year && from.month === to.month && from.day === to.day) {
    return `${from.day} de ${from.month} de ${from.year}`
  }
  if (from.year === to.year && from.month === to.month) {
    return `${from.day} a ${to.day} de ${from.month} de ${from.year}`
  }
  if (from.year === to.year) {
    return `${from.day} de ${from.month} a ${to.day} de ${to.month} de ${from.year}`
  }
  return `${from.day} de ${from.month} de ${from.year} a ${to.day} de ${to.month} de ${to.year}`
}

/** `Junho de 2025` — the sticky month header of a grouped collection. */
export function formatMonthHeader(
  value?: string | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  const parts = value ? dayMonthYearParts(value, timezone) : undefined
  if (!parts) return 'Data a definir'
  const month = parts.month.charAt(0).toUpperCase() + parts.month.slice(1)
  return `${month} de ${parts.year}`
}

/**
 * Only absolute http(s) URLs may reach an anchor. Content that still carries a
 * placeholder cannot ship as a link, and the prerenderer never crawls one.
 */
export function sanitizeExternalUrl(value?: string | null): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return /^https?:\/\/\S+$/i.test(trimmed) ? trimmed : null
}

/**
 * Listing order: what is happening or about to happen, then what has no date
 * yet (ADR 003: sem data confirmada), then the archive newest first.
 */
export function sortEventsForListing<T extends EventTiming>(
  events: readonly T[],
  now: Date = new Date(),
): T[] {
  const bucket = (event: T): number => {
    if (isEventPast(event, now)) return 2
    if (isEventTbd(event)) return 1
    return 0
  }

  return [...events].sort((a, b) => {
    const groupA = bucket(a)
    const groupB = bucket(b)
    if (groupA !== groupB) return groupA - groupB

    const nameOrder = (a.name ?? '').localeCompare(b.name ?? '', LOCALE)

    if (groupA === 0) {
      const delta = (startOf(a) ?? 0) - (startOf(b) ?? 0)
      return delta !== 0 ? delta : nameOrder
    }
    if (groupA === 2) {
      const delta = (endOf(b) ?? 0) - (endOf(a) ?? 0)
      return delta !== 0 ? delta : nameOrder
    }
    return nameOrder
  })
}
