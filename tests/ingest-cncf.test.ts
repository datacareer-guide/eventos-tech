/**
 * CNCF adapter tests. Offline and deterministic: the sitemap and the event page
 * are fixture strings, `fetch` is a table of routes, and the clock is pinned so
 * the two month sitemaps are always 2026-09 and 2026-10.
 *
 * The JSON-LD fixture below is the real `KCD São Paulo 2026` block, trimmed to
 * two performers: it is the only object this adapter writes from, so a change in
 * spelling has to fail here before it fails in a content file.
 */

import { describe, expect, it } from 'vitest'

import {
  fetchCncf,
  parseEventSitemap,
  parseJsonLdEvent,
  parseStateFromLocation,
  sitemapMonths,
  toCncfCandidate,
  toCncfJsonLdRecord,
  toFormat,
} from '../scripts/ingest/adapters/cncf'
import { buildFrontmatterInput } from '../scripts/ingest/normalize'
import { eventFrontmatterStrictSchema } from '../shared/event-schema'

const NOW = new Date('2026-09-02T12:00:00.000Z')
const FETCHED_AT = NOW.toISOString()
const ORIGIN = 'https://community2.cncf.io'
const BR_PAGE = `${ORIGIN}/events/details/cncf-kcd-brasil-presents-kcd-sao-paulo-2026/`
const KR_PAGE = `${ORIGIN}/events/details/cncf-kcd-south-korea-presents-kcd-x-ceph-x-openinfra-day-korea-2026/`

/** Trimmed from the live page: offers are tiers, not one price. */
const BR_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Event',
  name: 'KCD São Paulo 2026',
  startDate: '2026-09-26T08:00:00-03:00',
  endDate: '2026-09-26T18:00:00-03:00',
  description: 'O maior encontro da galera Cloud Native em São Paulo.',
  organizer: [{ '@type': 'Person', name: 'Tiago Reichert' }],
  location: {
    '@type': 'Place',
    name: 'Av. Manuel Bandeira',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '346',
      addressLocality: 'São Paulo',
      postalCode: '05317-020',
      addressRegion: 'São Paulo',
      addressCountry: 'BR',
    },
  },
  eventStatus: 'https://schema.org/EventScheduled',
  eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  image: [
    'https://res.cloudinary.com/startup-grind/image/upload/c_fill/platform-data-cncf/events/blob_JBOzA9A',
  ],
  offers: [
    {
      '@type': 'Offer',
      url: BR_PAGE,
      availability: 'http://schema.org/LimitedAvailability',
      validFrom: '2026-07-10T03:00:00Z',
      validThrough: '2026-08-01T02:30:00Z',
      price: '150.00',
      priceCurrency: 'BRL',
    },
    {
      '@type': 'Offer',
      url: BR_PAGE,
      availability: 'http://schema.org/LimitedAvailability',
      validFrom: '2026-09-24T14:30:00Z',
      validThrough: '2026-09-26T02:30:00Z',
      price: '190.00',
      priceCurrency: 'BRL',
    },
  ],
  performer: [
    { '@type': 'Person', name: 'Tiago Reichert' },
    { '@type': 'Person', name: 'Carol Valencia' },
  ],
}

/** A chapter abroad: it answers, it parses, and it is not ours. */
const KR_JSON_LD = {
  '@type': 'Event',
  name: 'KCD x Ceph x OpenInfra Day Korea 2026',
  startDate: '2026-09-19T09:00:00+09:00',
  eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  location: {
    '@type': 'Place',
    name: 'Seoul',
    address: { '@type': 'PostalAddress', addressLocality: 'Seoul', addressCountry: 'KR' },
  },
  offers: { '@type': 'Offer', price: 0 },
}

/** A CNCF online programme: `offers` is an object and `price` is a number. */
const ONLINE_JSON_LD = {
  '@type': 'Event',
  name: 'CNCF On-Demand: Certificate rotation without ACME',
  startDate: '2026-12-03T00:01:00-08:00',
  endDate: '2026-12-03T23:59:00-08:00',
  location: { '@type': 'VirtualLocation', url: `${ORIGIN}/e/m4hrgh/` },
  eventStatus: 'https://schema.org/EventScheduled',
  eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
  offers: {
    '@type': 'Offer',
    url: `${ORIGIN}/events/details/cncf-online/`,
    availability: 'http://schema.org/LimitedAvailability',
    price: 0,
  },
  image: [`${ORIGIN}/cncf-online.png`],
  performer: { '@type': 'Person', name: 'Jahdiel Pabon' },
}

