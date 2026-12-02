import { queryCollection } from '@nuxt/content/server'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const TITLE = 'Eventos Tech'
const DESCRIPTION = 'Eventos de tecnologia no Brasil, com data, local, ingressos e prazos de submissão.'

/**
 * `rss.xml`: the agenda as a feed.
 *
 * The item date is the day the event starts, not the day the file changed: a
 * reader subscribing to an event agenda wants the calendar, and the site has no
 * news to report between events.
 */
function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function rfc822(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00Z` : value)
  return Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString()
}

export default defineEventHandler(async (event) => {
  const today = new Date().toISOString().slice(0, 10)

  const rows = await queryCollection(event, 'events')
    .select('path', 'name', 'startDate', 'endDate', 'city', 'state', 'format')
    .all()

  const upcoming = rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .filter(row => typeof row.startDate === 'string' && row.startDate.slice(0, 10) >= today)
    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))
    .slice(0, 100)

  const items = upcoming.map((row) => {
    const url = `${SITE_URL}${row.path}`
    const place = [row.city, row.state].filter(Boolean).join(', ')
    const description = [place, row.format === 'online' ? 'Online' : 'Presencial']
      .filter(Boolean)
      .join(' · ')

    return [
      '    <item>',
      `      <title>${escapeXml(String(row.name))}</title>`,
      `      <link>${escapeXml(url)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
      `      <pubDate>${rfc822(String(row.startDate))}</pubDate>`,
      `      <description>${escapeXml(description)}</description>`,
      '    </item>',
    ].join('\n')
  }).join('\n')

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(TITLE)}</title>`,
    `    <link>${SITE_URL}/</link>`,
    `    <description>${escapeXml(DESCRIPTION)}</description>`,
    '    <language>pt-BR</language>',
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')

  setHeader(event, 'content-type', 'application/rss+xml; charset=utf-8')
  return xml
})
