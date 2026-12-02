/**
 * GDG (`gdg.community.dev`) — Google Developer Group chapters on the Bevy
 * platform. Brazil has 55 chapters running DevFest, Build with AI, study jams
 * and city meetups, and the platform publishes all of it through one DRF API.
 *
 * What the API answers, read 2026-12-02:
 *
 *   GET /api/event/?page_size=500&page=N
 *     -> `{count: 73081, results: [...]}`, the whole platform, 500 rows a page,
 *        147 pages. Each row carries `id, title, start_date, end_date, status,
 *        url, is_hidden, is_test, allows_cohosting, cohost_registration_url`
 *        **and the nested `chapter` object** (id, title, city, state, country,
 *        country_name, timezone, url). That nested `chapter.country` is the only
 *        reliable way to tell a Brazilian event, because — see below — no
 *        country filter exists.
 *   GET /api/event/?chapter=<id>&page_size=500
 *     -> only that chapter's events (11 for id 2001, 101 for GDG São Paulo 521),
 *        **past and future together**: the listing has no date filter
 *        (`start_date__gte` is accepted and ignored, count unchanged). The trap:
 *        rows filtered by chapter **drop the nested `chapter` object**, so the
 *        filtered listing says which events a chapter has but not where they
 *        are. City, state, country and time zone therefore come from the detail
 *        record's own `chapter`, which is fresh per event instead of curated.
 *   GET /api/event/<id>/?fields=<sparse>
 *     -> the full record, narrowed by DRF sparse fieldsets: `event_timezone`,
 *        `event_type_title`, `tags`, `tickets`, `venue_*`, `banner`, `slug`,
 *        `description_short`, and the nested `chapter`. One event costs ~4 KB
 *        this way instead of ~10 KB.
 *   GET /api/chapter/  -> 403, with or without an id, so chapters cannot be
 *        enumerated from the API. `search=<text>` and `status=<value>` are the
 *        only other filters that work; every `chapter__*` and `country` spelling
 *        is accepted and silently ignored (count stays 73081), which is why a
 *        request that "succeeded" can still be the full platform.
 *
 * Two provider facts that cost this adapter its obvious shortcuts:
 *
 * 1. There is no country filter, so `BR_CHAPTER_IDS` is a curated boundary — the
 *    same shape `guild.ts` uses, and for the same reason. It was harvested by
 *    walking all 147 pages of the full listing once (147 requests, 3 minutes at
 *    1 req/s) and keeping every `chapter` whose `country` was `BR`: exactly 55
 *    chapters, 2401 published events, 15 still upcoming on that date.
 *    `chapter=` filtering by id is the only per-chapter surface, and it works.
 *    Re-harvest with the same walk when a Brazilian chapter is missing here;
 *    there is no cheaper public path (chapter pages and the chapters sitemap
 *    carry no country, and `/api/chapter/` is closed).
 * 2. `is_virtual_event` does not mean "online". Checked against the event pages'
 *    own `<meta name="twitter:data1">`: Brasília's DevFest at CEUB has
 *    `is_virtual_event: true` and the page says "In-person Event"; Blumenau's
 *    online workshop has `false` and the page says "Virtual Event". The pages
 *    agree with the venue fields every time, so `format` comes from the venue
 *    (`venue_name`/`venue_city`/`venue_address` present -> in-person, absent ->
 *    online), and `hide_location` keeps a hidden venue in-person instead of
 *    turning it into an online event.
 *
 * What the payload gives and what it costs:
 *
 * - `city`/`state` come from the **chapter**, as briefed: `chapter.city` is the
 *   chapter's city, and the venue can be in another municipality. `venue_name`
 *   is kept as the venue; the provider's own `venue_city`/`venue_state` are not
 *   used because they disagree with the chapter and sometimes carry `US` for a
 *   Brazilian event (Santos, Arapiraca). A chapter with no city leaves the field
 *   null with a note and lets validation reject it, as `guild.ts` does — a city
 *   is never inferred from the venue or the time zone. An event whose detail
 *   says its chapter is not in Brazil is dropped as filtered, as a guard against
 *   a curated id that was reused.
 * - Dates are published with their offset (`2026-12-02T19:00:00-03:00`) and the
 *   record states `event_timezone`; both are kept verbatim.
 * - `event_type_title` is the platform's own statement about payment ("Free
 *   registration", "Paid registration", "External registration"), so it is the
 *   only thing that sets `isFree`. Ticket prices are read for `price` and
 *   `tickets`; a zero-price ticket never becomes a price.
 *
 * Cost of a run today: 55 listing requests (one per curated chapter, each
 * returning that chapter's whole archive) plus one sparse detail request per
 * candidate that survives the window and the cap — 70 requests for the 15
 * upcoming events, and 55 + `limit` on a backfill, since `includePast` adds no
 * listing work at all. Measured against the live API on 2026-12-02: 55 listing
 * requests in 55 s at 1 req/s.
 */

