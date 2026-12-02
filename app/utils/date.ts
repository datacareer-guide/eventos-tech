const LOCALE = 'pt-BR'

function parse(value?: string) {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/**
 * Renders a human date range in pt-BR. Sentinels (`TBD`, empty) and
 * unparseable values fall back to a plain label instead of `Invalid Date`.
 */
export function formatDateRange(start?: string, end?: string): string {
  const startDate = parse(start)
  const endDate = parse(end)

  if (startDate && endDate && start === end) {
    return startDate.toLocaleDateString(LOCALE)
  }

  if (startDate && endDate) {
    return `${startDate.toLocaleDateString(LOCALE)} - ${endDate.toLocaleDateString(LOCALE)}`
  }

  if (startDate) return startDate.toLocaleDateString(LOCALE)

  return 'Data a confirmar'
}

/** True when `now` sits inside the [start, end] window. */
export function isDateRangeActive(start?: string, end?: string): boolean {
  const startDate = parse(start)
  const endDate = parse(end)
  if (!startDate || !endDate) return false

  const now = new Date()
  return now >= startDate && now <= endDate
}
