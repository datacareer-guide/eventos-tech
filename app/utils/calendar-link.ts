/**
 * "Add this event to my calendar", for one event.
 *
 * Two paths, because they fail differently: Google Calendar takes a documented
 * query string and opens in a tab, while an `.ics` file lands in Apple
 * Calendar, Outlook and anything else that reads RFC 5545. No library is
 * involved — Google's template is a URL and the file is the builder that
 * already ships the whole agenda in `server/utils/calendar.ts`.
 *
 * Both links are derived from one `calendarWindow`, so the two cannot disagree
 * about when the event happens. Everything here is pure: the page renders the
 * hrefs, the prerenderer writes the file, and the tests pin the strings.
 */

import { renderCalendar } from '../../server/utils/calendar'
import { DEFAULT_TIMEZONE, parseEventDate } from './event-time'

export const DEFAULT_SITE_URL = 'https://eventos.cadumagalhaes.dev'

/** The subset of an event these helpers need; any content row satisfies it. */
export interface CalendarLinkEvent {
  path: string
  name: string
  startDate?: string | null
  endDate?: string | null
  allDay?: boolean | null
  timezone?: string | null
  venue?: string | null
  city?: string | null
  state?: string | null
}

/**
 * When the event sits in a calendar, in the two shapes a calendar accepts.
 *
 * iCalendar's `DTEND` and Google's `dates` are both **exclusive**: a one-day
 * event on 12 December ends on the 13th. The content stores the inclusive last
 * day, so the conversion happens here, once, for both outputs.
 */
type CalendarWindow =
  | { kind: 'date', start: string, endInclusive: string }
  | { kind: 'time', start: Date, end: Date }

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 86_400_000
/** A timed event with no end gets the two hours a meetup usually runs. */
const DEFAULT_DURATION_MS = 2 * 3_600_000

function dayOf(value: string): string {
  return value.slice(0, 10)
}

/** The day after a calendar date, without letting a UTC offset shift it. */
function dayAfter(value: string): string {
  // Noon UTC keeps the arithmetic inside the same day in every zone.
  const parsed = parseEventDate(dayOf(value))
  if (!parsed) return dayOf(value)
  return new Date(parsed.getTime() + DAY_MS).toISOString().slice(0, 10)
}

function calendarWindow(event: CalendarLinkEvent): CalendarWindow | null {
  const start = event.startDate?.trim()
  if (!start) return null

  // `allDay`, or a value with no time, addresses calendar days rather than
  // instants: converting it to UTC would move it across midnight.
  const isDay = event.allDay === true || DATE_ONLY.test(start)

  if (isDay) {
    return {
      kind: 'date',
      start: dayOf(start),
      endInclusive: dayOf(event.endDate?.trim() || start),
    }
  }

  const from = parseEventDate(start)
  if (!from) return null
  const to = parseEventDate(event.endDate) ?? new Date(from.getTime() + DEFAULT_DURATION_MS)
  return { kind: 'time', start: from, end: to }
}

/** `2026-12-12` -> `20261212`; `Date` -> `20261212T150000Z`. */
function compactDay(value: string): string {
  return dayOf(value).replaceAll('-', '')
}

function compactStamp(value: Date): string {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function locationOf(event: CalendarLinkEvent): string {
  const city = [event.city, event.state].map(part => part?.trim()).filter(Boolean).join(' - ')
  return [event.venue?.trim(), city].filter(Boolean).join(', ')
}

function detailsOf(event: CalendarLinkEvent, siteUrl: string): string {
  return `${siteUrl}${event.path}\n\nAgenda curada pelo Eventos Tech.`
}

/**
 * The documented Google Calendar template. `ctz` travels with the timestamps so
 * the event stays at the wall-clock time the organiser announced even though
 * `dates` is UTC.
 */
export function googleCalendarUrl(
  event: CalendarLinkEvent,
  siteUrl: string = DEFAULT_SITE_URL,
): string | null {
  const window = calendarWindow(event)
  if (!window) return null

  const dates = window.kind === 'date'
    // Google's `dates` end is exclusive, like DTEND: a 11-14 event ends on the 15th.
    ? `${compactDay(window.start)}/${compactDay(dayAfter(window.endInclusive))}`
    : `${compactStamp(window.start)}/${compactStamp(window.end)}`

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.name,
    dates,
    details: detailsOf(event, siteUrl),
    ctz: event.timezone?.trim() || DEFAULT_TIMEZONE,
  })

  const location = locationOf(event)
  if (location) params.set('location', location)

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/** `/events/2026/devopsdays-recife-2026` -> `/events/2026/devopsdays-recife-2026/event.ics`. */
export function eventIcsPath(eventPath: string): string {
  return `${eventPath.replace(/\/+$/, '')}/event.ics`
}

/** The file a reader saves: the event's own slug, so two downloads never collide. */
export function eventIcsFilename(eventPath: string): string {
  const slug = eventPath.replace(/\/+$/, '').split('/').pop()
  return `${slug || 'evento'}.ics`
}

/**
 * One event as its own calendar file.
 *
 * The builder is shared with the whole-agenda feed, so escaping, folding and
 * the exclusive end are already settled there: it takes the last day the event
 * happens and writes the day after, because iCalendar's `DTEND` is exclusive.
 * The window is therefore handed over with the *inclusive* end, not the
 * exclusive one, or the file would gain a day.
 */
export function eventIcs(
  event: CalendarLinkEvent,
  options: { siteUrl?: string, now?: Date } = {},
): string | null {
  const window = calendarWindow(event)
  if (!window) return null

  const row = window.kind === 'date'
    ? { ...event, allDay: true, startDate: window.start, endDate: window.endInclusive }
    : {
        ...event,
        allDay: false,
        startDate: window.start.toISOString(),
        endDate: window.end.toISOString(),
      }

  return renderCalendar([row], {
    siteUrl: options.siteUrl ?? DEFAULT_SITE_URL,
    calendarName: event.name,
    now: options.now,
  })
}
