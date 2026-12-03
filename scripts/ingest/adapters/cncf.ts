/**
 * CNCF community events, read from the Bevy instance behind community2.cncf.io.
 *
 * `robots.txt` disallows `/api/`, `/gql/`, `/accounts/` and `/u/` for `*` and
 * for every named bot, with `Crawl-delay: 2`. The API path this adapter used to
 * call was therefore off-limits; the allowed path is the public event sitemaps:
 *
 *   GET /sitemap-events-<YYYY-MM>.xml  -> the `/events/details/…` pages of that month
 *   GET /events/details/…              -> that page's single JSON-LD `Event` block
 *
 * The JSON-LD is the richest object of any Brazilian source: venue, postal
 * address, `offers` with price and currency, performers and the banner. It is
 * also the only one that states the country — which is what makes a worldwide
 * community usable as a Brazilian feed, because the month sitemaps mix every
 * chapter and KCD Brasil is one of dozens.
 *
 * Coverage is thin by nature: Bevy publishes exactly one Brazilian chapter
 * (KCD Brasil, chapter 410, six events, newest 2026-09-26), so the current and
 * next month window usually yields zero or one candidate. That is reported in
 * `notes`, never padded with foreign events, and past editions stay outside the
 * window by design (a monthly sitemap is fetched, not the whole archive).
 */

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type CandidatePrice,
  type CandidateTickets,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'
// The state map is shared: a chapter's `chapter_location` and a JSON-LD
// `addressRegion` spell the same 27 Brazilian states.
import { toUf } from './luma'

const ORIGIN = 'https://community2.cncf.io'
const PROVIDER = 'community2.cncf.io'
const DETAIL_PREFIX = '/events/details/'
/** `robots.txt` asks `Crawl-delay: 2`; the default client spacing is 1 s. */
const CRAWL_DELAY_MS = 2000
/** Current month plus the next one: two sitemaps, no archive crawl. */
const MONTHS_FETCHED = 2
const MAX_DETAIL_PAGES = 40
const MAX_CANDIDATES = 60

/** Same spelling the content schema accepts, so a bad date is caught here. */
const ISO_DATE_PATTERN =
  /^(?:\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))$/

/** `location.name` on these pages is the street, not the venue. */
const STREET_PREFIX_PATTERN =
  /^(?:av\.?|avenida|rua|r\.|al\.?|alameda|rod\.?|rodovia|estrada|praça|praca|travessa|via)\b/i

