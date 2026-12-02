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
  price?: CandidatePrice | null
}

export interface CandidateC4p {
  url?: string | null
  startDate?: string | null
  endDate?: string | null
  description?: string
}

export interface CandidateLink {
  title: string
  url: string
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

/** Shared per-request deadline, including response body reads. */
export function http(options: AdapterOptions | undefined): typeof fetch {
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch
  return (input, init) => {
    const deadline = AbortSignal.timeout(15_000)
    const callerSignal = init?.signal === undefined && input instanceof Request
      ? input.signal
      : init?.signal
    const signal = callerSignal ? AbortSignal.any([callerSignal, deadline]) : deadline
    return fetchImpl(input, { ...init, signal })
  }
}

/** ISO datetime with milliseconds, the shape `fetchedAt`/`verifiedAt` expect. */
export function stamp(date: Date): string {
  return date.toISOString()
}
