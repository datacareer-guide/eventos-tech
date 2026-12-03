import { queryCollection } from '@nuxt/content/server'
import { eventIcs } from '~/utils/calendar-link'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'

/**
 * `/events/<year>/<slug>/event.ics`: one event as a calendar file.
 *
 * ADR 003 §4 asked for a per-event `.ics` generated at build. A static file is
 * what makes the link worth sharing: it downloads in a browser, opens in a
 * calendar app that accepts a URL, and is cached by the host like any other
 * asset. The rendering itself lives in `app/utils/calendar-link.ts`, shared
 * with the Google Calendar link on the page.
 */
export default defineEventHandler(async (event) => {
  const { year, slug } = getRouterParams(event)
  const path = `/events/${year}/${slug}`

  const row = await queryCollection(event, 'events').path(path).first()
  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Evento não encontrado.' })
  }

  const body = eventIcs(row, { siteUrl: SITE_URL })
  if (!body) {
    // An announced event with no date has nothing to add to a calendar, and the
    // page does not offer the link. Reachable only by hand.
    throw createError({ statusCode: 404, statusMessage: 'Evento sem data.' })
  }

  setHeader(event, 'content-type', 'text/calendar; charset=utf-8')
  setHeader(event, 'content-disposition', `attachment; filename="${slug}.ics"`)
  return body
})
