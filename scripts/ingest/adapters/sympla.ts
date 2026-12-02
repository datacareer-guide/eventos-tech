/**
 * Sympla discovery adapter.
 *
 * Two steps over server-rendered HTML, no browser and no JSON API:
 *
 *   1. listing: GET https://www.sympla.com.br/eventos/<city>-<uf>/<category>?page=N&sort=date
 *      — 16 `a.sympla-card` rows per page, real server-side pagination capped near
 *      136 rows per filter. `?q=`, `?gratis=`, `?online=` and `?data=` are inert
 *      server side and are never sent.
 *   2. detail: the event page's single `__NEXT_DATA__` JSON blob, where
 *      `startDateMultiFormat.ISO8601` ("2027-03-18T08:00:00-03:00") plus the
 *      address, image and category actually live.
 *
 * Access rules recorded at probe time (2026-12-02): `robots.txt` answers 503 for
 * every user agent (Cloudflare in front) and `/termos-de-uso` redirects to a help
 * centre that answers 403, so there is no crawler directive and no reuse grant to
 * read. Consequently this adapter takes facts and links only — never the
 * organiser's `detail` prose — and stays at one request per second through
 * `http()`, with a hard cap on detail fetches.
 *
 * Facts Sympla never publishes on the public page: price, `isFree`, CFP,
 * speakers and organiser socials. They stay absent here.
 *
 * The detail URL `/evento/<slug>/<id>` resolves by the numeric id and ignores the
 * slug, so the id parsed from the card is authoritative and a page whose blob
 * reports a different id is dropped, not trusted.
 */

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type CandidateSource,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'
import { hasTechSignal } from './luma'

const PROVIDER = 'sympla.com.br'
const BASE_URL = 'https://www.sympla.com.br'
/** Sympla serves 16 cards per listing page; pagination ends near 136 rows. */
const PAGE_SIZE = 16
/** Pages walked per listing pair: sorted by date, so the nearest dates are first. */
const MAX_PAGES = 4
/** Detail pages fetched per listing pair; each one costs a request to the host. */
const MAX_DETAILS_PER_LISTING = 12
const MAX_CANDIDATES = 40

/**
 * `<city>-<uf>/<category>` pairs, in order. Adding a city is one line here; the
 * route is always `/eventos/<pair>?page=N&sort=date`. The other order
 * (`/eventos/tecnologia/sao-paulo-sp`) is not a valid route and returns 0 cards.
 */
export const SYMPLA_LISTINGS = [
  'sao-paulo-sp/tecnologia',
  'rio-de-janeiro-rj/tecnologia',
] as const

/**
 * `hasTechSignal` is word-bounded and therefore misses the names the tecnologia
 * listing actually carries: the GDG brand ("DevFest São José dos Campos 2026")
 * and frameworks nobody spells out ("Tropical on Rails"). The listing category
 * alone is not enough either: the same page returns jazz concerts, biscuit
 * workshops and Christmas parties.
 */
const EXTRA_SIGNALS: RegExp[] = [
  /\bdev ?fest\b/,
  /\bdev ?day\b/,
  /\bgdg\b/,
  /\bpy ?ladies\b/,
  /\brails\b/,
  /\blaravel\b/,
  /\bdjango\b/,
  /\bflutter\b/,
  /\bwordpress\b/,
  /\bfloss\b/,
]

function folded(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

/** A positive tech signal in the card name: shared keyword list plus the extras. */
export function hasSymplaTechSignal(name: string): boolean {
  if (hasTechSignal(name)) return true
  const text = folded(name)
  return EXTRA_SIGNALS.some(pattern => pattern.test(text))
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, '\'')
    .replace(/&apos;/g, '\'')
    .replace(/&nbsp;/g, ' ')
}

function attr(tag: string, name: string): string | null {
  const match = new RegExp(`${name}="([^"]*)"`).exec(tag)
  return match?.[1] ? decodeEntities(match[1]) : null
}

/** `São Paulo, SP` -> city and UF; `Online` -> online with no city. */
export function parseCardLocation(location: string | null): {
  city: string | null
  state: string | null
  online: boolean
} {
  const text = location?.trim() ?? ''
  if (!text) return { city: null, state: null, online: false }
  if (/^online$/i.test(text)) return { city: null, state: null, online: true }
  const match = /^(.*?)\s*,\s*([A-Za-z]{2})$/.exec(text)
  if (!match?.[1]) return { city: text, state: null, online: false }
  return { city: match[1].trim(), state: match[2].toUpperCase(), online: false }
}

/** One listing card: everything the listing page publishes, and nothing else. */
export interface SymplaCard {
  /** Numeric event id, the only part of `/evento/<slug>/<id>` that resolves. */
  id: string
  slug: string | null
  name: string
  /** Canonical event page, query string stripped. */
  url: string
  city: string | null
  state: string | null
  online: boolean
  image: string | null
}