export interface CncfChapter {
  id: number
  title: string
  city: string | null
  state: string | null
  country: string | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** A schema.org property is `T` or `T[]` depending on how many values it has. */
function list(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  return value === undefined || value === null ? [] : [value]
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string' || !value.trim()) return null
  const parsed = Number(value.trim())
  return Number.isFinite(parsed) ? parsed : null
}

/** `São Paulo, SP (BR)` -> `SP`, and the bare `São Paulo` a JSON-LD publishes. */
export function parseStateFromLocation(location: unknown): string | null {
  if (typeof location !== 'string') return null
  const match = /,\s*([A-Z]{2})\s*(?:\(|$)/.exec(location)
  if (match?.[1]) return match[1]
  // `addressRegion` is a full state name, never a UF: the last comma-separated
  // segment goes through the same map the chapter listing uses. A location
  // without a comma (`Online (US)`) stays unknown instead of matching "US".
  if (!location.includes(',')) return toUf(location)
  const last = location.split(',').pop()?.trim() ?? ''
  return toUf(last)
}

/** Virtual/in-person/hybrid in both spellings: Bevy's enum and schema.org's URL. */
export function toFormat(audienceType: string | null): CandidateEvent['format'] {
  const value = (audienceType ?? '').toUpperCase()
  if (value === 'VIRTUAL' || value === 'ONLINE' || value.includes('ONLINEEVENTATTENDANCEMODE')) {
    return 'online'
  }
  if (value === 'HYBRID' || value.includes('MIXEDEVENTATTENDANCEMODE')) return 'hybrid'
  return 'in-person'
}

/**
 * `schema.org` event status -> ours. An unknown or absent value falls back to
 * `confirmed` only because the record already requires a start date.
 */
function toStatus(raw: unknown): CandidateEvent['status'] {
  const value = (str(raw) ?? '').toLowerCase()
  const last = value.split('/').pop() ?? ''
  if (last === 'eventcancelled') return 'cancelled'
  if (last === 'eventpostponed') return 'postponed'
  return 'confirmed'
}

/** `BR`, `BRA`, `Brazil`, `Brasil` -> `BR`; anything else keeps its own code. */
function toCountryCode(raw: unknown): string | null {
  const value = (str(raw) ?? '').toUpperCase()
  if (!value) return null
  if (['BR', 'BRA', 'BRAZIL', 'BRASIL'].includes(value)) return 'BR'
  return /^[A-Z]{2,3}$/.test(value) ? value : null
}

function firstImageUrl(raw: unknown): string | null {
  for (const entry of list(raw)) {
    const direct = str(entry)
    if (direct) return direct
    const object = asRecord(entry)
    const nested = str(object?.url) ?? str(object?.contentUrl)
    if (nested) return nested
  }
  return null
}

export interface CncfOfferSummary {
  prices: number[]
  currency: string | null
  url: string | null
  available: boolean | undefined
  startDate: string | null
  endDate: string | null
}

/**
 * `offers` is one object on a single-tier event and an array on a tiered one;
 * `price` is a string (`"150.00"`) when the tier has a currency and a number
 * (`0`) when it does not. Both spellings collapse here.
 */
export function readCncfOffers(raw: unknown): CncfOfferSummary {
  const summary: CncfOfferSummary = {
    prices: [],
    currency: null,
    url: null,
    available: undefined,
    startDate: null,
    endDate: null,
  }
  const availabilities: string[] = []

  for (const entry of list(raw)) {
    const offer = asRecord(entry)
    if (!offer) continue
    const price = toNumber(offer.price)
    if (price !== null) summary.prices.push(price)
    summary.currency ??= str(offer.priceCurrency)?.toUpperCase() ?? null
    summary.url ??= str(offer.url)
    const availability = (str(offer.availability) ?? '').toLowerCase()
    if (availability) availabilities.push(availability)
    const from = str(offer.validFrom)
    const to = str(offer.validThrough)
    if (from && ISO_DATE_PATTERN.test(from)) {
      if (!summary.startDate || Date.parse(from) < Date.parse(summary.startDate)) {
        summary.startDate = from
      }
    }
    if (to && ISO_DATE_PATTERN.test(to)) {
      if (!summary.endDate || Date.parse(to) > Date.parse(summary.endDate)) {
        summary.endDate = to
      }
    }
  }

  if (availabilities.some(value => /(?:instock|limitedavailability|presale|onlineonly)$/.test(value))) {
    summary.available = true
  }
  else if (availabilities.some(value => /soldout$/.test(value))) {
    summary.available = false
  }

  return summary
}

/** The facts the JSON-LD publishes, already normalised; nothing invented. */
export interface CncfJsonLdRecord {
  name: string
  startDate: string
  endDate: string | null
  status: CandidateEvent['status']
  format: CandidateEvent['format']
  city: string | null
  state: string | null
  country: string | null
  venue: string | null
  price: CandidatePrice | null
  isFree: boolean | undefined
  tickets: CandidateTickets | null
  imageSrc: string | null
  description: string
  performers: number
  notes: string[]
}

/**
 * One JSON-LD `Event` -> the facts a candidate may carry. Returns `null` when the
 * block has no usable name or start date, so the caller can report the row
 * instead of writing a date-less event.
 */
export function toCncfJsonLdRecord(raw: unknown): CncfJsonLdRecord | null {
  const record = asRecord(raw)
  if (!record) return null

  const name = str(record.name)
  const startDate = str(record.startDate)
  if (!name || !startDate || !ISO_DATE_PATTERN.test(startDate)) return null

  const endDate = str(record.endDate)
  const format = toFormat(str(record.eventAttendanceMode))
  const online = format === 'online'
  const place = asRecord(record.location)
  const address = asRecord(place?.address)
  const placeName = str(place?.name)
  const street = str(address?.streetAddress)
  const venue = online ? null : [placeName, street].filter(Boolean).join(', ') || null

  const offers = readCncfOffers(record.offers)
  const tiers = [...new Set(offers.prices)].sort((a, b) => a - b)
  const price: CandidatePrice | null = tiers.length
    ? { from: tiers[0]!, ...(offers.currency ? { currency: offers.currency } : {}) }
    : null
  const isFree = tiers.length ? tiers.includes(0) : undefined

  const tickets: CandidateTickets | null = offers.url
    ? {
        url: offers.url,
        ...(offers.available === undefined ? {} : { available: offers.available }),
        ...(offers.startDate ? { startDate: offers.startDate } : {}),
        ...(offers.endDate ? { endDate: offers.endDate } : {}),
        price,
      }
    : null

  const notes: string[] = []
  if (tiers.length > 1) {
    notes.push(`preço publicado em ${tiers.length} lotes (${tiers.join(', ')})`)
  }
  if (venue && placeName && street && STREET_PREFIX_PATTERN.test(placeName)) {
    notes.push('`location.name` do JSON-LD é o logradouro: o nome do local não é publicado')
  }
  if (startDate.includes('T')) {
    notes.push('JSON-LD não publica fuso IANA: o instante preserva o deslocamento do horário')
  }
  if (online && !str(address?.addressLocality)) {
    notes.push('evento online: o JSON-LD não traz endereço, então cidade e UF ficam vazias')
  }

  return {
    name,
    startDate,
    endDate: endDate && ISO_DATE_PATTERN.test(endDate) ? endDate : null,
    status: toStatus(record.eventStatus),
    format,
    city: online ? null : str(address?.addressLocality),
    state: online ? null : parseStateFromLocation(str(address?.addressRegion) ?? placeName),
    country: online ? null : toCountryCode(address?.addressCountry),
    venue,
    price,
    isFree,
    tickets,
    imageSrc: firstImageUrl(record.image),
    description: str(record.description) ?? '',
    performers: list(record.performer).length,
    notes,
  }
}

export interface CncfParseContext {
  /** Chapter as the Bevy API reported it; absent on the sitemap/JSON-LD path. */
  chapter?: CncfChapter | null
  fetchedAt: string
  /** The `/events/details/…` page the JSON-LD was read from. */
  url?: string
}

function hasEventType(type: unknown): boolean {
  if (typeof type === 'string') {
    const last = type.split('/').pop()?.split(':').pop() ?? ''
    return last.toLowerCase() === 'event'
  }
  return Array.isArray(type) && type.some(entry => hasEventType(entry))
}

/** Walks `@graph` and bare arrays; a page may publish either. */
function findEventNode(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findEventNode(entry)
      if (found) return found
    }
    return null
  }
  const record = asRecord(value)
  if (!record) return null
  if (hasEventType(record['@type'])) return record
  return record['@graph'] === undefined ? null : findEventNode(record['@graph'])
}

