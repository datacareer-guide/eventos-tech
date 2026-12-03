/**
 * iCalendar rendering, kept out of the route so it can be tested.
 *
 * The route only queries content and sets a header; everything that can be
 * wrong about a calendar file — all-day versus timed, the exclusive DTEND,
 * escaping, and the 75-octet fold — lives here.
 */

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
}

export interface CalendarOptions {
  siteUrl: string
  calendarName?: string
  now?: Date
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

function renderEvent(event: CalendarEvent, siteUrl: string): string[] {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${event.path}@eventos.cadumagalhaes.dev`,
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
  const name = options.calendarName ?? 'Eventos Tech'
  const now = options.now ?? new Date()

  const head = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eventos Tech//Agenda de eventos de tecnologia//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(name)}`,
    `X-WR-CALDESC:${escapeIcsText('Eventos de tecnologia no Brasil, pela curadoria do Eventos Tech')}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D',
    `DTSTAMP:${utcStamp(now.toISOString())}`,
  ]

  const body = events.flatMap(event => renderEvent(event, siteUrl))
  const all = [...head, ...body, 'END:VCALENDAR', '']

  return all.flatMap(line => foldLine(line)).join('\r\n')
}
