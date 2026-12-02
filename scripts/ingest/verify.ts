/**
 * The verification step: before an event is written as `confirmed`, the
 * organiser's own page has to agree with the provider record.
 *
 * Extraction is deterministic, in order of preference: a schema.org `Event`
 * JSON-LD block, then a Portuguese date in the visible text. No model runs here,
 * so an unreadable page becomes `tbd` instead of a guess.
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

export type VerificationDecision =
  | 'confirmado'
  | 'corrigido'
  | 'descartado'
  | 'tbd'
  | 'inacessivel'
  /** The event already ended: nobody needs its date confirmed. */
  | 'ignorado'

export interface PageFacts {
  startDate: string | null
  endDate: string | null
  city: string | null
  name: string | null
  source: 'json-ld' | 'text'
}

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

const MONTHS = [
  'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

function deaccent(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

function isoDay(value: string | null | undefined): string | null {
  if (!value) return null
  const parsed = Date.parse(value)
  if (Number.isNaN(parsed)) return null
  return new Date(parsed).toISOString().slice(0, 10)
}

function textOf(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
}

/** `12 de dezembro de 2026`, `9 a 10 de dezembro de 2026`, `9 e 10/12/2026`. */
export function parsePortugueseDates(html: string): { start: string | null, end: string | null } {
  const text = deaccent(textOf(html).toLowerCase())

  const range = text.match(
    /(\d{1,2})\s*(?:a|e|-|ate)\s*(\d{1,2})\s*de\s*([a-z]+)\s*de\s*(\d{4})/,
  )
  if (range) {
    const [, from, to, month, year] = range
    const index = MONTHS.indexOf(month ?? '')
    if (index >= 0) {
      const mm = String(index + 1).padStart(2, '0')
      return {
        start: `${year}-${mm}-${String(from).padStart(2, '0')}`,
        end: `${year}-${mm}-${String(to).padStart(2, '0')}`,
      }
    }
  }

  const single = text.match(/(\d{1,2})\s*de\s*([a-z]+)\s*de\s*(\d{4})/)
  if (single) {
    const [, day, month, year] = single
    const index = MONTHS.indexOf(month ?? '')
    if (index >= 0) {
      const date = `${year}-${String(index + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      return { start: date, end: null }
    }
  }

  const numeric = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (numeric) {
    const [, day, month, year] = numeric
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return { start: date, end: null }
  }

  return { start: null, end: null }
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

export function extractFacts(html: string): PageFacts | null {
  const jsonLd = parseJsonLdEvent(html)
  if (jsonLd?.startDate) return jsonLd

  const text = parsePortugueseDates(html)
  if (text.start) {
    return { startDate: text.start, endDate: text.end, city: null, name: null, source: 'text' }
  }

  const meta = parsePortugueseDates(metaText(html))
  if (meta.start) {
    return { startDate: meta.start, endDate: meta.end, city: null, name: null, source: 'text' }
  }

  return jsonLd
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
  const facts = extractFacts(html)

  if (!facts?.startDate) {
    return {
      ...base,
      status: response.status,
      note: facts ? 'página lida, sem data legível' : 'página lida, sem bloco legível',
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