/**
 * Parses the SSR card list. Anchored on `data-bannerid` / `data-name` / `href`
 * (semantic attributes) instead of the hashed styled-components classes, which
 * rot on every deploy.
 */
export function parseListingCards(html: string): SymplaCard[] {
  const cards: SymplaCard[] = []
  const marker = 'data-bannerid="'
  let index = html.indexOf(marker)

  while (index !== -1) {
    const tagStart = html.lastIndexOf('<a ', index)
    const tagEnd = html.indexOf('>', index)
    if (tagStart === -1 || tagEnd === -1) break

    const tag = html.slice(tagStart, tagEnd + 1)
    const close = html.indexOf('</a>', tagEnd)
    const body = close === -1 ? '' : html.slice(tagEnd + 1, close)
    const next = html.indexOf(marker, close === -1 ? tagEnd + 1 : close)
    const card = toCard(tag, body)
    if (card) cards.push(card)
    if (next <= index) break
    index = next
  }

  return cards
}

function toCard(tag: string, body: string): SymplaCard | null {
  const href = attr(tag, 'href')
  if (!href) return null

  const url = resolveUrl(href)
  if (!url) return null

  const id = attr(tag, 'data-bannerid') ?? idFromUrl(url)
  if (!id) return null

  const heading = /<h3[^>]*>([\s\S]*?)<\/h3>/.exec(body)?.[1]
  const name = attr(tag, 'data-name') ?? (heading ? decodeEntities(stripTags(heading)) : null)
  if (!name) return null

  const paragraph = /<p[^>]*>([\s\S]*?)<\/p>/.exec(body)?.[1]
  const location = paragraph ? decodeEntities(stripTags(paragraph)) : null
  const { city, state, online } = parseCardLocation(location)
  const image = /<img[^>]*src="([^"]+)"/.exec(body)?.[1]

  return {
    id,
    slug: slugFromUrl(url),
    name: name.trim(),
    url,
    city,
    state,
    online,
    image: image ? decodeEntities(image) : null,
  }
}

function stripTags(value: string): string {
  return value.replace(/<[^>]*>/g, '').trim()
}

function resolveUrl(href: string): string | null {
  try {
    const url = new URL(href, BASE_URL)
    if (url.hostname !== 'www.sympla.com.br' && url.hostname !== 'sympla.com.br') return null
    if (!url.pathname.startsWith('/evento/')) return null
    url.search = ''
    url.hash = ''
    return url.toString()
  }
  catch {
    return null
  }
}

function idFromUrl(url: string): string | null {
  return /\/(\d+)\/?$/.exec(new URL(url).pathname)?.[1] ?? null
}

function slugFromUrl(url: string): string | null {
  return /^\/evento\/([^/]+)\/\d+\/?$/.exec(new URL(url).pathname)?.[1] ?? null
}

/** The single `__NEXT_DATA__` blob, or null when the page carries none. */
export function parseNextData(html: string): unknown | null {
  const match = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html)
  if (!match?.[1]) return null
  try {
    return JSON.parse(match[1]) as unknown
  }
  catch {
    return null
  }
}

/**
 * What one Sympla event page says. `hasBlob` is false when the page answered
 * without `__NEXT_DATA__` — the adapter then degrades every fact to unknown
 * instead of guessing from the card's yearless date text.
 */
export interface SymplaEventRecord {
  id: string
  slug: string | null
  name: string
  url: string
  startDate: string | null
  endDate: string | null
  city: string | null
  state: string | null
  country: string | null
  venue: string | null
  image: string | null
  /** `onlineInfo` was present on the page. Sympla does not label the format. */
  online: boolean
  category: string | null
  cancelled: boolean
  published: boolean | null
  visible: boolean | null
  organizer: string | null
  hasBlob: boolean
}

/** A card with no readable blob: the same record with every fact unknown. */
export function recordFromCard(card: SymplaCard): SymplaEventRecord {
  return {
    id: card.id,
    slug: card.slug,
    name: card.name,
    url: card.url,
    startDate: null,
    endDate: null,
    city: card.city,
    state: card.state,
    country: null,
    venue: null,
    image: card.image,
    online: card.online,
    category: null,
    cancelled: false,
    published: null,
    visible: null,
    organizer: null,
    hasBlob: false,
  }
}

