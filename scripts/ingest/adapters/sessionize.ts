/**
 * Sessionize, as a CFP adapter rather than an event directory.
 *
 * What is public, verified against live pages on 2026-12-02:
 *
 * - `https://sessionize.com/<slug>/` is server-rendered for logged-out visitors:
 *   it carries the event name, the event date (`24 Oct 2026`), the venue block,
 *   the organiser's website and the CFP state. That is enough to build a
 *   candidate and to know whether the call for papers is still open.
 * - There is **no public event directory**: `sessionize.com/events/` is the
 *   speaker directory, and `api.lu.ma`-style discovery does not exist. The
 *   documented `api/v2/<eventId>/view/...` endpoints need the numeric id that
 *   only the organiser sees, so the adapter cannot guess it from the slug.
 *
 * Conclusion baked into the design: Sessionize contributes **CFP deadlines for
 * conferences we already decided to cover**. `CURATED_CFP_URLS` is that list;
 * discovery stays with the event's own source (devopsdays.org, the conference
 * site), and dedupe drops the duplicate when both find the same event.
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

const PROVIDER = 'sessionize.com'
const ORIGIN = 'https://sessionize.com'

/**
 * Curated CFP pages. Each one must be a real page on sessionize.com; when a call
 * closes the page stays online (marked finished), which is what makes the run
 * report honest instead of silently empty.
 */
export const CURATED_CFP_URLS: readonly string[] = [
  'https://sessionize.com/devopsdays-floripa26/',
]

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
  fev: 2,
  abr: 4,
  mai: 5,
  ago: 8,
  set: 9,
  out: 10,
  dez: 12,
}

export interface SessionizePage {
  /** Event name as Sessionize shows it, without the `: Call for Speakers` suffix. */
  name: string
  /** `YYYY-MM-DD` when a date was readable, else `null`. */
  eventDate: string | null
  location: string | null
  /** Organiser website linked from the CFP page. */
  website: string | null
  /** True when Sessionize already marks the call as finished. */
  finished: boolean
}

function stripTags(value: string): string {
  return value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim()
}

