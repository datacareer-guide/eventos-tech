/**
 * The verification step: before an event is written as `confirmed`, the
 * organiser's own page has to agree with the provider record.
 *
 * Extraction is deterministic, in order of preference: a schema.org `Event`
 * JSON-LD block, the `__NEXT_DATA__` payload sites like Sympla render from, a
 * host-specific extractor (`./extractors/sources.ts`), any other JSON payload
 * that names the event, then a Portuguese date in the visible text and in the
 * meta description. No model runs here, so an unreadable page becomes `tbd`
 * instead of a guess.
 *
 * Decisions:
 * - `confirmado`  the official page states a date range that contains ours.
 * - `corrigido`  it states a range that does not, so the official dates and city
 *                replace the provider's and the contradiction is reported.
 * - `descartado` the official city belongs to another event, so the lead is wrong.
 * - `tbd`        the page answers but publishes no legible date.
 * - `inacessivel` the page did not answer; never `confirmed`, never silently empty.
 */

import { http, type AdapterOptions, type CandidateEvent } from './types'
import {
  deaccent,
  hostOf,
  isoDay,
  MONTHS,
  textOf,
  type ExtractHint,
  type PageFacts,
} from './extractors/facts'
import { extractByHost, parseJsonPayload, parseNextDataEvent } from './extractors/sources'

export type { ExtractHint, PageFacts, PageFactsSource } from './extractors/facts'

export type VerificationDecision =
  | 'confirmado'
  | 'corrigido'
  | 'descartado'
  | 'tbd'
  | 'inacessivel'
  /** The event already ended: nobody needs its date confirmed. */
  | 'ignorado'

export interface VerificationResult {
  decision: VerificationDecision
  url: string | null
  status: number | null
  /** Facts the official page agreed with, by field name. */
  confirmed: string[]
  /** Field-level disagreements, organiser value first. */
  contradicted: { field: string, provider: string, official: string }[]
  /** Official facts the caller should adopt when the decision is `corrigido`. */
  official?: Pick<CandidateEvent, 'startDate' | 'endDate' | 'city'>
  note: string
}

/** `12 de dezembro de 2026`, `9 a 10 de dezembro de 2026`, `9 e 10/12/2026`. */
/**
 * Portuguese dates on a page, preferring the edition the record claims.
 *
 * An organiser page often carries several editions at once: GTER's site lists
 * "15 e 16 de dezembro de 2025" under Edições anteriores next to the 2026
 * meeting. Taking the first match read the past edition and reported a false
 * divergence, so the page is asked for the year the record already carries, and
 * a page that has no date in that year yields nothing rather than a guess.
 */
/**
 * Portuguese dates on a page, preferring the edition the record claims.
 *
 * An organiser page often carries several editions at once: GTER's site lists
 * "15 e 16 de dezembro de 2025" under Edições anteriores next to the 2026
 * meeting. Taking the first match read the past edition and reported a false
 * divergence.
 *
 * A page may state the day and the month next to the year without the two being
 * one phrase: "9 e 10 de Dezembro, Multiplan Hall ... TDC 2026 em Porto Alegre".
 * That is evidence from the page, so the date is read as a weak candidate and
 * only accepted when the year the record claims appears within a short window of
 * it. A page that never names a year stays tbd with the host reported.
 */