/** `props.pageProps.hydrationData.eventHydration.event` -> the facts we keep. */
export function toSymplaRecord(payload: unknown): SymplaEventRecord | null {
  const pageProps = asRecord(asRecord(asRecord(payload)?.props)?.pageProps)
  const event = asRecord(asRecord(asRecord(pageProps?.hydrationData)?.eventHydration)?.event)
  if (!event) return null

  const name = str(event.name)
  const id = typeof event.id === 'number' ? String(event.id) : str(event.id)
  const slug = str(event.slug)
  const url = str(event.newUrl) ?? (id && slug ? `${BASE_URL}/evento/${slug}/${id}` : null)
  if (!name || !id || !url) return null

  const address = asRecord(event.eventsAddress)
  const images = asRecord(event.images)
  const city = str(address?.city)
  const street = [str(address?.address), str(address?.addressNum), str(address?.neighborhood)]
    .filter(Boolean)
    .join(', ')

  return {
    id,
    slug,
    name,
    url,
    // Only the ISO 8601 form carries an offset; `startDate` ("2027-03-18 08:00:00")
    // has none and would need a timezone guess.
    startDate: str(asRecord(event.startDateMultiFormat)?.ISO8601),
    endDate: str(asRecord(event.endDateMultiFormat)?.ISO8601),
    city,
    state: str(address?.state),
    country: str(address?.country),
    venue: str(address?.name) ?? (street || null),
    image: str(images?.logoLarge) ?? str(images?.logoUrl) ?? str(images?.logoCover),
    online: asRecord(event.onlineInfo) !== null,
    category: str(asRecord(event.eventsCategory)?.name) ?? str(asRecord(event.eventsCategory)?.slug),
    cancelled: event.cancelled === true,
    published: typeof event.published === 'boolean' ? event.published : null,
    visible: typeof event.visible === 'boolean' ? event.visible : null,
    organizer: str(asRecord(event.eventsHost)?.name),
    hasBlob: true,
  }
}

export interface SymplaCandidateContext {
  fetchedAt: string
  /** The listing page this card came from, kept in `sources[]` with the event page. */
  listingUrl?: string
  notes?: string[]
}

/** `BRASIL` is what Sympla writes; the schema wants a two-letter country. */
function toCountry(value: string | null): string | undefined {
  if (!value) return undefined
  const text = folded(value)
  if (text === 'brasil' || text === 'brazil' || text === 'br') return 'BR'
  return undefined
}

export function toSymplaCandidate(
  record: SymplaEventRecord,
  context: SymplaCandidateContext,
): CandidateEvent {
  const online = record.online
  const format = online ? (record.city ? 'hybrid' : 'online') : 'in-person'

  const sources: CandidateSource[] = []
  if (context.listingUrl) {
    sources.push({ provider: PROVIDER, url: context.listingUrl, fetchedAt: context.fetchedAt })
  }
  sources.push({ provider: PROVIDER, url: record.url, fetchedAt: context.fetchedAt })

  const notes = [
    'preço, isFree, CFP, palestrantes e redes do organizador não são publicados na página pública da Sympla',
    ...(record.startDate ? ['fuso não publicado: só o offset do ISO 8601'] : []),
    ...(online ? ['formato deduzido de onlineInfo; a Sympla não rotula presencial/online'] : []),
    ...(record.hasBlob ? [] : ['página sem __NEXT_DATA__: data, local, fuso e formato não confirmados']),
    ...(context.notes ?? []),
  ]

  return {
    externalId: record.id,
    name: record.name,
    startDate: record.startDate,
    endDate: record.endDate,
    // No IANA name is published; the schema default applies downstream.
    status: record.startDate ? 'confirmed' : 'tbd',
    format,
    city: format === 'online' ? null : record.city,
    state: format === 'online' ? null : record.state,
    country: toCountry(record.country),
    venue: format === 'online' ? null : record.venue,
    categories: record.category ? [record.category] : [],
    signals: [record.name, record.city ?? '', record.category ?? ''].filter(Boolean),
    image: record.image
      ? { src: record.image, alt: `Capa de ${record.name}`, credit: record.url }
      : null,
    links: [{ title: 'Página do evento', url: record.url }],
    tickets: { url: record.url },
    sources,
    notes,
  }
}

function listingUrl(pair: string, page: number): string {
  const url = new URL(`${BASE_URL}/eventos/${pair}`)
  url.searchParams.set('page', String(page))
  url.searchParams.set('sort', 'date')
  return url.toString()
}

/** 403/429/5xx mean the host is refusing: stop asking instead of insisting. */
function isHostStop(status: number): boolean {
  return status === 403 || status === 429 || status >= 500
}

function isRateLimit(status: number): boolean {
  return status === 403 || status === 429
}

/**
 * Walks the configured `<city>-<uf>/<category>` pairs, then each surviving card's
 * event page. A listing that answers but parses to zero cards is `shape-changed`,
 * never an empty week; a page whose blob disappears degrades to `tbd`.
 */
