/**
 * CNCF community chapters in Brazil, read from the Bevy JSON API behind
 * community.cncf.io.
 *
 * Two endpoints are public and unauthenticated:
 *
 * - `GET /api/chapter_slim/?page_size=500` lists the chapters this instance
 *   serves, each with `country`, `city` and `chapter_location`.
 * - `GET /api/event_slim/for_chapter/<chapterId>/` lists that chapter's events
 *   with UTC instants, the event timezone and the audience type.
 *
 * The event objects carry no city or country, so the chapter is the location
 * source. Anything the API does not say (venue, price) stays absent instead of
 * being guessed, and a chapter with no upcoming event is reported, not invented.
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

const ORIGIN = 'https://community.cncf.io'
const PROVIDER = 'community.cncf.io'
const CHAPTERS_URL = `${ORIGIN}/api/chapter_slim/?page_size=500`
const MAX_CANDIDATES = 60

export interface CncfChapter {
  id: number
  title: string
  city: string | null
  state: string | null
  country: string | null
}

export interface CncfEvent {
  id: number
  title: string
  start_date: string | null
  end_date: string | null
  event_timezone: string | null
  audience_type: string | null
  static_url: string | null
  description?: string | null
}

/** `São Paulo, SP (BR)` -> `SP`. */
export function parseStateFromLocation(location: unknown): string | null {
  if (typeof location !== 'string') return null
  const match = /,\s*([A-Z]{2})\s*(?:\(|$)/.exec(location)
  return match?.[1] ?? null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function results(payload: unknown): unknown[] | null {
  const record = asRecord(payload)
  const list = record?.results
  return Array.isArray(list) ? list : null
}

export function toCncfChapter(raw: unknown): CncfChapter | null {
  const record = asRecord(raw)
  if (!record) return null
  const id = typeof record.id === 'number' ? record.id : Number(record.id)
  if (!Number.isFinite(id)) return null
  const title = typeof record.title === 'string' ? record.title : ''
  return {
    id,
    title,
    city: typeof record.city === 'string' && record.city.trim() ? record.city.trim() : null,
    state: parseStateFromLocation(record.chapter_location),
    country: typeof record.country === 'string' ? record.country.trim().toUpperCase() : null,
  }
}

/** Virtual/in-person/hybrid as the event payload spells it. */
export function toFormat(audienceType: string | null): CandidateEvent['format'] {
  const value = (audienceType ?? '').toUpperCase()
  if (value === 'VIRTUAL' || value === 'ONLINE') return 'online'
  if (value === 'HYBRID') return 'hybrid'
  return 'in-person'
}

export interface CncfParseContext {
  chapter: CncfChapter
  fetchedAt: string
}

/**
 * One `event_slim` object -> one candidate. Pure, so the fixture test can pin
 * the shape of a Bevy payload without a network call.
 */
export function toCncfCandidate(
  raw: unknown,
  context: CncfParseContext,
): CandidateEvent | null {
  const record = asRecord(raw)
  if (!record) return null
  const id = typeof record.id === 'number' ? record.id : Number(record.id)
  const title = typeof record.title === 'string' ? record.title.trim() : ''
  if (!Number.isFinite(id) || !title) return null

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
    city: context.chapter.city,
    state: context.chapter.state,
    country: 'BR',
    venue: null,
    categories: ['cloud-native'],
    signals: [context.chapter.title, description],
    links: staticUrl ? [{ title: 'CNCF Community', url: staticUrl }] : [],
    sources: [
      {
        provider: PROVIDER,
        url: staticUrl ?? `${ORIGIN}/api/event_slim/for_chapter/${context.chapter.id}/`,
        fetchedAt: context.fetchedAt,
      },
    ],
  }
}

async function readJson(
  fetchImpl: typeof fetch,
  url: string,
  requests: { count: number },
): Promise<{ ok: true; payload: unknown } | { ok: false; status: number; message: string }> {
  requests.count += 1
  try {
    const response = await fetchImpl(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'eventos-tech-ingest' },
    })
    if (!response.ok) {
      return { ok: false, status: response.status, message: `HTTP ${response.status}` }
    }
    return { ok: true, payload: (await response.json()) as unknown }
  } catch (error) {
    return {
      ok: false,
      status: 0,
      message: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * Runs the adapter: every Brazil-based chapter, then that chapter's events.
 * An empty chapter list or an empty event list is a warning with the URL that
 * produced it, so a Bevy API change cannot masquerade as "no Brazilian events".
 */
export async function fetchCncf(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES

  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []
  const notes: string[] = []

  const chaptersResponse = await readJson(fetchImpl, CHAPTERS_URL, requests)
  if (!chaptersResponse.ok) {
    warnings.push({
      code: 'blocked',
      url: CHAPTERS_URL,
      message: `chapter listing failed: ${chaptersResponse.message}`,
    })
    return {
      source: 'cncf',
      fetchedAt,
      candidates,
      filtered,
      warnings,
      requests: requests.count,
      notes,
    }
  }

  const rawChapters = results(chaptersResponse.payload) ?? []
  const chapters = rawChapters
    .map(toCncfChapter)
    .filter((chapter): chapter is CncfChapter => chapter !== null)
  const brazilian = chapters.filter(chapter => chapter.country === 'BR')
  notes.push(`${chapters.length} chapter(s) listed, ${brazilian.length} no Brasil`)

  if (brazilian.length === 0) {
    warnings.push({
      code: 'zero-results',
      url: CHAPTERS_URL,
      message: 'no Brazilian CNCF chapter in the chapter listing; the instance or its country codes changed',
    })
  }

  for (const chapter of brazilian) {
    const url = `${ORIGIN}/api/event_slim/for_chapter/${chapter.id}/?page_size=100`
    const response = await readJson(fetchImpl, url, requests)
    if (!response.ok) {
      warnings.push({ code: 'partial', url, message: `chapter events failed: ${response.message}` })
      continue
    }
    const events = results(response.payload) ?? []
    if (events.length === 0) {
      filtered.push({ name: chapter.title, reason: 'chapter sem eventos publicados' })
      continue
    }
    for (const raw of events) {
      if (candidates.length >= limit) {
        notes.push(`limite de ${limit} candidatos atingido em ${chapter.title}`)
        break
      }
      const candidate = toCncfCandidate(raw, { chapter, fetchedAt })
      if (candidate) candidates.push(candidate)
      else filtered.push({ name: chapter.title, reason: 'evento sem id/título utilizável' })
    }
  }

  if (candidates.length === 0 && brazilian.length > 0) {
    warnings.push({
      code: 'zero-results',
      url: `${ORIGIN}/api/event_slim/for_chapter/${brazilian[0]!.id}/`,
      message: 'Brazilian chapters answered with no events at all',
    })
  }

  return {
    source: 'cncf',
    fetchedAt,
    candidates,
    filtered,
    warnings,
    requests: requests.count,
    notes,
  }
}

export const cncfAdapter = {
  name: 'cncf',
  description: 'KCD/CNCF Brazil chapters and their events from the community.cncf.io Bevy API',
  fetch: fetchCncf,
}