export function parsePortugueseDates(
  html: string,
  options: { expectedYear?: string | null } = {},
): { start: string | null, end: string | null } {
  const text = deaccent(textOf(html).toLowerCase())
  const strong: { start: string, end: string | null, year: string }[] = []
  const weak: { start: string, end: string | null }[] = []
  const expectedYear = options.expectedYear ?? null

  const monthIndex = (month: string | undefined) => MONTHS.indexOf(month ?? '')
  const iso = (year: string, month: number, day: string) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${day.padStart(2, '0')}`

  for (const match of text.matchAll(/(\d{1,2})\s*(?:a|e|-|ate)\s*(\d{1,2})\s*de\s*([a-z]+)\s*de\s*(\d{4})/g)) {
    const [, from, to, month, year] = match
    const index = monthIndex(month)
    if (index < 0) continue
    strong.push({ start: iso(String(year), index, String(from)), end: iso(String(year), index, String(to)), year: String(year) })
  }

  for (const match of text.matchAll(/(\d{1,2})\s*de\s*([a-z]+)\s*de\s*(\d{4})/g)) {
    const [, day, month, year] = match
    const index = monthIndex(month)
    if (index < 0) continue
    const date = iso(String(year), index, String(day))
    if (strong.some(candidate => candidate.start === date || candidate.end === date)) continue
    strong.push({ start: date, end: null, year: String(year) })
  }

  for (const match of text.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)) {
    const [, day, month, year] = match
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    if (strong.some(candidate => candidate.start === date || candidate.end === date)) continue
    strong.push({ start: date, end: null, year: String(year) })
  }

  if (expectedYear) {
    // The year is read from the neighbourhood of the date, never invented.
    const near = (index: number, length: number) =>
      text.slice(Math.max(0, index - 120), index + length + 120).includes(expectedYear)

    for (const match of text.matchAll(/(\d{1,2})\s*(?:a|e|-|ate)\s*(\d{1,2})\s*de\s*([a-z]+)(?!\s*de\s*\d{4})/g)) {
      const [, from, to, month] = match
      const index = monthIndex(month)
      if (index < 0 || !near(match.index ?? 0, match[0].length)) continue
      weak.push({
        start: iso(expectedYear, index, String(from)),
        end: iso(expectedYear, index, String(to)),
      })
    }

    for (const match of text.matchAll(/(\d{1,2})\s*de\s*([a-z]+)(?!\s*de\s*\d{4})/g)) {
      const [, day, month] = match
      const index = monthIndex(month)
      if (index < 0 || !near(match.index ?? 0, match[0].length)) continue
      const date = iso(expectedYear, index, String(day))
      if (weak.some(candidate => candidate.start === date || candidate.end === date)) continue
      weak.push({ start: date, end: null })
    }
  }

  const sameYear = expectedYear ? strong.filter(candidate => candidate.year === expectedYear) : strong
  if (expectedYear && sameYear.length === 0 && strong.length > 0) return { start: null, end: null }

  const pool = sameYear.length > 0 ? sameYear : weak
  if (pool.length === 0) return { start: null, end: null }

  const explicitRange = pool.find(candidate => candidate.end)
  if (explicitRange) return { start: explicitRange.start, end: explicitRange.end }

  // A page carries deadlines as well as the meeting: "17/10/2026" for the prize
  // and "07 e 08 de dezembro de 2026" for the event. The event is the cluster of
  // adjacent days, not the earliest date on the page.
  const days = [...new Set(pool.map(candidate => candidate.start))].sort()
  if (days.length === 1) return { start: days[0] ?? null, end: null }

  const clusters: string[][] = []
  for (const day of days) {
    const current = clusters.at(-1)
    const previous = current?.at(-1)
    const adjacent = previous
      && previous.slice(0, 7) === day.slice(0, 7)
      && Number(day.slice(8, 10)) - Number(previous.slice(8, 10)) <= 3

    if (adjacent) current!.push(day)
    else clusters.push([day])
  }

  const biggest = clusters.sort((left, right) => right.length - left.length)[0] ?? []
  if (biggest.length < 2) return { start: null, end: null }
  return { start: biggest[0]!, end: biggest.at(-1)! }
}

function collectJsonLdNodes(value: unknown, out: Record<string, unknown>[]): void {
  if (Array.isArray(value)) {
    for (const entry of value) collectJsonLdNodes(entry, out)
    return
  }
  if (!value || typeof value !== 'object') return

  const node = value as Record<string, unknown>
  out.push(node)
  if (node['@graph']) collectJsonLdNodes(node['@graph'], out)
}

/** A schema.org Event block, when the page publishes one. */
export function parseJsonLdEvent(html: string): PageFacts | null {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]

  for (const block of blocks) {
    const raw = block[1]?.trim()
    if (!raw) continue

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    }
    catch {
      continue
    }

    const nodes: Record<string, unknown>[] = []
    collectJsonLdNodes(parsed, nodes)

    for (const node of nodes) {
      const type = node['@type']
      const types = Array.isArray(type) ? type.map(String) : [String(type ?? '')]
      if (!types.some(value => value.toLowerCase() === 'event')) continue

      const location = node.location as Record<string, unknown> | undefined
      const address = location?.address as Record<string, unknown> | undefined
      const city = typeof address?.addressLocality === 'string'
        ? address.addressLocality
        : typeof location?.name === 'string'
          ? location.name
          : null

      return {
        startDate: typeof node.startDate === 'string' ? node.startDate : null,
        endDate: typeof node.endDate === 'string' ? node.endDate : null,
        city,
        name: typeof node.name === 'string' ? node.name : null,
        source: 'json-ld',
      }
    }
  }

  return null
}

/** Meta descriptions often carry the date the body renders with JavaScript. */
function metaText(html: string): string {
  const values = [...html.matchAll(/<meta[^>]+(?:name|property)=["'](?:description|og:description|twitter:description)["'][^>]*>/gi)]
    .map(tag => tag[0].match(/content=["']([^"']+)["']/i)?.[1] ?? '')
  return values.join(' ')
}

/**
 * The first readable date on a page, in order of preference. `hint` names the
 * event, which a season page needs to pick the right edition out of its cards.
 * When nothing readable is left, the last extractor that at least recognised the
 * page is returned: its name is what tells a curator which source to look at.
 */
export function extractFacts(html: string, hint: ExtractHint = {}): PageFacts | null {
  const jsonLd = parseJsonLdEvent(html)
  if (jsonLd?.startDate) return jsonLd

  const nextData = parseNextDataEvent(html)
  if (nextData?.startDate) return nextData

  const byHost = extractByHost(hostOf(hint.url), html, hint)
  if (byHost?.startDate) return byHost

  const payload = parseJsonPayload(html, hint)
  if (payload?.startDate) return payload

  const text = parsePortugueseDates(html, { expectedYear: hint.expectedYear })
  if (text.start) {
    return { startDate: text.start, endDate: text.end, city: null, name: null, source: 'text' }
  }

  const meta = parsePortugueseDates(metaText(html), { expectedYear: hint.expectedYear })
  if (meta.start) {
    return { startDate: meta.start, endDate: meta.end, city: null, name: null, source: 'text' }
  }

  return jsonLd ?? nextData ?? byHost ?? payload
}

/** A date-only value (`2026-12-02`) means the whole day, so an event today is
 * still running at 09:00. Comparing the bare midnight marked it as ended. */
function endOfEvent(value: string): number {
  const parsed = Date.parse(value)
  if (Number.isNaN(parsed)) return Number.POSITIVE_INFINITY
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? parsed + 86_400_000 - 1 : parsed
}

/** The page that would know the truth: a curated link first, then the source. */
export function organiserUrl(candidate: CandidateEvent): string | null {
  const link = (candidate.links ?? []).find(entry => /^https?:\/\//i.test(entry.url))
  if (link) return link.url
  return candidate.sources[0]?.url ?? null
}

function sameCity(a: string | null | undefined, b: string): boolean {
  if (!a) return true
  const left = deaccent(a).toLowerCase().trim()
  const right = deaccent(b).toLowerCase().trim()
  return left.includes(right) || right.includes(left)
}

export async function verifyCandidate(
  candidate: CandidateEvent,
  options: AdapterOptions = {},
): Promise<VerificationResult> {
  const url = organiserUrl(candidate)
  const base: VerificationResult = {
    decision: 'tbd',
    url,
    status: null,
    confirmed: [],
    contradicted: [],
    note: '',
  }

  const ended = candidate.endDate ?? candidate.startDate
  if (ended && endOfEvent(ended) < Date.now()) {
    return { ...base, decision: 'ignorado', note: 'evento já aconteceu, verificação não se aplica' }
  }

  if (!url) {
    return { ...base, note: 'o candidato não traz URL do organizador' }
  }

  const fetchImpl = http(options)

  let response: Response
  try {
    response = await fetchImpl(url, { headers: { accept: 'text/html' } })
  }
  catch (error) {
    return {
      ...base,
      decision: 'inacessivel',
      note: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
    }
  }

  if (!response.ok) {
    return { ...base, decision: 'inacessivel', status: response.status, note: `HTTP ${response.status}` }
  }

  const html = await response.text()
  const host = hostOf(url)
  const facts = extractFacts(html, {
    name: candidate.name,
    url,
    expectedYear: candidate.startDate?.slice(0, 4) ?? null,
  })

  if (!facts?.startDate) {
    const read = facts ? 'página lida, sem data legível' : 'página lida, sem bloco legível'
    return {
      ...base,
      status: response.status,
      note: host ? `${read} em ${host}` : read,
    }
  }

  const officialStart = isoDay(facts.startDate)
  const officialEnd = isoDay(facts.endDate) ?? officialStart
  const providerStart = isoDay(candidate.startDate)
  const providerEnd = isoDay(candidate.endDate) ?? providerStart

  if (!officialStart || !providerStart) {
    return { ...base, status: response.status, note: 'data do provedor ilegível' }
  }

  const insideRange = providerStart >= officialStart && providerStart <= (officialEnd ?? officialStart)

  if (!insideRange) {
    return {
      decision: 'corrigido',
      url,
      status: response.status,
      confirmed: [],
      contradicted: [{
        field: 'startDate',
        provider: candidate.startDate ?? '',
        official: facts.startDate,
      }],
      official: {
        startDate: facts.startDate,
        endDate: facts.endDate,
        city: facts.city ?? candidate.city ?? null,
      },
      note: `a página oficial diz ${facts.startDate}, o provedor dizia ${candidate.startDate}`,
    }
  }

  if (facts.city && !sameCity(candidate.city, facts.city)) {
    return {
      decision: 'descartado',
      url,
      status: response.status,
      confirmed: ['startDate'],
      contradicted: [{ field: 'city', provider: candidate.city ?? '', official: facts.city }],
      note: `a página oficial é de ${facts.city}, não de ${candidate.city}`,
    }
  }

  const confirmed = ['startDate']
  if (providerEnd && officialEnd && providerEnd <= officialEnd) confirmed.push('endDate')
  if (facts.city) confirmed.push('city')

  return {
    decision: 'confirmado',
    url,
    status: response.status,
    confirmed,
    contradicted: [],
    note: `confirmado por ${facts.source} em ${url}`,
  }
}
