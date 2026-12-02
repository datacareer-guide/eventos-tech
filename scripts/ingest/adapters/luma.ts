/**
 * Luma (lu.ma / luma.com) calendars, read from the public page payload.
 *
 * What works publicly, verified against live pages:
 *
 * - `https://lu.ma/<place>` (a Luma "discover place", e.g. `saopaulo`) and
 *   `https://lu.ma/<calendar>` both ship their whole visible listing as
 *   `__NEXT_DATA__` JSON: name, UTC instants, the event timezone, the calendar
 *   it belongs to and the geocoded address. No login, no scraping of rendered
 *   HTML.
 * - The documented JSON API (`api.lu.ma/calendar/get-items`) answers **429 rate
 *   limited** to unauthenticated clients, so it is not a reliable public feed
 *   and this adapter does not depend on it.
 *
 * What it cannot do: discover a calendar whose slug nobody wrote down. `PLACES`
 * and `CALENDARS` are the curated entry points (CURATION.md); a place page also
 * mixes music and museum nights into a city listing, so non-tech entries are
 * dropped with a recorded reason instead of being silently published.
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
const ORIGIN = 'https://lu.ma'
const MAX_CANDIDATES = 40

/** Curated entry points. Add a Brazilian tech calendar or city here. */
export const DEFAULT_LUMA_PLACES: readonly string[] = ['saopaulo']
export const DEFAULT_LUMA_CALENDARS: readonly string[] = ['womakerscode', 'spacexai-sao-paulo']

/**
 * A place page is not a tech feed. A candidate from a place has to look like a
 * tech event; candidates from a named calendar skip this check, because naming
 * the calendar is the curation decision.
 */
const TECH_SIGNAL =
  /\b(ia|i\.a\.|ai|llm|genai|gpt|machine learning|dados|data|engenharia|cloud|kubernetes|k8s|devops|dev|developer|software|python|javascript|typescript|react|vue|node|api|backend|frontend|c[óo]digo|code|hackathon|workshop|tech|tecnologia|startup|produto|seguran[çc]a|security|observabilidade|arquitetura|open source|opensource|web3|blockchain|design|ux|mobile|android|ios|infra|sre|platform)\b/i

const NON_TECH_SIGNAL =
  /\b(audi[çc][ãa]o|festa|show|baile|samba|pagode|forr[óo]|sertanejo|gospel|karaok[êe]|dj)\b/i

export interface LumaGeoInfo {
  city: string | null
  state: string | null
  country: string | null
  venue: string | null
}

export interface LumaEntry {
  name: string
  slug: string | null
  startAt: string | null
  endAt: string | null
  timezone: string
  calendarName: string | null
  calendarSlug: string | null
  geo: LumaGeoInfo
  isFree: boolean | null
  soldOut: boolean | null
}

export type LumaPageKind = 'place' | 'calendar'

export interface LumaPage {
  kind: LumaPageKind
  title: string | null
  entries: LumaEntry[]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/** `__NEXT_DATA__` -> parsed JSON, or `null` when the page shape changed. */
export function extractNextData(html: string): Record<string, unknown> | null {
  const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html)
  if (!match?.[1]) return null
  try {
    return asRecord(JSON.parse(match[1]))
  } catch {
    return null
  }
}

function pickGeo(raw: unknown): LumaGeoInfo {
  const geo = asRecord(raw) ?? {}
  const localized = asRecord(geo.localized) ?? {}
  // Luma keys locales by tag; pt-BR is the one that names Brazilian cities.
  const ptBr = asRecord(localized['pt-BR']) ?? Object.values(localized).map(asRecord).find(Boolean) ?? {}

  const text = (value: unknown): string | null =>
    typeof value === 'string' && value.trim() ? value.trim() : null

  return {
    city: text(ptBr.city) ?? text(geo.city),
    state:
      text(ptBr.region_short) ??
      text(geo.region_short) ??
      (text(geo.city_state)?.includes(',') ? text(geo.city_state)!.split(',').pop()!.trim() : null),
    country: text(ptBr.country) ?? text(geo.country),
    venue: text(ptBr.place ?? ptBr.address) ?? text(geo.address),
  }
}

