/**
 * The contract every ingest adapter speaks (ADR 003).
 *
 * An adapter never writes content and never invents a field: it turns one
 * provider's public payload into `CandidateEvent`s, records where each fact came
 * from in `sources[]`, and says out loud what it could not get. `normalize.ts`
 * owns everything downstream (slugs, categories, validation, dedupe, files).
 */

import type { EventFormat, EventStatus } from '../../shared/event-schema'

/** One provenance record, mirrored verbatim into frontmatter `sources[]`. */
export interface CandidateSource {
  /** Human name of the provider, e.g. `devopsdays.org`. */
  provider: string
  /** Absolute http(s) URL the candidate was read from. */
  url: string
  /** ISO date/datetime of the read. */
  fetchedAt: string
}

export interface CandidatePrice {
  from?: number
  currency?: string
  note?: string
}

export interface CandidateTickets {
  url?: string | null
  startDate?: string | null
  endDate?: string | null
  available?: boolean
  /** Only a source that publishes discounts has these; absent stays absent. */
  couponCodes?: string[]
  price?: CandidatePrice | null
}

export interface CandidateC4p {
  url?: string | null
  startDate?: string | null
  endDate?: string | null
  description?: string
  requirements?: string[]
  suggestions?: string[]
}

export interface CandidateLink {
  title: string
  url: string
}

/** The banner the organiser publishes. `credit` keeps the page it came from so
 * a curator can re-check it after the URL rots. */
export interface CandidateImage {
  src: string
  alt?: string
  credit?: string
}

/**
 * A provider record that *might* be an event. Every field is what the provider
 * actually published; absent stays absent so the schema can reject a guess.
 */
export interface CandidateEvent {
  /** Stable id within the provider, for logs and dedupe diagnostics. */
  externalId: string
  name: string
  /** ISO date or datetime with offset; `null` when the provider has none yet. */
  startDate: string | null
  endDate?: string | null
  /**
   * Edition year the provider declares (a `year:` field, a folder name), used to
   * place a dateless `tbd` event in the right archive. Ignored when `startDate`
   * carries a year.
   */
  editionYear?: number
  timezone?: string
  status?: EventStatus
  format: EventFormat
  city?: string | null
  state?: string | null
  country?: string
  venue?: string | null
  /** Only set when the provider states it; unknown stays `undefined`. */
  isFree?: boolean
  price?: CandidatePrice | null
  tickets?: CandidateTickets | null
  c4p?: CandidateC4p | null
  links?: CandidateLink[]
  image?: CandidateImage | null
  /** Raw category spellings; `normalize.ts` maps them onto the canonical slugs. */
  categories: string[]
  /** Provider-specific text used for category inference (calendar name, tags). */
  signals?: string[]
  sources: CandidateSource[]
  /** Free-form caveats a curator should see in the run report. */
  notes?: string[]
}

export type AdapterWarningCode =
  /** The endpoint answered but yielded nothing usable. Never silently empty. */
  | 'zero-results'
  /** The endpoint refused: HTTP 4xx/5xx, rate limit, auth wall. */
  | 'blocked'
  /** Some payloads were unusable; the rest were kept. */
  | 'partial'
  /** The source has no public discovery surface; it needs curated URLs. */
  | 'needs-curation'
  /** A page that answered but parsed to zero rows: the markup changed. */
  | 'shape-changed'

export interface AdapterWarning {
  code: AdapterWarningCode
  message: string
  url?: string
}

/** A provider record the adapter deliberately dropped, and why. */
export interface FilteredRecord {
  name: string
  reason: string
}

export interface AdapterResult {
  /** Adapter name, as accepted by `--source`. */
  source: string
  /** ISO datetime of the fetch that produced this result. */
  fetchedAt: string
  candidates: CandidateEvent[]
  filtered: FilteredRecord[]
  warnings: AdapterWarning[]
  /** HTTP requests performed, so a rate-limited source is visible in the report. */
  requests: number
  notes?: string[]
}