/**
 * The page's JSON-LD `Event` block, or `null` when the page answers without one.
 * The block sits in a 900 KB document, so it is located by the `script` tag, not
 * by parsing the DOM.
 */
export function parseJsonLdEvent(html: string): Record<string, unknown> | null {
  const blocks = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )
  for (const block of blocks) {
    let parsed: unknown
    try {
      parsed = JSON.parse(block[1] ?? '')
    }
    catch {
      continue
    }
    const event = findEventNode(parsed)
    if (event) return event
  }
  return null
}

/**
 * A month sitemap -> the absolute URLs it lists. `null` means the body is not a
 * `<urlset>` at all (the sitemap changed format); an empty array means the month
 * genuinely has no event page, which is a fact and not a failure.
 */
export function parseEventSitemap(xml: string): string[] | null {
  if (!/<urlset\b/i.test(xml)) return null
  const urls: string[] = []
  for (const match of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    const url = match[1] ?? ''
    if (/^https?:\/\//i.test(url)) urls.push(url)
  }
  return urls
}

/** `2026-09-02` -> `['2026-09', '2026-10']`; December rolls the year over. */
export function sitemapMonths(now: Date): string[] {
  const months: string[] = []
  for (let offset = 0; offset < MONTHS_FETCHED; offset += 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1))
    const month = String(date.getUTCMonth() + 1).padStart(2, '0')
    months.push(`${date.getUTCFullYear()}-${month}`)
  }
  return months
}

