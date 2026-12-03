/**
 * iCalendar rendering, kept out of the route so it can be tested.
 *
 * The routes only query content and set a header; everything that can be wrong
 * about a calendar file — all-day versus timed, the exclusive DTEND, escaping,
 * the 75-octet fold, and the per-event DTSTAMP and SEQUENCE that decide whether
 * a subscriber ever sees an update — lives here.
 */

import { citySlug } from '../../shared/city-slug'
import { getCategoryLabel, normalizeCategory } from '../../shared/taxonomy'

/** Re-exported so a feed route imports its slug rules from one module. */
export { citySlug }

export interface CalendarEvent {
  path: string
  name: string
  /** Content rows carry `string | null | undefined`, so the renderer accepts it. */
  startDate?: string | null
  endDate?: string | null
  allDay?: boolean | null
  city?: string | null
  state?: string | null
  venue?: string | null
  format?: string | null
  status?: string | null
  categories?: string[] | null
}

/** One entry of `app/data/meta.json`'s `events` map: the file's git dates. */
export interface EventDates {
  addedAt?: string | null
  updatedAt?: string | null
}

export interface CalendarOptions {
  siteUrl: string
  calendarName?: string
  now?: Date
  /** `app/data/meta.json`'s `events` map, the source of each event's SEQUENCE. */
  dates?: Record<string, EventDates | null | undefined>
}

/** RFC 5545 text escaping: backslash, semicolon, comma and newline. */
export function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n')
}

function compactDate(value: string): string {
  return value.slice(0, 10).replaceAll('-', '')
}

function utcStamp(value: string): string {
  const date = new Date(value)
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function locationOf(event: CalendarEvent): string {
  const city = [event.city, event.state].filter(Boolean).join(' - ')
  return [event.venue, city].filter(Boolean).join(', ')
}

/**
 * Folds one content line to at most 75 octets, continuing with a leading space.
 *
 * Counting must be by UTF-8 byte, not by JavaScript string length: "Convenção"
 * is 9 characters and 11 octets, and a fold that trusts `.length` produces
 * lines a strict parser rejects.
 */
export function foldLine(line: string, limit = 75): string[] {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= limit) return [line]

  const parts: string[] = []
  let current = ''
  let budget = limit

  for (const character of line) {
    const size = encoder.encode(character).length
    // The continuation prefix costs one octet on every part after the first.
    const available = budget
    if (encoder.encode(current).length + size > available) {
      parts.push(current)
      current = ` ${character}`
      budget = limit
      continue
    }
    current += character
  }

  if (current) parts.push(current)
  return parts
}

