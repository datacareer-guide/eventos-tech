import { queryCollection } from '@nuxt/content/server'
import { renderRss } from '../utils/rss'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const DESCRIPTION = 'Eventos de tecnologia no Brasil, com data, local, ingressos e prazos de submissão.'

/** `rss.xml`: the agenda as a feed. Rendering lives in `server/utils/rss.ts`. */
export default defineEventHandler(async (event) => {
  const today = new Date().toISOString().slice(0, 10)

  const rows = await queryCollection(event, 'events')
    .select('path', 'name', 'startDate', 'endDate', 'city', 'state', 'format')
    .all()

  const upcoming = rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .filter(row => typeof row.startDate === 'string' && row.startDate.slice(0, 10) >= today)
    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))

  setHeader(event, 'content-type', 'application/rss+xml; charset=utf-8')
  return renderRss(upcoming, { siteUrl: SITE_URL, description: DESCRIPTION })
})