export interface AdapterOptions {
  /** Clock injection point; tests pass a fixed date so results are deterministic. */
  now?: Date
  /** `fetch` injection point; tests pass a fake so no unit test touches the network. */
  fetchImpl?: typeof fetch
  /** Upper bound on candidates kept per source. */
  limit?: number
  /** Minimum spacing between two requests to the same host. Default 1000 ms. */
  throttleMs?: number
  /** How long a successful GET is reused. Default 24 h; tests pass 0 to disable. */
  cacheTtlMs?: number
  /** Backfill run: sources that expose a past listing may add it. */
  includePast?: boolean
  /** `YYYY-MM-DD`: on a backfill, ignore events that ended before this day. */
  since?: string | null
}

export interface SourceAdapter {
  /** Short, stable, lowercase name used by `--source`. */
  name: string
  /** One line for `--help` and the run report. */
  description: string
  fetch(options?: AdapterOptions): Promise<AdapterResult>
}

/** Default clock for adapters: `new Date()` unless a test injected one. */
export function clock(options: AdapterOptions | undefined): Date {
  return options?.now ?? new Date()
}

const DEFAULT_THROTTLE_MS = 1000
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const REQUEST_TIMEOUT_MS = 15_000

/** Names the project and where to complain, as every polite scraper should. */
export const USER_AGENT = 'EventosTechBot/1.0 (+https://eventos.cadumagalhaes.dev/sobre)'

interface CacheEntry {
  at: number
  body: ArrayBuffer
  status: number
  contentType: string | null
}

const lastHostCall = new Map<string, number>()

/** Test seam: host spacing is shared by every client in the process. */
export function resetHttpState(): void {
  lastHostCall.clear()
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  }
  catch {
    return url
  }
}

/**
 * One request per host per interval. Adapters walk a provider sequentially, so a
 * last-call timestamp is enough; a concurrent burst to one host would need a
 * queue, and no adapter does that today.
 */
async function throttle(host: string, throttleMs: number): Promise<void> {
  if (throttleMs <= 0) return
  const wait = (lastHostCall.get(host) ?? 0) + throttleMs - Date.now()
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait))
  lastHostCall.set(host, Date.now())
}

/**
 * The only way an adapter talks to the network: a 15 s deadline, a User-Agent
 * that identifies the project, per-host spacing, and a 24 h cache for GETs so a
 * re-run in the same process does not hit the provider twice.
 */
export function http(options: AdapterOptions | undefined): typeof fetch {
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch
  const throttleMs = options?.throttleMs ?? DEFAULT_THROTTLE_MS
  const cacheTtlMs = options?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS
  // Per client, so two adapters never serve each other's payload and a test
  // with a fake fetch cannot inherit a real response.
  const responseCache = new Map<string, CacheEntry>()

  return async (input, init) => {
    const url = requestUrl(input as RequestInfo | URL)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    const cacheable = method === 'GET' && cacheTtlMs > 0

    if (cacheable) {
      const hit = responseCache.get(url)
      if (hit && Date.now() - hit.at < cacheTtlMs) {
        return new Response(hit.body.slice(0), {
          status: hit.status,
          headers: hit.contentType ? { 'content-type': hit.contentType } : undefined,
        })
      }
    }

    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    if (!headers.has('user-agent')) headers.set('user-agent', USER_AGENT)

    await throttle(hostOf(url), throttleMs)

    const deadline = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    const callerSignal = init?.signal === undefined && input instanceof Request
      ? input.signal
      : init?.signal
    const signal = callerSignal ? AbortSignal.any([callerSignal, deadline]) : deadline

    const response = await fetchImpl(input, { ...init, headers, signal })

    if (cacheable && response.ok) {
      // A Response stand-in without clone/headers (test doubles, edge runtimes)
      // simply skips the cache instead of failing the request.
      const cacheableBody = typeof response.clone === 'function'
      if (cacheableBody) {
        const body = await response.clone().arrayBuffer()
        responseCache.set(url, {
          at: Date.now(),
          body,
          status: response.status,
          contentType: response.headers?.get?.('content-type') ?? null,
        })
      }
    }

    return response
  }
}

/** ISO datetime with milliseconds, the shape `fetchedAt`/`verifiedAt` expect. */
export function stamp(date: Date): string {
  return date.toISOString()
}
