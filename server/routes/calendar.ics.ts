import { queryCollection } from '@nuxt/content/server'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const CALENDAR_NAME = 'Eventos Tech'

/**
 * `calendar.ics`: one VEVENT per upcoming event.
 *
 * A static site can still hand out a subscribable calendar, which is what makes
 * the agenda useful outside the browser tab. Timed events keep the offset they
 * were written with by converting to UTC; date-only events become all-day
 * entries, because inventing 09:00 would be a lie.
 */

interface CalendarEvent {
  path: string
  name: string
  startDate: string
  endDate: string | null
  allDay: boolean
  city: string | null
  state: string | null
  venue: string | null
  format: string | null
}

/** RFC 5545 escaping: backslash, semicolon, comma and newline. */
function escapeText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n')
}

function compactDate(value: string): string {
  return value.replaceAll('-', '')
}

function utcStamp(value: string): string {
  return new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function locationOf(event: CalendarEvent): string {
  const parts = [event.venue, [event.city, event.state].filter(Boolean).join(' - ')]
    .filter(Boolean)
  return parts.join(', ')
}

function renderEvent(event: CalendarEvent): string[] {
  const lines = ['BEGIN:VEVENT', `UID:${event.path}@eventos.cadumagalhaes.dev`, `SUMMARY:${escapeText(event.name)}`]

  if (event.allDay || /^\d{4}-\d{2}-\d{2}$/.test(event.startDate)) {
    const start = compactDate(event.startDate.slice(0, 10))
    const end = event.endDate ? compactDate(event.endDate.slice(0, 10)) : start
    lines.push(`DTSTART;VALUE=DATE:${start}`)
    // DTEND is exclusive in iCalendar, so a single-day event ends the next day.
    lines.push(`DTEND;VALUE=DATE:${end}`)
  }
  else {
    lines.push(`DTSTART:${utcStamp(event.startDate)}`)
    if (event.endDate) lines.push(`DTEND:${utcStamp(event.endDate)}`)
  }

  const location = locationOf(event)
  if (location) lines.push(`LOCATION:${escapeText(location)}`)
  lines.push(`URL:${SITE_URL}${event.path}`)
  lines.push(`DESCRIPTION:${escapeText(`${event.format === 'online' ? 'Online' : 'Presencial'} · agenda completa em ${SITE_URL}${event.path}`)}`)
  lines.push('END:VEVENT')
  return lines
}

/** iCalendar caps a line at 75 octets; fold continuations with a leading space. */
function fold(line: string): string[] {
  if (line.length <= 75) return [line]
  const parts: string[] = []
  let rest = line
  while (rest.length > 75) {
    parts.push(rest.slice(0, 75))
    rest = ` ${rest.slice(75)}`
  }
  parts.push(rest)
  return parts
}

export default defineEventHandler(async (event) => {
  const now = new Date()
  const today = now.toISOString().slice(0, 10)

  const rows = await queryCollection(event, 'events')
    .select('path', 'name', 'startDate', 'endDate', 'allDay', 'city', 'state', 'venue', 'format')
    .all()

  const upcoming = rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .filter(row => typeof row.startDate === 'string' && row.startDate.slice(0, 10) >= today)
    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate))) as unknown as CalendarEvent[]

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eventos Tech//Agenda de eventos de tecnologia//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${CALENDAR_NAME}`,
    `X-WR-CALDESC:${escapeText('Eventos de tecnologia no Brasil, pela curadoria do Eventos Tech')}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D',
  ]

  for (const item of upcoming) lines.push(...renderEvent(item))

  lines.push('END:VCALENDAR', '')

  setHeader(event, 'content-type', 'text/calendar; charset=utf-8')
  return lines.flatMap(fold).join('\r\n')
})
