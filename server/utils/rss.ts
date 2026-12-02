/**
 * RSS rendering, kept out of the route so the escaping and the date format can
 * be tested. An agenda feed is ordered by event date, not by edit date: a reader
 * subscribing wants the calendar, and nothing "happens" between events.
 */

export interface FeedEvent {
  path: string
  name: string
  startDate?: string | null
  city?: string | null
  state?: string | null
  format?: string | null
}

export interface FeedOptions {
  siteUrl: string
  title?: string
  description?: string
  limit?: number
  now?: Date
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** `2026-12-03` is read as noon UTC so the date survives any timezone. */
export function rfc822(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00Z` : value)
  return Number.isNaN(date.getTime()) ? new Date(0).toUTCString() : date.toUTCString()
}

export function renderRss(events: FeedEvent[], options: FeedOptions): string {
  const siteUrl = options.siteUrl
  const title = options.title ?? 'Eventos Tech'
  const description = options.description ?? 'Eventos de tecnologia no Brasil.'
  const now = options.now ?? new Date()
  const limit = options.limit ?? 100

  const items = events.slice(0, limit).map((event) => {
    const url = `${siteUrl}${event.path}`
    const place = [event.city, event.state].filter(Boolean).join(', ')
    const summary = [place, event.format === 'online' ? 'Online' : 'Presencial']
      .filter(Boolean)
      .join(' · ')

    return [
      '    <item>',
      `      <title>${escapeXml(event.name)}</title>`,
      `      <link>${escapeXml(url)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
      `      <pubDate>${rfc822(event.startDate ?? '')}</pubDate>`,
      `      <description>${escapeXml(summary)}</description>`,
      '    </item>',
    ].join('\n')
  }).join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${siteUrl}/</link>`,
    `    <description>${escapeXml(description)}</description>`,
    '    <language>pt-BR</language>',
    `    <lastBuildDate>${now.toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml"/>`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].filter(line => line !== '').join('\n')
}
