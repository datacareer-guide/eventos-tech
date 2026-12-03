import { queryCollection } from '@nuxt/content/server'
import meta from '~/data/meta.json'
import { renderCalendar, selectFeedEvents } from '../utils/calendar'

const SITE_URL = 'https://palco.dev.br'

/**
 * `calendar.ics`: one VEVENT per upcoming event. A static site can still hand
 * out a subscribable calendar, which is what makes the agenda useful outside
 * the browser tab. Rendering lives in `server/utils/calendar.ts`.
 *
 * Cancelled and postponed events are kept past their date so a subscriber's
 * copy gets overwritten instead of silently going stale.
 */
export default defineEventHandler(async (event) => {
  const now = new Date()

  const rows = await queryCollection(event, 'events')
    .select('path', 'name', 'startDate', 'endDate', 'allDay', 'city', 'state', 'venue', 'format', 'status')
    .all()

  setHeader(event, 'content-type', 'text/calendar; charset=utf-8')
  return renderCalendar(selectFeedEvents(rows, { now }), {
    siteUrl: SITE_URL,
    now,
    dates: meta.events,
  })
})
