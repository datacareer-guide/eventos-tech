import { queryCollection } from '@nuxt/content/server'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'

/** Pages that exist without a content row behind them. */
const STATIC_PATHS = ['/', '/sobre', '/events/2025', '/events/2026'] as const

/** XML text escaping for the four characters that break a document. */
function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

interface SitemapEntry {
  loc: string
  lastmod?: string
}

function renderSitemap(entries: SitemapEntry[]): string {
  const urls = entries
    .map(({ loc, lastmod }) => {
      const lines = [`    <loc>${escapeXml(loc)}</loc>`]
      if (lastmod) lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`)
      return `  <url>\n${lines.join('\n')}\n  </url>`
    })
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n')
}

/**
 * Static sitemap. The event rows come from the same collection the pages read,
 * so a new Markdown file is in the sitemap after the next generate, with no
 * second list to keep in sync.
 */
export default defineEventHandler(async (event) => {
  const rows = await queryCollection(event, 'events')
    .select('path', 'startDate', 'endDate')
    .all()

  const eventEntries: SitemapEntry[] = rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((row) => {
      const lastmod = row.endDate ?? row.startDate ?? undefined
      return {
        loc: `${SITE_URL}${row.path}`,
        lastmod: typeof lastmod === 'string' ? lastmod : undefined,
      }
    })

  const staticEntries: SitemapEntry[] = STATIC_PATHS.map(path => ({
    loc: `${SITE_URL}${path === '/' ? '/' : path}`,
  }))

  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return renderSitemap([...staticEntries, ...eventEntries])
})