import type { EventFormat } from '../../../shared/event-schema'
import { ISO_DATE_PATTERN } from '../../../shared/event-schema'

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type CandidateImage,
  type CandidatePrice,
  type CandidateTickets,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const API = 'https://gdg.community.dev/api/event/'
const PROVIDER = 'gdg.community.dev'
/** The provider caps `page_size` at 500; a larger value is truncated, not rejected. */
const PAGE_SIZE = 500
const MAX_CANDIDATES = 60

/**
 * Brazilian GDG chapter ids, as seen on 2026-12-02 while walking all 147 pages
 * of `/api/event/?page_size=500` and keeping every chapter whose nested
 * `country` was `BR` (55 chapters, 2401 published events). Extend when a
 * Brazilian chapter appears: there is no public endpoint that lists chapters by
 * country, so the same walk is the evidence.
 */
export const BR_CHAPTER_IDS: readonly number[] = [
  390, // GDG Pelotas
  479, // GDG São José dos Campos
  518, // GDG Uberlândia
  521, // GDG São Paulo
  529, // GDG Rio de Janeiro
  545, // GDG Juiz de Fora
  599, // GDG João Pessoa
  620, // GDG Belém
  628, // GDG Floripa
  647, // GDG Brasília
  658, // GDG Itumbiara
  662, // GDG Curitiba
  663, // GDG Goiânia
  717, // GDG Campinas
  734, // GDG Maringá
  735, // GDG Manaus
  743, // GDG Belo Horizonte
  744, // GDG Foz do Iguaçu
  784, // GDG São João da Boa Vista
  857, // GDG Fortaleza
  868, // GDG Rio Verde
  872, // GDG Salvador
  875, // GDG ABC
  876, // GDG Natal
  1128, // GDG Americana
  1154, // GDG São José do Rio Preto
  1179, // GDG Passo Fundo
  1214, // GDG Sinop
  1225, // GDG Caraguatatuba
  1259, // GDG Marília
  1336, // GDG Parnaíba
  1364, // GDG Pato Branco
  1370, // GDG Presidente Prudente
  1387, // GDG Santos
  1392, // GDG Maceió
  1405, // GDG Lauro de Freitas
  1450, // GDG Varginha
  1452, // GDG Nova Lima
  1487, // GDG Arapiraca
  1504, // GDG Cloud Brasília
  1506, // GDG Londrina
  1519, // GDG Caxias do Sul
  1526, // GDG Porto Alegre
  1541, // GDG Aracaju
  1590, // GDG Recife
  3051, // GDG Barueri
  3057, // GDG Garanhuns
  3072, // GDG Porto Velho
  3318, // GDG Campo Mourão
  3400, // GDG São Lourenço
  3413, // GDG Cloud São Paulo
  3420, // GDG Vitória da Conquista
  3442, // GDG Petrolina
  3470, // GDG Macapá
  3485, // GDG Blumenau
]

/** Only what the candidate needs from the detail record; keeps one event at ~2.5 KB. */
const DETAIL_FIELDS = [
  'id',
  'slug',
  'url',
  'relative_url',
  'start_date',
  'end_date',
  'event_timezone',
  'event_type_title',
  'tags',
  'tickets',
  'description_short',
  'venue_name',
  'venue_city',
  'venue_state',
  'venue_country',
  'venue_address',
  'hide_location',
  'custom_tickets_url',
  'use_external_ticketing',
  'banner',
  'picture',
  'chapter',
].join(',')

/**
 * UF codes, for the states the chapter object sometimes spells out in full
 * ("Minas Gerais") and sometimes abbreviates ("SP"). Federal District and the
 * English spelling the API returned for Brasília are both here because the
 * payload used them.
 */