function toEntry(raw: unknown): LumaEntry | null {
  const entry = asRecord(raw)
  if (!entry) return null
  const event = asRecord(entry.event)
  if (!event) return null
  const name = typeof event.name === 'string' ? event.name.trim() : ''
  if (!name) return null
  const calendar = asRecord(entry.calendar) ?? asRecord(event.calendar) ?? {}
  const ticketInfo = asRecord(entry.ticket_info)

  return {
    name,
    slug: typeof event.url === 'string' ? event.url : null,
    startAt: typeof entry.start_at === 'string' ? entry.start_at : null,
    endAt: typeof entry.end_at === 'string' ? entry.end_at : null,
    timezone:
      typeof event.timezone === 'string' && event.timezone.trim()
        ? event.timezone.trim()
        : 'America/Sao_Paulo',
    calendarName: typeof calendar.name === 'string' ? calendar.name : null,
    calendarSlug: typeof calendar.slug === 'string' ? calendar.slug : null,
    geo: pickGeo(event.geo_address_info),
    isFree: typeof ticketInfo?.is_free === 'boolean' ? ticketInfo.is_free : null,
    soldOut: typeof ticketInfo?.is_sold_out === 'boolean' ? ticketInfo.is_sold_out : null,
  }
}

/**
 * A Luma page -> its entries. Handles both shapes Luma serves: a `discover-place`
 * page (`data.events`) and a `calendar` page (`data.upcoming.entries`).
 */
export function parseLumaPage(html: string): LumaPage | null {
  const next = extractNextData(html)
  const pageProps = asRecord(next?.props)?.['pageProps']
  const initial = asRecord(asRecord(pageProps)?.initialData)
  if (!initial) return null

  const data = asRecord(initial.data)
  if (!data) return null

  const kind = initial.kind
  if (kind === 'discover-place') {
    // A place page has no title of its own; the place is the URL slug.
    const rawEntries = Array.isArray(data.events) ? data.events : []
    return {
      kind: 'place',
      title: null,
      entries: rawEntries.map(toEntry).filter((entry): entry is LumaEntry => entry !== null),
    }
  }

  if (kind === 'calendar') {
    const calendar = asRecord(data.calendar) ?? {}
    const upcoming = asRecord(data.upcoming) ?? {}
    const rawEntries = Array.isArray(upcoming.entries) ? upcoming.entries : []
    return {
      kind: 'calendar',
      title: typeof calendar.name === 'string' ? calendar.name : null,
      entries: rawEntries.map(toEntry).filter((entry): entry is LumaEntry => entry !== null),
    }
  }

  return { kind: 'calendar', title: null, entries: [] }
}

export interface LumaParseContext {
  /** `place` entries are filtered by tech signal; `calendar` entries are trusted. */
  kind: LumaPageKind
  /** Calendar the page belongs to, when the entry does not carry one. */
  calendarName?: string | null
  fetchedAt: string
}

export type LumaParseResult =
  | { kind: 'candidate'; candidate: CandidateEvent }
  | { kind: 'filtered'; filtered: FilteredRecord }

