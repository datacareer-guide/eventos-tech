import { queryCollection } from '@nuxt/content/server'
import { renderCalendar } from '../utils/calendar'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'

/**
 * `calendar.ics`: one VEVENT per upcoming event. A static site can still hand
 * out a subscribable calendar, which is what makes the agenda useful outside
 * the browser tab. Rendering lives in `server/utils/calendar.ts`.
 */
export default defineEventHandler(async (event) => {
  const today = new Date().toISOString().slice(0, 10)

  const rows = await queryCollection(event, 'events')
    .select('path', 'name', 'startDate', 'endDate', 'allDay', 'city', 'state', 'venue', 'format')
    .all()

  const upcoming = rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .filter(row => typeof row.startDate === 'string' && row.startDate.slice(0, 10) >= today)
    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))

  setHeader(event, 'content-type', 'text/calendar; charset=utf-8')
  return renderCalendar(upcoming, { siteUrl: SITE_URL })
})
