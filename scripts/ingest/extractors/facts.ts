/**
 * The fact shape every page extractor returns, and the small parsers they share.
 *
 * Kept out of `verify.ts` so a source can be read and tested on its own: the
 * page that answers is not always the page that can be read with a generic rule.
 */

/**
 * Where a page's facts came from. A generic strategy, or `host:<domain>` when a
 * site-specific extractor read the page.
 */
export type PageFactsSource =
  | 'json-ld'
  | 'next-data'
  | 'json-payload'
  | 'text'
  | `host:${string}`

export interface PageFacts {
  startDate: string | null
  endDate: string | null
  city: string | null
  name: string | null
  source: PageFactsSource
}

/**
 * What the caller already knows about the event under verification. A page that
 * lists a whole season of editions (a circuit's home page) needs it to say which
 * of its dates belongs to this event; picking the first date on the page would
 * confidently report the wrong edition.
 */
export interface ExtractHint {
  name?: string | null
  url?: string | null
  /** The edition year the record already carries, so a page listing older
   * editions is read for the right one. */
  expectedYear?: string | null
}

/** Portuguese month names, accentless so both spellings compare equal. */
export const MONTHS = [
  'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

export function deaccent(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

/** Visible text: tags, scripts and styles gone, whitespace collapsed. */
export function textOf(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
}

export function isoDay(value: string | null | undefined): string | null {
  if (!value) return null
  const parsed = Date.parse(value)
  if (Number.isNaN(parsed)) return null
  return new Date(parsed).toISOString().slice(0, 10)
}

/** The calendar day an ISO value names in its own timezone, not in UTC: an event
 * at 21:00 in São Paulo is still that day to the organiser. */
export function localDay(value: string | null | undefined): string | null {
  const match = value?.trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null
}

/** The URL's host, lower-cased and without `www.`, since sites split on it. */
export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  }
  catch {
    return null
  }
}

export function normalizeName(value: string): string {
  return deaccent(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Loose name comparison: accents, case and punctuation do not matter, and a page
 * that names a shorter version of the event (`Trends São Paulo` for `Trends São
 * Paulo 2027`) still matches. The 8-character floor keeps a stray `SP` from
 * matching everything on the page.
 */
export function namesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  const left = normalizeName(a)
  const right = normalizeName(b)
  if (!left || !right) return false
  if (left === right) return true
  const shorter = left.length <= right.length ? left : right
  const longer = shorter === left ? right : left
  return shorter.length >= 8 && longer.includes(shorter)
}

/** Read a nested value without trusting the shape of a third-party payload. */
export function at(value: unknown, ...path: string[]): unknown {
  let node = value
  for (const key of path) {
    if (!node || typeof node !== 'object') return undefined
    node = (node as Record<string, unknown>)[key]
  }
  return node
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export interface ScriptBlock {
  /** `id` attribute, e.g. `__NEXT_DATA__`; null when the tag has none. */
  id: string | null
  /** `type` attribute, lower-cased; empty when absent. */
  type: string
  body: string
}

export function scriptBlocks(html: string): ScriptBlock[] {
  const blocks: ScriptBlock[] = []
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attributes = match[1] ?? ''
    blocks.push({
      id: attributes.match(/\bid=["']?([^"'\s>]+)/i)?.[1] ?? null,
      type: (attributes.match(/\btype=["']?([^"'\s>]+)/i)?.[1] ?? '').toLowerCase(),
      body: match[2] ?? '',
    })
  }
  return blocks
}

export function jsonBlocks(html: string): ScriptBlock[] {
  return scriptBlocks(html).filter(block => block.type.includes('json'))
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && ISO_DATE.test(value.trim())
}

/** Every object in a parsed JSON tree, parents before children. */
export function collectObjects(value: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    for (const entry of value) collectObjects(entry, out)
    return out
  }
  if (!value || typeof value !== 'object') return out
  out.push(value as Record<string, unknown>)
  for (const entry of Object.values(value as Record<string, unknown>)) collectObjects(entry, out)
  return out
}

/** Every string in a parsed JSON tree, for finding the one that names the event. */
export function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value)
    return out
  }
  if (Array.isArray(value)) {
    for (const entry of value) allStrings(entry, out)
    return out
  }
  if (!value || typeof value !== 'object') return out
  for (const entry of Object.values(value as Record<string, unknown>)) allStrings(entry, out)
  return out
}