/** One Luma entry -> one candidate, or the reason it is not a tech event. */
export function toLumaCandidate(entry: LumaEntry, context: LumaParseContext): LumaParseResult {
  const haystack = [entry.name, entry.calendarName, context.calendarName]
    .filter(Boolean)
    .join(' \n ')

  if (context.kind === 'place') {
    if (NON_TECH_SIGNAL.test(haystack) || !TECH_SIGNAL.test(haystack)) {
      return {
        kind: 'filtered',
        filtered: { name: entry.name, reason: 'listing de cidade mistura eventos não-técnicos' },
      }
    }
  }

  const url = entry.slug ? `${ORIGIN}/${entry.slug}` : ORIGIN
  const calendarLabel = entry.calendarName ?? context.calendarName ?? null

  return {
    kind: 'candidate',
    candidate: {
      externalId: entry.slug ?? entry.name,
      name: entry.name,
      startDate: entry.startAt,
      endDate: entry.endAt,
      timezone: entry.timezone,
      status: entry.startAt ? 'confirmed' : 'announced',
      format: 'in-person',
      city: entry.geo.city,
      state: entry.geo.state,
      country: 'BR',
      venue: entry.geo.venue,
      ...(entry.isFree === null ? {} : { isFree: entry.isFree }),
      categories: [],
      signals: calendarLabel ? [calendarLabel] : [],
      tickets: {
        url,
        available: entry.soldOut === null ? undefined : !entry.soldOut,
      },
      links: [{ title: 'Página do evento', url }],
      sources: [{ provider: PROVIDER, url, fetchedAt: context.fetchedAt }],
    },
  }
}

interface PageFetch {
  ok: boolean
  html: string
  url: string
  status: number
}

async function readPage(
  fetchImpl: typeof fetch,
  slug: string,
  requests: { count: number },
): Promise<PageFetch> {
  const url = `${ORIGIN}/${slug}`
  requests.count += 1
  try {
    const response = await fetchImpl(url, {
      headers: { Accept: 'text/html', 'User-Agent': 'eventos-tech-ingest' },
      redirect: 'follow',
    })
    return { ok: response.ok, html: await response.text(), url, status: response.status }
  } catch {
    return { ok: false, html: '', url, status: 0 }
  }
}

/**
 * Runs the adapter over the curated places and calendars. A page that answers
 * without `__NEXT_DATA__` is a warning: that is exactly how a Luma redesign
 * would break the pipeline, and silence would look like "nothing on this week".
 */
export async function fetchLuma(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES

  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []
  const notes: string[] = []

  const targets: { slug: string; expect: LumaPageKind }[] = [
    ...DEFAULT_LUMA_PLACES.map(slug => ({ slug, expect: 'place' as const })),
    ...DEFAULT_LUMA_CALENDARS.map(slug => ({ slug, expect: 'calendar' as const })),
  ]

  for (const target of targets) {
    const page = await readPage(fetchImpl, target.slug, requests)
    if (!page.ok) {
      warnings.push({
        code: page.status === 0 ? 'blocked' : 'partial',
        url: page.url,
        message: `Luma page answered ${page.status || 'no response'}`,
      })
      continue
    }

    const parsed = parseLumaPage(page.html)
    if (!parsed || parsed.entries.length === 0) {
      warnings.push({
        code: 'zero-results',
        url: page.url,
        message: 'page had no readable __NEXT_DATA__ listing; the Luma payload shape probably changed',
      })
      continue
    }

    notes.push(`${target.slug}: ${parsed.entries.length} entrada(s) na página (${parsed.kind})`)

    for (const entry of parsed.entries) {
      if (candidates.length >= limit) {
        notes.push(`limite de ${limit} candidatos atingido em ${target.slug}`)
        break
      }
      const result = toLumaCandidate(entry, {
        kind: parsed.kind,
        calendarName: parsed.title,
        fetchedAt,
      })
      if (result.kind === 'filtered') filtered.push(result.filtered)
      else candidates.push(result.candidate)
    }
  }

  if (candidates.length === 0) {
    warnings.push({
      code: 'zero-results',
      url: `${ORIGIN}/${DEFAULT_LUMA_PLACES[0] ?? 'saopaulo'}`,
      message: 'no Luma candidate survived; check the curated place/calendar slugs in scripts/ingest/adapters/luma.ts',
    })
  }

  return { source: 'luma', fetchedAt, candidates, filtered, warnings, requests: requests.count, notes }
}

export const lumaAdapter = {
  name: 'luma',
  description: 'Brazilian tech calendars and city listings published on lu.ma',
  fetch: fetchLuma,
}