/** `20261114` becomes `20261115`. */
export function nextDay(compact: string): string {
  const year = Number(compact.slice(0, 4))
  const month = Number(compact.slice(4, 6))
  const day = Number(compact.slice(6, 8))
  const date = new Date(Date.UTC(year, month - 1, day + 1))
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(date.getUTCDate()).padStart(2, '0')}`
}

/**
 * The day the SEQUENCE count starts from.
 *
 * Fixed rather than "days since publication" so the number depends only on the
 * file's last commit: the same content produces the same SEQUENCE on every
 * deploy, which is what lets a client tell a real edit from a rebuild.
 */
const SEQUENCE_EPOCH = '2026-01-01'
const MS_PER_DAY = 86_400_000

/**
 * SEQUENCE for one event: days since the epoch to the file's last commit, plus
 * one so the first version is never 0, and one more when the event is
 * cancelled — a cancellation is the change a subscriber must not miss, and the
 * bump makes the cancelled copy win even if the file was touched on the same
 * day as the previous publish. An event with no git dates gets 1.
 */
export function sequenceFor(
  path: string,
  dates: CalendarOptions['dates'],
  status?: string | null,
): number {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(dates?.[path]?.updatedAt ?? '')
  let days = 0
  if (day) {
    const updated = Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]))
    const epoch = Date.UTC(Number(SEQUENCE_EPOCH.slice(0, 4)), 0, 1)
    days = Math.max(0, Math.round((updated - epoch) / MS_PER_DAY))
  }
  const sequence = days + 1
  return status === 'cancelled' ? sequence + 1 : sequence
}

/** Statuses that must stay published even after the event's date. */
const CLOSING_STATUSES = ['cancelled', 'postponed']

/** How long a cancelled or postponed event stays in the feed past its date. */
const CLOSING_LOOKBACK_DAYS = 30

export interface FeedSelectionOptions {
  now: Date
  /** Days past its date a cancelled/postponed event is still published. */
  closingLookbackDays?: number
}

/**
 * The rows a feed publishes, in calendar order.
 *
 * An upcoming event is always here. A cancelled or postponed one stays for a
 * short window after its date instead of vanishing: a subscriber who already
 * holds it otherwise shows up at a cancelled event and never learns why. The
 * window is what keeps the feed from resurrecting years of dead agenda.
 */
export function selectFeedEvents<T extends CalendarEvent>(
  rows: readonly T[],
  options: FeedSelectionOptions,
): T[] {
  const today = options.now.toISOString().slice(0, 10)
  const lookback = options.closingLookbackDays ?? CLOSING_LOOKBACK_DAYS
  const oldest = new Date(Date.parse(`${today}T00:00:00Z`) - lookback * MS_PER_DAY)
    .toISOString()
    .slice(0, 10)

  return rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .filter(row => typeof row.startDate === 'string' && row.startDate.length >= 10)
    .filter((row) => {
      const day = String(row.startDate).slice(0, 10)
      if (day >= today) return true
      return CLOSING_STATUSES.includes(row.status ?? '') && day >= oldest
    })
    .slice()
    .sort((a, b) =>
      String(a.startDate).localeCompare(String(b.startDate)) || a.path.localeCompare(b.path))
}

export type FeedFilter =
  | { kind: 'city', value: string }
  | { kind: 'category', value: string }

/**
 * One filtered feed's rows: a city (matched by slug, so spellings collapse) or
 * a canonical category (aliases resolve). An unknown value selects nothing,
 * which is a valid empty calendar rather than an error.
 */
export function filterFeedEvents<T extends CalendarEvent>(
  rows: readonly T[],
  filter: FeedFilter,
): T[] {
  if (filter.kind === 'city') {
    const slug = citySlug(filter.value)
    return rows.filter(row => slug !== '' && citySlug(row.city) === slug)
  }

  const canonical = normalizeCategory(filter.value)
  if (!canonical) return []
  return rows.filter(row =>
    (row.categories ?? []).some(value => normalizeCategory(value) === canonical))
}

/** What `X-WR-CALNAME` says the feed covers: the filtered city or category. */
export function feedFilterLabel(filter: FeedFilter, rows: readonly CalendarEvent[]): string {
  if (filter.kind === 'category') {
    return getCategoryLabel(filter.value) || filter.value
  }

  const slug = citySlug(filter.value)
  const match = rows.find(row => row.city && citySlug(row.city) === slug)
  // An unknown slug has no display name to recover; the slug itself is the
  // most honest label for an empty feed.
  return match?.city?.trim() || filter.value
}

function renderEvent(
  event: CalendarEvent,
  options: { siteUrl: string, stamp: string, sequence: number },
): string[] {
  const { siteUrl, stamp, sequence } = options

  const lines = [
    'BEGIN:VEVENT',
    `UID:${event.path}@eventos.cadumagalhaes.dev`,
    // RFC 5545 requires DTSTAMP inside every VEVENT, and Outlook refuses or
    // never refreshes an event without it.
    `DTSTAMP:${stamp}`,
    `SEQUENCE:${sequence}`,
    `SUMMARY:${escapeIcsText(event.name)}`,
  ]

  const start = event.startDate ?? ''
  const dateOnly = event.allDay === true || /^\d{4}-\d{2}-\d{2}$/.test(start)

  if (dateOnly) {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(start)}`)
    // `endDate` in the archive is the last day the event happens, and DTEND is
    // exclusive in iCalendar: a 11-14 event must end on the 15th, or a subscriber
    // loses the last day.
    const lastDay = event.endDate ? compactDate(event.endDate) : compactDate(start)
    lines.push(`DTEND;VALUE=DATE:${nextDay(lastDay)}`)
  }
  else {
    lines.push(`DTSTART:${utcStamp(start)}`)
    if (event.endDate) lines.push(`DTEND:${utcStamp(event.endDate)}`)
  }

  // A cancelled event says so instead of disappearing; a postponed one keeps
  // CONFIRMED and carries the dates the archive now holds.
  if (event.status === 'cancelled') lines.push('STATUS:CANCELLED')
  else if (event.status === 'postponed') lines.push('STATUS:CONFIRMED')

  const location = locationOf(event)
  if (location) lines.push(`LOCATION:${escapeIcsText(location)}`)

  lines.push(`URL:${siteUrl}${event.path}`)
  lines.push(
    `DESCRIPTION:${escapeIcsText(`${event.format === 'online' ? 'Online' : 'Presencial'} · agenda completa em ${siteUrl}${event.path}`)}`,
  )
  lines.push('END:VEVENT')
  return lines
}

export function renderCalendar(events: CalendarEvent[], options: CalendarOptions): string {
  const { siteUrl } = options
  const name = options.calendarName ?? 'palco.dev'
  const now = options.now ?? new Date()
  const stamp = utcStamp(now.toISOString())

  const head = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//palco.dev//Agenda de eventos de tecnologia//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(name)}`,
    `X-WR-CALDESC:${escapeIcsText('Eventos de tecnologia no Brasil, pela curadoria do palco.dev')}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D',
  ]

  const body = events.flatMap(event => renderEvent(event, {
    siteUrl,
    stamp,
    sequence: sequenceFor(event.path, options.dates, event.status),
  }))
  const all = [...head, ...body, 'END:VCALENDAR', '']

  return all.flatMap(line => foldLine(line)).join('\r\n')
}
