/**
 * Luma discovery adapter.
 *
 * Reads the public JSON endpoint behind lu.ma's Discover pages:
 *
 *   GET https://api.lu.ma/discover/get-paginated-events
 *       ?place_slug=saopaulo&category_slug=tech&pagination_limit=20&pagination_cursor=…
 *
 * The endpoint answers 200 without auth (re-verified 2026-12-02), which is why
 * this adapter no longer scrapes `__NEXT_DATA__` from the HTML page: those
 * payloads change shape per route and one route silently returns nothing.
 *
 * Facts come from the API; the cover image is hotlinked from Luma's CDN and the
 * event page is kept in `credit` so a curator can re-derive it. Price and
 * currency are deliberately not taken: the API reports `usd` for BRL events.
 */

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const PROVIDER = 'lu.ma'
const API_ROOT = 'https://api.lu.ma/discover/get-paginated-events'
const PAGE_SIZE = 20
const MAX_CANDIDATES = 40
/** Places queried, in order. Adding a city is one entry here. */
export const LUMA_PLACES = ['saopaulo', 'rio'] as const

const UF_BY_REGION: Record<string, string> = {
  acre: 'AC',
  alagoas: 'AL',
  amapa: 'AP',
  amazonas: 'AM',
  bahia: 'BA',
  ceara: 'CE',
  'distrito federal': 'DF',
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

/**
 * Luma's `category_slug=tech` is applied to a place, and a place is often a
 * venue calendar (Cubo Itaú, AI House): happy hours, brunches and clinic
 * workshops come back tagged as tech. Discovery therefore needs a positive
 * signal in the event name before a row is kept.
 */
const TECH_PATTERNS: RegExp[] = [
  /\bdevops\w*/, /\bdevrel\b/, /\bkubernetes\b/, /\bk8s\b/, /\bdocker\b/, /\bcloud\b/,
  /\baws\b/, /\bazure\b/, /\bgcp\b/, /\bpython\b/, /\bjavascript\b/, /\btypescript\b/,
  /\breact\b/, /\bvue\b/, /\bangular\b/, /\bnode(j|\.js)?\b/, /\bgolang\b/, /\brust\b/,
  /\bjava\b/, /\bkotlin\b/, /\bphp\b/, /\bruby\b/, /\belixir\b/, /\bdados\b/,
  /\bdata\b/, /\banalytics\b/, /\bmachine learning\b/, /\bgen ?ai\b/, /\bllm\b/,
  /\binteligencia artificial\b/, /\bia\b/, /\bai\b/, /\bseguranca\b/, /\bsecurity\b/,
  /\bcyber\w*/, /\bhackathon\b/, /\bsre\b/, /\bplatform\b/, /\bfrontend\b/, /\bbackend\b/,
  /\bmobile\b/, /\bandroid\b/, /\bios\b/, /\bqa\b/, /\bapi\b/, /\bopen ?source\b/,
  /\btech\b/, /\bcodigo\b/, /\bprogramacao\b/, /\bsoftware\b/, /\bstartups?\b/, /\bdev\b/,
  /\blinux\b/, /\bgit\b/, /\bobservabilidade\b/, /\bmicrosservic\w*/,
]

/**
 * Word-bounded on purpose: a substring test lets `ia` match "oficina" and turns
 * every clinic workshop into a tech event.
 */
export function hasTechSignal(name: string): boolean {
  const text = deaccent(name)
  return TECH_PATTERNS.some(pattern => pattern.test(text))
}

function deaccent(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

/** `São Paulo` -> `SP`; an unknown region stays null rather than guess. */
export function toUf(region: string | null | undefined): string | null {
  if (!region) return null
  const direct = region.trim().toUpperCase()
  if (/^[A-Z]{2}$/.test(direct)) return direct
  return UF_BY_REGION[deaccent(region)] ?? null
}

export interface LumaEventRecord {
  name: string
  url: string
  startAt: string
  endAt: string | null
  timezone: string | null
  city: string | null
  region: string | null
  address: string | null
  locationType: string | null
  coverUrl: string | null
  rsvpHidden: boolean
  waitlistStatus: string | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** One `entries[]` element -> the facts we keep. Unknown fields stay null. */
export function toLumaRecord(entry: unknown): LumaEventRecord | null {
  const event = asRecord(asRecord(entry)?.event)
  if (!event) return null

  const name = str(event.name)
  const startAt = str(event.start_at)
  const slug = str(event.url)
  if (!name || !startAt || !slug) return null

  const geo = asRecord(event.geo_address_info)
  const localized = asRecord(asRecord(geo?.localized)?.['pt-BR'])

  return {
    name,
    url: `https://lu.ma/${slug}`,
    startAt,
    endAt: str(event.end_at),
    timezone: str(event.timezone),
    city: str(geo?.city) ?? str(localized?.city),
    region: str(geo?.region_short) ?? str(geo?.region) ?? str(localized?.region_short),
    address: str(geo?.address) ?? str(localized?.place),
    locationType: str(event.location_type),
    coverUrl: str(event.cover_url) ?? str(event.social_image_url),
    rsvpHidden: event.hide_rsvp === true,
    waitlistStatus: str(event.waitlist_status),
  }
}

export interface DiscoverPage {
  records: LumaEventRecord[]
  hasMore: boolean
  cursor: string | null
  /** Entries the API returned, before dropping unusable rows. */
  rawEntries: number
}

/** `{ entries: [{ event }], has_more, next_cursor }` -> usable records. */
export function parseDiscoverPayload(payload: unknown): DiscoverPage | null {
  const body = asRecord(payload)
  if (!body || !Array.isArray(body.entries)) return null

  const records: LumaEventRecord[] = []
  for (const entry of body.entries) {
    const record = toLumaRecord(entry)
    if (record) records.push(record)
  }

  return {
    records,
    hasMore: body.has_more === true,
    cursor: str(body.next_cursor),
    rawEntries: body.entries.length,
  }
}

function toFormat(locationType: string | null): CandidateEvent['format'] {
  if (locationType === 'online') return 'online'
  if (locationType === 'hybrid') return 'hybrid'
  return 'in-person'
}

export function toLumaCandidate(
  record: LumaEventRecord,
  context: { fetchedAt: string, sourceUrl: string },
): CandidateEvent {
  const state = toUf(record.region)
  const format = toFormat(record.locationType)
  const online = format === 'online'

  return {
    externalId: record.url,
    name: record.name,
    startDate: record.startAt,
    endDate: record.endAt,
    timezone: record.timezone ?? 'America/Sao_Paulo',
    status: 'confirmed',
    format,
    city: online ? null : record.city,
    state: online ? null : state,
    country: 'BR',
    venue: online ? null : record.address,
    categories: [],
    signals: [record.name, record.city ?? ''],
    image: record.coverUrl
      ? {
          src: record.coverUrl,
          alt: `Capa de ${record.name}`,
          credit: record.url,
        }
      : null,
    links: [{ title: 'Página do evento', url: record.url }],
    tickets: record.rsvpHidden ? null : { url: record.url },
    sources: [{ provider: PROVIDER, url: context.sourceUrl, fetchedAt: context.fetchedAt }],
    notes: [
      'preço e moeda não são lidos da API da Luma: o campo reporta usd em eventos em BRL',
      ...(record.waitlistStatus === 'active' ? ['lista de espera ativa'] : []),
    ],
  }
}

/**
 * Walks the configured places, page by page. A place that refuses or changes
 * shape becomes a warning, never an empty week.
 */
export async function fetchLuma(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const nowIso = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES

  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const notes: string[] = []
  const candidates: CandidateEvent[] = []
  const seen = new Set<string>()
  let requests = 0

  for (const place of LUMA_PLACES) {
    let cursor: string | null = null

    for (let page = 0; page < 3; page += 1) {
      const url = new URL(API_ROOT)
      url.searchParams.set('place_slug', place)
      url.searchParams.set('category_slug', 'tech')
      url.searchParams.set('pagination_limit', String(PAGE_SIZE))
      if (cursor) url.searchParams.set('pagination_cursor', cursor)

      requests += 1
      let response: Response
      try {
        response = await fetchImpl(url.toString(), { headers: { accept: 'application/json' } })
      }
      catch (error) {
        warnings.push({
          code: 'blocked',
          url: url.toString(),
          message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
        })
        break
      }

      if (!response.ok) {
        warnings.push({
          code: 'blocked',
          url: url.toString(),
          message: `HTTP ${response.status}`,
        })
        break
      }

      const pageData = parseDiscoverPayload(await response.json().catch(() => null))
      if (!pageData) {
        warnings.push({
          code: 'shape-changed',
          url: url.toString(),
          message: 'a resposta não trouxe entries[]; o formato da API mudou',
        })
        break
      }

      if (pageData.rawEntries === 0) {
        warnings.push({
          code: 'zero-results',
          url: url.toString(),
          message: `nenhum evento em ${place}`,
        })
        break
      }

      notes.push(`${place}: ${pageData.rawEntries} entrada(s) nesta página`)

      for (const record of pageData.records) {
        if (seen.has(record.url)) {
          filtered.push({ name: record.name, reason: 'já visto nesta execução' })
          continue
        }
        seen.add(record.url)

        if (!hasTechSignal(record.name)) {
          filtered.push({ name: record.name, reason: 'sem sinal de tecnologia no nome' })
          continue
        }

        if (candidates.length >= limit) {
          notes.push(`limite de ${limit} candidatos atingido`)
          break
        }
        candidates.push(toLumaCandidate(record, { fetchedAt: nowIso, sourceUrl: url.toString() }))
      }

      if (!pageData.hasMore || !pageData.cursor || candidates.length >= limit) break
      cursor = pageData.cursor
    }
  }

  return {
    source: 'luma',
    fetchedAt: nowIso,
    candidates,
    filtered,
    warnings,
    requests,
    notes,
  }
}

export const lumaAdapter = {
  name: 'luma',
  description: 'Luma Discover API (places saopaulo and rio, category tech)',
  fetch: fetchLuma,
}