function sitemap(paths: string[]): string {
  const urls = paths
    .map(path => `<url><loc>${ORIGIN}${path}</loc><lastmod>2026-09-01</lastmod></url>`)
    .join('')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
}

function page(jsonLd: unknown): string {
  return `<html><head><script type="application/ld+json">${JSON.stringify(jsonLd)}</script></head><body>…</body></html>`
}

/** URL -> canned answer. Anything else throws, so a stray request is visible. */
function router(routes: Record<string, { status?: number, body: string }>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input)
    const hit = routes[url]
    if (!hit) throw new Error(`unexpected fetch: ${url}`)
    return new Response(hit.body, {
      status: hit.status ?? 200,
      headers: { 'content-type': url.endsWith('.xml') ? 'application/xml' : 'text/html' },
    })
  }) as unknown as typeof fetch
}

const SITEMAP_SEP = `${ORIGIN}/sitemap-events-2026-09.xml`
const SITEMAP_OCT = `${ORIGIN}/sitemap-events-2026-10.xml`

describe('cncf sitemap and JSON-LD parsing', () => {
  it('lists the URLs of a month sitemap and refuses a different document', () => {
    const xml = sitemap(['/events/details/cncf-kcd-brasil-presents-kcd-sao-paulo-2026/'])
    expect(parseEventSitemap(xml)).toEqual([BR_PAGE])
    // A month with no event page is a fact, not a failure.
    expect(parseEventSitemap(sitemap([]))).toEqual([])
    expect(parseEventSitemap('<html><body>blocked</body></html>')).toBeNull()
  })

  it('finds the Event block among the page scripts, bare or inside @graph', () => {
    const withWebsite = `<html><head>
      <script type="application/ld+json">{"@type":"WebSite","name":"CNCF"}</script>
      <script type="application/ld+json">${JSON.stringify(BR_JSON_LD)}</script>
    </head></html>`
    expect(parseJsonLdEvent(withWebsite)?.name).toBe('KCD São Paulo 2026')

    const graph = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [{ '@type': 'WebPage' }, BR_JSON_LD],
    })}</script>`
    expect(parseJsonLdEvent(graph)?.name).toBe('KCD São Paulo 2026')

    // A page that answers without the block is the shape change we must shout about.
    expect(parseJsonLdEvent('<html><body>no json-ld here</body></html>')).toBeNull()
    expect(parseJsonLdEvent('<script type="application/ld+json">not json</script>')).toBeNull()
  })

  it('maps the real KCD São Paulo block without inventing a field', () => {
    const record = toCncfJsonLdRecord(BR_JSON_LD)
    expect(record).not.toBeNull()
    if (!record) return

    expect(record.name).toBe('KCD São Paulo 2026')
    expect(record.startDate).toBe('2026-09-26T08:00:00-03:00')
    expect(record.endDate).toBe('2026-09-26T18:00:00-03:00')
    expect(record.status).toBe('confirmed')
    expect(record.format).toBe('in-person')
    expect(record.city).toBe('São Paulo')
    expect(record.state).toBe('SP')
    expect(record.country).toBe('BR')
    expect(record.venue).toBe('Av. Manuel Bandeira, 346')
    expect(record.price).toEqual({ from: 150, currency: 'BRL' })
    expect(record.isFree).toBe(false)
    expect(record.performers).toBe(2)
    expect(record.tickets).toEqual({
      url: BR_PAGE,
      available: true,
      startDate: '2026-07-10T03:00:00Z',
      endDate: '2026-09-26T02:30:00Z',
      price: { from: 150, currency: 'BRL' },
    })
    expect(record.imageSrc).toContain('blob_JBOzA9A')
    // The two caveats a curator has to know: price is tiered, the place is a street.
    expect(record.notes.join(' ')).toContain('lotes')
    expect(record.notes.join(' ')).toContain('logradouro')
    expect(record.notes.join(' ')).toContain('fuso')
  })

  it('reads an online programme as online, free, and without address', () => {
    const record = toCncfJsonLdRecord(ONLINE_JSON_LD)
    if (!record) throw new Error('expected a record')
    expect(record.format).toBe('online')
    expect(record.city).toBeNull()
    expect(record.state).toBeNull()
    expect(record.country).toBeNull()
    expect(record.venue).toBeNull()
    expect(record.isFree).toBe(true)
    // `price: 0` carries no currency, and none is invented.
    expect(record.price).toEqual({ from: 0 })
    expect(record.tickets?.price).toEqual({ from: 0 })
    expect(record.notes.join(' ')).toContain('online')
  })

  it('refuses a block without name or a usable start date, and reads both status spellings', () => {
    expect(toCncfJsonLdRecord({ name: 'sem data' })).toBeNull()
    expect(toCncfJsonLdRecord({ name: 'data torta', startDate: '26/09/2026' })).toBeNull()
    expect(toCncfJsonLdRecord({ startDate: '2026-09-26' })).toBeNull()
    expect(toCncfJsonLdRecord(null)).toBeNull()

    const cancelled = toCncfJsonLdRecord({
      ...BR_JSON_LD,
      eventStatus: 'https://schema.org/EventCancelled',
    })
    expect(cancelled?.status).toBe('cancelled')
    const postponed = toCncfJsonLdRecord({
      ...BR_JSON_LD,
      eventStatus: 'https://schema.org/EventPostponed',
    })
    expect(postponed?.status).toBe('postponed')
  })

  it('keeps the audience-type spelling and the chapter state the old payload used', () => {
    expect(toFormat('VIRTUAL')).toBe('online')
    expect(toFormat('HYBRID')).toBe('hybrid')
    expect(toFormat('https://schema.org/MixedEventAttendanceMode')).toBe('hybrid')
    expect(toFormat('https://schema.org/OnlineEventAttendanceMode')).toBe('online')
    expect(toFormat(null)).toBe('in-person')
    expect(parseStateFromLocation('São Paulo, SP (BR)')).toBe('SP')
    // `addressRegion` publishes the state name, not the UF.
    expect(parseStateFromLocation('São Paulo')).toBe('SP')
    expect(parseStateFromLocation('Online (US)')).toBeNull()
    expect(parseStateFromLocation(undefined)).toBeNull()
  })

  it('walks the current and next month, and rolls the year over', () => {
    expect(sitemapMonths(NOW)).toEqual(['2026-09', '2026-10'])
    expect(sitemapMonths(new Date('2026-12-31T23:00:00.000Z'))).toEqual(['2026-12', '2027-01'])
  })
})

describe('cncf candidate', () => {
  it('turns a Brazilian page into a candidate the content schema accepts', () => {
    const candidate = toCncfCandidate(BR_JSON_LD, { fetchedAt: FETCHED_AT, url: BR_PAGE })
    expect(candidate).not.toBeNull()
    if (!candidate) return

    expect(candidate.externalId).toBe(BR_PAGE)
    expect(candidate.name).toBe('KCD São Paulo 2026')
    expect(candidate.format).toBe('in-person')
    expect(candidate.city).toBe('São Paulo')
    expect(candidate.state).toBe('SP')
    expect(candidate.country).toBe('BR')
    expect(candidate.venue).toBe('Av. Manuel Bandeira, 346')
    expect(candidate.price).toEqual({ from: 150, currency: 'BRL' })
    expect(candidate.image?.credit).toBe(BR_PAGE)
    expect(candidate.links?.[0]?.url).toBe(BR_PAGE)
    expect(candidate.sources).toEqual([{ provider: 'community2.cncf.io', url: BR_PAGE, fetchedAt: FETCHED_AT }])
    // The offer URL is the page itself, so the caveat is stated instead of hidden.
    expect(candidate.notes?.join(' ')).toContain('checkout')

    const frontmatter = buildFrontmatterInput(candidate, {
      slug: 'kcd-sao-paulo-2026',
      verifiedAt: '2026-12-02',
    })
    expect(eventFrontmatterStrictSchema.safeParse(frontmatter).success).toBe(true)
  })

  it('still maps the Bevy API payload the shared test file pins', () => {
    const chapter = { id: 410, title: 'KCD Brasil', city: 'São Paulo', state: 'SP', country: 'BR' }
    const parsed = toCncfCandidate(
      {
        id: 12781,
        title: 'KCD São Paulo 2026',
        start_date: '2026-09-26T11:00:00Z',
        audience_type: 'IN_PERSON',
        static_url: `${ORIGIN}/e/mgmt6f/`,
      },
      { chapter, fetchedAt: FETCHED_AT },
    )
    expect(parsed?.city).toBe('São Paulo')
    expect(parsed?.sources[0]?.url).toBe(`${ORIGIN}/e/mgmt6f/`)
    expect(toCncfCandidate({ title: '' }, { chapter, fetchedAt: FETCHED_AT })).toBeNull()
  })
})

describe('cncf fetch', () => {
  it('reads two month sitemaps and keeps only the Brazilian page', async () => {
    const fetchImpl = router({
      [SITEMAP_SEP]: {
        body: sitemap([
          '/events/details/cncf-kcd-brasil-presents-kcd-sao-paulo-2026/',
          '/events/details/cncf-kcd-south-korea-presents-kcd-x-ceph-x-openinfra-day-korea-2026/',
        ]),
      },
      [SITEMAP_OCT]: { body: sitemap([]) },
      [BR_PAGE]: { body: page(BR_JSON_LD) },
      [KR_PAGE]: { body: page(KR_JSON_LD) },
    })

    const result = await fetchCncf({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.source).toBe('cncf')
    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0]?.name).toBe('KCD São Paulo 2026')
    expect(result.candidates[0]?.sources[0]?.url).toBe(BR_PAGE)
    expect(result.filtered.map(entry => entry.name)).toEqual(['KCD x Ceph x OpenInfra Day Korea 2026'])
    expect(result.warnings).toEqual([])
    // Two sitemaps plus the two pages they listed, no more.
    expect(result.requests).toBe(4)
    expect(result.notes.join(' | ')).toContain('/api/')
    expect(result.notes.join(' | ')).toContain('2026-10')
  })

  it('reports a page that answered without JSON-LD as shape-changed', async () => {
    const fetchImpl = router({
      [SITEMAP_SEP]: { body: sitemap(['/events/details/cncf-kcd-brasil-presents-kcd-sao-paulo-2026/']) },
      [SITEMAP_OCT]: { body: sitemap([]) },
      [BR_PAGE]: { body: '<html><body><div class="event">sem JSON-LD</div></body></html>' },
    })

    const result = await fetchCncf({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.candidates).toHaveLength(0)
    const shape = result.warnings.find(warning => warning.code === 'shape-changed')
    expect(shape?.url).toBe(BR_PAGE)
    expect(shape?.message).toContain('JSON-LD')
  })

  it('reports a refused sitemap as blocked and asks for nothing else', async () => {
    const fetchImpl = router({
      [SITEMAP_SEP]: { status: 403, body: 'forbidden' },
      [SITEMAP_OCT]: { status: 403, body: 'forbidden' },
    })

    const result = await fetchCncf({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.map(warning => warning.code)).toEqual(['blocked', 'blocked'])
    expect(result.warnings[0]?.message).toBe('HTTP 403')
    expect(result.requests).toBe(2)
  })

  it('reports a sitemap that is no longer a urlset instead of an empty month', async () => {
    const fetchImpl = router({
      [SITEMAP_SEP]: { body: '<html><body>maintenance</body></html>' },
      [SITEMAP_OCT]: { body: sitemap([]) },
    })

    const result = await fetchCncf({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    const shape = result.warnings.find(warning => warning.code === 'shape-changed')
    expect(shape?.url).toBe(SITEMAP_SEP)
    expect(result.candidates).toHaveLength(0)
    expect(result.requests).toBe(2)
  })

  it('does not call the disallowed /api/ path', async () => {
    const seen: string[] = []
    const fetchImpl = (async (input: string | URL | Request) => {
      seen.push(String(input))
      return new Response(sitemap([]), { status: 200 })
    }) as unknown as typeof fetch

    const result = await fetchCncf({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(seen.every(url => url.includes('/sitemap-events-'))).toBe(true)
    expect(seen.some(url => url.includes('/api/'))).toBe(false)
    // An indexed sitemap that lists nothing is not an error, just a quiet month.
    expect(result.warnings).toEqual([])
  })
})