const UF_BY_NAME: Readonly<Record<string, string>> = {
  acre: 'AC',
  alagoas: 'AL',
  amapa: 'AP',
  amazonas: 'AM',
  bahia: 'BA',
  ceara: 'CE',
  'distrito federal': 'DF',
  'federal district': 'DF',
  'espirito santo': 'ES',
  goias: 'GO',
  maranhao: 'MA',
  'mato grosso': 'MT',
  'mato grosso do sul': 'MS',
  'minas gerais': 'MG',
  para: 'PA',
  paraiba: 'PB',
  parana: 'PR',
  pernambuco: 'PE',
  piaui: 'PI',
  'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN',
  'rio grande do sul': 'RS',
  rondonia: 'RO',
  roraima: 'RR',
  'santa catarina': 'SC',
  'sao paulo': 'SP',
  sergipe: 'SE',
  tocantins: 'TO',
}

const UF_CODES = new Set(Object.values(UF_BY_NAME))

const ACCENT_FOLD: Readonly<Record<string, string>> = {
  á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a',
  é: 'e', è: 'e', ê: 'e', ë: 'e',
  í: 'i', ì: 'i', î: 'i', ï: 'i',
  ó: 'o', ò: 'o', ô: 'o', õ: 'o', ö: 'o',
  ú: 'u', ù: 'u', û: 'u', ü: 'u',
  ç: 'c', ñ: 'n',
}