/** `24 Oct 2026` / `24 de outubro de 2026` -> `2026-10-24`. */
export function parseSessionizeDate(raw: string): string | null {
  const match = /(\d{1,2})\s*(?:de\s*)?([A-Za-zç]{3,})\.?\s*(?:de\s*)?(\d{4})/i.exec(raw)
  if (!match?.[1] || !match[2] || !match[3]) return null
  const key = match[2].slice(0, 3).toLowerCase()
  const month = MONTHS[key]
  if (!month) return null
  const day = Number(match[1])
  if (day < 1 || day > 31) return null
  return `${match[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * The one place this adapter depends on Sessionize's markup. Everything it
 * returns is a fact copied from the page, never inferred.
 */
export function parseSessionizePage(html: string): SessionizePage | null {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)
  const ogTitle = /<meta\s+property="og:title"\s+content="([^"]*)"/i.exec(html)
  const rawTitle = stripTags(ogTitle?.[1] ?? titleMatch?.[1] ?? '')
  const name = rawTitle.replace(/\s*[:|-]\s*(?:Call for Speakers|Sessionize\.com).*$/i, '').trim()
  if (!name) return null

  const eventDateLabel = /event date\s*<\/div>\s*<h2[^>]*>\s*([^<]+?)\s*<\/h2>/i.exec(html)
  const locationLabel =
    /location\s*<\/div>\s*<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(html)
  const websiteLabel = /website\s*<\/div>\s*<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(html)
  const websiteHref = websiteLabel?.[1] ? /href="([^"]+)"/i.exec(websiteLabel[1]) : null

  return {
    name,
    eventDate: eventDateLabel?.[1] ? parseSessionizeDate(eventDateLabel[1]) : null,
    location: locationLabel?.[1] ? stripTags(locationLabel[1]) : null,
    website: websiteHref?.[1] ?? null,
    finished: /badge[^>]*>\s*finished\b/i.test(html) || /\bfinished\s+\d+\s+day/i.test(html),
  }
}

/** `24 Oct 2026` venue block -> the city name Sessionize printed before the country. */
function cityFromLocation(location: string | null): string | null {
  if (!location) return null
  const parts = location.split(',').map(part => part.trim()).filter(Boolean)
  const brazilIndex = parts.findIndex(part => /brasil|brazil/i.test(part))
  if (brazilIndex > 0) return parts[brazilIndex - 1] ?? null
  return parts.length > 1 ? (parts[parts.length - 2] ?? null) : null
}

export interface SessionizeParseContext {
  url: string
  fetchedAt: string
}

export type SessionizeParseResult =
  | { kind: 'candidate'; candidate: CandidateEvent }
  | { kind: 'filtered'; filtered: FilteredRecord }
  | { kind: 'unreadable'; reason: string }

/**
 * A parsed CFP page -> a candidate. The CFP URL is the ticket-free anchor; the
 * event date comes from the page, and the event's own site stays the primary
 * `sources[]` entry when another adapter already found it.
 */
export function toSessionizeCandidate(
  page: SessionizePage,
  context: SessionizeParseContext,
): SessionizeParseResult {
  if (page.finished) {
    return { kind: 'filtered', filtered: { name: page.name, reason: 'CFP já encerrada na Sessionize' } }
  }
  if (!page.name) return { kind: 'unreadable', reason: 'sem nome de evento na página' }

  const city = cityFromLocation(page.location)

  return {
    kind: 'candidate',
    candidate: {
      externalId: context.url,
      name: page.name,
      startDate: page.eventDate,
      status: 'announced',
      format: 'in-person',
      city,
      state: null,
      country: 'BR',
      venue: null,
      categories: [],
      signals: [page.name],
      c4p: { url: context.url },
      links: page.website ? [{ title: 'Website', url: page.website }] : [],
      sources: [{ provider: PROVIDER, url: context.url, fetchedAt: context.fetchedAt }],
      notes: ['evento lido de uma página de CFP; confirme data e local no site do organizador'],
    },
  }
}

/**
 * Runs the adapter over the curated CFP pages. It reports what it could not do
 * (`needs-curation`) rather than pretending Sessionize has no Brazilian events.
 */
export async function fetchSessionize(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const fetchImpl = http(options)

  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []
  const notes: string[] = []

  for (const url of CURATED_CFP_URLS) {
    requests.count += 1
    let html: string
    try {
      const response = await fetchImpl(url, {
        headers: { Accept: 'text/html', 'User-Agent': 'eventos-tech-ingest' },
      })
      if (!response.ok) {
        warnings.push({ code: 'blocked', url, message: `CFP page answered ${response.status}` })
        continue
      }
      html = await response.text()
    } catch (error) {
      warnings.push({
        code: 'blocked',
        url,
        message: `CFP page failed: ${error instanceof Error ? error.message : String(error)}`,
      })
      continue
    }

    const page = parseSessionizePage(html)
    if (!page) {
      warnings.push({ code: 'partial', url, message: 'CFP page markup was not recognised' })
      continue
    }

    const result = toSessionizeCandidate(page, { url, fetchedAt })
    if (result.kind === 'filtered') filtered.push(result.filtered)
    else if (result.kind === 'unreadable') {
      warnings.push({ code: 'partial', url, message: result.reason })
    } else candidates.push(result.candidate)
  }

  if (candidates.length === 0) {
    warnings.push({
      code: 'needs-curation',
      url: `${ORIGIN}/`,
      message: `curated CFP list returned no open call (${CURATED_CFP_URLS.length} checked); add the next Brazilian CFP page to CURATED_CFP_URLS`,
    })
  }

  return {
    source: 'sessionize',
    fetchedAt,
    candidates,
    filtered,
    warnings,
    requests: requests.count,
    notes,
  }
}

export const sessionizeAdapter = {
  name: 'sessionize',
  description: 'CFP windows for curated Brazilian conferences published on sessionize.com',
  fetch: fetchSessionize,
}