function jsonLdCandidate(record: CncfJsonLdRecord, context: CncfParseContext): CandidateEvent {
  const url = context.url ?? `${ORIGIN}/`
  const notes = [...record.notes]
  if (record.tickets?.url === url) {
    notes.push('a URL da oferta é a própria página do evento, não um checkout')
  }
  return {
    externalId: url,
    name: record.name,
    startDate: record.startDate,
    endDate: record.endDate,
    status: record.status,
    format: record.format,
    city: record.city,
    state: record.state,
    ...(record.country ? { country: record.country } : {}),
    venue: record.venue,
    ...(record.isFree === undefined ? {} : { isFree: record.isFree }),
    price: record.price,
    tickets: record.tickets,
    categories: ['cloud-native'],
    signals: [record.name, record.description],
    links: context.url ? [{ title: 'Página do evento', url: context.url }] : [],
    image: record.imageSrc
      ? {
          src: record.imageSrc,
          alt: `Cartaz de ${record.name}`,
          credit: url,
        }
      : null,
    sources: [{ provider: PROVIDER, url, fetchedAt: context.fetchedAt }],
    notes,
  }
}

/**
 * One record -> one candidate. Two spellings reach this function: the JSON-LD
 * block the adapter reads today, and the Bevy API object it read before the
 * robots.txt fix. `tests/ingest.test.ts` pins the legacy shape, so it stays
 * supported rather than silently losing the fields it produced.
 */
export function toCncfCandidate(raw: unknown, context: CncfParseContext): CandidateEvent | null {
  const record = asRecord(raw)
  if (!record) return null

  const isJsonLd = hasEventType(record['@type']) || typeof record.startDate === 'string'
  if (isJsonLd) {
    const parsed = toCncfJsonLdRecord(record)
    return parsed ? jsonLdCandidate(parsed, context) : null
  }

  const id = typeof record.id === 'number' ? record.id : Number(record.id)
  const title = typeof record.title === 'string' ? record.title.trim() : ''
  if (!Number.isFinite(id) || !title) return null

  const chapter = context.chapter
  if (!chapter) return null
  const startDate = typeof record.start_date === 'string' ? record.start_date : null
  const endDate = typeof record.end_date === 'string' ? record.end_date : null
  const staticUrl = typeof record.static_url === 'string' ? record.static_url : null
  const timezone =
    typeof record.event_timezone === 'string' && record.event_timezone.trim()
      ? record.event_timezone.trim()
      : 'America/Sao_Paulo'
  const description = typeof record.description === 'string' ? record.description : ''

  return {
    externalId: `cncf-${id}`,
    name: title,
    startDate,
    endDate,
    timezone,
    status: startDate ? 'confirmed' : 'announced',
    format: toFormat(typeof record.audience_type === 'string' ? record.audience_type : null),
    city: chapter.city,
    state: chapter.state,
    country: chapter.country ?? 'BR',
    venue: null,
    categories: ['cloud-native'],
    signals: [chapter.title, description],
    links: staticUrl ? [{ title: 'CNCF Community', url: staticUrl }] : [],
    sources: [
      {
        provider: PROVIDER,
        url: staticUrl ?? `${ORIGIN}/events/details/`,
        fetchedAt: context.fetchedAt,
      },
    ],
    notes: ['payload da API do Bevy: o adaptador agora lê o JSON-LD da página'],
  }
}

/**
 * Two monthly sitemaps, then one request per event page, all sequential and
 * spaced to the host's crawl delay. Every failure keeps its URL in `warnings`
 * so a Bevy change cannot look like "no Brazilian events this month".
 */