function fold(raw: string): string {
  let out = ''
  for (const char of raw.toLowerCase()) out += ACCENT_FOLD[char] ?? char
  return out.replace(/\s+/g, ' ').trim()
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function iso(value: unknown): string | null {
  const raw = text(value)
  if (!raw || !ISO_DATE_PATTERN.test(raw)) return null
  return Number.isNaN(Date.parse(raw)) ? null : raw
}

/** The nested `chapter` object, as far as this adapter reads it. */
export interface GdgChapter {
  id?: number | null
  title?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  country_name?: string | null
  timezone?: string | null
  url?: string | null
  relative_url?: string | null
}

/** One row of `results[]` in a chapter listing. A `chapter=` filtered listing
 * drops the nested chapter object, so location is read from the detail instead. */
export interface GdgListRow {
  id?: number | null
  title?: string | null
  start_date?: string | null
  end_date?: string | null
  status?: string | null
  url?: string | null
  is_hidden?: boolean | null
  is_test?: boolean | null
  cohost_registration_url?: string | null
}

export interface GdgTicket {
  title?: string | null
  price?: number | null
  currency?: string | null
  available?: number | null
  visible?: boolean | null
  is_for_sale?: boolean | null
  sale_start_date?: string | null
  sale_end_date?: string | null
}

export interface GdgImageAsset {
  url?: string | null
}

/** The sparse detail record. */
export interface GdgEventDetail {
  id?: number | null
  slug?: string | null
  url?: string | null
  relative_url?: string | null
  start_date?: string | null
  end_date?: string | null
  event_timezone?: string | null
  event_type_title?: string | null
  tags?: string[] | null
  tickets?: GdgTicket[] | null
  description_short?: string | null
  venue_name?: string | null
  venue_city?: string | null
  venue_state?: string | null
  venue_country?: string | null
  venue_address?: string | null
  hide_location?: boolean | null
  custom_tickets_url?: string | null
  use_external_ticketing?: boolean | null
  banner?: GdgImageAsset | null
  picture?: GdgImageAsset | null
  /** The event's own chapter: the only location the filtered listing still gives. */
  chapter?: GdgChapter | null
}

export function chapterPageUrl(chapterId: number, page = 1): string {
  return `${API}?chapter=${chapterId}&page_size=${PAGE_SIZE}&page=${page}`
}

export function detailUrl(eventId: number): string {
  return `${API}${eventId}/?fields=${DETAIL_FIELDS}`
}

/** `state` as a UF code, whatever spelling the chapter object used. */
export function stateCodeOf(chapter: GdgChapter | null | undefined): string | null {
  const raw = text(chapter?.state)
  if (!raw) return null
  const upper = raw.toUpperCase()
  if (raw.length === 2 && UF_CODES.has(upper)) return upper
  return UF_BY_NAME[fold(raw)] ?? null
}

export function isBrazilianChapter(chapter: GdgChapter | null | undefined): boolean {
  return chapter?.country === 'BR'
}

/**
 * `in-person` unless the record publishes no venue at all. `is_virtual_event` is
 * deliberately unused: it says `true` for DevFests held in a convention centre
 * and `false` for online-only workshops, and the event pages contradict it both
 * ways. A hidden venue (`hide_location`) stays in-person: the organiser hid a
 * place, and hiding one is not the same as having none.
 */
export function formatOf(detail: GdgEventDetail | null): EventFormat {
  if (!detail) return 'online'
  const hasVenue = [detail.venue_name, detail.venue_city, detail.venue_address]
    .some(value => text(value) !== null)
  if (hasVenue) return 'in-person'
  return detail.hide_location === true ? 'in-person' : 'online'
}

/** The platform's own payment statement; anything else stays unknown. */
export function isFreeOf(detail: GdgEventDetail | null): boolean | undefined {
  const label = text(detail?.event_type_title)
  if (!label) return undefined
  if (/^free registration/i.test(label)) return true
  if (/^paid registration/i.test(label)) return false
  return undefined
}

/**
 * Ticket block: the cheapest published price above zero (a zero-price ticket is
 * "no price", not "R$ 0"), whether any ticket is still available, and the sale
 * window the platform declares. `currency` is the ticket's own field.
 */
export function ticketsOf(detail: GdgEventDetail | null): {
  price: CandidatePrice | null
  tickets: CandidateTickets | null
} {
  const list = Array.isArray(detail?.tickets) ? detail.tickets : []
  const priced = list
    .filter(ticket => typeof ticket?.price === 'number' && Number.isFinite(ticket.price) && ticket.price > 0)
  const cheapest = priced.reduce<GdgTicket | null>((best, ticket) => {
    if (!best) return ticket
    return (ticket.price ?? 0) < (best.price ?? 0) ? ticket : best
  }, null)

  const price: CandidatePrice | null = cheapest
    ? {
        from: Math.round((cheapest.price ?? 0) * 100) / 100,
        ...(text(cheapest.currency) ? { currency: text(cheapest.currency)! } : {}),
      }
    : null

  const ticketUrl = text(detail?.custom_tickets_url)
  const eventUrl = text(detail?.url)
  const starts = list.map(ticket => iso(ticket?.sale_start_date)).filter((v): v is string => v !== null)
  const ends = list.map(ticket => iso(ticket?.sale_end_date)).filter((v): v is string => v !== null)

  if (list.length === 0 && !ticketUrl) return { price: null, tickets: null }

  // With no ticket record on the page there is nothing to say about
  // availability: the external seller owns it, and `false` would be a claim.
  const available = list.length === 0
    ? undefined
    : list.some(ticket => ticket?.visible !== false && (ticket?.available ?? 0) > 0)

  return {
    price,
    tickets: {
      url: ticketUrl && /^https?:\/\//i.test(ticketUrl) ? ticketUrl : eventUrl,
      startDate: starts.length > 0 ? starts.sort()[0]! : null,
      endDate: ends.length > 0 ? ends.sort()[ends.length - 1]! : null,
      ...(available === undefined ? {} : { available }),
      price,
    },
  }
}

/** The organiser's banner (1280x720) or, failing that, the square card. */
export function imageOf(detail: GdgEventDetail | null, pageUrl: string | null): CandidateImage | null {
  const banner = text(detail?.banner?.url)
  const picture = text(detail?.picture?.url)
  const src = [banner, picture].find(value => value !== null && /^https?:\/\//i.test(value))
  if (!src) return null
  return { src, credit: pageUrl ?? undefined }
}

export interface GdgParseContext {
  fetchedAt: string
  /** Detail record for this row, when the request succeeded. */
  detail: GdgEventDetail | null
}

export type GdgParseResult =
  | { kind: 'candidate'; candidate: CandidateEvent }
  | { kind: 'filtered'; filtered: FilteredRecord }

/** `2026-12-02T19:00:00-03:00` -> `2026-12-02`, for the window comparison. */
function dayOf(value: string | null): string | null {
  if (!value) return null
  return value.slice(0, 10)
}

/** Keep a row only when its last day is today or later. */
export function isUpcoming(row: GdgListRow, today: string): boolean {
  const start = iso(row.start_date)
  const end = iso(row.end_date)
  const last = dayOf(end) ?? dayOf(start)
  if (!last) return true
  return last >= today
}

/**
 * One listing row plus its detail record -> one candidate, or a recorded reason
 * to drop it. Pure: the tests call this with payloads the live API served.
 */
export function toGdgCandidate(row: GdgListRow, context: GdgParseContext): GdgParseResult {
  const name = text(row.title)
  const detail = context.detail
  const chapter = detail?.chapter ?? null
  const eventUrl = text(detail?.url) ?? text(row.url)

  if (!name || !eventUrl) {
    return {
      kind: 'filtered',
      filtered: { name: name || '(sem nome)', reason: 'registro sem nome ou sem URL pública' },
    }
  }

  if (chapter?.country !== undefined && chapter.country !== null && chapter.country !== ''
    && !isBrazilianChapter(chapter)) {
    return {
      kind: 'filtered',
      filtered: { name, reason: `capítulo fora do Brasil (${chapter.country})` },
    }
  }

  const startDate = iso(detail?.start_date) ?? iso(row.start_date)
  const endDate = iso(detail?.end_date) ?? iso(row.end_date)
  const format = formatOf(detail)
  const notes: string[] = []

  if (!startDate) notes.push('a fonte não publicou data para este evento; entra como tbd')
  if (endDate === null && startDate) notes.push('a fonte não publicou data de término')

  // City and state are the chapter's, by the briefing. The venue may sit in
  // another municipality, so the two are not derived from each other.
  const city = text(chapter?.city)
  const state = stateCodeOf(chapter)
  const venue = text(detail?.venue_name)

  if (format !== 'online' && city === null) {
    notes.push('o capítulo não publica cidade; o evento presencial entra sem cidade e a validação o recusa')
  }
  if (format !== 'online' && venue !== null && text(detail?.venue_city) !== null) {
    const venueCity = text(detail?.venue_city)!
    if (fold(venueCity) !== fold(city ?? '')) {
      notes.push(`o venue publicado fica em ${venueCity}, que pode não ser a cidade do capítulo`)
    }
  }

  const { price, tickets } = ticketsOf(detail)
  const isFree = isFreeOf(detail)
  const tags = Array.isArray(detail?.tags) ? detail.tags.filter(tag => typeof tag === 'string') : []
  const externalId = text(detail?.slug) ?? text(row.id !== undefined && row.id !== null ? String(row.id) : null)

  if (!externalId) {
    return {
      kind: 'filtered',
      filtered: { name, reason: 'a fonte não publicou slug nem id' },
    }
  }

  const candidate: CandidateEvent = {
    externalId,
    name,
    startDate,
    endDate,
    timezone: text(detail?.event_timezone) ?? text(chapter?.timezone) ?? undefined,
    status: startDate ? 'confirmed' : 'tbd',
    format,
    city,
    state,
    country: 'BR',
    venue,
    ...(isFree === undefined ? {} : { isFree }),
    price,
    tickets,
    categories: [],
    // The organiser's tags are the taxonomy signal ("DevFest", "AI - Gemini",
    // "Workshop / hands-on session"); `normalize.ts` maps them onto the slugs.
    signals: [
      name,
      text(detail?.description_short) ?? '',
      text(detail?.event_type_title) ?? '',
      text(chapter?.title) ?? '',
      ...tags,
    ].filter(Boolean),
    image: imageOf(detail, eventUrl),
    links: [{ title: `Evento no ${text(chapter?.title) ?? 'GDG'}`, url: eventUrl }],
    sources: [{ provider: PROVIDER, url: eventUrl, fetchedAt: context.fetchedAt }],
    notes,
  }

  return { kind: 'candidate', candidate }
}

/** `results[]` of one chapter page, or `null` when the payload lost its shape. */
export function parseChapterPage(payload: unknown): { rows: GdgListRow[], hasNext: boolean } | null {
  if (typeof payload !== 'object' || payload === null) return null
  const body = payload as { results?: unknown, links?: { next?: unknown } }
  if (!Array.isArray(body.results)) return null
  const rows = body.results.filter(
    (row): row is GdgListRow => typeof row === 'object' && row !== null,
  )
  return { rows, hasNext: typeof body.links?.next === 'string' }
}

async function getJson(
  fetchImpl: typeof fetch,
  url: string,
  requests: { count: number },
  warnings: AdapterResult['warnings'],
  code: 'blocked' | 'partial',
): Promise<unknown | null> {
  requests.count += 1
  let response: Response
  try {
    response = await fetchImpl(url, { headers: { accept: 'application/json' } })
  }
  catch (error) {
    warnings.push({
      code,
      url,
      message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
    })
    return null
  }

  if (!response.ok) {
    warnings.push({ code, url, message: `HTTP ${response.status}` })
    return null
  }

  try {
    return await response.json()
  }
  catch {
    warnings.push({ code: 'shape-changed', url, message: 'a resposta não é JSON' })
    return null
  }
}

/**
 * Runs the adapter. Never throws for a provider problem: a closed or reshaped
 * endpoint comes back as `warnings`, and `run.ts` shouts about a silent zero.
 */
export async function fetchGdg(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const today = fetchedAt.slice(0, 10)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES
  const includePast = options.includePast === true

  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []
  const notes: string[] = []

  notes.push(
    `${BR_CHAPTER_IDS.length} capítulo(s) GDG brasileiro(s) curado(s): a API não filtra por país `
    + '(`chapter__country`/`country` são aceitos e ignorados), então a lista de ids é a fronteira da descoberta',
  )

  // Phase 1 — one listing per chapter. Each answer carries that chapter's whole
  // archive (past included) because the endpoint has no date filter, so this is
  // the same cost for a normal run and for a backfill.
  const rows = new Map<number, GdgListRow>()
  let chaptersWithEvents = 0
  let failedChapters = 0

  for (const chapterId of BR_CHAPTER_IDS) {
    let listed = 0

    for (let page = 1; ; page += 1) {
      const url = chapterPageUrl(chapterId, page)
      const payload = await getJson(fetchImpl, url, requests, warnings, 'partial')
      if (payload === null) {
        failedChapters += 1
        break
      }

      const parsed = parseChapterPage(payload)
      if (!parsed) {
        warnings.push({
          code: 'shape-changed',
          url,
          message: 'a listagem respondeu sem results[]; o formato da API mudou',
        })
        break
      }

      for (const row of parsed.rows) {
        listed += 1
        if (typeof row.id === 'number') rows.set(row.id, row)
      }

      if (!parsed.hasNext) break
      // A provider that keeps publishing `next` past the last page would loop
      // forever. No Brazilian chapter reaches 500 events today, so this cap is
      // only a guard, not a page size.
      if (page >= 20) {
        warnings.push({
          code: 'shape-changed',
          url,
          message: 'a paginação anunciou próximas páginas além do limite; leitura interrompida',
        })
        break
      }
    }

    if (listed > 0) chaptersWithEvents += 1
  }

  notes.push(
    `${rows.size} evento(s) em ${chaptersWithEvents} capítulo(s) com evento publicado`
    + (failedChapters > 0 ? `; ${failedChapters} capítulo(s) não responderam` : ''),
  )

  // Phase 2 — the window, applied here because the API has none. A row carries no
  // chapter object once it comes from a `chapter=` filtered listing, so the
  // country guard lives in `toGdgCandidate`, where the detail record is read.
  const upcoming: GdgListRow[] = []
  const past: GdgListRow[] = []
  let droppedHidden = 0

  for (const row of rows.values()) {
    if (row.is_hidden === true || row.is_test === true || row.status !== 'Published') {
      droppedHidden += 1
      continue
    }
    if (isUpcoming(row, today)) upcoming.push(row)
    else past.push(row)
  }

  if (droppedHidden > 0) notes.push(`${droppedHidden} linha(s) oculta(s)/de teste/não publicada(s) descartada(s)`)

  const byStart = (a: GdgListRow, b: GdgListRow): number =>
    (iso(a.start_date) ?? '9999').localeCompare(iso(b.start_date) ?? '9999')

  upcoming.sort(byStart)
  // Backfill reads backwards from the most recent past edition: a cap filled with
  // 2017 meetups would be useless.
  past.sort((a, b) => byStart(b, a))
  // A `--since` bound is applied before the detail requests: 2401 Brazilian
  // events exist, and reading a year of them is minutes of requests.
  const since = options.since ?? null
  const recentPast = since ? past.filter(entry => (iso(entry.end_date) ?? iso(entry.start_date) ?? '') >= since) : past
  const wanted = [...upcoming, ...(includePast ? recentPast : [])]
  if (!includePast && past.length > 0) {
    notes.push(
      `${past.length} evento(s) passado(s) ignorado(s); a listagem não tem filtro de data, então `
      + '`includePast` não custa requisição de listagem extra (só as de detalhe)',
    )
  }

  const toRead = wanted.slice(0, limit)
  if (wanted.length > limit) {
    warnings.push({
      code: 'partial',
      message: `limite de ${limit} candidatos atingido; ${wanted.length - limit} evento(s) no período não lidos`,
    })
  } else {
    notes.push(`${toRead.length} evento(s) no período (${upcoming.length} próximo(s)${includePast ? `, ${past.length} passado(s)` : ''})`)
  }

  // Phase 3 — one sparse detail request per kept event: format, venue, tickets.
  let missingCity = 0
  let detailFailures = 0

  for (const row of toRead) {
    let detail: GdgEventDetail | null = null
    if (typeof row.id === 'number') {
      const payload = await getJson(fetchImpl, detailUrl(row.id), requests, warnings, 'partial')
      if (payload === null) {
        detailFailures += 1
        continue
      }
      detail = typeof payload === 'object' && payload !== null && !Array.isArray(payload)
        ? (payload as GdgEventDetail)
        : null
      if (detail === null) {
        detailFailures += 1
        continue
      }
    }

    const parsed = toGdgCandidate(row, { fetchedAt, detail })
    if (parsed.kind === 'filtered') {
      filtered.push(parsed.filtered)
      continue
    }
    if (parsed.candidate.format !== 'online' && parsed.candidate.city === null) missingCity += 1
    candidates.push(parsed.candidate)
  }

  if (detailFailures > 0) {
    warnings.push({
      code: 'partial',
      message: `${detailFailures} ficha(s) de evento não puderam ser lidas; esses eventos ficaram de fora`,
    })
  }
  const foreignChapters = filtered.filter(entry => entry.reason.startsWith('capítulo fora do Brasil')).length
  if (foreignChapters > 0) {
    warnings.push({
      code: 'partial',
      message: `${foreignChapters} evento(s) de capítulo(s) fora do Brasil apesar do id curado; um id de capítulo pode ter sido reaproveitado`,
    })
  }
  if (missingCity > 0) {
    warnings.push({
      code: 'partial',
      message: `${missingCity} evento(s) presencial(is) sem cidade no capítulo; a validação do schema os recusa`,
    })
  }

  if (candidates.length === 0 && toRead.length === 0 && rows.size > 0) {
    warnings.push({
      code: 'zero-results',
      url: chapterPageUrl(BR_CHAPTER_IDS[0] ?? 521),
      message: 'nenhum evento brasileiro no período: nada publicado ou todas as datas ficaram fora da janela',
    })
  }
  if (candidates.length === 0 && rows.size === 0 && failedChapters === 0) {
    warnings.push({
      code: 'zero-results',
      url: chapterPageUrl(BR_CHAPTER_IDS[0] ?? 521),
      message: 'nenhuma linha em nenhum capítulo curado; a API mudou de formato ou os ids mudaram',
    })
  }

  if (candidates.length > 0) {
    const online = candidates.filter(candidate => candidate.format === 'online').length
    const priced = candidates.filter(candidate => candidate.price).length
    notes.push(`${candidates.length} candidato(s): ${candidates.length - online} presencial(is)/híbrido(s), ${online} online`)
    if (priced > 0) notes.push(`${priced} candidato(s) com preço publicado no ingresso`)
    notes.push('cidade/estado vêm do capítulo; o venue publicado pode estar em outro município e é registrado à parte')
    notes.push('`is_virtual_event` não é usada: contradiz as páginas dos eventos (marcado online em DevFest presencial e vice-versa)')
  }

  return {
    source: 'gdg',
    fetchedAt,
    candidates,
    filtered,
    warnings,
    requests: requests.count,
    notes,
  }
}

export interface GdgAdapter {
  name: 'gdg'
  description: string
  fetch: typeof fetchGdg
}

export const gdgAdapter: GdgAdapter = {
  name: 'gdg',
  description: 'Brazilian GDG chapters (DevFest, meetups) from the gdg.community.dev API',
  fetch: fetchGdg,
}
