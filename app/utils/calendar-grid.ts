/**
 * The month grid, as data.
 *
 * A calendar is arithmetic before it is markup: which weekday the month starts
 * on, how many days it has, and which events land on which day *in the event's
 * own timezone*. Keeping that here means the component only renders, and the
 * rules can be tested without a DOM.
 */

export interface CalendarEventLike {
  startDate?: string | null
  endDate?: string | null
  timezone?: string | null
}

export interface CalendarDay<T> {
  /** `null` for the padding cells before the first day and after the last. */
  day: number | null
  /** `YYYY-MM-DD` in the event timezone, for the `datetime` attribute. */
  iso: string | null
  events: T[]
}

export interface MonthGrid<T> {
  year: number
  month: number
  /** Weekday of the first day, Monday = 0. */
  leadingBlanks: number
  daysInMonth: number
  weeks: CalendarDay<T>[][]
}

/** The calendar date in a given IANA zone, independent of the machine's zone. */
export function zonedDate(value: string, timezone: string): { year: number, month: number, day: number } | null {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00Z` : value)
  if (Number.isNaN(parsed.getTime())) return null

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(parsed)

  const get = (type: string) => Number(parts.find(part => part.type === type)?.value ?? '0')
  const year = get('year')
  const month = get('month')
  const day = get('day')
  if (!year || !month || !day) return null
  return { year, month, day }
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** 1 January 2026 is a Thursday; the grid starts on Monday. */
export function leadingBlanks(year: number, month: number): number {
  const weekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  return (weekday + 6) % 7
}

/**
 * Events that touch a day: an event spanning three days appears on all three,
 * because a reader scanning the month wants the day blocked out, not only the
 * opening date.
 */
export function buildMonthGrid<T extends CalendarEventLike>(
  events: T[],
  year: number,
  month: number,
): MonthGrid<T> {
  const total = daysInMonth(year, month)
  const cells: CalendarDay<T>[] = Array.from({ length: total }, (_, index) => ({
    day: index + 1,
    iso: `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`,
    events: [],
  }))

  for (const event of events) {
    if (!event.startDate) continue
    const timezone = event.timezone ?? 'America/Sao_Paulo'
    const start = zonedDate(event.startDate, timezone)
    if (!start) continue
    const end = event.endDate ? zonedDate(event.endDate, timezone) : start
    const last = end ?? start

    for (const cell of cells) {
      const iso = cell.iso!
      if (iso >= toIso(start) && iso <= toIso(last)) cell.events.push(event)
    }
  }

  const blanks = leadingBlanks(year, month)
  const padded: CalendarDay<T>[] = [
    ...Array.from({ length: blanks }, () => ({ day: null, iso: null, events: [] as T[] })),
    ...cells,
  ]
  while (padded.length % 7 !== 0) padded.push({ day: null, iso: null, events: [] as T[] })

  const weeks: CalendarDay<T>[][] = []
  for (let index = 0; index < padded.length; index += 7) weeks.push(padded.slice(index, index + 7))

  return { year, month, leadingBlanks: blanks, daysInMonth: total, weeks }
}

function toIso(date: { year: number, month: number, day: number }): string {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`
}

/** Months between two dates, inclusive, as `{ year, month }`. */
export function monthsBetween(from: Date, to: Date): { year: number, month: number }[] {
  const months: { year: number, month: number }[] = []
  let year = from.getUTCFullYear()
  let month = from.getUTCMonth() + 1

  while (year < to.getUTCFullYear() || (year === to.getUTCFullYear() && month <= to.getUTCMonth() + 1)) {
    months.push({ year, month })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return months
}

/** Monday of the week that contains `date`, as a UTC midnight Date. */
export function weekStart(date: Date): Date {
  const day = date.getUTCDay()
  const offset = (day + 6) % 7
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - offset))
}

/** The seven days of the week that contains `date`, Monday first. */
export function weekDays(date: Date): { iso: string, weekday: string, day: number }[] {
  const start = weekStart(date)
  const labels = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
  return Array.from({ length: 7 }, (_, index) => {
    const current = new Date(start.getTime() + index * 86_400_000)
    const iso = current.toISOString().slice(0, 10)
    return { iso, weekday: labels[index]!, day: current.getUTCDate() }
  })
}

/** `2026-12` -> `{ year, month }`, or null when the shape is wrong. */
export function parseMonthKey(key: string | null | undefined): { year: number, month: number } | null {
  if (!key) return null
  const match = /^(\d{4})-(\d{2})$/.exec(key)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}

/** Steps a month key forward or back, keeping the `YYYY-MM` shape. */
export function shiftMonth({ year, month }: { year: number, month: number }, delta: number): { year: number, month: number } {
  const zeroBased = year * 12 + (month - 1) + delta
  return { year: Math.floor(zeroBased / 12), month: (zeroBased % 12) + 1 }
}

export function monthKey({ year, month }: { year: number, month: number }): string {
  return `${year}-${String(month).padStart(2, '0')}`
}