export async function fetchCncf(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const fetchImpl = http({ ...options, throttleMs: options.throttleMs ?? CRAWL_DELAY_MS })
  const limit = options.limit ?? MAX_CANDIDATES
  const months = sitemapMonths(now)

  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const notes: string[] = []
  const candidates: CandidateEvent[] = []
  const pages: string[] = []
  let requests = 0
  let pagesRead = 0

  notes.push(
    'robots.txt desautoriza /api/ (Crawl-delay 2): o caminho usado é sitemap de eventos -> página -> JSON-LD',
  )

  for (const month of months) {
    const sitemapUrl = `${ORIGIN}/sitemap-events-${month}.xml`
    requests += 1
    let response: Response
    try {
      response = await fetchImpl(sitemapUrl, { headers: { accept: 'application/xml' } })
    }
    catch (error) {
      warnings.push({
        code: 'blocked',
        url: sitemapUrl,
        message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
      })
      continue
    }
    if (!response.ok) {
      warnings.push({ code: 'blocked', url: sitemapUrl, message: `HTTP ${response.status}` })
      continue
    }

    const xml = await response.text().catch(() => '')
    const urls = parseEventSitemap(xml)
    if (!urls) {
      warnings.push({
        code: 'shape-changed',
        url: sitemapUrl,
        message: 'a resposta não é um <urlset>; o sitemap de eventos mudou de formato',
      })
      continue
    }

    const detailUrls = urls.filter((url) => {
      try {
        return new URL(url).pathname.startsWith(DETAIL_PREFIX)
      }
      catch {
        return false
      }
    })
    notes.push(`${month}: ${urls.length} URL(s) no sitemap, ${detailUrls.length} página(s) de evento`)

    if (urls.length > 0 && detailUrls.length === 0) {
      warnings.push({
        code: 'shape-changed',
        url: sitemapUrl,
        message: 'nenhuma URL /events/details/ no sitemap; o padrão de caminho mudou',
      })
      continue
    }
    pages.push(...detailUrls)
  }

  const uniquePages = [...new Set(pages)]

  for (const pageUrl of uniquePages) {
    if (candidates.length >= limit) {
      notes.push(`limite de ${limit} candidatos atingido`)
      break
    }
    if (pagesRead >= MAX_DETAIL_PAGES) {
      warnings.push({
        code: 'partial',
        url: pageUrl,
        message: `limite de ${MAX_DETAIL_PAGES} páginas por execução atingido: as restantes não foram lidas`,
      })
      break
    }

    requests += 1
    pagesRead += 1
    let response: Response
    try {
      response = await fetchImpl(pageUrl, { headers: { accept: 'text/html' } })
    }
    catch (error) {
      warnings.push({
        code: 'partial',
        url: pageUrl,
        message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
      })
      continue
    }
    if (!response.ok) {
      warnings.push({ code: 'partial', url: pageUrl, message: `HTTP ${response.status}` })
      continue
    }

    const html = await response.text().catch(() => '')
    const jsonLd = parseJsonLdEvent(html)
    if (!jsonLd) {
      warnings.push({
        code: 'shape-changed',
        url: pageUrl,
        message: 'a página respondeu sem o bloco JSON-LD Event; o markup mudou',
      })
      continue
    }

    const record = toCncfJsonLdRecord(jsonLd)
    if (!record) {
      filtered.push({
        name: str(jsonLd.name) ?? pageUrl,
        reason: 'JSON-LD sem nome ou data de início utilizável',
      })
      continue
    }
    if (record.country !== 'BR') {
      filtered.push({
        name: record.name,
        reason: record.format === 'online'
          ? 'evento online, sem endereço no Brasil'
          : `endereço fora do Brasil (${record.country ?? 'não publicado'})`,
      })
      continue
    }

    const candidate = toCncfCandidate(jsonLd, { fetchedAt, url: pageUrl })
    if (candidate) candidates.push(candidate)
    else filtered.push({ name: record.name, reason: 'JSON-LD não mapeável para candidato' })
  }

  if (uniquePages.length > 0 && candidates.length === 0) {
    warnings.push({
      code: 'zero-results',
      url: `${ORIGIN}/sitemap-events-${months[0]}.xml`,
      message: `nenhum evento brasileiro nas ${uniquePages.length} página(s) de ${months.join(' e ')}`,
    })
  }

  notes.push(
    `janela lida: ${months.join(' e ')}; edições passadas ficam fora porque o sitemap é mensal`,
    `Bevy publica poucos eventos brasileiros (um capítulo, KCD Brasil): ${candidates.length} candidato(s) nesta janela`,
  )

  return {
    source: 'cncf',
    fetchedAt,
    candidates,
    filtered,
    warnings,
    requests,
    notes,
  }
}

export const cncfAdapter = {
  name: 'cncf',
  description: 'KCD/CNCF community events in Brazil, from the community2.cncf.io event sitemap and JSON-LD',
  fetch: fetchCncf,
}