export async function fetchSympla(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES

  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const notes: string[] = []
  const candidates: CandidateEvent[] = []
  const seen = new Set<string>()
  let requests = 0
  let halted = false

  for (const pair of SYMPLA_LISTINGS) {
    if (halted) break
    let details = 0

    for (let page = 1; page <= MAX_PAGES; page += 1) {
      if (halted || candidates.length >= limit || details >= MAX_DETAILS_PER_LISTING) break

      const url = listingUrl(pair, page)
      requests += 1

      let response: Response
      try {
        response = await fetchImpl(url, { headers: { accept: 'text/html' } })
      }
      catch (error) {
        warnings.push({
          code: 'blocked',
          url,
          message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
        })
        halted = true
        break
      }

      if (!response.ok) {
        warnings.push({ code: 'blocked', url, message: `HTTP ${response.status}` })
        if (isHostStop(response.status)) halted = true
        break
      }

      const cards = parseListingCards(await response.text())
      if (cards.length === 0) {
        // Page 1 with no cards is a markup change; an empty later page is the
        // normal end of a pagination that Sympla caps near 136 rows per filter.
        if (page === 1) {
          warnings.push({
            code: 'shape-changed',
            url,
            message: `a página respondeu mas não trouxe nenhum card (${PAGE_SIZE} eram esperados); a marcação mudou`,
          })
        }
        break
      }

      notes.push(`${pair} p.${page}: ${cards.length} card(s)`)

      for (const card of cards) {
        if (halted || candidates.length >= limit || details >= MAX_DETAILS_PER_LISTING) break

        if (seen.has(card.id)) {
          filtered.push({ name: card.name, reason: 'já visto nesta execução' })
          continue
        }
        seen.add(card.id)

        if (!hasSymplaTechSignal(card.name)) {
          filtered.push({ name: card.name, reason: 'sem sinal de tecnologia no nome' })
          continue
        }

        details += 1
        requests += 1

        let record: SymplaEventRecord
        try {
          const detail = await fetchImpl(card.url, { headers: { accept: 'text/html' } })
          if (!detail.ok) {
            if (isRateLimit(detail.status)) {
              warnings.push({ code: 'blocked', url: card.url, message: `HTTP ${detail.status}` })
              halted = true
              break
            }
            warnings.push({ code: 'partial', url: card.url, message: `HTTP ${detail.status}` })
            filtered.push({ name: card.name, reason: `página do evento respondeu HTTP ${detail.status}` })
            continue
          }

          const payload = parseNextData(await detail.text())
          if (!payload) {
            warnings.push({
              code: 'partial',
              url: card.url,
              message: 'página sem __NEXT_DATA__: candidato entra como tbd',
            })
            record = recordFromCard(card)
          }
          else {
            const parsed = toSymplaRecord(payload)
            if (!parsed) {
              warnings.push({
                code: 'shape-changed',
                url: card.url,
                message: '__NEXT_DATA__ sem eventHydration.event: o blob mudou',
              })
              record = recordFromCard(card)
            }
            else if (parsed.id !== card.id) {
              // The id resolves, the slug is cosmetic: a mismatched page is a
              // different event and must not inherit this card's name.
              filtered.push({
                name: card.name,
                reason: `a página resolveu para o evento ${parsed.id}, não ${card.id}`,
              })
              continue
            }
            else {
              record = parsed
              if (!parsed.startDate) {
                warnings.push({
                  code: 'shape-changed',
                  url: card.url,
                  message: '__NEXT_DATA__ sem startDateMultiFormat.ISO8601',
                })
              }
            }
          }
        }
        catch (error) {
          warnings.push({
            code: 'partial',
            url: card.url,
            message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
          })
          record = recordFromCard(card)
        }

        if (record.cancelled || record.published === false || record.visible === false) {
          filtered.push({ name: record.name, reason: 'cancelado ou não publicado na Sympla' })
          continue
        }

        // A blob that still parses but lost `eventsAddress.city` would otherwise
        // vanish silently at schema validation (only online events may omit the
        // city), so say it here instead.
        if (record.hasBlob && record.startDate && !record.online && !record.city) {
          warnings.push({
            code: 'partial',
            url: record.url,
            message: 'blob sem cidade para um evento presencial',
          })
        }

        candidates.push(toSymplaCandidate(record, { fetchedAt, listingUrl: url }))
      }
    }

    if (!halted && details >= MAX_DETAILS_PER_LISTING) {
      notes.push(`${pair}: limite de ${MAX_DETAILS_PER_LISTING} páginas de detalhe atingido`)
    }
  }

  if (candidates.length >= limit && !halted) {
    notes.push(`limite de ${limit} candidatos atingido`)
  }

  return {
    source: 'sympla',
    fetchedAt,
    candidates,
    filtered,
    warnings,
    requests,
    notes,
  }
}

export const symplaAdapter = {
  name: 'sympla',
  description: 'Sympla listing HTML + event page __NEXT_DATA__ (São Paulo and Rio, categoria tecnologia)',
  fetch: fetchSympla,
}
